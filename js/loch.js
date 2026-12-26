import * as THREE from '../vendor/three.module.min.js';
// Fassadenfelder mit echten Oeffnungen: Loch in der Wand, gemauerte Laibung, Scheibe oder Tuer weiter innen.
// Alle Masse in Feldanteilen (u, v), Tiefe in Metern. o: [u0, v0, u1, v1, Bogenansatz oder 0], bild: senkrechter Ausschnitt des Fassadenbilds fuer die Scheibe
const OEFF = {
  0: { o: [[.345, .268, .655, .785, 0]], t: .28 }, 1: { o: [[.345, .038, .655, .815, 0]], t: .32, bild: [.365, .8] }, 2: { o: [[.307, .036, .693, .85, .657]], t: .46 },
  5: { o: [[.343, .168, .657, .81, 0]], t: .36 }, 6: { o: [[.343, .046, .657, .81, 0]], t: .4, bild: [.345, .8] }, 7: { o: [[.217, .004, .783, .873, .59]], t: .56 },
  8: { o: [[.03, .035, .97, .86, 0]], t: .75, bild: [.38, .85] }, 9: { o: [[.03, .03, .97, .835, 0]], t: .36 }, 13: { o: [[.03, .03, .97, .835, 0]], t: .36 },
  12: { o: [[.069, .31, .985, .77, 0]], t: .34 }, 14: { o: [[.263, .238, .737, .85, .613]], t: .3 }, 15: { o: [[.1, .004, .9, .815, 0]], t: .3 },
  3: { o: [[.066, .127, .649, .708, 0], [.684, .017, .949, .717, 0]], t: .19 }
}; for (const k of [4, 21, 22, 23]) OEFF[k] = OEFF[3];
export const offen = lay => !!OEFF[lay];
const cache = {};
/** Vorlage: Eckpunkte [u, v, Tiefe 0..1, Art, nu, nv, Schatten]; Art 0 Wand, 1 Laibung, 2 Scheibe */
function vorlage(lay, rand, vb) {
  const key = lay + '/' + rand + '/' + vb; if (cache[key]) return cache[key]; const O = OEFF[lay], P = [], I = [], eng = rand && (lay === 8 || lay === 9 || lay === 12 || lay === 13), m = (O.t + .12) / 4, oben = [], V2 = (x, y) => new THREE.Vector2(x, y);
  for (const [a, b, c, d, bo] of O.o) { const u0 = eng && rand & 1 ? Math.max(a, m) : a, u1 = eng && rand & 2 ? Math.min(c, 1 - m) : c, L = [[u0, b], [u1, b]]; if (!bo) L.push([u1, d], [u0, d]); else { const r = (c - a) / 2, x = (a + c) / 2, N = 10; for (let i = 0; i <= N; i++) { const w = i / N * Math.PI; L.push([x + Math.cos(w) * r, bo + Math.sin(w) * r]); } } oben.push(L); }
  const k0 = [[0, vb], [1, vb], [1, 1], [0, 1]], alle = [k0, ...oben].flat(); for (const [u, v] of alle) P.push([u, v, 0, 0, 0, 0, 1]);
  for (const f of THREE.ShapeUtils.triangulateShape(k0.map(p => V2(...p)), oben.map(L => L.map(p => V2(...p))))) { const [a, b, c] = f, A = alle[a], B = alle[b], C = alle[c]; if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0) I.push(a, b, c); else I.push(a, c, b); }
  oben.forEach((L, li) => { const bo = O.o[li][4], n = L.length, cx = (O.o[li][0] + O.o[li][2]) / 2;
    for (let i = 0; i < n; i++) { const p = L[i], q = L[(i + 1) % n], o = P.length, du = q[0] - p[0], dv = q[1] - p[1], l = Math.hypot(du, dv), rund = bo && i > 1 && i < n - 1, N = s => rund ? [(cx - s[0]) / ((O.o[li][2] - O.o[li][0]) / 2), (bo - s[1]) / ((O.o[li][2] - O.o[li][0]) / 2)] : [-dv / l, du / l], a = N(p), b = N(q); P.push([...p, 0, 1, ...a, .92], [...q, 0, 1, ...b, .92], [...q, 1, 1, ...b, .6], [...p, 1, 1, ...a, .6]); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const o = P.length; for (const p of L) P.push([...p, 1, 2, 0, 0, .86]); for (let i = 1; i < n - 1; i++) I.push(o, o + i, o + i + 1); });
  return cache[key] = { P, I, t: O.t, bild: O.bild, o: O.o[0], glatt: eng };
}
/** Feld in die Fassade setzen. B: Builder, ziel: Indexliste; x,z: linke untere Ecke, ex,ez: ganze Feldbreite, nx,nz: Aussenrichtung; s0,s1: Anteil des Felds, den die Wand einnimmt (Erker) */
export function loch(B, ziel, lay, x, z, ex, ez, nx, nz, y0, h, q, f, vb, seed, tint, sh0, sh1, rand = 0, s0 = 0, s1 = 1) {
  const T = vorlage(lay, rand, vb), o = B.c, br = Math.hypot(ex, ez), rx = ex / br, rz = ez / br; for (const [u_, v, d, art, nu, nv, ao] of T.P) { const u = art === 0 && u_ === 0 ? s0 : art === 0 && u_ === 1 ? s1 : u_, e = d * T.t; B.p.push(x + ex * u - nx * e, y0 + h * v, z + ez * u - nz * e);
      if (art === 1) { const a = nu / br, b = nv / h, l = Math.hypot(a, b); B.n.push(rx * a / l, b / l, rz * a / l); } else B.n.push(nx, 0, nz); const pl = art === 1 ? lay === 14 ? 14 : 17 : art === 0 && T.glatt ? 17 : lay;
      if (art === 1) B.u.push(q + .06 + e * .25, lay === 14 ? f + .02 + (v % .2) * .8 : f + v * .9 + .05); else B.u.push(q + u, f + (art === 2 && T.bild ? T.bild[0] + (v - T.o[1]) / (T.o[3] - T.o[1]) * (T.bild[1] - T.bild[0]) : v)); B.l.push(pl, pl, 0, seed); B.t.push(...tint); B.s.push(sh0 + (sh1 - sh0) * (v - vb) / (1 - vb)); B.a.push(ao); B.c++; }
  for (const i of T.I) ziel.push(o + i);
}
