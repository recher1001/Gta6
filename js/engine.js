// Grafikkern: Renderer, Qualitätsstufen, Schatten, Spiegelung, Nachbearbeitung und das Zeichnen jedes Bildes.
import { meerModelle } from './meerestiere.js'; import { minenModell } from './seeminen.js'; import { inselModell } from './seenot.js'; import { reiseModelle } from './reise.js'; import { kranTeile } from './kranjob.js'; import { geisterModell } from './geisterschiff.js';
import * as THREE from '../vendor/three.module.min.js';
import { loadAssets } from './assets.js';
import { G } from './materials.js';
import { Sky, Water } from './sky.js';
import { Post } from './post.js';
import * as M from './world_map.js';
import { buildCity, buildTerrain, wandNaehe } from './city.js';
import { relief } from './relief.js';
import { Props } from './props.js';
import { Spiegel } from './spiegel.js';
import { SICHT, EB } from './sicht.js';
import { hafenModelle } from './hafen.js'; import { bootModelle } from './boote.js'; import { schiffModelle } from './schiffe.js'; import { frachterModelle } from './frachter.js'; import { landungsModell } from './landung.js';
import { Becken } from './pool.js';
import { NAH } from './materials.js';
import { Fernlicht } from './fernlicht.js';
export const QUALITY = {
  low: { name: 'Sparsam', txt: 'Einfacheres Bild, schont Akku und Grafikchip.', echt: 0, dpr: 1, out: 1.5, msaa: 0, bloom: true, shadow: 1024, shadowR: 45, dist: .65, grass: 1, grassR: 9, peds: 16, amb: 16, ambR: 48, cars: 12, small: true, shEvery: 2, cube: 64, cubeE: 2, ao: false, rays: false, sharp: .7 },
  mid: { name: 'Standard', txt: 'Die schöne Grafik, so wie das Spiel gedacht ist.', echt: 1, dpr: 1.5, out: 2, msaa: 4, bloom: true, shadow: 2048, shadowR: 58, dist: .9, grass: 1, grassR: 17, peds: 30, amb: 44, ambR: 76, cars: 24, small: false, shEvery: 2, cube: 256, cubeE: 2, ao: true, rays: true },
  high: { name: 'Sehr schön', txt: 'Noch schärfer, mit mehr Details in der Ferne. Braucht ein starkes Gerät.', echt: 1, dpr: 1.75, out: 2, msaa: 4, bloom: true, shadow: 2048, shadowR: 70, dist: 1.15, grass: 1, grassR: 26, peds: 38, amb: 56, ambR: 90, cars: 26, small: false, shEvery: 1, cube: 256, cubeE: 1, ao: true, rays: true },
  ultra: { name: 'Ultra', txt: 'Wie im Film: volle Schärfe, feine Schatten, mehr Menschen am Strand und mehr Verkehr. Für starke Computer.', echt: 1, dpr: 2, out: 2, msaa: 4, bloom: true, shadow: 4096, shadowR: 95, dist: 1.6, grass: 1, grassR: 38, peds: 52, amb: 90, ambR: 130, cars: 36, small: false, shEvery: 1, cube: 512, cubeE: 1, ao: true, rays: true }
};
/** wo im Raum das Spiegelbild aufgenommen wird: in der Halle, nicht unter der Galerie */
const MITTE = { loft: [6, 2.2, .6], huette: [3.4, 2.2, 2], wohnung: [1.6, 1.6, .4], villa: [0, 2.4, 5.6], inselhaus: [0, 2.4, -3], schloss: [0, 2.8, 7], neusch: [0, 2.8, 6] };
export class Engine {
  constructor(canvas, qn) {
    this.canvas = canvas; this.qn = this.q0 = qn; /* q0: Stufe beim Laden, danach richten sich die Texturen */ this.deckel = 2; this.deckelT = 0; this.q = QUALITY[qn]; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, .12, 5200); this.scale = 1; this.frame = 0; this.focus = new THREE.Vector3(); this.post = new Post(r, this.q); this.ft = 16;
    SICHT.vor = () => { this.resize(); this.cam.updateMatrixWorld(); SICHT.bild(this.cam); }; { const S = r.shadowMap, f = S.render; S.render = (l, s, c) => { c.layers.enable(EB.schatten); f.call(S, l, s, c); c.layers.disable(EB.schatten); }; } // nur der Schattendurchgang sieht die Ebene der Schattenwerfer
  }
  /** Schalter zum Pruefen: W.e.cull = false zeichnet alles */
  get cull() { return SICHT.an; } set cull(v) { SICHT.an = !!v; SICHT.neu(); }
  async load(progress) {
    await loadAssets(this.r, this.q.small, this.q.not ? 1024 : this.q.small ? 1536 : this.qn === 'high' || this.qn === 'ultra' ? 4096 : 2560, p => progress(p * .7)); const step = async (f, p) => { await new Promise(r => setTimeout(r, 16)); f(); progress(p); };
    await step(() => { hafenModelle(); bootModelle(); schiffModelle(); frachterModelle(); landungsModell(); meerModelle(); geisterModell(); inselModell(); reiseModelle(); minenModell(); M.build(); }, .76); await step(() => { this.sky = new Sky(this.scene, this.r, this.q); relief(); this.city = buildCity(this.scene); kranTeile(); }, .86); await step(() => { this.terrain = buildTerrain(this.scene); this.water = new Water(this.scene, this.qn !== 'low'); this.becken = new Becken(this.scene); }, .93); await step(() => { this.props = new Props(this.scene, this.q); this.fern = new Fernlicht(this.r, { small: this.q.small }, this.props.sets); this.spiegel = new Spiegel(this.r, this.scene, this.q.cube); const S = this.spiegel; S.every = this.q.cubeE; S.add(this.city.group, this.sky.dome, this.water.m, ...this.terrain.obj()); this.scene.traverse(o => { if (o.isLight || o.name === 'boden') o.layers.enable(1); }); for (const s of this.props.sets) if (/^(palm|plane|lamp)(_l)?$/.test(s.k) && s.pool.s) { s.spiegel = 1; S.add(s.pool.s.m); } for (const m of [...this.city.group.children, ...this.terrain.obj()]) { const g = m.userData.hi || m.geometry; g.computeBoundingBox(); m.userData.kasten = g.boundingBox; m.layers.enable(EB.schatten); } }, .97);
  }
  setQuality(n) { this.qn = n; this.q = QUALITY[n]; this.sky.setShadow(this.q); this.props.q = this.q; this.props.last.x = 1e9; this.post.set(this.q); this.spiegel.make(this.q.cube); this.spiegel.every = this.q.cubeE; this.scale = 1; this.deckel = 2; }
  /** Hoechstens ein Bild darf noch auf der Grafikkarte warten. Sonst stauen sich fertige Bilder an und jede Eingabe wird erst zwei, drei Bilder spaeter sichtbar */
  frei(warte) {
    const g = this.gl2 ||= this.r.getContext(), F = this.zaun ||= []; if (g.isContextLost()) { F.length = 0; return true; }
    while (F.length && (F[0] === null || g.getSyncParameter(F[0], g.SYNC_STATUS) === g.SIGNALED)) { const s = F.shift(); if (s) g.deleteSync(s); }
    return F.length < (this.vor || 2) || warte > .3;
  }
  /** Beim Laden alle Grafikprogramme uebersetzen, auch die der noch unsichtbaren Teile (Staub, Leuchtspuren), sonst hakt es beim ersten Mal */
  vorab() { this.r.setRenderTarget(this.post.rt); this.r.compile(this.scene, this.cam); this.r.setRenderTarget(null); }
  /** Vor dem ersten Bild alle Programme gleichzeitig anstossen und einmal warten. Sonst baut das erste Bild eins nach dem anderen */
  async vorabAlle(bild) {
    const r = this.r, echt = r.render, S = r.shadowMap; let da = 0; r.render = (s, c) => { if (s === this.scene) { if (r.getRenderTarget() !== this.post.rt || da) return; da = 1; } r.compile(s, c); }; try { bild(); } finally { r.render = echt; S.needsUpdate = true; this.frame = 0; }
    const t = performance.now() + 20000; while (performance.now() < t && r.info.programs.some(p => !p.isReady())) await new Promise(f => setTimeout(f, 12));
  }
  /** Neue Teile uebersetzen, solange der Bildschirm schwarz ist: das Bild ruht, das Spiel laeuft weiter. Sonst steht unter Windows alles still, bis die Grafikkarte fertig ist */
  async bereit(L) {
    const r = this.r, t = performance.now() + 15000, P = new Set(), nr = this.ruhNr = (this.ruhNr || 0) + 1; this.ruht = 1;
    try { r.setRenderTarget(this.post.rt); for (const o of L) r.compile(o, this.cam, this.scene); r.setRenderTarget(null); for (const o of L) o.traverse(q => { for (const m of [q.material].flat()) { const p = m && r.properties.get(m).currentProgram; if (p) P.add(p); } }); while (performance.now() < t && nr === this.ruhNr && [...P].some(p => !p.isReady())) await new Promise(f => setTimeout(f, 15)); } catch (x) { console.warn(x); }
    if (nr === this.ruhNr) this.ruht = 0;
  }
  /** Beim Start einmal in alle Richtungen zeichnen: dann laedt beim ersten Umdrehen nichts mehr nach */
  rundblick() { const q = this.cam.quaternion.clone(), a = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); for (let k = 1; k <= 4; k++) { this.cam.quaternion.copy(q).premultiply(a.setFromAxisAngle(Y, k * Math.PI / 2)); this.render(0); } }
  marke() { const g = this.gl2 ||= this.r.getContext(), F = this.zaun ||= []; if (F.length > 3) { const s = F.shift(); if (s) g.deleteSync(s); } F.push(g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0)); g.flush(); }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.q.dpr) * this.scale; const W = Math.round(w * d / 2) * 2, Hh = Math.round(h * d / 2) * 2, o = Math.max(d, Math.min(devicePixelRatio || 1, this.q.out)), A = Math.round(w * o / 2) * 2, B = Math.round(h * o / 2) * 2; if (this.r.domElement.width !== A || this.r.domElement.height !== B) this.r.setSize(A, B, false); this.post.size(W, Hh); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  adapt(dt) { // Aufloesung automatisch an die Leistung anpassen
    this.ft += (Math.min(dt * 1000, 100) - this.ft) * .03; this.at = (this.at || 0) + dt; if (this.at < 2) return; if (this.ft > 21 && this.scale > .6) { this.deckel = this.scale - .04; this.deckelT = this.warte = Math.min(720, (this.warte || 22) * 2); /* jede Aenderung legt alle Bildpuffer neu an: nach jedem Rueckschlag doppelt so lange warten */ this.scale = Math.max(.6, this.scale - .08); this.at = 0; } else if (this.ft > 24 && this.spiegel.every < 3) { this.spiegel.every++; this.at = 0; } else if (this.ft < 17.2 && this.scale < 1) { this.deckelT -= this.at; this.at = 0; const z = Math.min(1, this.scale + .08); if (z < this.deckel || this.deckelT <= 0) { this.scale = z; this.at = -3; } }
  }
  /** Innenraum: nur Raum und Figuren, Licht kommt aus der vorberechneten Karte */
  drinnen(dt) { this.post.innen = 1;
    ++this.frame; this.resize(); G.uTime.value += dt; this.innen.fenster?.bild(this, dt); this.becken.update(dt, this.cam.position, 0); this.sky.update(dt, this.focus); this.innen.licht(dt); this.cam.updateMatrixWorld(); SICHT.bild(this.cam); NAH.uNah.value.w = 0; const U = this.post.u; this.r.shadowMap.needsUpdate = true; U.night.value = 0; U.time.value = G.uTime.value % 10; U.sun.value.set(0, 0, 0); this.ex = this.ex ? this.ex + (1.05 - this.ex) * Math.min(1, dt * 3) : 1.05; U.expo.value = this.ex; this.r.info.reset();
    if (this.innen.sp > 0) { this.innen.sp--; const m = this.innen.an.mesh.position, v = this._e ||= new THREE.Vector3(); { const q = MITTE[this.innen.an.art] || [0, 1.5, 0]; v.set(m.x + q[0], m.y + q[1], m.z + q[2]); } this.spiegel.full = 1; this.spiegel.f = 0; const F = this.innen.m.uniforms.uF, f = F.value; F.value = 0; this.spiegel.update(v, this.frame); F.value = f; } this.post.render(this.scene, this.cam);
  }
  /** freie Bahn zwischen Kamera und Figur: was dort im Weg haengt, loest sich auf (Props, uNah) */
  nah() { const W = window.W, P = W?.player, U = NAH.uNah.value; if (!P || W.title || W.cam3?.cine || P.dead) { U.w = 0; return; } const c = this.cam.position; U.set(P.x, P.y + 1.2, P.z, 0); U.w = Math.max(0, Math.min(14, Math.hypot(U.x - c.x, U.y - c.y, U.z - c.z) - (P.car ? P.car.L + .6 : .9))); }
  render(dt) { if (this.ruht) return;
    if (this.innen) return this.drinnen(dt); this.post.innen = 0;
    if (++this.frame === 1) this.scene.traverse(o => { if (o.isLight) o.layers.enable(1); }); this.resize(); G.uTime.value += dt; this.sky.update(dt, this.focus); this.cam.updateMatrixWorld(); const sh = this.frame % this.q.shEvery === 0 || this.frame < 4; SICHT.licht ||= { m: this.sky._m, p: this.sky.light.target.position, r: 0 }; SICHT.licht.r = this.sky.sr; SICHT.bild(this.cam); this.nah(); this.terrain.update(this.cam.position.x, this.cam.position.z, 330 * this.q.dist);
    const wp = window.W?.player, nahP = wp && !W.title && !W.cam3?.cine, hx = nahP ? wp.x : this.cam.position.x, hz = nahP ? wp.z : this.cam.position.z; /* nach der Figur, nicht nach der Kamera: Umsehen schickt nichts neu zur Grafikkarte */
    for (const L of [this.city.group.children, this.terrain.obj()]) for (const m of L) { wandNaehe(m, hx, hz, this.q.small ? 26 : 42); const s = m.geometry.boundingSphere, k = s.center; if (SICHT.imBild(k.x, k.y, k.z, s.radius) && SICHT.kastenZu(m.userData.kasten)) m.layers.disable(0); else m.layers.enable(0); } this.props.update(this.cam, dt, sh); this.becken.update(dt, this.cam.position, 260 * this.q.dist); this.water.m.position.set(this.cam.position.x, 0, this.cam.position.z);
    this.fern.update(this.frame === 1); G.uFernF.value.set(this.sky.light.target.position.x, this.sky.light.target.position.z, this.sky.sr, 1); this.r.shadowMap.needsUpdate = sh; this.post.u.night.value = G.uNight.value; this.post.u.time.value = G.uTime.value % 10; { const s = this._s ||= new THREE.Vector3(), U = G.uSun.value, f = this._f ||= new THREE.Vector3(); this.cam.getWorldDirection(f); const k = f.dot(U); s.copy(this.cam.position).addScaledVector(U, 1000).project(this.cam); this.post.u.sun.value.set(s.x * .5 + .5, s.y * .5 + .5, this.q.rays && k > .15 ? Math.min(1, (k - .15) * 2) * (1 - G.uNight.value) * (1.25 - Math.min(1, U.y * 1.1)) : 0); this.post.u.sunC.value.copy(G.uSunCol.value).multiplyScalar(this.strahl ?? 1); } { const U = G.uSun.value, n = G.uNight.value, f = this._f, low = 1 - Math.min(1, U.y * 1.6), away = .5 - .5 * (f.x * U.x + f.z * U.z) / (Math.hypot(U.x, U.z) * Math.hypot(f.x, f.z) + 1e-4), w = 1.06 + (1 - n) * low * (.42 * away - .04 - ((this.strahl ?? 1) < 1 ? .5 * (1 - away) ** 4 : 0)) + n * .22; this.ex = this.ex ? this.ex + (w - this.ex) * Math.min(1, dt * 1.6) : w; this.post.u.expo.value = this.ex; } this.r.info.reset(); { const v = this._e ||= new THREE.Vector3(); v.copy(this.focus); v.y += 1.7; this.spiegel.update(v, this.frame); } this.post.render(this.scene, this.cam);
  }
}
