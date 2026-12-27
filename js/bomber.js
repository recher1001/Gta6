// Bomber „Nachtrochen“: Nurfluegler mit Bombenschacht. Verkauft wird er wie die anderen Jets (JETS in jets.js), geworfen wird mit dem Feuerknopf, ein Ring zeigt den Einschlag.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { I } from './input.js';
import { bake, loft, box, tube } from './plane.js';
import { aussen } from './jet.js';
const F = (c, r, m = 0, e = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, e, t], LACK = F(0xffffff, 150, 30, 0, 1), GRAU = F(0x3a3f45, 160, 30), DUNKEL = F(0x111315, 170, 30), NAHT = F(0x0c0d0f, 200), GLAS = F(0x1a130a, 8, 160), REIFEN = F(0x17181a, 215), WEISS = F(0xe4e4de, 74, 30), STAHL = F(0x6a635d, 88, 215), ROT = F(0xff281e, 60, 20, 3), GRUEN = F(0x28ff5a, 60, 20, 3), LICHT = F(0xfff2d8, 40, 0, 3);
/** Ladung, Fallbeschleunigung, Abstand zwischen zwei Bomben, Nachladezeit je Bombe */
export const LADUNG = 12, BOMBE = { n: 'Fliegerbombe', dmg: 560, rak: 1, no: 1, rad: 13 };
const G = 16, TAKT = .24, NACH = 2.2;
export function bomberModell() {
  const T = [], rumpf = (S, n) => aussen(loft(S, n)), zyl = (r, b, n = 18) => new THREE.CylinderGeometry(r, r, b, n).rotateZ(Math.PI / 2);
  // Grundriss: [x, Nase z, Hinterkante z, halbe Dicke]; die Hinterkante laeuft im Zickzack
  const P = [[0, 5, -3.3, .82], [.9, 4.5, -3.9, .78], [1.9, 3.75, -4.6, .62], [3, 2.9, -3.85, .42], [4.4, 1.85, -2.9, .3], [6.2, .5, -3.3, .2], [8, -.85, -3.75, .12], [9, -1.65, -3.3, .05], [9.25, -2, -2.7, .015]], S = [...P.slice(1).reverse().map(([x, a, b, h]) => [-x, a, b, h]), ...P].map(([x, a, b, h]) => [x, 1.78 + Math.abs(x) * .012, (a + b) / 2, (a - b) / 2, h]);
  T.push([aussen(loft(S, 26, 0, Math.PI * 2, 'x')), LACK]);
  T.push([rumpf([[0, 2.3, 3.6, .1, .05], [0, 2.38, 2.9, .72, .3], [0, 2.42, 2, .98, .46], [0, 2.4, .4, .95, .46], [0, 2.3, -1.6, .6, .3], [0, 2.1, -2.9, .1, .06]], 24), LACK]);
  T.push([rumpf([[0, 2.52, 3, .3, .06], [0, 2.6, 2.6, .66, .2], [0, 2.63, 2.1, .8, .29], [0, 2.62, 1.75, .8, .29], [0, 2.6, 1.6, .3, .1]], 20), GLAS]);
  for (const x of [0, .42, -.42]) T.push([box(x, 2.76 - Math.abs(x) * .16, 2.25, .022, .13, .5, .18), LACK]);
  for (const s of [1, -1]) {
    T.push([rumpf([[s * 1.95, 2.2, 1.9, .5, .16, .6], [s * 1.95, 2.24, 1.7, .6, .24, .6], [s * 1.95, 2.24, .2, .58, .26, .7], [s * 1.95, 2.12, -1.8, .46, .16, .8], [s * 1.95, 2, -2.6, .3, .04]], 20), LACK], [box(s * 1.95, 2.22, 1.915, .42, .1, .02), DUNKEL], [box(s * 1.95, 2.06, -2.75, .42, .05, .45), DUNKEL]);
    for (const [a, b] of [[4.5, 7.2], [2.4, 3.9]]) T.push([tube([s * a, 1.98, a > 4 ? -2 : -2.8], [s * b, 1.95, a > 4 ? -2.7 : -2.15], .012), NAHT]);
    T.push([box(s * 9.05, 1.9, -1.85, .035, .03, .12), s > 0 ? ROT : GRUEN], [box(s * .36, .985, .1, .012, .012, 1.7), NAHT], [box(s * .8, 1.02, .1, .012, .012, 1.7), NAHT]);
  }
  T.push([box(0, .99, .1, .8, .02, 1.7), GRAU]);
  A.geo.bomber = A.geo.bomber_lo = bake(T);
  const R = []; for (const [x, z, r] of [[2.1, -.9, .4], [-2.1, -.9, .4], [0, 3.3, .3]]) { for (const d of [-.17, .17]) R.push([zyl(r, .2).translate(x + d, r, z), REIFEN], [zyl(r * .55, .22, 12).translate(x + d, r, z), WEISS]); R.push([tube([x, 1.5, z + .1], [x, r, z], .07), STAHL], [tube([x, 1.4, z + .7], [x, r + .3, z], .035), STAHL], [box(x + (x ? Math.sign(x) * .45 : .32), 1.1, z + .05, .015, .24, .5), GRAU]); }
  R.push([new THREE.CylinderGeometry(.09, .09, .06, 12).rotateX(Math.PI / 2).translate(0, 1, 3.45), LICHT]); A.geo.bomber_r = bake(R);
  A.meta.bomber = { L: 4.6, W: 2.4, H: 2.9, wf: .5, wr: .5, track: 0, wheel: 0, wr_: .4, lampe: null, fl: [] };
}
/** Tarnung: ab dieser Hoehe wirkt sie, nach jeder Bombe ist man so lange zu sehen */
const HOCH = 25, OFFEN = 8;
export class Bomber {
  constructor(W) {
    this.W = W; this.cd = 0; this.B = []; this.v = new THREE.Vector3(); const n = this.ring = document.createElement('div'); n.style.cssText = 'position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border:3px solid #ff8a34;border-radius:50%;box-shadow:0 0 0 1px #0009,inset 0 0 0 1px #0009;background:radial-gradient(circle,#ff8a34 0 3px,#0008 3px 4px,transparent 4.5px);pointer-events:none;display:none;z-index:3'; document.body.append(n);
  }
  /** Mitspieler im getarnten Bomber: nicht auf der Karte und nicht als Raketenziel, ausser er ist ganz nah oder wirft gerade */
  heimlich(o) { const c = o.car, W = this.W, P = W.player; return !!(c?.s.bomb && c.y - M.groundH(c.x, c.z, c.y) > HOCH && W.time > (o.knall || 0) && Math.hypot(c.x - P.x, c.z - P.z) > 130); }
  /** Polizei, Marine und Jets verlieren den getarnten Bomber; W.nebel ist dieselbe Tarnung wie beim Nebel des Komet */
  tarnen(c, an) { const W = this.W, t = an && c.y - M.groundH(c.x, c.z, c.y) > HOCH && W.time > (this.offen || 0); if (t) W.nebel = Math.max(W.nebel || 0, W.time + .3); if (t !== W.tarn) { W.tarn = t; if (an && !this.tipp && t) { this.tipp = 1; W.hud.toast('Tarnung aktiv: Radar, Polizei und Militär sehen dich nicht. Jede Bombe verrät dich für 8 Sekunden.', 6); } else if (an && W.act.level) W.hud.toast(t ? 'Wieder getarnt.' : 'Du bist auf dem Radar!', 2); } }
  /** wo eine jetzt ausgeklinkte Bombe aufschlaegt */
  ziel(c) { let y = 0, x = c.x, z = c.z; for (let i = 0; i < 4; i++) { const h = Math.max(.1, c.y - y), v = c.vy || 0, t = (v + Math.sqrt(v * v + 2 * G * h)) / G; x = c.x + (c.vx || 0) * t; z = c.z + (c.vz || 0) * t; y = Math.max(0, M.groundH(x, z, 400)); } return { x, y, z }; }
  update(dt) {
    const W = this.W, P = W.player, c = P.car, an = !!(c?.s.bomb && c.fly && c.hp > 0 && !P.ride);
    for (let i = this.B.length - 1; i >= 0; i--) { const s = this.B[i]; if (W.act.shots.includes(s)) s.vy -= G * dt; else { W.net.shoot([s.x, s.y + 4, s.z, s.x, s.y - 1, s.z, 10]); this.B.splice(i, 1); } }
    if (c?.s.bomb) { c.bo ??= LADUNG; if (c.bo < LADUNG && (c.bl = (c.bl || 0) + dt) > NACH) { c.bl = 0; c.bo++; } }
    { const v = this.v; let z = an && !W.cam3.cine && !W.title && c.y - M.groundH(c.x, c.z, c.y) > 14; if (z) { const q = this.ziel(c); W.cam.updateMatrixWorld(); v.set(q.x, q.y, q.z).project(W.cam); z = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; if (z) this.ring.style.transform = `translate(${((v.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - v.y) * innerHeight / 2).toFixed(1)}px)`; } if (z !== this.rs) { this.rs = z; this.ring.style.display = z ? 'block' : 'none'; } }
    this.tarnen(c, an); if (!an) return;
    this.cd -= dt; if (!(I.fire || I.fireH) || !W.control || this.cd > 0) return; if (c.y - M.groundH(c.x, c.z, c.y) < 14) { this.cd = 1.5; W.hud.toast('Zu tief zum Abwerfen. Steig höher.', 1.5); return; } if (c.bo < 1) { this.cd = 1.5; W.hud.toast('Bombenschacht leer. Neue Bomben werden nachgeladen.', 1.5); return; }
    this.cd = TAKT; if (W.time > (this.mz || 0)) { this.mz = W.time + 3; W.net.note(`tb:${this.mn = (this.mn || 0) + 1}:${Math.random().toString(36).slice(2, 6)}`); } this.offen = W.time + OFFEN; c.bo--; c.bl = 0; const s = { x: c.x, y: c.y + .2, z: c.z, vx: c.vx || 0, vy: (c.vy || 0) - 2, vz: c.vz || 0, t: 20, k: 'geschoss', bombe: 1, yaw: c.yaw, dr: 0, from: 'player', w: BOMBE }; W.act.shots.push(s); this.B.push(s); W.audio.click();
  }
}
