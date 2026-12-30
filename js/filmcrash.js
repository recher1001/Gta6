// Unfaelle wie im Film: Getroffene Wagen ueberschlagen sich, dazu Funken, Rauch und ein kurzer Moment Zeitlupe. Der Ueberschlag selbst rechnet in fahrwerk.js (rollen).
import { clamp, dist2 } from './util.js';
const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), DAUER = .75, PAUSE = 22;
export class FilmCrash {
  constructor(W) { this.W = W; this.t = 0; this.p = 0; }
  /** nach einem Zusammenstoss: v ist die Aufprallgeschwindigkeit in m/s */
  stoss(a, b, v, x, z) {
    const W = this.W, P = W.player, p = P.car; if (v < 9 || dist2(x, z, P.x, P.z) > 70) return; const y = a.y + .5;
    if (!W.q.small) { W.fx.sparks(x, y, z, Math.min(16, v | 0)); for (let i = 0; i < 3; i++) W.fx.smoke(x, y + i * .25, z, 1.1, .5); }
    if (!p || p.boat || p.fly || !b || a !== p && b !== p) return; const o = a === p ? b : a, um = v > 12 && this.um(o, v); if (v > 16 || um) this.film();
  }
  /** den anderen Wagen umwerfen: hoch genug und quer angeschubst, dass er rollt */
  um(c, v) {
    if (c.ov || c.boat || c.fly || c.plane || c.rp || c.sunk || c.s.rad || c.s.kette || c.god || c.panz || c.mode === 'net' || c.mode === 'rail' || c.L > 3) return 0;
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), q = c.vx * k - c.vz * s; if (Math.abs(q) < 3.2) return 0; /* nur ein Treffer von der Seite wirft ihn um */
    c.ov = .001; c.oy = 0; c.hy = 0; c.lp = c.lr = 0; c.vy = Math.max(c.vy || 0, 2.4 + Math.min(2.2, v * .09)); c.vq = -Math.sign(q) * clamp(3.4 + v * .12, 4, 6.5); return 1;
  }
  /** Zeitlupe: nur im eigenen Bild, darum nie bei Rennen, in Missionen mit Film oder wenn Mitspieler in der Naehe sind */
  film() {
    const W = this.W, P = W.player; if (this.t > 0 || this.p > 0 || W.resp || W.title || ruhig.matches || W.mis.cine || W.cam3.cine || W.slow !== undefined && W.slow !== 1 || W.side?.street?.r) return;
    for (const o of W.net?.map?.values() || []) { const q = o.car || o.h; if (q && dist2(q.x, q.z, P.x, P.z) < 220) return; } this.t = DAUER; this.p = PAUSE;
  }
  /** nasse Strasse: Gischt hinter den Reifen schneller Wagen in der Naehe */
  nass(dt) {
    const W = this.W, a = W.regen?.a || 0; if (a < .3 || W.raum.an || (this.n = (this.n || 0) - dt) > 0) return; this.n = W.q.small ? .09 : .05; const c0 = W.cam.position; let k = 0;
    for (const c of W.cars.list) { if (c.boat || c.fly || c.plane || c.air || c.ov || c.y < .3) continue; const v = Math.hypot(c.vx, c.vz); if (v < 8 || dist2(c.x, c.z, c0.x, c0.z) > 55) continue; if (++k > (W.q.small ? 2 : 5)) break; const s = Math.sin(c.yaw), o = Math.cos(c.yaw), q = Math.random;
      for (const d of [1, -1]) { const g = v * .22, x = c.x - s * c.L * .72 + o * d * c.W * .8, z = c.z - o * c.L * .72 - s * d * c.W * .8; for (let i = W.q.small ? 1 : 2; i--;) W.fx.emit(x - s * i * v * .02, c.y + .14, z - o * i * v * .02, c.vx * .62 + o * d * q() * 1.1, .5 + q() * g * .3, c.vz * .62 - s * d * q() * 1.1, .4 + q() * .35, .12, 1, .74, .78, .82, Math.min(.075, .02 + v * .0022) * a, 2.2); } }
  }
  update(dt) {
    const W = this.W; this.nass(dt); if (this.t > 0) { const e = dt / (W.slow || 1); /* echte Zeit */ if (W.resp || W.title) { this.t = 0; return; } this.t -= e; W.slow = this.t <= 0 ? 1 : this.t < .3 ? 1 - .7 * this.t / .3 : .3; } else if (this.p > 0) this.p -= dt;
  }
}
