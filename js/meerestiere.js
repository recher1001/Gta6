// Tiere im Meer: Delfine springen neben fahrenden Booten her, ein Buckelwal taucht auf und blaest, Haie umkreisen Schwimmer weit draussen. Nur Schmuck je Spieler, nichts davon geht uebers Netz
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, loft } from './plane.js';
import * as M from './world_map.js';
import { hoehe } from './wellen.js';
import { SEE } from './frachter.js';
import { clamp, dist2, wrap } from './util.js';
const R = Math.random, F = (c, ro) => [c >> 16, c >> 8 & 255, c & 255, ro, 0, 0, 0], E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3();
/** flache Flosse aus Umrisspunkten in der yz- oder xz-Ebene */
function flosse(P, dick, flach) { const s = new THREE.Shape(P.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: dick, bevelEnabled: true, bevelThickness: dick * .5, bevelSize: dick * .5, bevelSegments: 2, curveSegments: 6 }); g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); g.translate(0, 0, -dick / 2); if (flach) g.rotateX(Math.PI / 2); else g.rotateY(-Math.PI / 2); return g; }
export function meerModelle() {
  const grau = F(0x5b6c7a, 72), hell = F(0xb9c4ca, 90), au = F(0x0a0b0d, 40), dunkel = F(0x37444f, 88), kehle = F(0x98a2a8, 130), hai = F(0x66727a, 108);
  // Delfin, 2,4 m, Nase nach +z
  A.geo.delfin = bake([[loft([[0, -.03, 1.22, .02, .02], [0, -.03, 1.12, .045, .04], [0, -.02, .98, .06, .05], [0, .03, .9, .13, .13], [0, .04, .7, .2, .21], [0, .03, .3, .25, .27], [0, .02, -.15, .23, .25], [0, 0, -.6, .13, .16], [0, 0, -.95, .05, .08], [0, 0, -1.08, .03, .04]], 20), grau], [loft([[0, -.06, 1.1, .035, .025], [0, -.07, .7, .16, .13], [0, -.09, .3, .2, .17], [0, -.08, -.2, .17, .15], [0, -.05, -.6, .08, .1]], 16), hell], [flosse([[.12, .2], [-.12, .52], [-.2, .53], [-.14, .22]], .025), grau], [flosse([[0, -.95], [.12, -1.02], [.36, -1.24], [.3, -1.25], [0, -1.1], [-.3, -1.25], [-.36, -1.24], [-.12, -1.02]], .025, 1), grau], ...[-1, 1].flatMap(s => [[flosse([[.16 * s, .5], [.46 * s, .22], [.44 * s, .16], [.18 * s, .28]], .025, 1).translate(0, -.1, 0), grau], [new THREE.SphereGeometry(.02, 8, 6).translate(.135 * s, .02, .84), au]])]);
  // Buckelwal, 13 m
  A.geo.wal = bake([[loft([[0, -.1, 6.4, .25, .16], [0, 0, 6.0, .75, .5], [0, .05, 5, 1.15, .85], [0, .1, 3.4, 1.45, 1.25], [0, .1, 1.4, 1.55, 1.45], [0, .1, -.8, 1.3, 1.25], [0, .05, -3, .75, .85], [0, 0, -4.8, .32, .45], [0, 0, -5.7, .16, .2]], 26), dunkel], [loft([[0, -.35, 6.1, .5, .25], [0, -.6, 5, .95, .5], [0, -.75, 3, 1.2, .75], [0, -.75, 1, 1.15, .75], [0, -.5, -.8, .7, .6]], 20), kehle], ...[-.7, -.42, -.14, .14, .42, .7].map(x => [loft([[x * .8, -1.02 + x * x * .35, 5, .03, .03], [x, -1.5 + x * x * .5, 3, .04, .04], [x, -1.5 + x * x * .5, 1, .03, .03]], 6), dunkel]), [flosse([[-1.6, 1.15], [-2, 1.55], [-2.5, 1.5], [-3, .85]], .1), dunkel], [flosse([[0, -5.2], [.7, -5.5], [2.3, -6.7], [1.9, -6.75], [.35, -6.4], [0, -6.2], [-.35, -6.4], [-1.9, -6.75], [-2.3, -6.7], [-.7, -5.5]], .12, 1), dunkel], ...[-1, 1].flatMap(s => [[flosse([[1.2 * s, 3.4], [3.6 * s, 1.4], [3.5 * s, .9], [1.3 * s, 2.3]], .12, 1).translate(0, -.5, 0), kehle], [new THREE.SphereGeometry(.09, 8, 6).translate(1.22 * s, -.1, 4.4), au]])]);
  // Hai, 3,4 m
  A.geo.hai = bake([[loft([[0, 0, 1.75, .03, .02], [0, .02, 1.5, .17, .11], [0, .03, 1, .28, .25], [0, .03, .3, .31, .33], [0, .02, -.5, .2, .24], [0, 0, -1.2, .07, .1], [0, 0, -1.5, .04, .06]], 20), hai], [loft([[0, -.04, 1.6, .1, .05], [0, -.09, 1, .24, .17], [0, -.12, .3, .26, .23], [0, -.08, -.5, .15, .17]], 16), hell], [flosse([[.35, .28], [-.08, .82], [-.2, .84], [-.16, .28]], .03), hai], [flosse([[-1.3, 0], [-1.72, .62], [-1.84, .62], [-1.58, .02], [-1.75, -.32], [-1.64, -.32]], .03), hai], ...[-1, 1].flatMap(s => [[flosse([[.24 * s, .75], [.85 * s, .2], [.8 * s, .12], [.24 * s, .38]], .03, 1).translate(0, -.12, 0), hai], [new THREE.SphereGeometry(.025, 8, 6).translate(.19 * s, .05, 1.3), au]])]);
}
const tief = (x, z, t) => Math.hypot(x + 350, z) < 1560 && M.terrainH(x, z) < t;
export class Meerestiere {
  constructor(W) { this.W = W; this.D = null; this.w = null; this.h = null; this.dt = 25 + R() * 30; this.wt = 40 + R() * 60; this.nass = 0; }
  stell(k) { const i = { k, m: new THREE.Matrix4(), c: [1, 1, 1] }; this.W.items.push(i); return i; }
  weg(L) { this.W.items = this.W.items.filter(q => !L.includes(q)); }
  setz(i, x, y, z, yaw, nick, roll = 0) { i.m.compose(V.set(x, y, z), Q.setFromEuler(E.set(nick, yaw, roll)), S); }
  /** vier Delfine begleiten das Boot, jeder springt in seinem eigenen Takt */
  delfine(dt) {
    const W = this.W, c = W.player.car, gut = c?.boat && c.hp > 0 && !(c.tief > .5) && !W.title && c.speed > 6 && tief(c.x, c.z, -6);
    if (!this.D) { if (!gut || (this.dt -= dt) > 0) return; const seite = R() < .5 ? -1 : 1; this.D = { t: 0, x: c.x, z: c.z, yaw: c.yaw, L: Array.from({ length: 4 }, (_, i) => ({ i: this.stell('delfin'), a: (i < 3 ? seite : -seite) * (c.W + 4.6 + (i % 3) * 2), b: c.L + 5 - i * 3.6, p: i * .23 + R() * .1, T: 2.3 + R() * .5, oben: 0 })) }; if (!this.gd) { this.gd = 1; W.hud.toast('Delfine begleiten dich!', 3); } }
    const D = this.D; D.t += dt; const aus = !gut || D.t > 26; D.aus = aus ? (D.aus || 0) + dt : 0; if (D.aus > 3 || !c?.boat) { this.weg(D.L.map(d => d.i)); this.D = null; this.dt = 70 + R() * 90; return; }
    D.x = c.x; D.z = c.z; D.yaw += wrap(c.yaw - D.yaw) * Math.min(1, dt * 1.6); const s = Math.sin(D.yaw), q = Math.cos(D.yaw), rein = clamp(D.t / 3) * (1 - clamp(D.aus / 3)), v = Math.max(6, c.speed);
    for (const d of D.L) { d.p += dt / d.T; const u = d.p % 1, auf = u < .42, w = auf ? u / .42 : (u - .42) / .58, b = d.b - (1 - rein) * 14 + Math.sin(D.t * .5 + d.a) * 1.2, x = D.x + q * d.a + s * b, z = D.z - s * d.a + q * b, wy = hoehe(x, z), h = auf ? Math.sin(w * Math.PI) * 1.75 : -Math.sin(w * Math.PI) * 1.1, st = (auf ? Math.cos(w * Math.PI) * 1.75 * Math.PI / (.42 * d.T) : -Math.cos(w * Math.PI) * 1.1 * Math.PI / (.58 * d.T)), y = wy - .25 + h - (1 - rein) * 2.2; this.setz(d.i, x, y, z, D.yaw, -Math.atan2(st, v) * 1.15, Math.sin(d.p * 6.28) * .12); const oben = y > wy ? 1 : 0; if (oben !== d.oben) { d.oben = oben; if (rein > .5) W.fx.splash(x + s, z + q, oben ? 7 : 12, oben ? .7 : 1); } }
  }
  /** Buckelwal: dreimal hoch zum Blasen, dann mit der Fluke voran in die Tiefe */
  wal(dt) {
    const W = this.W, P = W.player; if (!this.w) { if ((this.wt -= dt) > 0) return; this.wt = 12; if (W.title || W.mis.cur || W.geleit?.d || !(P.car?.boat || P.car?.fly || M.terrainH(P.x, P.z) < 0)) return; for (let v = 0; v < 12; v++) { const a = W.camYaw + (R() - .5) * 1.6, r = 85 + R() * 70, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, yaw = a + Math.PI / 2 * (R() < .5 ? 1 : -1) + (R() - .5) * .6; if (!tief(x, z, -8.4) || !tief(x + Math.sin(yaw) * 80, z + Math.cos(yaw) * 80, -8.4) || W.cars.list.some(c => c.boat && dist2(c.x, c.z, x, z) < c.L + 40)) continue; this.w = { i: this.stell('wal'), x, z, yaw, t: 0, b: 0 }; break; } return; }
    const w = this.w; w.t += dt; const T = 7, n = Math.floor(w.t / T), u = (w.t % T) / T, s = Math.sin(w.yaw), q = Math.cos(w.yaw); if (n > 3 || W.title) { this.weg([w.i]); this.w = null; this.wt = 110 + R() * 160; return; } w.x += s * 3 * dt; w.z += q * 3 * dt; const wy = hoehe(w.x, w.z);
    if (n < 3) { const h = Math.sin(u * Math.PI); this.setz(w.i, w.x, wy - 4.4 + h * 3.9, w.z, w.yaw, -Math.cos(u * Math.PI) * .2); if (u > .38 && w.b === n) { w.b++; const x = w.x + s * 4.2, z = w.z + q * 4.2; for (let i = 0; i < 26; i++) W.fx.gischt(x, wy + .9, z, (R() - .5) * 1.3, 6 + R() * 5, (R() - .5) * 1.3, 1.1 + R() * .7, .3 + R() * .3, 1.6, .7, 7.5); if (dist2(x, z, P.x, P.z) < 160) W.audio.splash(); if (!this.gw) { this.gw = 1; W.hud.toast('Da bläst er! Ein Buckelwal.', 4); } } if (u > .3 && u < .75 && R() < dt * 14) W.fx.splash(w.x + (R() - .5) * 3, w.z + (R() - .5) * 9, 4, .8); }
    else { const k = clamp(u * 1.25), nick = Math.sin(clamp(k * 1.5) * 1.57) * 1.05; this.setz(w.i, w.x, wy - 1.4 - k * 1.6 - Math.max(0, k - .45) * 15, w.z, w.yaw, nick); if (u > .5 && w.b === 3) { w.b = 4; W.fx.splash(w.x - s * 3, w.z - q * 3, 26, 2); if (dist2(w.x, w.z, P.x, P.z) < 160) W.audio.splash(); } }
  }
  /** Haie: nur weit draussen im tiefen Wasser. Erst kreisen sie, wer bleibt, wird gebissen */
  haie(dt) {
    const W = this.W, P = W.player, da = P.state === 'swim' && !P.car && !P.dead && !W.title && !W.mis.cur && !W.geleit?.d && !W.act.level && !W.wett?.an && tief(P.x, P.z, -8) && [0, 1, 2, 3].every(i => M.terrainH(P.x + [45, -45, 0, 0][i], P.z + [0, 0, 45, -45][i]) < -4); this.nass = da ? this.nass + dt : Math.max(0, this.nass - dt * 6); const H = this.h;
    if (!H) { if (this.nass < 22) return; this.h = { i: this.stell('hai'), a: R() * 6.28, r: 34, t: 0, cd: 0, tau: 3 }; W.hud.toast('Ein Hai! Schwimm zum Boot oder an Land.', 4); W.audio.alert(); return; }
    H.t += dt; H.tau += ((da ? 0 : 4) - H.tau) * Math.min(1, dt * 1.2); if (!da && H.tau > 3.4) { this.weg([H.i]); this.h = null; this.nass = 0; return; } H.cd -= dt; const biss = H.t > 24 && H.cd <= 0, ziel = biss ? .6 : clamp(30 - H.t * .8, 9, 30); H.r += clamp(ziel - H.r, -dt * (biss ? 9 : 4), dt * 7); H.a += dt * 5.2 / Math.max(H.r, 5); if (da) { H.mx = P.x; H.mz = P.z; } const x = H.mx + Math.sin(H.a) * H.r, z = H.mz + Math.cos(H.a) * H.r, yaw = biss ? Math.atan2(H.mx - x, H.mz - z) : H.a + Math.PI / 2 + .1; H.yaw = (H.yaw ?? yaw) + wrap(yaw - (H.yaw ?? yaw)) * Math.min(1, dt * 5); this.setz(H.i, x, hoehe(x, z) - .5 - H.tau, z, H.yaw + Math.sin(H.t * 5) * .07, 0, 0); if (H.tau < .6 && R() < dt * 5) W.fx.splash(x, z, 2, .5);
    if (da && biss && H.r < 1.6) { H.cd = 6; W.fx.splash(P.x, P.z, 24, 1.6); W.audio.splash(); W.shake(.5); W.hurt(24, 0, 0, 'Ein Hai hat dich erwischt.'); }
  }
  update(dt) { this.delfine(dt); this.wal(dt); this.haie(dt); }
}
