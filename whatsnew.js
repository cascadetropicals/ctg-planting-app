// WHAT'S NEW: at EVERY deploy add one short line on top per change people notice.
// n = highest n + 1 (never reuse or change an n), d = deploy date in Pacific time, keep at most 12 lines. This repo is public: no names, no amounts.
export const WHATS_NEW = [
  { n: 6, d: '2027-01-01', en: 'Red line shows when to plant URC first', es: 'Una línea roja avisa cuándo plantar primero los URC' },
  { n: 5, d: '2026-12-31', en: 'Tap anything on the screen to give feedback', es: 'Toca cualquier cosa en la pantalla para comentarla' },
  { n: 4, d: '2026-12-24', en: 'Add a plant yourself on the Flagging screens', es: 'Agrega una planta en las pantallas de poner bandera' },
  { n: 3, d: '2026-12-12', en: 'Plantings from other devices now show up', es: 'Ahora ves lo que se plantó en otros dispositivos' },
  { n: 2, d: '2026-12-10', en: 'Clearer details when you open a plant', es: 'Detalles más claros al abrir una planta' },
  { n: 1, d: '2026-12-08', en: 'See plants still without labels after 25 days', es: 'Ve las plantas sin etiqueta después de 25 días' }
];
const KEY = 'ctg_planting_whatsnew'; // own name: all apps share cascadetropicals.github.io. Remembered per device, not per person.
const top = () => Math.max(0, ...WHATS_NEW.map(u => u.n));
// first start on a device: only the newest 3 lines count as new
export function newsSeen() { try { const v = localStorage.getItem(KEY); return v === null ? top() - 3 : Number(v) || 0; } catch (e) { return top(); } }
export const newsCount = () => { const s = newsSeen(); return WHATS_NEW.filter(u => u.n > s).length; };
export function newsRead() { try { localStorage.setItem(KEY, String(top())); } catch (e) { /* ignore */ } }
