// Bombardement: schwere Granaten fallen pfeifend vom Himmel, ziehen Rauch hinter sich her und schlagen mit Fontaene aus Erde oder Wasser ein.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { clamp, dist2 } from './util.js';
const R = Math.random, FALL = 1.9, MAX = 10;
export class Beschuss {
  constructor(W) { this.W = W; this.L = []; this.plan = []; this.k = null; }
  /** Salve: n Granaten auf Punkte aus ziel(), von [x, z] her; o.eigen: von der eigenen Seite, trifft einen selbst nicht. o.los: Muendungsfeuer beim Schuetzen */
  salve(n, ziel, von, o = {}) { for (let i = 0; i < n; i++) { const t = this.W.time + i * (.28 + R() * .3) + .1; this.plan.push({ t, ziel, von, o }); } }
  leer() { this.L = []; this.plan = []; if (this.k) for (const m of this.k) m.visible = false; }
  schuss({ ziel, von, o }) {
    const W = this.W, q = ziel(); if (!q || this.L.length >= MAX) return; const [x, z] = q, a = Math.atan2(von[0] - x, von[1] - z), y = Math.max(0, M.groundH(x, z, 60)); this.L.push({ x, y, z, ax: Math.sin(a) * 95, az: Math.cos(a) * 95, t: 0, o }); if (o.los) { const [X, Y, Z] = o.los(); W.audio.boom(X, Z); W.fx.burst(X, Y, Z, 5, 2.4, .3); for (let i = 0; i < 3; i++) W.fx.smoke(X, Y, Z, 1.8, .35); }
    const d = dist2(x, z, W.player.x, W.player.z), v = clamp(.16 - d / 900, 0, .16); if (v > .02) W.audio.tone(1500, FALL, v, 'sine', 420);
  }
  knall(g) {
    const W = this.W, P = W.player, { x, y, z, o } = g; W.bruch.knall(x, z); W.fx.burst(x, y + .8, z, 9, 4, 1.1); for (let i = 0; i < 7; i++) W.fx.smoke(x, y + 1, z, 2.4, .16); W.fx.flash(x, y + 2, z, 160, 0xffa050); const nass = M.terrainH(x, z) < -.3 && y < .3, n = W.q.small ? 12 : 22; /* Fontaene aus Erde, dann eine Rauchwolke, die langsam verweht */
    for (let i = 0; i < n; i++) { const a = R() * 6.28, v = 1 + R() * 4.5, h = 6 + R() * 13, q = .1 + R() * .1; if (!nass) W.fx.emit(x, y + .5, z, Math.sin(a) * v, h, Math.cos(a) * v, 1.3 + R() * .7, .55, 1.3, q * 1.3, q, q * .7, .85, 11); const g = .16 + R() * .2; W.fx.emit(x + (R() - .5) * 3, y + 1 + R() * 3, z + (R() - .5) * 3, (R() - .5) * 2.4, 1.6 + R() * 2.6, (R() - .5) * 2.4, 2.6 + R() * 1.6, 1.6, 1.5, g, g * .95, g * .9, .5); } if (nass) W.fx.splash(x, z, 24, 2); W.audio.boom(x, z);
    const d = dist2(x, z, P.x, P.z), w = o.gross ? 3 : 1, rr = 7.5 * w; W.shake(clamp(1.3 - d / (45 * w))); if (!o.eigen && !P.dead && d < rr && Math.abs(P.y - y) < 6 * w && !W.raum.an) { if (P.car) P.car.damage((rr - d) * (o.gross ? 14 : 6), W); else W.hurt((rr - d) * 7.5, x, z, o.wer || 'Eine Granate des Bombardements hat dich getroffen.'); }
    if (o.fern) for (const q of W.act.peds) if (q.st !== 'down') { const e = dist2(q.h.x, q.h.z, x, z); if (e < rr) W.act.knock(q, (q.h.x - x) * 2, (q.h.z - z) * 2); }
    for (const n of [...W.act.npcs]) { if (n.hp <= 0 || n.an || o.eigen && n.friend || !o.eigen && (o.fern ? n.friend : n.cop)) continue; const e = dist2(n.h.x, n.h.z, x, z); if (e < 6.5 * w && Math.abs(n.h.y - y) < 8 * w) { const a = W.wache.still; W.wache.still = 1; W.act.hitNpc(n, 230 * w * (1 - e / (9 * w)), (n.h.x - x) * 2.5, (n.h.z - z) * 2.5); W.wache.still = a; } }
    if (!o.eigen) for (const s of W.armee.S) if (s.hp > 0 && s.h.show && dist2(s.h.x, s.h.z, x, z) < 6 * w) { s.hp -= 160 * w; if (s.hp <= 0) W.armee.tot(s); }
    for (const c of W.cars.list) { if (c.net || c.rp || c === P.car || c.fly || c.boat && c.L > 14 && !(o.eigen && c.cop)) continue; if (o.eigen && (c.heer || W.armee.V.some(u => u.c === c)) || !o.eigen && c.cop && !o.fern) continue; const e = dist2(c.x, c.z, x, z) - (c.L > 14 ? c.L * .6 : 0); if (e < 7 * w) { const a = W.wache.still; W.wache.still = 1; if (o.fern) { if (c.mode === 'rail') W.act.loosen(c); else if (c.mode === 'parked' && !c.boat) { c.mode = 'loose'; c.lt = 0; } } c.damage(60 * (o.gross ? 8 : o.fern ? 2.5 : 1) * Math.min(1, 1 - e / (10 * w)), W); W.wache.still = a; } } W.act.panic(x, z, 40 * w);
  }
  update(dt) {
    const W = this.W; if (!this.plan.length && !this.L.length) return; if (W.title || W.mis.cur) return this.leer(); for (let i = this.plan.length; i--;) if (W.time >= this.plan[i].t) this.schuss(this.plan.splice(i, 1)[0]);
    if (!this.k) { const g = new THREE.SphereGeometry(.26, 8, 6).scale(1, 1, 3.2), m = new THREE.MeshStandardMaterial({ color: 0x22201c, roughness: .5, metalness: .6, emissive: 0xff5a18, emissiveIntensity: .7 }); this.k = Array.from({ length: MAX }, () => { const o = new THREE.Mesh(g, m); o.visible = false; W.e.scene.add(o); return o; }); }
    for (const g of [...this.L]) { g.t += dt; if (g.t >= FALL) { this.L.splice(this.L.indexOf(g), 1); this.knall(g); } } this.k.forEach((m, i) => { const g = this.L[i]; m.visible = !!g; if (!g) return; const k = 1 - g.t / FALL; m.position.set(g.x + g.ax * k, g.y + 130 * k * (.75 + .25 * k), g.z + g.az * k); m.lookAt(g.x, g.y, g.z); W.fx.emit(m.position.x, m.position.y, m.position.z, 0, .5, 0, .9, .3, .7, .62, .6, .58, .3); });
  }
}
