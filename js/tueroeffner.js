// Tueren, die wirklich aufgehen. Geschlossen stehen sie fest im Stadtmodell und kosten nichts. Beim Hineingehen legt sich eine unsichtbare Flaeche vor die Tuer;
// alles dahinter (Leibung, Blick ins Haus, echter Fluegel) wird mit richtiger Reihenfolge in eine hauchduenne Schicht davor gedrueckt und ersetzt so das feste Blatt.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { G } from './materials.js';
import { hex } from './util.js';
/** Angaben einer Tuer: x, z Wandpunkt in der Mitte, y Schwelle, q/d Richtung zum Haus, w halbe Breite, h0/h1 Hoehe, t Schnittebene vor der Wand, tb Ebene des Bildes, uv Ausschnitt, art holz|glas|fluegel|schiebe, c Farbe, wa Wandfarbe, box feste Koerper davor */
const EB = { uPo: { value: new THREE.Vector3() }, uPn: { value: new THREE.Vector3() } };
/** Material so erweitern, dass es nur in der Tueroeffnung erscheint */
function hinten(m) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, EB); s.vertexShader = 'uniform vec3 uPo, uPn; varying vec3 vVq; varying vec4 vPl; varying vec2 vPr;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvVq = mvPosition.xyz; vPl.xyz = mat3(viewMatrix) * uPn; vPl.w = dot(vPl.xyz, (viewMatrix * vec4(uPo, 1.)).xyz); vPr = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);');
    s.fragmentShader = 'varying vec3 vVq; varying vec4 vPl; varying vec2 vPr;\n' + s.fragmentShader.replace(/}\s*$/, 'float nq = dot(vPl.xyz, vVq); float zq = vVq.z * vPl.w / nq; float tief = clamp(length(vVq) * (1. - vPl.w / nq) * .25 + .02, 0., 1.); gl_FragDepth = .5 * (vPr.x * zq + vPr.y) / -zq + .5 - 4e-5 * (1. - tief); }'); };
  m.customProgramCacheKey = () => 'tuerhinten'; return m;
}
const vs = 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', weich = k => k * k * (3 - 2 * k);
export class Tueroeffner {
  constructor(W, bild) {
    this.W = W; this.T = null; this.k = 0; this.z = 0; const g = this.g = new THREE.Group(); g.visible = false; W.e.scene.add(g); const m = (geo, mat, o) => { const e = new THREE.Mesh(geo, mat); e.renderOrder = o; e.frustumCulled = false; e.castShadow = false; g.add(e); return e; };
    const pl = new THREE.PlaneGeometry(1, 1); this.loch = m(pl, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', colorWrite: false }), 20);
    this.bm = hinten(new THREE.MeshBasicMaterial({ map: bild?.map || null })); this.b = m(new THREE.PlaneGeometry(1, 1), this.bm, 21); this.lm = hinten(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.leib = null; this.hm = hinten(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0 })); this.fl = [];
  }
  /** Fluegel aus Kaesten bauen: Ursprung an der Angel, reicht nach +x (s = 1) oder -x */
  fluegel(T, b, s) {
    const h = T.h1 - T.h0, P = [], N = [], C = [], I = [], K = (x0, y0, z0, x1, y1, z1, c) => { const e = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2 * s, (y0 + y1) / 2, (z0 + z1) / 2), o = P.length / 3, col = hex(c); P.push(...e.attributes.position.array); N.push(...e.attributes.normal.array); for (let i = 0; i < 24; i++) C.push(...col); for (const i of e.index.array) I.push(i + o); };
    const c = T.c, dk = new THREE.Color(c).multiplyScalar(.72).getHex(); if (T.art === 'holz') { K(0, 0, -.03, b, h, .03, c); for (const f of [.045, -.045]) { const a = Math.min(f, Math.sign(f) * .03), e = Math.max(f, Math.sign(f) * .03); K(.12, .22, a, b - .12, h * .44, e, dk); K(.12, h * .52, a, b - .12, h - .14, e, dk); K(b - .11, h * .43, Math.min(f * 1.2, a), b - .075, h * .53, Math.max(f * 1.2, e), 0xa8863f); K(b - .19, h * .465, Math.min(f * 2.4, f * 1.8), b - .08, h * .478, Math.max(f * 2.4, f * 1.8), 0xa8863f); } }
    else { const r = .055; K(0, 0, -.025, r, h, .025, c); K(b - r, 0, -.025, b, h, .025, c); K(0, 0, -.025, b, T.art === 'fluegel' ? .24 : .1, .025, c); K(0, h - r, -.025, b, h, .025, c); K(b - .13, h * .4, .025, b - .1, h * .64, .08, 0xb58d45); K(b - .13, h * .4, -.08, b - .1, h * .64, -.025, 0xb58d45); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const e = new THREE.Mesh(g, this.hm); e.renderOrder = 24; e.frustumCulled = false; e.receiveShadow = true; return e;
  }
  ort(T, u, t) { const nx = T.q ? -T.d : 0, nz = T.q ? 0 : -T.d; return { x: T.x + nx * t + nz * u, z: T.z + nz * t - nx * u }; }
  /** Tuer herrichten, noch geschlossen */
  stell(T) {
    this.weg(); this.nr = (this.nr || 0) + 1; this.T = T; const g = this.g, w = T.w, h = T.h1 - T.h0, hm = T.y + (T.h0 + T.h1) / 2, nx = T.q ? -T.d : 0, nz = T.q ? 0 : -T.d; g.position.set(T.x, 0, T.z); g.rotation.y = Math.atan2(nx, nz); EB.uPn.value.set(nx, 0, nz); EB.uPo.value.set(T.x + nx * T.t, hm, T.z + nz * T.t); for (const [e, t] of [[this.loch, T.t], [this.b, T.tb]]) { e.position.set(0, hm, t); e.scale.set(w * 2, h, 1); }
    { const [a, b, c, d] = T.uv, u = this.b.geometry.attributes.uv; u.setXY(0, a, d); u.setXY(1, c, d); u.setXY(2, a, b); u.setXY(3, c, b); u.needsUpdate = true; }
    if (this.leib) { g.remove(this.leib); this.leib.geometry.dispose(); this.leib = null; } if (T.t - T.tb > .25) { const P = [], C = [], c = hex(T.wa || 0xe6ddcc), a = T.t, b = T.tb, y0 = T.y + T.h0, y1 = T.y + T.h1, q = (A, k1, k2) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...A[i]); C.push(...c.map(v => v * (i === 0 || i === 3 ? k1 : k2))); } }; q([[-w, y0, a], [-w, y0, b], [-w, y1, b], [-w, y1, a]], .5, .36); q([[w, y0, a], [w, y0, b], [w, y1, b], [w, y1, a]], .56, .4); q([[-w, y1, a], [-w, y1, b], [w, y1, b], [w, y1, a]], .3, .24); q([[-w, y0, a], [-w, y0, b], [w, y0, b], [w, y0, a]], .34, .26); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); this.leib = new THREE.Mesh(e, this.lm); this.leib.renderOrder = 22; this.leib.frustumCulled = false; g.add(this.leib); }
    const zwei = T.art === 'fluegel' || T.art === 'schiebe', tl = T.t - .06; for (const s of zwei ? [1, -1] : [T.s]) { const e = this.fluegel(T, zwei ? w : w * 2, s); e.position.set(-s * w, T.y + T.h0, tl); e.userData.s = s; g.add(e); this.fl.push(e); }
    this.k = 0; this.z = 0; this.bild(); g.visible = true;
    /* Weg frei: Vorbau und Hauswand halten kurz niemanden auf */ this.frei = []; const L = []; M.near(T.x, T.z, 2.5, L); for (const b of L) { if (b.off) continue; for (const t of [.25, 0, -.3, -.8]) { const p = this.ort(T, 0, t); if (p.x > b.x0 - .3 && p.x < b.x1 + .3 && p.z > b.z0 - .3 && p.z < b.z1 + .3 && b.y1 > T.y + .35 && b.y0 < T.y + 1.6) { b.off = true; this.frei.push(b); break; } } }
  }
  bild() { const k = weich(this.k), T = this.T; for (const e of this.fl) { const s = e.userData.s; if (T.art === 'schiebe') e.position.x = -s * T.w * (1 + k * .94); else e.rotation.y = s * k * 1.72; } const n = G.uNight.value, l = T.art === 'holz' ? .5 : .42; this.bm.color.setScalar(l + n * .28); this.lm.color.setScalar(1 + n * .15); }
  /** auf (1) oder zu (0), liefert ein Versprechen */
  dreh(z, dauer = .5) { this.z = z; this.v = 1 / dauer; const A = this.W.audio; if (z) A.tuerauf?.(this.T.art); return new Promise(ok => { this.fertig?.(); this.fertig = ok; }); }
  update(dt) { if (!this.T || this.k === this.z && !this.fertig) return; const a = this.k; this.k = this.z > a ? Math.min(this.z, a + dt * this.v) : Math.max(this.z, a - dt * this.v); this.bild(); if (this.k === this.z) { if (!this.z && a > 0) this.W.audio.tuerzu?.(this.T.art); const f = this.fertig; this.fertig = null; f?.(); } }
  weg() { if (!this.T) return; this.nr++; for (const b of this.frei) b.off = false; this.frei = []; for (const e of this.fl) { this.g.remove(e); e.geometry.dispose(); } this.fl = []; this.g.visible = false; this.T = null; const f = this.fertig; this.fertig = null; f?.(); }
}
