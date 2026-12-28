// Leben auf Isla Fortaleza: Wachen auf Posten, Tuermen und Streife, die Inselwacht landet bei Sternen, dazu die Schalter von Hafenmeister und Fluglotse, die eigene Schiffe und Flugzeuge bereitstellen.
import * as M from './world_map.js';
import { INSEL, INSELPLATZ, INSELREEDE, drinnen, zumUfer } from './festung.js';
import { TRUPP, kleiden } from './fahndung.js';
import { STUFEN } from './leibwache.js';
import { ARMS } from './arms.js';
import { JETS } from './jets.js';
import { HELIS } from './helis.js';
import { BOOTE } from './boote.js';
import { GROSS } from './schiffe.js';
import { Car, SPEC } from './vehicles.js';
import { konto } from './konto.js';
import { chef } from './net.js';
import { dist2, dampA } from './util.js';
const X = INSEL.x, Z = INSEL.z, Y = INSEL.y, R = Math.random, PI = Math.PI, W2 = PI / 2, PAUSE = 180, NAH = 135, FRIST = 7;
/** Hausherren der beiden Villen: fuer sie kaempfen die Wachen */
export const HERREN = ['mattiistgoat', 'bayernmaxxer'];
/** feste Posten: Lage zur Inselmitte, Blick, Stufe aus leibwache.js, t: steht auf einem Turm */
const POSTEN = [
  [-72.6, 160.5, 0, 2], [-59.4, 160.5, 0, 2], [-72.4, 148, PI, 2], [-59.6, 148, PI, 1], [-200.4, 30, -W2, 2], [-200.4, 42, -W2, 2], [-62.4, 236, W2, 2], [66.4, 222, -W2, 2], [34.4, 88.2, -W2, 3], [34.4, 95.8, -W2, 3], [52, 92, -W2, 2], [99, -30, W2, 2], [99, 33, W2, 2], [52, -90, -W2, 2],
  [-133, -2.5, 0, 1], [-123, -2.5, 0, 1], [-9.4, -1, 0, 3], [1.4, -1, 0, 3], [-119.6, 28, 0, 1], [-14.6, 29, 0, 1], [6.6, 29, 0, 1], [-71, -84, 0, 2], [-61, -84, 0, 2],
  [-132, 151.6, 0, 2, 1], [20, 151.6, 0, 2, 1], [-191.6, 98, -W2, 2, 1], [-191.6, -58, -W2, 2, 1], [191.6, 52, W2, 2, 1], [191.6, -52, W2, 2, 1], [10, -151.6, PI, 2, 1], [-90, -151.6, PI, 2, 1]
];
/** Streife: Wegpunkte auf Strassen und Wegen */
const WEGE = [[-66, 128], [-66, 66], [-66, 36], [-66, 4], [-66, -30], [-66, -62], [-100, 36], [-140, 36], [-176, 36], [-30, 36], [6, 36], [40, 36], [62, 10], [62, -30], [62, -66], [-40, 92], [0, 92], [-82, 92], [-50, 78], [84, 38]], STREIFE = [0, 3, 7, 10, 13, 16];
const name = k => ({ boat: 'Motorboot', jetski: 'Jetski', flieger: 'Doppeldecker', heli: 'Hubschrauber' }[k] || SPEC[k]?.n || k);
export class Festungswache {
  constructor(W) {
    this.W = W; this.L = []; this.t = 0; this.tot = []; this.da = 0; this.zorn = 0; this.lt = 2;
    const s = (p, o) => W.shops.push({ x: p.x, z: p.z, typ: 'festung', d: 1, ...o }); s(INSEL.hafen, { k: 'B', fk: 'hafen', n: 'Hafenmeister', u: 'Schiffe bereitstellen', c: '#6fe0d0' }); s(INSEL.lotse, { k: 'J', fk: 'lotse', n: 'Fluglotse', u: 'Flugzeuge bereitstellen', c: '#7fd0ff' });
    this.g = { p: { L: WEGE.map(([u, v]) => [X + u, Z + v]), x: X, z: Z, y: Y, r: 330, a: 0 }, L: [] };
  }
  /** kaempfen die Wachen fuer mich? */
  get freund() { return HERREN.includes(konto.id) || konto.id === 'recher1001' || chef(konto.id); }
  /** hat ein Hausherr, der gerade online ist, mich gesperrt? */
  gesperrt() { return this.W.net.others.find(o => o.live && o.hw?.sp && /^fort_/.test(o.hw.id)) || null; }
  weg() { for (const n of this.L) if (n && this.W.act.npcs.includes(n)) this.W.act.removeNpc(n); this.L = []; this.g.L = []; this.zorn = this.da = 0; }
  /** wer in der Naehe ist, steht auf seinem Platz; der Rest wird weggeraeumt */
  stimmt() {
    const W = this.W, P = W.player, A = W.act, fr = this.freund ? 1 : 0, setz = (i, x, z, yaw, s, turm) => { let n = this.L[i]; if (n && !A.npcs.includes(n)) n = this.L[i] = null; const d = dist2(P.x, P.z, n ? n.h.x : x, n ? n.h.z : z); if (n) { if (d > NAH + 45 || n.hp <= 0 && !(this.tot[i] > W.time)) { A.removeNpc(n); this.L[i] = null; } return; } if (d > NAH || this.tot[i] > W.time || W.q.small && i % 2) return;
      const t = STUFEN[s], typ = t.typ[i % t.typ.length]; n = this.L[i] = A.npc(typ, x, z, yaw, { armed: 1, wa: t.wa, hp: t.hp, sight: 0, y: turm ? Y + 12 : Y + 1, keep: 1, friend: fr, s, voll: t.hp }); t.zieh?.(n.h); n.i = i; n.turm = turm; n.heim = [x, z, yaw]; n.bu = 0; n.warte = 3 + R() * 12; n.onDown = () => { this.tot[i] = W.time + PAUSE; if (!fr) W.act.crime(1, 3); }; };
    POSTEN.forEach(([u, v, a, s, t], i) => setz(i, X + u, Z + v, a, s, t)); STREIFE.forEach((k, j) => setz(POSTEN.length + j, X + WEGE[k][0] + 1.2, Z + WEGE[k][1], 0, 2, 0));
  }
  /** Turmwachen und Posten schiessen von ihrem Platz aus */
  schiess(n, dt) { const W = this.W, P = W.player, h = n.h, w = ARMS[n.wa], d = dist2(h.x, h.z, P.x, P.z); h.yaw = dampA(h.yaw, Math.atan2(P.x - h.x, P.z - h.z), 10, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(P.y - h.y, Math.max(2, d)); if ((n.cd -= dt) > 0 || d > 75) return; if (!W.act.los(h, P)) { n.cd = .5; return; } if (w.auto) { n.bu = n.bu > 0 ? n.bu - 1 : 2; n.cd = n.bu > 0 ? w.cd * 1.2 : 2 + R() * 1.6; } else n.cd = 1.6 + R() * 1.3; W.act.shoot(h, P.x + (R() - .5) * 2.2 + P.vx * .3, P.y + 1.1, P.z + (R() - .5) * 2.2 + P.vz * .3, n, w); }
  ruhig(n, dt) {
    const W = this.W, h = n.h, P = W.player; h.aim = 0; if (n.i >= POSTEN.length) { W.hwache.streife(this.g, n, dt); return; }
    const [x, z, yaw] = n.heim; if (!n.turm && dist2(h.x, h.z, x, z) > .8) { if (!n.go) { n.go = { x, z, yaw, v: 1.8 }; n.bis = W.time + 25; } else if (W.time > n.bis) { h.x = x; h.z = z; h.y = M.groundH(x, z, Y + 1); n.go = null; } return; } n.go = null; h.anim = 'idle'; h.speed = h.sv = 0; const nah = dist2(P.x, P.z, h.x, h.z) < 6 && !P.car && !n.turm; h.yaw = dampA(h.yaw, nah ? Math.atan2(P.x - h.x, P.z - h.z) : yaw + Math.sin(W.time * .25 + n.i * 2) * .5, 3, dt);
  }
  update(dt) {
    const W = this.W, P = W.player, d = dist2(P.x, P.z, X, Z), an = !W.mis.cur && !W.title && !W.raum.an && d < 520; if (!an) { if (this.L.length) this.weg(); return; }
    if ((this.t -= dt) <= 0) { this.t = .5; this.stimmt(); this.g.L = this.L.filter(n => n && n.i >= POSTEN.length); } const L = this.L.filter(n => n && n.hp > 0 && W.act.npcs.includes(n)), innen = drinnen(P.x, P.z) && P.y < Y + 40, fr = this.freund;
    if (fr) { for (const n of L) { if (!n.friend) n.friend = 1; if (n.turm || !W.hwache.hueten(this.g, n, dt)) this.ruhig(n, dt); } }
    else {
      const frei = P.dead || W.resp || P.god || P.hidden, sp = innen && !frei && this.gesperrt(), stern = innen && !frei && W.act.level > 0; if (frei) this.zorn = this.da = 0; else if (!this.zorn && L.some(n => n.hp < n.voll)) this.zorn = 1;
      if ((sp || stern) && !this.zorn) { if (!this.da && !(this.ruf > W.time)) { this.ruf = W.time + 14; W.audio.alert(); W.hud.toast(sp ? `${sp.name} hat dich von der Insel gesperrt! Geh, sonst schießen die Wachen.` : 'Gesuchte haben auf Isla Fortaleza nichts verloren! Verschwinde, sonst schießen die Wachen.', 5); } this.da += dt; if (this.da > FRIST) this.zorn = 1; } else if (!this.zorn) this.da = Math.max(0, this.da - dt);
      if (this.zorn && !innen && !L.some(n => dist2(n.h.x, n.h.z, P.x, P.z) < 70)) { this.zorn = this.da = 0; for (const n of L) n.hp = n.voll; }
      for (const n of L) { if (n.friend) n.friend = 0; const e = dist2(n.h.x, n.h.z, P.x, P.z); if (this.zorn && e < 95) { if (n.turm) this.schiess(n, dt); else if (n.ai !== 'fight') { n.ai = 'fight'; n.go = null; n.cd = .5 + R(); } } else { if (n.ai) { n.ai = null; n.h.aim = 0; n.h.guard = 0; } this.ruhig(n, dt); } }
    }
    this.landung(dt, d);
  }
  /** Auf die Insel fuehrt keine Strasse: die Einsatzkraefte werden abgesetzt und kommen zu Fuss */
  landung(dt, d) {
    const W = this.W, P = W.player, H = W.act; if (!H.level) this.funk = 0; if (!H.level || d > 330 || zumUfer(P.x, P.z) > 0 || P.dead || (this.lt -= dt) > 0) return; this.lt = H.level > 3 ? 3 : 5; const da = H.rest.reduce((n, u) => n + u.men.filter(q => q.hp > 0).length, 0); if (da >= Math.min(2 + H.level * 2, W.q.small ? 7 : 13)) return;
    for (let k = 0; k < 24; k++) { const a = R() * 6.283, r = 34 + R() * 20, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, y = M.groundH(x, z); if (zumUfer(x, z) > -8 || y > Y + 1.5 || M.pushOut({ x, z }, .8, y + .1, y + 1.8) || !H.hidden(x, z, 26)) continue; const art = H.level > 4 ? 'militaer' : H.level > 3 ? 'sek' : 'polizei', t = TRUPP[art], u = { art, t, men: [] }; for (let i = 0; i < 2; i++) { const n = H.npc(t.stoff ? 'm' + (2 + i) : 'guard', x + i * 1.4, z, a + PI, { col: t.stoff ? null : 'watch', ai: 'cop', cop: 1, armed: 1, t, hp: t.hp, wa: t.wa[i], weit: t.weit }); kleiden(n, t); u.men.push(n); } H.rest.push(u); if (!this.funk) { this.funk = 1; W.hud.toast('Die Inselwacht landet auf Isla Fortaleza!', 4); } return; }
  }
  // ---- Schalter
  open(s, seite = 0) {
    const W = this.W, H = W.hud; if (W.mis.cur || W.job || W.resp || W.jobs?.d) return H.toast('Gerade nicht, du hast zu tun.'); if (W.act.level) return H.toast('Mit Sternen bekommst du hier nichts. Erst die Inselwacht abhängen.'); const hafen = s.fk === 'hafen', L = [];
    if (hafen) { for (const k in BOOTE) if (W.boote[k] && (INSELPLATZ[k] || INSELREEDE[k])) L.push([name(k), GROSS[k] ? 'an die Mole legen' : 'an den Holzsteg legen', () => this.schiff(k, W.boote[k])]); L.push(['Leihboot', 'gratis, am Holzsteg', () => this.schiff('boat', null)]); }
    else { for (const k in { ...JETS, ...HELIS }) if (W.flug[k]) L.push([name(k), HELIS[k] ? 'auf den Heliplatz' : 'auf die Startbahn', () => this.flug(k, W.flug[k])]); L.push(['Doppeldecker', 'gratis, auf die Startbahn', () => this.flug('flieger', null)], ['Hubschrauber', 'gratis, auf den Heliplatz', () => this.flug('heli', null)]); }
    const n = 5, T = L.slice(seite * n, seite * n + n); if (L.length > n) T.push([(seite + 1) * n < L.length ? 'Weitere' : 'Zum Anfang', `Seite ${seite + 1} von ${Math.ceil(L.length / n)}`, () => W.later(.05, () => this.open(s, (seite + 1) * n < L.length ? seite + 1 : 0))]);
    H.dialog(hafen ? 'Hafenmeister' : 'Fluglotse', L.length > (hafen ? 1 : 2) ? hafen ? 'Welches Schiff soll bereitliegen? Du kommst direkt ans Steuer.' : 'Welche Maschine soll bereitstehen? Du sitzt sofort drin.' : hafen ? 'Eigene Schiffe gibt es in der Marina Brisa. Was du dort kaufst, legt hier für dich an.' : 'Eigene Jets und Hubschrauber gibt es bei Kaldera Air. Was du dort kaufst, steht hier für dich bereit.', [...T, ['Nichts, danke', '']]);
  }
  schiff(k, mein) {
    const W = this.W, B = W.werft, gross = !!GROSS[k], O = gross ? INSELREEDE[k] : mein ? INSELPLATZ[k] : INSELPLATZ.gast; if (W.player.car) return W.hud.toast('Steig erst aus.'); if (!this.platz(O, gross ? 30 : 7, k)) return W.hud.toast('Der Liegeplatz ist gerade besetzt.'); const col = [...(mein?.col || [.06, .42, .46])], c = new Car(k, O.x, O.z, O.yaw, col, 0); c.free = c.keep = 1; c.klau = 0; if (!mein) c.gast = 1; W.cars.add(c); if (gross) B?.schiffe.belade(c, true); W.audio.good(); W.hud.toast(`${name(k)} liegt bereit.`, 4); this.rein(c);
  }
  flug(k, mein) {
    const W = this.W, heli = k === 'heli' || !!HELIS[k], F = M.PISTE2, O = heli ? { x: INSEL.pad.x, z: INSEL.pad.z, yaw: PI / 2 } : { x: F.x, z: F.z1 - 14, yaw: PI }; if (W.player.car) return W.hud.toast('Steig erst aus.'); if (!this.platz(O, heli ? 9 : 24, k)) return W.hud.toast(heli ? 'Der Heliplatz ist gerade besetzt.' : 'Die Startbahn ist gerade besetzt.'); const c = W.cars.add(new Car(k, O.x, O.z, O.yaw, [...(mein?.col || (k === 'flieger' ? [.8, .1, .04] : [.03, .16, .3]))])); c.free = c.keep = 1; c.klau = 0; if (heli && mein) W.heliLieb = k; W.audio.good(); W.hud.toast(heli ? `${name(k)} steht auf dem Heliplatz. Gute Reise!` : `${name(k)} steht auf der Startbahn. Gas geben und abheben!`, 4); this.rein(c);
  }
  /** Liegeplatz oder Bahn freimachen; ein Mitspieler dort hat Vorrang */
  platz(O, r, k) { const W = this.W, S = W.werft?.schiffe, L = W.cars.list.filter(c => dist2(c.x, c.z, O.x, O.z) < r + (c.g?.L || 3) * .6); if (L.some(c => c.rp || c.net || c.mode === 'player' || c.linie)) return false; const alt = W.cars.list.filter(c => c.kind === k && c.free && !c.rp && !c.net && !c.flotte && !c.schiff && c.mode !== 'player' && c.hp > 0); for (const c of new Set([...L.filter(c => !c.schiff), ...alt])) c.g?.deck && S ? S.weg(c) : W.cars.remove(c); return true; }
  rein(c) { const W = this.W; W.control = false; W.hud.fade(1, .35); W.later(.5, () => { const P = W.player; P.leave(true); P.enter(c); W.cam3.snap(); W.cam3.yaw = c.yaw; W.control = true; W.hud.fade(0, .6); }); }
}
