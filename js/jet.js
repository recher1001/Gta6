import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { bake, loft, box, tube } from './plane.js';
// Duesenjet „Speerfisch“: Modell aus Querschnitten, Bordkanone. Die Flugphysik teilt er sich mit dem Albatros (plane.js).
const PAINT = [255, 255, 255, 70, 60, 0, 1], GREY = [120, 128, 134, 90, 40, 0, 0], DARK = [24, 26, 29, 130, 60, 0, 0], GLASS = [12, 18, 24, 8, 120, 0, 0], METAL = [104, 98, 92, 88, 215, 0, 0], WHITE = [226, 226, 220, 80, 30, 0, 0], RED = [255, 40, 30, 60, 20, 3, 0], GREEN = [40, 255, 90, 60, 20, 3, 0], GLUT = [255, 132, 48, 202, 0, 3, 0], KERN = [170, 205, 255, 202, 0, 3, 0];
/** Dreiecke nach aussen drehen: das Volumen muss positiv sein */
export function aussen(g) { const p = g.attributes.position.array, x = g.index.array; let v = 0; for (let i = 0; i < x.length; i += 3) { const a = x[i] * 3, b = x[i + 1] * 3, c = x[i + 2] * 3; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } if (v < 0) for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); return g; }
/** Platte mit Kanten aus einem Umriss [z, y], Dicke 2d */
export function flosse(P, d, f) { const s = new THREE.Shape(); P.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); s.closePath(); let g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .05, bevelThickness: d * .8, bevelSegments: 2 }).translate(0, 0, -d / 2).rotateY(-Math.PI / 2); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); f(g); return aussen(g); }
export function jetModel() {
  const zwei = f => [f(1), f(-1)], T = [];
  T.push([aussen(loft([[0, 1.62, 7.1, .02, .02], [0, 1.64, 6.6, .13, .12], [0, 1.68, 5.8, .3, .28], [0, 1.74, 4.8, .47, .44], [0, 1.8, 3.6, .6, .58], [0, 1.82, 2.4, .72, .68, .9], [0, 1.8, 1.0, .95, .7, .75], [0, 1.78, -1.0, 1.18, .68, .62], [0, 1.76, -3.0, 1.16, .6, .6], [0, 1.74, -4.5, 1.04, .5, .62], [0, 1.74, -5.2, .9, .3, .7]], 28)), PAINT]);
  T.push([aussen(loft([[0, 2.12, 4.75, .06, .03], [0, 2.2, 4.3, .27, .2], [0, 2.3, 3.5, .4, .4], [0, 2.34, 2.7, .43, .46], [0, 2.32, 1.9, .4, .4], [0, 2.28, 1.1, .28, .24], [0, 2.26, .3, .1, .08]], 20)), GLASS]);
  T.push([aussen(loft([[0, 2.42, .75, .1, .05], [0, 2.4, .2, .3, .13], [0, 2.36, -1.6, .42, .15], [0, 2.24, -4.2, .22, .1], [0, 2.1, -5.1, .05, .03]], 14)), PAINT]);
  for (const s of [1, -1]) {
    T.push([aussen(loft([[s * .98, 1.62, 2.7, .3, .44, .35], [s * 1.0, 1.62, 2.55, .34, .48, .35], [s * 1.02, 1.62, .8, .36, .5, .4], [s * .98, 1.62, -1.4, .3, .46, .5], [s * .8, 1.66, -3.4, .2, .3, .7]], 18)), PAINT], [box(s * .985, 1.62, 2.72, .25, .39, .02), DARK]);
    T.push([aussen(loft([[s * .85, 1.86, -1.0, 2.75, .13], [s * 1.6, 1.86, -1.45, 2.15, .11], [s * 3.0, 1.84, -2.25, 1.32, .075], [s * 4.5, 1.8, -3.0, .6, .035], [s * 4.75, 1.79, -3.15, .38, .012]], 16, 0, Math.PI * 2, 'x')), PAINT]);
    T.push([aussen(loft([[s * .8, 1.72, -5.1, 1.0, .07], [s * 1.7, 1.7, -5.65, .72, .05], [s * 2.6, 1.68, -6.2, .4, .018]], 12, 0, Math.PI * 2, 'x')), PAINT]);
    T.push([flosse([[-3.1, 0], [-5.5, 0], [-6.3, 1.95], [-5.45, 1.95]], .05, g => g.rotateZ(-s * .3).translate(s * .92, 2.02, 0)), PAINT]);
    T.push([aussen(loft([[s * .47, 1.72, -4.4, .5, .5], [s * .47, 1.72, -5.3, .47, .47], [s * .47, 1.72, -6.05, .37, .37]], 22)), METAL], [new THREE.CylinderGeometry(.31, .31, .04, 20).rotateX(Math.PI / 2).translate(s * .47, 1.72, -6.05), DARK]);
    T.push([tube([s * 2.6, 1.5, -.9], [s * 2.6, 1.5, -3.5], .1), WHITE], [new THREE.ConeGeometry(.1, .4, 10).rotateX(Math.PI / 2).translate(s * 2.6, 1.5, -.7), GREY], [box(s * 2.6, 1.68, -2.2, .04, .14, .6), GREY], [box(s * 2.6, 1.5, -3.3, .26, .012, .16), WHITE], [box(s * 2.6, 1.5, -3.3, .012, .26, .16), WHITE], [tube([s * 4.72, 1.79, -2.3], [s * 4.72, 1.79, -4.1], .06), WHITE], [new THREE.ConeGeometry(.06, .3, 8).rotateX(Math.PI / 2).translate(s * 4.72, 1.79, -2.16), GREY]);
    T.push([box(s * 4.8, 1.79, -3.1, .03, .03, .1), s > 0 ? RED : GREEN], [box(s * .72, 2.0, 1.6, .015, .015, .75), DARK]); // Positionslichter, Muendung der Kanone
  }
  T.push([tube([0, 1.62, 7.05], [0, 1.62, 7.55], .014), METAL], [box(0, 1.0, -1.2, .22, .06, 1.7), GREY], [box(0, 2.6, -5.0, .02, .02, .02), RED]);
  A.geo.jet = A.geo.jet_lo = bake(T);
  const rad = (x, z, r, b) => [[new THREE.CylinderGeometry(r, r, b, 18).rotateZ(Math.PI / 2).translate(x, r, z), DARK], [new THREE.CylinderGeometry(r * .5, r * .5, b + .02, 12).rotateZ(Math.PI / 2).translate(x, r, z), WHITE], [tube([x * .8, 1.35, z + .1], [x * .96, r, z], .055), METAL]];
  A.geo.jet_r = bake([...rad(1.15, -1.6, .34, .2), ...rad(-1.15, -1.6, .34, .2), ...rad(.001, 4.3, .25, .15), [box(1.3, 1.02, -1.5, .02, .22, .4), PAINT.map((v, i) => i < 3 ? 190 : i === 6 ? 0 : v)], [box(-1.3, 1.02, -1.5, .02, .22, .4), PAINT.map((v, i) => i < 3 ? 190 : i === 6 ? 0 : v)]]);
  // Nachbrenner: Laenge 1, wird beim Zeichnen gestreckt
  A.geo.jet_f = bake([[aussen(loft([[0, 0, 0, .29, .29], [0, 0, -.2, .3, .3], [0, 0, -.6, .19, .19], [0, 0, -1, .01, .01]], 14)), GLUT], [aussen(loft([[0, 0, .01, .2, .2], [0, 0, .0, .31, .31], [0, 0, -.12, .312, .312], [0, 0, -.16, .3, .3]], 14)), KERN]]);
  A.meta.jet = { L: 5.4, W: 1.35, H: 2.9, wf: .5, wr: .5, track: 0, wheel: 0, wr_: .34, lampe: null, fl: [[.47, 1.72, -6.05, 1], [-.47, 1.72, -6.05, 1]], kan: [.72, 2] };
}
export const JETPLATZ = { x: -1199, z: M.STRIP.z - 20.5, yaw: Math.PI / 2 };
const w = new Float32Array(16);
/** Fahrwerk und Nachbrenner: e ist die Lage des Rumpfs */
export function jetTeile(P, c, e, T) {
  const boden = c.y - M.groundH(c.x, c.z, c.y + 1.5) < (c.vy > 2 ? 9 : 26); if (!c.fly || boden) P[c.kind + '_r'].add(e, 1, 1, 1, 0); if (!c.g.fl.length) return;
  const k = c.hp > 0 && (c.mode === 'player' || c.driver || c.rp || c.nachbrenner) ? Math.max(0, c.thr) * (c.tb > 0 ? 2.1 : 1) : 0; c.nb = (c.nb || 0) + (k - (c.nb || 0)) * .12; if (c.nb < .04) return;
  for (const [fx, fy, fz, gr] of c.g.fl) { const l = c.nb * gr * (2.5 + Math.sin(T * 61 + fx * 2.1) * .3 + Math.sin(T * 37) * .22), b = (.82 + c.nb * .16) * gr; for (let r = 0; r < 3; r++) { w[r] = e[r] * b; w[4 + r] = e[4 + r] * b; w[8 + r] = e[8 + r] * l; w[12 + r] = e[r] * fx + e[4 + r] * fy + e[8 + r] * fz + e[12 + r]; } w[3] = w[7] = w[11] = 0; w[15] = 1; P.jet_f.add(w, 1, 1, 1, 0); }
}
export const KANONE = { n: 'Bordkanone', dmg: 46, v: 330, no: 1, auto: 1 };
/** Dauerfeuer aus beiden Rohren in Flugrichtung, leicht auf das Fadenkreuz gezogen */
export function jetFeuer(P, c, W, dt) {
  P.jk = (P.jk || 0) - dt; if (P.jk > 0) { if (c.heli) P.tgt = P.target(KANONE.v); return; } P.jk = .07; P.js = -(P.js || 1); const cp = Math.cos(c.pitch), t = c.heli && P.target(KANONE.v), f = c.heli && (t ? new THREE.Vector3(t.x - c.x, t.y - c.y - c.g.kan[1], t.z - c.z).normalize() : W.camDir), dx = f ? f.x : Math.sin(c.yaw) * cp, dy = f ? f.y : -Math.sin(c.pitch), dz = f ? f.z : Math.cos(c.yaw) * cp, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), [kx, ky] = c.g.kan, s = P.js * kx, q = () => (Math.random() - .5) * .012, v = KANONE.v + (c.fv || 0);
  const x = c.x + cy * s + dx * 3, y = c.y + ky + dy * 3, z = c.z - sy * s + dz * 3; W.act.shots.push({ x, y, z, vx: (dx + q()) * v, vy: (dy + q()) * v, vz: (dz + q()) * v, t: 1.5, from: 'player', w: KANONE, age: 0 }); W.audio.gun(c.x, c.z, KANONE); W.fx.flash(x, y, z, 26, 0xffc27a); W.shake(.05);
  if (!W.noShotCrime && c.y - M.groundH(c.x, c.z) < 90 && M.inCity(c.x + dx * 60, c.z + dz * 60)) W.act.crime(1, 4);
}
