// Schloss Neuschwanstein: auf dem Felsgrat im Hochfirn ueber dem Meer. Ebnet den Grat, legt die Bergstrasse vom Ring an und stellt Schloss, Hof und feste Waende auf.
import { clamp, lerp, dist2, rng, smooth } from './util.js';
import * as M from './world_map.js';
export const NEUSCH = { x: -280, z: -1310, y: 91, tuer: [-287, -1310] };
const V = NEUSCH, HW = 2.5, HOF = [-319.5, -1325, -233, -1295.5];
const ECK = [[-152, 47, -1236], [-143, 51.5, -1253], [-138, 57.5, -1272], [-142, 64, -1291], [-156, 71, -1306], [-176, 78, -1315], [-198, 85, -1317], [-218, 90, -1313], [-232, 91, -1310], [-240, 91, -1310]], weg = [];
{ const n = ECK.length; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 7; k++) { const t = k / 7, a = ECK[Math.max(0, i - 1)], b = ECK[i], c = ECK[i + 1], d = ECK[Math.min(n - 1, i + 2)]; weg.push([0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } weg.push(ECK[n - 1]); }
export const bergstrasse = weg;
/** Wegbeschreibung: liegt Start oder Ziel oben am Schloss, fuehrt sie ueber die Bergstrasse statt quer durch den Fels. route: Suche im Strassennetz */
export function bergweg(a, b, route) {
  const n = weg.length, W = weg.map(p => [p[0], p[2]]), oben = p => { if (zumHof(p.x, p.z) < 25) return n - 1; const [d, , l] = zumWeg(p.x, p.z); return d < 10 && l > 2 ? Math.round(l) : -1; }, i = oben(a), j = oben(b), F = W[0]; if (i < 0 && j < 0) return route(a.x, a.z, b.x, b.z);
  if (i >= 0 && j >= 0) return i <= j ? W.slice(i, j + 1) : W.slice(j, i + 1).reverse();
  return j >= 0 ? [...(route(a.x, a.z, ...F) || []), ...W.slice(0, j + 1)] : [...W.slice(0, i + 1).reverse(), ...(route(...F, b.x, b.z) || [])];
}
const zumWeg = (x, z) => { let b = 1e9, y = 0, l = 0; for (let i = 0; i < weg.length - 1; i++) { const p = weg[i], q = weg[i + 1], ux = q[0] - p[0], uz = q[2] - p[2], t = clamp(((x - p[0]) * ux + (z - p[2]) * uz) / (ux * ux + uz * uz)), d = Math.hypot(x - p[0] - ux * t, z - p[2] - uz * t); if (d < b) { b = d; y = lerp(p[1], q[1], t); l = i + t; } } return [b - HW, y, l]; };
const zumHof = (x, z) => Math.hypot(Math.max(HOF[0] - x, 0, x - HOF[2]), Math.max(HOF[1] - z, 0, z - HOF[3]));
/** Grat ebnen und Strasse in den Hang schneiden, bevor Wald und Haeuser stehen. Der Ring unten bleibt, wie er ist. */
export function neuFels() {
  const { H, N, HALF, CELL } = M, I = v => Math.round((v + HALF) / CELL); for (let j = I(-1392); j <= I(-1228); j++) for (let i = I(-352); i <= I(-120); i++) {
    const o = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, h = zumHof(x, z), [w, y, l] = zumWeg(x, z); let g = H[o];
    g = Math.min(g, V.y + Math.max(0, h - 3) * .75); g = lerp(g, V.y, 1 - smooth(1, 9, h)); H[o] = lerp(g, y, (1 - smooth(1.5, 9, w)) * (h > 0 ? 1 : 0) * smooth(0, 5, l)); }
}
export function neuschwanstein({ put, props, Builder, group, bm, GB, heben, L, hex, lampsAt }) {
  const T = M.terrainH, B = new Builder(), nb = [], y = V.y, X = V.x, Z = V.z, r = rng(1869);
  for (const k in props) if (/^(rock|fir\d|schneeh|shrub)/.test(k)) for (const p of props[k]) if (dist2(p.x, p.z, X + 40, Z + 20) < 190 && (zumHof(p.x, p.z) < 60 || zumWeg(p.x, p.z)[0] < 14)) p.y = Math.min(p.y, T(p.x, p.z) - .3);
  for (const k in props) if (/^(rock|fir\d|schneeh|shrub|busch)/.test(k)) props[k] = props[k].filter(p => dist2(p.x, p.z, X + 40, Z + 20) > 190 || zumHof(p.x, p.z) > 3 + (p.s || 1) * 1.8 && zumWeg(p.x, p.z)[0] > 1.6 + (p.s || 1) * 1.4);
  const nah = (x, z) => zumHof(x, z) < 4 || zumWeg(x, z)[0] < 3; M.near(X + 60, Z + 30, 130, nb); for (const b of nb) if (b.x1 - b.x0 < 8 && b.z1 - b.z0 < 8 && nah((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)) b.off = true;
  // Bergstrasse aus Pflaster, talseitig eine niedrige Mauer mit Laternen
  let last = null; const N_ = weg.map((p, i) => { const a = weg[Math.max(0, i - 1)], b = weg[Math.min(weg.length - 1, i + 1)], l = dist2(a[0], a[2], b[0], b[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; });
  weg.forEach((p, i) => { const [fx, fz] = N_[i], row = []; for (const [u, d] of [[-1.2, -.06], [-1, .05], [-.5, .06], [0, .06], [.5, .06], [1, .05], [1.2, -.06]]) { const x = p[0] - fz * u * HW, z = p[2] + fx * u * HW; row.push(GB.c++); GB.p.push(x, T(x, z) + d, z); GB.n.push(0, 1, 0); GB.g.push(2, 0, 0, 1); GB.u.push(x, z); } if (last) { for (let k = 0; k < 6; k++) GB.i.push(last[k], row[k + 1], row[k], last[k], last[k + 1], row[k + 1]); heben(last, row); } last = row; });
  const later = (x, z, a) => { const g = T(x, z), lx = x + Math.sin(a) * .48, lz = z + Math.cos(a) * .48; put('laterneh', x, g, z, a); M.addPost(x, z, .16, g, 3, { thin: 1 }); lampsAt.push([lx, g + 2.5, lz]); };
  for (let i = 5; i < weg.length - 6; i += 7) { const p = weg[i], [fx, fz] = N_[i], s = i % 2 ? 1 : -1, x = p[0] - fz * s * 3.3, z = p[2] + fx * s * 3.3; later(x, z, Math.atan2(p[0] - x, p[2] - z)); }
  // Vorplatz vor dem Torbau
  { const o = GB.c; for (const [x, z] of [[-242.5, Z + 8], [-233, Z + 8], [-233, Z - 8], [-242.5, Z - 8]]) { GB.p.push(x, y + .07, z); GB.n.push(0, 1, 0); GB.g.push(2, 0, 0, 1); GB.u.push(x, z); } GB.i.push(o, o + 1, o + 2, o, o + 2, o + 3); GB.c += 4; }
  for (const s of [-1, 1]) { later(-235.5, Z + s * 6.6, s > 0 ? Math.PI : 0); const a = Z + s * 8.2, b = Z + s * 8.8; B.box(-238.2, y - 4, Math.min(a, b), -233, y + .8, Math.max(a, b), [L.STONE, L.STONE, 0, 5], hex(0xb9b2a6), { s0: .8 }); B.box(-238.2, y + .8, Math.min(a, b) - .05, -232.95, y + .93, Math.max(a, b) + .05, [L.PLAIN, L.PLAIN, 0, 2], hex(0xeef3fa)); M.addBox(-238.2, Math.min(a, b), -233, Math.max(a, b), y - 4, y + .93); }
  // Schloss und feste Waende nach dem Modell
  put('neuschwanstein', X, y, Z, 0); put('neuschwansteind', X, y, Z, 0); const K = (a, b, c, d, u, o) => M.addBox(X + a, Z + b, X + c, Z + d, y + u, y + o), S = (x, z, R, h) => M.addPost(X + x, Z + z, R, y - 14, h + 14);
  K(-38.35, -9.95, -7.65, 9.95, -15, 25); K(-36, -4.5, -10, 4.5, 25, 31); K(-8.2, -14.85, 9.5, -7.05, -15, 14); K(-8.2, 7.85, 6.55, 14.85, -15, 13); K(9.15, -14.65, 17.25, -6.55, -15, 24.4); K(16.9, -13.35, 28.2, -7.25, -15, 8.6); K(6, 12.6, 28, 13.4, -15, 1.65); // Palas, Ritterhaus, Kemenate, Viereckturm, Verbindungsbau, Hofmauer
  for (const s of [-1, 1]) { K(28, s > 0 ? 2.6 : -9.5, 37, s > 0 ? 9.5 : -2.6, -15, 10.7); S(36.6, s * 9.4, 2.35, 16); } K(28, -2.6, 37, 2.6, 5.4, 12); K(-9, -13.5, 6, 13.5, -15, .1); K(-41, -5.2, -38, 5.2, 9.9, 10.4); K(-41, -5.2, -38, 5.2, 14.9, 20.2);
  S(-9.2, -10.6, 2.85, 47); S(-8.6, 9.8, 1.8, 31); S(6, 14.3, 1.65, 15); M.addPost(X + 13.2, Z - 10.6, 2.7, y + 23, 10); M.addDeck(X - 8, Z - 13.4, X + 37.6, Z + 13.4, y + .3); M.addDeck(X + 37.6, Z - 2.8, X + 38.2, Z + 2.8, y + .15);
  // Licht im Hof, an Tor und Portal, warmer Schein an den hohen Mauern
  for (const [x, h, z, w] of [[-7, 3.2, -2.1], [-7, 3.2, 2.1], [38, 3.4, -3.4], [38, 3.4, 3.4], [27, 3.4, -3.4], [27, 3.4, 3.4], [32.5, 4.6, 0, 1], [2, 4, -5.8, 1], [2, 4, 6.6, 1], [20, 3.4, -6, 1], [-14, 5, 12.5, 1], [-23, 5, 12.5, 1], [-32, 5, 12.5, 1], [-6, 9, 0, 1], [-41, 12, 0, 1]]) lampsAt.push([X + x, y + h, Z + z, 0, w || 0]);
  // Hof: Tannen in Kuebeln neben dem Portal, Baenke, eine Lichtertanne in der Mitte
  const baum = (x, z, s, licht) => { const a = r() * 6.28, t = s > .8 ? 'fir1' : 'fir0'; put(t, X + x, y + .2, Z + z, a, s); put(t + '_l', X + x, y + .2, Z + z, a, s); if (licht) { put('lichter', X + x, y + .2, Z + z, a, s); lampsAt.push([X + x, y + 3, Z + z, 0, 1]); } M.addPost(X + x, Z + z, .5, y, 6, { thin: 1 }); };
  baum(-6.4, -5, .5); baum(-6.4, 5, .5); baum(17, 6.6, .95, 1); for (const x of [11, 23]) { put('bench', X + x, y + .3, Z + 11.4, Math.PI); M.addBox(X + x - .9, Z + 11, X + x + .9, Z + 11.8, y, y + 1.1); }
  { const m = B.mesh(bm); m.name = 'neusch_mauer'; group.add(m); }
}
/** Besucher am Schloss: eine Fuehrung im Hof, Leute auf den Baenken, Fotos vor dem Portal und am Aussichtsplatz. Feste Plaetze, eigener Zufall */
export function schlossLeute(dazu) {
  const r = rng(1886), X = V.x, Z = V.z, hof = V.y + .3, F = ['f1', 'f2', 'f3', 'f4'], N = ['m1', 'm2', 'm3', 'm4'], add = (x, z, a, k, o = {}) => dazu(X + x, Z + z, a, k, { y: hof, p: r() * .5, type: (r() < .5 ? F : N)[Math.floor(r() * 3.99)], ...o }), zu = (x, z, u, v) => Math.atan2(u - x, v - z);
  add(8.6, -2.8, zu(8.6, -2.8, 12, -4.6), 'idle', { talk: 1, p: .1, type: 'f2' }); for (const [x, z, k] of [[10.6, -5.9, 'idle'], [11.8, -5, 'phone'], [12.4, -3.7, 'idle'], [11.9, -2.5, 'laugh'], [13.2, -5.4, 'text'], [13.5, -3, 'idle']]) add(x, z, zu(x, z, 8.6, -2.8), k, { p: .12 });
  add(-3.6, 3.6, zu(-3.6, 3.6, .6, 5), 'wave', { p: .2 }); add(-2.9, 4.5, zu(-2.9, 4.5, .6, 5), 'laugh', { p: .2 }); add(.6, 5, zu(.6, 5, -3.3, 4), 'phone', { p: .2 });
  for (const x of [10.6, 11.4, 22.7]) add(x, 11.4, Math.PI, 'seat', { p: .3, talk: x > 11 && x < 12 ? 1 : 0 }); add(16.4, 11.7, 0, 'phone'); add(26, 11.5, .3, 'wait'); add(20.4, 4.4, zu(20.4, 4.4, 17, 6.6), 'excited', { p: .4 });
  for (const s of [-1, 1]) add(39.2, s * 3.6, Math.PI / 2, 'idle', { y: V.y + .07, type: 'm3', p: 0 }); for (const [x, z, a, k] of [[42.6, 5.2, .4, 'phone'], [43.8, -4.6, 2.6, 'idle'], [44.3, -5.4, -.6, 'laugh'], [41, 6, 1.9, 'text']]) add(x, z, a, k, { y: V.y + .07 });
}
