// Kanal quer durch den Norden von Brisa Nova, mit Uferpromenade, bunten Haeusern, Steinbogenbruecke und der Marina am Ostende. Eigener Zufall, damit sich sonst nichts verschiebt.
import { clamp, lerp, smooth, rng, dist2 } from './util.js';
import * as M from './world_map.js';
export const KANAL = { x0: -1460, x1: -880, z0: -26, z1: -2, y: M.CITY_Y + .14 }, BECKEN = { x0: -1042, x1: -958, z0: -112, z1: -26 };
const K = KANAL, Q = BECKEN, BY = K.y, MOLE = { x0: -958, x1: -947, z0: -86, z1: -26 };
/** Boote der Marina: Mitte und Blickrichtung */
export const LIEGE = { boat: { x: -1037, z: -48.7, yaw: Math.PI / 2, r: 7 }, renner: { x: -1022, z: -54.2, yaw: Math.PI, r: 10 }, ausflug: { x: -1029, z: -36, yaw: 0, r: 13 }, jacht: { x: -1010, z: -34.6, yaw: 0, r: 15 }, mega: { x: -987.4, z: -77, yaw: Math.PI, r: 31 } };
export const MARINA = { x: -1050, z: -52, laden: { x: -1052.4, z: -57 } };
/** Anleger fuer Ausflugsboote am Kanal */
export const STEGE = [{ x: -1262, z: -2, s: 1 }, { x: -1096, z: -2, s: 1 }, { x: -1222, z: -26, s: -1 }];
const strasse = () => M.edges.find(e => e.name === 'Sombradamm');
const rechteck = (x, z, x0, z0, x1, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
/** Uferstreifen: [x0, z0, x1, z1, Auslauf] */
const FLACH = [[-1380, -2, -950, 9, 22], [-1372, -56, -1050, -26, 24], [-1072, -86, -1042, -26, 20]];
const HAEUSER = [[-1352, 13, 'old', 3], [-1337, 11, 'old', 2], [-1324, 14, 'classic', 3], [-1308, 11, 'old', 3], [-1295, 13, 'old', 2], [-1280, 12, 'old', 4], [-1266, 14, 'classic', 2], [-1250, 11, 'old', 3], [-1237, 13, 'old', 2], [-1140, 12, 'old', 3], [-1126, 13, 'old', 2], [-1111, 14, 'classic', 3], [-1095, 11, 'old', 2]];
let ALT = null, NEU = null;
/** Sombradamm zur Bogenbruecke anheben. Laeuft kurz vor dem Bau der Landstrassen. */
export function kanalRampe() {
  const { N, CELL, HALF, H, roadMask } = M, e = strasse(), hub = z => 3.5 * smooth(56, 11, Math.abs(z + 14)); ALT = H.slice(); for (const p of e.pts) p[1] += hub(p[2]);
  const mx = z => { let b = e.pts[0]; for (const p of e.pts) if (Math.abs(p[2] - z) < Math.abs(b[2] - z)) b = p; return b[0]; };
  for (let j = Math.floor((-74 + HALF) / CELL); j <= Math.ceil((46 + HALF) / CELL); j++) { const z = j * CELL - HALF, h = hub(z), m = mx(z); if (h > 0) for (let i = Math.floor((m - 36 + HALF) / CELL); i <= Math.ceil((m + 36 + HALF) / CELL); i++) { const o = j * N + i; H[o] += h * smooth(20, 5, roadMask[o]) * smooth(-2, 0, H[o]); } }
}
/** Bis zum Ausheben gilt wieder das alte Gelaende: was danach noch gewuerfelt wird, bleibt an seinem Platz */
export function kanalWarten() { NEU = M.H.slice(); M.H.set(ALT); }
/** Uferflaechen ebnen */
function ebnen() {
  const { N, CELL, HALF, H, roadMask } = M;
  for (let j = Math.floor((-130 + HALF) / CELL); j <= Math.ceil((40 + HALF) / CELL); j++) for (let i = Math.floor((-1410 + HALF) / CELL); i <= Math.ceil((-930 + HALF) / CELL); i++) { const o = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF; if (H[o] < -.5 && !FLACH.some(f => rechteck(x, z, f[0], f[1], f[2], f[3]) === 0)) continue; let h = H[o]; const w = smooth(3, 24, roadMask[o]); for (const f of FLACH) { const d = rechteck(x, z, f[0], f[1], f[2], f[3]); if (d < f[4]) h = lerp(lerp(2.36, h, smooth(0, f[4], d)), h, 1 - w); } H[o] = h; }
}
/** Haeuser stellen; laeuft vor dem Zusammenbau der Stadtteile */
export function kanalHaeuser({ building, chunk, hex }) {
  const r = rng(7719);
  const bunt = [0xf0b35a, 0xd9694c, 0xf3dfb4, 0x7fb3a6, 0xe58f7a, 0x8fb0cc, 0xf5ead2, 0xc9584a].map(hex); HAEUSER.forEach(([x, b, stil, f], i) => building(chunk(x + b / 2, -46), x, -52, x + b, -38, BY, f, stil, r, { tint: bunt[(i * 3 + 1) % 8] })); building(chunk(-1062, -58), -1070, -66, -1056, -48, BY, 2, 'hotel', r);
}
const mitte = () => { const p = strasse().pts, i = p.findIndex(q => q[2] < -14), a = p[i - 1], b = p[i]; return lerp(a[0], b[0], (-14 - a[2]) / (b[2] - a[2])); };
const PFLASTER = xm => [[-1386, K.z1 + .9, xm - 15, 8], [xm + 15, K.z1 + .9, -947, 8], [-1378, -37, xm - 15, K.z0 - .9], [xm + 15, -37, Q.x0, K.z0 - .9], [-1056, -86, Q.x0 - .9, -37], [MOLE.x0, MOLE.z0, MOLE.x1, MOLE.z1]];
const STEG = [...STEGE.flatMap(t => t.s > 0 ? [[t.x - 6, t.z - 3, t.x + 6, t.z - .1, 1], [t.x - 8, t.z - 2.2, t.x - 6, t.z - .1, 1.8]] : [[t.x - 6, t.z + .1, t.x + 6, t.z + 3, 1], [t.x - 8, t.z + .1, t.x - 6, t.z + 2.2, 1.8]]), [-1044, -47, -996, -44, 1], [-1046, -47, -1042, -44, 1.8], [-1044, -71, -996, -68, 1], [-1046, -71, -1042, -68, 1.8], [-996, -96, -993, -60, 1]];
/** Pflaster und Stege gehoeren zum gemeinsamen Boden, darum schon frueh */
export function kanalBoden(slab) { for (const p of PFLASTER(mitte())) slab(...p, 1, BY); for (const [a, b, c, d, y] of STEG) slab(a, b, c, d, 9, y); }
/** Kanal ausheben, Mauern, Bruecke, Marina; laeuft ganz am Ende, damit in der uebrigen Stadt nichts verrutscht */
export function kanalBau({ put, props, Builder, group, bm, L, hex, lampsAt, tree, lamp, AWN }) {
  const { N, CELL, HALF, H } = M, e = strasse(), B = new Builder(), r = rng(7720), ST = [L.STONE, L.STONE, 0, 5], PL = [L.PLAIN, L.PLAIN, 0, 5], stein = hex(0xd8c8aa), dunkel = hex(0x9a8c76), hell = hex(0xeee4cf), holz = hex(0x8d6a48);
  H.set(NEU); ALT = NEU = null; ebnen();
  // Fahrbahn merken, bevor das Wasser darunter liegt
  const P = e.pts.filter(p => p[2] < 20 && p[2] > -46).map(p => [p[0], p[1], p[2]]).sort((a, b) => a[2] - b[2]), hw = e.hw, an = z => { let i = 0; while (i < P.length - 2 && z > P[i + 1][2]) i++; const a = P[i], b = P[i + 1], t = (z - a[2]) / (b[2] - a[2]); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  const xm = an(-14)[0]; M.bruecken.push({ x0: xm - 9, x1: xm + 9, z0: K.z0 - 3, z1: K.z1 + 3, hw, an });
  // Ausheben
  const nass = (x, z, m = 0) => x > K.x0 - m && x < K.x1 + m && z > K.z0 - m && z < K.z1 + m || x > Q.x0 - m && x < Q.x1 + m && z > Q.z0 - m && z < Q.z1 + m; for (let j = Math.floor((Q.z0 - 8 + HALF) / CELL); j <= Math.ceil((4 + HALF) / CELL); j++) for (let i = Math.floor((K.x0 - 8 + HALF) / CELL); i <= Math.ceil((K.x1 + 8 + HALF) / CELL); i++) { const o = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF; if (nass(x, z, Math.abs(x - xm) < 20 || x > Q.x0 + 4 && z < K.z0 ? 0 : 2.5)) H[o] = Math.min(H[o], x > Q.x0 && x < Q.x1 && z < K.z0 ? -4.8 : -3.9 - .3 * Math.sin(x * .11)); }
  // Bewuchs, Lampen und Pfosten auf Wasser, Ufer und Hausgrund raeumen; der Rest wandert mit dem Boden
  
  const weg = (x, z) => nass(x, z, 1.5) || x > -1388 && x < -946 && z > -3 && z < 9 && Math.abs(x - xm) > 9 || x > -1376 && x < -1040 && z > -57 && z < -25 && Math.abs(x - xm) > 9 || x > -1076 && x < -1040 && z > -88 && z < -25; const FEST = /^(r_|d_|e_|t_|l_|haus|tuer|fen)/, NATUR = /^(rock|shrub|oleander|pine|olive|cypress|plane|palm|busch|rooi|farn|mohn|wiesenbl|blum\w*|grass|dstein|heu|hwlamp|sign|leit|pfosten|pergola|holz|bank|gerani|agave|schilf)/;
  for (const k in props) if (NATUR.test(k) && !FEST.test(k)) props[k] = props[k].filter(p => { if (p.x < -1470 || p.x > -870 || p.z < -130 || p.z > 45) return true; if (weg(p.x, p.z)) return false; const h = M.terrainH(p.x, p.z); if (k !== 'hwlamp' && Math.abs(p.x - xm) > 6 && Math.abs(h - p.y) > .15 && h > .4) p.y = h - .08; return h > .3 || p.y < .3; });
  M.boxWeg(M.boxes.filter(b => b.thin && b.x0 > -1470 && b.x1 < -870 && b.z0 > -115 && b.z1 < 9.5 && weg((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2))); for (let i = lampsAt.length - 1; i >= 0; i--) { const l = lampsAt[i]; if (l[0] > -1470 && l[0] < -870 && nass(l[0], l[2], 3)) lampsAt.splice(i, 1); }
  // Ufermauer mit heller Abdeckung; Koerper fuer Boote und Schwimmer
  const mauer = (x0, z0, x1, z1, o = BY - .03, c = stein) => { B.box(x0, -5.4, z0, x1, o - .22, z1, ST, c, { s0: .45 }); B.box(x0 - .08, o - .22, z0 - .08, x1 + .08, o, z1 + .08, PL, hell); M.addBox(x0, z0, x1, z1, -6, o - .1); };
  const pflaster = (x0, z0, x1, z1) => { M.addDeck(x0, z0, x1, z1, BY); M.addKahl(x0, z0, x1, z1); };
  const wl = xm - 15, wr = xm + 15; for (const [a, b] of [[-1386, wl], [wr, -947]]) { mauer(a, K.z1, b, K.z1 + .9); pflaster(a, K.z1 + .9, b, 8); } for (const [a, b] of [[-1378, wl], [wr, Q.x0]]) { mauer(a, K.z0 - .9, b, K.z0); pflaster(a, -37, b, K.z0 - .9); }
  for (const [x, s] of [[-1386, 1], [-1378, -1]]) if (s > 0) mauer(x - .9, K.z1, x, 8); else mauer(x - .9, -37, x, K.z0);
  mauer(Q.x0 - .9, -86, Q.x0, K.z0 - .9); pflaster(-1056, -86, Q.x0 - .9, -37); mauer(-1056, -86.9, Q.x0, -86);
  B.box(MOLE.x0, -7, MOLE.z0, MOLE.x1, BY - .06, MOLE.z1, ST, stein, { s0: .45 }); M.addBox(MOLE.x0, MOLE.z0, MOLE.x1, MOLE.z1, -7, BY - .1); pflaster(MOLE.x0, MOLE.z0, MOLE.x1, MOLE.z1);
  // Haeuser: Weg vor der Tuer bis an die Hausflucht, Pflaster zwischen den Haeusern
  // ---- Bruecke: gemauerter Bogen, Bruestung, Widerlager
  { const z0 = K.z0 - 1, z1 = K.z1 + 1, n = 20, quad = (a, b, c, d, nn, t, sh = [1, 1, 1, 1]) => { const w = Math.hypot(b[0] - a[0], b[2] - a[2]) / 4, h = Math.hypot(...a.map((v, i) => v - d[i])) / 3.3; B.quad(a, b, c, d, nn, [0, 0, w, 0, w, h, 0, h], ST, t, sh); };
    const bogen = z => { const u = clamp((z - K.z0 - .6) / (K.z1 - K.z0 - 1.2)), k = Math.abs(2 * u - 1); return an(z)[1] - .75 - 2.9 * (1 - Math.sqrt(1 - Math.min(1, k) ** 2 * .96)); };
    for (let i = 0; i < n; i++) { const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n), A = an(a), C = an(b), wa = a < K.z0 + .4 || a > K.z1 - 1 ? -5 : bogen(a), wb = b > K.z1 - .4 || b < K.z0 + 1 ? -5 : bogen(b), ua = i === 0 || i === n - 1 ? Math.min(wa, wb) : wa, ub = i === 0 || i === n - 1 ? Math.min(wa, wb) : wb;
      for (const s of [1, -1]) { const x = q => q[0] + s * (hw + .55), xi = q => q[0] + s * (hw + .1), p = (q, o) => [x(q), q[1] + o, 0]; const F = [[x(A), ua, a], [x(C), ub, b], [x(C), C[1] + .95, b], [x(A), A[1] + .95, a]]; if (s > 0) quad(F[1], F[0], F[3], F[2], [1, 0, 0], stein, [.8, .8, 1, 1]); else quad(F[0], F[1], F[2], F[3], [-1, 0, 0], stein, [.8, .8, 1, 1]); void p;
        const I = [[xi(A), A[1] - .1, a], [xi(C), C[1] - .1, b], [xi(C), C[1] + .95, b], [xi(A), A[1] + .95, a]]; if (s > 0) quad(I[0], I[1], I[2], I[3], [-1, 0, 0], stein); else quad(I[1], I[0], I[3], I[2], [1, 0, 0], stein); const T = [[xi(A) - s * .06, A[1] + .97, a], [x(A) + s * .06, A[1] + .97, a], [x(C) + s * .06, C[1] + .97, b], [xi(C) - s * .06, C[1] + .97, b]]; if (s < 0) T.reverse(); B.quad(T[3], T[2], T[1], T[0], [0, 1, 0], [0, 0, 1, 0, 1, .1, 0, .1], PL, hell);
        M.addBox(Math.min(xi(A), x(A)), a, Math.max(xi(A), x(A)), b, A[1] - 1, A[1] + 1); }
      if (wa > -4 || wb > -4) quad([A[0] - hw - .55, ua, a], [A[0] + hw + .55, ua, a], [C[0] + hw + .55, ub, b], [C[0] - hw - .55, ub, b], [0, -1, 0], dunkel, [.6, .6, .6, .6]); if (i > 1 && i < n - 2) M.addBox(A[0] - hw - .5, a, A[0] + hw + .5, b, A[1] - .8, A[1] - .35); }
    for (const [z, s] of [[K.z1 - .3, 1], [K.z0 - 1.5, -1]]) { const A = an(z); mauer(A[0] - hw - .55, z, A[0] + hw + .55, z + 1.8, A[1] - .5); void s; for (const q of [-1, 1]) { const x = A[0] + q * (hw + .55), [a, b] = q > 0 ? [x, wr] : [wl, x]; mauer(a, z, b, z + 1.8, BY + 1.2); } }
    for (const z of [K.z0 + 1, K.z1 - 1]) for (const s of [1, -1]) { const A = an(z), x = A[0] + s * (hw + .33); put('lamp', x, A[1] + .9, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, .8); lampsAt.push([x - s * 1.1, A[1] + 4.6, z]); } }
  // ---- Anleger, Stege, Pfaehle
  const steg = (x0, z0, x1, z1, y) => { M.addDeck(x0, z0, x1, z1, y); const lx = x1 - x0, lz = z1 - z0, q = lx > lz, l = q ? lx : lz, n = Math.max(1, Math.round(l / 6.5)); for (let i = 0; i <= n; i++) for (const s of [-.16, (q ? lz : lx) + .16]) { const t = .3 + (l - .6) * i / n; put('pfahl', q ? x0 + t : x0 + s, y - 1, q ? z0 + s : z0 + t, 0, 1); } };
  for (const t of STEGE) { const z = t.z; if (t.s > 0) { steg(t.x - 6, z - 3, t.x + 6, z - .1, 1); steg(t.x - 8, z - 2.2, t.x - 6, z - .1, 1.8); } else { steg(t.x - 6, z + .1, t.x + 6, z + 3, 1); steg(t.x - 8, z + .1, t.x - 6, z + 2.2, 1.8); } put('bollard', t.x + 4.5, 1, z - t.s * 2.6, 0, .6); put('bollard', t.x - 4.5, 1, z - t.s * 2.6, 0, .6); }
  steg(-1044, -47, -996, -44, 1); steg(-1046, -47, -1042, -44, 1.8); steg(-1044, -71, -996, -68, 1); steg(-1046, -71, -1042, -68, 1.8); steg(-996, -96, -993, -60, 1);
  // feste Boote an den Stegen und vor der Promenade
  const fest = (t, x, z, a, bx, bz, h = 2.4) => { put(t, x, t === 'yacht' ? -.05 : 0, z, a, 1, null, { bob: .8 }); M.addBox(x - bx, z - bz, x + bx, z + bz, -1, h); }; for (const [x, t] of [[-1035, 'sailboat'], [-1027, 'fishboat'], [-1019, 'sailboat'], [-1011, 'sailboat'], [-1003, 'fishboat']]) fest(t, x, -62.8, 0, 1.2, 4.2); for (const x of [-1032, -1022, -1012, -1002]) fest('yacht', x, -81.5, Math.PI, 2.4, 9, 3.4);
  for (const [x, z, t] of [[-1345, -23.6, 'fishboat'], [-1300, -23.8, 'fishboat'], [-1258, -23.6, 'fishboat'], [-1130, -23.6, 'fishboat'], [-1330, -4.4, 'fishboat'], [-1216, -4.4, 'fishboat'], [-1128, -4.4, 'fishboat'], [-1064, -4.4, 'fishboat']]) fest(t, x, z, Math.PI / 2, 3.8, 1.3);
  // ---- Leben am Ufer: Lampen, Palmen, Poller, Tische, Schirme
  const frei = x => Math.abs(x - xm) > 17; for (let x = -1378; x < -950; x += 24) if (frei(x)) { lamp(x, 1, 0); } for (let x = -1370; x < -1048; x += 24) if (frei(x)) lamp(x, -29, Math.PI); for (let z = -42; z > -84; z -= 14) lamp(-1045.5, z, Math.PI / 2); for (let z = -34; z > -84; z -= 16) lamp(-948.5, z, -Math.PI / 2);
  for (let x = -1366; x < -950; x += 24) if (frei(x)) { tree('palm', x, BY, 5.6, r, .95); put('rost', x, BY + .008, 5.6, 0, 1); } for (let x = -1380; x < -950; x += 12) if (frei(x)) put('bollard', x, BY, K.z1 + .45, 3.14, .7); for (let x = -1372; x < -1044; x += 12) if (frei(x)) put('bollard', x, BY, K.z0 - .45, 0, .7); for (let z = -82; z < -28; z += 9) put('bollard', MOLE.x0 + .6, BY, z, -1.57, 1);
  for (const x of [-1316, -1288, -1246, -1106, -1072, -1010, -986]) for (let k = 0; k < 2; k++) { const X = x + k * 4.4, z = x > -1040 ? 4.4 : x < -1260 || x > -1120 ? -33.4 : 4.4; { const w = r() * 6; put('tisch_t', X, BY, z, w, 1); put('parasol', X, BY, z, w, 1, AWN[(k + Math.abs(x)) % AWN.length]); } M.addPost(X, z, .7, BY, .8); }
  put('kiosk', -1028, BY, 5, Math.PI); M.addBox(-1029.2, 4, -1026.8, 6, BY, BY + 2.7);
  // Leuchtfeuer auf dem Molenkopf
  { const x = -952.5, z = -82.5; B.box(x - 1.5, BY, z - 1.5, x + 1.5, BY + .7, z + 1.5, ST, stein); B.box(x - .9, BY + .7, z - .9, x + .9, BY + 6.4, z + .9, PL, hex(0xc4392c)); B.box(x - .92, BY + 2.6, z - .92, x + .92, BY + 4.4, z + .92, PL, hell); B.box(x - 1.3, BY + 6.4, z - 1.3, x + 1.3, BY + 6.6, z + 1.3, PL, hell, { under: 1 }); B.box(x - .5, BY + 6.6, z - .5, x + .5, BY + 7.6, z + .5, PL, hex(0xfff0c8)); B.box(x - .8, BY + 7.6, z - .8, x + .8, BY + 7.8, z + .8, PL, hex(0xc4392c)); M.addBox(x - 1.5, z - 1.5, x + 1.5, z + 1.5, BY, BY + 7.8); lampsAt.push([x, BY + 7.1, z]); }
  void holz; void dist2; for (const [k, n] of [['ac', 'ac_t'], ['r_klima', 'klima_t'], ['r_blum', 'blum_t']]) if (props[k]?.length) { for (const p of props[k]) { const v = lerp(.84, 1.1, r()); p.c ||= [v, v, v]; } (props[n] ||= []).push(...props[k]); delete props[k]; }
  const m = B.mesh(bm); m.name = 'kanal'; group.add(m);
}
