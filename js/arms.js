import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
// Waffen: Werte, Modelle aus Blender (tools/make_waffen.py), Leuchtspur. Reihenfolge nie aendern: sie steht in Spielstaenden und geht uebers Netz
// essen: Rucksack mit Speisen · lang: zweihaendig · kfz: aus dem Auto · zoom: Zielfernrohr · nah: Schlagwaffe · wurf, rak: eigene Geschosse · p, m: Preis und Munition im Laden
export const ARMS = [
  { n: 'Fäuste', ic: 'fist' }, { n: 'Leuchtpistole', k: 'flare', ic: 'gun', cd: .42, dmg: 42, sh: .12, kfz: 1 },
  { n: 'Pistole', k: 'pistole', ic: 'gun', cd: .24, dmg: 27, v: 210, sp: .012, sh: .1, no: 1, pack: 24, kfz: 1, p: 450, m: 50 },
  { n: 'Schrotflinte', k: 'flinte', ic: 'lang', cd: .82, dmg: 17, v: 170, sp: .06, sh: .3, no: 8, pack: 12, lang: 1, p: 1300, m: 145 },
  { n: 'Maschinenpistole', k: 'mpi', ic: 'mpi', cd: .085, dmg: 13, v: 210, sp: .032, sh: .055, auto: 1, no: 1, pack: 60, kfz: 1, p: 2400, m: 265 },
  { n: 'Revolver', k: 'revolver', ic: 'revolver', cd: .5, dmg: 64, v: 230, sp: .007, sh: .22, no: 1, pack: 12, kfz: 1, p: 1100, m: 70 },
  { n: 'Sturmgewehr', k: 'gewehr', ic: 'gewehr', cd: .1, dmg: 20, v: 260, sp: .02, sh: .07, auto: 1, no: 1, pack: 60, lang: 1, p: 6500, m: 320 },
  { n: 'Präzisionsgewehr', k: 'scharf', ic: 'scharf', cd: 1.25, dmg: 140, v: 420, sp: .001, sh: .3, no: 1, pack: 10, lang: 1, zoom: 1, p: 9500, m: 260 },
  { n: 'Maschinengewehr', k: 'mg', ic: 'mg', cd: .075, dmg: 17, v: 240, sp: .036, sh: .09, auto: 1, no: 1, pack: 100, lang: 1, p: 14000, m: 520 },
  { n: 'Handgranaten', k: 'granate', ic: 'granate', cd: 1, dmg: 120, v: 15, sh: .05, no: 1, pack: 3, wurf: 1, p: 600, m: 300, je: 'Stück' },
  { n: 'Raketenwerfer', k: 'rakete', ic: 'rakete', cd: 1.7, dmg: 170, v: 58, sp: .004, sh: .35, no: 1, pack: 2, lang: 2, rak: 1, p: 24000, m: 1200 },
  { n: 'Baseballschläger', k: 'schlaeger', ic: 'schlaeger', cd: .62, dmg: 46, nah: 1, pack: 1, p: 120 },
  { n: 'Essen', k: 'e_burger', ic: 'essen', essen: 1, je: 'Portionen' }]; // Vorrat und Speisen: js/essen.js
/* Telefon, Becher, Rechner, Kappe, Brille, Rucksack, Snowboard, Strickmuetze und Schal kommen aus tools/make_kleinteile.py (assets/waffen.json) */
/** Leuchtspuren als schmale, zur Kamera gedrehte Streifen */
const TN = 48, d = new THREE.Vector3(), e = new THREE.Vector3(), s = new THREE.Vector3();
export class Tracers {
  constructor(scene) { const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(TN * 12); const u = new Float32Array(TN * 4), ix = []; for (let i = 0; i < TN; i++) { u.set([0, 0, 1, 1], i * 4); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); } g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('u', new THREE.BufferAttribute(u, 1)); g.setIndex(ix); this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float u; varying float v; void main(){ v = u; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(vec3(5.5, 3.1, 1.1) * v * v, 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 20; scene.add(this.m); }
  draw(shots, cam) { let n = 0; for (const q of shots) { if (!q.w || n >= TN) continue; const l = Math.hypot(q.vx, q.vy, q.vz), k = Math.min(7, l * (q.age || 0)) / l; d.set(q.vx, q.vy, q.vz).normalize(); e.set(q.x, q.y, q.z).sub(cam); s.crossVectors(d, e).normalize().multiplyScalar(.012 + e.length() * .0011); const o = n++ * 12, x = q.x - q.vx * k, y = q.y - q.vy * k, z = q.z - q.vz * k; this.p.set([x - s.x, y - s.y, z - s.z, x + s.x, y + s.y, z + s.z, q.x - s.x, q.y - s.y, q.z - s.z, q.x + s.x, q.y + s.y, q.z + s.z], o); } this.g.setDrawRange(0, n * 6); this.m.visible = n > 0; this.g.attributes.position.needsUpdate = true; }
}
