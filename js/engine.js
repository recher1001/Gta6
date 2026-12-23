import * as THREE from 'three';
import { loadAssets } from './assets.js';
import { G } from './materials.js';
import { Sky, Water } from './sky.js';
import { Post } from './post.js';
import * as M from './world_map.js';
import { buildCity, buildTerrain } from './city.js';
import { relief } from './relief.js';
import { Props } from './props.js';
import { Spiegel } from './spiegel.js';
export const QUALITY = {
  low: { name: 'Sparsam', dpr: 1, msaa: 0, bloom: true, shadow: 1024, shadowR: 45, dist: .65, grass: 0, grassR: 0, peds: 16, amb: 16, ambR: 48, cars: 12, small: true, shEvery: 2, cube: 64, cubeE: 2, ao: false, rays: false, sharp: .7 },
  mid: { name: 'Ausgewogen', dpr: 1.35, msaa: 4, bloom: true, shadow: 2048, shadowR: 58, dist: .9, grass: 1, grassR: 17, peds: 30, amb: 40, ambR: 72, cars: 20, small: false, shEvery: 2, cube: 128, cubeE: 1, ao: true, rays: true },
  high: { name: 'Schön', dpr: 1.75, msaa: 4, bloom: true, shadow: 2048, shadowR: 70, dist: 1.15, grass: 1, grassR: 26, peds: 38, amb: 56, ambR: 90, cars: 26, small: false, shEvery: 1, cube: 256, cubeE: 1, ao: true, rays: true }
};
export class Engine {
  constructor(canvas, qn) {
    this.canvas = canvas; this.qn = qn; this.q = QUALITY[qn]; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, .12, 5200); this.scale = 1; this.frame = 0; this.focus = new THREE.Vector3(); this.post = new Post(r, this.q); this.ft = 16;
  }
  async load(progress) {
    await loadAssets(this.r, this.q.small, this.q.small ? 1536 : this.qn === 'high' ? 4096 : 2560, p => progress(p * .7)); const step = async (f, p) => { await new Promise(r => setTimeout(r, 16)); f(); progress(p); };
    await step(() => M.build(), .76); await step(() => { this.sky = new Sky(this.scene, this.r, this.q); relief(); this.city = buildCity(this.scene); }, .86); await step(() => { this.terrain = buildTerrain(this.scene); this.water = new Water(this.scene); }, .93); await step(() => { this.props = new Props(this.scene, this.q); this.spiegel = new Spiegel(this.r, this.scene, this.q.cube); const S = this.spiegel; S.every = this.q.cubeE; S.add(this.city.group, this.sky.dome, this.water.m, ...this.terrain.obj()); this.scene.traverse(o => { if (o.isLight || o.name === 'boden') o.layers.enable(1); }); for (const s of this.props.sets) if (/^(palm|plane|lamp)(_l)?$/.test(s.k)) S.add(s.pool.m); }, .97);
  }
  setQuality(n) { this.qn = n; this.q = QUALITY[n]; this.sky.setShadow(this.q); this.props.q = this.q; this.props.last.x = 1e9; this.post.set(this.q); this.spiegel.make(this.q.cube); this.spiegel.every = this.q.cubeE; this.scale = 1; }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.q.dpr) * this.scale; const W = Math.round(w * d / 2) * 2, Hh = Math.round(h * d / 2) * 2; if (this.r.domElement.width !== W || this.r.domElement.height !== Hh) this.r.setSize(W, Hh, false); this.post.size(W, Hh); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  adapt(dt) { // Aufloesung automatisch an die Leistung anpassen
    this.ft += (Math.min(dt * 1000, 100) - this.ft) * .03; this.at = (this.at || 0) + dt; if (this.at < 2) return; if (this.ft > 21 && this.scale > .6) { this.scale = Math.max(.6, this.scale - .08); this.at = 0; } else if (this.ft > 24 && this.spiegel.every < 3) { this.spiegel.every++; this.at = 0; } else if (this.ft < 17.2 && this.scale < 1) { this.scale = Math.min(1, this.scale + .04); this.at = -3; }
  }
  render(dt) {
    this.frame++; this.resize(); G.uTime.value += dt; this.sky.update(dt, this.focus); this.cam.updateMatrixWorld(); this.terrain.update(this.cam.position.x, this.cam.position.z, 330 * this.q.dist); this.props.update(this.cam, dt); this.water.m.position.set(this.cam.position.x, 0, this.cam.position.z);
    this.r.shadowMap.needsUpdate = this.frame % this.q.shEvery === 0 || this.frame < 4; this.post.u.night.value = G.uNight.value; this.post.u.time.value = G.uTime.value % 10; { const s = this._s ||= new THREE.Vector3(), U = G.uSun.value, f = this._f ||= new THREE.Vector3(); this.cam.getWorldDirection(f); const k = f.dot(U); s.copy(this.cam.position).addScaledVector(U, 1000).project(this.cam); this.post.u.sun.value.set(s.x * .5 + .5, s.y * .5 + .5, this.q.rays && k > .15 ? Math.min(1, (k - .15) * 2) * (1 - G.uNight.value) * (1.25 - Math.min(1, U.y * 1.1)) : 0); this.post.u.sunC.value.copy(G.uSunCol.value); } { const U = G.uSun.value, n = G.uNight.value, f = this._f, low = 1 - Math.min(1, U.y * 1.6), away = .5 - .5 * (f.x * U.x + f.z * U.z) / (Math.hypot(U.x, U.z) * Math.hypot(f.x, f.z) + 1e-4), w = 1.06 + (1 - n) * low * (.42 * away - .04) + n * .22; this.ex = this.ex ? this.ex + (w - this.ex) * Math.min(1, dt * 1.6) : w; this.post.u.expo.value = this.ex; } this.r.info.reset(); { const v = this._e ||= new THREE.Vector3(); v.copy(this.focus); v.y += 1.7; this.spiegel.update(v, this.frame); } this.post.render(this.scene, this.cam);
  }
}
