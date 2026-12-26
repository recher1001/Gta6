// Flottenschlacht: Welle um Welle Piratenschiffe gegen die eigene Flotte um den Flugzeugtraeger „Leviathan“. Laeuft auf dem Geruest vom Geleitschutz (js/geleit.js), endlos, der Rekord zaehlt
import { A } from './assets.js';
import { dist2 } from './util.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + ' €';
export const ORT = { x: -462, z: 546.5 }, MITTE = [-250, 1090];
export const SCHLACHT = { flotte: 1, n: 'Verteidige die Leviathan', ich: 'kreuzer', f: 'traeger', hilf: 2, gross: 1, w: [], e: 0 };
const PREIS = [['kreuzer', 5, 4, 2], ['uboot', 3.5, 3, 2], ['patrouille', 2.4, 2, 4], ['schnellboot', 1.4, 1, 5], ['renner', 1, 1, 4]];
export const lohn = n => 1500 + n * 500 + (n % 5 ? 0 : 10000);
/** Zusammenstellung der n-ten Welle: jede fuenfte bringt den schwarzen Traeger mit */
export function welle(n) {
  let b = 2 + n * 1.45; const L = [], z = {}, boss = n % 5 === 0; if (boss) { L.push('traeger'); b *= .6; } if (n === 3) { L.push('uboot'); b -= 3.5; } if (n === 4) { L.push('kreuzer'); b -= 5; }
  for (let v = 0; v < 60 && b >= 1 && L.length < 9; v++) { const [k, p, ab, max] = PREIS[R() * PREIS.length | 0]; if (n < ab || p > b || (z[k] || 0) >= max || p > 3 && n < 6) continue; z[k] = (z[k] || 0) + 1; b -= p; L.push(k); } return L.length ? L : ['schnellboot', 'renner'];
}
/** je Bild: Pause, naechste Welle, Lohn, Reparatur, Anzeige. G = W.geleit */
export function schlacht(G, d, dt) {
  const W = G.W, { f, m } = d; if (d.P.length) d.leer = 0; else if (d.nr && !d.leer) { // Welle geschafft
    d.leer = 1; d.pause = 9; const n = lohn(d.nr); W.cash += n; d.verdient = (d.verdient || 0) + n; W.records.flotte = Math.max(W.records.flotte | 0, d.nr); W.earn?.(60 + d.nr * 15); W.audio.coin(); W.audio.good(); W.hud.banner(`Welle ${d.nr} geschafft`, `${euro(n)} · Reparatur läuft`); W.save();
  }
  if (!d.P.length) { d.pause = (d.pause ?? 7) - dt; for (const c of [f, m, ...d.H.map(q => q.c)]) if (c.hp > 0) c.hp = Math.min(100, c.hp + dt * (c === f ? 2 : 4)); if (d.pause <= 0) { d.nr = (d.nr || 0) + 1; d.hart = .5 + Math.min(d.nr, 20) * .045; const L = welle(d.nr); G.welle(L); if (!d.P.length) { d.nr--; d.pause = 2; d.leer = 1; } else W.hud.banner(`Welle ${d.nr}`, L.includes('traeger') ? 'Der schwarze Flugzeugträger kommt!' : `${d.P.length} Schiffe im Anmarsch`); } }
  for (const u of [...(d.W || [])]) { u.weg = (u.weg || 0) + dt; if (u.weg > (A.meta[u.k].L > 20 ? 45 : 14) && dist2(u.c.x, u.c.z, W.player.x, W.player.z) > 40) { G.ohne(u); if (!u.c.gone) { if (u.c.g.deck) W.marina.schiffe.weg(u.c); else W.cars.remove(u.c); } d.W.splice(d.W.indexOf(u), 1); } }
  if ((G.hz = (G.hz || 0) - dt) <= 0) { G.hz = .2; const r = W.records.flotte | 0; W.hud.goal('Verteidige den <b>Flugzeugträger</b>', `Träger ${Math.ceil(f.hp)} % · ${d.P.length ? `Welle ${d.nr} · noch ${d.P.length}` : `Welle ${(d.nr || 0) + 1} in ${Math.max(1, Math.ceil(d.pause))} s`}${r ? ` · Rekord ${r}` : ''}`); }
}
export function schluss(G, d, t) { const n = (d.nr || 0) - (d.P.length ? 1 : 0); G.W.hud.banner(n > 0 ? `${n} ${n > 1 ? 'Wellen' : 'Welle'} geschafft` : 'Schlacht verloren', `${t}${d.verdient || d.geld ? ` ${euro((d.verdient || 0) + d.geld)} verdient` : ''}`); }
