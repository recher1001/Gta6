import * as THREE from '../vendor/three.module.min.js';
import { G } from './materials.js';
import * as M from './world_map.js';
// Licht fuer die ganze Insel aus einer Hoehenkarte: Gelaende, Haeuser und Baumkronen von oben.
// Daraus entstehen zwei Karten: bis zu welcher Hoehe ein Ort im Schatten liegt (bei jedem Sonnenstand neu, ein Schritt je Bild)
// und wie viel Himmel ein Ort sieht (einmal beim Start). Beides kostet beim Zeichnen nur je einen Texturzugriff.
const BAUM = { olive: [2.1, .8], cypress: [.9, .9], pine0: [2.6, .85], pine1: [2.6, .85], plane: [2.5, .85], palm: [1.7, .8], fir0: [1.6, .85], fir1: [1.6, .85] };
const VS = 'varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', WEIT = 9;
export class Fernlicht {
  constructor(r, q, sets) {
    this.r = r; this.sets = sets; const n = this.n = q.small ? 1024 : 2048, R = G.uHeightR.value; this.te = R.z / n;
    const rt = (n, o = {}) => new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
    this.H = rt(n); this.S = [rt(n), rt(n), rt(n)]; this.A = rt(1024, { format: THREE.RGBAFormat });
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); const m = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 u; ' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.mH = m('uniform sampler2D h; void main(){ gl_FragColor = vec4(max(texture2D(h, u).r, 0.), 0., 0., 1.); }', { h: G.uHeight });
    // Schattenhoehe: verdoppelt je Durchgang die Reichweite Richtung Sonne
    this.mS = m('uniform sampler2D t; uniform vec2 d; uniform float ab, erst; void main(){ vec2 q = u + d; float b = q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? -99. : texture2D(t, q).r - ab; gl_FragColor = vec4(erst > .5 ? b : max(texture2D(t, u).r, b), 0., 0., 1.); }', { t: { value: null }, d: { value: new THREE.Vector2() }, ab: { value: 0 }, erst: { value: 0 } });
    // Himmelssicht am Boden und mittlere Hoehe dessen, was im Weg steht
    this.mA = m(`uniform sampler2D t, h; uniform float te; void main(){ float y = max(texture2D(h, u).r, 0.) + .6, v = 0., hs = 0., hw = 0.; for (int i = 0; i < 12; i++) { float a = (float(i) + .5) * .5236, s = 0.; vec2 d = vec2(sin(a), cos(a)); float l = 2.6; for (int j = 0; j < 9; j++) { float z = texture2D(t, u + d * l / te).r - y; s = max(s, z / l); if (z > 1.) { float w = z / (l * l); hs += z * w; hw += w; } l *= 1.5; } s = s / sqrt(1. + s * s); v += 1. - s * s * .55 - s * .45; } v /= 12.; gl_FragColor = vec4(v, clamp(hw > 0. ? hs / hw : 1., 0., 64.), y - .6, 1.); }`, { t: { value: this.H.texture }, h: G.uHeight, te: { value: R.z } });
    this.hoehen(); this.pass(this.mA, this.A); G.uFernA.value = this.A.texture; this.k = -1; this.a = 0; this.sun = new THREE.Vector3(); this.alt = new THREE.Vector3(0, -1, 0);
  }
  pass(m, t, s = this.scene) { const r = this.r, au = r.autoClear; if (m) this.quad.material = m; r.autoClear = false; r.setRenderTarget(t); r.render(s, this.cam); r.setRenderTarget(null); r.autoClear = au; }
  hoehen() {
    this.pass(this.mH, this.H); const R = G.uHeightR.value, L = [], B = [];
    for (const b of M.boxes) { if (b.c || b.x1 - b.x0 < 1.9 || b.z1 - b.z0 < 1.9) continue; const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, g = M.terrainH(x, z), o = b.occ || b.y1; if (o - g < 2.6 || (b.y0 ?? g) > g + 5 && !b.occ) continue; L.push([x, z, (b.x1 - b.x0) / 2, (b.z1 - b.z0) / 2, o]); }
    for (const s of this.sets) { const t = BAUM[s.k]; if (!t) continue; for (const b of s.b) for (const p of b.l) if (!p.off) B.push([p.x, p.z, t[0] * p.s, t[0] * p.s, p.y + p.R * 2 * t[1] * .8]); }
    const mach = (L, rund) => { if (!L.length) return; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(L.length * 4), h = new Float32Array(L.length); L.forEach((q, i) => { a.set([(q[0] - R.x) / R.z * 2 - 1, (q[1] - R.y) / R.w * 2 - 1, q[2] / R.z * 2, q[3] / R.w * 2], i * 4); h[i] = q[4]; }); g.setAttribute('q', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('hh', new THREE.InstancedBufferAttribute(h, 1)); g.instanceCount = L.length;
      const m = new THREE.ShaderMaterial({ vertexShader: 'attribute vec4 q; attribute float hh; varying float h; varying vec2 u; void main(){ u = position.xy; h = hh; gl_Position = vec4(q.xy + position.xy * q.zw, 0., 1.); }', fragmentShader: `precision highp float; varying float h; varying vec2 u; void main(){ ${rund ? 'float d = dot(u, u); if (d > 1.) discard;' : ''} gl_FragColor = vec4(h${rund ? ' - d * 1.6' : ''}, 0., 0., 1.); }`, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), s = new THREE.Scene(), o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); this.pass(null, this.H, s); g.dispose(); m.dispose(); };
    mach(L, false); mach(B, true); this.zahl = [L.length, B.length];
  }
  /** je Bild hoechstens ein Durchgang; sofort: alles auf einmal */
  update(sofort) {
    const U = G.uSun.value; if (this.k < 0) { if (this.alt.dot(U) > .99996 && !sofort) return; this.sun.copy(U); this.k = 0; if (this.alt.dot(U) < .995) sofort = 1; this.alt.copy(U); }
    const S = this.S, s = this.sun, l = Math.hypot(s.x, s.z) || 1, tan = s.y / l, u = this.mS.uniforms, b = (this.a + 1) % 3, c = (this.a + 2) % 3;
    do { const k = this.k, w = k ? 2 ** (k - 1) : 1, m = w * this.te; u.d.value.set(s.x / l * m / G.uHeightR.value.z, s.z / l * m / G.uHeightR.value.w); u.ab.value = tan * m; u.erst.value = k ? 0 : 1; u.t.value = k ? S[k & 1 ? b : c].texture : this.H.texture; this.pass(this.mS, S[k & 1 ? c : b]); if (++this.k === WEIT) { this.a = (WEIT - 1) & 1 ? c : b; this.k = -1; G.uFernS.value = S[this.a].texture; } } while (sofort && this.k >= 0);
  }
}
