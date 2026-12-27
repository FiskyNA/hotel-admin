/* ============================================================================
   Hotel Admin - Security Suite
   Firewall | DDoS protection | SSRF blocking | Encryption | Device sessions
   ============================================================================ */

const SECURITY_CONFIG = {
  RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,   // 15-minute window
  MAX_LOGIN_ATTEMPTS: 5,                   // failed logins allowed per window
  LOCKOUT_MS: 30 * 60 * 1000,              // lockout after max attempts
  SESSION_TTL_MS: 24 * 60 * 60 * 1000,     // session lives 24 hours
  ENCRYPTION_ALG: 'AES-GCM',
  KEY_LENGTH: 256
};

// In-memory rate-limit store (resets on reload).
// key -> { count, windowStart, blockedUntil }
const rateLimitStore = new Map();

const Security = (function() {
  let masterKey = null;      // CryptoKey (AES-GCM)
  let currentSession = null; // { sessionId, deviceId, username, role, loginAt, ... }

  // ---------- byte <-> base64 helpers ----------
  function ab2b64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b642ab(b64) {
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return buf;
  }

  // ---------- DDoS / rate limiting (firewall) ----------
  // Pure check: does NOT consume an attempt. Only recordFailure() increments,
  // so each failed login counts exactly once and MAX_LOGIN_ATTEMPTS wrong
  // attempts are allowed before the account is locked for LOCKOUT_MS.
  function checkRateLimit(key) {
    const now = Date.now();
    const entry = rateLimitStore.get(key);
    if (!entry) return { allowed: true, remaining: SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS };
    // rotate window
    if (now - entry.windowStart > SECURITY_CONFIG.RATE_LIMIT_WINDOW_MS) {
      rateLimitStore.delete(key);
      return { allowed: true, remaining: SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS };
    }
    // active lockout?
    if (entry.blockedUntil && now < entry.blockedUntil) {
      return { allowed: false, remaining: 0, retryAfter: Math.ceil((entry.blockedUntil - now) / 1000) };
    }
    if (entry.count >= SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS) {
      entry.blockedUntil = now + SECURITY_CONFIG.LOCKOUT_MS;
      rateLimitStore.set(key, entry);
      return { allowed: false, remaining: 0, retryAfter: Math.ceil(SECURITY_CONFIG.LOCKOUT_MS / 1000) };
    }
    return { allowed: true, remaining: Math.max(0, SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS - entry.count) };
  }

  function recordFailure(key) {
    const now = Date.now();
    let entry = rateLimitStore.get(key);
    if (!entry || now - entry.windowStart > SECURITY_CONFIG.RATE_LIMIT_WINDOW_MS) {
      entry = { count: 0, windowStart: now, blockedUntil: 0 };
    }
    entry.count += 1;
    if (entry.count >= SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS) {
      entry.blockedUntil = now + SECURITY_CONFIG.LOCKOUT_MS;
    }
    rateLimitStore.set(key, entry);
  }

  function clearRateLimit(key) {
    rateLimitStore.delete(key);
  }

  // ---------- SSRF protection ----------
  // Blocks private/reserved IP ranges and non-http(s) schemes.
  const PRIVATE_IP_PATTERNS = [
    /^127\./, /^::1$/, /^::ffff:127\./,           // loopback
    /^10\./,                                       // 10/8
    /^172\.(1[6-9]|2[0-9]|3[01])\./,               // 172.16/12
    /^192\.168\./,                                 // 192.168/16
    /^169\.254\./,                                 // link-local
    /^fc00:/, /^fd00:/,                            // IPv6 unique-local
    /^fe80:/,                                      // IPv6 link-local
    /^0\.0\.0\.0/, /^::$/                          // unspecified
  ];

  function isSafeUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
      const parsed = new URL(url.trim());
      const protocol = parsed.protocol.toLowerCase();
      if (protocol !== 'http:' && protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      // block IP-literal hosts that are private/reserved
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^\[/.test(host)) {
        for (const re of PRIVATE_IP_PATTERNS) if (re.test(host)) return false;
      }
      // block local hostnames
      if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Sanitize any user-supplied URL before it is used in a link/fetch/redirect.
   * Returns null if unsafe.
   */
  function safeUrlOrNull(url) {
    return isSafeUrl(url) ? url.trim() : null;
  }

  // ---------- Encryption (AES-GCM via Web Crypto) ----------
  async function ensureKey() {
    if (masterKey) return masterKey;
    const stored = localStorage.getItem('hotel_enc_key');
    if (stored) {
      try {
        const jwk = JSON.parse(stored);
        masterKey = await crypto.subtle.importKey(
          'jwk', jwk, { name: 'AES-GCM', length: SECURITY_CONFIG.KEY_LENGTH },
          true, ['encrypt', 'decrypt']
        );
        return masterKey;
      } catch (e) {
        masterKey = null;
      }
    }
    masterKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: SECURITY_CONFIG.KEY_LENGTH },
      true, ['encrypt', 'decrypt']
    );
    const jwk = await crypto.subtle.exportKey('jwk', masterKey);
    localStorage.setItem('hotel_enc_key', JSON.stringify(jwk));
    return masterKey;
  }

  async function encryptText(plaintext) {
    if (plaintext === null || plaintext === undefined || plaintext === '') return plaintext;
    const key = await ensureKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = new TextEncoder();
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv }, key, enc.encode(String(plaintext))
    );
    return JSON.stringify({ iv: ab2b64(iv), ct: ab2b64(cipher) });
  }

  async function decryptText(encrypted) {
    if (encrypted === null || encrypted === undefined || encrypted === '') return encrypted;
    let parsed;
    try {
      parsed = typeof encrypted === 'string' ? JSON.parse(encrypted) : encrypted;
    } catch (e) {
      return encrypted; // not an encrypted payload -> treat as legacy plaintext
    }
    if (!parsed || typeof parsed.iv !== 'string' || typeof parsed.ct !== 'string') {
      return encrypted; // not encrypted format
    }
    const key = await ensureKey();
    try {
      const dec = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: b642ab(parsed.iv) }, key, b642ab(parsed.ct)
      );
      return new TextDecoder().decode(dec);
    } catch (e) {
      return encrypted; // decryption failed -> return as-is
    }
  }

  async function encryptFields(obj, fields) {
    if (!obj || typeof obj !== 'object') return obj;
    const out = { ...obj };
    for (const f of fields) {
      if (out[f] !== undefined && out[f] !== null && out[f] !== '') {
        out[f] = await encryptText(out[f]);
      }
    }
    return out;
  }

  async function decryptFields(obj, fields) {
    if (!obj || typeof obj !== 'object') return obj;
    const out = { ...obj };
    for (const f of fields) {
      if (out[f] !== undefined && out[f] !== null && out[f] !== '') {
        out[f] = await decryptText(out[f]);
      }
    }
    return out;
  }

  // Sensitive guest PII fields that must be encrypted at rest.
  const SENSITIVE_FIELDS = ['phone', 'email', 'serialNo', 'notes', 'aadharFront', 'aadharBack', 'signature'];

  // ---------- Session / device tracking ----------
  function getDeviceId() {
    let id = localStorage.getItem('hotel_device_id');
    if (!id) {
      const rnd = (typeof crypto.randomUUID === 'function')
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
      id = 'dev_' + rnd;
      localStorage.setItem('hotel_device_id', id);
    }
    return id;
  }

  async function createSession(username, role) {
    const deviceId = getDeviceId();
    const sessionId = 'sess_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    const loginAt = new Date().toISOString();
    const session = {
      sessionId,
      deviceId,
      username,
      role,
      loginAt,
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      active: true
    };
    currentSession = session;
    sessionStorage.setItem('hotel_session', JSON.stringify(session));
    // persist device session to Firestore
    try {
      await db.collection('deviceSessions').doc(sessionId).set(session);
      await deactivateSiblingSessions(deviceId, username, sessionId);
    } catch (e) {
      console.warn('Security: could not persist device session', e);
    }
    return session;
  }

  async function deactivateSiblingSessions(deviceId, username, excludeId) {
    try {
      const snap = await db.collection('deviceSessions')
        .where('deviceId', '==', deviceId)
        .where('username', '==', username)
        .where('active', '==', true)
        .get();
      const batch = db.batch();
      snap.forEach(doc => {
        if (doc.id !== excludeId) {
          batch.update(doc.ref, { active: false, loggedOutAt: new Date().toISOString() });
        }
      });
      await batch.commit();
    } catch (e) { /* ignore */ }
  }

  async function loadSession() {
    const raw = sessionStorage.getItem('hotel_session');
    if (!raw) return null;
    try {
      const s = JSON.parse(raw);
      const now = Date.now();
      if (new Date(s.loginAt).getTime() + SECURITY_CONFIG.SESSION_TTL_MS < now) {
        logout();
        return null;
      }
      currentSession = s;
      return s;
    } catch (e) {
      return null;
    }
  }

  async function getLoggedInDevices(username) {
    try {
      const snap = await db.collection('deviceSessions')
        .where('username', '==', username)
        .orderBy('loginAt', 'desc')
        .get();
      return snap.docs.map(d => d.data());
    } catch (e) {
      return [];
    }
  }

  async function revokeDevice(sessionId) {
    try {
      await db.collection('deviceSessions').doc(sessionId).update({
        active: false,
        revokedAt: new Date().toISOString()
      });
      if (currentSession && currentSession.sessionId === sessionId) {
        logout();
      }
    } catch (e) {
      console.warn('Security: revoke failed', e);
    }
  }

  // Revoke every active session for a username (e.g. after room checkout).
  async function revokeSessionsForUser(username, reason) {
    if (!username) return;
    try {
      const snap = await db.collection('deviceSessions')
        .where('username', '==', username)
        .where('active', '==', true)
        .get();
      const batch = db.batch();
      snap.forEach(doc => {
        batch.update(doc.ref, {
          active: false,
          revokedAt: new Date().toISOString(),
          revokedReason: reason || 'revoked'
        });
      });
      await batch.commit();
      if (currentSession && currentSession.username === username) {
        logout('Your stay has ended. Thank you for staying with us!');
      }
    } catch (e) {
      console.warn('Security: revokeSessionsForUser failed', e);
    }
  }

  // Subscribe to a session doc; calls onInactive when it is revoked.
  function watchSession(sessionId, onInactive) {
    try {
      return db.collection('deviceSessions').doc(sessionId).onSnapshot(doc => {
        if (doc.exists) {
          const data = doc.data();
          if (data.active === false) onInactive(data);
        }
      }, () => {});
    } catch (e) {
      return null;
    }
  }

  function logout(message) {
    currentSession = null;
    sessionStorage.removeItem('hotel_session');
    if (message) sessionStorage.setItem('hotel_logout_message', message);
    location.href = 'index.html';
  }

  function getCurrentSession() { return currentSession; }
  function isAuthenticated() { return !!currentSession; }

  return {
    SECURITY_CONFIG,
    checkRateLimit,
    recordFailure,
    clearRateLimit,
    isSafeUrl,
    safeUrlOrNull,
    encryptText,
    decryptText,
    ensureKey,
    encryptFields,
    decryptFields,
    SENSITIVE_FIELDS,
    getDeviceId,
    createSession,
    loadSession,
    logout,
    getCurrentSession,
    isAuthenticated,
    getLoggedInDevices,
    revokeDevice,
    revokeSessionsForUser,
    watchSession,
    SESSION_TTL_MS: SECURITY_CONFIG.SESSION_TTL_MS
  };
})();
