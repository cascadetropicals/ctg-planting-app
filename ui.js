// Rendering: tabs, list (windowed), detail pane, form sheet, menu.
import * as api from './api.js';
import { WHATS_NEW, newsSeen, newsCount, newsRead } from './whatsnew.js';
import { S, subscribe, context, setFields, flagRow, addRecord, ident, chipOn, toggleChip, setPref, plantOptions, logout, refreshNow, setTablet, presence, myDup, urcFor, urcDone } from './store.js';
import { VIEWS, BAR, MORE, VBAR, viewById, CHIPS, isPlugSize, reasonKey, recentTs, labelsOver } from './views.js';
import { FORMS, PREFILL, FORM_DEFAULTS, readyDate } from './forms.js';
import { fmtDate, fmtDateTime, fmtNum, norm, esc, nowStamp, usWeek, todayISO, addDays, ptDay, ptHM } from './format.js';
import { CONFIG } from './config.js';
import { initFeedback, startPick, isPicking } from './feedback.js';
import { t, getLang, setLang, tItems, tSignedIn, tLoaded, tGoogle, tNotPlanting, isDelay, tTablet, tUrc, tUrcDone, tTitle, tAgain, tSaved, tLabelAgain } from './i18n.js';

const $ = s => document.querySelector(s);
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = t(v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : (k === 'aria-label' || k === 'title' || k === 'placeholder' ? t(v) : v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(typeof c === 'string' ? t(c) : c));
  return e;
}
const NOFMT = new Set(['Forecast #', 'Plant Week', 'Ready Week', 'Incoming Week', 'Item #', 'Item Code', 'ID', 'Plant #', 'QCell', 'Size']);
export function show(col, v) {
  if (v === true) return 'Yes'; if (v === false) return 'No';
  if (v === '' || v == null) return '';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(v)) return fmtDateTime(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return fmtDate(v);
  if (!NOFMT.has(col) && v !== '' && !isNaN(Number(v)) && String(v).trim() !== '') return fmtNum(v);
  return String(v);
}

// ---------------- state ----------------
const U = { view: 'planIncoming', sel: null, q: '', limit: 60, rows: [], counts: {} };
try { const v = localStorage.getItem('ctg_view'); if (v && viewById(v)) U.view = v; } catch (e) { /* ignore */ }
const view = () => viewById(U.view);
const wide = () => matchMedia('(min-width:900px)').matches;

function compute(v) {
  const C = context();
  if (v.kind === 'vendors') return (S.tables.vendors || []).slice().sort((a, b) => String(a['Vendor Name']).localeCompare(String(b['Vendor Name'])));
  if (!v.table) return [];
  let rows = (S.tables[v.table] || []).filter(r => v.slice(r, C));
  const q = norm(U.q);
  if (q) rows = rows.filter(r => norm([r.Genus, r.Variety, r.Vendor, r.Size, r.Location, r['Forecast #'], r['Plant Date'], r['Plug Location']].join(' ')).includes(q));
  return rows.sort(v.sort).sort((a, b) => groupRank(v, a) - groupRank(v, b)); // stable: this week first, then last week, then older
}
// the number on these tabs counts only what is not planted yet (planted rows stay in the list, at the bottom)
const UNPLANTED_COUNT = new Set(['planIncoming', 'planPlugs', 'planFinished', 'plant2in']);
function computeCounts() {
  const C = context(), c = {}, over = {};
  for (const v of VIEWS) {
    if (v.kind === 'vendors') c[v.id] = (S.tables.vendors || []).length;
    else if (v.table) { let n = 0; for (const r of S.tables[v.table] || []) {
      if (!v.slice(r, C)) continue;
      if (!UNPLANTED_COUNT.has(v.id) || !r['Planted on App']) n++;
    } c[v.id] = n; }
  }
  { let n = 0; for (const r of S.tables.finPlant || []) if (labelsOver(r, C)) n++; if (n) over.addLabels = n; }
  U.counts = c; U.over = over;
}

// ---------------- tabs ----------------
const TAB_UI = {
  planIncoming: ['Incoming', '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'],
  planPlugs: ['Plugs', '<path d="M12 21v-8"/><path d="M12 13c-4 0-6-2-6-6 4 0 6 2 6 6z"/><path d="M12 15c0-3 2-5 6-5 0 4-2 5-6 5z"/>'],
  planFinished: ['Finished', '<path d="M6 11h12l-1.5 9h-9z"/><path d="M12 11V5"/><path d="M12 8c-3 0-4-2-4-4 3 0 4 1 4 4zM12 8c0-2 1-3 4-3 0 2-1 3-4 3z"/>'],
  plant2in: ['2in', '<path d="M7 12h10l-1 7H8z"/><path d="M12 12V7"/><path d="M12 9c-2 0-3-1-3-3 2 0 3 1 3 3z"/>'],
  urcPrio: ['URC Priority', '<path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8z"/>'],
  incVendors: ['Incoming URC/TC', '<path d="M3 12l5 5L21 6"/>'],
  addLabels: ['Labels', '<path d="M3 12l9-9h8v8l-9 9z"/><circle cx="16" cy="8" r="1.4"/>'],
  flagPlugs: ['Flagging Plugs', '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>'],
  flagFinished: ['Flagging Finished', '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>'],
  incAudit: ['Incoming Audit', '<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="2"/>'],
  plugsAudit: ['Plugs Audit', '<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="2"/>'],
  finAudit: ['Finished Audit', '<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="2"/>'],
  flagUrc: ['Flagging URC Plugs', '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>'],
  finAddition: ['Addition', '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>']
};
const MORE_IDS = () => MORE.flatMap(g => g.ids).filter(id => viewById(id));
const tabOf = id => MORE_IDS().includes(id) ? 'more' : id;
// one bottom-bar button (also used inside the More pop-up so both look exactly the same)
function tabBtn(id, name, label, svg, count, selected, on, over) {
  const ico = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ico.setAttribute('viewBox', '0 0 24 24'); ico.setAttribute('aria-hidden', 'true'); ico.innerHTML = svg;
  return h('button', { class: 'tab', role: 'tab', 'aria-selected': selected, 'aria-label': name, title: name, 'data-id': id, onclick: on },
    ico, h('span', { class: 'lb', text: label }), count != null ? h('span', { class: 'n', text: fmtNum(count) }) : null,
    over ? h('span', { class: 'n over', text: fmtNum(over), title: t('Planted 21+ days ago, label not added yet') }) : null);
}
function renderTabs() {
  closeMore();
  const nav = $('#tabs'); nav.textContent = '';
  const cur = wide() ? U.view : tabOf(U.view);
  // Desktop / wide screens: every tab sits in the bottom bar, no "More". Phones keep the More pop-up.
  (wide() ? [...BAR, ...MORE_IDS()] : BAR).map(viewById).filter(Boolean).forEach(v => {
    const ui = TAB_UI[v.id] || [v.name, '<circle cx="12" cy="12" r="8"/>'];
    nav.append(tabBtn(v.id, v.name, ui[0], ui[1], U.counts[v.id], v.id === cur, () => go(v.id)));
  });
  const mids = wide() ? [] : MORE_IDS();
  if (mids.length) { const total = mids.reduce((a, id) => a + (U.counts[id] || 0), 0);
    nav.append(tabBtn('more', t('More'), t('More'), '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>', null, cur === 'more', toggleMore));
  }
}
// "More": the other views pop up in a vertical stack right above the More tab, same look as the bottom tabs
function closeMore() { const m = document.getElementById('moremenu'); if (m) m.remove(); document.removeEventListener('pointerdown', moreAway, true); document.removeEventListener('keydown', moreKey, true); const b = document.querySelector('.tab[data-id=more]'); if (b) b.removeAttribute('aria-expanded'); }
const moreAway = e => { if (!e.target.closest('#moremenu') && !e.target.closest('.tab[data-id=more]')) closeMore(); };
const moreKey = e => { if (e.key === 'Escape') closeMore(); };
function toggleMore() {
  if (document.getElementById('moremenu')) { closeMore(); return; }
  const btn = document.querySelector('.tab[data-id=more]'); if (!btn) return;
  const r = btn.getBoundingClientRect(), menu = h('div', { class: 'moremenu', id: 'moremenu', role: 'menu' });
  MORE_IDS().slice().reverse().forEach(id => { const v = viewById(id), ui = TAB_UI[id] || [v.name, '<circle cx="12" cy="12" r="8"/>'];
    menu.append(tabBtn(id, v.name, v.name, ui[1], U.counts[id], U.view === id, () => { closeMore(); go(id); }, (U.over || {})[id])); });
  menu.style.left = r.left + 'px'; menu.style.width = r.width + 'px'; menu.style.bottom = (innerHeight - r.top) + 'px';
  document.body.append(menu); btn.setAttribute('aria-expanded', 'true');
  document.addEventListener('pointerdown', moreAway, true); document.addEventListener('keydown', moreKey, true);
}
function go(id) {
  U.view = id; U.sel = null; U.q = ''; U.limit = 60; $('#search').value = ''; $('#clearSearch').hidden = true;
  try { localStorage.setItem('ctg_view', id); } catch (e) { /* ignore */ }
  $('#app').classList.remove('phone-detail'); renderAll();
  $('#list').scrollTop = 0;
}

// ---------------- list ----------------
function renderChips() {
  const el = $('#chips'), v = view(); el.textContent = '';
  if (v.chips) {
    for (const n of CHIPS[v.chips]) { const ov = (v.id === 'addLabels' && n === '25+ days') ? (U.over || {}).addLabels : 0;
      el.append(h('button', { class: 'chip', type: 'button', 'aria-pressed': chipOn(v.chips, n), onclick: () => { toggleChip(v.chips, n); U.limit = 60; renderList(); renderChips(); } }, n, ov ? h('span', { class: 'cn over', text: fmtNum(ov), title: t('Planted 25+ days ago, label not added yet') }) : null)); }
  } else if (v.vendorPicker) {
    const names = [...new Set((S.tables.vendors || []).map(x => x['Vendor Name']))].sort();
    // like AppSheet: one dropdown, one vendor at a time
    const cur = S.prefs.urc[0] || '';
    const sel = h('select', { class: 'vsel', 'aria-label': t('Select incoming vendor'), onchange: e => { setPref('urc', e.target.value ? [e.target.value] : []); renderAll(); } },
      h('option', { value: '', text: t('Select incoming vendor') }), ...names.map(n => h('option', { value: n, text: n })));
    sel.value = names.includes(cur) ? cur : '';
    el.append(sel);
  }
  el.hidden = !el.childElementCount;
}
const lastWeekISO = () => addDays(todayISO(), -7);
// the reason a flagging line is not planted ('' on all other lists)
const notPlantedWhy = (v, r) => v.table === 'flagFin' || v.table === 'flagPlug' ? String(r['Reason why not checked'] || '').trim() : '';
// labels of a line: the SAME ones in the list and in the detail view, so add new labels only here
function rowTags(v, r) {
  const tags = [];
  if (v.id === 'planIncoming' && !r['Planted on App'] && r['Incoming Week'] === context().prevWeek) tags.push(h('span', { class: 'tag orange', text: t('Last week') + ' · wk ' + usWeek(lastWeekISO()) }));
  if (r['Planted on App'] && v.id !== 'addLabels') tags.push(h('span', { class: 'tag green', text: 'Planted' })); // every Add Labels row is planted: no tag, no fade (done = label added)
  if (r['Flagged on App'] || r.Flagged) tags.push(h('span', { class: 'tag green', text: 'Flagged' }));
  // flagging lists: a line with a reason was copied to the planting sheet too, but the planting tab hides it, so show the reason instead
  const why = notPlantedWhy(v, r);
  if (why) tags.push(h('span', { class: 'tag orange' }, tNotPlanting(why)));
  else if (r.Transferred) tags.push(h('span', { class: 'tag blue', text: 'On planting tab' }));
  if (r['Label added']) tags.push(h('span', { class: 'tag green', text: 'Label added' }));
  const ls = labelSent(v, r); if (ls) tags.push(h('span', { class: 'tag blue', text: t('Labels sent') + ' ' + hhmm(ls.t) + (ls.by ? ' · ' + ls.by : '') }));
  if (v.kind === 'urc' && r._exp) tags.push(h('span', { class: 'tag pink', text: t('Expensive') }));
  return tags;
}
function rowEl(v, r) {
  // Goal is empty for HB lines in the plan: show the flats instead (labelled), so the line never shows nothing
  const flatsOnly = c => c === 'Goal' && String(r.Goal == null ? '' : r.Goal).trim() === '' && String(r['Qty of flats'] == null ? '' : r['Qty of flats']).trim() !== '' && Number(r['Qty of flats']) > 0 ? Number(r['Qty of flats']) + ' flats' : '';
  const subs = (v.sub || []).map(c => flatsOnly(c) || show(c, r[c])).filter(Boolean);
  const tags = rowTags(v, r), why = notPlantedWhy(v, r);
  const sz = v.kind === 'urc' ? (r['URC Priority'] || '–') : (r.Size || '');
  const pn = v.kind === 'urc' ? Number(r['URC Priority']) : 0; // URC Priority tab: whole row coloured by priority like AppSheet (1 red, 2 blue, 3 amber)
  const urc = urcLines(r);
  return h('div', { class: 'row' + (v.table === 'flagFin' || v.table === 'flagPlug' ? ' flagrow' : '') + (urc.length ? ' urc' : '') + (pn >= 1 && pn <= 3 ? ' pr' + pn : '') + ((v.id === 'addLabels' ? r['Label added'] : (r['Planted on App'] || r['Flagged on App'] || (r.Transferred && !isDelay(why)))) ? ' done' : ''), role: 'listitem', 'data-k': r._k, 'aria-selected': U.sel === r._k, onclick: () => select(r._k) },
    sz !== '' ? h('div', { class: 'sz', text: String(sz) }) : null,
    h('div', { class: 'tx' }, h('div', { class: 't1' + (r._exp ? ' exp' : ''), text: ((r.Genus || '') + ' ' + (r.Variety || '')).trim() || r['Vendor Name'] || '' }),
      h('div', { class: 't2' }, h('span', { class: 'subs', text: subs.join(' · ') }), tags)),
    quickBtn(v, r),
    urc.length ? h('div', { class: 'urcbar' }, urc.map(x => h('div', { text: '⚠ ' + x }))) : null);
}
// One-tap action on the row itself (Planting / Label printing / Flag): opens the form without opening the detail view
function quickBtn(v, r) {
  const k = (v.actions || []).find(x => MAIN_ACTIONS.includes(x) && ACTIONS[x] && ACTIONS[x].show(r));
  if (!k) return null;
  const main = h('button', { class: 'btn primary quick' + (/^plant/.test(k) ? '' : ' small'), type: 'button', onclick: e => { e.stopPropagation(); ACTIONS[k].run(r, v); } }, ACTIONS[k].label);
  if (!(v.video && r._video && /^plant/.test(k))) return main; // play only next to Planting, never next to label buttons
  // plant has an instruction video: play button as the right third of the quick action
  const play = h('a', { class: 'btn primary play', href: r._video, target: '_blank', rel: 'noopener', 'aria-label': 'Watch video', title: 'Watch video', onclick: e => e.stopPropagation() }, '\u25B6');
  return h('div', { class: 'qgroup' }, main, play);
}
function vendorRow(r) {
  const on = !!r.VendorConfirmed;
  return h('div', { class: 'row', role: 'listitem', style: 'padding:6px 12px' },
    h('button', { class: 'tile', role: 'switch', 'aria-checked': on, onclick: () => { setFields('vendors', r, { VendorConfirmed: !on }); } },
      h('span', { text: r['Vendor Name'] }), h('span', { class: 'sw' })));
}
// header like AppSheet: "Planting Plugs | wk 47 / 48" (the week text comes from the DD tab; shown only when it exists)
const HEAD = { planIncoming: ['Planting Incoming URC/TC', 'Incoming URC/TC'], planPlugs: ['Planting Plugs', 'Planting Plugs'], planFinished: ['Planting Finished', 'Planting Finished 2'], plant2in: ['2in Planting', 'Planting Finished 2'] };
function viewTitle(v) {
  // headers copied from AppSheet (formulas read from its app definition)
  const wkT = (S.L.weeks || {});
  if (v.id === 'incVendors') return v.name + ' | ' + (wkT['Incoming URC/TC'] || 'wk ' + usWeek(todayISO())); // DD tab week text
  if (v.id === 'urcPrio') return v.name + ' | wk ' + usWeek(todayISO());
  if (v.id === 'incAudit') return 'Incoming Audit last week | wk ' + usWeek(lastWeekISO());
  if (v.id === 'finAudit' || v.id === 'plugsAudit') return (v.id === 'finAudit' ? 'Finished audit' : 'Plug audit') + ' | wk ' + usWeek(addDays(todayISO(), -45)) + '-' + usWeek(addDays(todayISO(), -15));
  if (v.id === 'flagUrc') return v.name + (wkT['Flagging Plugs'] ? ' | ' + wkT['Flagging Plugs'] : ''); // AppSheet takes DD row 4 (Flagging Plugs)
  const hd = HEAD[v.id]; if (!hd) return v.name;
  if (v.id === 'planIncoming') return hd[0] + ' | wk ' + usWeek(todayISO()); // AppSheet: "Planting Incoming URC/TC | wk " & WEEKNUM(today())
  const w = (S.L.weeks || {})[hd[1]]; return hd[0] + (w ? ' | ' + w : '');
}
let io = null;
function renderList() {
  const v = view(), list = $('#list'); list.textContent = '';
  if (io) io.disconnect();
  U.rows = compute(v);
  $('#viewhead').textContent = '';
  if (v.kind === 'addition') {
    $('#vbar').hidden = true;
    $('#viewhead').append(h('span', { text: 'Add a finished planting record' }));
    list.append(h('div', { class: 'empty' }, h('b', { text: 'New finished planting' }), h('p', { text: 'Record plants you planted that are not on the list.' }),
      h('button', { class: 'btn primary', type: 'button', onclick: () => openForm('finAddition', FORM_DEFAULTS(), { sentKey: null }) }, 'Add record')));
    $('#searchbar').hidden = true; return;
  }
  renderVbar();
  $('#searchbar').hidden = v.kind === 'vendors';
  $('#viewhead').append(h('span', { class: 'vtitle' }, viewTitle(v), h('button', { class: 'ibtn', type: 'button', 'aria-label': t('About this list'), title: t('About this list'), onclick: () => showViewInfo(v) }, infoIcon())), h('span', { text: fmtNum(U.rows.length) + ' ' + tItems(U.rows.length) }));
  if (!S.loaded) { list.append(waitBox(t('Loading data…'))); return; }
  if (v.kind === 'urc' && !S.prefs.urc.length) { list.append(h('div', { class: 'empty' }, h('b', { text: 'Select incoming vendor' }), h('p', { text: 'Choose a vendor in the list above.' }))); return; }
  if (!U.rows.length) { list.append(h('div', { class: 'empty' }, h('b', { text: 'Nothing here' }), h('p', { text: 'No items match this view right now.' }))); return; }
  appendRows(v);
}
// Planting screens: this week's records on top, last week's grouped below, anything older at the end
const GROUPED = new Set(['planIncoming', 'planPlugs', 'planFinished', 'plant2in']);
function groupOf(v, r) {
  if (!GROUPED.has(v.id)) return 0; const C = context();
  if (v.id === 'planIncoming') return r['Incoming Week'] === C.week ? 0 : r['Incoming Week'] === C.prevWeek ? 1 : 2;
  const d = r['Plant Date']; if (!d) return 2;
  const w = usWeek(d), tw = usWeek(todayISO());
  return d > todayISO() || w === tw ? 0 : w === usWeek(lastWeekISO()) ? 1 : 2;
}
const groupRank = (v, r) => groupOf(v, r);
const GROUP_NAME = ['This week', 'Last week', 'Earlier'];
// "Earlier · wk 40–45": week range of the older rows in this view
function earlierLabel(v) {
  const ws = [];
  U.rows.forEach(r => { if (groupOf(v, r) !== 2) return; const w = v.id === 'planIncoming' ? Number(r['Incoming Week']) : (r['Plant Date'] ? usWeek(r['Plant Date']) : NaN); if (w > 0) ws.push(w); });
  if (!ws.length) return t('Earlier');
  let a = Math.min(...ws), b = Math.max(...ws);
  if (b - a > 26) { a = Math.min(...ws.filter(w => w > 26)); b = Math.max(...ws.filter(w => w <= 26)); } // spans New Year: 50–3
  return t('Earlier') + ' · ' + t('wk') + ' ' + (a === b ? a : a + '–' + b);
}
function appendRows(v) {
  const list = $('#list'); list.querySelector('.sentinel')?.remove();
  const start = list.querySelectorAll('.row').length, end = Math.min(U.rows.length, U.limit);
  const frag = document.createDocumentFragment();
  let lastG = start > 0 ? groupOf(v, U.rows[start - 1]) : -1;
  for (let i = start; i < end; i++) {
    if (v.kind !== 'vendors' && GROUPED.has(v.id)) { const g = groupOf(v, U.rows[i]); if (g !== lastG) { lastG = g; frag.append(h('div', { class: 'grp', role: 'presentation', text: g === 2 ? earlierLabel(v) : t(GROUP_NAME[g]) })); } }
    frag.append(v.kind === 'vendors' ? vendorRow(U.rows[i]) : rowEl(v, U.rows[i]));
  }
  list.append(frag);
  if (end < U.rows.length) {
    const s = h('div', { class: 'sentinel' }); list.append(s);
    io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); U.limit += 120; appendRows(v); } }, { root: list, rootMargin: '400px' });
    io.observe(s);
  }
}
function select(k) {
  U.sel = k; document.querySelectorAll('.row[aria-selected=true]').forEach(e => e.setAttribute('aria-selected', 'false'));
  document.querySelector('.row[data-k="' + CSS.escape(k) + '"]')?.setAttribute('aria-selected', 'true');
  if (!wide()) $('#app').classList.add('phone-detail');
  renderDetail();
}

// ---------------- detail ----------------
// Detail pane layout: plant name is the title, big numbers on top, then grouped facts (What to plant / When / Source / Other).
const DLABEL = { Goal: 'Goal (plants)', 'Qty of flats': 'Flats', 'Plant Date': 'Plant date', 'Qty planted': 'Qty planted', 'Actual Plant Date': 'Actual plant date' };
const DTILES = ['Goal', 'Qty of flats', 'Plant Date', 'Qty planted', 'Actual Plant Date'];
const DWHAT = ['Size', 'HB', 'Assortment', 'Plug Type', 'QCell', 'Container', 'Plug Location', 'Location', 'Location planted'];
const DWHEN = ['Incoming Week', 'Plant Date', 'Plant Week', 'Ready Week', 'Actual Plant Date'];
const DSRC = ['Vendor', 'Forecast #', 'Timestamp'];
function detailParts(r, v) {
  const cols = v.cols.filter(c => c !== 'Genus' && c !== 'Variety');
  const val = c => c === 'Container' ? [r['From Contain'], r.ToContain].filter(x => x !== '' && x != null).join(' → ') : show(c, r[c]);
  if (cols.includes('From Contain') || cols.includes('ToContain')) { const i = Math.min(...['From Contain', 'ToContain'].map(c => cols.indexOf(c)).filter(i => i >= 0)); cols.splice(i, 0, 'Container'); }
  const skip = new Set(['From Contain', 'ToContain']);
  const tiles = []; const used = new Set();
  for (const k of DTILES) if (tiles.length < 3 && cols.includes(k) && val(k) !== '') { tiles.push([k, val(k)]); if (k !== 'Plant Date' && k !== 'Actual Plant Date') used.add(k); }
  const rest = cols.filter(c => !skip.has(c) && !used.has(c));
  const pick = list => rest.filter(c => list.includes(c) && val(c) !== '').map(c => [c === 'Plant Date' ? 'Plant date' : c === 'Actual Plant Date' ? 'Actual plant date' : c, val(c)]);
  const known = new Set([...DWHAT, ...DWHEN, ...DSRC]);
  const other = rest.filter(c => !known.has(c) && val(c) !== '').map(c => [c, val(c)]);
  const groups = [['What to plant', pick(DWHAT)], ['When', pick(DWHEN)], ['Source', pick(DSRC)], ['Other', other]].filter(g => g[1].length);
  return { tiles, groups };
}

const selectedRow = () => U.sel == null ? null : (S.tables[view().table] || []).find(r => r._k === U.sel);
function renderDetail() {
  const d = $('#detailpane'), v = view(); d.textContent = '';
  const r = view().table ? selectedRow() : null;
  if (!r || v.kind === 'vendors') { d.append(h('div', { class: 'empty' }, h('b', { text: 'Select an item' }), h('p', { text: 'Details and actions appear here.' }))); return; }
  d.append(h('div', { class: 'dhead' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Back', onclick: () => { U.sel = null; $('#app').classList.remove('phone-detail'); renderList(); renderDetail(); } }, '←'),
    h('div', { class: 'ttl' + (r._exp ? ' exp' : '') }, ((r.Genus || '') + ' ' + (r.Variety || '')).trim(), h('small', { text: [r.Size, r.Vendor || r.Location].filter(Boolean).join(' · ') }))));
  const body = h('div', { class: 'dbody' });
  const tags = rowTags(v, r); if (tags.length) body.append(h('div', { class: 'dtags' }, tags));
  if (urcLines(r).length) body.append(h('div', { class: 'urcbar big', role: 'alert' }, urcLines(r).map(x => h('div', { text: '⚠ ' + x }))));
  const det = detailParts(r, v);
  if (det.tiles.length) body.append(h('div', { class: 'tiles' }, det.tiles.map(([k, val]) => h('div', { class: 'tile' }, h('b', { text: /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val) ? val.replace(/\/\d{4}$/, '') : val }), h('small', { text: t(DLABEL[k] || k) })))));
    const MAIN = MAIN_ACTIONS;
  const keys = (v.actions || []).filter(k => ACTIONS[k] && ACTIONS[k].show(r) && k !== 'qualityPhoto');
  const main = keys.filter(k => MAIN.includes(k)), more = keys.filter(k => !MAIN.includes(k));
  if (main.length) body.append(h('div', { class: 'actions main' }, main.map(k => h('button', { class: 'btn primary big', type: 'button', onclick: () => ACTIONS[k].run(r, v) }, ACTIONS[k].label))));
  if (more.length) body.append(h('details', { class: 'more' }, h('summary', { text: 'More actions' }), h('div', { class: 'actions' }, more.map(k => h('button', { class: 'btn', type: 'button', onclick: () => ACTIONS[k].run(r, v) }, ACTIONS[k].label)))));
  if (v.video && r._video) body.append(h('div', { class: 'actions' }, h('a', { class: 'btn', href: r._video, target: '_blank', rel: 'noopener' }, 'Watch video')));
  for (const [title, rows] of det.groups) {
    const sect = h('div', { class: 'sect', style: 'margin:0 12px 16px' }, h('h3', { text: t(title) }));
    for (const [label, val] of rows) sect.append(h('div', { class: 'kv' }, h('span', { text: label }), h('span', { text: val })));
    body.append(sect);
  }
  if ((v.actions || []).includes('qualityPhoto')) body.append(h('div', { class: 'actions' }, h('button', { class: 'btn big', type: 'button', onclick: () => showQuality(r, v) }, t('📷 Quality issue photo'))));
  d.append(body);
}

// ---------------- view-level buttons (Empieza, Additions) ----------------
function choose(title, hint, opts, onClose) { // onClose: closed with ✕ or beside the sheet, without choosing
  const ov = $('#overlay'), dismiss = () => { close(); if (onClose) onClose(); }, close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: title }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: dismiss }, '✕')),
    h('div', { class: 'body choices' }, hint ? h('p', { class: 'hint', text: hint }) : null, opts.map(o => h('button', { class: 'btn big choice ' + (o.cls || 'primary'), type: 'button', onclick: () => { close(); o.run(); } }, o.label))));
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) dismiss(); };
}
// One tap: saves Empieza with the logged-in name (Employee) and email; no form.
// Last time is remembered per user and kind on this device; the buttons show it ("not yet today" otherwise).
const EK = 'ctg_empieza';
const empGet = () => { try { return JSON.parse(localStorage.getItem(EK) || '{}'); } catch (e) { return {}; } };
const empLast = kind => { const t = (empGet()[(S.user && S.user.name || '') + '|' + kind]) || 0; return t; };
const sameDay = t => t && ptDay(t) === todayISO();
const hhmm = t => ptHM(t); // Pacific time
const empStatus = kind => { const last = empLast(kind); return sameDay(last) ? '✓ ' + hhmm(last) : t('not yet today'); };
const ago = t => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
function toast(msg) {
  let t = document.querySelector('#toast'); if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4000);
}
// One tap check before Empieza is saved: is the person holding the tablet the signed-in person?
function empieza(kind) {
  const name = (S.user && S.user.name) || '';
  choose(t('Is this you?'), t('Signed in as') + ' ' + name + '.', [
    { label: t('Yes, I am') + ' ' + name, run: () => empiezaGo(kind) },
    { label: t('No, switch user'), run: () => logout() }]);
}
function empiezaGo(kind) {
  const label = kind === 'plug' ? 'Plugs' : 'Finished', last = empLast(kind);
  const go = () => {
    addRecord(kind === 'plug' ? 'gfPlug' : 'gfFin', { 'Choose Plant': 'Empieza', Employee: S.user.name }, null);
    const m = empGet(); m[(S.user.name || '') + '|' + kind] = Date.now(); try { localStorage.setItem(EK, JSON.stringify(m)); } catch (e) { /* ignore */ }
    toast(tSaved(label, S.user.name, hhmm(Date.now()))); renderVbar();
  };
  if (last && Date.now() - last < 3 * 3600 * 1000) choose(tTitle(label), tAgain(label, ago(last), hhmm(last)), [{ label: 'Yes, submit again', run: go }, { label: 'No, cancel', run: () => {} }]);
  else go();
}
let askedTablet = false;
export function askTablet(force) {
  const list = (S.L.lists || {}).tabletEmail || []; if (!list.length) return;
  if (!force) { if (S.tablet || askedTablet || (S.user && S.user.email)) return; askedTablet = true; }
  choose('Which Google account is this tablet signed in to?', 'Pick it once. It is saved with every record as the Email Address (like AppSheet did).', list.map(e => ({ label: e, run: () => setTablet(e) })));
}
function renderVbar() {
  const bar = $('#vbar'), cfg = VBAR[view().id]; bar.textContent = ''; bar.hidden = !cfg; if (!cfg) return;
  const KL = { plug: 'Plugs', fin: 'Finished' };
  const START = { plug: { label: 'Plugs – Empieza  (' + empStatus('plug') + ')', run: () => empieza('plug') }, fin: { label: 'Finished – Empieza  (' + empStatus('fin') + ')', run: () => empieza('fin') } };
  const ADD = { plug: { label: 'Plugs Addition', run: () => openForm('plugAddition', {}, { sentKey: null, landing: view().id === 'planIncoming' ? 'incPlug' : null }) }, fin: { label: 'Finished Addition', run: () => openForm('finAddition', {}, { sentKey: null, landing: view().id === 'planIncoming' ? 'incFin' : null }) },
    flagPlug: { label: 'Plugs Addition', run: () => openForm('flagPlugAdd', { 'Plant Date': '' }, { sentKey: null, after: () => toast(t('✓ Saved. It shows on Planting Plugs within 30 minutes.')) }) },
    flagFin: { label: 'Finished Addition', run: () => openForm('flagFinAdd', { 'Plant Date': '' }, { sentKey: null, after: () => toast(t('✓ Saved. It shows on Planting Finished within 15 minutes.')) }) } };
  if (cfg.start) {
    // One plain Empieza button: it does not matter whether the person works on plugs or finished. Incoming has both lists: the record goes to Finished.
    const last = Math.max(0, ...cfg.start.map(empLast)), ok = sameDay(last), kind = cfg.start.length === 1 ? cfg.start[0] : 'fin';
    bar.append(h('button', { class: 'btn primary emp' + (ok ? '' : ' warn'), type: 'button', onclick: () => START[kind].run() },
      h('b', { text: 'Empieza' }), h('small', { text: ok ? '✓ ' + hhmm(last) : t('not yet today') })));
  }
  if (cfg.slip) bar.append(h('button', { class: 'btn', type: 'button', onclick: showSlip }, '📷 ' + t('Packing slip photo')));
  if (cfg.add) bar.append(h('button', { class: 'btn', type: 'button', onclick: () => cfg.add.length === 1 ? ADD[cfg.add[0]].run() : choose('Add a planting record', 'For plants that are not in the list.', cfg.add.map(k => ADD[k])) }, '+ Addition'));
}

// ---------------- packing slip photos ----------------
// Pictures are shrunk on the device (about 1800 px, JPEG) and sent one page at a time to the backend, which files them in the Drive folder.
async function shrink(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

// ---------------- quality issue photos (rotten, damaged ...) ----------------
// One or more pictures of one plant, sent one at a time to the backend, which files them in the "Quality Claims - vendors" Drive folder.
function showQuality(r, v) {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const plant = ((r.Genus || '') + ' ' + (r.Variety || '')).trim() + (r.Size ? ' - ' + r.Size : ''), vendor = String(r.Vendor || '').trim();
  const pics = []; let busy = false, sent = 0;
  const cam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
  const thumbs = h('div', { class: 'thumbs' }), msg = h('p', { class: 'err', role: 'alert' });
  const order = h('input', { type: 'text', maxlength: '30', placeholder: t('Order number (optional)'), autocomplete: 'off', 'aria-label': t('Vendor order #') });
  const note = h('textarea', { rows: '2', maxlength: '300', placeholder: t('What is wrong? (optional)'), 'aria-label': t('Note') });
  const save = h('button', { class: 'btn primary', type: 'button', disabled: true }, t('Save photos'));
  const snap = h('button', { class: 'btn primary big', type: 'button', onclick: () => cam.click() }, '📷 ' + t('Take photo'));
  const draw = () => {
    thumbs.textContent = '';
    pics.forEach((p, i) => thumbs.append(h('div', { class: 'thumb' }, h('img', { src: p, alt: t('Photo') + ' ' + (i + 1) }), h('span', { text: t('Photo') + ' ' + (i + 1) }),
      h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Remove', onclick: () => { if (!busy) { pics.splice(i, 1); draw(); } } }, '✕'))));
    snap.textContent = '📷 ' + t(pics.length ? 'Add another photo' : 'Take photo'); save.disabled = busy || !pics.length;
  };
  cam.addEventListener('change', async () => {
    const f = cam.files && cam.files[0]; cam.value = ''; if (!f) return; msg.textContent = '';
    try { pics.push(await shrink(f)); draw(); } catch (e) { msg.textContent = t('Could not read the photo. Try again.'); }
  });
  const wait = waitBox(t('Sending…'), true); wait.hidden = true;
  save.addEventListener('click', async () => {
    busy = true; save.disabled = true; snap.disabled = true; msg.textContent = ''; wait.hidden = false;
    try {
      while (pics.length) {
        save.textContent = t('Sending') + ' ' + (sent + 1) + '…';
        const x = await api.call('quality', { plant, vendor, order: order.value, forecast: r['Forecast #'] || r.ID || '', week: r['Incoming Week'] || '', note: note.value, data: pics[0] }, S.user.token);
        if (!x || x.error) throw new Error((x && x.error) || 'error');
        sent++; pics.shift();
      }
      close(); toast(t('✓ Quality photos saved') + ' (' + sent + ')');
    } catch (e) {
      busy = false; snap.disabled = false; wait.hidden = true; save.textContent = t('Save photos');
      msg.textContent = (e.net ? t('No connection. Try again.') : e.message) + (sent ? ' ' + t('Photos already sent') + ': ' + sent : ''); draw();
    }
  });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: t('Quality issue photo') }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')),
    h('div', { class: 'body', style: 'padding:12px 14px' }, h('p', { class: 'hint' }, h('b', { text: plant }), vendor ? ' · ' + vendor : ''),
      h('label', { class: 'fld' }, h('span', { text: t('Vendor order #') }), order), h('label', { class: 'fld' }, h('span', { text: t('Note') }), note), thumbs, cam, snap, wait, msg), h('footer', {}, save));
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov && !busy) close(); };
}
function showSlip() {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const pages = []; let busy = false, id = '', sent = 0;
  // Vendor list = VendorList + every vendor in Incoming_arrived; vendors with unplanted rows from last week are tagged
  const C = context(), lastWk = new Set();
  (S.tables.incoming || []).forEach(r => { if (r.Vendor && r['Incoming Week'] === C.prevWeek && !r['Planted on App'] && !r['Reason why not planted'] && recentTs(r, C)) lastWk.add(String(r.Vendor).trim()); });
  const names = new Map(); (S.tables.vendors || []).forEach(v => { const n = String(v['Vendor Name'] || '').trim(); if (n) names.set(norm(n), n); });
  lastWk.forEach(n => { if (!names.has(norm(n))) names.set(norm(n), n); });
  // every vendor that ever appeared in Incoming_arrived (VendorList only holds a few), so slips of any vendor and any past week can be filed
  (S.tables.incoming || []).forEach(r => { const n = String(r.Vendor || '').trim(); if (n && !names.has(norm(n))) names.set(norm(n), n); });
  const vendors = [...names.values()].sort((a, b) => a.localeCompare(b));
  const isLast = v => [...lastWk].some(n => norm(n) === norm(v));
  const sel = h('select', { id: 'slipVendor' }, h('option', { value: '', text: t('Choose vendor…') }), h('option', { value: '__other', text: t('Other vendor (not in list)…') }), vendors.map(v => h('option', { value: v, text: v + (isLast(v) ? ' · ' + t('Last week').toLowerCase() : '') })));
  const wk = h('input', { id: 'slipWeek', type: 'number', inputmode: 'numeric', min: '1', max: '53', value: String(usWeek(todayISO())) });
  // Choosing a vendor that only has last week's unplanted rows switches the week to last week (still editable)
  sel.addEventListener('change', () => { if (sel.value) wk.value = String(isLast(sel.value) && !C.confirmed.has(String(sel.value).trim().toLowerCase()) ? usWeek(lastWeekISO()) : usWeek(todayISO())); });
  const other = h('input', { type: 'text', id: 'slipOther', maxlength: '60', placeholder: t('Vendor name'), autocomplete: 'off', hidden: true });
  // quick week buttons: the one that matches the number in the box is filled green with a check, and each shows its week number
  const wkThis = usWeek(todayISO()), wkLast = usWeek(lastWeekISO());
  const bThis = h('button', { type: 'button' }), bLast = h('button', { type: 'button' });
  const wkMark = () => { const cur = Number(wk.value); [[bThis, 'This week', wkThis], [bLast, 'Last week', wkLast]].forEach(([b, name, n]) => { const on = cur === n; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = (on ? '\u2713 ' : '') + t(name) + ' \u00b7 ' + t('wk') + ' ' + n; }); };
  bThis.onclick = () => { wk.value = String(wkThis); wkMark(); }; bLast.onclick = () => { wk.value = String(wkLast); wkMark(); };
  wk.addEventListener('input', wkMark); wkMark();
  const wkBtns = h('div', { class: 'wkq' }, bThis, bLast);
  sel.addEventListener('change', () => { other.hidden = sel.value !== '__other'; if (!other.hidden) other.focus(); });
  const vendorVal = () => (sel.value === '__other' ? other.value.trim() : sel.value);
  const cam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
  const thumbs = h('div', { class: 'thumbs' }), msg = h('p', { class: 'err', role: 'alert' });
  const save = h('button', { class: 'btn primary', type: 'button', disabled: true }, t('Save packing slip'));
  const snap = h('button', { class: 'btn primary big', type: 'button', onclick: () => cam.click() }, '📷 ' + t('Take photo'));
  const draw = () => {
    thumbs.textContent = '';
    pages.forEach((p, i) => thumbs.append(h('div', { class: 'thumb' }, h('img', { src: p, alt: t('Page') + ' ' + (i + 1) }), h('span', { text: t('Page') + ' ' + (i + 1) }),
      h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Remove', onclick: () => { if (!busy) { pages.splice(i, 1); draw(); } } }, '✕'))));
    snap.textContent = '📷 ' + t(pages.length ? 'Add another page' : 'Take photo'); save.disabled = busy || !pages.length;
  };
  cam.addEventListener('change', async () => {
    const f = cam.files && cam.files[0]; cam.value = ''; if (!f) return; msg.textContent = '';
    try { pages.push(await shrink(f)); draw(); } catch (e) { msg.textContent = t('Could not read the photo. Try again.'); }
  });
  const wait = waitBox(t('Sending…'), true); wait.hidden = true;
  const upload = async (vendor, w) => {
    busy = true; save.disabled = true; snap.disabled = true; wait.hidden = false;
    try {
      while (pages.length) {
        save.textContent = t('Sending') + ' ' + (sent + 1) + '…';
        const r = await api.call('slip', { vendor, week: w, page: sent + 1, slipId: id, data: pages[0] }, S.user.token);
        if (!r || r.error) throw new Error((r && r.error) || 'error');
        id = r.slipId; sent++; pages.shift(); sel.disabled = true; wk.disabled = true; other.disabled = true;
      }
      close(); toast(t('✓ Packing slip saved') + ' – ' + id + ' (' + sent + ')');
    } catch (e) {
      busy = false; snap.disabled = false; wait.hidden = true; save.textContent = t('Save packing slip');
      msg.textContent = (e.net ? t('No connection. Try again.') : e.message) + (sent ? ' ' + t('Pages already sent') + ': ' + sent + ' (' + id + ')' : '');
      draw();
    }
  };
  const confirmBox = h('div', { class: 'warnbox', hidden: true });
  save.addEventListener('click', () => {
    msg.textContent = ''; confirmBox.hidden = true;
    const vendor = vendorVal(), w = Number(wk.value);
    if (wk.value !== '' && !(w >= 1 && w <= 53)) { msg.textContent = t('Week must be 1 to 53.'); return; }
    const missing = [!vendor ? t('the vendor') : '', wk.value === '' ? t('the week') : ''].filter(Boolean);
    const go = () => { confirmBox.hidden = true; upload(vendor || 'Unknown', wk.value === '' ? 0 : w); };
    if (!missing.length) return go();
    confirmBox.textContent = '';
    confirmBox.append(h('p', { text: t('Are you sure you do not know') + ' ' + missing.join(' ' + t('and') + ' ') + '?' }),
      h('div', { class: 'row2' }, h('button', { class: 'btn', type: 'button', onclick: () => { confirmBox.hidden = true; } }, t('Go back')), h('button', { class: 'btn primary', type: 'button', onclick: go }, t('Yes, upload anyway'))));
    confirmBox.hidden = false;
  });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: t('Packing slip photo') }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => { if (!busy) close(); } }, '✕')),
    h('div', { class: 'body', style: 'padding:12px 14px' },
      h('p', { class: 'hint', text: t('Take a picture of every page of the packing slip when you open the boxes.') }),
      h('label', { class: 'fld' }, h('span', { text: t('Vendor') }), sel, other), h('label', { class: 'fld' }, h('span', { text: t('Arrival week') }), wk), wkBtns,
      thumbs, cam, snap, wait, msg, confirmBox), h('footer', {}, save));
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; draw();
}

// ---------------- actions ----------------
const MAIN_ACTIONS = ['plantInc', 'labelInc', 'plantPlug', 'labelPlug', 'plantFin', 'labelFin', 'flagPlug', 'flagFin', 'addLabels'];
const sentKey = (t, r, k) => t + ':' + Object.values(ident(t, r)).join('|') + ':' + k; // same on every device (not the row number)
const plugForm = (r, v) => v.table === 'incoming' ? isPlugSize(r.Size) : v.table === 'plugPlant';
const ACTIONS = {
  plantInc: { label: 'Planting', show: r => !r['Planted on App'], run: (r, v) => plantRun(r, v, 'p') },
  labelInc: { label: 'Label printing', show: r => !!r['Planted on App'], run: (r, v) => labelRun(r, v) },
  plantPlug: { label: 'Planting', show: r => !r['Planted on App'], run: (r, v) => plantRun(r, v, 'p') },
  labelPlug: { label: 'Label printing', show: r => !!r['Planted on App'], run: (r, v) => labelRun(r, v) },
  plantFin: { label: 'Planting', show: r => !r['Planted on App'], run: (r, v) => plantRun(r, v, 'p') },
  labelFin: { label: 'Label printing', show: r => !!r['Planted on App'], run: (r, v) => labelRun(r, v) },
  flagPlug: { label: 'Flag', show: r => !r['Flagged on App'] && !r.Transferred, run: (r, v) => flagAsk(r, v) },
  flagFin: { label: 'Flag', show: r => !r['Flagged on App'] && !r.Transferred, run: (r, v) => flagAsk(r, v) },
  reasonInc: { label: 'Add reason why not planted', show: () => true, run: (r, v) => reasonRun(r, v, 'Incoming audit reason', 'Reason why not planted', 'reasonIncoming') },
  reasonPlug: { label: 'Add reason why not planted', show: () => true, run: (r, v) => reasonRun(r, v, 'Plugs audit reason', 'Reason why not flagged', 'reasonPlug') },
  reasonFin: { label: 'Add reason why not planted', show: () => true, run: (r, v) => reasonRun(r, v, 'Finished audit reason', 'Reason why not flagged', 'reasonFin') },
  addLabels: { label: 'Add labels', show: r => !r['Label added'], run: (r, v) => { setFields(v.table, r, { 'Label added': true }); openForm('addLabels', PREFILL.finAddLabels(r, S.L), { sentKey: sentKey(v.table, r, 'a') }); } },
  qualityPhoto: { label: '📷 Quality issue photo', show: () => true, run: (r, v) => showQuality(r, v) },
  setPlanted: { label: 'Set Planted on App', show: r => !r['Planted on App'], run: (r, v) => setFields(v.table, r, { 'Planted on App': true }) },
  labelsBy: { label: 'Labels added by', show: () => true, run: (r, v) => reasonRun(r, v, 'Label added by', 'Label added by', 'labelBy') }
};
// Own cuttings while URCs are coming: ask first, URCs have priority
function flagAsk(r, v) {
  if (!urcLines(r).length) return flagRow(v.table, r);
  urcAsk(r, 'Do you still want to flag our own cuttings?', 'Yes, flag anyway', () => flagRow(v.table, r));
}
// shown on a planting line only until it is planted
const urcText = r => r['Planted on App'] ? '' : (r._urc || '');
const doneText = r => { const n = r['Planted on App'] ? 0 : urcDone(r); return n ? tUrcDone(fmtQ(n), fmtQ(r.Goal)) : ''; };
const fmtQ = n => Math.round(Number(n) || 0).toLocaleString('en-US');
const urcLines = r => [urcText(r) && tUrc(urcText(r)), doneText(r)].filter(Boolean);
function urcAsk(r, question, yes, go, no) { // r: a list line, or { _urc } for a line added by hand
  const here = / arrived week /.test(urcText(r)), coming = / arriving week /.test(urcText(r));
  choose(here ? 'URC are here' : coming ? 'URC are coming' : 'Already planted from URC', urcLines(r).map(x => '⚠ ' + x + '.').concat(t(question)).join('\n'), [{ label: here ? 'No, use the URC' : coming ? 'No, wait for the URC' : 'No, go back', run: no || (() => {}) }, { label: yes, cls: 'danger', run: go }], no);
}
function plantRun(r, v) {
  const plug = plugForm(r, v);
  const pre = v.table === 'incoming' ? (plug ? PREFILL.incPlug(r, S.L) : PREFILL.incFin(r, S.L)) : v.table === 'plugPlant' ? PREFILL.plugPlug(r, S.L) : PREFILL.finFin(r, S.L);
  const go = () => openForm(plug ? 'plugPlanting' : 'finPlanting', pre, { sentKey: sentKey(v.table, r, 'p'), after: () => setFields(v.table, r, { 'Planted on App': true }) });
  if (urcLines(r).length) urcAsk(r, 'Do you still want to plant our own cuttings?', 'Yes, plant anyway', go); else go();
}
// Label printing record already sent from this device? (so the same item is not sent 10 times)
function labelSent(v, r) { const x = S.sent[sentKey(v.table, r, 'l')]; return !x ? null : (typeof x === 'number' ? { t: x, by: '' } : x); }
function labelRun(r, v) {
  const ls = labelSent(v, r);
  if (ls && !r._relabel) {
    const day = ptDay(ls.t) === todayISO() ? '' : fmtDate(ptDay(ls.t)) + ' ';
    return choose(t('Labels already sent'), tLabelAgain(day + hhmm(ls.t), ls.by), [{ label: t('Yes, print again'), run: () => { r._relabel = true; try { labelRun(r, v); } finally { delete r._relabel; } } }, { label: 'No, cancel', run: () => {} }]);
  }
  const plug = plugForm(r, v);
  const pre = v.table === 'incoming' ? (plug ? PREFILL.incPlugLabels(r, S.L) : PREFILL.incFinLabels(r, S.L)) : v.table === 'plugPlant' ? PREFILL.plugPlugLabels(r, S.L) : PREFILL.finFinLabels(r, S.L);
  openForm(plug ? 'plugLabels' : 'finLabels', pre, { sentKey: sentKey(v.table, r, 'l') });
}
function reasonRun(r, v, title, col, list) {
  openSheet({ title, fields: [{ k: col, label: col, type: 'enum', req: true, list }], values: { [col]: r[col] || (list === 'labelBy' && S.user ? S.user.name : '') },
    onSave: vals => { setFields(v.table, r, { [col]: vals[col] }); } });
}

// ---------------- form sheet ----------------
function typeahead(f, val, getOpts, onPick) {
  const inp = h('input', { type: 'text', value: val || '', autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'done' });
  const box = h('div', { class: 'opts', hidden: true }), wrap = h('div', { class: 'ta' }, inp, box);
  const draw = () => {
    const q = norm(inp.value), all = getOpts();
    const m = (q ? all.filter(o => norm(o).includes(q)) : all).slice(0, 40);
    box.textContent = '';
    for (const o of m) box.append(h('div', { class: 'opt', onmousedown: e => { e.preventDefault(); inp.value = o; box.hidden = true; onPick(o); } }, o));
    box.hidden = !m.length || (m.length === 1 && m[0] === inp.value);
  };
  inp.addEventListener('focus', draw); inp.addEventListener('input', () => { draw(); onPick(inp.value, true); });
  inp.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 120));
  return { wrap, inp };
}
export function openSheet({ title, fields, values, onSave, form }) {
  const ov = $('#overlay'), vals = { ...values }, inputs = {}, flds = {};
  const close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const listFor = f => f.src ? plantOptions(f.src) : f.opts ? (typeof f.opts === 'function' ? f.opts(S.L) : f.opts) : ((S.L.lists || {})[f.list] || []);
  const mk = f => {
    let ctl;
    if (f.ro) {
      const inp = h('input', { type: 'text', value: vals[f.k] ?? '', disabled: true }); inputs[f.k] = inp; ctl = inp;
      const fe0 = h('div', { class: 'fld ro' }, h('label', {}, f.label), ctl); flds[f.k] = fe0; return fe0;
    }
    if (f.type === 'enum' && listFor(f).length && listFor(f).length <= 80) {
      const sel = h('select', {}), cur = vals[f.k] ?? '';
      const opts = listFor(f).slice(); if (cur !== '' && !opts.includes(cur)) opts.unshift(cur);
      sel.append(h('option', { value: '' }, ''), ...opts.map(o => h('option', { value: o }, o)));
      sel.value = cur; sel.addEventListener('change', () => { vals[f.k] = sel.value; changed(f.k); vis(); });
      inputs[f.k] = sel; ctl = sel;
    } else if (f.type === 'plant' || (f.type === 'enum' && listFor(f).length)) {
      const t = typeahead(f, vals[f.k], () => listFor(f), (v, u) => { vals[f.k] = v; if (!u) changed(f.k); vis(); }); inputs[f.k] = t.inp; ctl = t.wrap;
    } else if (f.type === 'num') {
      const inp = h('input', { type: 'number', inputmode: 'numeric', value: vals[f.k] ?? '', min: '0' }); inp.addEventListener('input', () => { vals[f.k] = inp.value; vis(); });
      inputs[f.k] = inp; ctl = f.req ? h('div', { class: 'stepper' },
        h('button', { type: 'button', 'aria-label': 'Less', onclick: () => { inp.value = Math.max(0, Number(inp.value || 0) - 1); vals[f.k] = inp.value; vis(); } }, '−'), inp,
        h('button', { type: 'button', 'aria-label': 'More', onclick: () => { inp.value = Number(inp.value || 0) + 1; vals[f.k] = inp.value; vis(); } }, '+')) : inp;
    } else if (f.type === 'date') {
      const inp = h('input', { type: 'date', value: vals[f.k] || '' }); inp.addEventListener('input', () => { vals[f.k] = inp.value; changed(f.k); }); inputs[f.k] = inp; ctl = inp;
    } else if (f.type === 'long') {
      const inp = h('textarea', {}, vals[f.k] || ''); inp.addEventListener('input', () => { vals[f.k] = inp.value; }); inputs[f.k] = inp; ctl = inp;
    } else {
      const inp = h('input', { type: 'text', value: vals[f.k] || '', autocomplete: 'off', enterkeyhint: f.upc ? 'search' : 'done' }); inp.addEventListener('input', () => { vals[f.k] = inp.value; });
      if (f.upc) inp.addEventListener('change', () => upc(inp.value));
      inputs[f.k] = inp; ctl = inp;
    }
    const fe = h('div', { class: 'fld' }, h('label', {}, f.label, f.req ? h('span', { class: 'req', text: ' *' }) : null), ctl);
    flds[f.k] = fe; return fe;
  };
  const refill = (k, v) => { vals[k] = v; if (inputs[k]) inputs[k].value = v; };
  const hiddenNow = f => f.showIf ? !f.showIf(vals, S.L) : false;
  function vis() {
    for (const f of fields) {
      if (f.calc) { const c = f.calc(vals, S.L); refill(f.k, c); }
      if (f.showIf && flds[f.k]) flds[f.k].hidden = hiddenNow(f);
    }
  }
  function changed(k) {
    if (!form) return;
    const isItem = form.fields.find(f => f.k === 'Choose Plant')?.src === 'item';
    if (k === 'Choose Plant') {
      const d = S.L.dd.byDesc.get(norm(vals['Choose Plant']));
      if (isItem && d) { if (inputs['Item Code']) refill('Item Code', d.c || ''); if (inputs['Item #']) refill('Item #', d.i || ''); }
    }
    if ((k === 'Choose Plant' || k === 'Plant Date') && inputs['Ready Date'] && !form.userReady) {
      const rd = readyDate(S.L, vals['Choose Plant'], vals['Plant Date'], isItem); if (rd) refill('Ready Date', rd);
    }
  }
  function upc(code) {
    const c = norm(code); if (!c) return;
    const d = S.L.dd.list.find(x => x.b && norm(x.b) === c);
    if (d) { refill('Choose Plant', d.d); changed('Choose Plant'); } else flds['Escanear UPC / Scan UPC']?.classList.add('bad');
  }
  // AppSheet-style layout: key facts as compact text lines on top, the fields to fill in right below, the rest as small lines at the bottom
  const TOPK = new Set(['Choose Plant', 'FromContain', 'QCell', 'Plug Location', 'Size', 'tamaño / size', 'Casa / Greenhouse', 'Goal']);
  const BOTK = ['Vendor', 'ToContain', 'Plant Date', 'Ready Date', 'Qty Projected', 'Qty of flats', 'Forecast #', 'Assortment'];
  const roF = f => f.ro && !f.calc && !f.hide;
  const topF = fields.filter(f => roF(f) && TOPK.has(f.k)), botF = fields.filter(f => roF(f) && BOTK.includes(f.k));
  const init = { ...vals }, iv = k => { const x = init[k]; return x == null ? '' : String(x); };
  const dt = x => /^\d{4}-\d{2}-\d{2}$/.test(x) ? fmtDate(x) : x;
  const info = [];
  const isPlug = fields.some(f => f.k === 'tamaño / size');
  if (topF.some(f => f.k === 'Choose Plant') && iv('Choose Plant')) info.push(h('div', { class: 'ititle', text: iv('Choose Plant') + (isPlug && iv('tamaño / size') ? ' - ' + iv('tamaño / size') + ' Plug' : '') }));
  const has = k => topF.some(f => f.k === k);
  const from = [has('FromContain') && iv('FromContain') !== '' && t('From') + ': ' + iv('FromContain'), has('QCell') && iv('QCell') !== '' && 'QCell: ' + iv('QCell'), has('Plug Location') && iv('Plug Location') !== '' && t('Plug Location') + ': ' + iv('Plug Location')].filter(Boolean);
  if (from.length) info.push(h('div', { class: 'iline red', text: from.join('  |  ') }));
  const sz = has('tamaño / size') ? '' : has('Size') && iv('Size') !== '' ? t('Finished size') + ': ' + iv('Size') : '';
  const l2 = [sz, has('Casa / Greenhouse') && iv('Casa / Greenhouse') !== '' && t('Location') + ': ' + iv('Casa / Greenhouse')].filter(Boolean);
  if (l2.length) info.push(h('div', { class: 'iline', text: l2.join('  |  ') }));
  if (isPlug && iv('Plug Type')) info.push(h('div', { class: 'iline', text: iv('Plug Type') }));
  const flats = Number(iv('Qty of flats')), plugsN = Math.round(flats * Number(iv('tamaño / size')));
  const showFlats = isPlug && flats > 0 && plugsN > 0;
  if (has('Goal') && iv('Goal') !== '') info.push(h('div', { class: 'iline', text: t('Goal') + ': ' + iv('Goal') + (showFlats ? '   |  plantar ' + flats + ' flats (' + fmtNum(plugsN) + ' plugs)' : '') }));
  const bot = botF.filter(f => iv(f.k) !== '' && !(showFlats && f.k === 'Qty of flats')).map(f => h('div', { class: 'iline sm', text: (f.k === 'Assortment' ? t('Asst') : t(f.label)) + ': ' + dt(iv(f.k)) }));
  const main = fields.filter(f => !f.hide && !topF.includes(f) && !botF.includes(f)), more = [];
  const body = h('div', { class: 'body' }, info.length ? h('div', { class: 'info' }, info) : null, h('div', { class: 'grp' }, main.map(mk)), bot.length ? h('div', { class: 'info bot' }, bot) : null);
  if (more.length) body.append(h('details', { class: 'grp' }, h('summary', { text: 'More fields' }), more.map(mk)));
  const err = h('p', { class: 'err', style: 'padding:0 14px', role: 'alert' });
  const save = h('button', { class: 'btn primary', type: 'button', onclick: () => {
    for (const f of fields) if (f.type === 'date' && inputs[f.k]) vals[f.k] = inputs[f.k].value;
    const bad = fields.filter(f => f.req && !f.ro && !hiddenNow(f) && !String(vals[f.k] ?? '').trim());
    Object.entries(flds).forEach(([k, e]) => e.classList.toggle('bad', bad.some(f => f.k === k)));
    if (bad.length) { err.textContent = t('Please fill: ') + bad.map(f => t(f.label)).join(', '); return; }
    const out = {}; for (const f of fields) { if (hiddenNow(f)) continue; const v = vals[f.k]; if (v !== '' && v != null) out[f.k] = typeof v === 'string' ? v.trim() : v; }
    close(); onSave(out);
  } }, 'Save');
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: title }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')),
    body, err, h('footer', {}, h('button', { class: 'btn', type: 'button', onclick: close }, 'Cancel'), save));
  vis();
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden';
  ov.onclick = e => { if (e.target === ov) close(); };
  if (form) { const rdi = inputs['Ready Date']; if (rdi) rdi.addEventListener('input', () => { form.userReady = true; }); }
  return close;
}
function backToList() {
  if (view().kind === 'addition') return;
  U.sel = null; $('#app').classList.remove('phone-detail'); renderList(); renderDetail();
}
const RK = 'ctg_recent_fc';
function recentPut(vals) { try { const fc = vals['Forecast #']; if (!fc) return; const m = JSON.parse(localStorage.getItem(RK) || '{}'); m[fc] = vals; const ks = Object.keys(m); if (ks.length > 60) delete m[ks[0]]; localStorage.setItem(RK, JSON.stringify(m)); } catch (e) { /* ignore */ } }
function recentGet(fc) { try { return fc ? JSON.parse(localStorage.getItem(RK) || '{}')[fc] : null; } catch (e) { return null; } }
function openForm(id, prefill, opts = {}) {
  const def = FORMS[id], base = { ...FORM_DEFAULTS(), ...prefill };
  if (def.fields.some(f => f.k === 'Forecast #') && !base['Forecast #']) base['Forecast #'] = nowStamp();
  if (def.fields.some(f => f.k === 'Employee') && !base.Employee && S.user) base.Employee = S.user.name; // logged-in name pre-entered
  if (def.fields.some(f => f.k === 'Size') && !base.Size && base['Choose Plant'] && S.L.ddSize[norm(base['Choose Plant'])]) base.Size = S.L.ddSize[norm(base['Choose Plant'])];
  if (def.fields.some(f => f.k === 'Ready Date') && !base['Ready Date'] && base['Choose Plant']) { const rd = readyDate(S.L, base['Choose Plant'], base['Plant Date'], def.target === 'gfFin'); if (rd) base['Ready Date'] = rd; }
  if (def.target === 'gfPlugLabels' || def.target === 'gfFinLabels') Object.assign(base, recentGet(base['Forecast #']) || {}, { 'Choose Plant': base['Choose Plant'] });
  const form = { fields: def.fields, userReady: !!prefill['Ready Date'] };
  const save = vals => { recentPut(vals); addRecord(def.target, vals, opts.sentKey, opts.landing || def.landing); if (opts.after) opts.after(); backToList(); };
  openSheet({ title: def.title, fields: def.fields, values: base, form, onSave: vals => {
    // + Addition on the flagging tabs: own cuttings while URCs are coming, same question as when flagging. "No" goes back to the filled-in form.
    const d = /FlagAdd$/.test(def.target) && vals['From Contain'] === 'Cutting' && S.L.dd.byDesc.get(norm(vals['Choose Plant'])), w = d ? urcFor(S.L, d.p, vals['Plant Date']) : '';
    if (w) urcAsk({ _urc: w }, 'Do you still want to flag our own cuttings?', 'Yes, flag anyway', () => save(vals), () => openForm(id, vals, opts)); else save(vals);
  } });
  if (def.target === 'gfPlugLabels' && base['Forecast #'] && !base[def.fields[1].k]) { // pre-fill Quantity with the qty planted
    api.call('qty', { fc: base['Forecast #'] }, S.user && S.user.token).then(r => {
      const inp = r && r.qty !== '' && r.qty != null && document.querySelector('#overlay input[type=number]');
      if (inp && inp.value === '') { inp.value = r.qty; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    }).catch(() => {});
  }
}

// ---------------- chrome ----------------
const PILL = { saved: 'Saved', saving: 'Saving…', offline: 'Offline – will send later', err: 'Problem – tap to retry' };
function renderPill() {
  const p = $('#pill'); p.className = 'pill ' + (S.status === 'saved' ? '' : S.status);
  $('#pillText').textContent = t(PILL[S.status]) + (S.status === 'offline' && S.queue.length ? ' (' + S.queue.length + ')' : '');
  p.title = S.lastErr || '';
}
// ---------- current users / duplicate login ----------
const hmPT = ms => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' });
export function askDuplicate(others, mine, signOut) {
  const who = others.map(u => u.name + ' (' + t('since') + ' ' + hmPT(u.since) + ')').join(', ');
  choose(t('This account is already logged in'), (mine.email ? mine.email + ' – ' : '') + t('already logged in on another device today') + ': ' + who + '. ' + t('Continue anyway?'),
    [{ label: t('Yes, continue'), run: () => {} }, { label: t('No, sign out'), run: () => signOut() }]);
}
export function showUsers() {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const draw = () => {
    const us = (S.pres && S.pres.users) || [], body = ov.querySelector('.body'); if (!body) return; body.textContent = '';
    if (!us.length) body.append(h('p', { class: 'hint', text: t('No one logged in yet today.') }));
    us.forEach(u => body.append(h('div', { class: 'urow' + (u.dup ? ' dup' : '') },
      h('b', { text: u.name + (u.me ? ' (' + t('you') + ')' : '') }), h('span', { text: u.email || t('no Google account set') }),
      h('span', { text: t('Logged in') + ' ' + hmPT(u.since) + ' · ' + t('last seen') + ' ' + hmPT(u.last) }),
      u.dup ? h('span', { class: 'dtag', text: '⚠ ' + t('Same account logged in on more than one device') }) : null)));
  };
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: t('Current users') }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')),
    h('div', { class: 'body' }));
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) close(); };
  draw(); presence('ping').then(draw);
}
// same line-icon style as the tab icons (24 box, 2px round stroke)
const infoIcon = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6v.1"/>'; return s; };
// "i" button next to the list title: what this list shows (filter conditions copied from the AppSheet slice) and how it is sorted
function viewInfo(v) {
  const es = getLang() === 'es', T = (en, s) => es ? s : en, C = context();
  const d15 = fmtDate(addDays(C.today, -15)), d45 = fmtDate(addDays(C.today, -45)), d28 = fmtDate(addDays(C.today, -28));
  const wk = C.week, pw = C.prevWeek;
  const R = [], S1 = [];
  const notPl = T('Not planted yet first, then by Genus (A-Z).', 'Primero lo no plantado, luego por Genus (A-Z).');
  const notTr = T('By Genus (A-Z). Lines marked "On planting tab", "Not planting" or "Delayed" come last.', 'Por Genus (A-Z). Las líneas con "En la pestaña de plantar", "No se planta" o "Atrasada" van al final.');
  let sort = notPl;
  const noReasonP = T('"Reason why not planted" is empty.', '"Reason why not planted" está vacío.');
  const noReasonF = T('"Reason why not flagged" is empty.', '"Reason why not flagged" está vacío.');
  switch (v.id) {
    case 'incVendors': R.push(T('Every incoming vendor. Tap a vendor to mark it confirmed (or not).', 'Todos los proveedores de Incoming. Toca un proveedor para marcarlo como confirmado (o no).')); sort = T('Vendor name (A-Z).', 'Nombre del proveedor (A-Z).'); break;
    case 'urcPrio': R.push(T('Incoming Week = ' + wk + '.', 'Incoming Week = ' + wk + '.'), noReasonP, T('Goal is not 0 (lines with Goal 0 have nothing to plant and are hidden).', 'Goal no es 0 (las líneas con Goal 0 no tienen nada que plantar y están ocultas).'), T('Timestamp is within the last 6 months.', 'El Timestamp es de los últimos 6 meses.'), T('Vendor = ' + (C.urcVendors[0] || '(none chosen yet)') + '.', 'Vendor = ' + (C.urcVendors[0] || '(ninguno elegido todavía)') + '.'));
      sort = T('URC Priority (1 first, no priority last), then not planted first, then Genus.', 'URC Priority (1 primero, sin prioridad al final), luego lo no plantado, luego Genus.'); break;
    case 'planIncoming': R.push(noReasonP, T('Goal is not 0 (lines with Goal 0 have nothing to plant and are hidden).', 'Goal no es 0 (las líneas con Goal 0 no tienen nada que plantar y están ocultas).'), T('Timestamp is within the last 6 months.', 'El Timestamp es de los últimos 6 meses.'),
      T('Either: Incoming Week = ' + wk + ' AND the vendor is confirmed (or the row is already planted).', 'O bien: Incoming Week = ' + wk + ' Y el proveedor está confirmado (o la fila ya está plantada).'),
      T('Or: Incoming Week = ' + pw + ' (last week).', 'O bien: Incoming Week = ' + pw + ' (semana pasada).')); break;
    case 'incAudit': R.push(T('Incoming Week = ' + pw + ' (last week).', 'Incoming Week = ' + pw + ' (semana pasada).'), T('Not planted on the app.', 'No plantado en la app.'), noReasonP, T('Goal is not 0 (lines with Goal 0 have nothing to plant and are hidden).', 'Goal no es 0 (las líneas con Goal 0 no tienen nada que plantar y están ocultas).'), T('Timestamp is within the last 6 months.', 'El Timestamp es de los últimos 6 meses.')); break;
    case 'flagPlugs': R.push(T('From Contain = Cutting.', 'From Contain = Cutting.'), T('Inputs on Order is not more than Goal.', 'Inputs on Order no es mayor que Goal.')); sort = notTr; break;
    case 'flagUrc': R.push(T('From Contain = URC.', 'From Contain = URC.'), T('Inputs on Order is less than 85% of Goal.', 'Inputs on Order es menos del 85% de Goal.')); sort = notTr; break;
    case 'flagFinished': R.push(T('All finished-flagging rows (no filter).', 'Todas las filas de marcar Finished (sin filtro).')); sort = notTr; break;
    case 'planPlugs': R.push(T('Plant Date is ' + d15 + ' or later (last 15 days and future).', 'Plant Date es ' + d15 + ' o posterior (últimos 15 días y futuro).'), noReasonF); break;
    case 'plugsAudit': R.push(T('Plant Date is before ' + d15 + ' and after ' + d45 + '.', 'Plant Date es antes del ' + d15 + ' y después del ' + d45 + '.'), noReasonF); break;
    case 'finAudit': R.push(T('Plant Date is before ' + d15 + ' and after ' + d45 + '.', 'Plant Date es antes del ' + d15 + ' y después del ' + d45 + '.'), noReasonF); break;
    case 'planFinished': R.push(T('Size is not 2in.', 'Size no es 2in.'), T('Plant Date is ' + d15 + ' or later.', 'Plant Date es ' + d15 + ' o posterior.'), noReasonF); break;
    case 'plant2in': R.push(T('Size = 2in.', 'Size = 2in.'), T('Plant Date is ' + d15 + ' or later.', 'Plant Date es ' + d15 + ' o posterior.'), noReasonF); break;
    case 'addLabels': R.push(T('Planted on the app.', 'Plantado en la app.'), T('Actual Plant Date is ' + d28 + ' or later (last 28 days).', 'Actual Plant Date es ' + d28 + ' o posterior (últimos 28 días).'),
      T('Not Primera Plantation, and the variety does not contain "HB".', 'No es Primera Plantation, y la variedad no contiene "HB".'));
      sort = T('Label not added first, then Location planted, Actual Plant Date, Genus.', 'Primero sin etiqueta añadida, luego Location planted, Actual Plant Date, Genus.'); break;
    default: break;
  }
  if (v.chips) { const on = (CHIPS[v.chips] || []).filter(n => C.on(v.chips, n)); S1.push(on.length ? T('Filter buttons switched on: ', 'Botones de filtro activados: ') + on.join(', ') + '.' : T('No filter buttons switched on (they narrow the list further).', 'Ningún botón de filtro activado (reducen más la lista).')); }
  if (U.q) S1.push(T('Search: "', 'Búsqueda: "') + U.q + '".');
  const all = v.table ? (S.tables[v.table] || []).length : 0;
  return { R, S1, sort, all };
}
function showViewInfo(v) {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const I = viewInfo(v), es = getLang() === 'es';
  const ul = (title, items) => items.length ? h('div', { class: 'grp vinfo' }, h('h3', { text: title }), h('ul', {}, items.map(x => h('li', { text: x })))) : null;
  const body = h('div', { class: 'body' },
    ul(es ? 'Esta lista muestra las filas donde' : 'This list shows rows where', I.R),
    ul(es ? 'Orden' : 'Sorted by', [I.sort]), ul(es ? 'Ahora además' : 'Also right now', I.S1),
    I.all ? h('p', { class: 'hint', text: (es ? 'Se muestran ' : 'Showing ') + fmtNum(U.rows.length) + (es ? ' de ' : ' of ') + fmtNum(I.all) + (es ? ' filas de esta tabla.' : ' rows in this table.') }) : null);
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: viewTitle(v) }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')), body);
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) close(); };
}
// account circle: green number = unread What's new lines, red dot = same account on more than one device (also read out in the label)
function renderNews() {
  const ub = $('#userBtn'); if (!ub) return; const n = newsCount(), dup = !!myDup(); let b = ub.querySelector('.newsn');
  if (n && !b) ub.append(b = h('span', { class: 'newsn', 'aria-hidden': 'true' }));
  if (b) { if (n) b.textContent = n; else b.remove(); }
  ub.classList.toggle('alert', dup); ub.classList.toggle('news', !!n);
  ub.setAttribute('aria-label', t('User menu') + (n ? ' – ' + n + ' ' + t(n === 1 ? 'update' : 'updates') : '') + (dup ? ' – ' + t('Same account logged in on more than one device') : ''));
}
function showNews() {
  const ov = $('#overlay'), seen = newsSeen(), es = getLang() === 'es';
  const esc = e => { if (e.key === 'Escape') close(); };
  const close = () => { ov.hidden = true; ov.textContent = ''; ov.onclick = null; document.body.style.overflow = ''; document.removeEventListener('keydown', esc); $('#userBtn').focus(); };
  const x = h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Close'), onclick: close }, '✕');
  const list = h('ul', { class: 'grp news' }, WHATS_NEW.map(u => h('li', { class: u.n > seen ? 'new' : '' }, h('span', { text: es ? u.es : u.en }),
    h('time', { text: new Date(u.d + 'T12:00:00').toLocaleDateString(es ? 'es-US' : 'en-US', { month: 'short', day: 'numeric' }) }))));
  newsRead(); renderNews();
  ov.textContent = ''; ov.append(h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t("What's new") }, h('header', {}, h('h2', { text: t("What's new") }), x), h('div', { class: 'body' }, list)));
  ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) close(); }; document.addEventListener('keydown', esc); x.focus();
}
function renderDup() {
  const b = $('#dupbar'); if (!b) return; const d = myDup();
  b.hidden = !d; b.textContent = ''; const ap = $('#app'); if (ap) ap.classList.toggle('hasdup', !!d);
  renderNews();
  if (d) { const o = (S.pres.users || []).filter(u => !u.me && (d.with || []).includes(u.dev)); b.append(t('⚠ This account is logged in on more than one device'), h('small', { text: o.map(u => u.name + ' · ' + hmPT(u.since)).join(', ') + ' – ' + t('tap to see') })); b.onclick = showUsers; }
}

// loading plant: small animated plant + text (CSS .plantload); sm = no box, for inside sheets
export const waitBox = (text, sm) => h('div', { class: 'plantload' + (sm ? ' sm' : ''), role: 'status' }, h('span', { text }));

// ---------------- report: devices and names (from the Sessions tab) ----------------
export async function showDevices() {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const body = h('div', { class: 'body audit' });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: t('Devices and names') }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')), body);
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) close(); };
  const hm = ts => { const m = /(\d\d):(\d\d)/.exec(String(ts).slice(11)); return m ? (+m[1] % 12 || 12) + ':' + m[2] + (+m[1] < 12 ? ' am' : ' pm') : ''; };
  async function load() {
    body.textContent = ''; body.append(waitBox(t('Checking…')));
    let r; try { r = await api.call('sessionReport', {}, S.user.token); } catch (e) { r = { error: 'net' }; }
    body.textContent = '';
    if (!r || r.error) { body.append(h('p', { class: 'hint', text: r && r.error && r.error !== 'net' ? r.error : t('The report needs a connection.') }), h('div', { class: 'ahead' }, h('button', { class: 'btn', type: 'button', onclick: load }, t('Rescan')))); return; }
    body.append(h('div', { class: 'ahead' }, h('small', { text: t('Last 14 days. Each app open or sign-in is one session. Times are Pacific.') }), h('button', { class: 'btn', type: 'button', onclick: load }, '↻ ' + t('Rescan'))));
    const ymd = ts => String(ts).slice(0, 10), yday = addDays(r.today, -1);
    const dayLbl = ts => { const d = ymd(ts); if (d === r.today) return t('Today'); if (d === yday) return t('Yesterday'); const m = /^(\d+)-(\d+)-(\d+)$/.exec(d); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'es', { weekday: 'short', month: 'short', day: 'numeric' }) : ''; };
    const full = ts => ts ? dayLbl(ts) + (ymd(ts) === r.today || ymd(ts) === yday ? ' ' : ' · ') + hm(ts) : '—';
    const flagged = r.devices.filter(d => d.flag);
    body.append(h('h3', { text: t('More than one name today') + ' (' + fmtNum(flagged.length) + ')' }), h('p', { class: 'hint', text: t('A device used by 2 or more names today. This can be normal on a shared tablet. Check that records have the right name.') }));
    if (!flagged.length) body.append(h('p', { class: 'hint', text: t('No device had more than one name today.') }));
    const card = d => {
      const tk = {}; d.today.forEach(x => { tk[x.name.toLowerCase()] = x; });
      const people = d.names.slice().sort((a, b) => (tk[b.name.toLowerCase()] ? 1 : 0) - (tk[a.name.toLowerCase()] ? 1 : 0) || (a.last < b.last ? 1 : -1));
      return h('div', { class: 'dev' + (d.flag ? ' flag' : '') },
        h('div', { class: 'devhead' },
          h('div', { class: 'devtype' }, d.type || t('Device'), d.flag ? h('span', { class: 'devbadge', text: fmtNum(d.today.length) + ' ' + t('names today') }) : null),
          h('code', { class: 'devid', text: d.dev }),
          h('div', { class: 'devsub', text: fmtNum(d.sessions) + ' ' + (d.sessions === 1 ? t('session') : t('sessions')) + ' · ' + t('last') + ': ' + full(d.last) })),
        people.map(p => { const x = tk[p.name.toLowerCase()];
          return h('div', { class: 'dper' },
            h('div', { class: 'dpl' }, h('b', { text: p.name }), p.email ? h('span', { text: p.email }) : null),
            h('div', { class: 'dpr' }, h('span', { class: x ? 'dtoday' : 'dold', text: x ? t('Today') + ' ' + hm(x.first) + (x.last !== x.first ? '–' + hm(x.last) : '') : t('last') + ': ' + full(p.last) }), h('span', { text: fmtNum(p.n) + '× · ' + t('14 days') }))); }));
    };
    flagged.forEach(d => body.append(card(d)));
    const rest = r.devices.filter(d => !d.flag);
    body.append(h('h3', { text: t('Other devices') + ' (' + fmtNum(rest.length) + ')' }));
    if (!rest.length) body.append(h('p', { class: 'hint', text: t('Nothing here yet.') }));
    rest.forEach(d => body.append(card(d)));
  }
  load();
}

// ---------------- audit: double submissions ----------------
// Exact copies (same second + plant + qty + email) can be deleted (the first copy stays; the full row is archived in Audit_Deleted first).
// Near doubles are shown for looking only. Online only; the server re-checks every row before it deletes.
export async function showAudit() {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const body = h('div', { class: 'body audit' });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: t('Audit double submissions') }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')), body);
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) close(); };
  const kindName = k => k === 'plug' ? t('Plug planting records') : t('Planting records');
  const line = (o, cls, tag) => h('div', { class: 'arow ' + (cls || '') },
    h('span', { class: 'atag', text: tag }), h('b', { text: o.plant + ' × ' + o.qty }), h('span', { text: o.ts + ' · ' + (o.email || '—') + ' · ' + t('Row') + ' ' + o.row }));
  async function scan() {
    body.textContent = ''; body.append(waitBox(t('Checking…')));
    let r; try { r = await api.call('auditScan', {}, S.user.token); } catch (e) { r = { error: 'net' }; }
    body.textContent = '';
    if (!r || r.error) { body.append(h('p', { class: 'hint', text: r && r.error && r.error !== 'net' ? r.error : t('The audit needs a connection.') }), h('div', { class: 'ahead' }, h('button', { class: 'btn', type: 'button', onclick: scan }, t('Rescan')))); return; }
    body.append(h('div', { class: 'ahead' }, h('small', { text: t('Scanned: last 1,500 rows of each tab') }), h('button', { class: 'btn', type: 'button', onclick: scan }, '↻ ' + t('Rescan'))));
    body.append(h('h3', { text: t('Exact copies') + ' (' + fmtNum(r.exact.length) + ')' }), h('p', { class: 'hint', text: t('Same second, plant, quantity and email. The first copy is always kept.') }));
    if (!r.exact.length) body.append(h('p', { class: 'hint', text: t('No exact copies found.') }));
    r.exact.forEach(g => {
      const box = h('div', { class: 'agrp' }, h('div', { class: 'ak', text: kindName(g.kind) }), line({ plant: g.plant, qty: g.qty, ts: g.ts, email: g.email, row: g.keep }, 'keep', t('Keep')));
      g.copies.forEach(c => {
        const row = line(c, 'extra', t('Extra copy')), act = h('div', { class: 'aact' });
        const idle = () => { act.textContent = ''; act.append(h('button', { class: 'btn danger', type: 'button', onclick: ask }, '🗑 ' + t('Delete extra copy'))); };
        const ask = () => { act.textContent = ''; act.append(h('button', { class: 'btn danger', type: 'button', onclick: go }, t('Yes, delete this copy')), h('button', { class: 'btn', type: 'button', onclick: idle }, t('Cancel'))); };
        const go = async () => {
          act.textContent = ''; act.append(waitBox(t('Checking…'), true));
          let x; try { x = await api.call('auditDelete', { kind: g.kind, row: c.row, ts: c.ts, plant: c.plant, qty: c.qty, email: c.email }, S.user.token); } catch (e) { x = { error: t('The audit needs a connection.') }; }
          if (x && x.ok) { toast(t('Deleted. A copy was saved in the Audit_Deleted tab.')); scan(); }
          else { act.textContent = ''; act.append(h('span', { class: 'dtag', text: (x && x.error) || 'Error' }), h('button', { class: 'btn', type: 'button', onclick: scan }, t('Rescan'))); }
        };
        idle(); row.append(act); box.append(row);
      });
      body.append(box);
    });
    body.append(h('h3', { text: t('Possible doubles (look only)') + ' (' + fmtNum(r.near.length) + ')' }), h('p', { class: 'hint', text: t('Same plant and quantity within 30 minutes. These can be real, so they cannot be deleted here.') }));
    if (!r.near.length) body.append(h('p', { class: 'hint', text: t('No possible doubles found.') }));
    r.near.forEach(n => body.append(h('div', { class: 'agrp' }, h('div', { class: 'ak', text: kindName(n.kind) + ' · ' + n.mins + ' ' + t('minutes apart') }), line(n.a, '', '1'), line(n.b, '', '2'))));
  }
  scan();
}
export function openMenu() {
  const m = $('#menu'); m.textContent = '';
  m.append(h('div', { class: 'info', text: tSignedIn(S.user ? S.user.name : '') }));
  if (S.user && S.user.email) m.append(h('div', { class: 'info', text: tGoogle(S.user.email) }));
  else if (((S.L.lists || {}).tabletEmail || []).length) m.append(h('button', { type: 'button', onclick: () => { m.hidden = true; askTablet(true); } }, tTablet(S.tablet)));
  if (S.loadedAt) m.append(h('div', { class: 'info', text: tLoaded(new Date(S.loadedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) }));
  if (S.lastErr) m.append(h('div', { class: 'errl', text: S.lastErr }));
  const nn = newsCount();
  m.append(h('button', { type: 'button', onclick: () => { m.hidden = true; showNews(); } }, t("What's new"), nn ? h('span', { class: 'newsn' }, String(nn)) : null),
    h('button', { type: 'button', onclick: () => { m.hidden = true; applyLang(getLang() === 'es' ? 'en' : 'es'); } }, t('Language') + ': ' + (getLang() === 'es' ? 'Español → English' : 'English → Español')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; showUsers(); } }, t('Current users'), myDup() ? h('span', { class: 'mdot', 'aria-hidden': 'true' }) : null), // same red dot as on the account circle
    h('button', { type: 'button', onclick: () => startPick() }, t('Give feedback')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; showDevices(); } }, t('Devices and names')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; showAudit(); } }, t('Audit double submissions')),
    h('a', { class: 'menulink', href: 'https://cascadetropicals.github.io/ctg-dash-app/' }, t('Open CTG Dash')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; refreshNow(); } }, 'Refresh now'),
    h('button', { type: 'button', onclick: () => { m.hidden = true; logout(); } }, 'Switch user'));
  m.hidden = false;
  setTimeout(() => document.addEventListener('click', function f(e) { if (!m.contains(e.target)) { m.hidden = true; } document.removeEventListener('click', f); }, { once: true }), 0);
}
function renderWho() {
  const w = $('#whoami'); if (!w) return; const mail = S.user && (S.user.email || S.tablet) || '';
  w.textContent = ''; w.hidden = !S.user;
  if (S.user) w.append(h('b', { text: S.user.name }), mail ? h('span', { text: mail }) : h('span', { class: 'warn', text: t('no Google account set') }));
}
let rafR = 0;
function renderAll() { renderWho(); renderDup(); computeCounts(); renderTabs(); renderChips(); renderList(); renderDetail(); renderPill(); const u = S.user && S.user.name; $('#userInit').textContent = u ? u[0].toUpperCase() : '?'; }
export function mount() {
  $('#search').addEventListener('input', e => { U.q = e.target.value; U.limit = 60; $('#clearSearch').hidden = !U.q; renderList(); });
  $('#clearSearch').addEventListener('click', () => { U.q = ''; $('#search').value = ''; $('#clearSearch').hidden = true; renderList(); });
  $('#syncBtn').addEventListener('click', () => { $('#syncBtn').classList.add('spin'); refreshNow().finally(() => $('#syncBtn').classList.remove('spin')); });
  initFeedback({ h, compress: fbCompress, camIcon: fbCam, waitBox, screenName: () => t(view().name) });
  $('#fbBtn').addEventListener('click', () => startPick());
  $('#pill').addEventListener('click', () => refreshNow());
  $('#userBtn').addEventListener('click', e => { e.stopPropagation(); const mm = $('#menu'); if (mm && !mm.hidden) { mm.hidden = true; return; } openMenu(); });
  addEventListener('resize', () => { if (wide()) $('#app').classList.remove('phone-detail'); });
  try { matchMedia('(min-width:900px)').addEventListener('change', () => renderTabs()); } catch (e) { /* old browsers */ }
  subscribe(what => {
    if (what === 'status') return renderPill();
    cancelAnimationFrame(rafR); rafR = requestAnimationFrame(() => {
      renderWho(); renderDup(); const top = $('#list').scrollTop; computeCounts(); renderTabs(); renderChips();
      const n = Math.max(U.limit, 60); U.limit = n; renderList(); $('#list').scrollTop = top; renderDetail(); renderPill();
    });
  });
  renderAll();
  fbNoteDay(); setInterval(fbTick, FB.CHECK_MS);
}
export const refreshUI = () => renderAll();
// static texts in index.html carry data-t (text) / data-tp (placeholder) / data-ta (aria-label) with the English original
export function translateStatic() {
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(e => { e.setAttribute('placeholder', t(e.dataset.tp)); });
  document.querySelectorAll('[data-ta]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.ta)); });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())));
}
export function applyLang(l) {
  setLang(l); translateStatic(); if (window.__fbLang) window.__fbLang();
  if (S.user && !$('#app').hidden) { renderAll(); }
}

// ---------------- feedback popup (with the sender's name, short, about once a month) ----------------
// All limits are constants here. The questions and their texts live in the backend (FEEDBACK block in PlantingApi.gs).
// The signed-in name is sent with the answer (G, 25 Dec), so we know whom to ask. Cooldown lives only in this browser.
const FB = {
  AUTO: true,         // true = automatic monthly popup is on (the Feedback button always works, see feedback.js). false = button only.
  MIN_DAYS: 3,        // asked only after the app was used on this many different days
  COOLDOWN_DAYS: 30,  // after an answer: no popup for this long
  SNOOZE_DAYS: 7,     // after "Not now": ask again after this long
  MAX_DISMISS: 2,     // after this many "Not now" in a month: skip until next month
  DELAY_MS: 8000,     // never in the first seconds after opening the app
  CHECK_MS: 5000,     // how often the quiet-moment check runs
  MAX_PHOTOS: 3,      // photos or screenshots per answer
  PHOTO_EDGE: 1400,   // longest side in pixels after the app shrinks the picture
  PHOTO_QUALITY: 0.78 // JPEG quality (a picture ends up around 200 to 400 KB)
};
const FBK = { last: 'feedbackLastAnswered', snooze: 'feedbackSnoozeUntil', dismiss: 'feedbackDismissCount', month: 'feedbackDismissMonth', days: 'daysUsed' };
const fbGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const fbSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked: the once-per-session guard still applies */ } };
const fbMonth = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const fbStart = Date.now();
let fbShown = false;
// Shrinks a picked, pasted or dropped picture to a JPEG (keeps uploads small and works for iPhone HEIC too)
function fbCompress(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const k = Math.min(1, FB.PHOTO_EDGE / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), hh = Math.max(1, Math.round(img.naturalHeight * k));
        const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); x.drawImage(img, 0, 0, w, hh);
        const d = c.toDataURL('image/jpeg', FB.PHOTO_QUALITY); URL.revokeObjectURL(url); res({ b64: d.split(',')[1], url: d });
      } catch (e) { URL.revokeObjectURL(url); rej(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}
const fbCam = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'; return s; };
export function fbNoteDay() { const d = todayISO(), a = fbGet(FBK.days, []); if (!a.includes(d)) { a.push(d); fbSet(FBK.days, a.slice(-10)); } }
function fbDismissed() {
  if (fbGet(FBK.month, '') !== fbMonth()) { fbSet(FBK.month, fbMonth()); fbSet(FBK.dismiss, 0); }
  const n = fbGet(FBK.dismiss, 0) + 1; fbSet(FBK.dismiss, n);
  const d = new Date(); fbSet(FBK.snooze, n >= FB.MAX_DISMISS ? new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() : Date.now() + FB.SNOOZE_DAYS * 86400000);
}
function fbAnswered() { fbSet(FBK.last, Date.now()); fbSet(FBK.dismiss, 0); fbSet(FBK.snooze, 0); }
function fbDue() {
  const ov = $('#overlay');
  return FB.AUTO && !fbShown && S.user && S.loaded && !S.lastErr && S.status !== 'saving' && !document.hidden && navigator.onLine !== false
    && Date.now() - fbStart > FB.DELAY_MS && fbGet(FBK.days, []).length >= FB.MIN_DAYS
    && Date.now() - fbGet(FBK.last, 0) > FB.COOLDOWN_DAYS * 86400000 && Date.now() > fbGet(FBK.snooze, 0)
    && (fbGet(FBK.month, '') !== fbMonth() || fbGet(FBK.dismiss, 0) < FB.MAX_DISMISS)
    && ov && ov.hidden && !U.sel && !isPicking();
}
window.__fbTest = { FB, fbDue: () => fbDue(), tick: () => fbTick() }; // test hook (no effect for users)
export function fbTick() { if (fbDue()) showFeedback(true); }
export async function showFeedback(auto) {
  const ov = $('#overlay'); if (!ov || !ov.hidden) return;
  if (auto) fbShown = true;
  let cfg; try { cfg = await api.call('feedbackCfg', { lang: getLang() }); if (!cfg || !cfg.q) throw new Error('cfg'); } catch (e) { if (!auto) toast(t('Could not load. Try again.')); return; }
  const prev = document.activeElement; let step = 0, busy = false, done = false, err = '', lang = getLang();
  const ans = {}; cfg.q.forEach(q => { ans[q.id] = q.type === 'text' ? '' : { s: null, n: '' }; });
  const photos = [], FINE = window.matchMedia && matchMedia('(pointer:fine)').matches;
  const has = () => photos.length > 0 || cfg.q.some(q => q.type === 'text' ? String(ans[q.id]).trim() : ans[q.id].s);
  // one hidden file input that lives outside the popup so a tap on any "Add photo" button opens the camera / photo library at once
  const fin = h('input', { type: 'file', accept: 'image/*', multiple: '', tabindex: '-1', 'aria-hidden': 'true', style: 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0' }); document.body.append(fin);
  const addFiles = async list => {
    const imgs = [...list].filter(f => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name || '')); if (!imgs.length || busy || done) return;
    err = ''; let over = false;
    for (const f of imgs) { if (photos.length >= FB.MAX_PHOTOS) { over = true; break; } try { photos.push(await fbCompress(f)); } catch (e) { err = t('Could not read this image.'); } }
    if (over) err = t('Up to 3 photos.'); step = cfg.q.length - 1; draw();
  };
  fin.onchange = () => { const fl = [...fin.files]; fin.value = ''; addFiles(fl); };
  const onPaste = e => { const fl = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^image\//.test(f.type)); if (fl.length) { e.preventDefault(); addFiles(fl); } };
  const picBtn = small => h('button', { type: 'button', class: 'fbadd' + (small ? ' small' : ''), onclick: () => fin.click() }, fbCam(), h('span', { text: small && photos.length ? t('Photos') + ' (' + photos.length + ')' : t('Add photo or screenshot') }));
  const picBlock = () => h('div', { class: 'fbpics' },
    photos.length < FB.MAX_PHOTOS ? picBtn(false) : null,
    photos.length ? h('div', { class: 'fbth' }, photos.map((p, i) => h('div', { class: 'fbph' }, h('img', { src: p.url, alt: t('Photo') + ' ' + (i + 1) }), h('button', { type: 'button', 'aria-label': t('Remove photo'), onclick: () => { photos.splice(i, 1); draw(); } }, '✕')))) : null,
    FINE ? h('div', { class: 'fbhint', text: t('You can also paste or drop a screenshot here.') }) : null);
  const close = (dismissed) => { document.removeEventListener('keydown', key, true); document.removeEventListener('paste', onPaste, true); fin.remove(); ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; if (dismissed && auto && !done) fbDismissed(); if (prev && prev.focus) { try { prev.focus(); } catch (e) { /* ignore */ } } };
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key === 'Tab') { const f = [...ov.querySelectorAll('button,textarea,summary,input')].filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  };
  const send = async skipText => {
    if (busy) return; if (skipText) { const q3 = cfg.q.find(q => q.type === 'text'); if (q3) ans[q3.id] = ''; }
    if (!has()) { close(true); return; }
    busy = true; err = ''; draw();
    try {
      const r = await api.call('feedback', { lang, ver: CONFIG.VERSION, name: (S.user && S.user.name) || '', a: ans, photos: photos.map(p => p.b64) }, (S.user && S.user.token) || '');
      if (!r || !r.ok) throw new Error((r && r.error) || 'fail');
      done = true; busy = false; fbAnswered(); draw(); setTimeout(() => { if (ov.querySelector('.fbthanks')) close(false); }, 3000);
    } catch (e) { busy = false; err = t('Could not send. Try again.'); draw(); }
  };
  const draw = () => {
    ov.textContent = '';
    const q = cfg.q[step], last = step === cfg.q.length - 1, body = h('div', { class: 'body' });
    if (done) body.append(h('p', { class: 'fbq fbthanks', role: 'status', text: t('Thank you. This helps us improve the app.') }));
    else if (busy) body.append(waitBox(t('Sending…'), true));
    else {
      body.append(h('p', { class: 'fbq', id: 'fbq', text: q.text }));
      if (q.type === 'scale') {
        const a = ans[q.id];
        body.append(h('div', { class: 'fbs', role: 'group', 'aria-labelledby': 'fbq' }, cfg.scale.map((lab, i) => h('button', { type: 'button', class: a.s === i + 1 ? 'on' : '', 'aria-pressed': String(a.s === i + 1), 'aria-label': (i + 1) + ' – ' + lab, text: String(i + 1), onclick: () => { a.s = a.s === i + 1 ? null : i + 1; draw(); } }))),
          h('div', { class: 'fbl' }, h('span', { text: cfg.scale[0] }), h('span', { text: cfg.scale[cfg.scale.length - 1] })),
          h('div', { class: 'fbsel', 'aria-live': 'polite', text: a.s ? cfg.scale[a.s - 1] : '' }));
        const ta = h('textarea', { rows: '2', maxlength: String(cfg.q[cfg.q.length - 1].max || 500), 'aria-label': t('Add a note'), oninput: e => { a.n = e.target.value; } }); ta.value = a.n;
        body.append(h('details', Object.assign({ class: 'grp' }, a.n ? { open: '' } : {}), h('summary', { text: '+ ' + t('Add a note') }), h('div', { class: 'fld', style: 'display:block;padding:8px 14px' }, ta)), picBtn(true));
      } else {
        const max = q.max || 500, ta = h('textarea', { rows: '5', maxlength: String(max), 'aria-labelledby': 'fbq', style: 'width:calc(100% - 28px);margin:0 14px;padding:10px 12px;min-height:120px;border-radius:12px;border:1.5px solid var(--line);background:var(--paper);color:var(--ink);font-size:16px' }), cnt = h('div', { class: 'fbcnt', text: String(ans[q.id].length) + ' / ' + fmtNum(max) });
        ta.value = ans[q.id]; ta.oninput = e => { ans[q.id] = e.target.value; cnt.textContent = e.target.value.length + ' / ' + fmtNum(max); const b = ov.querySelector('.fbsend'); if (b) b.disabled = !has(); };
        body.append(ta, cnt, picBlock());
      }
      body.append(h('div', { class: 'fbstep', text: t('Question') + ' ' + (step + 1) + ' ' + t('of') + ' ' + cfg.q.length }));
      if (err) body.append(h('div', { class: 'errl', role: 'alert', text: err }));
    }
    const foot = done || busy ? null : h('footer', {},
      (last && photos.length) ? null : h('button', { class: 'btn', type: 'button', onclick: () => (last ? send(true) : close(true)) }, last ? t('Skip') : t('Not now')),
      h('button', { class: 'btn primary fbsend', type: 'button', disabled: last && !has(), onclick: () => (last ? send(false) : (step++, draw())) }, last ? t('Send') : t('Next')));
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fbt' },
      h('header', {}, h('h2', { id: 'fbt', text: t('Quick question') }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Close'), onclick: () => close(true) }, '✕')), body, foot);
    ov.append(sheet);
    const f = sheet.querySelector(step === cfg.q.length - 1 && !done && !busy ? 'textarea' : '.fbs button, .btn.primary'); if (f && !done) f.focus({ preventScroll: true });
  };
  ov.onclick = e => { if (e.target === ov) close(true); };
  ov.ondragover = e => { e.preventDefault(); }; ov.ondrop = e => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); };
  document.addEventListener('keydown', key, true); document.addEventListener('paste', onPaste, true);
  ov.hidden = false; document.body.style.overflow = 'hidden'; draw();
  window.__fbLang = () => { if (getLang() !== lang) { lang = getLang(); api.call('feedbackCfg', { lang }).then(c => { if (c && c.q) { cfg.q.forEach((q, i) => { q.text = c.q[i].text; }); cfg.scale = c.scale; if (!ov.hidden) draw(); } }).catch(() => {}); } };
}
