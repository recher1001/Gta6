// Oktoberfest am Ostrand von Port Safran, direkt am Meer: Tor, zwei begehbare Festzelte mit Kapelle, Riesenrad und Kettenkarussell zum Mitfahren, Buden, Hau den Lukas, Biergarten.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { A } from './assets.js';
import { I } from './input.js';
import { clamp, dist2, lerp, rng, smooth } from './util.js';
const TAU = Math.PI * 2, F = [386, 318, 474, 402], Y = 3.4, RAND = 10;
export const FEST = { x: 430, z: 365, y: Y, zelte: [[412, 337], [440, 337]], rad: [465, 365], kk: [446, 388], lukas: [424, 379] };
const NAB = 18.2, RAD = 15.2, NG = 16, KH = 6.1, L = 5.2, SITZE = [...Array(14)].map((_, i) => [4.75, i / 14 * TAU]).concat([...Array(8)].map((_, i) => [3.2, (i + .5) / 8 * TAU]));
/** Platz ebnen, bevor Baeume und Haeuser stehen: innen eben, am Rand weich ins alte Gelaende */
export function festplatz() {
  const { H, N, HALF, CELL } = M, J = v => Math.round((v + HALF) / CELL);
  for (let j = J(F[1] - RAND - 4); j <= J(F[3] + RAND + 4); j++) for (let i = J(376); i <= J(F[2] + RAND + 4); i++) { const x = i * CELL - HALF, z = j * CELL - HALF, d = Math.hypot(Math.max(F[0] - x, 0, x - F[2]), Math.max(F[1] - z, 0, z - F[3])); H[j * N + i] = lerp(Y, H[j * N + i], smooth(0, RAND, d)); }
}
export function oktoberfest({ put, props, GB, lampsAt }) {
  const r = rng(1810), nb = [], T = M.terrainH, P2 = Math.PI / 2, licht = (x, y, z) => lampsAt.push([x, y, z, 0, 1]), box = (x, z, a, b, h, u = 0, o) => M.addBox(x - a, z - b, x + a, z + b, Y + u - (u ? 0 : 1), Y + h, o);
  const drin = (x, z, m = 0) => x > 379 - m && x < F[2] + 3 + m && z > F[1] - 3 - m && z < F[3] + 3 + m;
  for (const k in props) if (!k.startsWith('fest') && !k.startsWith('r_')) props[k] = props[k].filter(p => { if (!drin(p.x, p.z, 8)) return true; if (drin(p.x, p.z)) return false; p.y = Math.min(p.y, T(p.x, p.z)); return true; });
  M.near(430, 360, 75, nb); for (const b of nb) if (b.x1 - b.x0 < 6 && b.z1 - b.z0 < 6 && drin((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)) b.off = true;
  // Boden: Pflastergasse vom Gehweg bis zum Riesenrad, Kies vor den Buden; Zelte haben Holzboeden
  const feld = (x0, z0, x1, z1, lay, h, dx = x1 - x0) => { for (let x = x0; x < x1 - .01; x += dx) { const e = Math.min(x1, x + dx), o = GB.c; for (const [u, v] of [[x, z1], [e, z1], [e, z0], [x, z0]]) { GB.p.push(u, Math.max(T(u, v), x < F[0] ? 0 : Y) + h, v); GB.n.push(0, 1, 0); GB.g.push(lay, 0, 0, 1); GB.u.push(u, v); } GB.i.push(o, o + 1, o + 2, o, o + 2, o + 3); GB.c += 4; } };
  feld(374, 360, F[0], 370, 2, .07, 2); feld(F[0], 355.5, F[2], 374.5, 2, .06); feld(393, 374.5, F[2] - 2, 400, 3, .045); M.addKahl(374, 316, 477, 404);
  // Tor nach Westen
  put('fest_tor', 386, Y, 365, -P2); for (const s of [-1, 1]) { box(386, 365 + s * 5.6, .95, .95, 9); licht(384.4, Y + 4.6, 365 + s * 2.6); } licht(388.5, Y + 4.6, 365);
  // Festzelte: Waende, Saeulen, Buehne, Schaenken, Tische
  FEST.zelte.forEach(([X, Z], n) => {
    const c = n ? [.62, .05, .04] : [.05, .16, .5]; put('fest_zelt', X, Y, Z, 0, 1, c); put('fest_zeltd', X, Y, Z, 0); put('fest_schild' + (n + 1), X, Y + 5.95, Z + 16.2, 0); M.addDeck(X - 12, Z - 16, X + 12, Z + 16.2, Y + .06);
    for (const s of [-1, 1]) { box(X + s * 12, Z, .2, 16, 4.6); box(X + s * 7.35, Z + 16, 4.65, .25, 4.6); box(X + s * 3.1, Z + 17.86, .2, .2, 3.8); box(X + s * 2, Z, 2.1, 16.2, 9.6, 7.85); box(X + s * 6, Z, 2, 16.2, 8, 6.2); box(X + s * 10.2, Z, 2.3, 16.2, 6.4, 4.55); for (const z of [-9, -3, 3, 9]) M.addPost(X + s * 4.85, Z + z, .2, Y, 7, { thin: 1 }); box(X + s * 8.4, Z - 12.3, 3.05, .5, 1.08); box(X + s * 8.4, Z - 14.9, 3, .7, 1.5); }
    box(X, Z - 16, 12, .2, 9); box(X, Z + 16, 2.7, .2, 9.4, 3.75); box(X, Z + 17.1, 3.5, 1.1, 5, 3.8); box(X, Z - 13.4, 4.5, 2.5, 1);
    for (const x of [-9.7, -6.8, -2.5, 2.5, 6.8, 9.7]) for (let i = 0; i < 9; i++) { const z = -8.4 + i * 2.6; tisch(X + x, Z + z, .06); }
    for (const z of [-9, -2, 5, 12]) licht(X, Y + 5, Z + z); licht(X - 6, Y + 4.4, Z + 17.6); licht(X + 6, Y + 4.4, Z + 17.6);
  });
  function tisch(x, z, h = 0) { put('fest_garnitur', x, Y + h, z, (r() - .5) * .05 + (r() < .5 ? Math.PI : 0)); box(x, z, 1.1, .74, .47 + h); box(x, z, 1.1, .26, .78 + h); TISCHE.push([x, Y + h, z, h ? x < 426 ? 1 : 2 : 0]); }
  // Riesenrad am Meer
  { const [x, z] = FEST.rad; put('fest_rad', x, Y, z, 0); box(x, z, 3.5, 7.6, .56); for (const s of [-1, 1]) for (const q of [-1, 1]) M.addPost(x + s * 2.95, z + q * 6.3, .35, Y, 5, { thin: 1 }); box(x - 5.4, z + 4.4, 1, 1, 3.6); M.addDeck(x - 5.9, z - 1.3, x - 3.5, z + 1.3, Y + .2); licht(x - 4, Y + 4, z + 5); licht(x - 4, Y + 4, z - 5); }
  { const [x, z] = FEST.kk; put('fest_kk', x, Y, z, P2); for (const [a, b] of [[8.2, 2.4], [7.4, 4.4], [5.9, 5.9], [4.4, 7.4], [2.4, 8.2]]) M.addDeck(x - a, z - b, x + a, z + b, Y + .36); M.addPost(x, z, 2, Y, 8); licht(x - 3, Y + 5, z - 3); licht(x + 3, Y + 5, z - 3); licht(x, Y + 5, z + 4); }
  // Buden, Hau den Lukas, Maibaum
  const bude = (k, x, z, a, c) => { put(k, x, Y + .05, z, a, 1, c); const s = Math.abs(Math.sin(a)) > .5; box(x, z, s ? 1.3 : 2.05, s ? 2.05 : 1.3, 3.3); licht(x + Math.sin(a) * 1.6, Y + 2.5, z + Math.cos(a) * 1.6); };
  bude('fest_herz', 398, 376.5, Math.PI, [.6, .03, .03]); bude('fest_brezn', 404.6, 376.5, Math.PI, [.04, .15, .5]); bude('fest_mandel', 411.2, 376.5, Math.PI, [.55, .3, .02]); bude('fest_herz', 393.5, 352.5, 0, [.04, .15, .5]); bude('fest_mandel', 455.6, 376.8, Math.PI, [.6, .03, .03]);
  { const [x, z] = FEST.lukas; put('fest_lukas', x, Y + .05, z, Math.PI); box(x, z + .45, .5, .2, 8); box(x, z - .45, 1.1, 1.45, .16); licht(x, Y + 4, z - 1.5); } put('fest_maibaum', 426, Y, 365, .4); M.addPost(426, 365, .42, Y, 19);
  // Lichterketten ueber der Gasse, Biergarten unter Baeumen
  for (const x of [394, 402, 410, 418, 434, 442, 450]) { put('fest_kette', x, Y, 365, P2); for (const s of [-1, 1]) { put('fest_mast', x, Y, 365 + s * 6.6, 0); M.addPost(x, 365 + s * 6.6, .2, Y, 5.6, { thin: 1 }); } licht(x, Y + 4.2, 365); }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) if ((i + 1) % 3 || j % 2) tisch(396.5 + i * 3.5, 384 + j * 4.2);
  for (const [x, z] of [[401.9, 386.1], [401.9, 394.5], [412.4, 386.1], [412.4, 394.5], [422.9, 386.1], [422.9, 394.5], [392, 380], [392, 398], [456, 400], [430.500, 400], [472, 346], [472, 385]]) { const a = r() * 6.28, s = .85 + r() * .25; put('plane', x, Y, z, a, s); put('plane_l', x, Y, z, a, s); M.addPost(x, z, .3, Y, 6, { thin: 1 }); }
  for (const [x, z] of [[404, 390.300], [416, 390.300], [426.500, 388]]) { put('fest_mast', x, Y, z, 0); M.addPost(x, z, .2, Y, 5.6, { thin: 1 }); licht(x, Y + 4.500, z); }
}
const TISCHE = [];
/** steht die Kamera im Festzelt (1, 2), kurz davor (-1, -2) oder weit weg (0)? Danach richtet sich, welche Gaeste da sind */
export function zeltNah(x, z) { let b = 0; FEST.zelte.forEach(([X, Z], i) => { const a = Math.abs(x - X) - 12, c = Math.abs(z - Z) - 16; if (a < 0 && c < 0) b = i + 1; else if (b < 1 && a < 5 && z > Z && c < 13) b = -i - 1; }); return b; }
/** Gaeste, Kapelle und Budenleute: feste Plaetze wie ueberall, eigener Zufall */
export function festLeute(dazu) {
  const r = rng(1516), add = (x, z, a, k, o) => dazu(x, z, a, k, { p: r() * .24, ...o }), /* abends ist es hier am vollsten */ pick = a => a[Math.floor(r() * a.length * .999)], hut = () => r() < .42 ? 1 : 0, MM = ['m1', 'm2', 'm3', 'm4'], y = Y + .06;
  for (const [x, h, z, halle] of TISCHE) for (const q of [-1, 1]) for (const s of [-.62, .1, .8]) if (r() < .5) add(x + s, z + q * .62, q > 0 ? Math.PI : 0, 'seat', { y: h, talk: r() < .6 ? 1 : 0, fest: hut(), halle });
  for (const [X, Z] of FEST.zelte) { const halle = X < 426 ? 1 : 2; for (const [x, z, a] of [[-3.2, -12.5, 'cheer'], [-1.8, -12.6, 'dance'], [-.4, -12.4, 'idle'], [1.9, -14.6, 'dance'], [3.4, -12.6, 'cheer']]) add(X + x, Z + z, 0, a, { y: Y + 1, type: pick(MM), p: 0, fest: 1, halle }); for (let i = 0; i < 6; i++) add(X - 3.4 + i * 1.35, Z - 9.6 + r() * .5, r() * 6.28, pick(['dance', 'dance', 'laugh', 'cheer', 'drink']), { y, fest: 2 + hut(), halle }); for (const s of [-1, 1]) { add(X + s * 8.4, Z - 13.4, 0, 'idle', { y, talk: 1, p: 0, fest: 1, halle }); add(X + s * 7.6, Z - 11, Math.PI, 'drink', { y, p: .1, fest: 2 + hut(), halle }); add(X + s * 4, Z + 17.4, s * -1.2, pick(['laugh', 'drink', 'phone']), { y: Y + .06, fest: 2 + hut() }); } }
  for (const [x, z, a] of [[398, 377.1, Math.PI], [404.6, 377.1, Math.PI], [411.2, 377.1, Math.PI], [455.6, 377.4, Math.PI], [393.5, 351.9, 0]]) { add(x, z, a, 'idle', { y: Y + .17, talk: 1, p: 0, fest: 1 }); add(x + .9, z + Math.cos(a) * 2.6, a + Math.PI, 'wait', { y, talk: 1, fest: hut() }); }
  for (let i = 0; i < 17; i++) { const x = 391 + r() * 66, z = 359.5 + r() * 11, a = r() * 6.28; if (dist2(x, z, 426, 365) < 1.6) continue; for (const q of [1, -1]) add(x + Math.sin(a) * .6 * q, z + Math.cos(a) * .6 * q, a + (q > 0 ? Math.PI : 0), pick(['laugh', 'drink', 'idle', 'cheer', 'text', 'drink']), { y, talk: 1, p: .2, fest: 2 + hut() }); }
  for (const [x, z, a] of [[458.6, 366.6, 1.57], [457.700, 366.4, 1.57], [456.700, 366.800, 1.7], [446.8, 378.4, 0], [448, 378, .2], [425.6, 376.400, -.3], [421.800, 376.300, .4], [382.500, 361.8, 1.5], [382, 368.4, 1.6]]) add(x, z, a, pick(['wait', 'excited', 'laugh', 'phone']), { y: Math.max(M.terrainH(x, z) + .07, x > 386 ? y : 0), fest: hut() });
}
/** Winkel der Karussells kommen aus der Weltzeit: alle Spieler sehen dieselbe Gondel an derselben Stelle */
const RT = 84, KT = [9, 7, 30, 7], KS = KT[0] + KT[1] + KT[2] + KT[3], KW = 1.06, jetzt = () => Date.now() / 1000;
function kk(t) { const u = t % KS, [p, a, l] = KT, q = clamp((u - p) / a), e = clamp((u - p - a - l) / a), w = KW * Math.min(q, 1 - e), g = KW * (a + l), runde = Math.floor(t / KS) % 1000; let s = 0; if (u > p) { const v = Math.min(u - p, a); s += KW * v * v / a / 2; } if (u > p + a) s += KW * Math.min(u - p - a, l); if (u > p + a + l) { const v = Math.min(u - p - a - l, a); s += KW * (v - v * v / a / 2); } return { a: (s + runde * g) % TAU, w, u, rest: KS - u }; }
const FARBE = [[.55, .03, .03], [.03, .16, .5], [.6, .36, .02], [.05, .3, .12]];
const ESSEN = {
  brezn: ['Brezn und Hendl', 'Frisch vom Grill.', [['Riesenbreze', 6, 25], ['Halbes Hendl', 15, 70], ['Limo', 5, 15]]],
  mandel: ['Gebrannte Mandeln', 'Es duftet nach Zucker und Zimt.', [['Tüte Mandeln', 6, 25], ['Zuckerwatte', 5, 20]]],
  zelt: ['Schänke', 'Die Kapelle spielt, die Tische wackeln.', [['Eine frische Maß', 14, 40, 'drink'], ['Maß Spezi', 9, 40, 'drink'], ['Käsespätzle', 13, 60]]],
  herz: ['Lebkuchenherzen', 'Mit Zuckerguss und Schleife.', [['Lebkuchenherz', 9, 30]]]
};
export class Fest {
  constructor(W) {
    this.W = W; this.fahrt = null; this.nah = 0; this.puck = 0; this.m = new THREE.Matrix4(); this.n = new THREE.Matrix4(); this.k = new THREE.Matrix4(); if (!A.geo.fest_radr) return; const [rx, rz] = FEST.rad, [kx, kz] = FEST.kk, [lx, lz] = FEST.lukas, s = (x, z, fk, n, u, o) => W.shops.push({ x, z, k: 'F', typ: 'fest', fk, n, u, c: '#8fd0ff', d: 1, ...o });
    s(rx - 5.2, rz, 'rad', 'Riesenrad', 'Einsteigen'); s(kx, kz - 9.3, 'kk', 'Kettenkarussell', 'Einsteigen'); s(lx, lz - 2.7, 'lukas', 'Hau den Lukas', 'Zuschlagen', { leise: 1 }); for (const [x, z, k] of [[398, 374.300, 'herz'], [404.6, 374.300, 'brezn'], [411.2, 374.300, 'mandel'], [393.5, 354.700, 'herz'], [455.6, 374.600, 'mandel']]) s(x, z, k, ESSEN[k][0], 'Kaufen', { leise: 1 });
    FEST.zelte.forEach(([x, z], i) => { for (const q of [-1, 1]) s(x + q * 8.4, z - 11.1, 'zelt', i ? 'Hochfirn-Festhalle' : 'Zum Goldenen Anker', 'Bestellen', { leise: 1 }); });
  }
  zahle(c, f) { const W = this.W; if (W.cash < c) return W.hud.toast('Dafür reicht dein Geld nicht.'); W.cash -= c; W.audio.coin(); f(); W.save(); }
  open(s) {
    const W = this.W, P = W.player, D = W.hud, e = ESSEN[s.fk]; if (W.act.level && !e) return D.toast('Mit der Inselwacht im Nacken fährt hier niemand Karussell.');
    if (s.fk === 'rad') return D.dialog('Riesenrad', 'Eine große Runde über Port Safran und das Meer.', [['Einsteigen', '12 €', () => this.zahle(12, () => this.start('rad'))], ['Lieber nicht', '']]);
    if (s.fk === 'kk') return D.dialog('Kettenkarussell', 'Füße hoch und festhalten.', [['Einsteigen', '8 €', () => this.zahle(8, () => this.start('kk'))], ['Lieber nicht', '']]);
    if (s.fk === 'lukas') return D.dialog('Hau den Lukas', 'Schlag zu, wenn der Zeiger ganz oben ist. Klingelt die Glocke, gibt es 20 € zurück.', [['Zuschlagen', '5 €', () => this.zahle(5, () => this.lukas())], ['Lieber nicht', '']]);
    const opt = e[2].map(([n, p, hp, mime]) => [n, `${p} €`, () => this.zahle(p, () => { P.hp = Math.min(100, P.hp + hp); D.toast(`${n}: ${mime ? 'Prost!' : 'Mahlzeit!'}`); if (mime) { P.mime = mime; P.h.mass = 1; W.later(7, () => { if (P.mime === mime) P.mime = null; P.h.mass = 0; }); } })]);
    if (s.fk === 'herz') { const K = W.kleid, hat = K.hat.includes('d256'); opt.push(hat ? [K.acc & 256 ? 'Trachtenhut absetzen' : 'Trachtenhut aufsetzen', 'Gehört dir', () => { K.acc ^= 256; P.h.acc = K.acc; W.save(0); }] : ['Trachtenhut', '120 €', () => this.zahle(120, () => { K.hat.push('d256'); K.acc = (K.acc | 256) & ~9; P.h.acc = K.acc; D.toast('Der Trachtenhut gehört dir.'); })]); }
    D.dialog(s.fk === 'zelt' ? s.n : e[0], e[1], [...opt, ['Nichts, danke', '']]);
  }
  start(art) {
    const W = this.W, P = W.player; W.hud.fade(1, .25); W.later(.3, () => { let i = 0, b = 9; const t = jetzt(); if (art === 'rad') { for (let k = 0; k < NG; k++) { const d = Math.abs(((t / RT + k / NG + .25) % 1 + .5) % 1 - .5); if (d < b) { b = d; i = k; } } } else i = 3 + Math.floor(Math.random() * 9); this.fahrt = { art, i, t0: t, lang: art === 'rad' ? RT : 0, runden: 0 }; P.leave(true); P.vx = P.vz = P.vy = 0; P.weapon = 0; W.hud.goal('', ''); this.fahren(); W.cam3.snap(); if (art === 'rad') W.cam3.yaw = -Math.PI / 2; W.hud.fade(0, .4); W.hud.toast(W.touch() ? 'Genieß die Fahrt. Springen: aussteigen.' : 'Genieß die Fahrt. Leertaste: aussteigen.', 5); });
  }
  gondel(i, t) { const a = t / RT * TAU + i / NG * TAU, [x, z] = FEST.rad; return [x, Y + NAB + RAD * Math.sin(a), z + RAD * Math.cos(a), a]; }
  fahren() {
    const W = this.W, P = W.player, h = P.h, f = this.fahrt, t = jetzt(); if (P.dead) { this.fahrt = null; h.roll = 0; return; } P.state = 'lift'; P.vx = P.vz = P.vy = 0; h.anim = 'sit'; h.speed = 0; h.aim = 0; let aus = f.hop;
    if (f.art === 'rad') { const [x, y, z] = this.gondel(f.i, t); P.x = x + .55; P.y = y - 2.36; P.z = z; P.yaw = -Math.PI / 2; if (t - f.t0 > f.lang) aus = 1; }
    else { const k = kk(t), [r, a0] = SITZE[f.i], a = a0 + k.a, ti = this.neig(r, k.w), [x, z] = FEST.kk, R = r + Math.sin(ti) * (L - .38), y = Y + KH - Math.cos(ti) * (L - .38); P.x = x + Math.cos(a) * R; P.z = z + Math.sin(a) * R; P.y = y - .42; P.yaw = -a; h.roll = ti; if (k.w > .9) f.runden = 1; if (f.runden && k.w < .01) aus = 1; }
    P.sync(); if (aus) { this.fahrt = null; h.roll = 0; P.state = 'foot'; const [x, z] = f.art === 'rad' ? [FEST.rad[0] - 6.6, FEST.rad[1] - .4] : [FEST.kk[0], FEST.kk[1] - 9.6]; P.place(x, z, f.art === 'rad' ? -Math.PI / 2 : Math.PI); W.cam3.snap(); }
  }
  neig(r, w) { return Math.atan(w * w * (r + L * .6) / 9.8); }
  /** Zeiger laeuft auf und ab; Tippen oder Leertaste schlaegt zu */
  lukas() {
    const W = this.W, P = W.player, n = document.createElement('div'), z = document.createElement('i'), t = document.createElement('b'); n.style.cssText = 'position:fixed;inset:0;z-index:40;touch-action:none'; const b = document.createElement('div'); b.style.cssText = 'position:absolute;left:50%;top:14%;bottom:24%;width:34px;margin-left:120px;border-radius:17px;border:3px solid #fff;background:linear-gradient(#ff4a2e,#ffc52e 14%,#3f9d45 45%,#2a6fc0);box-shadow:0 4px 18px #0008'; z.style.cssText = 'position:absolute;left:-14px;right:-14px;height:8px;border-radius:4px;background:#fff;box-shadow:0 1px 6px #000a'; t.style.cssText = 'position:absolute;left:0;right:0;bottom:10%;text-align:center;color:#fff;font:700 22px Barlow,sans-serif;text-shadow:0 2px 8px #000c'; t.textContent = W.touch() ? 'Tippen: zuschlagen!' : 'Klick oder Leertaste: zuschlagen!'; b.append(z); n.append(b, t); document.body.append(n);
    W.paused = true; const t0 = performance.now(); let k = 0, aus = 0; const lauf = () => { if (aus) return; k = Math.abs(((performance.now() - t0) / 620) % 2 - 1); k = k * k * (3 - 2 * k); z.style.bottom = `calc(${k * 100}% - 4px)`; requestAnimationFrame(lauf); }; lauf();
    const hau = e => { if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'KeyE') return; e.preventDefault(); e.stopPropagation(); if (aus || performance.now() - t0 < 350) return; aus = 1; n.removeEventListener('pointerdown', hau); removeEventListener('keydown', hau, true); W.paused = false; W.last = performance.now(); W.audio.thud(1); const v = k > .93 ? 1 : k * .97; this.schlag = { t: 0, v }; W.later(.55, () => { n.remove(); if (v === 1) { for (let i = 0; i < 3; i++) W.later(i * .16 + .01, () => { W.audio.tone(1760, 1.2, .16, 'sine'); W.audio.tone(2637, .8, .07, 'sine'); }); W.cash += 20; W.save(); W.hud.toast('Die Glocke klingelt! 20 € für dich.', 4); P.mime = 'cheer'; W.later(3, () => { if (P.mime === 'cheer') P.mime = null; }); } else W.hud.toast(v > .75 ? 'Knapp! Fast ganz oben.' : v > .4 ? 'Ordentlich, aber da geht mehr.' : 'Das war nur ein Klaps.', 3); }); };
    n.addEventListener('pointerdown', hau); addEventListener('keydown', hau, true);
  }
  update(dt) {
    const W = this.W, c = W.cam.position; this.d = dist2(c.x, c.z, FEST.x, FEST.z); if (this.fahrt) this.fahren(); if (this.schlag) { const s = this.schlag; s.t += dt; const u = s.t / .5; this.puck = u < 1 ? s.v * (1 - (1 - u) ** 2) : Math.max(0, s.v - (s.t - .5) ** 2 * 1.4); if (s.t > 2.2) this.schlag = null; }
    this.musik();
  }
  /** Raeder, Gondeln und Sitze zeichnen */
  zeichnen(put) {
    if (!(this.d < 620)) return; const t = jetzt(), m = this.m, q = this.n, [rx, rz] = FEST.rad, w = t / RT * TAU, klein = this.W.q.small;
    put('fest_radr', m.makeRotationX(-w).setPosition(rx, Y + NAB, rz)); for (let i = 0; i < NG; i++) { const [x, y, z] = this.gondel(i, t); put('fest_gondel', m.makeRotationX(Math.sin(t * 1.3 + i * 2) * .025).setPosition(x, y, z), FARBE[i % 4]); }
    if (this.d < (klein ? 150 : 260)) { const k = kk(t), [x, z] = FEST.kk; put('fest_kkr', m.makeRotationY(-k.a).setPosition(x, Y + KH, z)); SITZE.forEach(([r, a0], i) => { const a = a0 + k.a; m.makeRotationY(-a).multiply(q.makeRotationZ(this.neig(r, k.w))).setPosition(x + Math.cos(a) * r, Y + KH, z + Math.sin(a) * r); put('fest_kks', m, FARBE[i % 4]); }); }
    if (this.d < 70) { const [x, z] = FEST.lukas; put('fest_puck', m.makeRotationY(Math.PI).setPosition(x - .17, Y + .4 + this.puck * 6.4, z + .17)); }
  }
  /** Blasmusik aus den Zelten, eigene Polka: Tuba, Nachschlag, Klarinetten in Terzen, kleine Trommel */
  musik() {
    const W = this.W, a = W.audio, P = W.player; let d = 1e9; for (const [x, z] of FEST.zelte) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(P.x - x) - 12), Math.max(0, Math.abs(P.z - z) - 16)) + 4); const an = d < 62 && a.on && !W.paused && !W.music && !W.raum.an && !(P.car && a.station > 0) && !W.title; this.nah = an ? 1 : 0; if (!an || a.c.state !== 'running') { this.naechst = 0; return; }
    const T = a.c.currentTime, v = clamp(1.15 - d / 62, 0, 1) ** 1.4 * .8, sp = 60 / 118 / 2; if (!this.naechst || this.naechst < T - 1) { this.naechst = T + .05; this.s ??= 0; }
    while (this.naechst < T + .2) { const s = this.s++, t = this.naechst, b = Math.floor(s / 4) % 16, u = s % 4, dumpf = d > 5 ? 1500 : 2600, AK = [43, 43, 38, 38, 38, 38, 43, 43, 48, 48, 43, 43, 38, 38, 43, 43][b], K3 = AK === 43 ? [59, 62, 67] : AK === 38 ? [60, 62, 66] : [60, 64, 67];
      if (u === 0) { a.note(AK - (b % 2 ? 5 : 0), t, sp * 1.5, .34 * v, 'triangle', 620); a.drum('k', t, .22 * v); } if (u === 2) { K3.forEach(n => a.note(n, t, sp * .8, .05 * v, 'sawtooth', dumpf)); a.drum('s', t, .07 * v); }
      const MEL = [[74, 0, 71, 74], [79, 0, 0, 0], [78, 0, 76, 74], [72, 0, 0, 0], [72, 0, 69, 72], [78, 0, 0, 0], [76, 0, 74, 72], [71, 0, 0, 74], [76, 0, 76, 79], [84, 0, 83, 81], [79, 0, 74, 0], [71, 0, 74, 0], [72, 74, 76, 78], [81, 0, 78, 0], [79, 0, 74, 0], [67, 0, 0, 0]][b], n = MEL[u]; if (n) { const l = MEL[u + 1] ? sp * .9 : sp * 1.9; a.note(n, t, l, .085 * v, 'square', dumpf + 500, .25); a.note(n - (AK === 38 ? 4 : 3) - ([71, 67].includes(n) ? 1 : 0), t, l, .05 * v, 'square', dumpf, .2); }
      this.naechst += sp; }
  }
}
