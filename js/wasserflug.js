// Wasserflugzeug „Pelikan“: die Albatros auf Schwimmern. Startet und landet auf dem Meer, liegt an drei Stellen fuer alle bereit
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { hoehe } from './wellen.js';
import { clamp, damp, dist2 } from './util.js';
import { bake, box, loft, tube } from './plane.js';
/** x, z, Richtung */
export const PLAETZE = [[-98.5, 544.2, 0, 'Port Safran'], [1112, -1049.5, -Math.PI / 2, 'Isla Fortaleza'], [-999.7, -95.8, -Math.PI / 2 - .6, 'Marina']];
const KIEL = .32;
export const aufWasser = c => M.groundH(c.x, c.z, c.y + 1.5) < hoehe(c.x, c.z) - .1;
/** Hoehe des Nullpunkts: Wasserlinie der Schwimmer oder Boden plus Kiel */
export const wasserH = c => Math.max(M.groundH(c.x, c.z, c.y + 1.5) + KIEL, hoehe(c.x, c.z));
export function wasserung(c) {
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw), h = (l, w) => { const x = c.x + s * l + k * w, z = c.z + k * l - s * w; return Math.max(M.groundH(x, z, c.y + 1.5) + KIEL, hoehe(x, z)); }, f = (h(2.4, 1.2) + h(2.4, -1.2)) / 2, r = (h(-1.8, 1.2) + h(-1.8, -1.2)) / 2, l = (h(1.6, 1.2) + h(-1.2, 1.2)) / 2, q = (h(1.6, -1.2) + h(-1.2, -1.2)) / 2; c.gp = Math.atan2(r - f, 4.2) * .8; c.gr = Math.atan2(l - q, 2.4) * .7; c.pitch = c.gp; c.roll = c.gr; c.y = (f + r) / 2;
}
/** Rollen auf dem Wasser: ruhiger als jede einzelne Welle, mit Gischt hinter den Schwimmern. Gibt die Bremswirkung zurueck */
export function gleiten(c, n, dt, W) {
  const y = c.y; c.y = c.yy === undefined || Math.abs(c.yy - y) > 1.6 ? y : damp(c.yy, y, n > 8 ? 5 : 9, dt); c.yy = c.y; c.rr_ = damp(c.rr_ ?? c.roll, c.roll, 4, dt); c.roll = c.rr_; if (!aufWasser(c)) return n > 3 ? 1 - .45 * dt : 1;
  if (n > 3 && Math.random() < dt * Math.min(40, n * 2)) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), q = Math.random() < .5 ? 1.2 : -1.2, l = -1 - Math.random() * 1.6, x = c.x + s * l + k * q, z = c.z + k * l - s * q, v = Math.min(n, 26) * .13; W.fx.gischt(x, hoehe(x, z) + .1, z, k * Math.sign(q) * v * .5 - s * v, .8 + Math.random() * v, -s * Math.sign(q) * v * .5 - k * v, .7, .3 + n * .012, 1, .8, 9.8); }
  return c.thr > 0 ? 1 : 1 - .3 * dt;
}
export function pelikanModell() {
  // die Albatros ohne Bugrad
  const g = A.geo.flieger, p = g.attributes.position, x = g.index.array, ix = []; for (let i = 0; i < x.length; i += 3) { let bug = 1; for (let k = 0; k < 3; k++) { const v = x[i + k]; if (p.getY(v) > .86 || p.getZ(v) < 1.55 || Math.abs(p.getX(v)) > .3) bug = 0; } if (!bug) ix.push(x[i], x[i + 1], x[i + 2]); }
  const LACK = [255, 255, 255, 70, 40, 0, 1], WEISS = [238, 236, 228, 80, 40, 0, 0], STAHL = [150, 154, 158, 70, 220, 0, 0], DUNKEL = [40, 42, 46, 150, 40, 0, 0], T = [];
  for (const s of [1, -1]) {
    const X = s * 1.25; T.push([loft([[X, .16, 2.95, .02, .03], [X, .12, 2.7, .16, .16, .8], [X, .06, 2.1, .27, .27, .7], [X, .02, 1.2, .32, .33, .65], [X, .01, .1, .32, .34, .65], [X, .04, -.25, .31, .3, .65], [X, .1, -1.2, .25, .23, .7], [X, .17, -2.2, .14, .13, .8], [X, .2, -2.6, .02, .03]], 18), WEISS], [box(X, .345, .5, .2, .012, 1.3), DUNKEL], [box(X, .3, 2.45, .1, .05, .06), STAHL], [box(X, .05, -2.62, .02, .24, .13), STAHL], [loft([[X, .125, 2.72, .165, .1, .8], [X, .05, 2.1, .278, .1, .7], [X, .02, 1.2, .326, .1, .65], [X, .01, .1, .326, .1, .65], [X, .1, -1.2, .256, .08, .7], [X, .17, -2.2, .146, .05, .8]], 18), LACK]);
    for (const [z, a] of [[1.35, 1.1], [-.55, -.2]]) T.push([tube([X, .3, z], [s * .46, .78, a], .045), STAHL], [tube([X - s * .1, .32, z], [s * .5, 1.02, a - .1], .03), STAHL]); T.push([tube([X, .3, 1.35], [s * .46, .78, -.2], .025), STAHL]);
  }
  for (const z of [1.35, -.55]) T.push([tube([-1.25, .24, z], [1.25, .24, z], .04), STAHL]); const h = bake(T), hp = h.attributes.position, n0 = p.count, o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'aCol', 'aMat']) { const a = g.attributes[k], b = h.attributes[k], C = a.array.constructor, z = new C(a.array.length + b.array.length); z.set(a.array); z.set(b.array, a.array.length); o.setAttribute(k, new THREE.BufferAttribute(z, a.itemSize, a.normalized)); }
  void hp; o.setIndex([...ix, ...Array.from(h.index.array, v => v + n0)]); o.computeBoundingSphere(); o.computeBoundingBox(); A.geo.pelikan = A.geo.pelikan_lo = o; A.meta.pelikan = { ...A.meta.flieger, W: 1.5, track: 0, wheel: 0, H: 2.4 };
}
export class Wasserflug {
  constructor(W, Car) { this.W = W; this.Car = Car; this.t = 0; const h = W.hud, f = h.icons; h.icons = () => { const o = f.call(h); if (!W.mis.cur) for (const [x, z, , n] of PLAETZE) o.push({ x, z, a: 'flugzeug', n: `Wasserflugzeug: ${n}` }); return o; }; }
  update(dt) {
    const W = this.W, P = W.player; for (const c of W.cars.list) if (c.s.schwimm && c.mode === 'parked' && !c.net && !c.rp && c.v < .05 && !c.fly && dist2(c.x, c.z, P.x, P.z) < 260) wasserung(c);
    if ((this.t -= dt) > 0) return; this.t = 1; if (W.mis.cur || W.title || W.laden.on) return; for (const [x, z, yaw] of PLAETZE) { const d = dist2(P.x, P.z, x, z); if (d > 380 || d < 3.4 || W.cars.list.some(c => c.s.schwimm ? c === P.car || dist2(c.x, c.z, x, z) < 60 : dist2(c.x, c.z, x, z) < c.L + 6 && c.pts().some(q => dist2(q[0], q[1], x, z) < c.W + 4.5))) continue; const c = W.cars.add(new this.Car('pelikan', x, z, yaw, [.85, .42, .03], 0)); c.free = c.keep = 1; c.klau = 0; }
    for (const c of [...W.cars.list]) if (c.s.schwimm && c.free && c !== P.car && !c.net && !c.rp && dist2(c.x, c.z, P.x, P.z) > 700) W.cars.remove(c); void clamp;
  }
}
