// Startroehre der Drachenresidenz: Der Komet faehrt hinein, wird beschleunigt, vorne geht die Luke auf, und er fliegt als Wanderfalke hinaus. Von draussen geht es genauso zurueck: Anflug auf Knopfdruck, durch die Luke, als Auto bis vors Haus.
import * as M from './world_map.js';
import { A } from './assets.js'; import { Pool } from './props.js'; import { modelMaterial } from './materials.js';
import { ROEHRE as R, rampe } from './residenz.js';
import { form } from './wandler.js'; import { SPEC } from './vehicles.js'; import { garage } from './laden.js';
import { clamp, wrap, dist2 } from './util.js';
const PI = Math.PI, SCHUB = 24, ZU = 5.5, e = new Float32Array(16); e[5] = e[15] = 1;
/** Kurve dritten Grades */ const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
export class Startroehre {
  constructor(W) { this.W = W; this.k = 0; this.f = null; this.p = new Pool(W.e.scene, A.geo.luke, modelMaterial(), 2); }
  /** Bewohner der Insel duerfen durch die Roehre */
  get darf() { return this.W.festung.freund || this.W.haus.has('fort_drache'); }
  /** der eigene Komet aus der Garage: ohne ihn bleibt die Roehre zu */
  get komet() { return garage(this.W.autos).find(q => q.o.kind === 'komet')?.o; }
  frei(ich) { return !this.W.cars.list.some(c => c !== ich && !c.gone && Math.abs(c.x - R.x) < 6 && c.z > R.a - 12 && c.z < R.c + 6); }
  /** im Haus an der Einstiegstuer: eigener Komet steht schon in der Roehre */
  vomHaus() {
    const W = this.W, P = W.player, o = this.komet; if (!o) return W.hud.toast('Die Startröhre ist nur für den Komet gebaut. Hol dir erst einen.', 4); if (W.act.level && W.act.hetze) return W.hud.toast('Gerade nicht.'); if (!this.frei()) return W.hud.toast('In der Startröhre steht noch ein Wagen.');
    W.control = false; W.audio.door(); W.hud.fade(1, .35); W.later(.45, () => { W.raum.weg_(); for (const q of [...W.cars.list]) if (q.own && q.auto === o) W.cars.remove(q); const c = W.laden.bau(o, R.x, R.a + 9, 0); if (!W.cars.list.includes(c)) W.cars.add(c); c.y = R.y + .06; c.locked = 0; c.own = c.free = c.keep = 1; c.auto = o; P.place(R.x + 2, R.a + 9, 0); P.enter(c); W.net?.daneben(); W.cam3.snap(); W.control = true; W.hud.fade(0, .5); this.start(c); });
  }
  start(c) { const W = this.W; this.f = { c, art: 'los', t: 0, v: Math.max(0, c.vz), x: c.x, y: c.y }; c.bahn = (_, h) => this.los(h); c.lights = 1; W.audio.alert(); W.hud.toast('Startfreigabe erteilt. Festhalten!', 2.4); }
  /** im Wagen: Einfahrt oder Anflug anbieten */
  aktion(c) {
    const W = this.W; if (this.f || c !== W.player.car || W.mis.cur || c.hp <= 0) return null;
    if (c.kind === 'falke' && c.km && this.darf && this.komet) { const d = c.z - R.c; if (d > 90 && d < 620 && Math.abs(c.x - R.x) < 60 + d * .55 && c.y < 230 && c.y > 8 && Math.cos(c.yaw) < -.35 && this.frei(c)) return { t: 'In die Startröhre einfliegen', f: () => this.anflug(c) }; }
    return null;
  }
  anflug(c) {
    const W = this.W, d = c.z - R.c, v = clamp(Math.hypot(c.vx, c.vz), 60, 150), y0 = c.y, sy = Math.sin(c.yaw), sz = Math.cos(c.yaw), l = d * .4, A_ = [c.x, c.x + sy * l, R.x, R.x], B = [y0, y0 - Math.sin(c.pitch || 0) * l * .3, rampe(R.c) + d * .1 + 6, rampe(R.c) + .9], C = [c.z, c.z + sz * l, R.c + d * .42, R.c]; let g = 0, p = null; for (let i = 0; i <= 24; i++) { const q = [bez(...A_, i / 24), bez(...B, i / 24), bez(...C, i / 24)]; if (p) g += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; }
    this.f = { c, art: 'rein', t: 0, s: 0, g, v, K: [A_, B, C], ly: c.yaw }; c.bahn = (_, h) => this.rein(h); W.audio.good(); W.hud.toast('Leitstrahl erfasst. Die Röhre holt dich herein.', 3);
  }
  lage(c, x, y, z, yaw, pitch, dt) { const h = Math.max(dt, .001), yr = clamp(wrap(yaw - c.yaw) / h, -1.6, 1.6); c.vx = (x - c.x) / h; c.vy = (y - c.y) / h; c.vz = (z - c.z) / h; c.x = x; c.y = y; c.z = z; c.yaw = yaw; const k = 1 - Math.exp(-7 * dt); c.pitch += (pitch - c.pitch) * k; c.roll += ((c.fly ? clamp(-yr * 1.4, -.8, .8) : 0) - c.roll) * k; c.steer = 0; c.yr = 0; c.brk = 0; }
  weg(c) { c.bahn = null; if (this.f?.c === c) this.f = null; }
  los(dt) {
    const f = this.f, W = this.W, c = f?.c; if (!c) return; if (c.hp <= 0 || c.gone || W.player.car !== c) return this.weg(c); f.t += dt; if (f.t < 1.1) { f.v *= Math.exp(-4 * dt); if (f.t > .5) W.shake(.03); } else { if (!f.z) { f.z = 1; W.audio.whoosh(); W.audio.noise(3.6, 500, 'lowpass', .9, .7); W.audio.tone(60, 3.4, .2, 'sawtooth', 420); } f.v += SCHUB * dt; W.shake(.02 + f.v * .0009); }
    const z = c.z + f.v * dt, y = rampe(z), l = 6; f.x += (R.x - f.x) * Math.min(1, dt * 4); this.lage(c, f.x, y, z, c.yaw * Math.exp(-5 * dt), -Math.atan2(rampe(z + l * .5) - rampe(z - l * .5), l), dt); c.fly = false; c.air = 0; c.thr = f.t > 1.1 ? 1 : 0; if (f.v > 20 && Math.random() < .5) W.fx.emit(c.x + (Math.random() - .5) * 1.6, y + .3, z - 2.3, 0, 1, -8, .3, .12, .5, 4, 3, 1.4, 0);
    if (z > R.c - 1) { c.vx = 0; c.vz = f.v; c.vy = 16; this.weg(c); form(c, W, SPEC); c.vy = 18; c.fv = Math.max(f.v, 70); }
  }
  rein(dt) {
    const f = this.f, W = this.W, c = f?.c; if (!c) return; if (c.hp <= 0 || c.gone || W.player.car !== c) return this.weg(c); f.t += dt;
    if (c.z > R.c + .5 && !f.drin) {
      const rest = f.g - f.s; f.v = Math.max(34, Math.min(f.v, Math.sqrt(34 * 34 + 2 * 22 * Math.max(0, rest - 20)))); f.s = Math.min(f.g, f.s + f.v * dt); /* gleichmaessig entlang der Kurve */ f.u ??= 0; const K = f.K, p = u => [bez(...K[0], u), bez(...K[1], u), bez(...K[2], u)]; let q = p(f.u), n = f.v * dt; for (let i = 0; i < 40 && n > 0 && f.u < 1; i++) { const u = Math.min(1, f.u + .004), r = p(u), w = Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) || .001; if (w > n) { f.u += .004 * n / w; q = p(f.u); n = 0; } else { f.u = u; q = r; n -= w; } } const a = p(Math.min(1, f.u + .02)), b = p(Math.max(0, f.u - .01)), dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2]; c.fly = true; c.air = 1; c.fv = f.v; c.thr = .3; this.lage(c, q[0], q[1], q[2], Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz)) * .8, dt); if (f.u >= 1) c.z = R.c; return;
    }
    if (!f.drin) { f.drin = 1; c.yaw = PI; form(c, W, SPEC); c.fly = false; W.audio.tire?.(); W.shake(.12); }
    const ziel = R.a - 5, rest = Math.max(0, c.z - ziel); f.v = Math.min(f.v, Math.sqrt(2 * 5.5 * rest) + 2.5); const z = c.z - f.v * dt, h = z > R.a ? rampe(z) : R.y + .06; c.fly = false; c.air = 0; c.thr = 0; this.lage(c, R.x + (c.x - R.x) * Math.exp(-3 * dt), h, z, PI, Math.atan2(rampe(z + 3) - rampe(z - 3), 6), dt); c.brk = 1; if (z <= ziel + .3) { c.vx = c.vy = 0; c.vz = -2; this.weg(c); W.hud.toast('Willkommen zu Hause.', 3); }
  }
  update(dt) {
    const W = this.W, P = W.player, kn = W.hud.b.rohr, an = P.car?.kind === 'falke' && !W.title && !!this.aktion(P.car); /* Knopf zum Einfliegen auch rechts bei den anderen */ if (an !== !!this.kn) { this.kn = an; kn.style.display = an ? '' : 'none'; } const d = dist2(P.x, P.z, R.x, R.c); if (d > 900) { if (this.p.m.visible) { this.p.begin(); this.p.end(); } return; } const c = P.car;
    if (!this.f && c?.kind === 'komet' && !W.mis.cur && !W.title && c.hp > 0 && Math.abs(c.x - R.x) < 4.6 && c.z > R.a + 6 && c.z < R.b - 6 && Math.cos(c.yaw) > .8 && c.y < R.y + 3) { if (!this.darf || !this.komet) { if (!(this.w > W.time)) { this.w = W.time + 6; W.hud.toast(this.darf ? 'Startröhre: nur mit eigenem Komet.' : 'Startröhre: nur für Bewohner der Insel.', 3); } } else if (this.frei(c)) this.start(c); }
    if (!this.f && Math.abs(P.x - R.x) < 5.8 && P.z > R.b - 3 && P.z < R.b + 40 && P.y < R.y + 6 && !W.raum.an) { const q = c || P; q.z = R.b - 3; q.vz = Math.min(0, q.vz || 0); if (!(this.w > W.time)) { this.w = W.time + 6; W.hud.toast('Die Rampe ist nur für Starts mit dem Komet.', 3); } }
    /* Luke: offen, solange jemand heraus- oder hereinkommt, auch bei Mitspielern */ let auf = 0; for (const q of W.cars.list) if ((q.kind === 'komet' || q.kind === 'falke') && Math.abs(q.x - R.x) < 14 && q.z > R.c - 125 && q.z < R.c + 210 && Math.abs(q.y - rampe(Math.min(q.z, R.c))) < 60 && Math.abs(q.vz || q.v || 0) > 3) { auf = 1; break; } if (this.f?.art === 'los' && this.f.t > 1.2) auf = 1;
    if (auf && !this.k) W.audio.tone?.(90, .9, d < 300 ? .12 : .02, 'sawtooth', 50); this.k = clamp(this.k + (auf ? 1 / 1.1 : -1 / 1.8) * dt); const k = this.k * this.k * (3 - 2 * this.k), y = rampe(R.c) - .1; this.p.begin(); for (const s of [1, -1]) { e[0] = s; e[10] = s; e[12] = R.x + s * k * ZU; e[13] = y; e[14] = R.c; this.p.add(e, 1, 1, 1, 0); } this.p.end();
  }
}
void M;
