import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, loft, box, tube } from './plane.js';
import { haut, kissen } from './boot.js';
import { modelMaterial } from './materials.js';
import { Pool } from './props.js';
import { hoehe, kraft } from './wellen.js';
import { clamp } from './util.js';
// Hafenleben: Motoryacht „Alba“ (17 m), Stegpfaehle und Boote, die draussen ihre Runden drehen
const WEISS = [236, 235, 230, 52, 40, 0, 0], UNTEN = [70, 24, 22, 120, 0, 0, 0], STREIF = [24, 34, 52, 50, 40, 0, 0], GLAS = [12, 17, 21, 10, 90, 0, 0], TEAK = [150, 104, 64, 150, 0, 0, 0], FUGE = [44, 32, 22, 200, 0, 0, 0], CHROM = [212, 216, 219, 36, 240, 0, 0], CREME = [222, 210, 188, 180, 0, 0, 0], GRAU = [70, 74, 80, 110, 20, 0, 0], FENDER = [28, 44, 78, 130, 0, 0, 0], PFAHL = [104, 84, 62, 225, 0, 0, 0], NASS = [46, 42, 32, 120, 0, 0, 0], KAPPE = [206, 204, 196, 140, 0, 0, 0];
// Spanten: z, Kiel, Kimm (x, y), Bordkante (x, y)
const SP = [[-8, -.7, 1.95, -.1, 2.12, 1.3], [-5.5, -.85, 2.1, -.12, 2.3, 1.34], [-2, -.9, 2.1, -.1, 2.38, 1.44], [1.5, -.85, 1.9, 0, 2.3, 1.62], [4.2, -.65, 1.45, .2, 2.0, 1.82], [6.4, -.3, .88, .55, 1.42, 2.0], [8, .25, .4, 1.0, .74, 2.12], [9, .95, .1, 1.5, .24, 2.18], [9.45, 1.6, .012, 1.9, .03, 2.2]];
const spant = z => { let i = 0; while (i < SP.length - 2 && z > SP[i + 1][0]) i++; const a = SP[Math.max(0, i - 1)], b = SP[i], c = SP[i + 1], d = SP[Math.min(SP.length - 1, i + 2)], u = clamp((z - b[0]) / (c[0] - b[0])); return b.map((_, j) => j ? .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u) : z); };
/** Umriss eines Aufbaus von hinten rechts um den Bug nach hinten links: halbe Breite b, Heck z0, Beginn der Rundung z1, Spitze z2 */
export const umriss = (b, z0, z1, z2, n) => { const o = [[b, z0]]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, c = Math.cos(a); o.push([b * Math.sign(c) * Math.abs(c) ** .62, z1 + (z2 - z1) * Math.sin(a) ** .8]); } o.push([-b, z0]); return o; };
export const ring = (o, y) => o.map(([x, z]) => [x, y, z]);
export function yacht(fein) {
  const T = [], add = (g, m) => { for (const q of Array.isArray(g) ? g : [g]) T.push([q, m]); }, n = fein ? 26 : 9, Z = Array.from({ length: n + 1 }, (_, i) => -8 + 17.45 * (1 - (1 - i / n) ** 1.2)), Q = Z.map(spant), mix = (a, b, t) => a + (b - a) * t, k = fein ? 16 : 7, M = [0, .6, 0];
  for (const s of [1, -1]) {
    const rumpf = (u, v, m, o = 0, zz = Q) => add(haut(zz.map(([z, , cx, cy, bx, by]) => (fein ? [0, .5, 1] : [0, 1]).map(q => { const t = mix(u, v, q); return [s * (mix(cx, bx, t ** .7) + Math.sin(t * Math.PI) * .06 + o), mix(cy, by, t), z]; })), M), m);
    add(haut(Q.map(([z, ki, cx, cy]) => [[0, ki, z], [s * cx * .55, ki + (cy - ki) * .42, z], [s * cx, cy, z]]), M), UNTEN); rumpf(0, .12, UNTEN); rumpf(.12, .2, STREIF); rumpf(.2, 1, WEISS);
    const F = Array.from({ length: fein ? 9 : 4 }, (_, i) => spant(-3.4 + 7 * i / (fein ? 8 : 3))); rumpf(.52, .74, GLAS, .012, F);   // Fensterband im Rumpf
    add(haut(Q.map(([z, , , , bx, by]) => [[s * (bx + .03), by, z], [s * (bx + .03), by + .07, z], [s * Math.max(.005, bx - .12), by + .08, z]]), [0, 0, 0]), TEAK);   // Handlauf aus Holz
    if (!fein) continue;
    const g = z => { const q = spant(z); return [s * Math.max(.02, q[4] - .1), q[5] + .06, z]; }, P = [1.2, 2.4, 3.6, 4.8, 6, 7.1, 8.1, 8.9].map(g), h = p => [p[0] * .97, p[1] + .62, p[2]]; for (let i = 0; i < P.length; i++) { add(tube(P[i], h(P[i]), .016), CHROM); if (i) { add(tube(h(P[i - 1]), h(P[i]), .02), CHROM); const m = p => [p[0] * .985, p[1] + .32, p[2]]; add(tube(m(P[i - 1]), m(P[i]), .009), CHROM); } } add(tube(h(P[7]), [0, P[7][1] + .64, 9.3], .02), CHROM);
    for (const z of [-6, -2.2, 1.4]) { const q = spant(z); add(new THREE.CapsuleGeometry(.15, .5, 4, 10).translate(s * (q[4] + .17), q[5] - .62, z), FENDER); add(tube([s * (q[4] + .1), q[5] + .1, z], [s * (q[4] + .17), q[5] - .3, z], .012), KAPPE); }
    add(box(s * 1.72, 1.32, -7.6, .3, .03, .34), TEAK); for (let i = 0; i < 4; i++) add(box(s * 1.78, .5 + i * .24, -8.55 + i * .22, .26, .02, .13), TEAK);
  }
  // Heck, Badeplattform, Decks
  { const q = spant(-8), R = [[-q[4], q[5]], [-q[2], q[3]], [0, q[1]], [q[2], q[3]], [q[4], q[5]]]; add(haut([R.map(([x, y]) => [x, y, -8]), R.map(([x]) => [x, q[5] + .02, -8])], [0, 0, 0]), WEISS); add(box(0, .34, -8.55, 1.95, .06, .58), WEISS); add(box(0, .405, -8.55, 1.88, .012, .52), TEAK); if (fein) for (let i = -8; i <= 8; i++) add(box(i * .22, .42, -8.55, .006, .002, .52), FUGE); }
  { const D = Q.filter(q => q[0] < 2.5); add(haut(D.map(([z, , , , bx]) => [[-bx + .1, 1.24, z], [0, 1.26, z], [bx - .1, 1.24, z]])), TEAK); if (fein) for (let i = -9; i <= 9; i++) add(box(i * .22, 1.262, -6.3, .006, .002, 1.7), FUGE); const V = Q.filter(q => q[0] > 1); add(haut(V.map(([z, , , , bx, by]) => [-1, -.5, 0, .5, 1].map(t => [t * Math.max(.004, bx - .1), by + .05 + .1 * (1 - t * t) * Math.min(1, bx), z]))), WEISS); }
  // Salon: Sockel, umlaufendes dunkles Glas mit Pfosten, Dach mit Ueberstand
  const U0 = umriss(1.82, -4.4, 1.6, 4.9, k), U1 = umriss(1.76, -4.4, 1.2, 3.9, k), U2 = umriss(1.6, -4.4, .2, 2.3, k); add(haut([ring(U0, 1.2), ring(U0, 1.75), ring(U1, 2.06)], [0, 1.6, -1]), WEISS); add(haut([ring(U1, 2.06), ring(U2, 3.12)], [0, 2.4, -1]), GLAS); add(haut([ring(U0, 1.2).filter((_, i, a) => !i || i === a.length - 1), ring(U2, 3.12).filter((_, i, a) => !i || i === a.length - 1)], [0, 2, 0]), GLAS);
  if (fein) { for (let i = 1; i < U1.length - 1; i += 3) add(tube([U1[i][0], 2.06, U1[i][1]], [U2[i][0], 3.12, U2[i][1]], .035), WEISS); for (const s of [1, -1]) for (const z of [-4.35, -2.6, -.8]) add(tube([s * 1.77, 2.05, z], [s * 1.61, 3.12, z], .045), WEISS); }
  const D0 = umriss(1.86, -6.9, .4, 2.75, k), dach = (o, y, d, m) => { add(haut([ring(o, y), ring(o, y + d)], [0, y, -1]), m); const h = o.length, f = [], q = []; for (let i = 0; i < h / 2; i++) { const a = o[i], b = o[h - 1 - i]; f.push([[a[0], y + d, a[1]], [b[0], y + d, b[1]]]); q.push([[a[0], y, a[1]], [b[0], y, b[1]]]); } add(haut(f), m); add(haut(q, [0, 99, 0]), m); add(box(0, y + d / 2, o[0][1], o[0][0], d / 2, .01), m); }; dach(D0, 3.12, .16, WEISS); add(box(0, 3.29, -4.2, 1.7, .012, 2.5), TEAK);
  for (const s of [1, -1]) add(tube([s * 1.7, 1.3, -6.7], [s * 1.7, 3.14, -6.6], .05), CHROM);
  // Flybridge: Bruestung, Windschild, Sitze, Geraetetraeger mit Hardtop, Radar
  const B0 = umriss(1.72, -3.6, .2, 2.0, k), B1 = umriss(1.66, -3.6, .1, 1.75, k), B2 = umriss(1.5, -.2, .3, 1.35, k); add(haut([ring(B0, 3.26), ring(B1, 3.86)], [0, 3.4, -1]), WEISS); add(haut([ring(B1, 3.86), ring(B1.map(([x, z]) => [x * .9, z * .96]), 3.8)]), WEISS); add(haut([ring(B1.map(([x, z]) => [x * .92, z]), 3.8), ring(B0.map(([x, z]) => [x * .92, z * .95]), 3.28)], [0, 3.4, -9]), CREME); add(haut([ring(B2, 3.84), ring(B2.map(([x, z]) => [x * .94, z - .35]), 4.22)], [0, 3.9, -1]), GLAS);
  add(kissen(-.75, 3.55, -2.3, .7, .12, 1.0), CREME); add(kissen(-1.35, 3.85, -2.3, .1, .24, 1.0), CREME); add(kissen(.8, 3.62, -.7, .3, .1, .28), CREME); add(kissen(.8, 3.95, -1.0, .3, .28, .08, -.1), CREME); add(box(.8, 3.62, .55, .5, .3, .2), WEISS); add(new THREE.TorusGeometry(.19, .018, 6, 18).rotateX(-.5).translate(.8, 3.96, .28), GRAU);
  for (const s of [1, -1]) add(haut([[[s * 1.72, 3.25, -4.4], [s * 1.72, 3.25, -3.3]], [[s * 1.6, 4.6, -3.5], [s * 1.6, 4.6, -2.75]], [[s * 1.42, 5.14, -3.1], [s * 1.42, 5.14, -2.4]]], [0, 4, -3.2]), WEISS), add(haut([[[s * 1.66, 3.25, -4.4], [s * 1.66, 3.25, -3.3]], [[s * 1.54, 4.6, -3.5], [s * 1.54, 4.6, -2.75]], [[s * 1.36, 5.14, -3.1], [s * 1.36, 5.14, -2.4]]], [s * 9, 4, -3.2]), WEISS), add(tube([s * 1.35, 3.8, .3], [s * 1.3, 5.14, -.1], .035), CHROM);
  dach(umriss(1.55, -3.5, -.4, .8, k), 5.12, .13, WEISS); add(new THREE.CylinderGeometry(.34, .36, .2, 16).translate(0, 5.42, -2.4), WEISS); add(new THREE.SphereGeometry(.27, 14, 8, 0, 6.3, 0, 1.6).translate(.8, 5.25, -2.7), WEISS); add(tube([-.7, 5.25, -2.9], [-.78, 7.3, -3.3], .014), KAPPE); add(tube([.2, 5.25, -3.0], [.2, 6.1, -3.0], .02), CHROM);
  add(kissen(0, 2.14, 4.95, .85, .07, .95), CREME); add(kissen(0, 1.62, -6.9, 1.2, .16, .34), CREME); add(kissen(0, 1.95, -7.2, 1.2, .24, .08, -.1), CREME); add(box(0, 1.72, -5.9, .55, .03, .38), TEAK); add(box(0, 1.5, -5.9, .06, .22, .06), CHROM);
  return bake(T);
}
/** vor dem Aufbau der Stadt: Modelle, die in keiner Datei liegen */
export function hafenModelle() {
  A.geo.yacht = yacht(false); A.geo.yacht_n = yacht(true);
  A.geo.pfahl = bake([[new THREE.CylinderGeometry(.17, .18, 1.5, 10).translate(0, .95, 0), PFAHL], [new THREE.CylinderGeometry(.18, .2, 9.6, 10).translate(0, -4.6, 0), NASS], [new THREE.ConeGeometry(.2, .16, 10).translate(0, 1.77, 0), KAPPE]]);
}
// Runden vor der Kueste: [Mitte x, z, halbe Achsen, Tempo m/s, Modell, Laenge, Breite, Tiefgang]
const BAHN = [[70, 668, 300, 62, 6.5, 'yacht', 8.6, 2.2, .05], [-20, 700, 420, 110, 5, 'fishboat', 3.6, 1.2, 0], [-250, 800, 210, 70, 7.5, 'yacht', 8.6, 2.2, .05]], _o = new THREE.Object3D();
export class Verkehr {
  constructor(W, scene) { this.W = W; const mat = modelMaterial(); this.p = {}; this.b = BAHN.map(([x, z, a, b, v, k, L, B, t], i) => { for (const g of [k, k + '_n']) this.p[g] ||= new Pool(scene, A.geo[g], mat, 4); return { boat: true, hp: 100, mode: 'fern', cx: x, cz: z, a, b, v0: v, k, L, W: B, t, u: i * 2.1 + .6, v, x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: 0, da: true }; }); }
  update(dt, cam) {
    const W = this.W, P = W.player, pb = P.car?.boat ? P.car : null, m = !!W.mis.cur || !!W.mis.active; for (const k in this.p) this.p[k].begin();
    for (const c of this.b) {
      const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz); if (d > 190) c.da = !(m && (pb || P.z > 480));   // waehrend einer Mission auf dem Wasser bleibt die Bucht frei
      const frei = d > 48 || P.y > 4 || (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) < -4 ? 1 : clamp((d - 16) / 32); c.v += clamp(c.v0 * frei - c.v, -2.2 * dt, .9 * dt);
      const tx = -Math.sin(c.u) * c.a, tz = Math.cos(c.u) * c.b, l = Math.hypot(tx, tz); c.u += c.v * dt / l; c.x = c.cx + Math.cos(c.u) * c.a; c.z = c.cz + Math.sin(c.u) * c.b; c.yaw = Math.atan2(tx, tz); c.vx = tx / l * c.v; c.vz = tz / l * c.v; c.gone = !c.da; if (!c.da) continue;
      if (pb) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), ax = pb.x - c.x, az = pb.z - c.z, h = clamp(ax * s + az * q, -c.L, c.L), nx = ax - s * h, nz = az - q * h, e = Math.hypot(nx, nz) || 1, R = c.W + pb.W + .3; if (e < R) { pb.x += nx / e * (R - e); pb.z += nz / e * (R - e); const w = (pb.vx * nx + pb.vz * nz) / e; if (w < 0) { pb.vx -= nx / e * w * 1.3; pb.vz -= nz / e * w * 1.3; } } }
      const fern = Math.hypot(c.x - cam.x, c.z - cam.z); if (fern > 900) continue; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), k = kraft(c.x, c.z), r = c.L * .8, vo = hoehe(c.x + s * r, c.z + q * r, k), hi = hoehe(c.x - s * r, c.z - q * r, k), re = hoehe(c.x + q * c.W, c.z - s * c.W, k), li = hoehe(c.x - q * c.W, c.z + s * c.W, k);
      c.y = (vo + hi + re + li) / 4 - c.t; _o.rotation.set(Math.atan2(hi - vo, 2 * r) - c.v * .006, c.yaw, Math.atan2(re - li, 2 * c.W) * .5, 'YXZ'); _o.position.set(c.x, c.y, c.z); _o.updateMatrix(); this.p[fern < 60 ? c.k + '_n' : c.k].add(_o.matrix.elements, 1, 1, 1, 0);
    }
    for (const k in this.p) this.p[k].end();
  }
}
