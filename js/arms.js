import * as THREE from 'three';
import { A } from './assets.js';
// Waffen: Werte, Modelle aus wenigen Koerpern, Leuchtspur
export const ARMS = [
  { n: 'Fäuste', ic: 'fist' }, { n: 'Leuchtpistole', k: 'flare', ic: 'gun', cd: .42, dmg: 42, sh: .12 },
  { n: 'Pistole', k: 'pistole', ic: 'gun', cd: .24, dmg: 27, v: 210, sp: .012, sh: .1, no: 1, pack: 24 },
  { n: 'Schrotflinte', k: 'flinte', ic: 'lang', cd: .82, dmg: 17, v: 170, sp: .06, sh: .3, no: 8, pack: 12 },
  { n: 'Maschinenpistole', k: 'mpi', ic: 'mpi', cd: .085, dmg: 13, v: 210, sp: .032, sh: .055, auto: 1, no: 1, pack: 60 }];
const DARK = [44, 46, 50], STEEL = [96, 100, 106], WOOD = [118, 74, 42], GRIP = [28, 28, 30];
/** Koerper: [mitte, halbe Groesse, Farbe, Neigung um x, Verjuengung vorn] -> Geometrie im Format der Blender-Modelle */
function solid(parts) {
  const pos = [], nor = [], col = [], mat = [], ix = [];
  for (const [c, h, k, tilt = 0, tap = 1, rough = 105, metal = 190] of parts) {
    const g = h.length === 2 ? new THREE.CylinderGeometry(h[0], h[0], h[1] * 2, 12).rotateX(Math.PI / 2) : new THREE.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2, 1, 1, 1); const p = g.attributes.position; if (tap !== 1) for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setZ(i, p.getZ(i) * tap); g.rotateX(tilt).translate(...c); if (tap !== 1) g.computeVertexNormals(); const b = pos.length / 3; pos.push(...p.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < p.count; i++) { col.push(...k, 255); mat.push(rough, metal, 0, 0); } ix.push(...[...g.index.array].map(i => i + b));
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(mat), 4, false)); g.setIndex(ix); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
export function armModels() {
  A.geo.pistole = solid([[[0, .075, .045], [.0135, .017, .1], STEEL], [[0, .05, .035], [.0125, .012, .085], DARK], [[0, -.012, -.028], [.0135, .055, .025], GRIP, .22, .9, 210, 20], [[0, .024, .022], [.005, .003, .024], DARK], [[0, .036, .045], [.004, .013, .003], DARK], [[0, .096, .13], [.003, .005, .004], DARK], [[0, .096, -.045], [.008, .005, .005], DARK]]);
  A.geo.flinte = solid([[[0, .075, .38], [.0135, .33], STEEL], [[0, .046, .33], [.0125, .26], DARK], [[0, .046, .36], [.021, .021, .1], WOOD, 0, 1, 170, 0], [[0, .06, .03], [.019, .034, .12], DARK], [[0, .012, -.16], [.017, .042, .13], WOOD, -.3, 1.15, 170, 0], [[0, .0, -.035], [.014, .035, .03], WOOD, .3, 1, 170, 0], [[0, .012, .04], [.005, .004, .03], DARK], [[0, .093, .7], [.004, .006, .004], [220, 180, 90]]]);
  A.geo.mpi = solid([[[0, .075, .06], [.021, .03, .15], DARK], [[0, .075, .25], [.009, .06], STEEL], [[0, .078, .22], [.016, .017, .04], GRIP], [[0, -.02, -.02], [.0145, .055, .024], GRIP, .18, .9, 210, 20], [[0, -.045, .09], [.0115, .095, .019], STEEL, -.08], [[0, .08, -.15], [.005, .006, .08], STEEL], [[0, .045, -.225], [.012, .045, .006], DARK], [[0, .115, .13], [.004, .012, .005], DARK], [[0, .115, -.03], [.009, .01, .005], DARK]]);
  A.geo.fon = solid([[[.026, -.025, .012], [.0045, .036, .074], [16, 17, 20], 0, 1, 40, 60], [[.0312, -.025, .012], [.0006, .033, .069], [96, 150, 190], 0, 1, 30, 0]]); A.geo.becher = solid([[[.03, .0, .03], [.03, .055], [236, 232, 224], Math.PI / 2, 1, 160, 0], [[.03, .058, .03], [.032, .006], [60, 42, 34], Math.PI / 2, 1, 120, 0]]);
  const k = Object.keys(A.geo.flare.attributes); for (const n of ['pistole', 'flinte', 'mpi', 'fon', 'becher']) for (const a of Object.keys(A.geo[n].attributes)) if (!k.includes(a)) A.geo[n].deleteAttribute(a);
}
/** Leuchtspuren als schmale, zur Kamera gedrehte Streifen */
const TN = 48, d = new THREE.Vector3(), e = new THREE.Vector3(), s = new THREE.Vector3();
export class Tracers {
  constructor(scene) { const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(TN * 12); const u = new Float32Array(TN * 4), ix = []; for (let i = 0; i < TN; i++) { u.set([0, 0, 1, 1], i * 4); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); } g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('u', new THREE.BufferAttribute(u, 1)); g.setIndex(ix); this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float u; varying float v; void main(){ v = u; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(vec3(5.5, 3.1, 1.1) * v * v, 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 20; scene.add(this.m); }
  draw(shots, cam) { let n = 0; for (const q of shots) { if (!q.w || n >= TN) continue; const l = Math.hypot(q.vx, q.vy, q.vz), k = Math.min(7, l * (q.age || 0)) / l; d.set(q.vx, q.vy, q.vz).normalize(); e.set(q.x, q.y, q.z).sub(cam); s.crossVectors(d, e).normalize().multiplyScalar(.012 + e.length() * .0011); const o = n++ * 12, x = q.x - q.vx * k, y = q.y - q.vy * k, z = q.z - q.vz * k; this.p.set([x - s.x, y - s.y, z - s.z, x + s.x, y + s.y, z + s.z, q.x - s.x, q.y - s.y, q.z - s.z, q.x + s.x, q.y + s.y, q.z + s.z], o); } this.g.setDrawRange(0, n * 6); this.m.visible = n > 0; this.g.attributes.position.needsUpdate = true; }
}
