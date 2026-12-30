// Silvester: Boeller, Raketen, Batterien, Vulkane und Wunderkerzen zum Kaufen und Zuenden, dazu grosse Feuerwerke um Mitternacht. Vorrat in records.sil = { Art: Anzahl }
// Netz: Notiz sv:<Art>:<x>:<y>:<z>:<Richtung>:<Zufall>. Aus dem Zufall rechnet jeder dasselbe Feuerwerk.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { bake, box } from './plane.js';
import { clamp, dist2, rng } from './util.js'; import { DRACHE } from './balance.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + ' €', F = (c, r, m = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, 0, t];
/** p: Preis fuer n Stueck. Kennungen nie aendern, sie stehen in Spielstaenden */
export const WARE = [
  { id: 'b', n: 'Böller', t: 'Werfen und weg! Knallt nach zwei Sekunden', p: 50, z: 10, m: 'si_boeller' }, { id: 'k', n: 'Böllerkette', t: 'Dreißig Knaller hintereinander', p: 120, z: 3, m: 'si_kette' },
  { id: 'd', n: 'Riesenböller', t: 'Der lauteste Knall der Insel', p: 300, z: 3, m: 'si_riese' }, { id: 'r', n: 'Rakete', t: 'Steigt hoch und platzt bunt', p: 150, z: 5, m: 'si_rakete' },
  { id: 'v', n: 'Vulkan', t: 'Eine Fontäne aus goldenen Funken', p: 100, z: 3, m: 'si_vulkan' }, { id: 'w', n: 'Wunderkerze', t: 'Funkelt eine halbe Minute in deiner Hand', p: 30, z: 5, m: 'si_kerze' },
  { id: 'a', n: 'Batterie', t: 'Zwanzig Schuss, einmal anzünden', p: 800, z: 1, m: 'si_batterie' }, { id: 'g', n: 'Riesenbatterie', t: 'Sechzig Schuss mit großem Finale', p: 5000, z: 1, m: 'si_batterie', gr: 1.7 }];
const ART = Object.fromEntries(WARE.map(w => [w.id, w])), SHOW = 25000;
const FARBEN = [[2.6, .12, .1], [.12, 2, .2], [.15, .4, 3], [2.8, 1.3, .1], [2.2, .15, 2.2], [.1, 1.7, 2.1], [2.1, 2, 1.9], [2.8, .6, .05]], GOLD = [3.2, 1.35, .22], SORTEN = ['kugel', 'kugel', 'ring', 'weide', 'doppel', 'knister', 'palme', 'herz'];
/** Plaetze der grossen Feuerwerke um Mitternacht, alle ueber dem Wasser oder freiem Land */
const PLAETZE = [[-80, 640], [330, 620], [0, -270], [-1170, 520], [-1130, -700], [-40, -1110], [1270, -950], [1200, 640], [-700, 60]];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Ort eines Funkens nach a Sekunden: Luftwiderstand d, Schwerkraft g. Dieselbe Formel steht im Shader */
const weg = (v, a, d) => v * (1 - Math.exp(-d * a)) / d, fall = (g, a, d) => g * (a / d - (1 - Math.exp(-d * a)) / (d * d));
function modelle() {
  const rot = F(0xc8201c, 120), gelb = F(0xf0b820, 120), blau = F(0x1f4fc0, 110), grau = F(0x6a6a66, 180), holz = F(0xb08a58, 200), weiss = F(0xf0ece0, 150), z = (r, h, y, f, r2 = r) => [new THREE.CylinderGeometry(r2, r, h, 12).translate(0, y, 0), f];
  A.geo.si_boeller = bake([z(.018, .11, .055, rot), z(.0185, .02, .03, gelb), z(.003, .04, .13, grau)]); A.geo.si_riese = bake([z(.045, .2, .1, rot), z(.046, .05, .06, gelb), z(.046, .02, .17, blau), z(.004, .06, .23, grau)]);
  const K = [[box(0, .02, 0, .006, .006, .3), grau]]; for (let i = 0; i < 14; i++) K.push([new THREE.CylinderGeometry(.013, .013, .08, 8).rotateZ(1.57).translate(i % 2 ? .045 : -.045, .02, -.28 + i * .043), i % 3 ? rot : gelb]); A.geo.si_kette = bake(K);
  A.geo.si_rakete = bake([z(.006, .95, .475, holz), z(.035, .26, .86, blau), z(.036, .05, .8, gelb), z(.045, .12, 1.05, rot, .002)]); A.geo.si_vulkan = bake([z(.12, .28, .14, rot, .035), z(.123, .05, .03, gelb, .118), z(.03, .03, .29, grau)]); A.geo.si_kerze = bake([z(.0035, .3, .05, grau), z(.007, .17, .16, F(0x8a8a86, 90))]);
  const B = [[box(0, .14, 0, .22, .14, .22), blau], [box(0, .14, 0, .222, .05, .222), gelb], [box(0, .14, 0, .223, .02, .223), rot]]; for (let i = 0; i < 16; i++) B.push(z(.04, .05, .3, i % 2 ? weiss : rot)), B[B.length - 1][0].translate((i % 4 - 1.5) * .1, 0, ((i >> 2) - 1.5) * .1); A.geo.si_batterie = bake(B);
}
/** Funken, die ganz auf der Grafikkarte fliegen: der Rechner schreibt nur beim Zuenden */
class Funken {
  constructor(scene, N) {
    this.N = N; this.i = 0; this.bis = 0; const g = new THREE.BufferGeometry(); this.b = [['position', 3], ['iV', 3], ['iT', 4], ['iC', 4]].map(([n, k]) => { const a = new THREE.BufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); for (let i = 0; i < N; i++) this.b[2].array[i * 4] = -1e4;
    this.u = { uT: { value: 0 }, uS: { value: 600 } }; this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: 'uniform float uT, uS; attribute vec3 iV; attribute vec4 iT, iC; varying vec3 c; void main(){ float a = uT - iT.x, L = abs(iT.y), d = iT.w; if (a < 0. || a > L) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; c = vec3(0.); return; } float e = (1. - exp(-d * a)) / d; vec3 p = position + iV * e; p.y -= iT.z * (a - e) / d; vec4 v = viewMatrix * vec4(p, 1.); float k = a / L, h = pow(1. - k, 1.3); if (iT.y < 0.) h = k < .45 ? .35 : 2.2 * step(.55, fract(sin(floor(uT * 22.) * 7.13 + iT.x * 91. + iV.x * 13.7) * 437.5)) * (1. - k * .7); float s = iC.w * uS / max(.3, -v.z), m = max(s, 1.6); c = iC.rgb * h * min(1., .35 + s / m) * smoothstep(.3, 1.2, -v.z); gl_PointSize = min(m, 240.); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec3 c; void main(){ float d = max(0., 1. - length(gl_PointCoord * 2. - 1.)); gl_FragColor = vec4(c * (d * d + smoothstep(.55, .9, d) * 1.4), 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 22; this.m.visible = false; scene.add(this.m); this.von = -1; this.n = 0;
  }
  /** t0: Start, L: Leben (negativ: knistert), g: Schwerkraft, d: Luftwiderstand, s: Groesse in Metern */
  neu(x, y, z, vx, vy, vz, t0, L, g, d, r, gr, b, s) { const i = this.i, [p, v, t, c] = this.b, k = i * 3, q = i * 4; p.array[k] = x; p.array[k + 1] = y; p.array[k + 2] = z; v.array[k] = vx; v.array[k + 1] = vy; v.array[k + 2] = vz; t.array[q] = t0; t.array[q + 1] = L; t.array[q + 2] = g; t.array[q + 3] = d; c.array[q] = r; c.array[q + 1] = gr; c.array[q + 2] = b; c.array[q + 3] = s; if (this.von < 0) this.von = i; this.n++; this.i = (i + 1) % this.N; this.bis = Math.max(this.bis, t0 + Math.abs(L)); }
  bild(T, h) { this.m.visible = T < this.bis; this.u.uT.value = T; this.u.uS.value = h; if (this.von < 0) return; const a = this.von, n = Math.min(this.n, this.N), e = Math.min(n, this.N - a); for (const b of this.b) { b.addUpdateRange(a * b.itemSize, e * b.itemSize); if (n > e) b.addUpdateRange(0, (n - e) * b.itemSize); b.needsUpdate = true; } this.von = -1; this.n = 0; }
}
export class Silvester {
  constructor(W) { this.W = W; modelle(); this.klein = !!W.q.small; this.f = new Funken(W.e.scene, this.klein ? 6000 : 16000); this.O = []; this.Q = []; this.hand = ''; this.nr = 0; this.at = 5; this.zu = 0; this.lt = null; this.cz = -1; this.kz = {}; }
  get d() { const r = this.W.records; if (!r.sil || typeof r.sil !== 'object' || Array.isArray(r.sil)) r.sil = {}; return r.sil; }
  jetzt() { return new Date(); }
  /** vom 27. Dezember bis zum 6. Januar feiert die ganze Insel */
  saison() { const d = this.jetzt(), m = d.getMonth(), t = d.getDate(); return m === 11 && t > 26 || m === 0 && t < 7; }
  jahr() { const d = this.jetzt(); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); }
  spaeter(t, f) { this.Q.push({ t: this.W.time + t, f }); }
  // ---- Klang: weit weg kommt der Knall spaeter und dumpfer
  knall(x, y, z, v, weit) { const W = this.W, c = W.cam.position, d = Math.hypot(x - c.x, y - c.y, z - c.z); if (d > weit) return; const a = v * (1 - d / weit) ** 1.5 * (W.raum.an ? .3 : 1), f = 2600 / (1 + d / 90); this.spaeter(d / 343, () => { const T = W.time; if (T - (this.kt || 0) < .035) return; this.kt = T; W.audio.noise(.3 + Math.min(.7, d / 500), f, 'lowpass', a, .7, 110); if (a > .05) W.audio.tone(105, .28, a * .7, 'sine', 36); }); }
  pfeif(x, z, t) { const a = this.W.audio.at(x, z, 260) * .1; this.W.audio.tone(650 + R() * 300, t, a, 'sine', 2300); this.W.audio.noise(t * .8, 1800, 'bandpass', a * 1.6, 1.2, 3800); }
  // ---- eine Bluete am Himmel
  bluete(x, y, z, T, r, gr = 1, art = SORTEN[r() * SORTEN.length | 0], n0) {
    const f = this.f, c = FARBEN[r() * FARBEN.length | 0], c2 = FARBEN[r() * FARBEN.length | 0], n = n0 || (this.klein ? 46 : 105) * (gr > 1.3 ? 1.3 : 1) | 0, V = 40 * gr, dr = r() * 6.28, ne = (r() - .5) * 1.4, spur = art === 'weide' || art === 'palme' ? this.klein ? 5 : 8 : this.klein ? 2 : 4;
    for (let i = 0; i < n; i++) {
      let a = r() * 6.283, u = r() * 2 - 1, q = Math.sqrt(1 - u * u), vx = Math.cos(a) * q, vy = u, vz = Math.sin(a) * q, v = V * (.86 + r() * .16), L = 1.5 + r() * .8, g = 3.4, d = 1.5, s = .72 * gr, C = c;
      if (art === 'ring' || art === 'herz') { a = i / n * 6.283; let X = Math.cos(a), Y = Math.sin(a); if (art === 'herz') { X = Math.sin(a) ** 3; Y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16; C = [3, .12, .4]; g = 1.6; } const Z = art === 'ring' ? Y * Math.sin(ne) : 0, H = art === 'ring' ? Y * Math.cos(ne) : Y; vx = X * Math.cos(dr) - Z * Math.sin(dr); vy = H; vz = X * Math.sin(dr) + Z * Math.cos(dr); v = V; if (art === 'ring' && i % 3 === 0) { v *= .45; C = c2; } }
      else if (art === 'weide') { C = GOLD; v *= .8; L = 3 + r(); g = 6; d = 1.7; s *= .85; } else if (art === 'palme') { const k = Math.floor(r() * 9) / 9 * 6.283; vx = Math.cos(k) * .8; vz = Math.sin(k) * .8; vy = .5 + r() * .12; v = V * (.5 + r() * .7); L = 2.4 + r() * .5; g = 8; C = r() < .8 ? GOLD : c; } else if (art === 'doppel' && i % 2) { v *= .5; C = c2; } else if (art === 'knister') { L = -(1.9 + r() * .9); C = i % 2 ? [3.4, 3, 2] : c; }
      for (let k = 0; k < spur; k++) { const h = (1 - k / spur) ** 1.5; f.neu(x, y, z, vx * v, vy * v, vz * v, T + k * .045, L, g, d, C[0] * h, C[1] * h, C[2] * h, s * (1 - k / spur * .55)); }
    }
    for (let i = 0; i < 5; i++) f.neu(x, y, z, 0, 0, 0, T, .22, 0, 1, 6, 5, 4, 7 * gr); { const C = art === 'weide' || art === 'palme' ? GOLD : c; for (let i = 0; i < 3; i++) f.neu(x, y, z, 0, 0, 0, T, 1.1, 0, 1, C[0] * .012, C[1] * .012, C[2] * .012, 60 * gr); }
  }
  /** ein Schuss: steigt mit Schweif auf und platzt. h: Hoehe */
  schuss(x, y, z, h, r, gr = 1, art) {
    const W = this.W, T = W.time, g = 9, d = .5, t = 1.15 + h / 75, vy = (h + fall(g, t, d)) / ((1 - Math.exp(-d * t)) / d), vx = (r() - .5) * h * .16, vz = (r() - .5) * h * .16, X = x + weg(vx, t, d), Y = y + h, Z = z + weg(vz, t, d), n = this.klein ? 9 : 18; const r2 = rng(r() * 1e9 | 0);
    for (let i = 0; i < n; i++) { const a = t * i / n, px = x + weg(vx, a, d), py = y + weg(vy, a, d) - fall(g, a, d), pz = z + weg(vz, a, d); this.f.neu(px, py, pz, (R() - .5) * 1.5, -2, (R() - .5) * 1.5, T + a, .5 + R() * .3, 2, 1, 3.4, 1.8, .6, .22); } for (let k = 0; k < 4; k++) this.f.neu(x, y, z, vx, vy, vz, T + k * .025, t - k * .025, g, d, 5, 3.6, 1.8, .4);
    if (dist2(x, z, W.cam.position.x, W.cam.position.z) < 200) this.pfeif(x, z, t); this.spaeter(t, () => { this.bluete(X, Y, Z, W.time, r2, gr, art); this.knall(X, Y, Z, .5 * Math.min(1.3, gr), 1000); if (R() < .4) this.jubel(x, z); });
  }
  /** Leute in der Naehe bleiben stehen und jubeln */
  jubel(x, z) { const W = this.W, G = W.gesten; if (W.act.level || W.raum.an || G.leute.length > 5) return; let n = 0; for (const o of W.act.peds) { if (dist2(o.h.x, o.h.z, x, z) > 45 || o.net || o.amb || o.zu || o.mit || o.st !== 'walk' || R() < .5) continue; o.st = 'halt'; o.pt = 1e3; G.leute = G.leute.filter(l => l.o !== o); G.leute.push({ o, w: R(), t: 3 + R() * 2, a: ['cheer', 'up', 'excited'][R() * 3 | 0] }); if (++n > 2) break; } }
  weg(x, z, r) { for (const o of this.W.act.peds) if (!o.net && !o.amb && (o.st === 'walk' || o.st === 'halt') && dist2(o.h.x, o.h.z, x, z) < r) { o.st = 'flee'; o.t = 2.5 + R() * 2; o.from = { x, z }; } }
  peng(x, y, z, gr) {
    const W = this.W, X = W.fx, d = dist2(x, z, W.player.x, W.player.z); X.flash(x, y + .4, z, 26 * gr, 0xffd9a0); const n = (this.klein ? 14 : 30) * Math.min(2, gr) | 0; for (let i = 0; i < n; i++) { const a = R() * 6.28, v = (3 + R() * 6) * Math.sqrt(gr); this.f.neu(x, y + .05, z, Math.cos(a) * v, R() * 6 * Math.sqrt(gr), Math.sin(a) * v, W.time, .25 + R() * .4, 9, 1.4, 5, 3.4, 1.4, .07); } this.f.neu(x, y + .1, z, 0, 0, 0, W.time, .12, 0, 1, 8, 6, 4, 1.4 * gr);
    for (let i = 0; i < 4 * gr; i++) X.smoke(x + (R() - .5) * gr, y + .2, z + (R() - .5) * gr, gr, .8); this.knall(x, y, z, .75 * Math.min(1.6, gr), 200 * gr); if (d < 14 * gr) W.shake(.12 * gr * (1 - d / (14 * gr)));
  }
  // ---- Zuenden. fern: von einem Mitspieler
  zuend(id, x, y, z, yaw, s) {
    const W = this.W, r = rng(s | 0), q = { id, x, y, z, yaw, s, t: 0, r, vx: 0, vy: 0, vz: 0, dr: 0, n: 0 }; if (this.O.length > 40) this.O.shift(); if (id === 'S') return this.show(x, y, z, 60, s, 1);
    if (id === 'b' || id === 'd') { const v = id === 'b' ? 9 : 7; q.vx = Math.sin(yaw) * v; q.vz = Math.cos(yaw) * v; q.vy = 4; q.y = y + 1.5; } this.O.push(q); W.audio.noise(.5, 5200, 'highpass', W.audio.at(x, z, 30) * .12, .6);
  }
  benutzen() {
    const W = this.W, P = W.player, id = this.hand, a = ART[id], d = this.d; if (P.cd > 0 || !a) return; P.cd = .55; if (W.raum.an) return W.hud.toast('Doch nicht drinnen! Geh dafür nach draußen.', 3); if (!(d[id] > 0)) { this.nimm(''); return W.hud.toast(`${a.n}: alles verschossen. Neue gibt es im Handy bei Silvester.`, 3.5); }
    d[id]--; const s = R() * 1e9 | 0, yaw = W.camYaw, wurf = id === 'b' || id === 'd', w = id === 'w', D = wurf || w ? .4 : id === 'g' ? 2.4 : 1.6; P.yaw = yaw; if (wurf) { P.h.wurf(); W.audio.swing(); } const los = () => { let p = { x: P.x + Math.sin(yaw) * D, z: P.z + Math.cos(yaw) * D }; M.pushOut(p, .25, P.y + .1, P.y + 1.2); let y = M.groundH(p.x, p.z, P.y + 1); if (Math.abs(y - P.y) > 1.6) { p = { x: P.x, z: P.z }; y = P.y; } if (wurf) y = P.y; if (w) this.kerze = W.time + 30; else { this.zuend(id, p.x, y, p.z, yaw, s); } W.net.note(`sv:${id}:${p.x.toFixed(1)}:${y.toFixed(1)}:${p.z.toFixed(1)}:${yaw.toFixed(2)}:${s}`); };
    if (wurf) W.later(.27, los); else los(); if (!w && !wurf) W.hud.toast('Lunte brennt, geh ein Stück weg!', 2.5); this.sp = 3;
  }
  netz(o, a) { const W = this.W, id = a[1], n = a.slice(2).map(Number); if (id !== 'S' && !Object.hasOwn(ART, id) || n.length < 5 || n.slice(0, 5).some(v => !Number.isFinite(v)) || Math.abs(n[0]) > 1700 || Math.abs(n[2]) > 1700 || Math.abs(n[1]) > 400) return; const k = this.kz[o.id] ||= { t: 0, s: -1e9 }; if (W.time - k.t < .3 || id === 'S' && W.time - k.s < 60) return; k.t = W.time; if (id === 'S') { k.s = W.time; W.hud.toast(`${o.name} zündet ein großes Feuerwerk!`, 4); } if (id === 'w') { o.kerze = W.time + 30; return; } if (dist2(n[0], n[2], W.player.x, W.player.z) < 1000) this.zuend(id, n[0], n[1], n[2], n[3], n[4]); }
  nimm(id) { this.hand = id; if (id) this.W.player.weapon = 0; }
  /** Zeichen oben links: was liegt in der Hand? */
  get name() { return this.hand && !this.W.mis.cur ? `${ART[this.hand].n} (${this.d[this.hand] || 0})` : ''; }
  schritt(q, dt) {
    const W = this.W, T = W.time, f = this.f; q.t += dt; const { id, x, y, z, r } = q, funke = (n, h, v) => { for (let i = 0; i < n; i++) f.neu(q.x, q.y + h, q.z, (R() - .5) * v, R() * v, (R() - .5) * v, T, .2 + R() * .25, 6, 1.5, 5, 3, 1, .035); };
    if (id === 'b' || id === 'd') {
      if (!q.lieg) { q.vy -= 12 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; q.dr += dt * 11; const p = { x: q.x, z: q.z }; if (M.pushOut(p, .08, q.y, q.y + .1)) { q.x = p.x; q.z = p.z; q.vx *= -.3; q.vz *= -.3; } const g = Math.max(-.2, M.groundH(q.x, q.z, q.y + .6)); if (q.y < g + .03) { q.y = g + .03; if (g < .05 && M.terrainH(q.x, q.z) < -.1) { W.fx.gischt(q.x, .1, q.z, 0, 2, 0, .5, .2, .4, .5); return false; } q.vy *= -.3; q.vx *= .5; q.vz *= .5; if (Math.abs(q.vy) < .6) { q.lieg = 1; q.dr = 1.57; } } } if ((q.f = (q.f || 0) + dt) > .04) { q.f = 0; funke(1, .1, 1.5); } if (q.t > 2.2 && !q.w) { q.w = 1; this.weg(q.x, q.z, id === 'd' ? 22 : 9); } if (q.t < (id === 'd' ? 3.4 : 2.5)) return true; this.peng(q.x, q.y, q.z, id === 'd' ? 3 : 1); return false;
    }
    if (q.t < 2) { if ((q.f = (q.f || 0) + dt) > .05) { q.f = 0; funke(2, id === 'r' ? .75 : id === 'k' ? .05 : .32, 1.4); } return true; }
    if (id === 'k') { if (!q.w) { q.w = 1; this.weg(x, z, 10); } if (q.t > 2 + q.n * .085) { const i = q.n++, a = Math.sin(q.yaw), c = Math.cos(q.yaw), l = (i % 14) * .05 - .3; this.f.neu(x + a * l, y + .1, z + c * l, 0, 0, 0, T, .09, 0, 1, 8, 6, 4, .8); this.knall(x, y, z, .4, 150); for (let j = 0; j < (this.klein ? 4 : 9); j++) f.neu(x + a * l, y + .05, z + c * l, (R() - .5) * 9, R() * 5, (R() - .5) * 9, T, .2 + R() * .3, 9, 1.4, 5, 3.2, 1.2, .05); if (i % 3 === 0) { W.fx.flash(x, y + .4, z, 14, 0xffd9a0); W.fx.smoke(x + a * l, y + .15, z + c * l, .8, .8); } } return q.n < 30; }
    if (id === 'r') { this.schuss(x, y + .8, z, 52 + r() * 22, r, 1.1); return false; }
    if (id === 'v') { const n = this.klein ? 3 : 7, e = q.t > 12 ? 1.5 : 1; q.f = (q.f || 0) + dt; while (q.f > .03) { q.f -= .03; for (let i = 0; i < n; i++) { const a = R() * 6.28, v = R() * 1.5 * e; f.neu(x, y + .3, z, Math.cos(a) * v, (6 + R() * 3.2) * e, Math.sin(a) * v, T, i % 3 ? .9 + R() * .5 : -(1.2 + R() * .4), 9, .5, 5.4, 2.6 + R(), .8, .075); } } if ((q.l = (q.l || 0) - dt) <= 0) { q.l = .12; W.fx.flash(x, y + 1.6, z, 22 + R() * 8, 0xffb050); W.audio.noise(.2, 4200, 'highpass', W.audio.at(x, z, 45) * .16, .5); } return q.t < 15; }
    const gross = id === 'g', N = gross ? 60 : 20, tk = gross ? .75 : 1.05; if (q.t > 2 + q.n * tk * (gross && q.n > 45 ? .86 : 1)) { const i = q.n++; this.schuss(x + (r() - .5) * .3, y + .4, z + (r() - .5) * .3, (gross ? 48 : 34) + r() * 18, r, gross ? .95 + (i > 45 ? .3 : 0) : .72); W.fx.flash(x, y + .6, z, 18, 0xffb870); W.fx.smoke(x, y + .5, z, 1.2, .8); W.audio.tone(130, .14, W.audio.at(x, z, 90) * .4, 'sine', 50); } return q.n < N;
  }
  /** Zahl am Himmel, zur Kamera gedreht */
  zahl(txt, x, y, z, gr) { const c = document.createElement('canvas'), w = c.width = 84, h = c.height = 26, g = c.getContext('2d', { willReadFrequently: true }), W = this.W, k = W.cam.position; g.font = '800 27px Archivo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(txt, w / 2, h / 2 + 1, w); const D = g.getImageData(0, 0, w, h).data, l = Math.hypot(x - k.x, z - k.z) || 1, rx = -(z - k.z) / l, rz = (x - k.x) / l, C = GOLD, T = W.time; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (D[(j * w + i) * 4 + 3] < 130 || this.klein && (i + j) % 2) continue; const u = (i - w / 2) * 2.1 * gr, v = (h / 2 - j) * 2.1 * gr; this.f.neu(x, y, z, rx * u, v, rz * u, T, 4.2 + R() * .7, .8, 1.5, C[0], C[1], C[2], .75 * gr); } this.knall(x, y, z, .9, 1400); }
  /** grosses Feuerwerk ueber einer Stelle */
  show(x, y, z, dauer, s, nah) {
    const r = rng(s | 0), k = this.klein ? 1.5 : 1, h0 = nah ? 62 : 95, gr = nah ? 1.25 : 1.9, br = nah ? 60 : 130, eins = (t, a, hh, art, g = gr) => { const r2 = rng(r() * 1e9 | 0), px = x + a; this.spaeter(t, () => this.schuss(px, y, z + (r2() - .5) * 30, hh, r2, g, art)); };
    for (let t = 0; t < dauer - 8;) { const w = r(); if (w < .14) { const art = r() < .5 ? 'palme' : 'weide'; for (let i = -2; i < 3; i++) eins(t + Math.abs(i) * .12, i * br * .24, h0 + 12, art, gr * .8); t += 2.4 * k; } else if (w < .22) { eins(t, 0, h0 + 25, 'herz', gr * 1.3); t += 1.8 * k; } else { eins(t, (r() - .5) * br, h0 + r() * h0 * .6); t += (.45 + r() * .5) * k; } }
    for (let i = 0; i < (this.klein ? 10 : 22); i++) eins(dauer - 7 + i * (this.klein ? .45 : .2), (r() - .5) * br, h0 + r() * h0 * .5); this.spaeter(dauer, () => this.zahl(String(this.jahr()), x, y + h0 * 1.25, z, nah ? 1 : 1.7));
  }
  /** Feuerwerk an den Plaetzen, die man von hier sieht */
  stadt(dauer, s) { const W = this.W, P = W.cam.position, L = PLAETZE.map((p, i) => [dist2(p[0], p[1], P.x, P.z), p, i]).filter(q => q[0] < 1100).sort((a, b) => a[0] - b[0]).slice(0, this.klein ? 1 : 2); for (const [, p, i] of L) this.show(p[0], Math.max(2, M.terrainH(p[0], p[1])), p[1], dauer, s + i * 77); }
  /** drei grosse Feuerwerke nacheinander, immer dort, wo man gerade ist */
  drache() { const W = this.W; if (W.cash < DRACHE || this.zu > W.time) return; W.cash -= DRACHE; W.audio.coin(); for (let i = 0; i < 3; i++) W.later(i * 63 + .05, () => { if (!W.title) this.grosses(1); }); this.zu = W.time + 200; W.later(.4, () => W.hud.banner('Drachenfeuerwerk!', 'Drei Minuten lang')); }
  grosses(frei) { const W = this.W, P = W.player; if (!frei) { if (W.cash < SHOW || this.zu > W.time) return; W.cash -= SHOW; this.zu = W.time + 90; W.audio.coin(); } const x = P.x + Math.sin(W.camYaw) * 130, z = P.z + Math.cos(W.camYaw) * 130, y = Math.max(1, M.groundH(x, z)), s = R() * 1e9 | 0; this.zuend('S', x, y, z, 0, s); W.net.note(`sv:S:${x.toFixed(1)}:${y.toFixed(1)}:${z.toFixed(1)}:0:${s}`); W.hud.banner('Großes Feuerwerk!', 'Schau nach oben'); W.save(0); }
  // ---- jeden Tick
  uhr(dt) {
    const W = this.W, t = W.e.sky.t; if (!this.saison() || W.mis.cine) { this.lt = t; return; }
    { /* echte Mitternacht am 31. Dezember: Countdown und das groesste Feuerwerk */ const d = this.jetzt(), s = d.getSeconds(); if (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() === 59 && s >= 50 && s !== this.cz) { this.cz = s; this.echt = 1; W.hud.banner(String(60 - s), 'Gleich ist Neujahr!'); W.audio.tone(880, .16, .2, 'square'); } else if (this.echt && d.getMonth() === 0) { this.echt = 0; W.hud.banner(`Frohes neues Jahr ${this.jahr()}!`, 'Schau in den Himmel'); W.audio.good(); this.stadt(180, d.getFullYear()); this.lt = t; return; } }
    if (this.lt !== null && this.lt > 23 && t < 1) { W.hud.banner('Prosit Neujahr!', 'Feuerwerk über Kaldera'); this.stadt(75, Date.now() / 6e5 | 0); } this.lt = t;
    if (W.night < .5 || W.raum.an || (this.at -= dt) > 0) return; this.at = (this.klein ? 7 : 4) + R() * 7; /* ueberall auf der Insel wird geknallt */ const P = W.player, w = R() * 6.28, d = 130 + R() * 330, x = P.x + Math.sin(w) * d, z = P.z + Math.cos(w) * d, y = M.groundH(x, z); if (y < 1) return; if (R() < .3) for (let i = 0; i < 6; i++) this.spaeter(i * (.1 + R() * .12), () => this.knall(x, y, z, .35, 520)); else this.schuss(x, y + 1, z, 45 + R() * 30, rng(R() * 1e9 | 0), .9);
  }
  update(dt) {
    const W = this.W, P = W.player, T = W.time; if (W.title) { this.O = []; this.Q = []; return; } this.uhr(dt); if (this.Q.length) { const D = this.Q.filter(q => q.t <= T); if (D.length) { this.Q = this.Q.filter(q => q.t > T); for (const q of D) q.f(); } } this.O = this.O.filter(q => this.schritt(q, dt)); if (this.sp > 0 && (this.sp -= dt) <= 0) W.save(0);
    { const h = P.h, k = this.hand && !P.weapon && !P.car && !P.dead && !W.mis.cur && P.state === 'foot' && ['b', 'd', 'r', 'w'].includes(this.hand) || this.kerze > T && !P.weapon && !P.car ? this.kerze > T ? 'si_kerze' : ART[this.hand].m : null; if (k) { if (!h.traegt || h.traegt.startsWith('si_')) h.traegt = k; } else if (h.traegt?.startsWith('si_')) h.traegt = null; if (this.kerze > T && h.traegt === 'si_kerze') this.funkel(h, dt, 1); }
    for (const o of W.net.others) if (o.kerze) { if (o.kerze < T || !o.h) { o.kerze = 0; if (o.h) o.h.traegt = null; } else if (o.h.show) { o.h.traegt = 'si_kerze'; this.funkel(o.h, dt); } }
    this.f.bild(T, W.e.canvas.height);
  }
  funkel(h, dt, ich) { const e = h.hand?.elements; if (!e || (h.fk = (h.fk || 0) + dt) < .03) return; h.fk = 0; const x = e[12] + e[4] * .2, y = e[13] + e[5] * .2, z = e[14] + e[6] * .2, T = this.W.time; for (let i = 0; i < (this.klein ? 5 : 10); i++) { const a = R() * 6.28, u = R() * 2 - 1, q = Math.sqrt(1 - u * u), v = 1.5 + R() * 2; this.f.neu(x, y, z, Math.cos(a) * q * v, u * v, Math.sin(a) * q * v, T, .12 + R() * .18, 3, 3, 5, 3.6, 1.8, .022); } this.f.neu(x, y, z, 0, 0, 0, T, .08, 0, 1, 5, 4, 2.6, .16); if (ich && R() < .2) this.W.fx.flash(x, y, z, 5, 0xffd090); }
  zeichnen(put) { const c = this.W.cam.position; for (const q of this.O) { const a = ART[q.id]; if (!a || dist2(q.x, q.z, c.x, c.z) > 90) continue; const w = q.id === 'b' || q.id === 'd'; put(a.m, _m.compose(_p.set(q.x, q.y, q.z), _q.setFromEuler(_e.set(w ? q.dr : 0, q.yaw, 0, 'YXZ')), _s.setScalar(a.gr || (w ? 1.3 : 1)))); } }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, d = this.d, neu = () => S.handy('silvester'); n.append(el('p', 'text', `Kaufen, in die Hand nehmen und mit dem Schlagknopf anzünden. ${this.saison() ? 'Um Mitternacht im Spiel gibt es ein großes Feuerwerk.' : ''}`));
    const L = WARE.filter(a => d[a.id] > 0); if (L.length) { n.append(el('h3', '', 'Deine Tasche')); for (const a of L) row(`${a.n}, ${d[a.id]} Stück`, this.hand === a.id ? 'In deiner Hand. Antippen zum Einstecken' : 'In die Hand nehmen', () => { if (this.hand === a.id) { this.nimm(''); return neu(); } this.nimm(a.id); W.audio.click(); S.close(); W.hud.toast(`${a.n} in der Hand. Schlagen zündet an.`, 4); }); }
    n.append(el('h3', '', 'Kaufen')); for (const a of WARE) row(`${a.z > 1 ? `${a.z} × ` : ''}${a.n} · ${euro(a.p)}`, W.cash < a.p ? 'Dafür reicht dein Geld nicht' : a.t, () => { if (W.cash < a.p) return; W.cash -= a.p; d[a.id] = Math.min(999, (d[a.id] | 0) + a.z); W.audio.coin(); W.save(0); neu(); }, W.cash < a.p);
    const zu = this.zu > W.time; row(`Großes Feuerwerk · ${euro(SHOW)}`, zu ? `Wird aufgebaut, noch ${Math.ceil(this.zu - W.time)} s` : W.cash < SHOW ? 'Dafür reicht dein Geld nicht' : 'Eine Minute Feuerwerk am Himmel, alle sehen es', () => { S.close(); this.grosses(); }, zu || W.cash < SHOW);
    row(`Drachenfeuerwerk · ${euro(DRACHE)}`, zu ? `Wird aufgebaut, noch ${Math.ceil(this.zu - W.time)} s` : W.cash < DRACHE ? 'Für alle, die schon alles haben' : 'Drei Minuten lang der ganze Himmel, alle sehen es', () => { S.close(); this.drache(); }, zu || W.cash < DRACHE);
  }
}
