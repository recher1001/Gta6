// Feldzug: mit der Privatarmee die Armee der Stadt angreifen, in der Militaerbasis oder im Marinehafen. Wer sie besiegt, bekommt die Kriegskasse, und der Ort gehoert eine Weile ihm.
// Gespeichert wird nur records.feld = { basis, marine }: ab wann (Date.now) man den Ort wieder angreifen kann.
import * as M from './world_map.js';
import { BASIS } from './basis.js';
import { MARINE } from './marine.js';
import { ARMS } from './arms.js';
import { TRUPP, kleiden } from './fahndung.js';
import { clamp, dist2 } from './util.js';
const R = Math.random, euro = n => Math.round(n).toLocaleString('de-DE') + ' €', PAUSE = 30 * 60e3, FLUCHT = 3 * 60e3, BESETZT = 900;
/** x, z: Mitte; an: hier geht es los */
export const ORTE = {
  basis: { n: 'Militärbasis', x: BASIS.x, z: BASIS.z, an: [-222.4, -606, Math.PI], beute: 1000000, w: { militaer: 5, panzer: 2 }, h: 2, j: 1 },
  marine: { n: 'Marinehafen', x: (MARINE.x0 + MARINE.x1) / 2, z: (MARINE.z0 + MARINE.z1) / 2, an: [-404, 440, -Math.PI / 2], beute: 1500000, w: { militaer: 4, panzer: 1 }, h: 1, j: 1, see: { schnellboot: 3, patrouille: 2 } }
};
const LEER = { leute: [], los: 0, warn: 0 };
export class Feldzug {
  /** Posten am Ort: nur Basis und Marinehafen haben eigene, die Gebiete aus krieg.js nicht */
  bau(k) { return ORTE[k].krieg ? LEER : this.W[k]; }
  constructor(W) { this.W = W; this.d = null; this.mein = {}; }
  get an() { return !!this.d && !this.d.vor; }
  get zeit() { const q = this.W.records; if (!q.feld || typeof q.feld !== 'object' || Array.isArray(q.feld)) q.feld = {}; return q.feld; }
  /** Minuten, bis der Ort wieder angegriffen werden kann */
  warte(k) { const t = (+this.zeit[k] || 0) - Date.now(); return t > 0 ? Math.min(30, Math.ceil(t / 60e3)) : 0; }
  /** haelt die eigene Armee den Ort gerade besetzt? */
  hat(k) { return (this.mein[k] || 0) > this.W.time; }
  /** wer kaempft: bei den drei Inselbewohnern die Rote Garde, ausser sie haben gerade nur die Privatarmee dabei */
  get rot() { const W = this.W; return this.d?.rot ?? (!!W.abwehr?.bewohner && (!!W.garde.an || !W.armee.an)); }
  get heer() { return this.rot ? this.W.garde : this.W.armee; }
  /** Einheiten in der Schlacht */
  get zahl() { const G = this.W.garde; return this.rot ? G.alle + G.wagen + (G.d.j + G.d.p + G.d.h + G.d.k) : this.W.armee.zahl; }
  get einheiten() { const A = this.heer, G = this.W.garde; return A.S.filter(n => n.hp > 0).length + A.V.length + (this.rot ? G.schar.L.length + G.wand.L.length : 0); }
  start(k) {
    const W = this.W, H = W.hud, P = W.player, O = ORTE[k], w = this.warte(k), nein = t => H.toast(t, 4); if (this.d) return; if (!this.zahl) return nein('Du hast noch keine Armee.'); if (w) return nein(`${O.n}: Die Stadtarmee muss sich erst neu aufstellen, noch ${w} Min.`);
    if (W.mis.cur || W.job || W.jobs?.d || W.resp || P.dead || W.raum.an || W.geleit?.d || W.wett?.an || W.fangen?.an || W.frachter.fall || W.beute.n || W.einsatz?.an) return nein('Gerade nicht, du hast noch etwas anderes zu tun.'); if (W.act.hetze) return nein('Erst musst du deine Verfolger loswerden.');
    this.d = { k, vor: 1, t: 0, rot: this.rot }; if (W.act.level) W.act.setLevel(0); const [x, z, yaw] = O.an; W.audio.radio(); if (dist2(P.x, P.z, x, z) < 90 && P.y < 30) return this.los(); W.control = false; H.fade(1, .4); W.later(.7, () => { P.leave(true); P.place(x, z, yaw); W.camYaw = yaw; W.cam3.snap(); W.control = true; H.fade(0, .7); this.los(); });
  }
  los() {
    const W = this.W, H = W.act, k = this.d.k, O = ORTE[k], rot = this.rot, a = this.heer, klein = W.q.small, n = rot ? Math.min(12, this.zahl) : this.zahl; /* gegen die Rote Garde haelt die Stadtarmee nicht lange durch */ this.d = { k, rot, t: 0, p: 0, soll: Math.round(clamp((O.soll || 22) + n * (O.krieg ? 1.1 : .8), 25, O.krieg ? 170 : 110) * (O.krieg ? W.krieg.kraft : 1) * (klein ? .7 : 1)), K: new Map(), weg: 0, gt: 0, st: 0, bt: 1.5 }; if (!a.an) a.ruf(1); H.setLevel(5); H.free = W.time + 5; const f = n > 50 ? 1.9 : n > 25 ? 1.5 : 1, w = {}; for (const q in O.w) if (O.w[q]) w[q] = Math.max(1, Math.round(O.w[q] * f * (klein ? .6 : 1)));
    H.hetze = { von: 'feld', bits: 0, w, m: klein ? 12 : 32, h: klein ? 1 : O.h, j: O.j, leute: 0, s: 1.1, bis: W.time + 1e6 }; this.bau(k).los = 1; if (k === 'basis') W.basis.warn = 9; W.audio.alert(); W.hud.banner(`${O.krieg && W.krieg.G ? 'Verteidigung' : 'Angriff'}: ${O.n}`, rot ? 'Die Rote Garde gegen die Armee der Stadt' : 'Deine Privatarmee gegen die Armee der Stadt'); if (O.krieg) W.act.density = .35; W.hud.toast(O.krieg ? 'Brecht den Widerstand, dann nimm die Mitte ein und halte sie!' : 'Besiegt Soldaten, Panzer und Flieger, bis die Stadtarmee aufgibt. Lauf nicht zu weit weg!', 6);
  }
  /** Gegner merken und Verluste zaehlen */
  zaehl() {
    const W = this.W, H = W.act, D = this.d, K = D.K, t = W.time, merk = (o, w) => { if (!o) return; const q = K.get(o); if (q) q.t = t; else if (o.hp > 0) K.set(o, { w, t }); };
    for (const u of [...H.cops, ...H.rest]) { if (u.c) merk(u.c, u.t?.panzer ? 5 : 2); for (const n of u.men) merk(n, 1); } for (const u of H.helis.L) merk(u.c, 4); for (const u of H.jaeger?.L || []) merk(u.c, 4); for (const u of W.frachter.L) merk(u.c, u.k === 'kreuzer' ? 8 : 3); for (const n of this.bau(D.k).leute) merk(n, 1);
    for (const [o, q] of K) if (o.hp <= 0) { D.p += q.w; K.delete(o); (D.tot ||= new WeakSet()).add(o); } else if (t - q.t > 1) K.delete(o);
  }
  /** die Stadtarmee schiesst auch auf die eigenen Soldaten und Fahrzeuge */
  gegen(dt) {
    const W = this.W, H = W.act, A = this.heer, S = A.S.filter(n => n.hp > 0 && n.h.show), V = A.V.filter(u => u.c.hp > 0 && !u.c.gone); if (this.rot && W.garde.schar.da) for (const u of W.garde.schar.L.slice(0, 60)) if (!(u.f > 0)) S.push({ h: u, hp: 1, schar: 1 }); /* auf die Schar wird geschossen, sie steckt es weg */ if (!S.length && !V.length) return; const mann = (n, wa) => { if (n.hp <= 0 || n.god || (n.gz = (n.gz ?? R()) - dt) > 0) return; n.gz = (this.d ? .4 : .6) + R() * .6; let b = null, bd = 48; for (const s of S) { const d = dist2(s.h.x, s.h.z, n.h.x, n.h.z); if (d < bd) { bd = d; b = s; } } if (!b || !H.los(n.h, b.h)) return; H.shoot(n.h, b.h.x + (R() - .5), b.h.y + 1.1, b.h.z + (R() - .5), { net: 1 }, ARMS[wa || 6]); if (R() < .5 && b.hp > 0 && !b.schar) { b.hp -= this.d ? 40 : 27; b.h.flinch?.(1, 0); if (b.hp <= 0) A.tot(b); } };
    for (const u of [...H.cops, ...H.rest]) { if (u.insel) continue; /* festungswache.js */ for (const n of u.men) mann(n, n.wa); if (u.t?.panzer && u.c?.hp > 0) this.wagen(u.c, V, dt, 20); } if (this.d) for (const n of this.bau(this.d.k).leute) if (n.ai === 'fight') mann(n, n.wa); for (const u of H.helis.L) this.wagen(u.c, V, dt, 7); for (const u of W.frachter.L) this.wagen(u.c, V, dt, 7);
  }
  wagen(c, V, dt, schaden) { const W = this.W; if (!(c.hp > 0) || (c.gz = (c.gz ?? 1 + R() * 2) - dt) > 0) return; c.gz = 1.4 + R() * 1.4; let b = null, bd = 95; for (const u of V) { const d = dist2(u.c.x, u.c.z, c.x, c.z); if (d < bd) { bd = d; b = u.c; } } if (!b) return; W.act.shoot({ x: c.x, y: c.y + .8, z: c.z, yaw: Math.atan2(b.x - c.x, b.z - c.z) }, b.x, b.y + 1, b.z, { net: 1, car: c }, ARMS[8]); if (R() < .6 && b !== W.player.car) b.damage(schaden, W); }
  ende(sieg, text) {
    const W = this.W, H = W.act, D = this.d, O = ORTE[D.k]; this.d = null; if (O.krieg) { W.act.density = 1; W.hud.markers = []; W.hud.timer(null); } W.hud.goal(''); W.frachter.plan = W.frachter.plan.filter(q => !q.see); W.frachter.sz = 0; for (const u of W.frachter.L) if (u.see) u.fort = 1; if (O.krieg && sieg) delete this.zeit[D.k]; else this.zeit[D.k] = Date.now() + (sieg ? PAUSE : FLUCHT); if (H.hetze?.von === 'feld') { if (sieg || W.player.dead) H.setLevel(0); else { H.hetze = null; H.setLevel(Math.min(H.level, 4)); } }
    if (!sieg) { W.audio.radio(); W.hud.toast(text, 5); if (O.krieg) W.krieg.schlacht(O.krieg, 0); W.save(0); return; }
    if (!O.krieg) this.mein[D.k] = W.time + BESETZT; const B = this.bau(D.k); B.los = 0; if (D.k === 'basis') B.warn = 0; for (const n of B.leute) { n.hm = n.hp; if (n.hp > 0) this.ueber(n); } W.cash += O.beute; W.earn?.(400); W.armee.d.e = Math.min(3, W.armee.d.e + 1); W.records.siege = (W.records.siege | 0) + 1; W.audio.coin(); W.audio.good(); W.hud.banner('Sieg!', `${O.n} gehört dir. Kriegskasse: ${euro(O.beute)}`); if (O.krieg) W.krieg.schlacht(O.krieg, 1); else W.hud.toast('Die Stadtarmee gibt auf! Eine Viertelstunde lang hält deine Armee den Ort besetzt, niemand greift dich dort an.', 7); W.save();
  }
  /** ein Posten gehoert jetzt zur eigenen Armee: schwarz gekleidet und freundlich */
  ueber(n) { n.friend = 1; n.ai = null; n.h.aim = 0; n.go = null; n.sight = 0; kleiden(n, TRUPP.sek); }
  update(dt) {
    const W = this.W, H = W.act, P = W.player; for (const k in this.mein) { const B = this.bau(k); if (this.hat(k)) { for (const n of B.leute) if (!n.friend && n.hp > 0) this.ueber(n); } else { delete this.mein[k]; for (const n of B.leute) if (n.friend && n.hp > 0) { n.friend = 0; n.h.farbe = k === 'basis' ? [0x59613d + 1, 0x4b5335 + 1] : [0x2f3f52 + 1, 0x26303d + 1]; } W.hud.toast(`Die Stadtarmee hat sich die ${ORTE[k].n} zurückgeholt.`.replace('die Marinehafen', 'den Marinehafen'), 4); } }
    const D = this.d; if (!D || D.vor) return; const O = ORTE[D.k]; if (W.title) { this.d = null; return; } if (P.dead || W.resp) return this.ende(0, 'Angriff gescheitert. In drei Minuten kannst du es wieder versuchen.'); if (W.mis.cur || !this.heer.an || H.hetze?.von !== 'feld') return this.ende(0, 'Deine Armee bricht den Angriff ab.');
    D.t += dt; this.bau(D.k).los = 1; H.lost = 0; if (H.level !== 5) { const h = H.hetze; H.setLevel(5); H.hetze = h; } if (O.see) { const F = W.frachter; F.sz = 12; if ((D.st -= dt) <= 0) { D.st = 14; for (const k in O.see) F.rufe(k, W.q.small ? 1 : O.see[k], P, 1); } }
    /* die eigene Artillerie bereitet den Angriff vor und schiesst spaeter ab und zu weiter */ if ((D.bt -= dt) <= 0) { const erst = D.t < 14; D.bt = erst ? 4 : 13; this.W.beschuss.salve(erst ? W.q.small ? 3 : 5 : 3, () => { const Z = [...D.K.keys()].map(o => o.h || o).filter(o => !o.fly && dist2(o.x, o.z, P.x, P.z) > 13), z = Z.length && R() < .6 ? Z[R() * Z.length | 0] : { x: O.x, z: O.z }, s = z.x === O.x ? 34 : 6; const x = z.x + (R() - .5) * s * 2, y = z.z + (R() - .5) * s * 1.4; return dist2(x, y, P.x, P.z) < 13 ? null : [x, y]; }, [P.x + (P.x - O.x) * 3, P.z + (P.z - O.z) * 3], { eigen: 1 }); if (D.t < 3) W.hud.toast('Deine Artillerie eröffnet das Feuer!', 3); }
    const d = dist2(P.x, P.z, O.x, O.z); D.weg = d > 330 ? D.weg + dt : 0; if (D.weg > 20) return this.ende(0, 'Du hast das Schlachtfeld verlassen. Der Angriff ist vorbei.'); this.gegen(dt); if ((D.gt -= dt) > 0) return; D.gt = .2; this.zaehl(); if (O.krieg) return this.front(D, O, d); if (D.p >= D.soll) return this.ende(1);
    W.hud.goal(`Angriff: <b>${O.n}</b>`, D.weg ? `Zurück zum Schlachtfeld! Noch ${Math.ceil(20 - D.weg)} s` : `Stadtarmee noch bei ${Math.max(1, Math.round((1 - D.p / D.soll) * 100))} % · deine Einheiten: ${this.einheiten}`);
  }
  /** Schlacht im Krieg: erst den Widerstand brechen, dann die Mitte einnehmen und halten. Laeuft fuenfmal je Sekunde */
  front(D, O, d) {
    const W = this.W, P = W.player, H = W.hud, y = M.groundH(O.x, O.z); if ((D.rt = (D.rt || 0) - .2) <= 0) { D.rt = .4; /* Rauch ueber dem Schlachtfeld */ for (let i = 0; i < 3; i++) { const w = i * 2.1 + .7, x = O.x + Math.sin(w) * (38 + i * 9), z = O.z + Math.cos(w) * (38 + i * 9), g = .1 + R() * .07; W.fx.emit(x, M.groundH(x, z) + 1, z, .8, 4 + R() * 2, .3, 4.5, 1.6, 1.5, g, g * .95, g * .9, .5); } }
    if ((D.ft = (D.ft ?? 22) - .2) <= 0) { /* auch die Stadt hat Artillerie */ D.ft = 17; H.toast('Feindliche Artillerie! In Deckung!', 2.5); W.beschuss.salve(W.q.small ? 2 : 4, () => { const a = R() * 6.28, r = 5 + R() * 22; return [P.x + Math.sin(a) * r, P.z + Math.cos(a) * r]; }, [O.x + (O.x - P.x) * 4, O.z + (O.z - P.z) * 4], { wer: 'Die Artillerie der Stadtarmee hat dich getroffen.' }); }
    const E = this.einheiten, rest = Math.max(0, Math.round((1 - D.p / D.soll) * 100)), weg = D.weg ? `Zurück zum Schlachtfeld! Noch ${Math.ceil(20 - D.weg)} s` : ''; if (D.p < D.soll) return H.goal(`Schlacht um <b>${O.n}</b>`, weg || `Widerstand noch ${Math.max(1, rest)} % · deine Einheiten: ${E}`);
    if (!D.fl) { D.fl = 1; D.halt = W.krieg.G ? 15 : 25; W.audio.good(); H.toast('Der Widerstand bricht! Nimm jetzt die Mitte ein.', 4); } const da = d < 26 && Math.abs(P.y - y) < 14; if (da) D.halt -= .2; H.markers = [{ x: O.x, z: O.z, ring: 26 }]; H.timer(Math.max(0, D.halt)); H.goal(da ? 'Halte die <b>Mitte</b>' : 'Nimm die <b>Mitte</b> ein', weg || `${O.n} · deine Einheiten: ${E}`); if (D.halt <= 0) this.ende(1);
  }
  /** Zeilen im Handy unter Privatarmee */
  zeilen(n, el, row, S) {
    n.append(el('h3', '', 'Armee der Stadt angreifen')); if (this.d) return row('Angriff abbrechen', `${ORTE[this.d.k].n} wird gerade angegriffen`, () => { if (this.an) this.ende(0, 'Du bläst den Angriff ab.'); S.close(); });
    row('Krieg um Kaldera', this.W.krieg.d.an ? `${this.W.krieg.zahl} von 8 Gebieten erobert` : 'Die ganze Stadt erobern', () => S.handy('krieg')); for (const k in ORTE) { if (ORTE[k].krieg) continue; const O = ORTE[k], w = this.warte(k); row(`${O.n} angreifen`, this.hat(k) ? 'Gehört gerade dir' : w ? `Die Stadtarmee stellt sich neu auf, noch ${w} Min.` : `Es geht sofort los. Beute: ${euro(O.beute)}`, () => { S.close(); this.start(k); }, w > 0); }
  }
}
