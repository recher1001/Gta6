// Rote Garde: die eigene Truppe der Inselbewohner. Das Transportflugzeug (inselwehr.js) bringt Soldaten, Militaerwagen, Panzer und Boote; sie marschieren im Gleichschritt in der eingestellten Aufstellung hinterher, die Wagen in Kolonne genau auf dem Weg, den man selbst genommen hat.
// Baut auf der Privatarmee auf (armee.js): zielen, schiessen, Verluste. Gespeichert wird nur records.garde = [Aufstellung, Groesse].
import * as M from './world_map.js';
import { Armee } from './armee.js'; import { driveTo, RouteAI } from './actors.js'; import { kleiden } from './fahndung.js';
import { Staffel } from './staffel.js'; import { ORTE } from './feldzug.js'; import { Wagenwand, platzMachen } from './wagenwand.js'; import { Schar, aus } from './schar.js'; import { LACK, WEHR } from './inselwehr.js'; import { clamp, dist2, damp, dampA, lerp } from './util.js';
const PI = Math.PI;
export const FORM = [['Zweierreihe', 'Immer zwei nebeneinander'], ['Einzelreihe', 'Einer hinter dem anderen'], ['Block', 'Vier nebeneinander, wie bei einer Parade'], ['Keil', 'Wie ein Pfeil, du bist die Spitze'], ['Schutzkreis', 'Rund um dich, Blick nach außen']];
export const GROESSE = [['Klein', '4 Soldaten, 1 Panzer, 1 Wagen, dazu Hubschrauber und Jets', { s: 4, j: 1, p: 1, h: 1, k: 1, b: 1, c: 1 }], ['Mittel', '8 Soldaten, 2 Panzer, 2 Wagen, dazu Hubschrauber und Jets', { s: 8, j: 2, p: 2, h: 1, k: 2, b: 2, c: 1 }], ['Groß', '16 Soldaten, 3 Panzer, 3 Wagen, dazu Hubschrauber und Jets', { s: 16, j: 3, p: 3, h: 2, k: 2, b: 3, c: 2 }], ['Armee', '50 Soldaten, 15 Panzer und Wagen, dazu Hubschrauber und Jets', { s: 10, g: 50, w: 12, j: 1, p: 2, h: 2, k: 2, b: 2, c: 1 }], ['Große Armee', '100 Soldaten, 21 Panzer und Wagen, dazu Hubschrauber und Jets', { s: 10, g: 100, w: 18, j: 1, p: 2, h: 3, k: 3, b: 3, c: 2 }], ['Riesenarmee', '150 Soldaten, 27 Panzer und Wagen, dazu Hubschrauber und Jets', { s: 10, g: 150, w: 24, j: 1, p: 2, h: 4, k: 4, b: 3, c: 2 }], ['Streitmacht', '200 Soldaten, 33 Panzer und Wagen, dazu Hubschrauber und Jets', { s: 10, g: 200, w: 30, j: 1, p: 2, h: 4, k: 4, b: 3, c: 2 }], ['Riesenkolonne', '2000 Soldaten, 200 lang und 10 breit, rundum 96 Panzer und Wagen, darüber neun Jets', { s: 10, g: 2000, w: 96, l: 1, j: 0, p: 0, h: 4, k: 4, b: 3, c: 2 }]]; const LANG = GROESSE.length - 1;
/** staerker als die beste Ausbildung der Privatarmee */ const STUFE = { n: 'Rote Garde', hp: 2000, tr: .96, kr: 2.5, sz: .28 };
/** ein Schritt auf den Platz in der Reihe zu; vorn: wer den Takt angibt */
export function schritt(W, h, q, dt, vorn) {
  const dx = q.x - h.x, dz = q.z - h.z, e = Math.hypot(dx, dz), v = e < .1 ? 0 : Math.min(7.5, e * 2.8); h.sv = damp(h.sv || 0, v, 9, dt); if (v) { const s = Math.min(e, h.sv * dt); h.x += dx / e * s; h.z += dz / e * s; M.pushOut(h, .34, h.y, h.y + 1.7); }
  const geht = h.sv > .35; if (!geht) h.sv = 0; h.yaw = dampA(h.yaw, geht && e > .5 ? Math.atan2(dx, dz) : q.yaw, geht ? 9 : 5, dt); h.speed = h.sv; h.anim = geht ? 'move' : 'idle'; h.y = damp(h.y, M.walkH(h.x, h.z, h.y + 1), 18, dt); if (geht && vorn && vorn !== h && vorn.anim === 'move' && Math.abs(vorn.sv - h.sv) < 1.2) h.ph = vorn.ph; /* Gleichschritt */
}
export class Garde extends Armee {
  constructor(W) { super(W); this.farbe = LACK; this.tracht = WEHR.militaer; this.halt = 0; this.w = []; this.ya = 0; this.pause = 0; this.schar = new Schar(W); this.wand = new Wagenwand(W); this.Z = []; this.flug = new Staffel(W, () => this.keil(), 1); }
  /** die Flugstaffel ueber der Kolonne: neun Jets bei der Riesenkolonne, fuenf bei den anderen grossen Armeen */
  keil() { const W = this.W, P = W.player, c = P.car; if (!this.an || !this.d.g || W.mis.cur || W.mis.cine || P.dead || W.resp || W.raum.an) return null; return { x: P.x, y: c?.fly ? M.groundH(P.x, P.z) : P.y, z: P.z, yaw: c ? c.yaw : this.ya, n: this.d.l ? W.q.small ? 7 : 9 : 5, flug: c?.fly && (c.fv || c.v) > 30 ? c : null }; }
  get e() { const r = this.W.records; if (!Array.isArray(r.garde)) r.garde = [0, 1]; r.garde[0] = clamp(r.garde[0] | 0, 0, FORM.length - 1); r.garde[1] = clamp(r.garde[1] | 0, 0, GROESSE.length - 1); return r.garde; }
  get d() { return { s: 0, j: 0, p: 0, h: 0, k: 0, b: 0, c: 0, x: 0, y: 0, t: 5, e: 0, ...GROESSE[this.e[1]][2] }; }
  get stufe() { return STUFE; }
  /** so sehen die Mitspieler einen Gardisten (net.js) */ get leib() { return { hp: STUFE.hp, wa: 8, zieh: h => kleiden({ h }, WEHR.militaer) }; }
  drill(n) { n.hp = STUFE.hp; n.tr = STUFE.tr; n.kr = STUFE.kr; n.s = 3; n.wa = 8; n.garde = 1; kleiden(n, WEHR.militaer); }
  verlust(k) { (this.aus[k] ||= []).push(this.W.time + 45); }
  ruf(an) { const W = this.W; if (an && !W.abwehr.bewohner) return; this.an = an ? 1 : 0; this.mehr = 0; this.mt = W.time + 40; this.t = this.pause = this.halt = 0; this.w = []; W.audio.radio(); if (!an) { this.weg(); this.schar.weg(); this.wand.weg(); } W.hud.toast(an ? 'Die Rote Garde kommt! Schau zum Himmel.' : 'Die Rote Garde zieht ab.', 4); }
  // ---- der Weg, den man gegangen ist
  spur() {
    const P = this.W.player, o = P.car || P, L_ = this.w; if (P.car || P.state === 'swim') this.fa = 1; else if (this.d.l) { const z = L_[L_.length - 1]; if (this.fa || this.lw !== this.e[1] || !z || dist2(z.x, z.z, o.x, o.z) > 30) { this.fa = 0; if (!this.taugt()) this.anlauf(); } } this.lw = this.e[1]; const L = this.w; let z = L[L.length - 1]; if (z && dist2(z.x, z.z, o.x, o.z) > 30) { L.length = 0; z = null; } if (!z) { L.push({ x: o.x - Math.sin(o.yaw), z: o.z - Math.cos(o.yaw), l: 0 }); z = L[0]; } const d = dist2(z.x, z.z, o.x, o.z); if (d > .4) { L.push({ x: o.x, z: o.z, l: z.l + d }); if (L.length > 1500) L.splice(0, 200); } this.jetzt = z.l + d;
    if ((P.h.speed || 0) > .5 || P.car) this.ya = dampA(this.ya, o.yaw, 4, .033);
  }
  /** Riesenkolonne: ist der gegangene Weg lang genug und ueberall an Land? */
  taugt() { const L = this.w, P = this.W.player, z = L[L.length - 1]; if (!z || dist2(z.x, z.z, P.x, P.z) > 30 || z.l - L[0].l < 315) return false; for (let i = L.length - 1; i >= 0 && z.l - L[i].l < 315; i -= 8) if (M.groundH(L[i].x, L[i].z) < .5) return false; return true; }
  /** sonst einen suchen: von einem weg nach hinten, um Haeuser herum und nie ins Wasser */
  anlauf() {
    const P = this.W.player, Q = [{ x: P.x, z: P.z }], q = {}; let a = P.yaw + PI, y = M.groundH(P.x, P.z);
    for (let i = 0; i < 108; i++) { const p = Q[Q.length - 1]; let b = null, bs = 1e9; for (const w of [0, .15, -.15, .3, -.3, .5, -.5, .8, -.8, 1.15, -1.15, 1.6, -1.6]) { const r = a + w, s = Math.sin(r), c = Math.cos(r); let k = Math.abs(w); for (const [v, u] of [[3, 0], [5, -5], [5, 5], [14, 0]]) { q.x = p.x + s * v + c * u; q.z = p.z + c * v - s * u; const x = q.x, z = q.z, g = M.groundH(x, z); if (g < .8) k += v === 3 ? 60 : 6; if (Math.abs(g - y) > v * .7) k += v === 3 ? 8 : 1; M.pushOut(q, 1, g + .3, g + 1.8); k += Math.min(6, Math.hypot(q.x - x, q.z - z)) * (v === 3 ? 4 : 1); } for (let j = Q.length - 9; j >= 0; j -= 3) if (dist2(Q[j].x, Q[j].z, p.x + s * 9, p.z + c * 9) < 17) { k += 5; break; } if (k < bs) { bs = k; b = r; } } a = b; const n = { x: p.x + Math.sin(a) * 3, z: p.z + Math.cos(a) * 3 }; y = M.groundH(n.x, n.z); Q.push(n); }
    this.w = Q.reverse().map((p, i) => ({ x: p.x, z: p.z, l: i * 3 })); for (const u of this.schar.L) u.neu = 1;
  }
  /** Stelle auf dem Weg, s Meter hinter einem */
  stelle(s) { const L = this.w, P = this.W.player, o = P.car || P, l = this.jetzt - s; let a = 0, b = L.length - 1; if (b < 1 || l <= L[0].l) { const p = L[0], q = L[1] || o, yaw = Math.atan2(q.x - p.x, q.z - p.z), r = p.l - l; return { x: p.x - Math.sin(yaw) * r, z: p.z - Math.cos(yaw) * r, yaw }; } while (a < b) { const m = a + b + 1 >> 1; if (L[m].l <= l) a = m; else b = m - 1; } const p = L[a], q = L[a + 1] || { x: o.x, z: o.z, l: this.jetzt }, w = L[Math.max(0, a - 2)], v = L[Math.min(L.length - 1, a + 3)], k = clamp((l - p.l) / Math.max(.01, q.l - p.l)); return { x: lerp(p.x, q.x, k), z: lerp(p.z, q.z, k), yaw: v === w ? o.yaw : Math.atan2(v.x - w.x, v.z - w.z) }; }
  /** so viele Plaetze gehoeren den echten Soldaten vorn, dahinter kommt die Schar (schar.js) */
  get vorn() { const m = this.d.s; return this.W.q.small ? Math.ceil(m * .5) : m; }
  get alle() { return this.d.g || this.S.length; }
  /** Leibwaechter gehen direkt hinter einem: die Garde haelt dahinter Abstand */
  get platzda() { const w = this.W.wache; return w.b?.m !== 'halt' && w.L.some(n => n.h && n.hp > 0) ? 2.7 : 0; }
  /** so viele Wagen stehen in der Wand */ get wagen() { const n = Math.min(this.d.l ? 108 : 36, (this.d.w || 0) + (this.mehr || 0)); return this.W.q.small ? Math.ceil(n * (this.d.l ? .85 : .6)) : n; }
  /** Soldaten nebeneinander */ get breit() { const f = this.e[0], N = this.alle; return this.d.l ? 10 : f === 2 ? N > 160 ? 14 : N > 120 ? 12 : N > 60 ? 10 : N > 20 ? 7 : 4 : f === 1 ? 1 : 2; }
  /** Masse der grossen Armee fuer die Wagenwand: Breite, Tiefe, Abstand vorn, Radius im Schutzkreis */
  get mass() { const f = this.e[0], N = this.alle, vor = Math.max(4.6, 2.6 + this.platzda); if (f === 4) { let k = 0, c = 16, i = N - 1; while (i >= c) { i -= c; k++; c = 16 + k * 6; } return { b: 2, tief: 0, vor, kreis: vor + k * 1.6 }; } if (f === 3) { const t = Math.sqrt(N) | 0; return { b: t * 2.4, tief: t * 1.5, vor }; } const b = this.breit; return { b: b * (f ? 1.2 : 1.4), tief: Math.ceil(N / b) * 1.5, vor }; }
  /** Platz in der grossen Armee: Reihen auf dem gegangenen Weg, je Bild nur einmal gerechnet */
  feld(i) {
    const P = this.W.player, f = this.e[0], N = this.alle, vor = Math.max(4.6, 2.6 + this.platzda), z = this.W.time; if (this.zz !== z) { this.zz = z; this.Z.length = 0; } if (f === 4) { let k = 0, c = 16; while (i >= c) { i -= c; k++; c = 16 + k * 6; } const a = i / c * 6.283 + k * .2 + this.ya, r = vor + k * 1.6; return { x: P.x + Math.sin(a) * r, z: P.z + Math.cos(a) * r, yaw: a }; }
    let t, u; if (f === 3) { t = Math.sqrt(i) | 0; u = i - t * t - t; } else { const b = this.breit; t = i / b | 0; u = i % b - (b - 1) / 2; } const q = this.Z[t] ||= this.stelle(vor + t * 1.5); u *= f ? 1.2 : 1.4; return { x: q.x + Math.cos(q.yaw) * u, z: q.z - Math.sin(q.yaw) * u, yaw: q.yaw };
  }
  ort(i) {
    if (this.W.raum.an) { /* beim Bankraub dicht um einen herum, nie hinter der Wand */ const P = this.W.player; for (let k = 0; k < 8; k++) { const a = P.yaw + 2.2 + (i * 2 + k) * .785, r = 2.1 - k * .12, q = { x: P.x + Math.sin(a) * r, z: P.z + Math.cos(a) * r, yaw: P.yaw }; M.pushOut(q, .35, P.y + .1, P.y + 1.7); if (Math.abs(M.groundH(q.x, q.z, P.y + 1) - P.y) < .6) return q; } return { x: P.x, z: P.z, yaw: P.yaw }; }
    const P = this.W.player, n = this.S[i]; if (this.halt && n?.hq) return n.hq; const f = this.e[0], vor = this.platzda; let q; if (this.d.g) q = this.feld(i); else
    if (f === 3 || f === 4) { const k = (i >> 1) + 1, s = i % 2 ? 1 : -1, w = this.ya, N = Math.max(4, this.S.length), a = f === 4 ? i / N * 6.283 : 0, r = 2.6 + N * .14 + vor * .7, u = f === 4 ? Math.sin(a) * r : s * k * 1.25, v = f === 4 ? Math.cos(a) * r : -k * 1.3 - .4 - vor, S = Math.sin(w), C = Math.cos(w); q = { x: P.x + C * u + S * v, z: P.z - S * u + C * v, yaw: f === 4 ? Math.atan2(C * u + S * v, -S * u + C * v) : w }; }
    else { const b = [2, 1, 4][f], t = i / b | 0, u = (i % b - (b - 1) / 2) * (f === 2 ? 1.15 : 1.4); q = this.stelle(2.6 + vor + t * 1.75); q.x += Math.cos(q.yaw) * u; q.z -= Math.sin(q.yaw) * u; }
    M.pushOut(q, .4, P.y + .1, P.y + 1.7); if (Math.abs(M.groundH(q.x, q.z, P.y + 1.2) - P.y) > 3) { const r = this.stelle(1.5 + i * .8); q = r; } if (this.halt && n) n.hq = q; return q;
  }
  marsch(n, i, q, e, dt) { const h = n.h; if (e > 7) { this.W.act.moveTo(h, q.x, q.z, 7.4, dt, .6); return; } schritt(this.W, h, q, dt, this.S[0]?.h); aus(h, this.W.wache.L.filter(n => n.h?.show && n.hp > 0).map(n => n.h)); h.guard = 0; }
  /** Wagen folgen in Kolonne dem gegangenen oder gefahrenen Weg */
  kolonne(u, i, dt) {
    const c = u.c, W = this.W, P = W.player, L = this.w; platzMachen(W, c, dt); const reihen = P.car ? 0 : this.platzda + (this.wagen ? this.wand.hinten(this.wagen) + 2 - this.platzda : Math.ceil(this.S.length / [2, 1, 4, 2, 9][this.e[0]]) * 1.75); if (this.halt) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; return; } const s = (P.car ? P.car.L + 7 : 9 + reihen) + i * 11; let b = 1e9, bl = 0; for (let k = L.length - 1; k >= 0; k -= 3) { const d = dist2(L[k].x, L[k].z, c.x, c.z); if (d < b) { b = d; bl = L[k].l; } } const rest = this.jetzt - s - bl;
    if (rest < 1.5 && (b < 14 || dist2(c.x, c.z, P.x, P.z) < 26)) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; return; } const z = this.stelle(this.jetzt - Math.min(this.jetzt - s + 4, bl + 8 + c.v * .55)); driveTo(c, z.x, z.z, clamp((P.car?.v || P.h.speed || 0) + rest * .45, 4, u.k === 'p' ? 24 : 46), dt);
  }
  // ---- Nachschub aus dem Flugzeug
  bringt(boden, luft) { const W = this.W, P = W.player; if (this.t <= 0 && luft) { for (const k of ['h', 'k']) if (this.V.filter(u => u.k === k).length < this.soll(k)) { const w = Math.random() * 6.28, d = k === 'h' ? 170 : 420; this.neu(k, P.x + Math.sin(w) * d, P.z + Math.cos(w) * d, w + PI, Math.max(P.y, M.groundH(P.x, P.z)) + (k === 'h' ? 60 : 130)); break; } } if (luft && W.iwehr.f?.garde && !W.iwehr.f.land && W.iwehr.f.d < 70 && !P.car?.fly && !P.car?.boat && this.mehr < 6 && !(this.mt > W.time) && !this.fehlt()) { /* beim Ueberflug fallen immer wieder zwei Wagen mehr */ this.mt = W.time + 30; this.mehr += 2; } if (luft && !W.iwehr.f && !W.iwehr.rampe.a && !this.fehlt() && this.V.length) return W.iwehr.begleite(); if (!luft || W.iwehr.f || W.iwehr.rampe.a || this.pause > W.time || !this.fehlt() || (P.car?.v || 0) > 26) return; this.pause = W.time + 45; W.iwehr.bringe(); void boden; }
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
    const W = this.W, P = W.player; if (W.title) { if (this.S.length || this.V.length || this.schar.L.length) { this.weg(); this.schar.weg(); this.wand.weg(); } this.flug.weg(); this.an = 0; return; } if (!this.an) { if (!this.schar.V && W.abwehr.bewohner && (this.vb = (this.vb || 0) + dt) > 6 && !W.mis.cine) this.schar.bau(); /* schon vorher im Speicher, damit beim Rufen nichts ruckt */ this.flug.weg(); return; } if (!W.abwehr.bewohner) return this.ruf(0); this.flug.update(dt); this.spur(); const frei = !W.mis.cur && !W.mis.cine && !P.dead && !W.resp && !W.wett?.an && !W.fangen?.an; this.t -= dt; this.soldaten(dt, frei); this.schar.update(dt, this.d.g ? this.d.g - this.vorn : 0, frei); this.wand.update(dt, this.wagen, frei); this.fahrzeuge(dt, frei); if (this.t <= 0) this.t = .45;
  }
  /** Krieg mit der Roten Garde: dieselben Schlachten wie in der Handy-App Krieg */
  feldzug() {
    const W = this.W, K = W.krieg, F = W.feldzug, r = (k, t) => { const w = F.warte(k); return [t, F.hat(k) ? 'Gehört gerade dir' : w ? `Noch ${w} Min. Pause` : 'Es geht sofort los', () => F.start(k)]; }; if (F.d) return W.hud.dialog('Krieg', 'Die Schlacht läuft gerade.', [['Schlacht abbrechen', 'Rückzug', () => { if (F.an) F.ende(0, 'Du bläst den Angriff ab.'); }], ['Weiter kämpfen', '']]);
    if (W.armee.an && !this.an) W.armee.ruf(0); const g = K.G ? K.G.id : K.front?.id; W.hud.dialog('Krieg mit der Roten Garde', K.d.an ? `Du hast ${K.zahl} von 8 Gebieten erobert.` : 'Erobere die acht Gebiete der Stadt, eins nach dem anderen, oder greif gleich ein großes Ziel an.', [K.d.an ? r('k_' + g, `${ORTE['k_' + g].n} ${K.G ? 'verteidigen' : 'angreifen'}`) : ['Der Stadt den Krieg erklären', 'Acht Gebiete erobern', () => { K.erklaeren(); W.later(1.5, () => this.feldzug()); }], r('basis', 'Militärbasis angreifen'), r('marine', 'Marinehafen angreifen'), ['Zurück', '', () => W.later(.05, () => this.menue())]]);
  }
  // ---- Einstellen: am Befehlsstand und in der App
  menue() {
    const W = this.W, e = this.e, neu = () => { W.save(0); W.later(.05, () => this.menue()); }, z = this.S.filter(n => n.hp > 0).length + this.schar.L.length, v = this.V.length + this.wand.L.length; if (!W.abwehr.bewohner) return;
    W.hud.dialog('Rote Garde', this.an ? `Bei dir: ${z} Soldaten und ${v} Fahrzeuge. Sie folgen dir überall hin und kämpfen für dich.` : 'Deine eigene Truppe. Hat das Transportflugzeug Platz, landet es neben dir und alles rollt heraus. Sonst kommt die Truppe am Fallschirm, auf dem Wasser mit Booten.', [
      [this.an ? 'Wegschicken' : 'Zu mir rufen', this.an ? '' : 'Kostet nichts', () => this.ruf(!this.an)], ...(this.an ? [[this.halt ? 'Folgt mir!' : 'Halt! Hier warten', '', () => { this.halt = this.halt ? 0 : 1; for (const n of this.S) n.hq = null; W.audio.radio(); W.hud.toast(this.halt ? 'Die Garde bleibt stehen.' : 'Die Garde folgt dir.', 3); }]] : []),
      ...(this.an && this.wagen < (W.q.small ? 21 : 36) * (this.d.l ? 3 : 1) ? [['Mehr Fahrzeuge abwerfen', 'Das große Flugzeug wirft vier weitere ab', () => { this.mehr = (this.mehr || 0) + 4; W.audio.radio(); W.hud.toast('Vier weitere Fahrzeuge fallen vom Himmel!', 3); }]] : []),
      ['In den Krieg ziehen', W.krieg.d.an ? `${W.krieg.zahl} von 8 Gebieten erobert` : 'Die Stadt oder die Militärbasis angreifen', () => W.later(.05, () => this.feldzug())],
      [`Riesenkolonne: ${this.d.l ? 'an' : 'aus'}`, this.d.l ? 'Zurück zur vorigen Größe' : '200 Mann lang, 10 breit, rundum Panzer, darüber Jets', () => { if (this.d.l) e[1] = this.vorher ?? LANG - 1; else { this.vorher = e[1]; e[1] = LANG; e[0] = 2; } this.pause = 0; neu(); }],
      [`Aufstellung: ${FORM[e[0]][0]}`, FORM[e[0]][1], () => { e[0] = (e[0] + 1) % FORM.length; for (const n of this.S) n.hq = null; neu(); }], [`Größe: ${GROESSE[e[1]][0]}`, GROESSE[e[1]][1], () => { e[1] = (e[1] + 1) % GROESSE.length; this.pause = 0; if (this.d.g) e[0] = 2; /* im Viereck sieht die Armee am besten aus */ neu(); }], ['Zurück', '', () => W.later(.05, () => W.abwehr.pult())]]);
  }
}
