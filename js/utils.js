function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 11);
}

// Parse YYYY-MM-DD as a LOCAL calendar date (never UTC midnight).
function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const parsed = new Date(dateStr);
    return isNaN(parsed.getTime()) ? null : parsed;
}

function formatLocalISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
}

function formatDate(dateStr) {
    const d = parseLocalDate(dateStr);
    return d ? formatLocalISO(d) : '-';
}

function formatDisplayDate(dateStr) {
    const d = parseLocalDate(dateStr);
    if (!d) return '-';
    const loc = (typeof I18n !== 'undefined' && I18n.getLocale) ? I18n.getLocale() : 'en-IN';
    return d.toLocaleDateString(loc, { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatShortDate(dateStr) {
    const d = parseLocalDate(dateStr);
    if (!d) return '-';
    const loc = (typeof I18n !== 'undefined' && I18n.getLocale) ? I18n.getLocale() : 'en-IN';
    return d.toLocaleDateString(loc, { day: 'numeric', month: 'short' });
}

function getToday() {
    return formatLocalISO(new Date());
}

function addDays(dateStr, days) {
    const d = parseLocalDate(dateStr) || new Date();
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
    return formatLocalISO(next);
}

function isDateInRange(date, start, end) {
    return date >= start && date <= end;
}

function calculateNights(checkIn, checkOut) {
    const start = parseLocalDate(checkIn);
    const end = parseLocalDate(checkOut);
    if (!start || !end) return 0;
    const diff = end.getTime() - start.getTime();
    return Math.round(diff / (1000 * 60 * 60 * 24));
}

function formatCurrency(amount) {
    if (!amount || amount === 0) return (typeof I18n !== 'undefined' && I18n.tr) ? I18n.tr('Open') : 'Open';
    return '\u20B9' + Number(amount).toLocaleString('en-IN');
}

function escapeHtml(text) {
    if (text === null || text === undefined || text === '') return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

function formatTime12(time24) {
    if (!time24 || !String(time24).includes(':')) return '';
    const [h, m] = String(time24).split(':');
    const hour = parseInt(h, 10);
    if (isNaN(hour)) return '';
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 || 12;
    return h12 + ':' + m + ' ' + ampm;
}

// Escape a value for CSV and neutralize formula injection (=, +, -, @, tab, CR).
function csvEscape(val) {
    let s = (val === null || val === undefined) ? '' : String(val);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
}
