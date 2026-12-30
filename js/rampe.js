// Rampe des Transportflugzeugs (inselwehr.js): Fuer die Rote Garde landet es, wo genug Platz ist. Panzer, Lastwagen, Radpanzer und Pickups rollen ueber die Heckrampe heraus und stellen sich in einer Reihe auf, Soldaten marschieren zu zweit hinterher, dann startet es wieder. Neben dem geparkten Flugzeug auf der Basis rollt alles aus diesem.
import * as M from './world_map.js';
import { Car } from './vehicles.js'; import { LACK, PARK, WEHR } from './inselwehr.js'; import { clamp, dist2, damp } from './util.js';
const PI = Math.PI, R = Math.random, BODEN = 2.1, KANTE = -13, ENDE = -19.6, VON = 3, RAUS = -26, REIHE = -42, WEIT = 520, V0 = 74, BREMS = V0 * V0 / 400;
/** Hoehe ueber dem Boden, s Meter vor dem Aufsetzpunkt */ const gleit = s => Math.max(0, .1 * (Math.sqrt((s - 80) ** 2 + 900) + s - 80) - .55), steig = s => Math.max(0, .13 * (Math.sqrt((s - 90) ** 2 + 900) + s - 90) - .6);
const rampe = z => z > KANTE ? BODEN : z < ENDE ? 0 : BODEN * (z - ENDE) / (KANTE - ENDE);
const bz = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
export class Rampe {
  constructor(W) { this.W = W; this.a = null; this.E = []; }
  /** Stelle im Flugzeug a (Nase +z) in der Welt */
  ort(a, x, z) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); return [a.x + c * x + s * z, a.z - s * x + c * z]; }
  get parkt() { const W = this.W, P = W.player; return W.iwehr.da && !P.car?.fly && dist2(P.x, P.z, PARK.x, PARK.z) < 125; }
  /** freie, ebene Flaeche mit freiem An- und Abflug neben dem Spieler */
  platz() {
    const W = this.W, P = W.player; if (P.car && P.car.v > 9 || P.y > 60 || P.state === 'swim' || P.car?.boat) return null; const y0 = M.groundH(P.x, P.z, P.y + 1); if (Math.abs(y0 - P.y) > 2.5) return null;
    for (let i = 0; i < 72; i++) {
      const yaw = P.yaw + i * 2.399, q = i % 2 ? 1 : -1, lx = q * (30 + i % 3 * 9), lz = -30 - i % 4 * 5, S = Math.sin(yaw), C = Math.cos(yaw), a = { x: P.x - C * lx - S * lz, z: P.z + S * lx - C * lz, yaw, y: 0 }; a.y = M.groundH(a.x, a.z, P.y + 4); if (Math.abs(a.y - P.y) > 1.5 || a.y < .4) continue;
      const frei = (x, z, r, y0, y1, eben) => { const o = this.ort(a, x, z); if (Math.abs(o[0]) > 1600 || Math.abs(o[1]) > 1600) return !eben; if (eben && Math.abs(M.groundH(o[0], o[1], a.y + 3) - a.y) > .55) return false; if (!eben && M.terrainH(o[0], o[1]) > a.y + y0 + .5) return false; return !M.pushOut({ x: o[0], z: o[1] }, r, a.y + y0, a.y + y1); };
      let ok = 1; for (let z = -48; ok && z <= 24; z += 8) for (const x of z < -18 ? [-21, -10, 0, 10, 21] : [-14, -5, 5, 14]) if (!frei(x, z, 5, z < -18 ? .4 : .9, 9, 1)) { ok = 0; break; }
      for (let s = 56; ok && s < 420; s += s < 140 ? 9 : 18) { const h = gleit(s); if (!frei(0, -s, 14, h + .6, h + 14, h < .5)) ok = 0; } for (let s = 30; ok && s < 380; s += s < 150 ? 9 : 18) { const h = steig(s); if (!frei(0, s, 14, h + .6, h + 14, h < .5)) ok = 0; }
      if (ok && W.cars.list.some(c => { const dx = c.x - a.x, dz = c.z - a.z, x = Math.abs(C * dx - S * dz), z = S * dx + C * dz; return c.y < a.y + 5 && (x < 17 && z > -90 && z < 110 || x < 26 && z > -50 && z < -18); })) ok = 0; if (ok) return a;
    } return null;
  }
  /** Flugzeug fuer die Landung auf a */
  anflug(a) { const o = this.ort(a, 0, -WEIT); this.auf(a); return { x: o[0], z: o[1], y: a.y + gleit(WEIT), yaw: a.yaw, roll: 0, pitch: 0, v: V0, hp: 9999, t: 0, nt: 0, n: 0, garde: 1, land: a, s: WEIT, ph: 'an' }; }
  auf(a) { this.a = a; a.nt = 1.2; a.n = 0; a.t = 0; a.w = 0; a.zu = 0; }
  /** aus dem geparkten Flugzeug: die Schaustuecke im Laderaum machen Platz */
  basis() { const W = this.W; for (const u of W.iwehr.B) if (u.drin && !u.c.gone) W.cars.remove(u.c); W.iwehr.B = W.iwehr.B.filter(u => !u.drin); this.auf({ x: PARK.x, z: PARK.z, y: M.groundH(PARK.x - 30, PARK.z, 20), yaw: -PI / 2, fest: 1 }); this.a.offen = 1; W.hud.toast('Die Rampe geht auf, deine Rote Garde rollt heraus!', 4); }
  /** Anflug, Ausrollen, Stehen, Start; Rueckgabe 1: ab hier fliegt wieder inselwehr.js */
  flug(f, dt) {
    const W = this.W, P = W.player, a = f.land; f.t += dt; const o0 = f.y;
    if (f.ph === 'an') { f.v = Math.min(V0, Math.max(2.5, Math.sqrt(2 * BREMS * Math.max(0, f.s)))); f.s -= f.v * dt; if (f.s <= 0) { f.s = 0; f.v = 0; f.ph = 'da'; a.offen = 1; W.audio.thud?.(.5); W.hud.toast('Deine Rote Garde rollt heraus!', 3); } const o = this.ort(a, 0, -f.s); f.x = o[0]; f.z = o[1]; f.y = a.y + gleit(f.s); if (!f.rad && f.y - a.y < .25) { f.rad = 1; W.audio.thud?.(.8); for (const x of [-3.5, 3.5]) { const q = this.ort(a, x, -f.s); for (let i = 0; i < 6; i++) W.fx.smoke(q[0] + R(), a.y + .3, q[1] + R(), 1.6, .8); } } }
    else if (f.ph === 'da') { f.y = a.y; f.v = 0; if (this.a !== a || a.fertig) { f.ph = 'ab'; f.s = 0; } }
    else { f.v = Math.min(V0, f.v + 15 * dt); f.s += f.v * dt; const o = this.ort(a, 0, f.s); f.x = o[0]; f.z = o[1]; f.y = a.y + steig(f.s); if (f.y - a.y > 40) { f.land = null; f.t = 999; f.heim = 1; return 1; } }
    f.pitch = damp(f.pitch, f.ph === 'an' ? f.y - a.y > 14 ? .06 : f.y - a.y > .3 ? -.05 : 0 : f.ph === 'ab' ? -clamp((f.s - 60) / 60) * .16 : 0, 2.2, dt); f.roll = damp(f.roll, 0, 3, dt); f.d = 0; void o0;
    /* zwei Jets donnern oben drueber hinweg */ const g = f.g2 ||= { x: f.x, y: f.y + 6, z: f.z, yaw: f.yaw, roll: 0, pitch: 0, v: V0 }; if (f.ph === 'an' && f.y - a.y > 42) Object.assign(g, { x: f.x, y: f.y, z: f.z }); else { g.x += Math.sin(g.yaw) * V0 * dt; g.z += Math.cos(g.yaw) * V0 * dt; g.y += 7 * dt; g.pitch = damp(g.pitch, -.1, 1, dt); } if (f.t < 13) W.iwehr.begleitung(dt, g); else W.iwehr.jetsWeg();
    if ((f.st = (f.st || 0) - dt) < 0) { f.st = .22; const e = Math.hypot(f.x - P.x, f.y - P.y, f.z - P.z), l = f.ph === 'da' ? .5 : 1; if (e < 480) W.audio.noise?.(.42, 90 + 160 * (1 - e / 480), 'lowpass', .34 * l * (1 - e / 480) ** 1.4, .5); }
    return 0;
  }
  /** naechste Einheit aus dem Laderaum */
  heraus(g) {
    const W = this.W, a = this.a, col = [...LACK], o = this.ort(a, 0, VON); if (g.mann) { for (let i = 0; i < g.n; i++) { const h = W.iwehr.soldat(o[0], a.y + BODEN, o[1], a.yaw + PI, i); this.E.push({ garde: 's', h, x: i % 2 ? .95 : -.95, z: VON + (i >> 1) * 1.7, s: 0 }); } a.nt = 2.1; return; }
    const c = W.cars.add(new Car(g.kind, o[0], o[1], a.yaw + PI, col, a.y + BODEN)); c.mode = 'net'; c.keep = c.lights = c.heer = 1; c.klau = 0; c.fly = false; const n = a.w++, pl = [-21, 21, -14, 14, -7, 7, 0]; this.E.push({ garde: g.garde, c, x: pl[n % 7], s: 0, v: 0, lang: g.garde === 'p' ? 5.2 : 6.6 }); a.nt = g.garde === 'p' ? 3.1 : 2.4; W.audio.noise?.(2.6, 130, 'lowpass', .3, .5, 210);
  }
  update(dt) {
    const a = this.a, W = this.W, P = W.player; if (!a) return; if (W.title || !W.garde.an || W.mis.cur || W.raum.an) return this.leer(); if (!a.offen) { if (!W.iwehr.f?.land) this.leer(); return; } a.t += dt;
    const nah = !P.dead && dist2(P.x, P.z, a.x, a.z) < 230; if ((a.nt -= dt) <= 0 && !a.zu) { const g = nah && a.t < 70 ? W.garde.fehlt(1) : null; if (g && !g.boot) this.heraus(g); else a.zu = 1; }
    /* zu Fuss kommt man nicht durch den Rumpf */ if (!a.fest && !P.car && P.y < a.y + 2 && W.iwehr.f?.land === a && W.iwehr.f.ph === 'da') { const S = Math.sin(a.yaw), C = Math.cos(a.yaw), dx = P.x - a.x, dz = P.z - a.z, x = C * dx - S * dz, z = S * dx + C * dz; if (Math.abs(x) < 3.9 && z > KANTE - 1 && z < 21) { const q = this.ort(a, x < 0 ? -3.9 : 3.9, z); P.x = q[0]; P.z = q[1]; } }
    for (const q of [...this.E]) {
      if (q.c && (q.c.gone || q.c.hp <= 0)) { if (!q.c.gone) { q.c.keep = 0; W.boom(q.c); q.c.mode = 'loose'; q.c.lt = 0; } this.E.splice(this.E.indexOf(q), 1); continue; }
      if (q.h) { const h = q.h; q.s += 2.5 * dt; const z = q.z - q.s, o = this.ort(a, q.x, z); h.x = o[0]; h.z = o[1]; h.y = a.y + rampe(z); h.yaw = a.yaw + PI; h.sv = h.speed = 2.5; h.anim = 'move'; h.show = true; const e = this.E.find(u => u.h && u.h.show); if (e && e !== q) h.ph = e.h.ph; if (z < RAUS + 2) { this.E.splice(this.E.indexOf(q), 1); W.garde.nimm({ garde: 's', h, x: h.x, y: h.y, z: h.z }); } continue; }
      const c = q.c, vorn = this.ort(a, 0, 0), g0 = VON - RAUS, L = g0 + 17 + Math.abs(q.x) * .75; let halt = 0; if (!P.dead) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = P.x - c.x, dz = P.z - c.z, v = s * dx + k * dz, w = Math.abs(k * dx - s * dz); if (v > 0 && v < c.L + 3.5 && w < c.W + 1) halt = 1; } void vorn;
      const rest = L - q.s; q.v = damp(q.v, halt || rest < .05 ? 0 : Math.min(q.lang, .5 + rest * 1.1), halt ? 9 : 2.4, dt); q.s = Math.min(L, q.s + q.v * dt); let x = 0, z = VON - q.s, yaw = PI; if (z < RAUS) { const t = clamp((q.s - g0) / (L - g0)), t2 = Math.min(1, t + .02), t1 = Math.max(0, t2 - .04), X = u => bz(0, 0, q.x, q.x, u), Z = u => bz(RAUS, RAUS - 8, RAUS - 5, REIHE, u); x = X(t); z = Z(t); yaw = Math.atan2(X(t2) - X(t1), Z(t2) - Z(t1)); }
      const o = this.ort(a, x, z), hv = rampe(z - 2.4), hh = rampe(z + 2.4); c.x = o[0]; c.z = o[1]; c.y = a.y + .05 + (hv + hh) / 2; c.pitch = Math.atan((hh - hv) / 4.8); c.roll = 0; c.yaw = Math.atan2(Math.sin(a.yaw + yaw), Math.cos(a.yaw + yaw)); c.vx = Math.sin(c.yaw) * q.v; c.vz = Math.cos(c.yaw) * q.v; c.vy = 0; if (z < -15 && z > -30 && q.v > 2 && R() < dt * 9) W.fx.smoke(c.x + (R() - .5) * 3, a.y + .3, c.z + (R() - .5) * 3, .9, .75); q.da = rest < .15;
    }
    if (a.zu && this.E.every(q => q.da)) { for (const q of this.E) { q.x = q.c.x; q.y = q.c.y - .05; q.z = q.c.z; q.c.vx = q.c.vz = 0; W.garde.nimm(q); } this.E = []; a.fertig = 1; this.a = null; if (a.n !== undefined) W.audio.radio(); }
  }
  leer() { const W = this.W; for (const q of this.E) q.c ? W.cars.remove(q.c) : W.humans.remove(q.h); this.E = []; if (this.a) this.a.fertig = 1; this.a = null; }
}
