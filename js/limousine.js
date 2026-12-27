// Limousine mit Fahrer: übers Handy rufen, hinten einsteigen, Ziel nennen. Der Fahrer haelt sich an die Strassen und bremst fuer andere. Fuer Mitspieler sieht es aus, als saesse man in einem normalen Wagen.
import * as M from './world_map.js';
import { Car } from './vehicles.js';
import { driveTo } from './actors.js';
import { taxiorte } from './taxi.js';
import { HAEUSER } from './laden.js';
import { I } from './input.js';
import { dist2, wrap } from './util.js';
const RUF = 500, euro = n => n.toLocaleString('de-DE') + ' €', tmp = {}, FAHRER = { type: 'm3', col: { av: 'm3', seed: .42 } }, preis = d => Math.round((100 + d * .8) / 10) * 10;
export class Limousine {
  constructor(W) { this.W = W; this.c = null; this.z = null; this.p = null; this.t = 0; const h = W.hud, f = h.bewegt; h.bewegt = () => { const o = f.call(h), c = this.c; if (c && !this.drin) o.push({ x: c.x, z: c.z, a: 'taxi', n: 'Deine Limousine' }); return o; }; }
  get drin() { return !!this.c && this.W.player.car === this.c; }
  /** naechster Punkt auf einer Strasse; null, wenn dort keine ist */
  strasse(x, z, weit = 90) { const e = M.nearestEdge(x, z); return e && dist2(e.x, e.z, x, z) < weit ? e : null; }
  ruf() {
    const W = this.W, P = W.player, H = W.hud; if (this.c) return H.toast('Deine Limousine ist schon unterwegs.', 3); if (W.mis.cur || W.job || W.raum.an) return H.toast('Gerade nicht, du hast zu tun.', 3); if (W.act.level) return H.toast('Mit der Inselwacht im Rücken kommt kein Fahrer.', 3); if (W.cash < RUF) return H.toast('Dafür reicht dein Geld nicht.', 3); if (!this.strasse(P.x, P.z)) return H.toast('Hier kommt kein Auto hin. Geh näher an eine Straße.', 4);
    let b = null, bw = 1e9; for (let k = 0; k < 500; k++) { const l = M.lanes[Math.random() * M.lanes.length | 0]; M.laneAt(l, Math.random() * l.len, tmp); const d = dist2(tmp.x, tmp.z, P.x, P.z); if (d < 55 || d > 320 || !W.act.hidden(tmp.x, tmp.z, 60) || W.cars.list.some(c => dist2(c.x, c.z, tmp.x, tmp.z) < 10)) continue; const w = Math.abs(d - 110); if (w < bw) { bw = w; b = { ...tmp }; } } if (!b) return H.toast('Gerade ist kein Fahrer in der Nähe. Versuch es gleich noch einmal.', 4);
    W.cash -= RUF; W.audio.coin(); const c = this.c = W.cars.add(new Car('limo', b.x, b.z, b.yaw, [.012, .012, .015])); c.mode = 'ai'; c.keep = c.esk = 1; c.lights = 1; c.driver = FAHRER; this.z = null; this.ph = 'kommt'; this.t = 0; this.p = null; H.toast('Deine Limousine ist unterwegs zu dir.', 4); W.save(0);
  }
  /** Weg auf der rechten Spur: Punkte alle drei Meter, 2,3 m rechts der Strassenmitte */
  weg(x, z) {
    const c = this.c, r = (M.route(c.x, c.z, x, z) || []).slice(0, -1), o = []; for (let i = 0; i < r.length - 1; i++) { const [a, b] = r[i], [u, v] = r[i + 1], l = Math.hypot(u - a, v - b); if (l < .05) continue; const n = Math.max(1, Math.round(l / 3)), dx = (u - a) / l, dz = (v - b) / l; for (let k = 0; k < n; k++) o.push([a + (u - a) * k / n - dz * 2.3, b + (v - b) * k / n + dx * 2.3]); }
    for (let w = 0; w < 3; w++) for (let i = 1; i < o.length - 1; i++) { o[i][0] = (o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4; o[i][1] = (o[i - 1][1] + o[i][1] * 2 + o[i + 1][1]) / 4; } this.p = o; this.i = 0; this.px = x; this.pz = z; this.pt = 0;
  }
  /** Fahrer lenkt; liefert die Entfernung zum Ziel */
  fahr(x, z, maxV, dt) {
    const W = this.W, c = this.c, s = Math.sin(c.yaw), k = Math.cos(c.yaw), weit = 8 + c.v * 1.25, D = dist2(c.x, c.z, x, z); let v = maxV; this.pt += dt; if (!this.p || this.px !== undefined && dist2(this.px, this.pz, x, z) > 12) this.weg(x, z);
    const p = this.p; if (!p.length) { this.bremst(); return D; } let b = 1e9, bi = this.i; for (let i = this.i; i < Math.min(p.length, this.i + 14); i++) { const d = dist2(p[i][0], p[i][1], c.x, c.z); if (d < b) { b = d; bi = i; } } this.i = bi; if (b > 16 && this.pt > 3) { this.weg(x, z); return D; }
    const n = Math.min(p.length - 1, bi + 2 + Math.round(c.v * .16)), q = p[n]; for (let i = bi + 3; i < Math.min(p.length - 4, bi + 16); i += 2) { const a = Math.atan2(p[i][0] - p[i - 3][0], p[i][1] - p[i - 3][1]), e = Math.atan2(p[i + 3][0] - p[i][0], p[i + 3][1] - p[i][1]), g = Math.abs(wrap(e - a)); if (g > .12) v = Math.min(v, Math.sqrt(4.2 * 9 / g + 2 * 4 * (i - bi - 3) * 3)); } v = Math.min(v, 2.5 + Math.sqrt(2 * 3.2 * Math.max(0, (p.length - 1 - bi) * 3)));
    if (!(this.dran > 0)) {
      const chk = (o, L, w, ov) => { const dx = o.x - c.x, dz = o.z - c.z, f = dx * s + dz * k; if (f <= 0 || f > weit + L || Math.abs(dx * k - dz * s) > w || Math.abs((o.y ?? c.y) - c.y) > 3) return; v = Math.min(v, Math.max(0, ov + (f - c.L - L - 2.2) * .7)); }; for (const o of W.cars.list) if (o !== c && !o.gone) chk(o, o.L, 1.9, Math.max(0, o.vx * s + o.vz * k)); for (const o of W.act.peds) chk(o.h, .4, 1.6, 0); if (W.player.car !== c) chk(W.player, .4, 1.4, 0);
      for (const o of M.nodes) if (o.city && o.e.length === 4) { const dx = o.x - c.x, dz = o.z - c.z, f = dx * s + dz * k - 9; if (f > 0 && f < 32 && Math.abs(dx * k - dz * s) < 7 && M.lightState(o.id, Math.abs(k) > Math.abs(s)) !== 2) v = Math.min(v, Math.max(0, (f - 1.5) * .6)); }
    }
    this.dran = Math.max(0, (this.dran || 0) - dt); if (v < .8 && c.v < 1) { this.steht = (this.steht || 0) + dt; if (this.steht > 14) { this.steht = 0; this.dran = 2.5; } c.thr = 0; c.brk = 1; c.stuck = 0; return D; } if (c.v > 2) this.steht = 0; if (this.i >= p.length - 2) { this.bremst(); return Math.min(D, 1); } driveTo(c, q[0], q[1], v, dt); if (c.speed > v + .6) { c.thr = 0; c.brk = Math.min(1, (c.speed - v) * .3); } return D;
  }
  bremst() { const c = this.c; c.thr = 0; c.brk = 1; c.steer *= .8; c.stuck = 0; }
  nahe(P) { const c = this.c; if (!c || P.car || this.W.mis.cur || c.v > 2 || dist2(c.x, c.z, P.x, P.z) > 4.6) return null; return { t: 'In die Limousine einsteigen', f: () => this.ein() }; }
  ein() { const W = this.W, P = W.player, c = this.c; if (c.hp <= 0) return; c.driver = null; c.esk = 0; P.enter(c); c.driver = FAHRER; c.chauf = 1; this.ph = 'wartet'; this.z = null; this.halt = 0; W.cam3.snap(); W.hud.toast('„Guten Tag. Wohin darf ich Sie bringen?“', 3); W.later(.5, () => { if (this.drin) W.hud.pages.handy('limo'); }); }
  los(n, x, z) { const W = this.W, c = this.c, e = this.strasse(x, z, 400); if (!e) return W.hud.toast('„Dorthin führt leider keine Straße.“', 3); const p = preis(dist2(c.x, c.z, x, z)); if (W.cash < p) return W.hud.toast('Dafür reicht dein Geld nicht.', 3); W.cash -= p; W.audio.coin(); this.z = { n, x: e.x, z: e.z }; this.ph = 'faehrt'; this.halt = 0; this.t = 0; this.p = null; W.way = { x, z }; W.updRoute(); W.hud.toast(`„Sehr gern. Auf nach ${n}.“`, 3); W.save(0); }
  sofort() { const W = this.W, z = this.z, c = this.c; if (!z) return; W.control = false; W.hud.fade(1, .4); W.later(.7, () => { if (this.drin) { c.x = z.x; c.z = z.z; c.vx = c.vz = 0; c.y = M.groundH(z.x, z.z, 9); c.settle(); W.player.x = z.x; W.player.z = z.z; W.player.y = c.y; } W.cam3.snap(); W.control = true; W.hud.fade(0, .6); }); }
  /** statt der Eingaben des Spielers (player.js) */
  lenk(c, dt) {
    const W = this.W, P = W.player; if (I.use && W.control) { I.use = false; this.halt = 1; } if (I.horn && !this.hn) W.audio.horn(c.x, c.z); this.hn = I.horn;
    if (this.halt) { this.bremst(); if (c.v < 1.5) { this.halt = 0; this.aus(); } return; } if (this.ph !== 'faehrt' || !this.z) return this.bremst();
    const stadt = M.inCity(c.x, c.z), d = this.fahr(this.z.x, this.z.z, stadt ? 15 : 24, dt); if (d < 6) { this.ph = 'wartet'; W.way = null; W.updRoute(); W.audio.good(); W.hud.toast(`„Wir sind da: ${this.z.n}.“`, 4); this.z = null; this.aus(1); }
  }
  /** aussteigen lassen; der Wagen wartet noch */
  aus(da) { const W = this.W, c = this.c, P = W.player; this.ph = 'wartet'; this.t = 0; if (da) { this.halt = 1; return; } c.chauf = 0; P.h.anim = 'idle'; P.leave(true); c.mode = 'ai'; c.driver = FAHRER; c.keep = c.esk = 1; }
  schick() { const c = this.c; if (!c) return; if (this.drin) return; this.ph = 'weg'; this.t = 0; const l = M.lanes[Math.random() * M.lanes.length | 0]; M.laneAt(l, l.len / 2, tmp); this.fort = [tmp.x, tmp.z]; this.p = null; }
  ende() { const W = this.W, c = this.c; this.c = null; this.z = null; if (!c) return; c.keep = c.esk = c.chauf = 0; if (!c.gone && c !== W.player.car) W.cars.remove(c); }
  update(dt) {
    const W = this.W, P = W.player, c = this.c; if (!c) return; const d = dist2(c.x, c.z, P.x, P.z); this.t += dt;
    if (c.gone || W.title) return this.ende(); if (c.hp <= 0 || c.sunk) { c.keep = c.esk = c.chauf = 0; c.driver = null; this.c = null; return; } if (W.mis.cur && !this.drin) return this.ende();
    if (this.drin) { const st = c.g.seat; P.h.show = !W.cam3.cockpit; P.h.aim = 0; P.h.speed = 0; W.cars.seatAt(c, P.h, -st[0], -.85); P.h.steer = 0; P.h.anim = 'pass'; return; } if (c.chauf) { /* hinausgeworfen oder ohnmaechtig */ c.chauf = 0; c.mode = 'ai'; c.driver = FAHRER; this.ph = 'wartet'; this.t = 0; } c.mode = 'ai'; c.keep = c.esk = 1; c.driver = FAHRER;
    if (this.ph === 'kommt') { c.hp = Math.max(c.hp, 90); const e = this.strasse(P.x, P.z, 200) || c, r = dist2(c.x, c.z, e.x, e.z); if (d < 9 || r < 6 || this.p && this.i >= this.p.length - 2 && this.pt > 2) { this.bremst(); if (c.v < 1) { this.ph = 'wartet'; this.t = 0; W.audio.horn(c.x, c.z); W.hud.toast('Deine Limousine ist da. Steig ein!', 4); } } else { this.fahr(e.x, e.z, Math.min(22, 5 + r * .4), dt); if (this.t > 50 && W.act.hidden(e.x, e.z, 12)) { c.x = e.x; c.z = e.z; c.vx = c.vz = 0; c.settle(); } } }
    else if (this.ph === 'wartet') { this.bremst(); if (this.t > 90 || d > 160) this.schick(); } else if (this.ph === 'weg') { this.fahr(...this.fort, 15, dt); if (d > 120 && W.act.hidden(c.x, c.z, 80) || this.t > 60) this.ende(); }
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, P = W.player, H = W.hud; if (!this.c) { n.append(el('p', 'text', 'Eine schwarze Limousine mit eigenem Fahrer holt dich ab und bringt dich, wohin du willst. Du kannst dich in Ruhe umsehen.')); row(`Limousine rufen · ${euro(RUF)}`, 'Kommt zu dir an die Straße', () => { S.close(); this.ruf(); }, !!W.mis.cur || W.cash < RUF); return; }
    if (!this.drin) { row(this.ph === 'kommt' ? 'Unterwegs zu dir' : 'Wartet auf dich', `${Math.round(dist2(this.c.x, this.c.z, P.x, P.z))} m entfernt, Route zeigen`, () => { W.way = { x: this.c.x, z: this.c.z }; W.updRoute(); S.close(); }); row('Wegschicken', '', () => { this.schick(); S.close(); }); return; }
    if (this.z) { n.append(el('p', 'text', `Auf dem Weg nach ${this.z.n}.`)); row('Sofort ankommen', 'Fahrt überspringen', () => { S.close(); this.sofort(); }); row('Anhalten und aussteigen', '', () => { S.close(); this.halt = 1; }); n.append(el('h3', '', 'Anderes Ziel')); } const c = this.c, Z = (t, x, z) => { const d = dist2(c.x, c.z, x, z); if (d < 60 || !this.strasse(x, z, 400)) return; row(t, `${d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d) + ' m'}, ${euro(preis(d))}`, () => { S.close(); this.los(t, x, z); }, W.cash < preis(d)); };
    if (W.way && !this.z) Z('Ziel auf der Karte', W.way.x, W.way.z); const s = W.shops.find(s => s.typ === 'haus' && s.h.id === W.home); if (s) Z(`Zuhause (${HAEUSER.find(h => h.id === W.home)?.n || ''})`, s.x, s.z); for (const [t, x, z] of taxiorte()) Z(t, x, z); if (!this.z) row('Doch aussteigen', '', () => { S.close(); this.halt = 1; });
  }
}
