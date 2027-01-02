// WHAT'S NEW: at EVERY deploy add one line on top per change people notice. Say WHAT changed and WHERE, in one short everyday sentence (Mika, 2027-01-02).
// n = highest n + 1 (never reuse or change an n), d = deploy date in Pacific time, keep at most 12 lines. This repo is public: no names, no amounts.
export const WHATS_NEW = [
  { n: 8, d: '2027-01-02', en: 'Open a plant: you now see the same labels as in the list, like "Flagged" or "Planted".',
    es: 'Abre una planta: ahora ves las mismas etiquetas que en la lista, como "Bandera puesta" o "Plantado".' },
  { n: 7, d: '2027-01-02', en: 'Flagging lists: new label "On planting tab". If a plant will not be planted, you now see the reason.',
    es: 'Listas de poner bandera: nueva etiqueta "En la pestaña de plantar". Si una planta no se va a plantar, ahora ves el motivo.' },
  { n: 6, d: '2027-01-01', en: 'A red line warns you when URC of the same plant are here or coming. Plant those before our own cuttings.',
    es: 'Una línea roja te avisa cuando hay URC de la misma planta o están por llegar. Plántalos antes que los cortes propios.' },
  { n: 5, d: '2026-12-31', en: 'New feedback button at the top: tap it, then tap what you want to comment on.',
    es: 'Nuevo botón arriba para dar tu opinión: tócalo y luego toca lo que quieres comentar.' },
  { n: 4, d: '2026-12-24', en: 'Flagging lists: add a plant that is missing with the new button "+ Addition".',
    es: 'Listas de poner bandera: agrega una planta que falta con el nuevo botón "+ Adición".' },
  { n: 3, d: '2026-12-12', en: 'Plants marked as planted on another phone or tablet now also show as planted on yours.',
    es: 'Las plantas marcadas como plantadas en otro teléfono o tableta ahora también se ven plantadas en el tuyo.' },
  { n: 2, d: '2026-12-10', en: 'Open a plant: the goal and other key numbers are now big at the top.',
    es: 'Abre una planta: la meta y otros números importantes ahora se ven grandes arriba.' },
  { n: 1, d: '2026-12-08', en: 'Labels: the new button "25+ days" shows plants that still have no label 25 days after planting.',
    es: 'Etiquetas: el nuevo botón "25+ days" muestra las plantas que siguen sin etiqueta 25 días después de plantarlas.' }
];
const KEY = 'ctg_planting_whatsnew'; // own name: all apps share cascadetropicals.github.io. Remembered per device, not per person.
const top = () => Math.max(0, ...WHATS_NEW.map(u => u.n));
// first start on a device: only the newest 3 lines count as new
export function newsSeen() { try { const v = localStorage.getItem(KEY); return v === null ? top() - 3 : Number(v) || 0; } catch (e) { return top(); } }
export const newsCount = () => { const s = newsSeen(); return WHATS_NEW.filter(u => u.n > s).length; };
export function newsRead() { try { localStorage.setItem(KEY, String(top())); } catch (e) { /* ignore */ } }
