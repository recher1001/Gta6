// Eigenes Militaer von Isla Fortaleza, dunkelrot mit Gold: Basis im Frachthof des Flughafens, Boote fahren Streife um die Insel, Hubschrauber und Jet kreisen darueber.
// Wer die Insel trotz Warnung nicht verlaesst (abwehr.js), wird gejagt, auch weit weg: Das Transportflugzeug fliegt hinterher und wirft ueber Land Panzer, Lastwagen und Soldaten ab, ueber Wasser Kampfboote. Bewohner koennen die Jagd am Handy befehlen. Modelle: tools/make_inselwehr.py
// Jeder rechnet seine eigene Jagd selbst (act.hetze, von 'insel'); im Netz steht nur, wo das Flugzeug gerade ist (iw), damit es alle sehen. Befehl: iw:<Ziel>:<Kennzahl>, Antwort ix:<Absender>:<Grund>.
import * as M from './world_map.js'; import { imRaum } from './abwehr.js';
import { A } from './assets.js'; import { Pool } from './props.js'; import { modelMaterial } from './materials.js';
import { Car, fest } from './vehicles.js'; import { Human } from './humans.js'; import { RouteAI } from './actors.js';
import { TRUPP, kleiden } from './fahndung.js'; import { ARMS } from './arms.js';
import { clamp, dist2, wrap, damp, dampA } from './util.js';
const R = Math.random, PI = Math.PI, Y = 4.4, X0 = 1030, Z0 = -1290, JAGD = 150, RUHE = 75, FLUG = 78;
export const LACK = [.078, .004, .007], STOFF = [0x641218, 0x43090e];
/** Trupps der Inselwehr: wie das Militaer, nur besser ausgebildet und in eigener Farbe */
const WEHR = { militaer: { ...TRUPP.militaer, lack: LACK, stoff: STOFF, hp: 380 }, panzer: { ...TRUPP.panzer, lack: LACK } };
/** gehoert die laufende Jagd der Inselwehr? */ export const inselJagd = W => !!W.act?.hetze?.insel;
/** Platz des geparkten Transportflugzeugs (Nase nach Westen) und der Fahrzeuge davor */
/** Befehlsstand zwischen den Kasernen: hier steuern die Bewohner alles wie in der Handy-App */ const PULT = { x: 999, z: -1493 };
export const PARK = { x: 952, z: -1436 };
const WAGEN = [['panzer', 1014, -1462, -PI / 2], ['panzer', 1014, -1450, -PI / 2], ['panzer', 1014, -1422, -PI / 2], ['mlaster', 1030, -1486, 0], ['mlaster', 1024, -1486, 0], ['mlaster', 1018, -1410, -PI / 2], ['panzerwagen', 1018, -1402, -PI / 2],
  /* im Laderaum */ ['schnellboot', 943.5, -1436, PI / 2, 1], ['panzer', 953, -1436, PI / 2, 1], ['panzer', 961, -1436, PI / 2, 1]];
const WACHE = [[979, -1441, PI / 2], [979, -1431, PI / 2], [990, -1489, 0], [982, -1489, 0], [1006, -1436, PI / 2, 1], [1000, -1475, 0, 1], [921, -1452, -PI / 2], [921, -1420, -PI / 2], [1008, -1456, -PI / 2], [1008, -1428, -PI / 2]];
/** Streife der Boote rund um die Insel */
const KURS = [[540, -1590], [560, -1604], [820, -1606], [1120, -1604], [1520, -1590], [1562, -1540], [1564, -1290], [1560, -1060], [1500, -985], [1420, -905], [1080, -905], [980, -962], [600, -962], [546, -1000], [544, -1090], [541, -1240], [548, -1400]];
const LG = KURS.map((p, i) => dist2(p[0], p[1], ...KURS[(i + 1) % KURS.length])), RUND = LG.reduce((a, b) => a + b);
const kurs = s => { s = (s % RUND + RUND) % RUND; let i = 0; while (s > LG[i]) s -= LG[i++]; const a = KURS[i], b = KURS[(i + 1) % KURS.length], k = s / LG[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
const nass = P => P.car?.boat && !P.car.fly || P.state === 'swim', offen = (x, z) => M.terrainH(x, z) < -1.7;
/** Kasernen, Flagge, Zaun und das Transportflugzeug: feste Teile (flughafen.js) */
export function basisBau({ put, bau, mast, lampsAt, frei }) {
  { const b = bau(PARK.x, PARK.z, Y + .05, 3), { K, l } = b; b.stell('iwflug'); for (const q of [-1, 1]) { K(q * 3.05, -13, q * 3.6, 14, 1.5, 7.6); K(q * 2.9, -5.2, q * 4.1, 5.2, 0, 2.9); K(q * .4, -23, q * .4 + .1, -16, 9, 15); K(q * 4, -3.4, q * 14, 5.4, 7, 8.6); for (const x of [8, 14.6]) K(q * x - 1.25, x < 9 ? 1.6 : -1.2, q * x + 1.25, x < 9 ? 6.9 : 4, 4.8, 7.3); } K(-3.4, 13, 3.4, 23, 1.6, 7.8); K(-3.5, -13, 3.5, 14, 7.6, 8.2); K(-.7, 16.2, .7, 17.7, 0, 2); b.deck(-2.95, -13, 2.95, 13, 2.1); for (let i = 0; i < 11; i++) b.deck(-2.7, -13 - (i + 1) * .6, 2.7, -13 - i * .6, 2.1 - (i + .5) * .18); for (const z of [-9, -1, 7]) l(0, 6.4, z, 0); frei.push([PARK.x, PARK.z, 30]); }
  for (const [x, z] of [[986, -1497], [1012, -1501]]) { const b = bau(x, z, Y + .05, 0), { K, l } = b; b.stell('iwhaus'); K(-10, -4.5, 10, 4.5, -1, 4.6); K(-4.1, 5.5, -3.9, 5.7, 0, 3.6); K(-1.1, 5.5, -.9, 5.7, 0, 3.6); l(-2.5, 3.4, 5, 0); frei.push([x, z, 13]); }
  { const b = bau(PULT.x, PULT.z, Y + .05, 0), { K, l } = b; b.stell('iwpult'); K(-2, -1.3, 2, -.36, 0, 1.5); K(-2.5, -2, 2.5, -1.8, 0, 2.8); for (const q of [-1, 1]) { K(q * 2.4 - .1, -1.9, q * 2.4 + .1, .2, 0, 1.1); K(q * 2.4 - .1, 1.73, q * 2.4 + .1, 1.93, 0, 2.8); } K(-2.8, -2.2, 2.8, 2.3, 2.78, 3); l(0, 2.6, 0, 0); frei.push([PULT.x, PULT.z, 5]); }
  put('iwfahne', 999, Y + .05, -1479, .6); M.addPost(999, -1479, .3, Y, 11); put('iwfahne', 912, Y + .05, -1428, .6); M.addPost(912, -1428, .3, Y, 11);
  for (let z = -1510; z < -1374; z += 4) if (Math.abs(z + 1440) > 8) { put('bs_zaun', 909, Y, z + 2, -PI / 2); } M.addBox(908.85, -1510, 909.15, -1448, Y - 1, Y + 2.9); M.addBox(908.85, -1430, 909.15, -1374, Y - 1, Y + 2.9); for (let x = 909; x < 1038; x += 4) if (x < 1000 || x > 1014) put('bs_zaun', x + 2, Y, -1374, 0); M.addBox(909, -1374.15, 1001, -1373.85, Y - 1, Y + 2.9); M.addBox(1013, -1374.15, 1037, -1373.85, Y - 1, Y + 2.9);
  for (const z of [-1446, -1432]) { put('bs_sperre', 909, Y, z, PI / 2); M.addBox(908.7, z - 1, 909.3, z + 1, Y - 1, Y + .9); } mast(1000, -1450, -PI / 2); mast(1000, -1412, -PI / 2); lampsAt.push([999, Y + 1, -1478, 0]);
}
export class Inselwehr {
  constructor(W) { this.W = W; this.B = []; this.S = []; this.L = []; this.f = null; this.F = []; this.t = 0; this.ruhe = 0; this.nr = 0; this.von = new Map(); W.shops.push({ x: PULT.x, z: PULT.z + .7, typ: 'festung', fk: 'abwehr', k: 'I', n: 'Inselwehr', u: 'Wer darf auf die Insel, wen jagen wir', c: '#ff6a5a', d: 1 }); const s = W.e.scene, m = modelMaterial(); this.p = { wal: new Pool(s, A.geo.iwflug, m, 4), schirm: new Pool(s, A.geo.iwschirm, m, 14) }; for (const k in this.p) { this.p[k].begin(); this.p[k].end(); } this.e = new Float32Array(16); }
  get freund() { return this.W.abwehr.bewohner; }
  // ---- Leben auf der Basis
  weg() { const W = this.W; for (const u of this.B) if (!u.c.gone && u.c !== W.player.car) W.cars.remove(u.c); for (const u of this.S) { for (const q of u.hs) W.humans.remove(q[0]); if (!u.c.gone && u.c !== W.player.car) W.cars.remove(u.c); } for (const n of this.L) if (n && W.act.npcs.includes(n)) W.act.removeNpc(n); this.B = []; this.S = []; this.L = []; this.da = 0; }
  kommt() {
    const W = this.W, fr = this.freund, klein = W.q.small; this.da = 1;
    WAGEN.forEach(([k, x, z, yaw, drin], i) => { if (klein && i % 2 && !drin || W.cars.list.some(c => dist2(c.x, c.z, x, z) < 5)) return; const c = W.cars.add(new Car(k, x, z, yaw, [...LACK], drin ? Y + 2.2 : undefined)); if (drin) { c.mode = 'net'; if (c.boat) c.y += .9; } c.keep = c.free = 1; c.klau = fr || drin ? 0 : 1; this.B.push({ c, x, z }); });
    WACHE.forEach(([x, z, yaw, geht], i) => { if (klein && i % 2) return; const n = W.act.npc('m' + (2 + i % 3), x, z, yaw, { armed: 1, wa: 6, hp: 380, sight: 0, y: Y + 1, keep: 1, friend: fr ? 1 : 0, voll: 380 }); kleiden(n, WEHR.militaer); n.heim = [x, z, yaw]; n.geht = geht; n.i = i; if (!fr) n.onDown = () => W.act.crime(1, 3); this.L.push(n); });
    const neu = (k, art, s, y) => { const [x, z] = kurs(s), [a, b] = kurs(s + 20), c = W.cars.add(new Car(k, x, z, Math.atan2(a - x, b - z), [...LACK], y)); c.keep = c.lights = c.heer = 1; c.klau = fr ? 0 : 1; const u = { c, art, s, w: s / RUND * 6.28, hs: [], n: { cd: 1, bu: 0 } }; if (art === 'boot') { c.mode = 'ki'; c.flotte = 1; c.rund = 1800; /* die Nordwestecke liegt jenseits der Weltgrenze */ } else { c.mode = 'net'; c.fly = true; c.thr = 1; c.rot = 1; } this.S.push(u); return u; };
    for (let i = 0, n = klein ? 2 : 4; i < n; i++) neu(i % 2 ? 'schnellboot' : 'patrouille', 'boot', RUND * i / n, 0); neu('hornisse', 'heli', 0, Y + 48); if (!klein) for (const s of [0, 90]) neu('jet', 'jet', s, Y + 130);
  }
  /** Boote und Flieger ziehen ihre Runde; auf Eindringlinge schiessen sie */
  streife(dt, feind) {
    const W = this.W, P = W.player; for (const u of [...this.S]) {
      const c = u.c, weg = () => { for (const q of u.hs) W.humans.remove(q[0]); this.S.splice(this.S.indexOf(u), 1); }; if (c.gone || c === P.car) { c.heer = c.flotte = 0; weg(); continue; } if (c.hp <= 0 || c.sunk) { c.keep = c.flotte = 0; if (c.boat && !c.boom) { c.boom = 1; W.boom(c); } c.mode = 'loose'; c.lt = 0; c.fly = false; weg(); continue; }
      const d = dist2(c.x, c.z, P.x, P.z); if (u.art === 'boot') {
        if (d < 130 && !u.hs.length) for (const p of c.kind === 'schnellboot' ? [[0, .56, 1.5, 'idle', 1], [0, .72, -.72, 'sit', 0]] : [[0, 1.36, 2.5, 'idle', 1]]) { const h = W.humans.add(new Human('m2', c.x, 1.4, c.z, c.yaw, { av: 'm2' })); kleiden({ h }, WEHR.militaer); u.hs.push([h, ...p]); } else if (d > 170 && u.hs.length) { for (const q of u.hs) W.humans.remove(q[0]); u.hs = []; }
        for (const [h, x, y, z, an] of u.hs) { fest(c, h, x, y, z); h.anim = an; h.speed = 0; h.aim = 0; } const [px, pz] = kurs(u.s); if (dist2(c.x, c.z, px, pz) < 55) u.s += dt * 17; const [zx, zz] = kurs(u.s), los = feind && nass(P) && d < 170 && offen(P.x, P.z); W.frachter.steuer(c, los ? P.x : zx, los ? P.z : zz, los ? d < 30 ? 6 : 20 : clamp(dist2(c.x, c.z, zx, zz) * .4, 3, 17), dt);
      } else {
        const heli = u.art === 'heli', nah = feind && d < 420, cx = nah && heli ? P.x : X0, cz = nah && heli ? P.z : Z0, r = heli ? nah ? 34 : 250 : 390, v = heli ? nah ? 16 : 30 : 82; u.w += v / r * dt * (heli ? 1 : -1); const x = cx + Math.sin(u.w) * r * (heli && nah ? 1 : 1.25), z = cz + Math.cos(u.w) * r * (nah && heli ? 1 : .72), dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l * 1.4, v * 1.5), ty = Math.max(M.groundH(c.x, c.z) + 22, heli ? Y + 46 : Y + 125 + (u.s ? 9 : 0)), alt = c.yaw;
        c.vx = dx / l * s; c.vz = dz / l * s; c.vy = clamp(ty - c.y, -14, 14); c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.yaw = dampA(c.yaw, nah && heli ? Math.atan2(P.x - c.x, P.z - c.z) : Math.atan2(c.vx, c.vz), 3, dt); c.roll = damp(c.roll, heli ? 0 : clamp(-wrap(c.yaw - alt) / Math.max(dt, .001) * 1.4, -.9, .9), 4, dt); c.pitch = heli ? .06 : 0; c.fv = s; if (heli) c.prop = (c.prop || 0) + 32 * dt;
      }
      if (feind && d < (c.fly ? 95 : 120)) this.schuss(u, c, dt, c.fly ? -.6 : 1.8);
    }
  }
  schuss(u, c, dt, h) { const W = this.W, P = W.player, n = u.n; if ((n.cd -= dt) > 0 || P.dead || W.time < W.act.free || c.s.jet) return; const von = { x: c.x, y: c.y + h, z: c.z, yaw: Math.atan2(P.x - c.x, P.z - c.z) }; if (!n.bu && !W.act.los(von, { x: P.x, y: P.y + 1, z: P.z })) { n.cd = .4; return; } n.bu = n.bu > 0 ? n.bu - 1 : 6; n.cd = n.bu ? .11 : 1.6 + R(); W.act.shoot(von, P.x + (R() - .5) * 3 + P.vx * .2, P.y + 1 + (R() - .5), P.z + (R() - .5) * 3 + P.vz * .2, { car: c, cop: 1 }, ARMS[4]); }
  wache(dt, feind) { for (const n of this.L) { if (n.hp <= 0 || !this.W.act.npcs.includes(n)) continue; const h = n.h; if (feind && dist2(h.x, h.z, this.W.player.x, this.W.player.z) < 80) { if (n.ai !== 'fight') { n.ai = 'fight'; n.go = null; } continue; } if (n.ai) { n.ai = null; h.aim = 0; h.guard = 0; } if (n.go) continue; if ((n.w = (n.w ?? 2 + n.i) - dt) > 0) { h.anim = 'idle'; h.speed = h.sv = 0; continue; } n.w = 5 + R() * 7; n.hin = !n.hin; const [x, z, yaw] = n.heim; if (n.geht || dist2(h.x, h.z, x, z) > 1.5) n.go = n.geht && n.hin ? { x, z: z + (n.i % 2 ? 26 : -26) * (z < -1460 ? 1.6 : 1), yaw: yaw + PI, v: 1.6 } : { x, z, yaw, v: 1.6 }; } }
  // ---- rote Sterne (hud.js)
  /** Warnung laeuft: so viele rote Sterne sind schon voll, 0 ohne Warnung */
  warnt() { const A = this.W.abwehr, k = A.w0 && A.w > 0 ? A.w / 12 : A.vt > 0 ? 1 - A.vt / 15 : 0; return k > 0 ? Math.min(5, 1 + Math.floor(k * 5)) : 0; }
  /** kommen die Sterne gerade von der Insel? */
  rot() { const P = this.W.player; return inselJagd(this.W) || !this.W.abwehr.ich && imRaum(P.x, P.z, 45); }
  // ---- Jagd
  /** gibt 0 zurueck, wenn es losgeht, sonst den Grund */
  jage(name) {
    const W = this.W, H = W.act, P = W.player, k = W.q.small; if (W.title || W.mis.cur || W.job || W.jobs?.d || W.wett?.an || W.fangen?.an || W.raum.an || W.reise?.f || W.pflug?.f) return 1; if (H.hetze || W.einsatz?.an) return 2; if (P.dead || W.resp || W.time < (H.ruhe || 0) || W.time < this.ruhe) return 3;
    H.setLevel(5); H.hetze = { von: 'insel', insel: 1, bits: 0, w: { militaer: k ? 2 : 4, panzer: k ? 2 : 3 }, m: k ? 10 : 22, h: k ? 1 : 2, j: k ? 1 : 2, leute: 0, s: .5, bis: W.time + JAGD, ab: () => ({ x: M.PISTE2.x, z: -1240, y: Y + 70, yaw: Math.atan2(P.x - M.PISTE2.x, P.z + 1240) }) }; this.ruhe = W.time + JAGD + RUHE; H.ct = 0;
    const F = M.PISTE2, yaw = Math.atan2(P.x - F.x, P.z + 1200), d = dist2(P.x, P.z, F.x, -1200), vor = Math.max(0, d - 520); /* wer weit weg ist, wartet nicht minutenlang */ this.f = { x: F.x + Math.sin(yaw) * vor, z: -1200 + Math.cos(yaw) * vor, y: Y + 60, yaw, roll: 0, pitch: 0, v: 60, hp: k ? 1500 : 2200, t: 0, nt: 0, n: 0 };
    W.audio.radio(); W.audio.alert(); W.hud.banner('Die Inselwehr jagt dich!', 'Das große Transportflugzeug ist unterwegs'); W.hud.toast(name ? `${name} schickt dir die Inselwehr hinterher. Lauf!` : 'Du bist der Insel zu nahe gekommen. Jetzt verfolgen sie dich überall hin!', 6); return 0;
  }
  befehl(o) { const W = this.W; if (!this.freund) return; W.net.note(`iw:${o.id}:${++this.nr}${R().toString(36).slice(2, 5)}`); W.net.send(true); W.audio.radio(); W.hud.toast(`Befehl raus: Die Inselwehr jagt ${o.name}.`, 4); }
  netz(o, a) {
    const W = this.W; if (a[1] !== W.net.me) return; if (a[0] === 'ix') { const k = a[2] | 0; W.hud.toast(k ? [, `${o.name} hat gerade zu tun. Versuch es gleich noch mal.`, `${o.name} wird schon gejagt.`, `${o.name} ist gerade erst entkommen.`][k] || '' : `Das Transportflugzeug fliegt zu ${o.name}!`, 4); return; }
    if (!W.abwehr.herr(o.echt) || this.freund) return; const k = (this.von.get(o.id) || 0) > W.time ? 3 : this.jage(o.name); if (!k) this.von.set(o.id, W.time + 240); W.net.note(`ix:${o.id}:${k}:${++this.nr}${R().toString(36).slice(2, 5)}`);
  }
  /** freie Stelle zum Landen: vor der Figur, flach, ohne Haus und Wagen */
  platz(r) {
    const W = this.W, P = W.player, v = P.car ? 3.2 : 0; for (let i = 0; i < 30; i++) { const a = R() * 6.28, d = 20 + R() * 34 + i * .8, x = P.x + (P.vx || 0) * v + Math.sin(a) * d, z = P.z + (P.vz || 0) * v + Math.cos(a) * d, h = M.terrainH(x, z); if (h < .5 || Math.abs(x) > 1600 || Math.abs(z) > 1600 || dist2(x, z, P.x, P.z) < 13) continue; if (Math.max(...[[4, 0], [-4, 0], [0, 4], [0, -4]].map(q => Math.abs(M.terrainH(x + q[0], z + q[1]) - h))) > 1.3 || Math.abs(M.groundH(x, z) - h) > .6 || M.pushOut({ x, z }, r, h + .3, h + 3) || W.cars.list.some(c => dist2(c.x, c.z, x, z) < r + 5) || this.F.some(q => dist2(q.x, q.z, x, z) < 8)) continue; return { x, z, y: M.groundH(x, z) }; } return null;
  }
  see() { const W = this.W, P = W.player, v = P.car ? 3 : 0; for (let i = 0; i < 24; i++) { const a = R() * 6.28, d = 45 + R() * 40, x = P.x + (P.vx || 0) * v + Math.sin(a) * d, z = P.z + (P.vz || 0) * v + Math.cos(a) * d; if (offen(x, z) && [[14, 0], [-14, 0], [0, 14], [0, -14]].every(q => offen(x + q[0], z + q[1])) && !M.pushOut({ x, z }, 7, .2, 3) && !W.cars.list.some(c => c.boat && dist2(c.x, c.z, x, z) < c.L + 12)) return { x, z, y: 0 }; } return null; }
  /** was als Naechstes aus der Ladeluke rollt */
  naechstes() {
    const W = this.W, H = W.act, P = W.player, h = H.hetze, k = W.q.small; if (P.car?.fly || W.raum.an || W.versteck.an || H.lost > 6 || this.F.length > (k ? 7 : 12)) return null;
    if (nass(P)) { const da = W.frachter.L.filter(u => u.iw && !u.fort && u.c.hp > 0).length + this.F.filter(q => q.boot).length; if (da >= (k ? 2 : 4)) return null; const o = this.see(); return o && { ...o, boot: 1, k: da % 2 ? 'patrouille' : 'schnellboot' }; }
    const z = a => H.cops.filter(u => u.art === a && u.c.hp > 0).length + this.F.filter(q => q.art === a).length, L = Object.keys(h.w).filter(a => z(a) < h.w[a]), men = [...H.cops, ...H.rest].reduce((n, u) => n + u.men.filter(q => q.hp > 0).length, 0) + this.F.filter(q => q.h).length;
    if (men < h.m - 3 && (this.f.n % 3 === 2 || !L.length)) { const o = this.platz(1); return o && { ...o, mann: 1 }; } if (!L.length) return null; const art = L[this.f.n % L.length], o = this.platz(art === 'panzer' ? 3.4 : 2.6); return o && { ...o, art };
  }
  wurf(q) {
    const W = this.W, f = this.f, s = Math.sin(f.yaw), c = Math.cos(f.yaw), x = f.x - s * 19, z = f.z - c * 19, y = f.y + .5, rein = (o, dx = 0) => { const g = { ...q, ...o, x: q.x + dx, x0: x, y0: y, z0: z, t: 0, T: Math.max(3.4, (y - q.y) / 15), a: R() * 6.28, yaw: f.yaw + PI }; this.F.push(g); return g; };
    if (q.mann) { for (let i = 0; i < 4; i++) { const h = W.humans.add(new Human('m' + (2 + i % 3), x, y, z, f.yaw, { av: 'm' + (2 + i % 3) })); kleiden({ h }, WEHR.militaer); h.anim = 'idle'; h.sv = h.speed = 0; rein({ h, z: q.z + (i > 1 ? 2.5 : -2.5) }, i % 2 ? 2.5 : -2.5).t = -i * .22; } }
    else { const t = q.boot ? q.k : WEHR[q.art].kind(), o = W.cars.add(new Car(t, x, z, f.yaw, [...LACK], y)); o.mode = 'net'; o.keep = o.lights = 1; o.klau = 0; o.cop = { c: o, men: [] }; o.fly = false; rein({ c: o }); }
    f.n++; W.audio.noise?.(.35, 260, 'lowpass', .12, .4);
  }
  /** Fallschirme: erst freier Fall, dann haengt die Last am Schirm; unten wird daraus eine Einheit, die angreift */
  faellt(dt) {
    const W = this.W, H = W.act; for (const q of [...this.F]) {
      q.t += dt; const o = q.c || q.h, k = clamp(q.t / q.T), e = k < .12 ? k * 1.9 : .228 + (k - .12) * .8773, aus = () => this.F.splice(this.F.indexOf(q), 1); if (q.c && (q.c.gone || q.c.hp <= 0)) { if (!q.c.gone) { q.c.keep = 0; q.c.cop = null; W.boom(q.c); q.c.mode = 'loose'; q.c.lt = 0; } aus(); continue; }
      const w = Math.sin(q.t * 1.7 + q.a) * .1 * (1 - k * .6); q.s = clamp((q.t - .55) / .6); o.x = q.x0 + (q.x - q.x0) * Math.min(1, k * 1.15); o.z = q.z0 + (q.z - q.z0) * Math.min(1, k * 1.15); o.y = q.y0 + (q.y - q.y0) * e; o.yaw = q.yaw + q.t * .12; if (q.c) { o.roll = w; o.pitch = w * .7; o.vx = o.vz = o.vy = 0; } else { o.tilt = o.tiltT = w; o.anim = 'idle'; o.show = q.t > 0; o.speed = o.sv = 0; }
      if (k < 1) continue; aus(); if (!H.hetze?.insel) { q.c ? W.cars.remove(q.c) : W.humans.remove(q.h); continue; }
      if (q.boot) { const yaw = q.c.yaw; W.cars.remove(q.c); W.fx.splash(q.x, q.z, 18, 2.4); W.audio.splash(); const u = W.frachter.neu(q.k, W.player, this.f?.n || 0, 4, { x: q.x, z: q.z, yaw, col: LACK, stoff: WEHR.militaer }); if (u) { u.see = u.iw = 1; W.frachter.sz = 12; } continue; }
      if (q.c) { const c = q.c, t = WEHR[q.art]; c.roll = c.pitch = 0; c.y = q.y + .05; c.mode = 'ai'; c.keep = 0; const u = { c, art: q.art, t, ai: new RouteAI(), men: [] }; c.cop = u; c.ram = 1; H.cops.push(u); W.shake(dist2(q.x, q.z, W.player.x, W.player.z) < 40 ? .25 : 0); W.audio.thud?.(.7); for (let i = 0; i < 8; i++) W.fx.smoke(q.x + (R() - .5) * 5, q.y + .4, q.z + (R() - .5) * 5, 1.4, .8); continue; }
      const i = this.nr++; W.humans.remove(q.h); const n = H.npc('m' + (2 + i % 3), q.x, q.z, q.h.yaw, { ai: 'cop', cop: 1, armed: 1, t: WEHR.militaer, hp: WEHR.militaer.hp, wa: [6, 8, 6, 6][i % 4], weit: 52, y: q.y + 1 }); kleiden(n, WEHR.militaer); let g = H.rest.find(u => u.iw && u.men.length < 8); if (!g) H.rest.push(g = { art: 'militaer', t: WEHR.militaer, men: [], iw: 1 }); g.men.push(n);
    }
  }
  flug(dt) {
    const W = this.W, H = W.act, P = W.player, f = this.f, jagd = H.hetze?.insel && !P.dead; f.t += dt; if (jagd && nass(P)) W.frachter.sz = 12;
    const T = !jagd ? { x: X0, z: Z0 } : H.lost > 1.5 && H.seenAt ? H.seenAt : P, vor = jagd && P.car ? 1.6 : 0, dx = T.x + (T === P ? P.vx * vor : 0) - f.x, dz = T.z + (T === P ? P.vz * vor : 0) - f.z, d = Math.hypot(dx, dz);
    if (f.hp <= 0) { /* abgeschossen: brennt, kippt und schlaegt auf */ f.vy = Math.max(-46, (f.vy || 0) - 13 * dt); f.y += f.vy * dt; f.x += Math.sin(f.yaw) * f.v * dt; f.z += Math.cos(f.yaw) * f.v * dt; f.roll += dt * .5; f.pitch = damp(f.pitch, .6, .8, dt); if (R() < dt * 40) W.fx.smoke(f.x + (R() - .5) * 14, f.y + 5, f.z + (R() - .5) * 14, 3.4, .1); if (f.y < Math.max(0, M.groundH(f.x, f.z)) + 1.5) { const y = Math.max(0, M.groundH(f.x, f.z)); for (let i = 0; i < 4; i++) W.fx.burst(f.x + (R() - .5) * 18, y + 2, f.z + (R() - .5) * 18, 14, 6, 1.8); W.explo(f.x, y + 1, f.z, { cop: 1 }, KNALL); this.f = null; W.hud.toast('Transportflugzeug abgeschossen! Nachschub kommt jetzt keiner mehr.', 5); W.audio.good(); if (H.hetze?.insel) { H.hetze.w = {}; H.hetze.bis = Math.min(H.hetze.bis, W.time + 15); } } return; }
    /* anfliegen, drueber weg, weite Kurve, wieder drueber */ if (f.ab > 0) f.ab -= dt; else if (d < 45) f.ab = 2.6; const soll = f.ab > 0 ? f.yaw : Math.atan2(dx, dz), q = wrap(soll - f.yaw), yr = clamp(q * 1.1, -.42, .42), v = jagd ? FLUG + clamp((P.car?.v || 0) - 30, 0, 45) - (d < 160 ? 24 : 0) : 85; f.v = damp(f.v, v, .8, dt); f.yr = damp(f.yr || 0, yr, 1.6, dt); f.yaw = wrap(f.yaw + f.yr * dt); f.roll = damp(f.roll, -f.yr * 1.15, 2, dt); f.x += Math.sin(f.yaw) * f.v * dt; f.z += Math.cos(f.yaw) * f.v * dt;
    if ((f.ht = (f.ht || 0) - dt) < 0) { f.ht = .3; let g = 0; for (const k of [0, 1, 2, 3.2]) g = Math.max(g, M.groundH(f.x + Math.sin(f.yaw) * f.v * k, f.z + Math.cos(f.yaw) * f.v * k)); f.g = g; } const ty = Math.max((f.g || 0) + 58, jagd && P.car?.fly ? P.y + 34 : 62) + (jagd ? 0 : 60), vy = clamp((ty - f.y) * .7, -14, 22); f.y += vy * dt; f.pitch = damp(f.pitch, -vy / f.v, 2, dt); f.d = d;
    if ((f.st = (f.st || 0) - dt) < 0) { f.st = .22; const e = Math.hypot(f.x - P.x, f.y - P.y, f.z - P.z); if (e < 480) W.audio.noise?.(.42, 90 + 160 * (1 - e / 480), 'lowpass', .34 * (1 - e / 480) ** 1.4, .5); }
    for (const s of H.shots) if (s.from === 'player' && Math.abs(s.x - f.x) < 60 && Math.abs(s.z - f.z) < 60) { const S = Math.sin(f.yaw), C = Math.cos(f.yaw), n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy, s.vz) * dt / 2.5)); for (let i = 0; i < n; i++) { const u = s.x - s.vx * dt * i / n - f.x, w = s.z - s.vz * dt * i / n - f.z, y = s.y - s.vy * dt * i / n - f.y, a = u * C - w * S, b = u * S + w * C; if (Math.abs(b) < 25 && Math.abs(a) < 4 && y > 0 && y < 9 || Math.abs(a) < 25 && Math.abs(b) < 7 && y > 5 && y < 9) { f.hp -= (s.w?.rak ? 2.2 : .8) * (s.w?.dmg || 30); W.hud.mark?.(f.hp <= 0); if (s.w?.rak) W.explo(s.x, s.y, s.z, { net: 1 }, s.w); s.t = 0; if (f.hp <= 0) W.fx.burst(f.x, f.y + 5, f.z, 16, 6, 1.8); break; } } }
    if (!jagd) { if (d < 260 || f.weg > 25) this.f = null; f.weg = (f.weg || 0) + dt; return; }
    if (d < 135 && (f.nt -= dt) <= 0) { const k = this.naechstes(); f.nt = k ? .5 : .7; if (k) { if (!f.los) { f.los = 1; W.hud.toast(k.boot ? 'Das Transportflugzeug wirft Kampfboote ab!' : 'Das Transportflugzeug wirft Panzer und Soldaten ab!', 4); W.audio.alert(); } this.wurf(k); } }
  }
  update(dt) {
    const W = this.W, P = W.player, H = W.act, d = dist2(P.x, P.z, X0, Z0), an = !W.title && !W.mis.cur && !W.raum.an && d < 760; if (W.title) { if (this.da) this.weg(); this.f = null; for (const q of this.F) q.c ? W.cars.remove(q.c) : W.humans.remove(q.h); this.F = []; return; }
    if (!an && this.da && (d > 840 || W.mis.cur || W.raum.an)) this.weg(); else if (an && !this.da) this.kommt(); if (this.da && this.fr !== this.freund) { this.fr = this.freund; if (this.L.some(n => !!n.friend !== !!this.fr)) { this.weg(); return; } }
    const feind = !this.freund && (W.abwehr.w >= 12 && W.abwehr.w0 || inselJagd(W)) && !P.dead && !P.hidden && !P.god; if (this.da) { this.streife(dt, feind); this.wache(dt, feind); } if (this.f) this.flug(dt); if (this.F.length) this.faellt(dt);
  }
  // ---- Netz: wo ist das Flugzeug meiner Jagd? Die anderen sehen es und seine Fallschirme
  pack() { const f = this.f; return f && f.hp > 0 ? [Math.round(f.x), Math.round(f.y), Math.round(f.z), Math.round(f.yaw * 100) / 100, Math.round(f.roll * 100) / 100, ...this.F.slice(0, 6).flatMap(q => { const o = q.c || q.h; return [Math.round(o.x), Math.round(o.y), Math.round(o.z)]; })] : null; }
  lesen(o, a) { const ok = Array.isArray(a) && a.length >= 5 && a.length < 24 && a.every(v => Number.isFinite(v) && Math.abs(v) < 5000); if (ok && !o.iw && this.freund) this.W.hud.toast(`Die Inselwehr jagt ${o.name}!`, 4); o.iw = ok ? a : null; if (!ok) o.iq = null; }
  setz(P, x, y, z, yaw, pitch, roll, s = 1) { const e = this.e, cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), cy = Math.cos(yaw), sy = Math.sin(yaw); e[0] = (cy * cr + sy * sp * sr) * s; e[1] = cp * sr * s; e[2] = (-sy * cr + cy * sp * sr) * s; e[4] = (-cy * sr + sy * sp * cr) * s; e[5] = cp * cr * s; e[6] = (sy * sr + cy * sp * cr) * s; e[8] = sy * cp * s; e[9] = -sp * s; e[10] = cy * cp * s; e[3] = e[7] = e[11] = 0; e[12] = x; e[13] = y; e[14] = z; e[15] = 1; P.add(e, 1, 1, 1, 0); }
  zeichnen(dt) {
    const f = this.f, O = this.W.net.others, an = f || this.F.length || O.some(o => o.live && o.iw); if (!an && !this.war) return; this.war = an; const { wal, schirm } = this.p; wal.begin(); schirm.begin(); if (f) this.setz(wal, f.x, f.y, f.z, f.yaw, f.pitch, f.roll);
    for (const q of this.F) if (q.s > 0) { const o = q.c || q.h, g = q.h ? .62 : q.boot || q.art === 'panzer' ? 1.35 : 1.15; this.setz(schirm, o.x, o.y + (q.h ? 1.4 : (q.c.H || 2) * .8), o.z, o.yaw, -(q.c ? o.pitch : 0), -(q.c ? o.roll : 0), g * (.25 + .75 * q.s)); }
    for (const o of O) if (o.live && o.iw) { const a = o.iw, i = o.iq ||= { x: a[0], y: a[1], z: a[2], yaw: a[3], roll: 0 }; if (dist2(i.x, i.z, a[0], a[2]) > 300) Object.assign(i, { x: a[0], z: a[2] }); i.x += Math.sin(a[3]) * 60 * dt; i.z += Math.cos(a[3]) * 60 * dt; i.x = damp(i.x, a[0], 2.2, dt); i.z = damp(i.z, a[2], 2.2, dt); i.y = damp(i.y, a[1], 2.2, dt); i.yaw = dampA(i.yaw, a[3], 2.5, dt); i.roll = damp(i.roll, a[4], 2.5, dt); this.setz(wal, i.x, i.y, i.z, i.yaw, 0, i.roll); for (let k = 5; k + 2 < a.length; k += 3) this.setz(schirm, a[k], a[k + 1] + 1.5, a[k + 2], 0, 0, 0, 1.1); }
    wal.end(); schirm.end();
  }
}
const KNALL = { n: 'Flugzeugabsturz', dmg: 160, rak: 1, no: 1, rad: 16 };
