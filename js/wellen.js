import * as THREE from '../vendor/three.module.min.js';
import { G } from './materials.js';
import * as M from './world_map.js';
import { clamp } from './util.js';
// Eine Wellenformel fuer Bild und Physik: was im Wasser schwimmt, sitzt genau auf den Wellen, die man sieht.
// je Welle: Richtung x, z, Laenge, Hoehe
const W5 = [[.35, -.94, 46, .32], [-.55, -.84, 27, .22], [.86, -.51, 15.5, .145], [-.93, -.37, 9.1, .085], [.12, .99, 5.7, .046]].map(([x, z, l, a]) => { const q = Math.hypot(x, z), k = 6.28319 / l; return { x: x / q, z: z / q, l, a, k, w: Math.sqrt(9.81 * k) }; }), SCH = 1.7;
const f = v => v.toFixed(5), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Staerke des Seegangs: am Strand fast glatt, im Hafen und in der Lagune der Privatinsel ruhig, draussen hoch */
export const kraft = (x, z) => { const d = -M.terrainH(x, z), ruhe = .4 + .6 * ss(125, 230, Math.min(Math.hypot(x - 1240, z + 1030), Math.hypot(x - 1190, z - 630) * .7)); return ruhe * (.05 + .72 * ss(.8, 7, d) + .72 * Math.max(ss(9.5, 22, d), ss(570, 720, z) * .8)) * (1 + G.uStorm.value * .7); };
/** Wasserhoehe an einer Stelle; die Wellen schieben das Wasser auch seitlich, darum zwei Naeherungen */
export function hoehe(x, z, k) {
  { const p = M.poolAt(x, z); if (p) return p.w; } k ??= kraft(x, z);
  const t = G.uTime.value; let px = x, pz = z; for (let j = 0; j < 2; j++) { let dx = 0, dz = 0; for (const w of W5) { const c = Math.cos((px * w.x + pz * w.z) * w.k - w.w * t) * w.a * k * SCH; dx += w.x * c; dz += w.z * c; } px = x - dx; pz = z - dz; }
  let h = 0; for (const w of W5) h += Math.sin((px * w.x + pz * w.z) * w.k - w.w * t) * w.a * k; return k < .5 ? h + brandung(-M.terrainH(x, z), x, z) : h;
}
/** Brandung: Wellen laufen auf den Strand zu, werden steil und brechen. Phase haengt an der Wassertiefe, damit die Kaemme der Uferlinie folgen */
function brandung(d, x, z) { if (d > 4.2 || d < .1) return 0; const q = (d * 5.7 + G.uTime.value * 1.05 + Math.sin(x * .041 + z * .013) * 1.7 + Math.sin(x * .113 - z * .05) * .6) * .159155, i = Math.floor(q), u = q - i; return .85 * (1 - ss(1.9, 4.2, d)) * ss(.1, .8, d) * (.6 + .4 * Math.sin(i * 2.4 + x * .035)) * (1 + G.uStorm.value * .6) * ss(.24, .5, u) * (1 - ss(.5, 1, u)) ** 1.6; }
export const BRAND = /* glsl */`vec4 brand(float d, vec2 p){ float q = (d * 5.7 + uTime * 1.05 + sin(p.x * .041 + p.y * .013) * 1.7 + sin(p.x * .113 - p.y * .05) * .6) * .159155, i = floor(q), u = q - i, a = .85 * (1. - smoothstep(1.9, 4.2, d)) * smoothstep(.1, .8, d) * (.6 + .4 * sin(i * 2.4 + p.x * .035)) * (1. + uStorm * .6), f = smoothstep(.24, .5, u) * pow(1. - smoothstep(.5, 1., u), 1.6); return vec4(a * f, a, u, f); }`;
export const KRAFT = /* glsl */`float kraft(float d, vec2 p){ return (.4 + .6 * smoothstep(125., 230., distance(p, vec2(1240., -1030.)))) * (.05 + .72 * smoothstep(.8, 7., d) + .72 * max(smoothstep(9.5, 22., d), smoothstep(570., 720., p.y) * .8)) * (1. + uStorm * .7); }`;
/** Verschiebung eines Punktes; weit weg verschwinden erst die kurzen, dann die langen Wellen */
export const WELLE = /* glsl */`vec3 welle(vec2 p, float D, float k){ vec3 o = vec3(0.); float s, c, a, f;
${W5.map(w => `  f = (p.x * ${f(w.x)} + p.y * ${f(w.z)}) * ${f(w.k)} - ${f(w.w)} * uTime; a = ${f(w.a)} * k * (1. - smoothstep(${f(w.l * 4)}, ${f(w.l * 11)}, D)); s = sin(f); c = cos(f) * ${f(SCH)}; o += vec3(${f(w.x)} * c, s, ${f(w.z)} * c) * a;`).join('\n')}
  return o; }`;
/** Neigung (xy) und Faltung (z: wie stark sich das Wasser am Kamm zusammenschiebt) */
export const NEIGUNG = /* glsl */`vec3 neigung(vec2 p, float D, float k){ vec3 o = vec3(0.); float a, f;
${W5.map(w => `  f = (p.x * ${f(w.x)} + p.y * ${f(w.z)}) * ${f(w.k)} - ${f(w.w)} * uTime; a = ${f(w.a * w.k)} * k * (1. - smoothstep(${f(w.l * 9)}, ${f(w.l * 30)}, D)); o += vec3(vec2(${f(w.x)}, ${f(w.z)}) * cos(f), sin(f) * ${f(SCH)}) * a;`).join('\n')}
  o.xy /= max(1. - o.z, .4); return o; }`;
/** Netz um die Kamera: innen fein, aussen grob; die aeusseren Ringe zuerst, damit nahe Kaemme ferne Taeler verdecken */
export function netz(R, S) {
  const P = [], I = [], r = [0]; { const q = Math.pow(460 / .8, 1 / (R - 3)); let v = .8; for (let i = 0; i < R - 2; i++) { r.push(v); v *= q; } r.push(1500, 9000); }
  r.forEach(v => { for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2; P.push(Math.sin(a) * v, 0, Math.cos(a) * v); } }); for (let i = r.length - 2; i >= 0; i--) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; I.push(a, b, b + 1); if (i) I.push(a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
/** setzt ein Boot auf die Wellen: Auftrieb an Bug, Heck und beiden Seiten, Schwerkraft in der Luft */
export function schwimmen(c, dt, tief, nick, roll, W) {
  const s = Math.sin(c.yaw), q = Math.cos(c.yaw), l = c.L * .72, b = c.W * .85, k = kraft(c.x, c.z), a = hoehe(c.x + s * l, c.z + q * l, k), h = hoehe(c.x - s * l, c.z - q * l, k), r = hoehe(c.x + q * b, c.z - s * b, k), g = hoehe(c.x - q * b, c.z + s * b, k), m = (a + h) * .36 + (r + g) * .14, n = Math.max(1, Math.ceil(dt * 90)), e = dt / n;
  if (c.wy0 === undefined || Math.abs(c.y - m) > 3) { c.y = m - tief; c.vy = 0; c.wy0 = m; } const vm = clamp((m - c.wy0) / Math.max(dt, .001), -6, 6), nass = c.y < m + .32; c.wy0 = m;
  for (let i = 0; i < n; i++) { const d = m - tief - c.y, im = d > -.33; c.vy += (im ? d * 30 - (c.vy - vm) * (c.vy < vm ? 6.5 : 4.2) : -9.81) * e; c.y += c.vy * e; }
  if (c.hoch && nass) { const v = vm - c.hv; if (v > 1.4) { W?.fx.platsch(c.x + s * l * .5, c.z + q * l * .5, Math.min(26, v * 7 | 0), .45 + v * .12, c.vx * .6, c.vz * .6); if (c.mode === 'player') { W?.audio.splash(); W?.shake?.(Math.min(.25, v * .05)); } } } c.hoch = !nass; c.hv = c.vy;
  const luft = nass ? 1 : .15, f = 1 - Math.exp(-7.5 * luft * dt); c.pitch += (nick - Math.atan2(a - h, l * 2) - c.pitch) * f; c.roll += (roll + Math.atan2(r - g, b * 2) - c.roll) * f; return nass;
}
// ---- Kielwasser: ein Schaumband hinter jedem fahrenden Boot, das sich oeffnet und verblasst; dazu Ringe um alles, was ins Wasser faellt
const NB = 4, NP = 72, QU = [-1, -.72, -.3, .3, .72, 1], NQ = QU.length, NR = 28;
const KOPF = `precision highp float; uniform float uTime, uStorm, uFogD, uNight; uniform sampler2D uHeight, uWave; uniform vec4 uHeightR; uniform vec3 uHor, uSunCol, uSun; ${KRAFT} float bett(vec2 p){ return max(-texture2D(uHeight, (p - uHeightR.xy) / uHeightR.zw).r, 0.); } vec3 schaumlicht(){ return (uHor * .75 + uSunCol * clamp(uSun.y * 1.6, .08, 1.) * .3) * (1. - uNight * .75) + .01; }`;
export class Spur {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), n = NB * NP * NQ; this.p = new Float32Array(n * 3); this.d = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('d', new THREE.BufferAttribute(this.d, 4).setUsage(THREE.DynamicDrawUsage));
    const I = []; for (let b = 0; b < NB; b++) for (let i = 0; i < NP - 1; i++) for (let j = 0; j < NQ - 1; j++) { const a = (b * NP + i) * NQ + j; I.push(a, a + NQ, a + 1, a + 1, a + NQ, a + NQ + 1); } g.setIndex(I);
    const o = { transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: G };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...o, vertexShader: `${KOPF} ${WELLE} attribute vec4 d; varying vec4 v; varying vec2 w; varying float D; void main(){ v = d; w = position.xz; D = distance(cameraPosition.xz, w); vec3 h = welle(w, D, kraft(bett(w), w)); vec3 q = vec3(w.x, h.y + .035 + D * .0012, w.y); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
      fragmentShader: `${KOPF} varying vec4 v; varying vec2 w; varying float D; void main(){ if (v.w <= .003 || cameraPosition.y < -.4) discard; float x = abs(v.x), alt = v.y, a = texture2D(uWave, w * .11).g, b = texture2D(uWave, w.yx * .27 + .3).r, n = a * .55 + b * .45, l = 1. - smoothstep(.0, .13, abs(n - .5)); float g = texture2D(uWave, w * vec2(.43, .39) + .6).g, rauh = smoothstep(.34, .66, n * .6 + g * .4), y = x + (n - .5) * .5 + (g - .5) * .2, kern = smoothstep(.62, .0, y) * exp(-alt * .6), arm = smoothstep(.42, .84, x + (n - .5) * .22) * smoothstep(1., .8, x) * smoothstep(1., .82, y) * exp(-alt * .45), flae = smoothstep(.95, .4, y) * exp(-alt * .28); float s = kern * (.3 + rauh * .85) + arm * (.12 + rauh * .55 + l * .5) + flae * l * .42; s *= smoothstep(.08, .5, s + (n - .5) * .5); float al = clamp(s, 0., 1.) * v.w * exp(-D * uFogD * 1.4); gl_FragColor = vec4(schaumlicht(), al * .93); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 11; scene.add(this.m); this.b = Array.from({ length: NB }, () => ({ c: null, P: [], t: 0 }));
    const r = this.rg = new THREE.InstancedBufferGeometry(), RP = [], RI = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) RP.push(i / 2.5 - 1, 0, j / 2.5 - 1); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j; RI.push(a, a + 1, a + 6, a + 1, a + 7, a + 6); } r.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3)); r.setIndex(RI); this.ra = new THREE.InstancedBufferAttribute(new Float32Array(NR * 4), 4).setUsage(THREE.DynamicDrawUsage); r.setAttribute('q', this.ra); r.instanceCount = 0; this.R = [];
    this.rm = new THREE.Mesh(r, new THREE.ShaderMaterial({ ...o, vertexShader: `${KOPF} ${WELLE} attribute vec4 q; varying vec2 u, w; varying float a; void main(){ u = position.xz; a = q.w; w = q.xy + u * q.z; float D = distance(cameraPosition.xz, w); vec3 h = welle(w, D, kraft(bett(w), w)); gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h.y + .03 + D * .0012, w.y, 1.); }`,
      fragmentShader: `${KOPF} varying vec2 u, w; varying float a; void main(){ float r = length(u); if (r > 1. || a < .004 || cameraPosition.y < -.4) discard; float n = texture2D(uWave, w * .23).g, k = smoothstep(.6, .84, r) * smoothstep(1., .88, r) + smoothstep(.36, .5, r) * smoothstep(.62, .52, r) * .5 + smoothstep(.5, .0, r) * .5 * a; gl_FragColor = vec4(schaumlicht(), clamp(k * (.35 + n) * a * 1.25, 0., .9)); }` }));
    this.rm.frustumCulled = false; this.rm.renderOrder = 11; scene.add(this.rm);
  }
  /** Ring im Wasser: Groesse am Ende, Dauer, Deckkraft */
  ring(x, z, s = 2, t = 1.6, a = .7) { if (M.poolAt(x, z)) return window.W?.e.becken?.ring(x, z, Math.min(1.6, .35 + s * .3)); if (this.R.length >= NR) this.R.shift(); this.R.push({ x, z, s, t, T: t, a }); }
  update(dt, cars, cam) {
    this.t = (this.t || 0) + dt; for (const B of this.b) if (B.c && (B.c.gone || !B.c.boat)) B.c = null;
    for (const c of cars) { if (!c.boat || c.gone || c.hp <= 0 || Math.hypot(c.vx, c.vz) < 1.2 || Math.hypot(c.x - cam.x, c.z - cam.z) > 260 || this.b.some(B => B.c === c)) continue; const B = this.b.find(B => !B.c && !B.P.length) || c.mode === 'player' && this.b[0]; if (B) { B.c = c; B.P = []; } }
    let da = 0; for (let b = 0; b < NB; b++) { const B = this.b[b], P = B.P, c = B.c; for (const p of P) p.a += dt; while (P.length && P[P.length - 1].a > 9) P.pop();
      if (c) { const v = Math.hypot(c.vx, c.vz), s = Math.sin(c.yaw), q = Math.cos(c.yaw), x = c.x - s * c.L * .8, z = c.z - q * c.L * .8, kr = c.hoch ? 0 : clamp((v - .8) / 7); if (!P.length || Math.hypot(P[1]?.x - x, P[1]?.z - z) > Math.max(.8, v * .09) || !P[1]) { P.unshift({ x, z, dx: q, dz: -s, a: 0, k: kr, v }); if (P.length > NP) P.pop(); } const H = P[0]; H.x = x; H.z = z; H.dx = q; H.dz = -s; H.a = 0; H.k = kr; H.v = v; if (v < .8 && P.every(p => p.a > 6 || p.k < .05)) { B.c = null; P.length = 0; } }
      for (let i = 0; i < NP; i++) { const p = P[Math.min(i, P.length - 1)], o = (b * NP + i) * NQ, br = p ? (c?.W || 1.1) * .75 + (1 - Math.exp(-p.a * .55)) * (1.6 + p.v * .32) : 0, al = p && i < P.length - 1 ? p.k * clamp((9 - p.a) / 3) : 0; if (al > .01) da = 1; for (let j = 0; j < NQ; j++) { const e = (o + j) * 3, g = (o + j) * 4; this.p[e] = p ? p.x + p.dx * br * QU[j] : 0; this.p[e + 1] = 0; this.p[e + 2] = p ? p.z + p.dz * br * QU[j] : 0; this.d[g] = QU[j]; this.d[g + 1] = p ? p.a : 0; this.d[g + 3] = al; } } }
    this.m.visible = !!da; if (da) { this.g.attributes.position.needsUpdate = true; this.g.attributes.d.needsUpdate = true; }
    let n = 0; for (let i = this.R.length - 1; i >= 0; i--) { const r = this.R[i]; if ((r.t -= dt) <= 0) { this.R.splice(i, 1); continue; } const u = 1 - r.t / r.T; this.ra.array.set([r.x, r.z, r.s * (.18 + .82 * (1 - (1 - u) * (1 - u))), r.a * (1 - u) * Math.min(1, u * 9 + .25)], n++ * 4); } this.rg.instanceCount = n; this.rm.visible = n > 0; if (n) this.ra.needsUpdate = true;
  }
}
