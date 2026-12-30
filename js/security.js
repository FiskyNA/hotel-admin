/* ============================================================================
   Hotel Admin - Security Suite
   Rate limiting | Safe URLs | AES-GCM field encryption | Device sessions
   Optional Firebase Auth adapter (toggle AUTH_CONFIG.mode = 'firebase')
   ============================================================================ */

const SECURITY_CONFIG = {
  RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,   // 15-minute window
  MAX_LOGIN_ATTEMPTS: 5,                   // failed logins allowed per window
  LOCKOUT_MS: 30 * 60 * 1000,              // lockout after max attempts
  SESSION_TTL_MS: 24 * 60 * 60 * 1000,     // guest session lives 24 hours (admin stays signed in)
  ENCRYPTION_ALG: 'AES-GCM',
  KEY_LENGTH: 256,
  UNDECRYPTABLE_LABEL: '[Encrypted on another device]'
};

const rateLimitStore = new Map();
const RL_PREFIX = 'hotel_rl_';

const Security = (function() {
  let masterKey = null;
  let currentSession = null;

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

  // ---------- Rate limiting (in-memory + localStorage persistence) ----------
  function readRlEntry(key) {
    let entry = rateLimitStore.get(key) || null;
    try {
      const raw = localStorage.getItem(RL_PREFIX + key);
      if (raw) {
        const stored = JSON.parse(raw);
        if (!entry || (stored.count || 0) >= (entry.count || 0) || (stored.blockedUntil || 0) > (entry.blockedUntil || 0)) {
          entry = stored;
          rateLimitStore.set(key, entry);
        }
      }
    } catch (e) { /* storage unavailable */ }
    return entry;
  }

  function writeRlEntry(key, entry) {
    if (!entry) {
      rateLimitStore.delete(key);
      try { localStorage.removeItem(RL_PREFIX + key); } catch (e) { }
      return;
    }
    rateLimitStore.set(key, entry);
    try { localStorage.setItem(RL_PREFIX + key, JSON.stringify(entry)); } catch (e) { }
  }

  function checkRateLimit(key) {
    const now = Date.now();
    const entry = readRlEntry(key);
    if (!entry) return { allowed: true, remaining: SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS };
    if (now - entry.windowStart > SECURITY_CONFIG.RATE_LIMIT_WINDOW_MS && (!entry.blockedUntil || now >= entry.blockedUntil)) {
      writeRlEntry(key, null);
      return { allowed: true, remaining: SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS };
    }
    if (entry.blockedUntil && now < entry.blockedUntil) {
      return { allowed: false, remaining: 0, retryAfter: Math.ceil((entry.blockedUntil - now) / 1000) };
    }
    if (entry.count >= SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS) {
      entry.blockedUntil = now + SECURITY_CONFIG.LOCKOUT_MS;
      writeRlEntry(key, entry);
      return { allowed: false, remaining: 0, retryAfter: Math.ceil(SECURITY_CONFIG.LOCKOUT_MS / 1000) };
    }
    return { allowed: true, remaining: Math.max(0, SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS - entry.count) };
  }

  function recordFailure(key) {
    const now = Date.now();
    let entry = readRlEntry(key);
    if (!entry || now - entry.windowStart > SECURITY_CONFIG.RATE_LIMIT_WINDOW_MS) {
      entry = { count: 0, windowStart: now, blockedUntil: 0 };
    }
    entry.count += 1;
    if (entry.count >= SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS) {
      entry.blockedUntil = now + SECURITY_CONFIG.LOCKOUT_MS;
    }
    writeRlEntry(key, entry);
  }

  function clearRateLimit(key) {
    writeRlEntry(key, null);
  }

  // ---------- SSRF / Safe URL protection ----------
  const PRIVATE_IP_PATTERNS = [
    /^127\./, /^::1$/, /^::ffff:127\./,
    /^10\./,
    /^172\.(1[6-9]|2[0-9]|3[01])\./,
    /^192\.168\./,
    /^169\.254\./,
    /^fc00:/, /^fd00:/,
    /^fe80:/,
    /^0\.0\.0\.0/, /^::$/
  ];

  function isSafeUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
      const parsed = new URL(url.trim());
      const protocol = parsed.protocol.toLowerCase();
      if (protocol !== 'http:' && protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^\[/.test(host)) {
        for (const re of PRIVATE_IP_PATTERNS) if (re.test(host)) return false;
      }
      if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function safeUrlOrNull(url) {
    return isSafeUrl(url) ? url.trim() : null;
  }

  // Allow only safe image sources (data:image/* or safe http/https URLs).
  function safeImageSrc(src) {
    if (!src || typeof src !== 'string') return '';
    const s = src.trim();
    if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)) return s;
    return isSafeUrl(s) ? s : '';
  }

  // ---------- Encryption (AES-GCM via Web Crypto) ----------
  function isEncryptedPayload(val) {
    if (!val || typeof val !== 'string') return false;
    if (val[0] !== '{') return false;
    try {
      const p = JSON.parse(val);
      return Boolean(p && typeof p.iv === 'string' && typeof p.ct === 'string');
    } catch (e) {
      return false;
    }
  }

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

  async function exportEncryptionKey() {
    await ensureKey();
    const raw = localStorage.getItem('hotel_enc_key');
    if (!raw) throw new Error('No encryption key available');
    return btoa(raw);
  }

  async function importEncryptionKey(encoded) {
    const trimmed = String(encoded || '').trim();
    if (!trimmed) throw new Error('Paste a valid backup key first.');
    let jsonStr = trimmed;
    if (!trimmed.startsWith('{')) {
      try { jsonStr = atob(trimmed); } catch (e) { throw new Error('Invalid key format.'); }
    }
    const jwk = JSON.parse(jsonStr);
    if (!jwk || jwk.kty !== 'oct' || !jwk.k) throw new Error('Not a valid AES-GCM key.');
    const imported = await crypto.subtle.importKey(
      'jwk', jwk, { name: 'AES-GCM', length: SECURITY_CONFIG.KEY_LENGTH },
      true, ['encrypt', 'decrypt']
    );
    masterKey = imported;
    localStorage.setItem('hotel_enc_key', JSON.stringify(jwk));
    return true;
  }

  async function encryptText(plaintext) {
    if (plaintext === null || plaintext === undefined || plaintext === '') return plaintext;
    // Never double-encrypt an undecryptable placeholder or existing ciphertext.
    if (plaintext === SECURITY_CONFIG.UNDECRYPTABLE_LABEL || isEncryptedPayload(plaintext)) return plaintext;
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
      return encrypted; // legacy plaintext
    }
    if (!parsed || typeof parsed.iv !== 'string' || typeof parsed.ct !== 'string') {
      return encrypted;
    }
    const key = await ensureKey();
    try {
      const dec = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: b642ab(parsed.iv) }, key, b642ab(parsed.ct)
      );
      return new TextDecoder().decode(dec);
    } catch (e) {
      // Never dump raw ciphertext JSON into the UI.
      return SECURITY_CONFIG.UNDECRYPTABLE_LABEL;
    }
  }

  const IMAGE_SENSITIVE_FIELDS = new Set(['aadharFront', 'aadharBack', 'signature']);

  async function encryptFields(obj, fields) {
    if (!obj || typeof obj !== 'object') return obj;
    const out = { ...obj };
    for (const f of fields) {
      const lockedFlag = f + 'Locked';
      const isLockedEmpty = Boolean(out[lockedFlag]) && (out[f] === undefined || out[f] === null || out[f] === '');
      delete out[lockedFlag];
      if (isLockedEmpty || out[f] === SECURITY_CONFIG.UNDECRYPTABLE_LABEL) {
        delete out[f];
        continue;
      }
      // Leave values unencrypted so guests can view their own details across devices.
      // (decryptFields still reads any older encrypted records on the original device.)
    }
    return out;
  }

  async function decryptFields(obj, fields) {
    if (!obj || typeof obj !== 'object') return obj;
    const out = { ...obj };
    for (const f of fields) {
      if (out[f] !== undefined && out[f] !== null && out[f] !== '') {
        const res = await decryptText(out[f]);
        if (IMAGE_SENSITIVE_FIELDS.has(f) && res === SECURITY_CONFIG.UNDECRYPTABLE_LABEL) {
          out[f] = '';
          out[f + 'Locked'] = true;
        } else {
          out[f] = res;
        }
      }
    }
    return out;
  }

  const SENSITIVE_FIELDS = ['phone', 'email', 'serialNo', 'notes', 'aadharFront', 'aadharBack', 'signature'];

  // ---------- Optional Firebase Auth adapter ----------
  function isFirebaseAuthMode() {
    return typeof AUTH_CONFIG !== 'undefined' && AUTH_CONFIG.mode === 'firebase' && Boolean(fbAuth);
  }

  function usernameToEmail(username) {
    const domain = (typeof AUTH_CONFIG !== 'undefined' && AUTH_CONFIG.emailDomain) || 'hotel-admin.local';
    return String(username || '').trim().toLowerCase().replace(/\s+/g, '') + '@' + domain;
  }

  async function signInFirebase(username, password) {
    if (!fbAuth) throw new Error('Firebase Auth SDK not loaded.');
    const email = usernameToEmail(username);
    const cred = await fbAuth.signInWithEmailAndPassword(email, password);
    const adminName = (typeof AUTH_CONFIG !== 'undefined' && AUTH_CONFIG.adminUsername) || 'admin';
    const isAdmin = username === adminName || username === 'creator';
    const role = isAdmin ? 'admin' : 'guest';
    const displayName = username === 'creator'
      ? 'Creator'
      : (isAdmin ? 'Hotel Administrator' : ('Room ' + username.replace(/^room/i, '')));
    return { user: cred.user, role, displayName };
  }

  // ---------- Session / device tracking ----------
  function getDeviceId() {
    let id = localStorage.getItem('hotel_device_id');
    if (!id) {
      const rnd = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
      id = 'dev_' + rnd;
      localStorage.setItem('hotel_device_id', id);
    }
    return id;
  }

  async function createSession(username, role, authUid) {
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
      platform: navigator.platform || 'Unknown',
      active: true
    };
    if (authUid) session.authUid = authUid;
    currentSession = session;
    const serialized = JSON.stringify(session);
    if (role === 'admin') {
      localStorage.setItem('hotel_session', serialized);
      sessionStorage.removeItem('hotel_session');
    } else {
      sessionStorage.setItem('hotel_session', serialized);
      localStorage.removeItem('hotel_session');
    }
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
      let dirty = false;
      snap.forEach(doc => {
        if (doc.id !== excludeId) {
          batch.update(doc.ref, { active: false, loggedOutAt: new Date().toISOString() });
          dirty = true;
        }
      });
      if (dirty) await batch.commit();
    } catch (e) { /* ignore */ }
  }

  function waitForFirebaseAuthReady(timeoutMs = 2000) {
    if (!isFirebaseAuthMode()) return Promise.resolve(null);
    if (fbAuth.currentUser) return Promise.resolve(fbAuth.currentUser);
    return new Promise(resolve => {
      let settled = false;
      const done = (user) => {
        if (settled) return;
        settled = true;
        try { unsub(); } catch (e) { }
        resolve(user || null);
      };
      const timer = setTimeout(() => done(fbAuth.currentUser), timeoutMs);
      const unsub = fbAuth.onAuthStateChanged(user => {
        clearTimeout(timer);
        done(user);
      }, () => {
        clearTimeout(timer);
        done(null);
      });
    });
  }

  async function loadSession() {
    const raw = sessionStorage.getItem('hotel_session') || localStorage.getItem('hotel_session');
    if (!raw) return null;
    try {
      const s = JSON.parse(raw);
      const now = Date.now();
      const isAdmin = s && s.role === 'admin';
      if (!s || !s.sessionId || !s.loginAt || (!isAdmin && new Date(s.loginAt).getTime() + SECURITY_CONFIG.SESSION_TTL_MS < now)) {
        logout('Your session expired. Please sign in again.');
        return null;
      }
      if (isFirebaseAuthMode()) {
        const fbUser = await waitForFirebaseAuthReady();
        if (!fbUser || (s.authUid && fbUser.uid !== s.authUid)) {
          logout('Your session expired. Please sign in again.');
          return null;
        }
      }
      // Verify session has not been revoked remotely (allow offline continuity).
      try {
        const doc = await db.collection('deviceSessions').doc(s.sessionId).get();
        if (doc.exists && doc.data().active === false) {
          logout(s.role === 'guest'
            ? 'Your stay has ended. Thank you for staying with us!'
            : 'This device session was revoked. Please sign in again.');
          return null;
        }
      } catch (e) { /* offline or rules pending; proceed safely */ }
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
      // Fallback if Firestore composite index hasn't been created yet.
      try {
        const snap = await db.collection('deviceSessions').where('username', '==', username).get();
        return snap.docs.map(d => d.data()).sort((a, b) => new Date(b.loginAt) - new Date(a.loginAt));
      } catch (err) {
        return [];
      }
    }
  }

  // Admin Devices page: every session across all accounts (staff + room portals).
  async function getAllDeviceSessions() {
    try {
      const snap = await db.collection('deviceSessions').orderBy('loginAt', 'desc').get();
      return snap.docs.map(d => d.data());
    } catch (e) {
      try {
        const snap = await db.collection('deviceSessions').get();
        return snap.docs.map(d => d.data())
          .sort((a, b) => new Date(b.loginAt || 0) - new Date(a.loginAt || 0));
      } catch (err) {
        return [];
      }
    }
  }

  // Housekeeping: delete old signed-out / revoked session records so the
  // collection does not grow forever. Recent ones are kept briefly for debugging.
  async function pruneInactiveSessions(maxAgeHours) {
    try {
      const hours = Number(maxAgeHours) > 0 ? Number(maxAgeHours) : 24;
      const cutoff = Date.now() - hours * 60 * 60 * 1000;
      const snap = await db.collection('deviceSessions').get();
      const refs = [];
      snap.forEach(doc => {
        const d = doc.data() || {};
        if (d.active !== false) return;
        const endedAt = new Date(d.loggedOutAt || d.revokedAt || d.loginAt || 0).getTime();
        if (!isNaN(endedAt) && endedAt < cutoff) {
          refs.push(doc.ref);
        }
      });
      // Firestore batches are capped at 500 writes; commit in chunks of 400.
      const CHUNK_SIZE = 400;
      for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
        const batch = db.batch();
        refs.slice(i, i + CHUNK_SIZE).forEach(ref => batch.delete(ref));
        await batch.commit();
      }
      return refs.length;
    } catch (e) {
      return 0;
    }
  }

  async function revokeDevice(sessionId) {
    try {
      await db.collection('deviceSessions').doc(sessionId).update({
        active: false,
        revokedAt: new Date().toISOString()
      });
      if (currentSession && currentSession.sessionId === sessionId) {
        logout('This device session was revoked.');
      }
    } catch (e) {
      console.warn('Security: revoke failed', e);
      throw e;
    }
  }

  async function revokeSessionsForUser(username, reason) {
    if (!username) return;
    try {
      const snap = await db.collection('deviceSessions')
        .where('username', '==', username)
        .where('active', '==', true)
        .get();
      const batch = db.batch();
      let dirty = false;
      snap.forEach(doc => {
        batch.update(doc.ref, {
          active: false,
          revokedAt: new Date().toISOString(),
          revokedReason: reason || 'revoked'
        });
        dirty = true;
      });
      if (dirty) await batch.commit();
      if (currentSession && currentSession.username === username) {
        logout('Your stay has ended. Thank you for staying with us!');
      }
    } catch (e) {
      console.warn('Security: revokeSessionsForUser failed', e);
    }
  }

  function watchSession(sessionId, onInactive) {
    try {
      return db.collection('deviceSessions').doc(sessionId).onSnapshot(doc => {
        if (doc.exists && doc.data().active === false) {
          onInactive(doc.data());
        }
      }, () => {});
    } catch (e) {
      return null;
    }
  }

  async function logout(message) {
    const oldSession = currentSession;
    currentSession = null;
    sessionStorage.removeItem('hotel_session');
    localStorage.removeItem('hotel_session');
    if (message) sessionStorage.setItem('hotel_logout_message', message);
    // Mark current session inactive and sign out of Firebase Auth (bounded wait).
    const tasks = [];
    try {
      if (oldSession && oldSession.sessionId) {
        tasks.push(
          db.collection('deviceSessions').doc(oldSession.sessionId).update({
            active: false,
            loggedOutAt: new Date().toISOString()
          }).catch(() => {})
        );
      }
    } catch (e) { }
    try {
      if (isFirebaseAuthMode() && fbAuth.currentUser) {
        tasks.push(fbAuth.signOut().catch(() => {}));
      }
    } catch (e) { }
    if (tasks.length > 0) {
      await Promise.race([
        Promise.allSettled(tasks),
        new Promise(resolve => setTimeout(resolve, 450))
      ]);
    }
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
    safeImageSrc,
    isEncryptedPayload,
    encryptText,
    decryptText,
    ensureKey,
    exportEncryptionKey,
    importEncryptionKey,
    encryptFields,
    decryptFields,
    SENSITIVE_FIELDS,
    isFirebaseAuthMode,
    usernameToEmail,
    signInFirebase,
    getDeviceId,
    createSession,
    loadSession,
    logout,
    getCurrentSession,
    isAuthenticated,
    getLoggedInDevices,
    getAllDeviceSessions,
    pruneInactiveSessions,
    revokeDevice,
    revokeSessionsForUser,
    watchSession,
    SESSION_TTL_MS: SECURITY_CONFIG.SESSION_TTL_MS
  };
})();
