// Schweres Geraet: Kampfpanzer (kaufbar, Turm folgt dem Blick, Kanone) und Kampfjets, die Hubschrauber und Flugzeuge des Spielers jagen.
import * as M from './world_map.js';
import { Car } from './vehicles.js';
import { clamp, damp, dist2, wrap } from './util.js';
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, box, tube } from './plane.js';
const R = Math.random, STURZ = { n: 'Kampfjet', dmg: 210, rak: 1, no: 1 }, DROHNE = { n: 'Drohne', dmg: 95, rak: 1, no: 1 }, GRANATE = { n: 'Panzerkanone', dmg: 190, v: 95, rak: 1, no: 1 }, SPRENG = { n: 'Panzergranate', dmg: 105, v: 88, rak: 1, no: 1 }, LENK = { n: 'Lenkrakete', dmg: 85, v: 82, rak: 1, no: 1 }, BORD = { n: 'Bordkanone', dmg: 60, car: 4, v: 320, no: 1, auto: 1 }, TIEF = { n: 'Bordkanone', dmg: 40, mann: 5, car: 5, v: 320, no: 1, auto: 1 }, KOAX = { n: 'Turm-MG', dmg: 20, mann: 5, car: 6, v: 240, no: 1, auto: 1 };
/** Turm auf die Weltrichtung a drehen, hoechstens v im Bogenmass je Sekunde */
const drehen = (c, a, v, dt) => { const q = wrap(a - (c.ty ?? c.yaw)); c.ty = wrap((c.ty ?? c.yaw) + clamp(q, -v * dt, v * dt)); return Math.abs(q); };
/** Rohrmuendung in der Welt */
function muendung(c) { const [tx, ty, tz] = c.g.turm, [h, l] = c.g.rohr, s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = c.ty ?? c.yaw; return [c.x + s * tz + q * tx + Math.sin(a) * l, c.y + ty + h - Math.sin(c.pitch) * l * Math.cos(a - c.yaw), c.z + q * tz - s * tx + Math.cos(a) * l]; }
function schuss(W, c, x, y, z, from, w) {
  const [ox, oy, oz] = muendung(c), d = Math.hypot(x - ox, y - oy, z - oz) || 1, v = w.v; if (w.rak) {
    W.act.shots.push({ x: ox, y: oy, z: oz, vx: (x - ox) / d * v, vy: (y - oy) / d * v, vz: (z - oz) / d * v, t: 3, k: 'geschoss', yaw: c.ty ?? c.yaw, dr: 0, from, w }); W.audio.boom(ox, oz); W.fx.burst(ox, oy, oz, 5, 2.2, .3); for (let i = 0; i < 6; i++) W.fx.smoke(ox, oy, oz, 1.3, .35); W.fx.flash(ox, oy, oz, 80, 0xffb469); c.rs = 1; if (c === W.player.car) W.shake(.45); const a = c.ty ?? c.yaw; c.vx -= Math.sin(a) * .5; c.vz -= Math.cos(a) * .5;
  } else { W.act.shots.push({ x: ox, y: oy, z: oz, vx: (x - ox) / d * v, vy: (y - oy) / d * v, vz: (z - oz) / d * v, t: .7, from, w, age: 0 }); W.audio.gun(ox, oz, w); W.fx.flash(ox, oy, oz, 30, 0xffc27a); }
}
/** Spieler im Panzer: Turm folgt dem Blick, Feuer schiesst die Kanone */
export function panzerSteuern(P, c, W, dt, feuer) {
  const k = W.cam.position, f = W.camDir; let x = k.x, y = k.y, z = k.z, t = 0; for (let i = 0; i < 70; i++) { const s = 1 + t * .02; t += s; x += f.x * s; y += f.y * s; z += f.z * s; if (t > 12 && (y < M.groundH(x, z, y + .5) || y < 0)) break; } // Punkt, auf den das Fadenkreuz zeigt
  const q = drehen(c, Math.atan2(x - c.x, z - c.z), 1.7, dt); P.pk = (P.pk || 0) - dt; if (!feuer || P.pk > 0 || c.hp <= 0 || q > .3) return; P.pk = 1.5; const a = c.ty, d = Math.max(9, dist2(x, z, c.x, c.z)), m = muendung(c); W.net.shoot([m[0] - Math.sin(a), m[1] - 1.5, m[2] - Math.cos(a), c.x + Math.sin(a) * d, y, c.z + Math.cos(a) * d, 10]); /* fuer die Mitspieler ein Geschoss wie aus dem Raketenwerfer */ schuss(W, c, c.x + Math.sin(a) * d, y, c.z + Math.cos(a) * d, 'player', GRANATE); if (M.inCity(c.x, c.z, 20) && !W.noShotCrime) W.act.crime(2, 5);
}
/** Panzer der Armee: haelt auf Abstand, richtet den Turm und feuert abwechselnd Kanone und Turm-MG */
export function panzerKI(H, u, d, sicht, T, dt) {
  const W = H.W, c = u.c, P = W.player, luft = P.car?.fly && P.y - c.y > 12, ziel = drehen(c, Math.atan2(T.x - c.x, T.z - c.z), .95, dt); if (d < 34 && sicht && !(P.car && P.car.v > 9) || d < 17) { c.thr = 0; c.brk = 1; c.steer = 0; } else u.ai.step(c, T.x, T.z, clamp((d - 12) * .7, 3, 17), dt, 20);
  u.k = (u.k ?? 2.5) - dt; u.m = (u.m ?? 1) - dt; if (!sicht || P.dead || W.time < H.free || W.raum?.an || ziel > .14 || d > 95) return; const v = d / SPRENG.v, px = P.x + P.vx * v, pz = P.z + P.vz * v;
  if (u.k <= 0 && !luft && d > 9) { u.k = 4.6 + R() * 1.6; const s = P.car ? 3.2 : 5.5; schuss(W, c, px + (R() - .5) * s, P.y + .6, pz + (R() - .5) * s, { car: c, cop: 1 }, SPRENG); }
  else if (u.m <= 0 && d < 70) { u.b = u.b > 0 ? u.b - 1 : 9; u.m = u.b > 0 ? .09 : 1.3 + R(); const s = 1.8 + d * .035; schuss(W, c, P.x + P.vx * .2 + (R() - .5) * s, P.y + 1 + (R() - .5), P.z + P.vz * .2 + (R() - .5) * s, { car: c, cop: 1 }, KOAX); }
}
/** Panzer oder Panzerwagen gegen ein beliebiges Ziel o = { x, y, z }: Kanone und Turm-MG; von: { car, cop } fuer das Militaer, { car, net, heer } fuer die eigene Armee */
export function panzerZiel(H, u, o, dt, von = { car: u.c, cop: 1 }) {
  const W = H.W, c = u.c, d = dist2(c.x, c.z, o.x, o.z), a = Math.atan2(o.x - c.x, o.z - c.z); u.k = (u.k ?? 2 + R() * 2) - dt; u.m = (u.m ?? 1) - dt; if (!c.g.turm) { if (u.m > 0) return; u.b = u.b > 0 ? u.b - 1 : 9; u.m = u.b > 0 ? .1 : 1.4 + R(); W.act.shoot({ x: c.x, y: c.y + 1.2, z: c.z, yaw: a }, o.x + (R() - .5) * 2, o.y + 1, o.z + (R() - .5) * 2, von, KOAX); return; } if (drehen(c, a, .95, dt) > .14) return;
  if (u.k <= 0 && d > 11) { u.k = 5 + R() * 2; schuss(W, c, o.x + (R() - .5) * 4, o.y + .6, o.z + (R() - .5) * 4, von, SPRENG); } else if (u.m <= 0 && d < 70) { u.b = u.b > 0 ? u.b - 1 : 9; u.m = u.b > 0 ? .09 : 1.4 + R(); const s = 1.6 + d * .03; schuss(W, c, o.x + (R() - .5) * s, o.y + 1 + (R() - .5), o.z + (R() - .5) * s, von, KOAX); }
}
const nb = []; function hoch(x, z) { let y = Math.max(0, M.groundH(x, z)); nb.length = 0; for (const b of M.near(x, z, 12, nb)) if (b.y1 > y && b.y1 < 400 && x > b.x0 - 12 && x < b.x1 + 12 && z > b.z0 - 12 && z < b.z1 + 12) y = b.y1; return y; }
/** Kampfdrohne: Rumpf mit Sprengkopf, vier Arme mit Rotoren */
function drohnenBild() {
  const D = [34, 37, 40, 130, 60, 0, 0], H = [70, 74, 78, 90, 120, 0, 0], O = [178, 44, 24, 110, 40, 0, 0], T = [[box(0, 0, 0, .2, .07, .3), D], [box(0, .08, -.04, .13, .04, .18), H], [new THREE.CylinderGeometry(.09, .09, .42, 14).rotateX(Math.PI / 2).translate(0, -.13, .04), O], [new THREE.ConeGeometry(.09, .16, 14).rotateX(Math.PI / 2).translate(0, -.13, .33), H], [new THREE.SphereGeometry(.055, 12, 8).translate(0, -.02, .32), [8, 9, 12, 20, 90, 0, 0]]];
  for (const x of [-1, 1]) for (const z of [-1, 1]) { T.push([tube([x * .14, .02, z * .2], [x * .5, .07, z * .5], .028), D], [new THREE.CylinderGeometry(.05, .06, .11, 12).translate(x * .5, .09, z * .5), H], [new THREE.CylinderGeometry(.27, .27, .008, 24).translate(x * .5, .16, z * .5), [52, 55, 58, 120, 40, 0, 0]], [tube([x * .16, -.05, z * .16], [x * .2, -.3, z * .2], .014), D]); } return bake(T);
}
/** Kampfjets: kommen ab drei Sternen, sobald der Spieler selbst fliegt; ab fuenf Sternen zu zweit. Schickt sie die Einsatzleitung, greifen sie auch am Boden im Tiefflug an. */
export class Jaeger {
  constructor(W) { this.W = W; this.L = []; this.t = 3; /* Drohnen */ this.dr = []; this.dt = 4; this.kz = 9; }
  /** Drohnen bei sechs Sternen: schwirren von allen Seiten heran, stuerzen sich auf die Figur und sprengen sich; man kann sie abschiessen */
  drohnen(dt, an) {
    const W = this.W, P = W.player, H = W.act; this.dt -= dt; if (an && this.dt <= 0 && this.dr.length < (W.q.small ? 4 : 6)) { this.dt = 1.6 + R() * 1.4; A.geo.drohne ||= drohnenBild(); const a = R() * 6.283, d = 85 + R() * 30, x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; this.dr.push({ x, z, y: Math.max(hoch(x, z) + 14, P.y + 24), vx: 0, vy: 0, vz: 0, yaw: a + Math.PI, hp: 20, fly: 1, H: .4, p: R() * 6, t: 0, b: 0 }); if (W.time > (this.dw || 0)) { this.dw = W.time + 14; W.hud.toast('Kampfdrohnen! Schieß sie ab oder lauf!', 3); W.audio.alert(); } }
    for (const o of [...this.dr]) {
      o.t += dt; const dx = P.x - o.x, dz = P.z - o.z, dy = P.y + (P.car ? .8 : 1.1) - o.y, l = Math.hypot(dx, dz), d = Math.hypot(l, dy) || 1, sturz = l < 26 && ((o.sz = (o.sz || 0) - dt) > 0 || M.ray(o.x, o.y, o.z, dx / d, dy / d, dz / d, d) >= d - 1.5 && (o.sz = .5)), v = sturz ? 21 + (P.car ? Math.min(P.car.v, 30) * .7 : 0) : 17 + (P.car ? Math.min(P.car.v, 45) * .85 : 0), ty = sturz ? dy : Math.max(P.y + 13, hoch(o.x + o.vx * .5, o.z + o.vz * .5) + 5, hoch(o.x + o.vx * 1.1, o.z + o.vz * 1.1) + 5) + Math.sin(o.t * 1.4 + o.p) * 2 - o.y, k = Math.min(1, dt * (sturz ? 3.2 : 2)), n = sturz ? d : l || 1;
      o.vx += (dx / n * v + Math.cos(o.t * 2.2 + o.p) * 2.5 - o.vx) * k; o.vz += (dz / n * v + Math.sin(o.t * 1.9 + o.p) * 2.5 - o.vz) * k; o.vy += ((sturz ? dy / d * v : clamp(ty * 1.8, -10, 18)) - o.vy) * k; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.yaw = Math.atan2(o.vx, o.vz);
      for (const s of H.shots) if (s.from === 'player') { const x = o.x - s.x + s.vx * dt, y = o.y - s.y + s.vy * dt, z = o.z - s.z + s.vz * dt, q = clamp((x * s.vx + y * s.vy + z * s.vz) * dt / ((s.vx ** 2 + s.vy ** 2 + s.vz ** 2) * dt * dt || 1), 0, 1); if (Math.hypot(x - s.vx * dt * q, y - s.vy * dt * q, z - s.vz * dt * q) < .95) { o.hp -= s.w?.dmg || 30; s.t = 0; W.hud.mark?.(o.hp <= 0); } }
      if ((o.b -= dt) < 0 && d < 45) { o.b = .16; W.audio.noise(.17, 420 + (45 - d) * 14, 'bandpass', .16 * (1 - d / 50), .5); }
      const wand = o.y < M.groundH(o.x, o.z, o.y + 1) + .1 || M.pushOut({ x: o.x, z: o.z }, .2, o.y - .1, o.y + .1), treffer = an && d < 1.7 && W.time > H.free && !W.raum?.an; if (wand && !an) this.dr.splice(this.dr.indexOf(o), 1); /* abgezogen: ohne Knall weg */ else if (treffer || wand || o.hp <= 0) { this.dr.splice(this.dr.indexOf(o), 1); W.explo(o.x, o.y, o.z, { cop: 1 }, DROHNE); } else if (!an && (o.t += dt) > 0 && l > 60 || d > 260 || o.t > 45) this.dr.splice(this.dr.indexOf(o), 1);
      if (!an) { o.vy += 14 * dt; o.y += 10 * dt; if (o.y > P.y + 70) { const i = this.dr.indexOf(o); if (i >= 0) this.dr.splice(i, 1); } }
    }
  }
  neu() {
    const W = this.W, P = W.player, a = W.camYaw + Math.PI + (R() - .5) * (W.act.jagd ? 6.2 : P.car?.beute ? 4 : 1.2), T = W.act.hetze?.ab?.() /* startet vom Flugzeugtraeger */, x = T ? T.x : P.x + Math.sin(a) * 380, z = T ? T.z : P.z + Math.cos(a) * 380, c = W.cars.add(new Car('jet', x, z, T ? T.yaw : wrap(a + Math.PI), W.act.hetze?.insel ? [.078, .004, .007] : [.06, .068, .06], T ? T.y : Math.max(hoch(x, z) + 60, P.y + 45)));
    c.mode = 'net'; c.fly = true; c.keep = c.lights = c.nachbrenner = 1; c.thr = 1; const u = { c, w: 0, rk: P.car?.beute ? 1.5 : 4, cd: 0, bu: 0, pitch: 0, s: this.L.length % 2 ? 1 : -1, ho: this.L.length % 4 * 7 }; c.cop = u; u.men = []; this.L.push(u); if (this.L.length === 1) W.hud.toast('Kampfjets! Sie haben dich im Visier.', 4); if (!W.act.jagd || this.L.length === 1) W.audio.alert(); return u;
  }
  weg(u) { this.L.splice(this.L.indexOf(u), 1); u.c.cop = null; if (!u.c.gone) this.W.cars.remove(u.c); }
  alle() { for (const u of [...this.L]) this.weg(u); this.dr = []; }
  update(dt, level) {
    const W = this.W, P = W.player, H = W.act, k = P.car, luft = k?.plane && k.fly && k.hp > 0 && !P.dead, dieb = luft && k.beute, /* sechs Jets auf jedes gestohlene Flugzeug */ sechs = level > 5 && !P.dead && !W.mis.cur && !W.raum?.an, n = W.jobs?.mil.jaeger && luft ? W.jobs.mil.jaeger : level > 2 && !P.dead && !W.tarn ? H.jagd ? Math.max(H.jagd.j, dieb ? 6 : 0) : dieb ? 6 : luft ? level > 4 ? 2 : 1 : 0 : 0; let sieht = false; this.t -= dt; this.drohnen(dt, sechs && !W.versteck?.an && H.lost < 4); /* wer versteckt ist oder abgehaengt hat, den finden auch Drohnen nicht */ if (sechs && (this.kz -= dt) < 0 && W.time > H.free) { /* einer der Jets stuerzt sich auf die Figur */ const b = this.L.filter(u => !u.fort && !u.sturz && u.c.hp > 0).map(u => [Math.hypot(u.c.x - P.x, u.c.z - P.z), u]).filter(q => q[0] > 170 && q[0] < 520).sort((a, b) => a[0] - b[0])[0]; if (b) { this.kz = 6 + R() * 5; b[1].sturz = 1; b[1].w = 0; W.hud.toast('Ein Jet stürzt sich auf dich! Weg da!', 2.5); W.audio.alert(); } } if (!n && !this.L.length) { this.t = Math.max(this.t, 3); return false; } if (n && this.L.filter(u => !u.fort && u.c.hp > 0).length < n && this.t <= 0) { this.t = H.jagd ? .8 : dieb ? 1.2 : 7; this.neu(); }
    for (const u of [...this.L]) {
      const c = u.c; if (c.gone) { this.weg(u); continue; } const dx = P.x - c.x, dz = P.z - c.z, dy = P.y - c.y, d = Math.hypot(dx, dz, dy), g = hoch(c.x + c.vx * .9, c.z + c.vz * .9);
      if (c.hp <= 0) { c.nachbrenner = 0; c.roll += dt * 3.2; u.pitch = damp(u.pitch, .7, 1.2, dt); if (R() < dt * 26) W.fx.smoke(c.x, c.y + 1.5, c.z, 2.2, .1); if (c.y < Math.max(0, M.groundH(c.x, c.z, c.y + 1)) + 1) { W.boom(c); this.weg(u); this.t = 14; continue; } }
      u.fort = !n; if (u.sturz && (u.fort || W.versteck?.an)) { u.sturz = 0; u.w = 0; } if (u.fort && d > 700 || d > 1500) { this.weg(u); continue; }
      if (u.sturz && c.hp > 0) { /* Sturzangriff: zielt auf die Figur und zerschellt; kurz vorher kann er kaum noch nachlenken, zur Seite springen hilft */
        const t = Math.min(1.6, d / 105), wx = P.x + P.vx * t - c.x, wz = P.z + P.vz * t - c.z, l = Math.hypot(wx, wz), q = wrap(Math.atan2(wx, wz) - c.yaw), m = l < 45 ? .25 : 1.5, vs = 105 + (luft ? Math.min(60, k.fv || 0) : 0); u.yr = damp(u.yr || 0, clamp(q * 3, -m, m), 6, dt); c.yaw = wrap(c.yaw + u.yr * dt); c.roll = damp(c.roll, -u.yr * .9, 4, dt); const boden = hoch(c.x + Math.sin(c.yaw) * 45, c.z + Math.cos(c.yaw) * 45); u.pitch = damp(u.pitch, l > 60 && boden > c.y - 6 && boden > P.y + 6 ? -.35 : Math.atan2(c.y - P.y - 1, Math.max(8, l)), 5, dt); c.pitch = u.pitch;
        const cp = Math.cos(c.pitch); c.vx = Math.sin(c.yaw) * cp * vs; c.vz = Math.cos(c.yaw) * cp * vs; c.vy = -Math.sin(c.pitch) * vs; c.fv = vs; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        if (Math.hypot(P.x - c.x, P.y - c.y, P.z - c.z) < 6 || c.y < Math.max(0, M.groundH(c.x, c.z, c.y + 2)) + 1.2 || M.pushOut({ x: c.x, z: c.z }, 1.5, c.y, c.y + 1)) { const x = c.x, y = c.y, z = c.z; this.weg(u); W.explo(x, Math.max(y, .5), z, { cop: 1 }, STURZ); W.fx.burst(x, y + 2, z, 12, 6, 1.6); W.fx.burst(x, y + 1, z, 10, 4, 1.4); this.t = 2; } else if ((u.st = (u.st || 0) + dt) > 12) u.sturz = u.st = 0; continue;
      }
      const v = c.hp > 0 ? 84 + (k?.jet ? clamp(k.fv - 84, 0, 60) : 0) + (dieb && d > 130 && !(u.w > 0) ? 45 : 0) : 70, tv = clamp(d / 300, 0, 1.1); let ty = luft ? P.y + 2 : P.y + 30 + u.ho, wa = Math.atan2(dx + P.vx * tv, dz + P.vz * tv);
      if (u.w > 0) { u.w -= dt; wa = u.wa; ty = P.y + 42 + u.ho; } else if (d < 75) { u.w = 3.2 + R(); u.wa = wrap(c.yaw + u.s * (.35 + R() * .4)); u.s = -u.s; } if (u.fort) { wa = Math.atan2(-dx, -dz); ty = c.y + 40; } ty = Math.max(ty, g + 26);
      const q = wrap(wa - c.yaw), yr = clamp(q * 1.6, -.95, .95); if (c.hp > 0) { u.yr = damp(u.yr || 0, yr, 3, dt); c.yaw = wrap(c.yaw + u.yr * dt); c.roll = damp(c.roll, -u.yr * 1.35, 4, dt); u.pitch = damp(u.pitch, -clamp(Math.atan2(ty - c.y, Math.max(40, Math.hypot(dx, dz) * .6)), -.6, .8), 2.4, dt); }
      c.pitch = u.pitch; const cp = Math.cos(c.pitch); c.vx = Math.sin(c.yaw) * cp * v; c.vz = Math.cos(c.yaw) * cp * v; c.vy = -Math.sin(c.pitch) * v; c.fv = v; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; if (c.hp > 0) c.y = Math.max(c.y, hoch(c.x, c.z) + 9); if (c.hp <= 0 || u.fort) continue;
      if (luft && d < 420) sieht = true; u.rk -= dt; u.cd -= dt; const vor = u.w <= 0 && Math.abs(q) < .2 && W.time > H.free && !W.raum?.an; if (!vor) { u.bu = 0; continue; }
      if (!luft) { // Tiefflug auf ein Ziel am Boden: kurze Salven und ab und zu eine ungelenkte Rakete daneben
        const X = P.x + P.vx * d / 320, Z = P.z + P.vz * d / 320, los = (w, s, y, rest) => { const x = X + (R() - .5) * s - c.x, h = P.y + y - c.y, z = Z + (R() - .5) * s - c.z, e = Math.hypot(x, h, z); H.shots.push({ x: c.x, y: c.y - .4, z: c.z, vx: x / e * w.v, vy: h / e * w.v, vz: z / e * w.v, from: { car: c, cop: 1 }, w, ...rest }); };
        if (u.rk <= 0 && d > 110 && d < 300) { u.rk = 13 + R() * 8; los(LENK, 17, .3, { t: 6, k: 'geschoss', yaw: c.yaw, dr: 0 }); W.audio.rakete(c.x, c.z); if (W.time > (this.warn || 0)) { this.warn = W.time + 8; W.hud.toast('Die Jets feuern Raketen! Weg da!', 2.5); W.audio.alert(); } }
        else if (d < 230 && u.cd <= 0) { u.cd = .11; los(TIEF, 2 + d * .02, .9, { t: 1, age: 0 }); W.audio.gun(c.x, c.z, BORD); W.fx.flash(c.x, c.y, c.z, 20, 0xffc27a); } continue;
      }
      if (u.rk <= 0 && d > 130 && d < 360) { u.rk = dieb ? 4 + R() * 2 : 8 + R() * 3; const e = Math.hypot(dx, dy, dz), rv = dieb ? Math.max(LENK.v, k.fv + 55) : LENK.v; H.shots.push({ x: c.x, y: c.y + .9, z: c.z, vx: dx / e * rv * 1.2, vy: dy / e * rv, vz: dz / e * rv * 1.2, t: 6, k: 'geschoss', yaw: c.yaw, dr: 0, from: { car: c, cop: 1 }, w: LENK, sucht: 1 }); W.audio.rakete(c.x, c.z); W.hud.toast('Rakete im Anflug! Flieg eine enge Kurve!', 2.5); W.audio.alert(); }
      else if (d < 260 && u.cd <= 0) { u.cd = .075; const t = d / BORD.v, s = (2.5 + d * .022) * (dieb ? .7 : 1), X = P.x + P.vx * t + (R() - .5) * s - c.x, Y = P.y + .9 + (P.car.vy || 0) * t + (R() - .5) * s * .6 - c.y - 1, Z = P.z + P.vz * t + (R() - .5) * s - c.z, e = Math.hypot(X, Y, Z); H.shots.push({ x: c.x, y: c.y + 1, z: c.z, vx: X / e * BORD.v, vy: Y / e * BORD.v, vz: Z / e * BORD.v, t: 1, from: { car: c, cop: 1 }, w: BORD, age: 0 }); W.audio.gun(c.x, c.z, BORD); W.fx.flash(c.x, c.y, c.z, 20, 0xffc27a); }
    }
    // Lenkraketen drehen nur langsam nach, eine enge Kurve schuettelt sie ab
    for (const s of H.shots) if (s.sucht && P.car && !W.tarn) { const v = Math.hypot(s.vx, s.vy, s.vz), x = P.x - s.x, y = P.y + .8 - s.y, z = P.z - s.z, d = Math.hypot(x, y, z) || 1, m = Math.min(1, dt * .95 / Math.max(.02, Math.acos(clamp((s.vx * x + s.vy * y + s.vz * z) / v / d, -1, 1)))); s.vx += (x / d * v - s.vx) * m; s.vy += (y / d * v - s.vy) * m; s.vz += (z / d * v - s.vz) * m; const l = v / Math.hypot(s.vx, s.vy, s.vz); s.vx *= l; s.vy *= l; s.vz *= l; s.yaw = Math.atan2(s.vx, s.vz); if (s.sucht > .9 && d > 40 && (s.vx * x + s.vz * z) < 0) s.sucht = 0; }
    return sieht;
  }
}
