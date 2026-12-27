// Fortschritt: Handy-App mit allem, was es auf den Inseln zu tun gibt. Liest nur aus dem Spielstand und schreibt nichts hinein.
import { dist2 } from './util.js';
import { RACES } from './race.js';
import { FLUG } from './luft.js';
import { RAMPEN } from './sprung.js';
import { FISCHE, PLAETZE } from './angeln.js';
import { STUECKE } from './artefakte.js';
import { HAEUSER } from './laden.js';
import { hat as foto, motive } from './motive.js';
import * as M from './world_map.js';
const zaehl = (L, f) => L.filter(f).length;
/** alle Bereiche: Name, geschafft, insgesamt, Hinweis und was beim Antippen passiert (offene Orte oder eine Handy-Seite) */
export function bereiche(W) {
  const R = W.records, D = W.mis.done, L = W.mis.liste().filter(m => !m.hid), G = L.filter(m => !m.side), Q = L.filter(m => m.side), K = W.mis.contacts(), sp = R.sprung || {}, fi = R.fisch || {}, flug = r => ['heli', 'jet', 'prop'].some(a => R[`ring_${r.id}_${a}`]), mo = W.side.gulls;
  return [
    ...(W.mode === 'online' ? [] : [{ n: 'Geschichte', hat: zaehl(G, m => D.has(m.id)), von: G.length, t: 'Route zur nächsten Mission', o: K.filter(c => !c.m.side) }]),
    { n: 'Quests', hat: zaehl(Q, m => D.has(m.id)), von: Q.length, t: 'Route zur nächsten Quest', leer: 'Neue Quests kommen, wenn du in der Geschichte weiter bist', o: K.filter(c => c.m.side) },
    { n: 'Straßenrennen', hat: zaehl(RACES, r => R[r.id]), von: RACES.length, t: 'Route zum nächsten Rennen, das dir fehlt', o: RACES.filter(r => !R[r.id]).map(r => ({ x: r.sx, z: r.sz })) },
    { n: 'Stuntrampen', hat: zaehl(RAMPEN, r => (sp[r.i] || 0) >= r.ziel), von: RAMPEN.length, t: 'Spring 30 Meter weit. Route zur nächsten Rampe', o: RAMPEN.filter(r => (sp[r.i] || 0) < r.ziel) },
    { n: 'Ringflüge', hat: zaehl(FLUG, flug), von: FLUG.length, t: 'Starten im stehenden Flugzeug. Route zum Flugplatz', o: [{ x: M.STRIP.x1 - 60, z: M.STRIP.z - 24 }] },
    { n: 'Fischarten', hat: zaehl(FISCHE, f => fi[f[0]]), von: FISCHE.length, t: 'Manche beißen nur nachts oder an den Piers. Route zum nächsten Pier', o: PLAETZE },
    { n: 'Messingmöwen', hat: Math.min(W.gulls.size, mo.length), von: mo.length, t: 'Route in die Nähe der nächsten Möwe', o: mo.filter(g => !W.gulls.has(g.i)), grob: 1 },
    { n: 'Sehenswürdigkeiten', hat: zaehl(motive(), m => foto(W, m.id)), von: motive().length, t: 'Mach Fotos davon. Liste ansehen', s: 'motive' },
    { n: 'Artefakte', hat: zaehl(STUECKE, a => (R.artefakte || []).includes(a.id)), von: STUECKE.length, t: 'Hinweise ansehen', s: 'art' },
    { n: 'Eigenes Haus', hat: Math.min(1, zaehl(HAEUSER, h => W.haus.has(h.id))), von: 1, t: 'Alle Adressen ansehen', s: 'haus' }];
}
/** Gesamtstand: jeder Bereich zaehlt gleich viel; 100 erst, wenn wirklich nichts mehr fehlt */
export function gesamt(B) { const v = B.reduce((s, b) => s + b.hat / b.von, 0) / B.length; return B.every(b => b.hat >= b.von) ? 100 : Math.min(99, Math.floor(v * 100)); }
/** Seite im Handy */
export function seite(W, n, el, row, S, frei) {
  const B = bereiche(W), g = gesamt(B), P = W.player, k = el('div', 'fges'); k.append(el('b', '', `${g} %`), el('small', '', g === 100 ? 'Alles geschafft! Mehr gibt es hier nicht zu holen.' : 'von allem auf den Inseln geschafft')); n.append(k);
  if (!frei) n.append(el('p', 'text', 'Routen gibt es wieder, sobald du fertig bist mit dem, was du gerade machst.'));
  for (const b of B) {
    const voll = b.hat >= b.von, O = b.o || [], geht = !voll && (b.s || O.length);
    const z = row(`${b.n}`, voll ? 'Alles geschafft' : geht ? b.t : b.leer || '', () => {
      if (b.s === 'art' || b.s === 'motive') return S.handy(b.s); if (b.s) { S.close(); W.laden.platz = null; return W.laden.open(b.s); }
      const o = O.reduce((a, c) => dist2(c.x, c.z, P.x, P.z) < dist2(a.x, a.z, P.x, P.z) ? c : a); W.way = b.grob ? { x: Math.round(o.x / 70) * 70, z: Math.round(o.z / 70) * 70 } : { x: o.x, z: o.z }; W.updRoute(); S.close(); W.hud.toast(`Route gesetzt: ${o.m?.name || o.n || b.n}`, 3);
    }, !geht || !frei && b.s !== 'art' && b.s !== 'motive' || b.s === 'haus' && !!W.act.level);
    z.classList.add('fort'); if (voll) z.classList.add('voll'); z.querySelector('b').append(el('span', '', `${b.hat} von ${b.von}`)); const l = el('i'); l.style.setProperty('--v', `${b.hat / b.von * 100}%`); z.append(l);
  }
}
