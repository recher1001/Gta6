// Neue Boote: Rennboot „Rochen“, Motoryacht „Alba“, Superyacht „Aurelia“ und Ausflugsboot „Seeschwalbe“. Modelle, Preise und Liegeplaetze; der Bootshaendler steht in laden.js.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, box, tube } from './plane.js';
import { haut, kissen } from './boot.js'; import * as M from './world_map.js';
import { yacht, umriss, ring } from './hafen.js';
import { clamp, dist2 } from './util.js'; import { LIEGE } from './kanal.js'; import { INSELPLATZ, INSEL } from './privatinsel.js'; import { DORADAPLATZ, DORADA } from './villeninsel.js'; import { GROSS, Schiffe } from './schiffe.js';
const F = (c, r, m = 0, e = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, e, t], LACK = F(0xffffff, 40, 50, 0, 1), WEISS = F(0xecebe6, 52, 40), UNTEN = F(0x46181a, 120), NACHT = F(0x141d2c, 44, 40), GLAS = F(0x0c1115, 10, 90), TEAK = F(0x96683f, 150), FUGE = F(0x2c2016, 200), CHROM = F(0xd4d8db, 36, 240), CREME = F(0xded2bc, 180), DUNKEL = F(0x16181b, 96, 50), MOTOR = F(0x1e2126, 46, 90), GRAU = F(0x464a50, 110, 20), WASSER = F(0x2fa6b8, 12, 60), ROT = F(0xff281e, 60, 20, 3), GRUEN = F(0x30ff34, 60, 20, 3), WARM = F(0xffd9a0, 60, 10, 3), SITZ = F(0x1f5f74, 170), ORANGE = F(0xe0762a, 70, 20), PLANE = F(0xf0e7d2, 190);
const mix = (a, b, t) => a + (b - a) * t;
/** Rumpf aus Spanten [z, Kiel, Kimm x, y, Bordkante x, y], weich verbunden */
const spanten = SP => z => { let i = 0; while (i < SP.length - 2 && z > SP[i + 1][0]) i++; const a = SP[Math.max(0, i - 1)], b = SP[i], c = SP[i + 1], d = SP[Math.min(SP.length - 1, i + 2)], u = clamp((z - b[0]) / (c[0] - b[0])); return b.map((_, j) => j ? .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u) : z); };
export function huelle(SP, n, streifen) {
  const T = [], S = spanten(SP), z0 = SP[0][0], z1 = SP[SP.length - 1][0], Q = Array.from({ length: n + 1 }, (_, i) => S(z0 + (z1 - z0) * (1 - (1 - i / n) ** 1.2))), M = [0, .5, 0], add = (g, m) => { for (const q of Array.isArray(g) ? g : [g]) T.push([q, m]); };
  const seite = (s, u, v, m, o = 0, R = Q) => add(haut(R.map(([z, , cx, cy, bx, by]) => [0, .5, 1].map(q => { const t = mix(u, v, q); return [s * (Math.max(.003, mix(cx, bx, t ** .75)) + Math.sin(t * Math.PI) * .03 + o), mix(cy, by, t), z]; })), M), m);
  for (const s of [1, -1]) { add(haut(Q.map(([z, k, cx, cy]) => [[0, k, z], [s * cx * .55, k + (cy - k) * .42, z], [s * cx, cy, z]]), M), UNTEN); for (const [u, v, m, o] of streifen) seite(s, u, v, m, o); }
  { const q = Q[0], K = [[-q[4], q[5]], [-q[2], q[3]], [0, q[1]], [q[2], q[3]], [q[4], q[5]]]; add(haut([K.map(([x, y]) => [x, y, z0]), K.map(([x]) => [x, q[5] + .01, z0])], [0, q[5], 0]), streifen[streifen.length - 1][2]); }
  return { T, S, Q, add, seite };
}
/** geschlossener Aufbau: Umriss unten und oben, Wand und Deckel */
export const stock = (add, o0, o1, y0, y1, m, deckel = m) => { add(haut([ring(o0, y0), ring(o1, y1)], [0, (y0 + y1) / 2, 0]), m); const h = o1.length, zu = []; for (let i = 0; i < h / 2; i++) { const a = o1[i], b = o1[h - 1 - i]; zu.push([[a[0], y1, a[1]], [b[0], y1, b[1]]]); } add(haut(zu), deckel); const a = o0[0], b = o1[0]; add(haut([[[a[0], y0, a[1]], [-a[0], y0, a[1]]], [[b[0], y1, b[1]], [-b[0], y1, b[1]]]], [0, y0, 0]), m); };
const decke = (add, o, y, m) => { const h = o.length, q = []; for (let i = 0; i < h / 2; i++) { const a = o[i], b = o[h - 1 - i]; q.push([[a[0], y, a[1]], [b[0], y, b[1]]]); } add(haut(q), m); };
export const reling = (add, P, h = .9, s = .02) => { for (let i = 0; i < P.length; i++) { const a = P[i], A_ = [a[0], a[1] + h, a[2]]; add(tube(a, A_, s), CHROM); if (i) { const b = P[i - 1]; for (const k of [h, h * .5]) add(tube([b[0], b[1] + k, b[2]], [a[0], a[1] + k, a[2]], k === h ? s * 1.25 : s * .6), CHROM); } } };
// ---- Rennboot: langes Vordeck, zwei Schalensitze, drei Aussenborder, Fluegel
function renner(fein) {
  const { T, S, Q, add } = huelle([[-5.2, -.42, 1.12, -.08, 1.24, .74], [-3, -.46, 1.16, -.08, 1.32, .8], [-.6, -.46, 1.1, -.04, 1.28, .88], [1.8, -.38, .86, .06, 1.06, .96], [3.8, -.28, .5, .12, .7, 1.02], [5.2, -.1, .2, .26, .34, 1.03], [6, .14, .05, .42, .12, 1.0], [6.4, .45, .004, .62, .02, .96]], fein ? 26 : 9, [[0, .34, WEISS], [.34, .4, CHROM, .006], [.4, .72, LACK], [.72, .82, DUNKEL, .006], [.82, 1, LACK]]);
  const deck = (a, b, m) => { const D = Q.filter(q => q[0] > a && q[0] < b); if (D.length < 2) return; add(haut([S(a), ...D, S(b)].map(([z, , , , bx, by]) => [-1, -.5, -.16, .16, .5, 1].map(t => [t * bx, by + .12 * (1 - t * t) * Math.min(1, bx), z]))), m); }; deck(-.4, 6.38, LACK); deck(-5.18, -2.9, LACK);
  add(haut([...Q.filter(q => q[0] > -.3 && q[0] < 5.6)].map(([z, , , , bx, by]) => [-.16, .16].map(t => [t * bx + (t < 0 ? -.0 : 0), by + .125 * Math.min(1, bx) + .004, z]))), WEISS); // Mittelstreifen
  for (const s of [1, -1]) { const C = [-2.9, -2, -1.2, -.4].map(S); add(haut(C.map(([z, , , , bx, by]) => [[s * bx, by, z], [s * (bx - .16), by + .02, z], [s * (bx - .2), .2, z]]), [0, 9, 0]), DUNKEL); add(tube([s * .82, 1.02, -4.7], [s * .74, 1.62, -4.95], .035), DUNKEL); }
  add(box(0, .19, -1.65, 1.06, .02, 1.27), GRAU); add(box(0, .6, -2.9, 1.1, .4, .02), DUNKEL); add(box(0, .62, -.42, 1.06, .36, .02), DUNKEL); add(box(0, 1.65, -4.98, .98, .025, .22, .12), LACK); add(box(0, .9, -.62, .8, .03, .16, -.6), GRAU);
  for (const x of [.5, -.5]) { add(kissen(x, .52, -1.75, .3, .1, .3), CREME); add(kissen(x, .92, -2.1, .3, .36, .1, -.16), LACK); add(kissen(x, .92, -2.03, .22, .3, .08, -.16), CREME); } add(new THREE.TorusGeometry(.17, .02, 6, 20).rotateX(-.5).translate(.5, .92, -.86), DUNKEL);
  { const o = Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * 2.5; return [Math.sin(a) * 1.05, -.55 + Math.cos(a) * .55]; }), u = o.map(([x, z]) => [x, S(z)[5] + .06, z]), v = o.map(([x, z]) => [x * .9, S(z)[5] + .4, z - .34]); add(haut([u, v], [0, .8, -.9]), GLAS); add(haut([u, v].map(r => r.map(p => [p[0] * .985, p[1], p[2] - .012])), [0, 1, 9]), GLAS); }
  for (const x of [-.62, 0, .62]) { add(kissen(x, .98, -5.62, .2, .34, .3), MOTOR); add(box(x, 1.12, -5.62, .205, .05, .31), LACK); add(box(x, .3, -5.6, .07, .5, .14), MOTOR); add(new THREE.CylinderGeometry(.05, .02, .5, 8).rotateX(Math.PI / 2).translate(x, -.3, -5.66), MOTOR); if (fein) { add(new THREE.CylinderGeometry(.17, .17, .05, 14).rotateX(Math.PI / 2).translate(x, -.3, -5.95), CHROM); } }
  if (fein) { for (const s of [1, -1]) { add(box(s * .5, 1.11, 3.4, .1, .02, .24), CHROM); add(box(s * .9, .99, -4, .03, .03, .16), CHROM); } for (const z of [1.1, 2.1, 3.1]) add(box(0, S(z)[5] + .15, z, .34, .012, .3), DUNKEL); }
  add(box(.13, 1.02, 5.8, .05, .03, .06), ROT); add(box(-.13, 1.02, 5.8, .05, .03, .06), GRUEN); return bake(T);
}
// ---- Ausflugsboot: flacher Rumpf, Sitzreihen unter hellem Sonnendach, grosse Scheiben, Steuerstand vorn
function ausflug(fein) {
  const { T, S, Q, add } = huelle([[-7.2, -.5, 1.9, -.1, 2.0, .92], [-4, -.6, 2.05, -.12, 2.15, .92], [0, -.62, 2.08, -.12, 2.18, .94], [3.4, -.58, 1.9, -.06, 2.05, 1.02], [5.6, -.5, 1.2, -.02, 1.45, 1.16], [6.9, -.36, .5, .06, .7, 1.3], [7.5, -.1, .04, .18, .1, 1.38]], fein ? 22 : 8, [[0, .18, NACHT], [.18, .3, ORANGE], [.3, .82, LACK], [.82, 1, WEISS, .02]]);
  add(haut(Q.map(([z, , , , bx, by]) => [[-bx + .08, z > 4.6 ? by : .42, z], [bx - .08, z > 4.6 ? by : .42, z]])), TEAK); if (fein) for (let i = -8; i <= 8; i++) add(box(i * .23, .424, -1.2, .006, .002, 5.7), FUGE);
  for (const s of [1, -1]) { add(haut(Q.filter(q => q[0] < 4.7).map(([z, , , , bx, by]) => [[s * bx, by, z], [s * (bx - .14), by + .02, z], [s * (bx - .16), .4, z]]), [0, 9, 0]), WEISS); }
  add(haut([[-1, 1].map(s => [s * 1.62, .42, 4.6]), [-1, 1].map(s => [s * 1.62, 1.14, 4.62])], [0, .8, 9]), WEISS);
  const zr = [-5.9, -4.9, -3.9, -2.9, -1.9, -.9, .1, 1.1]; for (const z of zr) for (const s of [1, -1]) { add(box(s * 1.22, .64, z, .62, .22, .2), WEISS); add(kissen(s * 1.22, .9, z, .62, .06, .24), SITZ); add(kissen(s * 1.22, 1.2, z - .26, .62, .26, .05, -.12), SITZ); }
  add(kissen(0, .9, -6.72, 1.5, .07, .26), SITZ); add(kissen(0, 1.2, -7.0, 1.5, .24, .05), SITZ);
  // Dach auf schlanken Pfosten, davor schraege Frontscheibe
  const D = umriss(2.02, -6.9, 1.8, 3.4, fein ? 12 : 6); add(haut([ring(D, 2.62), ring(D, 2.72)], [0, 2.6, 0]), ORANGE); decke(add, D, 2.72, PLANE); { const h = D.length, q = []; for (let i = 0; i < h / 2; i++) q.push([[D[i][0], 2.62, D[i][1]], [D[h - 1 - i][0], 2.62, D[h - 1 - i][1]]]); add(haut(q, [0, 99, 0]), WEISS); } add(box(0, 2.67, -6.9, 2.02, .05, .02), ORANGE);
  for (const s of [1, -1]) { for (const z of [-6.8, -4.4, -2.4, -.4, 1.5]) add(tube([s * 2.0, .95, z], [s * 1.95, 2.64, z], .035), CHROM); add(haut([[-6.7, 1.4].map(z => [s * 2.03, .98, z]), [-6.7, 1.4].map(z => [s * 2.01, 1.42, z])], [0, 1, 0]), GLAS); add(haut([[-6.7, 1.4].map(z => [s * 2.02, .98, z]), [-6.7, 1.4].map(z => [s * 2.0, 1.42, z])], [s * 9, 1, 0]), GLAS); }
  { const o = Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - .5) * Math.PI * .92; return [Math.sin(a) * 1.75, 2.9 + Math.cos(a) * 1.05]; }), u = o.map(([x, z]) => [x, 1.12, z]), v = o.map(([x, z]) => [x * .96, 1.78, z - .3]); add(haut([u, v], [0, 1.4, 2]), GLAS); add(haut([u, v], [0, 1.4, 9]), GLAS); for (let i = 0; i < 10; i++) add(tube(v[i], v[i + 1], .02), CHROM); }
  add(box(.7, .9, 3.35, .55, .48, .16), WEISS); add(box(.7, 1.4, 3.3, .5, .03, .16, -.5), DUNKEL); add(new THREE.TorusGeometry(.26, .02, 6, 22).rotateX(-.4).translate(.7, 1.36, 3.0), DUNKEL); add(kissen(.7, .95, 2.35, .3, .08, .26), SITZ); add(kissen(.7, 1.3, 2.1, .3, .28, .06, -.1), SITZ); add(box(.7, .65, 2.35, .08, .24, .08), CHROM);
  for (const s of [1, -1]) { reling(add, [4.8, 5.6, 6.3, 6.9].map(z => { const q = S(z); return [s * (q[4] - .08), q[5], z]; }), .55); if (fein) for (const z of [-5, -1.5, 2]) { add(new THREE.TorusGeometry(.2, .07, 6, 14).rotateY(Math.PI / 2).translate(s * (S(z)[4] + .08), .5, z), DUNKEL); } }
  if (fein) { add(new THREE.TorusGeometry(.28, .07, 8, 18).rotateY(Math.PI / 2).translate(2.08, 1.8, -5.6), ORANGE); add(new THREE.TorusGeometry(.28, .07, 8, 18).rotateY(Math.PI / 2).translate(-2.08, 1.8, -5.6), ORANGE); for (const z of [-6, -4, -2, 0, 1.6]) add(box(0, 2.6, z, .22, .02, .06), WARM); }
  add(tube([0, 2.7, -6.6], [0, 4.1, -6.7], .025), WEISS); add(haut([[[0, 4.05, -6.72], [0, 3.6, -6.7]], [[.03, 4.0, -7.5], [.03, 3.55, -7.5]]], [-9, 4, -7]), ORANGE); add(haut([[[0, 4.05, -6.72], [0, 3.6, -6.7]], [[.03, 4.0, -7.5], [.03, 3.55, -7.5]]], [9, 4, -7]), ORANGE);
  add(box(.3, 1.42, 7.1, .05, .04, .06), ROT); add(box(-.3, 1.42, 7.1, .05, .04, .06), GRUEN); return bake(T);
}
// ---- Superyacht, 46 m: drei Decks, Pool am Heck, Landeplatz auf dem Vorschiff
function mega(fein) {
  const k = fein ? 16 : 7, { T, S, Q, add, seite } = huelle([[-22, -1.7, 3.9, -.2, 4.2, 2.6], [-14, -2, 4.4, -.2, 4.6, 2.7], [-4, -2.1, 4.5, -.1, 4.7, 3.0], [6, -2, 4.0, .1, 4.5, 3.6], [13, -1.8, 2.6, .12, 3.6, 4.2], [18.5, -1.5, 1.1, .22, 2.1, 4.7], [22, -1.0, .2, .32, .7, 5.0], [23.6, -.2, .01, .45, .05, 5.15]], fein ? 28 : 10, [[0, .1, UNTEN], [.1, .16, WEISS], [.16, 1, LACK]]);
  for (const s of [1, -1]) { const R = (a, b) => Array.from({ length: 8 }, (_, i) => S(mix(a, b, i / 7))); seite(s, .56, .72, GLAS, .015, R(-12, 2)); seite(s, .56, .7, GLAS, .015, R(4, 13)); add(haut(Q.map(([z, , , , bx, by]) => [[s * (bx + .05), by, z], [s * (bx + .05), by + .12, z], [s * Math.max(.005, bx - .2), by + .13, z]]), [0, 0, 0]), TEAK); }
  // Decks: Hauptdeck hinten in Teak, Vorschiff weiss
  add(haut(Q.filter(q => q[0] < 8).map(([z, , , , bx, by]) => [[-bx + .15, Math.min(by, 2.9) - .02, z], [bx - .15, Math.min(by, 2.9) - .02, z]])), TEAK); add(haut(Q.filter(q => q[0] > 4).map(([z, , , , bx, by]) => [-1, 0, 1].map(t => [t * Math.max(.004, bx - .15), by + .08 + .12 * (1 - t * t) * Math.min(1, bx / 2), z]))), WEISS);
  if (fein) for (let i = -17; i <= 17; i++) add(box(i * .24, 2.72, -17.5, .008, .012, 4.4), FUGE);
  add(box(0, .5, -23.1, 3.8, .12, 1.2), WEISS); add(box(0, .63, -23.1, 3.7, .012, 1.1), TEAK); for (const s of [1, -1]) for (let i = 0; i < 8; i++) add(box(s * 3.1, .75 + i * .25, -22.6 + i * .28, .7, .03, .16), TEAK);
  // Pool und Liegen am Heck
  add(box(0, 2.95, -18.6, 1.9, .24, 1.5), WEISS); add(box(0, 3.16, -18.6, 1.6, .035, 1.2), WASSER); for (const x of [-3.2, -2.3, 2.3, 3.2]) { add(kissen(x, 2.95, -20.3, .34, .1, .85), CREME); add(kissen(x, 3.2, -19.6, .34, .22, .08, .5), CREME); }
  // Aufbau in drei Stockwerken mit umlaufendem Glas
  const U = [[3.75, -13.5, 6, 12.5, 2.88, 5.5], [3.45, -11.5, 4, 9.6, 5.72, 8.1], [2.9, -8, 1.2, 5.4, 8.32, 10.4]];
  U.forEach(([b, z0, z1, z2, y0, y1], i) => { const O = (q, d) => umriss(b * q, z0, z1 - d, z2 - d * 1.6, k), h = y1 - y0; stock(add, O(1, 0), O(.995, .15), y0, y0 + h * .28, WEISS); stock(add, O(.98, .3), O(.95, .9), y0 + h * .28, y0 + h * .86, GLAS); stock(add, O(.985, .8), O(.985, .9), y0 + h * .86, y1, WEISS);
    const D = umriss(b * 1.13, z0 - (i < 2 ? 5 : 2.2), z1 - .4, z2 - .3, k); stock(add, D, D, y1, y1 + .24, WEISS, i < 2 ? TEAK : WEISS); { const h2 = D.length, q = []; for (let j = 0; j < h2 / 2; j++) q.push([[D[j][0], y1, D[j][1]], [D[h2 - 1 - j][0], y1, D[h2 - 1 - j][1]]]); const g = haut(q, [0, 99, 0]); add(g, WEISS); }
    if (fein) { for (const s of [1, -1]) { for (let z = z0 + .3; z < z1 - 1; z += 2.4) add(box(s * b * .975, y0 + h * .56, z, .05, h * .3, .07), WEISS); if (i < 2) { reling(add, Array.from({ length: 9 }, (_, j) => [s * (b * 1.13 - .12), y1 + .24, mix(z0 - 4.8, z1 - 1, j / 8)]), .95, .022); } for (let z = z0 - (i < 2 ? 4 : 1.5); z < z1; z += 3) add(box(s * (b * 1.02), y1 - .015, z, .12, .02, .12), WARM); add(tube([s * (b - .1), y0, z0 - 4.2], [s * (b - .1), y1, z0 - 4.2], .07), CHROM); } if (i < 2) reling(add, [-1, -.5, 0, .5, 1].map(t => [t * (b * 1.13 - .12), y1 + .24, z0 - 4.85]), .95, .022); } });
  // Sitzgruppen, Whirlpool auf dem Sonnendeck, Mast mit Radar
  add(kissen(0, 3.2, -15.3, 2, .2, .5), CREME); add(kissen(0, 3.6, -14.9, 2, .3, .12), CREME); add(box(0, 3.3, -16.6, .9, .04, .45), TEAK); add(kissen(0, 6.05, -14.6, 1.7, .16, .5), CREME); add(new THREE.CylinderGeometry(1.25, 1.35, .6, fein ? 26 : 10).translate(0, 8.6, -13.2), WEISS); add(new THREE.CylinderGeometry(1.05, 1.05, .03, fein ? 26 : 10).translate(0, 8.9, -13.2), WASSER);
  for (const s of [1, -1]) add(haut([[[s * 1.4, 10.6, -5.4], [s * 1.4, 10.6, -3.2]], [[s * .5, 13, -6], [s * .5, 13, -4.8]]], [0, 11, -4.5]), WEISS), add(haut([[[s * 1.34, 10.6, -5.4], [s * 1.34, 10.6, -3.2]], [[s * .44, 13, -6], [s * .44, 13, -4.8]]], [s * 9, 11, -4.5]), WEISS); add(box(0, 13.05, -5.4, .9, .08, .7), WEISS); for (const x of [-1.6, 1.6]) add(new THREE.SphereGeometry(.7, 14, 10).translate(x, 11.3, -1), WEISS); add(box(0, 13.35, -5.2, 1.3, .07, .14), GRAU); add(tube([0, 13, -5.8], [0, 14.2, -5.95], .04), WEISS); add(box(0, 14.24, -5.95, .06, .06, .06), WARM);
  // Hubschrauberplatz
  { const y = S(15.2)[5] + .28; add(new THREE.CylinderGeometry(2.6, 2.7, .1, 32).translate(0, y, 14.8), GRAU); add(new THREE.TorusGeometry(2.25, .06, 4, 36).rotateX(Math.PI / 2).scale(1, .3, 1).translate(0, y + .055, 14.8), WEISS); for (const x of [-.6, .6]) add(box(x, y + .06, 14.8, .12, .012, .9), WEISS); add(box(0, y + .06, 14.8, .5, .012, .12), WEISS); }
  if (fein) { for (const s of [1, -1]) { reling(add, [11, 13, 15, 17, 19, 20.6, 22].map(z => { const q = S(z); return [s * Math.max(.05, q[4] - .1), q[5] + .1, z]; }), .9, .024); reling(add, [-21.8, -20, -18, -16, -14, -12].map(z => { const q = S(z); return [s * (q[4] - .12), q[5] + .1, z]; }), .9, .022); for (const z of [-16, -8, 0, 8]) { const q = S(z); add(new THREE.CapsuleGeometry(.28, 1, 4, 10).translate(s * (q[4] + .3), q[5] - 1.3, z), NACHT); } } }
  add(box(2.2, 4.8, 18.6, .08, .08, .1), ROT); add(box(-2.2, 4.8, 18.6, .08, .08, .1), GRUEN); return bake(T);
}
/** sitz: Platz am Steuer [x, y, z]; steh: Figur steht */
const MASS = { jetski: { L: 1.6, W: .55, H: 1.15, sitz: [0, .62, -.28] }, renner: { L: 6, W: 1.3, H: 1.4, sitz: [.5, .33, -1.7] }, jacht: { L: 8.8, W: 2.35, H: 5.1, sitz: [.8, 3.42, -.62] }, ausflug: { L: 7.4, W: 2.15, H: 2.8, sitz: [.7, .72, 2.4] }, mega: { L: 23, W: 4.75, H: 13, sitz: [0, 8.3, 1.5] } };
// ---- Jetski: kurzer Rumpf mit Trittflaechen, lange Sitzbank, Lenker auf hoher Nase
function jetski(fein) {
  const { T, S, Q, add } = huelle([[-1.5, -.24, .4, -.06, .5, .14], [-.9, -.27, .44, -.06, .54, .15], [0, -.27, .42, -.02, .53, .2], [.7, -.2, .3, .06, .44, .32], [1.2, -.06, .16, .16, .28, .42], [1.55, .14, .03, .28, .08, .46]], fein ? 22 : 8, [[0, .4, DUNKEL], [.4, .52, CHROM, .008], [.52, 1, LACK]]);
  add(haut(Q.map(([z, , , , bx, by]) => [-1, -.5, 0, .5, 1].map(t => [t * bx, by + (z > .3 ? .1 * (1 - t * t) * Math.min(1, bx * 2) : 0), z]))), LACK);
  for (const s of [1, -1]) { add(box(s * .4, .175, -.62, .1, .012, .75), DUNKEL); add(box(s * .52, .2, -.6, .03, .05, .85), LACK); }
  const bank = [[-1.36, .3, .14], [-1.1, .5, .19], [-.6, .56, .19], [-.1, .56, .17], [.22, .6, .16]]; add(haut(bank.map(([z, y, w]) => [[-w - .07, .14, z], [-w, y - .1, z], [-w * .6, y, z], [w * .6, y, z], [w, y - .1, z], [w + .07, .14, z]]), [0, .2, -.5]), LACK); add(kissen(0, .535, -.3, .15, .05, .36), SITZ); add(kissen(0, .53, -.86, .14, .045, .18), SITZ); add(box(0, .35, -1.34, .1, .015, .06), DUNKEL);
  add(haut([[.16, .62, .15], [.45, .82, .17], [.75, .72, .2], [1.1, .52, .16], [1.35, .46, .06]].map(([z, y, w]) => [[-w - .1, .3, z], [-w, y - .08, z], [0, y, z], [w, y - .08, z], [w + .1, .3, z]]), [0, .3, .6]), LACK); add(haut([[.42, .83, .13], [.5, 1.0, .11], [.62, .78, .16]].map(([z, y, w]) => [[-w, y - .05, z], [0, y, z], [w, y - .05, z]])), GLAS);
  add(tube([0, .66, .36], [0, .8, .2], .04), DUNKEL); add(tube([-.34, .81, .13], [.34, .81, .13], .018), CHROM); add(box(0, .81, .17, .09, .025, .05), DUNKEL); for (const s of [1, -1]) { add(tube([s * .22, .81, .13], [s * .37, .81, .125], .026), DUNKEL); add(tube([s * .1, .76, .56], [s * .22, .84, .54], .012), DUNKEL); add(box(s * .25, .85, .54, .055, .032, .015), DUNKEL); }
  add(new THREE.CylinderGeometry(.09, .1, .14, 14).rotateX(Math.PI / 2).translate(0, -.08, -1.54), CHROM); add(box(.05, .455, 1.36, .015, .01, .025), ROT); add(box(-.05, .455, 1.36, .015, .01, .025), GRUEN); void S; return bake(T);
}
export function bootModelle() { const B = { jetski, renner, jacht: yacht, ausflug, mega }; for (const k in B) { A.geo[k] = B[k](true); A.geo[k + '_lo'] = B[k](false); A.meta[k] = { ...MASS[k], seat: null }; } }
/** Preisliste und Schaufenster: Liegeplatz in der Marina Brisa Nova, r: Abstand der Kamera */
export const BOOTE = {
  boat: { p: 3800, t: 'Klein, flink, für jeden Steg', col: [.66, .06, .04] },
  jetski: { p: 6500, t: 'Springt über jede Welle. Platz für zwei', col: [.9, .55, .02] },
  ausflug: { p: 19000, t: 'Für Hafenrundfahrten: Gäste warten am Kanalanleger', col: [.8, .8, .76] },
  renner: { p: 34000, t: 'Drei Motoren und sonst nichts als Bug', col: [.75, .25, .02] },
  jacht: { p: 95000, t: '17 Meter, Flybridge, Sonnendeck', col: [.8, .8, .78] },
  schnellboot: { p: 58000, t: 'Von der Marine ausgemustert, das Bord-MG ist noch dran', col: [.36, .4, .43] },
  patrouille: { p: 135000, t: 'Marineboot mit Schnellfeuerkanone am Bug', col: [.36, .4, .43] },
  mega: { p: 480000, t: '46 Meter: Pool, Whirlpool, Hubschrauberplatz', col: [.03, .06, .12] }
};
/** Fuer Gaeste in Port Safran: Plaetze am Faehrpier, nur fuer gekaufte Boote */
const SAFRAN = { jetski: { x: 21.2, z: 470, yaw: 0 }, boat: { x: 21.6, z: 477, yaw: 0 }, renner: { x: 21.5, z: 490, yaw: 0 }, ausflug: { x: 20.6, z: 505.5, yaw: 0 }, jacht: { x: 20.4, z: 523.5, yaw: 0 }, mega: { x: 28, z: 584.5, yaw: 0 } };
const VERLEIH = [[92, 466], [-1210, 20], [616, 1130]];
export class Marina {
  constructor(W, Car) { this.W = W; this.Car = Car; this.t = 0; this.schiffe = new Schiffe(W, Car); }
  /** Leih-Jetskis liegen im flachen Wasser vor den Straenden, jeder darf damit fahren */
  verleih() {
    const W = this.W, P = W.player; for (const V of VERLEIH) { const d = dist2(P.x, P.z, V[0], V[1]); if (d > 330 || d < 45 && V.da) continue; V.da = 1; if (!V.p) { V.p = []; for (let r = 4; r < 90 && V.p.length < 2; r += 3) for (let k = 0; k < 24 && V.p.length < 2; k++) { const a = k / 24 * 6.283, x = V[0] + Math.sin(a) * r, z = V[1] + Math.cos(a) * r, t = M.terrainH(x, z); if (t < -.8 && t > -2.6 && M.groundH(x, z, 4) < 0 && [0, 1, 2, 3].every(i => M.terrainH(x + [2.5, -2.5, 0, 0][i], z + [0, 0, 2.5, -2.5][i]) < -.7) && !V.p.some(q => dist2(q[0], q[1], x, z) < 8.5)) V.p.push([x, z, Math.atan2(x - V[0], z - V[1])]); } }
      V.p.forEach(([x, z, yaw], i) => { if (W.cars.list.some(c => c.boat && dist2(c.x, c.z, x, z) < 7)) return; const alt = W.cars.list.find(c => c.leih === V && c.nr === i); if (alt && (alt === P.car || alt.rp || alt.hp > 0 && dist2(alt.x, alt.z, P.x, P.z) < 200)) return; if (alt) W.cars.remove(alt); const c = W.cars.add(new this.Car('jetski', x, z, yaw, i ? [.02, .35, .5] : [.9, .55, .02], 0)); c.keep = 1; c.klau = 0; c.leih = V; c.nr = i; }); }
  }
  update(dt) {
    this.schiffe.update(dt); if ((this.t -= dt) > 0) return; this.t = 1; const W = this.W, P = W.player; if (W.mis.cur || W.title || W.laden.on) return; this.verleih();
    for (const [O, nur] of [[LIEGE, 0], [SAFRAN, 1], [INSELPLATZ, 1], [DORADAPLATZ, 1]]) { const m = O.renner; if (dist2(P.x, P.z, m.x, m.z) > 380) continue; for (const k in BOOTE) { const L = O[k], mein = W.boote[k]; if (!L || GROSS[k] || nur && !mein || dist2(P.x, P.z, L.x, L.z) < A.meta[k].L * .6 && P.car) continue; const da = W.cars.list.filter(c => c.kind === k && c.free && !c.gast && !c.rp && c.hp > 0 && !c.sunk); if (da.some(c => c === P.car || c.mode === 'player' || dist2(c.x, c.z, L.x, L.z) < 420 || dist2(c.x, c.z, P.x, P.z) < 300)) continue; if (W.cars.list.some(c => c.boat && dist2(c.x, c.z, L.x, L.z) < A.meta[k].L * .7)) continue; for (const c of da) W.cars.remove(c); const c = W.cars.add(new this.Car(k, L.x, L.z, L.yaw, [...(mein?.col || BOOTE[k].col)], 0)); c.free = c.keep = 1; c.klau = mein ? 0 : 1; } }
    // Leihboot am Steg der Privatinsel und auf Isla Dorada: wer mit dem Hubschrauber kam oder sein Boot verloren hat, kommt damit zurueck
    for (const [O, I] of [[INSELPLATZ, INSEL], [DORADAPLATZ, DORADA]]) { const g = O.gast; if (dist2(P.x, P.z, I.x, I.z) < 380 && !W.cars.list.some(c => c.gast && c.hp > 0 && !c.sunk && (c === P.car || c.rp || dist2(c.x, c.z, I.x, I.z) < 420)) && !W.cars.list.some(c => c.boat && dist2(c.x, c.z, g.x, g.z) < 7)) { const c = W.cars.add(new this.Car('boat', g.x, g.z, g.yaw, [.06, .42, .46], 0)); c.free = c.keep = c.gast = 1; c.klau = 0; } }
  }
}
