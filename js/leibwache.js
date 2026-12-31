// Leibwaechter in vier Stufen: laufen mit, steigen mit ein, schiessen zurueck und werfen sich vor einen. Gespeichert wird nur die Stufe (records.wache); wer faellt, kommt nach zwei Minuten wieder.
import * as M from './world_map.js';
import { Human } from './humans.js';
import { ARMS } from './arms.js';
import { kleiden, TRUPP } from './fahndung.js';
import { clamp, dist2, dampA } from './util.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + ' €', MAX = 4, PAUSE = 120, SCHWARZ = [0x131418 + 1, 0x131418 + 1];
/** wa: Nummer aus ARMS, tr: Trefferquote, sch: Chance, einen Schuss abzufangen. Reihenfolge nie aendern, die Nummern stehen in Spielstaenden */
export const STUFEN = [
  { n: 'Türsteher', t: 'Kräftig, mit Pistole', p: 3000, hp: 130, wa: 2, tr: .4, sch: .1, weit: 24, typ: ['thug'] },
  { n: 'Personenschützer', t: 'Schwarzer Anzug, Maschinenpistole, passt gut auf', p: 20000, hp: 280, wa: 4, tr: .5, sch: .16, weit: 30, typ: ['m1', 'm3'], zieh: h => { h.farbe = SCHWARZ; } },
  { n: 'Ex-Soldat', t: 'Kampferfahren, Sturmgewehr und Schutzweste', p: 90000, hp: 550, wa: 6, tr: .62, sch: .2, weit: 40, typ: ['m2', 'm4'], zieh: h => kleiden({ h }, TRUPP.militaer) },
  { n: 'Elite-Agent', t: 'Das Beste, was man für Geld bekommt: Maschinengewehr, Panzerung, trifft fast immer', p: 350000, hp: 1200, wa: 8, tr: .8, sch: .24, weit: 50, typ: ['m1', 'm3'], zieh: h => kleiden({ h }, TRUPP.sek) }
];
const PLATZ = [[-1.5, -1.3], [1.5, -1.3], [-1, -2.9], [1.1, -2.9]];
export class Leibwache {
  constructor(W) { this.W = W; this.L = []; this.f = null; this.zt = 0; this.ziel = null; /* Befehl: halt = hier warten, ziel = dieses Ziel angreifen; ruhig = nicht schiessen */ this.b = null; this.ruhig = 0; }
  /** worum sich die Aufstellung dreht: der Spieler oder der Platz, den sie halten sollen */
  get um() { return this.b?.m === 'halt' ? this.b : this.W.player; }
  get liste() { const q = this.W.records; if (!Array.isArray(q.wache)) q.wache = []; return q.wache; }
  /** Figuren an die gespeicherte Liste angleichen */
  stimmt() { const S = this.liste; while (S.length > MAX) S.pop(); while (this.L.length > S.length) this.weg(this.L.pop()); S.forEach((s, i) => { if (!STUFEN[s]) S[i] = 0; if (this.L[i] && this.L[i].s !== S[i]) { this.weg(this.L[i]); this.L[i] = null; } this.L[i] ||= { s: S[i], h: null, hp: STUFEN[S[i]].hp, cd: 1, bu: 0, aus: 0, ruhe: 9, wa: STUFEN[S[i]].wa, armed: 0 }; }); }
  weg(n) { if (n?.h) this.W.humans.remove(n.h); if (n) { n.h = null; n.armed = 0; } }
  holen(n, i) { const P = this.W.player, t = STUFEN[n.s], q = this.ort(i); const h = n.h = this.W.humans.add(new Human(t.typ[i % t.typ.length], q.x, P.y, q.z, P.yaw, { av: t.typ[i % t.typ.length], seed: .2 + i * .17 })); t.zieh?.(h); h.anim = 'idle'; h.sv = 0; return h; }
  /** freier Platz rund um den Spieler, auf derselben Hoehe */
  ort(i) { const P = this.um, [a, b] = PLATZ[i], s = Math.sin(P.yaw), c = Math.cos(P.yaw), q = { x: P.x + c * a + s * b, z: P.z - s * a + c * b }; M.pushOut(q, .4, P.y + .1, P.y + 1.7); return Math.abs(M.groundH(q.x, q.z, P.y + 1) - P.y) < 1.2 ? q : { x: P.x - s * .9, z: P.z - c * .9 }; }
  setz(n, i) { const P = this.um, q = this.ort(i), h = n.h; h.x = q.x; h.z = q.z; h.y = M.groundH(q.x, q.z, P.y + 1); h.yaw = P.yaw; h.sv = h.speed = 0; h.anim = 'idle'; h.tilt = h.roll = h.off = 0; }
  // ---- Befehle
  folgen() { this.b = null; this.W.audio.radio(); this.W.hud.toast('Deine Leibwächter bleiben bei dir.', 3); }
  halt() { const P = this.W.player; if (P.state !== 'foot') return this.W.hud.toast('Steig erst aus.', 3); this.b = { m: 'halt', x: P.x, y: P.y, z: P.z, yaw: P.yaw }; this.W.audio.radio(); this.W.hud.toast('Deine Leibwächter bewachen diesen Platz.', 3); }
  feuerfrei(an) { this.ruhig = an ? 0 : 1; if (!an && this.b?.m === 'ziel') this.b = null; this.W.audio.radio(); this.W.hud.toast(an ? 'Feuer frei: Deine Leibwächter schießen auf Angreifer.' : 'Deine Leibwächter schießen nicht mehr.', 3); }
  /** Gegner in Blickrichtung, sonst der naechste */
  angriff() {
    const W = this.W, P = W.player, A = W.act, d0 = W.camDir, l0 = Math.hypot(d0.x, d0.z) || 1; let b = null, bw = 1e9; const pr = (h, z, mensch) => { const x = h.x - P.x, y = h.z - P.z, d = Math.hypot(x, y); if (d > 75 || Math.abs(h.y - P.y) > 14) return; const c = (x * d0.x + y * d0.z) / (d * l0 || 1); if (c < .8 && (mensch || d > 40)) return; /* Mitspieler nur, wenn man sie ansieht */ const w = d + (1 - c) * 60; if (w < bw) { bw = w; b = z; } };
    for (const o of W.net.others) if (o.live && o.h?.show && !o.car && !o.ride && !(o.f & 17)) pr(o.h, { h: o.h, o }, 1); for (const n of A.npcs) if (n.hp > 0 && !n.friend && !n.god && !n.zivil && !n.follow && !n.an) pr(n.h, { h: n.h, n });
    if (!b) return W.hud.toast('Kein Ziel in der Nähe. Schau den Gegner an und versuch es noch einmal.', 4); if (b.n?.cop) A.crime(1, 3); this.ruhig = 0; this.b = { m: 'ziel', z: b, bis: W.time + 60 }; W.audio.radio(); W.hud.toast(b.o ? `Deine Leibwächter greifen ${b.o.name} an!` : 'Deine Leibwächter greifen an!', 3);
  }
  /** Befehl noch sinnvoll? */
  pruef() {
    const W = this.W, P = W.player, b = this.b; if (!b) return; if (b.m === 'halt') { if (dist2(P.x, P.z, b.x, b.z) > 220 || P.dead) { this.b = null; W.hud.toast('Du bist weit weg. Deine Leibwächter kommen nach.', 3); } return; }
    const z = b.z, da = z.o ? z.o.live && z.o.h?.show && !z.o.car && !(z.o.hp <= 0) : z.n.hp > 0; if (!da || b.bis < W.time || P.dead || dist2(z.h.x, z.h.z, P.x, P.z) > 110) { this.b = null; if (!P.dead) W.hud.toast(da ? 'Deine Leibwächter kommen zurück.' : 'Ziel erledigt. Deine Leibwächter kommen zurück.', 3); }
  }
  /** ein Mitspieler hat mich getroffen */
  feind(o) { this.f = { o, bis: this.W.time + 14 }; }
  /** faengt einer den Schuss ab? */
  fang(d) { const W = this.W, P = W.player; this.akut = W.time; if (W.garde?.fang(d) || W.armee?.fang(d)) return true; if (P.car) return false; const N = this.L.filter(n => n.hp > 0 && n.h?.show && dist2(n.h.x, n.h.z, P.x, P.z) < 5); if (!N.length || R() > Math.min(.7, N.reduce((a, n) => a + STUFEN[n.s].sch, 0))) return false; const n = N[R() * N.length | 0]; n.ruhe = 0; n.hp -= d; n.h.flinch?.(1, 0); if (n.hp <= 0) this.faellt(n); return true; }
  faellt(n) { const W = this.W; n.hp = 0; n.aus = W.time + PAUSE; n.lieg = 12; n.armed = 0; n.h.aim = 0; n.h.drop?.([0, 1.4, 0], .8); n.h.anim = 'down'; W.hud.toast(`Dein ${STUFEN[n.s].n} ist zu Boden gegangen. In zwei Minuten ist er wieder da.`, 4); }
  /** wen man selbst angreift, den greifen Leibwaechter und Armee mit an */
  opfer(n) { if (n && !n.friend && !n.god && !this.still) { n.opfer = this.W.time + 20; } }
  /** wen nehmen sie aufs Korn? */
  suche(n, weit) {
    const W = this.W, P = W.player, A = W.act, h = n.h, f = this.f; let b = null, bd = weit; if (f && f.bis > W.time && f.o.live && f.o.h?.show && !f.o.car && !f.o.ride) { const d = dist2(f.o.h.x, f.o.h.z, h.x, h.z); if (d < bd && A.los(h, f.o.h)) return { h: f.o.h, o: f.o }; }
    const scharf = n.heer || A.level > 1 || W.time - (this.akut ?? -99) < 8; for (const q of A.npcs) { if (q.hp <= 0 || q.friend || q.god || q.follow || q.zivil && !(q.opfer > W.time) || q.an && !q.unten /* noch im Landungsboot */ || !(q.opfer > W.time || q.sage /* Silbón, Krampus und ihre Helfer wollen einem immer ans Leben */ || q.ai === 'fight' || q.ai === 'meute' || q.cop && A.level && scharf)) continue; const d = dist2(q.h.x, q.h.z, h.x, h.z); if (d < bd && dist2(q.h.x, q.h.z, P.x, P.z) < (n.heer && (W.feldzug?.an || A.level) ? 130 : 60) && Math.abs(q.h.y - h.y) < 14 && A.los(h, q.h)) { bd = d; b = q; } } for (const q of A.peds) { /* Gestalt aus der Welt eines Mitspielers */ if (!q.leib?.sage || !q.net || q.st === 'down' || !q.h.show || !(q.hp > 0)) continue; const d = dist2(q.h.x, q.h.z, h.x, h.z); if (d < bd && dist2(q.h.x, q.h.z, P.x, P.z) < 60 && A.los(h, q.h)) { bd = d; b = q; } } return b && { h: b.h, n: b };
  }
  feuer(n, z, wagen) { n.sz = (n.sz || 0) + 1 & 255;
    const W = this.W, t = STUFEN[n.s], w = ARMS[t.wa], h = n.h, d = dist2(z.h.x, z.h.z, h.x, h.z), gut = R() < (n.tr || t.tr) * (wagen ? .6 : 1) * clamp(1.25 - d / (t.weit * 1.6), .3, 1), str = gut ? .15 : 1.3, x = z.h.x + (R() - .5) * str, y = z.h.y + 1.15, zz = z.h.z + (R() - .5) * str;
    W.act.shoot(h, x, y, zz, { net: 1, car: wagen || null }, w); if (w.auto) { n.bu = n.bu > 0 ? n.bu - 1 : 4; n.cd = n.bu > 0 ? w.cd * 1.15 : .55 + R() * .5; } else n.cd = .5 + R() * .4; if (!gut) return; const l = d || 1, vx = (z.h.x - h.x) / l * 5, vz = (z.h.z - h.z) / l * 5; if (z.o) W.net.hit(z.o, Math.min(26, w.dmg * .7), vx * .4, vz * .4); else if (z.c) { this.still = 1; z.c.damage(w.dmg * (z.f || .45) * (n.kr || 1), W); this.still = 0; } else if (z.n.net && z.n.leib?.sage) W.sagen.treffer(z.n, w.dmg * .6); else { this.still = 1; /* fuer ihre Schuesse gibt es keine Sterne */ W.act.hitNpc(z.n, w.dmg * 1.15 * (n.kr || 1), vx, vz); this.still = 0; }
  }
  update(dt) {
    const W = this.W, P = W.player; if (W.title) { if (this.L.length) { this.L.forEach(n => this.weg(n)); this.L = []; } return; } this.stimmt(); if (!this.L.length) { this.b = null; return; } this.pruef(); const B = this.b, halt = B?.m === 'halt', jagd = B?.m === 'ziel' ? B.z : null;
    const frei = !W.mis.cur && !W.mis.cine && !P.dead && !W.resp && (!W.raum.an || !!W.raum.an.raub), fuss = P.state === 'foot', wagen = !halt && P.car && !P.ride && !P.car.boat && !P.car.plane && !P.car.s.rad && P.car.g.seat && !P.car.s.kette ? P.car : null; this.zt -= dt;
    this.L.forEach((n, i) => {
      const t = STUFEN[n.s]; n.ruhe += dt; if (n.hp <= 0) { if (n.lieg > 0 && (n.lieg -= dt) <= 0) this.weg(n); if (n.aus < W.time) { n.hp = t.hp; this.weg(n); } return; } if (n.ruhe > 6) n.hp = Math.min(t.hp, n.hp + t.hp * .04 * dt);
      if (!frei || !fuss && !wagen && !halt) { if (n.h) { n.h.show = false; n.armed = 0; n.drin = 1; } return; } const h = n.h || this.holen(n, i); n.cd -= dt;
      if (wagen) { /* zum Wagen laufen, einsteigen, dann sind sie nicht mehr zu sehen; geschossen wird von drinnen */ if (!n.drin && h.show && wagen.v < 1.5 && (n.ein = (n.ein || 0) + dt) < 2.5 && dist2(h.x, h.z, wagen.x, wagen.z) < 9) { const q = i % 2 ? 1 : -1, sy = Math.sin(wagen.yaw), cy = Math.cos(wagen.yaw), a = q * (wagen.W + .35), b = i > 1 ? -.9 : 0, x = wagen.x + cy * a + sy * b, zz = wagen.z - sy * a + cy * b; h.aim = 0; if (dist2(h.x, h.z, x, zz) > .55) { W.act.moveTo(h, x, zz, 5.5, dt, .3); return; } } if (!n.drin && h.show) W.audio.door?.(); n.ein = 0; h.show = false; n.drin = 1; n.armed = 0; h.x = wagen.x; h.y = wagen.y; h.z = wagen.z; h.yaw = wagen.yaw; h.aim = 0; if (n.cd <= 0) { n.cd = .4; const z = this.ruhig ? null : jagd || this.suche(n, t.weit); if (z) this.feuer(n, z, wagen); } return; }
      const U = this.um; if (n.drin || dist2(h.x, h.z, U.x, U.z) > (jagd ? 125 : 42) || Math.abs(h.y - U.y) > (jagd ? 20 : 9)) { n.drin = 0; h.show = true; this.setz(n, i); } n.armed = 1; if (P.hidden && !halt) { h.aim = 0; h.speed = h.sv = 0; h.anim = 'cower'; return; }
      if ((n.zt = (n.zt || 0) - dt) <= 0) { n.zt = .35 + R() * .2; n.z = this.ruhig ? null : this.suche(n, t.weit); n.frei = jagd ? W.act.los(h, jagd.h) : 0; }
      if (jagd) { /* Befehl: hin und drauf */ const d = dist2(jagd.h.x, jagd.h.z, h.x, h.z); if (d > 9 + i * 2.5 || !n.frei && d > 2) { h.aim = 0; W.act.moveTo(h, jagd.h.x, jagd.h.z, 6.6, dt, 1); if (!n.frei || d > t.weit) return; n.lauf = 1; } else n.lauf = 0; h.yaw = dampA(h.yaw, Math.atan2(jagd.h.x - h.x, jagd.h.z - h.z), 12, dt); if (!n.lauf) { h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(jagd.h.y - h.y, Math.max(2, d)); } if (n.cd <= 0) this.feuer(n, jagd, null); return; }
      const z = n.z && (n.z.o ? n.z.o.live : n.z.n.hp > 0) ? n.z : null, q = this.ort(i), e = dist2(h.x, h.z, q.x, q.z);
      if (z && e < 9) { h.yaw = dampA(h.yaw, Math.atan2(z.h.x - h.x, z.h.z - h.z), 12, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(z.h.y - h.y, Math.max(2, dist2(z.h.x, z.h.z, h.x, h.z))); if (n.cd <= 0) this.feuer(n, z, null); return; }
      h.aim = 0; if (e > (h.sv > .2 ? .7 : 1.5)) W.act.moveTo(h, q.x, q.z, e > 7 ? 7 : e > 2.6 ? 5.2 : Math.max(1.7, (P.h.speed || 0) * 1.05), dt, .6); else { h.speed = h.sv = 0; h.anim = 'idle'; h.y = M.walkH(h.x, h.z, h.y + 1); if (halt || P.h.speed < .3 && dist2(h.x, h.z, P.x, P.z) < 6) h.yaw = dampA(h.yaw, U.yaw + [-.7, .7, Math.PI - .5, Math.PI + .5][i], 3, dt); }
    });
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, neu = () => S.handy('wache'), L = this.liste; this.stimmt(); n.append(el('p', 'text', `Leibwächter laufen mit, steigen mit in dein Auto, schießen zurück und werfen sich vor dich. Bis zu ${MAX} gleichzeitig. Du zahlst nur einmal.`)); if (L.length) { const m = this.b?.m, los = f => () => { S.close(); f(); }; n.append(el('h3', '', `Befehle · gerade: ${m === 'halt' ? 'bewachen einen Platz' : m === 'ziel' ? 'greifen an' : 'folgen dir'}${this.ruhig ? ', schießen nicht' : ''}`)); row('Angreifen', 'Schau einen Gegner oder Mitspieler an, dann hier tippen', los(() => this.angriff())); if (m) row('Folgt mir', 'Sie kommen zurück und laufen wieder mit', los(() => this.folgen())); if (m !== 'halt') row('Hier warten', 'Sie bleiben stehen und bewachen diesen Platz', los(() => this.halt())); row(this.ruhig ? 'Feuer frei' : 'Nicht schießen', this.ruhig ? 'Sie schießen wieder auf Angreifer' : 'Sie laufen nur mit und schützen dich mit dem Körper', los(() => this.feuerfrei(this.ruhig))); } { const z = W.hwache.d.L.length; row('Bodyguards fürs Grundstück', z ? `${z} ${z === 1 ? 'bewacht' : 'bewachen'} dein Haus` : 'Sie passen auf dein Haus auf', () => S.handy('hauswache')); } if (L.length) n.append(el('h3', '', `Dein Team, ${L.length} von ${MAX}`));
    L.forEach((s, i) => { const q = this.L[i], t = STUFEN[s]; row(t.n, q.hp > 0 ? `${Math.ceil(q.hp / t.hp * 100)} % fit. Antippen zum Entlassen` : `verletzt, in ${Math.max(1, Math.ceil(q.aus - W.time))} s zurück`, () => { W.hud.dialog(`${t.n} entlassen?`, 'Das Geld bekommst du nicht zurück.', [['Entlassen', '', () => { L.splice(i, 1); this.L.splice(i, 1).forEach(x => this.weg(x)); W.save(0); }], ['Behalten', '']]); S.close(); }); });
    n.append(el('h3', '', 'Anheuern')); STUFEN.forEach((t, s) => row(`${t.n} · ${euro(t.p)}`, L.length >= MAX ? 'Dein Team ist voll' : W.cash < t.p ? `${t.t}. Dafür reicht dein Geld nicht` : t.t, () => { if (W.cash < t.p || L.length >= MAX) return; W.cash -= t.p; L.push(s); W.audio.coin(); W.save(0); W.hud.toast(`${t.n} angeheuert. Er weicht dir nicht mehr von der Seite.`, 4); neu(); }, L.length >= MAX || W.cash < t.p));
  }
}
