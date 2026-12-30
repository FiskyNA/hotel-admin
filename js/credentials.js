// ============================================================================
// Hotel Admin - Credentials
// Room IDs are named room{number} (e.g. room301). Each room has a unique password.
// Admin account has direct control over check-in and all features.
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
  // Room accounts - id is room{number}, password follows class{number}
  room101: { password: 'class101', role: 'guest', displayName: 'Room 101' },
  room102: { password: 'class102', role: 'guest', displayName: 'Room 102' },
  room103: { password: 'class103', role: 'guest', displayName: 'Room 103' },
  room104: { password: 'class104', role: 'guest', displayName: 'Room 104' },
  room105: { password: 'class105', role: 'guest', displayName: 'Room 105' },
  room106: { password: 'class106', role: 'guest', displayName: 'Room 106' },
  room107: { password: 'class107', role: 'guest', displayName: 'Room 107' },
  room108: { password: 'class108', role: 'guest', displayName: 'Room 108' },
  room201: { password: 'class201', role: 'guest', displayName: 'Room 201' },
  room202: { password: 'class202', role: 'guest', displayName: 'Room 202' },
  room203: { password: 'class203', role: 'guest', displayName: 'Room 203' },
  room204: { password: 'class204', role: 'guest', displayName: 'Room 204' },
  room205: { password: 'class205', role: 'guest', displayName: 'Room 205' },
  room206: { password: 'class206', role: 'guest', displayName: 'Room 206' },
  room301: { password: 'class301', role: 'guest', displayName: 'Room 301' },
  room302: { password: 'class302', role: 'guest', displayName: 'Room 302' },
  room303: { password: 'class303', role: 'guest', displayName: 'Room 303' }
};

/**
 * Look up credential for a username.
 * @returns {object|null} { password, role, displayName } or null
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
