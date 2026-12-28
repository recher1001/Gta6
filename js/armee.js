// Privatarmee: Soldaten, Lastwagen, Panzer, Hubschrauber und Jets kaufen. Sie begleiten einen und schiessen auf Angreifer, oder man schickt sie auf einen Mitspieler.
// Gespeichert wird nur records.armee = { s, j, p, h, k, b, c } (Anzahl je Art) und { t, e }: Ausbildungsstufe und Siege seit der letzten Stufe. Beim Angriff rechnet der Gejagte die Einheiten selbst, genau wie bei der Einsatzleitung (einsatz.js):
// Nachricht pa:<Ziel>:<je Art eine Ziffer zur Basis 36>; aeltere Spiele kennen nur die ersten fuenf. Danach die Ausbildungsstufe und die Soldaten ueber 35, Antwort pb:<Absender>:<Kennzahl>; nur Nullen ruft zurueck.
import * as M from './world_map.js';
import { Car, fest } from './vehicles.js';
import { Human } from './humans.js';
import { RouteAI } from './actors.js';
import { TRUPP, kleiden } from './fahndung.js';
import { dist2, dampA, wrap } from './util.js';
const R = Math.random, euro = n => Math.round(n).toLocaleString('de-DE') + ' €', PAUSE = 180, RUHE = 480, tmp = {};
/** Kennung, Mehrzahl, Text, Preis, Hoechstzahl; begleiten: so viele auf schwachen und starken Geraeten, danach im Feldzug (feldzug.js). Neue Arten nur hinten anhaengen */
export const ARTEN = [['s', 'Soldaten', 'Sturmgewehr und Schutzweste', 60000, 60, [10, 20], [14, 30]], ['j', 'Truppentransporter', 'Gepanzert, mit Schütze', 400000, 12, [2, 5], [3, 7]], ['p', 'Panzer', 'Dicke Panzerung, schweres Maschinengewehr', 3000000, 10, [1, 3], [2, 5]], ['h', 'Kampfhubschrauber', 'Kreist über dir und schießt von oben', 5000000, 6, [1, 2], [1, 4]], ['k', 'Kampfjets', 'Fliegen über dir Patrouille', 8000000, 6, [1, 2], [1, 3]], ['b', 'Schnellboote', 'Begleiten dich auf dem Wasser, mit Bord-MG', 1500000, 6, [1, 3], [2, 3]], ['c', 'Patrouillenboote', 'Schwer gepanzert, mit Schnellfeuerkanone', 4000000, 4, [1, 2], [1, 2]]];
const KOSTEN = .01; // ein Angriff kostet ein Hundertstel vom Wert fuer Sprit und Munition
/** Ausbildung: Name, Preis, Leben, Trefferquote, Schaden, Schutz der Fahrzeuge (Anteil des Schadens, der durchkommt) */
export const STUFE = [{ n: 'Rekruten', p: 0, hp: 300, tr: .55, kr: 1, sz: 1 }, { n: 'Ausgebildet', p: 1000000, hp: 420, tr: .64, kr: 1.15, sz: .85 }, { n: 'Kampferprobt', p: 3000000, hp: 560, tr: .72, kr: 1.3, sz: .7 }, { n: 'Veteranen', p: 8000000, hp: 740, tr: .8, kr: 1.5, sz: .58 }, { n: 'Elite', p: 15000000, hp: 960, tr: .87, kr: 1.75, sz: .46 }, { n: 'Legendäre Garde', p: 30000000, hp: 1250, tr: .94, kr: 2.1, sz: .36 }];
const SOLDAT = { s: 2, weit: 42 }, FARBE = [.03, .032, .036];
export class Armee {
  constructor(W) { this.W = W; this.an = 0; this.S = []; this.V = []; this.aus = {}; this.t = 0; this.nr = 0; this.ruhe = 0; this.jagd = null; this.von = new Map(); }
  get d() { const q = this.W.records; if (!q.armee || typeof q.armee !== 'object' || Array.isArray(q.armee)) q.armee = {}; for (const [k, , , , max] of ARTEN) q.armee[k] = Math.max(0, Math.min(max, Math.floor(+q.armee[k]) || 0)); q.armee.t = Math.max(0, Math.min(STUFE.length - 1, Math.floor(+q.armee.t) || 0)); q.armee.e = Math.max(0, Math.min(3, Math.floor(+q.armee.e) || 0)); return q.armee; }
  get zahl() { const d = this.d; return ARTEN.reduce((n, [k]) => n + d[k], 0); }
  get wert() { const d = this.d; return ARTEN.reduce((n, [k, , , p]) => n + d[k] * p, 0); }
  /** Ausbildungsstufe */
  get stufe() { return STUFE[this.d.t]; }
  /** Preis der naechsten Stufe: jeder Sieg im Feldzug macht sie 15 Prozent billiger, hoechstens drei zaehlen */
  get lehrgeld() { const s = STUFE[this.d.t + 1]; return s ? Math.round(s.p * (1 - .15 * this.d.e)) : 0; }
  ausbilden() { const W = this.W, p = this.lehrgeld, d = this.d; if (!p || W.cash < p) return; W.cash -= p; d.t++; d.e = 0; const s = this.stufe; for (const n of this.S) if (n.hp > 0) this.drill(n); for (const u of this.V) { u.n.tr = s.tr; u.n.kr = s.kr; u.c.panz = s.sz; } W.audio.coin(); W.audio.good(); W.save(0); W.hud.banner('Training geschafft!', `Deine Armee ist jetzt: ${s.n}`); }
  /** Leben, Zielen und Kleidung nach der Ausbildung */
  drill(n) { const s = this.stufe, t = this.d.t; n.hp = s.hp; n.tr = s.tr; n.kr = s.kr; n.s = t > 3 ? 3 : 2; n.wa = t > 3 ? 8 : 6; kleiden(n, t > 2 ? TRUPP.sek : TRUPP.militaer); }
  /** so viele einer Art kommen mit; Verlorene fehlen drei Minuten lang */
  mit(a) { const T = this.aus[a[0]] ||= []; while (T.length && T[0] < this.W.time) T.shift(); return Math.min(a[this.W.feldzug?.an ? 6 : 5][this.W.q.small ? 0 : 1], this.d[a[0]] - T.length); }
  verlust(k, n) { (this.aus[k] ||= []).push(this.W.time + PAUSE); this.W.hud.toast(`${n} deiner Privatarmee verloren. In drei Minuten steht Ersatz bereit.`, 4); }
  // ---- Begleitung
  ab(u) { for (const q of u.hs || []) this.W.humans.remove(q[0]); u.hs = []; }
  weg() { const W = this.W; for (const u of this.V) this.ab(u); for (const n of this.S) if (n.h) W.humans.remove(n.h); for (const u of this.V) if (u.c !== W.player.car && !u.c.gone) W.cars.remove(u.c); this.S = []; this.V = []; }
  ruf(an) { const W = this.W; this.an = an ? 1 : 0; this.t = 0; W.audio.radio(); if (!an) this.weg(); W.hud.toast(an ? W.act.level ? 'Deine Privatarmee rückt an und kämpft für dich gegen Inselwacht und Militär!' : 'Deine Privatarmee rückt an.' : 'Deine Privatarmee zieht ab.', 3); }
  /** Ziel suchen: erst Leute wie die Leibwache, bei Sternen auch Wagen, Panzer, Boote und Flieger von Inselwacht und Militaer */
  ziel(n, weit) {
    const W = this.W, A = W.act, P = W.player, h = n.h; n.heer = 1; const z = W.wache.suche(n, weit); if (z || !A.level) return z; let b = null, bd = weit * 1.5; const pr = c => { if (!c || c.gone || !(c.hp > 0) || c === P.car || c.net || c.rp) return; const d = dist2(c.x, c.z, h.x, h.z); if (d < bd && d < (c.fly ? 200 : weit) && dist2(c.x, c.z, P.x, P.z) < (c.fly || c.boat ? 170 : 110) && A.los(h, { x: c.x, y: c.y + .4, z: c.z })) { bd = d; b = c; } };
    for (const u of A.cops) pr(u.c); for (const u of A.helis.L) pr(u.c); for (const u of A.jaeger?.L || []) pr(u.c); for (const u of W.frachter?.L || []) pr(u.c); for (const c of W.festung?.landung.wagen || []) pr(c); return b && { h: b, n: b, c: b };
  }
  /** Platz im Halbkreis hinter dem Spieler */
  ort(i) { const P = this.W.player, w = P.yaw + Math.PI + (this.S.length > 12 ? ((i % 8) - 3.5) * .38 : ((i % 5) - 2) * .5), d = this.S.length > 12 ? 5 + (i / 8 | 0) * 2.3 : 4.2 + (i / 5 | 0) * 2.2, q = { x: P.x + Math.sin(w) * d, z: P.z + Math.cos(w) * d }; M.pushOut(q, .4, P.y + .1, P.y + 1.7); return Math.abs(M.groundH(q.x, q.z, P.y + 1) - P.y) < 1.5 ? q : { x: P.x - Math.sin(P.yaw) * 1.4, z: P.z - Math.cos(P.yaw) * 1.4 }; }
  /** faengt ein Soldat den Schuss ab? */
  fang(d) { const W = this.W, P = W.player; if (P.car) return false; const N = this.S.filter(n => n.h?.show && dist2(n.h.x, n.h.z, P.x, P.z) < (W.act.level ? 16 : 9)); if (!N.length || R() > Math.min(.6, N.length * .1)) return false; const n = N[R() * N.length | 0]; n.hp -= d; n.h.flinch?.(1, 0); if (n.hp <= 0) this.tot(n); return true; }
  tot(n) { n.lieg = 10; n.h.aim = 0; n.h.drop?.([0, 1.4, 0], .8); n.h.anim = 'down'; this.verlust('s', 'Einen Soldaten'); }
  soldaten(dt, frei) {
    const W = this.W, P = W.player, L = this.S, soll = frei ? this.mit(ARTEN[0]) : 0; for (let i = L.length - 1; i >= 0; i--) { const n = L[i]; if (n.hp <= 0 && (n.lieg -= dt) <= 0) { W.humans.remove(n.h); L.splice(i, 1); } }
    let da = L.filter(n => n.hp > 0); while (da.length > soll) { const n = da.pop(); W.humans.remove(n.h); L.splice(L.indexOf(n), 1); }
    if (P.car || W.raum.an || P.hidden) { for (const n of da) { n.h.show = false; n.weg = 1; } return; }
    if (da.length < soll && this.t <= 0) { const q = this.ort(da.length), typ = ['m2', 'm4', 'm1'][da.length % 3], h = W.humans.add(new Human(typ, q.x, P.y, q.z, P.yaw, { av: typ, seed: .1 + da.length * .083 })); h.anim = 'idle'; h.sv = 0; const n = { h, hp: 1, s: SOLDAT.s, wa: 6, armed: 1, cd: 1, bu: 0, zt: 0, weg: 1 }; this.drill(n); L.push(n); da.push(n); }
    da.forEach((n, i) => {
      const h = n.h, q = this.ort(i), e = dist2(h.x, h.z, q.x, q.z); n.cd -= dt; const krieg = W.feldzug?.an; if (n.weg || e > (krieg ? 80 : 45) || Math.abs(h.y - P.y) > 12) { n.weg = 0; h.show = true; h.x = q.x; h.z = q.z; h.y = M.groundH(q.x, q.z, P.y + 1); h.yaw = P.yaw; h.sv = h.speed = 0; h.tilt = h.roll = h.off = 0; return; }
      if ((n.zt -= dt) <= 0) { n.zt = .4 + R() * .3; n.z = this.ziel(n, SOLDAT.weit); } const z = n.z && (n.z.o ? n.z.o.live : n.z.n.hp > 0) ? n.z : null;
      if (z && e < (krieg ? 45 : W.act.level ? 24 : 14)) { /* im Feldzug ruecken sie vor */ const zd = dist2(z.h.x, z.h.z, h.x, h.z); if (krieg && !z.c && zd > 17 + i % 5 * 4 && e < 36) { h.aim = 0; W.act.moveTo(h, z.h.x, z.h.z, 5.2, dt, 1); return; } h.yaw = dampA(h.yaw, Math.atan2(z.h.x - h.x, z.h.z - h.z), 12, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(z.h.y - h.y, Math.max(2, dist2(z.h.x, z.h.z, h.x, h.z))); if (n.cd <= 0) W.wache.feuer(n, z, null); return; }
      h.aim = 0; if (e > (h.sv > .2 ? .9 : 2)) W.act.moveTo(h, q.x, q.z, e > 8 ? 7 : e > 3 ? 5.2 : Math.max(1.7, (P.h.speed || 0) * 1.05), dt, .6); else { h.speed = h.sv = 0; h.anim = 'idle'; h.y = M.walkH(h.x, h.z, h.y + 1); h.yaw = dampA(h.yaw, P.yaw + (i % 2 ? .6 : -.6), 3, dt); }
    });
  }
  /** Schuetze im Wagen oder Flieger */
  schuss(u, dt, weit, y) { const W = this.W, c = u.c, n = u.n; n.cd -= dt; Object.assign(n.h, { x: c.x, y: c.y + y, z: c.z }); if ((n.zt -= dt) <= 0) { n.zt = .5; if (c.fly) n.h.y = W.player.y + 8; /* gesucht wird von knapp ueber den Koepfen */ n.z = this.ziel(n, weit); n.h.y = c.y + y; } const z = n.z && (n.z.o ? n.z.o.live : n.z.n.hp > 0) ? n.z : null; if (!z) return; n.h.yaw = Math.atan2(z.h.x - c.x, z.h.z - c.z); if (n.cd <= 0) W.wache.feuer(n, z, c); }
  neu(k, x, z, yaw, y) { const W = this.W, c = W.cars.add(new Car(k === 'j' ? TRUPP.militaer.kind() : k === 'p' ? TRUPP.panzer.kind() : k === 'h' ? 'hornisse' : 'jet', x, z, yaw, [...FARBE], y)); c.keep = c.lights = 1; c.panz = this.stufe.sz; const u = { k, c, w: R() * 6.28, n: { tr: this.stufe.tr, kr: this.stufe.kr, s: k === 'j' ? 2 : 3, cd: 1, bu: 0, zt: 0, h: { x, y: y || 0, z, yaw } } }; if (y) { c.mode = 'net'; c.fly = true; c.thr = 1; c.keep = 1; } else { c.mode = 'ai'; c.esk = c.dienst = 1; c.wege = new RouteAI(); } this.V.push(u); return u; }
  fahrzeuge(dt, frei) {
    const W = this.W, P = W.player, boden = frei && !P.boat && !P.car?.boat && !P.car?.fly && !W.raum.an, luft = frei && !W.raum.an;
    for (const u of [...this.V]) { const c = u.c, d = dist2(c.x, c.z, P.x, P.z), ab = () => { this.ab(u); this.V.splice(this.V.indexOf(u), 1); }; if (c === P.car) { c.esk = 0; c.panz = 0; ab(); this.verlust(u.k, 'Ein Fahrzeug'); continue; } if (c.gone) { ab(); continue; } if (c.hp <= 0 || c.sunk) { c.esk = c.keep = 0; if (c.boat) { c.flotte = 0; if (!c.boom) { c.boom = 1; W.boom(c); } } c.mode = 'loose'; c.lt = 0; c.fly = false; ab(); this.verlust(u.k, u.k === 'p' ? 'Einen Panzer' : u.k === 'j' ? 'Einen Transporter' : u.k === 'h' ? 'Einen Hubschrauber' : u.k === 'k' ? 'Einen Jet' : 'Ein Boot'); continue; } if (d > (c.fly ? 1200 : c.boat ? 420 : 320) || !luft) { W.cars.remove(c); ab(); } }
    if (this.t <= 0) this.boote(luft); if (this.t <= 0) for (const a of ARTEN.slice(1, 5)) { const k = a[0], fl = k === 'h' || k === 'k'; if (!(fl ? luft : boden) || this.V.filter(u => u.k === k).length >= this.mit(a)) continue;
      if (fl) { const w = R() * 6.28, d = k === 'h' ? 150 : 420; this.neu(k, P.x + Math.sin(w) * d, P.z + Math.cos(w) * d, w + Math.PI, Math.max(P.y, M.groundH(P.x, P.z)) + (k === 'h' ? 60 : 130)); break; }
      let da = 0; for (let i = 0; i < 40; i++) { const l = M.lanes[R() * M.lanes.length | 0]; M.laneAt(l, R() * l.len, tmp); const d = dist2(tmp.x, tmp.z, P.x, P.z); if (d < 40 || d > 190 || !W.act.hidden(tmp.x, tmp.z, 55) || W.cars.list.some(c => dist2(c.x, c.z, tmp.x, tmp.z) < 10)) continue; this.neu(k, tmp.x, tmp.z, tmp.yaw); da = 1; break; } if (da) break; }
    let i = 0, f = 0; const v = P.car ? P.car.v : 0; for (const u of this.V) { const c = u.c; if (c.boat) { this.fahr(u, dt); continue; }
      if (!c.fly) { const d = dist2(c.x, c.z, P.x, P.z), halt = 13 + i++ * 8; if (d < halt && v < 6 || d < 9) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; } else c.wege.step(c, P.x, P.z, Math.min(u.k === 'p' ? 18 : 46, v + 3 + (d - halt) * .7), dt, 28); this.schuss(u, dt, 60, 2.2); continue; }
      /* Flieger ziehen ihren Kreis um den Spieler; schnell unterwegs wandert der Kreis mit */
      const heli = u.k === 'h', r = heli ? 26 + f * 9 : 190 + f * 50, tempo = heli ? 13 : 85; f++; u.w += tempo / r * dt; const x = P.x + Math.sin(u.w) * r, z = P.z + Math.cos(u.w) * r, dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l * 1.6, (heli ? 42 : 120) + v), ty = Math.max(P.y + (heli ? 24 : 85), M.groundH(c.x, c.z) + (heli ? 14 : 45)) + f * 5, alt = c.yaw;
      c.vx = dx / l * s; c.vz = dz / l * s; c.vy = Math.max(-18, Math.min(18, ty - c.y)); c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; const ziel = heli && u.n.z ? u.n.h.yaw : Math.atan2(c.vx, c.vz); c.yaw = dampA(c.yaw, ziel, heli ? 3 : 5, dt); c.roll = heli ? 0 : Math.max(-.9, Math.min(.9, -wrap(c.yaw - alt) / Math.max(dt, .001) * .8)); c.pitch = heli ? .06 : 0; c.fv = s; if (heli) { c.prop = (c.prop || 0) + 32 * dt; c.rot = 1; } this.schuss(u, dt, heli ? 80 : 280, heli ? -.6 : -.4); }
  }
  /** Boote laufen ein, sobald Wasser in der Naehe ist */
  boote(frei) {
    const W = this.W, P = W.player; if (!frei) return; for (const a of ARTEN.slice(5)) { if (this.V.filter(u => u.k === a[0]).length >= this.mit(a)) continue; const k = a[0] === 'b' ? 'schnellboot' : 'patrouille', tg = -(W.cars && k === 'patrouille' ? 2.6 : 2.2), fahrt = P.car?.boat;
      for (let v = 0; v < 14; v++) { const w = R() * 6.28, d = (fahrt ? 90 : 50) + R() * 95, x = P.x + Math.sin(w) * d, z = P.z + Math.cos(w) * d; if (Math.hypot(x + 350, z) > 1590 && Math.abs(x) > 1590 || M.terrainH(x, z) > tg || [[24, 0], [-24, 0], [0, 24], [0, -24], [60, 0], [0, 60]].some(([a, b]) => M.terrainH(x + a, z + b) > tg) || M.pushOut({ x, z }, 9, .2, 3) || W.cars.list.some(c => c.boat && dist2(c.x, c.z, x, z) < c.L + 14)) continue;
        const c = W.cars.add(new Car(k, x, z, Math.atan2(P.x - x, P.z - z), [...FARBE], 0)); c.mode = 'ki'; c.keep = c.lights = c.flotte = 1; c.klau = 0; c.panz = this.stufe.sz; const u = { k: a[0], c, w, o: [x, z], hs: [], n: { tr: this.stufe.tr, kr: this.stufe.kr, s: a[0] === 'b' ? 2 : 3, cd: 1, bu: 0, zt: 0, h: { x, y: 0, z, yaw: 0 } } }; for (const p of k === 'schnellboot' ? [[0, .56, 1.5, 'idle', 1], [0, .72, -.72, 'sit', 0]] : [[0, 1.36, 2.5, 'idle', 1]]) { const h = W.humans.add(new Human('m2', x, 1.4, z, c.yaw, { av: 'm2' })); kleiden({ h }, TRUPP.sek); u.hs.push([h, ...p]); } this.V.push(u); return; } }
  }
  /** Boot steuern: neben dem Spieler her, im Gefecht um den Gegner herum, sonst vor der Kueste kreuzen */
  fahr(u, dt) {
    const W = this.W, P = W.player, c = u.c, i = this.V.filter(q => q.c.boat).indexOf(u), z = u.n.z?.c?.boat && u.n.z.c.hp > 0 ? u.n.z.c : null; for (const [h, a, b, q, an, dreht] of u.hs) { fest(c, h, a, b, q); if (dreht && u.n.z) h.yaw = u.n.h.yaw; h.anim = an; h.speed = 0; }
    let x, y, v; if (P.car?.boat) { const s = i % 2 ? 1 : -1, l = P.car.L || 4, a = s * (14 + l * .6 + (i >> 1) * 12), b = -10 - (i >> 1) * 14, S = Math.sin(P.car.yaw), C = Math.cos(P.car.yaw); x = P.x + C * a + S * b; y = P.z - S * a + C * b; const d = dist2(x, y, c.x, c.z); v = d < 9 ? P.car.v * .9 : Math.min(38, P.car.v + 2 + d * .4); } else { u.w += dt * .14; const T = z || { x: u.o[0], z: u.o[1] }, r = z ? 38 : 20; x = T.x + Math.sin(u.w * (z ? 2 : 1)) * r; y = T.z + Math.cos(u.w * (z ? 2 : 1)) * r; v = Math.min(z ? 17 : 5, dist2(x, y, c.x, c.z) * .5); }
    W.frachter.steuer(c, x, y, Math.max(1, v), dt); this.schuss(u, dt, 105, u.k === 'b' ? 1.4 : 2.2);
  }
  update(dt) {
    const W = this.W; if (W.title) { if (this.S.length || this.V.length) this.weg(); this.an = 0; return; } if (!this.an) return; if (!this.zahl) return this.ruf(0); const frei = !W.mis.cur && !W.mis.cine && !W.player.dead && !W.resp && !W.wett?.an && !W.fangen?.an; this.t -= dt; this.soldaten(dt, frei); this.fahrzeuge(dt, frei); if (this.t <= 0) this.t = .45;
  }
  // ---- Angriff auf Mitspieler
  packe() { const d = this.d; return ARTEN.map(([k]) => Math.min(35, d[k]).toString(36)).join('') + d.t + Math.max(0, d.s - 35).toString(36); }
  greif(o) {
    const W = this.W, H = W.hud, k = Math.max(5000, Math.round(this.wert * KOSTEN)); if (!this.zahl) return H.toast('Du hast noch keine Armee.', 3); if (!o.live) return H.toast(`${o.name} ist gerade nicht auf der Insel.`, 3); if (this.ruhe > W.time) return H.toast(`Deine Armee sammelt sich noch ${Math.ceil((this.ruhe - W.time) / 60)} Min.`, 3); if (W.cash < k) return H.toast(`Ein Angriff kostet ${euro(k)}.`, 3);
    W.cash -= k; this.ruhe = W.time + RUHE; this.jagd = { o: o.id, n: o.name, k }; W.net.note(`pa:${o.id}:${this.packe()}:${++this.nr}${R().toString(36).slice(2, 5)}`); W.net.send(true); W.audio.radio(); W.save(0);
  }
  rueck() { const W = this.W, J = this.jagd; if (!J) return; W.net.note(`pa:${J.o}:0000000:${++this.nr}${R().toString(36).slice(2, 5)}`); this.jagd = null; W.audio.radio(); W.hud.toast('Deine Armee kehrt um.', 3); }
  netz(o, a) {
    const W = this.W, H = W.act, P = W.player; if (a[1] !== W.net.me) return; if (a[0] === 'pb') { const J = this.jagd; if (!J || J.o !== o.id) return; const k = a[2] | 0; if (!k) return W.hud.toast(`Deine Privatarmee greift ${o.name} an!`, 4); W.cash += J.k; this.ruhe = 0; this.jagd = null; W.save(0); return W.hud.toast([, `${o.name} spielt gerade eine Mission.`, `${o.name} hat gerade schon Verfolger.`, `${o.name} ist gerade erst wieder auf den Beinen.`, `${o.name} wurde eben erst von dir angegriffen.`][k] + ' Du bekommst dein Geld zurück.', 5); }
    const z = Object.fromEntries(ARTEN.map(([k, , , , max], i) => [k, Math.min(max, parseInt(String(a[2] || '')[i] || '0', 36) || 0)])), t = Math.min(5, parseInt(String(a[2] || '')[7] || '0', 36) || 0), n = (z.s = Math.min(ARTEN[0][4], z.s + (parseInt(String(a[2] || '')[8] || '0', 36) || 0)), ARTEN.reduce((q, [k]) => q + z[k], 0)), ant = k => W.net.note(`pb:${o.id}:${k}:${++this.nr}${R().toString(36).slice(2, 5)}`);
    if (!n) { if (H.hetze?.von === o.id && H.hetze.armee) { H.setLevel(0); W.audio.good(); W.hud.toast(`${o.name} ruft die Armee zurück.`, 4); } return; }
    if (W.title || W.mis.cur || W.wett?.an || W.fangen?.an) return ant(1); if (H.hetze || H.level > 2 || W.einsatz?.an) return ant(2); if (P.dead || W.resp || W.time < (H.ruhe || 0)) return ant(3); if ((this.von.get(o.id) || 0) > W.time) return ant(4); this.von.set(o.id, W.time + RUHE * .8);
    const klein = W.q.small, w = {}; if (z.b + z.c && (P.car?.boat || P.state === 'swim')) { W.frachter.sz = 12; W.later(.2, () => { if (!H.level) return; if (z.b) W.frachter.rufe('schnellboot', Math.min(klein ? 2 : 4, z.b), P, 1); if (z.c) W.frachter.rufe('patrouille', Math.min(klein ? 1 : 3, z.c), P, 1); }); } if (z.j + z.s + z.b + z.c) w.militaer = Math.min(klein ? 6 : 12, z.j + Math.ceil((z.s + z.b + z.c) / 4)); if (z.p) w.panzer = Math.min(klein ? 3 : 6, z.p); H.setLevel(5); H.hetze = { von: o.id, armee: 1, bits: 0, w, m: Math.min(klein ? 16 : 40, z.s + z.j * 2 + z.p + t * 2), h: Math.min(klein ? 2 : 4, z.h), j: Math.min(6, z.k), leute: 0, s: .4, bis: W.time + 90 + Math.min(120, n * 2) + t * 12 }; H.ct = 0; W.audio.radio(); W.audio.alert(); W.hud.toast(`${o.name} schickt dir eine Privatarmee auf den Hals: ${n} Einheiten! Lauf!`, 6); ant(0);
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, d = this.d, neu = () => S.handy('armee'); n.append(el('p', 'text', this.zahl ? `Deine Armee hat ${this.zahl} Einheiten und ist ${euro(this.wert)} wert. Verlorene Einheiten ersetzt sie nach drei Minuten kostenlos.` : 'Kauf dir Soldaten, Panzer, Jets und Boote. Du zahlst nur einmal. Sie begleiten dich oder greifen andere Spieler an.'));
    if (this.zahl) { row(this.an ? 'Armee wegschicken' : 'Armee zu dir rufen', this.an ? 'Sie begleitet dich gerade' : W.act.level ? 'Sie kämpft für dich gegen Inselwacht und Militär' : 'Sie begleitet dich und schießt auf Angreifer, auch auf Polizei und Militär', () => { this.ruf(!this.an); S.close(); });
      W.feldzug.zeilen(n, el, row, S); n.append(el('h3', '', 'Andere Spieler angreifen')); const O = W.net.others.filter(o => o.live), r = Math.ceil((this.ruhe - W.time) / 60); if (this.jagd) row(`Angriff auf ${this.jagd.n} abbrechen`, 'Die Armee kehrt um', () => { this.rueck(); neu(); }); if (!O.length) n.append(el('p', 'text', 'Gerade ist kein anderer Spieler online.')); for (const o of O) row(`${o.name} angreifen`, r > 0 ? `Deine Armee sammelt sich noch ${r} Min.` : o.f & 1 ? 'spielt gerade eine Mission' : `Alle Einheiten, Kosten ${euro(Math.max(5000, this.wert * KOSTEN))}`, () => { this.greif(o); S.close(); }, r > 0 || !!(o.f & 1)); }
    n.append(el('h3', '', 'Training')); { const s = this.stufe, q = STUFE[d.t + 1], p = this.lehrgeld; if (!q) row(`${s.n} (Stufe ${d.t + 1} von ${STUFE.length})`, 'Besser geht es nicht', () => {}, true); else row(`Armee trainieren: ${q.n}`, !this.zahl ? 'Du hast noch keine Armee' : `Jetzt: ${s.n}, Stufe ${d.t + 1} von ${STUFE.length}. Mehr Leben, besseres Zielen, stärkere Panzerung für ${euro(p)}${d.e ? ` (${d.e * 15} % Rabatt für Siege)` : ''}`, () => { this.ausbilden(); neu(); }, !this.zahl || W.cash < p); n.append(el('p', 'text', 'Jeder Sieg gegen die Armee der Stadt macht das nächste Training 15 % billiger, höchstens 45 %.')); }
    n.append(el('h3', '', 'Mehr Einheiten')); for (const [k, t, x, p, max] of ARTEN) { const voll = d[k] >= max; row(`${t}: ${d[k]} von ${max}`, voll ? 'Mehr geht nicht' : `${x}. Noch einer für ${euro(p)}`, () => { if (W.cash < p || this.d[k] >= max) return; W.cash -= p; this.d[k]++; this.t = 0; W.audio.coin(); W.save(0); neu(); }, voll || W.cash < p); }
  }
}
