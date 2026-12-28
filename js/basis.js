// Militaerbasis der Inselwehr an der Nordkueste: Gelaende, Zaun, Gebaeude, Fahrzeuge und Wachen. Modelle: tools/make_basis.py
import { clamp, lerp, dist2, rng, smooth } from './util.js';
import * as M from './world_map.js';
import { SPEC, Car } from './vehicles.js';
export const BASIS = { x: -256, z: -667, y: 6, hx: 50, hz: 32, tor: [-222.4, -635] };
const B = BASIS, OLIV = [.085, .1, .045], EINFAHRT = [[-222.4, -634], [-222.4, -614]];
const rand = (x, z) => Math.hypot(Math.max(Math.abs(x - B.x) - B.hx, 0), Math.max(Math.abs(z - B.z) - B.hz, 0)), drin = (x, z) => Math.abs(x - B.x) < B.hx - .5 && Math.abs(z - B.z) < B.hz - .5;
/** Abstellplaetze: [Art, x, z, Drehung]; die Arten stehen erst in SPEC, wenn die Fahrzeuge fahrbar sind, bis dahin stehen sie als Modell da */
const WAGEN = [['mlaster', -29, 7, 0], ['mlaster', -24, 7, 0], ['mlaster', -19, 7, 0], ['panzerwagen', -8, 8, 0], ['panzerwagen', -3, 8, 0], ['panzer', -38, -21, 0], ['panzer', -31, -21, 0]];
const POSTEN = [[29.6, 28.2, 0], [38.6, 27, 0], [21, 12, -1.2], [-14, 2, .6], [30, -9, 2.4], [-43, 11, 1.4]], RUNDE = [[[-46, 14], [-46, -4], [-14, -4], [14, 1], [14, 16], [-14, 15]], [[44, 20], [44, -26], [14, -7], [30, 4]]], TUERME = [[-46.4, 28.4, 0], [-46.4, -28.4, 0], [46.4, -28.4, Math.PI]];
export function militaerbasis({ put, props, GB, lampsAt }) {
  const { H, N, HALF, CELL } = M, I = v => Math.round((v + HALF) / CELL), T = M.terrainH, q = rng(6021), y = B.y, X = B.x, Z = B.z, nb = [], [E0, E1] = EINFAHRT, yS = T(E1[0], E1[1]), alt = new Map();
  const zufahrt = (x, z) => { const t = clamp((z - E0[1]) / (E1[1] - E0[1])); return [Math.max(Math.abs(x - E0[0]) - 4.5, 0, z - E1[1]), lerp(y, yS, smooth(0, 1, t))]; }, gebiet = (x, z) => rand(x, z) < 12 || x > E0[0] - 14 && x < E0[0] + 14 && z < E1[1] + 2 && z > E0[1];
  const PFL = /^(rock|shrub|oleander|pine|olive|cypress|plane|palm|busch|rooi|farn|mohn|wiesenbl|blum|grass|vine|dstein|heu)/;
  for (const k in props) if (PFL.test(k)) { props[k] = props[k].filter(p => rand(p.x, p.z) > 2 + (k === 'rock' ? p.s * 1.7 : 0) && !(Math.abs(p.x - E0[0]) < 6.5 && p.z > E0[1] - 2 && p.z < E1[1] + 3)); for (const p of props[k]) if (gebiet(p.x, p.z)) alt.set(p, T(p.x, p.z)); }
  M.near(X, Z, 64, nb); for (const b of nb) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; if (b.x1 - b.x0 < 6 && b.z1 - b.z0 < 6 && (rand(x, z) < 2.5 || Math.abs(x - E0[0]) < 6.5 && z > E0[1] && z < E1[1])) b.off = true; }
  for (let j = I(Z - B.hz - 16); j <= I(E1[1] + 3); j++) for (let i = I(X - B.hx - 16); i <= I(X + B.hx + 16); i++) { const o = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, d = rand(x, z), str = smooth(1.5, 5, M.roadDist(x, z)); H[o] = lerp(H[o], y, (1 - smooth(2.5, 11.5, d)) * str); const [w, h] = zufahrt(x, z); if (z > E0[1] - 1) H[o] = lerp(H[o], h, (1 - smooth(.5, 5, w)) * smooth(0, 2.5, M.roadDist(x, z))); }
  for (const [p, h] of alt) p.y += T(p.x, p.z) - h; M.addKahl(X - B.hx, Z - B.hz, X + B.hx, Z + B.hz); M.addKahl(E0[0] - 4.5, E0[1], E0[0] + 4.5, E1[1] + 2);
  // Boden: Beton im Hof, Asphalt auf den Fahrwegen, Zufahrt folgt dem Hang
  const feld = (x0, z0, x1, z1, lay, h) => { const o = GB.c, n = Math.max(1, Math.round((x1 - x0) / 12)), m = Math.max(1, Math.round((z1 - z0) / 12)); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = X + lerp(x0, x1, i / n), z = Z + lerp(z0, z1, j / m); GB.p.push(x, y + h, z); GB.n.push(0, 1, 0); GB.g.push(lay, 0, 0, 1); GB.u.push(x, z); GB.c++; } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i, b = a + n + 1; GB.i.push(b, b + 1, a + 1, b, a + 1, a); } };
  feld(-49.6, -31.6, 49.6, 31.6, 2, .05); feld(-49, -9.5, 46, 1.5, 0, .075); feld(28.6, 1.5, 38.1, 32.5, 0, .075); feld(13, -29, 31, -11, 0, .08);
  { let v = null; const n = 16; for (let k = 0; k <= n; k++) { const z = lerp(E0[1] - 1.6, E1[1] + 1.4, k / n), r = []; for (const u of [-4.5, -4, -2, 0, 2, 4, 4.5]) { const x = E0[0] + u; r.push(GB.c++); GB.p.push(x, T(x, z) + (Math.abs(u) > 4.2 ? -.05 : .1), z); GB.n.push(0, 1, 0); GB.g.push(0, 0, 0, 1); GB.u.push(x, z); } if (v) for (let i = 0; i < 6; i++) GB.i.push(r[i], r[i + 1], v[i + 1], r[i], v[i + 1], v[i]); v = r; } }
  const st = (k, x, z, r = 0, dy = 0, s = 1, c = null) => put(k, X + x, y + dy, Z + z, r, s, c), K = (a, b, c, d, u, o, e) => M.addBox(X + a, Z + b, X + c, Z + d, y + u, y + o, e), licht = (x, h, z, n = 1) => lampsAt.push([X + x, y + h, Z + z, 0, n]);
  // Zaun; am Tor bleiben zwoelf Meter offen
  for (let x = -48; x < 50; x += 4) { st('bs_zaun', x, -B.hz, Math.PI); if (x < 26 || x > 38) st('bs_zaun', x, B.hz); } for (let z = -30; z < 32; z += 4) { st('bs_zaun', B.hx, z, Math.PI / 2); st('bs_zaun', -B.hx, z, -Math.PI / 2); }
  K(-50, -32.15, 50, -31.85, -1, 2.9); K(-50, 31.85, 26, 32.15, -1, 2.9); K(38, 31.85, 50, 32.15, -1, 2.9); K(49.85, -32, 50.15, 32, -1, 2.9); K(-50.15, -32, -49.85, 32, -1, 2.9);
  // Tor: Wachhaus, offene Schranke, Schild
  st('bs_tor', 33.6, 31.8, 0); for (const [u, v] of [[-3.4, 38.6], [3.2, 42]]) { const h = T(X + 33.6 + u, Z + v); st('bs_sperre', 33.6 + u, v, 0, h - y); K(32.65 + u, v - .3, 34.55 + u, v + .3, h - y - 1, h - y + .85); } K(26, 29.9, 29.2, 33.7, -1, 3); for (const s of [29.6, 37.6]) M.addPost(X + s, Z + 29.2, .25, y, 5.2); licht(29.6, 2.6, 31.8); licht(33.6, 5.6, 29.8);
  // Hangars: hohl, man kann hineinfahren
  for (const x of [-34.5, -3.5]) { st('bs_halle', x, -20.5); K(x - 13.3, -30.6, x - 12.7, -10.4, -1, 5); K(x + 12.7, -30.6, x + 13.3, -10.4, -1, 5); K(x - 13, -30.7, x + 13, -29.4, -1, 8.4); for (const s of [-1, 1]) { const a = x + s * 10.2, b = x + s * 13; K(Math.min(a, b), -10.75, Math.max(a, b), -10.1, -1, 5.6); } K(x - 13, -10.8, x + 13, -10.2, 5.7, 8.4); licht(x, 6.2, -20.5); licht(x, 5.6, -9.6); }
  // Unterkuenfte, Leitstelle, Zelte
  for (const x of [-32.5, -5.5]) { st('bs_kaserne', x, 24.6, Math.PI); K(x - 12.1, 20, x + 12.1, 29.2, -1, 9); for (const d of [-5.2, 5.2]) { K(x + d - 1.7, 18.6, x + d + 1.7, 20.1, -1, .35); licht(x + d, 2.6, 19); } }
  st('bs_leit', 39, -21.5, 0, 0); K(32, -26.5, 46, -16.5, -1, 5); K(33.2, -25.3, 38.6, -19.9, 4, 10.6); licht(39, 2.5, -15.6);
  for (const x of [15, 22.5]) { st('bs_zelt', x, 25.2, Math.PI); for (const s of [-1, 1]) K(x + s * 2.55 - .1, 21.2, x + s * 2.55 + .1, 29.2, -1, 1.9); K(x - 2.5, 29.05, x + 2.5, 29.3, -1, 2.6); licht(x, 2.2, 25.2); }
  for (const [x, z, r] of TUERME) { st('bs_turm', x, z, r); for (const a of [-1.75, 1.75]) for (const b of [-1.75, 1.75]) M.addPost(X + x + a, Z + z + b, .3, y, 6, { thin: 1 }); K(x - 1.9, z - 1.9, x + 1.9, z + 1.9, 6.1, 7.4); licht(x, 8.4, z); }
  st('bs_tank', -43.5, 5.5, Math.PI / 2); K(-47.2, 1.2, -39.8, 9.8, -1, 3.4); st('bs_fahne', 43, 13); K(42.2, 12.2, 43.8, 13.8, -1, .4); M.addPost(X + 43, Z + 13, .12, y, 11, { thin: 1 });
  // Kleinteile und Stellungen
  for (const [k, x, z, r] of [['bs_kiste', -44, -14, 1.6], ['bs_kiste', 6.6, -27.4, 0], ['bs_kiste', -12, -27.2, .1], ['bs_kiste', 10.6, -8.6, .4], ['bs_kiste', 12.4, 22.6, 1.5], ['bs_kiste', 43.4, 28.6, 0], ['bs_fass', -21, -10.2 + .6, 0], ['bs_fass', -38.6, 11.6, 1], ['bs_fass', 11.6, -25, 2], ['bs_sand', 41.4, 24.8, -.35], ['bs_sand', 25.6, 18, .4], ['bs_sand', 32, -9.6, 2.6], ['bs_sand', -16.4, -9, 0]]) { st(k, x, z, r); const h = k === 'bs_sand' ? 1.1 : k === 'bs_fass' ? .9 : 1, w = k === 'bs_sand' ? .55 : .5; if (k === 'bs_sand') { const c = Math.cos(r), s = Math.sin(r); for (const u of [-.95, 0, .95]) M.addPost(X + x + c * u, Z + z - s * u, w, y, h); } else K(x - 1, z - .8, x + 1, z + .8, -1, h); }
  for (const [x, z, r] of [[-19, 16.6, Math.PI], [9.5, 18, Math.PI], [40, 5, -Math.PI / 2], [-48, -8, Math.PI / 2], [31.6, -29.6, 0]]) { st('bs_licht', x, z, r); M.addPost(X + x, Z + z, .2, y, 9, { thin: 1 }); licht(x + Math.sin(r) * 2, 8.6, z + Math.cos(r) * 2); }
  if (!SPEC.mlaster) for (const [k, x, z, r] of WAGEN) { st(k, x, z, r, .06, 1, OLIV); const g = 1.65 + 0, lang = k === 'mlaster', R = [[lang ? 2.4 : 1.75], [lang ? -1.9 : -1.68]]; for (const [a] of R) for (const s of [-1, 1]) st('wheel3', x + s * 1.02, z + a, s > 0 ? Math.PI * 0 : Math.PI, .61, g); const l = lang ? 3.6 : 2.95; K(x - 1.25, z - l, x + 1.25, z + l, -1, lang ? 3.1 : 2.6); }
}

/** Leben auf der Basis: Fahrzeuge und Soldaten erscheinen, wenn man in der Naehe ist; wer unerlaubt hineingeht, wird erst gewarnt */
export class Basis {
  constructor(W) { this.W = W; this.leute = []; this.wagen = []; this.da = 0; this.warn = 0; this.t = 0; const h = W.hud, f = h.icons; h.icons = () => { const o = f.call(h); o.push({ x: B.tor[0], z: B.tor[1], a: 'basis', n: W.feldzug?.hat('basis') ? 'Militärbasis (gehört dir)' : 'Militärbasis' }); return o; }; }
  soldat(x, z, yaw, o = {}) { const n = this.W.act.npc('guard', B.x + x, B.z + z, yaw, { col: 'watch', armed: 1, hp: 110, sight: 0, basis: 1, ...o }); n.ai = null; n.h.farbe = [0x59613d + 1, 0x4b5335 + 1]; n.h.acc = 0; n.h.helm = 1; this.leute.push(n); return n; }
  an() {
    this.da = 1; for (const [x, z, a] of POSTEN) this.soldat(x, z, a); for (const r of RUNDE) { const n = this.soldat(r[0][0], r[0][1], 0); n.runde = r; n.ri = 0; n.rw = 0; }
    const W = this.W; if (SPEC.mlaster && !this.wagen.some(c => W.cars.list.includes(c))) this.wagen = WAGEN.map(([k, x, z, r]) => { const c = W.cars.add(new Car(k, B.x + x, B.z + z, r, [...OLIV])); c.keep = c.free = 1; return c; });
    if (!W.cars.list.some(c => c.heli && dist2(c.x, c.z, B.x + 22, B.z - 20) < 60)) { const c = W.cars.add(new Car('heli', B.x + 22, B.z - 20, 0, [...OLIV])); c.keep = c.free = c.klau = 1; this.wagen.push(c); }
  }
  aus() { const W = this.W; this.da = 0; this.warn = 0; for (const n of this.leute) if (W.act.npcs.includes(n)) W.act.removeNpc(n); this.leute = []; this.wagen = this.wagen.filter(c => { if (!W.cars.list.includes(c)) return false; if (c === W.player.car || c.own) return false; if (dist2(c.x, c.z, B.x, B.z) < 75) { W.cars.remove(c); return false; } return false; }); }
  alarm() { for (const n of this.leute) if (n.hp > 0 && dist2(n.h.x, n.h.z, this.W.player.x, this.W.player.z) < 75) n.ai = 'fight'; }
  update(dt) {
    const W = this.W, P = W.player, d = dist2(P.x, P.z, B.x, B.z); if (W.raum.an || W.mis.cur) { if (this.da) this.aus(); return; }
    if (!this.da && d < 185) this.an(); else if (this.da && d > 215) this.aus(); if (!this.da) return; if (this.leute.length && !W.act.npcs.includes(this.leute[0]) && this.leute[0].hp > 0) { this.leute = this.leute.filter(n => W.act.npcs.includes(n)); if (!this.leute.length) { this.da = 0; return; } }
    const hoch = P.car?.fly && P.y > B.y + 25, innen = drin(P.x, P.z) && !hoch && !P.dead && !W.resp && !W.einsatz.an && !W.jobs?.d?.J.mil && !W.feldzug?.hat('basis');
    if (W.einsatz.an) { /* unter eigener Leitung gibt es keinen Alarm, und danach faengt alles frisch an */ this.los = this.warn = 0; for (const n of this.leute) n.hm = Math.min(110, n.hp); }
    if (innen) { const v = this.warn; this.warn += dt; if (!v) { W.hud.toast('Militärischer Bereich! Kehr sofort um.', 4); W.audio.alert(); } if (v < 6 && this.warn >= 6 && !this.los) { this.los = 1; W.act.crime(5, 5); W.hud.toast('Die Inselwehr greift ein!', 3); this.alarm(); } } else if (this.warn) { this.warn = Math.max(0, this.warn - dt * .5); if (!this.warn) this.los = 0; }
    if (!this.los && !W.einsatz.an && !W.feldzug?.hat('basis') && this.leute.some(n => n.hp < (n.hm ?? 110))) { this.los = 1; this.warn = Math.max(this.warn, 6); W.act.crime(4, 5); this.alarm(); }
    const boese = this.los && !W.einsatz.an && (W.act.level > 0 || innen);
    for (const n of this.leute) { if (n.hp <= 0) continue; if (n.ai === 'fight') { if (!boese || dist2(n.h.x, n.h.z, B.x, B.z) > 90) { n.ai = null; n.h.aim = 0; n.go = { x: n.home.x, z: n.home.z, yaw: n.home.yaw, v: 2.4 }; } continue; } if (boese && dist2(n.h.x, n.h.z, P.x, P.z) < 60) { n.ai = 'fight'; n.go = null; continue; } if (n.runde && !n.go) { n.rw -= dt; if (n.rw < 0) { n.ri = (n.ri + 1) % n.runde.length; const q = n.runde[n.ri]; n.go = { x: B.x + q[0], z: B.z + q[1], v: 1.35 }; n.rw = 1.5 + Math.random() * 3; } } else if (!n.runde && !n.go) { n.h.anim = 'idle'; n.h.speed = 0; } }
  }
}
