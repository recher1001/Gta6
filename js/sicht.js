import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
// Sichtbarkeit: Was hinter Haeusern oder Bergen liegt, wird gar nicht erst gezeichnet.
// Rund um die Kamera entsteht je Bild ein Horizont: fuer jede Himmelsrichtung (Fach) und jeden Entfernungsring die steilste Linie, die sicher verdeckt ist.
// Alles rechnet zur sicheren Seite: Ein Haus zaehlt in einem Fach nur, wenn es das Fach ganz fuellt; ein Ding verschwindet nur, wenn es in allen Faechern darunter liegt.
export const EB = { schatten: 3 };                                     // Zeichenebene, die nur der Schattendurchgang sieht
const NB = 1024, NT = 256, DA = Math.PI * 2 / NB, R = [8]; while (R[R.length - 1] < 620) { const r = R[R.length - 1]; R.push(r + Math.max(4, r * .055)); }
const NR = R.length, RMAX = R[NR - 1], ZU = Math.ceil(RMAX) + 1, ab = new Uint8Array(ZU + 1), bis = new Uint8Array(ZU + 1); // Ring ab Entfernung (aufgerundet), letzter Ring bis Entfernung (abgerundet)
for (let i = 0; i <= ZU; i++) { let k = 0; while (k < NR - 1 && R[k] < i) k++; ab[i] = k; k = NR - 1; while (k > 0 && R[k] > i) k--; bis[i] = k; }
const S = new Float32Array(NR * NB), SN = new Float64Array(NB + 1), CS = new Float64Array(NB + 1), IS = new Float64Array(NB + 1), IC = new Float64Array(NB + 1);
for (let j = 0; j <= NB; j++) { SN[j] = Math.sin(j * DA); CS[j] = Math.cos(j * DA); IS[j] = 1 / (Math.abs(SN[j]) < 1e-9 ? 1e-9 : SN[j]); IC[j] = 1 / (Math.abs(CS[j]) < 1e-9 ? 1e-9 : CS[j]); }
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
let occ = null, tief = null;                                          // Haeuser als Verdecker; tiefste Gelaendehoehe im Umkreis von zwoelf Metern
function vorbereiten() {
  const B = M.boxes.filter(b => b.occ), O = B.map(b => ({ b, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, top: b.occ }));
  // Wand an Wand: ein Mittelstueck schliesst die Fuge zwischen zwei Nachbarn
  for (let i = 0; i < B.length; i++) for (let j = 0; j < B.length; j++) { const a = B[i], b = B[j]; if (i === j) continue; if (Math.abs(a.x1 - b.x0) < .06) { const z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1); if (z1 - z0 > 3) O.push({ b: a, b2: b, x0: (a.x0 + a.x1) / 2, x1: (b.x0 + b.x1) / 2, z0, z1, top: Math.min(a.occ, b.occ) }); } else if (Math.abs(a.z1 - b.z0) < .06) { const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1); if (x1 - x0 > 3) O.push({ b: a, b2: b, x0, x1, z0: (a.z0 + a.z1) / 2, z1: (b.z0 + b.z1) / 2, top: Math.min(a.occ, b.occ) }); } }
  occ = O; const N = M.N, H = M.H, t = new Float32Array(N * N); tief = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let m = 1e9; for (let k = Math.max(0, i - 3); k <= Math.min(N - 1, i + 3); k++) { const v = H[j * N + k]; if (v < m) m = v; } t[j * N + i] = m; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let m = 1e9; for (let k = Math.max(0, j - 3); k <= Math.min(N - 1, j + 3); k++) { const v = t[k * N + i]; if (v < m) m = v; } tief[j * N + i] = m - 1.4; }
}
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), P = new Float64Array(24), alt = new Float64Array(32).fill(NaN), ts = new Float32Array(NT + 1);
export const SICHT = {
  an: true, x: 0, y: 0, z: 0, ms: 0, w0: 0, wn: NB, licht: null, sprung: 1, n: 0,
  /** einmal je Bild; rechnet nur neu, wenn sich die Kamera geruehrt hat */
  bild(cam) {
    const E = cam.matrixWorld.elements, Q = cam.projectionMatrix.elements; let neu = false; for (let i = 0; i < 16; i++) if (alt[i] !== E[i] || alt[16 + i] !== Q[i]) { neu = true; break; } if (!neu) return; for (let i = 0; i < 16; i++) { alt[i] = E[i]; alt[16 + i] = Q[i]; }
    const t0 = performance.now(), cx = E[12], cy = E[13], cz = E[14]; this.sprung = Math.abs(cx - this.x) + Math.abs(cy - this.y) + Math.abs(cz - this.z) > 7 ? 3 : Math.max(0, this.sprung - 1); this.x = cx; this.y = cy; this.z = cz; cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let i = 0; i < 6; i++) { const p = fr.planes[i]; P[i * 4] = p.normal.x; P[i * 4 + 1] = p.normal.y; P[i * 4 + 2] = p.normal.z; P[i * 4 + 3] = p.constant; }
    // Himmelsrichtungen, die im Bild liegen
    { const tx = 1 / Q[0], ty = 1 / Q[5], ym = Math.atan2(-E[8], -E[10]), hx = Math.sin(ym), hz = Math.cos(ym); let h = 0; for (let k = 0; k < 4; k++) { const a = k & 1 ? tx : -tx, b = k & 2 ? ty : -ty, dx = E[0] * a + E[4] * b - E[8], dz = E[2] * a + E[6] * b - E[10], v = dx * hx + dz * hz; if (v < .12) { h = 9; break; } h = Math.max(h, Math.abs(Math.atan2(dx * hz - dz * hx, v))); } if (h > 2.8) { this.w0 = 0; this.wn = NB; } else { const j0 = Math.floor((ym - h) / DA) - 2; this.w0 = ((j0 % NB) + NB) % NB; this.wn = Math.min(NB, Math.ceil(2 * h / DA) + 5); } }
    if (this.an) this.horizont(cx, cy, cz); this.ms += (performance.now() - t0 - this.ms) * .05;
  },
  neu() { alt[0] = NaN; }, vor() {},
  horizont(cx, cy, cz) {
    if (!occ) vorbereiten(); const w0 = this.w0, wn = this.wn, H = M.HALF, C = M.CELL, N = M.N; this.n = 0;
    // Gelaende: Strahlen im Abstand von vier Faechern; zwischen zwei Strahlen zaehlt der niedrigere
    const F = NB / NT, a0 = Math.floor(w0 / F), an = Math.min(NT, Math.ceil((w0 + wn) / F) - a0);
    for (let k = 0; k < NR; k++) { const o = k * NB, r = R[k], ir = 1 / r; for (let i = 0; i <= an; i++) { const j = ((a0 + i) % NT) * F, gx = Math.round((cx + SN[j] * r + H) / C), gz = Math.round((cz + CS[j] * r + H) / C); ts[i] = gx < 0 || gz < 0 || gx >= N || gz >= N ? -1e9 : (tief[gz * N + gx] - cy) * ir; }
      for (let i = 0; i < an; i++) { const j = ((a0 + i) % NT) * F, v = ts[i] < ts[i + 1] ? ts[i] : ts[i + 1]; S[o + j] = S[o + j + 1] = S[o + j + 2] = S[o + j + 3] = v; } }
    // Haeuser
    for (const q of occ) { const x0 = q.x0 - cx, x1 = q.x1 - cx, z0 = q.z0 - cz, z1 = q.z1 - cz; if (x1 < -420 || x0 > 420 || z1 < -420 || z0 > 420 || q.b.off || q.b2?.off) continue; if (x0 < .4 && x1 > -.4 && z0 < .4 && z1 > -.4) continue;
      const am = Math.atan2(x0 + x1, z0 + z1), sm = Math.sin(am), cm = Math.cos(am); let lo = 9, hi = -9; for (let k = 0; k < 4; k++) { const x = k & 1 ? x1 : x0, z = k & 2 ? z1 : z0, a = Math.atan2(x * cm - z * sm, x * sm + z * cm); if (a < lo) lo = a; if (a > hi) hi = a; }
      const j0 = Math.ceil((am + lo) / DA + .001), j1 = Math.floor((am + hi) / DA - .001); if (j1 <= j0) continue; const rel = (((j0 - w0) % NB) + NB) % NB; if (rel > wn && rel + j1 - j0 < NB) continue; this.n++;
      const dy = q.top - cy, unter = dy > 0; let pn = 0, pf = 0;
      for (let j = j0; j <= j1; j++) { const m = ((j % NB) + NB) % NB, ax = x0 * IS[m], bx = x1 * IS[m], az = z0 * IC[m], bz = z1 * IC[m]; let n = Math.max(ax < bx ? ax : bx, az < bz ? az : bz), f = Math.min(ax < bx ? bx : ax, az < bz ? bz : az); if (n > f) { const t = n; n = f; f = t; } if (n < .1) n = .1;
        if (j > j0) { const D = unter ? (n > pn ? n : pn) : (f > pf ? f : pf); if (D < RMAX) { const e = unter ? D : (f < pf ? f : pf), o = ab[Math.ceil(D)] * NB + ((m + NB - 1) % NB), v = dy / e; if (v > S[o]) S[o] = v; } } pn = n; pf = f; } }
    for (let k = 1; k < NR; k++) { const o = k * NB, u = o - NB; if (w0 + wn <= NB) for (let j = w0; j < w0 + wn; j++) { if (S[u + j] > S[o + j]) S[o + j] = S[u + j]; } else for (let j = 0; j < NB; j++) if (S[u + j] > S[o + j]) S[o + j] = S[u + j]; }
  },
  /** Kugel im Bildausschnitt? */
  imBild(x, y, z, r) { for (let i = 0; i < 24; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < -r) return false; return true; },
  /** sicher verdeckt? Standkreis (x, z, r), Oberkante top */
  zu(x, z, r, top) {
    if (!this.an) return false; const dx = x - this.x, dz = z - this.z, d = Math.sqrt(dx * dx + dz * dz), n = d - r; if (n < 12) return false; const h = top - this.y, a = Math.atan2(dx, dz), w = Math.asin(r / d); return this.faecher(a - w, a + w, n, h > 0 ? h / n : h / (d + r));
  },
  faecher(a0, a1, n, sl) { const o = bis[n > RMAX ? ZU : Math.floor(n)] * NB, w0 = this.w0, wn = this.wn, s = sl + .002; let j = Math.floor(a0 / DA), j1 = Math.floor(a1 / DA); if (j1 - j >= NB) return false; for (; j <= j1; j++) { const m = ((j % NB) + NB) % NB, q = m - w0 < 0 ? m - w0 + NB : m - w0; if (q >= wn) continue; if (S[o + m] < s) return false; } return true; },
  /** achsenparalleler Kasten (Stadtteil, Gelaendestueck) sicher verdeckt? */
  kastenZu(b) {
    if (!this.an) return false; const x0 = b.min.x - this.x, x1 = b.max.x - this.x, z0 = b.min.z - this.z, z1 = b.max.z - this.z, n = Math.hypot(Math.max(x0, 0, -x1), Math.max(z0, 0, -z1)); if (n < 16) return false; const f = Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)), h = b.max.y - this.y, am = Math.atan2(x0 + x1, z0 + z1), sm = Math.sin(am), cm = Math.cos(am); let lo = 9, hi = -9; for (let k = 0; k < 4; k++) { const x = k & 1 ? x1 : x0, z = k & 2 ? z1 : z0, a = Math.atan2(x * cm - z * sm, x * sm + z * cm); if (a < lo) lo = a; if (a > hi) hi = a; } return this.faecher(am + lo, am + hi, n, h > 0 ? h / n : h / f);
  },
  /** Kugel zeichnen: im Bild und nicht verdeckt */
  da(x, y, z, r, top) { return !this.an || this.imBild(x, y, z, r) && !this.zu(x, z, r, top); },
  /** wirft die Kugel einen Schatten, den man sehen kann? Sie muss in der Schattenkarte liegen, und ihr Schatten (bis hinab zum Meer) im Bild. rand gleicht aus, dass Figuren und Autos vor dem Licht an der Reihe sind */
  wirft(x, y, z, r, rand = 0) { const L = this.licht; if (!L || !this.an || this.sprung && rand) return true; const e = L.m.elements, p = L.p, dx = x - p.x, dy = y - p.y, dz = z - p.z, q = L.r + r + rand; if (Math.abs(dx * e[0] + dy * e[1] + dz * e[2]) >= q || Math.abs(dx * e[4] + dy * e[5] + dz * e[6]) >= q) return false; const l = Math.min((y + r + 1) / Math.max(e[9], .03), L.r * 2.9), bx = x - e[8] * l, by = y - e[9] * l, bz = z - e[10] * l, s = -r - 4;
    for (let i = 0; i < 20; i += 4) { const a = P[i], b = P[i + 1], c = P[i + 2], d = P[i + 3]; if (a * x + b * y + c * z + d < s && a * bx + b * by + c * bz + d < s) return false; } return true; }
};
