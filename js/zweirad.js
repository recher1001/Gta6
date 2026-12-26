// Zweiraeder: Roller und Motorrad. Modelle aus tools/make_zweirad.py; hier Schraeglage, Lenkung, Fahrerhaltung, Sturz und die abgestellten Roller in der Stadt.
import { clamp, damp, wrap, dist2 } from './util.js';
import * as M from './world_map.js';
/** Haltung: Hueftpunkt [y, z], Mitfahrer z, dann Rumpf, Oberschenkel, Spreizen, Knie, Oberarm, Arme auseinander, Ellbogen */
export const SITZ = { jetski: { h: [.62, -.28], hinten: -.72, r: [.3, -1.32, .24, 1.55, -.98, .24, -.2] }, roller: { h: [.87, -.16], hinten: -.50, r: [.25, -1.38, .10, 1.62, -.89, .26, -.23] }, motorrad: { h: [.905, -.19], hinten: -.54, r: [.30, -1.0, .26, 1.86, -1.23, .27, -.22] } };
/** Drehung um die Laengsachse: Autos wie der Aufbau, Zweiraeder nach Schraeglage */
export const wank = c => c.s.rad ? c.nei || 0 : c.roll + (c.lr || 0);
/** Schraeglage aus Tempo und Kurve; abgestellt lehnt es links auf dem Staender, nach einem Sturz liegt es */
export function neige(c, dt) {
  if (dt <= 0) return; const v = c.speed, w = (c.nw = damp(c.nw || 0, clamp(wrap(c.yaw - (c.ny ?? c.yaw)) / dt, -4, 4), 9, dt)); c.ny = c.yaw; if (c.boom) c.lieg ||= 1; const da = c.driver || c.mode === 'player' || c.rp;
  if (da && c.lieg && !c.boom) c.lieg = 0; const z = c.lieg ? 1.36 * c.lieg : !da && c.v < 1 ? -.17 : clamp(-Math.atan(v * w / 9.81), -.82, .82); c.nei = damp(c.nei ?? z, z, c.lieg ? 7 : 9, dt); c.fb = damp(c.fb ?? 1, da && c.v < 1.6 ? 1 : 0, 7, dt);
}
const _a = new Float32Array(16), _b = new Float32Array(16);
const mal = (o, e, r, x, y, z) => { /* o = e * [r | x y z], r zeilenweise */ for (let i = 0; i < 3; i++) { const a = e[i], b = e[4 + i], c = e[8 + i]; o[i] = a * r[0] + b * r[3] + c * r[6]; o[4 + i] = a * r[1] + b * r[4] + c * r[7]; o[8 + i] = a * r[2] + b * r[5] + c * r[8]; o[12 + i] = a * x + b * y + c * z + e[12 + i]; } o[3] = o[7] = o[11] = 0; o[15] = 1; };
/** Lenkung und Raeder in der Naehe; weiter weg steckt alles in der Fernversion */
export function teile(p, c, e, sv, sw, kap) {
  const k = c.kind, g = c.g, st = c.mode === 'rail' || c.mode === 'net' || c.de === undefined ? (c.steer || 0) * .3 : c.de, de = c.lieg ? .5 : clamp(st, -.6, .6), s = Math.sin(de), q = Math.cos(de), t = 1 - q, ay = Math.cos(g.nl), az = -Math.sin(g.nl);
  const R = [q, -az * s, ay * s, az * s, q + ay * ay * t, ay * az * t, -ay * s, ay * az * t, q + az * az * t], G = p[k + '_gabel'], W = p[k + '_w']; mal(_a, e, R, 0, g.wr_, g.wf); if (sv) G.add(_a, ...c.col, kap); if (sw) G.s?.add(_a, 1, 1, 1, 0);
  const S = Math.sin(c.spin || 0), C = Math.cos(c.spin || 0), X = [1, 0, 0, 0, C, -S, 0, S, C]; mal(_b, _a, X, 0, 0, 0); if (sv) W.add(_b, 1, 1, 1, kap > .9 ? kap : 0); if (sw) W.s?.add(_b, 1, 1, 1, 0); mal(_b, e, X, 0, g.wr_, g.wr); if (sv) W.add(_b, 1, 1, 1, kap > .9 ? kap : 0); if (sw) W.s?.add(_b, 1, 1, 1, 0);
}
/** setzt die Figur auf den Sattel (hinten: Mitfahrer) */
export function aufsitzen(c, n, fest, hinten) { const S = SITZ[c.kind]; n.anim = hinten ? 'sozius' : 'ritt'; n.rz = S.r; n.steer = c.steer; n.fb = hinten ? 0 : c.fb || 0; n.hz = c.col; fest(c, n, 0, S.h[0] + (hinten ? .05 : 0), hinten ? S.hinten : S.h[1]); }
/** Aufprall: wer schnell genug ist, fliegt ueber den Lenker */
export function aufprall(W, c, v) {
  if (!c?.s.rad || c.boom || c.god) return; const f = [c.v0x || 0, c.v0z || 0], q = Math.hypot(...f); if (v < 6.5 || q < 6) return; const P = W.player;
  if (c === P.car) { if (P.ride) return; W.later(0, () => { if (P.car !== c) return; const a = [c.vx, c.vz]; c.vx = f[0] * .75; c.vz = f[1] * .75; P.leave(2); c.vx = a[0]; c.vz = a[1]; c.lieg = c.nw > 0 ? -1 : 1; }); }
  else if (c.driver && c.mode !== 'net') { const o = P.werfAb(c, f); if (o) { c.driver = null; c.mode = 'loose'; c.lt = -20; c.lieg = c.nw > 0 ? -1 : 1; } }
}
/** Abgestellte Roller in den Orten: auf dem Gehweg nahe der Ecken, immer an denselben Stellen */
export class Roller {
  constructor(W) {
    this.W = W; this.t = 0; this.L = []; let n = 0; for (const T of M.TOWNS) for (let i = 0; i < T.XS.length; i++) for (let j = 0; j < T.ZS.length - 1; j++) for (const s of [-1, 1]) { const h = Math.abs(Math.sin(i * 127.1 + j * 311.7 + s * 74.7 + T.XS[0]) * 43758.5453) % 1; if (h > .22) continue; const a = T.ZS[j], b = T.ZS[j + 1], z = a + (b - a) * (.3 + h * 1.8), k = 1 + (h * 97 | 0) % 3; for (let q = 0; q < k; q++) this.L.push({ x: T.XS[i] + s * (M.RW + .95), z: z + q * .95, yaw: s * Math.PI / 2 + ((h * 31 + q * .37) % 1 - .5) * .24, k: h < .03 && !q ? 'motorrad' : 'roller', f: (n++ * 5 + i) % FARBEN.length }); }
  }
  /** ein Mitspieler hat diesen Roller genommen */
  fort(i) { const o = this.L[i]; if (!o) return; o.weg = 1; if (o.c && o.c !== this.W.player.car && o.c.mode === 'parked') this.W.cars.remove(o.c); o.c = null; }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .5; const W = this.W, P = W.player; for (const o of this.L) { const d = dist2(o.x, o.z, P.x, P.z); if (o.c) { if (o.c.gone) o.c = null; else if (o.c.mode !== 'parked') { o.weg = 1; W.net.note('p:' + (1e5 + this.L.indexOf(o))); o.c.keep = 0; o.c = null; } else if (d > 135) { W.cars.remove(o.c); o.c = null; } continue; }
      if (o.weg) { if (d > 260) o.weg = 0; continue; } if (o.nix || d > 105 || d < 18 && !this.neu) continue; if (o.ok === undefined) { const p = { x: o.x, z: o.z }; o.ok = !M.pushOut(p, .7, M.groundH(o.x, o.z) + .2, M.groundH(o.x, o.z) + 1.2) && M.groundH(o.x, o.z) > .3; if (!o.ok) { o.nix = 1; continue; } }
      if (W.cars.list.some(c => dist2(c.x, c.z, o.x, o.z) < 1.6 + (c.s.rad ? -.8 : c.L * .5))) continue; o.c = W.cars.add(new this.Car(o.k, o.x, o.z, o.yaw, [...FARBEN[o.f]])); o.c.keep = 1; }
  }
}
const FARBEN = [[.10, .42, .38], [.62, .04, .03], [.80, .74, .58], [.05, .16, .34], [.72, .36, .05], [.02, .022, .026], [.36, .52, .60]];
