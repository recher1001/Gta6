// Rauchsaeulen und Feuer auf angeschlagenen Schiffen. Alles rechnet die Grafikkarte aus der Uhrzeit, die CPU liefert nur je Brandstelle Ort und Staerke: ein Zeichenaufruf fuer alle
import * as THREE from '../vendor/three.module.min.js';
import { G } from './materials.js';
import { SEE } from './frachter.js';
import { clamp, dist2 } from './util.js';
const MAX = 22, RAUCH = 13, FEUER = 7, JE = RAUCH + FEUER;
export class Schiffsbrand {
  constructor(scene) {
    const g = this.g = new THREE.InstancedBufferGeometry(), S = new Float32Array(MAX * JE * 3); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < MAX; i++) for (let j = 0; j < JE; j++) S.set([i, j < RAUCH ? (j + .37 * (i % 3)) / RAUCH : (j - RAUCH) / FEUER, j < RAUCH ? 0 : 1], (i * JE + j) * 3); g.setAttribute('s', new THREE.InstancedBufferAttribute(S, 3)); g.instanceCount = 0;
    this.A = Array.from({ length: MAX }, () => new THREE.Vector4()); this.B = Array.from({ length: MAX }, () => new THREE.Vector4());
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: G.uTime, uWave: G.uWave, uHor: G.uHor, uSunCol: G.uSunCol, uSun: G.uSun, uNight: G.uNight, uFogD: G.uFogD, a: { value: this.A }, b: { value: this.B } },
      vertexShader: `uniform float uTime, uFogD; uniform vec4 a[${MAX}], b[${MAX}]; attribute vec3 s; varying vec2 u; varying vec4 v; varying float n;
      void main(){ int i = int(s.x + .5); vec4 A = a[i], B = b[i]; u = position.xy; n = s.y * 7.3 + s.x * 1.7; float T = s.z > .5 ? .75 : 7.5, z = uTime / T + s.y, l = fract(z), t = l * T, w = floor(z) * 2.4 + n * 9.; vec3 p = A.xyz; float r, k;
        if (s.z < .5) { p += vec3(1.5 * t + sin(w) * (.3 + t * .22), 3.1 * t - t * t * .12, .5 * t + cos(w * 1.3) * (.3 + t * .22)) * mix(A.w, 1., .22); p.xz -= B.xy * t * .42 * min(1., A.w); r = A.w * (1. + pow(l, .7) * 4.8); k = smoothstep(0., .07, l) * pow(1. - l, 1.3) * .78 * smoothstep(l - .08, l + .08, B.z * 1.15); }
        else { p += vec3(sin(w) * .8, .15 + t * 3.6, cos(w * 1.7) * .8) * A.w * vec3(1. - l * .6, 1., 1. - l * .6); r = A.w * (1.15 - l * .8); k = smoothstep(0., .15, l) * (1. - l) * B.w; }
        v = vec4(l, k, s.z, B.w); vec4 q = viewMatrix * vec4(p, 1.); float d = -q.z; v.y *= smoothstep(1.5, 5., d) * exp(-d * uFogD * .9); if (B.z <= 0. || v.y < .004) { gl_Position = vec4(2., 2., 2., 1.); return; } float c = cos(w + l * 1.2), e = sin(w + l * 1.2); q.xy += (s.z > .5 ? position.xy * vec2(.8, 1.25) : mat2(c, e, -e, c) * position.xy) * r; gl_Position = projectionMatrix * q; }`,
      fragmentShader: `uniform sampler2D uWave; uniform vec3 uHor, uSunCol, uSun; uniform float uTime, uNight; varying vec2 u; varying vec4 v; varying float n;
      void main(){ float d = 1. - dot(u, u); if (d <= 0.) discard;
        if (v.z > .5) { float f = texture2D(uWave, vec2(u.x * .22 + n, u.y * .14 - uTime * .55 + n * 3.)).g, k = smoothstep(.36, .75, f * .7 + d * .5 - max(u.y, 0.) * .22) * v.y; gl_FragColor = vec4(mix(vec3(2.6, .5, .05), vec3(4.2, 2.1, .55), smoothstep(.3, .9, k)) * k, k * .35); return; }
        float f = texture2D(uWave, u * .13 + n).g * .62 + texture2D(uWave, u * .34 + n * 2.1).r * .38, k = smoothstep(.12, .72, d * .85 + (f - .5) * 1.1) * v.y; vec3 li = uHor * .75 + uSunCol * clamp(uSun.y * 1.4, .05, 1.) * .22; float hell = mix(.09, .3, v.x) * (.72 + .5 * f + .16 * u.y);
        vec3 c = li * hell * (1. - uNight * .55) + vec3(1.5, .38, .05) * v.w * pow(max(1. - v.x * 9., 0.), 2.) * .3; gl_FragColor = vec4(c * k, k); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 19; this.m.visible = false; scene.add(this.m);
  }
  /** Angeschlagene Schiffe: erst eine Rauchfahne, dann Feuer an bis zu drei Stellen; ohne begehbares Deck auch Schlagseite */
  update(dt, W) {
    const k = W.cam.position; let n = 0; for (const c of W.cars.list) {
      if (!c.boat || c.L < 6 || c.gone) continue; const tief = c.tief || 0, an = c.hp < 70 && tief < (c.hp > 0 ? 1.2 : 7); if (!an && !(c.glut > 0)) { c.schlag = 0; continue; } c.glut = clamp((c.glut || 0) + (an ? dt / 6 : -dt / 2.5));
      if (!c.g.deck) c.schlag = clamp((60 - c.hp) / 60) * .1 * (c.sa ||= Math.random() < .5 ? -1 : 1); if (n >= MAX || dist2(c.x, c.z, k.x, k.z) > 1100) continue;
      const m = c.hp < 22 ? 3 : c.hp < 45 ? 2 : 1, g = clamp(c.L / 24, .4, 2), y = c.y + (c.g.deck?.[0][1] ?? Math.min(c.H * .3, 2.6)); for (let i = 0; i < m && n < MAX; i++) { const [x, z] = SEE.welt(c, (i % 2 ? .4 : -.4) * c.W, [-.3, .36, .04][i] * c.L); this.A[n].set(x, y + .2, z, g); this.B[n].set(c.vx, c.vz, c.glut, clamp((52 - c.hp) / 25) * clamp(1 - tief / 2)); n++; }
    } for (const f of W.jobs?.feuer || []) if (f.k > 0 && n < MAX) { this.A[n].set(f.x, f.y, f.z, f.g); this.B[n].set(0, 0, .35 + f.k * .65, f.k); n++; } /* Feuerwehr (jobs.js) */ this.m.visible = n > 0; this.g.instanceCount = n * JE;
  }
}
