// Grosse Schiffe: U-Boot „Muräne“, Kreuzer „Taifun“, Flugzeugtraeger „Leviathan“ und Riesenyacht „Imperia“. Modelle, Ankerplaetze, begehbares Deck, Bordwaffen, Tauchen.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, box, tube } from './plane.js';
import { haut } from './boot.js';
import { umriss } from './hafen.js';
import { BOOTE, huelle, stock, reling } from './boote.js';
import * as M from './world_map.js';
import { clamp, damp, dist2, wrap } from './util.js';
import { LIEGE } from './kanal.js';
import { dach, hoehe, zu } from './dach.js';
const F = (c, r, m = 0, e = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, e, t], LACK = F(0xffffff, 70, 40, 0, 1), GRAU = F(0x7d858b, 120, 40), HELL = F(0x969da2, 120, 40), DECK = F(0x3b3e41, 215), DUNKEL = F(0x1b1d20, 130, 40), ROST = F(0x4a1c1d, 150), GLAS = F(0x0c1115, 10, 90), STAHL = F(0x9aa0a4, 80, 200), LINIE = F(0xe8e6dc, 170), GELB = F(0xd8a520, 160), WEISS = F(0xecebe6, 52, 40), TEAK = F(0x96683f, 150), CREME = F(0xded2bc, 180), WASSER = F(0x2fa6b8, 12, 60), WARM = F(0xffd9a0, 60, 10, 3), /* Scheiben, hinter denen nachts Licht brennt */ STUBE = F(0x3d2e1b, 14, 60, 3), ROT = F(0xff281e, 60, 20, 3), GRUEN = F(0x28ff5a, 60, 20, 3), CHROM = F(0xd4d8db, 36, 240);
const zyl = (r, R, h, x, y, z, n = 20) => new THREE.CylinderGeometry(r, R, h, n).translate(x, y, z), quer = (r, l, x, y, z, n = 16) => new THREE.CylinderGeometry(r, r, l, n).rotateX(Math.PI / 2).translate(x, y, z);
/** Platte mit beliebigem Umriss [x, z] zwischen y0 und y1 */
export function platte(P, y0, y1) { const s = new THREE.Shape(); P.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; }
/** Aufbau mit schraegen Waenden: Mitte x, halbe Breite, z von bis, Hoehe von bis, Einzug */
function block(T, x, b, z0, z1, y0, y1, m, e = .25) { const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = p.getY(i) > 0, k = o ? e : 0; p.setXYZ(i, x + Math.sign(p.getX(i)) * (b - k), o ? y1 : y0, p.getZ(i) > 0 ? z1 - k : z0 + k); } g.computeVertexNormals(); T.push([g, m]); }
const strich = (T, x0, z0, x1, z1, y, b, m) => { const l = Math.hypot(x1 - x0, z1 - z0); T.push([new THREE.BoxGeometry(b, .02, l).rotateY(Math.atan2(x1 - x0, z1 - z0)).translate((x0 + x1) / 2, y, (z0 + z1) / 2), m]); };
const hkreis = (T, x, y, z, r) => { T.push([new THREE.TorusGeometry(r, .12, 4, 40).rotateX(Math.PI / 2).scale(1, .12, 1).translate(x, y, z), LINIE]); for (const s of [-1, 1]) T.push([box(x + s * r * .28, y, z, .16, .012, r * .45), LINIE]); T.push([box(x, y, z, r * .28, .012, .16), LINIE]); };
const radar = (T, x, y, z, b) => { T.push([zyl(.12, .16, .7, x, y + .35, z, 10), DUNKEL], [box(x, y + .8, z, b, .22, .1, -.12), GRAU]); };

// ---- Flugzeugtraeger, 124 m
const TD = 11.2, TP = [[-12.5, -61], [12.5, -61], [15, -52], [16.5, -30], [16.5, 24], [13, 32], [10, 52], [7, 61], [-6.5, 61], [-9.5, 48], [-12, 34], [-18, 22], [-19.5, 4], [-19.5, -28], [-14.5, -44]];
function traeger(fein) {
  const { T, seite, Q } = huelle([[-60, -4.6, 7.6, -.6, 10.6, 10.4], [-45, -5, 9.2, -.6, 11.6, 10.4], [-15, -5, 9.8, -.6, 12.4, 10.4], [15, -5, 9.6, -.6, 12, 10.4], [35, -4.8, 7, -.6, 9.6, 10.4], [48, -4.4, 3.8, -.4, 7, 10.4], [56, -3.6, 1.2, -.2, 4.6, 10.4], [60, -2.2, .1, .2, 3, 10.4]], fein ? 30 : 10, [[0, .1, DUNKEL], [.1, .62, GRAU], [.62, 1, HELL]]);
  T.push([platte(TP, TD - .75, TD), DECK]); { const r = TP.map(([x, z]) => [x * 1.004, z * 1.002]); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; strich(T, a[0] * .985, a[1] * .99, b[0] * .985, b[1] * .99, TD + .012, .22, LINIE); T.push([tube([a[0], TD - .45, a[1]], [b[0], TD - .45, b[1]], .16), DUNKEL]); } }
  for (const s of [1, -1]) { T.push([box(s * 12.2, 6.4, -20 + s * 6, .5, 2.6, 7), DUNKEL]); if (fein) for (let z = -52; z < 44; z += 6.5) { const q = Q.reduce((a, b) => Math.abs(b[0] - z) < Math.abs(a[0] - z) ? b : a); T.push([box(s * (q[4] - .25), 8.6, z, .3, .1, 1.6), DUNKEL], [box(s * (q[4] - 1.1), 4.2, z, .1, .16, .3), GLAS]); } }
  // Landebahn schraeg nach links, Startbahn vorn mit zwei Katapulten, Fangseile
  const y = TD + .014; for (const o of [-5.2, 5.2]) strich(T, -1 + o, -59, -12 + o * .62, 20, y, .3, LINIE); for (let i = 0; i < 12; i++) { const a = i / 12, b = a + .05; strich(T, -1 - 11 * a, -57 + 77 * a, -1 - 11 * b, -57 + 77 * b, y, .35, GELB); }
  for (const x of [-3.4, 4.2]) { strich(T, x, 14, x * .9, 59, y, .5, DUNKEL); strich(T, x - 1.7, 14, x * .9 - 1.6, 59, y, .14, LINIE); strich(T, x + 1.7, 14, x * .9 + 1.6, 59, y, .14, LINIE); T.push([box(x, TD + .01, 11.6, 2, .012, 1.3), HELL]); }
  if (fein) { for (const z of [-46, -41, -36, -31]) T.push([tube([-9.4, TD + .07, z], [6, TD + .07, z + 1.6], .035), STAHL]); for (const [x, z] of [[12.4, -36], [12.4, 20], [-15.4, -14]]) for (const [a, b, c, d] of [[-3.4, -4.5, 3.4, -4.5], [3.4, -4.5, 3.4, 4.5], [3.4, 4.5, -3.4, 4.5], [-3.4, 4.5, -3.4, -4.5]]) strich(T, x + a, z + b, x + c, z + d, y, .16, GELB); for (const [x, z] of [[-5, 56], [5, 56], [-9, -58], [9, -58], [15, 0], [-18, 0]]) T.push([box(x, TD + .05, z, .12, .05, .12), WARM]); }
  { const Z = { 0: [[-1, 0, .1, 1.5], [1, 0, .1, 1.5], [0, 1.5, 1, .1], [0, -1.5, 1, .1]], 7: [[-1, 0, .1, 1.5], [0, 1.5, 1, .1]] }; [[0, 2.6], [7, -.8]].forEach(([n, x]) => Z[n].forEach(([a, b, c, d]) => T.push([box(x + a, y, 50 + b, Math.max(.22, c), .012, Math.max(.22, d)), LINIE]))); }
  hkreis(T, 9.6, y, -48, 3.4);
  // Insel mit Bruecke, Radar, Schornstein
  block(T, 12.6, 2.9, -9, 13, TD, TD + 4.2, HELL, .1); block(T, 12.5, 2.7, -6, 12, TD + 4.2, TD + 7.4, HELL, .15); block(T, 12.3, 3.3, 3, 12.6, TD + 7.4, TD + 9.8, GRAU, .3); block(T, 12.4, 1.9, -5.4, 1.4, TD + 7.4, TD + 10.8, GRAU, .35);
  T.push([box(9.12, TD + 8.8, 7.7, .05, .55, 4.3), STUBE], [box(12.3, TD + 8.8, 12.42, 2.9, .55, .05), STUBE], [box(9.78, TD + 6.2, 4, .04, .4, 5.4), GLAS], [box(12.4, TD + 10.85, -2, 1.3, .06, 2.6), DUNKEL], [zyl(.28, .6, 7, 12.4, TD + 13, 5, 10), GRAU], [box(12.4, TD + 13.4, 5, 2.6, .07, .14), GRAU], [box(12.4, TD + 15.2, 5, 1.7, .06, .12), GRAU], [box(12.4, TD + 16.6, 5, .08, .08, .08), ROT], [new THREE.SphereGeometry(1.05, 16, 12).translate(12.4, TD + 10.7, 9.8), WEISS]); radar(T, 12.4, TD + 11, .6, 2.2); for (const s of [1, -1]) T.push([box(12.4 + s * 1.5, TD + 11.5, 3.4, .05, .9, .9), DUNKEL]);
  if (fein) { for (let z = -8; z < 12; z += 2.4) T.push([box(9.66, TD + 2.2, z, .05, .9, .42), DUNKEL], [box(9.6, TD + 3.4, z, .08, .06, .12), WARM]); reling((g, m) => T.push([g, m]), [[9.2, TD + 9.85, 3.3], [9.2, TD + 9.85, 8], [9.2, TD + 9.85, 12.2], [15.3, TD + 9.85, 12.2]], .9, .03); }
  for (const [x, z] of [[-17.8, 24], [15.4, -56], [-15, -48], [14.6, 34]]) T.push([zyl(.9, 1.1, 1, x, TD - .3, z, 14), GRAU], [new THREE.SphereGeometry(.75, 14, 10).translate(x, TD + .9, z), WEISS], [quer(.13, 1.7, x, TD + .55, z + 1), DUNKEL]);
  T.push([box(-6, TD - 1.2, 61, .1, .1, .1), GRUEN], [box(6, TD - 1.2, 61, .1, .1, .1), ROT]); void seite; return bake(T);
}
// ---- Kreuzer, 94 m: Geschuetztuerme vorn und hinten, Lenkwaffenschaechte, Heliplatz am Heck
const KD = [[-4.7, -45], [4.7, -45], [5.4, -36], [5.5, -25], [-5.5, -25], [-5.4, -36]];
function kreuzer(fein) {
  const { T, Q } = huelle([[-46, -3, 4, -.3, 4.8, 3.4], [-34, -3.4, 5, -.3, 5.6, 3.5], [-10, -3.6, 5.6, -.3, 6.2, 3.9], [12, -3.5, 4.9, -.2, 5.8, 4.4], [28, -3.1, 2.8, -.1, 4.2, 5.2], [40, -2.4, .9, .1, 2.2, 6], [47, -1, .05, .5, .35, 6.6]], fein ? 28 : 10, [[0, .1, DUNKEL], [.1, 1, LACK]]), add = (g, m) => T.push([g, m]);
  add(haut(Q.filter(q => q[0] < -9).map(([z, , , , bx, by]) => [[-bx + .06, by - .02, z], [bx - .06, by - .02, z]])), DECK); add(haut(Q.filter(q => q[0] > -13).map(([z, , , , bx, by]) => [-1, 0, 1].map(t => [t * Math.max(.02, bx - .06), by - .02 + .1 * (1 - t * t), z]))), DECK);
  block(T, 0, 5.3, -23, -13, 3.6, 7.6, LACK, .5); for (const s of [1, -1]) T.push([box(s * 2.4, 5.4, -23.02, 1.9, 1.6, .05), DUNKEL]); block(T, 0, 5.4, -13, 13, 3.9, 7.2, LACK, .55); block(T, 0, 4.7, -1, 12.4, 7.2, 9.8, LACK, .5); block(T, 0, 4.3, 3, 11.8, 9.8, 11.8, HELL, .4);
  T.push([box(0, 10.95, 11.55, 3.7, .38, .06), STUBE]); for (const s of [1, -1]) T.push([box(s * 4.04, 10.95, 7.4, .06, .38, 3.6), STUBE], [box(s * 4.75, 8.5, 9, .06, .95, .95, 0, s * .16), DUNKEL], [box(s * 4.75, 8.5, 2, .06, .95, .95, 0, s * .16), DUNKEL]);
  // zwei Schornsteine, Gittermast (niedrig genug fuer die Meerbruecke), Radar
  for (const z of [-4.5, -10.5]) { block(T, 0, 1.8, z - 2, z + 2, 7.2, 10.6, HELL, .45); T.push([box(0, 10.64, z, 1.2, .06, 1.4), DUNKEL]); }
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) add(tube([x * 1.1, 9.7, 1 + z * .9], [x * .25, 13.6, 1 + z * .2], .09), GRAU); for (const y of [10.8, 12, 13]) add(box(0, y, 1, 1.9 - (y - 10.8) * .5, .05, .08), GRAU); add(box(0, 13.75, 1, .07, .07, .07), ROT); radar(T, 0, 11.8, 6.4, 1.7); add(new THREE.SphereGeometry(.62, 14, 10).translate(2.6, 12.3, 9.4), WEISS); add(new THREE.SphereGeometry(.62, 14, 10).translate(-2.6, 12.3, 9.4), WEISS);
  // Schaechte fuer Lenkwaffen vor der Bruecke
  add(box(0, 5.0, 17.6, 2.6, .3, 2.6), HELL); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) add(box(-1.8 + i * 1.2, 5.32, 15.8 + j * 1.2, .46, .03, .46), DUNKEL);
  // Heliplatz, Nahbereichskanonen, Boote, Anker
  hkreis(T, 0, 3.53, -35, 3.5); for (const [x, y, z] of [[0, 7.6, -18], [3.9, 7.2, 12.2], [-3.9, 7.2, 12.2]]) T.push([zyl(.55, .7, .7, x, y + .35, z, 14), GRAU], [new THREE.SphereGeometry(.5, 14, 10).translate(x, y + 1.2, z), WEISS], [quer(.09, 1.3, x, y + .95, z + .8 * Math.sign(z)), DUNKEL]);
  if (fein) { for (const s of [1, -1]) { reling(add, [-44, -40, -35, -30, -25].map(z => [s * (z < -40 ? 4.75 : 5.35), 3.5, z]), .85, .022); reling(add, [15, 20, 25, 30, 35, 40, 44].map(z => { const q = Q.reduce((a, b) => Math.abs(b[0] - z) < Math.abs(a[0] - z) ? b : a); return [s * Math.max(.1, q[4] - .15), q[5], z]; }), .85, .022); add(new THREE.CapsuleGeometry(.62, 3.4, 5, 12).rotateX(Math.PI / 2).translate(s * 5.2, 8, -8), F(0xc05a20, 110)); for (let z = -11; z < 12; z += 2.3) add(box(s * 5.2, 5.9, z, .06, .18, .18), STUBE); add(box(s * 1.5, 4.6, 40.4, .12, .4, .3), DUNKEL); for (let z = -40; z < 38; z += 9) { const q = Q.reduce((a, b) => Math.abs(b[0] - z) < Math.abs(a[0] - z) ? b : a); add(box(s * (q[4] - .3), q[5] - .5, z, .32, .06, .06), WARM); } } }
  add(box(.6, 6.7, 45.5, .06, .06, .1), ROT); add(box(-.6, 6.7, 45.5, .06, .06, .1), GRUEN); return bake(T);
}
/** Geschuetzturm des Kreuzers: dreht sich mit dem Blick */
function kturm() { const T = []; block(T, 0, 1.55, -1.9, 1.7, 0, 1.75, LACK, .5); T.push([zyl(1.7, 1.7, .2, 0, 0, 0, 24), DUNKEL], [quer(.17, 1.4, 0, 1, 2), DUNKEL], [quer(.115, 5, 0, 1, 4.4), GRAU], [quer(.15, .5, 0, 1, 6.7), DUNKEL]); return bake(T); }
// ---- U-Boot, 48 m
function uboot(fein) {
  const n = fein ? 30 : 12, T = [], R = [[-23.5, .12], [-20, .75], [-15, 1.6], [-9, 2.2], [0, 2.45], [12, 2.45], [18, 2.2], [21.6, 1.5], [23.4, .7], [23.9, .05]], ringe = [], H = fein ? 40 : 14; for (let i = 0; i <= H; i++) { const z = -23.5 + 47.4 * i / H; let j = 0; while (j < R.length - 2 && z > R[j + 1][0]) j++; const u = clamp((z - R[j][0]) / (R[j + 1][0] - R[j][0])), a = R[j][1], b = R[j + 1][1], v = u * u * (3 - 2 * u), r = z > 18 ? 2.45 * Math.sqrt(Math.max(.0004, 1 - ((z - 14) / 9.92) ** 2)) : a + (b - a) * (j < 3 ? u : v); ringe.push([z, r]); }
  const spalte = (a0, a1, m) => { const k = Math.max(3, Math.round(n * (a1 - a0) / 6.28)); T.push([haut(ringe.map(([z, r]) => Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [Math.cos(a) * r, -.85 + Math.sin(a) * r, z]; })), [0, -.85, 0].map((v, i) => i === 2 ? 0 : v)), m]); }; spalte(-.25, Math.PI + .25, LACK); spalte(Math.PI + .25, Math.PI * 2 - .25, ROST);
  T.push([box(0, 1.62, 1, 1.05, .06, 15), DUNKEL]); if (fein) for (let z = -13; z < 15; z += 1.1) T.push([box(0, 1.69, z, .95, .01, .03), GRAU]);
  // Turm mit Tiefenrudern, Sehrohren und Luke
  const S = (b, z0, z1, y) => Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 6.2832, c = Math.cos(a); return [Math.sin(a) * b * (1 - .28 * Math.max(0, -c)), y, (z0 + z1) / 2 + c * (z1 - z0) / 2]; }); T.push([haut([S(.95, 2.6, 9.6, 1.3), S(.9, 2.8, 9.4, 3.2), S(.82, 3.1, 9.1, 4.9)], [0, 3, 6]), LACK], [platte(S(.82, 3.1, 9.1, 0).slice(0, -1).map(p => [p[0], p[2]]), 4.86, 4.92), DUNKEL], [box(0, 3.1, 7.4, 2.6, .08, .6), LACK], [box(0, 4.6, 8.72, .5, .14, .05), GLAS]);
  T.push([zyl(.1, .1, 3, .22, 6.2, 6.6, 10), STAHL], [box(.22, 7.7, 6.66, .13, .2, .16), DUNKEL], [zyl(.07, .07, 2.4, -.25, 6, 5.8, 10), STAHL], [new THREE.SphereGeometry(.16, 10, 8).translate(-.25, 7.25, 5.8), DUNKEL], [zyl(.035, .035, 2, 0, 5.9, 4.4, 6), DUNKEL], [zyl(.42, .42, .1, 0, 1.72, -4, 18), GRAU], [zyl(.42, .42, .1, 0, 1.72, 12.4, 18), GRAU]);
  // Heck: Ruderkreuz und Schraube
  T.push([box(0, -.85, -20.6, 3.1, .1, .8), LACK], [box(0, -.85, -20.6, .1, 2.5, .8), LACK], [quer(.35, .8, 0, -.85, -23.7), STAHL]); for (let i = 0; i < 7; i++) T.push([new THREE.BoxGeometry(.42, 1.5, .05).rotateY(.6).translate(0, .85, 0).rotateZ(i * .8976).translate(0, -.85, -23.9), F(0xa07a3a, 80, 200)]);
  if (fein) for (const s of [1, -1]) { for (const z of [19.6, 20.6]) T.push([quer(.24, .3, s * .72, -.55 - (z - 19.6) * .9, 21.6), DUNKEL]); for (let z = -10; z < 14; z += 4) T.push([box(s * 1.9, .9, z, .12, .05, .7, 0, -s * .8), DUNKEL]); } T.push([box(.85, 3.6, 6, .06, .06, .1), GRUEN], [box(-.85, 3.6, 6, .06, .06, .1), ROT]); return bake(T);
}
// ---- Riesenyacht, 92 m: vier Decks, Pool, Strandklub, grosser Heliplatz. Flach genug fuer die Meerbruecke
const GH = 6.0, GP = Array.from({ length: 20 }, (_, i) => [Math.sin(i / 20 * 6.2832) * 6.6, 29 + Math.cos(i / 20 * 6.2832) * 6.6]);
function giga(fein) {
  const { T, S, Q, seite } = huelle([[-44, -2.4, 6.4, -.2, 7.2, 2.4], [-30, -2.8, 7.4, -.2, 8.0, 3.2], [-8, -3, 7.6, -.1, 8.2, 3.8], [12, -2.9, 6.8, .1, 7.8, 4.4], [27, -2.5, 4.4, .2, 6.2, 5.1], [38, -1.9, 1.7, .3, 3.2, 5.7], [44, -1, .3, .5, 1.0, 6.1], [47, -.2, .01, .8, .06, 6.3]], fein ? 32 : 11, [[0, .08, ROST], [.08, .14, WEISS], [.14, 1, LACK]]), add = (g, m) => { for (const q of Array.isArray(g) ? g : [g]) T.push([q, m]); }, R = (a, b, n = 9) => Array.from({ length: n + 1 }, (_, i) => S(a + (b - a) * i / n)), k = fein ? 16 : 7;
  for (const s of [1, -1]) { for (const [a, b] of [[-36, -20], [-17, 2], [5, 22]]) seite(s, .58, .74, GLAS, .02, R(a, b)); add(haut(Q.map(([z, , , , bx, by]) => [[s * (bx + .06), by, z], [s * (bx + .06), by + .14, z], [s * Math.max(.005, bx - .24), by + .15, z]]), [0, 0, 0]), TEAK); }
  add(haut(Q.map(([z, , , , bx, by]) => [-1, 0, 1].map(t => [t * Math.max(.004, bx - .18), by + .04 + .1 * (1 - t * t) * Math.min(1, bx / 3), z]))), TEAK);
  // Strandklub am Heck: Badeplattform, Treppen, Liegen, Pool mit Glasrand
  add(box(0, .5, -45.6, 6.6, .14, 1.9), WEISS); add(box(0, .66, -45.6, 6.4, .02, 1.7), TEAK); for (const s of [1, -1]) { for (let i = 0; i < 9; i++) add(box(s * 5.6, .8 + i * .22, -44.6 + i * .32, 1, .04, .18), TEAK); for (const z of [-45.9, -45.1]) add(box(s * 2.4, .86, z, 1, .12, .28), CREME); }
  add(box(0, 3.35, -36, 3.6, .42, 3.4), WEISS); add(box(0, 3.74, -36, 3.2, .05, 3), WASSER); for (const x of [-6, -5, 5, 6]) for (const z of [-39.6, -36, -32.6]) { add(box(x, 3.5, z, .38, .13, .95), CREME); add(box(x, 3.8, z - .8, .38, .22, .08, .5), CREME); }
  // vier Stockwerke, Glas rundum
  const U = [[6.7, -28, 12, 21.5, 3.6, 6.3], [6.1, -25, 9, 17.6, 6.5, 8.8], [5.2, -20, 6, 13, 9.0, 11], [3.9, -13, 2, 7.6, 11.2, 12.9]];
  U.forEach(([b, z0, z1, z2, y0, y1], i) => { const O = (q, d) => umriss(b * q, z0, z1 - d, z2 - d * 1.6, k), h = y1 - y0; stock(add, O(1, 0), O(.995, .15), y0, y0 + h * .2, WEISS); stock(add, O(.98, .3), O(.95, .9), y0 + h * .2, y0 + h * .88, GLAS); stock(add, O(.985, .8), O(.985, .9), y0 + h * .88, y1, WEISS);
    const D = umriss(b * 1.12, z0 - (i < 3 ? 5.5 : 1.6), z1 - .4, z2 - .3, k); stock(add, D, D, y1, y1 + .2, WEISS, i < 3 ? TEAK : WEISS); { const m = D.length, q = []; for (let j = 0; j < m / 2; j++) q.push([[D[j][0], y1, D[j][1]], [D[m - 1 - j][0], y1, D[m - 1 - j][1]]]); add(haut(q, [0, 99, 0]), WEISS); }
    if (fein) { for (const s of [1, -1]) { for (let z = z0 + 1.9, n = i; z < z1 - 1; z += 3, n++) if (n % 5 !== 3) add(box(s * b * .978, y0 + h * .54, z, .03, h * .3, 1.34), STUBE); for (let z = z0 + .4; z < z1; z += 3) add(box(s * b * .985, y0 + h * .54, z, .05, h * .34, .08), WEISS); for (let z = z0 - 4; z < z1; z += 3.6) add(box(s * b * 1.02, y1 - .015, z, .16, .02, .16), WARM); if (i < 3) reling(add, Array.from({ length: 11 }, (_, j) => [s * (b * 1.12 - .14), y1 + .2, z0 - 5.3 + (z1 - z0 + 4) * j / 10]), .9, .022); } if (i < 3) { reling(add, [-1, -.5, 0, .5, 1].map(t => [t * (b * 1.12 - .14), y1 + .2, z0 - 5.35]), .9, .022); add(box(0, y1 + .5, z0 - 2.6, b * .5, .22, .55), CREME); add(box(0, y1 + .85, z0 - 2.05, b * .5, .3, .12), CREME); } } });
  add(zyl(1.5, 1.6, .55, 0, 11.4, -17, fein ? 26 : 10), WEISS); add(zyl(1.28, 1.28, .04, 0, 11.68, -17, fein ? 26 : 10), WASSER);
  block(T, 0, 1.6, -6.4, -2.6, 13.1, 13.7, WEISS, .3); for (const x of [-2.6, 2.6]) add(new THREE.SphereGeometry(.55, 14, 10).translate(x, 13.6, -8.4), WEISS); add(box(0, 14, -4.6, 1.5, .07, .15), GRAU); add(box(0, 14.18, -4.6, .06, .06, .06), WARM);
  // Heliplatz auf dem Vorschiff
  add(platte(GP, GH - .3, GH), F(0x2c3034, 190)); hkreis(T, 0, GH + .012, 29, 4.6); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; add(box(Math.sin(a) * 6.3, GH + .03, 29 + Math.cos(a) * 6.3, .1, .03, .1), GRUEN); } add(zyl(3.4, 4.2, 1.2, 0, 5.1, 29, 20), WEISS);
  if (fein) for (const s of [1, -1]) { reling(add, [24, 28, 32, 36, 40, 43, 45].map(z => { const q = S(z); return [s * Math.max(.05, q[4] - .12), q[5] + .14, z]; }), .9, .024); reling(add, [-42, -38, -34, -30].map(z => { const q = S(z); return [s * (q[4] - .14), q[5] + .14, z]; }), .9, .022); }
  add(box(3.1, 5.9, 38, .08, .08, .12), ROT); add(box(-3.1, 5.9, 38, .08, .08, .12), GRUEN); return bake(T);
}
/** aus: Platz beim Verlassen des Steuers; deck: begehbare Flaechen [Umriss, Hoehe]; wand: Kaesten [x0, z0, x1, z1, y0, y1]; park: Fluggeraet an Bord [Art, x, z, Drehung] */
const META = {
  traeger: { L: 61, W: 12.5, H: 24, sitz: [10.4, TD + 7.9, 8], aus: [8, TD, 6], deck: [[TP, TD]], wand: [[9.7, -9, 15.5, 13, TD - 1, TD + 10]], park: [['jet', 4.2, 14, 0], ['falke', -3.4, 14, 0], ['manta', 12.4, 24, -.7], ['hornisse', 9.6, -48, 0]] },
  kreuzer: { L: 46.5, W: 6, H: 13.4, sitz: [0, 9.85, 9], aus: [2.6, 3.52, -27], deck: [[KD, 3.52]], wand: [], park: [['heli', 0, -35, Math.PI]], tuerme: [[0, 5.35, 26], [0, 6.05, 33.4], [0, 7.62, -15.5]], rohr: [1, 7] },
  uboot: { L: 23.6, W: 2.4, H: 4.6, sitz: [0, 4.0, 6.6], aus: [0, 1.7, 10.6], deck: [[[[-1.05, -14], [1.05, -14], [1.05, 16], [-1.05, 16]], 1.7]], wand: [[-.9, 2.6, .9, 9.6, 1.5, 4.9]], park: [], tauch: 18 },
  giga: { L: 45, W: 7.9, H: 13.3, sitz: [0, 9.1, 10.2], aus: [4.6, GH, 25.4], deck: [[GP, GH], [[[-6.8, -43], [6.8, -43], [7.6, -28.2], [-7.6, -28.2]], 3.2]], wand: [[-3.6, -39.4, 3.6, -32.6, 2, 3.8]], park: [['heli', 0, 29, 0]] }
};
export const GROSS = {
  giga: { p: 1250000, t: '92 Meter: vier Decks, Pool, Strandklub und ein eigener Heli an Bord', col: [.86, .86, .83] },
  uboot: { p: 380000, t: 'Taucht bis 18 Meter tief. Torpedos. Ab 12 Metern Tiefe findet dich niemand', col: [.045, .05, .055] },
  kreuzer: { p: 620000, t: 'Schwere Geschütze, die deinem Blick folgen, und ein Heli am Heck', col: [.36, .4, .43] },
  traeger: { p: 2400000, t: '124 Meter mit Start- und Landebahn. Drei Jets und ein Kampfheli an Bord', col: [.36, .4, .43] }
};
/** Liegeplaetze im Marinehafen (js/marine.js), die Riesenyacht ankert davor */
export const REEDE = { giga: { x: -412, z: 622, yaw: Math.PI / 2, r: 50 }, uboot: { x: -520.6, z: 522, yaw: 0, r: 27 }, kreuzer: { x: -543.2, z: 540, yaw: 0, r: 50 }, traeger: { x: -617.4, z: 560, yaw: 0, r: 72 } };
export function schiffModelle() { const B = { traeger, kreuzer, uboot, giga }; for (const k in B) { A.geo[k] = B[k](true); A.geo[k + '_lo'] = B[k](false); A.meta[k] = { ...META[k], seat: null }; } A.geo.kreuzer_turm = kturm(); Object.assign(LIEGE, REEDE); Object.assign(BOOTE, GROSS); }
// ---- begehbares Deck
const L = M.schiffe, innen = (P, x, z) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, e] = P[j]; if (b > z !== e > z && x < (c - a) * (z - b) / (e - b) + a) d = !d; } return d; };
const lokal = (c, x, z) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return [dx * q - dz * s, dx * s + dz * q]; }, welt = (c, x, z) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); return [c.x + x * q + z * s, c.z - x * s + z * q]; };
M.deckVon.f = (x, z, y) => { let h = -99; for (const c of L) { const g = c.g; if (Math.abs(x - c.x) > g.L + 4 || Math.abs(z - c.z) > g.L + 4 || c.sunk || (c.tief || 0) > .6 && c.hp > 0) continue; const [a, b] = lokal(c, x, z), k = neige(c, a, b); for (const [P, H] of g.deck) { const v = c.y + H + k; if (k && v < .1) continue; /* ueberspuelt */ if (y > v - 1.3 && v > h && innen(P, a, b)) h = v; } if (!g.fracht) { const v = oben(c, a, b, y - c.y - k + .75); if (v !== null && v + c.y + k > h) h = v + c.y + k; } }
  for (const c of B) { const g = c.g; if (Math.abs(x - c.x) > g.L + 2 || Math.abs(z - c.z) > g.L + 2) continue; const [a, b] = lokal(c, x, z), k = neige(c, a, b), v = hoehe(dach(c.kind), a, b, y - c.y - k + .75); if (v !== null && v + c.y + k > Math.max(h, -.6)) h = v + c.y + k; } return h; };
/** Boote ohne festes Deck in der Naehe der Figur: ihre Trittflaechen kommen aus js/dach.js, genau wie Aufbauten und Oberdecks der grossen Schiffe */
const B = [], oben = (c, a, b, y) => { const d = dach(c.kind); return d && hoehe(d, a, b, y, c.g.deck.some(([P]) => innen(P, a, b)) ? c.g.deck[0][1] + 1.9 : -1); };
/** Boot, auf dem die Figur gerade steht */
export const boot = P => P.car || P.state !== 'foot' ? null : B.find(c => { const [a, b] = lokal(c, P.x, P.z), v = hoehe(dach(c.kind), a, b, P.y - c.y - neige(c, a, b) + .75); return v !== null && Math.abs(P.y - c.y - v - neige(c, a, b)) < 1.2; }) || null;
/** Stehplatz neben dem Steuer, wenn beim Aussteigen kein Ufer in der Naehe ist */
export function stehplatz(c) { const d = c.g.deck || c.sunk || c.hp <= 0 ? null : dach(c.kind); if (!d) return null; const s = c.g.sitz || c.g.seat || [0, .6, 0]; for (let r = .8; r < 5; r += .4) for (let k = 0; k < 12; k++) { const w = k * .5236, a = s[0] + Math.sin(w) * r, b = s[2] - Math.cos(w) * r, v = hoehe(d, a, b, s[1] + .5); if (v === null || v < s[1] - 1.4 || zu(d, a, b, v)) continue; const [x, z] = welt(c, a, b); return { x, z, y: c.y + v + neige(c, a, b) + .05 }; } return null; }
/** Schraeglage eines sinkenden Schiffs an dieser Stelle */
export const neige = (c, a, b) => c.unt || !c.g.deck ? a * Math.sin(c.roll) - b * Math.sin(c.pitch) : 0;
/** Schiff unter den Fuessen */
export const unter = (x, z, y) => L.find(c => { const [a, b] = lokal(c, x, z); return c.g.deck.some(([P, H]) => Math.abs(y - c.y - H - neige(c, a, b)) < 1 && innen(P, a, b)); });
/** vom Steuer aufs Deck */
export function aufsDeck(P, c) { const [x, z] = welt(c, c.g.aus[0], c.g.aus[2]); P.x = x; P.z = z; P.y = c.y + c.g.aus[1]; P.vx = P.vy = P.vz = 0; P.air = 0; P.yaw = c.yaw; P.state = 'foot'; P.sync(); P.W.hud.toast('Du stehst an Deck. Zum Steuern geh zurück zur Brücke.', 4); }
/** Abstand zum Einstieg an Deck, vom Wasser aus gilt der ganze Rumpf */
export function zumSteuer(c, P) { if (c.g.fracht && P.state !== 'swim' && !unter(P.x, P.z, P.y)) return 99; /* Frachter: erst entern */ if (P.state === 'swim' || M.deckVon.f(P.x, P.z, P.y) < -90 && !unter(P.x, P.z, P.y)) return null; /* vom Pier aus gilt wie im Wasser der ganze Rumpf */ const [x, z] = welt(c, c.g.aus[0], c.g.aus[2]); return Math.abs(P.y - c.y - c.g.aus[1]) < 1.6 ? dist2(x, z, P.x, P.z) : 99; }
export class Schiffe {
  constructor(W, Car) { this.W = W; this.Car = Car; this.t = 0; this.d = new Map(); }
  /** was an Bord steht */
  belade(c, mein) { if (!L.includes(c)) L.push(c); /* damit das Deck beim Aufstellen schon traegt */ for (const [k, x, z, r] of c.g.park) { const [X, Z] = welt(c, x, z), J = k in this.W.flug ? this.W.flug[k].col : k === 'hornisse' ? [.06, .072, .035] : k === 'falke' ? [.045, .05, .058] : k === 'manta' ? [.3, .33, .35] : k === 'jet' ? [.2, .25, .29] : c.kind === 'giga' ? [.8, .8, .78] : [.3, .34, .36], q = new this.Car(k, X, Z, wrap(c.yaw + r), [...J], c.y + c.g.deck[0][1]); q.free = q.keep = 1; q.schiff = q.deck = c; q.klau = mein || q.heli ? 0 : 1; if (mein) q.bord = 1; this.W.cars.add(q); q.y = c.y + c.g.deck[0][1]; q.settle(); } }
  weg(c) { const W = this.W; for (const q of [...W.cars.list]) if (q.schiff === c && q !== W.player.car && !q.fly) W.cars.remove(q); W.cars.remove(c); }
  setz(k, mein, col) { const O = REEDE[k], c = new this.Car(k, O.x, O.z, O.yaw, [...(col || mein?.col || GROSS[k].col)], 0); c.free = c.keep = 1; c.klau = mein ? 0 : 1; this.W.cars.add(c); this.belade(c, !!mein); return c; }
  /** an Bord bringen */
  hin(c) { const W = this.W; W.control = false; W.hud.fade(1, .35); W.later(.5, () => { const P = W.player; P.leave(true); P.enter(c); W.cam3.snap(); W.control = true; W.hud.fade(0, .6); }); }
  update(dt) {
    const W = this.W, P = W.player; L.length = 0; for (const c of W.cars.list) if (c.g.deck && !c.gone) L.push(c); B.length = 0; for (const c of W.cars.list) if (c.boat && !c.g.deck && !c.gone && !c.sunk && c !== P.car && !((c.tief || 0) > .6) && Math.abs(c.x - P.x) < 90 && Math.abs(c.z - P.z) < 90 && dach(c.kind)) B.push(c); M.deckVon.n = B.length; const lauf = this.lauf = (this.lauf || 0) + 1; P.boot = boot(P);
    for (const c of [...L, ...B]) { const gd = c.g.deck, tief = gd ? gd[0][1] * .7 : .6;
      if (gd && c.hp > 0 && c.hp < 60 && !(c.tief > 1) && Math.random() < dt * (c.hp < 30 ? 14 : 7) && dist2(c.x, c.z, P.x, P.z) < 420) { /* angeschlagen: Rauchfahne, spaeter Feuer */ const z = Math.sin(c.L * 7) * c.L * .5, [x, y] = welt(c, 0, z), b = c.y + c.g.deck[0][1] + 1; W.fx.smoke(x, b + 1.5, y, 1.6 + c.L * .04, .1); if (c.hp < 30) W.fx.emit(x + Math.random() * 2 - 1, b, y + Math.random() * 2 - 1, 0, 2.4, 0, .6, .6, .9, 5, 1.6, .3, 0); }
      if (gd && c.hp <= 0 && c.tief > tief) for (const o of W.cars.list) if (o.schiff === c && !o.fly && o !== P.car) { /* das Deck ist weg: sie fallen und gehen mit unter */ o.deck = null; o.fall = Math.min(14, (o.fall || 0) + 9 * dt); if (o.y > 0 && o.y - o.fall * dt <= 0) { W.fx.splash(o.x, o.z, 26, 2); W.audio.splash(); } if (o.y < 0) o.fall = 1.6; o.y -= o.fall * dt; o.locked = 1; }
      const a = c.altN === lauf - 1 && c.alt; c.altN = lauf; if (a) {
        const dw = wrap(c.yaw - a[2]), dy = c.y - a[3], s = Math.sin(dw), q = Math.cos(dw), fahrt = Math.hypot(c.x - a[0], c.z - a[1]) + Math.abs(dw) > 1e-5, nimm = o => { const x = o.x - a[0], z = o.z - a[1]; o.x = c.x + x * q + z * s; o.z = c.z - x * s + z * q; o.yaw = wrap(o.yaw + dw); };
        const auf = (x, z, y) => { const s = Math.sin(a[2]), q = Math.cos(a[2]), dx = x - a[0], dz = z - a[1], u = dx * q - dz * s, v = dx * s + dz * q; const k = neige(c, u, v); if (gd) for (const [E, H] of gd) if (Math.abs(y - a[3] - H - k) < (k ? 1.6 : .9) && innen(E, u, v)) return H + k; if (c.g.fracht) return null; const o = gd ? oben(c, u, v, y - a[3] - k + .9) : hoehe(dach(c.kind), u, v, y - a[3] - k + .9); return o !== null && Math.abs(y - a[3] - o - k) < .9 ? o + k : null; };
        if (Math.hypot(c.x - a[0], c.z - a[1]) < 30 && !(c.tief > .6 && c.hp > 0) && !(c.hp <= 0 && c.tief > tief)) {
          for (const o of W.cars.list) { if (o === c || o.boat || o.net || o.rp || dist2(o.x, o.z, c.x, c.z) > c.g.L + 8) continue; if (o.fly) { o.deck = null; continue; } const H = auf(o.x, o.z, o.y); if (H === null) { /* ueber die Kante: schnelle Flugzeuge heben ab, alles andere faellt */ if (o.deck === c && o.plane && !o.heli && o.hp > 0 && (o.v > 20 || o.fv > 20)) { o.fly = true; o.fv = Math.max(o.v, o.fv || 0); o.vy = 0; o.fp = -.05; } o.deck = null; continue; } o.deck = c; if (fahrt) nimm(o); o.y = c.y + H; if (o.plane && !o.heli && o.v > 6 && !(o.thr > 0)) { const f = Math.exp(-1.1 * dt); o.vx *= f; o.vz *= f; } this.wand(c, o, 1.6); }
          if (!P.car && P.state === 'foot' && !W.raum.an) { const H = auf(P.x, P.z, P.y); if (H !== null) { if (fahrt) { nimm(P); W.cam3.yaw += dw; if (W.cam3.sm) { W.cam3.sm[0] += c.x - a[0]; W.cam3.sm[2] += c.z - a[1]; } } P.y += dy; } this.wand(c, P, .4); } if (!c.g.fracht) this.halt(c, P);
          if (fahrt) for (const n of W.act.npcs) if (n.schiff === c) { nimm(n.h); if (n.go) { const g = n.go; nimm(g); } }
        }
      } c.alt = [c.x, c.z, c.yaw, c.y];
    }
    if ((this.t -= dt) > 0) return; this.t = 1; for (const q of [...W.cars.list]) if (q.schiff?.gone && !q.fly && q !== P.car && !q.deck) W.cars.remove(q); if (W.title || W.laden.on) return;
    if (P.car?.g.deck && !P.car.rp) P.car.genutzt = 1;
    for (const c of [...L]) if (!c.rp && !c.net && !c.genutzt && c !== P.car && L.some(o => (o.rp || o.net) && o.kind === c.kind && dist2(o.x, o.z, c.x, c.z) < c.g.L) && unter(P.x, P.z, P.y) !== c) this.weg(c); /* dort liegt schon das Schiff eines Mitspielers */
    for (const c of [...L]) if (!c.rp && !c.net && !c.flotte && (c.hp <= 0 || c.sunk) && c !== P.car && (c.tief > 42 || dist2(c.x, c.z, P.x, P.z) > 400)) this.weg(c);
    if (W.mis.cur) return; for (const k in REEDE) { const O = REEDE[k], mein = W.boote[k], da = L.find(c => c.kind === k && !c.rp && !c.net && !c.flotte && c.hp > 0), d = dist2(P.x, P.z, O.x, O.z); if (!da && !mein && W.frachter?.aus(k)) continue; /* ist mit der Flotte draussen */ if (da) { if (d > 1500 && dist2(P.x, P.z, da.x, da.z) > 1500 && da !== P.car) this.weg(da); continue; } if (d < 1300 && !L.some(c => { /* liegt dort schon eins? */ const [u, v] = lokal(c, O.x, O.z); return Math.abs(u) < c.g.W + A.meta[k].W + 1 && Math.abs(v) < c.g.L + A.meta[k].L; })) this.setz(k, mein); }
  }
  /** Kabinen und Bordwaende der kleineren Boote halten die Figur auf, an der Wand entlang gleitet sie */
  halt(c, P) {
    const W = this.W, v = P.halt; if (P.car || W.raum.an || P.state !== 'foot' && P.state !== 'swim' || dist2(P.x, P.z, c.x, c.z) > c.g.L + 4) { if (v?.c === c) P.halt = null; return; }
    const d = dach(c.kind), [a, b] = lokal(c, P.x, P.z), y = P.y - c.y - neige(c, a, b); if (c.g.deck?.some(([E, H]) => y < H + 1.8 && innen(E, a, b)) || !zu(d, a, b, y)) { P.halt = { c, a, b }; return; } if (v?.c !== c || Math.hypot(v.a - a, v.b - b) > 2) return;
    const [A_, B_] = !zu(d, a, v.b, y) ? [a, v.b] : !zu(d, v.a, b, y) ? [v.a, b] : [v.a, v.b]; [P.x, P.z] = welt(c, A_, B_); v.a = A_; v.b = B_;
  }
  wand(c, o, r) { if (!c.g.wand) return; const [x, z] = lokal(c, o.x, o.z); for (const [x0, z0, x1, z1, y0, y1] of c.g.wand) { if (o.y - c.y < y0 - .5 || o.y - c.y > y1 || x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r) continue; const e = [x - x0 + r, x1 + r - x, z - z0 + r, z1 + r - z], m = Math.min(...e), i = e.indexOf(m), [X, Z] = welt(c, i === 0 ? x0 - r : i === 1 ? x1 + r : x, i === 2 ? z0 - r : i === 3 ? z1 + r : z); o.x = X; o.z = Z; } }
}
// ---- Untergang: erst Feuer und Schlagseite, bis das Deck ueberspuelt ist, dann geht das Schiff ueber Bug oder Heck weg
function versinken(c, dt, W) {
  const g = c.g, R = Math.random, D = g.deck ? g.deck[0][1] : 1, u = c.unt ||= { t: 0, T: clamp(5 + c.L * .4, 6, 32), s: R() < .5 ? -1 : 1, g: R() < .6 ? 1 : -1, v: 0, kn: 1.2, t0: c.tief || 0 }; u.t += dt; const q = Math.min(1, u.t / u.T);
  if (q < 1) c.tief = Math.max(u.t0, D * .85 * q ** 1.6); else { u.v = Math.min(3.4, (u.v || D * 1.3 / u.T) + .3 * dt); c.tief += u.v * dt; } const n = Math.max(0, u.t - u.T); u.r = u.s * (.2 * q + Math.min(.3, n * .035)); u.p = u.g * (Math.min(.12, 3.2 / c.L) * q + Math.min(.5, n * .06)); c.vx *= 1 - .5 * dt; c.vz *= 1 - .5 * dt; c.thr = c.steer = 0;
  const fern = dist2(c.x, c.z, W.cam.position.x, W.cam.position.z) > 420, wo = (a, b) => { const X = (R() - .5) * a * g.W * 1.5, Z = (R() - .5) * b * c.L * 1.7; return [...welt(c, X, Z), c.y + D + X * Math.sin(u.r) - Z * Math.sin(u.p)]; }; if (fern) return 0;
  if (c.L > 6 && q < 1 && (u.kn -= dt) <= 0) { u.kn = 1.6 + R() * 2.6; const [x, z, y] = wo(1, 1); W.fx.burst(x, Math.max(.5, y), z, 9, 4, 1.2); W.fx.flash(x, y + 2, z, 90, 0xffb469); W.audio.boom(x, z); }
  if (R() < dt * Math.min(26, 5 + c.L * .5)) { const [x, z, y] = wo(.8, .9); if (y > .1) { W.fx.emit(x, y + .4, z, (R() - .5), 2.2 + R() * 2, (R() - .5), .7, .5 + c.L * .008, .9, 5, 1.6, .3, 0); if (R() < .5) W.fx.smoke(x, y + 2, z, 1.6 + c.L * .03, .12); } }
  if (c.tief < D + 9 && R() < dt * 10) { const [x, z] = wo(1.3, 1); W.fx.splash(x, z, 14, 1.4); } return 0;
}
// ---- Tauchen: Tiefe unter dem normalen Tiefgang, laeuft in boatPhysics
export function tauchen(c, dt, I, W) {
  if (c.hp <= 0) return versinken(c, dt, W);
  const me = c === W.player.car, vor = c.L * .9, s = Math.sin(c.yaw), q = Math.cos(c.yaw), grund = Math.max(M.terrainH(c.x, c.z), M.terrainH(c.x + s * vor, c.z + q * vor), M.terrainH(c.x - s * vor, c.z - q * vor)), max = clamp(-grund - 4.2, 0, c.g.tauch);
  if (me && c.hp > 0) { const d = I.touch ? I.tief || 0 : (I.down.ShiftLeft || I.down.KeyC ? 1 : 0) - (I.down.Space ? 1 : 0); if (Math.abs(d) > .3 && (c.zt > 0 || d > 0 && !I.touch)) c.zt = clamp((c.zt || 0) + d * 5 * dt, 0, c.g.tauch); if (c.zt > 0 && c.zt < 3 && d < -.3) c.zt = 0; } else if (!me && c.mode === 'parked') c.zt = 0; if (c.rohr && (!me || !(c.zt > 0) || c.zt > 12.4)) c.rohr = 0;
  const alt = c.tief || 0; c.tief = damp(alt, Math.min(c.zt || 0, max), .7, dt); if (c.tief < .02 && !c.zt) c.tief = 0; c.schutz = c.tief > 3 ? 1 : 0; return (c.tief - alt) / Math.max(dt, .001);
}
/** Sehrohr: Blick ueber Wasser, reicht bis 12 Meter Tauchtiefe */
export function sehrohr(W, c) { if (!c?.s.tauch || c.hp <= 0) return; if (c.rohr) { c.rohr = 0; W.audio.click(); return; } if (!((c.zt || 0) > 0)) return W.hud.toast('Das Sehrohr brauchst du nur unter Wasser. Tauch erst ab.', 3); c.rohr = 1; W.cam3.pitch = 0; W.cam3.yaw = c.yaw; W.audio.click(); if (c.zt > 11) { c.zt = 11; W.hud.toast('Das Boot steigt auf Sehrohrtiefe …', 3); } }
export const rohrAn = c => !!(c?.rohr && c.tief > 1.2 && c.tief < 12.5 && c.hp > 0);
export function tauchKnopf(W, c) { const u = (c.zt || 0) > 0; return { t: u ? 'Auftauchen' : 'Abtauchen', f: () => { if (!u && -M.terrainH(c.x, c.z) < 9) return W.hud.toast('Hier ist es zu flach zum Tauchen. Fahr weiter hinaus.', 3); c.zt = u ? 0 : 9; W.audio.splash(); if (!u) W.hud.toast(W.touch() ? 'Rechts: Tiefer und Höher. Mit „Sehrohr“ siehst du über Wasser.' : 'Umschalt: tiefer. Leertaste: höher. X: Sehrohr, damit siehst du über Wasser.', 5); } }; }
// ---- Bordwaffen
const GRANATE = { n: 'Schiffsgeschütz', dmg: 170, v: 150, rak: 1, no: 1 }, TORPEDO = { n: 'Torpedo', dmg: 260, v: 44, rak: 1, no: 1 }, FLAK = { n: 'Bordkanone', dmg: 30, v: 300, auto: 1, no: 1 };
function punkt(W, c) { const k = W.cam.position, f = W.camDir; let x = k.x, y = k.y, z = k.z, t = 0; for (let i = 0; i < 90; i++) { const s = 1.5 + t * .02; t += s; x += f.x * s; y += f.y * s; z += f.z * s; if (dist2(x, z, c.x, c.z) > c.g.L + 3 && (y < 0 || y < M.groundH(x, z, y + .5))) break; } return { x, y: Math.max(.3, y), z }; }
/** Mitfahrer bedienen eine eigene Bordkanone an der Seite, zu der sie schauen. Turm und Torpedos bleiben beim Kapitaen */
function mitSchuetze(P, c, W, dt, feuer) {
  if (c.gast !== P.ride) { c.gast = P.ride; W.hud.toast('Du bist Schütze an der Bordkanone. Ziel auf ein Schiff und schieß!', 5); } c.w3 = (c.w3 || 0) - dt; const t = P.target(190); P.tgt = t; if (!feuer || c.w3 > 0 || c.hp <= 0 || c.sunk) return; if (c.tief > 1.5) { c.w3 = 2; W.hud.toast('Unter Wasser schießt nur der Kapitän.', 2); return; } c.w3 = .17;
  const z = (t?.r?.fly ? t : W.seeschlacht?.vorhalt(c, FLAK.v)) || t || punkt(W, c), l = (z.x - c.x) * Math.cos(c.yaw) - (z.z - c.z) * Math.sin(c.yaw), [x, zz] = welt(c, Math.sign(l || 1) * c.W * .8, -c.L * .15), y = c.y + (c.g.deck ? c.g.deck[0][1] + 1.3 : c.g.bug ? c.g.bug[1] : 2), dx = z.x - x, dy = z.y - y, dz = z.z - zz, d = Math.hypot(dx, dy, dz) || 1, r = () => (Math.random() - .5) * .012;
  W.act.shots.push({ x, y, z: zz, vx: (dx / d + r()) * FLAK.v, vy: (dy / d + r()) * FLAK.v, vz: (dz / d + r()) * FLAK.v, t: 1.6, from: 'player', w: FLAK, age: 0 }); W.net.shoot([x, y - 1, zz, z.x, z.y, z.z, 6]); W.audio.gun(x, zz, FLAK); W.fx.flash(x, y, zz, 24, 0xffc27a); if (M.inCity(z.x, z.z, 20) && !W.noShotCrime) W.act.crime(2, 5);
}
export function schiffFeuer(P, c, W, dt, feuer) {
  if (P.ride) return mitSchuetze(P, c, W, dt, feuer);
  const art = c.s.marine, ge = Math.min(3, W.ausbau?.[2] || 0), rasch = 1 - .1 * ge, wucht = w => ge ? (w.st ||= [])[ge] ||= { ...w, dmg: Math.round(w.dmg * (1 + .18 * ge)) } : w; c.wt = (c.wt || 0) - dt; c.w2 = (c.w2 || 0) - dt; const t = P.target(art === 'torpedo' ? TORPEDO.v : 190); P.tgt = t; const z = (t?.r?.fly ? t : W.seeschlacht?.vorhalt(c, art === 'torpedo' ? TORPEDO.v : art === 'turm' ? GRANATE.v : FLAK.v)) || t || punkt(W, c); if (art === 'turm') { const soll = Math.atan2(z.x - c.x, z.z - c.z), a = c.ty ?? c.yaw; c.ty = wrap(a + clamp(wrap(soll - a), -1.5 * dt, 1.5 * dt)); if (Math.abs(wrap(soll - c.ty)) > .25) feuer = false; }
  if (!feuer || c.hp <= 0 || c.sunk) return; const los = (ox, oy, oz, w, tt, streu = 0) => { const dx = z.x - ox, dy = z.y - oy, dz = z.z - oz, d = Math.hypot(dx, dy, dz) || 1, r = () => (Math.random() - .5) * streu; W.act.shots.push({ x: ox, y: oy, z: oz, vx: (dx / d + r()) * w.v, vy: (dy / d + r()) * w.v, vz: (dz / d + r()) * w.v, t: tt, from: 'player', w: wucht(w), ...(w.rak ? { k: 'geschoss', yaw: Math.atan2(dx, dz), dr: 0 } : { age: 0 }) }); W.net.shoot([ox, oy - 1, oz, z.x, z.y, z.z, w.rak ? 10 : 6]); };
  if (art === 'turm' && c.wt <= 0) { c.wt = .7 * rasch; const G = c.g.tuerme, frei = G.filter(g => { const b = Math.abs(wrap(c.ty - c.yaw)); return g[2] > 0 ? b < 2.3 : b > .85; }); if (!frei.length) return; c.tn = ((c.tn || 0) + 1) % frei.length; const g = frei[c.tn], [x, zz] = welt(c, g[0], g[2]), a = c.ty, ox = x + Math.sin(a) * 7, oz = zz + Math.cos(a) * 7, oy = c.y + g[1] + 1; los(ox, oy, oz, GRANATE, 3); W.audio.boom(ox, oz); W.fx.burst(ox, oy, oz, 6, 2.6, .35); for (let i = 0; i < 6; i++) W.fx.smoke(ox, oy, oz, 1.8, .35); W.fx.flash(ox, oy, oz, 110, 0xffb469); W.shake(.3); }
  if (art === 'torpedo' && c.wt <= 0) { if (c.tief > 12) { if (c.wt < -1) W.hud.toast('Zu tief für Torpedos. Geh höher als 12 Meter.', 2); c.wt = 0; return; } c.wt = 1.8 * rasch; const [x, zz] = welt(c, (c.tn = -(c.tn || 1)) * .8, c.L + 1.5), a = Math.atan2(z.x - x, z.z - zz), d = clamp(wrap(a - c.yaw), -1, 1) + c.yaw; W.act.shots.push({ x, y: .35, z: zz, vx: Math.sin(d) * TORPEDO.v, vy: 0, vz: Math.cos(d) * TORPEDO.v, t: 7, from: 'player', w: wucht(TORPEDO), k: 'geschoss', yaw: d, dr: 0 }); W.net.shoot([x, 0, zz, x + Math.sin(d) * 200, .3, zz + Math.cos(d) * 200, 10]); W.fx.splash(x, zz, 24, 1.6); W.audio.splash(); }
  if (art === 'mg' && c.w2 <= 0) { c.w2 = .085 * rasch; const [x, zz] = welt(c, 0, c.g.bug[2]), y = c.y + c.g.bug[1]; los(x, y, zz, FLAK, 1.2, .012); W.audio.gun(x, zz, FLAK); W.fx.flash(x, y, zz, 24, 0xffc27a); }
  if (art === 'flak' && c.w2 <= 0) { c.w2 = .07 * rasch; const G = [[-17.8, 24], [15.4, -56], [-15, -48], [14.6, 34]].map(g => welt(c, ...g)).sort((a, b) => dist2(a[0], a[1], z.x, z.z) - dist2(b[0], b[1], z.x, z.z)), g = G[0], y = c.y + TD + 1.2; los(g[0], y, g[1], FLAK, 1.6, .012); W.audio.gun(g[0], g[1], FLAK); W.fx.flash(g[0], y, g[1], 30, 0xffc27a); }
  if (M.inCity(z.x, z.z, 20) && !W.noShotCrime) W.act.crime(2, 5);
}
