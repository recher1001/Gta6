// Wohnhaeuser an den Landstrassen: vier Haustypen (tools/make_haeuser3.py) mit Garten, Einfahrt und Zaun. Ebnet jedes Grundstueck, raeumt und bepflanzt es neu. Wuerfelt fuer sich, damit sonst nichts verrutscht.
import { lerp, dist2, rng, smooth, clamp } from './util.js';
import * as M from './world_map.js';
import { HAEUSER } from './laden.js';
// Grundstueck in Hauskoordinaten: x nach rechts, z nach hinten, die Strasse liegt bei -z
const X0 = -10.4, X1 = 10.8, Z0 = -10.5, Z1 = 13.4;
/** Masse je Typ: tuer [x, z] vor den Stufen, fl Tuerblatt [halbe Breite, Oberkante, Wand z, Wanddicke, Farbe], auto [x, z] Einfahrt, K: feste Koerper [x0, z0, x1, z1, unten, oben], innen: Raum und Ausblick */
const TYP = {
  a: { tuer: [-.75, -6.1], fl: [.6, 2.6, -4.5, .3, 0x6d3f26], auto: [5.95, -5.5], innen: ['loft', 'hain'], K: [[-6.9, -4.9, 4.9, 6.6, -2, .3], [-6.5, -4.5, 4.5, 4.5, 0, 3.62], [-7, -5.1, 4.9, 6.4, 3.36, 3.62], [-3.6, -5.6, 7, 3.4, 3.5, 7.1], [7, -5.2, 7.42, 3, -2, 3.5], [-7.4, -1.95, -6.4, -.45, 0, 7.7]], licht: [[-.6, 2.7, -5.6], [5.9, 3.2, -1], [-2, 3.1, 5.6]], farben: [[1, 1, 1], [.93, .9, .84], [.8, .82, .83]] },
  b: { tuer: [-.6, -5.9], fl: [.6, 2.7, -4.2, .34, 0x6d3f26], auto: [6, -4.8], innen: ['huette', 'hain'], K: [[-6.5, -4.6, 7.9, 6.6, -2, .3], [-6.1, -4.3, 3.1, 4.3, 0, 7], [3, -3, 7.5, 3.4, 0, 4], [-6, 6.04, -5.5, 6.4, 0, 3], [-3.15, 6.04, -2.65, 6.4, 0, 3], [-.3, 6.04, .2, 6.4, 0, 3], [2.5, 6.04, 3, 6.4, 0, 3]], licht: [[-.6, 2.9, -5], [-1.5, 2.6, 5.4]], farben: [[1, .94, .82], [1, .86, .68], [.98, .8, .68], [1, 1, .96], [.96, .74, .56]] },
  c: { tuer: [0, -7.3], fl: [.6, 2.65, -4, .26, 0x27566b], auto: [7.6, -5.4], innen: ['wohnung', 'meer'], K: [[-5.35, -6.2, 5.35, 5.2, -2, .3], [-5, -4, 5, 4.6, 0, 5.5], [-5.1, -6.12, -1.15, -5.98, 0, 1.2], [1.15, -6.12, 5.1, -5.98, 0, 1.2], [-5.17, -6.1, -5.03, -4, 0, 1.2], [5.03, -6.1, 5.17, -4, 0, 1.2], [2.2, -4.95, 3.9, -4.3, 0, 1.2]], licht: [[-1, 2.4, -5], [3, 2.5, -5]], farben: [[.62, .8, .88], [.95, .86, .62], [.92, .7, .62], [.7, .84, .72], [.96, .96, .94], [.55, .68, .78]] },
  d: { tuer: [.05, -8.1], fl: [.65, 2.7, -6, .3, 0x6d3f26], auto: [6.4, -5.1], innen: ['loft', 'hain'], K: [[-5, -6.8, 4.4, 9, -2, .3], [4.2, 2.1, 9, 9, -2, .3], [-4.2, -6, 4.2, 6.5, 0, 6], [4.2, -4.7, 8.6, 2, 0, 3.35]], licht: [[.1, 2.7, -7], [6.5, 2.9, -5.2], [0, 2.8, 7.4]], farben: [[1, 1, 1]] }
};
/** alle gebauten Haeuser: Typ, Nummer, Ort der Tuer, Mitte */
export const GEBAUT = [], TUERORTE = [];
export function siedlung({ put, props, Builder, group, bm, GB, L, hex, lampsAt, parking, keep }) {
  const r = rng(5150), T = M.terrainH, H = M.H, C = M.CELL, HA = M.HALF, N = M.N, R = M.roadMask, nb = [], F = [], art = [];
  // ---- Grundstuecke suchen
  for (const e of M.edges) {
    if (e.city || e.bridge) continue; let l = 0; const frei = { 1: 14, '-1': 28 };
    for (let i = 1; i < e.pts.length - 1; i++) {
      const a = e.pts[i - 1], b = e.pts[i + 1], p = e.pts[i]; l += Math.hypot(p[0] - a[0], p[2] - a[2]); if (p[2] < -740 || p[1] > 26) continue; const tx = b[0] - a[0], tz = b[2] - a[2], tl = Math.hypot(tx, tz);
      for (const s of [1, -1]) {
        if (l < frei[s]) continue; const nx = -tz / tl * s, nz = tx / tl * s, k = Math.round(Math.atan2(nx, nz) / (Math.PI / 2)), rot = k * Math.PI / 2, cs = Math.round(Math.cos(rot)), sn = Math.round(Math.sin(rot)), ab = Math.abs(nx * sn + nz * cs); if (ab < .84) continue; // nx,nz zeigt von der Strasse weg, das Haus steht mit dem Ruecken dorthin
        const d = (e.hw + 3.2 + Math.sqrt(1 - ab * ab) * 10.6) / ab - Z0, x = Math.round((p[0] + sn * d) * 4) / 4, z = Math.round((p[2] + cs * d) * 4) / 4, W = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
        let lo = 1e9, hi = -1e9, su = 0, n = 0, ok = true; for (let u = 0; u <= 6 && ok; u++) for (let v = 0; v <= 6 && ok; v++) { const [X, Z] = W(lerp(X0, X1, u / 6), lerp(Z0, Z1, v / 6)), h = T(X, Z); lo = Math.min(lo, h); hi = Math.max(hi, h); su += h; n++; if (h < 3.1 || hi - lo > 4.4 || M.roadDist(X, Z) < 1.6 || M.inCity(X, Z, 14)) ok = false; } if (!ok) continue;
        if (Math.abs(su / n - p[1]) > 3.2 || M.FARMS.some(f => dist2(f.x, f.z, x, z) < 44) || F.some(f => dist2(f.x, f.z, x, z) < 28.5) || keep.some(q => dist2(q[0], q[1], x, z) < q[2] + 14)) continue;
        const ax = 37, az = -569, bx = 4, bz = -732, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); if (dist2(x, z, ax + (bx - ax) * t, az + (bz - az) * t) < 34) continue; // Prologwiese
        { const A = W(X0, Z0), B = W(X1, Z1); M.near(x, z, 16, nb); if (nb.some(b => Math.max(b.x1 - b.x0, b.z1 - b.z0) > 5 && b.x1 > Math.min(A[0], B[0]) - 2 && b.x0 < Math.max(A[0], B[0]) + 2 && b.z1 > Math.min(A[1], B[1]) - 2 && b.z0 < Math.max(A[1], B[1]) + 2)) continue; }
        if (['vine', 'mauer0', 'mauer1'].some(k => props[k]?.some(q => Math.abs(q.x - x) < 15 && Math.abs(q.z - z) < 15))) continue; // Weinberge bleiben
        frei[s] = l + 27 + r() * 34; if (r() < .1) continue; F.push({ x, z, rot, cs, sn, W, y: su / n * .6 + p[1] * .4, meer: su / n < 7.5, str: p, hw: e.hw, name: e.name });
      }
    }
  }
  // ---- Typen verteilen, nie zweimal derselbe nebeneinander
  F.forEach((f, i) => { const w = f.meer ? 'ccab' : 'bbad', vor = F.slice(0, i).filter(q => dist2(q.x, q.z, f.x, f.z) < 60).map(q => q.t); let t; for (let k = 0; k < 9; k++) { t = w[r() * 4 | 0]; if (!vor.includes(t)) break; } f.t = t; });
  for (const h of HAEUSER) if (h.sied) { let b = null, bd = 1e9; for (const f of F) { const d = dist2(f.x, f.z, h.sied[1], h.sied[2]); if (!f.h && d < bd) { bd = d; b = f; } } if (!b) continue; b.h = h; b.t = h.sied[0]; }
  // ---- Gelaende ebnen; Pflanzen am Rand wandern mit, auf dem Grundstueck verschwinden sie
  const rand = (f, x, z) => { const dx = x - f.x, dz = z - f.z, u = dx * f.cs - dz * f.sn, v = dx * f.sn + dz * f.cs; return Math.hypot(Math.max(X0 - u, 0, u - X1), Math.max(Z0 - v, 0, v - Z1)); };
  const GRUEN = /^(rock|shrub|oleander|pine|olive|cypress|plane|palm|busch|rooi|farn|mohn|wiesenbl|blum|grass|vine|dstein|heu)/, mit = []; const zelle = new Map(); for (const f of F) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = Math.floor(f.x / 16) + i + '_' + (Math.floor(f.z / 16) + j); (zelle.get(k) || zelle.set(k, []).get(k)).push(f); }
  for (const k in props) { if (k.startsWith('r_')) continue; const g = GRUEN.test(k); let w = 0; for (const p of props[k]) { const Z = zelle.get(Math.floor(p.x / 16) + '_' + Math.floor(p.z / 16)); if (!Z) continue; for (const f of Z) { const d = rand(f, p.x, p.z); if (d > 9) continue; if (g && d < (k === 'rock' ? p.s * 1.5 + .5 : /^(pine|plane|palm)/.test(k) ? 2.6 : 1.2)) { p.weg_ = 1; w = 1; } else mit.push([p, T(p.x, p.z)]); break; } } if (w) props[k] = props[k].filter(p => !p.weg_); }
  for (const f of F) {
    M.near(f.x, f.z, 17, nb); for (const b of nb) if (Math.max(b.x1 - b.x0, b.z1 - b.z0) < 5 && rand(f, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) < 2 && b.y1 - b.y0 < 9 && M.roadDist((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > 1.8) b.off = true;
    for (let j = Math.floor((f.z - 24 + HA) / C); j <= (f.z + 24 + HA) / C; j++) for (let i = Math.floor((f.x - 24 + HA) / C); i <= (f.x + 24 + HA) / C; i++) { const o = j * N + i, d = rand(f, i * C - HA, j * C - HA); if (d < 8) H[o] = lerp(H[o], f.y, smooth(.6, 4, R[o]) * (1 - smooth(1, 8, d))); }
  }
  for (const [p, h] of mit) p.y += T(p.x, p.z) - h;
  // ---- Bauen
  const boden = (P, lay) => { const o = GB.c; for (const [x, y, z] of P) { GB.p.push(x, y, z); GB.n.push(0, 1, 0); GB.g.push(lay, 0, 0, 1); GB.u.push(x, z); } GB.c += P.length; return o; };
  /** Pflasterstreifen von (u0, v0) nach (u1, v1), folgt dem Gelaende */
  const weg = (f, u0, v0, u1, v1, b, lay) => { { const a = f.W(Math.min(u0, u1) - (u0 === u1 ? b / 2 : 0), Math.min(v0, v1) - (v0 === v1 ? b / 2 : 0)), c = f.W(Math.max(u0, u1) + (u0 === u1 ? b / 2 : 0), Math.max(v0, v1) + (v0 === v1 ? b / 2 : 0)); M.addKahl(Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])); } const n = Math.max(2, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / .8)), l = Math.hypot(u1 - u0, v1 - v0), qx = -(v1 - v0) / l * b / 2, qz = (u1 - u0) / l * b / 2; let vor = -1; for (let k = 0; k <= n; k++) { const t = k / n, P = []; for (const s of [-1, -.5, 0, .5, 1]) { const [x, z] = f.W(lerp(u0, u1, t) + qx * s, lerp(v0, v1, t) + qz * s); P.push([x, Math.max(T(x, z), M.roadDist(x, z) < .8 ? -9 : T(x, z)) + (M.roadDist(x, z) < .3 ? .02 : .05), z]); } const o = boden(P, lay); if (vor >= 0) for (let q = 0; q < 4; q++) { const A = [vor + q, vor + q + 1, o + q, o + q + 1], p = i => [GB.p[i * 3], GB.p[i * 3 + 2]], [a, c, d] = [p(A[0]), p(A[1]), p(A[2])], z = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]); z < 0 ? GB.i.push(A[0], A[1], A[2], A[1], A[3], A[2]) : GB.i.push(A[0], A[2], A[1], A[1], A[2], A[3]); } vor = o; } };
  const teile = new Map(), B_ = f => { const k = Math.floor(f.x / 160) + '_' + Math.floor(f.z / 160); return teile.get(k) || teile.set(k, new Builder()).get(k); };
  let nr = 1; for (const f of F) {
    const t = TYP[f.t], y = f.y, q = rng(900 + nr * 13), B = B_(f), Q = (u0, v0, u1, v1) => { const a = f.W(u0, v0), b = f.W(u1, v1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
    const st = (n, u, v, ro = 0, s = 1, c = null, dy = 0) => { const [x, z] = f.W(u, v); put(n, x, y + dy, z, f.rot + ro, s, c); if (n === 'hecke' || n === 'blumbeet') put(n + '_l', x, y + dy, z, f.rot + ro, s); return [x, z]; }, baum = (n, u, v, s) => { const a = q() * 6.28, [x, z] = f.W(u, v); put(n, x, y - .05, z, a, s); put(n + '_l', x, y - .05, z, a, s); M.addPost(x, z, .26, y, 6, { thin: 1 }); };
    st('haus_' + f.t, 0, 0, 0, 1, t.farben[q() * t.farben.length | 0]); for (const [a, b, c, d, u, o] of t.K) { const k = Q(a, b, c, d); M.addBox(...k, y + u, y + o); } for (const [u, h, v] of t.licht) { const [x, z] = f.W(u, v); lampsAt.push([x, y + h, z, 0, 1]); }
    // Fussweg und Einfahrt bis an die Fahrbahn
    const [tu, tv] = t.tuer, [au, av] = t.auto, zurStr = u => { let v = Z0; for (; v > Z0 - 14; v -= .4) { const [x, z] = f.W(u, v); if (M.roadDist(x, z) <= .1) break; } return v - .5; }; weg(f, tu, tv + .6, tu, zurStr(tu), 1.7, 2); weg(f, au, av + .2, au, zurStr(au), 3.3, 2);
    { const [x, z] = f.W(au, av - 2.6); if (q() < .7) parking.push({ x, z, y, yaw: f.rot + (q() < .7 ? Math.PI : 0), p: .8, farm: 1 }); }
    // Einfriedung: vorn niedrige Mauer mit zwei Durchlaessen, seitlich und hinten Hecke
    const wand = f.t === 'c' ? [L.PLAIN, 0xf0eee8, .62, .09] : f.t === 'b' ? [L.STONE, 0xcdbfa6, .72, .17] : [L.PLAIN, 0xe4dfd4, .6, .14], mauer = (u0, u1, v) => { if (u1 - u0 < .5) return; const [a, b, c, d] = Q(u0, v - wand[3], u1, v + wand[3]), g = y; B.box(a, g - 1.6, b, c, g + wand[2], d, [wand[0], wand[0], 0, 5], hex(wand[1]), { s0: .85 }); B.box(a - .04, g + wand[2], b - .04, c + .04, g + wand[2] + .07, d + .04, [L.PLAIN, L.PLAIN, 0, 2], hex(0xd8d0c0)); M.addBox(a, b, c, d, g - 1.6, g + wand[2] + .07); };
    mauer(X0, tu - 1.2, Z0 + .4); mauer(tu + 1.2, au - 1.95, Z0 + .4); mauer(au + 1.95, X1, Z0 + .4); for (const u of [tu - 1.35, tu + 1.35]) { const [a, b, c, d] = Q(u - .2, Z0 + .2, u + .2, Z0 + .6); B.box(a, y - 1.6, b, c, y + 1.15, d, [wand[0], wand[0], 0, 5], hex(wand[1]), { s0: .85 }); B.box(a - .05, y + 1.15, b - .05, c + .05, y + 1.24, d + .05, [L.PLAIN, L.PLAIN, 0, 2], hex(0xd8d0c0)); M.addBox(a, b, c, d, y - 1.6, y + 1.24); }
    const hecke = (u0, v0, u1, v1) => { const l = Math.hypot(u1 - u0, v1 - v0), n = Math.round(l / 1.9), quer = Math.abs(u1 - u0) < .1; for (let k = 0; k < n; k++) { const s = (k + .5) / n; st('hecke', lerp(u0, u1, s), lerp(v0, v1, s), quer ? Math.PI / 2 : 0, 1.05 + q() * .08); } const [a, b, c, d] = Q(Math.min(u0, u1) - .2, Math.min(v0, v1) - .2, Math.max(u0, u1) + .2, Math.max(v0, v1) + .2); M.addBox(a, b, c, d, y - .3, y + .78); };
    hecke(X0 + .3, Z0 + 1.2, X0 + .3, Z1 - .3); hecke(X1 - .3, Z0 + 1.2, X1 - .3, Z1 - .3); hecke(X0 + 1, Z1 - .3, X1 - 1, Z1 - .3);
    // Garten hinten: Schwimmbecken mit Liegen, Sitzplatz oder Obstbaeume
    const g = f.t === 'a' || f.h && f.t !== 'b' ? 0 : q() < .3 && f.t !== 'd' ? 0 : 1; if (g === 0 && f.t !== 'd') { weg(f, -7.4, 10.1, 3.4, 10.1, 5.2, 2); { const [x, z] = st('poolk', -2.2, 10.1, 0, 1, null, .05); M.addPool('poolk', x, z, f.rot, y + .05); } for (const u of [4.6, 6.2]) st('lounger', u, 9.8, 0, 1); st('parasol', 5.4, 10.2, q() * 3, .9, [.92, .9, .84]); }
    else { baum('olive', -6.5, 10.2, .8 + q() * .25); baum(q() < .5 ? 'olive' : 'plane', 6.6, 10.6, .55 + q() * .15); st('parasol', 1, 10.6, q() * 3, .9, [[.85, .32, .2], [.92, .9, .84], [.25, .5, .52]][q() * 3 | 0]); st('lounger', -.4, 10.6, .3); st('lounger', 2.4, 10.7, -.3); }
    baum(f.meer ? 'palm' : q() < .5 ? 'cypress' : 'olive', -8.6, -8.2 + q(), f.meer ? .72 + q() * .2 : .8 + q() * .2); if (f.t !== 'd') baum(f.meer || q() < .4 ? 'palm' : 'cypress', 9.2, 6.5 + q() * 2, .7 + q() * .25);
    for (let k = 0; k < 7; k++) { const v = -7 + k * 2.6 + q(), li = k % 2; st(q() < .45 ? 'oleander' : 'shrub', li ? X0 + 1.4 : X1 - 1.4, v, q() * 6.28, .5 + q() * .35, null, -.05); } st('blumbeet', tu - 2.4, tv + .2, 0, .9, null, .02); st('blumbeet', tu + 2.4, tv + .2, 0, .9, null, .02);
    { const [x, z] = f.W(tu, tv), d = Math.round(f.sn + f.cs), quer = Math.abs(f.sn) > .5; f.tuer = [x, z]; const [bw, bh, wv, wd, bc] = t.fl, tp = f.W(tu, wv), T_ = { x: tp[0], z: tp[1], y, q: quer, d, s: -1, w: bw, h0: .3, h1: bh, t: .185 - wd, tb: -.35 - wd, uv: [.881, .657, .994, .337], art: 'holz', c: bc, wa: 0xe6ddcc }; if (f.h) Object.assign(f.h, { tuer: T_, x, z, d, q: quer, mitte: [f.x, f.z], vorn: [f.W(-7, -21), f.W(5, -20)] }); else TUERORTE.push(['wohn', 'Haus Nummer ' + nr, 'Nicht abgeschlossen', 'T', '#b8c4cc', x, z, d, { tuer: T_, nr: 700 + nr, still: 1, leise: 1, land: 1, q: quer, innen: t.innen }]); }
    for (const [a, b, c, d, u] of t.K) if (u < 0) M.addKahl(...Q(a, b, c, d));
    GEBAUT.push({ t: f.t, nr, x: f.x, z: f.z, y, rot: f.rot, tuer: f.tuer, h: f.h?.id, str: f.name }); nr++;
  }
  for (const B of teile.values()) { const m = B.mesh(bm); m.name = 'siedlung'; group.add(m); }
  return GEBAUT.length;
}
