// Rooms are seeded WITHOUT prices: rates change through the day, so staff type
// the price per night manually on every booking (it is stored on the booking).
const ROOMS_DATA = [
    { number: '101', type: 'AC', bedType: 'Double' },
    { number: '102', type: 'AC', bedType: 'Double' },
    { number: '103', type: 'AC', bedType: 'Double' },
    { number: '104', type: 'AC', bedType: 'Double' },
    { number: '105', type: 'Non-AC', bedType: 'Double' },
    { number: '106', type: 'Non-AC', bedType: 'Double' },
    { number: '107', type: 'Non-AC', bedType: 'Double' },
    { number: '108', type: 'Non-AC', bedType: 'Double' },
    { number: '201', type: 'AC', bedType: 'Double' },
    { number: '202', type: 'AC', bedType: 'Double' },
    { number: '203', type: 'AC', bedType: 'Double' },
    { number: '204', type: 'AC', bedType: 'Double' },
    { number: '205', type: 'Non-AC', bedType: 'Double' },
    { number: '206', type: 'Non-AC', bedType: 'Double' },
    { number: '301', type: 'Non-AC', bedType: 'Single' },
    { number: '302', type: 'Non-AC', bedType: 'Double' },
    { number: '303', type: 'Non-AC', bedType: 'Double' }
];

let cachedRooms = [];
let cachedGuests = [];
let cachedBookings = [];
let cachedCheckouts = [];

async function initRooms(options) {
    const skipDedupe = options === true || (options && options.skipDedupe);
    const snapshot = await db.collection('rooms').get();

    if (snapshot.empty) {
        // Seed with deterministic document ids ("room_<number>") so concurrent
        // first-loads can never create duplicate rooms.
        const batch = db.batch();
        ROOMS_DATA.forEach(r => {
            const ref = db.collection('rooms').doc('room_' + r.number);
            batch.set(ref, {
                id: ref.id,
                number: r.number,
                type: r.type,
                bedType: r.bedType,
                status: 'available'
            });
        });
        await batch.commit();
        const newSnapshot = await db.collection('rooms').get();
        cachedRooms = newSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        return cachedRooms;
    }

    // Guest sessions only need the room list for their own room; skip the
    // admin-side duplicate cleanup (which reads every booking & request).
    if (skipDedupe) {
        cachedRooms = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        return cachedRooms;
    }

    // Group documents by room number to detect duplicates.
    const groups = new Map();
    snapshot.docs.forEach(doc => {
        const data = doc.data();
        const key = String(data.number);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ docId: doc.id, ref: doc.ref, data });
    });

    // Check whether duplicate room numbers actually exist before reading
    // bookings & requests (avoids two extra full-collection scans every load).
    let hasDuplicates = false;
    groups.forEach(entries => { if (entries.length > 1) hasDuplicates = true; });
    if (!hasDuplicates) {
        cachedRooms = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        return cachedRooms;
    }

    // Load bookings/requests so we can keep the referenced room doc and
    // remap references away from duplicates that get deleted.
    let bookingsSnap = null;
    let requestsSnap = null;
    try { bookingsSnap = await db.collection('bookings').get(); } catch (e) { /* ignore */ }
    try { requestsSnap = await db.collection('requests').get(); } catch (e) { /* ignore */ }

    const refCounts = {};
    if (bookingsSnap) bookingsSnap.forEach(d => {
        const b = d.data();
        if (b.roomId) refCounts[b.roomId] = (refCounts[b.roomId] || 0) + 1;
    });
    if (requestsSnap) requestsSnap.forEach(d => {
        const r = d.data();
        if (r.roomId) refCounts[r.roomId] = (refCounts[r.roomId] || 0) + 1;
    });

    const batch = db.batch();
    let needsCommit = false;
    const remap = {}; // old duplicate room doc id -> canonical id

    groups.forEach(entries => {
        if (entries.length <= 1) return;
        // Prefer the room referenced most, then an occupied one, then first.
        const sorted = entries.slice().sort((a, b) => {
            const ra = refCounts[a.docId] || 0;
            const rb = refCounts[b.docId] || 0;
            if (ra !== rb) return rb - ra;
            const oa = a.data.status === 'occupied' ? 1 : 0;
            const ob = b.data.status === 'occupied' ? 1 : 0;
            return ob - oa;
        });
        const keep = sorted[0];
        for (let i = 1; i < sorted.length; i++) {
            remap[sorted[i].docId] = keep.docId;
            batch.delete(sorted[i].ref);
            needsCommit = true;
        }
    });

    if (needsCommit) {
        Object.keys(remap).forEach(oldId => {
            const keepId = remap[oldId];
            if (bookingsSnap) bookingsSnap.forEach(d => {
                if (d.data().roomId === oldId) batch.update(d.ref, { roomId: keepId });
            });
            if (requestsSnap) requestsSnap.forEach(d => {
                if (d.data().roomId === oldId) batch.update(d.ref, { roomId: keepId });
            });
        });
        await batch.commit();

        // Update in-memory references too.
        Object.keys(remap).forEach(oldId => {
            const newId = remap[oldId];
            cachedBookings.forEach(b => { if (b.roomId === oldId) b.roomId = newId; });
            if (typeof cachedRequests !== 'undefined') {
                cachedRequests.forEach(r => { if (r.roomId === oldId) r.roomId = newId; });
            }
        });
    }

    const roomsSnap = needsCommit ? await db.collection('rooms').get() : snapshot;
    cachedRooms = roomsSnap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    return cachedRooms;
}

function getRooms() {
    return cachedRooms;
}

function getRoomById(id) {
    return cachedRooms.find(r => r.id === id);
}

function getRoomByNumber(number) {
    return cachedRooms.find(r => r.number === number);
}

async function updateRoomStatus(roomId, status) {
    await db.collection('rooms').doc(roomId).update({ status });
    const room = cachedRooms.find(r => r.id === roomId);
    if (room) room.status = status;
}

async function saveRoomDetails(roomId, updates) {
    // Room rates are not stored on rooms anymore; only type & bed type.
    const clean = {
        type: updates.type,
        bedType: updates.bedType
    };
    await db.collection('rooms').doc(roomId).update(clean);
    const room = cachedRooms.find(r => r.id === roomId);
    if (room) Object.assign(room, clean);
}

// Keep activeRoomEmail synced on guest docs so Firestore rules can strictly
// isolate guest reads when Firebase Auth mode is enabled.
async function setGuestsActiveRoomEmail(guestIds, roomEmail) {
    const ids = Array.from(new Set((guestIds || []).filter(Boolean)));
    if (ids.length === 0) return;
    try {
        const batch = db.batch();
        ids.forEach(id => {
            batch.update(db.collection('guests').doc(id), { activeRoomEmail: roomEmail || '' });
            const g = cachedGuests.find(x => x.id === id);
            if (g) g.activeRoomEmail = roomEmail || '';
        });
        await batch.commit();
    } catch (e) { /* ignore if doc missing */ }
}

async function getGuests() {
    const snapshot = await db.collection('guests').get();
    const decrypted = [];
    for (const doc of snapshot.docs) {
        decrypted.push(await Security.decryptFields(doc.data(), Security.SENSITIVE_FIELDS));
    }
    cachedGuests = decrypted;
    return cachedGuests;
}

// Guest portal: load ONLY the guest documents linked to this booking, so a
// guest can never see a previous or different guest's details.
async function getGuestsForBooking(guestIds) {
    const loaded = [];
    const seen = new Set();
    for (const id of (guestIds || [])) {
        if (!id || seen.has(id)) continue;
        seen.add(id);
        try {
            const snap = await db.collection('guests').doc(id).get();
            if (snap.exists) {
                loaded.push(await Security.decryptFields(snap.data(), Security.SENSITIVE_FIELDS));
            }
        } catch (e) {
            console.warn('Could not load guest for booking', id, e);
        }
    }
    cachedGuests = loaded;
    return cachedGuests;
}

function getGuestById(id) {
    return cachedGuests.find(g => g.id === id);
}

async function saveGuestData(guest) {
    const preserveLocked = Security.SENSITIVE_FIELDS.some(f =>
        guest[f] === SECURITY_CONFIG.UNDECRYPTABLE_LABEL ||
        (Boolean(guest[f + 'Locked']) && (guest[f] === undefined || guest[f] === null || guest[f] === ''))
    );
    const toPersist = await Security.encryptFields(guest, Security.SENSITIVE_FIELDS);
    if (preserveLocked) {
        await db.collection('guests').doc(guest.id).set(toPersist, { merge: true });
    } else {
        await db.collection('guests').doc(guest.id).set(toPersist);
    }
    // keep cache in plaintext (and preserve locked markers for fields left untouched)
    const index = cachedGuests.findIndex(g => g.id === guest.id);
    if (index !== -1) {
        cachedGuests[index] = guest;
    } else {
        cachedGuests.push(guest);
    }
}

async function deleteGuestData(id) {
    await db.collection('guests').doc(id).delete();
    cachedGuests = cachedGuests.filter(g => g.id !== id);
}

async function getBookings() {
    const snapshot = await db.collection('bookings').get();
    cachedBookings = snapshot.docs.map(doc => doc.data());
    return cachedBookings;
}

function getBookingById(id) {
    return cachedBookings.find(b => b.id === id);
}

async function saveBookingData(booking) {
    await db.collection('bookings').doc(booking.id).set(booking);
    const index = cachedBookings.findIndex(b => b.id === booking.id);
    if (index !== -1) {
        cachedBookings[index] = booking;
    } else {
        cachedBookings.push(booking);
    }
}

async function deleteBookingData(id) {
    await db.collection('bookings').doc(id).delete();
    cachedBookings = cachedBookings.filter(b => b.id !== id);
}

async function getActiveBookings() {
    const today = getToday();
    const bookings = await getBookings();
    return bookings.filter(b =>
        (b.status === 'Confirmed' || b.status === 'Checked-In') &&
        b.checkOut >= today
    );
}

function getBookingStatus(b) {
    const today = getToday();
    if (b.checkIn > today) return 'upcoming';
    if (b.checkOut < today) return 'checked-out';
    return 'checked-in';
}

function findBookingConflict(bookings, roomId, checkIn, checkOut, excludeBookingId) {
    return (bookings || []).find(b =>
        b.roomId === roomId &&
        b.id !== excludeBookingId &&
        b.status !== 'Cancelled' &&
        b.status !== 'Checked-Out' &&
        checkIn < b.checkOut &&
        checkOut > b.checkIn
    ) || null;
}

// Synchronous check against cachedBookings (used for instant room dropdown filtering).
function roomHasBookingConflict(roomId, checkIn, checkOut, excludeBookingId) {
    if (!checkIn || !checkOut || checkOut <= checkIn) return null;
    return findBookingConflict(cachedBookings, roomId, checkIn, checkOut, excludeBookingId);
}

async function isRoomAvailable(roomId, checkIn, checkOut, excludeBookingId) {
    let bookings = cachedBookings;
    try {
        const snap = await db.collection('bookings').where('roomId', '==', roomId).get();
        bookings = snap.docs.map(d => d.data());
    } catch (e) { /* fall back to cachedBookings */ }
    const conflict = findBookingConflict(bookings, roomId, checkIn, checkOut, excludeBookingId);
    return { available: !conflict, conflict };
}

async function updateRoomStatusesFromBookings() {
    const today = getToday();
    const bookings = cachedBookings.length > 0 ? cachedBookings : await getBookings();

    const batch = db.batch();
    let dirty = false;
    cachedRooms.forEach(room => {
        const activeBooking = bookings.find(b =>
            b.roomId === room.id &&
            b.status !== 'Cancelled' &&
            b.status !== 'Checked-Out' &&
            today >= b.checkIn &&
            today <= b.checkOut
        );

        let newStatus;
        if (activeBooking) {
            newStatus = 'occupied';
        } else if (room.status === 'occupied') {
            newStatus = 'available';
        } else {
            return;
        }

        if (room.status !== newStatus) {
            room.status = newStatus;
            batch.update(db.collection('rooms').doc(room.id), { status: newStatus });
            dirty = true;
        }
    });

    if (dirty) await batch.commit();
}

async function getCheckouts() {
    const snapshot = await db.collection('checkouts').get();
    cachedCheckouts = snapshot.docs.map(doc => doc.data());
    return cachedCheckouts;
}

async function saveCheckoutData(checkout) {
    await db.collection('checkouts').doc(checkout.id).set(checkout);
    cachedCheckouts.push(checkout);
}

async function updateBookingStatus(bookingId, status) {
    if (!bookingId) return;
    await db.collection('bookings').doc(bookingId).update({ status });
    const booking = cachedBookings.find(b => b.id === bookingId);
    if (booking) booking.status = status;
}

/* ============================================================================
   Guest requests channel (towel, water, chai, checkout)
   ============================================================================ */

let cachedRequests = [];

async function getRequests() {
    const snapshot = await db.collection('requests').get();
    cachedRequests = snapshot.docs.map(doc => doc.data());
    return cachedRequests;
}

// Guest portal: load only the requests belonging to this booking (never the
// whole requests collection, which also holds other rooms' data).
async function getRequestsForBooking(bookingId, roomNumber) {
    if (!bookingId) { cachedRequests = []; return cachedRequests; }
    let query = db.collection('requests').where('bookingId', '==', bookingId);
    if (roomNumber !== undefined && roomNumber !== null && roomNumber !== '') {
        query = query.where('roomNumber', '==', String(roomNumber));
    }
    const snapshot = await query.get();
    cachedRequests = snapshot.docs.map(doc => doc.data());
    return cachedRequests;
}

async function createRequest(request) {
    await db.collection('requests').doc(request.id).set(request);
    // The realtime listener may already have refreshed the cache with this doc.
    if (!cachedRequests.some(r => r.id === request.id)) cachedRequests.push(request);
    return request;
}

async function updateRequestStatus(requestId, status, staffNote) {
    const updates = { status };
    const now = new Date().toISOString();
    if (status === 'confirmed') updates.confirmedAt = now;
    if (status === 'done') updates.resolvedAt = now;
    if (staffNote !== undefined) updates.staffNote = staffNote;
    await db.collection('requests').doc(requestId).update(updates);
    const r = cachedRequests.find(x => x.id === requestId);
    if (r) {
        r.status = status;
        if (updates.confirmedAt) r.confirmedAt = updates.confirmedAt;
        if (updates.resolvedAt) r.resolvedAt = updates.resolvedAt;
        if (staffNote !== undefined) r.staffNote = staffNote;
    }
}

async function deleteRequestData(requestId) {
    await db.collection('requests').doc(requestId).delete();
    cachedRequests = cachedRequests.filter(r => r.id !== requestId);
}

// Mark a complaint as done AND delete its photo from the document to free
// Firestore storage. The complaint is then hidden from the admin & guest lists.
async function completeComplaintData(requestId) {
    const resolvedAt = new Date().toISOString();
    await db.collection('requests').doc(requestId).update({
        status: 'done',
        resolvedAt,
        image: firebase.firestore.FieldValue.delete()
    });
    const r = cachedRequests.find(x => x.id === requestId);
    if (r) { r.status = 'done'; r.resolvedAt = resolvedAt; r.image = ''; }
}

// Safety sweep: any done complaint that still has a photo stored (e.g. from
// before this cleanup existed) gets its photo removed on load.
async function purgeResolvedComplaintImages() {
    const stale = cachedRequests.filter(r => r.type === 'complaint' && r.status === 'done' && r.image);
    for (const r of stale) {
        try {
            await db.collection('requests').doc(r.id).update({
                image: firebase.firestore.FieldValue.delete()
            });
            r.image = '';
        } catch (e) { /* ignore individual cleanup errors */ }
    }
}

/* ============================================================================
   Front-desk shift handoff notes (admin only)
   ============================================================================ */

let cachedShiftNotes = [];

async function getShiftNotes() {
    try {
        const snapshot = await db.collection('shiftNotes').get();
        cachedShiftNotes = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    } catch (e) {
        console.warn('Could not load shift notes', e);
        cachedShiftNotes = [];
    }
    return cachedShiftNotes;
}

async function saveShiftNoteData(note) {
    await db.collection('shiftNotes').doc(note.id).set(note);
    const idx = cachedShiftNotes.findIndex(n => n.id === note.id);
    if (idx !== -1) cachedShiftNotes[idx] = note;
    else cachedShiftNotes.push(note);
    return note;
}

async function updateShiftNoteData(noteId, updates) {
    await db.collection('shiftNotes').doc(noteId).update(updates);
    const n = cachedShiftNotes.find(x => x.id === noteId);
    if (n) Object.assign(n, updates);
}

async function deleteShiftNoteData(noteId) {
    await db.collection('shiftNotes').doc(noteId).delete();
    cachedShiftNotes = cachedShiftNotes.filter(n => n.id !== noteId);
}

/* ============================================================================
   Activity / Audit Log (tracks adds, edits, deletes, check-outs & requests)
   ============================================================================ */

let cachedActivityLog = [];

async function getActivityLog() {
    try {
        const snapshot = await db.collection('activityLog').orderBy('createdAt', 'desc').limit(500).get();
        cachedActivityLog = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    } catch (e) {
        try {
            const snapshot = await db.collection('activityLog').get();
            cachedActivityLog = snapshot.docs
                .map(doc => ({ ...doc.data(), id: doc.id }))
                .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
                .slice(0, 500);
        } catch (err) {
            console.warn('Could not load activity log', err);
            cachedActivityLog = [];
        }
    }
    return cachedActivityLog;
}

// actorOverride lets login failures / signed-out events record who they were about.
async function logActivity(action, details, actorOverride) {
    try {
        const session = (typeof authSession !== 'undefined' && authSession)
            ? authSession
            : (typeof Security !== 'undefined' && Security.getCurrentSession ? Security.getCurrentSession() : null);
        const actor = (actorOverride && (actorOverride.username || actorOverride.role)) ? actorOverride : session;
        const entry = {
            id: generateId(),
            actor: (actor && actor.username) ? actor.username : 'system',
            role: (actor && actor.role) ? actor.role : 'system',
            action: String(action || 'Activity'),
            details: String(details || ''),
            createdAt: new Date().toISOString()
        };
        await db.collection('activityLog').doc(entry.id).set(entry);
        cachedActivityLog.unshift(entry);
        if (cachedActivityLog.length > 500) cachedActivityLog.length = 500;
    } catch (e) {
        console.warn('Activity log write skipped', e);
    }
}
