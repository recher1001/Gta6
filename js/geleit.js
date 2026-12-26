// Geleitschutz: Auftrag der Marine. Ein Frachter will durch Piratengebiet, der Spieler faehrt das Kriegsschiff daneben. Fuenf Stufen, am Ende ein Piratenkreuzer
import * as M from './world_map.js';
import { A } from './assets.js';
import { Car, fest } from './vehicles.js';
import { Human } from './humans.js';
import { kleiden, TRUPP } from './fahndung.js';
import { clamp, dist2, wrap } from './util.js';
import { SEE, FRACHTER } from './frachter.js';
import { ORT as ORT2, MITTE, SCHLACHT, schlacht, schluss, jets, jetsWeg } from './flotte.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + ' €', GRAU = [.36, .4, .43], SCHWARZ = [.018, .018, .022], ROT = [.09, .012, .01];
/** hier wartet die Kommandantin am Bootssteg des Marinehafens */
export const ORT = { x: -462, z: 556 };
const VON0 = [-250, 1060], NACH = [-1290, 930], MG = SEE.MG, GRANATE = SEE.SCHIFFSGESCHUETZ;
/** Stufen: eigenes Schiff, Frachter, Helfer, Wellen [Weg in Prozent, Piraten], Lohn */
export const STUFEN = [
  { n: 'Erste Wache', ich: 'patrouille', f: 'kuemo', hilf: 0, w: [[.06, ['renner', 'renner']], [.4, ['schnellboot', 'renner']]], e: 4000 },
  { n: 'Raue See', ich: 'patrouille', f: 'frachter', hilf: 1, w: [[.05, ['schnellboot', 'schnellboot']], [.3, ['renner', 'schnellboot', 'renner']], [.6, ['uboot', 'schnellboot']]], e: 7500 },
  { n: 'Schwere Geschütze', ich: 'kreuzer', f: 'frachter', hilf: 1, w: [[.05, ['schnellboot', 'schnellboot', 'schnellboot']], [.3, ['patrouille', 'patrouille']], [.55, ['patrouille', 'schnellboot', 'schnellboot', 'schnellboot']]], e: 11000 },
  { n: 'Jagd aus der Tiefe', ich: 'uboot', f: 'massengut', hilf: 2, w: [[.04, ['patrouille', 'patrouille']], [.28, ['patrouille', 'patrouille', 'schnellboot']], [.52, ['kuemo', 'patrouille', 'schnellboot', 'schnellboot']]], e: 16000 },
  { n: 'Der schwarze Kreuzer', ich: 'kreuzer', f: 'goliath', hilf: 2, w: [[.03, ['schnellboot', 'schnellboot', 'patrouille']], [.25, ['patrouille', 'patrouille', 'schnellboot', 'schnellboot']], [.45, ['kreuzer', 'schnellboot', 'schnellboot']]], e: 25000 }
];
const TEMPO = { traeger: 11, uboot: 15, renner: 30, schnellboot: 32, patrouille: 24, kuemo: 14, kreuzer: 17 }, ABST = { traeger: 190, uboot: 85, renner: 24, schnellboot: 26, patrouille: 44, kuemo: 70, kreuzer: 130 }, KOPF = { traeger: 15000, uboot: 2500, renner: 300, schnellboot: 400, patrouille: 800, kuemo: 1500, kreuzer: 5000 };
export class Geleit {
  constructor(W) { this.W = W; this.d = null; const h = W.hud, f = h.icons; h.icons = () => { const o = f.call(h); if (!W.mis.cur) { const d = this.d; if (!d) o.push({ x: ORT.x, z: ORT.z, a: 'geleit', n: 'Marineaufträge: Geleitschutz und Flottenschlacht' }); else { o.push({ x: d.f.x, z: d.f.z, a: d.S.flotte ? 'geleit' : 'frachter', n: d.f.s.n, mein: 1 }); for (const u of d.P) o.push({ x: u.c.x, z: u.c.z, a: 'pirat', n: 'Piraten' }); } for (const c of W.cars.list) if (c.net && !c.rp && c.pirat === 1 && c.hp > 0) o.push({ x: c.x, z: c.z, a: 'pirat', n: 'Piraten' }); } return o; }; }
  get stufe() { return Math.min(STUFEN.length - 1, this.W.records.geleit | 0); }
  /** Hinweis am Steg */
  nahe(P) { const W = this.W, zwei = dist2(P.x, P.z, ORT2.x, ORT2.z) < 3; if (this.d || !zwei && dist2(P.x, P.z, ORT.x, ORT.z) > 3 || W.mis.cur) return null; const S = STUFEN[this.stufe], alle = (W.records.geleit | 0) >= STUFEN.length; const los = i => { if (W.act.level || W.act.hetze) return W.hud.toast('Erst musst du deine Verfolger loswerden.'); if (W.job || W.einsatz?.an) return W.hud.toast('Beende erst deinen anderen Auftrag.'); this.los(i); }; if (zwei) return { t: `Flottenschlacht${W.records.flotte ? ` (Rekord: Welle ${W.records.flotte})` : ''}`, f: () => los(-1) }; return { t: `Geleitschutz ${alle ? 'noch einmal' : `Stufe ${this.stufe + 1}`}: ${S.n}`, f: () => los(this.stufe) }; }
  neu(k, x, z, yaw, col) { const W = this.W, c = W.cars.add(new Car(k, x, z, yaw, [...col], 0)); c.mode = 'ki'; c.keep = c.lights = c.geleit = 1; c.klau = 0; return c; }
  los(i) {
    const W = this.W, S = STUFEN[i] || SCHLACHT, FL = S.flotte, VON = FL ? MITTE : VON0; W.control = false; W.hud.fade(1, .4); W.audio.click(); W.later(.6, () => {
      const P = W.player, yaw = Math.atan2(NACH[0] - VON[0], NACH[1] - VON[1]), s = Math.sin(yaw), q = Math.cos(yaw), an = (a, b) => [VON[0] + q * a + s * b, VON[1] - s * a + q * b]; W.frachter.alle(); W.frachter.leer(); W.frachter.pause = 1; for (const c of [...M.schiffe]) if (!c.net && !c.rp && dist2(c.x, c.z, ...VON) < 260 && c !== P.car) W.marina.schiffe.weg(c);
      const f = this.neu(S.f, VON[0], VON[1], yaw, FL ? GRAU : FRACHTER[S.f].col); f.genutzt = 1; f.vx = s * 6; f.vz = q * 6; f.flotte = 0; const b = A.meta[S.f].W + A.meta[S.ich].W + (FL ? 40 : 26), m = this.neu(S.ich, ...an(b, 10), yaw, GRAU); m.genutzt = 1; m.free = 1; if (S.ich === 'kreuzer') W.marina.schiffe.belade(m, 1);
      const d = this.d = { i, S, f, m, P: [], H: [], w: 0, t: 0, n: 0, geld: 0, aus: 0, hart: .6 + i * .1, weg: Math.hypot(NACH[0] - VON[0], NACH[1] - VON[1]) }; for (let j = 0; j < S.hilf; j++) { const c = this.neu('patrouille', ...an(j ? 0 : -b - 6, j ? 90 : -8), yaw, GRAU); c.flotte = 1; const h = W.humans.add(new Human('watch', c.x, 1.4, c.z, yaw, null)); kleiden({ h }, TRUPP.militaer); d.H.push({ c, k: 'patrouille', cd: 2 + j, bu: 0, s: j ? 1 : -1, hs: [[h, 0, 1.36, 2.5]] }); }
      if (P.car) P.leave(true); P.enter(m); W.cam3.snap(); W.control = true; W.hud.fade(0, .6); W.hud.banner(FL ? 'Flottenschlacht' : `Geleitschutz ${i + 1}`, S.n); W.hud.toast(FL ? `Die Piraten kommen in Wellen. ${W.touch() ? 'Waffenknopf: Geschütz. Rakete: Lenkrakete.' : 'Maus: Geschütz. X: Lenkrakete.'} Zwischen den Wellen wird repariert.` : W.touch() ? 'Bleib in der Nähe des Frachters. Schieß mit dem Waffenknopf auf die Piraten.' : 'Bleib in der Nähe des Frachters. Linke Maustaste: schießen.', 6);
    });
  }
  welle(L) {
    const W = this.W, d = this.d, f = d.f, a0 = Math.atan2(NACH[0] - f.x, NACH[1] - f.z), seite = R() < .5 ? 1 : -1; let n = 0; L.forEach((k, i) => {
      let x, z, ok = false; for (let v = 0; v < 20 && !ok; v++) { const a = a0 + seite * (.5 + i * .3) + (v % 2 ? 1 : -1) * v * .16, r = 210 + (i % 2) * 30 + (k === 'traeger' ? 210 : k === 'kreuzer' || k === 'uboot' ? 90 : 0) + (d.S.flotte ? 60 : 0); x = f.x + Math.sin(a) * r; z = f.z + Math.cos(a) * r; ok = Math.hypot(x + 350, z) < 1600 && M.terrainH(x, z) < -7 && !d.P.some(o => dist2(o.c.x, o.c.z, x, z) < o.c.L + A.meta[k].L + 8); } if (!ok) return;
      const c = this.neu(k, x, z, Math.atan2(f.x - x, f.z - z), k === 'renner' || k === 'kuemo' ? ROT : SCHWARZ); c.flotte = c.target = 1; if (c.g.deck) c.genutzt = 1; const u = { c, k, cd: 2 + R() * 3, w2: 5, bu: 0, s: i % 2 ? -1 : 1, hs: [], auf: i % 3 === 2 ? 'ich' : 'f' }, sitz = { schnellboot: [[0, .56, 1.5, 'idle', 1], [0, .72, -.72, 'sit', 0]], patrouille: [[0, 1.36, 2.5, 'idle', 1]], renner: [[.38, .34, -.52, 'sit', 0]] }[k] || []; for (const p of sitz) u.hs.push([W.humans.add(new Human(R() < .5 ? 'm1' : 'm3', x, 1, z, 0, null)), ...p]); d.P.push(u); n++;
    }); W.hud.toast(d.S.flotte ? `${n} Schiffe ${seite > 0 ? 'von links' : 'von rechts'}!` : L.includes('kreuzer') ? 'Der schwarze Kreuzer greift an!' : `Piraten! ${n} Boote kommen ${seite > 0 ? 'von links' : 'von rechts'}.`, 4); W.audio.alert();
  }
  ohne(u) { for (const q of u.hs) this.W.humans.remove(q[0]); u.hs = []; }
  /** alles abraeumen; das eigene Schiff bleibt, bis der Spieler zurueck am Steg ist */
  weg() {
    const W = this.W, d = this.d, P = W.player; if (!d) return; this.d = null; W.frachter.pause = 0; if (!W.mis.cur) W.hud.goal(''); if (P.car === d.m) P.leave(true); jetsWeg(this, d);
    for (const u of [...d.P, ...d.H, ...(d.W || [])]) { this.ohne(u); if (!u.c.gone) W.cars.remove(u.c); } for (const c of [d.f, d.m]) if (!c.gone) { if (c.g.deck) W.marina.schiffe.weg(c); else W.cars.remove(c); }
  }
  ende(gut, t) {
    const W = this.W, d = this.d; if (!d || d.fertig) return; d.fertig = 1; const starb = W.player.dead || W.resp; W.hud.goal(''); if (gut) { const neu = d.i >= (W.records.geleit | 0), n = Math.round(d.S.e * (neu ? 1 : .4) / 100) * 100; W.cash += n + d.geld; if (neu) W.records.geleit = d.i + 1; W.earn?.(neu ? 250 + d.i * 100 : 80); W.audio.coin(); W.audio.good(); W.hud.banner('Frachter gerettet!', `${euro(n)} Sold${d.geld ? ` und ${euro(d.geld)} Kopfgeld` : ''}`); if (neu) W.hud.toast(d.i + 1 < STUFEN.length ? `Nächste Stufe frei: ${STUFEN[d.i + 1].n}` : 'Du hast alle fünf Stufen geschafft, Kommandant!', 6); W.save(); } else { if (d.geld) W.cash += d.geld; if (d.S.flotte) schluss(this, d, t); else W.hud.banner('Auftrag gescheitert', t); }
    W.later(gut ? 3.5 : 3, () => { if (this.d !== d) return; if (starb || W.player.dead || W.resp || W.mis.cur) return this.weg(); const P = W.player; W.control = false; W.hud.fade(1, .5); W.later(.7, () => { const nah = P.car === d.m || !P.car && dist2(P.x, P.z, ORT.x, ORT.z) > 200; if (this.d === d) this.weg(); if (nah && !W.mis.cur) { P.place(ORT.x, ORT.z - 4, 0); P.state = 'foot'; W.cam3.snap(); } W.control = true; W.hud.fade(0, .6); }); });
  }
  /** Feuerstoss auf ein Schiff oder den Spieler; gegen Schiffe zaehlt der Treffer gleich, die Leuchtspur ist fuers Auge */
  feuer(u, z, dt, wer) {
    const W = this.W, c = u.c, d = dist2(c.x, c.z, z.x, z.z), ich = z === W.player.car, weit = u.k === 'traeger' ? 330 : u.k === 'jet' ? 190 : u.k === 'kreuzer' || u.k === 'uboot' ? 260 : u.k === 'kuemo' ? 130 : 95; u.cd -= dt; if (d > weit || z.hp <= 0 || ich && z.tief > 2) { u.bu = 0; return; }
    if (u.k === 'uboot') { /* Torpedos auf den Frachter, auch getaucht */ const Z = this.d.f, a = Math.atan2(Z.x - c.x, Z.z - c.z), e = dist2(c.x, c.z, Z.x, Z.z); if ((u.w2 -= dt) > 0 || e > 230 || e < 30) return; u.w2 = (this.d.S.flotte ? 13 : 9) + R() * 4; const t = e / SEE.TORPEDO.v, X = Z.x + Z.vx * t - c.x, Q = Z.z + Z.vz * t - c.z, b = Math.atan2(X, Q), l = c.L + 3, ox = c.x + Math.sin(b) * l, oz = c.z + Math.cos(b) * l; void a; W.frachter.schuss(c, ox, .35, oz, SEE.TORPEDO, ox + Math.sin(b) * 100, .35, oz + Math.cos(b) * 100, { t: 9, from: { car: c, t: {} } }); W.fx.splash(ox, oz, 24, 1.6); W.audio.splash(); W.hud.toast(`Torpedo auf den ${this.d.S.flotte ? 'Träger' : 'Frachter'}!`, 2); return; }
    const [x, zz] = SEE.welt(c, 0, c.g.bug?.[2] ?? c.L * .3), y = c.y + (c.g.bug?.[1] ?? (c.g.deck ? c.g.deck[0][1] + 1.6 : 1.4));
    if (u.k === 'kreuzer' || u.k === 'traeger') { const soll = Math.atan2(z.x - c.x, z.z - c.z); c.ty = wrap((c.ty ?? c.yaw) + clamp(wrap(soll - (c.ty ?? c.yaw)), -.8 * dt, .8 * dt)); if ((u.w2 -= dt) <= 0 && Math.abs(wrap(soll - c.ty)) < .2) { u.w2 = 5.5 + R() * 3; const t = d / GRANATE.v, a = R() * 6.28, r = 4 + R() * 14, X = c.x + Math.sin(c.ty) * 26, Z = c.z + Math.cos(c.ty) * 26, Y = c.y + (u.k === 'traeger' ? 14 : 9.5); W.frachter.schuss(c, X, Y, Z, GRANATE, z.x + z.vx * t + Math.sin(a) * r, 1, z.z + z.vz * t + Math.cos(a) * r, { from: { car: c, t: {} } }); W.audio.boom(X, Z); W.fx.burst(X, Y, Z, 6, 2.6, .35); W.fx.flash(X, Y, Z, 100, 0xffb469); } }
    if (u.bu > 0) { if (u.cd > 0) return; u.bu--; u.cd = .1; const s = 1.5 + d * .02; W.frachter.schuss(c, x, y, zz, MG, z.x + (R() - .5) * s * (ich ? 1 : 2), z.y + 1 + R() * 1.5, z.z + (R() - .5) * s * (ich ? 1 : 2), { from: { car: c, t: {} } }); W.audio.gun(x, zz, MG); W.fx.flash(x, y, zz, 24, 0xffc27a); if (!ich && R() < .55) { z.damage(wer * (z.s.pz ? z.s.pz : 1), W); W.fx.sparks(z.x + (R() - .5) * z.W, z.y + 2, z.z + (R() - .5) * z.L, 3); } if (!u.bu) u.cd = 1.8 + R() * 2; } else if (u.cd <= 0) u.bu = 6;
  }
  update(dt) {
    const W = this.W, d = this.d, P = W.player; if (!d) { this.wache(dt); return; } const { f, m, S } = d; if (W.mis.cur || W.title) return this.weg(); d.t += dt;
    const rest = dist2(f.x, f.z, ...NACH), u = clamp(1 - rest / d.weg); if (!d.fertig) {
      if (P.dead || W.resp) return this.ende(0, 'Du bist gefallen.'); if (f.hp <= 0) return this.ende(0, `Die „${f.s.n}“ ist gesunken.`); if (m.hp <= 0 || m.gone) return this.ende(0, 'Dein Schiff ist verloren.'); d.aus = P.car === m ? 0 : d.aus + dt; if (d.aus > 25) return this.ende(0, 'Du hast dein Schiff verlassen.'); const e = dist2(m.x, m.z, f.x, f.z); d.fern = e > 420 ? (d.fern || 0) + dt : 0; if (d.fern > 1 && !d.warn) { d.warn = 1; W.hud.toast(`Zurück zum ${S.flotte ? 'Flugzeugträger' : 'Frachter'}! Du bist zu weit weg.`, 3); } if (d.fern > 25) return this.ende(0, `Du hast den ${S.flotte ? 'Träger' : 'Frachter'} allein gelassen.`); if (!d.fern) d.warn = 0;
      if (S.flotte) schlacht(this, d, dt); else {
      if (d.w < S.w.length && u >= S.w[d.w][0]) this.welle(S.w[d.w++][1]); if (rest < 45 || d.w >= S.w.length && !d.P.length && u > S.w[S.w.length - 1][0] + .06) return this.ende(1);
      if ((this.hz = (this.hz || 0) - dt) <= 0) { this.hz = .2; W.hud.goal(`Beschütze die <b>„${f.s.n}“</b>`, `Frachter ${Math.ceil(f.hp)} % · ${d.P.length ? `${d.P.length} ${d.P.length > 1 ? 'Piratenboote' : 'Piratenboot'}` : 'Ruhe auf See'} · noch ${Math.round(rest / 10) * 10} m`); } }
    }
    if (f.hp > 0) { if (S.flotte) { const a = Math.atan2(f.x - MITTE[0], f.z - MITTE[1]) + .7; W.frachter.steuer(f, MITTE[0] + Math.sin(a) * 130, MITTE[1] + Math.cos(a) * 130, 4, dt); } else W.frachter.steuer(f, NACH[0], NACH[1], d.fertig ? 5 : 8.2, dt); }
    for (const q of [...d.P]) {
      const c = q.c; if (c.gone) { this.ohne(q); d.P.splice(d.P.indexOf(q), 1); continue; } if (c.hp <= 0) { this.ohne(q); c.target = 0; c.thr = 0; if (!q.tot) { q.tot = 1; d.n++; d.geld += KOPF[q.k]; W.hud.toast(`Versenkt! +${euro(KOPF[q.k])}`, 2); W.audio.coin(); if (!c.g.deck) { c.boom = 1; W.boom(c); } } d.P.splice(d.P.indexOf(q), 1); (d.W ||= []).push(q); continue; }
      for (const [h, a, b, z, an, dreht] of q.hs) { fest(c, h, a, b, z); if (dreht) h.yaw = Math.atan2(m.x - c.x, m.z - c.z); h.anim = an; h.speed = 0; }
      const z = q.auf === 'ich' && !(m.tief > 2) ? m : f, e = dist2(c.x, c.z, z.x, z.z), r = ABST[q.k] + z.L * .5, a = Math.atan2(c.x - z.x, c.z - z.z) + q.s * (e < r * 1.7 ? .6 : .1); W.frachter.steuer(c, z.x + Math.sin(a) * r, z.z + Math.cos(a) * r, clamp((e - r) * .2 + TEMPO[q.k] * .55, 5, TEMPO[q.k]), dt); if (!d.fertig) this.feuer(q, z, dt, (q.k === 'traeger' ? .7 : q.k === 'kreuzer' ? .5 : .32) * d.hart); if (R() < dt * .05) q.auf = R() < .4 ? 'ich' : 'f';
    }
    if (S.flotte) jets(this, d, dt);
    for (const q of d.H) { const c = q.c; for (const [h, a, b, z] of q.hs) { fest(c, h, a, b, z); h.yaw = c.yaw; h.anim = 'idle'; h.speed = 0; } const z = d.P.map(o => [dist2(o.c.x, o.c.z, c.x, c.z), o.c]).sort((a, b) => a[0] - b[0])[0]; if (z && z[0] < 240) { const [e, o] = z, a = Math.atan2(c.x - o.x, c.z - o.z) + q.s * .5; W.frachter.steuer(c, o.x + Math.sin(a) * 45, o.z + Math.cos(a) * 45, clamp(e * .25, 8, 26), dt); if (o.tief > 1.5) { if (e < 90 && (q.wb = (q.wb ?? 4) - dt) <= 0) { q.wb = 7 + R() * 3; W.seeschlacht.werf(c, o, 2); } } else this.feuer(q, o, dt, 1.4); } else { const [x, zz] = SEE.welt(f, q.s * (f.W + 26), f.L * .6 + 20); this.steuerNeben(c, x, zz, f, dt); } }
  }
  steuerNeben(c, x, z, f, dt) { const e = dist2(c.x, c.z, x, z); this.W.frachter.steuer(c, x + Math.sin(f.yaw) * 25, z + Math.cos(f.yaw) * 25, clamp(f.v + (e - 20) * .12, 3, 24), dt); }
  /** Kommandantin (Geleitschutz) und Admiral (Flottenschlacht) am Steg */
  wache() { const W = this.W, P = W.player, nah = dist2(P.x, P.z, ORT.x, ORT.z) < 90 && !W.title; if (nah && !this.h) this.h = [[ORT, 'watch'], [ORT2, 'm3']].map(([o, k]) => { const h = W.humans.add(new Human(k, o.x, M.groundH(o.x, o.z, 3), o.z, Math.PI, null)); h.anim = 'idle'; kleiden({ h }, TRUPP.militaer); h.ort = o; return h; }); else if (!nah && this.h) { for (const h of this.h) W.humans.remove(h); this.h = null; } if (this.h) for (const h of this.h) if (dist2(P.x, P.z, h.ort.x, h.ort.z) < 8) h.yaw = Math.atan2(P.x - h.ort.x, P.z - h.ort.z); }
}
