import * as M from './world_map.js';
import { Car } from './vehicles.js';
import { TRUPP } from './fahndung.js';
import { RouteAI } from './actors.js';
import { dist2 } from './util.js';
import { chef } from './net.js';
import { einstellen, lies, packe, pruefe, summe, vorgabe } from './aufgebot.js';
// Einsatzleitung: die Handy-App gibt den beiden Chefs zehn Minuten lang die Befehle ueber Polizei, SEK, Militaer und Bevoelkerung.
// Gehetzt wird ueber eine Nachricht; die Einheiten rechnet der Gejagte selbst, die anderen sehen sie wie jede Verfolgung.
const DAUER = 600000, R = Math.random, tmp = {};
export const M_LEUTE = 32;
const ARTEN = [[1, 'Polizei', 'polizei', 16], [2, 'SEK (SWAT)', 'sek', 14], [4, 'Militär', 'militaer', 12], [8, 'Panzer', 'panzer', 5], [16, 'Hubschrauber'], [32, 'Die ganze Bevölkerung'], [64, 'Kampfjets']];
/** Was ein Geraet gleichzeitig schafft: Wagen, Leute zu Fuss, Hubschrauber, Menschenmenge (Sparsam, Ausgewogen, Schoen). Was darueber liegt, kommt als Nachschub hinterher. */
const PLATZ = [{ w: 18, m: 16, h: 2, l: 14, j: 10 }, { w: 32, m: 34, h: 4, l: 25, j: 10 }, { w: 44, m: 54, h: 6, l: 25, j: 10 }];
const BIT = { polizei: 1, sek: 2, militaer: 4, panzer: 8, heli: 16, leute: 32, jets: 64 }, bitsVon = z => Object.keys(BIT).reduce((b, k) => z[k] ? b | BIT[k] : b, 0), dauer = z => 100 + summe(z) * 3;
/** Wagen je Art fuer dieses Geraet: im gewuenschten Verhaeltnis gekuerzt, jede bestellte Art ist mindestens einmal dabei */
export function aufgebot(z, max) { const A = ARTEN.filter(a => a[2] && z[a[2]] > 0), n = A.reduce((q, a) => q + z[a[2]], 0), f = Math.min(1, max / (n || 1)), w = {}; for (const [, , art] of A) w[art] = Math.max(1, Math.round(z[art] * f)); return w; }
export class Einsatz {
  constructor(W) { this.W = W; this.bis = 0; this.zahlen = vorgabe(); this.E = []; this.art = null; this.t = 0; this.jagd = new Map(); this.n = 0; }
  get rest() { return Math.max(0, this.bis - performance.now()); }
  /** solange die Leitung laeuft, gehorchen alle Einheiten und jagen einen nicht; Missionen bleiben wie sie sind */
  get an() { return this.rest > 0 && !this.W.mis.cur; }
  /** nur die beiden Chefs duerfen die Leitung uebernehmen, ganz ohne Code */
  get darf() { return this.W.chef; }
  nehmen() { const W = this.W; if (!this.darf) return false; this.bis = performance.now() + DAUER; this.warn = 0; if (W.act.level && !W.mis.cur && !W.act.hetze) W.act.setLevel(0); /* eine laufende Jagd eines anderen Chefs geht weiter */ W.audio.radio(); this.funk(0); W.hud.toast('Einsatzleitung übernommen. Zehn Minuten lang hören alle auf dich.', 5); return true; }
  /** Zentrale am Funkgeraet */
  funk(i) { this.W.later(.5, () => this.W.rufe?.sag('leitung' + i, null, { vor: 1 })); }
  aus() { this.bis = 0; this.weg(); this.jagd.clear(); }
  /** Befehl an die Jagd auf Mitspieler o; ohne bits: zurueckrufen */
  hetze(o, bits) { const W = this.W, H = W.hud; if (bits && !this.an) return H.toast('Die Einsatzleitung ist abgelaufen.'); if (!o.live) return H.toast(`${o.name} ist gerade nicht auf der Insel.`); if (bits && o.f & 1) return H.toast(`${o.name} spielt gerade eine Mission.`); W.net.note(`h:${o.id}:${bits}:${++this.n}:${packe(this.zahlen)}`); W.net.send(true); W.audio.radio(); if (bits) { this.funk((this.jagd.get(o.id) || 0) > performance.now() ? 3 : 1); H.toast(`Befehl raus: Alle auf ${o.name}!`, 3); } else { this.funk(4); this.jagd.delete(o.id); H.toast('Einheiten zurückgerufen.', 2.5); } }
  /** jemand hetzt die Einheiten auf mich */
  befehl(o, bits, s) {
    if (!chef(o.name)) return; const W = this.W, H = W.act, P = W.player, t = performance.now(), ant = k => W.net.note(`i:${o.id}:${k}:${++this.n}`); bits &= 127; if (!bits) { if (H.hetze?.von === o.id) { H.setLevel(0); W.hud.toast(`${o.name} ruft die Einheiten zurück.`, 4); W.audio.good(); } return; } if (t - (o.hz || -1e9) < 1500) return; o.hz = t;
    if (W.title || W.mis.cur) return ant(1); if (P.dead || W.resp || W.time < (H.ruhe || 0)) return ant(3);
    let z = lies(s); if (!summe(z)) { z = vorgabe(); for (const k in BIT) if (!(bits & BIT[k])) z[k] = 0; } bits = bitsVon(z); H.setLevel(bits & 76 || bits === 32 ? bits === 127 ? 6 : 5 : bits & 2 ? 4 : 3); const p = PLATZ[W.q.small ? 0 : W.e.qn === 'high' || W.e.qn === 'ultra' ? 2 : 1]; H.hetze = { von: o.id, bits, w: aufgebot(z, p.w), m: p.m, h: Math.min(z.heli, p.h), j: Math.min(z.jets, p.j), leute: Math.min(z.leute, p.l), s: .15, bis: W.time + dauer(z) }; H.ct = 0; W.audio.radio(); W.audio.alert(); this.funk(2); W.hud.toast(`${o.name} hetzt ${summe(z)} Einheiten auf dich${bits === 127 ? ', die ganze Insel' : ': ' + ARTEN.filter(a => a[0] & bits).map(a => a[1]).join(', ')}! Lauf!`, 6); ant(0);
  }
  antwort(o, k) { const H = this.W.hud; if (k === 0) { this.jagd.set(o.id, performance.now() + dauer(this.zahlen) * 1000); H.toast(`Die Jagd auf ${o.name} läuft.`, 3); } else H.toast([, `${o.name} spielt gerade eine Mission.`, `${o.name} hat selbst die Einsatzleitung.`, `${o.name} ist gerade erst wieder auf den Beinen. Gleich nochmal versuchen.`][k] || '', 4); }
  /** das volle Aufgebot fuer sechs Sterne: dieselben 50 Einheiten wie bei einer Jagd der Einsatzleitung */
  get sechs() { const W = this.W, i = W.q.small ? 0 : W.e.qn === 'high' || W.e.qn === 'ultra' ? 2 : 1; if (this.s6?.i !== i) { const z = vorgabe(), p = PLATZ[i]; this.s6 = { i, w: aufgebot({ ...z, panzer: 2, militaer: z.militaer + 4 }, p.w), m: p.m, h: Math.min(z.heli, p.h), j: i ? 7 : 5, leute: i ? 18 : 14, s: .3 }; } return this.s6; }
  // ---- Begleitschutz
  weg() { for (const c of this.E) { c.esk = 0; c.siren = 0; if (c !== this.W.player.car && !c.gone) { c.mode = 'loose'; c.lt = -99; c.thr = 0; c.brk = 1; } } this.E = []; this.art = null; }
  zahl(art) { return art === 'panzer' ? 6 : this.W.q.small ? 7 : 10; }
  ruf(art) { this.weg(); this.art = art; this.t = 0; this.W.audio.radio(); this.funk(5); this.W.hud.toast('Begleitschutz ist unterwegs zu dir.', 3); }
  update(dt) {
    const W = this.W, P = W.player; if (!this.bis) return; const r = this.rest; if (!r) { this.aus(); W.audio.alert(); return W.hud.toast('Die Einsatzleitung ist abgelaufen.', 4); } if (r < 60000 && !this.warn) { this.warn = 1; this.funk(6); W.hud.toast('Noch eine Minute Einsatzleitung.', 3); }
    if (W.mis.cur) { if (this.art) this.weg(); return; } if (!this.art) return; this.t -= dt; const T = TRUPP[this.art];
    if (this.t <= 0 && this.E.length < this.zahl(this.art) && !P.boat && !P.car?.fly) { this.t = .5; for (let k = 0; k < 40; k++) { const l = M.lanes[R() * M.lanes.length | 0]; M.laneAt(l, R() * l.len, tmp); const d = dist2(tmp.x, tmp.z, P.x, P.z); if (d < 45 || d > 170 || !W.act.hidden(tmp.x, tmp.z, 60) || W.cars.list.some(c => dist2(c.x, c.z, tmp.x, tmp.z) < 9)) continue; const c = W.cars.add(new Car(T.kind(), tmp.x, tmp.z, tmp.yaw, T.lack ? [...T.lack] : null)); c.mode = 'ai'; c.esk = c.dienst = 1; c.siren = T.siren; c.lights = 1; c.wege = new RouteAI(); this.E.push(c); break; } }
    this.E = this.E.filter(c => { if (c.gone) return false; if (c === P.car) { c.esk = 0; return false; } const d = dist2(c.x, c.z, P.x, P.z); if (c.hp <= 0 || c.sunk) { c.esk = 0; c.mode = 'loose'; c.lt = 0; return false; } if (d > 300) { W.cars.remove(c); return false; } return true; });
    this.E.forEach((c, i) => { const d = dist2(c.x, c.z, P.x, P.z), halt = 13 + (i > 3 ? 3 + (i - 3) * .6 : i) * 8, v = P.car ? P.car.v : 0; if (d < halt && v < 6 || d < 9) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; } else c.wege.step(c, P.x, P.z, Math.min(T.panzer ? 17 : 46, v + 3 + (d - halt) * .7), dt, 28); });
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, uhr = () => { const s = Math.ceil(this.rest / 1000); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, neu = () => S.handy('leit');
    if (!this.darf) return; if (!this.rest) { n.append(el('p', 'text', 'Zehn Minuten lang hören Polizei, SEK, Militär und alle Leute auf dich. Deine Sterne sind dann weg.')); row('Einsatzleitung übernehmen', 'Sofort, ohne Code', () => { if (this.nehmen()) neu(); }); return; }
    const z = el('p', 'text lz', ''), tick = () => { if (!this.rest) return neu(); z.textContent = `Noch ${uhr()} Minuten hören alle auf dich.`; }; tick(); S.iv = setInterval(tick, 1000); n.append(z); if (W.mis.cur) return void n.append(el('p', 'text', 'Während einer Mission ruht die Einsatzleitung.'));
    n.append(el('h3', '', 'Wer soll jagen, und wie viele?')); einstellen(n, el, this.zahlen, () => W.audio.click()); const los = () => bitsVon(pruefe(this.zahlen)) || void W.hud.toast('Stell zuerst ein, wer jagen soll.', 3);
    n.append(el('h3', '', 'Auf wen?')); const O = W.net.others; if (!O.length) n.append(el('p', 'text', 'Gerade ist kein anderer Spieler online.')); { const F = O.filter(o => o.live && !(o.f & 1)); if (F.length > 1) row('Auf alle hetzen', `${F.length} Spieler gleichzeitig`, () => { const b = los(); if (!b) return; for (const o of F) this.hetze(o, b); S.close(); }); } for (const o of O) { const l = (this.jagd.get(o.id) || 0) > performance.now() && !(o.f & 16); row(l ? `${o.name}: Verstärkung` : `Auf ${o.name} hetzen`, o.f & 1 ? 'spielt gerade eine Mission' : l ? 'wird gerade gejagt' : o.d !== undefined ? `${Math.round(o.d)} m entfernt` : '', () => { const b = los(); if (!b) return; this.hetze(o, b); S.close(); }, !!(o.f & 1)); if (l) row('Zurückrufen', o.name, () => { this.hetze(o, 0); neu(); }); }
    n.append(el('h3', '', 'Begleitschutz für dich')); for (const [, t, a] of ARTEN) if (a) row(t, this.art === a ? 'begleitet dich, wegschicken' : 'zu dir rufen', () => { if (this.art === a) { this.weg(); neu(); } else { this.ruf(a); S.close(); } }); row('Einsatzleitung abgeben', '', () => { this.aus(); S.close(); });
  }
}
