// Auf Isla Fortaleza fuehrt keine Strasse: Inselwacht und Militaer kommen mit Landungsbooten an den Strand oder seilen sich aus Hubschraubern ab. Wer Boot oder Hubschrauber vorher zerstoert, bekommt es mit niemandem zu tun.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { bake, box, tube } from './plane.js';
import { Car, fest } from './vehicles.js';
import { Human } from './humans.js';
import { TRUPP, kleiden } from './fahndung.js';
import { INSEL, zumUfer } from './festung.js';
import { Invasion } from './invasion.js';
import { schwimmen } from './wellen.js';
import { clamp, dist2, dampA, wrap } from './util.js';
const R = Math.random, PI = Math.PI, X = INSEL.x, Z = INSEL.z, Y = INSEL.y, BL = 6.6, SEIL = 12;
const F = (c, r, m = 0, e = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, e, t], LACK = F(0xffffff, 120, 30, 0, 1), UNTEN = F(0x2a2d2e, 150), GRAU = F(0x7d858b, 120, 40), DUNKEL = F(0x1b1d20, 130, 40), GLAS = F(0x101a20, 20, 60), DECK = F(0x3a3e3c, 215), ROT = F(0xff281e, 60, 10, 3);
/** Landungsboot: flacher Kasten mit Bordwaenden, Steuerstand hinten; die Bugklappe ist ein eigenes Netz */
function boot() {
  const T = [], add = (g, m) => T.push([g, m]); add(box(0, -.28, -.2, 1.9, .38, 6.1), UNTEN); add(box(0, .2, -.2, 1.98, .12, 6.2), LACK); add(box(0, -.02, 6.05, 1.88, .2, .55, -.42), UNTEN); add(box(0, .335, -.1, 1.84, .02, 6), DECK);
  for (const s of [1, -1]) { add(box(s * 1.93, .98, -.2, .09, .68, 6.2), LACK); add(box(s * 1.93, 1.68, -.2, .15, .05, 6.24), GRAU); for (let i = 0; i < 6; i++) add(box(s * 2.04, .95, -5.2 + i * 2.1, .04, .66, .07), LACK); for (const z of [-3.6, -.4, 2.8]) add(new THREE.TorusGeometry(.32, .13, 8, 16).rotateY(PI / 2).translate(s * 2.14, .72, z), DUNKEL); add(box(s * 1.93, 1.1, 5.9, .13, .85, .16), GRAU); }
  add(box(0, .98, -6.32, 1.98, .68, .1), LACK); add(box(0, 1.45, -5.35, 1.05, 1.15, .8), LACK); add(box(0, 2.66, -5.35, 1.2, .06, .95), GRAU); add(box(0, 2.1, -4.54, .92, .3, .02), GLAS); for (const s of [1, -1]) add(box(s * 1.06, 2.1, -5.35, .02, .28, .6), GLAS); add(tube([0, 2.7, -5.7], [0, 4.1, -5.7], .045), GRAU); add(box(0, 3.7, -5.7, .5, .04, .04), GRAU); add(box(0, 4.15, -5.7, .07, .07, .07), ROT); for (const s of [1, -1]) add(box(s * .8, .3, -6.65, .26, .42, .3), DUNKEL);
  return bake(T);
}
export function landungsModell() { A.geo.landungsboot = A.geo.landungsboot_lo = boot(); A.meta.landungsboot = { L: 6.6, W: 2.05, H: 3, seat: null, sitz: [0, .4, -4] }; }
// ---- Wege zu Fuss: die Mauer hat nur zwei Tore, und innen stehen Villen, Tempel, Brunnen, Bunker und Hallen im Weg. Punkte in Metern zur Inselmitte
const MAUER = [-198, -158, 198, 158], BAU = [[-166, -34, -90, 25, -128, 28], [-47, -38, 39, 30, -4, 33], [-78, 80, -54, 104, 0, 0], [35, 76, 60, 108, 32.5, 92], [-77, -121, -55, -100, -66, -97], [104, -20, 144, 20, 0, 0], /* Hecken der Villengaerten */ [-166.6, -68, -164.4, -32], [-91.6, -68, -89.4, -32], [-45.7, -76, -43.5, -36], [35.5, -76, 37.7, -36]]; /* x0, z0, x1, z1, Eingang */
/** aussen: vier Ecken, Westtor, Suedtor, zweite Mole; innen: beide Tore, dann Eingaenge, Ecken und Kreuzungen */
const AUS = 7, KN = [[-216, -176], [216, -176], [216, 176], [-216, 176], [-214, 36], [-66, 173], [70, 176], [-179, 36], [-66, 139], ...BAU.filter(b => b[4]).map(b => [b[4], b[5]]), ...BAU.flatMap(([a, b, c, d]) => [[a - 4, b - 4], [c + 4, b - 4], [c + 4, d + 4], [a - 4, d + 4]]), [-66, 36], [-66, 66], [-66, -20], [-66, -76], [-176, 0], [62, 36], [62, -76], [0, 130]];
const rein = (u, v) => Math.abs(u) < 194 && Math.abs(v) < 154, TOR = [(u, v) => Math.abs(v - 36) < 8 && u > -217 && u < -177, (u, v) => Math.abs(u + 66) < 9 && v > 137 && v < 176], im = p => BAU.findIndex(b => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]);
/** schneidet die Strecke das Rechteck? */
function quer(a, b, r) { let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]]; for (let i = 0; i < 2; i++) { if (Math.abs(d[i]) < 1e-6) { if (a[i] <= r[i] || a[i] >= r[i + 2]) return false; continue; } let p = (r[i] - a[i]) / d[i], q = (r[i + 2] - a[i]) / d[i]; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 >= t1) return false; } return true; }
const frei = (a, b) => !BAU.some(r => quer(a, b, r)), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** kommt man von p geradeaus zum Knoten i? */
const sieht = (p, i) => { const q = KN[i], b = rein(p[0], p[1]); if (i < AUS) return i === 4 && TOR[0](p[0], p[1]) || i === 5 && TOR[1](p[0], p[1]) || !b && !quer(p, q, MAUER); if (i < AUS + 2 && TOR[i - AUS](p[0], p[1])) return true; if (!b) return false; const k = im(p); return k < 0 || !BAU[k][4] ? k >= 0 || frei(p, q) : q[0] === BAU[k][4] && q[1] === BAU[k][5]; };
const NK = KN.length, NETZ = KN.map((a, i) => KN.map((b, j) => i === j ? 0 : i === 4 && j === 7 || i === 7 && j === 4 || i === 5 && j === 8 || i === 8 && j === 5 ? len(a, b) : i < AUS !== j < AUS ? 1e9 : i < AUS ? quer(a, b, MAUER) ? 1e9 : len(a, b) : frei(a, b) ? len(a, b) : 1e9)), VON = NETZ.map((z, i) => z.map((_, j) => j)); for (let k = 0; k < NK; k++) for (let i = 0; i < NK; i++) for (let j = 0; j < NK; j++) if (NETZ[i][k] + NETZ[k][j] < NETZ[i][j] - 1e-6) { NETZ[i][j] = NETZ[i][k] + NETZ[k][j]; VON[i][j] = VON[i][k]; }
/** naechster Punkt auf dem Weg von h nach q und die Laenge des Wegs; das Ergebnis gilt kurz weiter */
export function inselweg(h, q) {
  const a = [h.x - X, h.z - Z], b = [q.x - X, q.z - Z], ia = rein(...a), ib = rein(...b); { /* am Rand eines Grundstuecks: zaehlt noch als davor */ const r = BAU[im(a)]; if (r && im(a) !== im(b)) { const D = [a[0] - r[0], a[1] - r[1], r[2] - a[0], r[3] - a[1]], m = Math.min(...D), k = D.indexOf(m); if (m < 7) a[k % 2] += (k < 2 ? -1 : 1) * (m + .5); } } const ka = im(a), gerade = l => ({ x: q.x, z: q.z, l }); if (ia === ib && (ia ? ka >= 0 && ka === im(b) || frei(a, b) : !quer(a, b, MAUER))) return gerade(len(a, b));
  const C = h.wegC, t = performance.now(); if (C && t - C.t < 350 && len(a, C.p) > 2.5) return { x: X + C.p[0], z: Z + C.p[1], l: C.l }; let w = 1e9, n = -1; const S = []; for (let j = 0; j < NK; j++) if (sieht(b, j)) S.push(j);
  for (let i = 0; i < NK; i++) { const e = len(a, KN[i]); if (e >= w || !sieht(a, i)) continue; for (const j of S) { const l = e + NETZ[i][j] + len(KN[j], b); if (l < w - .01) { w = l; n = e < 3.5 ? i === j ? -1 : VON[i][j] : i; } } } if (n < 0) return gerade(w); h.wegC = { t, p: KN[n], l: w }; return { x: X + KN[n][0], z: Z + KN[n][1], l: w };
}
/** Strandabschnitte ohne Felsen: Punkt an der Mauer und Richtung zum Meer */
const STRAND = [-50, -40, -30, -20, -10, 2, 12, 22].map(u => [X + u, Z + 166, 0, 1]);
export class Landung {
  constructor(W) { this.W = W; this.B = []; this.H = []; this.bt = 1; this.ht = 8; this.seit = 0; this.gelandet = 0; this.k = null; this.welle = 0; this.kt = 3; this.fl = 0; this.inv = new Invasion(W, this); }
  netze() { const W = this.W, m = new THREE.MeshStandardMaterial({ color: 0x4d5148, roughness: .75, metalness: .3 }), s = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .9 }), g = new THREE.BoxGeometry(3.66, .1, 2.5).translate(0, 0, 1.25), c = new THREE.CylinderGeometry(.028, .028, 1, 6).translate(0, -.5, 0), neu = (g, m) => { const o = new THREE.Mesh(g, m); o.visible = false; o.castShadow = true; W.e.scene.add(o); return o; }; this.k = { r: Array.from({ length: 9 }, () => neu(g, m)), s: Array.from({ length: 8 }, () => neu(c, s)) }; }
  /** Einheiten unterwegs, fuer die Zielsuche der eigenen Leute */
  get wagen() { return [...this.B, ...this.H].map(u => u.c).concat(this.inv.wagen).filter(c => c.hp > 0 && !c.gone); }
  /** die erste Welle ist noch unterwegs: so lange laeuft die Zeit zum Abhaengen nicht */
  get wartet() { return !this.gelandet && this.seit < 45 && this.B.length + this.H.length > 0; }
  weg(u) { const W = this.W; this.inv.ohne(u); for (const n of u.L) if (n.an) W.act.removeNpc(n); if (u.pilot) W.humans.remove(u.pilot); u.pilot = null; u.c.cop = null; if (!u.c.gone && u.c !== W.player.car) W.cars.remove(u.c); for (const A of [this.B, this.H]) { const i = A.indexOf(u); if (i >= 0) A.splice(i, 1); } }
  alle() { for (const u of [...this.B, ...this.H]) this.weg(u); this.inv.aus(1); this.zeig(); this.seit = this.gelandet = 0; this.bt = 1; this.ht = 8; this.melB = this.melH = 0; this.welle = 0; this.kt = 3; this.flott(0); if (this.W.beschuss) this.W.beschuss.leer(); }
  /** Leute fuer Boot oder Hubschrauber; an: noch an Bord, die Lage setzt der Trupp */
  leute(art, n, x, y, z, yaw) { const H = this.W.act, t = TRUPP[art]; return Array.from({ length: n }, (_, i) => { const q = H.npc(t.stoff ? 'm' + (2 + i % 3) : 'guard', x, z, yaw, { col: t.stoff ? null : 'watch', cop: 1, armed: 1, t, hp: t.hp, wa: t.wa[i % t.wa.length], weit: t.weit, y, keep: 1 }); kleiden(q, t); q.an = 1; q.land = 1; q.h.y = y; q.onDown = () => this.inv.verlust(1); return q; }); }
  /** Fuss am Boden: ab jetzt fuehrt ihn die normale Fahndung */
  los(u, n) { const H = this.W.act; n.an = 0; n.keep = 0; n.ai = 'cop'; n.cd = .6 + R(); n.h.tilt = n.h.tiltT = n.h.roll = 0; n.h.off = 0; n.h.anim = 'idle'; if (!u.trupp) u.trupp = { art: u.art, t: n.t, men: [], insel: 1 }; u.trupp.men.push(n); if (!H.rest.includes(u.trupp)) H.rest.push(u.trupp); this.gelandet = 1; }
  // ---- Landungsboot
  platz() {
    const W = this.W, P = W.player, L = STRAND.map((s, i) => [s, i, inselweg({ x: s[0], z: s[1] }, P).l + R() * 50]).filter(q => !this.B.some(u => u.i === q[1] || Math.abs(u.i - q[1]) === 1 && this.W.act.level < 4 && u.st !== 'weg')).sort((a, b) => a[2] - b[2]);
    for (const [[x, z, a, b], i] of L) { let t = 0; while (t < 90 && M.terrainH(x + a * t, z + b * t) > -.5) t += .5; const m = t + BL - .6; let ok = t < 90; for (let k = m; ok && k < m + 215; k += 8) { const px = x + a * k, pz = z + b * k; if (Math.abs(px) > 1600 || Math.abs(pz) > 1600 || k > m + 12 && M.terrainH(px, pz) > -.6 || M.pushOut({ x: px, z: pz }, 2.6, .2, 2) || W.cars.list.some(c => c.boat && c.v < 6 && dist2(c.x, c.z, px, pz) < c.W + 6 + (c.L > 14 ? 5 : 0) + (k < m + 20 ? c.L * .6 : 0))) ok = false; } if (ok) return { i, a, b, x: x + a * m, z: z + b * m }; } return null;
  }
  neuBoot(l, frei) {
    const W = this.W, o = this.platz(); if (!o) return; const art = l > 4 ? 'militaer' : l > 3 ? 'sek' : 'polizei', yaw = Math.atan2(-o.a, -o.b), x = o.x + o.a * 210, z = o.z + o.b * 210, c = W.cars.add(new Car('landungsboot', x, z, yaw, art === 'polizei' ? [.05, .085, .15] : art === 'sek' ? [.05, .055, .06] : [.12, .135, .085], 0)); c.mode = 'net'; c.keep = c.lights = c.flotte = 1; c.klau = 0;
    if (l > 3) c.panz = .6; const n = Math.min(frei, l < 2 ? 3 : l < 4 ? 4 : this.W.q.small ? 5 : l < 6 ? 8 : 10), pz = l > 3 && this.inv.T.length + this.B.filter(q => q.pz).length < (W.q.small ? 1 : l - 2) && (this.pn = (this.pn || 0) + 1) % 3 === 1, u = { c, ...o, art, st: 'an', t: 0, v: 14, kl: 0, L: this.leute(art, pz ? 2 : n, x, .4, z, yaw), men: [] }; c.cop = u; if (pz) this.inv.laden(u); u.L.forEach((q, i) => { q.sx = i % 2 ? -.85 : .85; q.sz = pz ? -4.1 : 3.6 - (i >> 1) * 1.5; if (pz) q.sx *= 1.9; }); this.B.push(u); if (!this.melB) { this.melB = 1; W.audio.radio(); W.hud.toast(art === 'polizei' ? 'Die Inselwacht kommt mit dem Landungsboot! Versenk es, bevor es den Strand erreicht.' : 'Invasion! Eine Flotte von Landungsbooten nimmt Kurs auf Isla Fortaleza!', 5); }
  }
  boot(u, dt) {
    const W = this.W, c = u.c, H = W.act; if (c.gone) return this.weg(u); u.t += dt;
    if (c.hp <= 0) { if (!u.tot) { u.tot = 1; u.t = 0; this.inv.verlust(4 + u.L.length + (u.pz ? 6 : 0)); this.inv.ohne(u); for (const n of u.L) if (n.an) W.act.removeNpc(n); u.L = []; c.mode = 'ki'; c.thr = 0; c.lights = 0; if (!c.boom) { c.boom = 1; W.boom(c); } W.hud.toast('Landungsboot versenkt!', 3); W.audio.good(); } else if (u.t > 22) this.weg(u); return; }
    const d = (c.x - u.x) * u.a + (c.z - u.z) * u.b; if (!H.level && u.st !== 'weg') { u.st = 'weg'; u.t = 0; for (const n of u.L) if (n.an) W.act.removeNpc(n); u.L = []; }
    if (u.st === 'an') { u.v = clamp(d * .4, 1.6, 15); if (d < .3) { u.st = 'auf'; u.t = 0; u.v = 0; W.audio.thud(.5); W.fx.splash(c.x - u.a * BL, c.z - u.b * BL, 26, 1.6); } }
    else if (u.st === 'auf') { u.v = 0; u.kl = Math.min(1, u.kl + dt * 1.1); if (u.kl >= 1 && !u.pz) { const L = u.L.filter(n => n.an && n.hp > 0); L.forEach((n, i) => { if (u.t > 1 + i * .5) { n.sz += dt * 4.2; n.sx *= 1 - dt * .3; n.lauf = 1; if (n.sz > 8.4) this.los(u, n); } }); if (!L.length && u.t > 3) { u.st = 'weg'; u.t = 0; } } }
    else { u.kl = Math.max(0, u.kl - dt * .8); u.v = -Math.min(12, u.t * 2.5); if (d > 34) c.yaw = dampA(c.yaw, Math.atan2(u.a, u.b), .9, dt); if (d > 235 || !H.level && dist2(c.x, c.z, W.player.x, W.player.z) > 250) return this.weg(u); }
    c.vx = -u.a * u.v; c.vz = -u.b * u.v; c.x += c.vx * dt; c.z += c.vz * dt; schwimmen(c, dt, .1, u.st === 'an' ? -.03 * clamp(u.v / 14) : 0, 0, W); const g = M.terrainH(c.x - u.a * BL * .8, c.z - u.b * BL * .8) + .5; if (c.y < g && d < 6) c.y = g;
    if (u.pz && !this.inv.stell(u, dt)) u.t = 0;
    for (const n of u.L) if (n.an && n.hp > 0) { const h = n.h; fest(c, h, n.sx, .38, Math.min(n.sz, 8.4)); if (n.sz > 6.4) h.y -= (n.sz - 6.4) * .3; h.anim = n.lauf ? 'move' : 'idle'; h.speed = h.sv = n.lauf ? 4.2 : 0; h.aim = 0; n.go = null; } else if (n.an) { n.an = 0; n.keep = 0; }
  }
  // ---- Abseilen
  stelle() { const P = this.W.player; for (let k = 0; k < 60; k++) { const a = R() * 6.283, r = 15 + R() * (14 + k * .8), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, y = M.groundH(x, z, 60); if (zumUfer(x, z) > -6 || y > Y + 1 || M.pushOut({ x, z }, 3.4, y + .3, y + 17) || this.H.some(u => dist2(u.x, u.z, x, z) < 17)) continue; return { x, z, y }; } return null; }
  neuHeli(l, frei) {
    const W = this.W, P = W.player, o = this.stelle(); if (!o) return; const art = l > 4 ? 'militaer' : 'sek', a = Math.atan2(P.x - X, P.z - Z) + (R() - .5) * 2, x = clamp(o.x + Math.sin(a) * 260, -1600, 1600), z = clamp(o.z + Math.cos(a) * 260, -1600, 1600), yaw = Math.atan2(o.x - x, o.z - z), c = W.cars.add(new Car(A.geo.kondor ? 'kondor' : 'heli', x, z, yaw, art === 'militaer' ? [.06, .072, .035] : [.03, .034, .045], Y + 46)); c.mode = 'net'; c.fly = true; c.rot = 1; c.thr = 1; c.lights = 1; c.klau = 0;
    const u = { c, ...o, art, st: 'an', t: 0, L: this.leute(art, Math.min(frei, 4), x, c.y, z, yaw), men: [], heli: 1, leute: [] }; c.cop = u; u.L.forEach((n, i) => { n.h.show = false; n.god = 1; n.s = i % 2 ? -1 : 1; n.nr = i >> 1; }); if (c.g.seat) u.pilot = W.humans.add(new Human('m2', x, c.y, z, yaw, { av: 'm2' })); this.H.push(u); if (!this.melH) { this.melH = 1; W.audio.radio(); W.hud.toast(art === 'militaer' ? 'Das Militär schickt Hubschrauber! Soldaten wollen sich zu dir abseilen.' : 'Ein Hubschrauber mit der Spezialeinheit kommt! Sie wollen sich zu dir abseilen.', 5); }
  }
  heli(u, dt) {
    const W = this.W, c = u.c, H = W.act; if (c.gone) return this.weg(u); u.t += dt;
    if (c.hp <= 0) { if (!u.tot) { u.tot = 1; u.t = 0; u.seil = 0; this.inv.verlust(4 + u.L.filter(n => n.an && !n.unten).length); for (const n of u.L) if (n.an) { if (n.unten) { n.fall = 1; n.vy = 0; } else W.act.removeNpc(n); } u.L = u.L.filter(n => n.fall); c.mode = 'ai'; c.lights = 0; c.thr = -1; W.hud.toast('Hubschrauber abgeschossen!', 3); W.audio.good(); } this.faellt(u, dt); if (c.boom || c.sunk || u.t > 12) { if (u.pilot) W.humans.remove(u.pilot); u.pilot = null; if (!u.L.some(n => n.an)) { c.cop = null; c.mode = 'loose'; c.lt = 0; this.H.splice(this.H.indexOf(u), 1); } } return; }
    if (!H.level && u.st !== 'weg') { u.st = 'weg'; u.t = 0; for (const n of u.L) if (n.an) W.act.removeNpc(n); u.L = []; }
    const dx = u.x - c.x, dz = u.z - c.z, d = Math.hypot(dx, dz) || .01, alt = c.yaw; let vx, vz, ty; if (u.st === 'weg') { const a = Math.atan2(c.x - X, c.z - Z), v = Math.min(36, 4 + u.t * 7); vx = Math.sin(a) * v; vz = Math.cos(a) * v; ty = Y + 50; c.yaw = dampA(c.yaw, a, 1.6, dt); if (dist2(c.x, c.z, W.player.x, W.player.z) > 300) return this.weg(u); }
    else { const v = Math.min(34, d * .55); vx = dx / d * v; vz = dz / d * v; ty = d < 14 ? u.y + SEIL : Y + 42; if (d > 14) c.yaw = dampA(c.yaw, Math.atan2(dx, dz), 2.5, dt); if (u.st === 'an' && d < 1 && c.y < u.y + SEIL + 1) { u.st = 'seil'; u.t = 0; } }
    c.vx = vx; c.vz = vz; c.vy = clamp((ty - c.y) * .9, -9, 9); c.x += vx * dt; c.z += vz * dt; c.y += c.vy * dt + Math.sin(W.time * 1.3) * .1 * dt; c.fv = Math.hypot(vx, vz); c.pitch = clamp(c.fv * .008, 0, .22) * (u.st === 'an' && d < 60 ? -.4 : 1); c.roll = clamp(-wrap(c.yaw - alt) / Math.max(dt, .001) * .25, -.35, .35); c.prop = (c.prop || 0) + 32 * dt;
    if (u.pilot) { const h = u.pilot; h.aim = 0; h.speed = 0; W.cars.seatAt(c, h, c.g.seat[0], 0); h.anim = 'drive'; }
    u.seil = clamp((u.seil || 0) + (u.st === 'seil' ? dt * 1.2 : -dt * 1.5)); const s = Math.sin(c.yaw), q = Math.cos(c.yaw);
    for (const n of u.L) { if (!n.an) continue; const h = n.h, x = c.x + q * n.s * 1.75, z = c.z - s * n.s * 1.75; if (n.hp <= 0) { if (n.unten) { n.fall = 1; } continue; } if (!n.unten) { h.x = x; h.z = z; h.y = c.y; if (u.st === 'seil' && u.seil >= 1 && u.t > 1 + n.nr * 1.1) { n.unten = 1; n.god = 0; h.show = true; n.hy = c.y + .1; } continue; } n.hy -= dt * 6; const g = M.groundH(x, z, n.hy + 1); h.x = x; h.z = z; h.y = Math.max(g, n.hy); h.yaw = c.yaw + (n.s > 0 ? -W2 : W2); h.anim = 'up'; h.speed = h.sv = 0; h.aim = 0; if (n.hy <= g) { h.y = g; this.los(u, n); W.fx.smoke(x, g + .1, z, .5, .5); } }
    this.faellt(u, dt); if (u.st === 'seil' && u.t > 2 && !u.L.some(n => n.an && n.hp > 0)) { u.st = 'weg'; u.t = 0; }
  }
  /** getroffen am Seil oder der Hubschrauber ist weg: er faellt herunter */
  faellt(u, dt) { for (const n of u.L) if (n.fall && n.an) { const h = n.h; n.vy = (n.vy || 0) - 12 * dt; n.hy = (n.hy ?? h.y) + n.vy * dt; const g = M.groundH(h.x, h.z, Y + 2); h.y = Math.max(g, n.hy); if (n.hy <= g) { n.an = 0; n.keep = 0; n.fall = 0; if (n.hp > 0) { n.hp = 0; h.drop?.([0, 1, 0], .8); } } } }
  zeig() {
    if (!this.k) { if (!this.B.length && !this.H.length) return; this.netze(); } const { r, s } = this.k; r.forEach((o, i) => { const u = this.B[i], c = u?.c; o.visible = !!c && c.hp > 0; if (!o.visible) return; o.rotation.set(-1.42 + u.kl * 1.75 + (c.pitch || 0), c.yaw, 0, 'YXZ'); o.position.set(c.x + Math.sin(c.yaw) * 6.15, c.y + .3 - Math.sin(c.pitch || 0) * 6.15, c.z + Math.cos(c.yaw) * 6.15); });
    s.forEach((o, i) => { const u = this.H[i >> 1], c = u?.c, k = i % 2 ? -1 : 1; o.visible = !!c && c.hp > 0 && u.seil > .02; if (!o.visible) return; o.position.set(c.x + Math.cos(c.yaw) * k * 1.75, c.y + 1.7, c.z - Math.sin(c.yaw) * k * 1.75); o.scale.y = Math.max(.1, (c.y + 1.7 - u.y) * u.seil); });
  }
  /** Kriegsschiffe vor der Insel anfordern oder heimschicken */
  flott(an) { const F = this.W.frachter; if (!F) return; if (an) { F.sz = 12; this.fl = 1; } else if (this.fl) { this.fl = 0; F.sz = 0; F.plan = F.plan.filter(q => !q.see); for (const u of F.L) if (u.see) u.fort = 1; } }
  /** Bombardement ab vier Sternen: die Kreuzer vor der Kueste beschiessen Mauern, Tore und die Umgebung der Figur. Sind alle versenkt, ist Ruhe, bis Ersatz kommt */
  kanonen(dt, l) {
    const W = this.W, F = W.frachter, P = W.player, klein = W.q.small; this.flott(1); if ((this.ft = (this.ft || 0) - dt) <= 0) { this.ft = 20; F.rufe('kreuzer', l > 4 && !klein ? 2 : 1, P, 1); if (l > 4) F.rufe('patrouille', klein ? 1 : 2, P, 1); } const K = F.L.filter(u => u.k === 'kreuzer' && u.c.hp > 0 && !u.c.gone && !u.fort); if (!K.length && this.seit > 40 || (this.kt -= dt) > 0) return; /* die ersten Salven kommen von Schiffen, die noch hinter dem Horizont liegen */
    this.kt = l > 5 ? 6 : l > 4 ? 7.5 : 10; const c = K.length ? K[R() * K.length | 0].c : null, n = Math.max(2, (l > 5 ? 7 : l > 4 ? 5 : 3) - (klein ? 2 : 0)); if (!this.melK) { this.melK = 1; W.audio.alert(); W.hud.toast('Bombardement! Die Kreuzer beschießen die Insel. Bleib in Bewegung oder geh in den Bunker!', 5); }
    W.beschuss.salve(n, () => { const L = W.festung.L.filter(q => q && q.hp > 0), a = R() * 6.283, r = 8 + R() * 22; if (R() < .4 && P.y < Y + 20) return [P.x + Math.sin(a) * r, P.z + Math.cos(a) * r]; if (L.length && R() < .5) { const h = L[R() * L.length | 0].h; return [h.x + (R() - .5) * 14, h.z + (R() - .5) * 14]; } return [clamp(P.x + (R() - .5) * 150, X - 225, X + 225), clamp(P.z + (R() - .5) * 150, Z - 180, Z + 180)]; }, c ? [c.x, c.z] : [X - 330, Z + 420], c ? { los: () => [c.x + Math.sin(c.yaw) * c.L * .5, c.y + 9, c.z + Math.cos(c.yaw) * c.L * .5] } : {});
  }
  /** ein Schritt; d: Abstand der Figur zur Inselmitte */
  update(dt, d) {
    const W = this.W, P = W.player, H = W.act, l = H.level; for (const u of [...this.B]) this.boot(u, dt); for (const u of [...this.H]) this.heli(u, dt); this.zeig(); this.inv.update(dt); if (!l) { this.seit = this.gelandet = 0; this.melB = this.melH = this.melK = this.welle = 0; this.bt = 1; this.ht = 8; this.kt = 3; if (this.fl) { this.flott(0); W.beschuss.leer(); } return; }
    if (H.hetze?.insel /* da kommt die Inselwehr selbst */ || d > 330 || zumUfer(P.x, P.z) > 0 || P.dead || W.resp || W.raum.an || P.y > Y + 30) return; this.seit += dt; if (l > 3) this.kanonen(dt, l); this.bt -= dt; this.ht -= dt; if (this.bt > 0 && this.ht > 0) return;
    const klein = W.q.small, da = H.rest.reduce((n, u) => n + u.men.filter(q => q.hp > 0).length, 0) + [...this.B, ...this.H].reduce((n, u) => n + u.L.filter(q => q.an && q.hp > 0).length, 0), frei = (klein ? [0, 3, 5, 9, 14, 18, 22] : [0, 4, 8, 16, 28, 40, 50])[l] - da;
    if (this.bt <= 0) { /* ab vier Sternen kommen sie in Wellen nebeneinander */ const n = Math.min((klein ? [0, 1, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 5, 7, 9])[l] - this.B.filter(u => !u.tot && u.st !== 'weg').length, 9 - this.B.length); this.bt = l > 3 ? 9 : l > 2 ? 10 : 15; let f = frei; for (let k = 0; k < n && f > 0; k++) { const v = this.B.length; this.neuBoot(l, f); if (this.B.length > v) f -= this.B[v].L.length; } if (n > 0 && l > 3 && ++this.welle > 1) W.hud.toast(`Die ${this.welle}. Welle kommt auf den Strand zu!`, 3); if (n > 0) return; }
    if (this.ht <= 0) { this.ht = l > 4 ? 9 : 20; if (l > 2 && frei > 0 && this.H.length < (klein ? l > 4 ? 2 : 1 : l > 5 ? 4 : l > 4 ? 3 : l > 3 ? 2 : 1)) this.neuHeli(l, frei); }
  }
}
const W2 = PI / 2;
