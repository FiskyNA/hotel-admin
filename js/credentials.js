// ============================================================================
// Hotel Admin - Credentials
// Staff accounts (admin / creator) use a fixed password.
// Room accounts (room101 ... room303) have NO fixed password: each guest signs
// in with the 6-digit code generated for the booking that is active right now
// (stored on the booking as roomPin and shown to staff in the booking / room
// details). When the stay ends the code stops working, so a previous guest can
// never open the next guest's portal.
// ============================================================================

const HOTEL_CREDENTIALS = {
  // Admin - full control over check-in, bookings, guests and all features
  admin: {
    password: 'Admin@Hotel#2026',
    role: 'admin',
    displayName: 'Hotel Administrator'
  },
  // Creator - full admin access
  creator: {
    password: 'dev6',
    role: 'admin',
    displayName: 'Creator'
  },
  // Room accounts - login username only; password comes from the active booking's roomPin
  room101: { role: 'guest', displayName: 'Room 101' },
  room102: { role: 'guest', displayName: 'Room 102' },
  room103: { role: 'guest', displayName: 'Room 103' },
  room104: { role: 'guest', displayName: 'Room 104' },
  room105: { role: 'guest', displayName: 'Room 105' },
  room106: { role: 'guest', displayName: 'Room 106' },
  room107: { role: 'guest', displayName: 'Room 107' },
  room108: { role: 'guest', displayName: 'Room 108' },
  room201: { role: 'guest', displayName: 'Room 201' },
  room202: { role: 'guest', displayName: 'Room 202' },
  room203: { role: 'guest', displayName: 'Room 203' },
  room204: { role: 'guest', displayName: 'Room 204' },
  room205: { role: 'guest', displayName: 'Room 205' },
  room206: { role: 'guest', displayName: 'Room 206' },
  room301: { role: 'guest', displayName: 'Room 301' },
  room302: { role: 'guest', displayName: 'Room 302' },
  room303: { role: 'guest', displayName: 'Room 303' }
};

/**
 * Look up credential for a username.
 * @returns {object|null} { password?, role, displayName } or null
 */
function getCredential(username) {
  if (!username || typeof username !== 'string') return null;
  const u = username.trim().toLowerCase().replace(/\s+/g, '');
  return HOTEL_CREDENTIALS[u] || null;
}

/**
 * Validate that a username is a properly formed room id or admin.
 */
function isValidAccountId(username) {
  if (!username) return false;
  const u = username.trim().toLowerCase().replace(/\s+/g, '');
  if (u === 'admin' || u === 'creator') return true;
  return /^room\d+$/.test(u) && Boolean(HOTEL_CREDENTIALS[u]);
}

/**
 * Is the account an admin (direct control of check-in & features)?
 */
function isAdminAccount(username) {
  const cred = getCredential(username);
  return Boolean(cred && cred.role === 'admin');
}

/**
 * List all configured room ids.
 */
function listRoomIds() {
  return Object.keys(HOTEL_CREDENTIALS).filter(k => k.startsWith('room'));
}
