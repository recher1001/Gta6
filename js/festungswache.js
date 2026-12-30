// Leben auf Isla Fortaleza: Wachen auf Posten, Tuermen und Streife, bei Sternen landet die Inselwacht (landung.js), dazu die Schalter von Hafenmeister und Fluglotse, die eigene Schiffe und Flugzeuge bereitstellen.
import * as M from './world_map.js';
import { MUC } from './flughafen.js';
import { INSEL, INSELPLATZ, INSELREEDE, drinnen } from './festung.js';
import { STUFEN } from './leibwache.js';
import { Landung } from './landung.js';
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
/** feste Posten: Lage zur Inselmitte, Blick, Stufe aus leibwache.js, t: 1 steht auf einem Turm, 2 geht auf der Mauer auf und ab */
const POSTEN = [
  [-72.6, 160.5, 0, 2], [-59.4, 160.5, 0, 2], [-72.4, 148, PI, 2], [-59.6, 148, PI, 1], [-200.4, 30, -W2, 2], [-200.4, 42, -W2, 2], [-62.4, 236, W2, 2], [66.4, 222, -W2, 2], [34.4, 88.2, -W2, 3], [34.4, 95.8, -W2, 3], [52, 92, -W2, 2], [99, -30, W2, 2], [99, 33, W2, 2], [52, -90, -W2, 2],
  [-133, -2.5, 0, 1], [-123, -2.5, 0, 1], [-9.4, -1, 0, 3], [1.4, -1, 0, 3], [-119.6, 28, 0, 1], [-14.6, 29, 0, 1], [6.6, 29, 0, 1], [-71, -84, 0, 2], [-61, -84, 0, 2],
  [-132, 151.6, 0, 2, 1], [20, 151.6, 0, 2, 1], [-191.6, 98, -W2, 2, 1], [-191.6, -58, -W2, 2, 1], [191.6, 52, W2, 2, 1], [191.6, -52, W2, 2, 1], [10, -151.6, PI, 2, 1], [-90, -151.6, PI, 2, 1],
  ...[-178, -160, -146, -118, -102, -86, -40, -22, 0, 40, 60, 85, 110].map((u, i) => [u, 153.8, 0, i % 4 === 2 ? 3 : 2, 2]), ...[-130, -105, -80, -35, -10, 14, 60, 80, 115, 135].map((v, i) => [-193.8, v, -W2, i % 4 === 1 ? 3 : 2, 2]), ...[-120, -85, -25, 0, 25, 85, 120].map(v => [193.8, v, W2, 2, 2]), ...[-150, -50, -20, 50, 90, 140].map(u => [u, -153.8, PI, 2, 2]),
  /* am Strand vor den Toren */ ...[-46, -28, -10, 8, 26].map(u => [u, 160.5, 0, 2]), ...[12, 54, 68].map(v => [-200.5, v, -W2, 2])
], GRUND = 31; // so viele Posten gab es zuerst; von den weiteren stehen auf schwachen Geraeten nur ein Drittel
/** Streife: Wegpunkte auf Strassen und Wegen */
const WEGE = [[-66, 128], [-66, 66], [-66, 36], [-66, 4], [-66, -30], [-66, -62], [-100, 36], [-140, 36], [-176, 36], [-30, 36], [6, 36], [40, 36], [62, 10], [62, -30], [62, -66], [-40, 92], [0, 92], [-82, 92], [-50, 78], [84, 38]], STREIFE = [0, 3, 7, 10, 13, 16];
const name = k => ({ boat: 'Motorboot', jetski: 'Jetski', flieger: 'Doppeldecker', heli: 'Hubschrauber' }[k] || SPEC[k]?.n || k);
export class Festungswache {
  constructor(W) {
    this.W = W; this.L = []; this.landung = new Landung(W); this.t = 0; this.tot = []; this.da = 0; this.zorn = 0;
    const s = (p, o) => W.shops.push({ x: p.x, z: p.z, typ: 'festung', d: 1, ...o }); s(INSEL.hafen, { k: 'B', fk: 'hafen', n: 'Hafenmeister', u: 'Schiffe bereitstellen', c: '#6fe0d0' });
    s(MUC.schalter, { k: 'J', fk: 'lotse', muc: 1, n: 'Flughafen München', u: 'Flugzeuge bereitstellen', c: '#7fd0ff' });
    this.g = { p: { L: WEGE.map(([u, v]) => [X + u, Z + v]), x: X, z: Z, y: Y, r: 330, a: 0 }, L: [] };
  }
  /** kaempfen die Wachen fuer mich? */
  get freund() { return HERREN.includes(konto.id) || konto.id === 'recher1001' || chef(konto.id); }
  /** der Flughafen gehoert zur Drachenresidenz: wer das Haus hat, hat auch ihn */
  get flughafenMein() { return this.W.haus.has('fort_drache'); }
  /** hat ein Hausherr, der gerade online ist, mich gesperrt? */
  gesperrt() { return this.W.net.others.find(o => o.live && o.hw?.sp && /^fort_/.test(o.hw.id)) || null; }
  weg() { for (const n of this.L) if (n && this.W.act.npcs.includes(n)) this.W.act.removeNpc(n); this.L = []; this.g.L = []; this.zorn = this.da = 0; }
  /** wer in der Naehe ist, steht auf seinem Platz; der Rest wird weggeraeumt */
  stimmt() {
    const W = this.W, P = W.player, A = W.act, fr = this.freund ? 1 : 0, setz = (i, x, z, yaw, s, turm) => { let n = this.L[i]; if (n && !A.npcs.includes(n)) n = this.L[i] = null; const d = Math.min(dist2(P.x, P.z, n ? n.h.x : x, n ? n.h.z : z), i < POSTEN.length && fr ? this.naht(x, z) : 1e9); if (n) { if (d > NAH + 45 || n.hp <= 0 && !(this.tot[i] > W.time)) { A.removeNpc(n); this.L[i] = null; } return; } if (d > NAH || this.tot[i] > W.time || fr && this.landung.inv.fest(x, z) || W.q.small && i % (i >= GRUND && i < POSTEN.length ? 3 : 2)) return;
      const t = STUFEN[s], typ = t.typ[i % t.typ.length]; n = this.L[i] = A.npc(typ, x, z, yaw, { armed: 1, wa: t.wa, hp: t.hp, sight: 0, y: turm > 1 ? Y + 6 : turm ? Y + 12 : Y + 1, keep: 1, friend: fr, s, voll: t.hp }); t.zieh?.(n.h); n.i = i; n.turm = turm; n.heim = [x, z, yaw]; n.bu = 0; n.warte = 3 + R() * 12; n.onDown = () => { this.tot[i] = W.time + PAUSE; if (!fr) W.act.crime(1, 3); }; };
    POSTEN.forEach(([u, v, a, s, t], i) => setz(i, X + u, Z + v, a, s, t)); STREIFE.forEach((k, j) => setz(POSTEN.length + j, X + WEGE[k][0] + 1.2, Z + WEGE[k][1], 0, 2, 0));
  }
  /** wie weit ist die naechste Landung weg? Dort stehen die Posten bereit, auch wenn die Figur anderswo ist */
  naht(x, z) { let b = 1e9; for (const c of this.landung.wagen) b = Math.min(b, dist2(c.x, c.z, x, z) + 15); return b; }
  /** Inselwacht und Militaer abwehren: wer an Land geht oder sich abseilt, zuerst; sonst Boote und Hubschrauber unter Feuer nehmen */
  abwehr(n, dt) {
    const W = this.W, A = W.act, h = n.h; if (!A.level) { n.z2 = null; return false; } n.cd -= dt; if ((n.st2 = (n.st2 || 0) - dt) <= 0) {
      n.st2 = .45 + R() * .3; n.z2 = null; const weit = n.turm ? 78 : 52, K = []; for (const q of A.npcs) if (q.cop && q.hp > 0 && !q.god && !q.friend && !q.zivil && !(q.an && !q.unten)) { const d = dist2(q.h.x, q.h.z, h.x, h.z); if (d < weit && d > 1) K.push([d - (q.land ? 20 : 0), { h: q.h, n: q }]); }
      for (const c of this.landung.wagen) { const d = dist2(c.x, c.z, h.x, h.z); if (d < 105) K.push([d + (c.boat || c.fly ? 40 : 18), { h: c, n: c, c, f: c.boat || c.fly ? .022 : .5 }]); } K.sort((a, b) => a[0] - b[0]); for (const [, z] of K.slice(0, 4)) if (A.los(h, z.c ? { x: z.c.x, y: z.c.y + .6, z: z.c.z } : z.h)) { n.z2 = z; break; }
    }
    const z = n.z2; if (!z || !(z.n.hp > 0)) return false; n.go = null; h.yaw = dampA(h.yaw, Math.atan2(z.h.x - h.x, z.h.z - h.z), 12, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(z.h.y - h.y, Math.max(2, dist2(z.h.x, z.h.z, h.x, h.z))); if (n.cd <= 0) { W.wache.feuer(n, z, null); n.cd *= 2.4; } return true;
  }
  /** die Gelandeten schiessen auf die Wachen zurueck */
  gegen(L, dt) {
    const W = this.W, A = W.act, P = W.player, S = W.armee.S.filter(n => n.hp > 0 && n.h.show), V = W.armee.V.filter(u => u.c.hp > 0 && !u.c.gone && !u.c.fly && !u.c.boat); if (!L.length && !S.length && !V.length) return;
    for (const u of A.rest) if (u.insel) for (const q of u.men) {
      if (q.hp <= 0 || q.stun > 0) continue; const h = q.h; q.inr ??= W.festung.landung.inv.nr++; const da = o => o.w ? o.w.hp > 0 : o.n.hp > 0; if ((q.zz = (q.zz || 0) - dt) <= 0) {
        q.zz = .6 + R() * .4; q.zi = null; const K = [], rein = (o, x, z, m) => { const d = dist2(x, z, h.x, h.z); if (d < 48) K.push([d + m, o]); }; for (const n of L) rein({ h: n.h, n }, n.h.x, n.h.z, 0); for (const n of S) rein({ h: n.h, n, s: 1 }, n.h.x, n.h.z, -4); for (const v of V) rein({ h: v.c, n: v.c, w: v.c }, v.c.x, v.c.z, 12);
        K.sort((a, b) => a[0] - b[0]); if (K.length && !(dist2(P.x, P.z, h.x, h.z) < Math.min(16, K[0][0]))) for (const [, o] of K.slice(0, 2)) if (A.los(h, o.w ? { x: o.h.x, y: o.h.y + .4, z: o.h.z } : o.h)) { q.zi = o; break; }
      }
      /* abwechselnd stehen und feuern, dann wieder vorruecken: so kommen sie wirklich hinein */ const o = q.zi; if (!o || !da(o) || (W.time + q.inr * 1.7) % 7 > 3.4) continue; q.steht = W.time + .15; const d = dist2(o.h.x, o.h.z, h.x, h.z) || 1; h.yaw = dampA(h.yaw, Math.atan2(o.h.x - h.x, o.h.z - h.z), 11, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(o.h.y - h.y, Math.max(2, d)); if ((q.gz = (q.gz ?? R()) - dt) > 0) continue; q.gs = q.gs > 0 ? q.gs - 1 : 4; q.gz = q.gs > 0 ? .14 : .7 + R() * .6;
      A.shoot(h, o.h.x + (R() - .5), o.h.y + 1.1, o.h.z + (R() - .5), { net: 1 }, ARMS[q.wa]); if (R() > .34) continue; if (o.w) o.w.damage(9, W); else if (o.s) { o.n.hp -= 13; o.n.h.flinch?.(1, 0); if (o.n.hp <= 0) W.armee.tot(o.n); } else A.hitNpc(o.n, 17, (o.h.x - h.x) / d * 3, (o.h.z - h.z) / d * 3);
    }
  }
  /** Turmwachen und Posten schiessen von ihrem Platz aus */
  schiess(n, dt) { const W = this.W, P = W.player, h = n.h, w = ARMS[n.wa], d = dist2(h.x, h.z, P.x, P.z); h.yaw = dampA(h.yaw, Math.atan2(P.x - h.x, P.z - h.z), 10, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(P.y - h.y, Math.max(2, d)); if ((n.cd -= dt) > 0 || d > 75) return; if (!W.act.los(h, P)) { n.cd = .5; return; } if (w.auto) { n.bu = n.bu > 0 ? n.bu - 1 : 2; n.cd = n.bu > 0 ? w.cd * 1.2 : 2 + R() * 1.6; } else n.cd = 1.6 + R() * 1.3; W.act.shoot(h, P.x + (R() - .5) * 2.2 + P.vx * .3, P.y + 1.1, P.z + (R() - .5) * 2.2 + P.vz * .3, n, w); }
  ruhig(n, dt) {
    const W = this.W, h = n.h, P = W.player; h.aim = 0; if (n.i >= POSTEN.length) { W.hwache.streife(this.g, n, dt); return; }
    const [x, z, yaw] = n.heim; if (n.turm > 1) return this.gang(n, dt); if (!n.turm && dist2(h.x, h.z, x, z) > .8) { if (!n.go) { n.go = { x, z, yaw, v: 1.8 }; n.bis = W.time + 25; } else if (W.time > n.bis) { h.x = x; h.z = z; h.y = M.groundH(x, z, Y + 1); n.go = null; } return; } n.go = null; h.anim = 'idle'; h.speed = h.sv = 0; const nah = dist2(P.x, P.z, h.x, h.z) < 6 && !P.car && !n.turm; h.yaw = dampA(h.yaw, nah ? Math.atan2(P.x - h.x, P.z - h.z) : yaw + Math.sin(W.time * .25 + n.i * 2) * .5, 3, dt);
  }
  /** auf der Mauer auf und ab gehen, dazwischen nach draussen schauen */
  gang(n, dt) {
    const h = n.h, [x, z, yaw] = n.heim, lang = Math.abs(Math.cos(yaw)) > .5; h.y = Y + 5.55; if (n.ziel == null) { h.anim = 'idle'; h.speed = h.sv = 0; h.yaw = dampA(h.yaw, yaw + Math.sin(this.W.time * .3 + n.i * 2) * .5, 3, dt); if ((n.warte -= dt) <= 0) n.ziel = (R() - .5) * 11; return; }
    const o = lang ? h.x - x : h.z - z, e = n.ziel - o, s = Math.sign(e) * Math.min(Math.abs(e), 1.4 * dt); if (Math.abs(e) < .1) { n.ziel = null; n.warte = 5 + R() * 9; return; } if (lang) { h.x += s; h.z = z; } else { h.z += s; h.x = x; } h.yaw = dampA(h.yaw, lang ? e > 0 ? W2 : -W2 : e > 0 ? 0 : PI, 6, dt); h.anim = 'move'; h.speed = h.sv = 1.4;
  }
  update(dt) {
    const W = this.W, P = W.player, d = dist2(P.x, P.z, X, Z), an = !W.mis.cur && !W.title && !W.raum.an && d < 520; if (!an) { if (this.L.length) this.weg(); if (this.landung.B.length || this.landung.H.length) this.landung.alle(); return; }
    if ((this.t -= dt) <= 0) { this.t = .5; this.stimmt(); this.g.L = this.L.filter(n => n && n.i >= POSTEN.length); } const L = this.L.filter(n => n && n.hp > 0 && W.act.npcs.includes(n)), innen = drinnen(P.x, P.z) && P.y < Y + 40, fr = this.freund;
    if (fr) { for (const n of L) { if (!n.friend) n.friend = 1; if (!this.abwehr(n, dt) && (n.turm || !W.hwache.hueten(this.g, n, dt))) this.ruhig(n, dt); } }
    else {
      const frei = P.dead || W.resp || P.god || P.hidden, sp = innen && !frei && this.gesperrt(), stern = innen && !frei && W.act.level > 0; if (frei) this.zorn = this.da = 0; else if (!this.zorn && L.some(n => n.hp < n.voll)) this.zorn = 1;
      if ((sp || stern) && !this.zorn) { if (!this.da && !(this.ruf > W.time)) { this.ruf = W.time + 14; W.audio.alert(); W.hud.toast(sp ? `${sp.name} hat dich von der Insel gesperrt! Geh, sonst schießen die Wachen.` : 'Gesuchte haben auf Isla Fortaleza nichts verloren! Verschwinde, sonst schießen die Wachen.', 5); } this.da += dt; if (this.da > FRIST) this.zorn = 1; } else if (!this.zorn) this.da = Math.max(0, this.da - dt);
      if (this.zorn && !innen && !L.some(n => dist2(n.h.x, n.h.z, P.x, P.z) < 70)) { this.zorn = this.da = 0; for (const n of L) n.hp = n.voll; }
      for (const n of L) { if (n.friend) n.friend = 0; const e = dist2(n.h.x, n.h.z, P.x, P.z); if (this.zorn && e < 95) { if (n.turm) this.schiess(n, dt); else if (n.ai !== 'fight') { n.ai = 'fight'; n.go = null; n.cd = .5 + R(); } } else { if (n.ai) { n.ai = null; n.h.aim = 0; n.h.guard = 0; } this.ruhig(n, dt); } }
    }
    this.gegen(fr ? L : [], dt); this.landung.update(dt, d);
  }
  // ---- Schalter
  open(s, seite = 0) {
    if (s.fk === 'lotse' && s.muc) s = { ...s, mein: this.flughafenMein };
    if (s.fk === 'abwehr') return this.W.abwehr.pult(); if (s.fk === 'bau') return this.W.flugbau.open();
    if (s.muc && !this.W.abwehr.fliegen()) return this.W.hud.toast('Der Besitzer des Flughafens hat dir das Fliegen hier verboten.', 4);
    this.muc = s.muc ? 1 : 0; /* welcher Flugplatz */
    const W = this.W, H = W.hud; if (W.mis.cur || W.job || W.resp || W.jobs?.d) return H.toast('Gerade nicht, du hast zu tun.'); if (W.act.level) return H.toast(s.muc ? 'Mit Sternen bekommst du hier kein Flugzeug. Erst die Verfolger abhängen.' : 'Mit Sternen bekommst du hier nichts. Erst die Inselwacht abhängen.'); const hafen = s.fk === 'hafen', L = [];
    if (hafen) { for (const k in BOOTE) if (W.boote[k] && (INSELPLATZ[k] || INSELREEDE[k])) L.push([name(k), GROSS[k] ? 'an die Mole legen' : 'an den Holzsteg legen', () => this.schiff(k, W.boote[k])]); L.push(['Leihboot', 'gratis, am Holzsteg', () => this.schiff('boat', null)]); }
    else { for (const k in { ...JETS, ...HELIS }) if (W.flug[k]) L.push([name(k), HELIS[k] ? 'auf den Heliplatz' : 'auf die Startbahn', () => this.flug(k, W.flug[k])]); L.push(['Doppeldecker', 'gratis, auf die Startbahn', () => this.flug('flieger', null)], ['Hubschrauber', 'gratis, auf den Heliplatz', () => this.flug('heli', null)]); }
    const n = 5, T = L.slice(seite * n, seite * n + n); if (L.length > n) T.push([(seite + 1) * n < L.length ? 'Weitere' : 'Zum Anfang', `Seite ${seite + 1} von ${Math.ceil(L.length / n)}`, () => W.later(.05, () => this.open(s, (seite + 1) * n < L.length ? seite + 1 : 0))]);
    H.dialog(hafen ? 'Hafenmeister' : s.mein ? 'Mein Flughafen' : s.muc ? 'Flugschalter' : 'Fluglotse', L.length > (hafen ? 1 : 2) ? hafen ? 'Welches Schiff soll bereitliegen? Du kommst direkt ans Steuer.' : 'Welche Maschine soll bereitstehen? Du sitzt sofort drin.' : hafen ? 'Eigene Schiffe gibt es in der Marina Brisa. Was du dort kaufst, legt hier für dich an.' : s.mein ? 'Dein Flughafen, deine Startbahn. Jets und Hubschrauber aus dem Laden von Kaldera Air stehen hier sofort für dich bereit.' : 'Eigene Jets und Hubschrauber gibt es bei Kaldera Air. Was du dort kaufst, steht hier für dich bereit.', [...T, ['Nichts, danke', '']]);
  }
  schiff(k, mein) {
    const W = this.W, B = W.werft, gross = !!GROSS[k], O = gross ? INSELREEDE[k] : mein ? INSELPLATZ[k] : INSELPLATZ.gast; if (W.player.car) return W.hud.toast('Steig erst aus.'); if (!this.platz(O, gross ? 30 : 7, k)) return W.hud.toast('Der Liegeplatz ist gerade besetzt.'); const col = [...(mein?.col || [.06, .42, .46])], c = new Car(k, O.x, O.z, O.yaw, col, 0); c.free = c.keep = 1; c.klau = 0; if (!mein) c.gast = 1; W.cars.add(c); if (gross) B?.schiffe.belade(c, true); W.audio.good(); W.hud.toast(`${name(k)} liegt bereit.`, 4); this.rein(c);
  }
  flug(k, mein) {
    const W = this.W, heli = k === 'heli' || !!HELIS[k], F = M.PISTE2, pad = this.muc ? MUC.pad : INSEL.pad, O = heli ? { x: pad.x, z: pad.z, yaw: this.muc ? PI : PI / 2 } : { x: F.x, z: F.z1 - 14, yaw: PI }; if (W.player.car) return W.hud.toast('Steig erst aus.'); if (!this.platz(O, heli ? 9 : 24, k)) return W.hud.toast(heli ? 'Der Heliplatz ist gerade besetzt.' : 'Die Startbahn ist gerade besetzt.'); const c = W.cars.add(new Car(k, O.x, O.z, O.yaw, [...(mein?.col || (k === 'flieger' ? [.8, .1, .04] : [.03, .16, .3]))])); c.free = c.keep = 1; c.klau = 0; if (heli && mein) W.heliLieb = k; W.audio.good(); W.hud.toast(heli ? `${name(k)} steht auf dem Heliplatz. Gute Reise!` : `${name(k)} steht auf der Startbahn. Gas geben und abheben!`, 4); this.rein(c);
  }
  /** Liegeplatz oder Bahn freimachen; ein Mitspieler dort hat Vorrang */
  platz(O, r, k) { const W = this.W, S = W.werft?.schiffe, L = W.cars.list.filter(c => dist2(c.x, c.z, O.x, O.z) < r + (c.g?.L || 3) * .6); if (L.some(c => c.rp || c.net || c.mode === 'player' || c.linie)) return false; const alt = W.cars.list.filter(c => c.kind === k && c.free && !c.rp && !c.net && !c.flotte && !c.schiff && c.mode !== 'player' && c.hp > 0); for (const c of new Set([...L.filter(c => !c.schiff), ...alt])) c.g?.deck && S ? S.weg(c) : W.cars.remove(c); return true; }
  rein(c) { const W = this.W; W.control = false; W.hud.fade(1, .35); W.later(.5, () => { const P = W.player; if (W.raum.an) { W.raum.weg_(); W.net?.daneben(); } P.leave(true); P.enter(c); W.cam3.snap(); W.cam3.yaw = c.yaw; W.control = true; W.hud.fade(0, .6); }); }
}
