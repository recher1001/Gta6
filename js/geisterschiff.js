// Geisterschiff „Nachtmahr“: In dunklen Naechten kreuzt weit draussen ein alter Dreimaster auf, legt sich neben das eigene Boot und feuert Breitseiten. Wer ihn versenkt, birgt seinen Schatz; beim ersten Licht verschwindet er
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, box, tube } from './plane.js';
import { haut } from './boot.js';
import { huelle } from './boote.js';
import * as M from './world_map.js';
import { Car } from './vehicles.js';
import { SEE } from './frachter.js';
import { clamp, dist2 } from './util.js';
const R = Math.random, F = (c, r, m = 0, e = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, e, t], KUGEL = { n: 'Kanonenkugel', dmg: 34, v: 62, rak: 1, no: 1 }, PFORTEN = [-7.6, -4.7, -1.8, 1.1, 4, 6.9], KOPFGELD = 15000, euro = n => n.toLocaleString('de-DE') + ' €';
function modell(fein) {
  const HOLZ = F(0x2b251f, 215), FAUL = F(0x1b2320, 225), LEISTE = F(0x463a2b, 200), DECK = F(0x4a4236, 220), SCHWARZ = F(0x0a0b0c, 170), EISEN = F(0x1d2022, 110, 160), TAU = F(0x3a3428, 230), GLUT = F(0x1c4a3a, 200, 0, 6), HAUCH = F(0x0f2a21, 220, 0, 6), MATT = F(0x0a1c17, 225, 0, 6), LICHT = F(0x4cf0b4, 90, 0, 6), n = fein ? 30 : 10;
  const { T, S, add } = huelle([[-15, 1.2, 1.7, 2.4, 2.5, 6.9], [-13, -.6, 2.6, 1.2, 3.1, 6.6], [-9, -2.2, 3.5, .4, 3.7, 5.4], [-3, -2.6, 4.1, .2, 3.9, 3.7], [4, -2.6, 4.0, .3, 3.8, 3.6], [9, -2.3, 2.9, .5, 3.4, 4.3], [13, -1.4, 1.1, 1.2, 2.2, 5.0], [15.6, 1.4, .06, 2.6, .5, 5.5]], n, [[0, .3, FAUL], [.3, .36, LEISTE, .05], [.36, .72, HOLZ], [.72, .78, LEISTE, .06], [.78, 1, HOLZ]]);
  const bord = z => { const q = S(z); return [q[4], q[5]]; }, breit = z => bord(z)[0], hoch = z => bord(z)[1];
  // Decks: Mitte tief, Vorschiff und Achterkastell hoeher
  const flaeche = (z0, z1, y) => { const P = []; for (let i = 0; i <= 8; i++) { const z = z0 + (z1 - z0) * i / 8, b = breit(z) - .12; P.push([[-b, y ?? hoch(z) - 1, z], [0, (y ?? hoch(z) - 1) + .08, z], [b, y ?? hoch(z) - 1, z]]); } add(haut(P), DECK); };
  flaeche(-6.5, 8.5, 2.75); flaeche(-14.9, -6.5, 5.1); flaeche(8.5, 15.2, 4.3); add(box(0, 3.9, -6.5, 3.55, 1.2, .1), HOLZ); add(box(0, 3.5, 8.5, 3.35, .82, .1), HOLZ); add(box(-1.4, 3.7, -6.38, .5, .9, .04), SCHWARZ); for (const x of [.6, 1.9]) add(box(x, 4.1, -6.38, .36, .4, .04), LICHT);
  // Heckspiegel mit zwei Fensterreihen und Laternen
  add(box(0, 5.2, -15.05, 2.35, 1.9, .1), HOLZ); for (const [y, k] of [[4.3, 5], [6, 4]]) { add(box(0, y - .58, -15.16, 2.35, .07, .14), LEISTE); for (let i = 0; i < k; i++) { const x = (i - (k - 1) / 2) * .86; add(box(x, y, -15.16, .3, .42, .03), LICHT); if (fein) { add(box(x, y, -15.2, .03, .42, .02), HOLZ); add(box(x, y, -15.2, .3, .03, .02), HOLZ); } } } add(box(0, 7.1, -15.1, 2.6, .12, .22), LEISTE);
  const laterne = (x, y, z) => { add(tube([x, y, z], [x, y + .9, z], .05), EISEN); add(new THREE.CylinderGeometry(.24, .18, .6, 8).translate(x, y + 1.2, z), LICHT); add(new THREE.ConeGeometry(.32, .3, 8).translate(x, y + 1.65, z), EISEN); }; for (const x of [-2.1, 0, 2.1]) laterne(x, 7.1, -14.9); laterne(0, 5.2, 14.6);
  // Reling, Stueckpforten, Rohre
  for (const s of [1, -1]) {
    for (const [a, b, o] of [[-14.8, -6.5, .75], [8.5, 14.6, .7]]) for (let z = a; z < b - .4; z += fein ? .75 : 2.2) { const y = hoch(z), x = s * (breit(z) - .06); add(tube([x, y - .1, z], [x, y + o, z], .045), LEISTE); } for (const [a, b, o] of [[-14.8, -6.5, .78], [8.5, 14.6, .74]]) for (let i = 0; i < 5; i++) { const z = a + (b - a) * i / 5, w = a + (b - a) * (i + 1) / 5; add(tube([s * (breit(z) - .06), hoch(z) + o, z], [s * (breit(w) - .06), hoch(w) + o, w], .07), LEISTE); }
    for (const z of PFORTEN) { const q = S(z), x = s * (Math.max(q[2], q[4]) - .02); add(box(x, 1.95, z, .12, .42, .42), GLUT); add(new THREE.CylinderGeometry(.17, .21, 1.5, fein ? 12 : 6).rotateZ(Math.PI / 2).translate(x + s * .55, 1.9, z), EISEN); add(box(x + s * .3, 2.52, z, .32, .04, .42, 0, s * .35), HOLZ); }
  }
  // Masten, Rahen, zerrissene Segel
  let z0 = 7; const saat = () => (z0 = (z0 * 16807) % 2147483647) / 2147483647;
  const segel = (z, y0, y1, b0, b1, bauch) => {
    const X = fein ? 12 : 6, Y = fein ? 7 : 3, P = (i, j) => { const u = i / X * 2 - 1, v = j / Y, b = b0 + (b1 - b0) * v; return [u * b, y0 + (y1 - y0) * v, z + .35 + bauch * (1 - u * u) * Math.sin(Math.min(1, v * 1.15 + .12) * Math.PI)]; };
    const pos = [], ix = [], loch = []; for (let k = 0; k < 3; k++) loch.push([saat() * X, saat() * Y * .8, .5 + saat() * .75]); for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { const p = P(i, j); if (!j) p[1] += saat() * (y1 - y0) * .26; pos.push(...p); }
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { if (loch.some(([a, b, r]) => Math.hypot(i + .5 - a, (j + .5 - b) * 1.2) < r)) continue; const a = j * (X + 1) + i, c = a + X + 1; if (saat() < .5) ix.push(a, a + 1, c, a + 1, c + 1, c); else ix.push(a, a + 1, c + 1, a, c + 1, c); if (saat() < .035) ix.splice(-3); }
    for (const w of [0, 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((q, i) => i % 3 === 2 ? q - w * .05 : q), 3)); g.setIndex(w ? ix.map((_, i) => ix[i - i % 3 + 2 - i % 3]) : ix); g.computeVertexNormals(); add(g, w ? HAUCH : MATT); }
  };
  for (const [z, h, b, y] of [[9.4, 19.5, 5.2, 4.3], [.6, 23.5, 6.4, 2.8], [-9.6, 18, 4.4, 5.1]]) {
    add(new THREE.CylinderGeometry(.16, .36, h - y + .3, fein ? 12 : 6).translate(0, (h + y - .3) / 2, z), LEISTE); const H = h - y, R0 = [[.3, 1], [.62, .78], [.88, .52]]; R0.forEach(([t, k], i) => { const yy = y + H * t + H * .13; add(new THREE.CylinderGeometry(.08, .08, b * k * 2.1, 8).rotateZ(Math.PI / 2).translate(0, yy, z + .32), LEISTE); segel(z, i ? y + H * (R0[i - 1][0] + .17) : y + H * .12, yy - .12, (i ? b * R0[i - 1][1] : b) * .94, b * k * .94, 1.5 - i * .35); });
    add(new THREE.CylinderGeometry(.85, .6, .7, 12).translate(0, y + H * .6, z), HOLZ); for (const s of [1, -1]) for (let i = 0; i < (fein ? 4 : 2); i++) { const zz = z - 1.4 + i * .9; add(tube([s * (breit(zz) + .05), hoch(zz) - .2, zz], [s * .5, y + H * .6, z], .035), TAU); } if (fein) for (const s of [1, -1]) for (let k = 1; k < 9; k++) { const t = k / 10, an = q => { const zz = z - 1.4 + q * .9; return [s * ((breit(zz) + .05) * (1 - t) + .5 * t), (hoch(zz) - .2) * (1 - t) + (y + H * .6) * t, zz * (1 - t) + z * t]; }; add(tube(an(0), an(3), .02), TAU); }
  }
  add(tube([0, 5, 14.6], [0, 7.6, 21], .16), LEISTE); for (const y of [12, 18.5]) add(tube([0, 7.3, 20.4], [0, y, 9.5], .03), TAU); add(tube([0, 19, 9.4], [0, 22.6, .6], .03), TAU); add(tube([0, 22, .6], [0, 17, -9.6], .03), TAU);
  { const P = []; for (let i = 0; i <= 8; i++) { const z = .5 - i * .42, w = Math.sin(i * .9) * .22; P.push([[w, 23.6 - (i > 6 ? .25 : 0), z], [w * .8, 22.2 + (i % 2) * .22, z]]); } add(haut(P, [50, 23, 0]), SCHWARZ); add(haut(P.map(r => r.map(([x, y, z]) => [x - .03, y, z])), [-50, 23, 0]), SCHWARZ); }
  return bake(T);
}
export function geisterModell() { A.geo.geister = modell(true); A.geo.geister_lo = modell(false); A.meta.geister = { L: 15, W: 4, H: 23, seat: null }; }
export class Geisterschiff {
  constructor(W) { this.W = W; this.u = null; this.t = 45 + R() * 50; const h = W.hud, f = h.icons; h.icons = () => { const o = f.call(h), u = this.u; if (u && !W.mis.cur && u.c.hp > 0) o.push({ x: u.c.x, z: u.c.z, a: 'pirat', n: 'Geisterschiff „Nachtmahr“' }); return o; }; }
  get c() { return this.u?.c; }
  neu() {
    const W = this.W, P = W.player; for (let v = 0; v < 30; v++) {
      const a = R() * 6.28, r = 230 + R() * 60, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (Math.hypot(x + 350, z) > 1540 || [[0, 0], [45, 0], [-45, 0], [0, 45], [0, -45]].some(q => M.terrainH(x + q[0], z + q[1]) > -6) || W.cars.list.some(c => c.boat && dist2(c.x, c.z, x, z) < c.L + 40)) continue;
      const c = W.cars.add(new Car('geister', x, z, a + 2.2, [1, 1, 1], 0)); c.mode = 'ki'; c.keep = c.geleit = c.target = c.flotte = 1; c.klau = 0; this.u = { c, t: 0, cd: 5, s: R() < .5 ? 1 : -1, salve: [] }; W.audio.alert(); W.hud.toast('Nebel zieht auf … und aus ihm taucht ein Segler auf, den es nicht geben dürfte.', 6); return;
    }
  }
  weg() { const u = this.u; if (!u) return; this.u = null; this.t = 420 + R() * 240; if (!u.c.gone) this.W.cars.remove(u.c); }
  nebel(c, n) { for (; n > 0; n--) { const a = R() * 6.28, r = 4 + R() * 13; this.W.fx.emit(c.x + Math.sin(a) * r, .5 + R() * 1.5, c.z + Math.cos(a) * r, (R() - .5) * 1.4, .15 + R() * .3, (R() - .5) * 1.4, 2.6 + R() * 2, 2.5, 1.6, .16, .3, .26, .17, 0); } }
  update(dt) {
    const W = this.W, P = W.player, u = this.u, b = P.car, meer = b?.boat && !P.dead, stoer = W.title || W.mis.cur || W.geleit?.d || W.act.level || W.act.hetze || W.job || W.resp || W.seenot?.n || W.wracks?.ziel || W.frachter.L.length || W.schmuggel?.d;
    if (!u) { if (meer && !stoer && W.night > .75 && b.hp > 0 && M.terrainH(P.x, P.z) < -5 && !W.cars.list.some(c => c.kind === 'geister') && (this.t -= dt) <= 0) { this.t = 20; this.neu(); } return; }
    const c = u.c; u.t += dt; const e = dist2(c.x, c.z, P.x, P.z); if (W.title || W.mis.cur || c.gone) return this.weg();
    if (c.hp <= 0) { if (!u.tot) { u.tot = 1; u.t = 0; c.target = 0; c.thr = 0; c.boom = 1; W.boom(c); W.records.geist = (W.records.geist | 0) + 1; W.cash += KOPFGELD; W.earn?.(300); W.audio.coin(); W.audio.good(); W.hud.banner('Der Fluch ist gebrochen', `${euro(KOPFGELD)} · Sein Schatz treibt im Wasser`); W.save(); } if (u.t < 14 && R() < dt * 5) W.fx.flash(c.x, 3, c.z, 50, 0x4cf0b4); if (u.t > 24) this.weg(); return; }
    if (e < 420 && R() < dt * 14) this.nebel(c, 1);
    if (e > 620 || W.night < .35 || u.t > 420) { if (e < 400) { this.nebel(c, 26); W.hud.toast(W.night < .35 ? 'Mit dem ersten Licht löst sich die „Nachtmahr“ in Nebel auf.' : 'Die „Nachtmahr“ verschwindet im Nebel.', 4); } return this.weg(); }
    if (!u.nah && e < 170) { u.nah = 1; W.hud.banner('Die „Nachtmahr“', 'Versenk das Geisterschiff'); }
    // neben dem Spieler herfahren, damit die Breitseite zeigt
    const v = b?.v || 0, yaw = v > 3 ? Math.atan2(b.vx, b.vz) : c.yaw, seite = Math.sin(yaw) * (c.z - P.z) - Math.cos(yaw) * (c.x - P.x) > 0 ? -1 : 1, ab = 48 + (b?.L || 0) * .6, l = 34 + v * 2, x = P.x + Math.cos(yaw) * seite * ab + Math.sin(yaw) * l, z = P.z - Math.sin(yaw) * seite * ab + Math.cos(yaw) * l; W.frachter.steuer(c, x, z, e > 130 ? 25 : clamp(v * .8 + dist2(c.x, c.z, x, z) * .16, 6, 25), dt);
    const [a, d] = SEE.lokal(c, P.x, P.z); u.cd -= dt; if (u.cd <= 0 && e < 115 && Math.abs(d) < 16 + Math.abs(a) * .25 && Math.abs(a) > 8 && meer && b.hp > 0 && !(b.tief > 2) && !P.dead && !W.resp) { u.cd = 6.5 + R() * 2; PFORTEN.forEach((q, i) => u.salve.push([i * .16 + R() * .08, q, Math.sign(a)])); }
    for (let i = u.salve.length; i--;) { const s = u.salve[i]; if ((s[0] -= dt) > 0) continue; u.salve.splice(i, 1); const [X, Z] = SEE.welt(c, s[2] * 5.4, s[1]), y = c.y + 1.95, t = e / KUGEL.v, w = R() * 6.28, r = 2.5 + R() * 11; W.frachter.schuss(c, X, y, Z, KUGEL, P.x + (b?.vx || 0) * t * .85 + Math.sin(w) * r, .5, P.z + (b?.vz || 0) * t * .85 + Math.cos(w) * r, { from: { car: c, t: {} } }); W.audio.boom(X, Z); W.fx.flash(X, y, Z, 70, 0x6cf5c0); W.fx.burst(X, y, Z, .8, 2.6, 1.6); for (let k = 0; k < 3; k++) W.fx.smoke(X, y, Z, 2, .5); }
  }
}
