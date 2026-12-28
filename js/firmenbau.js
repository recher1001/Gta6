// Bauplaetze der sechs Firmen: Gelaende, Boden, Zufahrt, Gebaeude mit allen drei Ausbaustufen (welche man sieht, schaltet firmen.js). Modelle: tools/make_firmen.py
import { clamp, lerp, smooth } from './util.js';
import * as M from './world_map.js';
/** k: Modell, x z: Mitte, s: Seite, zu der die Strasse liegt (0 = +z, 1 = +x, 2 = -z, 3 = -x), tor: Zufahrt quer, da: hier spricht man mit der Firma, w: Standplaetze der Wachen, box: feste Teile je Stufe [x0, z0, x1, z1, unten, oben], posten: duenne Saeulen */
export const PLATZ = {
  wein: { k: 'wein', x: -568, z: -232, s: 3, da: [-2, 6.2], w: [[-6, 5.6], [1, 5.4], [-10.6, 9]], box: [[[-9, -7, 5, 3, 0, 9], [2.6, 4.1, 6, 5.1, 0, 1.4], [6.6, 4.4, 9.4, 6.5, 0, .85], [-11.8, 6.3, -9, 6.6, 0, 3.2]], [[7.5, -10, 17, 1, 0, 8.4], [7.6, -13.2, 16.8, -11.2, 0, 5.2]], [[-14.4, -5.6, -9, -1.2, 0, 13]]], posten: [[], [], [[-8.2, 6.2], [-8.2, 9.4], [1.2, 9.4], [4.2, 6.2], [4.2, 9.4]]], licht: [[-2, 2.7, 4], [12, 4.2, 1.6], [-2, 2.8, 8]] },
  club: { k: 'club', x: -408, z: 232, s: 0, da: [0, 10], w: [[-3.4, 9.4], [3.4, 9.4], [7.6, 8]], box: [[[-11, -10, 11, 5.2, 0, 7]], [], [[11.4, -10, 16.4, -1, 0, 13.4]]], posten: [[[-2.9, 8.3], [2.9, 8.3], [-4.2, 6.2], [4.2, 6.2]], [], []], licht: [[0, 3.3, 7], [0, 9, 0], [14, 6, 0]] },
  auto: { k: 'auto', x: 520, z: 248, s: 2, da: [1.8, 11], w: [[-3, 10.4], [6.4, 10.4], [-10, 6]], box: [[[-16, -12, 8, 2, 0, 8.2], [-4.4, 2, 8, 8, 0, 6.5], [-15.6, 5, -13.4, 6.6, 0, 1.5]], [[8.4, -12, 17, 1, 0, 8.4], [9, -15, 16.2, -13, 0, 5.6]], [[9.9, 6.4, 16.1, 12.6, 0, 10.1]]], posten: [[], [], []], licht: [[1.8, 3.6, 8.4], [12.7, 5.6, 1.6], [13, 5, 13.2]] },
  film: { k: 'film', x: -488, z: -504, s: 0, da: [6, 5.4], w: [[-3.6, 8.6], [3.6, 8.6], [9.6, 5]], box: [[[-15, -12, -1, 3, 0, 9.2], [0, -6, 9, 3, 0, 3.9], [-6.2, 9.5, -4.6, 11.1, 0, 6], [4.6, 9.5, 6.2, 11.1, 0, 6], [-13, 10.1, -6, 10.4, 0, 1.5], [6, 10.1, 13, 10.4, 0, 1.5], [11.4, -10.1, 15.6, -5.9, 0, 14]], [[2, -11, 11.6, -7.9, 0, 4.6]], [[10.4, -4, 17.6, 8.6, 0, 7.2], [-1.1, 6.5, 1.1, 8.7, 0, 1.8]]], posten: [[], [[3.5, 5.7]], [[-13.4, 6.6], [-2.6, 6.6]]], licht: [[6, 3, 3.4], [3.5, 3.4, 4], [-8, 4, 5]] },
  gold: { k: 'gold', x: -104, z: -1176, s: 2, da: [7.6, -1.8], w: [[2, 1], [-1, 6], [10, 5.4]], box: [[[-6.8, -7, -1.2, -1, 0, 3.95], [2, -11, 10, -4, 0, 6], [-9.9, 2.7, -5.9, 3.8, 0, 1.2], [2.1, 2.7, 3.9, 3.8, 0, 1.2], [-4.8, 11.8, -4.4, 12.2, 0, 4.4], [4.4, 11.8, 4.8, 12.2, 0, 4.4]], [[-17, -12, -9.5, -4, 0, 9.4], [-10.6, 5.9, -6.6, 9.8, 0, 1.4]], [[11, -10, 17.4, -1, 0, 5.5], [12, 1.1, 16.4, 2.5, 0, 1]]], posten: [[[-6, 5.5], [-2, 5.5]], [], []], licht: [[7.6, 2.8, -3.6], [-13.3, 4, -3.4], [14.2, 4, .4]] },
  raum: { k: 'raum', x: 504, z: -456, s: 3, da: [11.2, 1.2], w: [[8, 1.4], [15, 1.6], [0, 6]], box: [[[-12.1, -8, -1.9, 2, 0, .6], [-13.2, -4.2, -10.8, -1.8, 0, 27], [2, -11, 16, -2, 0, 4.8], [4, -9, 11, -4, 4, 7.9], [4, 9.1, 15, 9.9, 0, 2.1]], [[2.8, -15, 14, -11.6, 0, 4.4], [3, 1.6, 9.4, 7.4, 0, 5]], [[11, 1.4, 17.4, 7.6, 0, 5], [-3.2, -12, -1.2, -10, 0, 20]]], posten: [[], [], []], licht: [[11.2, 3, -1.6], [6.2, 3.4, 7.8], [-7, 3, 3]] }
};
const HX = 19, HZ = 16;
/** Ort auf dem Platz in Weltkoordinaten */
export const ort = (id, x, z) => { const P = PLATZ[id], a = P.s * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [P.x + c * x + s * z, P.z - s * x + c * z]; };
/** was firmen.js schaltet: je Firma y, Teile je Stufe, Kaesten je Stufe, Schild, Tor */
export const BAU = {};
export function firmenplaetze({ put, props, GB, lampsAt }) {
  const { H, N, HALF, CELL } = M, I = v => Math.round((v + HALF) / CELL), T = M.terrainH, PFL = /^(rock|shrub|oleander|pine|olive|cypress|plane|palm|fir|schneeh|busch|rooi|farn|mohn|wiesenbl|blum|grass|vine|dstein|heu|stein|ballen)/;
  for (const id in PLATZ) {
    const P = PLATZ[id], yaw = P.s * Math.PI / 2, W = (x, z) => ort(id, x, z), quer = P.s % 2, ex = quer ? HZ : HX, ez = quer ? HX : HZ, rand = (x, z) => Math.hypot(Math.max(Math.abs(x - P.x) - ex, 0), Math.max(Math.abs(z - P.z) - ez, 0)), nb = [], alt = new Map();
    // Hoehe: Mitte zwischen tiefstem und hoechstem Punkt, am Tor eher auf Strassenhoehe
    let lo = 1e9, hi = -1e9; for (let a = -HX; a <= HX; a += 4) for (let b = -HZ; b <= HZ; b += 4) { const h = T(...W(a, b)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    // Zufahrt: von der Vorderkante gerade zur Strasse, dort wo es am kuerzesten ist
    let tor = 0, lang = 99; for (const u of [0, -4, 4, -8, 8, -12, 12]) { if (lang < 60) break; for (let l = 1; l < 46; l++) if (M.roadDist(...W(u, HZ + l)) < .4) { lang = l; tor = u; break; } } if (lang > 60) lang = 12;
    const yS = T(...W(tor, HZ + lang)), y = lerp((lo + hi) / 2, yS, .35), weg = (x, z) => { const dx = x - P.x, dz = z - P.z, c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw)); return [c * dx - s * dz, s * dx + c * dz]; }, zu = (x, z) => { const [u, v] = weg(x, z); return v < HZ - 1 || v > HZ + lang + 1 ? 99 : Math.max(0, Math.abs(u - tor) - 3.6); }, R = HX + lang + 16;
    for (const k in props) if (PFL.test(k)) { let n = 0; for (const p of props[k]) if (Math.abs(p.x - P.x) < R && Math.abs(p.z - P.z) < R) { n = 1; break; } if (!n) continue; props[k] = props[k].filter(p => rand(p.x, p.z) > 1.5 + (/^rock/.test(k) ? p.s * 1.7 : 0) && zu(p.x, p.z) > 2); for (const p of props[k]) if (rand(p.x, p.z) < 14 || zu(p.x, p.z) < 8) alt.set(p, T(p.x, p.z)); }
    M.near(P.x, P.z, R, nb); for (const b of nb) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; if (b.x1 - b.x0 < 6 && b.z1 - b.z0 < 6 && (rand(x, z) < 2 || zu(x, z) < 2)) b.off = true; }
    for (let j = I(P.z - R); j <= I(P.z + R); j++) for (let i = I(P.x - R); i <= I(P.x + R); i++) { const o = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, d = rand(x, z), rd = M.roadDist(x, z); H[o] = lerp(H[o], y, (1 - smooth(2.9, 13, d)) * smooth(1.5, 5, rd)); const w = zu(x, z); if (w < 9) { const v = clamp((weg(x, z)[1] - HZ - 1) / Math.max(lang - 1, 1)); H[o] = lerp(H[o], lerp(y, yS, smooth(0, 1, v)), (1 - smooth(1.5, 8, w)) * smooth(0, 3, rd)); } }
    for (const [p, h] of alt) p.y += T(p.x, p.z) - h; M.addKahl(P.x - ex, P.z - ez, P.x + ex, P.z + ez); { const [ax, az] = W(tor - 3.8, HZ), [bx, bz] = W(tor + 3.8, HZ + lang); M.addKahl(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)); }
    const flach = (x0, z0, x1, z1, lay, h) => { const o = GB.c, V = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([a, b]) => W(a, b)); for (const [x, z] of V) { GB.p.push(x, y + h, z); GB.n.push(0, 1, 0); GB.g.push(lay, 0, 0, 1); GB.u.push(x, z); GB.c++; } GB.i.push(o + 2, o + 3, o + 1, o + 2, o + 1, o); };
    flach(-HX, -HZ, HX, HZ, 2, .05); flach(tor - 4, 9.5, tor + 4, HZ, 0, .075);
    { let v = null; const n = Math.max(4, Math.round(lang / 1.6)); for (let k = 0; k <= n; k++) { const b = lerp(HZ - .6, HZ + lang + 1.2, k / n), r = []; for (const u of [-4.1, -3.7, -1.8, 0, 1.8, 3.7, 4.1]) { const [x, z] = W(tor + u, b); r.push(GB.c++); GB.p.push(x, Math.max(T(x, z), b < HZ + .6 ? y - .03 : -99) + (Math.abs(u) > 3.9 ? -.12 : .1), z); GB.n.push(0, 1, 0); GB.g.push(0, 0, 0, 1); GB.u.push(x, z); } if (v) for (let i = 0; i < 6; i++) GB.i.push(r[i], r[i + 1], v[i + 1], r[i], v[i + 1], v[i]); v = r; } }
    const st = (k, x, z, r = 0, dy = 0, s = 1) => { const L = props[k]?.length || 0; put(k, ...(([a, b]) => [a, y + dy, b])(W(x, z)), yaw + r, s, null); return props[k][L]; };
    const B = BAU[id] = { y, yaw, tor: W(tor, HZ - 3), str: W(tor, HZ + lang), teile: [[], [], []], kasten: [[], [], []] };
    for (let q = 0; q < 3; q++) {
      B.teile[q].push(st('fi_' + P.k + (q ? q + 1 : ''), 0, 0)); const M2 = (x0, z0, x1, z1, u, o, e) => { const [a, b] = W(x0, z0), [c, d] = W(x1, z1); return M.addBox(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d), y + u - (u ? 0 : 1.5), y + o, e); };
      for (const b of P.box[q]) B.kasten[q].push(M2(...b)); for (const [a, b] of P.posten[q]) B.kasten[q].push(M2(a - .15, b - .15, a + .15, b + .15, 0, 3)); const L = P.licht[q]; { const [a, b] = W(L[0], L[2]); lampsAt.push([a, y + L[1], b, 0, 1]); }
    }
    if (id === 'wein') for (const [a, b, n] of [[-17.6, 1, 6], [-15.6, 1, 6], [11.5, 4, 5], [13.5, 4, 5], [15.5, 4, 5], [17.5, 4, 5]]) for (let i = 0; i < n; i++) for (const k of ['vine', 'vine_l']) st(k, a, b + i * 2, Math.PI / 2);
    const sx = tor > 6 ? tor - 7 : tor + 7; B.schild = st('fi_schild', sx, HZ - 1.4); B.sbox = (() => { const [a, b] = W(sx, HZ - 1.4); return M.addBox(a - .5, b - .5, a + .5, b + .5, y - 1, y + 2.6); })();
    B.teile.forEach((t, q) => { if (q) { t.forEach(p => { p.off = true; }); B.kasten[q].forEach(b => { b.off = true; }); } });
  }
}
/** Ausbaustufe s (1 bis 3) zeigen; verkauft: Schild weg */
export function zeigen(id, s, weg) { const B = BAU[id]; if (!B || B.s === s && B.v === weg) return; B.s = s; B.v = weg; B.teile.forEach((t, q) => { t.forEach(p => { p.off = q >= s; }); B.kasten[q].forEach(b => { b.off = q >= s; }); }); B.schild.off = weg; B.sbox.off = weg; }
