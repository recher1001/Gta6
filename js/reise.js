// Reisen nach Isla Dorada: Autofaehre „Dorada Star“ zwischen Port Safran und der Villeninsel nach Fahrplan (nach der Uhr, bei allen Mitspielern gleich) und Linienfluege mit Dorada Air ab Isla Fortaleza.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, box, tube } from './plane.js';
import { platte } from './schiffe.js';
import { hoehe } from './wellen.js';
import * as M from './world_map.js';
import { Car } from './vehicles.js';
import { DORADA, SAFRANKAI } from './villeninsel.js'; import { INSEL } from './festung.js';
import { clamp, dist2, smooth, wrap } from './util.js';
const F = (c, r, m = 0, e = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, e, t], WEISS = F(0xecebe6, 60, 30), UNTEN = F(0x123a4c, 110, 20), TUERKIS = F(0x138a92, 80, 30), GOLD = F(0xd9a441, 70, 90), DECK = F(0x3f464b, 215), DUNKEL = F(0x1b1d20, 130, 40), GELB = F(0xe0ae22, 150), GLAS = F(0x0c1115, 10, 90), STUBE = F(0x3d2e1b, 14, 60, 3), WARM = F(0xffd9a0, 60, 10, 3), CHROM = F(0xd4d8db, 60, 200), ORANGE = F(0xe0661c, 110, 20), ROT = F(0xff281e, 60, 20, 3), GRUEN = F(0x28ff5a, 60, 20, 3);
const D = 1.6, L = 21, B = 6.4, RAND = [[-4.7, -L], [4.7, -L], [B, -16], [B, 16], [4.7, L], [-4.7, L], [-B, 16], [-B, -16]], S0 = 5.05;
function faehre(fein) {
  const T = [], add = (g, m) => T.push([g, m]), um = k => RAND.map(([x, z]) => [x * k, z * (1 - (1 - k) * .55)]);
  add(platte(um(.82), -1.5, -.4), UNTEN); add(platte(um(.92), -.5, .35), UNTEN); add(platte(um(1), .35, .62), GOLD); add(platte(um(.995), .6, D - .06), WEISS); add(platte(um(1.012), D - .3, D - .04), TUERKIS); add(platte(um(.99), D - .1, D), DECK);
  for (const x of [-1.62, 1.62]) for (let z = -17; z < 17; z += 3) add(box(x, D + .006, z + 1, .07, .006, .95), WEISS); for (const s of [1, -1]) { for (let i = -7; i < 8; i++) add(box(i * .62, D + .01, s * (L - .5), .16, .012, .4), i % 2 ? GELB : DUNKEL); add(box(0, D - .16, s * (L + .55), 4.4, .1, .7), CHROM); }
  // Seitenhaeuser mit Bullaugen, oben Sonnendeck und Reling
  for (const s of [1, -1]) {
    const x = s * (B + S0) / 2, w = (B - S0) / 2; add(box(x, D + 2.05, 0, w, 2.05, 13), WEISS); add(box(s * (B + .015), D + .9, 0, .02, .16, 13), TUERKIS); add(box(s * (B + .02), D + 1.12, 0, .02, .04, 13), GOLD); add(box(x, D + 4.14, 0, w + .12, .06, 13.1), CHROM); for (const z of [-13, 13]) add(box(x, D + 1.2, z * 1.09, w * .8, 1.2, 1.1), WEISS);
    for (let z = -11.4; z < 12; z += 1.9) { for (const [q, o] of [[s * (B + .02), 0], [s * (S0 - .02), 1]]) add(box(q, D + (o ? 2.5 : 2.6), z, .025, o ? .36 : .42, .58), Math.round(z * 10) % 3 ? STUBE : GLAS); } for (let z = -10; z < 11; z += 5) add(box(s * (S0 - .05), D + 3.75, z, .06, .07, .5), WARM);
    for (const z of [-7, 7]) { add(new THREE.CapsuleGeometry(.62, 2.6, 5, 12).rotateX(Math.PI / 2).translate(x, D + 5.05, z), ORANGE); for (const q of [-1.2, 1.2]) add(tube([x, D + 4.2, z + q], [x, D + 4.6, z + q], .06), CHROM); }
    if (fein) { const P = [-12.9, -10, -7, -4, 4, 7, 10, 12.9]; for (const q of [B - .06, S0 + .06]) for (let i = 0; i < P.length; i++) { add(tube([s * q, D + 4.2, P[i]], [s * q, D + 5.1, P[i]], .025), CHROM); if (i && P[i - 1] * P[i] > 0) for (const h of [4.65, 5.1]) add(tube([s * q, D + h, P[i - 1]], [s * q, D + h, P[i]], .02), CHROM); } }
    for (const z of [-1, 1]) { const P = [[B - .12, 13.2], [B - .12, 16], [4.85, L - .3]]; for (let i = 0; i < 3; i++) { const p = P[i]; add(tube([s * p[0], D, z * p[1]], [s * p[0], D + 1.05, z * p[1]], .04), CHROM); if (i) { const q = P[i - 1]; for (const h of [.35, .7, 1.05]) add(tube([s * q[0], D + h, z * q[1]], [s * p[0], D + h, z * p[1]], .03), CHROM); } } }
    add(box(s * (B + .04), D + 3.4, 0, .06, .1, .1), s > 0 ? ROT : GRUEN);
  }
  // Bruecke quer ueber den Fahrspuren, von beiden Enden aus zu steuern
  add(box(0, D + 4.7, 0, B, .3, 3.1), WEISS); add(box(0, D + 4.36, 0, S0, .06, 3), DUNKEL); add(box(0, D + 6.1, 0, 4.5, 1.15, 2.3), WEISS); for (const z of [-1, 1]) { add(box(0, D + 6.4, z * 2.32, 4.2, .5, .03), STUBE); add(box(0, D + 5.75, z * 2.33, 4.5, .1, .02), TUERKIS); add(box(0, D + 4.32, z * 2, 3.4, .05, .12), WARM); } for (const s of [1, -1]) add(box(s * 4.52, D + 6.4, 0, .03, .5, 1.9), STUBE);
  add(box(0, D + 7.34, 0, 5, .1, 2.8), WEISS); add(box(0, D + 7.48, 0, 5.02, .05, 2.82), GOLD); for (const s of [1, -1]) { add(new THREE.CylinderGeometry(.5, .62, 2.2, 18).translate(s * 5.7, D + 5.9, 0), TUERKIS); add(new THREE.CylinderGeometry(.51, .51, .34, 18).translate(s * 5.7, D + 6.8, 0), GOLD); add(new THREE.CylinderGeometry(.4, .4, .1, 18).translate(s * 5.7, D + 7.03, 0), DUNKEL); }
  add(new THREE.CylinderGeometry(.06, .1, 2.6, 8).translate(0, D + 8.7, 0), CHROM); add(box(0, D + 9.1, 0, .9, .05, .06), CHROM); add(box(0, D + 9.9, 0, .09, .09, .09), WARM); add(new THREE.SphereGeometry(.36, 14, 10).translate(1.6, D + 7.8, 0), WEISS);
  if (fein) for (const s of [1, -1]) for (const z of [-9, -3, 3, 9]) { add(box(s * (S0 - .5), D + .46, z, .3, .05, 1.2), F(0x96683f, 150)); for (const q of [-1, 1]) add(box(s * (S0 - .5), D + .2, z + q, .24, .22, .05), DUNKEL); add(box(s * (S0 - .16), D + .8, z, .04, .24, 1.2), F(0x96683f, 150)); }
  return bake(T);
}
/** Schranke an beiden Enden, waehrend der Fahrt zu */
function tor() { const T = []; for (let i = 0; i < 8; i++) T.push([box(0, 0, i * 1.16 + .58, .05, .09, .58), i % 2 ? WEISS : ROT]); T.push([box(0, 0, -.3, .12, .2, .3), DUNKEL]); return bake(T); }
export function reiseModelle() {
  A.geo.faehre = faehre(true); A.geo.faehre_lo = faehre(false); A.geo.faehrtor = tor();
  A.meta.faehre = { L, W: B, H: 12, seat: null, lampe: null, fl: [], sitz: [0, 6.6, 0], aus: [0, 90, 0], park: [], deck: [[[...RAND.slice(0, 2).map(([x, z]) => [x, z - 1.2]), ...RAND.slice(2, 4), ...RAND.slice(4, 6).map(([x, z]) => [x, z + 1.2]), ...RAND.slice(6)], D]], wand: [[-B, -14.4, -S0, 14.4, D, D + 4.1], [S0, -14.4, B, 14.4, D, D + 4.1], [-B, -L, -4.95, -14.4, D, D + 1], [4.95, -L, B, -14.4, D, D + 1], [-B, 14.4, -4.95, L, D, D + 1], [4.95, 14.4, B, L, D, D + 1], [-5, L - .2, 5, L + .4, D, D + 1.4], [-5, -L - .4, 5, -L + .2, D, D + 1.4]] };
}
// ---- Fahrplan
const HALT = 32, FAHRT = 58, RUNDE = 2 * (HALT + FAHRT), KURS = (() => { const a = [SAFRANKAI.x1 + L + .5, SAFRANKAI.z], d = [DORADA.kai.x0 - L - .5, DORADA.kai.z], b = [a[0] + 190, a[1]], c = [d[0] - 170, d[1]], P = []; let l = 0; for (let i = 0; i <= 400; i++) { const t = i / 400, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], x = k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], z = k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]; if (i) l += dist2(x, z, P[i - 1][0], P[i - 1][1]); P.push([x, z, l]); } return P; })();
const auf = (P, l) => { let a = 0, b = P.length - 1; while (b - a > 1) { const m = a + b >> 1; if (P[m][P[0].length - 1] <= l) a = m; else b = m; } const p = P[a], q = P[b], n = P[0].length - 1, t = clamp((l - p[n]) / (q[n] - p[n] || 1)); return p.map((v, i) => v + (q[i] - v) * t); };
export const uhr = { t: () => Date.now() / 1000 };
/** wo die Faehre gerade ist: Lage, liegt sie (0 Safran, 1 Dorada) oder faehrt sie wohin, wie lange noch */
export function plan(t = uhr.t()) {
  let s = t % RUNDE, zu, ort = null, rest, u; if (s < HALT) { ort = 0; zu = 1; rest = HALT - s; u = 0; } else if (s < HALT + FAHRT) { zu = 1; rest = HALT + FAHRT - s; u = smooth(0, 1, (s - HALT) / FAHRT); } else if (s < 2 * HALT + FAHRT) { ort = 1; zu = 0; rest = 2 * HALT + FAHRT - s; u = 1; } else { zu = 0; rest = RUNDE - s; u = 1 - smooth(0, 1, (s - 2 * HALT - FAHRT) / FAHRT); }
  const g = KURS[400][2], [x, z] = auf(KURS, u * g), [x0, z0] = auf(KURS, Math.max(0, u * g - 6)), [x1, z1] = auf(KURS, Math.min(g, u * g + 6)); return { x, z, yaw: Math.atan2(x1 - x0, z1 - z0), ort, zu, rest };
}
/** Sekunden bis zur naechsten Abfahrt am Anleger o */
const bis = o => { const s = uhr.t() % RUNDE, ab = o ? 2 * HALT + FAHRT : HALT; return (ab - s + RUNDE) % RUNDE; }, da = o => { const s = uhr.t() % RUNDE, an = o ? HALT + FAHRT : 0; return s >= an && s < an + HALT; };
const dauer = s => s < 60 ? `${Math.max(1, Math.round(s / 5) * 5)} Sekunden` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} Minuten`, euro = n => n.toLocaleString('de-DE') + ' €';
// ---- Linienfluege
const P2 = M.PISTE2, P3 = M.PISTE3, FLUGPREIS = 400, BOOTPREIS = 250;
/** Flugweg durch Stuetzpunkte [x, y, z], Abstand 3 m, dazu die Laenge */
function weg(Q) { const P = []; let l = 0; for (let i = 0; i < Q.length - 1; i++) { const a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 3)); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, p = [0, 1, 2].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3)); p[1] = Math.max(4.4, p[1]); if (P.length) { const q = P[P.length - 1]; l += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } P.push([...p, l]); } } return P; }
const Y = P2.y, FORTFLUG = INSEL.flug, LINIEN = {
  dorada: { n: 'Isla Dorada', von: FORTFLUG, nach: [DORADA.flug.x, DORADA.flug.z], W: weg([[P2.x, Y, P2.z0 + 60], [P2.x, Y, -1360], [P2.x, Y, -1290], [P2.x, Y, -1240], [P2.x + 1, 14, -1160], [662, 40, -1040], [735, 78, -880], [900, 112, -650], [1070, 126, -380], [1180, 120, -120], [1250, 98, 120], [1360, 66, 280], [P3.x - 8, 36, 390], [P3.x, 16, 468], [P3.x, Y, P3.z0 + 14], [P3.x, Y, 580], [P3.x, Y, 630], [P3.x, Y, 668]]) },
  forta: { n: 'Isla Fortaleza', von: DORADA.flug, nach: [FORTFLUG.x, FORTFLUG.z], W: weg([[P3.x, Y, P3.z1 - 10], [P3.x, Y, 680], [P3.x, Y, 630], [P3.x, Y, 592], [P3.x - 3, 14, 525], [1420, 40, 420], [1330, 76, 260], [1210, 108, 20], [1130, 124, -260], [960, 116, -540], [770, 90, -720], [675, 60, -860], [P2.x + 1, 34, -960], [P2.x, 15, -1050], [P2.x, Y, -1115], [P2.x, Y, -1200], [P2.x, Y, -1255], [P2.x, Y, -1294]]) }
};
export class Reise {
  constructor(W) {
    this.W = W; this.c = null; this.f = null; this.t = 0; const s = (p, o) => W.shops.push({ x: p.x, z: p.z, k: 'R', typ: 'reise', d: 1, c: '#7fd0ff', ...o });
    s(SAFRANKAI.schalter, { fahrt: 0, n: 'nach Isla Dorada', u: 'Fähre' }); s(DORADA.schalter, { fahrt: 1, n: 'nach Port Safran', u: 'Fähre' }); s(FORTFLUG, { linie: 'dorada', n: 'nach Isla Dorada', u: 'Dorada Air' }); s(DORADA.flug, { linie: 'forta', n: 'nach Isla Fortaleza', u: 'Dorada Air' });
    const h = W.hud, f = h.bewegt; h.bewegt = () => { const o = f.call(h); if (!W.mis.cur && W.player.z > 200 && W.player.x > 300) { const p = plan(); o.push({ x: p.x, z: p.z, a: 'faehre', n: 'Autofähre Dorada Star', i: p.ort === null ? `unterwegs nach ${p.zu ? 'Isla Dorada' : 'Port Safran'}` : `legt in ${dauer(p.rest)} ab` }); } return o; };
  }
  /** Schalter: Fahrplan oder Flugschein */
  open(s) {
    const W = this.W, H = W.hud; if (s.linie === 'forta' && !W.abwehr.einreise) return H.dialog('Dorada Air: kein Ticket', 'Isla Fortaleza ist gesperrt. Dorthin fliegen nur die Bewohner und Gäste, die sie eingeladen haben. Alle anderen holt die Luftabwehr vom Himmel.', [['Verstanden', '']]); if (W.mis.cur || W.job || W.resp || this.f) return H.toast('Gerade nicht, du hast zu tun.'); if (W.act.level) return H.toast('Erst die Inselwacht abhängen, dann reisen.');
    if (s.linie) { const l = LINIEN[s.linie]; return H.dialog(`Dorada Air: Flug nach ${l.n}`, 'Etwa eine Minute mit Aussicht. Unterwegs kannst du dich frei umsehen.', [['Einsteigen', euro(FLUGPREIS), () => this.zahl(FLUGPREIS) && this.flieg(s.linie)], ['Doch nicht', '']]); }
    const o = s.fahrt, z = o ? 'Port Safran' : 'Isla Dorada', b = bis(o); H.dialog(`Autofähre nach ${z}`, da(o) ? `Die Fähre liegt am Kai und legt in ${dauer(b)} ab. Geh oder fahr einfach an Bord, die Überfahrt ist kostenlos.` : `Die nächste Fähre legt in ${dauer(b)} ab. Sie ist kostenlos, dein Auto darf mit. Eilig? Das Taxiboot fährt sofort.`, [['Auf die Fähre warten', 'kostenlos'], ['Taxiboot', `${euro(BOOTPREIS)}, sofort drüben`, () => this.zahl(BOOTPREIS) && this.sprung(...this.kai(1 - o))], ['Doch nicht', '']]);
  }
  zahl(n) { const W = this.W; if (W.cash < n) { W.hud.toast('Dafür reicht dein Geld nicht.'); return false; } W.cash -= n; W.audio.coin(); W.save(); return true; }
  kai(o) { return o ? [DORADA.schalter.x - 1, DORADA.schalter.z - 5, Math.PI / 2] : [SAFRANKAI.schalter.x + 4, SAFRANKAI.z, -Math.PI / 2]; }
  sprung(x, z, yaw = 0) { const W = this.W, P = W.player, c = P.car && !P.car.plane && !P.car.boat && !P.ride ? P.car : null; W.control = false; W.hud.fade(1, .4); W.later(.7, () => { if (c && P.car === c) { c.x = x; c.z = z; c.yaw = yaw; c.vx = c.vz = 0; c.deck = null; c.y = M.groundH(x, z, 9); c.settle(); P.x = x; P.z = z; P.y = c.y; } else { P.leave(true); P.place(x, z, yaw); } W.cam3.snap(); W.control = true; W.hud.fade(0, .7); W.save(0); }); }
  /** steht die Figur (auch im Wagen) an Bord der fahrenden Faehre? */
  anBord() { const c = this.c, P = this.W.player; if (!c || c.gone || P.dead || P.car && P.car.boat) return false; const q = P.car || P, s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = q.x - c.x, dz = q.z - c.z; return Math.abs(dx * k - dz * s) < B && Math.abs(dx * s + dz * k) < L + 1 && Math.abs(q.y - c.y - D) < 5.5; }
  /** Knopf waehrend der Reise */
  nahe() { const W = this.W; if (this.f) return null; if (!W.mis.cur && this.anBord() && this.p.ort === null && this.p.rest > 6) return { t: 'Überfahrt überspringen', f: () => this.sprung(...this.kai(this.p.zu)) }; return null; }
  zeichnen(put) { const c = this.c; if (!c || c.gone) return; const s = Math.sin(c.yaw), k = Math.cos(c.yaw); for (const e of [-1, 1]) { const x = -4.6, z = e * (L - .1), a = this.auf * 1.35; e_.set(-a, c.yaw + Math.PI / 2, 0, 'YXZ'); q_.setFromEuler(e_); m_.compose(v_.set(c.x + x * k + z * s, c.y + D + .95, c.z - x * s + z * k), q_, u_.setScalar(1)); put('faehrtor', m_); } }
  update(dt) {
    const W = this.W, P = W.player, p = this.p = plan(); let c = this.c; if (c?.gone) c = this.c = null;
    const d = dist2(P.x, P.z, p.x, p.z); if (!c && d < 850 && !W.title && !W.mis.cine) { c = this.c = W.cars.add(new Car('faehre', p.x, p.z, p.yaw, [1, 1, 1], 0)); c.mode = 'ki'; c.keep = c.locked = c.god = 1; c.klau = 0; c.bahn = () => { }; if (!M.schiffe.includes(c)) M.schiffe.push(c); this.auf = p.ort === null ? 0 : 1; this.ort = p.ort; } else if (c && d > 1000) { W.cars.remove(c); c = this.c = null; }
    if (c) { const g = c.g.wand, los = p.ort === null, w = clamp((los ? Math.min(uhr.t() % (HALT + FAHRT) - HALT, p.rest) : 0) / 7); c.vx = dt > 0 ? (p.x - c.x) / dt : 0; c.vz = dt > 0 ? (p.z - c.z) / dt : 0; if (c.v > 40) c.vx = c.vz = 0; c.x = p.x; c.z = p.z; c.yaw = p.yaw; c.hp = 100; c.lights = 1; const h = [-9, 0, 9].map(k => hoehe(p.x + Math.sin(p.yaw) * k, p.z + Math.cos(p.yaw) * k)); c.y = w * .22 * clamp((h[0] + h[1] + h[2]) / 3, -1, 1); c.pitch = w * .12 * Math.atan2(h[0] - h[2], 18); c.roll = 0;
      const zu = los || p.rest < 4; this.auf = clamp(this.auf + (zu ? -dt : dt) / 2.5); g[6][5] = g[7][5] = this.auf > .6 ? -9 : D + 1.4; g[7][5] = this.auf > .6 && p.ort === 0 ? -9 : D + 1.4; g[6][5] = this.auf > .6 && p.ort === 1 ? -9 : D + 1.4;
      if (los && c.v > 2 && d < 260) { this.gt = (this.gt || 0) + dt; if (this.gt > .05) { this.gt = 0; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), r = p.zu ? -1 : 1; for (const q of [-3.4, 3.4]) W.fx.gischt(c.x + s * r * (L - 1) + k * q, .25, c.z + k * r * (L - 1) - s * q, k * q * .4, 1.1, -s * q * .4, 1, .26, 1.5, .8, 4); for (const q of [-1, 1]) W.fx.gischt(c.x - s * r * (L - 3) + k * q * 5.4, .2, c.z - k * r * (L - 3) - s * q * 5.4, k * q * 1.8, 1, -s * q * 1.8, .7, .18, 1.1, .8, 6); } }
      const an = this.anBord(); if (an && !this.war && !los) W.hud.toast(`Willkommen an Bord! Abfahrt nach ${p.zu ? 'Isla Dorada' : 'Port Safran'} in ${dauer(p.rest)}`, 5); this.war = an; if (this.ort !== p.ort) { this.ort = p.ort; if (d < 160) W.audio.horn(c.x, c.z); if (an) W.hud.toast(los ? `Leinen los! Ankunft in ${p.zu ? 'Isla Dorada' : 'Port Safran'} in ${dauer(p.rest)}` : p.ort ? 'Angekommen auf Isla Dorada' : 'Angekommen in Port Safran', 5); }
    } else this.war = false;
    if (this.f && P.car !== this.f.c) this.flug(dt);
  }
  // ---- Flug
  flieg(k) {
    const W = this.W, P = W.player, l = LINIEN[k], w = l.W, a = w[0], b = w[3]; W.control = false; W.hud.fade(1, .4); W.later(.6, () => { for (const q of [...W.cars.list]) if (q !== P.car && !q.rp && !q.net && Math.abs(q.x - a[0]) < 16 && Math.abs(q.z - a[2]) < 230 && Math.abs(q.x - (k === 'dorada' ? P2.x : P3.x)) < 11) W.cars.remove(q);
      const c = W.cars.add(new Car('kormoran', a[0], a[2], Math.atan2(b[0] - a[0], b[2] - a[2]), [.93, .9, .82])); c.free = c.keep = c.linie = 1; c.klau = 0; c.bahn = (_, h) => { if (P.car === c) this.flug(h); }; P.leave(true); P.enter(c); this.f = { c, k, l, s: 0, v: 0, t: 0, ly: c.yaw, g: w[w.length - 1][3] }; W.cam3.snap(); W.hud.lc = c; W.pflug.einladen(c); W.control = true; W.hud.fade(0, .7); W.hud.toast(`Dorada Air nach ${l.n}. Schau dich ruhig um!`, 5); });
  }
  flug(dt) {
    const f = this.f; if (!f) return; const W = this.W, P = W.player, c = f.c; f.t += dt; if (c.gone || c.hp <= 0) { this.f = null; c.bahn = null; return; }
    if (f.t > 1.6) f.v = Math.min(f.v + 9 * dt, f.s > 60 ? 46 : 60, Math.sqrt(Math.max(1, 2 * 5.2 * (f.g - f.s)))); f.s += f.v * dt; const [x, y, z] = auf(f.l.W, f.s), [x1, y1, z1] = auf(f.l.W, Math.min(f.g, f.s + 9)), [x0, y0, z0] = auf(f.l.W, Math.max(0, f.s - 5)), l = Math.hypot(x1 - x0, z1 - z0) || 1; c.vx = (x - c.x) / Math.max(dt, .001); c.vz = (z - c.z) / Math.max(dt, .001); c.vy = (y - c.y) / Math.max(dt, .001);
    const yaw = Math.atan2(x1 - x0, z1 - z0), yr = wrap(yaw - f.ly) / Math.max(dt, .001); f.ly = yaw; const e = 1 - Math.exp(-3 * dt), luft = y > 4.9; c.yr += (clamp(yr, -1, 1) - c.yr) * e; c.x = x; c.y = y; c.z = z; c.yaw = yaw; c.pitch += (-Math.atan2(y1 - y0, l) * .8 - (luft && y < 22 ? .05 : 0) - c.pitch) * e; c.roll += ((luft ? clamp(-c.yr * 2.4, -.6, .6) : 0) - c.roll) * e; c.fp = c.pitch; c.fly = luft; c.air = luft ? 1 : 0; c.fv = f.v; c.thr = f.s < f.g - 210 ? .8 : 0; c.brk = 0; if (luft && !f.oben) f.oben = 1; if (!luft && f.oben === 1) { f.oben = 2; W.audio.tire?.(); }
    if (P.car !== c) { /* abgesprungen: die Maschine fliegt allein weiter */ if (f.s >= f.g - 1 || dist2(c.x, c.z, P.x, P.z) > 400) { W.cars.remove(c); this.f = null; } return; }
    if (f.s >= f.g - 1.2) this.ende();
  }
  ende(kurz) { const f = this.f, W = this.W, P = W.player; if (!f || f.zu) return; f.zu = 1; const [x, z] = f.l.nach; W.control = false; W.hud.fade(1, .45); W.later(.75, () => { this.f = null; if (P.car === f.c) P.leave(true); f.c.bahn = null; W.cars.remove(f.c); P.place(x, z, Math.PI / 2); W.cam3.snap(); W.control = true; W.hud.fade(0, .7); W.hud.toast(`Willkommen auf ${f.l.n}!`, 4); W.save(0); }); void kurz; }
}
const e_ = new THREE.Euler(), q_ = new THREE.Quaternion(), m_ = new THREE.Matrix4(), v_ = new THREE.Vector3(), u_ = new THREE.Vector3();
