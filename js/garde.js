// Rote Garde: die eigene Truppe der Inselbewohner. Das Transportflugzeug (inselwehr.js) bringt Soldaten, Militaerwagen, Panzer und Boote; sie marschieren im Gleichschritt in der eingestellten Aufstellung hinterher, die Wagen in Kolonne genau auf dem Weg, den man selbst genommen hat.
// Baut auf der Privatarmee auf (armee.js): zielen, schiessen, Verluste. Gespeichert wird nur records.garde = [Aufstellung, Groesse].
import * as M from './world_map.js';
import { Armee } from './armee.js'; import { driveTo, RouteAI } from './actors.js'; import { kleiden } from './fahndung.js';
import { LACK, WEHR } from './inselwehr.js'; import { clamp, dist2, damp, dampA, lerp } from './util.js';
const PI = Math.PI;
export const FORM = [['Zweierreihe', 'Immer zwei nebeneinander'], ['Einzelreihe', 'Einer hinter dem anderen'], ['Block', 'Vier nebeneinander, wie bei einer Parade'], ['Keil', 'Wie ein Pfeil, du bist die Spitze'], ['Schutzkreis', 'Rund um dich, Blick nach außen']];
export const GROESSE = [['Klein', '4 Soldaten, 1 Panzer, 1 Wagen', { s: 4, j: 1, p: 1, h: 0, b: 1, c: 1 }], ['Mittel', '8 Soldaten, 2 Panzer, 2 Wagen, 1 Hubschrauber', { s: 8, j: 2, p: 2, h: 1, b: 2, c: 1 }], ['Groß', '16 Soldaten, 3 Panzer, 3 Wagen, 2 Hubschrauber', { s: 16, j: 3, p: 3, h: 2, b: 3, c: 2 }]];
/** staerker als die beste Ausbildung der Privatarmee */ const STUFE = { n: 'Rote Garde', hp: 2000, tr: .96, kr: 2.5, sz: .28 };
/** ein Schritt auf den Platz in der Reihe zu; vorn: wer den Takt angibt */
export function schritt(W, h, q, dt, vorn) {
  const dx = q.x - h.x, dz = q.z - h.z, e = Math.hypot(dx, dz), v = e < .1 ? 0 : Math.min(7.5, e * 2.8); h.sv = damp(h.sv || 0, v, 9, dt); if (v) { const s = Math.min(e, h.sv * dt); h.x += dx / e * s; h.z += dz / e * s; M.pushOut(h, .34, h.y, h.y + 1.7); }
  const geht = h.sv > .35; if (!geht) h.sv = 0; h.yaw = dampA(h.yaw, geht && e > .5 ? Math.atan2(dx, dz) : q.yaw, geht ? 9 : 5, dt); h.speed = h.sv; h.anim = geht ? 'move' : 'idle'; h.y = damp(h.y, M.walkH(h.x, h.z, h.y + 1), 18, dt); if (geht && vorn && vorn !== h && vorn.anim === 'move' && Math.abs(vorn.sv - h.sv) < 1.2) h.ph = vorn.ph; /* Gleichschritt */
}
export class Garde extends Armee {
  constructor(W) { super(W); this.farbe = LACK; this.tracht = WEHR.militaer; this.halt = 0; this.w = []; this.ya = 0; this.pause = 0; }
  get e() { const r = this.W.records; if (!Array.isArray(r.garde)) r.garde = [0, 1]; r.garde[0] = clamp(r.garde[0] | 0, 0, FORM.length - 1); r.garde[1] = clamp(r.garde[1] | 0, 0, GROESSE.length - 1); return r.garde; }
  get d() { return { s: 0, j: 0, p: 0, h: 0, k: 0, b: 0, c: 0, x: 0, y: 0, t: 5, e: 0, ...GROESSE[this.e[1]][2] }; }
  get stufe() { return STUFE; }
  drill(n) { n.hp = STUFE.hp; n.tr = STUFE.tr; n.kr = STUFE.kr; n.s = 3; n.wa = 8; n.garde = 1; kleiden(n, WEHR.militaer); }
  verlust(k) { (this.aus[k] ||= []).push(this.W.time + 45); }
  ruf(an) { const W = this.W; if (an && !W.abwehr.bewohner) return; this.an = an ? 1 : 0; this.t = this.pause = this.halt = 0; this.w = []; W.audio.radio(); if (!an) this.weg(); W.hud.toast(an ? 'Die Rote Garde kommt! Schau zum Himmel.' : 'Die Rote Garde zieht ab.', 4); }
  // ---- der Weg, den man gegangen ist
  spur() {
    const P = this.W.player, o = P.car || P, L = this.w; let z = L[L.length - 1]; if (z && dist2(z.x, z.z, o.x, o.z) > 30) { L.length = 0; z = null; } if (!z) { L.push({ x: o.x - Math.sin(o.yaw), z: o.z - Math.cos(o.yaw), l: 0 }); z = L[0]; } const d = dist2(z.x, z.z, o.x, o.z); if (d > .4) { L.push({ x: o.x, z: o.z, l: z.l + d }); if (L.length > 1100) L.splice(0, 200); } this.jetzt = z.l + d;
    if ((P.h.speed || 0) > .5 || P.car) this.ya = dampA(this.ya, o.yaw, 4, .033);
  }
  /** Stelle auf dem Weg, s Meter hinter einem */
  stelle(s) { const L = this.w, P = this.W.player, o = P.car || P, l = this.jetzt - s; let a = 0, b = L.length - 1; if (b < 1 || l <= L[0].l) { const p = L[0], q = L[1] || o, yaw = Math.atan2(q.x - p.x, q.z - p.z), r = p.l - l; return { x: p.x - Math.sin(yaw) * r, z: p.z - Math.cos(yaw) * r, yaw }; } while (a < b) { const m = a + b + 1 >> 1; if (L[m].l <= l) a = m; else b = m - 1; } const p = L[a], q = L[a + 1] || { x: o.x, z: o.z, l: this.jetzt }, w = L[Math.max(0, a - 2)], v = L[Math.min(L.length - 1, a + 3)], k = clamp((l - p.l) / Math.max(.01, q.l - p.l)); return { x: lerp(p.x, q.x, k), z: lerp(p.z, q.z, k), yaw: v === w ? o.yaw : Math.atan2(v.x - w.x, v.z - w.z) }; }
  ort(i) {
    const P = this.W.player, n = this.S[i]; if (this.halt && n?.hq) return n.hq; const f = this.e[0]; let q;
    if (f === 3 || f === 4) { const k = (i >> 1) + 1, s = i % 2 ? 1 : -1, w = this.ya, N = Math.max(4, this.S.length), a = f === 4 ? i / N * 6.283 : 0, r = 2.6 + N * .14, u = f === 4 ? Math.sin(a) * r : s * k * 1.25, v = f === 4 ? Math.cos(a) * r : -k * 1.3 - .4, S = Math.sin(w), C = Math.cos(w); q = { x: P.x + C * u + S * v, z: P.z - S * u + C * v, yaw: f === 4 ? Math.atan2(C * u + S * v, -S * u + C * v) : w }; }
    else { const b = [2, 1, 4][f], t = i / b | 0, u = (i % b - (b - 1) / 2) * (f === 2 ? 1.15 : 1.4); q = this.stelle(2.6 + t * 1.75); q.x += Math.cos(q.yaw) * u; q.z -= Math.sin(q.yaw) * u; }
    M.pushOut(q, .4, P.y + .1, P.y + 1.7); if (Math.abs(M.groundH(q.x, q.z, P.y + 1.2) - P.y) > 3) { const r = this.stelle(1.5 + i * .8); q = r; } if (this.halt && n) n.hq = q; return q;
  }
  marsch(n, i, q, e, dt) { const h = n.h; if (e > 7) { this.W.act.moveTo(h, q.x, q.z, 7.4, dt, .6); return; } schritt(this.W, h, q, dt, this.S[0]?.h); h.guard = 0; }
  /** Wagen folgen in Kolonne dem gegangenen oder gefahrenen Weg */
  kolonne(u, i, dt) {
    const c = u.c, W = this.W, P = W.player, L = this.w, reihen = P.car ? 0 : Math.ceil(this.S.length / [2, 1, 4, 2, 9][this.e[0]]) * 1.75; if (this.halt) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; return; } const s = (P.car ? P.car.L + 7 : 9 + reihen) + i * 11; let b = 1e9, bl = 0; for (let k = L.length - 1; k >= 0; k -= 3) { const d = dist2(L[k].x, L[k].z, c.x, c.z); if (d < b) { b = d; bl = L[k].l; } } const rest = this.jetzt - s - bl;
    if (rest < 1.5 && (b < 14 || dist2(c.x, c.z, P.x, P.z) < 26)) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; return; } const z = this.stelle(this.jetzt - Math.min(this.jetzt - s + 4, bl + 8 + c.v * .55)); driveTo(c, z.x, z.z, clamp((P.car?.v || P.h.speed || 0) + rest * .45, 4, u.k === 'p' ? 24 : 46), dt);
  }
  // ---- Nachschub aus dem Flugzeug
  bringt(boden, luft) { const W = this.W, P = W.player; if (this.t <= 0 && luft) { const n = this.V.filter(u => u.k === 'h').length; if (n < this.soll('h')) { const w = Math.random() * 6.28; this.neu('h', P.x + Math.sin(w) * 170, P.z + Math.cos(w) * 170, w + PI, Math.max(P.y, M.groundH(P.x, P.z)) + 60); } } if (!luft || W.iwehr.f || W.iwehr.rampe.a || this.pause > W.time || !this.fehlt() || (P.car?.v || 0) > 26) return; this.pause = W.time + 45; W.iwehr.bringe(); void boden; }
  soll(k) { const T = this.aus[k] ||= []; while (T.length && T[0] < this.W.time) T.shift(); const m = this.d[k], g = this.W.q.small ? Math.ceil(m * .5) : m; return Math.max(0, g - T.length); }
  /** was fehlt noch: Boote auf dem Wasser, sonst Soldaten, Wagen, Panzer im Wechsel */
  fehlt(rollt) {
    const W = this.W, P = W.player, F = [...W.iwehr.F, ...W.iwehr.rampe.E].filter(q => q.garde), da = k => this.V.filter(u => u.k === k).length + F.filter(q => q.garde === k).length; if (P.car?.fly || W.raum.an) return null; if (P.car?.boat || P.state === 'swim') return da('b') < this.soll('b') ? { garde: 'b', boot: 1, k: 'schnellboot' } : da('c') < this.soll('c') ? { garde: 'c', boot: 1, k: 'patrouille' } : null;
    const s = this.soll('s') - this.S.filter(n => n.hp > 0).length - F.filter(q => q.h).length, L = [s > 0 && { garde: 's', mann: 1, n: Math.min(4, s) }, da('p') < this.soll('p') && { garde: 'p', art: 'panzer', kind: 'panzer' }, da('j') < this.soll('j') && { garde: 'j', art: 'militaer', kind: ['mlaster', 'panzerwagen', 'pickup'][da('j') % 3] }].filter(Boolean); if (rollt) { /* erst die Wagen im Wechsel, dann die Soldaten */ const V = L.filter(g => !g.mann); return V[(da('p') + da('j')) % (V.length || 1)] || L[0]; } return L.length ? L[(this.nr++) % L.length] : null;
  }
  /** gelandet: ab in die Reihe */
  nimm(q) {
    const W = this.W; if (!this.an) { q.c ? W.cars.remove(q.c) : W.humans.remove(q.h); return; } if (q.h) { const h = q.h; h.y = M.groundH(q.x, q.z, q.y + 1); h.tilt = h.tiltT = h.roll = h.off = 0; h.show = true; const n = { h, hp: 1, armed: 1, cd: 1, bu: 0, zt: 0, weg: 0 }; this.drill(n); this.S.push(n); return; }
    const c = q.c; c.roll = c.pitch = 0; c.keep = c.lights = c.heer = 1; c.panz = STUFE.sz; const u = { k: q.garde, c, w: Math.random() * 6.28, n: { tr: STUFE.tr, kr: STUFE.kr, s: 3, cd: 1, bu: 0, zt: 0, h: { x: q.x, y: q.y, z: q.z, yaw: c.yaw } } };
    if (q.boot) { c.y = 0; c.mode = 'ki'; c.flotte = 1; u.o = [q.x, q.z]; u.hs = []; this.leute(u); } else { c.y = q.y + .05; c.mode = 'ai'; c.esk = c.dienst = 1; c.wege = new RouteAI(); } this.V.push(u);
  }
  leute(u) { const W = this.W, c = u.c; for (const p of c.kind === 'schnellboot' ? [[0, .56, 1.5, 'idle', 1], [0, .72, -.72, 'sit', 0]] : [[0, 1.36, 2.5, 'idle', 1]]) u.hs.push([W.iwehr.soldat(c.x, 1.4, c.z, c.yaw), ...p]); }
  update(dt) {
    const W = this.W, P = W.player; if (W.title) { if (this.S.length || this.V.length) this.weg(); this.an = 0; return; } if (!this.an) return; if (!W.abwehr.bewohner) return this.ruf(0); this.spur(); const frei = !W.mis.cur && !W.mis.cine && !P.dead && !W.resp && !W.wett?.an && !W.fangen?.an; this.t -= dt; this.soldaten(dt, frei); this.fahrzeuge(dt, frei); if (this.t <= 0) this.t = .45;
  }
  // ---- Einstellen: am Befehlsstand und in der App
  menue() {
    const W = this.W, e = this.e, neu = () => { W.save(0); W.later(.05, () => this.menue()); }, z = this.S.filter(n => n.hp > 0).length, v = this.V.length; if (!W.abwehr.bewohner) return;
    W.hud.dialog('Rote Garde', this.an ? `Bei dir: ${z} Soldaten und ${v} Fahrzeuge. Sie folgen dir überall hin und kämpfen für dich.` : 'Deine eigene Truppe. Hat das Transportflugzeug Platz, landet es neben dir und alles rollt heraus. Sonst kommt die Truppe am Fallschirm, auf dem Wasser mit Booten.', [
      [this.an ? 'Wegschicken' : 'Zu mir rufen', this.an ? '' : 'Kostet nichts', () => this.ruf(!this.an)], ...(this.an ? [[this.halt ? 'Folgt mir!' : 'Halt! Hier warten', '', () => { this.halt = this.halt ? 0 : 1; for (const n of this.S) n.hq = null; W.audio.radio(); W.hud.toast(this.halt ? 'Die Garde bleibt stehen.' : 'Die Garde folgt dir.', 3); }]] : []),
      [`Aufstellung: ${FORM[e[0]][0]}`, FORM[e[0]][1], () => { e[0] = (e[0] + 1) % FORM.length; for (const n of this.S) n.hq = null; neu(); }], [`Größe: ${GROESSE[e[1]][0]}`, GROESSE[e[1]][1], () => { e[1] = (e[1] + 1) % GROESSE.length; this.pause = 0; neu(); }], ['Zurück', '', () => W.later(.05, () => W.abwehr.pult())]]);
  }
}
