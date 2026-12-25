import * as M from './world_map.js';
import { Car } from './vehicles.js';
import { TRUPP } from './fahndung.js';
import { RouteAI } from './actors.js';
import { dist2 } from './util.js';
// Einsatzleitung: der Handy-Code gibt zehn Minuten lang die Befehle ueber Polizei, SEK, Militaer und Bevoelkerung.
// Gehetzt wird ueber eine Nachricht; die Einheiten rechnet der Gejagte selbst, die anderen sehen sie wie jede Verfolgung.
const CODE = 'claude.ok', DAUER = 600000, JAGD = 120, R = Math.random, tmp = {};
export const M_LEUTE = 32;
const ARTEN = [[1, 'Polizei', 'polizei', 6], [2, 'SEK (SWAT)', 'sek', 6], [4, 'Militär', 'militaer', 5], [8, 'Panzer', 'panzer', 3], [16, 'Hubschrauber und Jets'], [32, 'Die ganze Bevölkerung']];
/** Wagen je Art: eine Art allein kommt in Massen, alle zusammen hoechstens zehn, auf schwachen Geraeten sieben */
export function aufgebot(bits, klein) { const A = ARTEN.filter(a => a[2] && bits & a[0]), w = {}, max = klein ? 7 : 10; let n = 0; for (let k = 0; k < 6; k++) for (const [, , art, m] of A) if (n < max && (w[art] || 0) < m) { w[art] = (w[art] || 0) + 1; n++; } return w; }
export class Einsatz {
  constructor(W) { this.W = W; this.bis = 0; this.bits = 63; this.E = []; this.art = null; this.t = 0; this.jagd = new Map(); this.n = 0; }
  get rest() { return Math.max(0, this.bis - performance.now()); }
  /** solange die Leitung laeuft, gehorchen alle Einheiten und jagen einen nicht; Missionen bleiben wie sie sind */
  get an() { return this.rest > 0 && !this.W.mis.cur; }
  code(s) { const W = this.W; if (String(s).trim().toLowerCase() !== CODE) { W.audio.alert(); W.hud.toast('Dieser Code stimmt nicht.', 2.5); return false; } this.bis = performance.now() + DAUER; this.warn = 0; if (W.act.level && !W.mis.cur) W.act.setLevel(0); W.audio.radio(); W.hud.toast('Einsatzleitung übernommen. Zehn Minuten lang hören alle auf dich.', 5); return true; }
  aus() { this.bis = 0; this.weg(); this.jagd.clear(); }
  /** Befehl an die Jagd auf Mitspieler o; ohne bits: zurueckrufen */
  hetze(o, bits) { const W = this.W, H = W.hud; if (!this.an) return H.toast('Die Einsatzleitung ist abgelaufen.'); if (!o.live) return H.toast(`${o.name} ist gerade nicht auf der Insel.`); if (bits && o.f & 1) return H.toast(`${o.name} spielt gerade eine Mission.`); W.net.note(`h:${o.id}:${bits}:${++this.n}`); W.net.send(true); W.audio.radio(); if (bits) H.toast(`Befehl raus: Alle auf ${o.name}!`, 3); else { this.jagd.delete(o.id); H.toast('Einheiten zurückgerufen.', 2.5); } }
  /** jemand hetzt die Einheiten auf mich */
  befehl(o, bits) {
    const W = this.W, H = W.act, P = W.player, t = performance.now(), ant = k => W.net.note(`i:${o.id}:${k}:${++this.n}`); bits &= 63; if (!bits) { if (H.hetze?.von === o.id) { H.setLevel(0); W.hud.toast(`${o.name} ruft die Einheiten zurück.`, 4); W.audio.good(); } return; } if (t - (o.hz || -1e9) < 1500) return; o.hz = t;
    if (W.title || W.mis.cur) return ant(1); if (this.an) return ant(2); if (P.dead || W.resp || W.time < (H.ruhe || 0)) return ant(3);
    H.setLevel(bits & 12 || bits === 32 ? bits === 63 ? 6 : 5 : bits & 2 ? 4 : 3); H.hetze = { von: o.id, bits, w: aufgebot(bits, W.q.small), bis: W.time + JAGD }; H.ct = 0; W.audio.radio(); W.audio.alert(); W.hud.toast(`${o.name} hetzt ${bits === 63 ? 'die ganze Insel' : ARTEN.filter(a => a[0] & bits).map(a => a[1]).join(', ')} auf dich! Lauf!`, 6); ant(0);
  }
  antwort(o, k) { const H = this.W.hud; if (k === 0) { this.jagd.set(o.id, performance.now() + JAGD * 1000); H.toast(`Die Jagd auf ${o.name} läuft.`, 3); } else H.toast([, `${o.name} spielt gerade eine Mission.`, `${o.name} hat selbst die Einsatzleitung.`, `${o.name} ist gerade erst wieder auf den Beinen. Gleich nochmal versuchen.`][k] || '', 4); }
  // ---- Begleitschutz
  weg() { for (const c of this.E) { c.esk = 0; c.siren = 0; if (c !== this.W.player.car && !c.gone) { c.mode = 'loose'; c.lt = -99; c.thr = 0; c.brk = 1; } } this.E = []; this.art = null; }
  ruf(art) { this.weg(); this.art = art; this.t = 0; this.W.audio.radio(); this.W.hud.toast('Begleitschutz ist unterwegs zu dir.', 3); }
  update(dt) {
    const W = this.W, P = W.player; if (!this.bis) return; const r = this.rest; if (!r) { this.aus(); W.audio.alert(); return W.hud.toast('Die Einsatzleitung ist abgelaufen.', 4); } if (r < 60000 && !this.warn) { this.warn = 1; W.hud.toast('Noch eine Minute Einsatzleitung.', 3); }
    if (W.mis.cur) { if (this.art) this.weg(); return; } if (!this.art) return; this.t -= dt; const T = TRUPP[this.art];
    if (this.t <= 0 && this.E.length < (this.art === 'panzer' ? 2 : 3) && !P.boat && !P.car?.fly) { this.t = 1; for (let k = 0; k < 40; k++) { const l = M.lanes[R() * M.lanes.length | 0]; M.laneAt(l, R() * l.len, tmp); const d = dist2(tmp.x, tmp.z, P.x, P.z); if (d < 45 || d > 170 || !W.act.hidden(tmp.x, tmp.z, 60) || W.cars.list.some(c => dist2(c.x, c.z, tmp.x, tmp.z) < 9)) continue; const c = W.cars.add(new Car(T.kind(), tmp.x, tmp.z, tmp.yaw, T.lack ? [...T.lack] : null)); c.mode = 'ai'; c.esk = c.dienst = 1; c.siren = T.siren; c.lights = 1; c.wege = new RouteAI(); this.E.push(c); break; } }
    this.E = this.E.filter(c => { if (c.gone) return false; if (c === P.car) { c.esk = 0; return false; } const d = dist2(c.x, c.z, P.x, P.z); if (c.hp <= 0 || c.sunk) { c.esk = 0; c.mode = 'loose'; c.lt = 0; return false; } if (d > 300) { W.cars.remove(c); return false; } return true; });
    this.E.forEach((c, i) => { const d = dist2(c.x, c.z, P.x, P.z), halt = 13 + i * 8, v = P.car ? P.car.v : 0; if (d < halt && v < 6 || d < 9) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; } else c.wege.step(c, P.x, P.z, Math.min(T.panzer ? 17 : 46, v + 3 + (d - halt) * .7), dt, 28); });
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, uhr = () => { const s = Math.ceil(this.rest / 1000); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, neu = () => S.handy('leit');
    if (!this.rest) { const f = el('form', 'codef'), i = el('input'), b = el('button', 'knopf', 'Eingeben'); i.type = 'text'; i.maxLength = 24; i.autocomplete = 'off'; i.autocapitalize = 'none'; i.spellcheck = false; i.placeholder = 'Code'; i.setAttribute('aria-label', 'Code'); b.type = 'submit'; f.append(i, b); f.onsubmit = e => { e.preventDefault(); i.blur(); if (this.code(i.value)) neu(); else i.value = ''; }; n.append(el('p', 'text', 'Gib hier einen geheimen Code ein.'), f); if (matchMedia('(hover:hover)').matches) i.focus(); return; }
    const z = el('p', 'text lz', ''), tick = () => { if (!this.rest) return neu(); z.textContent = `Noch ${uhr()} Minuten hören alle auf dich.`; }; tick(); S.iv = setInterval(tick, 1000); n.append(z); if (W.mis.cur) return void n.append(el('p', 'text', 'Während einer Mission ruht die Einsatzleitung.'));
    n.append(el('h3', '', 'Wer soll jagen?')); for (const [b, t] of ARTEN) { const r = row(t, '', () => { this.bits ^= b; r.setAttribute('aria-pressed', !!(this.bits & b)); }); r.classList.add('wahlz'); r.setAttribute('aria-pressed', !!(this.bits & b)); }
    n.append(el('h3', '', 'Auf wen?')); const O = W.net.others; if (!O.length) n.append(el('p', 'text', 'Gerade ist kein anderer Spieler online.')); for (const o of O) { const l = (this.jagd.get(o.id) || 0) > performance.now() && !(o.f & 16); row(l ? `${o.name}: Verstärkung` : `Auf ${o.name} hetzen`, o.f & 1 ? 'spielt gerade eine Mission' : l ? 'wird gerade gejagt' : o.d !== undefined ? `${Math.round(o.d)} m entfernt` : '', () => { if (!this.bits) return W.hud.toast('Wähl zuerst aus, wer jagen soll.', 3); this.hetze(o, this.bits); S.close(); }, !!(o.f & 1)); if (l) row('Zurückrufen', o.name, () => { this.hetze(o, 0); neu(); }); }
    n.append(el('h3', '', 'Begleitschutz für dich')); for (const [, t, a] of ARTEN) if (a) row(t, this.art === a ? 'begleitet dich, wegschicken' : 'zu dir rufen', () => { if (this.art === a) { this.weg(); neu(); } else { this.ruf(a); S.close(); } }); row('Einsatzleitung abgeben', '', () => { this.aus(); S.close(); });
  }
}
