// Grundbuch: jedes Haus gehoert nur einem Spieler. Ohne Server: jeder traegt seine Eintraege im Spielstand mit sich und erzaehlt sie reihum den anderen, so wissen es auch Leute, die den Besitzer nie treffen.
// Eintrag [v, wer, Name, seit]: hoehere Nummer v gilt; bei gleicher Nummer der fruehere Kauf. Verkaufen schreibt einen leeren Eintrag mit v + 1.
import { HAEUSER } from './laden.js';
import { konto } from './konto.js';
import { cleanName } from './net.js';
import { FIRMEN, fid } from './firmen.js';
const FEST = HAEUSER.filter(h => h.fest), IDS = [...HAEUSER.filter(h => !h.fest).map(h => h.id), ...FIRMEN.map(f => 'f_' + f.id)] /* Firmen stehen mit f_ im selben Buch */, euro = v => Math.round(v).toLocaleString('de-DE') + ' €', jetzt = () => Math.floor(Date.now() / 1000);
/** gilt a mehr als b? */
export const vor = (a, b) => !b || a[0] !== b[0] ? !b || a[0] > b[0] : a[3] !== b[3] ? a[3] < b[3] : a[1] < b[1];
export class Besitz {
  constructor(W) { this.W = W; this.t = 2; this.nr = 0; this.st = 0; this.verlor = []; }
  get buch() { const R = this.W.records; if (!R.grund || typeof R.grund !== 'object' || Array.isArray(R.grund)) R.grund = {}; return R.grund; }
  /** Kennung: das Konto; ohne Konto eine Nummer, die im Spielstand bleibt */
  get ich() { return konto.id || (this.W.records.gast ||= '~' + Math.random().toString(36).slice(2, 10)); }
  /** wem gehoert das Haus, wenn nicht mir? */
  anderer(id) { const f = FEST.find(h => h.id === id); if (f) return konto.id === f.fest ? '' : f.fest; const e = this.buch[id]; return e && e[1] && e[1] !== this.ich && e[1] !== this.W.records.gast ? e[2] || 'einem anderen Spieler' : ''; }
  /** die Villen auf Isla Fortaleza gehoeren festen Konten */
  festes() { const W = this.W; for (const h of FEST) if (konto.id === h.fest) { if (!W.haus.has(h.id)) { W.haus.add(h.id); W.home ||= h.id; } } else if (W.haus.delete(h.id) && W.home === h.id) W.home = [...W.haus][0] || null; }
  /** wem Isla Perla gehoerte, der bekommt den vollen Preis zurueck */
  perla() { const W = this.W, p = W.records.perla; if (!(p > 0)) return; delete W.records.perla; const t = W.haus.size ? 0 : W.safe || 0; W.safe -= t; W.cash += p + t; this.weg_ = [p, t]; W.save(0); }
  /** eigene Haeuser eintragen, verkaufte austragen */
  abgleich() {
    const W = this.W, B = this.buch, ich = this.ich, neu = [];
    for (const id of IDS) { const e = B[id], fi = fid(id), hab = fi ? W.firmen.hat(fi) : W.haus.has(id); if (hab && (!e || !e[1] || e[1] === W.records.gast && e[1] !== ich)) { B[id] = [(e?.[0] || 0) + 1, ich, konto.name || W.nick || '', jetzt()]; neu.push(id); } else if (!hab && e && e[1] && (e[1] === ich || e[1] === W.records.gast)) { /* auch, was man vor dem Anmelden als Gast gekauft hatte */ B[id] = [e[0] + 1, '', '', jetzt()]; neu.push(id); } else if (hab && e[1] !== ich) { if (fi) { const p = W.firmen.verlieren(fi); W.cash += p; this.verlor.push([{ n: FIRMEN.find(f => f.id === fi).n, p, fi }, e[2], 0]); neu.push(id); continue; } W.haus.delete(id); if (W.home === id) W.home = [...W.haus][0] || null; const h = HAEUSER.find(q => q.id === id), t = W.haus.size ? 0 : W.safe || 0; W.safe -= t; W.cash += h.p + t; this.verlor.push([h, e[2], t]); neu.push(id); } }
    if (neu.length) { this.eil = neu; W.save(0); }
  }
  /** gleich nach Kauf oder Verkauf eintragen und sofort weitersagen, auch wenn man danach das Spiel verlaesst */
  sofort() { this.abgleich(); this.st = 0; }
  /** ein Eintrag je Nachricht, reihum; frische zuerst */
  pack() { const B = this.buch, n = performance.now(); if (n - this.st > 700) { this.st = n; const L = Object.keys(B).filter(k => IDS.includes(k)); this.k = this.eil?.length ? this.eil.shift() : L.length ? L[this.nr++ % L.length] : ''; } const e = B[this.k]; return e ? [this.k, ...e] : null; }
  lesen(a) {
    if (!Array.isArray(a) || !IDS.includes(a[0])) return; const v = a[1] | 0, w = typeof a[2] === 'string' ? a[2].slice(0, 30) : '', t = Math.floor(+a[4]) || 0; if (v < 1 || v > 1e5 || t < 1.7e9 || t > jetzt() + 900) return; const e = [v, w, w ? cleanName(a[3]) : '', t], B = this.buch;
    if (!vor(e, B[a[0]])) return; B[a[0]] = e; this.t = Math.min(this.t, .1);
  }
  update(dt) {
    const W = this.W; if (W.title) { this.t = 2; return; } if ((this.t -= dt) > 0) return; this.t = 1; if (W.raum.an || W.mis.cur || W.laden.on) return; this.festes(); this.perla(); this.abgleich();
    if (this.weg_ && W.control && !W.paused && !W.hud.pages.now && !W.act.level && !W.resp) { const [p, t] = this.weg_; this.weg_ = null; return W.hud.dialog('Isla Perla gibt es nicht mehr', `Weit draußen im Nordosten liegt dafür die Festungsinsel Isla Fortaleza. Du bekommst den vollen Kaufpreis von ${euro(p)} zurück${t ? ` und die ${euro(t)} aus dem Tresor` : ''}.`, [['Verstanden', 'Such dir ein neues Haus aus']]); }
    if (this.verlor.length && W.control && !W.paused && !W.hud.pages.now && !W.act.level && !W.resp && !(W.player.car?.speed > 2)) { const [h, n, t] = this.verlor.shift(); W.hud.dialog(h.fi ? 'Die Firma ist schon vergeben' : 'Das Haus ist schon vergeben', `„${h.n}“ gehört ${n || 'einem anderen Spieler'}, denn ${h.fi ? 'jede Firma' : 'jedes Haus'} kann nur einer besitzen. Du bekommst ${h.fi ? 'alles, was du bezahlt hast, zurück:' : 'den vollen Kaufpreis von'} ${euro(h.p)}${h.fi ? '' : ' zurück'}${t ? ` und die ${euro(t)} aus dem Tresor` : ''}.`, [['Verstanden', h.fi ? 'Such dir einfach eine andere aus' : 'Such dir einfach ein anderes aus']]); }
  }
}
