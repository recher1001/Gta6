// Wracktauchen: acht versunkene Schiffe und Flieger am Meeresgrund. Mit dem U-Boot und seinem Sonar findet man sie und birgt je einen Schatz
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { bake, tube } from './plane.js';
import { clamp, dist2, rng, wrap } from './util.js';
const S1 = new THREE.Vector3(), euro = n => n.toLocaleString('de-DE') + ' €', ALLE = 60000;
/** Name, Ort, Modell, Drehung, Schraeglage, Schatz, Fund */
export const WRACKS = [
  { n: 'Alte Liebe', x: 180, z: 760, k: 'jacht', y: .7, r: .42, w: 8000, f: 'ein Besteckkasten aus Silber' },
  { n: 'Kormoran', x: 390, z: 938, k: 'kuemo', y: 2.4, r: -.3, w: 12000, f: 'eine Kiste Zigarren, noch trocken' },
  { n: 'Silberfisch', x: 205, z: 1090, k: 'falke', y: 4.1, r: .2, w: 10000, f: 'der Flugschreiber eines Testflugs' },
  { n: 'Grauer Wal', x: 292, z: 1373, k: 'patrouille', y: 1.3, r: .55, w: 14000, f: 'die Schiffskasse der Marine' },
  { n: 'Königin Ida', x: 829, z: 249, k: 'ausflug', y: 5.2, r: -.35, w: 9000, f: 'eine Perlenkette aus dem Ballsaal' },
  { n: 'Roter Stier', x: 753, z: -623, k: 'kuemo', y: 3.6, r: .38, w: 16000, f: 'zwanzig Goldmünzen' },
  { n: 'Nebelkrähe', x: -600, z: -708, k: 'renner', y: .2, r: -.7, w: 15000, f: 'ein Koffer voller Schmugglergeld' },
  { n: 'Santa Perla', x: -789, z: 390, k: 'patrouille', y: 2.9, r: -.5, w: 20000, f: 'eine Truhe mit alten Goldketten' }
];
/** Modell altern lassen: Rost und Algen statt Lack, Loecher in der Haut, der Bug ist abgebrochen */
function altern(k) {
  const q = A.geo[k], g = q.index ? q.toNonIndexed() : q.clone(), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.aCol.array.slice(), m = g.attributes.aMat.array.slice(), R = rng(k.length * 97 + 5), L = A.meta[k].L, cut = L * .22, rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.16, .34, .3)), v = new THREE.Vector3(), T = [[88, 50, 30], [40, 62, 46], [58, 62, 58]];
  for (let i = 0; i < p.count; i += 3) {
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, loch = R() < .035, ab = z > cut;
    for (let j = i; j < i + 3; j++) { if (ab) { v.fromBufferAttribute(p, j); v.z -= cut; v.applyMatrix4(rot); p.setXYZ(j, v.x + L * .12, v.y - .4, v.z + cut + L * .1); v.fromBufferAttribute(n, j).applyMatrix4(rot); n.setXYZ(j, v.x, v.y, v.z); } if (loch) p.setXYZ(j, p.getX(i), p.getY(i), p.getZ(i)); const s = Math.sin(x * 1.3 + z * .7) + Math.sin(y * 2.1 - z * 1.1) + R() * .8, t = T[s > .9 ? 1 : s < -.6 ? 2 : 0], f = .75 + R() * .3; for (let o = 0; o < 3; o++) c[j * 4 + o] = clamp((t[o] * .8 + c[j * 4 + o] * .12) * f, 0, 255); m[j * 4] = 215; m[j * 4 + 1] = 10; m[j * 4 + 2] = 0; m[j * 4 + 3] = 0; }
  }
  g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(m, 4, false)); g.setIndex([...Array(p.count).keys()]); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
/** Tang: Buendel geneigter Halme */
function tang() { const R = rng(71), T = []; for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = R() * 1.1, h = 1.6 + R() * 3.4, x = Math.sin(a) * r, z = Math.cos(a) * r, d = .25 + R() * .5, F = [34 + R() * 22 | 0, 74 + R() * 34 | 0, 40, 170, 0, 0, 0]; T.push([tube([x, -.3, z], [x + d * .4, h * .5, z + d * .2], .07), F], [tube([x + d * .4, h * .5, z + d * .2], [x + d * 1.5, h, z + d * .5], .045), F]); } return bake(T); }
const FELD = 50, WEITE = 420, STELLE = WEITE / FELD;
/** Meeresboden unter der Kamera: das Gelaende hat in der Tiefe kein eigenes Netz. Wandert mit, solange man getaucht ist */
function grund() { const n = FELD + 1, p = new Float32Array(n * n * 3), no = new Float32Array(n * n * 3), c = new Uint8Array(n * n * 4), m = new Uint8Array(n * n * 4), ix = []; for (let i = 0; i < n * n; i++) { m[i * 4] = 235; m[i * 4 + 1] = 0; no[i * 3 + 1] = 1; c[i * 4 + 3] = 255; } for (let j = 0; j < FELD; j++) for (let i = 0; i < FELD; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(m, 4, false)); g.setIndex(ix); return g; }
function legGrund(g, X, Z) {
  const n = FELD + 1, p = g.attributes.position, no = g.attributes.normal, c = g.attributes.aCol, h = (x, z) => M.terrainH(x, z) - .35 + Math.sin(x * .11 + Math.sin(z * .07) * 2) * .22 + Math.sin(z * .19 + x * .05) * .13;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = X + (i - FELD / 2) * STELLE, z = Z + (j - FELD / 2) * STELLE; p.setXYZ(k, x - X, h(x, z), z - Z); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, l = p.getY(j * n + Math.max(0, i - 1)), r = p.getY(j * n + Math.min(FELD, i + 1)), o = p.getY(Math.max(0, j - 1) * n + i), u = p.getY(Math.min(FELD, j + 1) * n + i), a = (l - r) / STELLE / 2, b = (o - u) / STELLE / 2, q = Math.hypot(a, 1, b); no.setXYZ(k, a / q, 1 / q, b / q); const x = X + (i - FELD / 2) * STELLE, z = Z + (j - FELD / 2) * STELLE, t = .82 + .13 * Math.sin(x * .043 + Math.sin(z * .06)) + .07 * Math.sin(z * .13 - x * .09), f = Math.max(.35, 1 - Math.max(0, -p.getY(k) - 14) * .022); c.setXYZW(k, 184 * t * f / 255, 177 * t * f / 255, 154 * t * f / 255, 1); }
  p.needsUpdate = no.needsUpdate = c.needsUpdate = true;
}
export class Wracks {
  constructor(W) { this.W = W; this.I = []; this.da = null; this.pt = 0; this.t = 0; this.ziel = null; }
  hat(i) { return (this.W.records.wracks | 0) >> i & 1; }
  get zahl() { return WRACKS.filter((_, i) => this.hat(i)).length; }
  weg() { if (!this.da) return; this.W.items = this.W.items.filter(q => !this.I.includes(q)); this.I = []; this.da = null; }
  zeig(o) {
    this.weg(); this.da = o; const k = 'wrack_' + o.k; A.geo[k] ||= altern(o.k); A.geo.tang ||= tang(); const R = rng(o.x * 7 + o.z), g = M.terrainH(o.x, o.z), mach = (k, x, y, z, a, b, s) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(b, a, 0, 'YXZ')), new THREE.Vector3(s, s, s)); this.I.push({ k, m, c: [1, 1, 1] }); }, H = A.meta[o.k].H;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(o.x, g + (o.k === 'falke' ? -.6 : .15 + H * .04), o.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.07, o.y, o.r, 'YXZ')), new THREE.Vector3(1, 1, 1)); this.I.push({ k, m, c: [1, 1, 1] });
    for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = 5 + R() * 17, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r; mach('tang', x, M.terrainH(x, z), z, R() * 6, 0, .7 + R() * .8); }
    const s = A.meta[o.k].W + 3.2; o.kx = o.x + Math.cos(o.y) * s; o.kz = o.z - Math.sin(o.y) * s; o.ky = M.terrainH(o.kx, o.kz) + .35; if (!this.hat(WRACKS.indexOf(o))) { const n = this.I.length; mach('treibkiste', o.kx, o.ky, o.kz, o.y + .6, .1, .9); this.kiste = this.I[n]; } else this.kiste = null; this.F = []; for (let i = 0; i < 16; i++) { const f = { k: 'fisch', m: new THREE.Matrix4(), c: i % 3 ? [.5, .62, .7] : [.95, .55, .12], a: R() * .9 + (i % 2) * 3.1, r: 6 + R() * 7, h: 3 + R() * 5, v: .16 + R() * .05, s: .7 + R() * .7 }; this.F.push(f); this.I.push(f); } this.W.items.push(...this.I);
  }
  /** zwei kleine Schwaerme kreisen um das Wrack */
  schwarm() { const o = this.da, T = this.W.time, g = M.terrainH(o.x, o.z); for (const f of this.F) { const a = f.a + T * f.v, y = a + Math.PI / 2 + Math.sin(T * 7 + f.a * 9) * .16; f.m.makeRotationY(y).scale(S1.setScalar(f.s)).setPosition(o.x + Math.sin(a) * f.r, g + f.h + Math.sin(T * .7 + f.a * 5) * .5, o.z + Math.cos(a) * f.r); } }
  bergen(o) {
    const W = this.W, i = WRACKS.indexOf(o); W.records.wracks = (W.records.wracks | 0) | 1 << i; W.cash += o.w; W.items = W.items.filter(q => q !== this.kiste); this.I = this.I.filter(q => q !== this.kiste); this.kiste = null; const n = this.zahl; W.audio.coin(); W.audio.good(); W.hud.banner('Schatz geborgen!', `${euro(o.w)} · ${n} von ${WRACKS.length} Wracks`); W.hud.toast(`An Bord der „${o.n}“ lag ${o.f}.`, 5); W.earn?.(100); if (n === WRACKS.length) W.later(5, () => { W.cash += ALLE; W.audio.good(); W.hud.banner('Alle Wracks gefunden!', `Das Museum zahlt dir ${euro(ALLE)}`); W.save(); }); W.save(); this.t = 0;
  }
  /** Boden zeigen, solange die Kamera unter Wasser ist */
  boden() {
    const W = this.W, k = W.cam.position, an = k.y < .2 && !W.title && W.player.car?.tief > .5; if (!an) { if (this.g) { W.items = W.items.filter(q => q !== this.g); this.g = null; } return; }
    A.geo.grund ||= grund(); const X = Math.round(k.x / STELLE / 4) * STELLE * 4, Z = Math.round(k.z / STELLE / 4) * STELLE * 4; if (!this.g || this.gx !== X || this.gz !== Z) { this.gx = X; this.gz = Z; legGrund(A.geo.grund, X, Z); if (!this.g) this.g = { k: 'grund', m: new THREE.Matrix4(), c: [1, 1, 1] }; this.g.m.makeTranslation(X, 0, Z); } if (!W.items.includes(this.g)) W.items.push(this.g);
  }
  aus() { const W = this.W; if (this.ziel) { this.ziel = null; if (!W.mis.cur) { W.hud.goal(''); if (W.hud.markers[0]?.wrack) W.hud.markers = []; } } }
  update(dt) {
    this.boden(); const W = this.W, P = W.player, c = P.car, boot = c?.s.tauch && c.hp > 0 && !P.dead && !W.title && !W.mis.cur && !W.geleit.d; if (boot && !W.act.level && !this.tipp && this.zahl < WRACKS.length && !(c.tief > 1)) { this.tipp = 1; W.later(7, () => { if (P.car === c && !(c.tief > 1)) W.hud.toast('Tauch auf offener See ab: Das Sonar findet versunkene Schiffe mit Schätzen.', 6); }); }
    const an = boot && c.tief > 1.5; if ((this.t -= dt) <= 0) { this.t = .25; const nah = WRACKS.map(o => [dist2(o.x, o.z, W.cam.position.x, W.cam.position.z), o]).sort((a, b) => a[0] - b[0])[0]; if (nah[0] < 170 && W.cam.position.y < 1 && !W.title) { if (this.da !== nah[1]) this.zeig(nah[1]); } else this.weg(); const z = an && WRACKS.map((o, i) => [dist2(o.x, o.z, c.x, c.z), o, i]).filter(q => !this.hat(q[2])).sort((a, b) => a[0] - b[0])[0]; if (!z) this.aus(); else { const [d, o] = z; this.ziel = o; const a = wrap(Math.atan2(o.x - c.x, o.z - c.z) - c.yaw), b = Math.abs(a), wo = b < .3 ? 'voraus' : b > 2.7 ? 'hinter dir' : `${b < 1.1 ? 'vorn ' : b > 2 ? 'hinten ' : ''}${a > 0 ? 'links' : 'rechts'}`, tief = -M.terrainH(o.x, o.z) - c.tief > 11; W.hud.goal(`Sonar: Wrack „<b>${o.n}</b>“`, d < 45 && tief ? 'Direkt unter dir. Tauch tiefer!' : `${Math.round(d / 10) * 10} m ${wo} · ${this.zahl} von ${WRACKS.length} geborgen`); if (!W.hud.markers.length || W.hud.markers[0].wrack) W.hud.markers = [{ x: o.x, z: o.z, y: M.terrainH(o.x, o.z) + 4, h: 3, wrack: 1 }]; } }
    if (this.ziel && an) { const o = this.ziel, d = dist2(o.x, o.z, c.x, c.z); if ((this.pt -= dt) <= 0) { this.pt = clamp(d / 130, .55, 4); W.audio.tone(1240, .5, .05, 'sine', 1190); W.audio.tone(1240, .4, .018, 'sine', 1190, .32); } if (this.da === o && this.kiste) { const n = W.seeschlacht.abstand(c, { x: o.kx, z: o.kz }), h = c.y - o.ky; if (n < 9 && h < 11) this.bergen(o); } }
    if (this.da) this.schwarm(); if (this.da && Math.random() < dt * 9) { const o = this.da, a = Math.random() * 6.28, r = Math.random() * 6; W.fx.emit(o.x + Math.sin(a) * r, M.terrainH(o.x, o.z) + 1 + Math.random() * 2, o.z + Math.cos(a) * r, 0, 1.1 + Math.random(), 0, 3.5, .06, .03, .7, .95, 1, .5, 0); if (this.kiste) W.fx.emit(o.kx + Math.random() - .5, o.ky + .6, o.kz + Math.random() - .5, 0, .5, 0, 1.4, .09, 0, 2.4, 1.6, .4, .9, 0); }
  }
}
