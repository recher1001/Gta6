// Isla Perla: Privatinsel im offenen Meer suedlich von Port Safran. Palmenstrand, Lagune, grosse Villa mit Pool, Steg fuer sechs Boote und Heliplatz. Eigener Zufall, damit sich sonst nichts verschiebt.
import { clamp, lerp, smooth, rng, dist2 } from './util.js';
import * as M from './world_map.js';
export const INSEL = { x: 620, z: 1228, y: 4.4, haus: { x: 620, z: 1222 }, tuer: [620, 1211.2], pad: { x: 684, z: 1200 }, steg: { x: 620, z0: 1040, z1: 1138, y: 1.1 } };
const I = INSEL, H0 = I.haus, S = I.steg;
/** sechs Liegeplaetze: Mitte und Blickrichtung (Bug zum offenen Meer im Norden); gast: Leihboot fuer alle, die keins dabeihaben */
export const INSELPLATZ = { boat: { x: 616.1, z: 1113, yaw: Math.PI }, renner: { x: 616.1, z: 1098, yaw: Math.PI }, ausflug: { x: 615.3, z: 1080, yaw: Math.PI }, gast: { x: 616.1, z: 1062, yaw: Math.PI }, jacht: { x: 624.9, z: 1106, yaw: Math.PI }, mega: { x: 627.4, z: 1066, yaw: Math.PI } };
/** Abstand zur Uferlinie, innen negativ */
export const zumUfer = (x, z) => { const dx = x - I.x, dz = z - I.z, a = Math.atan2(dz, dx); return Math.hypot(dx, dz) - (100 + 8 * Math.sin(2 * a + 1) + 6 * Math.sin(3 * a + .4) + 3 * Math.sin(5 * a + 2) - 9 * smooth(.5, 0, Math.abs(Math.sin((a + Math.PI / 2) / 2)))); };
const hoch = d => d < 0 ? 2.1 * smooth(0, 17, -d) + 2.3 * smooth(13, 34, -d) : -2 * smooth(0, 22, d) - 2.7 * smooth(18, 50, d);
/** Sandbank mit Lagune aus dem Meer heben */
function heben() {
  const { N, CELL, HALF, H } = M, q = v => Math.round((v + HALF) / CELL); for (let j = q(I.z - 250); j <= q(I.z + 250); j++) for (let i = q(I.x - 250); i <= q(I.x + 250); i++) { const x = i * CELL - HALF, z = j * CELL - HALF, d = zumUfer(x, z); if (d > 135) continue; const w = d < -36 ? .35 * Math.sin(x * .07) * Math.sin(z * .09 + 1) * smooth(-36, -50, d) * smooth(30, 46, Math.max(Math.abs(x - H0.x), Math.abs(z - H0.z) + 4)) * smooth(9, 16, dist2(x, z, I.pad.x, I.pad.z)) : 0; H[j * N + i] = lerp(hoch(d) + w, H[j * N + i], smooth(72, 135, d)); }
}
export function privatinsel({ put, Builder, group, bm, L, hex, lampsAt }) {
  heben(); const T = M.terrainH, r = rng(4711), B = new Builder(), y = I.y, X = H0.x, Z = H0.z, ST = [L.STONE, L.STONE, 0, 5], PL = [L.PLAIN, L.PLAIN, 0, 2], hell = hex(0xe9dfca), sand = hex(0xd9ccb0), holz = hex(0x9a7650), holz2 = hex(0x86653f), frei = [];
  // ---- Villa: Kollision nach dem Modell
  put('inselvilla', X, y, Z, 0); const K = (a, b, c, d, u, o, e) => M.addBox(X + a, Z + b, X + c, Z + d, y + u, y + o, e);
  K(-15.4, -9.5, 15.4, 9, -1, 13); K(-16.2, -9.6, 16.2, 13.2, 3.64, 4.05); K(-17.6, -11.6, 17.6, 13.9, 7.4, 8.4); K(-5, -15.6, 5, -9, 3.9, 5.6);
  M.addDeck(X - 20, Z - 10, X + 20, Z + 15, y + .33); M.addDeck(X - 4.2, Z - 15, X + 4.2, Z - 10, y + .3); for (const s of [-1, 1]) { M.addDeck(X + Math.min(s * 20, s * 31.5), Z - 1, X + Math.max(s * 20, s * 31.5), Z + 10, y + .33); }
  for (const s of [-1, 1]) { for (const z of [-14.2, -10.4]) M.addPost(X + s * 3.6, Z + z, .28, y, 4, { thin: 1 }); for (const x of [15.6, 7.8]) M.addPost(X + s * x, Z + 12.6, .25, y, 3.7, { thin: 1 }); for (const a of [-4.7, 4.7]) for (const z of [-.2, 9.2]) M.addPost(X + s * 26 + a, Z + z, .28, y, 3.4, { thin: 1 }); K(s * 26 - 6.8, -2.3, s * 26 + 6.8, 11.3, 3.3, 5); for (const z of [-9, 14]) M.addPost(X + s * 19, Z + z, .42, y, 1); }
  K(-29.8, 1, -22.4, 2.1, 0, 1.48); K(-29.4, -.5, -22.8, -.1, 0, 2.4); K(22.2, .6, 29.8, 1.6, 0, 1.1); K(29.2, 1.8, 30.2, 7.4, 0, 1.1); K(21.8, 1.8, 22.8, 7.4, 0, 1.1); K(24.6, 3.4, 27.4, 5.4, 0, .72); K(-13.5, 10, -9.5, 11, 0, 1.1); K(-12.6, 11.8, -10.4, 12.8, 0, .7); K(9, 10, 14.2, 12.8, 0, 1.1);
  for (const [x, z, h] of [[0, -12.2, 3.6], [-11, 11, 3.4], [-4, 11, 3.4], [4, 11, 3.4], [11, 11, 3.4], [-26, 4.5, 2], [26, 4.5, 2], [-11, 6, 5.9], [0, 6, 5.9], [11, 6, 5.9]]) lampsAt.push([X + x, y + h, Z + z, 0, 1]);
  // ---- Pool mit Liegen zur Meerseite
  const pz = Z + 25; put('pool', X, y + .06, pz, 0); M.addPool('pool', X, pz, 0, y + .06); lampsAt.push([X, y + 1.2, pz, 0, 1]); frei.push([X, pz, 13]);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = X + s * (11.5 + k * 2.7); put('lounger', x, y + .03, pz + (k % 2) * .4, 0); if (k === 1) put('parasol', x + 1.35, y, pz, r() * 3, 1, [.93, .9, .83]); frei.push([x, pz, 3]); }
  // ---- Wege aus hellen Steinplatten: Steg - Haustuer, Abzweig zum Heliplatz, Haus - Strand
  const weg = (P, b) => { for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], l = dist2(ax, az, bx, bz), n = Math.round(l / 1.35), quer = Math.abs(bx - ax) > Math.abs(bz - az); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = lerp(ax, bx, t) + (r() - .5) * .1, z = lerp(az, bz, t) + (r() - .5) * .1, w = quer ? .58 : b, d = quer ? b : .58, g = T(x, z); B.box(x - w, g - .25, z - d, x + w, g + .07, z + d, PL, r() < .5 ? hell : sand, { s0: .8 }); if (k % 3 === 0) frei.push([x, z, 3.2]); } } };
  weg([[X, S.z1 + 1], [X, Z - 15.8]], 1.5); weg([[X + 2, 1190], [I.pad.x - 8, 1190], [I.pad.x - 8, I.pad.z - 2]], 1); weg([[X, Z + 33], [X, Z + 66]], 1);
  // ---- Heliplatz: gemauerter Sockel; das Zeichen malt js/heli.js
  { const p = I.pad; B.box(p.x - 7.4, y - 1.4, p.z - 7.4, p.x + 7.4, y - .02, p.z + 7.4, ST, sand); M.addKahl(p.x - 8, p.z - 8, p.x + 8, p.z + 8); frei.push([p.x, p.z, 14]); for (const a of [-1, 1]) for (const b of [-1, 1]) { put('bollard', p.x + a * 7, y, p.z + b * 7, 0, .5); lampsAt.push([p.x + a * 7, y + .9, p.z + b * 7]); } }
  // ---- Steg: Planken auf Pfaehlen, zwei Reihen Poller, Laternen, Kopf mit Bank
  const steg = (x0, z0, x1, z1) => { M.addDeck(x0, z0, x1, z1, S.y); for (let z = z0, k = 0; z < z1 - .05; z += .5, k++) B.box(x0, S.y - .1, z + .02, x1, S.y, z + .48, PL, k % 3 ? holz : holz2); for (const x of [x0 + .25, (x0 + x1) / 2 - .12, x1 - .49]) B.box(x, S.y - .32, z0 + .05, x + .24, S.y - .1, z1 - .05, PL, holz2); };
  steg(S.x - 2, S.z0, S.x + 2, S.z1); steg(S.x - 6, S.z0 - 5, S.x + 6, S.z0); for (let z = S.z0 + 5; z < S.z1 - 12; z += 7.5) for (const s of [-1, 1]) put('pfahl', S.x + s * 2.16, S.y - 1, z, 0, 1); for (const x of [-6.1, 6.1]) for (const z of [-4.6, -.5]) put('pfahl', S.x + x, S.y - 1, S.z0 + z, 0, 1);
  for (let z = S.z0 + 8; z < 1124; z += 9) for (const s of [-1, 1]) put('bollard', S.x + s * 1.75, S.y, z, s * Math.PI / 2, .6); const later = (x, z, a, g = T(x, z)) => { const lx = x + Math.sin(a) * .48, lz = z + Math.cos(a) * .48; put('laterneh', x, g, z, a); M.addPost(x, z, .16, g, 3, { thin: 1 }); lampsAt.push([lx, g + 2.5, lz]); };
  for (let z = S.z0 + 4, k = 0; z < S.z1; z += 18.5, k++) later(S.x + (k % 2 ? 1.6 : -1.6), z, k % 2 ? -Math.PI / 2 : Math.PI / 2, S.y); put('bench', S.x, S.y, S.z0 - 3.6, 0); M.addBox(S.x - 1, S.z0 - 4.1, S.x + 1, S.z0 - 3.1, S.y, S.y + .8);
  for (const [x, z, a] of [[X - 2.3, 1150, 1.57], [X + 2.3, 1166, -1.57], [X - 2.3, 1184, 1.57], [X + 2.3, 1199, -1.57], [X + 30, 1187.6, 0], [X + 1.8, Z + 46, -1.57], [X - 1.8, Z + 62, 1.57], [X - 17, Z + 30, 0], [X + 17, Z + 30, 3.14]]) later(x, z, a);
  // ---- Strand: Liegen und Schirme im Sand, Rettungsring aus Felsen an zwei Spitzen
  for (const [a, n] of [[1.35, 4], [1.9, 4], [.35, 3], [2.9, 3]]) for (let k = 0; k < n; k++) { const w = a + k * .045, q = 86, x = I.x + Math.cos(w) * q, z = I.z + Math.sin(w) * q, d = zumUfer(x, z), R = q - d - 9, u = I.x + Math.cos(w) * R, v = I.z + Math.sin(w) * R, yaw = Math.atan2(Math.cos(w), Math.sin(w)); put('lounger', u, T(u, v) - .02, v, yaw); if (k % 2 === 0) put('parasol', u + Math.cos(w + 1.57) * 1.7, T(u, v) - .05, v + Math.sin(w + 1.57) * 1.7, r() * 3, 1, [[.93, .9, .83], [.16, .5, .52]][k / 2 % 2]); frei.push([u, v, 3]); }
  for (const w of [.95, 2.45, 3.6, -.35]) for (let k = 0; k < 7; k++) { const a = w + (r() - .5) * .22, s = .7 + r() * 1.9, q = 100 + (r() - .5) * 10, x0 = I.x + Math.cos(a) * q, z0 = I.z + Math.sin(a) * q, e = zumUfer(x0, z0) - (r() * 7 - 2), x = x0 - Math.cos(a) * e, z = z0 - Math.sin(a) * e; put('rock', x, T(x, z) - s * .35, z, r() * 6, s, [.78, .72, .64]); if (s > 1.2) M.addPost(x, z, s * .8, T(x, z) - 1, s * .8 + 1); frei.push([x, z, s + 1]); }
  // ---- Palmen: Ring hinter dem Strand, Gruppen im Garten; Hibiskus und Buesche dazwischen
  const nah = (x, z, m) => Math.abs(x - X) < 33 + m && z > Z - 17 - m && z < Z + 17 + m || frei.some(f => dist2(x, z, f[0], f[1]) < f[2] + m); let n = 0;
  const palme = (x, z, s) => { const a = r() * 6.28, g = T(x, z) - .1; put('palm', x, g, z, a, s); put('palm_l', x, g, z, a, s); M.addPost(x, z, .3, g, 6, { thin: 1 }); frei.push([x, z, 2.6]); n++; };
  for (const [x, z] of [[-7, -19], [7, -19], [-14, -14.5], [14, -14.5], [-24, -7], [24, -7], [-23, 17.5], [23, 17.5], [-9, 34], [9, 34], [-3.6, 40], [3.6, 40], [-3.4, -40], [3.4, -40], [-3.4, -52], [3.4, -52], [-3.4, -28], [3.4, -26]]) palme(X + x, Z + z, .85 + r() * .3);
  for (let k = 0; k < 1500 && n < 118; k++) { const a = r() * 6.283, q = 30 + r() * 78, x = I.x + Math.cos(a) * q, z = I.z + Math.sin(a) * q, d = zumUfer(x, z); if (d > -11 || nah(x, z, 1.2) || r() > .35 + .65 * smooth(-46, -14, d)) continue; palme(x, z, .75 + r() * .5); }
  for (let k = 0, m = 0; k < 1600 && m < 170; k++) { const a = r() * 6.283, q = 20 + r() * 75, x = I.x + Math.cos(a) * q, z = I.z + Math.sin(a) * q; if (zumUfer(x, z) > -24 || nah(x, z, .3)) continue; m++; put(r() < .45 ? 'oleander' : 'shrub', x, T(x, z) - .06, z, r() * 6, .55 + r() * .6); }
  /* kleine Palmen in den Kuebeln am Haus (Kuebel: tools/make_inselvilla.py) */ [[-19, -9], [19, -9], [-19, 14], [19, 14], [-5.2, -10.8], [5.2, -10.8]].forEach(([x, z], i) => { for (const n of ['palm', 'palm_l']) put(n, X + x, y + .8, Z + z, i * 1.7, .24); });
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) put('oleander', X + s * (6 + k * 1.6), y - .04, Z - 11.4 - r() * .3, r() * 6, .5 + r() * .15);
  void clamp; const m = B.mesh(bm); m.name = 'privatinsel'; group.add(m);
}
