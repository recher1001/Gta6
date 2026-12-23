import * as THREE from 'three';
import { A } from './assets.js';
import { modelMaterial, bladeMaterial, GR } from './materials.js';
import { clamp, fbm } from './util.js';
import { props, lawns, paths } from './city.js';
import * as M from './world_map.js';
import { G } from './materials.js';
// Alle Requisiten werden instanziert; jede Kamerabewegung waehlt nur die sichtbaren aus.
const FAR = { grass: 40, vine: 90, vine_l: 170, bench: 90, bin: 70, cafe: 110, crate: 100, barrel: 100, lounger: 130, parasol: 260, bollard: 90, ac: 170, chimney: 190, antenna: 260, tank: 220, tlight: 200, lamp: 230, hwlamp: 330, busstop: 160, kiosk: 180, stall: 160, oleander: 220, shrub: 200, rock: 320, olive: 150, plane: 170, palm: 230, pine0: 260, pine1: 260, cypress: 120, olive_l: 480, plane_l: 480, palm_l: 520, cypress_l: 620, pine0_l: 820, pine1_l: 820, container: 500, sailboat: 700, fishboat: 600, buoy: 400, planter: 110, nets: 110, r_oldw: 120, r_oldb: 170, r_oldg: 75, r_clw: 150, r_clb: 190, r_clg: 80, r_hot: 95, r_cur: 130, r_curb: 130, r_conc: 150, r_brw: 140, r_shop: 110, r_door: 90, r_lob: 160, r_lob2: 160, r_rohr: 70, r_klima: 90, r_blum: 75, bar: 260, volley: 200, guard: 340 };
const NOSH = { r_cur: 1, r_curb: 1, r_rohr: 1, r_blum: 1, r_brw: 1, grass: 1, vine: 1, bollard: 1, ac: 1, antenna: 1, buoy: 1 }, FOL = k => k.endsWith('_l') || k === 'oleander' || k === 'shrub' || k === 'grass';
export class Pool { // dynamischer Instanz-Topf
  constructor(scene, geo, mat, max, shadow = true) { const g = geo.clone(); this.inst = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).fill(1), 4); this.inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInst', this.inst); this.m = new THREE.InstancedMesh(g, mat, max); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.castShadow = shadow; this.m.receiveShadow = true; this.m.count = 0; this.nS = -1; { const m = this.m; m.onBeforeShadow = () => { if (this.nS >= 0) { m.count = this.nS; } }; m.onAfterShadow = () => { m.count = this.n; }; } this.max = max; this.n = 0; scene.add(this.m); }
  begin() { this.n = 0; }
  add(e, r, g, b, w) { if (this.n >= this.max) return; this.m.instanceMatrix.array.set(e, this.n * 16); const o = this.n++ * 4, a = this.inst.array; a[o] = r; a[o + 1] = g; a[o + 2] = b; a[o + 3] = w; }
  end() { const m = this.m; m.count = this.n; m.visible = this.n > 0; if (!this.n) return; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, this.n * 16); m.instanceMatrix.needsUpdate = true; this.inst.clearUpdateRanges(); this.inst.addUpdateRange(0, this.n * 4); this.inst.needsUpdate = true; }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
const STEM = { pine0: [.24, 6.3, 820], pine1: [.24, 7.8, 820], palm: [.2, 6.9, 520], plane: [.2, 3.9, 480], olive: [.18, 2.2, 480], cypress: [.15, 1.2, 620] }; // Fernstaemme: [Radius, Hoehe, Sichtweite]
function stemGeo() { const g = new THREE.CylinderGeometry(.7, 1, 1, 5, 1, true).translate(0, .5, 0); g.deleteAttribute('uv'); const src = A.geo.pine0, n = g.attributes.position.count; for (const k in src.attributes) if (!g.attributes[k]) { const a = src.attributes[k], C = a.array.constructor, o = new C(n * a.itemSize); for (let i = 0; i < n; i++) for (let j = 0; j < a.itemSize; j++) o[i * a.itemSize + j] = a.array[j]; g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); } return g; }
export class Props {
  constructor(scene, q) {
    this.scene = scene; this.solid = modelMaterial(); this.leaf = modelMaterial({ foliage: true }); this.sets = []; this.q = q; this.stems = new Pool(scene, stemGeo(), this.solid, 1600, false);
    for (const k in props) { const geo = A.geo[k]; if (!geo) { console.warn('kein Modell', k); continue; } const L = props[k]; if (k === 'rock') M.setRocks(L, geo.attributes.position.array, geo.index.array); const rad = geo.boundingSphere.radius, cy = geo.boundingSphere.center.y; for (const p of L) { _m.compose(_p.set(p.x, p.y, p.z), _q.setFromAxisAngle(UP, p.r), _s.set(p.s * (p.wx || 1), p.s * (p.hy || 1), p.s)); p.e = new Float32Array(_m.elements); p.c ||= FOL(k) ? tint(p) : [1, 1, 1]; if (STEM[k]) { const [w, h] = STEM[k]; _m.compose(_p, _q, _s.set(p.s * w, p.s * h, p.s * w)); p.se = new Float32Array(_m.elements); } }
      const bucket = new Map(); for (const p of L) { const b = Math.floor(p.x / 60) + '_' + Math.floor(p.z / 60); (bucket.get(b) || bucket.set(b, { x: Math.floor(p.x / 60) * 60 + 30, z: Math.floor(p.z / 60) * 60 + 30, l: [] }).get(b)).l.push(p); }
      this.sets.push({ k, L, rad, cy, far: FAR[k] || 900, pool: new Pool(scene, geo, FOL(k) ? this.leaf : this.solid, Math.min(L.length, 1500), !NOSH[k]), b: [...bucket.values()], dyn: k === 'tlight' || L.some(p => p.bob) }); }
    this.cells = new Map(); this.grass = new Pool(scene, bladeGeo(), bladeMaterial(), 9000, false); this.last = new THREE.Vector4(1e9); this.t = 0;
  }
  update(cam, dt, force) {
    const c = cam.position; this.t += dt; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const dk = this.q.dist; const T = G.uTime.value;
    this.stems.begin();
    for (const s of this.sets) { const P = s.pool, far = s.far * dk, sf = STEM[s.k] ? STEM[s.k][2] * dk : far; P.begin();
      const RS = (this.q.shadowR || 60) + 78; for (let ps = 0; ps < 2; ps++) { if (ps) P.nS = P.n; for (const b of s.b) { const bd = Math.hypot(b.x - c.x, b.z - c.z); if (bd > sf + 45 || (bd < RS) === !!ps) continue; if (bd > 90) { sph.center.set(b.x, c.y, b.z); sph.radius = 60 + s.rad + Math.abs(c.y - 20); if (!fr.intersectsSphere(sph)) continue; }
        for (const p of b.l) { if (p.off) continue; const dx = p.x - c.x, dz = p.z - c.z, d = dx * dx + dz * dz; if (d > sf * sf) continue; if (d > 45 * 45) { sph.center.set(p.x, p.y + s.cy * p.s, p.z); sph.radius = s.rad * p.s + 1; if (!fr.intersectsSphere(sph)) continue; } if (d > far * far) { this.stems.add(p.se, 1, 1, 1, 0); continue; } let w = 0; if (p.sig !== undefined) w = 8 * M.lightState(p.sig, p.ns); if (p.bob) p.e[13] = p.y + Math.sin(T * .9 + p.x) * .12 * p.bob; P.add(p.e, p.c[0], p.c[1], p.c[2], w); } } }
      P.end(); }
    this.stems.end(); if (this.q.grass) this.updGrass(c); else this.grass.m.visible = false;
  }
  // Gras: Zellen von 8 m werden einmal berechnet und dann nur noch kopiert
  cell(ci, cj) {
    const key = ci * 4096 + cj; let a = this.cells.get(key); if (a) return a; const C = 8, S = .62, n = Math.ceil(C / S), x0 = ci * C, z0 = cj * C, o = [], h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, city = M.inCity(x0 + 4, z0 + 4, 14), L = city ? lawns.filter(l => l[0] < x0 + C && l[2] > x0 && l[1] < z0 + C && l[3] > z0) : [], W = city ? paths.filter(l => l[0] < x0 + C && l[2] > x0 && l[1] < z0 + C && l[3] > z0) : [], nb = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = ci * 57 + i, w = cj * 57 + j, k = h(q, w), k2 = h(w + 31, q), x = x0 + (i + k) * S, z = z0 + (j + k2) * S; let y, len, c;
      if (L.length && L.some(l => x > l[0] + .1 && x < l[2] - .1 && z > l[1] + .1 && z < l[3] - .1)) { if (W.some(l => x > l[0] - .12 && x < l[2] + .12 && z > l[1] - .12 && z < l[3] + .12)) continue; if (M.near(x, z, .3, nb).some(b => x > b.x0 - .1 && x < b.x1 + .1 && z > b.z0 - .1 && z < b.z1 + .1)) continue; y = L[0][4]; len = .34 + k2 * .16; c = [.115, .17, .042]; }
      else { if (M.inCity(x, z, 1.5) || M.roadDist(x, z) < 1) continue; y = M.terrainH(x, z); if (y < 2.9 || y > 104 || z > 415 && x > -800) continue; const sl = Math.abs(M.terrainH(x + 1.5, z) - y) + Math.abs(M.terrainH(x, z + 1.5) - y); if (sl > .85) continue; const d = fbm(x * .05 + 9, z * .05, 3); if (d < .4 + k * .12) continue; const dry = clamp((fbm(x * .021, z * .021 + 40, 2) - .36) * 3.4); len = .45 + k2 * .75 * (d + .3); c = [.12 + dry * .16, .165 + dry * .07, .042 + dry * .035]; }
      const v = .78 + h(q, w + 5) * .44, r = k * 6.283, s = 1.05 + k2 * .3; o.push(Math.cos(r) * s, 0, -Math.sin(r) * s, 0, 0, len, 0, 0, Math.sin(r) * s, 0, Math.cos(r) * s, 0, x, y - .02, z, 1, c[0] * v, c[1] * v, c[2] * v); }
    a = new Float32Array(o); if (this.cells.size > 260) this.cells.clear(); this.cells.set(key, a); return a;
  }
  updGrass(c) {
    const g = this.grass, R = this.q.grassR, C = 8; GR.uGR.value = R; if (Math.hypot(c.x - this.last.x, c.z - this.last.z) < 1.5) return; this.last.x = c.x; this.last.z = c.z; g.begin(); if (c.y - M.terrainH(c.x, c.z) < 45) for (let i = Math.floor((c.x - R) / C); i <= Math.floor((c.x + R) / C); i++) for (let j = Math.floor((c.z - R) / C); j <= Math.floor((c.z + R) / C); j++) { if (Math.hypot(i * C + 4 - c.x, j * C + 4 - c.z) > R + 6) continue; const a = this.cell(i, j); for (let k = 0; k < a.length; k += 19) { const dx = a[k + 12] - c.x, dz = a[k + 14] - c.z; if (dx * dx + dz * dz < (R + 1) * (R + 1)) g.add(a.subarray(k, k + 16), a[k + 16], a[k + 17], a[k + 18], 0); } } g.end(); }
}
// Ein Bueschel aus einzelnen, gebogenen Halmen (Einheitshoehe um 0,3)
function bladeGeo() { const p = [], ix = [], R = (i => () => { i = i * 16807 % 2147483647; return i / 2147483647; })(77); for (let b = 0; b < 20; b++) { const a = R() * 6.283, d = Math.sqrt(R()) * .42, x = Math.cos(a) * d, z = Math.sin(a) * d, t = R() * 6.283, w = .0055 + R() * .006, h = .12 + R() * .2, l = .04 + R() * .13, cx = Math.cos(t), sz = Math.sin(t), n = p.length / 3; p.push(x - cx * w, 0, z - sz * w, x + cx * w, 0, z + sz * w, x - cx * w * .7 - sz * l * .35, h * .6, z - sz * w * .7 + cx * l * .35, x + cx * w * .7 - sz * l * .35, h * .6, z + sz * w * .7 + cx * l * .35, x - sz * l, h, z + cx * l); ix.push(n, n + 1, n + 3, n, n + 3, n + 2, n + 2, n + 3, n + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); g.computeBoundingSphere(); return g; }
function tint(p) { const h = Math.sin(p.x * 12.9 + p.z * 78.2) * 43758.5, k = h - Math.floor(h); return [.86 + k * .26, .9 + k * .16, .82 + (1 - k) * .16]; }
