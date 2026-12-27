// Militaerjobs fuer js/jobs.js: Nachschub fahren, Panzereinsatz, Luftkampf, Bombenangriff. Im Dienst gibt es fuer Treffer draussen, in der Luft und auf See keine Sterne (Jobs.deckt).
import * as M from './world_map.js';
import { MARINE } from './marine.js';
import { Car } from './vehicles.js';
import { RouteAI } from './actors.js';
import { panzerKI } from './militaer.js';
import { randomLook } from './humans.js';
import { dist2, clamp } from './util.js';
const R = Math.random, OLIV = [.085, .1, .045], ROST = [.2, .06, .02], TOR = [-222, -606];
export const MILJOBS = {
  nachschub: { n: 'Nachschub fahren', t: 'Munition zur nächsten Basis bringen, Banditen jagen dich', kind: 'mlaster', col: OLIV, je: 260, ca: 400, runde: 3, extra: 600, mil: 1, ab: TOR, was: ['Fahrt', 'Fahrten'] },
  panzer: { n: 'Panzereinsatz', t: 'Mit dem Kampfpanzer ein Banditenlager zerstören', kind: 'panzer', col: OLIV, je: 220, ca: 250, runde: 6, extra: 900, mil: 1, ab: TOR, was: ['Fahrzeug', 'Fahrzeuge'] },
  luft: { n: 'Luftkampf', t: 'Feindliche Jets abschießen, du startest in der Luft', kind: 'falke', col: [.05, .06, .07], je: 450, ca: 450, runde: 4, extra: 1000, mil: 1, luft: [-640, 260, 190, 0], was: ['Abschuss', 'Abschüsse'] },
  bomber: { n: 'Bombenangriff', t: 'Mit dem Tarnkappenbomber Piratenschiffe versenken', kind: 'bomber', col: [.028, .031, .036], je: 350, ca: 350, runde: 6, extra: 1000, mil: 1, luft: [-700, 300, 170, .4], was: ['Schiff', 'Schiffe'] }
};
const DEPOT = [['zur Inselbasis', ...TOR], ['zum Marinehafen', MARINE.tor[0], MARINE.tor[1]], ['zum Flugplatz', -1150, -490]], FLAK = { n: 'Schiffskanone', dmg: 20, mann: 5, car: 4, v: 210, no: 1, auto: 1 }, MG = { n: 'Maschinengewehr', dmg: 18, mann: 5, car: 24, v: 220, no: 1, auto: 1 };
/** naechster Punkt auf einer Strasse */
export function strasse(x, z) { let b = null, bd = 1e9; const t = {}; for (const l of M.lanes) for (let s = 4; s < l.len - 3; s += 5) { M.laneAt(l, s, t); const q = dist2(t.x, t.z, x, z); if (q < bd) { bd = q; b = { x: t.x, z: t.z, yaw: t.yaw }; } } return b; }
export class Militaerjobs {
  constructor(J) { this.J = J; this.W = J.W; this.jaeger = null; }
  weg(d) { const W = this.W; this.jaeger = null; for (const q of d.Z || []) { q.keep = q.locked = 0; if (q.hp > 0 && !q.gone) W.cars.remove(q); } d.Z = null; for (const n of d.M || []) this.J.mann(n); d.M = null; if (d.B) { d.B.keep = 0; d.B.mode = 'loose'; d.B.lt = 0; d.B = null; } }
  weiter(d) {
    const W = this.W, a = d.art, c = d.c; this.weg(d); W.audio.radio();
    if (a === 'nachschub') { const L = DEPOT.filter(p => dist2(p[1], p[2], c.x, c.z) > 250), p = L[R() * L.length | 0]; d.z = { n: p[0], ...strasse(p[1], p[2]) }; d.q = dist2(d.z.x, d.z.z, c.x, c.z); d.T = d.t = 45 + d.q * .11; d.bz = 12 + R() * 8; c.hp = 100; W.hud.toast(`Funk: Bring die Munition ${d.z.n}.`, 5); }
    if (a === 'panzer') { const p = this.lager(c) || this.lager(c, 1); if (!p) return this.J.aus('Gerade ist kein Lager gemeldet.'); d.z = p; d.Z = []; d.M = []; c.hp = Math.min(100, c.hp + 40); d.hv = c.hp; for (let i = 0; i < 3; i++) { const w = i * 2.1 + .4, x = p.x + Math.sin(w) * 9, z = p.z + Math.cos(w) * 9, k = i ? 'pickup' : 'panzer', q = W.cars.add(new Car(k, x, z, R() * 6, [...ROST])); q.keep = q.locked = 1; q.hp = i ? 60 : 32; if (!i) { q.mode = 'ai'; q.ku = { c: q, ai: new RouteAI() }; } d.Z.push(q); } for (let i = 0; i < 4; i++) { const w = i * 1.57, n = W.act.npc('m2', p.x + Math.sin(w) * 5, p.z + Math.cos(w) * 5, w, { col: 'thug', armed: 1, hp: 60, keep: 1 }); n.ai = null; d.M.push(n); } W.hud.toast('Funk: Banditenlager entdeckt. Zerstör alle Fahrzeuge!', 5); }
    if (a === 'luft') { this.jaeger = 1 + Math.min(2, d.zahl >> 1); W.hud.toast('Funk: Feindliche Jets im Anflug. Hol sie vom Himmel!', 5); }
    if (a === 'bomber') { const p = this.see(c); if (!p) return this.J.aus('Gerade sind keine Piraten gemeldet.'); d.z = p; d.Z = [0, 1, 2].map(i => { const q = W.cars.add(new Car(i === 1 ? 'patrouille' : 'schnellboot', p.x + (i - 1) * 34, p.z + (i % 2) * 26, .6, [...ROST], 0)); q.keep = q.locked = 1; return q; }); W.hud.toast('Funk: Piratenverband auf See. Versenk alle drei Schiffe!', 5); }
  }
  /** ebener, freier Platz ausserhalb der Orte; weit: auch unebener */
  lager(c, weit) { for (let i = 0; i < 400; i++) { const a = R() * 6.283, r = 140 + R() * (weit ? 500 : 260), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, h = M.groundH(x, z); if (h < 2 || M.inCity(x, z, 60) || dist2(x, z, ...TOR) < 110) continue; let ok = 1; for (let k = 0; k < 10 && ok; k++) { const q = k * .628, X = x + Math.sin(q) * 13, Z = z + Math.cos(q) * 13; if (Math.abs(M.groundH(X, Z) - h) > (weit ? 5 : 2.6) || M.pushOut({ x: X, z: Z }, 2.5, h - 1, h + 3)) ok = 0; } if (ok && !M.pushOut({ x, z }, 4, h - 1, h + 3)) return { x, z }; } return null; }
  /** offenes Wasser vor dem Flugzeug, sonst irgendwo in der Naehe */
  see(c) { for (let i = 0; i < 500; i++) { const a = c.yaw + (R() - .5) * (i < 200 ? 1.2 : 6.283), r = 550 + R() * 450, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (x < -1450 || x > 820 || z < -1500 || z > 1300) continue; let ok = 1; for (let k = 0; k < 12 && ok; k++) for (const u of [0, 50, 95]) if (M.groundH(x + Math.sin(k * .5236) * u, z + Math.cos(k * .5236) * u, 6) > -3) ok = 0; if (ok && !M.schiffe.some(s => dist2(s.x, s.z, x, z) < s.L + 130)) return { x, z }; } return null; }
  salve(q, w, s, y = 1.6) { const W = this.W, P = W.player, c = P.car || P, d = Math.hypot(c.x - q.x, c.y - q.y, c.z - q.z), t = d / w.v, X = c.x + (c.vx || 0) * t + (R() - .5) * s - q.x, Y = c.y + 1 + (c.vy || 0) * t + (R() - .5) * s * .6 - q.y - y, Z = c.z + (c.vz || 0) * t + (R() - .5) * s - q.z, e = Math.hypot(X, Y, Z) || 1; W.act.shots.push({ x: q.x, y: q.y + y, z: q.z, vx: X / e * w.v, vy: Y / e * w.v, vz: Z / e * w.v, t: 2.2, age: 0, from: { car: q }, w }); W.audio.gun(q.x, q.z, w); W.fx.flash(q.x, q.y + y, q.z, 18, 0xffc27a); }
  update(d, dt, drin, rest, mark, geld) {
    const W = this.W, P = W.player, c = d.c, J = this.J, a = d.art;
    if (a === 'nachschub') {
      const x = J.lohn((d.J.je + d.q * .12 + 80 * rest) * c.hp / 100); W.hud.timer(Math.max(0, d.t)); mark(d.z.x, d.z.z, 5); W.hud.goal(`Bring die Munition <b>${d.z.n}</b>`, `Ladung ${Math.round(c.hp)} % · ${x} € · ${geld}`); this.bandit(d, dt);
      if (drin && dist2(c.x, c.z, d.z.x, d.z.z) < 13 && c.v < 2) { J.zahle((d.J.je + d.q * .12 + 80 * rest) * c.hp / 100, 'Ladung abgeliefert.'); if (J.d === d) J.weiter(); } return;
    }
    W.hud.timer(null); if (a === 'panzer') { /* der gekaufte Panzer ist fast unverwundbar, im Einsatz sollen Treffer zaehlen */ const f = (d.hv ?? c.hp) - c.hp; if (f > .01 && c.hp > 1) c.hp = Math.max(1, c.hp - f * 24); d.hv = c.hp; }
    if (a === 'luft') { const L = W.act.jaeger?.L || []; for (const u of L) if (u.c.hp <= 0 && !u.gez) { u.gez = 1; J.zahle(d.J.je, 'Abschuss!'); this.jaeger = 1 + Math.min(2, d.zahl >> 1); } const z = L.filter(u => u.c.hp > 0 && !u.fort).map(u => [dist2(u.c.x, u.c.z, c.x, c.z), u.c]).sort((a, b) => a[0] - b[0])[0]; W.hud.markers = z ? [{ x: z[1].x, z: z[1].z, y: z[1].y }] : []; W.hud.goal(z ? `Schieß den <b>feindlichen Jet</b> ab` : 'Halt Ausschau nach <b>feindlichen Jets</b>', `${d.zahl} ${d.J.was[d.zahl === 1 ? 0 : 1]} · ${geld}`); if (!c.fly && c.v < 2) W.hud.goal('Heb wieder <b>ab</b>', geld); return; }
    const Z = d.Z || []; for (const q of Z) if (q.hp <= 0 && !q.gez) { q.gez = 1; q.keep = q.locked = 0; J.zahle(d.J.je, a === 'panzer' ? 'Fahrzeug zerstört!' : 'Schiff versenkt!'); }
    const off = Z.filter(q => q.hp > 0 && !q.gone); if (!off.length) { d.Z = d.Z.filter(q => q.hp > 0); return J.weiter(); }
    const n = off.map(q => [dist2(q.x, q.z, c.x, c.z), q]).sort((a, b) => a[0] - b[0])[0]; mark(n[1].x, n[1].z, 5); W.hud.goal(a === 'panzer' ? 'Zerstör das <b>Banditenlager</b>' : 'Versenk die <b>Piratenschiffe</b>', `Noch ${off.length} · ${geld}`);
    if (a === 'panzer') { const t = off.find(q => q.ku); if (t) { const e = dist2(t.x, t.z, P.x, P.z); if (e < 130) panzerKI({ W, free: 0 }, t.ku, e, M.ray ? M.ray(t.x, t.y + 2, t.z, (P.x - t.x) / e, (P.y - t.y) / e, (P.z - t.z) / e, e) >= e - 5 : true, P, dt); else { t.thr = 0; t.brk = 1; } } for (const m of d.M || []) if (m.hp > 0) m.ai = dist2(m.h.x, m.h.z, P.x, P.z) < 75 ? 'fight' : null; }
    else if (!W.tarn && c.fly && n[0] < 420 && (d.fl = (d.fl || 0) - dt) < 0) { d.fs = d.fs > 0 ? d.fs - 1 : 7; d.fl = d.fs > 0 ? .1 : 1.4 + R(); this.salve(n[1], FLAK, 8 + n[0] * .05, 3); }
  }
  /** Banditen im Pickup haengen sich an den Laster und schiessen; Rammen oder Abhaengen hilft */
  bandit(d, dt) {
    const W = this.W, c = d.c, B = d.B; if (!B) { if ((d.bz -= dt) > 0 || M.inCity(c.x, c.z, 30) || c.v < 6) return; const o = {}; for (let k = 0; k < 90; k++) { const l = M.lanes[R() * M.lanes.length | 0]; M.laneAt(l, R() * l.len, o); const q = dist2(o.x, o.z, c.x, c.z); if (q < 45 || q > 120 || ((o.x - c.x) * Math.sin(c.yaw) + (o.z - c.z) * Math.cos(c.yaw)) > 0 || W.cars.list.some(e => dist2(e.x, e.z, o.x, o.z) < 8)) continue; const b = d.B = W.cars.add(new Car('pickup', o.x, o.z, o.yaw, [...ROST])); b.mode = 'ai'; b.keep = b.locked = b.lights = 1; b.driver = { type: 'm2', col: randomLook(R) }; b.ku = { ai: new RouteAI(), t: 45, cd: 2 }; W.hud.toast('Banditen! Sie wollen die Munition. Häng sie ab!', 4); W.audio.alert(); return; } d.bz = 1; return; }
    const u = B.ku, e = dist2(B.x, B.z, c.x, c.z); u.t -= dt; if (B.hp <= 0 || B.gone || B.sunk || e > 260 || u.t < 0) { if (B.hp <= 0) W.hud.toast('Die Banditen sind erledigt.', 3); else W.hud.toast('Du hast die Banditen abgehängt.', 3); B.keep = 0; B.mode = 'loose'; B.lt = 0; d.B = null; d.bz = 25 + R() * 20; return; }
    u.ai.step(B, c.x, c.z, clamp(e * .5 + c.v * .95, 5, 38), dt, 22); if ((u.cd -= dt) < 0 && e < 60) { u.s = u.s > 0 ? u.s - 1 : 5; u.cd = u.s > 0 ? .11 : 1.8 + R(); this.salve(B, MG, 2 + e * .07); }
  }
}
