import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { patch, POOLW, modelMaterial } from './materials.js';
import { Pool } from './props.js';
// Schwimmbecken: Loch im Boden, Wasserflaeche aus einem Blender-Netz, Ringe von Schwimmern. Das Becken selbst (Fliesen, Stufen, Leiter) ist ein Modell (tools/make_pool.py)
const NR = 6;
/** schneidet Rechtecke [x0, z0, x1, z1] sauber aus einem Boden aus; Dreiecke am Rand werden geteilt */
export function schneiden(g, R, oben = 1e9) {
  if (!R.length) return g; const at = Object.entries(g.attributes), pos = g.attributes.position, P = pos.array, I = g.index.array, out = []; g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox; R = R.filter(r => r[2] > b.min.x && r[0] < b.max.x && r[3] > b.min.z && r[1] < b.max.z); if (!R.length) return g;
  let n = pos.count; const neu = at.map(() => []), wert = (k, i, j) => { const a = at[k][1], s = a.itemSize; return i < pos.count ? a.array[i * s + j] : neu[k][(i - pos.count) * s + j]; }, X = i => wert(ip, i, 0), Z = i => wert(ip, i, 2), ip = at.findIndex(a => a[0] === 'position');
  const misch = (i, j, t) => { at.forEach(([, a], k) => { for (let q = 0; q < a.itemSize; q++) neu[k].push(wert(k, i, q) * (1 - t) + wert(k, j, q) * t); }); return n++; };
  const teile = (V, f) => { const A = [], B = []; for (let i = 0; i < V.length; i++) { const p = V[i], q = V[(i + 1) % V.length], a = f(p), c = f(q); if (a >= 0) A.push(p); if (a <= 0) B.push(p); if (a > 0 && c < 0 || a < 0 && c > 0) { const m = misch(p, q, a / (a - c)); A.push(m); B.push(m); } } return [A, B]; };
  let L = []; for (let i = 0; i < I.length; i += 3) L.push([I[i], I[i + 1], I[i + 2]]);
  for (const r of R) { const K = [], S = [i => r[0] - X(i), i => X(i) - r[2], i => r[1] - Z(i), i => Z(i) - r[3]]; for (const T of L) { if (S.some(f => T.every(i => f(i) >= 0)) || oben < 1e9 && T.some(i => wert(ip, i, 1) > oben)) { K.push(T); continue; } let V = T; for (const f of S) { const [a, c] = teile(V, f); for (let i = 2; i < a.length; i++) K.push([a[0], a[i - 1], a[i]]); V = c; if (V.length < 3) break; } } L = K; }
  for (const T of L) out.push(T[0], T[1], T[2]); const h = new THREE.BufferGeometry(); at.forEach(([k, a], i) => { const C = a.array.constructor, w = new C(n * a.itemSize); w.set(a.array); w.set(C === Float32Array ? neu[i] : neu[i].map(Math.round), pos.count * a.itemSize); h.setAttribute(k, new THREE.BufferAttribute(w, a.itemSize, a.normalized)); }); h.setIndex(out); h.computeBoundingSphere(); h.userData = g.userData; return h;
}
export const loecher = () => M.pools.map(p => p.loch);
export function wasserMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: true, depthWrite: false }); m.premultipliedAlpha = true;
  return patch(m, { refl: true, uniforms: POOLW.u, fd: POOLW.f, vd: POOLW.f, fogK: '0.', vp: '{ vec3 ip = (modelMatrix * vec4(transformed, 1.)).xyz; float h; vec2 g; vec3 H; pwell(ip.xz, h, g, H); transformed.y += h * smoothstep(70., 25., distance(ip, cameraPosition)); }',
    post: s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `{ vec3 Vr = vW - cameraPosition; float D = length(Vr), h; vec3 V = Vr / D, H; vec2 g; pwell(vW.xz, h, g, H); float fn = 1. / (1. + D * .035); vec2 q = vW.xz * .43 + uTime * vec2(.031, .019), r = vW.zx * .61 - uTime * vec2(.023, .034); float k = vno(q) + vno(r); g += vec2(k - vno(q + vec2(.02, 0.)) - vno(r + vec2(0., .02)), k - vno(q + vec2(0., .02)) - vno(r + vec2(.02, 0.))) * .16; g *= fn;
      vec3 n = normalize(vec3(-g.x, 1., -g.y)); if (V.y > 0.) n = -n; float nv = max(dot(-V, n), 0.), F = .02 + .98 * pow(1. - nv, 5.); vec3 R = reflect(V, n); R.y = abs(R.y) + .015; vec3 e = envRefl(vW, normalize(R), .02 + D * .0006); float sp = max(dot(normalize(R), uSun), 0.); vec3 gl = uSunCol * (pow(sp, 1400.) * 26. + pow(sp, 160.) * .5) * (1. - uNight * .9);
      float a = clamp(F + .05, 0., 1.); gl_FragColor = vec4(e * F + gl * (.05 + F) * 4. + mix(uHor * vec3(.02, .05, .055), vec3(.004, .012, .013), uNight), a); }`); } });
}
let innenM;
/** Becken in einem Raum: Wanne und Wasser aus Blender; b = { typ, x, z, y, rot } in Raummassen */
export function hallenbad(b, X, Y, Z) { const g = new THREE.Group(), p = M.beckenDaten(b.typ, X + b.x, Z + b.z, b.rot, Y + b.y); innenM ||= modelMaterial({ uw: true }); const k = new Pool(g, A.geo[b.typ], innenM, 1, false), w = new THREE.Mesh(A.geo[b.typ + '_w'], window.W.e.becken.mat); k.begin(); k.add(new THREE.Matrix4().makeRotationY(b.rot).setPosition(p.x, p.y, p.z).elements, 1, 1, 1, 0); k.end(); w.position.set(p.x, p.w, p.z); w.rotation.y = b.rot; w.renderOrder = 9; w.frustumCulled = k.m.frustumCulled = false; g.add(w); g.userData.innen = 1; return { g, p }; }
export class Becken {
  constructor(scene) { this.mat = wasserMaterial(); this.R = []; this.L = M.pools.map(p => { const m = new THREE.Mesh(A.geo[p.typ + '_w'], this.mat); m.position.set(p.x, p.w, p.z); m.rotation.y = p.rot; m.renderOrder = 9; m.receiveShadow = false; m.updateMatrixWorld(); scene.add(m); return m; }); }
  /** Welle, die sich von einem Punkt ausbreitet */
  ring(x, z, s = 1) { const R = this.R; if (R.length >= NR) R.shift(); R.push([x, z, 0, s]); }
  update(dt, c, weit = 260) { for (const m of this.L) m.visible = Math.hypot(m.position.x - c.x, m.position.z - c.z) < weit; const U = POOLW.u.uPw.value; for (const r of this.R) r[2] += dt; while (this.R.length && this.R[0][2] > 5) this.R.shift(); for (let i = 0; i < NR; i++) { const r = this.R[i]; r ? U[i].set(r[0], r[1], r[2], r[3]) : U[i].set(0, 0, 0, 0); } }
}
