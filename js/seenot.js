// Seenotrettung: Unterwegs auf dem Wasser oder im Hubschrauber kommt ab und zu ein Notruf. Schiffbruechige sitzen in einer Rettungsinsel mit rotem Rauchsignal; aufnehmen und zu einem Hafen bringen
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, tube } from './plane.js';
import * as M from './world_map.js';
import { Human, randomLook } from './humans.js';
import { hoehe } from './wellen.js';
import { clamp, dist2, wrap } from './util.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + ' €', FRIST = 240;
const HAEFEN = [[21.5, 490, 'Port Safran'], [-1022, -52, 'Marina'], [-455, 520, 'Marinehafen'], [1204, -960, 'Isla Fortaleza']];
const FUNK = ['Mayday, Mayday! Unser Segler ist gekentert', 'Notruf: Fischerboot gesunken, Leute in der Rettungsinsel', 'Mayday! Motorbrand, wir mussten von Bord', 'Notruf: Ausflugsboot leckgeschlagen'];
export function inselModell() {
  const O = [255, 96, 16, 150, 0, 0, 0], D = [40, 44, 48, 190, 0, 0, 0], W = [240, 240, 236, 120, 0, 0, 0], ring = (r, y, d) => new THREE.TorusGeometry(r, d, 12, 32).rotateX(Math.PI / 2).translate(0, y, 0);
  A.geo.rettungsinsel = bake([[ring(1.5, .1, .24), O], [ring(1.5, .5, .22), O], [new THREE.CylinderGeometry(1.4, 1.4, .08, 28).translate(0, .06, 0), D], [ring(1.5, .3, .245), W], [new THREE.TorusGeometry(1.5, .07, 10, 28, Math.PI).translate(0, .6, 0), O], ...[-1, 1].map(s => [new THREE.SphereGeometry(.1, 12, 8).translate(0, 2.1, s * .01), W])]);
}
export class Seenot {
  constructor(W) { this.W = W; this.n = null; this.t = 100 + R() * 60; this.an = 0; const h = W.hud, f = h.icons; h.icons = () => { const o = f.call(h), n = this.n; if (n && !W.mis.cur) { if (n.leute.length) o.push({ x: n.x, z: n.z, a: 'sos', n: 'Notruf: Schiffbrüchige' }); else for (const [x, z, k] of HAEFEN) o.push({ x, z, a: 'sos', n: `Gerettete absetzen: ${k}` }); } return o; }; }
  /** steht die eigene Anzeige oben links? Dann laesst guide() sie in Ruhe */
  get zeigt() { return this.an; }
  retter() { const c = this.W.player.car; return c && c.hp > 0 && !(c.tief > 1) && (c.boat || c.s.heli || c.kind === 'heli') ? c : null; }
  neu() {
    const W = this.W, P = W.player; for (let v = 0; v < 30; v++) {
      const a = R() * 6.28, r = 260 + R() * 260, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (Math.hypot(x + 350, z) > 1480 || M.terrainH(x, z) > -5 || [0, 1, 2, 3].some(i => M.terrainH(x + [30, -30, 0, 0][i], z + [0, 0, 30, -30][i]) > -3) || W.cars.list.some(c => c.boat && dist2(c.x, c.z, x, z) < c.L + 25)) continue;
      const m = 2 + (R() * 3 | 0), i = { k: 'rettungsinsel', m: new THREE.Matrix4(), c: [1, 1, 1] }; W.items.push(i); const n = this.n = { x, z, i, t: 0, zahl: m, leute: [], yaw: R() * 6, w: 0, lohn: Math.round((1400 + m * 700 + r * 3) / 100) * 100 }; for (let k = 0; k < m; k++) { const h = W.humans.add(new Human(R() < .5 ? 'm1' : 'f1', x, 0, z, 0, randomLook(R))); h.sitzt = k / m * 6.28; n.leute.push(h); }
      W.audio.radio(); W.hud.toast(`${FUNK[R() * FUNK.length | 0]}! ${m} Menschen, ${Math.round(r / 10) * 10} m entfernt. Rettungsring auf der Karte.`, 7); return;
    }
  }
  weg() { const W = this.W, n = this.n; if (!n) return; this.n = null; for (const h of n.leute) W.humans.remove(h); W.items = W.items.filter(q => q !== n.i); this.text(''); this.t = 170 + R() * 160; }
  text(a, b) { const W = this.W; if (a) { this.an = 1; W.hud.goal(a, b); } else if (this.an) { this.an = 0; if (!W.mis.cur) W.hud.goal(''); } }
  update(dt) {
    const W = this.W, P = W.player, n = this.n, c = this.retter(), stoer = W.title || W.mis.cur || W.geleit?.d || W.geist?.u || W.act.level || W.act.hetze || W.job || W.resp || P.dead || W.wett?.an || W.schmuggel?.d;
    if (!n) { if (c && !stoer && !W.wracks?.ziel && M.terrainH(P.x, P.z) < -2 && (this.t -= dt) <= 0) { this.t = 30; this.neu(); } return; }
    if (W.title || W.mis.cur || W.geleit?.d) return this.weg(); n.t += dt; const e = dist2(P.x, P.z, n.x, n.z);
    if (n.leute.length) {
      const y = hoehe(n.x, n.z), nx = (hoehe(n.x + 1.4, n.z) - hoehe(n.x - 1.4, n.z)) / 2.8, nz = (hoehe(n.x, n.z + 1.4) - hoehe(n.x, n.z - 1.4)) / 2.8; n.yaw += dt * .05; n.i.m.makeRotationFromEuler(new THREE.Euler(nz * .8, n.yaw, -nx * .8, 'YXZ')).setPosition(n.x, y - .1, n.z);
      n.leute.forEach((h, k) => { const a = n.yaw + h.sitzt; h.x = n.x + Math.sin(a) * .85; h.z = n.z + Math.cos(a) * .85; h.y = y + .02; h.speed = 0; const nah = e < 160 && k % 2 === (n.t / 3 | 0) % 2; h.anim = nah ? 'wave' : 'cower'; h.yaw = nah ? Math.atan2(P.x - h.x, P.z - h.z) : a + Math.PI; });
      if (e < 700 && R() < dt * 22) W.fx.emit(n.x + (R() - .5) * .3, y + 1.4, n.z + (R() - .5) * .3, .5 + R() * .4, 2 + R() * 1.4, (R() - .5) * .5, 3.4, .5, 1.5, .95, .13, .05, .55, -.25);
      if (n.t > FRIST && e > 90) { W.hud.toast('Die Küstenwache hat die Schiffbrüchigen geholt.', 4); return this.weg(); } if (e > 1300) return this.weg();
      const nah = c && (c.boat ? W.seeschlacht.abstand(c, n) < 5.5 && c.v < 5 : e < 14 && c.y < 16 && c.v < 7); n.w = clamp(n.w + (nah ? dt / 2.2 : -dt)); if (nah && !n.sagt) { n.sagt = 1; W.audio.good(); }
      if (n.w >= 1) { for (const h of n.leute) W.humans.remove(h); n.leute = []; W.items = W.items.filter(q => q !== n.i); W.audio.good(); W.hud.banner(`${n.zahl} Menschen gerettet`, 'Bring sie in einen Hafen'); return; }
      if (e < 420 && c && !stoer) this.text('Rette die <b>Schiffbrüchigen</b>', nah ? 'Sie steigen an Bord …' : e < 45 && c.v > 5 ? 'Langsamer! Sonst kentert die Rettungsinsel' : `${Math.round(e / 5) * 5} m · ${c.boat ? 'fahr langsam heran' : 'schweb dicht darüber'}`); else this.text(''); return;
    }
    const H = HAEFEN.map(q => [dist2(q[0], q[1], P.x, P.z), q]).sort((a, b) => a[0] - b[0])[0], da = c ? c.boat ? H[0] < 34 + c.L * .5 && c.v < 3 : H[0] < 170 && c.v < 1 && c.y - Math.max(0, M.groundH(c.x, c.z, c.y + 1)) < 1.2 && M.terrainH(c.x, c.z) > -1 : false; n.ohne = c ? 0 : (n.ohne || 0) + dt;
    if (n.ohne > 60 || P.dead || W.resp) { W.hud.toast('Die Geretteten haben ein anderes Boot genommen.', 4); return this.weg(); }
    if (da) { W.cash += n.lohn; W.records.gerettet = (W.records.gerettet | 0) + n.zahl; W.earn?.(120 + n.zahl * 20); W.audio.coin(); W.audio.good(); W.hud.banner('Danke, Kapitän!', `${euro(n.lohn)} Belohnung · ${W.records.gerettet} Menschen gerettet`); W.save(); return this.weg(); }
    if (!stoer) this.text(`Bring die Geretteten nach <b>${H[1][2]}</b>`, `${n.zahl} an Bord · ${Math.round(H[0] / 10) * 10} m`); else this.text('');
  }
}
