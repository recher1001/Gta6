import * as M from './world_map.js';
import { Car } from './vehicles.js';
import { TRUPP } from './fahndung.js';
import { RouteAI } from './actors.js';
import { dist2 } from './util.js';
import { chef } from './net.js';
// Einsatzleitung: die Handy-App gibt den beiden Chefs zehn Minuten lang die Befehle ueber Polizei, SEK, Militaer und Bevoelkerung.
// Gehetzt wird ueber eine Nachricht; die Einheiten rechnet der Gejagte selbst, die anderen sehen sie wie jede Verfolgung.
const DAUER = 600000, R = Math.random, tmp = {};
export const M_LEUTE = 32;
const ARTEN = [[1, 'Polizei', 'polizei', 16], [2, 'SEK (SWAT)', 'sek', 14], [4, 'Militär', 'militaer', 12], [8, 'Panzer', 'panzer', 5], [16, 'Hubschrauber und Jets'], [32, 'Die ganze Bevölkerung']];
/** Groesse der Jagd: Name, Wagen je Grafikstufe (Sparsam, Ausgewogen, Schoen), Leute zu Fuss je Stufe, Dauer in Sekunden, Hubschrauber, Jets, Sekunden bis zum naechsten Wagen, Begleitwagen */
export const JAGD = [{ n: 'Klein', w: [6, 10, 10], m: [12, 20, 24], t: 120, h: 2, j: 2, s: .8, b: 3 }, { n: 'Groß', w: [10, 16, 18], m: [14, 26, 32], t: 180, h: 3, j: 2, s: .45, b: 6 }, { n: 'Riesig', w: [14, 24, 30], m: [16, 32, 42], t: 240, h: 4, j: 3, s: .25, b: 10 }];
/** Wagen je Art: reihum verteilt, bis die Groesse voll ist */
export function aufgebot(bits, max) { const A = ARTEN.filter(a => a[2] && bits & a[0]), w = {}; let n = 0; for (let k = 0; k < 16; k++) for (const [, , art, m] of A) if (n < max && (w[art] || 0) < m) { w[art] = (w[art] || 0) + 1; n++; } return w; }
export class Einsatz {
  constructor(W) { this.W = W; this.bis = 0; this.bits = 63; this.g = 2; this.E = []; this.art = null; this.t = 0; this.jagd = new Map(); this.n = 0; }
  get rest() { return Math.max(0, this.bis - performance.now()); }
  /** solange die Leitung laeuft, gehorchen alle Einheiten und jagen einen nicht; Missionen bleiben wie sie sind */
  get an() { return this.rest > 0 && !this.W.mis.cur; }
  /** nur die beiden Chefs duerfen die Leitung uebernehmen, ganz ohne Code */
  get darf() { const W = this.W; return chef(W.net?.nick || W.nick); }
  nehmen() { const W = this.W; if (!this.darf) return false; this.bis = performance.now() + DAUER; this.warn = 0; if (W.act.level && !W.mis.cur) W.act.setLevel(0); W.audio.radio(); this.funk(0); W.hud.toast('Einsatzleitung übernommen. Zehn Minuten lang hören alle auf dich.', 5); return true; }
  /** Zentrale am Funkgeraet */
  funk(i) { this.W.later(.5, () => this.W.rufe?.sag('leitung' + i, null, { vor: 1 })); }
  aus() { this.bis = 0; this.weg(); this.jagd.clear(); }
  /** Befehl an die Jagd auf Mitspieler o; ohne bits: zurueckrufen */
  hetze(o, bits) { const W = this.W, H = W.hud; if (!this.an) return H.toast('Die Einsatzleitung ist abgelaufen.'); if (!o.live) return H.toast(`${o.name} ist gerade nicht auf der Insel.`); if (bits && o.f & 1) return H.toast(`${o.name} spielt gerade eine Mission.`); W.net.note(`h:${o.id}:${bits}:${++this.n}:${this.g}`); W.net.send(true); W.audio.radio(); if (bits) { this.funk((this.jagd.get(o.id) || 0) > performance.now() ? 3 : 1); H.toast(`Befehl raus: Alle auf ${o.name}!`, 3); } else { this.funk(4); this.jagd.delete(o.id); H.toast('Einheiten zurückgerufen.', 2.5); } }
  /** jemand hetzt die Einheiten auf mich */
  befehl(o, bits, g = 0) {
    if (!chef(o.name)) return; const W = this.W, H = W.act, P = W.player, t = performance.now(), ant = k => W.net.note(`i:${o.id}:${k}:${++this.n}`); bits &= 63; g = Math.max(0, Math.min(2, g | 0)); if (!bits) { if (H.hetze?.von === o.id) { H.setLevel(0); W.hud.toast(`${o.name} ruft die Einheiten zurück.`, 4); W.audio.good(); } return; } if (t - (o.hz || -1e9) < 1500) return; o.hz = t;
    if (W.title || W.mis.cur) return ant(1); if (this.an) return ant(2); if (P.dead || W.resp || W.time < (H.ruhe || 0)) return ant(3);
    H.setLevel(bits & 12 || bits === 32 ? bits === 63 ? 6 : 5 : bits & 2 ? 4 : 3); const J = JAGD[g], s = W.q.small ? 0 : W.e.qn === 'high' ? 2 : 1; H.hetze = { von: o.id, bits, g, w: aufgebot(bits, J.w[s]), m: J.m[s], h: J.h, j: J.j, s: J.s, bis: W.time + J.t }; H.ct = 0; W.audio.radio(); W.audio.alert(); this.funk(2); W.hud.toast(`${o.name} hetzt ${bits === 63 ? 'die ganze Insel' + (g > 1 ? ' mit allem, was sie hat,' : '') : ARTEN.filter(a => a[0] & bits).map(a => a[1]).join(', ')} auf dich! Lauf!`, 6); ant(0);
  }
  antwort(o, k) { const H = this.W.hud; if (k === 0) { this.jagd.set(o.id, performance.now() + JAGD[this.g].t * 1000); H.toast(`Die Jagd auf ${o.name} läuft.`, 3); } else H.toast([, `${o.name} spielt gerade eine Mission.`, `${o.name} hat selbst die Einsatzleitung.`, `${o.name} ist gerade erst wieder auf den Beinen. Gleich nochmal versuchen.`][k] || '', 4); }
  // ---- Begleitschutz
  weg() { for (const c of this.E) { c.esk = 0; c.siren = 0; if (c !== this.W.player.car && !c.gone) { c.mode = 'loose'; c.lt = -99; c.thr = 0; c.brk = 1; } } this.E = []; this.art = null; }
  zahl(art) { const b = JAGD[this.g].b; return Math.ceil(art === 'panzer' ? b * .6 : this.W.q.small ? b * .7 : b); }
  ruf(art) { this.weg(); this.art = art; this.t = 0; this.W.audio.radio(); this.funk(5); this.W.hud.toast('Begleitschutz ist unterwegs zu dir.', 3); }
  update(dt) {
    const W = this.W, P = W.player; if (!this.bis) return; const r = this.rest; if (!r) { this.aus(); W.audio.alert(); return W.hud.toast('Die Einsatzleitung ist abgelaufen.', 4); } if (r < 60000 && !this.warn) { this.warn = 1; this.funk(6); W.hud.toast('Noch eine Minute Einsatzleitung.', 3); }
    if (W.mis.cur) { if (this.art) this.weg(); return; } if (!this.art) return; this.t -= dt; const T = TRUPP[this.art];
    if (this.t <= 0 && this.E.length < this.zahl(this.art) && !P.boat && !P.car?.fly) { this.t = this.g ? .5 : 1; for (let k = 0; k < 40; k++) { const l = M.lanes[R() * M.lanes.length | 0]; M.laneAt(l, R() * l.len, tmp); const d = dist2(tmp.x, tmp.z, P.x, P.z); if (d < 45 || d > 170 || !W.act.hidden(tmp.x, tmp.z, 60) || W.cars.list.some(c => dist2(c.x, c.z, tmp.x, tmp.z) < 9)) continue; const c = W.cars.add(new Car(T.kind(), tmp.x, tmp.z, tmp.yaw, T.lack ? [...T.lack] : null)); c.mode = 'ai'; c.esk = c.dienst = 1; c.siren = T.siren; c.lights = 1; c.wege = new RouteAI(); this.E.push(c); break; } }
    this.E = this.E.filter(c => { if (c.gone) return false; if (c === P.car) { c.esk = 0; return false; } const d = dist2(c.x, c.z, P.x, P.z); if (c.hp <= 0 || c.sunk) { c.esk = 0; c.mode = 'loose'; c.lt = 0; return false; } if (d > 300) { W.cars.remove(c); return false; } return true; });
    this.E.forEach((c, i) => { const d = dist2(c.x, c.z, P.x, P.z), halt = 13 + (i > 3 ? 3 + (i - 3) * .6 : i) * 8, v = P.car ? P.car.v : 0; if (d < halt && v < 6 || d < 9) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; } else c.wege.step(c, P.x, P.z, Math.min(T.panzer ? 17 : 46, v + 3 + (d - halt) * .7), dt, 28); });
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, uhr = () => { const s = Math.ceil(this.rest / 1000); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, neu = () => S.handy('leit');
    if (!this.darf) return; if (!this.rest) { n.append(el('p', 'text', 'Zehn Minuten lang hören Polizei, SEK, Militär und alle Leute auf dich. Deine Sterne sind dann weg.')); row('Einsatzleitung übernehmen', 'Sofort, ohne Code', () => { if (this.nehmen()) neu(); }); return; }
    const z = el('p', 'text lz', ''), tick = () => { if (!this.rest) return neu(); z.textContent = `Noch ${uhr()} Minuten hören alle auf dich.`; }; tick(); S.iv = setInterval(tick, 1000); n.append(z); if (W.mis.cur) return void n.append(el('p', 'text', 'Während einer Mission ruht die Einsatzleitung.'));
    n.append(el('h3', '', 'Wer soll jagen?')); for (const [b, t] of ARTEN) { const r = row(t, '', () => { this.bits ^= b; r.setAttribute('aria-pressed', !!(this.bits & b)); }); r.classList.add('wahlz'); r.setAttribute('aria-pressed', !!(this.bits & b)); }
    n.append(el('h3', '', 'Wie viele?')); { const d = el('div', 'stufen'); JAGD.forEach((J, i) => { const b = el('button', i === this.g ? 'an' : ''); b.type = 'button'; b.setAttribute('aria-pressed', i === this.g); b.append(el('b', '', J.n), el('small', '', `bis ${J.w[2]} Wagen`)); b.onclick = () => { this.g = i; W.audio.click(); [...d.children].forEach((q, k) => { q.classList.toggle('an', k === i); q.setAttribute('aria-pressed', k === i); }); }; d.append(b); }); n.append(d); }
    n.append(el('h3', '', 'Auf wen?')); const O = W.net.others; if (!O.length) n.append(el('p', 'text', 'Gerade ist kein anderer Spieler online.')); { const F = O.filter(o => o.live && !(o.f & 1)); if (F.length > 1) row('Auf alle hetzen', `${F.length} Spieler gleichzeitig`, () => { if (!this.bits) return W.hud.toast('Wähl zuerst aus, wer jagen soll.', 3); for (const o of F) this.hetze(o, this.bits); S.close(); }); } for (const o of O) { const l = (this.jagd.get(o.id) || 0) > performance.now() && !(o.f & 16); row(l ? `${o.name}: Verstärkung` : `Auf ${o.name} hetzen`, o.f & 1 ? 'spielt gerade eine Mission' : l ? 'wird gerade gejagt' : o.d !== undefined ? `${Math.round(o.d)} m entfernt` : '', () => { if (!this.bits) return W.hud.toast('Wähl zuerst aus, wer jagen soll.', 3); this.hetze(o, this.bits); S.close(); }, !!(o.f & 1)); if (l) row('Zurückrufen', o.name, () => { this.hetze(o, 0); neu(); }); }
    n.append(el('h3', '', 'Begleitschutz für dich')); for (const [, t, a] of ARTEN) if (a) row(t, this.art === a ? 'begleitet dich, wegschicken' : 'zu dir rufen', () => { if (this.art === a) { this.weg(); neu(); } else { this.ruf(a); S.close(); } }); row('Einsatzleitung abgeben', '', () => { this.aus(); S.close(); });
  }
}
