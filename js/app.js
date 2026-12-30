let currentGuestAadharFront = null;
let currentGuestAadharBack = null;
let currentGuestSignature = null;
let lockedImageFlags = { aadharFront: false, aadharBack: false, signature: false };
let guestDraftBound = false;
let bookingDraftBound = false;
let bookingGuestDrafts = []; // Guest cards in the unified booking + guest form
let currentBookingsView = 'bookings'; // 'bookings' | 'guests' on the merged page
let currentEditingBookingRoomId = null;
let currentDetailGuestId = null;
let currentRoomId = null;
let currentBookingFilter = 'all';
let draftTimers = {};
let isSaving = false;
let authSession = null;
let adminDataLoading = false; // true while the admin dashboard is still fetching data
let cachedDeviceSessions = []; // last loaded deviceSessions (for the Devices page)
let currentDeviceFilter = 'active'; // 'active' | 'all' on the Devices page

// Guest portal state (room users)
let guestBooking = null;
let guestRoom = null;
let guestSessionUnsub = null;
let guestBookingUnsub = null;
let guestCheckInterval = null;
let guestEnding = false;

// Complaint (report a problem) modal state
let currentComplaintCategory = null;
let currentComplaintImage = null;
let requestsUnsub = null;

// Admin requests page state
let currentRequestsTab = 'pending';
let knownAdminRequestIds = null; // for new-request sound / toast
let pendingConfirmRequestId = null; // request being confirmed in the ETA modal
let notificationAudioCtx = null;
let checkoutRatingValue = 0;
let currentStayActionMode = 'extend'; // 'extend' | 'swap'
let currentStayActionBookingId = null;
let currentStayRequestType = 'late_checkout'; // 'late_checkout' | 'extend_stay' | 'switch_room' | 'update_details'

// Complaint categories shown in the guest "File a Complaint" modal
const COMPLAINT_CATEGORIES = {
    electrical:  { label: 'Electrical / Lights' },
    plumbing:    { label: 'Plumbing / Water' },
    ac:          { label: 'AC / Fan / Cooling' },
    cleanliness: { label: 'Cleanliness' },
    damage:      { label: 'Broken / Damaged' },
    other:       { label: 'Other' }
};

// Crisp stroke SVG icons (replaces raw emoji glyphs across rendered UI)
const UI_ICONS = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>',
    towel: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7Z"></path><line x1="5" y1="13" x2="19" y2="13"></line></svg>',
    water: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69 6.34 8.34a8 8 0 1 0 11.32 0Z"></path></svg>',
    chai: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8h1a4 4 0 0 1 0 8h-1"></path><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Z"></path></svg>',
    checkout: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>',
    late_checkout: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
    extend_stay: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="12" y1="12" x2="12" y2="18"></line><line x1="9" y1="15" x2="15" y2="15"></line></svg>',
    switch_room: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>',
    update_details: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>',
    electrical: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>',
    plumbing: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69 6.34 8.34a8 8 0 1 0 11.32 0Z"></path></svg>',
    ac: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"></line></svg>',
    cleanliness: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.8L20 10.7l-5 3.6 1.9 5.7-4.9-3.6L7.1 20 9 14.3l-5-3.6 6.1-1.9L12 3z"></path></svg>',
    damage: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>',
    other: '<svg class="req-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>'
};

function requestIconHtml(r) {
    if (r.type === 'complaint') return UI_ICONS[r.category] || UI_ICONS.other;
    return UI_ICONS[r.type] || UI_ICONS.other;
}

const PAGE_LABELS = {
    'dashboard': 'Dashboard',
    'guests': 'Guests',
    'bookings': 'Bookings',
    'calendar': 'Room Calendar',
    'requests': 'Requests',
    'devices': 'Devices',
    'activity': 'Activity Log',
    'settings': 'Settings',
    'guest-home': 'My Room',
    'guest-requests': 'My Requests'
};

function lookupCredential(username) {
    return (typeof getCredential === 'function') ? getCredential(username) : null;
}

// Room portal login is per booking: a 6-digit numeric code the guest can easily
// read out / type on a phone. It only works while that booking's stay is active.
function generateRoomPin() {
    let n;
    try {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        n = buf[0];
    } catch (e) {
        n = Math.floor(Math.random() * 0xFFFFFFFF);
    }
    return String(100000 + (n % 900000));
}

function bookingRoomNumber(booking) {
    const room = booking ? getRoomById(booking.roomId) : null;
    return room ? String(room.number || '') : '';
}

function updateRoomCodeDisplay() {
    const pinEl = document.getElementById('bookingRoomCodePin');
    const hidden = document.getElementById('bookingRoomPin');
    if (!pinEl || !hidden) return;
    const pin = (hidden.value || '').trim();
    pinEl.textContent = pin || 'Not set';
}

function regenerateRoomPin() {
    const hidden = document.getElementById('bookingRoomPin');
    if (!hidden) return;
    hidden.value = generateRoomPin();
    updateRoomCodeDisplay();
    showToast('New room code: ' + hidden.value, 'info', 5000);
}

async function copyRoomLoginCode() {
    const userEl = document.getElementById('bookingRoomCodeUser');
    const pinEl = document.getElementById('bookingRoomCodePin');
    const user = userEl ? userEl.textContent.trim() : '';
    const pin = pinEl ? pinEl.textContent.trim() : '';
    if (!user || !pin || pin === 'Not set') {
        showToast('No room code yet — tap New code first', 'error');
        return;
    }
    const text = 'Hotel Classic guest portal — login: ' + user + ' / code: ' + pin;
    try {
        await navigator.clipboard.writeText(text);
        showToast('Room login code copied');
    } catch (e) {
        showToast('Could not copy — please note the code manually', 'error');
    }
}

function shareRoomLoginWhatsApp(overrideRoomNum, overridePin, overridePhone) {
    let roomNum = overrideRoomNum ? String(overrideRoomNum).replace(/^room/i, '') : '';
    let pin = overridePin ? String(overridePin).trim() : '';
    if (!roomNum) {
        const userEl = document.getElementById('bookingRoomCodeUser');
        roomNum = userEl ? userEl.textContent.trim().replace(/^room/i, '') : '';
    }
    if (!pin) {
        const pinEl = document.getElementById('bookingRoomCodePin');
        pin = pinEl ? pinEl.textContent.trim() : '';
    }
    if (!roomNum || !pin || pin === 'Not set') {
        showToast('No room code yet — tap New code first', 'error');
        return;
    }
    // Try to find the primary guest's phone number automatically.
    let phone = overridePhone ? String(overridePhone) : '';
    if (!phone) {
        const phoneInputs = document.querySelectorAll('#bookingGuestCards [data-gfield="phone"]');
        for (const input of phoneInputs) {
            const val = String(input.value || '').trim();
            if (val && !isUndecryptableValue(val)) { phone = val; break; }
        }
    }
    if (!phone) {
        const draft = (bookingGuestDrafts || []).find(g => g && g.phone && !isUndecryptableValue(g.phone));
        if (draft) phone = String(draft.phone);
    }
    let digits = phone.replace(/\D+/g, '');
    if (digits.length === 10) digits = '91' + digits;
    const msg = 'Welcome to Hotel Classic, Rajgir!\n'
        + 'Your Guest Portal login:\n'
        + 'Room ID: room' + roomNum + '\n'
        + '6-digit code: ' + pin + '\n'
        + 'Link: ' + location.origin;
    const url = (digits.length >= 10 ? ('https://wa.me/' + digits) : 'https://wa.me/')
        + '?text=' + encodeURIComponent(msg);
    window.open(url, '_blank', 'noopener,noreferrer');
}

const HOTEL_GOOGLE_REVIEW_URL = 'https://www.google.co.in/maps/place/Hotel+Classic/@25.0259896,85.4156427,17z/data=!3m1!4b1!4m9!3m8!1s0x39f2eff52250a9c1:0x9dd51eedcbeb655!5m2!4m1!1i2!8m2!3d25.0259896!4d85.4182176!16s%2Fg%2F11vl9fy8f7';

function getPrimaryGuestForBooking(booking) {
    if (!booking) return { name: '', phone: '' };
    const guestIds = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
    for (const gid of guestIds) {
        const g = cachedGuests.find(x => x.id === gid);
        if (g) {
            const phone = (g.phone && !isUndecryptableValue(g.phone)) ? String(g.phone).trim() : '';
            return { name: String(g.name || '').trim(), phone };
        }
    }
    return { name: '', phone: '' };
}

function sendCheckoutThankYouWhatsApp(bookingId, fallbackRoomNum) {
    const booking = bookingId ? getBookingById(bookingId) : null;
    const room = booking ? getRoomById(booking.roomId) : null;
    const roomNum = fallbackRoomNum || (room ? room.number : '');
    const guest = getPrimaryGuestForBooking(booking);
    let digits = (guest.phone || '').replace(/\D+/g, '');
    if (digits.length === 10) digits = '91' + digits;

    const isHi = (typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'hi');
    const namePartHi = guest.name ? (' ' + guest.name + ' जी') : '';
    const namePartEn = guest.name ? (' ' + guest.name) : '';
    const roomPartHi = roomNum ? (' (कमरा ' + roomNum + ')') : '';
    const roomPartEn = roomNum ? (' (Room ' + roomNum + ')') : '';

    const msg = isHi
        ? ('होटल क्लासिक, राजगीर में ठहरने के लिए धन्यवाद' + namePartHi + '!\n'
            + 'आशा है आपका प्रवास आरामदायक रहा' + roomPartHi + '।\n'
            + 'यदि आपको हमारी सेवा पसंद आई, तो कृपया Google पर अपनी समीक्षा दें:\n'
            + HOTEL_GOOGLE_REVIEW_URL + '\n'
            + 'आपका फिर से स्वागत करने की प्रतीक्षा रहेगी!')
        : ('Thank you for staying with us at Hotel Classic, Rajgir' + namePartEn + '!\n'
            + 'We hope you had a comfortable stay' + roomPartEn + '.\n'
            + 'If you enjoyed your visit, please take a moment to rate us on Google:\n'
            + HOTEL_GOOGLE_REVIEW_URL + '\n'
            + 'We look forward to welcoming you again!');

    const url = (digits.length >= 10 ? ('https://wa.me/' + digits) : 'https://wa.me/')
        + '?text=' + encodeURIComponent(msg);
    window.open(url, '_blank', 'noopener,noreferrer');
}

function openWhatsAppMessage(phone, msg) {
    let digits = String(phone || '').replace(/\D+/g, '');
    if (digits.length === 10) digits = '91' + digits;
    const url = (digits.length >= 10 ? ('https://wa.me/' + digits) : 'https://wa.me/')
        + '?text=' + encodeURIComponent(msg);
    window.open(url, '_blank', 'noopener,noreferrer');
}

function sendBookingConfirmationWhatsApp(bookingId) {
    const booking = bookingId ? getBookingById(bookingId) : null;
    if (!booking) {
        showToast('Booking not found', 'error');
        return;
    }
    const room = getRoomById(booking.roomId);
    const guest = getPrimaryGuestForBooking(booking);
    const isHi = (typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'hi');
    const roomNum = room ? room.number : '-';
    const roomMeta = room ? [room.type, room.bedType].filter(Boolean).join(', ') : '';
    const checkInStr = formatDisplayDate(booking.checkIn) + (booking.checkInTime ? ', ' + formatTime12(booking.checkInTime) : '');
    const checkOutStr = formatDisplayDate(booking.checkOut) + (booking.checkOutTime ? ', ' + formatTime12(booking.checkOutTime) : '');
    const total = Number(booking.totalPrice) || 0;
    const advance = Number(booking.advancePaid) || 0;
    const balance = getBookingBalance(booking);

    const lines = isHi
        ? [
            'होटल क्लासिक, राजगीर में आपकी बुकिंग कन्फर्म हो गई है' + (guest.name ? (' — ' + guest.name + ' जी') : '') + '!',
            booking.reference ? ('बुकिंग संदर्भ: ' + booking.reference) : '',
            'कमरा: ' + roomNum + (roomMeta ? ' (' + roomMeta + ')' : ''),
            'चेक-इन: ' + checkInStr,
            'चेक-आउट: ' + checkOutStr,
            total > 0 ? ('कुल राशि: ₹' + total.toLocaleString('en-IN')) : '',
            advance > 0 ? ('अग्रिम भुगतान: ₹' + advance.toLocaleString('en-IN')) : '',
            (total > 0 && balance > 0) ? ('बकाया राशि: ₹' + balance.toLocaleString('en-IN')) : '',
            'पता: धर्मशाला रोड, बस स्टैंड के पास, राजगीर, नालंदा 803116',
            'लोकेशन: ' + HOTEL_GOOGLE_REVIEW_URL,
            'हम आपके स्वागत के लिए उत्सुक हैं!'
        ]
        : [
            'Your booking at Hotel Classic, Rajgir is confirmed' + (guest.name ? (', ' + guest.name) : '') + '!',
            booking.reference ? ('Ref: ' + booking.reference) : '',
            'Room: ' + roomNum + (roomMeta ? ' (' + roomMeta + ')' : ''),
            'Check-in: ' + checkInStr,
            'Check-out: ' + checkOutStr,
            total > 0 ? ('Total: ₹' + total.toLocaleString('en-IN')) : '',
            advance > 0 ? ('Advance Paid: ₹' + advance.toLocaleString('en-IN')) : '',
            (total > 0 && balance > 0) ? ('Balance Due: ₹' + balance.toLocaleString('en-IN')) : '',
            'Address: Dharamshala Road, near Bus Stand, Rajgir, Nalanda 803116',
            'Location: ' + HOTEL_GOOGLE_REVIEW_URL,
            'We look forward to welcoming you!'
        ];

    openWhatsAppMessage(guest.phone, lines.filter(Boolean).join('\n'));
}

function sendCheckoutReminderWhatsApp(bookingId) {
    const booking = bookingId ? getBookingById(bookingId) : null;
    if (!booking) {
        showToast('Booking not found', 'error');
        return;
    }
    const room = getRoomById(booking.roomId);
    const guest = getPrimaryGuestForBooking(booking);
    const isHi = (typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'hi');
    const roomNum = room ? room.number : '-';
    const checkOutStr = formatDisplayDate(booking.checkOut) + (booking.checkOutTime ? ', ' + formatTime12(booking.checkOutTime) : '');
    const balance = getBookingBalance(booking);

    const lines = isHi
        ? [
            'नमस्ते' + (guest.name ? (' ' + guest.name + ' जी') : '') + ',',
            'होटल क्लासिक, राजगीर से यह विनम्र अनुस्मारक है कि आपके कमरे (' + roomNum + ') का चेक-आउट समय ' + checkOutStr + ' है।',
            balance > 0 ? ('बकाया राशि: ₹' + balance.toLocaleString('en-IN')) : '',
            'यदि आप अपना प्रवास बढ़ाना चाहते हैं या कोई सहायता चाहिए, तो कृपया रिसेप्शन पर संपर्क करें।',
            'हमारे साथ ठहरने के लिए धन्यवाद!'
        ]
        : [
            'Hello' + (guest.name ? (' ' + guest.name) : '') + ',',
            'This is a friendly reminder from Hotel Classic, Rajgir that check-out for Room ' + roomNum + ' is scheduled for ' + checkOutStr + '.',
            balance > 0 ? ('Balance Due: ₹' + balance.toLocaleString('en-IN')) : '',
            'If you would like to extend your stay or need assistance, please contact the front desk.',
            'Thank you for staying with us!'
        ];

    openWhatsAppMessage(guest.phone, lines.filter(Boolean).join('\n'));
}
function showCheckoutWhatsAppToast(bookingId, roomNumber) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const isHi = (typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'hi');
    const toast = document.createElement('div');
    toast.className = 'toast toast-success toast--action';

    const label = document.createElement('span');
    label.className = 'toast-action-text';
    label.textContent = isHi
        ? ('कमरा ' + (roomNumber || '') + ' चेक-आउट हो गया। धन्यवाद संदेश भेजें:')
        : ('Checked out' + (roomNumber ? ' Room ' + roomNumber : '') + '. Send thank-you?');

    const actions = document.createElement('div');
    actions.className = 'toast-action-btns';

    const waBtn = document.createElement('button');
    waBtn.type = 'button';
    waBtn.className = 'btn btn-whatsapp btn-xs';
    waBtn.textContent = isHi ? 'WhatsApp भेजें' : 'Send WhatsApp';
    waBtn.addEventListener('click', () => {
        sendCheckoutThankYouWhatsApp(bookingId || '', roomNumber || '');
        if (toast.parentNode) toast.remove();
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close-btn';
    closeBtn.setAttribute('aria-label', isHi ? 'बंद करें' : 'Close');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => {
        if (toast.parentNode) toast.remove();
    });

    actions.appendChild(waBtn);
    actions.appendChild(closeBtn);
    toast.appendChild(label);
    toast.appendChild(actions);
    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentNode) toast.remove();
    }, 12000);
}
function renderBookingRoomCode(roomNumber, pin) {
    const box = document.getElementById('bookingRoomCodeBox');
    const userEl = document.getElementById('bookingRoomCodeUser');
    const hidden = document.getElementById('bookingRoomPin');
    if (!box || !userEl || !hidden) return;
    if (!roomNumber) {
        box.style.display = 'none';
        return;
    }
    userEl.textContent = 'room' + roomNumber;
    hidden.value = pin || '';
    updateRoomCodeDisplay();
    box.style.display = 'flex';
}

function safeImg(src) {
    return (typeof Security !== 'undefined' && typeof Security.safeImageSrc === 'function')
        ? Security.safeImageSrc(src)
        : '';
}

function isUndecryptableValue(val) {
    return typeof SECURITY_CONFIG !== 'undefined' && val === SECURITY_CONFIG.UNDECRYPTABLE_LABEL;
}

function nextBookingReference() {
    let max = 0;
    (cachedBookings || []).forEach(b => {
        const m = /^HTL-(\d+)$/i.exec(String(b.reference || '').trim());
        if (m) {
            const n = parseInt(m[1], 10);
            if (n > max) max = n;
        }
    });
    return 'HTL-' + String(max + 1).padStart(3, '0');
}

async function syncGuestActiveRoomEmails(guestIds) {
    const ids = Array.from(new Set((guestIds || []).filter(Boolean)));
    if (ids.length === 0 || typeof setGuestsActiveRoomEmail !== 'function') return;
    const today = getToday();
    for (const gid of ids) {
        const active = cachedBookings.find(b => {
            if (b.status === 'Cancelled' || b.status === 'Checked-Out') return false;
            if (!(today >= b.checkIn && today <= b.checkOut)) return false;
            const gids = b.guestIds || (b.guestId ? [b.guestId] : []);
            return gids.includes(gid);
        });
        let desired = '';
        if (active) {
            const room = getRoomById(active.roomId);
            if (room && room.number) {
                desired = Security.usernameToEmail('room' + room.number);
            }
        }
        const g = cachedGuests.find(x => x.id === gid);
        if (g && (g.activeRoomEmail || '') !== desired) {
            await setGuestsActiveRoomEmail([gid], desired);
        }
    }
}

function statusBadgeClass(status) {
    const s = String(status || 'Confirmed').toLowerCase();
    if (s === 'checked-in') return 'checked-in';
    if (s === 'checked-out') return 'checked-out';
    if (s === 'cancelled') return 'cancelled';
    return 'confirmed';
}

function formatRequestTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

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

function showToast(message, type = 'success', duration = 3000) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.textContent = (typeof I18n !== 'undefined' && I18n.tr) ? I18n.tr(message) : message;
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentNode) toast.remove();
    }, duration);
}

function showConfirmDialog(message) {
    return new Promise(resolve => {
        const overlay = document.getElementById('confirmOverlay');
        document.getElementById('confirmMessage').textContent = (typeof I18n !== 'undefined' && I18n.tr) ? I18n.tr(message) : message;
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

function getBookingBalance(booking) {
    if (!booking || booking.status === 'Checked-Out' || booking.status === 'Cancelled') return 0;
    const total = Number(booking.totalPrice) || 0;
    const advance = Number(booking.advancePaid) || 0;
    return Math.max(0, total - advance);
}

function renderBalance(total, advance, status) {
    if (status === 'Checked-Out' || status === 'Cancelled') {
        return '<span class="balance-zero">Paid</span>';
    }
    const paid = advance || 0;
    const balance = total - paid;
    if (balance <= 0) {
        return '<span class="balance-zero">Paid</span>';
    }
    return '<span class="balance-positive">\u20B9' + balance.toLocaleString('en-IN') + '</span>';
}

document.addEventListener('DOMContentLoaded', async function() {
    setupNavigation();
    setupSidebarToggle();
    setupEscapeClose();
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
        if (authSession.role === 'guest') {
            // Guest sessions load only their own booking, guests and requests.
            await startGuestSession(authSession);
        } else {
            await enterAdminApp();
        }
    } catch (err) {
        console.error('Init error:', err);
    }
});

// Live updates for the requests channel (guest + admin) so status changes
// (e.g. a complaint being confirmed) appear without reloading the page.
// Admins listen to the whole collection; guests only to their own booking.
function startRequestsListener() {
    if (requestsUnsub) { try { requestsUnsub(); } catch (e) { } }
    if (!authSession) return;
    try {
        if (authSession.role === 'guest') {
            if (!guestBooking) return;
            const bookingId = guestBooking.id;
            let q = db.collection('requests').where('bookingId', '==', bookingId);
            if (guestRoom && guestRoom.number) {
                q = q.where('roomNumber', '==', String(guestRoom.number));
            }
            requestsUnsub = q.onSnapshot(snapshot => {
                if (!authSession || authSession.role !== 'guest') return;
                if (!guestBooking || guestBooking.id !== bookingId) return;
                cachedRequests = snapshot.docs.map(doc => doc.data()).filter(r => r.bookingId === bookingId);
                renderGuestRequests();
            }, () => { /* ignore transient listener errors */ });
            return;
        }
        requestsUnsub = db.collection('requests').onSnapshot(snapshot => {
            const docs = snapshot.docs.map(doc => doc.data());
            cachedRequests = docs;
            if (!authSession || authSession.role !== 'admin') return;
            if (knownAdminRequestIds === null) {
                knownAdminRequestIds = new Set(docs.map(r => r.id));
            } else {
                const fresh = docs.filter(r => r.status === 'pending' && !knownAdminRequestIds.has(r.id));
                knownAdminRequestIds = new Set(docs.map(r => r.id));
                if (fresh.length > 0) {
                    playNotificationChime();
                    const first = fresh[0];
                    const extra = fresh.length > 1 ? ' (+' + (fresh.length - 1) + ' more)' : '';
                    showToast('New request from Room ' + first.roomNumber + ' — ' + requestDisplayLabel(first) + extra, 'info');
                }
            }
            updateRequestsBadge();
            renderAdminRequests();
            renderReports();
    if (typeof renderDashboardCharts === 'function') renderDashboardCharts();
        }, () => { /* ignore transient listener errors */ });
    } catch (e) { /* ignore */ }
}

// Admin start-up: paint the room rack as soon as rooms arrive, show loading
// placeholders for everything else, and never let one slow or failed read block
// the dashboard. Room-status sync runs afterwards in the background.
async function enterAdminApp() {
    adminDataLoading = true;
    renderDashboard(); // placeholders while rooms load

    try {
        await initRooms();
    } catch (err) {
        console.warn('Could not load rooms', err);
    }
    renderDashboard(); // rooms are ready — show the rack and occupancy right away

    await loadAllData();
    adminDataLoading = false;
    knownAdminRequestIds = new Set(cachedRequests.map(r => r.id));
    startRequestsListener();
    updateRequestsBadge();
    renderDashboard();

    // Background sync — the dashboard never waits for these writes.
    updateRoomStatusesFromBookings()
        .then(() => {
            if (authSession && authSession.role === 'admin') {
                renderRoomGrid();
                renderDashboard();
            }
        })
        .catch(err => console.warn('Room status sync skipped', err));
}

async function loadAllData() {
    // Load each collection independently so a single failure does not empty the app.
    const loaders = [
        ['guests', () => getGuests()],
        ['bookings', () => getBookings()],
        ['checkouts', () => getCheckouts()],
        ['requests', () => getRequests()],
        ['shift notes', () => getShiftNotes()],
        ['activity log', () => getActivityLog()]
    ];
    const results = await Promise.allSettled(loaders.map(([, load]) => load()));
    results.forEach((res, i) => {
        if (res.status === 'rejected') {
            console.warn('Could not load ' + loaders[i][0] + ' — continuing with the rest', res.reason);
        }
    });
    // Free storage: strip leftover photos from already-completed complaints.
    try { await purgeResolvedComplaintImages(); } catch (e) { /* ignore */ }
}

function setupEscapeClose() {
    document.addEventListener('keydown', function(e) {
        if (e.key !== 'Escape') return;
        const lightbox = document.getElementById('imageLightbox');
        if (lightbox && lightbox.classList.contains('active')) { closeImageLightbox(); return; }
        const regView = document.getElementById('dailyRegisterOverlay');
        if (regView && regView.classList.contains('active')) { closeDailyRegister(); return; }
        const idView = document.getElementById('idViewOverlay');
        if (idView && idView.classList.contains('active')) { closeGuestIdView(); return; }
        const openModals = [
            ['stayRequestModal', closeStayRequestModal],
            ['stayActionModal', closeStayActionModal],
            ['confirmRequestModal', closeConfirmRequestModal],
            ['checkoutModal', closeCheckoutModal],
            ['complaintModal', closeComplaintModal],
            ['roomModal', closeRoomModal],
            ['bookingModal', closeBookingModal],
            ['guestDetailModal', closeGuestDetailModal],
            ['guestModal', closeGuestModal]
        ];
        for (const [id, fn] of openModals) {
            const el = document.getElementById(id);
            if (el && el.classList.contains('active')) { fn(); return; }
        }
    });
}

function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function() {
            const page = this.dataset.page;
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            this.classList.add('active');
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('page-' + page).classList.add('active');
            const currentEl = document.getElementById('topbarCurrent');
            if (currentEl) currentEl.textContent = PAGE_LABELS[page] || page;
            closeSidebar();
            if (page === 'dashboard') renderDashboard();
            if (page === 'bookings') { renderBookings(); renderGuests(); }
            if (page === 'calendar') renderCalendar();
            if (page === 'requests') loadRequests();
            if (page === 'devices') loadDevices();
            if (page === 'activity') loadActivityLog();
            if (page === 'settings') renderSettings();
            if (page !== 'settings') hideExportedKey();
            if (page === 'guest-home') renderGuestHome();
            if (page === 'guest-requests') renderGuestRequests();
            if (authSession && authSession.role === 'admin') primeNotificationAudio();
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
    const loading = adminDataLoading;
    const guests = cachedGuests;
    const bookings = cachedBookings;
    const rooms = cachedRooms;
    const today = getToday();
    const activeBookings = bookings.filter(b =>
        (b.status === 'Confirmed' || b.status === 'Checked-In') && b.checkOut >= today
    );

    const availableCount = rooms.filter(r => r.status === 'available').length;
    const occupiedCount = rooms.filter(r => r.status === 'occupied').length;
    const totalRooms = rooms.length;
    const roomsKnown = totalRooms > 0 || !loading;
    const occupancyPct = totalRooms ? Math.round((occupiedCount / totalRooms) * 100) : 0;

    // While guests/bookings are still loading show "—" instead of a misleading 0.
    document.getElementById('statTotalGuests').textContent = loading ? '\u2014' : guests.length;
    document.getElementById('statActiveBookings').textContent = loading ? '\u2014' : activeBookings.length;
    document.getElementById('statAvailableRooms').textContent = roomsKnown ? availableCount : '\u2014';
    document.getElementById('statOccupiedRooms').textContent = roomsKnown ? occupiedCount : '\u2014';

    const guestsMeta = document.getElementById('statTotalGuestsMeta');
    if (guestsMeta) guestsMeta.textContent = loading ? 'Loading guests\u2026' : (guests.length === 1 ? '1 registered profile' : 'Registered profiles');
    const bookingsMeta = document.getElementById('statActiveBookingsMeta');
    if (bookingsMeta) bookingsMeta.textContent = loading ? 'Loading bookings\u2026' : 'Confirmed or in-house';
    const availMeta = document.getElementById('statAvailableRoomsMeta');
    if (availMeta) availMeta.textContent = roomsKnown ? ('of ' + totalRooms + ' total rooms') : 'Loading rooms\u2026';
    const occMeta = document.getElementById('statOccupiedRoomsMeta');
    if (occMeta) occMeta.textContent = roomsKnown ? (occupancyPct + '% occupancy today') : 'Loading rooms\u2026';

    renderRoomGrid();

    if (loading) {
        renderDashboardLoadingPlaceholders(roomsKnown);
        return;
    }

    renderRecentBookings();
    renderTodayActivity();
    renderReports();
    renderShiftNotes();
}

// Lightweight skeleton shimmer placeholders for dashboard sections still fetching.
function renderDashboardLoadingPlaceholders(roomsKnown) {
    const tbody = document.getElementById('recentBookingsBody');
    if (tbody) {
        tbody.innerHTML = [1, 2, 3].map(() => `
            <tr class="skeleton-row">
                <td><span class="skeleton skeleton-line skeleton-sm"></span></td>
                <td><span class="skeleton skeleton-line skeleton-md"></span></td>
                <td><span class="skeleton skeleton-line skeleton-xs"></span></td>
                <td><span class="skeleton skeleton-line skeleton-sm"></span></td>
                <td><span class="skeleton skeleton-line skeleton-sm"></span></td>
                <td><span class="skeleton skeleton-line skeleton-pill"></span></td>
            </tr>
        `).join('');
    }

    const inCount = document.getElementById('todayCheckinsCount');
    const outCount = document.getElementById('todayCheckoutsCount');
    if (inCount) inCount.textContent = '\u2013';
    if (outCount) outCount.textContent = '\u2013';
    const skelList = '<div class="skeleton-list"><span class="skeleton skeleton-line skeleton-lg"></span><span class="skeleton skeleton-line skeleton-md"></span></div>';
    const checkins = document.getElementById('todayCheckins');
    if (checkins) checkins.innerHTML = skelList;
    const checkouts = document.getElementById('todayCheckouts');
    if (checkouts) checkouts.innerHTML = skelList;

    const grid = document.getElementById('reportsGrid');
    if (grid) {
        const count = roomsKnown ? 4 : 6;
        grid.innerHTML = Array.from({ length: count }).map(() => `
            <div class="report-tile report-tile--skeleton" aria-hidden="true">
                <span class="skeleton skeleton-line skeleton-sm"></span>
                <span class="skeleton skeleton-line skeleton-val"></span>
                <span class="skeleton skeleton-line skeleton-md"></span>
            </div>
        `).join('');
    }
}

function formatRs(amount) {
    return '\u20B9' + (Number(amount) || 0).toLocaleString('en-IN');
}

// Admin dashboard reports: everything is derived from data already loaded.
function renderReports() {
    const grid = document.getElementById('reportsGrid');
    if (!grid) return;

    const today = getToday();
    const monthKey = today.slice(0, 7);
    const rooms = cachedRooms || [];
    const bookings = cachedBookings || [];

    const occupiedRooms = rooms.filter(r => r.status === 'occupied').length;
    const totalRooms = rooms.length;
    const occupancyPct = totalRooms ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    // In-house bookings right now (room occupied by an active stay)
    const inHouse = bookings.filter(b =>
        b.status !== 'Cancelled' && b.status !== 'Checked-Out' &&
        today >= b.checkIn && today <= b.checkOut
    );
    const activeGuestIds = new Set();
    inHouse.forEach(b => {
        const ids = b.guestIds || (b.guestId ? [b.guestId] : []);
        ids.forEach(id => activeGuestIds.add(id));
    });

    const checkinsToday = bookings.filter(b => b.checkIn === today && b.status !== 'Cancelled');
    const checkoutsToday = (cachedCheckouts || []).filter(c => c.date === today);
    const dueCheckoutsToday = bookings.filter(b => b.checkOut === today && b.status !== 'Cancelled');

    // Revenue: bookings whose check-in falls in the current month
    const monthBookings = bookings.filter(b =>
        b.status !== 'Cancelled' && String(b.checkIn || '').slice(0, 7) === monthKey
    );
    const bookingValue = monthBookings.reduce((s, b) => s + (Number(b.totalPrice) || 0), 0);
    const advancesCollected = monthBookings.reduce((s, b) => s + (Number(b.advancePaid) || 0), 0);
    const outstanding = monthBookings.reduce((s, b) => s + getBookingBalance(b), 0);

    const reqs = cachedRequests || [];
    const pendingRequests = reqs.filter(r => r.status === 'pending').length;
    const openComplaints = reqs.filter(r => r.type === 'complaint' && r.status !== 'done').length;
    const completedThisMonth = reqs.filter(r =>
        r.status === 'done' && String(r.resolvedAt || '').slice(0, 7) === monthKey
    ).length;

    const tiles = [
        {
            label: 'Occupancy Today',
            value: occupancyPct + '%',
            sub: occupiedRooms + ' of ' + totalRooms + ' rooms occupied',
            extra: `<div class="report-bar"><span style="width:${occupancyPct}%"></span></div>`,
            cls: 'report-occupancy'
        },
        { label: 'Active Guests Now', value: activeGuestIds.size, sub: inHouse.length + ' active stay' + (inHouse.length === 1 ? '' : 's') },
        { label: 'Check-ins Today', value: checkinsToday.length, sub: 'Scheduled arrivals today' },
        { label: 'Check-outs Today', value: checkoutsToday.length, sub: dueCheckoutsToday.length + ' due to check out today' },
        { label: 'Booking Value (This Month)', value: formatRs(bookingValue), sub: monthBookings.length + ' booking' + (monthBookings.length === 1 ? '' : 's') + ' with check-in this month' },
        { label: 'Advances Collected', value: formatRs(advancesCollected), sub: 'From this month\'s bookings' },
        { label: 'Outstanding Balance', value: formatRs(outstanding), sub: 'Still to collect this month' },
        { label: 'Pending Requests', value: pendingRequests, sub: 'Waiting for staff action', cls: pendingRequests > 0 ? 'report-alert' : '' },
        { label: 'Open Complaints', value: openComplaints, sub: 'Pending or acknowledged', cls: openComplaints > 0 ? 'report-alert' : '' },
        { label: 'Completed This Month', value: completedThisMonth, sub: 'Requests & complaints closed' }
    ];

    grid.innerHTML = tiles.map(t => `
        <div class="report-tile ${t.cls || ''}">
            <div class="report-label">${escapeHtml(t.label)}</div>
            <div class="report-value">${escapeHtml(String(t.value))}</div>
            <div class="report-sub">${escapeHtml(t.sub)}</div>
            ${t.extra || ''}
        </div>
    `).join('');
}

// Red pending count on the admin "Requests" sidebar item.
function updateRequestsBadge() {
    const badge = document.getElementById('navRequestsBadge');
    if (!badge) return;
    const count = (authSession && authSession.role === 'admin')
        ? cachedRequests.filter(r => r.status === 'pending').length
        : 0;
    if (count > 0) {
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.style.display = 'inline-flex';
    } else {
        badge.style.display = 'none';
    }
}

// Soft two-tone chime for new requests (Web Audio, no audio file needed).
function primeNotificationAudio() {
    try {
        if (!notificationAudioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            notificationAudioCtx = new Ctx();
        }
        if (notificationAudioCtx.state === 'suspended') {
            notificationAudioCtx.resume().catch(() => {});
        }
    } catch (e) { /* audio not available */ }
}

function playNotificationChime() {
    try {
        primeNotificationAudio();
        const ctx = notificationAudioCtx;
        if (!ctx) return;
        const now = ctx.currentTime;
        [[880, 0], [1174.66, 0.16]].forEach(([freq, offset]) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.3);
        });
    } catch (e) { /* autoplay may be blocked until the first click */ }
}

function renderRoomGrid() {
    const rooms = [...cachedRooms].sort((a, b) => {
        const numA = parseInt(a.number, 10);
        const numB = parseInt(b.number, 10);
        if (numA !== numB) return numA - numB;
        return String(a.number).localeCompare(String(b.number));
    });
    const grid = document.getElementById('roomGrid');
    if (!grid) return;
    if (rooms.length === 0) {
        grid.innerHTML = '<div class="empty-state">' + (adminDataLoading ? 'Loading rooms\u2026' : 'No rooms configured.') + '</div>';
        return;
    }

    // Group rooms by floor (leading digit of room number) for a crisp PMS rack.
    const floors = new Map();
    rooms.forEach(room => {
        const numStr = String(room.number || '');
        const floorKey = numStr.length >= 3 ? numStr[0] : '0';
        if (!floors.has(floorKey)) floors.set(floorKey, []);
        floors.get(floorKey).push(room);
    });

    const floorKeys = Array.from(floors.keys()).sort((a, b) => Number(a) - Number(b));
    grid.innerHTML = floorKeys.map(fk => {
        const label = fk === '0' ? 'Rooms' : 'Floor ' + fk;
        const cells = floors.get(fk).map(room => {
            const bedShort = room.bedType === 'Double' ? 'Dbl' : (room.bedType === 'Single' ? 'Sgl' : (room.bedType || ''));
            const meta = [room.type, bedShort].filter(Boolean).join(' \u00B7 ');
            const status = room.status || 'available';
            return `
                <button type="button" class="room-cell ${escapeHtml(status)}" onclick="openRoomModal('${escapeHtml(room.id)}')">
                    <span class="room-cell-top">
                        <span class="room-number">${escapeHtml(room.number)}</span>
                        <span class="room-dot" aria-hidden="true"></span>
                    </span>
                    <span class="room-meta">${escapeHtml(meta)}</span>
                    <span class="room-status">${escapeHtml(status)}</span>
                </button>`;
        }).join('');
        return `
            <div class="room-floor-row">
                <div class="room-floor-label">${escapeHtml(label)}</div>
                <div class="room-floor-cells">${cells}</div>
            </div>`;
    }).join('');
}

function renderTodayActivity() {
    const today = getToday();
    const checkins = cachedBookings.filter(b => b.checkIn === today);
    const checkouts = cachedCheckouts.filter(c => c.date === today);

    const checkinCountEl = document.getElementById('todayCheckinsCount');
    if (checkinCountEl) checkinCountEl.textContent = String(checkins.length);
    const checkoutCountEl = document.getElementById('todayCheckoutsCount');
    if (checkoutCountEl) checkoutCountEl.textContent = String(checkouts.length);

    const checkinContainer = document.getElementById('todayCheckins');
    if (checkins.length === 0) {
        checkinContainer.innerHTML = '<div class="activity-empty activity-empty--action"><span>No check-ins scheduled today</span><button type="button" class="btn btn-secondary btn-sm" onclick="openBookingModal()">+ New Booking</button></div>';
    } else {
        checkinContainer.innerHTML = checkins.map(b => {
            const guestIds = b.guestIds || (b.guestId ? [b.guestId] : []);
            const names = guestIds.map(gid => {
                const g = cachedGuests.find(guest => guest.id === gid);
                return g ? g.name : 'Unknown';
            });
            const room = cachedRooms.find(r => r.id === b.roomId);
            const tag = room ? ('Rm ' + room.number) : (b.reference || '-');
            return `
                <div class="activity-item">
                    <span class="activity-name">${names.map(n => escapeHtml(n)).join(', ')}</span>
                    <span class="activity-room">${escapeHtml(tag)}</span>
                </div>
            `;
        }).join('');
    }

    const checkoutContainer = document.getElementById('todayCheckouts');
    if (checkouts.length === 0) {
        checkoutContainer.innerHTML = '<div class="activity-empty">No check-outs completed today</div>';
    } else {
        checkoutContainer.innerHTML = checkouts.map(c => `
            <div class="activity-item">
                <span class="activity-name">Room ${escapeHtml(c.roomNumber)}</span>
                <span class="activity-actions-inline">
                    <span class="activity-room">Checked out</span>
                    <button type="button" class="btn btn-whatsapp btn-xs" onclick="sendCheckoutThankYouWhatsApp('${escapeHtml(c.bookingId || '')}', '${escapeHtml(c.roomNumber || '')}')" title="Send WhatsApp thank-you & Google review link">WhatsApp</button>
                </span>
            </div>
        `).join('');
    }
}

function renderRecentBookings() {
    const bookings = cachedBookings;
    const guests = cachedGuests;
    const rooms = cachedRooms;

    const recent = [...bookings]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);

    const tbody = document.getElementById('recentBookingsBody');
    if (recent.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="cell-empty"><div class="empty-action"><span>No bookings yet</span><button type="button" class="btn btn-primary btn-sm" onclick="openBookingModal()">+ New Booking</button></div></td></tr>';
        return;
    }

    tbody.innerHTML = recent.map(b => {
        const guestIds = b.guestIds || (b.guestId ? [b.guestId] : []);
        const names = guestIds.map(gid => {
            const g = guests.find(guest => guest.id === gid);
            return g ? g.name : 'Unknown';
        });
        const room = rooms.find(r => r.id === b.roomId);
        const status = b.status || 'Confirmed';
        return `
            <tr>
                <td class="cell-ref">${escapeHtml(b.reference || '-')}</td>
                <td>${names.map(n => escapeHtml(n)).join(', ')}</td>
                <td class="cell-mono">${room ? escapeHtml(room.number) : '-'}</td>
                <td class="cell-date">${formatDisplayDate(b.checkIn)}${b.checkInTime ? ', ' + formatTime12(b.checkInTime) : ''}</td>
                <td class="cell-date">${formatDisplayDate(b.checkOut)}${b.checkOutTime ? ', ' + formatTime12(b.checkOutTime) : ''}</td>
                <td><span class="status-badge ${statusBadgeClass(status)}">${escapeHtml(status)}</span></td>
            </tr>
        `;
    }).join('');
}

function guestSourceLabel(source) {
    return source === 'online' ? 'Online booking' : 'Walk-in at counter';
}

function guestSourceBadge(source) {
    const isOnline = source === 'online';
    return `<span class="source-badge ${isOnline ? 'online' : 'counter'}">${isOnline ? 'Online' : 'Walk-in'}</span>`;
}

function bookingGuestMixLine(b) {
    const gids = b.guestIds || (b.guestId ? [b.guestId] : []);
    const adults = b.adults !== undefined && b.adults !== null ? Number(b.adults) : gids.length;
    const children = Number(b.children) || 0;
    const extraBeds = Number(b.extraBeds) || 0;
    const parts = [];
    if (adults > 0) parts.push(adults + ' Adult' + (adults === 1 ? '' : 's'));
    if (children > 0) parts.push(children + ' Child' + (children === 1 ? '' : 'ren'));
    if (extraBeds > 0) parts.push(extraBeds + ' extra bed' + (extraBeds === 1 ? '' : 's'));
    return parts.join(' \u00B7 ');
}

function updateBookingsViewCounts() {
    const bookingsCount = document.getElementById('bookingsViewCount');
    if (bookingsCount) bookingsCount.textContent = String((cachedBookings || []).filter(b => b.status !== 'Checked-Out').length);
    const guestsCount = document.getElementById('guestsViewCount');
    if (guestsCount) guestsCount.textContent = String((cachedGuests || []).length);
}

function switchBookingsView(view) {
    currentBookingsView = view === 'guests' ? 'guests' : 'bookings';
    document.querySelectorAll('#bookingsViewTabs .booking-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.view === currentBookingsView);
    });
    const listPanel = document.getElementById('bookingsListPanel');
    const guestPanel = document.getElementById('bookingsGuestsPanel');
    if (listPanel) listPanel.style.display = currentBookingsView === 'bookings' ? '' : 'none';
    if (guestPanel) guestPanel.style.display = currentBookingsView === 'guests' ? '' : 'none';
    if (currentBookingsView === 'guests') renderGuests(); else renderBookings();
}

function renderGuests() {
    const tbody = document.getElementById('guestsBody');
    if (!tbody) return;
    const guests = cachedGuests || [];
    const searchInput = document.getElementById('guestSearch');
    const search = (searchInput ? searchInput.value : '').toLowerCase();
    const filtered = guests.filter(g =>
        String(g.name || '').toLowerCase().includes(search) ||
        String(g.phone || '').includes(search) ||
        (g.serialNo && String(g.serialNo).toLowerCase().includes(search))
    );
    updateBookingsViewCounts();

    if (filtered.length === 0) {
        const emptyAction = guests.length > 0
            ? `<button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('guestSearch').value='';filterGuests()">Clear search</button>`
            : `<button type="button" class="btn btn-primary btn-sm" onclick="openGuestModal()">+ Add Guest</button>`;
        tbody.innerHTML = `<tr><td colspan="5" class="cell-empty"><div class="empty-action"><span>${guests.length > 0 ? 'No guests match your search' : 'No guests yet'}</span>${emptyAction}</div></td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(g => `
        <tr>
            <td><span class="clickable-name" onclick="openGuestDetailModal('${g.id}')">${escapeHtml(g.name)}</span></td>
            <td class="cell-mono">${escapeHtml(g.phone)}</td>
            <td class="cell-mono">${escapeHtml(g.serialNo || '-')}</td>
            <td>${guestSourceBadge(g.source)}</td>
            <td class="col-actions">
                <button type="button" class="btn-icon" onclick="openGuestModal('${g.id}')" title="Edit guest" aria-label="Edit guest">${UI_ICONS.edit}</button>
                <button type="button" class="btn-icon btn-icon--danger" onclick="deleteGuest('${g.id}')" title="Delete guest" aria-label="Delete guest">${UI_ICONS.trash}</button>
            </td>
        </tr>
    `).join('');
}

function filterGuests() {
    renderGuests();
}

function setBookingFilter(filter, btn) {
    currentBookingFilter = filter;
    document.querySelectorAll('#bookingTabs .booking-tab').forEach(t => t.classList.remove('active'));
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
            return g && (String(g.name || '').toLowerCase().includes(search) || String(g.phone || '').includes(search));
        });
        const room = rooms.find(r => r.id === b.roomId);
        const hasRoom = room && String(room.number || '').includes(search);
        const hasRef = String(b.reference || '').toLowerCase().includes(search);
        return !search || hasGuest || hasRoom || hasRef;
    });

    if (currentBookingFilter === 'upcoming') {
        filtered = filtered.filter(b =>
            b.status !== 'Checked-Out' && b.status !== 'Cancelled' && b.checkIn > today
        );
    } else if (currentBookingFilter === 'checked-in') {
        filtered = filtered.filter(b =>
            b.status !== 'Checked-Out' && b.status !== 'Cancelled' && today >= b.checkIn && today <= b.checkOut
        );
    } else if (currentBookingFilter === 'checked-out') {
        filtered = filtered.filter(b => b.status === 'Checked-Out' || b.checkOut < today);
    } else {
        filtered = filtered.filter(b => b.status !== 'Checked-Out');
    }

    filtered.sort((a, b) => new Date(b.checkIn) - new Date(a.checkIn));

    const tbody = document.getElementById('bookingsBody');
    updateBookingsViewCounts();
    if (typeof renderConflictBanners === 'function') renderConflictBanners();
    if (filtered.length === 0) {
        const hasAny = bookings.length > 0;
        const emptyAction = hasAny
            ? `<button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('bookingSearch').value='';setBookingFilter('all', document.querySelector('#bookingTabs .booking-tab'))">Show all bookings</button>`
            : `<button type="button" class="btn btn-primary btn-sm" onclick="openBookingModal()">+ New Booking / Check-in</button>`;
        tbody.innerHTML = `<tr><td colspan="10" class="cell-empty"><div class="empty-action"><span>${hasAny ? 'No bookings match this view' : 'No bookings yet'}</span>${emptyAction}</div></td></tr>`;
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
        const mixLine = bookingGuestMixLine(b);
        return `
            <tr>
                <td class="cell-ref">${escapeHtml(b.reference || '-')}</td>
                <td>
                    <div class="guest-tags">${names.map(n => `<span class="guest-tag">${escapeHtml(n)}</span>`).join('')}</div>
                    ${mixLine ? `<div class="booking-mix-line">${escapeHtml(mixLine)}</div>` : ''}
                </td>
                <td>${guestSourceBadge(b.source)}</td>
                <td class="cell-mono">${room ? escapeHtml(room.number) : '-'}</td>
                <td class="cell-date">${formatDisplayDate(b.checkIn)}${b.checkInTime ? ', ' + formatTime12(b.checkInTime) : ''}</td>
                <td class="cell-date">${formatDisplayDate(b.checkOut)}${b.checkOutTime ? ', ' + formatTime12(b.checkOutTime) : ''}</td>
                <td class="col-num cell-money">${b.totalPrice > 0 ? '\u20B9' + b.totalPrice.toLocaleString('en-IN') : '-'}</td>
                <td class="col-num">${b.totalPrice > 0 ? renderBalance(b.totalPrice, b.advancePaid, status) : '-'}</td>
                <td>${statusSelect}</td>
                <td class="col-actions">
                    ${isCheckedOut
                        ? `<button type="button" class="btn btn-whatsapp btn-xs" onclick="sendCheckoutThankYouWhatsApp('${b.id}', '${room ? escapeHtml(room.number) : ''}')" title="Send WhatsApp thank-you & Google review link">WhatsApp</button>`
                        : `${(b.checkOut && b.checkOut <= today)
                            ? `<button type="button" class="btn btn-whatsapp btn-xs" onclick="sendCheckoutReminderWhatsApp('${b.id}')" title="Send WhatsApp check-out reminder">Remind</button>`
                            : `<button type="button" class="btn btn-whatsapp btn-xs" onclick="sendBookingConfirmationWhatsApp('${b.id}')" title="Send WhatsApp booking confirmation & location">Confirm</button>`}
                           <button type="button" class="btn btn-secondary btn-xs" onclick="openExtendStayForBooking('${b.id}')" title="Extend stay">Extend</button>`}
                    <button type="button" class="btn-icon" onclick="openBookingModal('${b.id}')" title="Edit booking" aria-label="Edit booking">${UI_ICONS.edit}</button>
                    <button type="button" class="btn-icon btn-icon--danger" onclick="deleteBooking('${b.id}')" title="Delete booking" aria-label="Delete booking">${UI_ICONS.trash}</button>
                </td>
            </tr>
        `;
    }).join('');
}

function filterBookings() {
    renderBookings();
}

async function changeBookingStatus(bookingId, newStatus) {
    try {
        await updateBookingStatus(bookingId, newStatus);
        const booking = getBookingById(bookingId);
        const statusRoom = booking ? getRoomById(booking.roomId) : null;
        logActivity('Status Changed', ((booking && booking.reference) || bookingId) + (statusRoom ? (' · Room ' + statusRoom.number) : '') + ' → ' + newStatus);
        if (newStatus === 'Checked-Out') {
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
                logActivity('Checked Out', 'Room ' + (room ? room.number : '') + (booking.reference ? ' · ' + booking.reference : '') + ' · status changed');
                showCheckoutWhatsAppToast(bookingId, room ? room.number : '');
            }
        } else if (newStatus === 'Checked-In') {
            if (booking) {
                await updateRoomStatus(booking.roomId, 'occupied');
            }
        }
        await updateRoomStatusesFromBookings();
        if (booking) {
            const gids = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            await syncGuestActiveRoomEmails(gids);
        }
        showToast('Booking status updated');
        renderRoomGrid();
        renderBookings();
        renderDashboard();
    } catch (err) {
        console.error('Status update error:', err);
        showToast('Could not update booking status', 'error');
        renderBookings();
    }
}

function setUploadPreview(previewId, placeholderId, src, isLocked) {
    const preview = document.getElementById(previewId);
    const placeholder = document.getElementById(placeholderId);
    const safe = safeImg(src);
    if (safe) {
        preview.src = safe;
        preview.style.display = 'block';
        placeholder.style.display = 'none';
    } else {
        preview.style.display = 'none';
        preview.removeAttribute('src');
        placeholder.style.display = 'flex';
        const span = placeholder.querySelector('span');
        if (span) {
            if (isLocked) {
                span.textContent = 'Encrypted on another device — upload to replace';
            } else if (previewId === 'frontPreview') {
                span.textContent = 'Upload front';
            } else if (previewId === 'backPreview') {
                span.textContent = 'Upload back';
            } else {
                span.textContent = 'Upload signature photo';
            }
        }
    }
}

function openGuestModal(id) {
    const modal = document.getElementById('guestModal');
    const title = document.getElementById('guestModalTitle');
    const form = document.getElementById('guestForm');
    const notice = document.getElementById('guestLockedNotice');

    form.reset();
    const counterRadio = document.querySelector('input[name="guestSource"][value="counter"]');
    if (counterRadio) counterRadio.checked = true;
    document.getElementById('guestId').value = '';
    currentGuestAadharFront = null;
    currentGuestAadharBack = null;
    currentGuestSignature = null;
    lockedImageFlags = { aadharFront: false, aadharBack: false, signature: false };
    setUploadPreview('frontPreview', 'frontPlaceholder', '', false);
    setUploadPreview('backPreview', 'backPlaceholder', '', false);
    setUploadPreview('signaturePreview', 'signaturePlaceholder', '', false);
    if (notice) { notice.style.display = 'none'; notice.textContent = ''; }
    const phoneMatch = document.getElementById('guestPhoneMatch');
    if (phoneMatch) { phoneMatch.style.display = 'none'; phoneMatch.innerHTML = ''; }

    if (id) {
        const guest = getGuestById(id);
        if (guest) {
            title.textContent = 'Edit Guest';
            document.getElementById('guestId').value = guest.id;
            document.getElementById('guestName').value = guest.name || '';
            document.getElementById('guestPhone').value = guest.phone || '';
            document.getElementById('guestEmail').value = guest.email || '';
            document.getElementById('guestSerialNo').value = guest.serialNo || '';
            document.getElementById('guestNotes').value = guest.notes || '';
            const guestSrc = guest.source === 'online' ? 'online' : 'counter';
            document.querySelectorAll('input[name="guestSource"]').forEach(r => { r.checked = (r.value === guestSrc); });

            lockedImageFlags = {
                aadharFront: Boolean(guest.aadharFrontLocked),
                aadharBack: Boolean(guest.aadharBackLocked),
                signature: Boolean(guest.signatureLocked)
            };
            const hasLockedField =
                lockedImageFlags.aadharFront || lockedImageFlags.aadharBack || lockedImageFlags.signature ||
                isUndecryptableValue(guest.phone) || isUndecryptableValue(guest.email) ||
                isUndecryptableValue(guest.serialNo) || isUndecryptableValue(guest.notes);
            if (notice && hasLockedField) {
                notice.textContent = 'Some fields were encrypted with a key from another device. Untouched locked fields are preserved automatically — import the backup key under Settings to view them.';
                notice.style.display = 'block';
            }

            if (guest.aadharFront) currentGuestAadharFront = guest.aadharFront;
            if (guest.aadharBack) currentGuestAadharBack = guest.aadharBack;
            if (guest.signature) currentGuestSignature = guest.signature;

            setUploadPreview('frontPreview', 'frontPlaceholder', guest.aadharFront, lockedImageFlags.aadharFront);
            setUploadPreview('backPreview', 'backPlaceholder', guest.aadharBack, lockedImageFlags.aadharBack);
            setUploadPreview('signaturePreview', 'signaturePlaceholder', guest.signature, lockedImageFlags.signature);
        }
    } else {
        title.textContent = 'Add Guest';
        clearDraft('guest');
    }

    modal.classList.add('active');

    if (!guestDraftBound) {
        guestDraftBound = true;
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
}

function closeGuestModal() {
    document.getElementById('guestModal').classList.remove('active');
}

async function handleAadharUpload(event, side) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
        // Compress so front + back + signature comfortably fit Firestore's 1 MB doc limit.
        const compressed = await compressImageFile(file, 1024, 0.72, 250000);
        if (side === 'front') {
            currentGuestAadharFront = compressed;
            lockedImageFlags.aadharFront = false;
            setUploadPreview('frontPreview', 'frontPlaceholder', compressed, false);
        } else {
            currentGuestAadharBack = compressed;
            lockedImageFlags.aadharBack = false;
            setUploadPreview('backPreview', 'backPlaceholder', compressed, false);
        }
    } catch (err) {
        console.warn('Aadhaar image error', err);
        showToast(err.message || 'Could not process image', 'error');
        event.target.value = '';
    }
}

async function handleSignatureUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
        const compressed = await compressImageFile(file, 960, 0.75, 180000);
        currentGuestSignature = compressed;
        lockedImageFlags.signature = false;
        setUploadPreview('signaturePreview', 'signaturePlaceholder', compressed, false);
    } catch (err) {
        console.warn('Signature image error', err);
        showToast(err.message || 'Could not process signature image', 'error');
        event.target.value = '';
    }
}

async function saveGuest(event) {
    event.preventDefault();
    if (isSaving) return;
    isSaving = true;

    try {
        const isEdit = Boolean(document.getElementById('guestId').value);
        const id = document.getElementById('guestId').value || generateId();
        const existing = isEdit ? getGuestById(id) : null;
        const guest = {
            id: id,
            name: document.getElementById('guestName').value.trim(),
            phone: document.getElementById('guestPhone').value.trim(),
            email: document.getElementById('guestEmail').value.trim(),
            serialNo: document.getElementById('guestSerialNo').value.trim(),
            source: (document.querySelector('input[name="guestSource"]:checked') || {}).value === 'online' ? 'online' : 'counter',
            aadharFront: currentGuestAadharFront,
            aadharBack: currentGuestAadharBack,
            signature: currentGuestSignature,
            notes: document.getElementById('guestNotes').value.trim(),
            activeRoomEmail: (existing && existing.activeRoomEmail) || '',
            createdAt: (existing && existing.createdAt) || new Date().toISOString()
        };
        if (lockedImageFlags.aadharFront && !guest.aadharFront) guest.aadharFrontLocked = true;
        if (lockedImageFlags.aadharBack && !guest.aadharBack) guest.aadharBackLocked = true;
        if (lockedImageFlags.signature && !guest.signature) guest.signatureLocked = true;

        await saveGuestData(guest);
        logActivity(isEdit ? 'Edited Guest' : 'Added Guest', guest.name || id);
        clearDraft('guest');
        showToast(isEdit ? 'Guest updated' : 'Guest added');
        closeGuestModal();
        renderGuests();
        renderDashboard();
    } catch (err) {
        console.error('Save guest error:', err);
        showToast('Could not save guest', 'error');
    } finally {
        isSaving = false;
    }
}

async function deleteGuest(id) {
    if (isSaving) return;
    if (await showConfirmDialog('Are you sure you want to delete this guest?')) {
        isSaving = true;
        try {
            const existing = getGuestById(id);
            await deleteGuestData(id);
            logActivity('Deleted Guest', (existing && existing.name) ? existing.name : id);
            showToast('Guest deleted');
            renderGuests();
            renderDashboard();
        } catch (err) {
            console.error('Delete guest error:', err);
            showToast('Could not delete guest', 'error');
        } finally {
            isSaving = false;
        }
    }
}

function showBookingNotice(msg) {
    const el = document.getElementById('bookingConflictNotice');
    if (!el) return;
    if (!msg) {
        el.style.display = 'none';
        el.textContent = '';
    } else {
        el.textContent = msg;
        el.style.display = 'block';
    }
}

async function saveBooking(event) {
    event.preventDefault();
    if (isSaving) return;
    showBookingNotice('');
    syncGuestCardsFromDom();

    const isEdit = Boolean(document.getElementById('bookingId').value);
    const id = document.getElementById('bookingId').value || generateId();
    const existingBooking = isEdit ? getBookingById(id) : null;
    const roomId = document.getElementById('bookingRoom').value;
    const checkIn = document.getElementById('bookingCheckIn').value;
    const checkOut = document.getElementById('bookingCheckOut').value;
    const source = getBookingSource();
    const adults = Math.max(1, parseInt(document.getElementById('bookingAdults').value, 10) || 1);
    const children = Math.max(0, parseInt(document.getElementById('bookingChildren').value, 10) || 0);
    const totalGuests = adults + children;
    const targetCardCount = Math.min(totalGuests, MAX_GUEST_CARDS);

    if (bookingGuestDrafts.length !== targetCardCount) {
        onGuestCountChange();
    }
    // Validate each guest card.
    for (let i = 0; i < bookingGuestDrafts.length; i++) {
        const g = bookingGuestDrafts[i];
        const kind = i < adults ? 'Adult ' + (i + 1) : 'Child ' + (i - adults + 1);
        if (!String(g.name || '').trim()) {
            showBookingNotice('Please enter the full name for ' + kind + '.');
            focusGuestCardField(i, 'name');
            return;
        }
        if (i === 0 && !String(g.phone || '').trim()) {
            showBookingNotice('Please enter the phone number for the primary guest (' + kind + ').');
            focusGuestCardField(i, 'phone');
            return;
        }
        if (i === 0 && !String(g.serialNo || '').trim()) {
            showBookingNotice('Please enter the serial number for the primary guest (' + kind + ').');
            focusGuestCardField(i, 'serialNo');
            return;
        }
    }
    if (!roomId) {
        showBookingNotice('Please select a room that is free for these dates.');
        return;
    }
    if (!checkIn || !checkOut || checkOut <= checkIn) {
        showBookingNotice('Check-out date must be after the check-in date.');
        return;
    }

    isSaving = true;
    const btn = document.getElementById('bookingSubmitBtn');
    if (btn) btn.disabled = true;
    try {
        const availability = await isRoomAvailable(roomId, checkIn, checkOut, isEdit ? id : null);
        if (!availability.available) {
            const c = availability.conflict;
            const ref = (c && c.reference) ? (' (' + c.reference + ')') : '';
            const span = (c && c.checkIn && c.checkOut)
                ? (' from ' + formatDisplayDate(c.checkIn) + ' to ' + formatDisplayDate(c.checkOut))
                : '';
            showBookingNotice('This room is already booked' + ref + span + '. Choose different dates or another room.');
            return;
        }

        // Save every guest card: linked profiles are updated in place, new guests created.
        const guestIds = [];
        for (const g of bookingGuestDrafts) {
            const existingGuest = g.guestId ? getGuestById(g.guestId) : null;
            const guestId = (existingGuest && existingGuest.id) || generateId();
            const ageVal = String(g.age || '').trim();
            const guest = {
                id: guestId,
                name: String(g.name || '').trim(),
                phone: String(g.phone || '').trim(),
                email: String(g.email || '').trim(),
                idType: g.idType || 'Aadhaar',
                age: ageVal === '' ? '' : (Number(ageVal) >= 0 ? Number(ageVal) : ageVal),
                serialNo: String(g.serialNo || '').trim(),
                source: (existingGuest && existingGuest.source) || source,
                aadharFront: g.aadharFront !== undefined ? g.aadharFront : ((existingGuest && existingGuest.aadharFront) || null),
                aadharBack: g.aadharBack !== undefined ? g.aadharBack : ((existingGuest && existingGuest.aadharBack) || null),
                signature: g.signature !== undefined ? g.signature : ((existingGuest && existingGuest.signature) || null),
                notes: String(g.notes || '').trim(),
                activeRoomEmail: (existingGuest && existingGuest.activeRoomEmail) || '',
                createdAt: (existingGuest && existingGuest.createdAt) || new Date().toISOString()
            };
            if ((g.aadharFrontLocked || (existingGuest && existingGuest.aadharFrontLocked)) && !guest.aadharFront) guest.aadharFrontLocked = true;
            if ((g.aadharBackLocked || (existingGuest && existingGuest.aadharBackLocked)) && !guest.aadharBack) guest.aadharBackLocked = true;
            if ((g.signatureLocked || (existingGuest && existingGuest.signatureLocked)) && !guest.signature) guest.signatureLocked = true;
            await saveGuestData(guest);
            guestIds.push(guestId);
        }

        const oldGuestIds = existingBooking ? (existingBooking.guestIds || (existingBooking.guestId ? [existingBooking.guestId] : [])) : [];
        const existingPin = (existingBooking && existingBooking.roomPin) || '';
        const enteredPin = (document.getElementById('bookingRoomPin').value || '').trim();
        const extraBeds = getExtraBedCount();
        const extraBedRate = extraBeds > 0 ? getExtraBedRate() : 0;
        const statusSel = document.getElementById('bookingStatusSelect');
        const status = (statusSel && statusSel.value) || (source === 'counter' ? 'Checked-In' : 'Confirmed');
        const booking = {
            id: id,
            reference: (existingBooking && existingBooking.reference) || nextBookingReference(),
            status: status,
            source: source,
            adults: adults,
            children: children,
            extraBeds: extraBeds,
            extraBedRate: extraBedRate,
            guestIds: guestIds,
            roomId: roomId,
            checkIn: checkIn,
            checkOut: checkOut,
            checkInTime: document.getElementById('bookingCheckInTime').value || '14:00',
            checkOutTime: document.getElementById('bookingCheckOutTime').value || '11:00',
            pricePerNight: Math.max(0, parseFloat(document.getElementById('bookingPrice').value) || 0),
            totalPrice: Math.max(0, parseFloat(document.getElementById('bookingTotal').value) || 0),
            advancePaid: Math.max(0, parseFloat(document.getElementById('bookingAdvance').value) || 0),
            notes: String(document.getElementById('bookingNotes').value || '').trim(),
            roomPin: enteredPin || existingPin || generateRoomPin(),
            createdAt: (existingBooking && existingBooking.createdAt) || new Date().toISOString()
        };

        await saveBookingData(booking);
        const bookedRoom = getRoomById(roomId);
        const roomLabel = bookedRoom ? ('Room ' + bookedRoom.number) : '';
        const pinChanged = isEdit && existingPin && booking.roomPin !== existingPin;
        if (pinChanged && bookedRoom && bookedRoom.number) {
            await Security.revokeSessionsForUser('room' + bookedRoom.number, 'pin_reset');
            logActivity('PIN Reset', (booking.reference || id) + ' · ' + roomLabel + ' · old guest sessions revoked');
        }
        const sourceTag = source === 'online' ? 'Online booking' : 'Walk-in at counter';
        logActivity(
            isEdit ? 'Edited Booking' : 'Added Booking',
            (booking.reference || id) +
                (roomLabel ? (' · ' + roomLabel) : '') +
                ' · ' + sourceTag +
                ' · ' + adults + 'A' + (children ? '+' + children + 'C' : '') +
                (extraBeds ? (' · ' + extraBeds + ' extra bed' + (extraBeds === 1 ? '' : 's')) : '')
        );
        await updateRoomStatusesFromBookings();
        const allGuestIds = oldGuestIds.concat(guestIds);
        await syncGuestActiveRoomEmails(Array.from(new Set(allGuestIds)));
        clearDraft('booking');
        if (bookedRoom && (!isEdit || !existingPin || pinChanged)) {
            showToast(
                (isEdit ? 'Booking updated' : (source === 'counter' ? 'Checked in' : 'Booking added')) +
                ' · Guest login: room' + bookedRoom.number + ' / code ' + booking.roomPin,
                'success', 8000
            );
        } else {
            showToast(isEdit ? 'Booking updated' : (source === 'counter' ? 'Guest checked in' : 'Online booking saved'));
        }
        closeBookingModal();
        renderRoomGrid();
        renderBookings();
        renderGuests();
        renderDashboard();
        if (typeof renderCalendar === 'function') renderCalendar();
    } catch (err) {
        console.error('Save booking error:', err);
        showToast('Could not save booking', 'error');
    } finally {
        isSaving = false;
        if (btn) btn.disabled = false;
    }
}

async function deleteBooking(id) {
    if (isSaving) return;
    if (await showConfirmDialog('Are you sure you want to delete this booking?')) {
        isSaving = true;
        try {
            const existing = getBookingById(id);
            const gids = existing ? (existing.guestIds || (existing.guestId ? [existing.guestId] : [])) : [];
            const deletedRoom = existing ? getRoomById(existing.roomId) : null;
            await deleteBookingData(id);
            logActivity('Deleted Booking', ((existing && existing.reference) || id) + (deletedRoom ? (' · Room ' + deletedRoom.number) : ''));
            await updateRoomStatusesFromBookings();
            await syncGuestActiveRoomEmails(gids);
            showToast('Booking deleted');
            renderRoomGrid();
            renderBookings();
            renderDashboard();
        } catch (err) {
            console.error('Delete booking error:', err);
            showToast('Could not delete booking', 'error');
        } finally {
            isSaving = false;
        }
    }
}

async function saveRoomStatus() {
    if (!currentRoomId || isSaving) return;
    isSaving = true;
    try {
        const room = getRoomById(currentRoomId);
        const oldStatus = room ? room.status : '';
        const newStatus = document.getElementById('roomStatusSelect').value;

        if (oldStatus === 'occupied' && newStatus !== 'occupied') {
            const roomNum = room ? room.number : '';
            const today = getToday();
            const activeBooking = cachedBookings.find(b =>
                b.roomId === currentRoomId &&
                b.status !== 'Cancelled' &&
                b.status !== 'Checked-Out' &&
                today >= b.checkIn &&
                today <= b.checkOut
            );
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
                const gids = activeBooking.guestIds || (activeBooking.guestId ? [activeBooking.guestId] : []);
                await syncGuestActiveRoomEmails(gids);
            }
            if (roomNum) {
                await Security.revokeSessionsForUser('room' + roomNum, 'checkout');
            }
        }

        await updateRoomStatus(currentRoomId, newStatus);
        if (oldStatus !== newStatus) {
            const statusLabel = { available: 'Available', occupied: 'Occupied', cleaning: 'Cleaning', maintenance: 'Maintenance' };
            logActivity('Room Status', 'Room ' + (room ? room.number : '') + ' → ' + (statusLabel[newStatus] || newStatus));
        }
        showToast('Room status updated');
        closeRoomModal();
        renderRoomGrid();
        renderTodayActivity();
        renderDashboard();
    } catch (err) {
        console.error('Save room status error:', err);
        showToast('Could not update room status', 'error');
    } finally {
        isSaving = false;
    }
}

function renderPhotoOrFallback(src, locked, alt, imgAttrs) {
    const safe = safeImg(src);
    if (safe) {
        return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(alt)}" ${imgAttrs || ''}>`;
    }
    if (locked) {
        return '<div class="no-photo photo-locked">Encrypted on another device</div>';
    }
    return '<div class="no-photo">No photo uploaded</div>';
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
            <div class="guest-detail-label">Guest Source</div>
            <div class="guest-detail-value">${guestSourceBadge(guest.source)} <span>${escapeHtml(guestSourceLabel(guest.source))}</span></div>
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
                    ${renderPhotoOrFallback(guest.aadharFront, guest.aadharFrontLocked, 'Aadhaar Front', 'class="zoomable-img" onclick="openImageLightbox(this.src)" title="Click to view full size"')}
                </div>
                <div class="aadhar-photo-box">
                    <div class="photo-label">Back</div>
                    ${renderPhotoOrFallback(guest.aadharBack, guest.aadharBackLocked, 'Aadhaar Back', 'class="zoomable-img" onclick="openImageLightbox(this.src)" title="Click to view full size"')}
                </div>
            </div>
        </div>
        <div class="guest-detail-photos">
            <h3>Signature</h3>
            <div class="aadhar-photos">
                <div class="aadhar-photo-box">
                    <div class="photo-label">Signature</div>
                    ${renderPhotoOrFallback(guest.signature, guest.signatureLocked, 'Signature', 'class="zoomable-img" onclick="openImageLightbox(this.src)" title="Click to view full size"')}
                </div>
            </div>
        </div>
        ${buildGuestStayHistoryHtml(id)}
    `;

    const bookAgainBtn = document.getElementById('bookAgainFromDetail');
    if (bookAgainBtn) {
        bookAgainBtn.onclick = function() {
            closeGuestDetailModal();
            bookAgainForGuest(id);
        };
    }

    document.getElementById('showIdFromDetail').onclick = function() {
        showGuestIdView(id);
    };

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

// Full-screen ID sheet for the admin (e.g. to show police or print).
function showGuestIdView(id) {
    const guest = getGuestById(id);
    if (!guest) return;
    const sheet = document.getElementById('idViewSheet');
    const photo = (src, locked, label) => {
        const safe = safeImg(src);
        let body = '<div class="no-photo">Not provided</div>';
        if (safe) body = `<img src="${escapeHtml(safe)}" alt="${escapeHtml(label)}">`;
        else if (locked) body = '<div class="no-photo photo-locked">Encrypted on another device</div>';
        return `
        <div class="id-sheet-photo">
            <div class="id-sheet-photo-label">${escapeHtml(label)}</div>
            ${body}
        </div>`;
    };
    sheet.innerHTML = `
        <div class="id-sheet-header">
            <div>
                <div class="id-sheet-brand">Hotel Classic &middot; Rajgir, Bihar &mdash; Guest ID Record</div>
                <h2>${escapeHtml(guest.name)}</h2>
                <div class="id-sheet-address">Dharamshala Road, near Bus Stand, Nalanda 803116</div>
            </div>
            <div class="id-sheet-meta">
                <div><strong>Phone:</strong> ${escapeHtml(guest.phone || '-')}</div>
                <div><strong>Serial No (ID):</strong> ${escapeHtml(guest.serialNo || '-')}</div>
                <div><strong>Email:</strong> ${escapeHtml(guest.email || '-')}</div>
                ${guest.notes ? `<div><strong>Notes:</strong> ${escapeHtml(guest.notes)}</div>` : ''}
            </div>
        </div>
        <div class="id-sheet-section">
            <h3>Aadhaar Card</h3>
            <div class="id-sheet-photos two">
                ${photo(guest.aadharFront, guest.aadharFrontLocked, 'Front')}
                ${photo(guest.aadharBack, guest.aadharBackLocked, 'Back')}
            </div>
        </div>
        <div class="id-sheet-section">
            <h3>Signature</h3>
            <div class="id-sheet-photos one">
                ${photo(guest.signature, guest.signatureLocked, 'Signature')}
            </div>
        </div>
    `;
    document.getElementById('idViewOverlay').classList.add('active');
    document.body.classList.add('id-view-open');
}

function closeGuestIdView() {
    document.getElementById('idViewOverlay').classList.remove('active');
    document.body.classList.remove('id-view-open');
}

function printGuestId() {
    window.print();
}

/* ============================================================================
   Unified Booking + Guest form (source, adults/children, guest cards, room)
   ============================================================================ */

const GUEST_ID_TYPES = ['Aadhaar', 'Driving Licence', 'Passport', 'Voter ID', 'Other'];
const MAX_GUEST_CARDS = 50;

function addDaysToIso(iso, days) {
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    d.setDate(d.getDate() + days);
    return toIsoDate(d);
}

function makeEmptyGuestDraft() {
    return {
        guestId: '', name: '', age: '', phone: '', email: '', idType: 'Aadhaar',
        serialNo: '', notes: '',
        aadharFront: null, aadharBack: null, signature: null,
        aadharFrontLocked: false, aadharBackLocked: false, signatureLocked: false
    };
}

function guestDraftFromGuest(g) {
    if (!g) return makeEmptyGuestDraft();
    return {
        guestId: g.id || '',
        name: g.name || '',
        age: (g.age !== undefined && g.age !== null) ? String(g.age) : '',
        phone: g.phone || '',
        email: g.email || '',
        idType: g.idType || 'Aadhaar',
        serialNo: g.serialNo || '',
        notes: g.notes || '',
        aadharFront: g.aadharFront || null,
        aadharBack: g.aadharBack || null,
        signature: g.signature || null,
        aadharFrontLocked: Boolean(g.aadharFrontLocked),
        aadharBackLocked: Boolean(g.aadharBackLocked),
        signatureLocked: Boolean(g.signatureLocked)
    };
}

function getBookingSource() {
    const checked = document.querySelector('#bookingSourceToggle input[name="bookingSource"]:checked');
    return checked && checked.value === 'online' ? 'online' : 'counter';
}

function setBookingSource(source) {
    const val = source === 'online' ? 'online' : 'counter';
    document.querySelectorAll('#bookingSourceToggle input[name="bookingSource"]').forEach(r => {
        r.checked = (r.value === val);
    });
    updateBookingSourceUI();
}

function updateBookingSourceUI() {
    const source = getBookingSource();
    const hint = document.getElementById('bookingSourceHint');
    if (hint) {
        hint.textContent = source === 'online'
            ? 'Online booking: saved as Confirmed for now. Check the guest in when they arrive.'
            : 'Walk-in at counter (offline booking): the room is marked occupied and the stay starts right away.';
    }
    const btn = document.getElementById('bookingSubmitBtn');
    if (btn) {
        const editing = Boolean(document.getElementById('bookingId').value);
        btn.textContent = source === 'counter'
            ? (editing ? 'Save & Check In' : 'Check In & Save Booking')
            : (editing ? 'Save Booking' : 'Save Online Booking');
    }
}

function onBookingSourceChange() {
    const source = getBookingSource();
    const statusSel = document.getElementById('bookingStatusSelect');
    if (statusSel && statusSel.value !== 'Checked-Out') {
        statusSel.value = source === 'counter' ? 'Checked-In' : 'Confirmed';
    }
    updateBookingSourceUI();
}

function getGuestCardKind(index) {
    const adultsEl = document.getElementById('bookingAdults');
    const adults = Math.max(1, parseInt(adultsEl ? adultsEl.value : '1', 10) || 1);
    return index < adults ? 'adult' : 'child';
}

function syncGuestCardsFromDom() {
    document.querySelectorAll('#bookingGuestCards .guest-card').forEach(card => {
        const idx = parseInt(card.dataset.index, 10);
        if (!bookingGuestDrafts[idx]) return;
        card.querySelectorAll('[data-gfield]').forEach(el => {
            const field = el.dataset.gfield;
            if (!field || field === 'hint') return;
            bookingGuestDrafts[idx][field] = el.value;
        });
    });
}

function onGuestCardFieldInput(index, el) {
    const draft = bookingGuestDrafts[index];
    if (!draft || !el) return;
    const field = el.dataset.gfield;
    if (field) draft[field] = el.value;
}

function onGuestCountChange() {
    syncGuestCardsFromDom();
    const adults = Math.max(1, parseInt(document.getElementById('bookingAdults').value, 10) || 1);
    const children = Math.max(0, parseInt(document.getElementById('bookingChildren').value, 10) || 0);
    const total = Math.min(adults + children, MAX_GUEST_CARDS);
    while (bookingGuestDrafts.length < total) bookingGuestDrafts.push(makeEmptyGuestDraft());
    if (bookingGuestDrafts.length > total) bookingGuestDrafts.length = total;
    renderGuestCards();
}

function guestCardPhotoTile(g, index, field, label) {
    const safe = safeImg(g[field]);
    const locked = Boolean(g[field + 'Locked']) && !g[field];
    const inputId = 'gc-' + index + '-' + field;
    const note = locked ? 'Encrypted — upload to replace' : (safe ? 'Uploaded — tap to change' : 'Tap to upload');
    const iconSvg = field === 'signature'
        ? '<svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>'
        : '<svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>';
    return `<div class="guest-photo-tile">
        <input type="file" id="${inputId}" accept="image/*" style="display:none" onchange="handleGuestCardUpload(${index}, '${field}', event)">
        <button type="button" class="guest-photo-btn" onclick="document.getElementById('${inputId}').click()">
            ${safe ? `<img src="${escapeHtml(safe)}" alt="${escapeHtml(label)} preview">` : iconSvg}
            <span>${escapeHtml(label)}</span>
        </button>
        <div class="guest-photo-note" id="gcnote-${index}-${field}">${note}</div>
    </div>`;
}

function guestCardHtml(g, index) {
    const kind = getGuestCardKind(index);
    const adultsEl = document.getElementById('bookingAdults');
    const adults = Math.max(1, parseInt(adultsEl ? adultsEl.value : '1', 10) || 1);
    const num = kind === 'adult' ? index + 1 : index - adults + 1;
    const title = (kind === 'adult' ? 'Adult ' : 'Child ') + num;
    const isPrimary = index === 0;
    const linked = g.guestId ? getGuestById(g.guestId) : null;
    return `<div class="guest-card" data-index="${index}" data-kind="${kind}">
        <div class="guest-card-head">
            <span class="guest-card-title">${escapeHtml(title)}${isPrimary ? ' <span class="guest-card-role">Primary guest</span>' : ''}</span>
            ${linked ? `<span class="guest-linked-pill">Linked: ${escapeHtml(linked.name || 'saved profile')}</span>` : ''}
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Full Name *</label>
                <input type="text" data-gfield="name" value="${escapeHtml(g.name || '')}" placeholder="${kind === 'child' ? 'Child full name' : 'Guest full name'}" autocomplete="off">
            </div>
            <div class="form-group">
                <label>${kind === 'child' ? 'Age' : 'Age (optional)'}</label>
                <input type="number" data-gfield="age" min="0" max="120" value="${escapeHtml(g.age || '')}" placeholder="${kind === 'child' ? 'e.g. 8' : 'Optional'}">
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Phone${isPrimary ? ' *' : ' (optional)'}</label>
                <input type="tel" data-gfield="phone" value="${escapeHtml(g.phone || '')}" placeholder="Phone number" autocomplete="off" oninput="onGuestCardPhoneInput(${index}, this)">
                <div class="returning-guest-hint" id="guestCardHint-${index}" style="display:none;"></div>
            </div>
            <div class="form-group">
                <label>Email (optional)</label>
                <input type="email" data-gfield="email" value="${escapeHtml(g.email || '')}" placeholder="Optional">
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Serial No${isPrimary ? ' *' : ' (optional)'}</label>
                <input type="text" data-gfield="serialNo" value="${escapeHtml(g.serialNo || '')}" placeholder="e.g. 1, 2, 3" autocomplete="off">
            </div>
            <div class="form-group">
                <label>Notes (optional)</label>
                <input type="text" data-gfield="notes" value="${escapeHtml(g.notes || '')}" placeholder="Any note about this guest">
            </div>
        </div>
        <div class="guest-card-photos">
            <div class="guest-card-photos-label">Aadhaar / ID photos &amp; signature <span class="label-note">(optional)</span></div>
            <div class="guest-photo-grid">
                ${guestCardPhotoTile(g, index, 'aadharFront', 'ID front')}
                ${guestCardPhotoTile(g, index, 'aadharBack', 'ID back')}
                ${guestCardPhotoTile(g, index, 'signature', 'Signature')}
            </div>
        </div>
    </div>`;
}

function renderGuestCards() {
    const container = document.getElementById('bookingGuestCards');
    if (!container) return;
    if (!bookingGuestDrafts.length) bookingGuestDrafts = [makeEmptyGuestDraft()];
    const adults = Math.max(1, parseInt((document.getElementById('bookingAdults') || {}).value, 10) || 1);
    const children = Math.max(0, parseInt((document.getElementById('bookingChildren') || {}).value, 10) || 0);
    const total = adults + children;
    const capNote = total > MAX_GUEST_CARDS
        ? `<div class="inline-notice guest-cards-cap-note">Total saved count: ${total} guests (${adults} adult${adults === 1 ? '' : 's'}${children ? ', ' + children + ' child' + (children === 1 ? '' : 'ren') : ''}). Showing the first ${MAX_GUEST_CARDS} individual guest forms so the page stays fast.</div>`
        : '';
    container.innerHTML = bookingGuestDrafts.map((g, i) => guestCardHtml(g, i)).join('') + capNote;
}

function focusGuestCardField(index, field) {
    const card = document.querySelector('#bookingGuestCards .guest-card[data-index="' + index + '"]');
    if (!card) return;
    const input = card.querySelector('[data-gfield="' + field + '"]');
    if (input) {
        input.scrollIntoView({ block: 'center', behavior: 'smooth' });
        input.focus({ preventScroll: true });
    }
}

function findReturningGuestByPhone(phone) {
    const rawDigits = String(phone || '').replace(/\D+/g, '');
    if (rawDigits.length < 7) return null;
    const tail = rawDigits.slice(-10);
    return (cachedGuests || []).find(g => {
        if (!g.phone || isUndecryptableValue(g.phone)) return false;
        const gDigits = String(g.phone).replace(/\D+/g, '');
        return gDigits.length >= 7 && (gDigits === rawDigits || gDigits.slice(-10) === tail);
    }) || null;
}

function onGuestCardPhoneInput(index, input) {
    const draft = bookingGuestDrafts[index];
    if (!draft) return;
    draft.phone = input.value;
    const hint = document.getElementById('guestCardHint-' + index);
    if (!hint) return;
    const match = findReturningGuestByPhone(input.value);
    if (!match || match.id === draft.guestId) {
        hint.style.display = 'none';
        hint.innerHTML = '';
        return;
    }
    const stays = (cachedBookings || []).filter(b => {
        if (b.status === 'Cancelled') return false;
        const ids = b.guestIds || (b.guestId ? [b.guestId] : []);
        return ids.includes(match.id);
    }).length;
    hint.innerHTML = `<span>Returning guest: <strong>${escapeHtml(match.name || 'Guest')}</strong> (${stays} ${stays === 1 ? 'stay' : 'stays'})</span>
        <button type="button" class="btn btn-secondary btn-xs" onclick="applyReturningGuestToCard(${index}, '${escapeHtml(match.id)}')">Use saved profile</button>`;
    hint.style.display = 'flex';
}

function applyReturningGuestToCard(index, guestId) {
    const guest = getGuestById(guestId);
    if (!guest) return;
    syncGuestCardsFromDom();
    bookingGuestDrafts[index] = guestDraftFromGuest(guest);
    renderGuestCards();
    showToast('Returning guest profile loaded — update anything that changed', 'success', 3000);
}

async function handleGuestCardUpload(index, field, event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
        const compressed = field === 'signature'
            ? await compressImageFile(file, 960, 0.75, 180000)
            : await compressImageFile(file, 1024, 0.72, 250000);
        syncGuestCardsFromDom();
        const draft = bookingGuestDrafts[index];
        if (!draft) return;
        draft[field] = compressed;
        draft[field + 'Locked'] = false;
        renderGuestCards();
    } catch (err) {
        console.warn('Guest card image error', err);
        showToast(err.message || 'Could not process image', 'error');
        event.target.value = '';
    }
}

function getExtraBedCount() {
    const sel = document.getElementById('bookingExtraBed');
    if (!sel || sel.value !== 'yes') return 0;
    const countEl = document.getElementById('bookingExtraBedCount');
    const count = parseInt(countEl ? countEl.value : '1', 10) || 1;
    return Math.max(1, count);
}

function getExtraBedRate() {
    const el = document.getElementById('bookingExtraBedRate');
    return Math.max(0, parseFloat(el ? el.value : '') || 0);
}

function updateExtraBedUI() {
    const sel = document.getElementById('bookingExtraBed');
    const wrap = document.getElementById('extraBedFields');
    if (wrap) wrap.style.display = (sel && sel.value === 'yes') ? 'grid' : 'none';
}

function onExtraBedChange() {
    updateExtraBedUI();
    calculateTotal();
}

function computeAutoTotal() {
    const pricePerNight = Math.max(0, parseFloat((document.getElementById('bookingPrice') || {}).value) || 0);
    const checkIn = (document.getElementById('bookingCheckIn') || {}).value || '';
    const checkOut = (document.getElementById('bookingCheckOut') || {}).value || '';
    if (!checkIn || !checkOut || checkOut <= checkIn) return 0;
    const nights = calculateNights(checkIn, checkOut);
    if (nights <= 0) return 0;
    const beds = getExtraBedCount();
    const bedRate = getExtraBedRate();
    return (pricePerNight * nights) + (beds * bedRate * nights);
}

function updateBookingBreakdown() {
    const el = document.getElementById('bookingBreakdown');
    if (!el) return;
    const checkIn = (document.getElementById('bookingCheckIn') || {}).value || '';
    const checkOut = (document.getElementById('bookingCheckOut') || {}).value || '';
    const pricePerNight = Math.max(0, parseFloat((document.getElementById('bookingPrice') || {}).value) || 0);
    const nights = (checkIn && checkOut && checkOut > checkIn) ? calculateNights(checkIn, checkOut) : 0;
    const beds = getExtraBedCount();
    const bedRate = getExtraBedRate();
    if (nights <= 0) { el.textContent = ''; return; }
    const parts = [];
    if (pricePerNight > 0) parts.push(nights + ' night' + (nights === 1 ? '' : 's') + ' \u00D7 \u20B9' + pricePerNight.toLocaleString('en-IN'));
    if (beds > 0) parts.push(beds + ' extra bed' + (beds === 1 ? '' : 's') + (bedRate > 0 ? ' \u00D7 \u20B9' + bedRate.toLocaleString('en-IN') + ' \u00D7 ' + nights + ' night' + (nights === 1 ? '' : 's') : ' (no charge)'));
    const total = (pricePerNight * nights) + (beds * bedRate * nights);
    el.textContent = parts.length
        ? (parts.join(' + ') + ' \u2192 Total \u20B9' + total.toLocaleString('en-IN'))
        : ('Stay: ' + nights + ' night' + (nights === 1 ? '' : 's') + ' \u2014 enter a rate to auto-calculate');
}

function calculateTotal() {
    updateBookingBreakdown();
    const autoCheck = document.getElementById('autoTotal');
    if (!autoCheck || !autoCheck.checked) return;
    const totalInput = document.getElementById('bookingTotal');
    if (!totalInput) return;

    const pricePerNight = parseFloat(document.getElementById('bookingPrice').value) || 0;
    const checkIn = document.getElementById('bookingCheckIn').value;
    const checkOut = document.getElementById('bookingCheckOut').value;
    const beds = getExtraBedCount();
    const bedRate = getExtraBedRate();

    if (checkIn && checkOut && checkOut > checkIn && (pricePerNight > 0 || (beds > 0 && bedRate > 0))) {
        totalInput.value = computeAutoTotal();
    } else if (pricePerNight <= 0 && !(beds > 0 && bedRate > 0)) {
        totalInput.value = '';
    }
}

function toggleAutoTotal() {
    const auto = document.getElementById('autoTotal').checked;
    const totalInput = document.getElementById('bookingTotal');
    if (auto) {
        totalInput.readOnly = true;
        calculateTotal();
    } else {
        totalInput.readOnly = false;
    }
}

function onTotalManualEdit() {
    const autoCheck = document.getElementById('autoTotal');
    if (autoCheck.checked) {
        autoCheck.checked = false;
        toggleAutoTotal();
    }
    updateBookingBreakdown();
}

let currentRoomFilter = 'all';

function filterRooms(type, btn) {
    currentRoomFilter = type;
    document.querySelectorAll('#roomFilterChips .chip').forEach(c => c.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const prev = document.getElementById('bookingRoom').value;
    populateRoomDropdown(currentEditingBookingRoomId);
    const sel = document.getElementById('bookingRoom');
    if (prev && Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
    updateBookingRoomHint();
}

function isRoomFreeForDates(room, checkIn, checkOut, excludeBookingId, includeRoomId) {
    if (!room) return false;
    if (includeRoomId && room.id === includeRoomId) {
        return !roomHasBookingConflict(room.id, checkIn, checkOut, excludeBookingId);
    }
    if (room.status === 'cleaning' || room.status === 'maintenance') return false;
    if (room.status === 'occupied' && (!checkIn || checkIn <= getToday())) return false;
    return !roomHasBookingConflict(room.id, checkIn, checkOut, excludeBookingId);
}

function populateRoomDropdown(includeRoomId) {
    const select = document.getElementById('bookingRoom');
    if (!select) return;
    const previous = select.value;
    const checkIn = (document.getElementById('bookingCheckIn') || {}).value || '';
    const checkOut = (document.getElementById('bookingCheckOut') || {}).value || '';
    const excludeBookingId = (document.getElementById('bookingId') || {}).value || null;
    const includeId = includeRoomId || currentEditingBookingRoomId || '';
    const filter = currentRoomFilter;

    const rooms = (cachedRooms || []).filter(r => {
        if (!isRoomFreeForDates(r, checkIn, checkOut, excludeBookingId, includeId)) return false;
        if (includeId && r.id === includeId) return true;
        if (filter === 'all') return true;
        if (filter === 'AC' || filter === 'Non-AC') return r.type === filter;
        if (filter === 'Single' || filter === 'Double') return r.bedType === filter;
        return true;
    }).sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0));

    select.innerHTML = '<option value="">Select Room</option>' +
        rooms.map(r => {
            const label = `${r.number} - ${r.type} ${r.bedType}`;
            return `<option value="${escapeHtml(r.id)}">${escapeHtml(label)}</option>`;
        }).join('');
    if (previous && rooms.some(r => r.id === previous)) select.value = previous;
}

function updateBookingRoomHint() {
    const hint = document.getElementById('bookingRoomHint');
    const select = document.getElementById('bookingRoom');
    if (!hint || !select) return;
    const checkIn = (document.getElementById('bookingCheckIn') || {}).value || '';
    const checkOut = (document.getElementById('bookingCheckOut') || {}).value || '';
    const optionCount = Math.max(0, select.options.length - 1);
    const picked = select.value ? getRoomById(select.value) : null;
    if (!checkIn || !checkOut || checkOut <= checkIn) {
        hint.textContent = 'Pick check-in and check-out dates to see only the rooms free for the stay.';
        return;
    }
    if (optionCount === 0) {
        hint.textContent = currentRoomFilter === 'all'
            ? 'No rooms are free for ' + formatDisplayDate(checkIn) + ' \u2192 ' + formatDisplayDate(checkOut) + '. Try different dates.'
            : 'No ' + currentRoomFilter + ' rooms are free for these dates. Try the All filter or different dates.';
        return;
    }
    hint.textContent = optionCount + ' room' + (optionCount === 1 ? '' : 's') + ' free for ' +
        formatDisplayDate(checkIn) + ' \u2192 ' + formatDisplayDate(checkOut) +
        (picked ? ' \u00B7 Selected: Room ' + picked.number + ' (' + picked.type + ' ' + picked.bedType + ')' : '');
}

function onBookingDatesChange() {
    const select = document.getElementById('bookingRoom');
    const prev = select ? select.value : '';
    populateRoomDropdown(currentEditingBookingRoomId);
    if (select && prev) {
        if (Array.from(select.options).some(o => o.value === prev)) {
            select.value = prev;
            updateBookingRoomHint();
            calculateTotal();
        } else {
            select.value = '';
            updateBookingPrice();
        }
    } else {
        updateBookingRoomHint();
        calculateTotal();
    }
}

function updateBookingPrice() {
    // Room rates change through the day, so rooms carry no price. Staff type the
    // nightly rate manually on each booking. Refresh the guest-login code box
    // for the chosen room (keeping an existing code while editing).
    const roomId = document.getElementById('bookingRoom').value;
    const room = roomId ? getRoomById(roomId) : null;
    const box = document.getElementById('bookingRoomCodeBox');
    const hidden = document.getElementById('bookingRoomPin');
    const priceInput = document.getElementById('bookingPrice');
    if (!room) {
        if (box) box.style.display = 'none';
        if (hidden) hidden.value = '';
        updateBookingRoomHint();
        calculateTotal();
        return;
    }
    if (priceInput && !String(priceInput.value || '').trim()) {
        const roomRate = Number(room.pricePerNight) || 0;
        if (roomRate > 0) priceInput.value = roomRate;
    }
    const pin = (hidden && hidden.value) ? hidden.value : generateRoomPin();
    renderBookingRoomCode(String(room.number || ''), pin);
    updateBookingRoomHint();
    calculateTotal();
}

function bookingDraftSnapshot() {
    syncGuestCardsFromDom();
    return {
        source: getBookingSource(),
        status: document.getElementById('bookingStatusSelect').value,
        adults: document.getElementById('bookingAdults').value,
        children: document.getElementById('bookingChildren').value,
        roomId: document.getElementById('bookingRoom').value,
        checkIn: document.getElementById('bookingCheckIn').value,
        checkOut: document.getElementById('bookingCheckOut').value,
        checkInTime: document.getElementById('bookingCheckInTime').value,
        checkOutTime: document.getElementById('bookingCheckOutTime').value,
        pricePerNight: document.getElementById('bookingPrice').value,
        totalPrice: document.getElementById('bookingTotal').value,
        autoTotal: document.getElementById('autoTotal').checked,
        advancePaid: document.getElementById('bookingAdvance').value,
        extraBed: document.getElementById('bookingExtraBed').value,
        extraBedCount: document.getElementById('bookingExtraBedCount').value,
        extraBedRate: document.getElementById('bookingExtraBedRate').value,
        notes: document.getElementById('bookingNotes').value,
        guests: bookingGuestDrafts.map(g => ({
            guestId: g.guestId || '', name: g.name || '', age: g.age || '', phone: g.phone || '',
            email: g.email || '', idType: g.idType || 'Aadhaar', serialNo: g.serialNo || '', notes: g.notes || ''
        }))
    };
}

async function openBookingModal(id) {
    const modal = document.getElementById('bookingModal');
    const title = document.getElementById('bookingModalTitle');
    const form = document.getElementById('bookingForm');
    if (!modal || !form) return;

    form.reset();
    showBookingNotice('');
    currentEditingBookingRoomId = null;
    document.getElementById('bookingId').value = '';
    document.getElementById('bookingPrice').value = '';
    document.getElementById('bookingTotal').value = '';
    document.getElementById('bookingAdvance').value = '';
    document.getElementById('bookingNotes').value = '';
    document.getElementById('autoTotal').checked = true;
    document.getElementById('bookingTotal').readOnly = true;
    document.getElementById('bookingExtraBed').value = 'no';
    document.getElementById('bookingExtraBedCount').value = '1';
    document.getElementById('bookingExtraBedRate').value = '';
    document.getElementById('bookingAdults').value = '1';
    document.getElementById('bookingChildren').value = '0';
    document.getElementById('bookingStatusSelect').value = 'Checked-In';
    document.getElementById('bookingCheckIn').value = '';
    document.getElementById('bookingCheckOut').value = '';
    document.getElementById('bookingCheckInTime').value = '14:00';
    document.getElementById('bookingCheckOutTime').value = '11:00';
    const codeBox = document.getElementById('bookingRoomCodeBox');
    if (codeBox) codeBox.style.display = 'none';
    const pinHidden = document.getElementById('bookingRoomPin');
    if (pinHidden) pinHidden.value = '';
    currentRoomFilter = 'all';
    document.querySelectorAll('#roomFilterChips .chip').forEach(c => c.classList.remove('active'));
    const allChip = document.querySelector('#roomFilterChips .chip');
    if (allChip) allChip.classList.add('active');
    document.querySelectorAll('#bookingSourceToggle input[name="bookingSource"]').forEach(r => { r.checked = (r.value === 'counter'); });

    bookingGuestDrafts = [makeEmptyGuestDraft()];
    renderGuestCards();
    updateExtraBedUI();

    if (id) {
        const booking = getBookingById(id);
        if (booking) {
            title.textContent = 'Edit Booking';
            document.getElementById('bookingId').value = booking.id;
            currentEditingBookingRoomId = booking.roomId;
            const guestIds = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            const source = booking.source === 'online' ? 'online' : 'counter';
            setBookingSource(source);
            document.getElementById('bookingStatusSelect').value = booking.status || (source === 'counter' ? 'Checked-In' : 'Confirmed');
            let adults = (booking.adults !== undefined && booking.adults !== null) ? Math.max(1, Number(booking.adults) || 1) : Math.max(1, guestIds.length);
            const children = Math.max(0, Number(booking.children) || 0);
            if (guestIds.length > adults + children) adults = Math.max(1, guestIds.length - children);
            document.getElementById('bookingAdults').value = String(Math.max(1, adults));
            document.getElementById('bookingChildren').value = String(Math.max(0, children));
            const selAdults = Math.max(1, parseInt(document.getElementById('bookingAdults').value, 10) || 1);
            const selChildren = Math.max(0, parseInt(document.getElementById('bookingChildren').value, 10) || 0);
            const cardCount = Math.min(selAdults + selChildren, MAX_GUEST_CARDS);
            bookingGuestDrafts = [];
            for (let i = 0; i < cardCount; i++) {
                const g = guestIds[i] ? getGuestById(guestIds[i]) : null;
                bookingGuestDrafts.push(g ? guestDraftFromGuest(g) : makeEmptyGuestDraft());
            }
            renderGuestCards();

            document.getElementById('bookingCheckIn').value = booking.checkIn || '';
            document.getElementById('bookingCheckOut').value = booking.checkOut || '';
            document.getElementById('bookingCheckInTime').value = booking.checkInTime || '14:00';
            document.getElementById('bookingCheckOutTime').value = booking.checkOutTime || '11:00';
            document.getElementById('bookingPrice').value = booking.pricePerNight || '';
            const extraBeds = Math.max(0, Number(booking.extraBeds) || 0);
            document.getElementById('bookingExtraBed').value = extraBeds > 0 ? 'yes' : 'no';
            document.getElementById('bookingExtraBedCount').value = String(Math.max(1, extraBeds || 1));
            document.getElementById('bookingExtraBedRate').value = (Number(booking.extraBedRate) > 0) ? booking.extraBedRate : '';
            document.getElementById('bookingAdvance').value = booking.advancePaid || '';
            document.getElementById('bookingNotes').value = booking.notes || '';
            if (pinHidden) pinHidden.value = booking.roomPin || '';
            updateExtraBedUI();
            populateRoomDropdown(booking.roomId);
            document.getElementById('bookingRoom').value = booking.roomId;
            updateBookingPrice();
            const expected = computeAutoTotal();
            const savedTotal = Number(booking.totalPrice) || 0;
            if (savedTotal > 0 && expected > 0 && savedTotal !== expected) {
                document.getElementById('autoTotal').checked = false;
                document.getElementById('bookingTotal').readOnly = false;
                document.getElementById('bookingTotal').value = booking.totalPrice;
            } else if (savedTotal > 0) {
                document.getElementById('bookingTotal').value = booking.totalPrice;
            }
            updateBookingSourceUI();
            updateBookingRoomHint();
            updateBookingBreakdown();
        }
    } else {
        title.textContent = 'New Booking';
        setBookingSource('counter');
        document.getElementById('bookingStatusSelect').value = 'Checked-In';
        const draft = loadDraft('booking');
        if (draft) {
            setBookingSource(draft.source || 'counter');
            document.getElementById('bookingStatusSelect').value = draft.status || (draft.source === 'online' ? 'Confirmed' : 'Checked-In');
            document.getElementById('bookingAdults').value = String(Math.max(1, parseInt(draft.adults, 10) || 1));
            document.getElementById('bookingChildren').value = String(Math.max(0, parseInt(draft.children, 10) || 0));
            const total = Math.min(
                Math.max(1, parseInt(document.getElementById('bookingAdults').value, 10) || 1) +
                Math.max(0, parseInt(document.getElementById('bookingChildren').value, 10) || 0),
                MAX_GUEST_CARDS
            );
            if (Array.isArray(draft.guests) && draft.guests.length) {
                bookingGuestDrafts = draft.guests.slice(0, total).map(gd => {
                    const sg = gd && gd.guestId ? getGuestById(gd.guestId) : null;
                    const base = sg ? guestDraftFromGuest(sg) : makeEmptyGuestDraft();
                    return {
                        ...base,
                        guestId: (gd && gd.guestId) || '',
                        name: (gd && gd.name) || '', age: (gd && gd.age) || '', phone: (gd && gd.phone) || '',
                        email: (gd && gd.email) || '', idType: (gd && gd.idType) || 'Aadhaar',
                        serialNo: (gd && gd.serialNo) || '', notes: (gd && gd.notes) || ''
                    };
                });
            }
            while (bookingGuestDrafts.length < total) bookingGuestDrafts.push(makeEmptyGuestDraft());
            if (bookingGuestDrafts.length > total) bookingGuestDrafts.length = total;
            renderGuestCards();
            document.getElementById('bookingCheckIn').value = draft.checkIn || getToday();
            document.getElementById('bookingCheckOut').value = draft.checkOut || addDaysToIso(getToday(), 1);
            document.getElementById('bookingCheckInTime').value = draft.checkInTime || '14:00';
            document.getElementById('bookingCheckOutTime').value = draft.checkOutTime || '11:00';
            document.getElementById('bookingPrice').value = draft.pricePerNight || '';
            document.getElementById('bookingExtraBed').value = draft.extraBed === 'yes' ? 'yes' : 'no';
            document.getElementById('bookingExtraBedCount').value = String(Math.max(1, parseInt(draft.extraBedCount, 10) || 1));
            document.getElementById('bookingExtraBedRate').value = draft.extraBedRate || '';
            document.getElementById('bookingAdvance').value = draft.advancePaid || '';
            document.getElementById('bookingNotes').value = draft.notes || '';
            const draftAuto = draft.autoTotal !== false;
            document.getElementById('autoTotal').checked = draftAuto;
            document.getElementById('bookingTotal').readOnly = draftAuto;
            updateExtraBedUI();
            populateRoomDropdown(null);
            if (draft.roomId && Array.from(document.getElementById('bookingRoom').options).some(o => o.value === draft.roomId)) {
                document.getElementById('bookingRoom').value = draft.roomId;
                updateBookingPrice();
            } else {
                updateBookingRoomHint();
                calculateTotal();
            }
            if (!draftAuto && draft.totalPrice) {
                document.getElementById('bookingTotal').value = draft.totalPrice;
            }
        } else {
            document.getElementById('bookingCheckIn').value = getToday();
            document.getElementById('bookingCheckOut').value = addDaysToIso(getToday(), 1);
            populateRoomDropdown(null);
            updateBookingRoomHint();
            calculateTotal();
        }
        updateBookingSourceUI();
    }

    modal.classList.add('active');

    if (!bookingDraftBound) {
        bookingDraftBound = true;
        const bookingDraftFields = ['bookingRoom', 'bookingCheckIn', 'bookingCheckOut', 'bookingCheckInTime', 'bookingCheckOutTime', 'bookingPrice', 'bookingTotal', 'bookingAdvance', 'bookingNotes', 'bookingExtraBed', 'bookingExtraBedCount', 'bookingExtraBedRate', 'bookingAdults', 'bookingChildren', 'bookingStatusSelect'];
        const scheduleDraft = () => debounceDraft('booking', () => bookingDraftSnapshot());
        bookingDraftFields.forEach(f => {
            const el = document.getElementById(f);
            if (el) {
                el.addEventListener('input', scheduleDraft);
                el.addEventListener('change', scheduleDraft);
            }
        });
        const cardsEl = document.getElementById('bookingGuestCards');
        if (cardsEl) {
            cardsEl.addEventListener('input', scheduleDraft);
            cardsEl.addEventListener('change', scheduleDraft);
        }
        const sourceEl = document.getElementById('bookingSourceToggle');
        if (sourceEl) sourceEl.addEventListener('change', scheduleDraft);
    }
}

function closeBookingModal() {
    document.getElementById('bookingModal').classList.remove('active');
    currentEditingBookingRoomId = null;
}

function renderRoomModalInfo(room) {
    document.getElementById('roomModalInfo').innerHTML = `
        <p><strong>Type:</strong> ${escapeHtml(room.type)} | <strong>Bed:</strong> ${escapeHtml(room.bedType)}</p>
    `;
}

function toggleRoomDetailsEditor(force) {
    const editor = document.getElementById('roomDetailsEditor');
    const toggle = document.getElementById('roomDetailsToggle');
    if (!editor) return;
    const show = (typeof force === 'boolean') ? force : (editor.style.display === 'none');
    editor.style.display = show ? 'block' : 'none';
    if (toggle) toggle.textContent = show ? 'Hide room editor' : 'Edit room type';
}

async function handleSaveRoomDetails() {
    if (!currentRoomId || isSaving) return;
    const type = document.getElementById('roomEditType').value;
    const bedType = document.getElementById('roomEditBedType').value;
    const btn = document.getElementById('saveRoomDetailsBtn');
    isSaving = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
    try {
        await saveRoomDetails(currentRoomId, { type, bedType });
        const room = getRoomById(currentRoomId);
        if (room) renderRoomModalInfo(room);
        logActivity('Edited Room', 'Room ' + (room ? room.number : '') + ' · ' + type + ' / ' + bedType);
        toggleRoomDetailsEditor(false);
        renderRoomGrid();
        renderDashboard();
        showToast('Room details updated');
    } catch (err) {
        console.error('Save room details error:', err);
        showToast('Could not update room details', 'error');
    } finally {
        isSaving = false;
        if (btn) { btn.disabled = false; btn.textContent = 'Save Details'; }
    }
}

function openRoomModal(roomId) {
    const room = getRoomById(roomId);
    if (!room) return;

    currentRoomId = roomId;
    document.getElementById('roomModalNumber').textContent = room.number;
    renderRoomModalInfo(room);
    document.getElementById('roomEditType').value = room.type || 'Non-AC';
    document.getElementById('roomEditBedType').value = room.bedType || 'Double';
    toggleRoomDetailsEditor(false);

    if (room.status === 'occupied') {
        document.getElementById('roomModalOccupied').style.display = 'block';
        document.getElementById('roomModalFree').style.display = 'none';

        const today = getToday();
        const booking = cachedBookings.find(b =>
            b.roomId === roomId &&
            b.status !== 'Cancelled' &&
            b.status !== 'Checked-Out' &&
            today >= b.checkIn &&
            today <= b.checkOut
        );

        if (booking) {
            const guestIds = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            const guests = guestIds.map(gid => cachedGuests.find(g => g.id === gid)).filter(Boolean);
            const primaryGuestPhone = (guests[0] && guests[0].phone && !isUndecryptableValue(guests[0].phone)) ? guests[0].phone : '';
            document.getElementById('roomBookingInfo').innerHTML = `
                <div class="room-booking-detail">
                    <div class="room-booking-row">
                        <span class="room-booking-label">Guest(s)</span>
                        <div class="room-booking-guests">
                            ${guests.map(g => `<span class="clickable-name" onclick="closeRoomModal();openGuestDetailModal('${escapeHtml(g.id)}')">${escapeHtml(g.name)}</span>`).join(', ')}
                        </div>
                    </div>
                    <div class="room-booking-row">
                        <span class="room-booking-label">Booking</span>
                        <span>${guestSourceBadge(booking.source)} <span>${escapeHtml(bookingGuestMixLine(booking))}</span></span>
                    </div>
                    ${booking.notes ? `<div class="room-booking-row">
                        <span class="room-booking-label">Notes</span>
                        <span>${escapeHtml(booking.notes)}</span>
                    </div>` : ''}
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
                    <div class="room-booking-row">
                        <span class="room-booking-label">Guest portal</span>
                        <span class="room-portal-inline">
                            <span>Login <strong class="mono">room${escapeHtml(room.number)}</strong> &middot; Code <strong class="mono room-code-pin-sm">${booking.roomPin ? escapeHtml(booking.roomPin) : 'Not set'}</strong></span>
                            ${booking.roomPin ? `<button type="button" class="btn btn-whatsapp btn-xs" onclick="shareRoomLoginWhatsApp('${escapeHtml(room.number)}', '${escapeHtml(booking.roomPin)}', '${escapeHtml(primaryGuestPhone)}')">WhatsApp</button>` : ''}
                        </span>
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
    try {
        const room = getRoomById(currentRoomId);
        const roomNum = room ? room.number : '';
        const today = getToday();

        const activeBooking = cachedBookings.find(b =>
            b.roomId === currentRoomId &&
            b.status !== 'Cancelled' &&
            b.status !== 'Checked-Out' &&
            today >= b.checkIn &&
            today <= b.checkOut
        );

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
            const gids = activeBooking.guestIds || (activeBooking.guestId ? [activeBooking.guestId] : []);
            await syncGuestActiveRoomEmails(gids);
        }

        await updateRoomStatus(currentRoomId, 'available');
        if (roomNum) {
            await Security.revokeSessionsForUser('room' + roomNum, 'checkout');
        }
        logActivity('Checked Out', 'Room ' + roomNum + (activeBooking && activeBooking.reference ? ' · ' + activeBooking.reference : ''));
        showToast('Room checked out');
        showCheckoutWhatsAppToast(activeBooking ? activeBooking.id : '', roomNum);
        closeRoomModal();
        renderRoomGrid();
        renderTodayActivity();
        renderBookings();
        renderDashboard();
    } catch (err) {
        console.error('Checkout save error:', err);
        showToast('Could not complete check-out', 'error');
    } finally {
        isSaving = false;
    }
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

        const audit = (action, details, actor) => logActivity(action, details, actor);

        try {
            // --- Firewall / DDoS: rate-limit login attempts per account ---
            const rateKey = 'login:' + username;
            const limit = Security.checkRateLimit(rateKey);
            if (!limit.allowed) {
                audit('Login Failed', username + ' · too many attempts', { username: username || 'unknown', role: 'system' });
                showLoginError(LOGIN_ERROR_TEXT);
                return;
            }

            const useFirebase = typeof Security.isFirebaseAuthMode === 'function' && Security.isFirebaseAuthMode();
            let role = null;
            let displayName = null;
            let authUid = null;
            let guestCtx = null;

            if (useFirebase) {
                const fbRes = await Security.signInFirebase(username, password);
                role = fbRes.role;
                displayName = fbRes.displayName;
                authUid = fbRes.user ? fbRes.user.uid : null;
            } else {
                const cred = lookupCredential(username);
                if (!cred) {
                    // Unknown account: still count as a failure to thwart enumeration
                    Security.recordFailure(rateKey);
                    audit('Login Failed', (username || 'unknown') + ' · unknown account', { username: username || 'unknown', role: 'system' });
                    showLoginError(LOGIN_ERROR_TEXT);
                    return;
                }
                if (cred.role === 'guest') {
                    // Room accounts have no fixed password: the guest signs in with the
                    // 6-digit code on the booking that is active for that room right now.
                    guestCtx = await findGuestContext(username);
                    const expectedPin = (guestCtx && guestCtx.booking) ? String(guestCtx.booking.roomPin || '') : '';
                    if (!guestCtx || !guestCtx.booking || !expectedPin || password !== expectedPin) {
                        Security.recordFailure(rateKey);
                        console.warn('Login blocked: wrong room code for', username);
                        audit('Login Failed', username + ' · ' + (guestCtx && guestCtx.booking ? 'wrong room code' : 'no active stay'), { username, role: 'guest' });
                        showLoginError(LOGIN_ERROR_TEXT);
                        return;
                    }
                } else if (password !== cred.password) {
                    Security.recordFailure(rateKey);
                    console.warn('Login blocked: wrong password for', username);
                    audit('Login Failed', username + ' · wrong password', { username, role: cred.role });
                    showLoginError(LOGIN_ERROR_TEXT);
                    return;
                }
                role = cred.role;
                displayName = cred.displayName;
            }

            // Room users: logging in means they have checked in.
            // Verify an active booking for their room before allowing access.
            if (role === 'guest') {
                const booking = guestCtx ? guestCtx.booking : await findActiveBookingForUsername(username);
                if (!booking) {
                    if (useFirebase && typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser) {
                        await fbAuth.signOut().catch(() => {});
                    }
                    Security.recordFailure(rateKey);
                    console.warn('Login blocked: no active check-in booking for', username);
                    audit('Login Failed', username + ' · no active stay', { username, role: 'guest' });
                    showLoginError(LOGIN_ERROR_TEXT);
                    return;
                }
            }

            // Success: clear failures, create session, enter the app
            Security.clearRateLimit(rateKey);
            await Security.createSession(username, role, authUid);
            authSession = Security.getCurrentSession();

            document.getElementById('loginScreen').classList.remove('active');
            document.getElementById('appLayout').style.display = 'flex';
            updateTopbar(authSession);

            let loginDetail = 'Front desk';
            if (authSession.role === 'guest') {
                const ok = await startGuestSession(authSession);
                if (!ok) return;
                const num = (guestCtx && guestCtx.room && guestCtx.room.number) || (guestRoom && guestRoom.number) || username.replace(/^room/i, '');
                loginDetail = 'Room ' + num + ' · guest portal';
            } else {
                primeNotificationAudio(); // unlock sound on this user click (admin)
                loginDetail = username === 'creator' ? 'Creator account' : 'Front desk';
                await enterAdminApp();
            }

            showToast('Welcome back, ' + (displayName || username));
            audit('Signed In', loginDetail, { username, role });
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
        if (authSession) {
            const isGuest = authSession.role === 'guest';
            const detail = isGuest
                ? ('Room ' + ((guestRoom && guestRoom.number) || String(authSession.username || '').replace(/^room/i, '')))
                : (authSession.username === 'creator' ? 'Creator account' : 'Front desk');
            await logActivity('Signed Out', detail, { username: authSession.username, role: authSession.role });
        }
        if (authSession && authSession.role === 'guest') {
            if (guestBookingUnsub) { try { guestBookingUnsub(); } catch (e) { } guestBookingUnsub = null; }
            if (requestsUnsub) { try { requestsUnsub(); } catch (e) { } requestsUnsub = null; }
            clearGuestSessionData();
        }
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
    const titleEl = document.getElementById('topbarTitle');
    const currentEl = document.getElementById('topbarCurrent');
    const dateEl = document.getElementById('topbarDate');
    const roleTagEl = document.getElementById('sidebarRoleTag');
    const avatarEl = document.getElementById('sidebarAvatar');
    const sideNameEl = document.getElementById('sidebarUserName');
    const sideMetaEl = document.getElementById('sidebarUserMeta');

    if (dateEl) {
        const loc = (typeof I18n !== 'undefined' && I18n.getLocale) ? I18n.getLocale() : 'en-IN';
        dateEl.textContent = new Date().toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' });
    }
    if (session) {
        right.style.display = 'flex';
        const isAdmin = session.role === 'admin';
        const isCreator = session.username === 'creator';
        const cred = lookupCredential(session.username);
        const roomDigits = String(session.username || '').replace(/^room/i, '');
        const displayLabel = isCreator
            ? 'Creator'
            : (isAdmin ? 'Administrator' : ((cred && cred.displayName) || ('Room ' + roomDigits)));
        if (titleEl) titleEl.textContent = isAdmin ? 'Front Desk' : 'Guest Portal';
        if (currentEl) currentEl.textContent = isAdmin ? 'Dashboard' : 'My Room';
        if (roleTagEl) roleTagEl.textContent = isAdmin ? 'Rajgir · Front Desk' : 'Rajgir · Guest Portal';
        if (userEl) userEl.textContent = displayLabel;
        if (sideNameEl) sideNameEl.textContent = displayLabel;
        if (sideMetaEl) sideMetaEl.textContent = isCreator ? 'Creator account' : (isAdmin ? 'Staff account' : 'In-room session');
        if (avatarEl) {
            if (isCreator) {
                avatarEl.textContent = 'CR';
            } else if (isAdmin) {
                avatarEl.textContent = 'AD';
            } else {
                const digits = String(session.username || '').replace(/\D+/g, '');
                avatarEl.textContent = digits ? digits.slice(-3) : 'RM';
            }
        }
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
        updateRequestsBadge();
    } else {
        staffNav.style.display = 'none';
        guestNav.style.display = '';
        const homeBtn = guestNav.querySelector('.nav-item[data-page="guest-home"]');
        if (homeBtn) homeBtn.classList.add('active');
        const homePage = document.getElementById('page-guest-home');
        if (homePage) homePage.classList.add('active');
        updateRequestsBadge();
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

function deviceAccountLabel(d) {
    const u = String((d && d.username) || '');
    if (/^room\d+$/i.test(u)) return 'Room ' + u.replace(/^room/i, '') + ' · guest portal';
    if (u === 'creator') return 'Creator · full admin';
    if (u === 'admin') return 'Front desk · admin';
    return u || 'Unknown account';
}

async function loadDevices() {
    if (!authSession || authSession.role !== 'admin') return;
    const container = document.getElementById('devicesContainer');
    const summary = document.getElementById('devicesSummary');
    if (container) container.innerHTML = '<div class="empty-state">Loading devices…</div>';
    if (summary) summary.textContent = '';
    let all = [];
    try {
        all = await Security.getAllDeviceSessions();
    } catch (e) {
        console.warn('Could not load devices', e);
    }
    cachedDeviceSessions = Array.isArray(all) ? all : [];
    renderDevices();
}

function setDeviceFilter(filter, btn) {
    currentDeviceFilter = filter === 'all' ? 'all' : 'active';
    document.querySelectorAll('#deviceFilterChips .chip').forEach(c => c.classList.remove('active'));
    if (btn) {
        btn.classList.add('active');
    } else {
        const match = document.querySelector('#deviceFilterChips .chip[data-filter="' + currentDeviceFilter + '"]');
        if (match) match.classList.add('active');
    }
    renderDevices();
}

function renderDevices() {
    const container = document.getElementById('devicesContainer');
    if (!container) return;
    const summary = document.getElementById('devicesSummary');
    const all = [...(cachedDeviceSessions || [])].sort((a, b) => new Date(b.loginAt || 0) - new Date(a.loginAt || 0));
    const activeList = all.filter(d => d.active !== false);
    if (summary) {
        summary.textContent = activeList.length + ' active · ' + all.length + ' saved';
    }
    const list = currentDeviceFilter === 'active' ? activeList : all;
    if (list.length === 0) {
        container.innerHTML = '<div class="empty-state">' +
            (currentDeviceFilter === 'active' ? 'No active sessions right now.' : 'No device sessions recorded yet.') +
            '</div>';
        return;
    }
    container.innerHTML = list.map(d => {
        const active = d.active !== false;
        const when = d.loggedOutAt || d.revokedAt || d.loginAt;
        const date = when ? new Date(when).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '-';
        const isOwn = d.sessionId === (authSession && authSession.sessionId);
        const isGuest = /^room\d+$/i.test(String(d.username || ''));
        const isRevoked = !active && (d.revokedAt || d.revokedReason === 'checkout' || d.revokedReason === 'pin_reset' || d.revokedReason === 'room_swap');
        let badge;
        if (active) badge = '<span class="device-badge active">Active</span>';
        else if (isRevoked) badge = '<span class="device-badge inactive">Revoked</span>';
        else badge = '<span class="device-badge inactive">Signed out</span>';
        const endNote = active ? ('Signed in ' + date) : ((isRevoked ? 'Revoked ' : 'Signed out ') + date);
        return `
            <div class="device-item${isOwn ? ' device-item--own' : ''}">
                <div class="device-info">
                    <div class="device-user">
                        <span class="${isGuest ? 'room-chip-inline' : 'admin-chip-inline'}">${escapeHtml(deviceAccountLabel(d))}</span>
                        ${isOwn ? '<span class="device-own-tag">This device</span>' : ''}
                    </div>
                    <div class="device-meta">${escapeHtml(endNote)}${d.platform ? ' &bull; ' + escapeHtml(d.platform) : ''}${d.deviceId ? ' &bull; <span class="mono">' + escapeHtml(String(d.deviceId).slice(0, 16)) + '</span>' : ''}</div>
                </div>
                <div class="device-actions">
                    ${badge}
                    ${active && !isOwn
                        ? `<button class="btn btn-danger-outline btn-sm" onclick="revokeDevice('${escapeHtml(d.sessionId)}')">Revoke</button>`
                        : ''}
                </div>
            </div>
        `;
    }).join('');
}

async function revokeDevice(sessionId) {
    const target = (cachedDeviceSessions || []).find(d => d.sessionId === sessionId);
    const who = target ? deviceAccountLabel(target) : 'this device';
    if (!(await showConfirmDialog('Revoke ' + who + '? That device will be signed out immediately.'))) return;
    try {
        await Security.revokeDevice(sessionId);
        logActivity('Revoked Device', who + (target && target.deviceId ? ' · ' + String(target.deviceId).slice(0, 16) : ''));
        showToast('Device revoked');
        await loadDevices();
    } catch (err) {
        console.error('Revoke device error:', err);
        showToast('Could not revoke device', 'error');
    }
}

async function pruneInactiveDevices() {
    if (!(await showConfirmDialog('Delete signed-out / revoked device records older than 24 hours? Active sessions are never touched.'))) return;
    try {
        const removed = await Security.pruneInactiveSessions(24);
        logActivity('Cleared Devices', String(removed || 0) + ' old session record(s) removed');
        showToast(removed ? (removed + ' old session record(s) removed') : 'Nothing old to clear');
        await loadDevices();
    } catch (err) {
        console.error('Prune devices error:', err);
        showToast('Could not clear inactive sessions', 'error');
    }
}

/* ============================================================================
   Admin Settings: Encryption Key Backup, Auth Status & CSV Exports
   ============================================================================ */

function renderSettings() {
    const authEl = document.getElementById('authStatusDetails');
    if (!authEl) return;
    const isFb = typeof Security.isFirebaseAuthMode === 'function' && Security.isFirebaseAuthMode();
    const domain = (typeof AUTH_CONFIG !== 'undefined' && AUTH_CONFIG.emailDomain) || 'hotel-admin.local';
    const adminUser = (typeof AUTH_CONFIG !== 'undefined' && AUTH_CONFIG.adminUsername) || 'admin';
    const deviceId = Security.getDeviceId();
    authEl.innerHTML = `
        <div class="guest-detail-row">
            <div class="guest-detail-label">Mode</div>
            <div class="guest-detail-value"><span class="status-badge ${isFb ? 'checked-in' : 'confirmed'}">${isFb ? 'Firebase Auth' : 'Legacy Local'}</span></div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Admin Account</div>
            <div class="guest-detail-value mono">${escapeHtml(isFb ? (adminUser + '@' + domain) : adminUser)}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">This Device ID</div>
            <div class="guest-detail-value mono">${escapeHtml(deviceId)}</div>
        </div>
    `;
}

function hideExportedKey() {
    const out = document.getElementById('exportKeyOutput');
    if (out) {
        out.value = '';
        out.style.display = 'none';
    }
}

async function handleExportEncryptionKey() {
    const out = document.getElementById('exportKeyOutput');
    try {
        const key = await Security.exportEncryptionKey();
        if (out) {
            out.value = key;
            out.style.display = 'block';
            out.focus();
            out.select();
        }
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(key);
                logActivity('Exported Key', 'Encryption backup key revealed and copied');
                showToast('Backup key revealed and copied to clipboard');
                return;
            } catch (e) { /* clipboard denied; key is still selected */ }
        }
        logActivity('Exported Key', 'Encryption backup key revealed');
        showToast('Backup key revealed — copy it somewhere safe', 'info');
    } catch (err) {
        console.error('Export key error:', err);
        showToast(err.message || 'Could not export encryption key', 'error');
    }
}

async function handleImportEncryptionKey() {
    const input = document.getElementById('importKeyInput');
    const raw = (input && input.value || '').trim();
    if (!raw) {
        showToast('Paste a backup key first', 'error');
        return;
    }
    const ok = await showConfirmDialog('Replace the encryption key stored in this browser? Guest records encrypted with this key will decrypt immediately after reloading.');
    if (!ok) return;
    try {
        await Security.importEncryptionKey(raw);
        if (input) input.value = '';
        hideExportedKey();
        await getGuests();
        renderGuests();
        renderDashboard();
        logActivity('Imported Key', 'Encryption backup key imported from another device');
        showToast('Encryption key imported and guests reloaded');
    } catch (err) {
        console.error('Import key error:', err);
        showToast(err.message || 'Invalid backup key', 'error');
    }
}

function downloadCsv(filename, headers, rows) {
    const lines = [headers.map(csvEscape).join(',')];
    rows.forEach(row => lines.push(row.map(csvEscape).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportGuestsCsv() {
    const headers = ['Name', 'Phone', 'Email', 'Serial No', 'Source', 'Notes', 'Created At'];
    const rows = (cachedGuests || []).map(g => [
        g.name || '',
        g.phone || '',
        g.email || '',
        g.serialNo || '',
        guestSourceLabel(g.source),
        g.notes || '',
        g.createdAt || ''
    ]);
    downloadCsv('hotel-classic-guests-' + getToday() + '.csv', headers, rows);
    showToast('Guests CSV exported');
}

function exportBookingsCsv() {
    const headers = ['Reference', 'Guests', 'Source', 'Adults', 'Children', 'Extra Beds', 'Room', 'Check-in', 'Check-in Time', 'Check-out', 'Check-out Time', 'Price/Night', 'Total Price', 'Advance Paid', 'Balance', 'Status', 'Notes'];
    const rows = (cachedBookings || []).map(b => {
        const gids = b.guestIds || (b.guestId ? [b.guestId] : []);
        const names = gids.map(gid => {
            const g = cachedGuests.find(x => x.id === gid);
            return g ? g.name : 'Unknown';
        }).join('; ');
        const room = cachedRooms.find(r => r.id === b.roomId);
        const total = Number(b.totalPrice) || 0;
        const advance = Number(b.advancePaid) || 0;
        const balance = getBookingBalance(b);
        return [
            b.reference || '',
            names,
            guestSourceLabel(b.source),
            b.adults !== undefined && b.adults !== null ? b.adults : gids.length,
            Number(b.children) || 0,
            Number(b.extraBeds) || 0,
            room ? room.number : '',
            b.checkIn || '',
            b.checkInTime || '',
            b.checkOut || '',
            b.checkOutTime || '',
            Number(b.pricePerNight) || 0,
            total,
            advance,
            balance,
            b.status || 'Confirmed',
            b.notes || ''
        ];
    });
    downloadCsv('hotel-classic-bookings-' + getToday() + '.csv', headers, rows);
    showToast('Bookings CSV exported');
}

/* ============================================================================
   Guest check-in gate & portal (room users)
   ============================================================================ */

// Finds the room and active booking for a room username (room301 -> room 301)
// using targeted Firestore queries, WITHOUT loading every booking into memory.
async function findGuestContext(username) {
    const normalized = String(username || '').trim().toLowerCase().replace(/\s+/g, '');
    const m = /^room(\d+)$/.exec(normalized);
    if (!m) return null;
    const roomNumber = m[1];

    let room = null;
    try {
        const roomSnap = await db.collection('rooms').where('number', '==', String(roomNumber)).get();
        if (!roomSnap.empty) {
            const d = roomSnap.docs[0];
            room = { ...d.data(), id: d.id };
        }
    } catch (e) {
        console.warn('Could not query room for check-in gate', e);
    }
    if (!room) {
        // Fallback for rooms whose number is stored in another format.
        try {
            await initRooms({ skipDedupe: true });
            room = cachedRooms.find(r => String(r.number) === String(roomNumber)) || null;
        } catch (e) {
            console.warn('Could not load rooms for check-in gate', e);
        }
    }
    if (!room) return null;

    let booking = null;
    try {
        const today = getToday();
        const isActiveBooking = (b) =>
            b.status !== 'Cancelled' &&
            b.status !== 'Checked-Out' &&
            today >= b.checkIn &&
            today <= b.checkOut;

        // Filter status so Firestore rules (Firebase Auth mode) can prove every
        // matched document is active before returning results.
        const snap = await db.collection('bookings')
            .where('roomId', '==', room.id)
            .where('status', 'in', ['Confirmed', 'Checked-In'])
            .get();
        booking = snap.docs.map(d => d.data()).find(isActiveBooking) || null;

        if (!booking && !Security.isFirebaseAuthMode()) {
            // Fallback in legacy mode for older booking records missing status.
            const legacySnap = await db.collection('bookings').where('roomId', '==', room.id).get();
            booking = legacySnap.docs.map(d => d.data()).find(isActiveBooking) || null;
        }
    } catch (e) {
        console.warn('Could not query bookings for check-in gate', e);
    }
    return { room, booking };
}

// Used by the login gate. Kept as a small wrapper for compatibility.
async function findActiveBookingForUsername(username) {
    const ctx = await findGuestContext(username);
    return ctx ? ctx.booking : null;
}

// Guest session loads ONLY this booking's room, linked guests and requests.
// Older stays in the same room are never downloaded into the guest browser.
async function startGuestSession(session) {
    guestEnding = false;
    const ctx = await findGuestContext(session.username);
    if (!ctx || !ctx.booking) {
        clearGuestSessionData();
        Security.logout(GUEST_LOGOUT_TEXT);
        return false;
    }

    guestBooking = ctx.booking;
    guestRoom = ctx.room;
    cachedRooms = [guestRoom];
    cachedBookings = [guestBooking];
    cachedCheckouts = [];

    const guestIds = guestBooking.guestIds || (guestBooking.guestId ? [guestBooking.guestId] : []);
    try {
        await getGuestsForBooking(guestIds);
    } catch (e) {
        console.warn('Could not load guests for this booking', e);
        cachedGuests = [];
    }
    try {
        await getRequestsForBooking(guestBooking.id, guestRoom.number);
    } catch (e) {
        console.warn('Could not load requests for this booking', e);
        cachedRequests = [];
    }

    applyRoleUI(session);
    renderGuestHome();
    renderGuestRequests();
    watchGuestSession(session);
    watchGuestBooking();
    startRequestsListener();
    if (guestCheckInterval) clearInterval(guestCheckInterval);
    guestCheckInterval = setInterval(() => {
        if (!guestBooking || getToday() > guestBooking.checkOut) {
            endGuestSession();
        }
    }, 60000);
    return true;
}

// Auto-logout: listen to this session doc; logout when revoked (e.g. checkout).
function watchGuestSession(session) {
    if (guestSessionUnsub) { try { guestSessionUnsub(); } catch (e) { } }
    guestSessionUnsub = Security.watchSession(session.sessionId, function () {
        endGuestSession();
    });
}

// Live stay sync: listen to the guest's own booking. Date changes / extensions
// update the portal instantly; Checked-Out / Cancelled / removal ends the session.
function watchGuestBooking() {
    if (guestBookingUnsub) { try { guestBookingUnsub(); } catch (e) { } }
    if (!guestBooking) return;
    const bookingId = guestBooking.id;
    try {
        guestBookingUnsub = db.collection('bookings').doc(bookingId).onSnapshot(doc => {
            if (!authSession || authSession.role !== 'guest' || !guestBooking || guestBooking.id !== bookingId) return;
            if (!doc.exists) { endGuestSession(); return; }
            const b = doc.data();
            const today = getToday();
            const active = b.status !== 'Cancelled' && b.status !== 'Checked-Out' &&
                today >= b.checkIn && today <= b.checkOut;
            if (!active) { endGuestSession(); return; }
            if (guestRoom && b.roomId !== guestRoom.id) { endGuestSession(); return; }
            guestBooking = b;
            cachedBookings = [b];
            renderGuestHome();
        }, () => { /* ignore transient listener errors */ });
    } catch (e) { /* ignore */ }
}

// Wipe everything that belonged to this guest from memory, then sign out.
// The admin database records are never touched.
function clearGuestSessionData() {
    guestBooking = null;
    guestRoom = null;
    cachedRooms = [];
    cachedGuests = [];
    cachedBookings = [];
    cachedCheckouts = [];
    cachedRequests = [];
    currentComplaintCategory = null;
    currentComplaintImage = null;
    const checkoutModal = document.getElementById('checkoutModal');
    if (checkoutModal) checkoutModal.classList.remove('active');
    const complaintModal = document.getElementById('complaintModal');
    if (complaintModal) complaintModal.classList.remove('active');
}

function endGuestSession() {
    if (guestEnding) return;
    guestEnding = true;
    if (guestBookingUnsub) { try { guestBookingUnsub(); } catch (e) { } guestBookingUnsub = null; }
    if (requestsUnsub) { try { requestsUnsub(); } catch (e) { } requestsUnsub = null; }
    if (guestSessionUnsub) { try { guestSessionUnsub(); } catch (e) { } guestSessionUnsub = null; }
    if (guestCheckInterval) { clearInterval(guestCheckInterval); guestCheckInterval = null; }
    clearGuestSessionData();
    Security.logout(GUEST_LOGOUT_TEXT);
}

function renderGuestHome() {
    if (!guestBooking || !guestRoom) return;
    const cred = lookupCredential(authSession && authSession.username);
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
            <div class="guest-detail-value">${Number(guestBooking.pricePerNight) > 0 ? formatRs(guestBooking.pricePerNight) : 'As per front desk'}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Reference</div>
            <div class="guest-detail-value">${escapeHtml(guestBooking.reference || '-')}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Check-in Time</div>
            <div class="guest-detail-value">${escapeHtml(formatTime12(guestBooking.checkInTime || '') || '-')}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Check-out Time</div>
            <div class="guest-detail-value">${escapeHtml(formatTime12(guestBooking.checkOutTime || '') || '-')}</div>
        </div>
        <div class="guest-detail-row">
            <div class="guest-detail-label">Guest(s)</div>
            <div class="guest-detail-value">${guests.length ? guests.map(g => escapeHtml(g.name)).join(', ') : '-'}</div>
        </div>
    `;

    renderGuestBill();
    renderGuestMyDetails();
}

// Bill summary card (computed from the booking's existing fields).
function renderGuestBill() {
    const el = document.getElementById('guestBillDetails');
    if (!el || !guestBooking) return;
    const nights = Math.max(0, calculateNights(guestBooking.checkIn, guestBooking.checkOut) || 0);
    const price = Number(guestBooking.pricePerNight) || 0;
    const total = Number(guestBooking.totalPrice) || 0;
    const advance = Number(guestBooking.advancePaid) || 0;
    const balance = getBookingBalance(guestBooking);

    const row = (label, value, cls = '') => `
        <div class="guest-detail-row bill-row">
            <div class="guest-detail-label">${label}</div>
            <div class="guest-detail-value ${cls}">${value}</div>
        </div>`;

    const balanceText = total > 0 ? (balance <= 0 ? 'Paid' : formatRs(balance)) : '—';
    const balanceCls = total > 0 ? (balance <= 0 ? 'bill-paid' : 'bill-due') : '';

    el.innerHTML =
        row('Nights', String(nights)) +
        row('Price / Night', price > 0 ? formatRs(price) : '—') +
        row('Total', total > 0 ? formatRs(total) : 'Not set') +
        row('Advance Paid', formatRs(advance)) +
        `<div class="guest-detail-row bill-row bill-balance">
            <div class="guest-detail-label">Balance Due</div>
            <div class="guest-detail-value ${balanceCls}">${balanceText}</div>
        </div>`;
}

// "My Details": everything recorded for the guests on this booking, including
// Aadhaar and signature photos. Only this booking's guests are in memory.
function renderGuestMyDetails() {
    const el = document.getElementById('guestMyDetails');
    if (!el || !guestBooking) return;
    const guestIds = guestBooking.guestIds || (guestBooking.guestId ? [guestBooking.guestId] : []);
    const guests = guestIds.map(gid => cachedGuests.find(g => g.id === gid)).filter(Boolean);
    if (guests.length === 0) {
        el.innerHTML = '<div class="empty-state">No guest details recorded for this stay yet.</div>';
        return;
    }

    const photoBox = (src, locked, label) => {
        const safe = safeImg(src);
        let body = '<div class="no-photo">Not provided</div>';
        if (safe) {
            body = `<img src="${escapeHtml(safe)}" alt="${escapeHtml(label)}" onclick="openImageLightbox(this.src)" title="Tap to view full size">`;
        } else if (locked) {
            body = '<div class="no-photo photo-locked">Encrypted on another device</div>';
        }
        return `
        <div class="self-photo-box">
            <div class="photo-label">${escapeHtml(label)}</div>
            ${body}
        </div>`;
    };

    el.innerHTML = guests.map((g, idx) => `
        <div class="guest-self-card">
            <div class="guest-self-head">
                <span class="guest-self-name">${escapeHtml(g.name || 'Guest')}</span>
                ${idx === 0 ? '<span class="guest-self-tag">Primary Guest</span>' : ''}
            </div>
            <div class="guest-self-grid">
                <div class="guest-self-field"><span class="guest-self-label">Phone</span><span class="guest-self-value">${escapeHtml(g.phone || '-')}</span></div>
                <div class="guest-self-field"><span class="guest-self-label">Email</span><span class="guest-self-value">${escapeHtml(g.email || '-')}</span></div>
                <div class="guest-self-field"><span class="guest-self-label">Serial No (ID Number)</span><span class="guest-self-value">${escapeHtml(g.serialNo || '-')}</span></div>
                <div class="guest-self-field"><span class="guest-self-label">Notes</span><span class="guest-self-value">${escapeHtml(g.notes || '-')}</span></div>
            </div>
            <div class="guest-self-photos">
                ${photoBox(g.aadharFront, g.aadharFrontLocked, 'Aadhaar Front')}
                ${photoBox(g.aadharBack, g.aadharBackLocked, 'Aadhaar Back')}
                ${photoBox(g.signature, g.signatureLocked, 'Signature')}
            </div>
        </div>
    `).join('');
}

function requestTypeLabel(type) {
    return ({
        towel: 'Towel',
        water: 'Water',
        chai: 'Cup of Tea (Chai)',
        checkout: 'Check-out',
        complaint: 'Complaint',
        late_checkout: 'Late Check-out',
        extend_stay: 'Extend Stay',
        switch_room: 'Switch Room',
        update_details: 'Update Details',
        other: 'Request'
    })[type] || type;
}

function complaintCategoryLabel(category) {
    const c = COMPLAINT_CATEGORIES[category];
    return c ? c.label : (category || 'Other');
}

// Human label for any request row (complaints show their category). Plain text only.
function requestDisplayLabel(r) {
    if (r.type === 'complaint') {
        return 'Complaint \u2014 ' + complaintCategoryLabel(r.category);
    }
    return requestTypeLabel(r.type);
}

// Notes, ETA, preferred check-out time, rating, and optional photo attached to a request.
function requestDetailsHtml(r) {
    let html = '';
    if (r.type === 'checkout' && r.checkoutTime) {
        html += `<div class="request-meta-line">Preferred check-out time: <strong>${escapeHtml(formatTime12(r.checkoutTime))}</strong></div>`;
    }
    if (r.type === 'late_checkout' && r.requestedTime) {
        html += `<div class="request-meta-line">Requested check-out time: <strong>${escapeHtml(formatTime12(r.requestedTime))}</strong></div>`;
    }
    if (r.type === 'extend_stay' && r.requestedDate) {
        html += `<div class="request-meta-line">Requested new check-out: <strong>${escapeHtml(formatDisplayDate(r.requestedDate))}</strong></div>`;
    }
    if (r.type === 'switch_room' && r.requestedRoomNumber) {
        html += `<div class="request-meta-line">Requested room: <strong>Room ${escapeHtml(r.requestedRoomNumber)}</strong></div>`;
    }
    if (r.type === 'update_details' && (r.requestedField || r.requestedValue)) {
        const fieldLabels = {
            name: 'Full Name',
            phone: 'Phone Number',
            email: 'Email Address',
            serialNo: 'ID / Serial Number',
            notes: 'Notes',
            other: 'Other'
        };
        const label = fieldLabels[r.requestedField] || r.requestedField || 'Detail';
        const valText = r.requestedValue ? `: <strong>${escapeHtml(r.requestedValue)}</strong>` : '';
        html += `<div class="request-meta-line">Requested update — ${escapeHtml(label)}${valText}</div>`;
    }
    if (r.rating >= 1 && r.rating <= 5) {
        const stars = '\u2605'.repeat(r.rating) + '\u2606'.repeat(5 - r.rating);
        html += `<div class="request-rating-line"><span class="rating-stars">${stars}</span> <span>${r.rating}/5 stay rating</span></div>`;
    }
    if (r.note) {
        html += `<div class="request-note">${escapeHtml(r.note)}</div>`;
    }
    if (r.staffNote) {
        html += `<div class="request-staff-note"><span class="request-staff-label">Front desk:</span> ${escapeHtml(r.staffNote)}</div>`;
    }
    const imgSrc = safeImg(r.image);
    if (imgSrc) {
        html += `<img class="request-thumb" src="${escapeHtml(imgSrc)}" alt="Complaint photo" onclick="openImageLightbox(this.src)">`;
    }
    return html;
}

// 3-step live progress timeline for guests (Sent -> Confirmed -> Done).
function requestTimelineHtml(r) {
    const s = r.status || 'pending';
    const isConfirmed = s === 'confirmed' || s === 'done';
    const isDone = s === 'done';
    const sentTime = r.createdAt ? formatRequestTime(r.createdAt) : '';
    const confTime = r.confirmedAt ? formatRequestTime(r.confirmedAt) : '';
    const doneTime = r.resolvedAt ? formatRequestTime(r.resolvedAt) : '';
    const doneLabel = (r.type === 'late_checkout' || r.type === 'extend_stay' || r.type === 'switch_room' || r.type === 'update_details') ? 'Closed' : 'Delivered';
    return `
        <div class="req-timeline" aria-label="Request progress">
            <div class="req-step done">
                <span class="req-step-dot"></span>
                <span class="req-step-text">Sent</span>
                ${sentTime ? `<span class="req-step-time">${escapeHtml(sentTime)}</span>` : ''}
            </div>
            <div class="req-step-line${isConfirmed ? ' filled' : ''}"></div>
            <div class="req-step${isConfirmed ? ' done' : (s === 'pending' ? ' current' : '')}">
                <span class="req-step-dot"></span>
                <span class="req-step-text">Confirmed</span>
                ${confTime ? `<span class="req-step-time">${escapeHtml(confTime)}</span>` : ''}
            </div>
            <div class="req-step-line${isDone ? ' filled' : ''}"></div>
            <div class="req-step${isDone ? ' done' : (s === 'confirmed' ? ' current' : '')}">
                <span class="req-step-dot"></span>
                <span class="req-step-text">${doneLabel}</span>
                ${doneTime ? `<span class="req-step-time">${escapeHtml(doneTime)}</span>` : ''}
            </div>
        </div>
    `;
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
// document limit (complaints use default 550 KB; guest docs pass smaller budgets).
async function compressImageFile(file, maxDim = 1024, quality = 0.72, maxChars = 550000) {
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
    let q = quality;
    while (out.length > maxChars && q > 0.35) {
        q = Math.max(0.35, q - 0.1);
        out = draw(maxDim, q);
    }
    let dim = maxDim;
    while (out.length > maxChars && dim > 320) {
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
        logActivity('Complaint', req.categoryLabel + ' · Room ' + guestRoom.number);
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
    const safe = safeImg(src);
    const box = document.getElementById('imageLightbox');
    const img = document.getElementById('imageLightboxImg');
    if (!box || !img || !safe) return;
    img.src = safe;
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
        logActivity('Guest Request', requestTypeLabel(type) + ' · Room ' + guestRoom.number);
        showToast(requestTypeLabel(type) + ' requested');
        renderGuestRequests();
    } catch (err) {
        console.error('Request error', err);
        showToast('Could not send request', 'error');
    } finally {
        isSaving = false;
    }
}

/* ---------- Guest check-out request modal (preferred time, rating + note) ---------- */

const RATING_LABELS = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very good', 5: 'Excellent' };

function setCheckoutRating(val) {
    checkoutRatingValue = (checkoutRatingValue === val) ? 0 : val;
    document.querySelectorAll('#checkoutStarRating .star-btn').forEach(btn => {
        const s = parseInt(btn.dataset.star, 10);
        btn.classList.toggle('active', s <= checkoutRatingValue);
    });
    const label = document.getElementById('checkoutRatingLabel');
    if (label) label.textContent = checkoutRatingValue ? RATING_LABELS[checkoutRatingValue] : '';
    const prompt = document.getElementById('googleReviewPrompt');
    if (prompt) prompt.style.display = checkoutRatingValue >= 4 ? 'block' : 'none';
}

function openCheckoutModal() {
    if (!guestBooking || !guestRoom || !authSession) return;
    const existing = cachedRequests.find(r =>
        r.bookingId === guestBooking.id && r.type === 'checkout' && r.status === 'pending'
    );
    if (existing) {
        showToast('Check-out already requested', 'info');
        return;
    }
    const standard = guestBooking.checkOutTime || '11:00';
    const timeEl = document.getElementById('checkoutPreferredTime');
    const noteEl = document.getElementById('checkoutNote');
    if (timeEl) timeEl.value = standard;
    if (noteEl) noteEl.value = '';
    checkoutRatingValue = 0;
    document.querySelectorAll('#checkoutStarRating .star-btn').forEach(b => b.classList.remove('active'));
    const label = document.getElementById('checkoutRatingLabel');
    if (label) label.textContent = '';
    const prompt = document.getElementById('googleReviewPrompt');
    if (prompt) prompt.style.display = 'none';
    const hint = document.getElementById('checkoutStandardHint');
    if (hint) hint.textContent = 'Standard check-out time for this booking is ' + formatTime12(standard) + '. You can choose a different preferred time.';
    document.getElementById('checkoutModal').classList.add('active');
}

function closeCheckoutModal() {
    document.getElementById('checkoutModal').classList.remove('active');
}

async function submitCheckoutRequest(event) {
    event.preventDefault();
    if (!guestBooking || !guestRoom || !authSession) return;
    if (isSaving) return;

    const existing = cachedRequests.find(r =>
        r.bookingId === guestBooking.id && r.type === 'checkout' && r.status === 'pending'
    );
    if (existing) {
        closeCheckoutModal();
        showToast('Check-out already requested', 'info');
        return;
    }

    const timeEl = document.getElementById('checkoutPreferredTime');
    const noteEl = document.getElementById('checkoutNote');
    const preferredTime = (timeEl && timeEl.value) || guestBooking.checkOutTime || '11:00';
    const note = (noteEl && noteEl.value || '').trim();

    isSaving = true;
    const btn = document.getElementById('checkoutSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Requesting...'; }
    try {
        const req = {
            id: generateId(),
            roomNumber: guestRoom.number,
            roomId: guestRoom.id,
            bookingId: guestBooking.id,
            username: authSession.username,
            type: 'checkout',
            checkoutTime: preferredTime,
            note: note,
            status: 'pending',
            createdAt: new Date().toISOString()
        };
        if (checkoutRatingValue >= 1 && checkoutRatingValue <= 5) {
            req.rating = checkoutRatingValue;
        }
        await createRequest(req);
        logActivity('Guest Request', 'Check-out · Room ' + guestRoom.number);
        showToast('Check-out requested');
        closeCheckoutModal();
        renderGuestRequests();
    } catch (err) {
        console.error('Checkout request error', err);
        showToast('Could not send check-out request', 'error');
    } finally {
        isSaving = false;
        if (btn) { btn.disabled = false; btn.textContent = 'Request Check-out'; }
    }
}

/* ---------- Guest Late Check-out / Extend Stay request modal ---------- */

async function openStayRequestModal(type) {
    if (!guestBooking || !guestRoom || !authSession) return;
    currentStayRequestType = (type === 'extend_stay' || type === 'switch_room' || type === 'update_details') ? type : 'late_checkout';
    const isExtend = currentStayRequestType === 'extend_stay';
    const isSwitch = currentStayRequestType === 'switch_room';
    const isDetails = currentStayRequestType === 'update_details';
    const title = document.getElementById('stayRequestTitle');
    if (title) {
        title.textContent = isDetails
            ? 'Request Detail Update'
            : (isSwitch ? 'Request Room Switch' : (isExtend ? 'Request Stay Extension' : 'Request Late Check-out'));
    }
    document.getElementById('stayRequestLateFields').style.display = (!isExtend && !isSwitch && !isDetails) ? 'block' : 'none';
    document.getElementById('stayRequestExtendFields').style.display = isExtend ? 'block' : 'none';
    const switchFields = document.getElementById('stayRequestSwitchFields');
    if (switchFields) switchFields.style.display = isSwitch ? 'block' : 'none';
    const detailsFields = document.getElementById('stayRequestDetailsFields');
    if (detailsFields) detailsFields.style.display = isDetails ? 'block' : 'none';
    const noteEl = document.getElementById('stayRequestNote');
    if (noteEl) {
        noteEl.value = '';
        noteEl.placeholder = isDetails
            ? 'Any extra details (e.g. spelling correction or ID photo update)'
            : (isSwitch ? 'e.g. Prefer a quiet room or ground floor' : 'e.g. Our train leaves in the evening');
    }

    if (isDetails) {
        const fieldEl = document.getElementById('stayRequestDetailField');
        const valEl = document.getElementById('stayRequestDetailValue');
        if (fieldEl) fieldEl.value = 'phone';
        if (valEl) valEl.value = '';
    } else if (isSwitch) {
        const select = document.getElementById('stayRequestRoomSelect');
        const switchHint = document.getElementById('stayRequestSwitchHint');
        if (select) {
            select.innerHTML = '<option value="">No preference (any available room)</option>';
            try {
                let availRooms = [];
                if (!Security.isFirebaseAuthMode()) {
                    const snap = await db.collection('rooms').where('status', '==', 'available').get();
                    availRooms = snap.docs.map(d => ({ ...d.data(), id: d.id }));
                } else {
                    availRooms = cachedRooms.filter(r => r.status === 'available');
                }
                availRooms = availRooms
                    .filter(r => r.id !== guestRoom.id)
                    .sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0));
                // Only list rooms that stay free for the rest of THIS guest's stay,
                // not just rooms marked available at this moment.
                const moveStart = getToday();
                const moveEnd = guestBooking.checkOut;
                const checks = await Promise.all(availRooms.map(async r => {
                    try {
                        const avail = await isRoomAvailable(r.id, moveStart, moveEnd, guestBooking.id);
                        return avail.available ? r : null;
                    } catch (e) {
                        return null;
                    }
                }));
                const freeRooms = checks.filter(Boolean);
                freeRooms.forEach(r => {
                    const opt = document.createElement('option');
                    opt.value = r.id;
                    opt.dataset.roomNumber = String(r.number || '');
                    const labelParts = ['Room ' + r.number];
                    if (r.type) labelParts.push(r.type);
                    if (r.bedType) labelParts.push(r.bedType);
                    opt.textContent = labelParts.join(' · ');
                    select.appendChild(opt);
                });
                if (switchHint) {
                    switchHint.textContent = freeRooms.length
                        ? 'Only rooms free from today until your check-out (' + formatDisplayDate(moveEnd) + ') are listed. The front desk will confirm and move your booking.'
                        : 'No specific rooms are free for your whole stay right now. You can still send a no-preference request and the front desk will help.';
                }
            } catch (e) {
                console.warn('Could not load available rooms for switch request', e);
            }
        }
    } else if (isExtend) {
        const minDate = addDays(guestBooking.checkOut, 1);
        const dateEl = document.getElementById('stayRequestDate');
        if (dateEl) { dateEl.min = minDate; dateEl.value = minDate; }
        updateGuestExtendPreview();
    } else {
        const timeEl = document.getElementById('stayRequestTime');
        if (timeEl) timeEl.value = '14:00';
        const hint = document.getElementById('stayRequestLateHint');
        if (hint) hint.textContent = 'Current check-out time is ' + formatTime12(guestBooking.checkOutTime || '11:00') + '.';
    }
    document.getElementById('stayRequestModal').classList.add('active');
}

function closeStayRequestModal() {
    document.getElementById('stayRequestModal').classList.remove('active');
}

function updateGuestExtendPreview() {
    const hint = document.getElementById('stayRequestExtendHint');
    const dateEl = document.getElementById('stayRequestDate');
    if (!hint || !dateEl || !guestBooking) return;
    const extraNights = calculateNights(guestBooking.checkOut, dateEl.value);
    if (extraNights <= 0) {
        hint.textContent = 'Choose a date after ' + formatDisplayDate(guestBooking.checkOut) + '.';
        return;
    }
    const rate = Number(guestBooking.pricePerNight) || 0;
    const extraCost = rate > 0 ? (' (est. +' + formatRs(extraNights * rate) + ')') : '';
    hint.textContent = '+' + extraNights + ' extra night' + (extraNights === 1 ? '' : 's') + extraCost + ' subject to availability.';
}

async function submitStayRequest(event) {
    event.preventDefault();
    if (!guestBooking || !guestRoom || !authSession || isSaving) return;
    const isExtend = currentStayRequestType === 'extend_stay';
    const isSwitch = currentStayRequestType === 'switch_room';
    const isDetails = currentStayRequestType === 'update_details';
    const note = (document.getElementById('stayRequestNote').value || '').trim();
    const req = {
        id: generateId(),
        roomNumber: guestRoom.number,
        roomId: guestRoom.id,
        bookingId: guestBooking.id,
        username: authSession.username,
        type: currentStayRequestType,
        note: note,
        status: 'pending',
        createdAt: new Date().toISOString()
    };
    if (isDetails) {
        const field = document.getElementById('stayRequestDetailField').value || 'other';
        const val = (document.getElementById('stayRequestDetailValue').value || '').trim();
        if (!val && !note) {
            showToast('Please enter the new value or explain the change in the note', 'error');
            return;
        }
        req.requestedField = field;
        req.requestedValue = val;
    } else if (isSwitch) {
        const select = document.getElementById('stayRequestRoomSelect');
        if (select && select.value) {
            const opt = select.options[select.selectedIndex];
            req.requestedRoomId = select.value;
            req.requestedRoomNumber = (opt && opt.dataset && opt.dataset.roomNumber) || '';
        }
    } else if (isExtend) {
        const d = document.getElementById('stayRequestDate').value;
        if (!d || d <= guestBooking.checkOut) {
            showToast('Choose a check-out date after ' + formatDisplayDate(guestBooking.checkOut), 'error');
            return;
        }
        req.requestedDate = d;
    } else {
        const t = document.getElementById('stayRequestTime').value;
        if (!t) {
            showToast('Choose a preferred time', 'error');
            return;
        }
        req.requestedTime = t;
    }
    isSaving = true;
    const btn = document.getElementById('stayRequestSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    try {
        await createRequest(req);
        logActivity('Guest Request', requestTypeLabel(currentStayRequestType) + ' · Room ' + guestRoom.number + (req.requestedRoomNumber ? (' → Room ' + req.requestedRoomNumber) : '') + (req.requestedField ? (' · ' + req.requestedField) : ''));
        closeStayRequestModal();
        showToast(isDetails
            ? 'Detail update request sent'
            : (isSwitch ? 'Room switch request sent' : (isExtend ? 'Extension request sent' : 'Late check-out request sent')));
        renderGuestRequests();
    } catch (err) {
        console.error('Stay request error:', err);
        showToast('Could not send request', 'error');
    } finally {
        isSaving = false;
        if (btn) { btn.disabled = false; btn.textContent = 'Send Request'; }
    }
}

/* ---------- Guest requests list (timeline + cancel pending) ---------- */

function renderGuestRequests() {
    const container = document.getElementById('guestRequestsContainer');
    if (!container || !authSession || !guestBooking) return;
    const mine = cachedRequests
        .filter(r => r.bookingId === guestBooking.id)
        .filter(r => !(r.type === 'complaint' && r.status === 'done'))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (mine.length === 0) {
        container.innerHTML = '<div class="empty-state">No requests yet.</div>';
        return;
    }
    container.innerHTML = mine.map(r => `
        <div class="device-item request-item${r.type === 'complaint' ? ' complaint' : ''}">
            <div class="device-info request-item-info">
                <div class="device-user">${requestIconHtml(r)}<span>${escapeHtml(requestDisplayLabel(r))}</span></div>
                <div class="device-meta">${escapeHtml(formatRequestTime(r.createdAt))}</div>
                ${requestTimelineHtml(r)}
                ${requestDetailsHtml(r)}
            </div>
            <div class="request-actions guest-request-actions">
                <span class="req-badge ${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
                ${r.status === 'pending'
                    ? `<button class="btn btn-secondary btn-sm" onclick="cancelGuestRequest('${escapeHtml(r.id)}')">Cancel</button>`
                    : ''}
            </div>
        </div>
    `).join('');
}

async function cancelGuestRequest(requestId) {
    const r = cachedRequests.find(x => x.id === requestId && guestBooking && x.bookingId === guestBooking.id);
    if (!r) return;
    const label = r.type === 'complaint' ? 'complaint' : requestTypeLabel(r.type).toLowerCase();
    const message = 'Cancel this ' + label + ' request?' + (r.type === 'complaint' ? ' Its photo will also be deleted.' : '');
    if (!(await showConfirmDialog(message))) return;
    try {
        await deleteRequestData(requestId);
        logActivity('Cancelled Request', requestTypeLabel(r.type) + ' · Room ' + r.roomNumber);
        showToast('Request cancelled');
        renderGuestRequests();
    } catch (err) {
        console.error('Cancel request error', err);
        showToast('Could not cancel request', 'error');
    }
}

/* ============================================================================
   Admin requests channel
   ============================================================================ */

// Completed complaints (photo already deleted) live in the Archive tab.
function getRequestBucket(r) {
    if (r.type === 'complaint' && r.status === 'done') return 'archive';
    return r.status;
}

function setRequestsTab(tab) {
    currentRequestsTab = tab;
    renderAdminRequests();
}

async function loadRequests() {
    if (!authSession || authSession.role !== 'admin') return;
    try {
        const snapshot = await db.collection('requests').get();
        cachedRequests = snapshot.docs.map(doc => doc.data());
    } catch (e) {
        console.warn('Could not load requests', e);
    }
    renderAdminRequests();
    updateRequestsBadge();
    renderReports();
}

function renderAdminRequests() {
    const container = document.getElementById('requestsContainer');
    if (!container) return;

    // Counts per tab. "All" = every non-archived request; Archive = done complaints.
    const counts = { all: 0, pending: 0, confirmed: 0, done: 0, archive: 0 };
    cachedRequests.forEach(r => {
        const bucket = getRequestBucket(r);
        if (bucket === 'archive') {
            counts.archive++;
        } else {
            counts.all++;
            if (counts[bucket] !== undefined) counts[bucket]++;
        }
    });
    ['all', 'pending', 'confirmed', 'done', 'archive'].forEach(k => {
        const el = document.getElementById('reqCount-' + k);
        if (el) el.textContent = String(counts[k] || 0);
    });
    document.querySelectorAll('#requestTabs .booking-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.reqTab === currentRequestsTab);
    });

    const rank = { pending: 0, confirmed: 1, done: 2 };
    const list = cachedRequests
        .filter(r => {
            const bucket = getRequestBucket(r);
            if (currentRequestsTab === 'all') return bucket !== 'archive';
            if (currentRequestsTab === 'archive') return bucket === 'archive';
            return bucket === currentRequestsTab;
        })
        .sort((a, b) => {
            if (currentRequestsTab === 'archive') {
                return new Date(b.resolvedAt || b.createdAt) - new Date(a.resolvedAt || a.createdAt);
            }
            const ra = rank[a.status] ?? 3;
            const rb = rank[b.status] ?? 3;
            if (ra !== rb) return ra - rb;
            return new Date(b.createdAt) - new Date(a.createdAt);
        });

    if (list.length === 0) {
        const emptyMsgs = {
            all: 'No open requests yet.',
            pending: 'No pending requests. All caught up!',
            confirmed: 'No confirmed requests waiting to be completed.',
            done: 'No completed requests waiting to be deleted.',
            archive: 'No archived complaints yet.'
        };
        container.innerHTML = `<div class="empty-state">${emptyMsgs[currentRequestsTab] || 'No requests yet.'}</div>`;
        return;
    }

    container.innerHTML = list.map(r => {
        const bucket = getRequestBucket(r);
        const isComplaint = r.type === 'complaint';
        let actions = '';
        if (bucket === 'archive') {
            // Photo is already gone; admin can now delete the archived text record.
            actions += `<button class="btn btn-danger btn-sm" onclick="deleteRequestPermanently('${escapeHtml(r.id)}')">Delete</button>`;
        } else if (r.status === 'done') {
            actions += `<button class="btn btn-danger btn-sm" onclick="deleteRequestPermanently('${escapeHtml(r.id)}')">Delete</button>`;
        } else if (r.status === 'pending') {
            if (r.type === 'late_checkout' || r.type === 'extend_stay' || r.type === 'switch_room' || r.type === 'update_details') {
                actions += `<button class="btn btn-primary btn-sm" onclick="approveStayRequest('${escapeHtml(r.id)}')">Approve</button>`;
                actions += `<button class="btn btn-secondary btn-sm" onclick="declineStayRequest('${escapeHtml(r.id)}')">Decline</button>`;
            } else {
                actions += `<button class="btn btn-primary btn-sm" onclick="confirmRequest('${escapeHtml(r.id)}')">Confirm</button>`;
                if (isComplaint) {
                    actions += `<button class="btn btn-secondary btn-sm" onclick="completeRequest('${escapeHtml(r.id)}')">Confirm Done</button>`;
                }
            }
        } else if (r.status === 'confirmed') {
            if (isComplaint) {
                actions += `<button class="btn btn-secondary btn-sm" onclick="completeRequest('${escapeHtml(r.id)}')">Confirm Done</button>`;
            } else {
                actions += `<button class="btn btn-secondary btn-sm" onclick="completeRequest('${escapeHtml(r.id)}')">Mark Done</button>`;
            }
        }
        return `
            <div class="device-item request-item${isComplaint ? ' complaint' : ''}">
                <div class="device-info request-item-info">
                    <div class="device-user"><span class="req-room-chip">Rm ${escapeHtml(r.roomNumber)}</span>${requestIconHtml(r)}<span>${escapeHtml(requestDisplayLabel(r))}</span></div>
                    <div class="device-meta">${escapeHtml(formatRequestTime(r.createdAt))}</div>
                    ${requestDetailsHtml(r)}
                </div>
                <div class="request-actions">
                    <span class="req-badge ${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
                    ${actions}
                </div>
            </div>`;
    }).join('');
}

/* ---------- Admin: confirm with optional ETA / note for guest ---------- */

function openConfirmRequestModal(r) {
    pendingConfirmRequestId = r.id;
    const summary = document.getElementById('confirmRequestSummary');
    if (summary) {
        summary.innerHTML = `<strong>Room ${escapeHtml(r.roomNumber)}</strong> &mdash; ${escapeHtml(requestDisplayLabel(r))}`;
    }
    const note = document.getElementById('confirmRequestNote');
    if (note) note.value = r.staffNote || '';
    document.querySelectorAll('#etaChips .chip').forEach(c => c.classList.remove('active'));
    document.getElementById('confirmRequestModal').classList.add('active');
    if (note) setTimeout(() => note.focus(), 50);
}

function closeConfirmRequestModal() {
    document.getElementById('confirmRequestModal').classList.remove('active');
    pendingConfirmRequestId = null;
}

function selectEtaChip(btn) {
    const note = document.getElementById('confirmRequestNote');
    if (!btn || !note) return;
    note.value = btn.dataset.note || '';
    document.querySelectorAll('#etaChips .chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    note.focus();
}

async function submitConfirmRequest() {
    const r = cachedRequests.find(x => x.id === pendingConfirmRequestId);
    if (!r) { closeConfirmRequestModal(); return; }
    const noteEl = document.getElementById('confirmRequestNote');
    const staffNote = (noteEl && noteEl.value || '').trim();
    const btn = document.getElementById('confirmRequestSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Confirming...'; }
    try {
        await updateRequestStatus(r.id, 'confirmed', staffNote);
        logActivity(r.type === 'complaint' ? 'Acknowledged Complaint' : 'Confirmed Request', requestTypeLabel(r.type) + ' · Room ' + r.roomNumber + (staffNote ? (' · "' + staffNote + '"') : ''));
        closeConfirmRequestModal();
        showToast(r.type === 'complaint' ? 'Complaint acknowledged' : 'Request confirmed');
        await loadRequests();
    } catch (err) {
        console.error('Confirm request error', err);
        showToast('Could not confirm request', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Confirm Request'; }
    }
}

async function confirmRequest(requestId) {
    const r = cachedRequests.find(x => x.id === requestId);
    if (!r) return;
    if (r.type === 'checkout') {
        if (!(await showConfirmDialog('Confirm check-out for Room ' + r.roomNumber + '? The guest will be signed out immediately.'))) return;
        await confirmCheckoutRequest(r);
        await loadRequests();
        return;
    }
    // Service requests and complaints: choose an optional ETA / note first.
    openConfirmRequestModal(r);
}

async function completeRequest(requestId) {
    const r = cachedRequests.find(x => x.id === requestId);
    if (!r) return;
    if (r.type === 'complaint') {
        const ok = await showConfirmDialog('Confirm this complaint is done? Its photo will be deleted to save storage and the complaint will move to Archive, where you can also delete the record permanently.');
        if (!ok) return;
        try {
            await completeComplaintData(requestId);
            logActivity('Completed Complaint', requestTypeLabel(r.type) + ' · Room ' + r.roomNumber);
            showToast('Complaint completed — photo deleted; moved to Archive');
        } catch (err) {
            console.error('Complaint completion error', err);
            showToast('Could not complete complaint', 'error');
            return;
        }
        await loadRequests();
        return;
    }
    try {
        await updateRequestStatus(requestId, 'done');
        logActivity('Completed Request', requestTypeLabel(r.type) + ' · Room ' + r.roomNumber);
        showToast('Request completed — ready to delete');
    } catch (err) {
        console.error('Complete request error', err);
        showToast('Could not complete request', 'error');
        return;
    }
    await loadRequests();
}

async function deleteRequestPermanently(requestId) {
    const r = cachedRequests.find(x => x.id === requestId);
    if (!r) return;
    const isArchive = getRequestBucket(r) === 'archive';
    const label = isArchive ? 'this archived complaint' : 'this completed request';
    if (!(await showConfirmDialog('Permanently delete ' + label + '? This cannot be undone.'))) return;
    try {
        await deleteRequestData(requestId);
        logActivity('Deleted Request', requestTypeLabel(r.type) + ' · Room ' + r.roomNumber);
        showToast('Request deleted');
        await loadRequests();
    } catch (err) {
        console.error('Delete request error', err);
        showToast('Could not delete request', 'error');
    }
}

async function confirmCheckoutRequest(r) {
    const today = getToday();
    try {
        if (r.bookingId) {
            await updateBookingStatus(r.bookingId, 'Checked-Out');
            const booking = getBookingById(r.bookingId);
            if (booking) {
                const gids = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
                await syncGuestActiveRoomEmails(gids);
            }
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
    logActivity('Checked Out', 'Room ' + r.roomNumber + (r.bookingId ? ' · guest-requested check-out confirmed' : ''));
    showToast('Room ' + r.roomNumber + ' checked out');
    showCheckoutWhatsAppToast(r.bookingId || '', r.roomNumber || '');
    renderRoomGrid();
    renderBookings();
    renderDashboard();
}

/* ============================================================================
   Staff: Printable Daily Guest Register (Police Verification / Arrivals)
   ============================================================================ */

function openDailyRegister(dateStr) {
    const input = document.getElementById('registerDateInput');
    if (input) input.value = dateStr || getToday();
    renderDailyRegister();
    document.getElementById('dailyRegisterOverlay').classList.add('active');
    document.body.classList.add('register-view-open');
}

function closeDailyRegister() {
    document.getElementById('dailyRegisterOverlay').classList.remove('active');
    document.body.classList.remove('register-view-open');
}

function printDailyRegister() {
    window.print();
}

function renderDailyRegister() {
    const sheet = document.getElementById('dailyRegisterSheet');
    const input = document.getElementById('registerDateInput');
    if (!sheet) return;
    const targetDate = (input && input.value) || getToday();

    const rows = cachedBookings
        .filter(b => b.status !== 'Cancelled' && targetDate >= b.checkIn && targetDate <= b.checkOut)
        .sort((a, b) => {
            const ra = getRoomById(a.roomId);
            const rb = getRoomById(b.roomId);
            return (parseInt(ra && ra.number, 10) || 0) - (parseInt(rb && rb.number, 10) || 0);
        });

    let guestCount = 0;
    const tableRows = rows.map((b, idx) => {
        const room = getRoomById(b.roomId);
        const gids = b.guestIds || (b.guestId ? [b.guestId] : []);
        const gs = gids.map(gid => cachedGuests.find(g => g.id === gid)).filter(Boolean);
        guestCount += gs.length;
        const names = gs.length ? gs.map(g => escapeHtml(g.name)).join('<br>') : '-';
        const phones = gs.length ? gs.map(g => escapeHtml(g.phone || '-')).join('<br>') : '-';
        const serials = gs.length ? gs.map(g => escapeHtml(g.serialNo || '-')).join('<br>') : '-';
        return `
            <tr>
                <td>${idx + 1}</td>
                <td class="mono">${escapeHtml(b.reference || '-')}</td>
                <td class="mono"><strong>${room ? escapeHtml(room.number) : '-'}</strong></td>
                <td>${names}</td>
                <td class="mono">${phones}</td>
                <td class="mono">${serials}</td>
                <td>${formatDisplayDate(b.checkIn)}<br><small>${escapeHtml(formatTime12(b.checkInTime || ''))}</small></td>
                <td>${formatDisplayDate(b.checkOut)}<br><small>${escapeHtml(formatTime12(b.checkOutTime || ''))}</small></td>
                <td>${escapeHtml(b.status || 'Confirmed')}</td>
                <td class="register-sig-cell"></td>
            </tr>`;
    }).join('');

    sheet.innerHTML = `
        <div class="id-sheet-header">
            <div>
                <div class="id-sheet-brand">Hotel Classic &middot; Rajgir, Bihar &mdash; Daily Guest Register</div>
                <h2>${escapeHtml(formatDisplayDate(targetDate))}</h2>
                <div class="id-sheet-address">Dharamshala Road, near Bus Stand, Nalanda 803116</div>
            </div>
            <div class="id-sheet-meta">
                <div><strong>Printed:</strong> ${escapeHtml(new Date().toLocaleString('en-IN'))}</div>
                <div><strong>Occupied Rooms:</strong> ${rows.length} / ${cachedRooms.length}</div>
                <div><strong>Total Guests:</strong> ${guestCount}</div>
            </div>
        </div>
        ${rows.length === 0
            ? '<div class="empty-state">No guests registered for this date.</div>'
            : `<table class="register-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Ref</th>
                        <th>Room</th>
                        <th>Guest Name(s)</th>
                        <th>Phone</th>
                        <th>ID Serial No</th>
                        <th>Check-in</th>
                        <th>Check-out</th>
                        <th>Status</th>
                        <th>Signature</th>
                    </tr>
                </thead>
                <tbody>${tableRows}</tbody>
            </table>`
        }
    `;
}

/* ============================================================================
   Staff: Stay Extension & Room Swap (from Room Modal)
   ============================================================================ */

function getActiveBookingForRoom(roomId) {
    const today = getToday();
    return cachedBookings.find(b =>
        b.roomId === roomId &&
        b.status !== 'Cancelled' &&
        b.status !== 'Checked-Out' &&
        today >= b.checkIn &&
        today <= b.checkOut
    ) || null;
}

function showStayActionError(msg) {
    const el = document.getElementById('stayActionError');
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? 'block' : 'none';
}

async function openExtendStayForBooking(bookingId) {
    const booking = bookingId ? getBookingById(bookingId) : null;
    if (!booking) {
        showToast('Booking not found', 'error');
        return;
    }
    currentStayActionBookingId = booking.id;
    currentRoomId = booking.roomId;
    await openStayActionModal('extend', booking);
}

async function openStayActionModal(mode, explicitBooking) {
    const booking = explicitBooking || (currentStayActionBookingId ? getBookingById(currentStayActionBookingId) : null) || (currentRoomId ? getActiveBookingForRoom(currentRoomId) : null);
    const room = booking ? getRoomById(booking.roomId) : (currentRoomId ? getRoomById(currentRoomId) : null);
    if (!room || !booking) {
        showToast('No active booking found for this room', 'error');
        return;
    }
    currentStayActionBookingId = booking.id;
    currentRoomId = room.id;

    currentStayActionMode = mode === 'swap' ? 'swap' : 'extend';
    showStayActionError('');
    const isSwap = currentStayActionMode === 'swap';
    document.getElementById('stayActionTitle').textContent = isSwap ? 'Swap Room' : 'Extend Stay';
    document.getElementById('stayExtendFields').style.display = isSwap ? 'none' : 'block';
    document.getElementById('staySwapFields').style.display = isSwap ? 'block' : 'none';
    document.getElementById('stayActionSubmitBtn').textContent = isSwap ? 'Move Guest' : 'Extend Stay';
    document.getElementById('stayActionSummary').innerHTML =
        `<strong>Room ${escapeHtml(room.number)}</strong> &mdash; Ref <span class="mono">${escapeHtml(booking.reference || '-')}</span> (Current check-out: ${escapeHtml(formatDisplayDate(booking.checkOut))})`;

    if (isSwap) {
        const swapSelect = document.getElementById('swapNewRoom');
        const candidates = [...cachedRooms]
            .filter(r => r.id !== room.id && r.status === 'available')
            .sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0));
        // Only offer rooms that are free from today until this booking checks out.
        const moveStart = getToday();
        const checks = await Promise.all(candidates.map(async r => {
            try {
                const avail = await isRoomAvailable(r.id, moveStart, booking.checkOut, booking.id);
                return avail.available ? r : null;
            } catch (e) {
                return null;
            }
        }));
        const options = checks.filter(Boolean);
        swapSelect.innerHTML = '<option value="">' +
            (options.length ? 'Select available room' : 'No rooms available for the rest of this stay') + '</option>' +
            options.map(r => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.number)} - ${escapeHtml(r.type)} ${escapeHtml(r.bedType)}</option>`).join('');
    } else {
        const minDate = addDays(booking.checkOut, 1);
        const dateEl = document.getElementById('extendNewCheckOut');
        dateEl.min = minDate;
        dateEl.value = minDate;
        updateExtendPreview();
    }

    document.getElementById('stayActionModal').classList.add('active');
}

function closeStayActionModal() {
    document.getElementById('stayActionModal').classList.remove('active');
    currentStayActionBookingId = null;
}

function updateExtendPreview() {
    const booking = (currentStayActionBookingId ? getBookingById(currentStayActionBookingId) : null) || getActiveBookingForRoom(currentRoomId);
    const dateEl = document.getElementById('extendNewCheckOut');
    const totalEl = document.getElementById('extendNewTotal');
    const hint = document.getElementById('extendPreviewHint');
    if (!booking || !dateEl || !hint) return;
    const extraNights = calculateNights(booking.checkOut, dateEl.value);
    if (extraNights <= 0) {
        hint.textContent = 'Select a date after ' + formatDisplayDate(booking.checkOut) + '.';
        return;
    }
    const rate = Number(booking.pricePerNight) || 0;
    const added = extraNights * rate;
    const newTotal = (Number(booking.totalPrice) || 0) + added;
    if (totalEl) totalEl.value = newTotal;
    hint.textContent = '+' + extraNights + ' night' + (extraNights === 1 ? '' : 's') + (rate > 0 ? (' (+' + formatRs(added) + ' at ' + formatRs(rate) + '/night)') : '');
}

async function submitStayAction(event) {
    event.preventDefault();
    if (isSaving) return;
    const booking = (currentStayActionBookingId ? getBookingById(currentStayActionBookingId) : null) || (currentRoomId ? getActiveBookingForRoom(currentRoomId) : null);
    const room = booking ? getRoomById(booking.roomId) : (currentRoomId ? getRoomById(currentRoomId) : null);
    if (!room || !booking) return;

    showStayActionError('');
    isSaving = true;
    const btn = document.getElementById('stayActionSubmitBtn');
    if (btn) btn.disabled = true;
    try {
        if (currentStayActionMode === 'extend') {
            const newCheckOut = document.getElementById('extendNewCheckOut').value;
            const newTotal = Math.max(0, parseFloat(document.getElementById('extendNewTotal').value) || 0);
            if (!newCheckOut || newCheckOut <= booking.checkOut) {
                showStayActionError('New check-out date must be after ' + formatDisplayDate(booking.checkOut) + '.');
                return;
            }
            const avail = await isRoomAvailable(booking.roomId, booking.checkOut, newCheckOut, booking.id);
            if (!avail.available) {
                const ref = (avail.conflict && avail.conflict.reference) ? (' (' + avail.conflict.reference + ')') : '';
                showStayActionError('Cannot extend: room is booked' + ref + ' during those extra dates.');
                return;
            }
            const updated = { ...booking, checkOut: newCheckOut, totalPrice: newTotal };
            await saveBookingData(updated);
            closeStayActionModal();
            closeRoomModal();
            showToast('Stay extended to ' + formatDisplayDate(newCheckOut));
        } else {
            const newRoomId = document.getElementById('swapNewRoom').value;
            const oldStatus = document.getElementById('swapOldRoomStatus').value || 'cleaning';
            if (!newRoomId) {
                showStayActionError('Please choose a destination room.');
                return;
            }
            const newRoom = getRoomById(newRoomId);
            if (!newRoom) return;
            const today = getToday();
            const avail = await isRoomAvailable(newRoomId, today, booking.checkOut, booking.id);
            if (!avail.available) {
                const ref = (avail.conflict && avail.conflict.reference) ? (' (' + avail.conflict.reference + ')') : '';
                showStayActionError('Room ' + newRoom.number + ' is already booked' + ref + ' before check-out.');
                return;
            }
            const oldRoomNumber = room.number;
            const updated = { ...booking, roomId: newRoomId };
            await saveBookingData(updated);
            await updateRoomStatus(room.id, oldStatus);
            await updateRoomStatus(newRoom.id, 'occupied');
            if (oldRoomNumber) {
                await Security.revokeSessionsForUser('room' + oldRoomNumber, 'room_swap');
            }
            const gids = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            await syncGuestActiveRoomEmails(gids);
            closeStayActionModal();
            closeRoomModal();
            const pinNote = booking.roomPin ? (' · Login: room' + newRoom.number + ' / code ' + booking.roomPin) : (' · Login: room' + newRoom.number);
            showToast('Guest moved from Room ' + oldRoomNumber + ' to Room ' + newRoom.number + pinNote, 'success', 8000);
        }
        renderDashboard();
        renderBookings();
    } catch (err) {
        console.error('Stay action error:', err);
        showStayActionError('Could not save change. Please try again.');
    } finally {
        isSaving = false;
        if (btn) btn.disabled = false;
    }
}

/* ============================================================================
   Staff: Front Desk Shift Handoff Log (pinned notes)
   ============================================================================ */

function populateShiftNoteRooms() {
    const select = document.getElementById('shiftNoteRoom');
    if (!select) return;
    const prev = select.value;
    const sorted = [...cachedRooms].sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0));
    select.innerHTML = '<option value="">General</option>' +
        sorted.map(r => `<option value="${escapeHtml(r.number)}">Room ${escapeHtml(r.number)}</option>`).join('');
    if (prev) select.value = prev;
}

function getOverdueCheckouts() {
    const now = new Date();
    return (cachedBookings || []).filter(b => {
        if (!b || b.status === 'Checked-Out' || b.status === 'Cancelled') return false;
        if (!b.checkOut) return false;
        const timeStr = (b.checkOutTime || '11:00').slice(0, 5);
        const dueAt = new Date(b.checkOut + 'T' + timeStr + ':00');
        return !isNaN(dueAt.getTime()) && now > dueAt;
    }).sort((a, b) => new Date(a.checkOut) - new Date(b.checkOut));
}

function renderShiftNotes() {
    populateShiftNoteRooms();
    const list = document.getElementById('shiftNotesList');
    if (!list) return;

    const overdue = getOverdueCheckouts();
    const overdueHtml = overdue.map(b => {
        const room = getRoomById(b.roomId);
        const roomNum = room ? room.number : '?';
        const gids = b.guestIds || (b.guestId ? [b.guestId] : []);
        const names = gids.map(gid => {
            const g = getGuestById(gid);
            return g ? g.name : 'Guest';
        }).join(', ');
        const dueText = formatDisplayDate(b.checkOut) + (b.checkOutTime ? ', ' + formatTime12(b.checkOutTime) : '');
        return `
            <div class="shift-note-item pinned" style="border-left:3px solid var(--status-danger, #b42318);background:rgba(180,35,24,0.04);">
                <div class="shift-note-main">
                    <div class="shift-note-body">
                        <div class="shift-note-text"><strong>Overdue check-out:</strong> Room ${escapeHtml(roomNum)} &mdash; ${escapeHtml(names)}${b.reference ? ' (' + escapeHtml(b.reference) + ')' : ''}</div>
                        <div class="shift-note-meta">
                            <span class="shift-pin-tag" style="background:#b42318;color:#fff;">Overdue</span>
                            <span class="req-room-chip">Rm ${escapeHtml(roomNum)}</span>
                            <span>Due ${escapeHtml(dueText)}</span>
                        </div>
                    </div>
                </div>
                <div class="shift-note-actions">
                    <button type="button" class="btn btn-whatsapp btn-sm" onclick="sendCheckoutReminderWhatsApp('${escapeHtml(b.id)}')" title="Send WhatsApp check-out reminder">Remind</button>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="openExtendStayForBooking('${escapeHtml(b.id)}')">Extend Stay</button>
                    <button type="button" class="btn btn-primary btn-sm" onclick="changeBookingStatus('${escapeHtml(b.id)}', 'Checked-Out')">Check Out</button>
                </div>
            </div>
        `;
    }).join('');

    const sorted = [...(cachedShiftNotes || [])].sort((a, b) => {
        if (Boolean(a.done) !== Boolean(b.done)) return a.done ? 1 : -1;
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
    if (sorted.length === 0 && !overdueHtml) {
        list.innerHTML = '<div class="activity-empty">No shift notes yet. Add a reminder for the front desk.</div>';
        return;
    }
    list.innerHTML = overdueHtml + sorted.map(n => `
        <div class="shift-note-item${n.pinned ? ' pinned' : ''}${n.done ? ' done' : ''}">
            <div class="shift-note-main">
                <input type="checkbox" class="shift-note-check" ${n.done ? 'checked' : ''} onchange="toggleShiftNoteDone('${escapeHtml(n.id)}', this.checked)" aria-label="Mark note done">
                <div class="shift-note-body">
                    <div class="shift-note-text">${escapeHtml(n.text)}</div>
                    <div class="shift-note-meta">
                        ${n.pinned ? '<span class="shift-pin-tag">Pinned</span>' : ''}
                        ${n.roomNumber ? `<span class="req-room-chip">Rm ${escapeHtml(n.roomNumber)}</span>` : ''}
                        <span>${escapeHtml(formatRequestTime(n.createdAt))}</span>
                    </div>
                </div>
            </div>
            <div class="shift-note-actions">
                <button type="button" class="btn btn-secondary btn-sm" onclick="toggleShiftNotePin('${escapeHtml(n.id)}')">${n.pinned ? 'Unpin' : 'Pin'}</button>
                <button type="button" class="btn-icon btn-icon--danger" onclick="deleteShiftNote('${escapeHtml(n.id)}')" title="Delete note" aria-label="Delete note">${UI_ICONS.trash}</button>
            </div>
        </div>
    `).join('');
}

async function addShiftNote(event) {
    event.preventDefault();
    const textEl = document.getElementById('shiftNoteText');
    const text = (textEl && textEl.value || '').trim();
    if (!text) return;
    const roomNumber = document.getElementById('shiftNoteRoom').value || '';
    const pinned = Boolean(document.getElementById('shiftNotePin').checked);
    try {
        await saveShiftNoteData({
            id: generateId(),
            text,
            roomNumber,
            pinned,
            done: false,
            author: (authSession && authSession.username) || 'admin',
            createdAt: new Date().toISOString()
        });
        textEl.value = '';
        document.getElementById('shiftNotePin').checked = false;
        renderShiftNotes();
        showToast('Note added to Front Desk Log');
    } catch (err) {
        console.error('Shift note save error:', err);
        showToast('Could not save note', 'error');
    }
}

async function toggleShiftNoteDone(noteId, done) {
    try {
        await updateShiftNoteData(noteId, { done: Boolean(done) });
        renderShiftNotes();
    } catch (err) {
        console.error('Shift note toggle error:', err);
        showToast('Could not update note', 'error');
    }
}

async function toggleShiftNotePin(noteId) {
    const n = cachedShiftNotes.find(x => x.id === noteId);
    if (!n) return;
    try {
        await updateShiftNoteData(noteId, { pinned: !n.pinned });
        renderShiftNotes();
    } catch (err) {
        console.error('Shift note pin error:', err);
        showToast('Could not update note', 'error');
    }
}

async function deleteShiftNote(noteId) {
    if (!(await showConfirmDialog('Delete this front desk note?'))) return;
    try {
        await deleteShiftNoteData(noteId);
        renderShiftNotes();
        showToast('Note deleted');
    } catch (err) {
        console.error('Shift note delete error:', err);
        showToast('Could not delete note', 'error');
    }
}

/* ============================================================================
   Admin: 1-Click Approve / Decline for Late Check-out & Extend Stay Requests
   ============================================================================ */

async function approveStayRequest(requestId) {
    const r = cachedRequests.find(x => x.id === requestId);
    if (!r) return;
    const booking = r.bookingId ? getBookingById(r.bookingId) : null;
    if (!booking) {
        showToast('Linked booking not found', 'error');
        return;
    }
    try {
        if (r.type === 'late_checkout') {
            const newTime = r.requestedTime || '14:00';
            await saveBookingData({ ...booking, checkOutTime: newTime });
            await updateRequestStatus(r.id, 'confirmed', 'Approved — new check-out time is ' + formatTime12(newTime));
            showToast('Late check-out approved for Room ' + r.roomNumber);
        } else if (r.type === 'extend_stay') {
            const newDate = r.requestedDate;
            if (!newDate || newDate <= booking.checkOut) {
                showToast('Requested date must be after current check-out', 'error');
                return;
            }
            const avail = await isRoomAvailable(booking.roomId, booking.checkOut, newDate, booking.id);
            if (!avail.available) {
                const ref = (avail.conflict && avail.conflict.reference) ? (' (' + avail.conflict.reference + ')') : '';
                showToast('Cannot approve: Room ' + r.roomNumber + ' is booked' + ref + ' during those dates', 'error');
                return;
            }
            const extraNights = calculateNights(booking.checkOut, newDate);
            const rate = Number(booking.pricePerNight) || 0;
            const newTotal = (Number(booking.totalPrice) || 0) + (extraNights * rate);
            await saveBookingData({ ...booking, checkOut: newDate, totalPrice: newTotal });
            await updateRequestStatus(r.id, 'confirmed', 'Approved — stay extended to ' + formatDisplayDate(newDate));
            showToast('Stay extended for Room ' + r.roomNumber);
        } else if (r.type === 'switch_room') {
            const targetRoom = r.requestedRoomId ? getRoomById(r.requestedRoomId) : null;
            if (!targetRoom || targetRoom.id === booking.roomId) {
                showToast('Please pick a new room using Move Guest on Room ' + r.roomNumber, 'error');
                return;
            }
            // The guest is moving now, so check availability from today (not from their original check-in).
            const avail = await isRoomAvailable(targetRoom.id, getToday(), booking.checkOut, booking.id);
            if (!avail.available) {
                const ref = (avail.conflict && avail.conflict.reference) ? (' (' + avail.conflict.reference + ')') : '';
                showToast('Cannot approve: Room ' + targetRoom.number + ' is already booked' + ref, 'error');
                return;
            }
            const oldRoomId = booking.roomId;
            const oldRoomNumber = r.roomNumber;
            await saveBookingData({ ...booking, roomId: targetRoom.id });
            await updateRoomStatus(oldRoomId, 'available');
            await updateRoomStatus(targetRoom.id, 'occupied');
            if (oldRoomNumber) {
                await Security.revokeSessionsForUser('room' + oldRoomNumber, 'room_swap');
            }
            const gids = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            await syncGuestActiveRoomEmails(gids);
            await updateRequestStatus(r.id, 'confirmed', 'Approved — moved to Room ' + targetRoom.number);
            const pinNote = booking.roomPin ? (' · Login: room' + targetRoom.number + ' / code ' + booking.roomPin) : (' · Login: room' + targetRoom.number);
            showToast('Guest moved from Room ' + oldRoomNumber + ' to Room ' + targetRoom.number + pinNote, 'success', 8000);
        } else if (r.type === 'update_details') {
            const field = r.requestedField || 'other';
            const allowedFields = new Set(['name', 'phone', 'email', 'serialNo', 'notes']);
            const guestIds = booking.guestIds || (booking.guestId ? [booking.guestId] : []);
            const guest = guestIds.length ? getGuestById(guestIds[0]) : null;
            if (allowedFields.has(field) && r.requestedValue && guest) {
                const updatedGuest = { ...guest, [field]: r.requestedValue };
                await saveGuestData(updatedGuest);
                await updateRequestStatus(r.id, 'confirmed', 'Approved — your details have been updated');
                showToast('Guest details updated for Room ' + r.roomNumber);
            } else {
                await updateRequestStatus(r.id, 'confirmed', 'Approved — front desk will update your details shortly');
                showToast('Marked approved. Update the guest profile in Guests if needed.');
            }
        }
        await loadRequests();
        renderDashboard();
        renderBookings();
    } catch (err) {
        console.error('Approve stay request error:', err);
        showToast('Could not approve request', 'error');
    }
}

async function declineStayRequest(requestId) {
    const r = cachedRequests.find(x => x.id === requestId);
    if (!r) return;
    if (!(await showConfirmDialog('Decline this ' + requestTypeLabel(r.type).toLowerCase() + ' request for Room ' + r.roomNumber + '?'))) return;
    try {
        await updateRequestStatus(r.id, 'done', 'Unable to accommodate — please contact the front desk');
        logActivity('Declined Request', requestTypeLabel(r.type) + ' · Room ' + r.roomNumber);
        showToast('Request declined');
        await loadRequests();
    } catch (err) {
        console.error('Decline stay request error:', err);
        showToast('Could not decline request', 'error');
    }
}

/* ============================================================================
   Admin: Activity Log Viewer
   ============================================================================ */

async function loadActivityLog() {
    await getActivityLog();
    renderActivityLog();
}

// Start of the selected date window (local time), or null for "all dates".
function getActivityDateCutoff() {
    const sel = document.getElementById('activityDateFilter');
    const val = sel ? sel.value : 'all';
    if (val === 'all' || !val) return null;
    const now = new Date();
    if (val === 'today') {
        return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    }
    const days = Math.max(1, parseInt(val, 10) || 7);
    // "Last 7 days" includes today plus the previous 6 days.
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).getTime();
}

function getActivityCategory(action) {
    const a = String(action || '').toLowerCase();
    if (a.includes('signed in') || a.includes('signed out') || a.includes('login failed')
        || a.includes('device') || a.includes('key') || a.includes('pin reset')) {
        return 'security';
    }
    if (a.includes('request') || a.includes('complaint')) {
        return 'requests';
    }
    return 'operations';
}

function renderActivityLog() {
    const tbody = document.getElementById('activityLogBody');
    if (!tbody) return;
    const searchEl = document.getElementById('activitySearch');
    const q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
    const catEl = document.getElementById('activityCategoryFilter');
    const cat = catEl ? catEl.value : 'all';
    const cutoff = getActivityDateCutoff();
    const all = cachedActivityLog || [];
    const list = all.filter(entry => {
        if (cutoff !== null) {
            const ts = entry.createdAt ? new Date(entry.createdAt).getTime() : 0;
            if (!ts || ts < cutoff) return false;
        }
        if (cat !== 'all' && getActivityCategory(entry.action) !== cat) return false;
        if (!q) return true;
        return String(entry.actor || '').toLowerCase().includes(q)
            || String(entry.action || '').toLowerCase().includes(q)
            || String(entry.details || '').toLowerCase().includes(q);
    });
    if (list.length === 0) {
        const filtered = q || cutoff !== null || cat !== 'all';
        tbody.innerHTML = '<tr><td colspan="4" class="cell-empty">' +
            (filtered ? 'No activity matches these filters' : 'No activity recorded yet') +
            '</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(entry => {
        const dt = entry.createdAt ? formatRequestTime(entry.createdAt) : '-';
        const who = entry.actor || 'system';
        let roleTag = '';
        if (entry.role === 'guest') roleTag = ' <span class="guest-tag">guest</span>';
        else if (entry.role === 'admin') roleTag = ' <span class="admin-tag">admin</span>';
        return `
            <tr>
                <td class="cell-date">${escapeHtml(dt)}</td>
                <td><span class="cell-mono">${escapeHtml(who)}</span>${roleTag}</td>
                <td><strong>${escapeHtml(entry.action || '-')}</strong></td>
                <td>${escapeHtml(entry.details || '-')}</td>
            </tr>
        `;
    }).join('');
}

/* ============================================================================
   Returning Guest Lookup (by phone number inside Add Guest modal)
   ============================================================================ */

function checkReturningGuestByPhone() {
    const hint = document.getElementById('guestPhoneMatch');
    const phoneInput = document.getElementById('guestPhone');
    const idInput = document.getElementById('guestId');
    if (!hint || !phoneInput) return;
    // Only suggest matches when adding a new guest.
    if (idInput && idInput.value) {
        hint.style.display = 'none';
        hint.innerHTML = '';
        return;
    }
    const rawDigits = String(phoneInput.value || '').replace(/\D+/g, '');
    if (rawDigits.length < 7) {
        hint.style.display = 'none';
        hint.innerHTML = '';
        return;
    }
    const tail = rawDigits.slice(-10);
    const match = (cachedGuests || []).find(g => {
        if (!g.phone || isUndecryptableValue(g.phone)) return false;
        const gDigits = String(g.phone).replace(/\D+/g, '');
        return gDigits.length >= 7 && (gDigits === rawDigits || gDigits.slice(-10) === tail);
    });
    if (!match) {
        hint.style.display = 'none';
        hint.innerHTML = '';
        return;
    }
    const stays = (cachedBookings || []).filter(b => {
        if (b.status === 'Cancelled') return false;
        const ids = b.guestIds || (b.guestId ? [b.guestId] : []);
        return ids.includes(match.id);
    }).length;
    hint.innerHTML = `
        <span>Returning guest found: <strong>${escapeHtml(match.name || 'Guest')}</strong> (${stays} ${stays === 1 ? 'stay' : 'stays'})</span>
        <button type="button" class="btn btn-secondary btn-xs" onclick="openGuestModal('${escapeHtml(match.id)}')">Open Profile</button>
    `;
    hint.style.display = 'flex';
}

/* ============================================================================
   Visual Room Calendar / Tape Chart (14-day view)
   ============================================================================ */

let calendarStartOffset = 0; // days offset from today

function shiftCalendarDays(delta) {
    calendarStartOffset += Number(delta) || 0;
    renderCalendar();
}

function resetCalendarToday() {
    calendarStartOffset = 0;
    renderCalendar();
}

function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
}

async function openBookingForRoomAndDate(roomId, dateStr) {
    await openBookingModal();
    const checkInInput = document.getElementById('bookingCheckIn');
    const checkOutInput = document.getElementById('bookingCheckOut');
    const nextDay = addDaysToIso(dateStr, 1);
    if (checkInInput) checkInInput.value = dateStr;
    if (checkOutInput) checkOutInput.value = nextDay;
    // Reset room type filters so the clicked room is visible, then list rooms free for these dates.
    currentRoomFilter = 'all';
    document.querySelectorAll('#roomFilterChips .chip').forEach(c => c.classList.remove('active'));
    const allChip = document.querySelector('#roomFilterChips .chip');
    if (allChip) allChip.classList.add('active');
    populateRoomDropdown(roomId);
    const roomSel = document.getElementById('bookingRoom');
    if (roomSel) {
        const room = getRoomById(roomId);
        const hasConflict = roomHasBookingConflict(roomId, dateStr, nextDay, null);
        if (room && !hasConflict && !Array.from(roomSel.options).some(o => o.value === roomId)) {
            // Rooms occupied today are not in the default list; add the clicked room for these future dates.
            const opt = document.createElement('option');
            opt.value = room.id;
            opt.textContent = room.number + ' - ' + room.type + ' ' + room.bedType;
            roomSel.appendChild(opt);
        }
        if (room && !hasConflict) roomSel.value = roomId;
        updateBookingPrice();
    }
    updateBookingRoomHint();
    calculateTotal();
}

function renderCalendar() {
    if (typeof renderConflictBanners === 'function') renderConflictBanners();
    const wrap = document.getElementById('calendarGridWrap');
    const rangeLabel = document.getElementById('calendarRangeLabel');
    if (!wrap) return;

    const DAYS = 14;
    const todayStr = getToday();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() + calendarStartOffset);

    const dates = [];
    for (let i = 0; i < DAYS; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        dates.push({
            iso: toIsoDate(d),
            weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
            dayNum: d.getDate(),
            monthShort: d.toLocaleDateString('en-IN', { month: 'short' })
        });
    }

    if (rangeLabel) {
        const first = dates[0];
        const last = dates[dates.length - 1];
        rangeLabel.textContent = first.dayNum + ' ' + first.monthShort + ' – ' + last.dayNum + ' ' + last.monthShort;
    }

    const rooms = [...(cachedRooms || [])].sort((a, b) =>
        String(a.number || '').localeCompare(String(b.number || ''), undefined, { numeric: true })
    );
    if (rooms.length === 0) {
        wrap.innerHTML = '<div class="empty-state">No rooms configured.</div>';
        return;
    }

    const activeBookings = (cachedBookings || []).filter(b => b.status !== 'Cancelled' && b.roomId && b.checkIn && b.checkOut);
    const headerCells = dates.map(d => {
        const isToday = d.iso === todayStr;
        return `<th class="cal-day-head${isToday ? ' cal-today' : ''}">
            <span class="cal-wd">${escapeHtml(d.weekday)}</span>
            <span class="cal-dn">${d.dayNum}</span>
        </th>`;
    }).join('');

    const rows = rooms.map(room => {
        const roomBookings = activeBookings.filter(b => b.roomId === room.id);
        let cells = '';
        for (let i = 0; i < dates.length; i++) {
            const d = dates[i];
            const isToday = d.iso === todayStr;
            const b = roomBookings.find(bk => d.iso >= bk.checkIn && d.iso < bk.checkOut);
            if (!b) {
                cells += `<td class="cal-cell${isToday ? ' cal-today' : ''}" onclick="openBookingForRoomAndDate('${escapeHtml(room.id)}','${d.iso}')" title="Room ${escapeHtml(room.number)} · ${d.iso} — click to book"></td>`;
                continue;
            }
            // Span across consecutive days this booking occupies inside the window.
            let span = 1;
            while (i + span < dates.length && dates[i + span].iso >= b.checkIn && dates[i + span].iso < b.checkOut) {
                span += 1;
            }
            const gids = b.guestIds || (b.guestId ? [b.guestId] : []);
            const primaryGuest = gids.length ? cachedGuests.find(g => g.id === gids[0]) : null;
            const label = primaryGuest ? primaryGuest.name : (b.reference || 'Booked');
            const st = String(b.status || 'Confirmed').toLowerCase();
            const cls = st === 'checked-out' ? 'cal-bar--out' : (st === 'checked-in' ? 'cal-bar--in' : 'cal-bar--conf');
            cells += `<td class="cal-cell cal-cell--booked" colspan="${span}">
                <button type="button" class="cal-bar ${cls}" onclick="openBookingModal('${escapeHtml(b.id)}')" title="${escapeHtml(label)} · ${escapeHtml(b.checkIn)} → ${escapeHtml(b.checkOut)} (${escapeHtml(b.status || 'Confirmed')})">
                    <span class="cal-bar-label">${escapeHtml(label)}</span>
                </button>
            </td>`;
            i += span - 1;
        }
        return `<tr>
            <th class="cal-room-col">
                <span class="cal-room-num">${escapeHtml(room.number)}</span>
                <span class="cal-room-type">${escapeHtml(room.type || '')}</span>
            </th>
            ${cells}
        </tr>`;
    }).join('');

    wrap.innerHTML = `<table class="cal-table">
        <thead><tr><th class="cal-room-col cal-corner">Room</th>${headerCells}</tr></thead>
        <tbody>${rows}</tbody>
    </table>`;
}

// Re-render locale-sensitive views immediately when the user switches EN / HI.
window.onLanguageChange = function () {
    const dateEl = document.getElementById('topbarDate');
    if (dateEl) {
        const loc = (typeof I18n !== 'undefined' && I18n.getLocale) ? I18n.getLocale() : 'en-IN';
        dateEl.textContent = new Date().toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' });
    }

    const activeNav = document.querySelector('.nav-item.active');
    const activePage = activeNav ? activeNav.dataset.page : '';
    const currentEl = document.getElementById('topbarCurrent');
    if (currentEl && activePage && PAGE_LABELS[activePage]) {
        currentEl.textContent = (typeof I18n !== 'undefined' && I18n.tr) ? I18n.tr(PAGE_LABELS[activePage]) : PAGE_LABELS[activePage];
    }

    if (!authSession) return;

    if (authSession.role === 'guest') {
        if (typeof renderGuestHome === 'function') renderGuestHome();
        if (typeof renderGuestRequests === 'function') renderGuestRequests();
        return;
    }

    if (activePage === 'dashboard' && typeof renderDashboard === 'function') renderDashboard();
    if (activePage === 'bookings') {
        if (typeof renderBookings === 'function') renderBookings();
        if (typeof renderGuests === 'function') renderGuests();
    }
    if (activePage === 'calendar' && typeof renderCalendar === 'function') renderCalendar();
    if (activePage === 'requests' && typeof renderAdminRequests === 'function') renderAdminRequests();
    if (activePage === 'devices' && typeof renderDevices === 'function') renderDevices();
    if (activePage === 'activity' && typeof renderActivityLog === 'function') renderActivityLog();
    if (activePage === 'settings' && typeof renderSettings === 'function') renderSettings();

    const regOverlay = document.getElementById('dailyRegisterOverlay');
    if (regOverlay && regOverlay.classList.contains('active') && typeof renderDailyRegister === 'function') {
        renderDailyRegister();
    }
};

/* ============================================================================
   #4 Returning Guest Stay History & Quick Book Again
   ============================================================================ */

function buildGuestStayHistoryHtml(guestId) {
    const stays = (cachedBookings || [])
        .filter(b => {
            const gids = b.guestIds || (b.guestId ? [b.guestId] : []);
            return gids.includes(guestId);
        })
        .sort((a, b) => String(b.checkIn || '').localeCompare(String(a.checkIn || '')));

    const totalSpent = stays
        .filter(b => b.status !== 'Cancelled')
        .reduce((sum, b) => sum + (Number(b.totalPrice) || 0), 0);

    const rowsHtml = stays.length === 0
        ? '<div class="activity-empty">No past bookings recorded for this guest yet.</div>'
        : stays.map(b => {
            const room = getRoomById(b.roomId);
            const nights = calculateNights(b.checkIn, b.checkOut);
            const st = b.status || 'Confirmed';
            return `
                <div class="guest-history-item">
                    <div class="guest-history-meta">
                        <strong>Room ${escapeHtml(room ? room.number : '-')} &middot; ${escapeHtml(formatDisplayDate(b.checkIn))} &rarr; ${escapeHtml(formatDisplayDate(b.checkOut))}</strong>
                        <small>${escapeHtml(b.reference || '-')} &middot; ${nights} night${nights === 1 ? '' : 's'} &middot; ${escapeHtml(st)}</small>
                    </div>
                    <div class="mono"><strong>${b.totalPrice > 0 ? ('\u20B9' + Number(b.totalPrice).toLocaleString('en-IN')) : '-'}</strong></div>
                </div>`;
        }).join('');

    return `
        <div class="guest-history-section">
            <h3>Stay History</h3>
            <div class="guest-history-stats">
                <div class="guest-history-stat"><span>Total Stays</span><strong>${stays.length}</strong></div>
                <div class="guest-history-stat"><span>Total Spent</span><strong>\u20B9${totalSpent.toLocaleString('en-IN')}</strong></div>
            </div>
            <div class="guest-history-list">${rowsHtml}</div>
        </div>`;
}

async function bookAgainForGuest(guestId) {
    const guest = getGuestById(guestId);
    if (!guest) return;
    await openBookingModal();
    bookingGuestDrafts = [guestDraftFromGuest(guest)];
    const adultsInput = document.getElementById('bookingAdults');
    const childrenInput = document.getElementById('bookingChildren');
    if (adultsInput) adultsInput.value = '1';
    if (childrenInput) childrenInput.value = '0';
    renderGuestCards();
    showToast('Guest profile pre-filled — pick room & dates', 'info', 3000);
}

/* ============================================================================
   #6 Smart Conflict & Back-to-Back Turnover Warnings
   ============================================================================ */

function detectBookingConflicts() {
    const active = (cachedBookings || []).filter(b =>
        b && b.roomId && b.checkIn && b.checkOut &&
        b.status !== 'Cancelled' && b.status !== 'Checked-Out'
    );
    const byRoom = new Map();
    active.forEach(b => {
        if (!byRoom.has(b.roomId)) byRoom.set(b.roomId, []);
        byRoom.get(b.roomId).push(b);
    });

    const warnings = [];
    byRoom.forEach((list, roomId) => {
        const sorted = list.slice().sort((a, b) => String(a.checkIn).localeCompare(String(b.checkIn)));
        const room = getRoomById(roomId);
        const roomNum = room ? room.number : '?';
        for (let i = 0; i < sorted.length; i++) {
            for (let j = i + 1; j < sorted.length; j++) {
                const a = sorted[i];
                const b = sorted[j];
                if (a.checkOut > b.checkIn && b.checkOut > a.checkIn) {
                    warnings.push({
                        type: 'overlap',
                        roomNum,
                        bookingId: b.id,
                        label: `Rm ${roomNum}: overlap (${formatShortDate(b.checkIn)}–${formatShortDate(b.checkOut)})`
                    });
                } else if (a.checkOut === b.checkIn) {
                    warnings.push({
                        type: 'turnover',
                        roomNum,
                        bookingId: b.id,
                        label: `Rm ${roomNum}: same-day turnover (${formatShortDate(a.checkOut)})`
                    });
                }
            }
        }
    });
    return warnings;
}

function renderConflictBanners() {
    const warnings = detectBookingConflicts();
    const ids = ['bookingsConflictBanner', 'calendarConflictBanner'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (warnings.length === 0) {
            el.style.display = 'none';
            el.innerHTML = '';
            return;
        }
        const overlaps = warnings.filter(w => w.type === 'overlap').length;
        const title = overlaps > 0
            ? `${overlaps} double-booking overlap${overlaps === 1 ? '' : 's'} & ${warnings.length - overlaps} turnover${(warnings.length - overlaps) === 1 ? '' : 's'} detected`
            : `${warnings.length} same-day room turnover${warnings.length === 1 ? '' : 's'} to watch (check-out / check-in same day)`;
        el.innerHTML = `
            <div class="conflict-banner-title">\u26A0 ${escapeHtml(title)}</div>
            <div class="conflict-banner-list">
                ${warnings.slice(0, 8).map(w => `
                    <button type="button" class="conflict-pill${w.type === 'overlap' ? ' conflict-pill--overlap' : ''}" onclick="openBookingModal('${escapeHtml(w.bookingId)}')">
                        ${escapeHtml(w.label)}
                    </button>
                `).join('')}
            </div>`;
        el.style.display = 'block';
    });
}

/* ============================================================================
   #9 Occupancy & Revenue Visual Charts (Dashboard)
   ============================================================================ */

function renderDashboardCharts() {
    const wrap = document.getElementById('dashboardChartsWrap');
    if (!wrap) return;

    const rooms = cachedRooms || [];
    const bookings = (cachedBookings || []).filter(b => b && b.status !== 'Cancelled');
    const totalRooms = Math.max(1, rooms.length);
    const today = getToday();

    // 1. 14-day occupancy % chart (last 13 days + today)
    const occDays = [];
    for (let i = 13; i >= 0; i--) {
        const iso = addDays(today, -i);
        const occupied = bookings.filter(b => iso >= b.checkIn && iso < b.checkOut).length;
        const pct = Math.min(100, Math.round((occupied / totalRooms) * 100));
        occDays.push({ iso, label: iso.slice(8), pct, occupied });
    }
    const avgOcc = Math.round(occDays.reduce((s, d) => s + d.pct, 0) / occDays.length);

    // 2. Last 6 months revenue trend
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        const label = d.toLocaleDateString((typeof I18n !== 'undefined' && I18n.getLocale) ? I18n.getLocale() : 'en-IN', { month: 'short' });
        const rev = bookings
            .filter(b => String(b.checkIn || '').slice(0, 7) === key)
            .reduce((s, b) => s + (Number(b.totalPrice) || 0), 0);
        months.push({ key, label, rev });
    }
    const maxRev = Math.max(1, ...months.map(m => m.rev));
    const totalSixMonthRev = months.reduce((s, m) => s + m.rev, 0);

    // 3. Booking Mix (AC vs Non-AC, Walk-in vs Online)
    const acCount = bookings.filter(b => {
        const r = getRoomById(b.roomId);
        return r && r.type === 'AC';
    }).length;
    const nonAcCount = Math.max(0, bookings.length - acCount);
    const onlineCount = bookings.filter(b => b.source === 'online').length;
    const walkInCount = Math.max(0, bookings.length - onlineCount);
    const totalBk = Math.max(1, bookings.length);

    wrap.innerHTML = `
        <div class="chart-panel">
            <div class="chart-panel-title">
                <span>14-Day Occupancy</span>
                <span class="chart-panel-sub">Avg ${avgOcc}%</span>
            </div>
            <div class="mini-bars">
                ${occDays.map(d => `
                    <div class="mini-bar-col" title="${escapeHtml(formatDisplayDate(d.iso))}: ${d.occupied}/${rooms.length} rooms (${d.pct}%)">
                        <div class="mini-bar-track">
                            <div class="mini-bar-fill" style="height:${Math.max(d.pct, 3)}%"></div>
                        </div>
                        <span class="mini-bar-label">${escapeHtml(d.label)}</span>
                    </div>
                `).join('')}
            </div>
        </div>

        <div class="chart-panel">
            <div class="chart-panel-title">
                <span>6-Month Revenue</span>
                <span class="chart-panel-sub">${formatRs(totalSixMonthRev)}</span>
            </div>
            <div class="mini-bars">
                ${months.map(m => {
                    const h = m.rev > 0 ? Math.max(6, Math.round((m.rev / maxRev) * 100)) : 2;
                    return `
                        <div class="mini-bar-col" title="${escapeHtml(m.label)}: ${formatRs(m.rev)}">
                            <div class="mini-bar-track">
                                <div class="mini-bar-fill mini-bar-fill--rev" style="height:${h}%"></div>
                            </div>
                            <span class="mini-bar-label">${escapeHtml(m.label)}</span>
                        </div>`;
                }).join('')}
            </div>
        </div>

        <div class="chart-panel">
            <div class="chart-panel-title">
                <span>Booking Mix</span>
                <span class="chart-panel-sub">${bookings.length} total</span>
            </div>
            <div class="mix-bars">
                <div class="mix-row">
                    <div class="mix-row-head"><span>AC Rooms</span><strong>${Math.round((acCount / totalBk) * 100)}% (${acCount})</strong></div>
                    <div class="mix-track"><div class="mix-fill mix-fill--gold" style="width:${Math.round((acCount / totalBk) * 100)}%"></div></div>
                </div>
                <div class="mix-row">
                    <div class="mix-row-head"><span>Non-AC Rooms</span><strong>${Math.round((nonAcCount / totalBk) * 100)}% (${nonAcCount})</strong></div>
                    <div class="mix-track"><div class="mix-fill" style="width:${Math.round((nonAcCount / totalBk) * 100)}%"></div></div>
                </div>
                <div class="mix-row">
                    <div class="mix-row-head"><span>Walk-in</span><strong>${Math.round((walkInCount / totalBk) * 100)}% (${walkInCount})</strong></div>
                    <div class="mix-track"><div class="mix-fill mix-fill--terra" style="width:${Math.round((walkInCount / totalBk) * 100)}%"></div></div>
                </div>
                <div class="mix-row">
                    <div class="mix-row-head"><span>Online</span><strong>${Math.round((onlineCount / totalBk) * 100)}% (${onlineCount})</strong></div>
                    <div class="mix-track"><div class="mix-fill mix-fill--green" style="width:${Math.round((onlineCount / totalBk) * 100)}%"></div></div>
                </div>
            </div>
        </div>
    `;
}

/* ============================================================================
   #10 Quick Copy Helper (Guest Portal Hotel Info & Wi-Fi Card)
   ============================================================================ */

function copyQuickText(text, successMsg) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(String(text))
            .then(() => showToast(successMsg || 'Copied!'))
            .catch(() => showToast(successMsg || 'Copied!'));
    } else {
        showToast(successMsg || 'Copied!');
    }
}
