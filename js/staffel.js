// Die Flugstaffel der Roten Garde: dunkelrote Jets mit Goldspitzen im Keil. Sie donnern tief ueber die Kolonne, ziehen farbigen Rauch, rollen oder faechern vor einem auf und kommen in weitem Bogen wieder.
// Nur fuers Auge und fuers Ohr: geschossen wird von den vier echten Jets (armee.js). Die Staffel der Mitspieler rechnet jeder selbst (fremdschar.js).
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { A } from './assets.js'; import { G, modelMaterial } from './materials.js'; import { Pool } from './props.js'; import { jetTeile } from './jet.js';
import { grob } from './grob.js'; import { SICHT } from './sicht.js'; import { clamp, damp, dampA, dist2, wrap } from './util.js';
/** Bahn: halbe Gerade, Halbmesser der Kehren, Tempo; F: Faecher der Hoehenmessung, TR: Punkte je Rauchfahne, TT: Abstand in Sekunden */
const GA = 330, KR = 190, LANG = GA * 4 + KR * 2 * Math.PI, TEMPO = 84, F = 42, TR = 60, TT = .11, MAX = 9, PI = Math.PI, glatt = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ROT = [.25, .004, .003], GOLD = [.95, .56, .12], WEISS = [.8, .8, .78], RAUCH = [GOLD, [.78, .03, .03], [.78, .03, .03], WEISS, WEISS, [.78, .03, .03], [.78, .03, .03], GOLD, GOLD], m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), W1 = {};
/** Wanderfalke in Paradelack: Bauch rot statt grau, Fluegelspitzen, Nase und Entenfluegel aus Gold */
function parade() {
  if (W1.g) return W1; const g = A.geo.falke.toNonIndexed(), p = g.attributes.position.array, c = g.attributes.aCol.array, m = g.attributes.aMat.array;
  for (let i = 0; i < p.length / 3; i += 3) { let lack = 1, grau = 1; for (let j = i; j < i + 3; j++) { if (m[j * 4 + 3] !== 1) lack = 0; if (!(c[j * 4] === 13 && c[j * 4 + 1] === 15 && c[j * 4 + 2] === 18)) grau = 0; } if (!lack && !grau) continue; const x = Math.abs(p[i * 3] + p[i * 3 + 3] + p[i * 3 + 6]) / 3, z = (p[i * 3 + 2] + p[i * 3 + 5] + p[i * 3 + 8]) / 3, gold = lack && (x > 3.6 && x < 5.3 || z > 6.1 || x > 1.3 && x < 2.6 && z > 1 && z < 2.6); for (let j = i; j < i + 3; j++) { c.set(gold ? [214, 138, 34] : [255, 255, 255], j * 4); m.set(gold ? [58, 255, 0, 0] : [70, 46, 0, 1], j * 4); } }
  g.computeBoundingSphere(); W1.g = g; W1.f = grob(g, .3); return W1;
}
/** Ort auf der Bahn: laengs, quer, Richtung, Lage in der Kehre */
function bahn(s) { s = ((s % LANG) + LANG) % LANG; if (s < GA * 2) return [s - GA, 0, 0, 0]; s -= GA * 2; const b = KR * PI; if (s < b) { const w = s / KR; return [GA + Math.sin(w) * KR, KR - Math.cos(w) * KR, w, 1]; } s -= b; if (s < GA * 2) return [GA - s, KR * 2, PI, 0]; const w = (s - GA * 2) / KR; return [-GA - Math.sin(w) * KR, KR + Math.cos(w) * KR, PI + w, 1]; }
export class Staffel {
  /** wer(): { x, y, z, yaw, n: Anzahl, flug: eigener Flieger oder null } oder null */
  constructor(W, wer, eigen) { this.W = W; this.wer = wer; this.eigen = eigen; this.J = []; this.ton = []; this.H = new Float32Array(F); this.fk = 0; }
  bau() {
    const s = this.W.e.scene, mat = modelMaterial({ car: true }), g = parade(); mat.envMapIntensity = .5; this.P = { g: new Pool(s, g.g, mat, MAX, false), f: new Pool(s, g.f, mat, MAX, false), jet_f: new Pool(s, A.geo.jet_f, mat, MAX * 4, false) };
    const n = MAX * TR * 2, b = new THREE.BufferGeometry(), neu = (k, w) => { const a = new THREE.BufferAttribute(new Float32Array(n * w), w); a.setUsage(THREE.DynamicDrawUsage); b.setAttribute(k, a); return a; }; this.a = { p: neu('position', 3), t: neu('tan', 3), q: neu('dat', 3), c: neu('far', 3) }; const I = []; for (let j = 0; j < MAX; j++) for (let i = 0; i < TR - 1; i++) { const k = (j * TR + i) * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } b.setIndex(I); for (let j = 0; j < MAX; j++) for (let i = 0; i < TR * 2; i++) this.a.c.array.set(RAUCH[j], (j * TR * 2 + i) * 3);
    this.m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: G,
      vertexShader: 'attribute vec3 tan, dat, far; varying vec3 c; varying vec4 u; void main(){ /* dat: Seite, Alter, Dichte */ vec3 zu = cameraPosition - position, q = normalize(cross(tan, zu) + vec3(0., 1e-5, 0.)); float w = .55 + dat.y * 1.5 + sqrt(dat.y) * .7; c = far; u = vec4(dat.x, dat.y, dat.z, dot(position, tan)); vec3 p = position + q * dat.x * w; p.y -= dat.y * .25; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform sampler2D uWave; uniform float uNight; varying vec3 c; varying vec4 u; void main(){ float r = 1. - u.x * u.x; vec2 q = vec2(u.w * .021, u.x * .16 + u.y * .05); float n = texture2D(uWave, q).g * .6 + texture2D(uWave, q * 2.7 + .3).r * .4; float al = u.y / ' + (TR * TT).toFixed(2) + '; float a = pow(max(r, 0.), .8) * u.z * smoothstep(1., .55, al) * mix(.92, .5, al) * smoothstep(-.1 + al * .35, .5 + al * .25, n + r * .4); vec3 f = mix(c, vec3(dot(c, vec3(.4))) + .12, al * .35) * (.72 + .5 * sqrt(max(r, 0.)) * (.6 + n * .6)); /* heiss direkt an der Duese */ f += vec3(1.6, .55, .12) * exp(-u.y * 14.); gl_FragColor = vec4(f * mix(1., .2, uNight) * a, a); }' })); this.m.frustumCulled = false; this.m.renderOrder = 19; this.m.visible = false; s.add(this.m);
  }
  weg() { if (!this.J.length) return; this.J = []; this.ton.length = 0; this.leer(); }
  leer() { if (!this.P) return; this.m.visible = false; for (const k in this.P) { this.P[k].begin(); this.P[k].end(); } }
  /** Platz im Keil: seitlich, zurueck, hoch */
  platz(i) { const r = i + 1 >> 1, q = i % 2 ? 1 : -1; return i ? [q * r * 15.5, r * 13 + 5, -r * 1.2] : [0, 0, 0]; }
  /** Hoehe, die ueber Berg und Dach noetig ist: je Bild zwei Stellen der Bahn */
  messen() { for (let k = 0; k < 2; k++) { const i = this.fk = (this.fk + 1) % F; let h = 0; for (const v of [-45, 0, 45]) { const [x, z] = this.ort(i / F * LANG, v); h = Math.max(h, M.groundH(x, z), M.dachH(x, z, 900)); } this.H[i] = h; } }
  ort(s, v) { const [u, w, r] = bahn(s), a = u - Math.sin(r) * v, b = w + Math.cos(r) * v, S = Math.sin(this.yaw), C = Math.cos(this.yaw); return [this.x + S * a + C * b, this.z + C * a - S * b, u, r]; }
  noetig(s) { const f = ((s / LANG * F) % F + F) % F, i = f | 0, t = f - i, h = k => Math.max(this.H[(i + k) % F], this.H[(i + k + 1) % F], this.H[(i + k + 2) % F] - 12); return h(0) + (h(1) - h(0)) * t; }
  update(dt) {
    const W = this.W, q = this.wer(); if (!q) return this.weg(); if (!this.P) this.bau(); const J = this.J;
    if (!J.length) { this.x = q.x; this.z = q.z; this.y = q.y; this.yaw = q.yaw; this.s = -GA - 330; this.runde = 0; this.flug = 0; this.fw = 0; for (let k = 0; k < F / 2; k++) this.messen(); }
    while (J.length > q.n) J.pop(); while (J.length < q.n) J.push({ i: J.length, T: [], tt: 0, x: 0, y: 0, z: 0, neu: 1, yaw: q.yaw, pitch: 0, roll: 0, ex: 0, ey: 0, ez: 0 });
    const weit = dist2(q.x, q.z, this.x, this.z) > 500; if (weit) for (const j of J) { j.neu = 1; j.T.length = 0; } const k = weit ? 1 : 1 - Math.exp(-1.1 * dt); this.x += (q.x - this.x) * k; this.z += (q.z - this.z) * k; this.y += (q.y - this.y) * k; const dy = wrap(q.yaw - this.yaw); this.yaw += weit ? dy : clamp(dy * .5, -.13, .13) * dt; this.messen();
    const fl = q.flug ? 1 : 0, um = fl !== this.flug; this.flug = fl; const alt = this.s; this.s += TEMPO * dt; if (this.s > LANG - GA) { this.s -= LANG; this.runde++; } const [lu] = bahn(this.s), vor = this.s > -GA && this.s < GA * 2.6; this.show = this.runde % 2;
    if (this.eigen && !fl && alt < GA - 95 && this.s >= GA - 95 && !W.raum.an) { /* ueber die Koepfe hinweg */ W.audio.noise(2.6, 1500, 'lowpass', .55, .6, 90); W.audio.noise(1.5, 90, 'lowpass', .6, .8, 40); W.later(.35, () => W.shake?.(.22)); }
    for (const j of J) {
      const [a, b, h] = this.platz(j.i); let x, y, z, rauch = 0, dreh = 0;
      if (fl) { const c = q.flug, s = Math.sin(c.yaw), o = Math.cos(c.yaw), v = 62 - b; x = c.x + o * a + s * v; z = c.z - s * a + o * v; y = Math.max(c.y + 13 + h + (c.pitch ? -Math.sin(c.pitch) * v : 0), M.groundH(x, z) + 14); rauch = c.v > 30 || c.fv > 30 ? 1 : 0; }
      else { const s = this.s - b, auf = this.show ? glatt(GA + 110, GA * 2, s) * (1 - glatt(GA * 2 + 420, GA * 2 + 900, s)) : 0, tief = glatt(-GA * .9, GA * .5, s) * (1 - glatt(GA * 1.35, GA * 2.3, s)); let u, w; [x, z, u, w] = this.ort(s, a * (1 + auf * 2.6)); y = Math.max(this.y + 112 - 70 * tief, this.noetig(s) + 24) + h + auf * (Math.abs(a) * .55 + (j.i ? 0 : 60)); rauch = glatt(-GA * 1.15, -GA * .7, s) * (1 - glatt(GA * 2 + 250, GA * 2 + 420, s)); if (!this.show) dreh = glatt(GA + 70 + b, GA + 300 + b, s) * PI * 2 * (a < 0 ? -1 : 1); }
      if (um && !j.neu) { j.ex = j.x - x; j.ey = j.y - y; j.ez = j.z - z; } const f = Math.exp(-.9 * dt); j.ex *= f; j.ey *= f; j.ez *= f; x += j.ex; y += j.ey; z += j.ez; if (j.neu) { j.neu = 0; j.x = x; j.y = y; j.z = z; j.ys = y; continue; }
      j.ys = fl ? y : damp(j.ys, y, y > j.ys ? 3 : 1.7, dt); y = j.ys; const dx = x - j.x, dy = y - j.y, dz = z - j.z, l = Math.hypot(dx, dz), v = l / Math.max(dt, .001), ya = j.yaw; if (v > 12) { j.yaw = dampA(j.yaw, Math.atan2(dx, dz), 6, dt); j.pitch = damp(j.pitch, clamp(-Math.atan2(dy, l), -.9, .9), 4, dt); } else if (fl) { j.yaw = dampA(j.yaw, q.flug.yaw, 4, dt); j.pitch = damp(j.pitch, 0, 4, dt); }
      j.roll = damp(j.roll, fl ? clamp((q.flug.roll || 0) * .8, -1.2, 1.2) : clamp(-wrap(j.yaw - ya) / Math.max(dt, .001) * 2.6, -1.25, 1.25), 3, dt); j.dreh = dreh; j.x = x; j.y = y; j.z = z; j.v = v; j.r = rauch;
      for (const t of j.T) t.a += dt; while (j.T.length && j.T[j.T.length - 1].a > TR * TT) j.T.pop(); if ((j.tt += dt) >= TT) { j.tt %= TT; j.T.unshift({ x, y, z, a: 0, r: rauch, h: this.heck(j) }); if (j.T.length > TR - 1) j.T.length = TR - 1; }
    }
    const L = J[0]; this.ton[0] = Object.assign(this.ton[0] || { jet: 1, hp: 1, fly: 1, s: { top: 100 } }, { x: L.x, z: L.z, thr: 1, fv: TEMPO });
  }
  gross(i) { return i ? 1.4 : 1.9; }
  /** Ende des Rumpfs, dort tritt der Rauch aus */
  heck(j) { const k = 6.2 * this.gross(j.i), c = Math.cos(j.pitch); return [j.x - Math.sin(j.yaw) * c * k, j.y + Math.sin(j.pitch) * k + 1.7 * this.gross(j.i), j.z - Math.cos(j.yaw) * c * k]; }
  zeichnen(cam) {
    if (!this.J.length) return; const W = this.W, P = this.P, klein = W.q.small; if (W.raum.an || W.mis.cine) return this.leer(); for (const k in P) P[k].begin(); const { p, t, q } = this.a; let da = 0;
    for (const j of this.J) {
      const g = this.gross(j.i), d = Math.hypot(j.x - cam.x, j.y - cam.y, j.z - cam.z); if (d < 1500 && SICHT.da(j.x, j.y + 2, j.z, 9 * g, j.y + 6)) { q0.setFromEuler(e0.set(j.pitch, j.yaw, 0, 'YXZ')); m4.compose(v0.set(j.x, j.y, j.z), q0, v1.setScalar(g)); /* rollen um die Rumpfachse, nicht um die Raeder */ m4.multiply(W1.r ||= new THREE.Matrix4()).multiply(roll(j.roll + j.dreh)); (d < (klein ? 90 : 170) ? P.g : P.f).add(m4.elements, ...ROT, 0); jetTeile({ jet_f: P.jet_f }, W1.c ||= { kind: 'falke', g: A.meta.falke, s: { jet: 1 }, thr: 1, fly: true, fw: 1, col: ROT, v: 90, fv: 90, L: 5.9, mode: 'net', hp: 1, nachbrenner: 1, x: 0, z: 0, y: 9999 }, m4.elements, G.uTime.value); }
      let k = j.i * TR; const T = j.T, n = T.length, H = this.heck(j); for (let i = 0; i < TR; i++, k++) { const o = i ? T[Math.min(i, n) - 1] : null, h = o ? o.h : H, a = o ? o.a : 0, r = i > n ? 0 : o ? o.r : j.r, vo = i > 1 && T[i - 2] ? T[i - 2].h : H, na = T[Math.min(i, n - 1)]?.h || h; let x = vo[0] - na[0], y = vo[1] - na[1], z = vo[2] - na[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; if (r > .02) da = 1; for (let s = 0; s < 2; s++) { const v = (k * 2 + s) * 3; p.array[v] = h[0]; p.array[v + 1] = h[1]; p.array[v + 2] = h[2]; t.array[v] = x; t.array[v + 1] = y; t.array[v + 2] = z; q.array[v] = s ? 1 : -1; q.array[v + 1] = a; q.array[v + 2] = r; } }
    }
    const N = this.J.length * TR * 2 * 3; for (const a of [p, t, q]) { a.clearUpdateRanges(); a.addUpdateRange(0, N); a.needsUpdate = true; } this.m.geometry.setDrawRange(0, this.J.length * (TR - 1) * 6); this.m.visible = !!da; for (const k in P) P[k].end();
  }
}
const r1 = new THREE.Matrix4(), r2 = new THREE.Matrix4();
function roll(w) { return r1.makeTranslation(0, 1.8, 0).multiply(r2.makeRotationZ(w)).multiply(r2.makeTranslation(0, -1.8, 0)); }
