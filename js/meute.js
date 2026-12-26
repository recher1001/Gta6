import { RouteAI } from './actors.js';
import { Human, randomLook } from './humans.js';
import { M_LEUTE } from './einsatz.js';
import { dist2 } from './util.js';
// Bei sechs Sternen jagt auch die Bevoelkerung den Spieler: Passanten laufen los und schlagen zu, Autofahrer fahren hinterher und steigen aus.
const R = Math.random;
export class Meute {
  constructor(W) { this.W = W; this.L = []; this.A = []; this.t = this.ta = this.tr = this.cd = 0; }
  soll() { const W = this.W, H = W.act; return (H.level === 6 || H.level > 0 && !!(H.hetze?.bits & M_LEUTE)) && !W.player.dead && !W.mis.cur; }
  /** Passant o wird zum Verfolger */
  dazu(o) {
    const W = this.W, H = W.act, h = o.h, i = H.peds.indexOf(o); if (i >= 0) H.peds.splice(i, 1); for (const q of H.peds) { if (q.zu === o) { q.zu = null; q.st = 'back'; } if (q.mit === o) q.mit = null; } o.zu = o.mit = null;
    h.talk = h.still = h.weak = h.sv = h.lookY = 0; h.anim = 'idle'; const n = { h, o, hp: 60, ai: 'meute', meute: 1, cd: .4 + R(), v: 4.5 + R() * 1.1, a: R() * 6.28, home: { x: h.x, z: h.z, yaw: h.yaw } }; H.npcs.push(n); this.L.push(n); if (R() < .5) W.rufe?.sag('meute', h); return n;
  }
  /** Verfolger gibt auf und wird wieder ein Passant */
  frei(n) { const W = this.W, H = W.act, i = H.npcs.indexOf(n); this.L.splice(this.L.indexOf(n), 1); if (i < 0 || n.hp <= 0) return; H.npcs.splice(i, 1); const o = n.o; n.h.aim = n.h.guard = 0; if (dist2(n.h.x, n.h.z, W.player.x, W.player.z) < 40 && R() < .3) W.rufe?.sag('meute_ende', n.h); Object.assign(o, { h: n.h, hp: 40, st: 'flee', t: 3 + R() * 4, from: { x: W.player.x, z: W.player.z }, bias: (R() - .5) * 1.5, ct: 3 + R() * 4 }); H.peds.push(o); }
  los(c) { c.meute = 0; this.A.splice(this.A.indexOf(c), 1); if (c.gone || c === this.W.player.car) return; c.mode = 'loose'; c.lt = 0; c.thr = 0; }
  update(dt) {
    const W = this.W, H = W.act, P = W.player, an = this.soll(); if (!an && !this.L.length && !this.A.length) return; this.L = this.L.filter(n => H.npcs.includes(n)); this.cd -= dt;
    for (const n of [...this.L]) if (n.hp <= 0) this.L.splice(this.L.indexOf(n), 1); else if (!an && !P.dead || dist2(n.h.x, n.h.z, P.x, P.z) > 105) this.frei(n);
    for (const c of [...this.A]) this.fahre(c, an, dt); if (!an || P.boat || P.car?.fly) return;
    const klein = W.q.small, g = H.jagd?.leute || 0, max = g || (klein ? 10 : 18); if ((this.t -= dt) < 0) { this.t = g ? .18 : .3; if (this.L.length < max) { if (H.slave && H.peds.reduce((n, o) => n + !o.net, 0) < 3) H.spawnPed(); let b = null, bd = 72; for (const o of H.peds) { if (o.net || o.amb || o.arm || o.st === 'down' || o.st === 'auf') continue; const d = dist2(o.h.x, o.h.z, P.x, P.z); if (d < bd) { b = o; bd = d; } } if (b) this.dazu(b); } }
    if ((this.tr -= dt) < 0) { this.tr = .4; [...this.L].sort((a, b) => dist2(a.h.x, a.h.z, P.x, P.z) - dist2(b.h.x, b.h.z, P.x, P.z)).forEach((n, i) => { n.vorn = i < 5; }); }
    if ((this.ta -= dt) < 0) { this.ta = 1.6; if (this.A.length < (klein ? 2 : 4) * (g > 9 ? 2 : 1)) for (const c of W.cars.list) if (c.mode === 'rail' && c.driver && !c.net && !c.keep && dist2(c.x, c.z, P.x, P.z) < 80) { H.loosen(c); c.mode = 'ai'; c.meute = 1; c.wege = new RouteAI(); this.A.push(c); break; } }
    /* niemand steht im anderen */ for (let i = 0; i < this.L.length; i++) for (let j = i + 1; j < this.L.length; j++) { const a = this.L[i].h, b = this.L[j].h, x = a.x - b.x, z = a.z - b.z, d = Math.hypot(x, z); if (d < .75 && d > .01) { const k = (.75 - d) / d * Math.min(.5, dt * 5); a.x += x * k; a.z += z * k; b.x -= x * k; b.z -= z * k; } }
  }
  /** Autofahrer: hinterher, solange man faehrt; sonst anhalten und aussteigen */
  fahre(c, an, dt) {
    const W = this.W, P = W.player, d = dist2(c.x, c.z, P.x, P.z); if (!an || c.gone || c.hp <= 0 || c === P.car || !c.driver || d > 170) return this.los(c);
    if (P.car && !P.car.boat && !P.car.fly) return void c.wege.step(c, P.x + P.vx * .4, P.z + P.vz * .4, 27, dt, 34); if (d > 17) return void c.wege.step(c, P.x, P.z, Math.min(14, 4 + (d - 15) * .5), dt, 30);
    c.thr = 0; c.brk = 1; if (c.v > 1.5) return; const s = Math.cos(c.yaw), q = Math.sin(c.yaw), h = W.humans.add(new Human(c.driver.type || 'm1', c.x + s * 1.9, c.y, c.z - q * 1.9, c.yaw + 1.6, c.driver.col || randomLook(R))); c.driver = null; this.dazu({ h, st: 'flee' }); W.rufe?.sag('meute_auto', h); this.los(c);
  }
  /** ein Schritt eines Verfolgers zu Fuss, d ist der Abstand zum Spieler */
  schritt(n, dt, d) {
    const W = this.W, H = W.act, P = W.player, h = n.h, c = P.car; n.cd -= dt; h.guard = d < 3.4 && !c && !P.dead ? 1 : 0; if (P.dead || W.time < H.free) { h.speed = h.sv = 0; h.anim = P.dead ? 'cheer' : 'angry'; return; }
    const zu = Math.atan2(P.x - h.x, P.z - h.z); if (c) { if (d > c.L + .7 || c.v > 4) return void H.moveTo(h, P.x, P.z, n.v + .6, dt, c.W + .7); h.yaw = zu; h.speed = 0; h.anim = 'idle'; if (n.cd <= 0) { n.cd = 1 + R(); h.punch(); if (!c.fly) { c.damage(1.2, W); W.audio.thud(.3); } } return; }
    const r = n.vorn ? 1.05 : 2.5; if (d > r + .45) return void H.moveTo(h, P.x + Math.sin(n.a) * r, P.z + Math.cos(n.a) * r, n.v, dt, .4); h.speed = h.sv = 0; h.yaw = zu; h.anim = n.vorn ? 'idle' : 'angry';
    if (n.vorn && n.cd <= 0 && this.cd <= 0 && Math.abs(P.y - h.y) < 1.6) { this.cd = .3; n.cd = 1 + R() * .9; h.punch(); if (R() < .2) W.rufe?.sag('meute', h); W.later(.22, () => { if (n.hp > 0 && dist2(h.x, h.z, P.x, P.z) < 2 && !P.car) W.hurt(5, h.x, h.z, 'Wütende Passanten haben dich niedergeschlagen.'); }); }
  }
}
