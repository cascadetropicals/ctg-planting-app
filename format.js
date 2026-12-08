// Dates are ISO strings 'YYYY-MM-DD' everywhere inside the app (compare as strings).
const pad = n => String(n).padStart(2, '0');
export const isoDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
// Every record, "today" and week number uses Pacific time (America/Los_Angeles), whatever the device clock or time zone says.
const PT_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const ptParts = (ms = Date.now()) => { const o = {}; for (const p of PT_FMT.formatToParts(new Date(ms))) o[p.type] = p.value; return o; };
export const ptDay = ms => { const p = ptParts(ms); return p.year + '-' + p.month + '-' + p.day; };
export const ptHM = ms => { const p = ptParts(ms); return Number(p.hour) + ':' + p.minute; };
export const todayISO = () => ptDay();
export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + n));
}
// ISO-8601 week number (same as AppSheet ISOWEEKNUM)
export function isoWeek(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt - y0) / 86400000 + 1) / 7);
}
export const fmtDate = iso => {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? Number(m[2]) + '/' + Number(m[3]) + '/' + m[1] : String(iso);
};
export const fmtDateTime = s => {
  if (!s) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s);
  return m ? Number(m[2]) + '/' + Number(m[3]) + '/' + m[1] + ' ' + m[4] + ':' + m[5] : String(s);
};
// numbers: #,###  (thousands separator, no decimals unless the value has them)
export function fmtNum(v) {
  if (v === '' || v == null || isNaN(Number(v))) return v == null ? '' : String(v);
  const n = Number(v);
  const dec = Math.abs(n % 1) > 1e-9 ? 2 : 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: dec });
}
export const nowStamp = () => { const p = ptParts(); return p.year + p.month + p.day + p.hour + p.minute + p.second; };
export const nowISO = () => { const p = ptParts(); return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute + ':' + p.second; };
export const norm = s => String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// AppSheet WEEKNUM(): Sunday start, week 1 contains Jan 1 (used by the "Planting Incoming URC/TC | wk N" header)
export function usWeek(iso) {
  const p = String(iso).slice(0, 10).split('-').map(Number), d = Date.UTC(p[0], p[1] - 1, p[2]), j1 = new Date(Date.UTC(p[0], 0, 1));
  return Math.floor(((d - j1.getTime()) / 86400000 + j1.getUTCDay()) / 7) + 1;
}
