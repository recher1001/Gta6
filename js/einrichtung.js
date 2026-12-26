// Glas, Leuchten und Tischgeschirr fuer die Innenraeume. Die runden Teile kommen aus Blender (tools/make_innenteile.py), Scheiben und Lichtleisten werden hier nach Mass gebaut.
import * as THREE from '../vendor/three.module.min.js';
import { teil } from './kabine.js';
const WARM = [255, 190, 118], KALT = [200, 226, 255];
/** s: Scheiben, l: Lichtleisten [Kasten, Farbe, leuchtet auch am Tag], t: Teile [Name, x, y, z]; alles in Raumkoordinaten (Meter, Raummitte = 0) */
const reihe = (n, x, y, z, k, dx, dz = 0) => Array.from({ length: k }, (_, i) => [n, x + i * dx, y, z + i * dz]);
const gedeck = (x, z, y, a = .34) => { const h = [y, y, y, y].map((v, i) => Array.isArray(y) ? y[i] : v); return [['weinglas', x - a, h[0], z - .16], ['weinglas', x + a, h[1], z + .16], ['karaffe', x + .62, h[2], z + .1], ['kerze', x - .62, h[3], z - .05]]; }; // y: Hoehe oder je Teil eine; pruefen mit tools/pruef_raum.py
const PLAN = {
  waffen: { s: [[-2.7, .76, -1.512, 2.7, 1.0, -1.5], [-2.7, 1.018, -2.18, 2.7, 1.028, -1.5]], l: [[[-2.66, .984, -1.545, 2.66, .996, -1.533], KALT, 1]] },
  cafe: { s: [[-2.9, 1.13, -2.01, -1.1, 1.5, -2.0], [-2.9, 1.5, -2.55, -1.1, 1.51, -2.0]], l: [[[-1.4, 1.575, -3.93, 2.4, 1.59, -3.915], WARM, 1], [[-1.4, 2.075, -3.93, 2.4, 2.09, -3.915], WARM, 1], [[-2.86, 1.482, -2.03, -1.14, 1.496, -2.018], WARM, 1]], t: [...reihe('weinglas', -1.2, 1.62, -4.03, 9, .11), ...reihe('karaffe', 1.5, 2.12, -4.05, 5, .2)] },
  markt: { s: Array.from({ length: 8 }, (_, i) => [-6.52 + i * 1.2, .18, -4.33, -5.48 + i * 1.2, 1.98, -4.322]), l: Array.from({ length: 9 }, (_, i) => [[-6.612 + i * 1.2, .2, -4.36, -6.588 + i * 1.2, 1.96, -4.345], KALT, 1]) },
  bar: { l: [...[1.3, 1.72, 2.14].map(y => [[-4.1, y - .066, -4.245, 2.5, y - .05, -4.23], WARM, 1]), [[-4.2, .1, -1.835, 2.6, .115, -1.82], WARM, 1]] },
  hotel: { l: [[[-2.44, .145, -2.735, 2.44, .16, -2.722], WARM, 1]] },
  bank: { s: [[-7.2, 1.14, -1.16, -3.2, 1.95, -1.145], [-2.6, 1.14, -1.16, 1.4, 1.95, -1.145], [2.0, 1.14, -1.16, 5.4, 1.95, -1.145]], l: [[[-7.2, .1, -.796, 5.4, .115, -.785], WARM, 1]] },
  juwel: { l: [[[-1.7, .08, -1.945, 1.7, .095, -1.93], WARM, 1]] },
  wohnung: { l: [[[-.9, 1.436, -4.7, 3.55, 1.45, -4.685], WARM], [[.14, .05, -2.11, 2.96, .065, -2.095], WARM]], t: [...gedeck(4.75, .6, [.827, .814, .734, .767]), ['karaffe', 2.55, .97, -2.55], ['weinglas', 2.3, .97, -2.42], ['weinglas', 2.38, .97, -2.72], ['kerze', -4, .526, .6]] },
  loft: { l: [[[-9.2, .05, -1.82, -6.4, .065, -1.805], WARM]], t: [...gedeck(-3.4, -4.3, [.936, .937, .936, 1.002]), ['karaffe', -7.6, 1.03, -2.3], ['weinglas', -7.85, 1.03, -2.2], ['weinglas', -7.9, 1.03, -2.5], ['kerze', 5.6, .5, -2.8], ['weinglas', 6.7, .429, -2.7]] },
  yacht: { l: [[[2.735, .1, -1.9, 2.748, .115, 3.1], WARM, 1], ...[1.35, 1.78, 2.21].map(y => [[4.655, y - .066, -2.4, 4.67, y - .05, 3.6], WARM, 1])], t: [...gedeck(-2.5, .8, .78, .42), ['karaffe', 3.0, 1.1, -.8], ['weinglas', 2.85, 1.1, -.55], ['weinglas', 2.95, 1.1, 1.4], ['weinglas', 3.1, 1.1, 1.55], ['kerze', -1.0, .476, 6.9]] },
  kajuete: { l: [[[-2.4, 1.436, -.6, .3, 1.45, -.585], WARM]] },
  villa: { t: [...gedeck(9.4, -5.9, 1.099, .42), ['weinglas', 8.5, 1.099, -5.7], ['weinglas', 10.3, 1.104, -6.1], ['karaffe', -9.4, .58, -1.0], ['weinglas', -9.15, .58, -.9], ['kerze', -9.7, .58, -1.05], ['kerze', .3, .59, -6.6]] },
  inselhaus: { t: [...gedeck(-11.2, -4.6, .78, .5), ['karaffe', 2.6, .59, -4.4], ['weinglas', 1.9, .59, -4.0], ['weinglas', 2.7, .59, -3.9], ['kerze', -.1, .59, -4.4], ['kerze', -12.6, .78, -4.6], ['weinglas', -11.0, .98, 3.9], ['weinglas', -10.8, .98, 4.3]] },
  schloss: { bad: { typ: 'poolh', x: 14.6, z: 6.9, y: .5, rot: Math.PI / 2 }, l: [[[11.83, .34, 3.625, 17.37, .355, 3.64], KALT, 1], [[11.83, .34, 10.16, 17.37, .355, 10.175], KALT, 1]], t: [...gedeck(12, -7.8, 1.058, .42), ...gedeck(14.9, -7.8, 1.058, .42), ['karaffe', -13.4, .74, -7.5], ['weinglas', -13.8, .74, -7.3], ['weinglas', -13.7, .74, -6.9], ['kerze', -14.2, .74, -7.2], ['karaffe', 15.4, 1.02, -1.6], ['weinglas', 15.1, 1.02, -1.4], ['weinglas', 15.1, 1.02, -1.7]] },
  neusch: { bad: { typ: 'poolh', x: 14.6, z: 5.9, y: .5, rot: Math.PI / 2 }, l: [[[11.83, .34, 2.625, 17.37, .355, 2.64], KALT, 1], [[11.83, .34, 9.16, 17.37, .355, 9.175], KALT, 1]] },
  huette: { t: [...gedeck(-4.1, -2.6, [.814, .814, .815, .87]), ['karaffe', 3.5, .5, -.42], ['weinglas', 3.3, .5, -.6], ['kerze', 3.7, .5, -.62]] }
};
const VS = `attribute vec4 aCol, aMat; varying vec3 vW, vN; varying vec4 vC, vM; void main(){ vN = normal; vC = aCol; vM = aMat; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// Glas ohne zweiten Durchgang: Spiegelung nach Fresnel, Licht wird auf dem Weg durchs Glas schwaecher, Ergebnis vormultipliziert
const FS = `precision highp float; varying vec3 vW, vN; varying vec4 vC, vM; uniform samplerCube uEnv; uniform vec3 uEnvP, uMin, uMax, uTag; uniform float uN, uAn;
void main(){ vec3 N = normalize(vN), V = normalize(vW - cameraPosition), c = vC.rgb * vC.rgb; if (dot(N, V) > 0.) N = -N; float nv = max(dot(-V, N), 0.), F = .04 + .96 * pow(1. - nv, 5.), me = vM.y / 255., r = vM.x / 255.; vec3 R = reflect(V, N), a = (uMax - vW) / R, b = (uMin - vW) / R, k = max(a, b), e = min(textureLod(uEnv, vW + R * min(min(k.x, k.y), k.z) - uEnvP, r * 6.5).rgb, vec3(8.));
  vec3 li = mix(uTag * .55, vec3(.62, .5, .36), uN);
  if (vM.w > 22.5) { gl_FragColor = vec4(c * 2.6 * (vM.w > 23.5 ? 1. : uAn), 1.); return; }
  if (vM.w > 21.5) { float d = 1. - exp(-(.6 + .5 / max(nv, .25)) * 1.7 * (1. - c.g * .75)); gl_FragColor = vec4(c * li * d + e * F, d); return; }
  if (vM.w > 20.5) { gl_FragColor = vec4(c * 3.2 * max(uAn, .25), 1.); return; }
  if (vM.w > 19.5) { F = .055 + .945 * pow(1. - nv, 3.); float w = 1. / sqrt(1. - (1. - nv * nv) / 2.31), T = exp(-w * .035) * (1. - F); gl_FragColor = vec4(e * F * 1.25 + vec3(.012, .02, .018) * li, 1. - T); return; }
  gl_FragColor = vec4(c * li * (1. - me) * (.6 + .4 * N.y) + e * mix(vec3(F), c, me), 1.); }`;
let fest, klar; const bau = new Map();
function geo(P) {
  const z = [{ p: [], n: [], c: [], m: [], i: [] }, { p: [], n: [], c: [], m: [], i: [] }], kasten = (Z, [x0, y0, z0, x1, y1, z1], c, m) => { for (const [n, q] of [[[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]], [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]], [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]], [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]], [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]]]) { const o = Z.p.length / 3; for (const v of q) { Z.p.push(...v); Z.n.push(...n); Z.c.push(...c, 255); Z.m.push(...m); } Z.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  for (const s of P.s || []) kasten(z[1], s, [240, 248, 246], [8, 0, 0, 20]); for (const [s, c, i] of P.l || []) kasten(z[0], s, c, [100, 0, 0, i ? 24 : 23]);
  for (const [k, X, Y, Z] of P.t || []) { const T = teil(k); if (!T) continue; const map = [new Map(), new Map()]; for (let t = 0; t < T.x.length; t += 3) { const j = T.m[T.x[t] * 4 + 3], g = j === 20 || j === 22 ? 1 : 0, A = z[g], mp = map[g]; for (let d = 0; d < 3; d++) { const v = T.x[t + d]; let o = mp.get(v); if (o === undefined) { o = A.p.length / 3; mp.set(v, o); A.p.push(T.p[v * 3] + X, T.p[v * 3 + 1] + Y, T.p[v * 3 + 2] + Z); A.n.push(T.n[v * 4] / 127, T.n[v * 4 + 1] / 127, T.n[v * 4 + 2] / 127); A.c.push(...T.c.subarray(v * 4, v * 4 + 4)); A.m.push(...T.m.subarray(v * 4, v * 4 + 4)); } A.i.push(o); } } }
  return z.map(q => { if (!q.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(q.c), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(q.m), 4, false)); g.setIndex(q.i); return g; });
}
/** Schwimmbecken im Raum */
export const bad = art => PLAN[art]?.bad;
/** Lichtleisten eines Raums als Lichtquellen fuer den Raum-Shader: [Mitte, halbe Laenge, Farbe, auch am Tag] */
export const leisten = art => (PLAN[art]?.l || []).filter(([k]) => k[3] - k[0] > .5).slice(0, 3).map(([k, c, i]) => ({ m: [(k[0] + k[3]) / 2, (k[1] + k[4]) / 2, (k[2] + k[5]) / 2], l: (k[3] - k[0]) / 2, c: c.map(v => (v / 255) ** 2), i }));
/** Gruppe mit allem, was in diesen Raum gehoert; u = Uniforms des Raum-Materials (Spiegelung, Tag/Nacht gemeinsam) */
export function einrichten(art, u) {
  const P = PLAN[art]; if (!P) return null; if (!fest) { const uniforms = { uEnv: u.uEnv, uEnvP: u.uEnvP, uMin: u.uMin, uMax: u.uMax, uTag: u.uTag, uN: u.uN, uAn: u.uAn }; fest = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms, side: THREE.DoubleSide }); klar = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); }
  let g = bau.get(art); if (!g) bau.set(art, g = geo(P)); const o = new THREE.Group(); o.userData.innen = 1; g.forEach((q, i) => { if (!q) return; const m = new THREE.Mesh(q, i ? klar : fest); m.frustumCulled = false; m.renderOrder = i ? 4 : 0; o.add(m); }); return o;
}
