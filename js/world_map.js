// Inselplan: Strassennetz, Hoehen, Abfragen. Reine Daten, keine Grafik.
import { clamp, lerp, smooth, fbm, noise, rng, dist2 } from './util.js';
export const CITY_Y = 2.4, SEA = 0, SIZE = 3240, HALF = 1620, CELL = 4, N = SIZE / CELL + 1;
export const XS = [-360, -270, -180, -90, 0, 90, 180, 270, 360], ZS = [60, 130, 200, 270, 340, 410], RW = 6;  // Strassenhalbbreite
// Zweite Insel im Westen mit eigener Stadt, erreichbar ueber die Meerbruecke
export const XS2 = [-1350, -1260, -1170, -1080, -990], ZS2 = [60, 130, 200, 270, 340];
export const TOWNS = [{ XS, ZS, x0: -374, x1: 374, z0: 46, z1: 424, name: 'Port Safran' }, { XS: XS2, ZS: ZS2, x0: -1364, x1: -976, z0: 46, z1: 354, name: 'Brisa Nova' }];
export const townAt = (x, z, m = 0) => TOWNS.find(t => x > t.x0 - m && x < t.x1 + m && z > t.z0 - m && z < t.z1 + m);
export const BR = { x0: -935, x1: -640, z: 200, hw: 5.6, ya: 4, yb: 4 }, MAP = { x: -1520, z: -1560, w: 3110, h: 2980 };
export const bridgeY = x => { const t = clamp((x - BR.x0) / (BR.x1 - BR.x0)); return lerp(BR.ya, BR.yb, t) + 12.8 * Math.sin(Math.PI * t) ** 2; /* so hoch, dass die Superyacht (14,3 m) darunter durchpasst */ };
export const onBridge = (x, z, m = 0) => x > BR.x0 && x < BR.x1 && Math.abs(z - BR.z) < BR.hw + m;
export const QUAY = { x0: -420, x1: 66, z: 470 };
export const PEAK = { x: 0, z: -270 };
export const nodes = [], edges = [];
const node = (x, z, city) => { nodes.push({ id: nodes.length, x, z, y: CITY_Y, e: [], city }); return nodes.length - 1; };
function edge(a, b, pts, o = {}) { const e = { id: edges.length, a, b, pts, hw: o.hw || 4.4, city: !!o.city, name: o.name, len: 0 }; edges.push(e); nodes[a].e.push(e); nodes[b].e.push(e); return e; }
export const cityNode = (i, j) => j * XS.length + i;
for (let j = 0; j < ZS.length; j++) for (let i = 0; i < XS.length; i++) node(XS[i], ZS[j], true);
const line = (a, b) => { const p = nodes[a], q = nodes[b], n = Math.round(dist2(p.x, p.z, q.x, q.z) / 10), o = []; for (let i = 0; i <= n; i++) o.push([lerp(p.x, q.x, i / n), CITY_Y, lerp(p.z, q.z, i / n)]); return o; };
export const STREETS_H = ['Nordwall', 'Ulmengasse', 'Marktstraße', 'Kapitänsallee', 'Zitronenweg', 'Hafenpromenade'], STREETS_V = ['Westtor', 'Töpfergasse', 'Glockenstraße', 'Salzgasse', 'Vulkanstraße', 'Bankplatz', 'Turmstraße', 'Dünenweg', 'Osttor'];
for (let j = 0; j < ZS.length; j++) for (let i = 0; i < XS.length; i++) {
  if (i < XS.length - 1) edge(cityNode(i, j), cityNode(i + 1, j), line(cityNode(i, j), cityNode(i + 1, j)), { hw: RW, city: true, name: STREETS_H[j] });
  if (j < ZS.length - 1) edge(cityNode(i, j), cityNode(i, j + 1), line(cityNode(i, j), cityNode(i, j + 1)), { hw: RW, city: true, name: STREETS_V[i] });
}
function spline(P, step = 6) {
  const o = [], n = P.length;
  for (let i = 0; i < n - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], k = Math.max(1, Math.round(dist2(b[0], b[1], c[0], c[1]) / step));
    for (let q = 0; q < k; q++) { const t = q / k, t2 = t * t, t3 = t2 * t, f = m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3); o.push([f(0), 0, f(1)]); }
  }
  o.push([P[n - 1][0], 0, P[n - 1][1]]); return o;
}
const nNorth = node(0, -640), nWest = node(-606, -90), nEast = node(612, -60), nLight = node(742, -150), nTop = node(-20, -196), nPass = node(24, -500), nBr = node(-535, 160), nB1 = node(-640, 200), nB2 = node(-935, 200), base2 = nodes.length;
for (const z of ZS2) for (const x of XS2) node(x, z, true); export const cityNode2 = (i, j) => base2 + j * XS2.length + i;
for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { if (i < 4) edge(cityNode2(i, j), cityNode2(i + 1, j), line(cityNode2(i, j), cityNode2(i + 1, j)), { hw: RW, city: true, name: ['Klippenweg', 'Spiegelgasse', 'Brisaallee', 'Glasmarkt', 'Strandzeile'][j] }); if (j < 4) edge(cityNode2(i, j), cityNode2(i, j + 1), line(cityNode2(i, j), cityNode2(i, j + 1)), { hw: RW, city: true, name: ['Westkai', 'Reihergasse', 'Turmallee', 'Segelstraße', 'Brückenkopf'][i] }); }
const RURAL = [
  edge(cityNode(0, 3), nBr, spline([[-360, 270], [-410, 268], [-470, 240], [-535, 160]]), { name: 'Küstenstraße West' }), edge(nBr, nWest, spline([[-535, 160], [-590, 40], [-606, -90]]), { name: 'Küstenstraße West' }),
  edge(nBr, nB1, spline([[-535, 160], [-575, 188], [-612, 200], [-640, 200]]), { name: 'Brückenauffahrt' }), edge(nB2, cityNode2(4, 2), spline([[-935, 200], [-960, 200], [-990, 200]]), { name: 'Brückenkopf' }),
  edge(nWest, nNorth, spline([[-606, -90], [-606, -220], [-560, -350], [-470, -470], [-340, -560], [-180, -618], [0, -640]]), { name: 'Klippenstraße' }),
  edge(nNorth, nEast, spline([[0, -640], [170, -622], [330, -560], [470, -450], [560, -310], [608, -180], [612, -60]]), { name: 'Nordküste' }),
  edge(nEast, cityNode(8, 3), spline([[612, -60], [600, 60], [550, 170], [480, 240], [412, 268], [360, 270]]), { name: 'Küstenstraße Ost' }),
  edge(nEast, nLight, spline([[612, -60], [660, -72], [705, -105], [742, -150]]), { hw: 3.6, name: 'Leuchtturmweg' })];
{ // Serpentine um den Vulkan: im Sueden an der Stadt los, einmal herum zum Pass, dann weiter bis zum Kraterrand
  const sp = (a0, a1, r0, r1, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, a = lerp(a0, a1, t), r = lerp(r0, r1, t); o.push([PEAK.x + Math.sin(a) * r, PEAK.z + Math.cos(a) * r]); } return o; };
  const s1 = sp(-.35, -Math.PI, 262, 222, 9); RURAL.push(edge(cityNode(4, 0), nPass, spline([[0, 60], [0, 28], [-30, -2], ...s1.slice(0, -1), [nodes[nPass].x, nodes[nPass].z]]), { hw: 4, name: 'Kraterstraße' }));
  const s2 = sp(-Math.PI - .35, -Math.PI * 2 - .1, 208, 92, 11); RURAL.push(edge(nPass, nTop, spline([[24, -500], ...s2, [nodes[nTop].x, nodes[nTop].z]]), { hw: 4, name: 'Kraterstraße' }));
  RURAL.push(edge(nPass, nNorth, spline([[24, -500], [48, -545], [20, -590], [0, -640]]), { hw: 4, name: 'Nordpass' }));
}
// Isla Sombra: Damm nach Brisa Nova, Ringstrasse, Festungsweg, zweiter Damm zur Hauptinsel
const sS = node(-1170, -330), sW = node(-1368, -540), sN = node(-1180, -694), sE = node(-905, -540), sF = node(-1166, -588);
RURAL.push(edge(cityNode2(2, 0), sS, spline([[-1170, 60], [-1170, 20], [-1178, -70], [-1192, -170], [-1172, -260], [-1170, -330]]), { name: 'Sombradamm' }),
  edge(sS, sW, spline([[-1170, -330], [-1250, -352], [-1325, -420], [-1368, -540]]), { name: 'Mangrovenweg' }), edge(sW, sN, spline([[-1368, -540], [-1350, -620], [-1280, -676], [-1180, -694]]), { name: 'Dschungelring' }),
  edge(sN, sE, spline([[-1180, -694], [-1070, -690], [-960, -636], [-905, -540]]), { name: 'Dschungelring' }), edge(sE, sS, spline([[-905, -540], [-930, -440], [-1000, -370], [-1090, -340], [-1170, -330]]), { name: 'Calle Sombra' }),
  edge(sW, sF, spline([[-1368, -540], [-1318, -560], [-1258, -540], [-1224, -550], [-1213, -573], [-1194, -588], [-1166, -588]]), { hw: 3.6, name: 'Festungsweg' }), edge(sE, nWest, spline([[-905, -540], [-830, -486], [-750, -350], [-668, -200], [-606, -90]]), { name: 'Straße übers Meer' }));
// Firnland: Schneeinsel im Norden mit Bergdorf, Spiegelsee, Piste und Lift
export const FIRN = { x: -40, z: -1135, y: 46, lake: { x: -215, z: -1160, r: 40, y: 43.4 }, tal: { x: 40, z: -1160 }, top: { x: 262, z: -1322, y: 172 } };
export const PISTE = [[262, -1322], [330, -1262], [302, -1180], [215, -1148], [130, -1172], [52, -1150]];
{ const nK = node(-178, -1000), nV = node(-40, -1090), nV2 = node(-40, -1158);
  RURAL.push(edge(nNorth, nK, spline([[0, -640], [16, -720], [26, -800], [4, -880], [-90, -930], [-160, -962], [-178, -1000]]), { name: 'Eisdamm' }), edge(nK, nV, spline([[-178, -1000], [-168, -1046], [-120, -1066], [-70, -1062], [-40, -1090]]), { hw: 4, name: 'Schneepass' }),
    edge(nV, nV2, spline([[-40, -1090], [-40, -1125], [-40, -1158]]), { hw: 4, name: 'Dorfstraße' }), edge(nV2, nK, spline([[-40, -1158], [-72, -1200], [-140, -1232], [-220, -1240], [-292, -1205], [-306, -1135], [-270, -1060], [-215, -1022], [-178, -1000]]), { hw: 3.8, name: 'Seeweg' })); }
/** wie viel Schnee an einem Ort liegt, 0 bis 1 */
export const snowAt = (x, z) => z > -800 || x > 900 ? 0 : smooth(-815, -900, z) * smooth(5, 13, terrainH(x, z));
const pisteN = (() => { const s = spline(PISTE, 8); let c = [0]; for (let i = 1; i < s.length; i++) c.push(c[i - 1] + dist2(s[i][0], s[i][2], s[i - 1][0], s[i - 1][2])); const L = c[c.length - 1]; return s.map((p, i) => { const t = c[i] / L; return [p[0], lerp(FIRN.top.y, FIRN.y + .6, t < .06 ? t * t / .12 : t > .9 ? 1 - (1 - t) ** 2 / .2 * .943 : .03 + (t - .06) / .84 * .8757), p[2], c[i]]; }); })();
export const piste = pisteN;
/** naechster Punkt auf der Piste: Abstand zur Mitte, Hoehe, Strecke */
export function pisteAt(x, z) { let b = 1e9, y = 0, s = 0; for (let i = 0; i < pisteN.length - 1; i++) { const p = pisteN[i], q = pisteN[i + 1], L = (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2, t = clamp(((x - p[0]) * (q[0] - p[0]) + (z - p[2]) * (q[2] - p[2])) / L), d = Math.hypot(x - lerp(p[0], q[0], t), z - lerp(p[2], q[2], t)); if (d < b) { b = d; y = lerp(p[1], q[1], t); s = lerp(p[3], q[3], t); } } return { d: b, y, s }; }
export const STRIP = { x0: -1290, x1: -1010, z: -456, hw: 13, y: 5.4 };
const BRIDGE = edge(nB1, nB2, spline([[-640, 200], [-740, 200], [-840, 200], [-935, 200]]), { name: 'Meerbrücke' }); BRIDGE.bridge = true;
// ---- Rohgelaende
export const FARMS = [[-500, 60], [-478, -40], [-520, -170], [-440, -300], [-300, -470], [-160, -540], [140, -545], [300, -470], [430, -350], [500, -210], [520, -20], [470, 90], [-430, 150], [430, 170], [-260, -20], [240, -20]].map(([x, z], i) => ({ x, z, i, y: 0 }));
export const STERN = { x: -51, z: -196, y: 149 }; // Plateau der Sternwarte am Kraterrand
function raw2(x, z) { const q = Math.hypot((x + 1170) / 285, (z - 185) / 272); if (q > 1.8) return -60; const a = Math.atan2(z - 185, x + 1170), land = 1 - q - (fbm(Math.cos(a) * 2 + 40, Math.sin(a) * 2 + 7, 3) - .5) * .13; return land > 0 ? 7 * (1 - Math.exp(-land * 7)) + (fbm(x * .013, z * .013, 3) - .35) * 26 * smooth(.02, .2, land) * smooth(60, -30, z) : Math.max(land * 60, -60); }
function raw3(x, z) { const q = Math.hypot((x + 1130) / 305, (z + 530) / 232); if (q > 1.8) return -60; const a = Math.atan2(z + 530, x + 1130), land = 1 - q - (fbm(Math.cos(a) * 2.2 + 70, Math.sin(a) * 2.2 + 17, 3) - .5) * .16; if (land < 0) return Math.max(land * 60, -60); const d = Math.hypot(x + 1166, z + 590), c = Math.max(0, 1 - d / 120); return 7 * (1 - Math.exp(-land * 7)) + (fbm(x * .014 + 3, z * .014, 3) - .4) * 20 * smooth(.04, .25, land) + 46 * smooth(0, .72, c) * (.92 + .16 * fbm(x * .03, z * .03, 3)); }
function raw4(x, z) {
  const q = Math.hypot((x - 40) / 480, (z + 1190) / 325); if (q > 1.7) return -60; const a = Math.atan2(z + 1190, x - 40), land = 1 - q - (fbm(Math.cos(a) * 2.4 + 90, Math.sin(a) * 2.4 + 27, 3) - .5) * .17; if (land < 0) return Math.max(land * 60, -60);
  let h = 8 * (1 - Math.exp(-land * 9)) + 30 * smooth(.03, .34, land) + (fbm(x * .011 + 5, z * .011, 4) - .4) * 26 * smooth(.03, .3, land);
  for (const [px, pz, R, H, e] of [[205, -1352, 270, 208, 1.35], [345, -1318, 170, 96, 1.4], [-120, -1385, 190, 104, 1.45], [-300, -1310, 150, 60, 1.5]]) { const d = Math.hypot(x - px, z - pz), c = Math.max(0, 1 - d / R); if (c) { const w = Math.atan2(x - px, z - pz), rg = 1 - Math.abs(noise(w * 3.2 + 20, d * .012) - .5) * 2, r2 = 1 - Math.abs(noise(x * .03, z * .03) - .5) * 2; h += H * Math.pow(c, e) * (.8 + .3 * rg) + 15 * c * smooth(.95, .6, c) * r2; } }
  return h;
}
function firn(x, z, h) { // Dorfplatz, See und Piste einebnen
  h = lerp(FIRN.y, h, smooth(82, 128, Math.hypot(x - FIRN.x, z - FIRN.z))); const L = FIRN.lake, d = Math.hypot(x - L.x, (z - L.z) * 1.12); h = d < L.r ? L.y : lerp(L.y + (d - L.r) * .16, h, smooth(L.r, L.r + 34, d)); const T = FIRN.top; h = lerp(T.y, h, smooth(15, 34, Math.hypot(x - T.x - 4, z - T.z + 5)));
  if (x > 10 && x < 400 && z < -1090) { const p = pisteAt(x, z); if (p.d < 46) h = lerp(p.y + Math.min(p.d, 14) ** 2 * .006, h, smooth(14, 46, p.d)); } return h;
}
function raw(x, z) { return z < -790 && x > -560 ? raw4(x, z) : x < -560 ? Math.max(raw1(x, z), raw2(x, z), raw3(x, z)) : Math.max(raw1(x, z), -60); }
function raw1(x, z) {
  if (Math.hypot(x / 735, (z + 95) / 660) > 1.75) return -60;
  const a = Math.atan2(z + 90, x), wob = (fbm(Math.cos(a) * 2.3 + 9, Math.sin(a) * 2.3 + 4, 3) - .5) * .32; let r = Math.hypot(x / 735, (z + 95) / 660) + wob * .55; r = Math.min(r, Math.hypot(x - 735, z + 150) / 70 * .55 + .42);
  const land = 1 - r; let h = land > 0 ? 9 * (1 - Math.exp(-land * 9)) + (fbm(x * .008, z * .008, 4) - .32) * 34 * smooth(0, .32, land) : land * 70;
  h -= 1.2 * smooth(.05, -.02, land);
  const d = Math.hypot(x - PEAK.x, z - PEAK.z), c = Math.max(0, 1 - d / 335); h += 205 * Math.pow(c, 1.55) * (.93 + .14 * fbm(x * .012, z * .012, 3)); h += 12 * c * Math.abs(noise(Math.atan2(x, z + 270) * 9, d * .01) - .5) * 2;
  if (d < 74) h = lerp(h, 108 + d * .1, smooth(74, 40, d)) + smooth(82, 66, d) * smooth(50, 66, d) * 6;
  return h;
}
export const H = new Float32Array(N * N), roadMask = new Float32Array(N * N).fill(99);
const at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
export function terrainH(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, N - 1.001), fz = clamp((z + HALF) / CELL, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
  const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export const inCity = (x, z, m = 0) => !!townAt(x, z, m);
export function build() {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF; let h = raw(x, z); if (z < -800 && h > 0 && x > -560) h = firn(x, z, h);
    // Stadtplateau
    const dx = Math.max(-385 - x, 0, x - 385), dz = Math.max(36 - z, 0, z - 420), d = Math.hypot(dx, dz); h = lerp(CITY_Y, h, smooth(0, 90, d)); if (x < -800) h = lerp(CITY_Y, h, smooth(0, 60, Math.hypot(Math.max(-1375 - x, 0, x + 965), Math.max(36 - z, 0, z - 364))));
    const hOld = h; if (z > 400 && x > -800) { // Suedkueste: Kai im Westen, Strand im Osten
      const w = smooth(QUAY.x1 - 2, QUAY.x1 + 4, x), quay = z <= QUAY.z ? CITY_Y : -9, beach = CITY_Y - .1 - Math.max(0, z - 432) * .062 - Math.max(0, z - 480) * .05; let s = lerp(quay, Math.max(beach, -16), w);
      const e = Math.max(Math.abs(x) - 400, 0); s = lerp(s, x < 0 ? (z > 470 ? -9 : h) : beach, smooth(0, 40, e)); h = Math.abs(x) < 640 ? lerp(s, Math.min(h, s), smooth(420, 640, Math.abs(x))) : Math.min(h, -3);
      h = lerp(h, hOld, smooth(400, 420, Math.abs(x)) * (1 - smooth(400, 470, z)));
    }
    for (const f of FARMS) { const q = Math.hypot(x - f.x, z - f.z); if (q < 46) { if (!f.y) f.y = Math.max(4.5, raw(f.x, f.z)); h = lerp(f.y, h, smooth(20, 46, q)); } }
    { const q = Math.hypot(Math.max(STRIP.x0 - 12 - x, 0, x - STRIP.x1 - 12), Math.max(STRIP.z - 51 - z, 0, z - STRIP.z - 20)); if (q < 45) h = lerp(STRIP.y, h, smooth(0, 45, q)); }
    { const q = Math.hypot(x - STERN.x, z - STERN.z); if (q < 28) h = lerp(STERN.y, h, smooth(12.5, 28, q)); }
    H[j * N + i] = h;
  }
  // Strassenprofile glaetten und ins Gelaende schneiden
  for (const e of RURAL) {
    const p = e.pts, n = p.length; let y = p.map(q => Math.max(terrainH(q[0], q[2]), 4.2)); y[0] = nodes[e.a].fix ?? (nodes[e.a].city ? CITY_Y : y[0]); y[n - 1] = nodes[e.b].fix ?? (nodes[e.b].city ? CITY_Y : y[n - 1]); const a = y[0], b = y[n - 1], fest = p.map(q => inCity(q[0], q[2], 6)); fest.forEach((f, i) => { if (f) y[i] = CITY_Y; }); for (const [v, h] of [[e.a, a], [e.b, b]]) if (!nodes[v].city && nodes[v].e.length === 1) p.forEach((q, i) => { if (Math.hypot(q[0] - nodes[v].x, q[2] - nodes[v].z) < e.hw * 1.95 + 1) { fest[i] = true; y[i] = h; } }); /* Wendeplatz eben */ /* in der Stadt eben, erst dahinter steigt die Strasse */
    for (let k = 0; k < 500; k++) { const q = y.slice(); for (let i = 1; i < n - 1; i++) if (!fest[i]) q[i] = y[i] * .2 + (y[i - 1] + y[i + 1]) * .4; y = q; y[0] = a; y[n - 1] = b; }
    if (!nodes[e.a].city) nodes[e.a].fix = nodes[e.a].y = a; if (!nodes[e.b].city) nodes[e.b].fix = nodes[e.b].y = b; p.forEach((q, i) => q[1] = y[i]);
  }
  { const e = BRIDGE; BR.yb = nodes[nB1].y; BR.ya = nodes[nB2].y; for (const p of e.pts) p[1] = bridgeY(p[0]); }
  const best = new Float32Array(N * N).fill(99), by = new Float32Array(N * N), sw = new Float32Array(N * N), sy = new Float32Array(N * N), eb = new Float32Array(N * N).fill(99), ey = new Float32Array(N * N);
  const mische = () => { /* wo sich Strassen treffen, gehen ihre Hoehen weich ineinander ueber */ for (let i = 0; i < N * N; i++) if (eb[i] < 90) { const w = Math.exp(-Math.max(eb[i], -4) * .6); sw[i] += w; sy[i] += w * ey[i]; eb[i] = 99; } };
  for (const e of RURAL) { for (let k = 0; k < e.pts.length - 1; k++) {
    const p = e.pts[k], q = e.pts[k + 1], R = 26, i0 = Math.floor((Math.min(p[0], q[0]) - R + HALF) / CELL), i1 = Math.ceil((Math.max(p[0], q[0]) + R + HALF) / CELL), j0 = Math.floor((Math.min(p[2], q[2]) - R + HALF) / CELL), j1 = Math.ceil((Math.max(p[2], q[2]) + R + HALF) / CELL), L = (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2;
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF, t = clamp(((x - p[0]) * (q[0] - p[0]) + (z - p[2]) * (q[2] - p[2])) / L), d = Math.hypot(x - lerp(p[0], q[0], t), z - lerp(p[2], q[2], t)) - e.hw, id = j * N + i;
      if (d < best[id]) best[id] = d; if (d < eb[id]) { eb[id] = d; ey[id] = lerp(p[1], q[1], t); }
    }
  } /* Wendeplatz am Strassenende gehoert zur Fahrbahn */ for (const [v, p] of [[e.a, e.pts[0]], [e.b, e.pts[e.pts.length - 1]]]) if (!nodes[v].city && nodes[v].e.length === 1) { const R = e.hw * 1.95, w = R + 26, i0 = Math.floor((p[0] - w + HALF) / CELL), j0 = Math.floor((p[2] - w + HALF) / CELL), n = Math.ceil(2 * w / CELL); for (let j = Math.max(0, j0); j <= Math.min(N - 1, j0 + n); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i0 + n); i++) { const d = Math.hypot(i * CELL - HALF - p[0], j * CELL - HALF - p[2]) - R, id = j * N + i; if (d < best[id]) best[id] = d; if (d < eb[id]) { eb[id] = d; ey[id] = p[1]; } } } mische(); }
  for (let i = 0; i < N * N; i++) if (sw[i]) by[i] = sy[i] / sw[i];
  for (let i = 0; i < N * N; i++) { roadMask[i] = Math.max(0, best[i]); if (best[i] < 21 && !inCity((i % N) * CELL - HALF, Math.floor(i / N) * CELL - HALF, -2)) H[i] = lerp(by[i], H[i], smooth(3.5, 21, best[i])); }
  for (const e of RURAL) for (const p of e.pts) if (!inCity(p[0], p[2])) p[1] = terrainH(p[0], p[2]);
  for (let i = Math.floor((BR.x0 + HALF) / CELL); i <= Math.ceil((BR.x1 + HALF) / CELL); i++) for (let j = Math.floor((BR.z - 5 + HALF) / CELL); j <= Math.ceil((BR.z + 5 + HALF) / CELL); j++) roadMask[j * N + i] = 0;
  for (let i = Math.floor((STRIP.x0 + HALF) / CELL); i <= Math.ceil((STRIP.x1 + HALF) / CELL); i++) for (let j = Math.floor((STRIP.z - STRIP.hw + HALF) / CELL); j <= Math.ceil((STRIP.z + STRIP.hw + HALF) / CELL); j++) roadMask[j * N + i] = 0;
  for (let x = -1194; x <= -1170; x += 2) for (let z = STRIP.z - 48; z <= STRIP.z - 32; z += 2) roadMask[Math.round((z + HALF) / CELL) * N + Math.round((x + HALF) / CELL)] = 0; // Hangarboden: kein Gras
  for (const f of FARMS) f.y = terrainH(f.x, f.z);
  for (const e of edges) { e.cum = [0]; for (let i = 1; i < e.pts.length; i++) e.cum.push(e.cum[i - 1] + dist2(e.pts[i][0], e.pts[i][2], e.pts[i - 1][0], e.pts[i - 1][2])); e.len = e.cum[e.cum.length - 1]; }
  makeLanes();
}
/** Flaechen ohne Gras (Pflaster, Haeuser) je 8-m-Feld */
export const kahl = new Map(), istKahl = (x, z, r = 0) => !!kahl.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8))?.some(l => x > l[0] - r && x < l[2] + r && z > l[1] - r && z < l[3] + r);
export function addKahl(x0, z0, x1, z1) { for (let i = Math.floor(x0 / 8); i <= x1 / 8; i++) for (let j = Math.floor(z0 / 8); j <= z1 / 8; j++) { const k = i * 4096 + j; (kahl.get(k) || kahl.set(k, []).get(k)).push([x0, z0, x1, z1]); } }
/** Flugplatz auf Isla Fortaleza: Piste von Nord nach Sued, Vorfeld im Westen */ export const PISTE2 = { x: 1420, z0: -1378, z1: -1162, hw: 12, y: 4.4, vor: [1366, -1320, 1408, -1224] };
/** Flugplatz auf Isla Dorada: Vorfeld im Westen der Piste */ export const PISTE3 = { x: 1450, z0: 522, z1: 738, hw: 12, y: 4.4, vor: [1400, 586, 1438, 677] };
/** Flughafeninsel westlich von Isla Fortaleza: Piste von Nord nach Sued, Vorfeld im Osten */ export const PISTE4 = { x: 652, z0: -1415, z1: -1055, hw: 14, y: 4.4, vor: [682, -1329, 772, -1139] };
/** Abstand zur Mitte der befahrbaren Welt: ein grosser Kreis um die Hauptinseln und ein zweiter um Isla Dorada, damit auch dort noch offenes Meer ist */ export const weit = (x, z) => Math.min(Math.hypot(x + 350, z), Math.hypot(x - 1080, z - 600) + 1050, Math.hypot(x - 1150, z + 1130) + 1000 /* Isla Fortaleza */);
export const roadDist = (x, z) => { const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? 99 : roadMask[j * N + i]; };
// ---- begehbare Flaechen ueber dem Gelaende (Stege, Bordstein)
/** gewoelbte Strassenbruecken: hw halbe Breite, an(z) liefert [Mitte x, Hoehe]; mit quer: an(x) liefert [Mitte z, Hoehe] */ export const bruecken = [];
export const decks = []; export const addDeck = (x0, z0, x1, z1, y) => decks.push({ x0, z0, x1, z1, y });
export function cityBlock(x, z) { // Block-Rechteck inkl. Gehweg oder null
  if (z < 0) return null; const { XS, ZS } = x < -800 ? TOWNS[1] : TOWNS[0];
  for (let i = 0; i < XS.length - 1; i++) if (x > XS[i] + RW && x < XS[i + 1] - RW) for (let j = 0; j < ZS.length - 1; j++) if (z > ZS[j] + RW && z < ZS[j + 1] - RW) return { i, j }; return null;
}
// ---- Felsen: echte Form als Hindernis und als begehbarer Boden
const RK = new Map(), NA = 32, NY = 12, NG = 30; let RS = null;
export function setRocks(L, pos, ix) {
  let x0 = 9, y0 = 9, z0 = 9, x1 = -9, y1 = -9, z1 = -9; for (let i = 0; i < pos.length; i += 3) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); z0 = Math.min(z0, pos[i + 2]); z1 = Math.max(z1, pos[i + 2]); }
  const R = new Float32Array(NA * NY), top = new Float32Array(NG * NG).fill(-99), hy = (y1 - y0) / NY, gx = (x1 - x0) / NG, gz = (z1 - z0) / NG;
  for (let i = 0; i < pos.length; i += 3) { const a = Math.floor((Math.atan2(pos[i], pos[i + 2]) / 6.28319 + 1) * NA) % NA, j = Math.min(NY - 1, Math.floor((pos[i + 1] - y0) / hy)), l = Math.hypot(pos[i], pos[i + 2]); if (l > R[a * NY + j]) R[a * NY + j] = l; }
  for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ax = pos[a], az = pos[a + 2], bx = pos[b], bz = pos[b + 2], cx = pos[c], cz = pos[c + 2], D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-9) continue; for (let i = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / gx)); i <= Math.min(NG - 1, Math.floor((Math.max(ax, bx, cx) - x0) / gx)); i++) for (let j = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / gz)); j <= Math.min(NG - 1, Math.floor((Math.max(az, bz, cz) - z0) / gz)); j++) { const px = x0 + (i + .5) * gx, pz = z0 + (j + .5) * gz, u = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / D, v = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / D; if (u < -.01 || v < -.01 || u + v > 1.01) continue; const y = u * pos[a + 1] + v * pos[b + 1] + (1 - u - v) * pos[c + 1]; if (y > top[i * NG + j]) top[i * NG + j] = y; } }
  RS = { R, top, x0, y0, y1, z0, hy, gx, gz, rad: Math.hypot(Math.max(x1, -x0), Math.max(z1, -z0)) }; RK.clear();
  for (const p of L) { const q = { p, c: Math.cos(p.r), s: Math.sin(p.r), rad: RS.rad * p.s }; for (let i = Math.floor((p.x - q.rad - 1) / 12); i <= Math.floor((p.x + q.rad + 1) / 12); i++) for (let j = Math.floor((p.z - q.rad - 1) / 12); j <= Math.floor((p.z + q.rad + 1) / 12); j++) { const k = i * 4096 + j; (RK.get(k) || RK.set(k, []).get(k)).push(q); } }
}
const rocksAt = (x, z) => RK.get(Math.floor(x / 12) * 4096 + Math.floor(z / 12));
function topOf(q, x, z) { const p = q.p, dx = (x - p.x) / p.s, dz = (z - p.z) / p.s, fx = (dx * q.c - dz * q.s - RS.x0) / RS.gx - .5, fz = (dx * q.s + dz * q.c - RS.z0) / RS.gz - .5, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= NG - 1 || j >= NG - 1) return -99; const T = RS.top, a = T[i * NG + j], b = T[(i + 1) * NG + j], c = T[i * NG + j + 1], d = T[(i + 1) * NG + j + 1], m = Math.max(a, b, c, d); if (m < -90) return -99; const u = fx - i, v = fz - j, n = k => k < -90 ? RS.y0 : k; return p.y + p.s * ((n(a) * (1 - u) + n(b) * u) * (1 - v) + (n(c) * (1 - u) + n(d) * u) * v); }
/** Oberkante des hoechsten Felsens an dieser Stelle, der von y aus erreichbar ist */
export function rockH(x, z, y = 1e9) { const L = rocksAt(x, z); let h = -99; if (L) for (const q of L) { if (q.p.off) continue; const t = topOf(q, x, z); if (t > h && t <= y) h = t; } return h; }
/** Boden fuer Figuren: Gelaende, Stege und begehbare Felsen */
export function walkH(x, z, y) { return Math.max(groundH(x, z, y), rockH(x, z, y)); }
/** Boden fuer den Spieler: dazu Mauern, Baenke, Kisten, Container und alles andere, dessen Oberkante er erreicht */
const sT = []; export const steigbar = b => !b.rad && !b.occ && !b.thin && (b.c ? b.r > .26 : Math.min(b.x1 - b.x0, b.z1 - b.z0) > .14);
export function standH(x, z, y) { let h = walkH(x, z, y); near(x, z, .3, sT); for (const b of sT) if (b.y1 > h && b.y1 <= y && steigbar(b) && (b.c ? (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + .12) ** 2 : x > b.x0 - .14 && x < b.x1 + .14 && z > b.z0 - .14 && z < b.z1 + .14)) h = b.y1; return h; }
function pushRocks(p, r, y0, y1, step) {
  const L = rocksAt(p.x, p.z); let hit = null; if (L) for (const q of L) { const o = q.p; if (o.off) continue; let dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz); if (l > q.rad + r || y1 < o.y + RS.y0 * o.s || y0 + step > o.y + RS.y1 * o.s) continue; if (l < .01) { dx = .01; l = .01; }
    const lx = dx * q.c - dz * q.s, lz = dx * q.s + dz * q.c, fa = (Math.atan2(lx, lz) / 6.28319 + 1) * NA - .5, a0 = Math.floor(fa) % NA, a1 = (a0 + 1) % NA, w = fa - Math.floor(fa); let R = 0; for (let j = Math.max(0, Math.floor(((y0 + step - o.y) / o.s - RS.y0) / RS.hy)); j < NY && o.y + o.s * (RS.y0 + j * RS.hy) < y1; j++) R = Math.max(R, RS.R[a0 * NY + j] * (1 - w) + RS.R[a1 * NY + j] * w); if (!R) continue; const d = R * o.s + r * .8 - l; if (d <= 0) continue; dx /= l; dz /= l; p.x += dx * d; p.z += dz * d; if (!hit || d > hit.d) hit = { nx: dx, nz: dz, d, b: { fels: 1, x: o.x, z: o.z } }; }
  return hit;
}
export function pushOutRock(p, r, y0, y1) { for (let i = 0; i < 6; i++) if (!pushRocks(p, r, y0, y1, .6)) return; }
export const INNEN = { y: 0 };                                        // Boden des Innenraums, in dem der Spieler gerade ist (raum.js)
/** Oberkante des hoechsten Kastens unter y, sonst -1e9 */
const dT = [];
export function dachH(x, z, y) { let h = -1e9; near(x, z, .1, dT); for (const b of dT) if (!b.c && !b.rad && b.y1 > h && b.y1 < y + 1.2 && b.y1 > 6 && b.x1 - b.x0 > 2.5 && b.z1 - b.z0 > 2.5 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = b.y1; return h; }
/** Schwimmbecken: Mitte, Drehung in Vierteln, Boden mit vier Stufen am Einstieg und Gefaelle zum tiefen Ende (gleiche Masse wie tools/make_pool.py) */
export const BECKEN = { pool: { W: 3.2, L: 6.4, st: .38, a: 1.2, b: 1.65, R: 1.8 }, poolk: { W: 1.6, L: 3.2, st: .3, a: 1.15, b: 1.35, R: .9 }, poolh: { W: 2.79, L: 3.29, st: .3, a: 1.25, b: 1.5, R: .41 } }, pools = [], pGit = new Map();
export function beckenDaten(typ, x, z, rot, y) { const T = BECKEN[typ], c = Math.round(Math.cos(rot)), s = Math.round(Math.sin(rot)), hx = c ? T.L : T.W, hz = c ? T.W : T.L; return { typ, T, x, z, y, rot, c, s, w: y - .08, hx, hz, loch: [x - hx - .1, z - hz - .1, x + hx + .1, z + hz + .1] }; }
export function addPool(typ, x, z, rot, y) { const p = beckenDaten(typ, x, z, rot, y), { T, hx, hz } = p; pools.push(p); for (let i = Math.floor((x - hx - T.R) / 16); i <= (x + hx + T.R) / 16; i++) for (let j = Math.floor((z - hz - T.R) / 16); j <= (z + hz + T.R) / 16; j++) { const k = i * 4096 + j; (pGit.get(k) || pGit.set(k, []).get(k)).push(p); } addKahl(x - hx - T.R, z - hz - T.R, x + hx + T.R, z + hz + T.R); addBox(x - hx - .3, z - hz - .3, x + hx + .3, z + hz + .3, y - .5, y + .56, { rad: 1, thin: 1 }); return p; }
/** Becken an dieser Stelle (nur die Wasserflaeche), r > 0: mit so viel Rand */
export function poolAt(x, z, y = 1e9, r = 0) { if (INNEN.y) { const p = INNEN.pool; return p && Math.abs(x - p.x) < p.hx + r && Math.abs(z - p.z) < p.hz + r && (y > 1e6 || y < p.y + 3.6) ? p : null; } const g = pGit.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (g) for (const p of g) if (Math.abs(x - p.x) < p.hx + r && Math.abs(z - p.z) < p.hz + r && (y > 1e6 || y > p.y - 4 && y < p.y + 40)) return p; return null; }
/** Hoehe des Beckenbodens */
export function beckenH(p, x, z) { const T = p.T, u = (x - p.x) * p.c - (z - p.z) * p.s + T.L, k = Math.floor(u / T.st); return p.y + (k < 4 ? -.05 - .25 * (Math.max(k, 0) + 1) : -T.a - (T.b - T.a) * (u - 4 * T.st) / (2 * T.L - 4 * T.st)); }
/** grosse Schiffe mit begehbarem Deck, gefuellt von js/schiffe.js */
export const schiffe = [], deckVon = { f: null };
export function groundH(x, z, y = 1e9) {
  if ((schiffe.length || deckVon.n) && y > -1 && y < 1e6) { const h = deckVon.f(x, z, y); if (h > -90) return h; }
  if (INNEN.y && y > INNEN.y - 3 && y < 1e6) { let h = INNEN.y; { const p = INNEN.pool && y > INNEN.y + .3 - 3 && poolAt(x, z, y, INNEN.pool.T.R); /* Becken und sein Marmorrand */ if (p) { if (Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz) return beckenH(p, x, z); if (y > p.y - .2) h = p.y; } } if (INNEN.et) for (const e of INNEN.et) if (x > e[0] && x < e[2] && z > e[1] && z < e[3]) { const q = e[5] === null ? e[4] : e[4] + (e[5] - e[4]) * (e[6] === 'x' ? (x - e[0]) / (e[2] - e[0]) : (z - e[1]) / (e[3] - e[1])); if (q > h && q < y + .15) h = q; } return h; } // Stockwerke und Treppen
  { const p = pGit.size && poolAt(x, z, y, 1.8); if (p) { if (Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz) return beckenH(p, x, z); if (Math.abs(x - p.x) < p.hx + p.T.R && Math.abs(z - p.z) < p.hz + p.T.R) return p.y + .055; } }
  for (const d of decks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && y > d.y - 1.2) { if (d.rampe) { const r = d.rampe, h = r.y + ((x - r.x) * r.s + (z - r.z) * r.k) / 9 * 2.5; if (y > h - .75) return h; continue; } return y > d.y + 4 && y < 1e6 ? Math.max(d.y, dachH(x, z, y)) : d.y; } // Stuntrampen steigen auf 9 m um 2,5 m
  for (const b of bruecken) if (z > b.z0 && z < b.z1 && x > b.x0 && x < b.x1) { const [m, h] = b.an(b.quer ? x : z); if (Math.abs((b.quer ? z : x) - m) < b.hw + .4 && y > h - 1.6) return h + .02; }
  if (onBridge(x, z)) { const b = bridgeY(x); if (y > b - 1.6) return b + .02; }
  if (y > 9 && y < 1e6) { const b = dachH(x, z, y); if (b > -1e8) return b; }
  { const t = townAt(x, z); if (t) return CITY_Y + (cityBlock(x, z) || z > t.z1 - 8 || z < t.z0 + 8 || x < t.x0 + 8 || x > t.x1 - 8 ? .14 : 0); }
  if (z >= 424 && z <= QUAY.z && x > -385 && x < QUAY.x1) return CITY_Y + .14;
  if (x < -41 && x > -61 && z < -186 && z > -206 && Math.hypot(x - STERN.x, z - STERN.z) < 9.05) return STERN.y + .24; // Terrasse der Sternwarte
  return terrainH(x, z);
}
// ---- Fahrspuren (Rechtsverkehr)
export const lanes = [];
function makeLanes() {
  for (const e of edges) for (const dir of [1, -1]) {
    let P = dir > 0 ? e.pts : e.pts.slice().reverse(); const from = dir > 0 ? e.a : e.b, to = dir > 0 ? e.b : e.a, off = e.city ? 2 : e.hw * .5, o = [], trimA = nodes[from].city ? 10.5 : 5, trimB = nodes[to].city ? 11.5 : 5; let s = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = dist2(a[0], a[2], b[0], b[2]) || 1, fx = (b[0] - a[0]) / l, fz = (b[2] - a[2]) / l; if (i) s += dist2(P[i][0], P[i][2], P[i - 1][0], P[i - 1][2]);
      if (s >= trimA && s <= e.len - trimB) o.push([P[i][0] - fz * off, P[i][1], P[i][2] + fx * off]);
    }
    if (e.city) { const f = P[0], g = P[P.length - 1], fx = (g[0] - f[0]) / e.len, fz = (g[2] - f[2]) / e.len; o.unshift([f[0] + fx * trimA - fz * off, CITY_Y, f[2] + fz * trimA + fx * off]); o.push([g[0] - fx * trimB - fz * off, CITY_Y, g[2] - fz * trimB + fx * off]); }
    const l = { id: lanes.length, e, from, to, pts: o, cum: [0], next: [], ns: Math.abs(o[o.length - 1][2] - o[0][2]) > Math.abs(o[o.length - 1][0] - o[0][0]), speed: e.city ? 11.5 : 16 }; for (let i = 1; i < o.length; i++) l.cum.push(l.cum[i - 1] + dist2(o[i][0], o[i][2], o[i - 1][0], o[i - 1][2])); l.len = l.cum[l.cum.length - 1]; lanes.push(l);
  }
  for (const l of lanes) { l.next = lanes.filter(m => m.from === l.to && m.e !== l.e); if (!l.next.length) l.next = lanes.filter(m => m.from === l.to); }
}
export function laneAt(l, s, out) { const c = l.cum; let i = Math.min(l.hint | 0, c.length - 2); while (i < c.length - 2 && c[i + 1] < s) i++; while (i > 0 && c[i] > s) i--; const t = clamp((s - c[i]) / (c[i + 1] - c[i] || 1)), a = l.pts[i], b = l.pts[i + 1]; out.x = lerp(a[0], b[0], t); out.y = lerp(a[1], b[1], t); out.z = lerp(a[2], b[2], t); out.yaw = Math.atan2(b[0] - a[0], b[2] - a[2]); return out; }
// Ampel: 0 rot 1 gelb 2 gruen
export const signal = { t: 0 }; export function lightState(nd, ns) { const T = 26, t = (signal.t + (nd * 7.3) % 5) % T, k = ns ? t : (t + T / 2) % T; return k < 10 ? 2 : k < 11.6 ? 1 : 0; }
// ---- Navigation
export function nearestEdge(x, z, onlyRural) { let bd = 1e9, r = null; for (const e of edges) { if (onlyRural && e.city) continue; for (let i = 0; i < e.pts.length - 1; i++) { const p = e.pts[i], q = e.pts[i + 1], L = (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2 || 1, t = clamp(((x - p[0]) * (q[0] - p[0]) + (z - p[2]) * (q[2] - p[2])) / L), d = dist2(x, z, lerp(p[0], q[0], t), lerp(p[2], q[2], t)); if (d < bd) { bd = d; r = { e, i, t, d, x: lerp(p[0], q[0], t), z: lerp(p[2], q[2], t), y: lerp(p[1], q[1], t), s: e.cum[i] + t * (e.cum[i + 1] - e.cum[i]) }; } } } return r; }
const GAPS = [-333, -274, -125, 45], onQuay = (x, z) => z > 419 && z < 472 && x < 66 && x > -400, gap = (x, o) => GAPS.reduce((b, g) => Math.abs(g - x) + Math.abs(g - o) * .4 < Math.abs(b - x) + Math.abs(b - o) * .4 ? g : b);
export function route(x0, z0, x1, z1) { // Kai: durch die Luecken zwischen den Hallen
  const a = onQuay(x0, z0), b = onQuay(x1, z1); if (a && b) return [[x0, z0], [x0 + Math.sign(x1 - x0) * 8, 451], [x1, 451], [x1, z1]]; const ga = a && gap(x0, x1), gb = b && gap(x1, x0); const r = route0(a ? ga : x0, a ? 412 : z0, b ? gb : x1, b ? 412 : z1) || []; return [...(a ? [[x0, z0], [ga, 449], [ga, 430]] : []), ...r, ...(b ? [[gb, 430], [gb, 449], [x1, z1]] : [])];
}
function route0(x0, z0, x1, z1) { // Dijkstra auf Knoten; liefert Punktliste
  const A = nearestEdge(x0, z0), B = nearestEdge(x1, z1); if (!A || !B) return null; const out = [[A.x, A.z]]; const seg = (e, s0, s1) => { const o = []; if (s0 <= s1) { for (let i = 0; i < e.pts.length; i++) if (e.cum[i] > s0 && e.cum[i] < s1) o.push([e.pts[i][0], e.pts[i][2]]); } else for (let i = e.pts.length - 1; i >= 0; i--) if (e.cum[i] < s0 && e.cum[i] > s1) o.push([e.pts[i][0], e.pts[i][2]]); return o; };
  if (A.e === B.e) { out.push(...seg(A.e, A.s, B.s), [B.x, B.z], [x1, z1]); return out; }
  const D = new Float64Array(nodes.length).fill(1e9), prev = [], done = []; D[A.e.a] = A.s; D[A.e.b] = A.e.len - A.s;
  for (;;) { let u = -1; for (let i = 0; i < nodes.length; i++) if (!done[i] && D[i] < 1e9 && (u < 0 || D[i] < D[u])) u = i; if (u < 0) break; done[u] = 1; for (const e of nodes[u].e) { const v = e.a === u ? e.b : e.a; if (D[u] + e.len < D[v]) { D[v] = D[u] + e.len; prev[v] = { u, e }; } } }
  const viaA = D[B.e.a] + B.s < D[B.e.b] + B.e.len - B.s; let v = viaA ? B.e.a : B.e.b; const tail = [...seg(B.e, viaA ? 0 : B.e.len, B.s), [B.x, B.z], [x1, z1]]; const chain = []; let first = v;
  while (prev[v]) { chain.unshift(prev[v]); v = prev[v].u; first = v; } out.push(...seg(A.e, A.s, first === A.e.a ? 0 : A.e.len));
  let cur = first; out.push([nodes[cur].x, nodes[cur].z]); for (const c of chain) { const f = c.e.a === cur; out.push(...seg(c.e, f ? 0 : c.e.len, f ? c.e.len : 0)); cur = f ? c.e.b : c.e.a; out.push([nodes[cur].x, nodes[cur].z]); } out.push(...tail); return out;
}
// ---- Hindernisse im Raster
const GC = 16, grid = new Map(); const gk = (i, j) => i * 4096 + j; export const boxes = [];
export function addBox(x0, z0, x1, z1, y0, y1, o = {}) { const b = { x0, z0, x1, z1, y0, y1, nq: 0, ...o }; boxes.push(b); for (let i = Math.floor(x0 / GC); i <= Math.floor(x1 / GC); i++) for (let j = Math.floor(z0 / GC); j <= Math.floor(z1 / GC); j++) { const k = gk(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(b); } return b; }
export function boxWeg(K) { for (const b of K) { const i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1); for (let i = Math.floor(b.x0 / GC); i <= Math.floor(b.x1 / GC); i++) for (let j = Math.floor(b.z0 / GC); j <= Math.floor(b.z1 / GC); j++) { const g = grid.get(gk(i, j)), n = g ? g.indexOf(b) : -1; if (n >= 0) g.splice(n, 1); } } }
export const addPost = (x, z, r, y, h, o) => addBox(x - r, z - r, x + r, z + r, y, y + h, { c: 1, x, z, r, ...o });
let nq = 0; /** nq: Nummer der Abfrage, damit kein Kasten doppelt kommt */
export function near(x, z, r, out) { out.length = 0; const q = ++nq; for (let i = Math.floor((x - r) / GC); i <= Math.floor((x + r) / GC); i++) for (let j = Math.floor((z - r) / GC); j <= Math.floor((z + r) / GC); j++) { const g = grid.get(gk(i, j)); if (g) for (const b of g) if (b.nq !== q && !b.off) { b.nq = q; out.push(b); } } return out; }
const tmp = [];
/** schiebt Kreis aus Hindernissen; liefert Normale des staerksten Kontakts oder null */
export function pushOut(p, r, y0, y1, step = .6) {
  near(p.x, p.z, r, tmp); let hit = null;
  for (const b of tmp) { if (y1 < b.y0 || y0 > b.y1 - .25 || b.rad && step !== .2) continue; /* rad: haelt nur Fahrzeuge auf */ let nx, nz, d;
    if (b.c) { nx = p.x - b.x; nz = p.z - b.z; const l = Math.hypot(nx, nz) || .001; d = r + b.r - l; if (d <= 0) continue; nx /= l; nz /= l; }
    else { const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1); nx = p.x - cx; nz = p.z - cz; const l = Math.hypot(nx, nz); if (l > 0) { d = r - l; if (d <= 0) continue; nx /= l; nz /= l; } else { const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...e), k = e.indexOf(m); d = m + r; nx = k === 0 ? -1 : k === 1 ? 1 : 0; nz = k === 2 ? -1 : k === 3 ? 1 : 0; } }
    p.x += nx * d; p.z += nz * d; if (!hit || d > hit.d) hit = { nx, nz, d, b };
  } const f = pushRocks(p, r, y0, y1, step); return f && (!hit || f.d > hit.d) ? f : hit;
}
/** Strahl gegen Kaesten; liefert Entfernung (max wenn frei) */
export function ray(ox, oy, oz, dx, dy, dz, max) {
  let t = max; const seen = new Set(), n = Math.ceil(max / 8);
  for (let k = 0; k <= n; k++) { const s = Math.min(max, k * 8), g = grid.get(gk(Math.floor((ox + dx * s) / GC), Math.floor((oz + dz * s) / GC))); if (!g) continue;
    for (const b of g) { if (b.off || b.thin || seen.has(b)) continue; seen.add(b); let a = 0, c = t; const ax = (o, d, l, h) => { if (Math.abs(d) < 1e-6) { if (o < l || o > h) c = -1; } else { let p = (l - o) / d, q = (h - o) / d; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); c = Math.min(c, q); } }; ax(ox, dx, b.x0, b.x1); ax(oy, dy, b.y0, b.y1); ax(oz, dz, b.z0, b.z1); if (a <= c && a > 0 && a < t) t = a; } }
  { const done = new Set(); for (let k = 0; k <= t; k += 6) { const L = rocksAt(ox + dx * k, oz + dz * k); if (L) for (const q of L) { if (done.has(q) || q.p.off) continue; done.add(q); const p = q.p, m = (p.x - ox) * dx + (p.y + .5 * p.s - oy) * dy + (p.z - oz) * dz, R = q.rad; for (let s = Math.max(.1, m - R); s < Math.min(t, m + R); s += .3) { const y = oy + dy * s; if (y < topOf(q, ox + dx * s, oz + dz * s) && y > p.y + RS.y0 * p.s) { t = Math.max(.1, s - .2); break; } } } } }
  for (let s = 2; s < t; s += 2) if (oy + dy * s < terrainH(ox + dx * s, oz + dz * s)) return Math.max(.1, s - 1.5);
  return t;
}
