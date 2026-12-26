// Hubschrauber zum Kaufen: „Libelle“ (heli.js), Reiseheli „Kondor“ und Kampfheli „Hornisse“. Modelle, Preise, Stellplatz; der Haendler steht in laden.js.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, loft, box, tube } from './plane.js';
import { aussen, flosse } from './jet.js';
import { PADS, fein } from './heli.js';
import * as M from './world_map.js';
import { dist2 } from './util.js';
import { Car, SPEC } from './vehicles.js';
const LACK = [255, 255, 255, 48, 80, 0, 1], CREME = [232, 228, 218, 66, 40, 0, 0], DUNKEL = [24, 26, 29, 116, 90, 0, 0], GLAS = [12, 19, 24, 8, 120, 0, 0], STAHL = [146, 150, 154, 74, 215, 0, 0], GUMMI = [23, 24, 26, 215, 0, 0, 0], GOLD = [150, 116, 62, 70, 200, 0, 0], NAHT = [40, 44, 48, 170, 20, 0, 0], ROT = [255, 40, 30, 60, 20, 3, 0], GRUEN = [40, 255, 90, 60, 20, 3, 0], LICHT = [255, 246, 225, 40, 40, 1, 0];
/** Alle stehen zum Ansehen auf dem Landeplatz am Flughafen. k: Abstand der Kamera */
const PLATZ = { x: PADS[0].x, z: PADS[0].z, yaw: Math.PI / 2, heli: 1 };
export const HELIS = {
  heli: { p: 38000, t: 'Leicht und gutmütig, landet überall', r: 11, col: [.03, .16, .3], ...PLATZ },
  kondor: { p: 135000, t: 'Reiseheli mit Ledersitzen, groß, ruhig und schnell', r: 15, col: [.02, .03, .05], ...PLATZ },
  hornisse: { p: 240000, t: 'Kampfheli mit Bordkanone, sehr wendig', r: 13, col: [.06, .072, .035], ...PLATZ }
};
const glatt = (S, n = 34) => aussen(loft(fein(S), n)), rad = (x, z, r, b) => [new THREE.CylinderGeometry(r, r, b, 20).rotateZ(Math.PI / 2).translate(x, r, z), GUMMI], nabe = (x, z, r, b) => [new THREE.CylinderGeometry(r * .5, r * .5, b + .02, 14).rotateZ(Math.PI / 2).translate(x, r, z), STAHL];
/** Punkt auf der Haut: Winkel a von der Seite nach oben */
const haut = (S, z, a, m = 1) => { const f = fein(S, 12); let q = f[0]; for (const s of f) if (Math.abs(s[2] - z) < Math.abs(q[2] - z)) q = s; const c = Math.cos(a), s = Math.sin(a), k = q[5] ?? 1; return [q[0] + Math.sign(c) * Math.abs(c) ** k * q[3] * m, q[1] + Math.sign(s) * Math.abs(s) ** k * q[4] * m, z]; };
function kondor() {
  const S = [[0, 1.2, 4.35, .06, .05], [0, 1.22, 4.2, .36, .28], [0, 1.32, 3.75, .72, .55, .95], [0, 1.5, 3, .96, .82, .85], [0, 1.68, 2.1, 1.08, 1.02, .76], [0, 1.72, .8, 1.12, 1.08, .72], [0, 1.72, -.8, 1.12, 1.08, .72], [0, 1.8, -1.9, .98, .96, .78], [0, 2.02, -2.8, .6, .62, .9], [0, 2.2, -3.7, .33, .36], [0, 2.36, -5, .22, .25], [0, 2.48, -6.4, .15, .18], [0, 2.52, -6.75, .06, .08]], T = [[glatt(S), LACK]];
  T.push([loft(fein([[0, 1.62, 3.72, .3, .16], [0, 1.78, 3.35, .72, .42, .9], [0, 1.95, 2.8, .92, .6, .82], [0, 2.02, 2.2, 1.0, .72, .78], [0, 2.02, 1.75, 1.02, .7, .78]]), 28, .1, Math.PI - .1), GLAS]);
  T.push([tube([0, 2.02, 3.58], [0, 2.76, 2.05], .028), LACK]);
  for (const s of [1, -1]) {
    // Kabinenfenster, Tuerfugen, Zierlinie
    for (const z of [1.02, .1, -.82]) T.push([box(s * 1.105, 2.02, z, .02, .27, .36), STAHL], [box(s * 1.112, 2.02, z, .02, .24, .33), GLAS]);
    for (const z of [1.52, .56]) T.push([box(s * 1.118, 1.6, z, .008, .78, .008), NAHT]); T.push([box(s * 1.13, 1.52, .72, .02, .02, .1), STAHL]);
    for (let i = 0; i < 26; i++) { const z = 3.1 - i * .23, a = haut(S, z, -.14, 1.004), b = haut(S, z - .23, -.14, 1.004); T.push([tube([s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], .02), GOLD]); }
    // Triebwerke, Einlass, Auspuff
    T.push([glatt([[s * .48, 2.82, 1.25, .16, .12], [s * .5, 2.86, 1.0, .3, .24], [s * .5, 2.88, .2, .36, .3, .85], [s * .5, 2.86, -1, .33, .28, .9], [s * .46, 2.78, -1.9, .2, .18]], 20), LACK], [new THREE.CylinderGeometry(.2, .2, .05, 18).rotateX(Math.PI / 2).translate(s * .5, 2.86, 1.12), DUNKEL], [tube([s * .54, 2.86, -1.55], [s * .68, 2.94, -2.15], .13), DUNKEL]);
    // Fahrwerk in seitlichen Schalen, Trittstufe
    T.push([glatt([[s * 1.08, 1.0, .5, .05, .05], [s * 1.14, 1.0, .1, .24, .22], [s * 1.14, 1.0, -1.1, .26, .24], [s * 1.06, 1.05, -2, .05, .05]], 18), LACK], rad(s * 1.2, -.75, .3, .2), nabe(s * 1.2, -.75, .3, .2), [tube([s * 1.12, .95, -.7], [s * 1.12, .3, -.75], .06), STAHL], [box(s * 1.1, .74, 1.05, .16, .018, .42), DUNKEL], [tube([s * 1.0, .8, .75], [s * 1.12, .74, .75], .022), STAHL], [tube([s * 1.0, .8, 1.35], [s * 1.12, .74, 1.35], .022), STAHL]);
    // Hoehenleitwerk mit Endscheiben
    T.push([box(s * .72, 2.42, -5.25, .62, .035, .28), LACK], [flosse([[-4.85, 2.12], [-5.62, 2.16], [-5.82, 2.92], [-5.35, 2.95]], .03, g => g.translate(s * 1.34, 0, 0)), CREME], [box(s * 1.38, 2.9, -5.5, .02, .03, .05), s > 0 ? GRUEN : ROT], [new THREE.SphereGeometry(.09, 12, 8).translate(s * .34, .98, 3.98), LICHT]);
  }
  T.push([glatt([[0, 2.75, 1.7, .1, .05], [0, 2.88, 1.2, .34, .2], [0, 3.0, .3, .42, .34, .85], [0, 2.98, -.8, .38, .32, .9], [0, 2.76, -2, .16, .14]], 22), LACK], [new THREE.CylinderGeometry(.13, .24, .34, 18).translate(0, 3.38, 0), DUNKEL], [tube([0, 3.2, 0], [0, 3.62, 0], .075), STAHL], [new THREE.CylinderGeometry(.22, .22, .06, 18).translate(0, 3.5, 0), STAHL]);
  T.push([flosse([[-5.9, 2.4], [-6.75, 2.5], [-7.15, 3.85], [-6.7, 3.92]], .07, g => g), LACK], [flosse([[-6.2, 2.42], [-6.75, 2.45], [-6.9, 1.75], [-6.62, 1.72]], .06, g => g), LACK], [tube([.04, 2.54, -6.63], [.4, 2.54, -6.63], .06), STAHL], [box(0, 3.95, -6.92, .035, .035, .05), ROT], [box(0, .62, 0, .1, .03, .12), ROT]);
  for (const s of [.1, -.1]) T.push(rad(s, 2.95, .23, .12), nabe(s, 2.95, .23, .12)); T.push([tube([0, .95, 2.9], [0, .26, 2.95], .05), STAHL]);
  A.geo.kondor = A.geo.kondor_lo = bake(T); A.meta.kondor = { L: 3.4, W: 1.35, H: 3.6, wf: .5, wr: .5, track: 0, wheel: 0, wr_: .3, sk: 1.3 };
}
function hornisse() {
  const S = [[0, 1.12, 3.5, .06, .05], [0, 1.13, 3.38, .2, .17], [0, 1.2, 2.95, .36, .33, .9], [0, 1.34, 2.2, .5, .52, .8], [0, 1.5, 1.2, .58, .7, .76], [0, 1.62, .1, .62, .8, .76], [0, 1.66, -1, .58, .74, .8], [0, 1.72, -2, .4, .5, .88], [0, 1.82, -3, .24, .3], [0, 1.96, -4.4, .17, .22], [0, 2.1, -5.6, .11, .15], [0, 2.14, -5.85, .04, .06]], T = [[glatt(S, 30), LACK]];
  // Zwei Kanzeln hintereinander, kantig verglast
  T.push([loft(fein([[0, 1.46, 2.75, .1, .06], [0, 1.58, 2.4, .36, .28, .7], [0, 1.72, 1.9, .42, .42, .66], [0, 1.74, 1.45, .43, .44, .66]], 3), 22, 0, Math.PI), GLAS], [loft(fein([[0, 1.86, 1.42, .4, .34, .66], [0, 2.02, 1.05, .43, .44, .66], [0, 2.06, .4, .44, .44, .7], [0, 2.02, -.1, .4, .36, .8]], 3), 22, 0, Math.PI), GLAS]);
  for (const [z, y, h] of [[2.2, 1.66, .38], [1.46, 1.74, .46], [.78, 2.04, .46], [.1, 2.04, .4]]) for (let i = 0; i < 9; i++) { const q = a => [Math.cos(a) * .44, y + Math.abs(Math.sin(a)) ** .7 * h, z]; T.push([tube(q(i / 9 * Math.PI), q((i + 1) / 9 * Math.PI), .022), LACK]); }
  for (const s of [1, -1]) {
    T.push([glatt([[s * .5, 2.18, .55, .1, .1], [s * .56, 2.2, .3, .26, .24], [s * .58, 2.2, -.6, .3, .27, .85], [s * .54, 2.18, -1.6, .2, .19]], 18), LACK], [new THREE.CylinderGeometry(.18, .18, .05, 16).rotateX(Math.PI / 2).translate(s * .55, 2.2, .46), DUNKEL], [tube([s * .58, 2.2, -1.45], [s * .76, 2.32, -1.95], .12), DUNKEL]);
    // Stummelfluegel mit Raketenbehaeltern
    T.push([box(s * 1.12, 1.5, -.35, .62, .05, .36, 0, -s * .07), LACK]); for (const x of [.98, 1.55]) { T.push([box(s * x, 1.34, -.32, .03, .12, .2), DUNKEL], [new THREE.CylinderGeometry(.17, .17, 1.35, 18).rotateX(Math.PI / 2).translate(s * x, 1.1, -.25), LACK], [new THREE.CylinderGeometry(.15, .15, .03, 18).rotateX(Math.PI / 2).translate(s * x, 1.1, .43), DUNKEL]); for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i ? .092 : 0; T.push([new THREE.CylinderGeometry(.034, .034, .04, 10).rotateX(Math.PI / 2).translate(s * x + Math.cos(a) * r, 1.1 + Math.sin(a) * r, .44), STAHL]); } }
    T.push([box(s * 1.73, 1.46, -.3, .02, .03, .06), s > 0 ? GRUEN : ROT]);
    T.push(rad(s * .92, 1.25, .28, .18), nabe(s * .92, 1.25, .28, .18), [tube([s * .45, 1.15, 1.0], [s * .86, .3, 1.25], .06), STAHL], [tube([s * .45, 1.0, 1.6], [s * .86, .32, 1.27], .035), STAHL]);
    T.push([box(s * .5, 2.02, -4.9, .46, .03, .24), LACK], [box(s * .6, 1.62, .55, .012, .3, .012), NAHT], [box(s * .59, 1.5, -1.1, .02, .16, .3), NAHT]);
  }
  // Bugkanone mit Drehkranz, Sichtkugel
  T.push([new THREE.CylinderGeometry(.17, .2, .22, 18).translate(0, .82, 2.5), DUNKEL], [box(0, .7, 2.5, .09, .08, .22), DUNKEL], [new THREE.SphereGeometry(.19, 16, 12).translate(0, 1.0, 3.3), DUNKEL], [new THREE.SphereGeometry(.09, 12, 8).translate(0, 1.0, 3.43), GLAS]); for (let i = 0; i < 3; i++) { const a = i * 2.094; T.push([tube([Math.cos(a) * .035, .7 + Math.sin(a) * .035, 2.65], [Math.cos(a) * .035, .7 + Math.sin(a) * .035, 3.75], .02), STAHL]); } T.push([new THREE.CylinderGeometry(.065, .065, .06, 14).rotateX(Math.PI / 2).translate(0, .7, 3.6), DUNKEL]);
  T.push([glatt([[0, 2.3, .3, .1, .06], [0, 2.46, -.1, .3, .22], [0, 2.5, -.7, .3, .24], [0, 2.3, -1.9, .12, .1]], 18), LACK], [new THREE.CylinderGeometry(.11, .2, .3, 16).translate(0, 2.82, 0), DUNKEL], [tube([0, 2.5, 0], [0, 3.06, 0], .065), STAHL], [new THREE.SphereGeometry(.2, 16, 10).scale(1, .55, 1).translate(0, 3.24, 0), DUNKEL], [flosse([[-5.0, 2.05], [-5.75, 2.15], [-6.1, 3.25], [-5.7, 3.3]], .06, g => g), LACK], [tube([.03, 2.15, -5.61], [.35, 2.15, -5.61], .05), STAHL], [tube([0, 1.8, -4.9], [0, .3, -5.1], .045), STAHL], rad(0, -5.12, .19, .12), nabe(0, -5.12, .19, .12), [box(0, 3.33, -5.9, .03, .03, .05), ROT]);
  A.geo.hornisse = A.geo.hornisse_lo = bake(T); A.meta.hornisse = { L: 2.9, W: 1.2, H: 3.1, wf: .5, wr: .5, track: 0, wheel: 0, wr_: .28, sk: 1.1, kan: [0, .7] };
}
export function helisModel() { kondor(); hornisse(); }
/** der beste eigene Hubschrauber wartet auf den Landeplaetzen */
export const meiner = W => W.heliLieb && W.flug[W.heliLieb] ? W.heliLieb : Object.keys(HELIS).filter(k => W.flug?.[k]).pop();
/** Eigenen Hubschrauber herrufen: sucht ebenen, freien Boden in der Naehe. Liefert den Text fuer den Spieler. */
export function rufHeli(W, k) {
  const P = W.player; if (!W.flug[k]) return; if (W.mis.cur || W.side.street.r || W.job || W.resp || P.dead) return 'Gerade nicht, du hast zu tun.'; if (P.car) return 'Steig erst aus.'; if (W.raum.an) return 'Geh dafür erst nach draußen.'; const R = 6.4 * (A.meta[k].sk || 1); let b = null;
  for (let r = R + 3; r < 75 && !b; r += 5) for (let i = 0; i < 14 && !b; i++) {
    const a = W.camYaw + i * 2.4, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, y = M.groundH(x, z); let ok = y > .5 && Math.abs(y - P.y) < 25;
    for (let j = 0; j < 8 && ok; j++) for (const q of [R * .55, R]) { const X = x + Math.sin(j * .785) * q, Z = z + Math.cos(j * .785) * q, h = M.groundH(X, Z), p = { x: X, z: Z }; if (Math.abs(h - y) > (q < R ? .45 : 1.3) || M.pushOut(p, .7, y + .3, y + 4)) { ok = false; break; } }
    if (ok && !W.cars.list.some(c => dist2(c.x, c.z, x, z) < R + 2)) b = { x, z };
  }
  if (!b) return 'Hier ist kein Platz zum Landen. Geh auf eine freie Fläche.';
  for (const c of [...W.cars.list]) if (c.meinHeli && c !== P.car && !c.rp) W.cars.remove(c);
  const c = W.cars.add(new Car(k, b.x, b.z, Math.atan2(P.x - b.x, P.z - b.z) + Math.PI / 2, [...W.flug[k].col])); c.free = c.keep = c.meinHeli = 1; W.heliLieb = k; return `${SPEC[k].n} ist da und steht ${Math.round(dist2(P.x, P.z, b.x, b.z))} m entfernt.`;
}
