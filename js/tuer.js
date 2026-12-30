// Autotueren: schneidet die Vordertueren beim ersten Gebrauch aus der Karosserie, gibt ihnen Rand und Innenseite
// und zeichnet das Auto mit schwingender Tuer. Geschlossene Autos kosten nichts zusaetzlich.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { Pool } from './props.js';
// Fugen je Modell: Unterkante, Scharnier (z unten, z oben), Hinterkante (z unten, z oben)
const FUGE = { sedan: [.335, .8, .828, -.2, -.2], compact: [.325, .76, .79, -.625, -.645], suv: [.445, .842, .866, -.14, -.14], gelaende: [.66, .8, .822, -.2, -.2], muskel: [.325, .52, .55, -.92, -.945], limo: [.345, 1.02, 1.048, -.18, -.18], van: [.395, 1.38, 1.418, .42, .42], pickup: [.53, 1, 1.003, -.597, -.597], sport: [.33, .785, .87, -.86, -.745], komet: [.255, .58, .605, -.78, -.805], perle: [.335, .44, .465, -.72, -.745], monarch: [.315, .54, .57, -.94, -.968], titan: [.695, .86, .89, -.18, -.18] }, FLUEGEL = { sport: 1, komet: 1 }; // Fluegeltueren schwingen nach oben
FUGE.taxi = FUGE.police = FUGE.sedan;
const NAMEN = ['position', 'normal', 'aCol', 'aMat'], fertig = {};
class Bau { // sammelt Dreiecke
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; }
  ecke(v) { this.p.push(v[0], v[1], v[2]); this.n.push(v[3], v[4], v[5]); this.c.push(v[6], v[7], v[8], v[9]); this.m.push(v[10], v[11], v[12], v[13]); }
  viel(P) { for (let i = 2; i < P.length; i++) { this.ecke(P[0]); this.ecke(P[i - 1]); this.ecke(P[i]); } }
  geo(dx = 0, dz = 0) { const n = this.p.length / 3, g = new THREE.BufferGeometry(), N = new Int8Array(n * 4); for (let i = 0; i < n; i++) { this.p[i * 3] -= dx; this.p[i * 3 + 2] -= dz; const l = 127 / (Math.hypot(this.n[i * 3], this.n[i * 3 + 1], this.n[i * 3 + 2]) || 1); for (let k = 0; k < 3; k++) N[i * 4 + k] = this.n[i * 3 + k] * l; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(this.m), 4, false)); const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g; }
}
const mitte = (a, b, t) => a.map((v, i) => i < 10 ? v + (b[i] - v) * t : a[i]);
/** teilt ein Vieleck an der Ebene f(v) = 0: [innen (f > 0), aussen] */
function teile(P, f) { const I = [], O = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) I.push(a); if (u <= 0) O.push(a); if (u > 0 && v < 0 || u < 0 && v > 0) { const m = mitte(a, b, u / (u - v)); I.push(m); O.push(m); } } return [I.length > 2 ? I : null, O.length > 2 ? O : null]; }
function baue(kind) {
  const F = FUGE[kind], g = A.geo[kind], gl = A.geo[kind + '_g']; if (!F || !g) return null; const W = A.meta[kind].W, [yb, h0, h1, r0, r1] = F;
  const lies = (g, i) => { const v = g.index ? g.index.getX(i) : i, o = []; for (const n of NAMEN) { const a = g.attributes[n], k = n[0] === 'a' ? 4 : 3; for (let j = 0; j < k; j++) o.push(a.array[v * a.itemSize + j]); } return o; };
  // Unterkante der Seitenscheibe = Oberkante des Tuerblatts
  let ya = [9, 9]; { const P = gl.attributes.position, N = gl.attributes.normal; for (let i = 0; i < P.count; i++) { const z = P.getZ(i); if (P.getX(i) < W * .6 || Math.abs(N.getX(i)) < (FLUEGEL[kind] ? .25 : .5) || z < r1 || z > h1 + .1) continue; const k = z > (r1 + h1) / 2 ? 0 : 1; ya[k] = Math.min(ya[k], P.getY(i)); } } const yt = z => { const u = (z - r1) / (h1 - r1); return ya[1] + (ya[0] - ya[1]) * u; }, yo = (ya[0] + ya[1]) / 2;
  const vorn = y => h0 + (h1 - h0) * (y - yb) / (yo - yb), hint = y => r0 + (r1 - r0) * (y - yb) / (yo - yb), EB = [v => v[1] - yb, v => yt(v[2]) - v[1], v => vorn(v[1]) - v[2], v => v[2] - hint(v[1])], NO = [[0, -1, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]];
  const rumpf = new Bau(), tuer = { 1: new Bau(), [-1]: new Bau() }, n = g.index.count; let xs = 0, tx = 9, lack = null; const futter = T => (T[0][3] + T[1][3] + T[2][3]) * T[0][0] < 0; // Innenfutter zeigt zum Fahrgast
  for (let i = 0; i < n; i += 3) { const T = [lies(g, i), lies(g, i + 1), lies(g, i + 2)]; if (!EB.every(f => T.some(v => f(v) > 0)) || T.some(v => Math.abs(v[0]) < W * .6)) continue; if (futter(T)) tx = Math.min(tx, ...T.map(v => Math.abs(v[0]))); else if (!lack && T[0][13] > 0) lack = T[0].slice(6); } if (tx > W) tx = W - .14; 
  const rand = (B, P, s, t, innen) => { // Blechkante: vom Aussenblech nach innen gezogen
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; for (let e = 0; e < 4; e++) { if (Math.abs(EB[e](a)) > 2e-5 || Math.abs(EB[e](b)) > 2e-5) continue; if (innen && EB.some((f, j) => j !== e && (f(a) < -1e-4 || f(b) < -1e-4))) continue; const q = innen ? -1 : 1, N = NO[e].map(v => v * q), mk = (v, d) => { const o = v.slice(); if (lack) for (let k = 0; k < 8; k++) o[6 + k] = lack[k]; if (d) o[0] = s * Math.min(o[0] * s, innen ? tx - .03 : tx); o[3] = N[0] * 127; o[4] = N[1] * 127; o[5] = N[2] * 127; if (innen) for (let k = 6; k < 9; k++) o[k] *= .8; if (d) o[9] *= .55; return o; }; const Q = [mk(a, 0), mk(b, 0), mk(b, t), mk(a, t)], ux = Q[1].map((v, k) => v - Q[0][k]), vx = Q[3].map((v, k) => v - Q[0][k]), nx = [ux[1] * vx[2] - ux[2] * vx[1], ux[2] * vx[0] - ux[0] * vx[2], ux[0] * vx[1] - ux[1] * vx[0]]; if (nx[0] * N[0] + nx[1] * N[1] + nx[2] * N[2] < 0) Q.reverse(); B.viel(Q); break; } } };
  for (let i = 0; i < n; i += 3) {
    const T = [lies(g, i), lies(g, i + 1), lies(g, i + 2)], s = T[0][0] > 0 ? 1 : -1, mx = Math.min(T[0][0] * s, T[1][0] * s, T[2][0] * s);
    if (mx > W * .9 && T.every(v => v[1] > yo - .06 && v[1] < yo + .42 && v[2] > h1 - .45 && v[2] < h1 + .12) && T.some(v => v[1] > yo)) { tuer[s].viel(T); continue; } // Aussenspiegel schwingt mit
    if (mx < W * .6 || mx < W * .72 && !futter(T) || T.every(v => EB.some(f => f(v) < 0)) && EB.some(f => T.every(v => f(v) < 0))) { rumpf.viel(T); continue; }
    const fu = futter(T); let P = T; for (const f of EB) { const [I, O] = teile(P, f); if (O) { rumpf.viel(O); if (!fu) rand(rumpf, O, s, .1, true); } P = I; if (!P) break; } if (!P) continue;
    if (fu) { /* Verkleidung: unten Stoff, in der Mitte Leder */ tuer[s].viel(P.map(v => { const o = v.slice(), h = (v[1] - yb) / (yo - yb), m = h > .45 && h < .88; o[6] = m ? 176 : 92; o[7] = m ? 146 : 90; o[8] = m ? 110 : 90; o[9] = 255; o[10] = m ? 150 : 210; return o; })); continue; } tuer[s].viel(P); rand(tuer[s], P, s, .055, false); xs = Math.max(xs, ...P.map(v => v[2] > h0 - .1 ? v[0] * s : 0)); }
  const glR = new Bau(), glT = { 1: new Bau(), [-1]: new Bau() }, m = gl.index.count; for (let i = 0; i < m; i += 3) { const T = [lies(gl, i), lies(gl, i + 1), lies(gl, i + 2)], s = T[0][0] > 0 ? 1 : -1, z = (T[0][2] + T[1][2] + T[2][2]) / 3, nx = Math.abs(T[0][3] + T[1][3] + T[2][3]) / 381; (nx > (FLUEGEL[kind] ? .3 : .55) && z > r1 - .03 && z < h1 + .35 && Math.min(...T.map(v => v[0] * s)) > W * .5 ? glT[s] : glR).viel(T); }
  const X = xs - .02, Z = h0; return { hoch: FLUEGEL[kind], X, Z, L: h0 - r0, yb, yt: yo, r: r0, rumpf: rumpf.geo(), 1: tuer[1].geo(X, Z), [-1]: tuer[-1].geo(-X, Z), gr: glR.geo(), g1: glT[1].geo(X, Z), 'g-1': glT[-1].geo(-X, Z) };
}
/** Tueren nach und nach waehrend des Titelbilds zuschneiden, damit beim ersten Einsteigen nichts stockt */
export function vorbau(feld) { const K = Object.keys(FUGE); const los = () => { const k = K.pop(); if (!k) return; tueren(feld, k); setTimeout(los, 500); }; setTimeout(los, 3000); }
export const tuerMass = k => fertig[k];
/** Fertigt die Teile fuer ein Modell an und legt die Toepfe in das Feld; liefert false, wenn das Modell keine eigene Tuer hat */
export function tueren(feld, kind) {
  if (fertig[kind] !== undefined) return !!fertig[kind]; const T = fertig[kind] = baue(kind); if (!T) return false; const { scene, mat, gl } = feld.bau, klar = g => { const p = new Pool(scene, g, gl, 4, false); p.m.renderOrder = 12; p.m.receiveShadow = false; return p; };
  feld.p[kind + '_o'] = new Pool(scene, T.rumpf, mat, 4, true, true); feld.p[kind + '_o1'] = new Pool(scene, T[1], mat, 4, true, true); feld.p[kind + '_o-1'] = new Pool(scene, T[-1], mat, 4, true, true); feld.p[kind + '_og'] = klar(T.gr); feld.p[kind + '_og1'] = klar(T.g1); feld.p[kind + '_og-1'] = klar(T['g-1']); return true;
}
const _t = new Float32Array(16);
/** zeichnet ein Auto mit offener Tuer; e = Lage der Karosserie */
export function offen(p, c, e, q, st, sv, sw) {
  const T = fertig[c.kind], k = c.kind, r = c.col[0] * q, g = c.col[1] * q, b = c.col[2] * q; if (sv) { p[k + '_o'].add(e, r, g, b, st); if (!c.boom) p[k + '_og'].add(e, 1, 1, 1, 0); } if (sw) p[k + '_o'].s?.add(e, 1, 1, 1, 0);
  for (const s of [1, -1]) { const u = s > 0 ? c.tl || 0 : c.tr || 0, a = -s * u * 1.12, ca = Math.cos(a), sa = Math.sin(a); if (T.hoch) { /* nach oben und etwas nach aussen */ const w = u * 1.08, cw = Math.cos(w), sw2 = Math.sin(w), py = .5; for (let i = 0; i < 3; i++) { const ex = e[i], ey = e[4 + i], ez = e[8 + i]; _t[i] = ex; _t[4 + i] = ey * cw + ez * sw2 + ex * s * .16 * u; _t[8 + i] = -ey * sw2 + ez * cw; _t[12 + i] = ex * s * (T.X + .1 * u) + ez * T.Z + e[12 + i] + ey * py - _t[4 + i] * py; } } else for (let i = 0; i < 3; i++) { _t[i] = e[i] * ca - e[8 + i] * sa; _t[4 + i] = e[4 + i]; _t[8 + i] = e[i] * sa + e[8 + i] * ca; _t[12 + i] = e[i] * s * T.X + e[8 + i] * T.Z + e[12 + i]; } _t[3] = _t[7] = _t[11] = 0; _t[15] = 1; if (sv) { p[k + '_o' + s].add(_t, r, g, b, st); p[k + '_og' + s].add(_t, 1, 1, 1, 0); } if (sw) p[k + '_o' + s].s?.add(_t, 1, 1, 1, 0); }
}
/** Tuer folgt ihrem Ziel: zugeschlagen faellt sie schnell ins Schloss */
export function schwing(c, dt) { for (const [t, z] of [['tl', 'zl'], ['tr', 'zr']]) { const a = c[t] || 0, b = c[z] || 0; if (a === b) continue; if (b > a) c[t] = Math.min(b, a + dt * (1.2 + 3.4 * (1 - a))); else { c['v' + t] = (c['v' + t] || .9) + dt * 14; c[t] = Math.max(b, a - dt * c['v' + t]); if (c[t] <= 0) { c['v' + t] = 0; return true; } } } return false; }
