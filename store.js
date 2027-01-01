// State, lookups, derived fields, optimistic updates, persisted op queue, polling.
import { CONFIG } from './config.js';
import * as api from './api.js';
import { norm, uid, todayISO, isoWeek } from './format.js';

const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };

export const S = {
  user: LS.get('ctg_user', null), tablet: LS.get('ctg_tablet', ''), tables: {}, L: emptyL(), seq: 0, queue: LS.get('ctg_q', []), status: 'saved', loaded: false,
  prefs: LS.get('ctg_prefs', { chips: {}, urc: [] }), sent: LS.get('ctg_sent', {}), lastErr: ''
};
function emptyL() { return { urcPlant: {}, urcFirst: '', byItem: new Map(), dd: { byDesc: new Map(), byPlant: new Map(), list: [] }, grow: new Map(), growFin: new Map(), ddSize: {}, ddPlant: {}, stock: {}, inv: new Map(), lists: {}, weeks: {}, prio: new Map(), price: new Map(), urc: {} }; }

const subs = new Set();
export const subscribe = f => (subs.add(f), () => subs.delete(f));
const emit = what => { doneMap = null; subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } }); };
// pots or plugs already planted from URC for a line: the planted Incoming lines with the same Forecast #
let doneMap = null;
export function urcDone(r) {
  if (r['From Contain'] !== 'Cutting') return 0;
  if (!doneMap) { doneMap = new Map(); for (const x of S.tables.incoming || []) { const k = String(x['Forecast #'] || '').trim(), q = Number(x['Qty planted']) || 0; if (x['Planted on App'] && q > 0 && /^\d{6,}$/.test(k)) doneMap.set(k, (doneMap.get(k) || 0) + q); } }
  return doneMap.get(String(r['Forecast #'] || '').trim()) || 0;
}
const setStatus = (s, err) => { if (S.status !== s || err) { S.status = s; S.lastErr = err || ''; emit('status'); } };
const saveQ = () => LS.set('ctg_q', S.queue);

// ---------- derived ----------
// AppSheet pink rule "expensive": CT Price of "Genus Variety - Size" above 10 (2in), 20 (4in), 30 (6in)
const EXP_LIMIT = { '2in': 10, '4in': 20, '6in': 30 };
const EXP_KEYS = { incoming: ['Size', 'ToContain'], finPlant: ['Size'], flagFin: ['Size'], plugPlant: ['ToContain'], flagPlug: ['ToContain'] };
function expensive(L, table, r) {
  for (const k of EXP_KEYS[table] || []) {
    const lim = EXP_LIMIT[norm(r[k])]; if (!lim) continue;
    const p = L.price.get(norm((r.Genus || '') + ' ' + (r.Variety || '') + ' - ' + r[k]));
    if (p > lim) return true;
  }
  return false;
}
function derive(table, r) {
  const L = S.L;
  r._exp = expensive(L, table, r);
  if (table === 'incoming') {
    const loc = String(r.Location || '');
    r.Loc = /^cont/i.test(loc) ? 'Cont' : loc.split('-')[0];
    const d = L.dd.byPlant.get(norm(r['Plant #']));
    const pu = L.prio.get(norm(r['Plant #'])) || (d && d.u) || '';
    r['URC Priority'] = pu ? Number(pu) || pu : '';
    r._prio = Number(r['URC Priority']) || 999;
    r._video = d && d.v ? String(d.v).replace(/\/view(\?.*)?$/, '/preview') : '';
  }
  // own cuttings planned while URCs are on order: text from the tab 'URC vs Cuttings by month', matched by Forecast #
  if (table === 'flagPlug' || table === 'flagFin') r._urc = r['From Contain'] === 'Cutting' ? (L.urc[String(r['Forecast #'] || '').trim()] || '') : '';
  // the same on the planting lists. A line that is no longer in the plan tabs is matched by plant number and month instead.
  if (table === 'plugPlant' || table === 'finPlant') {
    const it = table === 'finPlant' ? L.byItem.get(norm(r['Item #'])) : null;
    r._urc = r['From Contain'] === 'Cutting' ? (L.urc[String(r['Forecast #'] || '').trim()] || urcFor(L, r['Plant #'] || (it && it.p), r['Plant Date'])) : '';
  }
  if (table === 'flagPlug') r['Qty not incoming'] = Number(r.Goal || 0) - Number(r['Inputs on Order'] || 0);
  if (table === 'finPlant') {
    r.HB = /hb/i.test(r.Variety || '') ? 'HB' : '';
    const q = L.inv.get(norm(r['Item Code']));
    r._labelQty = q == null ? 0 : q;
    r['Labels inventory qty'] = r._labelQty;
  }
  if (table === 'plugPlant') {
    const d = L.dd.byPlant.get(norm(r['Plant #']));
    r._video = d && d.v ? String(d.v).replace(/\/view(\?.*)?$/, '/preview') : '';
  }
  return r;
}
// warning text for a plant number and plant date; a date before the first month of the table (late line) counts as that first month
export function urcFor(L, plant, date) {
  const p = String(plant || '').trim(), m = String(date || '').slice(0, 7), first = L.urcFirst.slice(0, 7); if (!p || !first || !/^\d{4}-\d\d$/.test(m)) return '';
  return L.urcPlant[(m < first ? first : m) + '|' + p] || '';
}
function buildLookups(raw) {
  const L = emptyL(); raw = raw || {};
  for (const d of raw.dd || []) {
    L.dd.list.push(d);
    if (d.d) L.dd.byDesc.set(norm(d.d), d);
    if (d.i && d.p && !L.byItem.has(norm(d.i))) L.byItem.set(norm(d.i), d);
    if (d.p && !L.dd.byPlant.has(norm(d.p))) L.dd.byPlant.set(norm(d.p), d);
    if (d.d && d.k != null && d.k !== '' && !L.price.has(norm(d.d))) { const pr = parseFloat(String(d.k).replace(/[^0-9.\-]/g, '')); if (!isNaN(pr)) L.price.set(norm(d.d), pr); }
    if (d.p && d.u && !L.prio.has(norm(d.p))) L.prio.set(norm(d.p), d.u); // AppSheet: ANY non-blank URC Priority of the plant (not just the first row)
  }
  for (const [p, u] of Object.entries(raw.prio || {})) if (u !== '') L.prio.set(norm(p), u); // URC priority straight from the CG DATABASE plant list (wins over the Forms DD copy)
  for (const g of raw.grow || []) L.grow.set(norm(g.p), { winter: Number(g.w) || 0, summer: Number(g.s) || 0 });
  for (const g of raw.growFin || []) L.growFin.set(norm(g.p), { winter: Number(g.w) || 0, summer: Number(g.s) || 0 });
  L.ddSize = raw.ddSize || {}; L.ddPlant = raw.ddPlant || {}; L.stock = raw.stock || {};
  for (const i of raw.inv || []) L.inv.set(norm(i.code), Number(i.qty) || 0);
  L.urc = raw.urcWarn || {}; L.urcPlant = raw.urcPlant || {}; L.urcFirst = Object.keys(L.urcPlant).sort()[0] || '';
  L.lists = raw.lists || {}; L.weeks = raw.weeks || {};
  return L;
}
export const plantOptions = src => {
  const seen = new Set(), out = [];
  for (const d of S.L.dd.list) {
    const isItem = / - [^-]+$/.test(d.d || '');
    if ((src === 'item') !== isItem || !d.d || seen.has(d.d)) continue;
    seen.add(d.d); out.push(d.d);
  }
  return out.sort();
};

// ---------- loading ----------
function ingest(res) {
  S.L = buildLookups(res.lookups);
  const t = {};
  for (const [id, rows] of Object.entries(res.tables || {})) t[id] = rows.map(r => derive(id, r));
  S.tables = t; S.seq = res.seq || 0; S.loaded = true;
  if (res.labelSent) { for (const [k, v] of Object.entries(res.labelSent)) { const o = S.sent[k]; if (!o || (typeof o === 'number' ? o : o.t) < v.t) S.sent[k] = v; } LS.set('ctg_sent', S.sent); }
  overlayQueue();
}
// re-apply not-yet-saved local edits on top of fresh server data
function overlayQueue() {
  for (const op of S.queue) if (op.type === 'set' || op.type === 'flag') applyLocal(op, true);
}
// Edits made on this device today are also remembered here, so a saved morning copy never shows an already-planted item as open again after a reload.
const DONE_KEY = 'ctg_applied';
function rememberApplied(op) {
  if (op.type !== 'set' && op.type !== 'flag') return;
  let d = LS.get(DONE_KEY); if (!d || d.day !== pacificDay()) d = { day: pacificDay(), ops: [] };
  d.ops.push({ type: op.type, table: op.table, key: op.key, patch: op.patch }); LS.set(DONE_KEY, d);
}
function overlayApplied() {
  const d = LS.get(DONE_KEY); if (!d || d.day !== pacificDay()) return;
  for (const op of d.ops) applyLocal(op, true);
}
function applyLocal(op, quiet) {
  const rows = S.tables[op.table]; const r = rows && rows.find(x => x._k === op.key);
  if (!r) return;
  if (op.type === 'set') Object.assign(r, op.patch);
  if (op.type === 'flag') { r.Flagged = true; r['Flagged on App'] = true; }
  derive(op.table, r);
}
// Data is loaded from the server ONCE per Pacific day (first open of the day) and kept on the device (IndexedDB), so reopening the app is instant.
// It reloads when someone taps Refresh, a save is refused, or the server says ANOTHER device saved something (own saves never trigger a reload).
const IDB = {
  open() { return new Promise((ok, no) => { try { const r = indexedDB.open('ctg_planting', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } }); },
  async get(k) { const db = await IDB.open(); return new Promise((ok, no) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); },
  async set(k, v) { const db = await IDB.open(); return new Promise((ok, no) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); }); }
};
export async function loadAll() {
  const res = await api.call('load', {}, S.user && S.user.token);
  if (res.error) throw new Error(res.error);
  ingest(res); S.loadedAt = Date.now(); LS.set(DONE_KEY, null); emit('data'); syncEmpieza();
  if (!api.isDemo()) IDB.set('data', { day: pacificDay(), at: S.loadedAt, res }).catch(() => {});
}
// Opening the app: today's saved copy if there is one (no waiting), otherwise one load from the server.
export async function loadStart() {
  if (!api.isDemo()) {
    try {
      const c = await IDB.get('data');
      if (c && c.day === pacificDay() && c.res && c.res.tables) { ingest(c.res); overlayApplied(); { const m = LS.get('ctg_seqmine'); if (m && m.day === pacificDay() && m.seq > S.seq) S.seq = m.seq; } S.loadedAt = c.at; emit('data'); syncEmpieza(); return; }
    } catch (e) { /* no saved copy: load from the server */ }
  }
  return loadAll();
}
// Empieza status follows the sheets: a deleted Empieza row clears the "✓ time" on this device too
export async function syncEmpieza() {
  try {
    if (!S.user || S.queue.some(o => o.type === 'add' && o.values && String(o.values['Choose Plant']).toLowerCase() === 'empieza')) return;
    const r = await api.call('empieza', {}, S.user.token); if (!r || r.error) return;
    let m = {}; try { m = JSON.parse(localStorage.getItem('ctg_empieza') || '{}'); } catch (e) { m = {}; }
    const nm = String(S.user.name || '').trim().toLowerCase();
    for (const kind of ['plug', 'fin']) { const ms = (r[kind] || {})[nm], key = (S.user.name || '') + '|' + kind; if (ms) m[key] = ms; else delete m[key]; }
    localStorage.setItem('ctg_empieza', JSON.stringify(m)); emit('data');
  } catch (e) { /* offline: keep the device memory */ }
}

// ---------- auth ----------
export const pacificDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
export async function login(name, idToken) {
  const res = await api.call('login', { name, idToken });
  if (res.error) throw new Error(res.error);
  S.user = { name: res.name, token: res.token, email: res.email || '', day: pacificDay() }; LS.set('ctg_user', S.user);
  return S.user;
}
export const setTablet = e => { S.tablet = e; LS.set('ctg_tablet', e); emit('data'); };
// ---------- current users (duplicate login check) ----------
const DEV = (() => { let d = LS.get('ctg_dev', ''); if (!d) { d = uid(); LS.set('ctg_dev', d); } return d; })();
S.pres = { users: [] };
export async function presence(mode) {
  if (!S.user || api.isDemo()) return S.pres;
  try {
    const r = await api.call('presence', { dev: DEV, mode: mode || 'ping', email: S.user.email || S.tablet || '' }, S.user.token);
    if (r && r.users) { S.pres = r; emit('data'); }
  } catch (e) { if (e.auth) throw e; }
  return S.pres;
}

// ---------- sessions + new-day sign-out ----------
// Every app open / sign-in is logged in the Sessions tab (device, name, time) so the "Devices and names" report can show who used which device.
let SID = '';
// Device kind from the browser (no personal data): iPhone, iPad, Android phone/tablet, Mac, Windows, Other.
export function devType() {
  const ua = navigator.userAgent || '', touch = (navigator.maxTouchPoints || 0) > 1;
  if (/iPhone|iPod/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return 'iPad';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'Other';
}
export async function sessionStart(event) {
  if (!S.user || api.isDemo()) return;
  SID = uid(); const sid = SID, user = S.user;
  for (let i = 0; i < 4; i++) { // offline at open: try again a few times, the same id never makes two rows
    try { await api.call('session', { dev: DEV, sid, ver: CONFIG.VERSION, dt: devType(), event: event || 'open' }, user.token); return; }
    catch (e) { if (e.auth || S.user !== user) return; await new Promise(r => setTimeout(r, 30000)); }
  }
}
// Signed in on an earlier day (Pacific) = sign in again, so tomorrow's first person cannot continue as yesterday's.
export function dayExpired() {
  if (!S.user) return false;
  if (!S.user.day) { S.user.day = pacificDay(); LS.set('ctg_user', S.user); return false; } // sessions from before this rule start today
  return S.user.day !== pacificDay();
}
export const myDup = () => (S.pres.users || []).find(u => u.me && u.dup);
export function logout() {
  if (S.user && !api.isDemo()) { api.call('presence', { dev: DEV, mode: 'out' }, S.user.token).catch(() => {}); } S.user = null; LS.set('ctg_user', null); S.tables = {}; S.loaded = false; stop(); emit('auth'); }

// ---------- edits ----------
function enqueue(op) {
  op.id = uid(); op.t = Date.now();
  if (op.type === 'set') { // coalesce per row
    const prev = S.queue.find(o => o.type === 'set' && o.table === op.table && o.key === op.key && !o.sending);
    if (prev) { Object.assign(prev.patch, op.patch); saveQ(); applyLocal(op); rememberApplied(op); emit('data'); kick(); return; }
  }
  S.queue.push(op); saveQ(); applyLocal(op); rememberApplied(op); emit('data'); setStatus('saving'); kick();
}
export const setFields = (table, row, patch) => enqueue({ type: 'set', table, key: row._k, patch, ident: ident(table, row) });
export const flagRow = (table, row) => enqueue({ type: 'flag', table, key: row._k, ident: ident(table, row) });
export function addRecord(target, values, sentKey, landing) {
  enqueue({ type: 'add', target, values, landing, by: S.user && S.user.name, email: S.tablet || '', sk: sentKey || undefined });
  if (sentKey) { S.sent[sentKey] = { t: Date.now(), by: (S.user && S.user.name) || '' }; LS.set('ctg_sent', S.sent); emit('data'); }
}
export const ident = (table, r) => table === 'incoming' ? { ID: r.ID } : { Genus: r.Genus, Variety: r.Variety, Size: r.Size, 'Forecast #': r['Forecast #'] };
export const setPref = (k, v) => { S.prefs[k] = v; LS.set('ctg_prefs', S.prefs); emit('data'); };
export const chipOn = (g, n) => !!(S.prefs.chips[g] && S.prefs.chips[g][n]);
export function toggleChip(g, n) { const c = S.prefs.chips[g] = S.prefs.chips[g] || {}; c[n] = !c[n]; setPref('chips', S.prefs.chips); }

// ---------- queue flush ----------
let flushing = false, backoff = 0, timer = null, pollT = null, fullT = null;
export function kick() { if (flushing) return; clearTimeout(timer); timer = setTimeout(flush, backoff); }
async function flush() {
  if (flushing || !S.queue.length || !S.user) { if (!S.queue.length) setStatus(navigator.onLine === false ? 'offline' : 'saved'); return; }
  flushing = true; setStatus('saving');
  const batch = S.queue.slice(0, 20); batch.forEach(o => o.sending = true);
  try {
    const res = await api.call('save', { ops: batch.map(({ sending, t, ...o }) => o) }, S.user.token);
    if (res.error) throw new Error(res.error);
    const bad = [];
    for (const r of res.results || []) if (!r.ok) bad.push(r);
    // Our own save moves the server counter by 1: when nobody else saved in between, remember it so our own edits never trigger a reload.
    if (typeof res.seq === 'number' && res.seq === S.seq + 1) { S.seq = res.seq; LS.set('ctg_seqmine', { day: pacificDay(), seq: S.seq }); }
    const done = new Set(batch.map(o => o.id));
    S.queue = S.queue.filter(o => !done.has(o.id)); saveQ(); backoff = 0;
    if (bad.length) { setStatus('err', bad[0].err || 'Some changes were not saved'); await loadAll().catch(() => {}); }
    else setStatus('saved');
  } catch (e) {
    batch.forEach(o => delete o.sending);
    if (e.auth) { logout(); flushing = false; return; }
    backoff = Math.min(backoff ? backoff * 2 : 2000, 60000); setStatus(e.net ? 'offline' : 'err', e.message);
  }
  flushing = false;
  if (S.queue.length) kick(); else if (S.status === 'saving') setStatus('saved');
}

// ---------- polling ----------
// The server keeps its copy of the sheets fresh without any timer: when a ping says that copy is older than 4 minutes, one open app asks the server to refresh it
// in the background (errors ignored, nothing shown), so nobody has to wait for a rebuild. The server refuses to store anything older than the latest save.
let warming = false;
function warmIfOld(r) {
  if (warming || api.isDemo() || !r || typeof r.warmAge !== 'number' || r.warmAge < 240000) return;
  warming = true; api.call('warm', {}, S.user.token).catch(() => {}).finally(() => { warming = false; });
}
async function poll() {
  if (document.hidden || flushing || S.queue.length) return;
  try {
    const r = await api.call('ping', {}, S.user.token);
    warmIfOld(r);
    // Someone else saved (the server's change counter moved on past what this device knows): load the fresh data, so a plant done on another device shows here.
    if (r && typeof r.seq === 'number' && S.loaded && r.seq !== S.seq && !flushing && !S.queue.length) { await loadAll(); setStatus('saved'); }
    await presence('ping');
    if (S.status === 'offline') setStatus('saved');
  } catch (e) { if (e.auth) logout(); else setStatus('offline'); }
}
export function start() {
  stop();
  pollT = setInterval(poll, CONFIG.POLL_SECONDS * 1000);
  document.addEventListener('visibilitychange', onVis); addEventListener('online', onOnline); addEventListener('offline', () => setStatus('offline'));
  kick();
}
const onVis = () => { if (!document.hidden && S.user) { poll(); kick(); syncEmpieza(); } };
const onOnline = () => { backoff = 0; kick(); poll(); };
export function stop() { clearInterval(pollT); clearInterval(fullT); }
export const refreshNow = async () => { try { await flush(); await loadAll(); setStatus('saved'); } catch (e) { setStatus(e.net ? 'offline' : 'err', e.message); } };

export const context = () => {
  const today = todayISO();
  const conf = new Set((S.tables.vendors || []).filter(v => v.VendorConfirmed).map(v => norm(v['Vendor Name'])));
  const wkAgo = new Date(today + 'T12:00:00Z'); wkAgo.setUTCDate(wkAgo.getUTCDate() - 7);
  return { today, week: isoWeek(today), prevWeek: isoWeek(wkAgo.toISOString().slice(0, 10)), confirmed: conf, on: chipOn, urcVendors: (S.prefs.urc || []).slice(0, 1) };
};
