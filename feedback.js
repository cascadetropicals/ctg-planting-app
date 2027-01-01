// Feedback button: tap the thing, the app takes the screenshot, choose Problem / Idea / Confusing, write a line.
// Same as in the CRM, CTG App and Count Cycle. Sent with the existing 'feedback' action to the central FEEDBACK tab (Tech Projects).
// The signed-in name is recorded by the server; the app never mentions it (G, 25 Dec 2026).
import * as api from './api.js';
import { S } from './store.js';
import { CONFIG } from './config.js';
import { t, getLang } from './i18n.js';

const KINDS = ['Problem', 'Idea', 'Confusing'], MAX_PHOTOS = 3, MAX_TEXT = 370, MAX_WHERE = 105, SHOT_MS = 12000; // kind + text + place stay under the 500 characters the server keeps
const ASK = { '': 'What happened, or what would you like?', Problem: 'What went wrong?', Idea: 'What would make this better?', Confusing: 'What was unclear?' };
const ITEM = 'button,a,select,input,textarea,label,summary,h1,h2,h3,.sz,.tag,.urcbar,.fld,.chip,.pill,.empty,.whoami';
const $ = s => document.querySelector(s);
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
let picking = null, draft = null, D = null; // D = helpers from ui.js: h, compress, camIcon, waitBox, screenName
export const isPicking = () => !!picking;
export const initFeedback = deps => { D = deps; };

// ---------- what was tapped, in the words on the screen ----------
const wordsOf = e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), o = []; while (w.nextNode()) if (w.currentNode.parentElement && !w.currentNode.parentElement.closest('svg')) o.push(w.currentNode.data); return o.join(' '); };
const nameOf = e => cut(e.getAttribute('aria-label') || e.getAttribute('placeholder') || wordsOf(e), 50);
// A plant row counts as one thing, except its own button. Otherwise the nearest button, field, heading or label.
function targetOf(e) {
  const row = e.closest('.row');
  let x = row ? (e.closest('button') || row) : (e.closest(ITEM) || e);
  while (x.parentElement && !nameOf(x) && !x.matches('#app,body')) x = x.parentElement;
  return x.matches('html,body,#app,.top,.main,.listpane,.detailpane,.list,.tabs,.chips,.viewhead,.searchbar') ? null : x;
}
function whereOf(e) {
  const out = [D.screenName()];
  if (e) {
    const row = e.closest('.row'), plant = x => cut(wordsOf(x), 45);
    if (e.closest('.top')) out.push(t('Top bar')); else if (e.closest('.tabs')) out.push(t('Bottom tabs'));
    else if (e.closest('.detailpane')) { const n = $('.detailpane .dhead h2, .detailpane .dhead'); if (n && n !== e) out.push(plant(n).replace(/^←\s*/, '')); }
    else if (row && row !== e) out.push(plant(row.querySelector('.t1') || row));
    out.push('"' + (row === e ? plant(row.querySelector('.t1') || row) : nameOf(e)) + '"');
  }
  return cut(out.join(' > '), MAX_WHERE);
}

// ---------- pick ----------
export function startPick(again) {
  if (picking || !$('#overlay').hidden) return;
  if (!again) draft = null;
  $('#menu').hidden = true;
  const h = D.h, off = new AbortController(), frame = h('div', { class: 'pickbox', hidden: true, 'data-fbui': '' }), text = h('b', { role: 'status', text: 'Tap what your feedback is about' });
  const own = e => e.target.closest && e.target.closest('[data-fbui]');
  const on = (n, f) => document.addEventListener(n, f, { capture: true, signal: off.signal, passive: false });
  const show = e => { if (!e) { frame.hidden = true; return; } const r = e.getBoundingClientRect(); frame.hidden = false; Object.assign(frame.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' }); };
  const stop = () => { off.abort(); bar.remove(); frame.remove(); document.documentElement.classList.remove('picking'); picking = null; };
  const choose = async e => {
    const where = whereOf(e); off.abort(); show(e); text.textContent = t('Taking a screenshot…'); bar.querySelectorAll('button').forEach(b => b.remove());
    const block = new AbortController(); document.addEventListener('click', x => { x.preventDefault(); x.stopImmediatePropagation(); }, { capture: true, signal: block.signal }); // nothing behind may react while the picture is made
    const shot = await screenshot(e); block.abort(); if (picking !== stop) return; stop(); openForm(where, shot);
  };
  const bar = h('div', { class: 'pickbar', 'data-fbui': '' }, text, h('button', { class: 'all', type: 'button', onclick: () => choose(null) }, t('Whole screen')), h('button', { type: 'button', onclick: () => { stop(); draft = null; } }, t('Cancel')));
  picking = stop; document.documentElement.classList.add('picking'); document.body.append(frame, bar);
  on('click', e => { if (own(e)) return; e.preventDefault(); e.stopImmediatePropagation(); choose(targetOf(e.target)); });
  for (const n of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend']) on(n, e => { if (own(e)) return; e.stopImmediatePropagation(); if (n === 'mousedown') e.preventDefault(); });
  on('mouseover', e => { if (!own(e)) show(targetOf(e.target)); });
  on('scroll', () => show(null));
  on('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stop(); draft = null; } });
}

// ---------- screenshot of what is on the screen, with the chosen thing outlined (null = did not work, the form opens anyway) ----------
let lib = null;
const loadLib = () => lib = lib || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'html2canvas.min.js?v=1.4.1'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('load')); }; document.head.append(s); });
const jpeg = c => { let q = 0.78, u = c.toDataURL('image/jpeg', q); while (u.length > 900000 && q > 0.3) { q -= 0.15; u = c.toDataURL('image/jpeg', q); } return { url: u, b64: u.split(',')[1] }; };
function screenshot(target) {
  const make = async () => {
    await loadLib(); if (target) target.setAttribute('data-fbpick', '');
    const c = await window.html2canvas(document.body, { x: 0, y: 0, width: innerWidth, height: innerHeight, windowWidth: innerWidth, windowHeight: innerHeight, scale: Math.min(2, 1400 / Math.max(innerWidth, innerHeight)), logging: false, backgroundColor: '#f3f5f1',
      ignoreElements: e => e.hasAttribute('data-fbui') || /^(IFRAME|NOSCRIPT|SCRIPT)$/.test(e.tagName),
      onclone: d => {
        const st = d.createElement('style'); st.textContent = '.row{content-visibility:visible!important}*{animation:none!important;transition:none!important}.searchbar input{line-height:40px!important}.logo{visibility:hidden}'; d.head.append(st);
        const e = d.querySelector('[data-fbpick]'); if (e) { // a frame inside the copy of the thing: right place also in scrolled lists, and thin on round corners
          if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) e.style.border = '3px solid #d9730d';
          else { if (d.defaultView.getComputedStyle(e).position === 'static') e.style.position = 'relative'; const f = d.createElement('span'); f.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;width:auto;height:auto;margin:0;box-sizing:border-box;border:3px solid #d9730d;border-radius:' + d.defaultView.getComputedStyle(e).borderRadius; e.append(f); }
        }
        d.querySelectorAll('details:not([open])>:not(summary)').forEach(x => x.remove());
      } });
    return jpeg(c);
  };
  return Promise.race([make().catch(() => null), new Promise(r => setTimeout(r, SHOT_MS, null))]).finally(() => { if (target) target.removeAttribute('data-fbpick'); });
}

// ---------- form ----------
function openForm(where, shot) {
  const ov = $('#overlay'); if (!ov.hidden) return;
  const h = D.h, a = draft = draft || { kind: '', text: '' }, photos = shot ? [shot] : [], prev = document.activeElement;
  let err = '', busy = false, done = false;
  const fin = h('input', { type: 'file', accept: 'image/*', multiple: '', tabindex: '-1', 'aria-hidden': 'true', style: 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0' }); document.body.append(fin);
  const add = async list => {
    const imgs = [...list].filter(f => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name || '')); if (!imgs.length || busy || done) return;
    err = ''; for (const f of imgs) { if (photos.length >= MAX_PHOTOS) { err = t('Up to 3 photos.'); break; } try { photos.push(await D.compress(f)); } catch (e) { err = t('Could not read this image.'); } }
    draw();
  };
  fin.onchange = () => { const fl = [...fin.files]; fin.value = ''; add(fl); };
  const paste = e => { const fl = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^image\//.test(f.type)); if (fl.length) { e.preventDefault(); add(fl); } };
  const close = keep => { document.removeEventListener('keydown', key, true); document.removeEventListener('paste', paste, true); fin.remove(); ov.onclick = ov.ondrop = ov.ondragover = null; ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; if (!keep) draft = null; if (prev && prev.focus) { try { prev.focus(); } catch (e) { /* ignore */ } } };
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); if (!busy) close(); }
    if (e.key === 'Tab') { const f = [...ov.querySelectorAll('button,textarea')].filter(x => !x.disabled && x.offsetParent !== null), i = f.indexOf(document.activeElement); if (!f.length) return; if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  };
  const send = async () => {
    if (busy) return; const text = a.text.trim();
    if (!a.kind) { err = t('Choose Problem, Idea or Confusing.'); return draw(); }
    if (text.length < 3) { err = t('Please write a few words.'); return draw(); }
    busy = true; err = ''; draw();
    try {
      const r = await api.call('feedback', { lang: getLang(), ver: CONFIG.VERSION, name: (S.user && S.user.name) || '', a: { open: '[' + a.kind + '] ' + text + '\nWhere: ' + where }, photos: photos.map(p => p.b64) }, (S.user && S.user.token) || '');
      if (!r || !r.ok) throw new Error((r && r.error) || 'fail');
      busy = false; done = true; draft = null; draw(); setTimeout(() => { if (ov.querySelector('.fbthanks')) close(); }, 3000);
    } catch (e) { busy = false; err = t('Could not send. Try again.'); draw(); }
  };
  function draw() {
    ov.textContent = ''; const body = h('div', { class: 'body' });
    if (done) body.append(h('p', { class: 'fbq fbthanks', role: 'status', text: 'Thank you. This helps us improve the app.' }));
    else if (busy) body.append(D.waitBox(t('Sending…'), true));
    else {
      const ta = h('textarea', { class: 'fbtext', rows: '4', maxlength: String(MAX_TEXT), placeholder: ASK[a.kind], 'aria-label': ASK[a.kind], oninput: e => { a.text = e.target.value; } }); ta.value = a.text;
      body.append(h('div', { class: 'fbwhere' }, h('b', {}, document.createTextNode(where)), h('button', { class: 'btn', type: 'button', onclick: () => { close(true); startPick(true); } }, t('Pick something else'))),
        h('div', { class: 'fbkind', role: 'group', 'aria-label': 'What is it?' }, KINDS.map(k => h('button', { type: 'button', 'aria-pressed': a.kind === k, onclick: () => { a.kind = k; err = ''; draw(); ov.querySelector('.fbtext').focus({ preventScroll: true }); } }, t(k)))), ta,
        h('div', { class: 'fbhint fbnote', text: photos.includes(shot) && shot ? 'The screenshot is added. Tap ✕ to leave it out.' : (shot ? '' : 'No screenshot this time. You can add a photo.') }),
        h('div', { class: 'fbpics' }, photos.length ? h('div', { class: 'fbth' }, photos.map((p, i) => h('div', { class: 'fbph' }, h('img', { src: p.url, alt: t('Photo') + ' ' + (i + 1) }), h('button', { type: 'button', 'aria-label': 'Remove photo', onclick: () => { photos.splice(i, 1); err = ''; draw(); } }, '✕')))) : null,
          photos.length < MAX_PHOTOS ? h('button', { type: 'button', class: 'fbadd', onclick: () => fin.click() }, D.camIcon(), h('span', { text: 'Add photo or screenshot' })) : null));
      if (err) body.append(h('div', { class: 'errl', role: 'alert', text: err }));
    }
    ov.append(h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fbt' },
      h('header', {}, h('h2', { id: 'fbt', text: 'Give feedback' }), busy ? null : h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => close() }, '✕')), body,
      done || busy ? null : h('footer', {}, h('button', { class: 'btn', type: 'button', onclick: () => close() }, t('Cancel')), h('button', { class: 'btn primary', type: 'button', onclick: send }, t('Send')))));
    if (err) { const x = ov.querySelector('.errl'); if (x) x.scrollIntoView({ block: 'nearest' }); }
  }
  ov.onclick = null; ov.ondragover = e => { e.preventDefault(); }; ov.ondrop = e => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files) add(e.dataTransfer.files); };
  document.addEventListener('keydown', key, true); document.addEventListener('paste', paste, true);
  ov.hidden = false; document.body.style.overflow = 'hidden'; draw(); window.__fbLang = null;
}
