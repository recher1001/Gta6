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
  constructor(W) { this.W = W; this.L = []; this.f = null; this.zt = 0; this.ziel = null; }
  get liste() { const q = this.W.records; if (!Array.isArray(q.wache)) q.wache = []; return q.wache; }
  /** Figuren an die gespeicherte Liste angleichen */
  stimmt() { const S = this.liste; while (S.length > MAX) S.pop(); while (this.L.length > S.length) this.weg(this.L.pop()); S.forEach((s, i) => { if (!STUFEN[s]) S[i] = 0; if (this.L[i] && this.L[i].s !== S[i]) { this.weg(this.L[i]); this.L[i] = null; } this.L[i] ||= { s: S[i], h: null, hp: STUFEN[S[i]].hp, cd: 1, bu: 0, aus: 0, ruhe: 9, wa: STUFEN[S[i]].wa, armed: 0 }; }); }
  weg(n) { if (n?.h) this.W.humans.remove(n.h); if (n) { n.h = null; n.armed = 0; } }
  holen(n, i) { const P = this.W.player, t = STUFEN[n.s], q = this.ort(i); const h = n.h = this.W.humans.add(new Human(t.typ[i % t.typ.length], q.x, P.y, q.z, P.yaw, { av: t.typ[i % t.typ.length], seed: .2 + i * .17 })); t.zieh?.(h); h.anim = 'idle'; h.sv = 0; return h; }
  /** freier Platz rund um den Spieler, auf derselben Hoehe */
  ort(i) { const P = this.W.player, [a, b] = PLATZ[i], s = Math.sin(P.yaw), c = Math.cos(P.yaw), q = { x: P.x + c * a + s * b, z: P.z - s * a + c * b }; M.pushOut(q, .4, P.y + .1, P.y + 1.7); return Math.abs(M.groundH(q.x, q.z, P.y + 1) - P.y) < 1.2 ? q : { x: P.x - s * .9, z: P.z - c * .9 }; }
  setz(n, i) { const P = this.W.player, q = this.ort(i), h = n.h; h.x = q.x; h.z = q.z; h.y = M.groundH(q.x, q.z, P.y + 1); h.yaw = P.yaw; h.sv = h.speed = 0; h.anim = 'idle'; h.tilt = h.roll = h.off = 0; }
  /** ein Mitspieler hat mich getroffen */
  feind(o) { this.f = { o, bis: this.W.time + 14 }; }
  /** faengt einer den Schuss ab? */
  fang(d) { const W = this.W, P = W.player; this.akut = W.time; if (W.armee?.fang(d)) return true; if (P.car) return false; const N = this.L.filter(n => n.hp > 0 && n.h?.show && dist2(n.h.x, n.h.z, P.x, P.z) < 5); if (!N.length || R() > Math.min(.7, N.reduce((a, n) => a + STUFEN[n.s].sch, 0))) return false; const n = N[R() * N.length | 0]; n.ruhe = 0; n.hp -= d; n.h.flinch?.(1, 0); if (n.hp <= 0) this.faellt(n); return true; }
  faellt(n) { const W = this.W; n.hp = 0; n.aus = W.time + PAUSE; n.lieg = 12; n.armed = 0; n.h.aim = 0; n.h.drop?.([0, 1.4, 0], .8); n.h.anim = 'down'; W.hud.toast(`Dein ${STUFEN[n.s].n} ist zu Boden gegangen. In zwei Minuten ist er wieder da.`, 4); }
  /** wen nehmen sie aufs Korn? */
  suche(n, weit) {
    const W = this.W, P = W.player, A = W.act, h = n.h, f = this.f; let b = null, bd = weit; if (f && f.bis > W.time && f.o.live && f.o.h?.show && !f.o.car && !f.o.ride) { const d = dist2(f.o.h.x, f.o.h.z, h.x, h.z); if (d < bd && A.los(h, f.o.h)) return { h: f.o.h, o: f.o }; }
    const scharf = n.heer || A.level > 1 || W.time - (this.akut ?? -99) < 8; for (const q of A.npcs) { if (q.hp <= 0 || q.friend || q.god || q.zivil || q.follow || q.an && !q.unten /* noch im Landungsboot */ || !(q.ai === 'fight' || q.ai === 'meute' || q.cop && A.level && scharf)) continue; const d = dist2(q.h.x, q.h.z, h.x, h.z); if (d < bd && dist2(q.h.x, q.h.z, P.x, P.z) < (n.heer && (W.feldzug?.an || A.level) ? 130 : 60) && Math.abs(q.h.y - h.y) < 14 && A.los(h, q.h)) { bd = d; b = q; } } return b && { h: b.h, n: b };
  }
  feuer(n, z, wagen) {
    const W = this.W, t = STUFEN[n.s], w = ARMS[t.wa], h = n.h, d = dist2(z.h.x, z.h.z, h.x, h.z), gut = R() < (n.tr || t.tr) * (wagen ? .6 : 1) * clamp(1.25 - d / (t.weit * 1.6), .3, 1), str = gut ? .15 : 1.3, x = z.h.x + (R() - .5) * str, y = z.h.y + 1.15, zz = z.h.z + (R() - .5) * str;
    W.act.shoot(h, x, y, zz, { net: 1, car: wagen || null }, w); if (w.auto) { n.bu = n.bu > 0 ? n.bu - 1 : 4; n.cd = n.bu > 0 ? w.cd * 1.15 : .55 + R() * .5; } else n.cd = .5 + R() * .4; if (!gut) return; const l = d || 1, vx = (z.h.x - h.x) / l * 5, vz = (z.h.z - h.z) / l * 5; if (z.o) W.net.hit(z.o, Math.min(26, w.dmg * .7), vx * .4, vz * .4); else if (z.c) { this.still = 1; z.c.damage(w.dmg * (z.f || .45) * (n.kr || 1), W); this.still = 0; } else { this.still = 1; /* fuer ihre Schuesse gibt es keine Sterne */ W.act.hitNpc(z.n, w.dmg * 1.15 * (n.kr || 1), vx, vz); this.still = 0; }
  }
  update(dt) {
    const W = this.W, P = W.player; if (W.title) { if (this.L.length) { this.L.forEach(n => this.weg(n)); this.L = []; } return; } this.stimmt(); if (!this.L.length) return;
    const frei = !W.mis.cur && !W.mis.cine && !P.dead && !W.resp && !W.raum.an, fuss = P.state === 'foot', wagen = P.car && !P.ride && !P.car.boat && !P.car.plane && !P.car.s.rad && P.car.g.seat && !P.car.s.kette ? P.car : null; let sitz = wagen?.chauf ? 2 : 1; this.zt -= dt;
    this.L.forEach((n, i) => {
      const t = STUFEN[n.s]; n.ruhe += dt; if (n.hp <= 0) { if (n.lieg > 0 && (n.lieg -= dt) <= 0) this.weg(n); if (n.aus < W.time) { n.hp = t.hp; this.weg(n); } return; } if (n.ruhe > 6) n.hp = Math.min(t.hp, n.hp + t.hp * .04 * dt);
      if (!frei || !fuss && !wagen) { if (n.h) { n.h.show = false; n.armed = 0; n.drin = 1; } return; } const h = n.h || this.holen(n, i); n.cd -= dt;
      if (wagen) { const k = sitz++; if (k > 3) { h.show = false; n.armed = 0; n.drin = 1; return; } const st = wagen.g.seat; h.show = true; n.drin = 1; n.armed = 0; W.cars.seatAt(wagen, h, k === 1 ? -st[0] : wagen.chauf ? st[0] : k === 2 ? -st[0] : st[0], k === 1 && !wagen.chauf ? 0 : wagen.chauf && k === 3 ? 0 : -.85); if (wagen.chauf && k === 3) W.cars.seatAt(wagen, h, -st[0], 0); h.steer = 0; h.anim = 'pass'; h.aim = 0; if (n.cd <= 0) { n.cd = .4; const z = this.suche(n, t.weit); if (z) this.feuer(n, z, wagen); } return; }
      if (n.drin || dist2(h.x, h.z, P.x, P.z) > 42 || Math.abs(h.y - P.y) > 9) { n.drin = 0; h.show = true; this.setz(n, i); } n.armed = 1; if (P.hidden) { h.aim = 0; h.speed = h.sv = 0; h.anim = 'cower'; return; }
      if ((n.zt = (n.zt || 0) - dt) <= 0) { n.zt = .35 + R() * .2; n.z = this.suche(n, t.weit); } const z = n.z && (n.z.o ? n.z.o.live : n.z.n.hp > 0) ? n.z : null, q = this.ort(i), e = dist2(h.x, h.z, q.x, q.z);
      if (z && e < 9) { h.yaw = dampA(h.yaw, Math.atan2(z.h.x - h.x, z.h.z - h.z), 12, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(z.h.y - h.y, Math.max(2, dist2(z.h.x, z.h.z, h.x, h.z))); if (n.cd <= 0) this.feuer(n, z, null); return; }
      h.aim = 0; if (e > (h.sv > .2 ? .7 : 1.5)) W.act.moveTo(h, q.x, q.z, e > 7 ? 7 : e > 2.6 ? 5.2 : Math.max(1.7, (P.h.speed || 0) * 1.05), dt, .6); else { h.speed = h.sv = 0; h.anim = 'idle'; h.y = M.walkH(h.x, h.z, h.y + 1); if (P.h.speed < .3 && dist2(h.x, h.z, P.x, P.z) < 6) h.yaw = dampA(h.yaw, P.yaw + [-.7, .7, Math.PI - .5, Math.PI + .5][i], 3, dt); }
    });
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, neu = () => S.handy('wache'), L = this.liste; this.stimmt(); n.append(el('p', 'text', `Leibwächter laufen mit, steigen mit in dein Auto, schießen zurück und werfen sich vor dich. Bis zu ${MAX} gleichzeitig. Du zahlst nur einmal.`)); { const z = W.hwache.d.L.length; row('Bodyguards fürs Grundstück', z ? `${z} ${z === 1 ? 'bewacht' : 'bewachen'} dein Haus` : 'Sie passen auf dein Haus auf', () => S.handy('hauswache')); } if (L.length) n.append(el('h3', '', `Dein Team, ${L.length} von ${MAX}`));
    L.forEach((s, i) => { const q = this.L[i], t = STUFEN[s]; row(t.n, q.hp > 0 ? `${Math.ceil(q.hp / t.hp * 100)} % fit. Antippen zum Entlassen` : `verletzt, in ${Math.max(1, Math.ceil(q.aus - W.time))} s zurück`, () => { W.hud.dialog(`${t.n} entlassen?`, 'Das Geld bekommst du nicht zurück.', [['Entlassen', '', () => { L.splice(i, 1); this.L.splice(i, 1).forEach(x => this.weg(x)); W.save(0); }], ['Behalten', '']]); S.close(); }); });
    n.append(el('h3', '', 'Anheuern')); STUFEN.forEach((t, s) => row(`${t.n} · ${euro(t.p)}`, L.length >= MAX ? 'Dein Team ist voll' : W.cash < t.p ? `${t.t}. Dafür reicht dein Geld nicht` : t.t, () => { if (W.cash < t.p || L.length >= MAX) return; W.cash -= t.p; L.push(s); W.audio.coin(); W.save(0); W.hud.toast(`${t.n} angeheuert. Er weicht dir nicht mehr von der Seite.`, 4); neu(); }, L.length >= MAX || W.cash < t.p));
  }
}
