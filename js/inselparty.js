import { INSEL, zumUfer } from './privatinsel.js';
import { TRUPP, kleiden } from './fahndung.js';
import { randomLook } from './humans.js';
import { clamp, dist2 } from './util.js';
// Leben auf Isla Perla: Hausdame an der Tuer, Barkeeper und ein paar Gaeste; an der Bar kann man eine Strandparty bestellen
const X = INSEL.haus.x, Z = INSEL.haus.z, Y = INSEL.y + .4, R = Math.random, PI = Math.PI, DAUER = 240, PREIS = 1500;
/** Platz zum Haus, Blick, Haltung; b: nur bei der Party */
const LEUTE = [
  ['f2', 3, -12.6, PI, 'wait', 'dame'], ['m3', -26, .5, 0, 'wait', 'bar'], ['f1', -24.2, 3.1, PI, 'drink'], ['m1', -25.4, 3.2, PI + .5, 'laugh'], ['f3', -8.6, 17.6, .4, 'phone'], ['m4', 8.4, 17.4, -.3, 'drink'],
  ['f1', -28, 5.6, 1.2, 'dance', 0, 1], ['m2', -26.4, 6.6, -2, 'dance', 0, 1], ['f4', -24.5, 5.8, -1.2, 'dance', 0, 1], ['m1', -25.6, 8.6, 2.6, 'dance', 0, 1], ['f2', -28.4, 8.2, 2, 'cheer', 0, 1], ['m4', -23.4, 8.4, -2.2, 'laugh', 0, 1],
  ['f3', -4, 13.6, .2, 'dance', 0, 1], ['m2', -2.2, 13.9, -.4, 'dance', 0, 1], ['f4', 2.4, 13.8, .3, 'dance', 0, 1], ['m3', 4.2, 13.5, -.2, 'cheer', 0, 1]];
export class Inselparty {
  constructor(W) { this.W = W; this.L = []; this.bis = 0; this.fern = 0; this.nah = 0; this.rak = []; this.rt = 0; W.shops.push({ x: X - 27.4, z: Z + 3.4, k: 'F', typ: 'fest', fk: 'insel', n: 'Bar Perla', u: 'Bestellen', c: '#8fd0ff', d: 1, leise: 1 }); }
  /** eigene Party oder die eines Mitspielers */
  get an() { return Math.max(this.bis, this.fern) > this.W.time; }
  /** Ein Mitspieler feiert: s = Sekunden, die es noch geht. Er meldet sich alle 15 s, bleibt das aus, ist nach 40 s Schluss */
  einladung(o, s) { const W = this.W, neu = !this.an; this.fern = s > 0 ? W.time + Math.min(s, 40) : 0; if (s > 0 && neu && !W.title && !W.mis.cur) W.hud.toast(`${o.name} feiert eine Strandparty auf Isla Perla`, 5); }
  /** eigene Party den anderen melden, auch das Ende */
  melden(dt) { const N = this.W.net, s = Math.max(0, Math.ceil(this.bis - this.W.time)); if (!s && !this.gm) return; if (s && (this.mt = (this.mt || 0) - dt) > 0) return; this.mt = 15; this.gm = s > 0; N?.note(`s:${s}:${Math.random().toString(36).slice(2, 7)}`); }
  weg() { for (const n of this.L) if (this.W.act.npcs.includes(n)) this.W.act.removeNpc(n); this.L = []; this.da = this.gaeste = 0; }
  stelle(party) {
    const klein = this.W.q.small; LEUTE.forEach(([typ, x, z, yaw, anim, rolle, b], i) => { if (!!b !== party || party && klein && i % 2) return; const n = this.W.act.npc(typ, X + x, Z + z, yaw, { keep: 1, zivil: 1, hp: 60, y: Y, anim, col: randomLook(R) }); n.rolle = rolle; n.party = party; n.grund = anim; this.L.push(n); });
  }
  /** Auf die Insel fuehrt keine Strasse: die Einsatzkraefte werden abgesetzt und kommen zu Fuss */
  landung(dt, d) {
    const W = this.W, P = W.player, H = W.act; if (!H.level || d > 125 || zumUfer(P.x, P.z) > 0 || W.mis.cur || W.raum.an || P.dead || (this.lt = (this.lt ?? 2) - dt) > 0) return; this.lt = H.level > 3 ? 3 : 5; const da = H.rest.reduce((n, u) => n + u.men.filter(q => q.hp > 0).length, 0); if (da >= Math.min(2 + H.level * 2, W.q.small ? 7 : 13)) return;
    for (let k = 0; k < 24; k++) { const a = R() * 6.283, r = 34 + R() * 20, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (zumUfer(x, z) > -8 || Math.abs(x - X) < 34 && Math.abs(z - Z) < 18 || Math.abs(x - X) < 11 && Math.abs(z - Z - 25) < 8 || !H.hidden(x, z, 26)) continue; const art = H.level > 4 ? 'militaer' : H.level > 3 ? 'sek' : 'polizei', t = TRUPP[art], u = { art, t, men: [] }; for (let i = 0; i < 2; i++) { const n = H.npc(t.stoff ? 'm' + (2 + i) : 'guard', x + i * 1.4, z, a + PI, { col: t.stoff ? null : 'watch', ai: 'cop', cop: 1, armed: 1, t, hp: t.hp, wa: t.wa[i], weit: t.weit }); kleiden(n, t); u.men.push(n); } H.rest.push(u); if (!this.funk) { this.funk = 1; W.hud.toast('Die Inselwacht landet auf Isla Perla!', 4); } return; }
  }
  open() {
    const W = this.W; if (this.L.some(n => n.rolle === 'bar' && (n.hp <= 0 || n.weg))) return W.hud.toast('Hier ist gerade niemand, der dich bedient.'); const P = W.player, D = W.hud, mein = W.haus.has('insel'), trink = (n, p, hp) => [n, `${p} €`, () => { if (W.cash < p) return D.toast('Dafür reicht dein Geld nicht.'); W.cash -= p; W.audio.coin(); P.hp = Math.min(100, P.hp + hp); D.toast(`${n}: Prost!`); P.mime = 'drink'; P.h.mass = 1; W.later(7, () => { if (P.mime === 'drink') P.mime = null; P.h.mass = 0; }); W.save(); }];
    const o = [trink('Kokosnuss mit Strohhalm', 8, 30), trink('Mangolimo', 6, 20)]; if (this.bis > W.time) o.push(['Party beenden', 'Gäste nach Hause schicken', () => { this.bis = 0; D.toast('Die Gäste machen sich auf den Heimweg.'); }]); else if (mein && !this.an) o.push(['Strandparty', `${PREIS.toLocaleString('de-DE')} €, Musik, Gäste, Feuerwerk`, () => this.los()]);
    D.dialog('Bar Perla', mein ? 'Was darf es sein?' : 'Was darf es sein? Wem die Insel gehört, der kann hier auch eine Party bestellen.', [...o, ['Nichts, danke', '']]);
  }
  los() { const W = this.W; if (W.act.level) return W.hud.toast('Erst die Inselwacht abhängen.'); if (W.cash < PREIS) return W.hud.toast('Dafür reicht dein Geld nicht.'); W.cash -= PREIS; W.audio.coin(); W.save(); this.bis = W.time + DAUER; this.rt = W.time + 6; this.mt = 0; W.hud.toast('Die Party steigt! Nach Einbruch der Dunkelheit gibt es Feuerwerk.', 5); }
  update(dt) {
    const W = this.W, P = W.player, d = dist2(P.x, P.z, X, Z), frei = !W.mis.cur && !W.title;
    if (!this.da && frei && d < 150) { this.da = 1; this.stelle(false); } else if (this.da && (!frei || d > 190)) { this.weg(); this.bis = 0; }
    if (this.da && this.L.length && !W.act.npcs.includes(this.L[0])) { this.L = []; this.da = this.gaeste = 0; } // nach einem Neustart raeumt das Spiel alle Leute weg
    this.melden(dt); if (this.da && this.an && !this.gaeste) { this.gaeste = 1; this.stelle(true); } if (!this.an) this.gaeste = 0;
    if (!W.act.level) this.funk = 0; if (this.war && !this.an) for (const n of this.L.filter(n => n.party)) { if (W.act.npcs.includes(n)) W.act.removeNpc(n); this.L.splice(this.L.indexOf(n), 1); } this.war = this.an;
    if (this.da && (this.tt = (this.tt || 0) - dt) < 0) { this.tt = .5; for (const n of this.L) if (n.rolle === 'dame' && n.hp > 0 && !n.weg && !W.act.level) { const e = dist2(P.x, P.z, n.h.x, n.h.z); n.h.anim = e < 9 && !n.gruss ? 'wave' : n.grund; if (e < 9 && !n.gruss) { n.gruss = 1; n.t0 = W.time; W.hud.toast(W.haus.has('insel') ? '„Willkommen zu Hause!“' : '„Willkommen auf Isla Perla!“', 3); } else if (n.gruss && W.time - n.t0 < 2.5) n.h.anim = 'wave'; if (e > 60) n.gruss = 0; } }
    this.landung(dt, d); this.feuer(dt, d); this.musik();
  }
  feuer(dt, d) {
    const W = this.W, t = W.e.sky.t, q = R; if (this.an && d < 170 && !W.raum.an && (t > 19.5 || t < 5) && W.time > this.rt) { this.rt = W.time + 1.1 + q() * 2.2; this.rak.push({ x: X + (q() - .5) * 60, y: INSEL.y, z: Z + 98 + q() * 16, v: 14.5 + q() * 5, t: 1.5 + q() * .4, c: [[2.6, .35, .08], [.12, .6, 2.6], [1.9, .15, 2.2], [.2, 2.2, .35], [2.6, 1.3, .2]][q() * 5 | 0] }); }
    this.rak = this.rak.filter(r => { r.y += r.v * dt; r.v -= 5 * dt; r.t -= dt; W.fx.emit(r.x, r.y, r.z, 0, -2, 0, .45, .35, -.3, 3, 1.6, .5, 0, 2); if (r.t > 0) return true; const n = W.q.small ? 26 : 48; for (let i = 0; i < n; i++) { const a = q() * 6.283, h = q() * 2 - 1, k = Math.sqrt(1 - h * h), v = 9 + q() * 2.5; W.fx.emit(r.x, r.y, r.z, Math.cos(a) * k * v, h * v, Math.sin(a) * k * v, 1.3 + q() * .8, .85, -.25, ...r.c, 0, 3.2); } if (!W.paused) W.audio.thud(.5); return false; });
  }
  /** eigene Strandmusik: ruhiger Viervierteltakt, Bass und Akkorde Am F C G */
  musik() {
    const W = this.W, a = W.audio, P = W.player, d = Math.max(0, dist2(P.x, P.z, X - 12, Z + 8) - 14), an = this.an && d < 80 && a.on && !W.paused && !W.music && !W.raum.an && !(P.car && a.station > 0) && !W.title; this.nah = an ? 1 : 0; if (!an || a.c.state !== 'running') { this.naechst = 0; return; }
    const T = a.c.currentTime, v = clamp(1.1 - d / 80, 0, 1) ** 1.3 * .8, sp = 60 / 116 / 4; if (!this.naechst || this.naechst < T - 1) { this.naechst = T + .05; this.s ??= 0; }
    while (this.naechst < T + .2) {
      const s = this.s++, t = this.naechst, u = s % 16, b = (s >> 4) % 4, G = [45, 41, 48, 43][b], K = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]][b]; if (u % 4 === 0) a.drum('k', t, .34 * v); if (u % 8 === 4) a.drum('s', t, .12 * v); if (u % 4 === 2) a.drum('h', t, .05 * v);
      if ([0, 3, 6, 10, 12].includes(u)) a.note(G - (u === 10 ? 0 : 12), t, sp * 2.2, .3 * v, 'triangle', 500); if ([2, 5, 8, 11, 14].includes(u)) K.forEach(n => a.note(n + 12, t, sp * 1.4, .04 * v, 'sawtooth', 1900, .3));
      const m = [76, 0, 0, 72, 0, 0, 74, 0, 76, 0, 79, 0, 0, 0, 72, 0][u]; if (m && (s >> 6) % 2) a.note(m - (b === 3 ? 2 : 0), t, sp * 2.4, .06 * v, 'sine', 3000, .4); this.naechst += sp;
    }
  }
}
