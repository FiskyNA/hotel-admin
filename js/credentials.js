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
  // Room accounts - id is room{number}, password unique per room
  room101: { password: 'enter101@Alpha',  role: 'guest', displayName: 'Room 101' },
  room102: { password: 'enter102#Bravo',  role: 'guest', displayName: 'Room 102' },
  room103: { password: 'enter103$Charlie',role: 'guest', displayName: 'Room 103' },
  room104: { password: 'enter104%Delta',  role: 'guest', displayName: 'Room 104' },
  room105: { password: 'enter105^Echo',   role: 'guest', displayName: 'Room 105' },
  room106: { password: 'enter106&Foxtrot',role: 'guest', displayName: 'Room 106' },
  room107: { password: 'enter107*Golf',   role: 'guest', displayName: 'Room 107' },
  room108: { password: 'enter108(Hotel',  role: 'guest', displayName: 'Room 108' },
  room201: { password: 'enter201)India',  role: 'guest', displayName: 'Room 201' },
  room202: { password: 'enter202_Juliet', role: 'guest', displayName: 'Room 202' },
  room203: { password: 'enter203+Kilo',   role: 'guest', displayName: 'Room 203' },
  room204: { password: 'enter204=Lima',   role: 'guest', displayName: 'Room 204' },
  room205: { password: 'enter205{Mike',   role: 'guest', displayName: 'Room 205' },
  room206: { password: 'enter206}Nov',    role: 'guest', displayName: 'Room 206' },
  room301: { password: 'enter301|Oscar',  role: 'guest', displayName: 'Room 301' },
  room302: { password: 'enter302~Papa',   role: 'guest', displayName: 'Room 302' },
  room303: { password: 'enter303`Quebec', role: 'guest', displayName: 'Room 303' }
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
  if (u === 'admin') return true;
  return /^room\d+$/.test(u) && Boolean(HOTEL_CREDENTIALS[u]);
}

/**
 * Is the account an admin (direct control of check-in & features)?
 */
function isAdminAccount(username) {
  return username && username.trim() === 'admin';
}

/**
 * List all configured room ids.
 */
function listRoomIds() {
  return Object.keys(HOTEL_CREDENTIALS).filter(k => k.startsWith('room'));
}
