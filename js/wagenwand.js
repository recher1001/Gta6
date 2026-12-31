// Panzer- und Wagenwand der grossen Roten Garde: je mehr Soldaten, desto mehr Fahrzeuge, links, rechts und hinter dem Viereck. Ohne eigene Fahrphysik: jedes faehrt auf seinen Platz (stelle in garde.js), gezeichnet wird es wie jeder Wagen (vehicles.js, mehr).
// Faehrt man selbst, folgt die Wand als Doppelkolonne. Die Mitspieler sehen sie ueber fremdschar.js.
import * as M from './world_map.js';
import { Car } from './vehicles.js'; import { panzerZiel } from './militaer.js'; import { LACK } from './inselwehr.js'; import { clamp, damp, dampA, dist2, wrap } from './util.js';
export const ART = ['panzer', 'panzerwagen', 'panzer', 'panzer', 'mlaster', 'panzer'], R = Math.random, HOCH = 6.5;
/** eigene Militaerwagen versperren nie den Weg: was vor oder neben einem steht, weicht zur Seite */
export function platzMachen(W, c, dt) {
  const P = W.player, o = P.car || P; if (o === c || Math.abs(o.y - c.y) > 5) return; const v = P.car ? P.car.v : P.h.speed || 0, s = Math.sin(o.yaw), k = Math.cos(o.yaw), a = c.x - o.x, b = c.z - o.z, l = a * s + b * k, w = a * k - b * s, dy = Math.abs(Math.sin(c.yaw - o.yaw)), breit = c.W + (c.L - c.W) * dy + (P.car ? P.car.W + .8 : 1), lang = c.L + (P.car ? P.car.L : 0);
  if (Math.abs(w) >= breit || l < -lang || l > lang + (P.car ? 10 + v * 1.4 : 5) || l < 0 && v > .5) return; const m = Math.min(breit - Math.abs(w), (P.car ? 9 + v * .5 : 6) * dt) * (w < 0 ? -1 : 1); c.x += k * m; c.z -= s * m; c.weich = 1;
}
export class Wagenwand {
  constructor(W) { this.W = W; this.L = []; this.fr = 0; }
  weg() { this.L.length = 0; this.W.cars.mehr = null; }
  /** Platz in der Wand: erst die Seiten von vorn nach hinten, der Rest in Reihen dahinter; null: hier passt keiner hin */
  platz(i, N) {
    const G = this.W.garde, P = this.W.player; if (P.car) { const q = G.stelle(P.car.L + 9 + G.V.length * 11 + (i >> 1) * 9.5), u = i % 2 ? 2.6 : -2.6; return { x: q.x + Math.cos(q.yaw) * u, z: q.z - Math.sin(q.yaw) * u, yaw: q.yaw }; }
    const { b, tief, vor, kreis } = G.mass; if (kreis) { const a = i / N * 6.283 + G.ya, r = kreis + 5 + (N > 60 ? i % 2 * 9 : 0); return { x: P.x + Math.sin(a) * r, z: P.z + Math.cos(a) * r, yaw: a }; }
    if (G.d.l) { /* Riesenkolonne: acht vorn mit freier Mitte, dann beide Seiten entlang, der Rest hinten */
      const r = b / 2 + 3.6, s = Math.min(Math.round((N - 8) * .4), tief / 8.6 | 0); if (i < 8) { const y = G.ya, v = 15 + (i >> 2) * 10, u = [-5.4, 5.4, -10.4, 10.4][i % 4]; return { x: P.x + Math.sin(y) * v + Math.cos(y) * u, z: P.z + Math.cos(y) * v - Math.sin(y) * u, yaw: y }; }
      const k = i - 8, t = k < s * 2 ? vor + 3 + (k >> 1) * (tief - 4) / Math.max(1, s - 1) : vor + tief + 6 + ((k - s * 2) / 5 | 0) * 9, u = k < s * 2 ? k % 2 ? r : -r : ((k - s * 2) % 5 - 2) * 4.7, q = G.stelle(t); return { x: q.x + Math.cos(q.yaw) * u, z: q.z - Math.sin(q.yaw) * u, yaw: q.yaw, t };
    }
    const lang = tief + 2, s = Math.min(Math.round(N * .34), Math.max(2, Math.round(lang / 8))), rand = b / 2 + 3.4; let t, u; if (i < s * 2) { t = vor + 1.5 + (i >> 1) * Math.max(8, lang / s); u = i % 2 ? rand : -rand; }
    else { const k = i - s * 2, n = Math.max(2, Math.round((rand * 2) / 4.6) + 1), r = k / n | 0, m = Math.min(n, N - s * 2 - r * n); t = Math.max(vor + tief + 5.5, vor + 1.5 + s * Math.max(8, lang / s)) + r * 9; u = (k % n - (m - 1) / 2) * 4.6; }
    const q = G.stelle(t); return { x: q.x + Math.cos(q.yaw) * u, z: q.z - Math.sin(q.yaw) * u, yaw: q.yaw, t };
  }
  /** so weit reicht die Wand hinter das Viereck: dahinter fahren die echten Wagen */
  hinten(N) { let t = 0; if (this.W.garde.mass.kreis) return 14; for (let i = 0; i < N; i++) t = Math.max(t, this.platz(i, N).t || 0); return t; }
  update(dt, soll, frei) {
    const W = this.W, G = W.garde, P = W.player, L = this.L; if (!soll) { if (L.length) this.weg(); return; } const da = frei && !W.raum.an && !P.hidden && P.state !== 'swim' && !P.boat && !P.car?.fly && !P.car?.boat; if (!da) { W.cars.mehr = null; for (const c of L) c.neu = 1; return; }
    W.cars.mehr = L; if (L.length > soll) L.length = soll; for (let k = 0; k < 1 && L.length < soll && this.fr % 2 === 0; k++) { /* einer nach dem anderen, sonst ruckt es */ const i = L.length, q = this.platz(i, soll), c = new Car(ART[i % ART.length], q.x, q.z, q.yaw, [...LACK], P.y); c.mode = 'net'; c.lights = 1; c.heer = 1; c.f = 10.5 + (i >> 1) * (soll > 40 ? .12 : .35) + R() * .3; c.sv = 0; c.ry = R() * 6; L.push(c); }
    const z = G.schar.z, zi = z && (z.o ? z.o.live : z.n.hp > 0) ? z.h : null; this.fr++; let feuer = 0;
    for (let i = 0; i < L.length; i++) {
      const c = L[i]; if (this.fr % 8 === i % 8 || !c.q || c.neu) { const q = G.halt && c.hq ? c.hq : this.platz(i, soll); if (!(G.halt && c.hq)) { const x = q.x, v = q.z; c.eng = 0; M.pushOut(q, 2.1, P.y + .2, P.y + 2.4); if (Math.abs(q.x - x) + Math.abs(q.z - v) > 2.6 && !(c.f > 0)) { /* Gasse zu eng: dort in die Mitte des Weges, hinter die anderen */ const lg = G.d.l; let r = 0; if (lg) for (let j = 0; j < i; j++) if (L[j].eng) r++; c.eng = 1; const s = G.stelle(lg ? G.mass.vor + G.mass.tief + 44 + r * 8 : this.hinten(soll) + 9 + i * 8); q.x = s.x; q.z = s.z; q.yaw = s.yaw; } } c.q = q; c.hq = G.halt ? q : null; }
      c.weich = 0; const q = c.q; if (!(c.f > 0)) platzMachen(W, c, dt); const dx = q.x - c.x, dz = q.z - c.z, e = Math.hypot(dx, dz), boden = () => { if (Math.abs(c.y - P.y) > 6) c.y = P.y; c.settle(); };
      if (c.f > 0) { c.f -= dt; const k = 1 - Math.exp(-3 * dt); c.x += dx * k; c.z += dz * k; c.yaw = q.yaw; c.y = P.y; c.settle(); c.y += Math.max(0, c.f) * HOCH; if (c.f <= 0) { for (let n = 0; n < 5; n++) W.fx.smoke(c.x + (R() - .5) * 4, c.y + .3, c.z + (R() - .5) * 5, 1.3, .7); if (i % 3 === 0) W.audio.thud(.5); } continue; }
      if (c.neu || e > 70) { c.neu = 0; c.x = q.x; c.z = q.z; c.yaw = q.yaw; c.sv = 0; boden(); continue; }
      const v = e < .35 || c.weich ? 0 : Math.min(P.car ? 60 : 9, e * 1.5 + (P.car ? P.car.v * .6 : 0)); c.sv = damp(c.sv, v, 4, dt); if (v) { const s = Math.min(e, c.sv * dt); c.x += dx / e * s; c.z += dz / e * s; } const yw = e > 2.2 && c.sv > 1 ? Math.atan2(dx, dz) : q.yaw; c.yaw = dampA(c.yaw, yw, 2.6, dt); c.steer = clamp(wrap(yw - c.yaw)); c.vx = dx / (e || 1) * c.sv; c.vz = dz / (e || 1) * c.sv; c.spin += c.sv * dt / (c.wr || .4); c.thr = c.sv > .5 ? 1 : 0;
      if ((this.fr + i) % 3 === 0 && (c.sv > .05 || !c.fest)) { boden(); c.fest = 1; }
      if (c.kind === 'panzer') { const d = zi ? dist2(zi.x, zi.z, c.x, c.z) : 99; if (zi && d < 90 && d > 14 && W.act.level && feuer < 2) { feuer++; panzerZiel(W.act, c.ka ||= { c }, zi, dt, { car: c, net: 1, heer: 1 }); } else c.ty = dampA(c.ty ?? c.yaw, zi ? Math.atan2(zi.x - c.x, zi.z - c.z) : c.yaw, 2, dt); }
    }
  }
}
