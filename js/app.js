let currentGuestAadharFront = null;
let currentGuestAadharBack = null;
let currentGuestSignature = null;
let currentDetailGuestId = null;
let currentRoomId = null;
let currentBookingFilter = 'all';
let draftTimers = {};
let isSaving = false;
let authSession = null;

// Guest portal state (room users)
let guestBooking = null;
let guestRoom = null;
let guestSessionUnsub = null;
let guestCheckInterval = null;

// Complaint (report a problem) modal state
let currentComplaintCategory = null;
let currentComplaintImage = null;
let requestsUnsub = null;

// Complaint categories shown in the guest "File a Complaint" modal
const COMPLAINT_CATEGORIES = {
    electrical:  { label: 'Electrical / Lights', icon: '\uD83D\uDCA1' },
    plumbing:    { label: 'Plumbing / Water',   icon: '\uD83D\uDEBF' },
    ac:          { label: 'AC / Fan / Cooling', icon: '\u2744\uFE0F' },
    cleanliness: { label: 'Cleanliness',        icon: '\uD83E\uDDF9' },
    damage:      { label: 'Broken / Damaged',   icon: '\uD83D\uDD28' },
    other:       { label: 'Other',              icon: '\uD83D\uDCDD' }
};

// ONE text for every login error (no account enumeration)
const LOGIN_ERROR_TEXT = 'Invalid credentials or account locked. Please try again later.';
const GUEST_LOGOUT_TEXT = 'Your stay has ended. Thank you for staying with us!';

function saveDraft(key, data) {
    try {
        localStorage.setItem('draft_' + key, JSON.stringify(data));
    } catch (e) { }
}

function loadDraft(key) {
    try {
        const raw = localStorage.getItem('draft_' + key);
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
}

function clearDraft(key) {
    localStorage.removeItem('draft_' + key);
}

function debounceDraft(key, getFormData, delay = 500) {
    if (draftTimers[key]) clearTimeout(draftTimers[key]);
    draftTimers[key] = setTimeout(() => saveDraft(key, getFormData()), delay);
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentNode) toast.remove();
    }, 3000);
}

function showConfirmDialog(message) {
    return new Promise(resolve => {
        const overlay = document.getElementById('confirmOverlay');
        document.getElementById('confirmMessage').textContent = message;
        overlay.classList.add('active');

        const onOk = () => {
            cleanup();
            resolve(true);
        };
        const onCancel = () => {
            cleanup();
            resolve(false);
        };
        const cleanup = () => {
            overlay.classList.remove('active');
            document.getElementById('confirmOk').removeEventListener('click', onOk);
            document.getElementById('confirmCancel').removeEventListener('click', onCancel);
        };

        document.getElementById('confirmOk').addEventListener('click', onOk);
        document.getElementById('confirmCancel').addEventListener('click', onCancel);
    });
}

function renderBalance(total, advance) {
    const paid = advance || 0;
    const balance = total - paid;
    if (balance <= 0) {
        return '<span class="balance-zero">Paid</span>';
    }
    return '<span class="balance-positive">Rs. ' + balance.toLocaleString('en-IN') + '</span>';
}

document.addEventListener('DOMContentLoaded', async function() {
    setupNavigation();
    setupSidebarToggle();
    setupLogin();
    showLogoutNotice();
    authSession = await Security.loadSession();
    if (!authSession) {
        document.getElementById('loginScreen').classList.add('active');
        document.getElementById('appLayout').style.display = 'none';
        return;
    }
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('appLayout').style.display = 'flex';
    updateTopbar(authSession);
    try {
        await initRooms();
        await loadAllData();
        await updateRoomStatusesFromBookings();
        startRequestsListener();
        if (authSession.role === 'guest') {
            await startGuestSession(authSession);
        } else {
            renderDashboard();
        }
    } catch (err) {
        console.error('Init error:', err);
    }
});

// Live updates for the requests channel (guest + admin) so status changes
// (e.g. a complaint being confirmed) appear without reloading the page.
function startRequestsListener() {
    if (requestsUnsub) { try { requestsUnsub(); } catch (e) { } }
    try {
        requestsUnsub = db.collection('requests').onSnapshot(snapshot => {
            cachedRequests = snapshot.docs.map(doc => doc.data());
            if (!authSession) return;
            if (authSession.role === 'admin') {
                renderAdminRequests();
            } else {
                renderGuestRequests();
            }
        }, () => { /* ignore transient listener errors */ });
    } catch (e) { /* ignore */ }
}

async function loadAllData() {
    await Promise.all([getGuests(), getBookings(), getCheckouts(), getRequests()]);
    // Free storage: strip leftover photos from already-completed complaints.
    try { await purgeResolvedComplaintImages(); } catch (e) { /* ignore */ }
}

function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function() {
            const page = this.dataset.page;
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            this.classList.add('active');
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('page-' + page).classList.add('active');
            closeSidebar();
            if (page === 'dashboard') renderDashboard();
            if (page === 'guests') renderGuests();
            if (page === 'bookings') renderBookings();
            if (page === 'requests') loadRequests();
            if (page === 'devices') loadDevices();
            if (page === 'guest-home') renderGuestHome();
            if (page === 'guest-requests') renderGuestRequests();
        });
    });
}

function setupSidebarToggle() {
    document.getElementById('sidebarToggle').addEventListener('click', function() {
        document.getElementById('sidebar').classList.toggle('active');
        document.getElementById('sidebarOverlay').classList.toggle('active');
    });
}

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('active');
    document.getElementById('sidebarOverlay').classList.remove('active');
}

async function renderDashboard() {
    const guests = cachedGuests;
    const bookings = cachedBookings;
    const rooms = cachedRooms;
    const today = getToday();
    const activeBookings = bookings.filter(b =>
        (b.status === 'Confirmed' || b.status === 'Checked-In') && b.checkOut >= today
    );

    document.getElementById('statTotalGuests').textContent = guests.length;
    document.getElementById('statActiveBookings').textContent = activeBookings.length;
    document.getElementById('statAvailableRooms').textContent = rooms.filter(r => r.status === 'available').length;
    document.getElementById('statOccupiedRooms').textContent = rooms.filter(r => r.status === 'occupied').length;

    renderRoomGrid();
    renderRecentBookings();
    renderTodayActivity();
}

function renderRoomGrid() {
    const rooms = [...cachedRooms].sort((a, b) => {
        const numA = parseInt(a.number);
        const numB = parseInt(b.number);
        if (numA !== numB) return numA - numB;
        return a.number.localeCompare(b.number);
    });
    const grid = document.getElementById('roomGrid');
    grid.innerHTML = rooms.map(room => `
        <div class="room-cell ${room.status}" onclick="openRoomModal('${room.id}')">
            <span class="room-number">${room.number}</span>
            <span class="room-status">${room.status}</span>
        </div>
    `).join('');
}

function renderTodayActivity() {
    const today = getToday();
    const checkins = cachedBookings.filter(b => b.checkIn === today);
    const checkouts = cachedCheckouts.filter(c => c.date === today);

    const checkinContainer = document.getElementById('todayCheckins');
    if (checkins.length === 0) {
        checkinContainer.innerHTML = '<div class="activity-empty">No check-ins today</div>';
    } else {
        checkinContainer.innerHTML = checkins.map(b => {
            const guestIds = b.guestIds || (b.guestId ? [b.guestId] : []);
            const names = guestIds.map(gid => {
                const g = cachedGuests.find(guest => guest.id === gid);
                return g ? g.name : 'Unknown';
            });
            return `
                <div class="activity-item">
                    <span class="activity-name">${names.map(n => escapeHtml(n)).join(', ')}</span>
                    <span class="activity-room">${escapeHtml(b.reference || '-')}</span>
                </div>
            `;
        }).join('');
    }

    const checkoutContainer = document.getElementById('todayCheckouts');
    if (checkouts.length === 0) {
        checkoutContainer.innerHTML = '<div class="activity-empty">No check-outs today</div>';
    } else {
        checkoutContainer.innerHTML = checkouts.map(c => `
            <div class="activity-item">
                <span class="activity-name">Room ${escapeHtml(c.roomNumber)}</span>
                <span class="activity-room">Checked Out</span>
            </div>
        `).join('');
    }
}

function renderRecentBookings() {
    const bookings = cachedBookings;
    const guests = cachedGuests;
    const rooms = cachedRooms;

    const recent = bookings
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);

    const tbody = document.getElementById('recentBookingsBody');
    if (recent.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:20px;">No bookings yet</td></tr>';
        return;
    }

    tbody.innerHTML = recent.map(b => {
        const guestIds = b.guestIds || (b.guestId ? [b.guestId] : []);
        const names = guestIds.map(gid => {
            const g = guests.find(guest => guest.id === gid);
            return g ? g.name : 'Unknown';
        });
        const room = rooms.find(r => r.id === b.roomId);
        return `
            <tr>
                <td><strong>${escapeHtml(b.reference || '-')}</strong></td>
                <td>${names.map(n => escapeHtml(n)).join(', ')}</td>
                <td>${room ? room.number : '-'}</td>
                <td>${formatDisplayDate(b.checkIn)}${b.checkInTime ? ', ' + formatTime12(b.checkInTime) : ''}</td>
                <td>${formatDisplayDate(b.checkOut)}${b.checkOutTime ? ', ' + formatTime12(b.checkOutTime) : ''}</td>
                <td>-</td>
            </tr>
        `;
    }).join('');
}

function renderGuests() {
    const guests = cachedGuests;
    const search = document.getElementById('guestSearch').value.toLowerCase();
    const filtered = guests.filter(g =>
        g.name.toLowerCase().includes(search) ||
        g.phone.includes(search) ||
        (g.serialNo && g.serialNo.toLowerCase().includes(search))
    );

    const tbody = document.getElementById('guestsBody');
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-secondary);padding:20px;">No guests found</td></tr>';
        return;
    }

    tbody.innerHTML = filtered.map(g => `
        <tr>
            <td><span class="clickable-name" onclick="openGuestDetailModal('${g.id}')">${escapeHtml(g.name)}</span></td>
            <td>${escapeHtml(g.phone)}</td>
            <td>${escapeHtml(g.serialNo || '-')}</td>
            <td>
                <button class="btn-icon" onclick="openGuestModal('${g.id}')" title="Edit">&#9998;</button>
                <button class="btn-icon" onclick="deleteGuest('${g.id}')" title="Delete">&#128465;</button>
            </td>
        </tr>
    `).join('');
}

function filterGuests() {
    renderGuests();
}

function setBookingFilter(filter, btn) {
    currentBookingFilter = filter;
    document.querySelectorAll('.booking-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    renderBookings();
}

function renderBookings() {
    const bookings = cachedBookings;
    const guests = cachedGuests;
    const rooms = cachedRooms;
    const search = document.getElementById('bookingSearch').value.toLowerCase();
    const today = getToday();

    let filtered = bookings.filter(b => {
        const guestIds = b.guestIds || (b.guestId ? [b.guestId] : []);
        const hasGuest = guestIds.some(gid => {
            const g = guests.find(guest => guest.id === gid);
            return g && g.name.toLowerCase().includes(search);
        });
        const room = rooms.find(r => r.id === b.roomId);
        const hasRoom = room && room.number.includes(search);
        return !search || hasGuest || hasRoom;
    });

    if (currentBookingFilter === 'upcoming') {
        filtered = filtered.filter(b => b.checkIn > today);
    } else if (currentBookingFilter === 'checked-in') {
        filtered = filtered.filter(b => today >= b.checkIn && today <= b.checkOut);
    } else if (currentBookingFilter === 'checked-out') {
        filtered = filtered.filter(b => b.checkOut < today);
    }

    filtered.sort((a, b) => new Date(b.checkIn) - new Date(a.checkIn));

    const tbody = document.getElementById('bookingsBody');
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text-secondary);padding:20px;">No bookings found</td></tr>';
        return;
    }

    tbody.innerHTML = filtered.map(b => {
        const guestIds = b.guestIds || (b.guestId ? [b.guestId] : []);
        const names = guestIds.map(gid => {
            const g = guests.find(guest => guest.id === gid);
            return g ? g.name : 'Unknown';
        });
        const room = rooms.find(r => r.id === b.roomId);
        const status = b.status || 'Confirmed';
        const isCheckedOut = status === 'Checked-Out';
        const statusOptions = ['Confirmed', 'Checked-In', 'Checked-Out'];
        const statusSelect = isCheckedOut
            ? '<span class="status-badge checked-out">Checked-Out</span>'
            : `<select class="booking-status-select" onchange="changeBookingStatus('${b.id}', this.value)">
                ${statusOptions.map(s => `<option value="${s}" ${s === status ? 'selected' : ''}>${s}</option>`).join('')}
               </select>`;
        return `
            <tr>
                <td><strong>${escapeHtml(b.reference || '-')}</strong></td>
                <td><div class="guest-tags">${names.map(n => `<span class="guest-tag">${escapeHtml(n)}</span>`).join('')}</div></td>
                <td>${room ? room.number : '-'}</td>
                <td>${formatDisplayDate(b.checkIn)}${b.checkInTime ? ', ' + formatTime12(b.checkInTime) : ''}</td>
                <td>${formatDisplayDate(b.checkOut)}${b.checkOutTime ? ', ' + formatTime12(b.checkOutTime) : ''}</td>
                <td>${b.totalPrice > 0 ? 'Rs. ' + b.totalPrice.toLocaleString('en-IN') : '-'}</td>
                <td>${b.totalPrice > 0 ? renderBalance(b.totalPrice, b.advancePaid) : '-'}</td>
                <td>${statusSelect}</td>
                <td>
                    <button class="btn-icon" onclick="openBookingModal('${b.id}')" title="Edit">&#9998;</button>
                    <button class="btn-icon" onclick="deleteBooking('${b.id}')" title="Delete">&#128465;</button>
                </td>
            </tr>
        `;
    }).join('');
}

function filterBookings() {
    renderBookings();
}

async function changeBookingStatus(bookingId, newStatus) {
    await updateBookingStatus(bookingId, newStatus);
    if (newStatus === 'Checked-Out') {
        const booking = getBookingById(bookingId);
        if (booking) {
            const today = getToday();
            const room = getRoomById(booking.roomId);
            const checkout = {
                id: generateId(),
                roomId: booking.roomId,
                roomNumber: room ? room.number : '',
                bookingId: bookingId,
                date: today,
                createdAt: new Date().toISOString()
            };
            await saveCheckoutData(checkout);
            await updateRoomStatus(booking.roomId, 'available');
            if (room && room.number) {
                await Security.revokeSessionsForUser('room' + room.number, 'checkout');
            }
        }
    } else if (newStatus === 'Checked-In') {
        const booking = getBookingById(bookingId);
        if (booking) {
            await updateRoomStatus(booking.roomId, 'occupied');
        }
    }
    await updateRoomStatusesFromBookings();
    showToast('Booking status updated');
    renderRoomGrid();
    renderBookings();
    renderDashboard();
}

function openGuestModal(id) {
    const modal = document.getElementById('guestModal');
    const title = document.getElementById('guestModalTitle');
    const form = document.getElementById('guestForm');

    form.reset();
    document.getElementById('guestId').value = '';
    document.getElementById('frontPreview').style.display = 'none';
    document.getElementById('backPreview').style.display = 'none';
    document.getElementById('signaturePreview').style.display = 'none';
    document.getElementById('frontPlaceholder').style.display = 'flex';
    document.getElementById('backPlaceholder').style.display = 'flex';
    document.getElementById('signaturePlaceholder').style.display = 'flex';
    currentGuestAadharFront = null;
    currentGuestAadharBack = null;
    currentGuestSignature = null;

    if (id) {
        const guest = getGuestById(id);
        if (guest) {
            title.textContent = 'Edit Guest';
            document.getElementById('guestId').value = guest.id;
            document.getElementById('guestName').value = guest.name;
            document.getElementById('guestPhone').value = guest.phone;
            document.getElementById('guestEmail').value = guest.email || '';
            document.getElementById('guestSerialNo').value = guest.serialNo || '';
            document.getElementById('guestNotes').value = guest.notes || '';
            if (guest.aadharFront) {
                currentGuestAadharFront = guest.aadharFront;
                document.getElementById('frontPreview').src = guest.aadharFront;
                document.getElementById('frontPreview').style.display = 'block';
                document.getElementById('frontPlaceholder').style.display = 'none';
            }
            if (guest.aadharBack) {
                currentGuestAadharBack = guest.aadharBack;
                document.getElementById('backPreview').src = guest.aadharBack;
                document.getElementById('backPreview').style.display = 'block';
                document.getElementById('backPlaceholder').style.display = 'none';
            }
            if (guest.signature) {
                currentGuestSignature = guest.signature;
                document.getElementById('signaturePreview').src = guest.signature;
                document.getElementById('signaturePreview').style.display = 'block';
                document.getElementById('signaturePlaceholder').style.display = 'none';
            }
        }
    } else {
        title.textContent = 'Add Guest';
        clearDraft('guest');
    }

    modal.classList.add('active');

    const guestDraftFields = ['guestName', 'guestPhone', 'guestEmail', 'guestSerialNo', 'guestNotes'];
    guestDraftFields.forEach(f => {
        document.getElementById(f).addEventListener('input', () => {
            debounceDraft('guest', () => {
                const d = {};
                guestDraftFields.forEach(k => d[k] = document.getElementById(k).value);
                return d;
            });
        });
    });
}

function closeGuestModal() {
    document.getElementById('guestModal').classList.remove('active');
}

function handleAadharUpload(event, side) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const base64 = e.target.result;
        if (side === 'front') {
            currentGuestAadharFront = base64;
            document.getElementById('frontPreview').src = base64;
            document.getElementById('frontPreview').style.display = 'block';
            document.getElementById('frontPlaceholder').style.display = 'none';
        } else {
            currentGuestAadharBack = base64;
            document.getElementById('backPreview').src = base64;
            document.getElementById('backPreview').style.display = 'block';
            document.getElementById('backPlaceholder').style.display = 'none';
        }
    };
    reader.readAsDataURL(file);
}

function handleSignatureUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        currentGuestSignature = e.target.result;
        document.getElementById('signaturePreview').src = currentGuestSignature;
        document.getElementById('signaturePreview').style.display = 'block';
        document.getElementById('signaturePlaceholder').style.display = 'none';
    };
    reader.readAsDataURL(file);
}

async function saveGuest(event) {
    event.preventDefault();
    if (isSaving) return;
    isSaving = true;

    const id = document.getElementById('guestId').value || generateId();
    const guest = {
        id: id,
        name: document.getElementById('guestName').value.trim(),
        phone: document.getElementById('guestPhone').value.trim(),
        email: document.getElementById('guestEmail').value.trim(),
        serialNo: document.getElementById('guestSerialNo').value.trim(),
        aadharFront: currentGuestAadharFront,
        aadharBack: currentGuestAadharBack,
        signature: currentGuestSignature,
        notes: document.getElementById('guestNotes').value.trim(),
        createdAt: getGuestById(id)?.createdAt || new Date().toISOString()
    };

    const isEdit = document.getElementById('guestId').value;
    await saveGuestData(guest);
    clearDraft('guest');
    showToast(isEdit ? 'Guest updated' : 'Guest added');
    isSaving = false;
    closeGuestModal();
    renderGuests();
    renderDashboard();
}

async function deleteGuest(id) {
    if (isSaving) return;
    if (await showConfirmDialog('Are you sure you want to delete this guest?')) {
        isSaving = true;
        await deleteGuestData(id);
        showToast('Guest deleted');
        isSaving = false;
        renderGuests();
        renderDashboard();
    }
}

async function saveBooking(event) {
    event.preventDefault();
    if (isSaving) return;
    isSaving = true;

    const id = document.getElementById('bookingId').value || generateId();
    const roomId = document.getElementById('bookingRoom').value;
    const checkIn = document.getElementById('bookingCheckIn').value;
    const checkOut = document.getElementById('bookingCheckOut').value;
    const guestIds = getSelectedGuestIds();

    const existingBooking = getBookingById(id);
    const booking = {
        id: id,
        reference: existingBooking?.reference || 'HTL-' + String(cachedBookings.length + 1).padStart(3, '0'),
        // Keep the booking's status when editing; new bookings default to Confirmed
        status: existingBooking?.status || 'Confirmed',
        guestIds: guestIds,
        roomId: roomId,
        checkIn: checkIn,
        checkOut: checkOut,
        checkInTime: document.getElementById('bookingCheckInTime').value || '14:00',
        checkOutTime: document.getElementById('bookingCheckOutTime').value || '11:00',
        pricePerNight: parseFloat(document.getElementById('bookingPrice').value) || 0,
        totalPrice: parseFloat(document.getElementById('bookingTotal').value) || 0,
        advancePaid: parseFloat(document.getElementById('bookingAdvance').value) || 0,
        createdAt: getBookingById(id)?.createdAt || new Date().toISOString()
    };

    const isEdit = document.getElementById('bookingId').value;
    await saveBookingData(booking);
    await updateRoomStatusesFromBookings();
    clearDraft('booking');
    showToast(isEdit ? 'Booking updated' : 'Booking added');
    isSaving = false;
    closeBookingModal();
    renderRoomGrid();
    renderBookings();
    renderDashboard();
}

async function deleteBooking(id) {
    if (isSaving) return;
    if (await showConfirmDialog('Are you sure you want to delete this booking?')) {
        isSaving = true;
        await deleteBookingData(id);
        await updateRoomStatusesFromBookings();
        showToast('Booking deleted');
        isSaving = false;
        renderRoomGrid();
        renderBookings();
        renderDashboard();
    }
}

async function saveRoomStatus() {
    if (!currentRoomId || isSaving) return;
    isSaving = true;
    const room = getRoomById(currentRoomId);
    const oldStatus = room ? room.status : '';
    const newStatus = document.getElementById('roomStatusSelect').value;

    if (oldStatus === 'occupied' && newStatus !== 'occupied') {
        const roomNum = room ? room.number : '';
        const activeBooking = cachedBookings.find(b =>
            b.roomId === currentRoomId &&
            getToday() >= b.checkIn &&
            getToday() <= b.checkOut
        );
        const checkout = {
            id: generateId(),
            roomId: currentRoomId,
            roomNumber: roomNum,
            bookingId: activeBooking ? activeBooking.id : null,
            date: getToday(),
            createdAt: new Date().toISOString()
        };
        await saveCheckoutData(checkout);

        if (activeBooking) {
            await updateBookingStatus(activeBooking.id, 'Checked-Out');
        }
        if (roomNum) {
            await Security.revokeSessionsForUser('room' + roomNum, 'checkout');
        }
    }

    await updateRoomStatus(currentRoomId, newStatus);
    showToast('Room status updated');
    closeRoomModal();
    isSaving = false;
    renderRoomGrid();
    renderTodayActivity();
    renderDashboard();
}

function openGuestDetailModal(id) {
    const guest = getGuestById(id);
    if (!guest) return;

    currentDetailGuestId = id;
    const content = document.getElementById('guestDetailContent');
    content.innerHTML = `
        <div class="guest-detail-row">
            <div class="guest-detail-label">Name</div>
            <div class="guest-detail-value">${escapeHtml(guest.name)}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Phone</div>
            <div class="guest-detail-value">${escapeHtml(guest.phone)}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Email</div>
            <div class="guest-detail-value">${escapeHtml(guest.email || '-')}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Serial No</div>
            <div class="guest-detail-value">${escapeHtml(guest.serialNo || '-')}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Notes</div>
            <div class="guest-detail-value">${escapeHtml(guest.notes || '-')}</div>
        </div>
        <div class="guest-detail-photos">
            <h3>Aadhaar Card Photos</h3>
            <div class="aadhar-photos">
                <div class="aadhar-photo-box">
                    <div class="photo-label">Front</div>
                    ${guest.aadharFront
                        ? `<img src="${guest.aadharFront}" alt="Aadhaar Front">`
                        : '<div class="no-photo">No photo uploaded</div>'}
                </div>
                <div class="aadhar-photo-box">
                    <div class="photo-label">Back</div>
                    ${guest.aadharBack
                        ? `<img src="${guest.aadharBack}" alt="Aadhaar Back">`
                        : '<div class="no-photo">No photo uploaded</div>'}
                </div>
            </div>
        </div>
        <div class="guest-detail-photos">
            <h3>Signature</h3>
            <div class="aadhar-photos">
                <div class="aadhar-photo-box">
                    <div class="photo-label">Signature</div>
                    ${guest.signature
                        ? `<img src="${guest.signature}" alt="Signature">`
                        : '<div class="no-photo">No signature uploaded</div>'}
                </div>
            </div>
        </div>
    `;

    document.getElementById('editGuestFromDetail').onclick = function() {
        closeGuestDetailModal();
        openGuestModal(id);
    };

    document.getElementById('deleteGuestFromDetail').onclick = async function() {
        closeGuestDetailModal();
        await deleteGuest(id);
    };

    document.getElementById('guestDetailModal').classList.add('active');
}

function closeGuestDetailModal() {
    document.getElementById('guestDetailModal').classList.remove('active');
    currentDetailGuestId = null;
}

async function openBookingModal(id) {
    const modal = document.getElementById('bookingModal');
    const title = document.getElementById('bookingModalTitle');
    const form = document.getElementById('bookingForm');

    form.reset();
    document.getElementById('bookingId').value = '';
    document.getElementById('bookingPrice').value = '';
    document.getElementById('bookingTotal').value = '';
    document.getElementById('bookingAdvance').value = '';
    document.getElementById('bookingGuestSearch').value = '';
    document.getElementById('bookingGuestFilter').value = 'never-booked';
    document.getElementById('autoTotal').checked = true;
    document.getElementById('bookingTotal').readOnly = true;
    document.getElementById('bookingTotal').style.background = 'var(--bg-primary)';
    currentRoomFilter = 'all';
    document.querySelectorAll('#roomFilterChips .chip').forEach(c => c.classList.remove('active'));
    document.querySelector('#roomFilterChips .chip').classList.add('active');

    populateGuestCheckboxes([]);
    populateRoomDropdown();

    if (id) {
        const booking = getBookingById(id);
        if (booking) {
            title.textContent = 'Edit Booking';
            document.getElementById('bookingId').value = booking.id;
            const guestIds = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            document.getElementById('bookingGuestFilter').value = 'all';
            populateGuestCheckboxes(guestIds);
            document.getElementById('bookingRoom').value = booking.roomId;
            document.getElementById('bookingCheckIn').value = booking.checkIn;
            document.getElementById('bookingCheckOut').value = booking.checkOut;
            document.getElementById('bookingCheckInTime').value = booking.checkInTime || '14:00';
            document.getElementById('bookingCheckOutTime').value = booking.checkOutTime || '11:00';
            document.getElementById('bookingPrice').value = booking.pricePerNight || '';
            document.getElementById('bookingTotal').value = booking.totalPrice || '';
            document.getElementById('bookingAdvance').value = booking.advancePaid || '';
        }
    } else {
        title.textContent = 'Add Booking';
        const draft = loadDraft('booking');
        if (draft) {
            document.getElementById('bookingRoom').value = draft.roomId || '';
            document.getElementById('bookingCheckIn').value = draft.checkIn || '';
            document.getElementById('bookingCheckOut').value = draft.checkOut || '';
            document.getElementById('bookingCheckInTime').value = draft.checkInTime || '14:00';
            document.getElementById('bookingCheckOutTime').value = draft.checkOutTime || '11:00';
            document.getElementById('bookingPrice').value = draft.pricePerNight || '';
            document.getElementById('bookingTotal').value = draft.totalPrice || '';
            document.getElementById('bookingAdvance').value = draft.advancePaid || '';
            if (draft.guestIds) populateGuestCheckboxes(draft.guestIds);
        }
    }

    modal.classList.add('active');

    const bookingDraftFields = ['bookingRoom', 'bookingCheckIn', 'bookingCheckOut', 'bookingCheckInTime', 'bookingCheckOutTime', 'bookingPrice', 'bookingTotal', 'bookingAdvance'];
    bookingDraftFields.forEach(f => {
        document.getElementById(f).addEventListener('input', () => {
            debounceDraft('booking', () => {
                const d = {};
                bookingDraftFields.forEach(k => d[k] = document.getElementById(k).value);
                d.guestIds = getSelectedGuestIds();
                return d;
            });
        });
    });
}

function closeBookingModal() {
    document.getElementById('bookingModal').classList.remove('active');
}

function populateGuestCheckboxes(selectedIds) {
    const container = document.getElementById('bookingGuestCheckboxes');
    const searchInput = document.getElementById('bookingGuestSearch');
    const filterSelect = document.getElementById('bookingGuestFilter');
    const search = searchInput ? searchInput.value.toLowerCase() : '';
    const filter = filterSelect ? filterSelect.value : 'never-booked';

    const guestIdsWithBookings = new Set();
    cachedBookings.forEach(b => {
        const ids = b.guestIds || (b.guestId ? [b.guestId] : []);
        ids.forEach(id => guestIdsWithBookings.add(id));
    });

    const filtered = cachedGuests.filter(g => {
        const matchesSearch = g.name.toLowerCase().includes(search) || g.phone.includes(search);
        if (!matchesSearch) return false;
        if (filter === 'never-booked') return !guestIdsWithBookings.has(g.id);
        return true;
    });

    container.innerHTML = filtered.map(g => `
        <label class="guest-checkbox">
            <input type="checkbox" value="${g.id}" ${selectedIds.includes(g.id) ? 'checked' : ''}>
            <span>${escapeHtml(g.name)}</span>
        </label>
    `).join('');

    if (filtered.length === 0) {
        container.innerHTML = '<div style="padding:12px;text-align:center;color:var(--text-secondary);font-size:13px;">No guests found</div>';
    }
}

function getSelectedGuestIds() {
    return Array.from(document.querySelectorAll('#bookingGuestCheckboxes input:checked')).map(cb => cb.value);
}

let currentRoomFilter = 'all';

function filterRooms(type, btn) {
    currentRoomFilter = type;
    document.querySelectorAll('#roomFilterChips .chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    populateRoomDropdown();
}

function populateRoomDropdown() {
    const select = document.getElementById('bookingRoom');
    const rooms = cachedRooms.filter(r => r.status === 'available');
    const filter = currentRoomFilter;

    const filtered = rooms.filter(r => {
        if (filter === 'all') return true;
        if (filter === 'AC') return r.type === 'AC';
        if (filter === 'Non-AC') return r.type === 'Non-AC';
        if (filter === 'Single') return r.bedType === 'Single';
        if (filter === 'Double') return r.bedType === 'Double';
        return true;
    });

    select.innerHTML = '<option value="">Select Room</option>' +
        filtered.map(r => {
            const label = `${r.number} - ${r.type} ${r.bedType}`;
            return `<option value="${r.id}">${label}</option>`;
        }).join('');
}

function updateBookingPrice() {
    const roomId = document.getElementById('bookingRoom').value;
    const priceInput = document.getElementById('bookingPrice');
    if (roomId) {
        const room = getRoomById(roomId);
        if (room && room.pricePerNight > 0) {
            priceInput.value = room.pricePerNight;
        } else {
            priceInput.value = '';
        }
    } else {
        priceInput.value = '';
    }
}

function calculateTotal() {
    const autoCheck = document.getElementById('autoTotal');
    if (!autoCheck || !autoCheck.checked) return;

    const pricePerNight = parseFloat(document.getElementById('bookingPrice').value) || 0;
    const checkIn = document.getElementById('bookingCheckIn').value;
    const checkOut = document.getElementById('bookingCheckOut').value;

    if (pricePerNight > 0 && checkIn && checkOut) {
        const nights = calculateNights(checkIn, checkOut);
        if (nights > 0) {
            document.getElementById('bookingTotal').value = pricePerNight * nights;
        }
    }
}

function toggleAutoTotal() {
    const auto = document.getElementById('autoTotal').checked;
    const totalInput = document.getElementById('bookingTotal');
    if (auto) {
        totalInput.readOnly = true;
        totalInput.style.background = 'var(--bg-primary)';
        calculateTotal();
    } else {
        totalInput.readOnly = false;
        totalInput.style.background = '';
    }
}

function onTotalManualEdit() {
    const autoCheck = document.getElementById('autoTotal');
    if (autoCheck.checked) {
        autoCheck.checked = false;
        toggleAutoTotal();
    }
}

function openRoomModal(roomId) {
    const room = getRoomById(roomId);
    if (!room) return;

    currentRoomId = roomId;
    document.getElementById('roomModalNumber').textContent = room.number;
    document.getElementById('roomModalInfo').innerHTML = `
        <p><strong>Type:</strong> ${room.type} | <strong>Bed:</strong> ${room.bedType} | <strong>Price:</strong> ${formatCurrency(room.pricePerNight)}</p>
    `;

    if (room.status === 'occupied') {
        document.getElementById('roomModalOccupied').style.display = 'block';
        document.getElementById('roomModalFree').style.display = 'none';

        const today = getToday();
        const booking = cachedBookings.find(b =>
            b.roomId === roomId &&
            today >= b.checkIn &&
            today <= b.checkOut
        );

        if (booking) {
            const guestIds = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            const guests = guestIds.map(gid => cachedGuests.find(g => g.id === gid)).filter(Boolean);
            document.getElementById('roomBookingInfo').innerHTML = `
                <div class="room-booking-detail">
                    <div class="room-booking-row">
                        <span class="room-booking-label">Guest(s)</span>
                        <div class="room-booking-guests">
                            ${guests.map(g => `<span class="clickable-name" onclick="closeRoomModal();openGuestDetailModal('${g.id}')">${escapeHtml(g.name)}</span>`).join(', ')}
                        </div>
                    </div>
                    <div class="room-booking-row">
                        <span class="room-booking-label">Check-in</span>
                        <span>${formatDisplayDate(booking.checkIn)}${booking.checkInTime ? ', ' + formatTime12(booking.checkInTime) : ''}</span>
                    </div>
                    <div class="room-booking-row">
                        <span class="room-booking-label">Check-out</span>
                        <span>${formatDisplayDate(booking.checkOut)}${booking.checkOutTime ? ', ' + formatTime12(booking.checkOutTime) : ''}</span>
                    </div>
                    <div class="room-booking-row">
                        <span class="room-booking-label">Reference</span>
                        <span><strong>${escapeHtml(booking.reference || '-')}</strong></span>
                    </div>
                </div>
            `;
        } else {
            document.getElementById('roomBookingInfo').innerHTML = '<div class="activity-empty">No active booking found</div>';
        }
    } else {
        document.getElementById('roomModalOccupied').style.display = 'none';
        document.getElementById('roomModalFree').style.display = 'block';
        document.getElementById('roomStatusSelect').value = room.status;
    }

    document.getElementById('roomModal').classList.add('active');
}

function closeRoomModal() {
    document.getElementById('roomModal').classList.remove('active');
    currentRoomId = null;
}

async function checkoutRoom() {
    if (!currentRoomId || isSaving) return;
    isSaving = true;
    const room = getRoomById(currentRoomId);
    const roomNum = room ? room.number : '';
    const today = getToday();

    const activeBooking = cachedBookings.find(b =>
        b.roomId === currentRoomId &&
        today >= b.checkIn &&
        today <= b.checkOut
    );

    try {
        const checkout = {
            id: generateId(),
            roomId: currentRoomId,
            roomNumber: roomNum,
            bookingId: activeBooking ? activeBooking.id : null,
            date: today,
            createdAt: new Date().toISOString()
        };
        await saveCheckoutData(checkout);

        if (activeBooking) {
            await updateBookingStatus(activeBooking.id, 'Checked-Out');
        }
    } catch (err) {
        console.error('Checkout save error:', err);
    }

    await updateRoomStatus(currentRoomId, 'available');
    if (roomNum) {
        await Security.revokeSessionsForUser('room' + roomNum, 'checkout');
    }
    showToast('Room checked out');
    closeRoomModal();
    isSaving = false;
    renderRoomGrid();
    renderTodayActivity();
    renderBookings();
    renderDashboard();
}

/* ============================================================================
   Authentication & Security UI
   ============================================================================ */

function setupLogin() {
    const form = document.getElementById('loginForm');
    const btn = document.getElementById('loginBtn');
    const errorEl = document.getElementById('loginError');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        btn.disabled = true;
        btn.textContent = 'Signing in...';
        errorEl.style.display = 'none';

        // Normalize the username (ignore case/accidental spaces) and trim the
        // password (mobile keyboards often append a trailing space).
        const username = document.getElementById('loginUsername').value.trim().toLowerCase().replace(/\s+/g, '');
        const password = document.getElementById('loginPassword').value.trim();

        try {
            // --- Firewall / DDoS: rate-limit login attempts per account ---
            const rateKey = 'login:' + username;
            const limit = Security.checkRateLimit(rateKey);
            if (!limit.allowed) {
                showLoginError(LOGIN_ERROR_TEXT);
                return;
            }

            const cred = getCredential(username);
            if (!cred) {
                // Unknown account: still count as a failure to thwart enumeration
                Security.recordFailure(rateKey);
                showLoginError(LOGIN_ERROR_TEXT);
                return;
            }

            // Compare passwords (both already in memory at login time)
            const match = (password === cred.password);
            if (!match) {
                Security.recordFailure(rateKey);
                console.warn('Login blocked: wrong password for', username);
                showLoginError(LOGIN_ERROR_TEXT);
                return;
            }

            // Room users: logging in means they have checked in.
            // Verify an active booking for their room before allowing access.
            if (cred.role === 'guest') {
                const booking = await findActiveBookingForUsername(username);
                if (!booking) {
                    Security.recordFailure(rateKey);
                    console.warn('Login blocked: no active check-in booking for', username);
                    showLoginError(LOGIN_ERROR_TEXT);
                    return;
                }
            }

            // Success: clear failures, create session, enter the app
            Security.clearRateLimit(rateKey);
            await Security.createSession(username, cred.role);
            authSession = Security.getCurrentSession();

            document.getElementById('loginScreen').classList.remove('active');
            document.getElementById('appLayout').style.display = 'flex';
            updateTopbar(authSession);

            await initRooms();
            await loadAllData();
            await updateRoomStatusesFromBookings();
            startRequestsListener();

            if (authSession.role === 'guest') {
                const ok = await startGuestSession(authSession);
                if (!ok) return;
            } else {
                renderDashboard();
            }

            showToast('Welcome back, ' + cred.displayName);
        } catch (err) {
            console.error('Login error', err);
            // One generic message for every failure (no enumeration)
            showLoginError(LOGIN_ERROR_TEXT);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Sign In';
        }
    });

    document.getElementById('logoutBtn').addEventListener('click', async () => {
        await Security.logout();
    });
}

function showLoginError(message) {
    // Every login failure shows the exact same text (no account enumeration)
    const errorEl = document.getElementById('loginError');
    errorEl.textContent = message;
    errorEl.style.display = 'block';
}

// Show/hide the password on the login screen via the eye button.
function togglePasswordVisibility() {
    const input = document.getElementById('loginPassword');
    const btn = document.getElementById('togglePassword');
    const eyeOpen = document.getElementById('eyeOpenIcon');
    const eyeOff = document.getElementById('eyeOffIcon');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    if (eyeOpen) eyeOpen.style.display = show ? 'none' : 'block';
    if (eyeOff) eyeOff.style.display = show ? 'block' : 'none';
    if (btn) btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    input.focus();
}

function updateTopbar(session) {
    const right = document.getElementById('topbarRight');
    const userEl = document.getElementById('topbarUser');
    if (session) {
        right.style.display = 'flex';
        userEl.textContent = (session.role === 'admin' ? 'Admin: ' : 'Room: ') + session.username;
        applyRoleUI(session);
    } else {
        right.style.display = 'none';
    }
}

// Show/hide navigation & pages based on role.
function applyRoleUI(session) {
    const staffNav = document.getElementById('staffNav');
    const guestNav = document.getElementById('guestNav');
    if (!staffNav || !guestNav) return;

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    if (session.role === 'admin') {
        staffNav.style.display = '';
        guestNav.style.display = 'none';
        const dashBtn = staffNav.querySelector('.nav-item[data-page="dashboard"]');
        if (dashBtn) dashBtn.classList.add('active');
        const dashPage = document.getElementById('page-dashboard');
        if (dashPage) dashPage.classList.add('active');
    } else {
        staffNav.style.display = 'none';
        guestNav.style.display = '';
        const homeBtn = guestNav.querySelector('.nav-item[data-page="guest-home"]');
        if (homeBtn) homeBtn.classList.add('active');
        const homePage = document.getElementById('page-guest-home');
        if (homePage) homePage.classList.add('active');
    }
}

function showLogoutNotice() {
    const msg = sessionStorage.getItem('hotel_logout_message');
    if (msg) {
        sessionStorage.removeItem('hotel_logout_message');
        const info = document.getElementById('loginInfo');
        if (info) { info.textContent = msg; info.style.display = 'block'; }
    }
}

async function loadDevices() {
    if (!authSession) return;
    const devices = await Security.getLoggedInDevices(authSession.username);
    const container = document.getElementById('devicesContainer');
    if (!devices || devices.length === 0) {
        container.innerHTML = '<div class="empty-state">No active sessions found.</div>';
        return;
    }
    container.innerHTML = devices.map(d => {
        const active = d.active !== false;
        const date = new Date(d.loginAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
        const isOwn = d.sessionId === (authSession && authSession.sessionId);
        return `
            <div class="device-item">
                <div class="device-info">
                    <div class="device-user">${escapeHtml(d.username)}</div>
                    <div class="device-meta">${escapeHtml(d.deviceId)} &bull; ${escapeHtml(d.platform)} &bull; ${escapeHtml(date)}</div>
                </div>
                <div>
                    <span class="device-badge ${active ? 'active' : 'inactive'}">${active ? 'Active' : 'Revoked'}</span>
                    ${active && !isOwn
                        ? `<button class="btn btn-danger btn-sm" onclick="revokeDevice('${escapeHtml(d.sessionId)}')">Revoke</button>`
                        : ''}
                </div>
            </div>
        `;
    }).join('');
}

async function revokeDevice(sessionId) {
    if (!(await showConfirmDialog('Revoke this device session? The user will be signed out.'))) return;
    await Security.revokeDevice(sessionId);
    showToast('Device revoked');
    await loadDevices();
}

/* ============================================================================
   Guest check-in gate & portal (room users)
   ============================================================================ */

// Finds an active booking for a room username (e.g. room301 -> room 301).
async function findActiveBookingForUsername(username) {
    const normalized = String(username || '').trim().toLowerCase().replace(/\s+/g, '');
    const m = /^room(\d+)$/.exec(normalized);
    if (!m) return null;
    const roomNumber = m[1];
    try {
        await initRooms();
        await getBookings();
    } catch (e) {
        console.warn('Could not load rooms/bookings for check-in gate', e);
    }
    const room = cachedRooms.find(r => String(r.number) === String(roomNumber));
    if (!room) return null;
    const today = getToday();
    const booking = cachedBookings.find(b =>
        b.roomId === room.id &&
        b.status !== 'Cancelled' &&
        b.status !== 'Checked-Out' &&
        today >= b.checkIn &&
        today <= b.checkOut
    );
    return booking || null;
}

async function startGuestSession(session) {
    const booking = await findActiveBookingForUsername(session.username);
    if (!booking) {
        Security.logout(GUEST_LOGOUT_TEXT);
        return false;
    }
    guestBooking = booking;
    guestRoom = cachedRooms.find(r => r.id === booking.roomId) || null;
    applyRoleUI(session);
    renderGuestHome();
    renderGuestRequests();
    watchGuestSession(session);
    startGuestWatchdog();
    return true;
}

// Primary auto-logout: listen to this session doc; logout when revoked.
function watchGuestSession(session) {
    if (guestSessionUnsub) { try { guestSessionUnsub(); } catch (e) { } }
    guestSessionUnsub = Security.watchSession(session.sessionId, function () {
        Security.logout(GUEST_LOGOUT_TEXT);
    });
}

// Backup check: periodically confirm the booking is still active.
function startGuestWatchdog() {
    if (guestCheckInterval) clearInterval(guestCheckInterval);
    guestCheckInterval = setInterval(async () => {
        if (!guestBooking) return;
        try {
            const snap = await db.collection('bookings').doc(guestBooking.id).get();
            if (snap.exists) {
                const b = snap.data();
                if (b.status === 'Checked-Out' || b.status === 'Cancelled') {
                    clearInterval(guestCheckInterval);
                    Security.logout(GUEST_LOGOUT_TEXT);
                }
            }
        } catch (e) { /* ignore transient errors */ }
    }, 10000);
}

function renderGuestHome() {
    if (!guestBooking || !guestRoom) return;
    const cred = getCredential(authSession && authSession.username);
    const displayName = (cred && cred.displayName) || ('Room ' + guestRoom.number);

    const welcomeEl = document.getElementById('guestWelcomeName');
    if (welcomeEl) welcomeEl.textContent = displayName;
    const badge = document.getElementById('guestRoomBadge');
    if (badge) badge.textContent = 'Room ' + guestRoom.number;

    document.getElementById('guestRoomNumber').textContent = guestRoom.number;
    document.getElementById('guestRoomType').textContent = guestRoom.type + ' / ' + guestRoom.bedType;
    document.getElementById('guestCheckIn').textContent = formatDisplayDate(guestBooking.checkIn);
    document.getElementById('guestCheckOut').textContent = formatDisplayDate(guestBooking.checkOut);

    const guestIds = guestBooking.guestIds || (guestBooking.guestId ? [guestBooking.guestId] : []);
    const guests = guestIds.map(gid => cachedGuests.find(g => g.id === gid)).filter(Boolean);

    document.getElementById('guestRoomDetails').innerHTML = `
        <div class="guest-detail-row">
            <div class="guest-detail-label">Room</div>
            <div class="guest-detail-value">${escapeHtml(guestRoom.number)}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Type</div>
            <div class="guest-detail-value">${escapeHtml(guestRoom.type)} ${escapeHtml(guestRoom.bedType)}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Price / Night</div>
            <div class="guest-detail-value">${formatCurrency(guestRoom.pricePerNight)}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Reference</div>
            <div class="guest-detail-value">${escapeHtml(guestBooking.reference || '-')}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Guest(s)</div>
            <div class="guest-detail-value">${guests.length ? guests.map(g => escapeHtml(g.name)).join(', ') : '-'}</div>
        </div>
    `;
}

function requestTypeLabel(type) {
    return ({ towel: 'Towel', water: 'Water', chai: 'Cup of Tea (Chai)', checkout: 'Check-out', complaint: 'Complaint', other: 'Request' })[type] || type;
}

function complaintCategoryLabel(category) {
    const c = COMPLAINT_CATEGORIES[category];
    return c ? c.label : (category || 'Other');
}

// Human label for any request row (complaints show their category).
function requestDisplayLabel(r) {
    if (r.type === 'complaint') {
        const c = COMPLAINT_CATEGORIES[r.category];
        return 'Complaint \u2014 ' + (c ? (c.icon + ' ' + c.label) : complaintCategoryLabel(r.category));
    }
    return requestTypeLabel(r.type);
}

// Note + optional photo attached to a request (used by guest and admin lists).
function requestDetailsHtml(r) {
    let html = '';
    if (r.note) {
        html += `<div class="request-note">${escapeHtml(r.note)}</div>`;
    }
    if (r.image) {
        html += `<img class="request-thumb" src="${escapeHtml(r.image)}" alt="Complaint photo" onclick="openImageLightbox(this.src)">`;
    }
    return html;
}

/* ============================================================================
   Guest complaint (report a problem) modal
   ============================================================================ */

function openComplaintModal() {
    if (!guestBooking || !guestRoom || !authSession) return;
    currentComplaintCategory = null;
    currentComplaintImage = null;
    const note = document.getElementById('complaintNote');
    if (note) note.value = '';
    document.querySelectorAll('#complaintCategories .complaint-cat').forEach(b => b.classList.remove('active'));
    const input = document.getElementById('complaintImage');
    if (input) input.value = '';
    const preview = document.getElementById('complaintImagePreview');
    if (preview) { preview.style.display = 'none'; preview.removeAttribute('src'); }
    const placeholder = document.getElementById('complaintImagePlaceholder');
    if (placeholder) placeholder.style.display = 'flex';
    const removeBtn = document.getElementById('complaintImageRemove');
    if (removeBtn) removeBtn.style.display = 'none';
    updateComplaintNoteField();
    document.getElementById('complaintModal').classList.add('active');
}

function closeComplaintModal() {
    document.getElementById('complaintModal').classList.remove('active');
}

function selectComplaintCategory(category, btn) {
    if (!COMPLAINT_CATEGORIES[category]) return;
    currentComplaintCategory = category;
    document.querySelectorAll('#complaintCategories .complaint-cat').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    updateComplaintNoteField();
    const note = document.getElementById('complaintNote');
    if (category === 'other' && note) note.focus();
}

// The description is required for "Other" (no category given); for the
// specific categories it's optional extra detail.
function updateComplaintNoteField() {
    const note = document.getElementById('complaintNote');
    const label = document.getElementById('complaintNoteLabel');
    if (!note || !label) return;
    const isOther = currentComplaintCategory === 'other';
    note.required = isOther;
    label.textContent = isOther ? 'Describe your problem (required)' : 'Add details (optional)';
    note.placeholder = isOther ? 'Tell us what the problem is...' : 'e.g. The bathroom tap is leaking since morning';
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read the image'));
        reader.readAsDataURL(file);
    });
}

// Resize + JPEG-compress a photo so it stays well inside Firestore's 1 MB
// document limit (complaints are stored in the requests collection).
async function compressImageFile(file, maxDim = 1024, quality = 0.72) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
        throw new Error('Please choose an image file');
    }
    const src = await readFileAsDataUrl(file);
    const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('That image could not be loaded'));
        i.src = src;
    });
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;

    function draw(limitDim, q) {
        const scale = Math.min(1, limitDim / Math.max(origW, origH));
        const w = Math.max(1, Math.round(origW * scale));
        const h = Math.max(1, Math.round(origH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        return canvas.toDataURL('image/jpeg', q);
    }

    let out = draw(maxDim, quality);
    // ~550 KB of base64 text is ~410 KB of image data: safely under 1 MB.
    const MAX_CHARS = 550000;
    let q = quality;
    while (out.length > MAX_CHARS && q > 0.35) {
        q = Math.max(0.35, q - 0.1);
        out = draw(maxDim, q);
    }
    let dim = maxDim;
    while (out.length > MAX_CHARS && dim > 320) {
        dim = Math.round(dim * 0.75);
        out = draw(dim, q);
    }
    return out;
}

async function handleComplaintImage(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
        const compressed = await compressImageFile(file);
        currentComplaintImage = compressed;
        const preview = document.getElementById('complaintImagePreview');
        preview.src = compressed;
        preview.style.display = 'block';
        document.getElementById('complaintImagePlaceholder').style.display = 'none';
        document.getElementById('complaintImageRemove').style.display = 'inline-flex';
    } catch (err) {
        console.warn('Complaint image error', err);
        showToast(err.message || 'Could not add that image', 'error');
        event.target.value = '';
    }
}

function removeComplaintImage() {
    currentComplaintImage = null;
    const input = document.getElementById('complaintImage');
    if (input) input.value = '';
    const preview = document.getElementById('complaintImagePreview');
    if (preview) { preview.style.display = 'none'; preview.removeAttribute('src'); }
    document.getElementById('complaintImagePlaceholder').style.display = 'flex';
    document.getElementById('complaintImageRemove').style.display = 'none';
}

async function submitComplaint(event) {
    event.preventDefault();
    if (!guestBooking || !guestRoom || !authSession) return;
    if (isSaving) return;

    const noteEl = document.getElementById('complaintNote');
    const note = (noteEl.value || '').trim();

    if (!currentComplaintCategory) {
        showToast('Please choose a category', 'error');
        return;
    }
    if (currentComplaintCategory === 'other' && !note) {
        showToast('Please describe your problem', 'error');
        if (noteEl) noteEl.focus();
        return;
    }

    isSaving = true;
    const submitBtn = document.getElementById('complaintSubmitBtn');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting...'; }
    try {
        const req = {
            id: generateId(),
            roomNumber: guestRoom.number,
            roomId: guestRoom.id,
            bookingId: guestBooking.id,
            username: authSession.username,
            type: 'complaint',
            category: currentComplaintCategory,
            categoryLabel: complaintCategoryLabel(currentComplaintCategory),
            note: note,
            image: currentComplaintImage || '',
            status: 'pending',
            createdAt: new Date().toISOString()
        };
        await createRequest(req);
        showToast('Complaint submitted');
        closeComplaintModal();
        renderGuestRequests();
    } catch (err) {
        console.error('Complaint error', err);
        showToast('Could not submit complaint', 'error');
    } finally {
        isSaving = false;
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Complaint'; }
    }
}

function openImageLightbox(src) {
    const box = document.getElementById('imageLightbox');
    const img = document.getElementById('imageLightboxImg');
    if (!box || !img || !src) return;
    img.src = src;
    box.classList.add('active');
}

function closeImageLightbox() {
    const box = document.getElementById('imageLightbox');
    const img = document.getElementById('imageLightboxImg');
    if (box) box.classList.remove('active');
    if (img) img.removeAttribute('src');
}

async function submitServiceRequest(type) {
    if (!guestBooking || !guestRoom || !authSession) return;
    if (isSaving) return;
    isSaving = true;
    try {
        if (type === 'checkout') {
            const existing = cachedRequests.find(r =>
                r.bookingId === guestBooking.id && r.type === 'checkout' && r.status === 'pending'
            );
            if (existing) {
                showToast('Check-out already requested', 'info');
                return;
            }
        }
        const req = {
            id: generateId(),
            roomNumber: guestRoom.number,
            roomId: guestRoom.id,
            bookingId: guestBooking.id,
            username: authSession.username,
            type: type,
            note: '',
            status: 'pending',
            createdAt: new Date().toISOString()
        };
        await createRequest(req);
        showToast(requestTypeLabel(type) + ' requested');
        renderGuestRequests();
    } catch (err) {
        console.error('Request error', err);
        showToast('Could not send request', 'error');
    } finally {
        isSaving = false;
    }
}

function renderGuestRequests() {
    const container = document.getElementById('guestRequestsContainer');
    if (!container || !authSession) return;
    const mine = cachedRequests
        .filter(r => r.username === authSession.username || (guestBooking && r.bookingId === guestBooking.id))
        // Completed complaints disappear (their photo has been deleted)
        .filter(r => !(r.type === 'complaint' && r.status === 'done'))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (mine.length === 0) {
        container.innerHTML = '<div class="empty-state">No requests yet.</div>';
        return;
    }
    container.innerHTML = mine.map(r => `
        <div class="device-item request-item">
            <div class="device-info request-item-info">
                <div class="device-user">${escapeHtml(requestDisplayLabel(r))}</div>
                <div class="device-meta">${escapeHtml(new Date(r.createdAt).toLocaleString())}</div>
                ${requestDetailsHtml(r)}
            </div>
            <span class="req-badge ${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
        </div>
    `).join('');
}

/* ============================================================================
   Admin requests channel
   ============================================================================ */

async function loadRequests() {
    if (!authSession || authSession.role !== 'admin') return;
    try { await getRequests(); } catch (e) { console.warn('Could not load requests', e); }
    renderAdminRequests();
}

function renderAdminRequests() {
    const container = document.getElementById('requestsContainer');
    if (!container) return;
    // Completed complaints disappear (photo deleted to free storage);
    // other requests stay listed. Open requests first, then done — newest first.
    const rank = { pending: 0, confirmed: 1, done: 2 };
    const list = cachedRequests
        .filter(r => !(r.type === 'complaint' && r.status === 'done'))
        .sort((a, b) => {
            const ra = rank[a.status] ?? 3;
            const rb = rank[b.status] ?? 3;
            if (ra !== rb) return ra - rb;
            return new Date(b.createdAt) - new Date(a.createdAt);
        });
    if (list.length === 0) {
        container.innerHTML = '<div class="empty-state">No requests yet.</div>';
        return;
    }
    container.innerHTML = list.map(r => {
        const isCheckout = r.type === 'checkout';
        const isComplaint = r.type === 'complaint';
        const isDone = r.status === 'done';
        let actions = '';
        if (!isDone && !isCheckout) {
            if (r.status === 'pending') {
                actions += `<button class="btn btn-primary btn-sm" onclick="confirmRequest('${escapeHtml(r.id)}')">Confirm</button>`;
            }
            // Complaints can be completed straight from pending or after Confirm.
            // Service requests get Mark Done once confirmed.
            if (isComplaint || r.status === 'confirmed') {
                actions += `<button class="btn btn-secondary btn-sm" onclick="completeRequest('${escapeHtml(r.id)}')">${isComplaint ? 'Confirm Done' : 'Mark Done'}</button>`;
            }
        }
        return `
            <div class="device-item request-item${r.type === 'complaint' ? ' complaint' : ''}">
                <div class="device-info request-item-info">
                    <div class="device-user">Room ${escapeHtml(r.roomNumber)} &mdash; ${escapeHtml(requestDisplayLabel(r))}</div>
                    <div class="device-meta">${escapeHtml(new Date(r.createdAt).toLocaleString())}</div>
                    ${requestDetailsHtml(r)}
                </div>
                <div class="request-actions">
                    <span class="req-badge ${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
                    ${actions}
                </div>
            </div>`;
    }).join('');
}

async function confirmRequest(requestId) {
    const r = cachedRequests.find(x => x.id === requestId);
    if (!r) return;
    if (r.type === 'checkout') {
        if (!(await showConfirmDialog('Confirm check-out for Room ' + r.roomNumber + '? The guest will be signed out immediately.'))) return;
        await confirmCheckoutRequest(r);
    } else {
        await updateRequestStatus(requestId, 'confirmed');
        showToast(r.type === 'complaint' ? 'Complaint acknowledged' : 'Request confirmed');
    }
    await loadRequests();
}

async function completeRequest(requestId) {
    const r = cachedRequests.find(x => x.id === requestId);
    if (!r) return;
    if (r.type === 'complaint') {
        const ok = await showConfirmDialog('Confirm this complaint is done? Its photo will be deleted to save storage and the complaint will be removed from the list.');
        if (!ok) return;
        try {
            await completeComplaintData(requestId);
            showToast('Complaint completed — photo deleted');
        } catch (err) {
            console.error('Complaint completion error', err);
            showToast('Could not complete complaint', 'error');
            return;
        }
        await loadRequests();
        return;
    }
    await updateRequestStatus(requestId, 'done');
    showToast('Request completed');
    await loadRequests();
}

async function confirmCheckoutRequest(r) {
    const today = getToday();
    try {
        if (r.bookingId) {
            await updateBookingStatus(r.bookingId, 'Checked-Out');
        }
        const checkout = {
            id: generateId(),
            roomId: r.roomId,
            roomNumber: r.roomNumber,
            bookingId: r.bookingId || null,
            date: today,
            createdAt: new Date().toISOString()
        };
        await saveCheckoutData(checkout);
        await updateRoomStatus(r.roomId, 'available');
        await updateRequestStatus(r.id, 'confirmed');
        await Security.revokeSessionsForUser('room' + r.roomNumber, 'checkout');
    } catch (err) {
        console.error('Checkout confirm error', err);
        showToast('Could not complete check-out', 'error');
        return;
    }
    await updateRoomStatusesFromBookings();
    showToast('Room ' + r.roomNumber + ' checked out');
    renderRoomGrid();
    renderBookings();
    renderDashboard();
}
