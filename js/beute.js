// Beute aus dem Bankraub: Man traegt sie bei sich und hat sie erst sicher, wenn man alle sechs Sterne abgehaengt hat. Wer erwischt wird, verliert alles.
import { kometVoll } from './util.js';
const euro = n => n.toLocaleString('de-DE') + ' €';
export class Beute {
  constructor(W) { this.W = W; this.bis = 0; this.t = 0; this.ziel = 0; }
  get n() { return this.W.records.raub || 0; }
  /** im Komet: keine Wartezeit, und bei Tempo macht ihn sein Tarnfeld fuer die Inselwacht unsichtbar */
  get komet() { const c = this.W.player.car; return kometVoll(c); }
  get tarn() { return !!this.n && this.komet && this.W.player.car.v > 12; }
  dazu(n) { this.W.records.raub = this.n + n; }
  /** die Banken haben keine Wartezeit mehr; auf() raeumt alte Sperren aus dem Spielstand */
  get pause() { return 0; }
  auf() { delete this.W.records.bank; }
  /** aus der Bank hinaus: sechs Sterne, und vier Minuten lang suchen alle; im Versteck (versteck.js) laeuft die Zeit viel schneller */
  los() { if (!this.n) return; this.bis = this.W.time + 240; this.W.act.crime(6, 6); }
  /** entkommen */
  frei() { const W = this.W, n = this.n; if (!n) return; delete W.records.raub; W.records.fluchten = (W.records.fluchten | 0) + 1; /* zaehlt fuer den Komet im Autohaus */ W.cash += n; W.audio.coin(); W.audio.good(); W.hud.banner('Entkommen!', `${euro(n)} gehören dir`); W.earn(300); this.anzeige(); W.save(); }
  /** erwischt oder ohnmaechtig */
  weg(s) { const n = this.n; if (!n) return s; delete this.W.records.raub; this.anzeige(); return `${s} Die Beute von ${euro(n)} ist weg.`; }
  /** Spiel geladen: Wer mitten in der Flucht das Spiel verlaesst, verliert die Beute */
  neu() { const n = this.n; this.bis = 0; if (!n) return; delete this.W.records.raub; this.W.later(2.5, () => this.W.hud.toast(`Du hast das Spiel auf der Flucht verlassen. Die Beute von ${euro(n)} ist weg.`, 6)); }
  anzeige(t, u) { const H = this.W.hud; if (t) { this.ziel = 1; H.goal(t, u); } else if (this.ziel) { this.ziel = 0; H.goal(''); } }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .25; const W = this.W, H = W.act;
    const L = !W.mis.cur && !W.title && !W.resp && W.raum.lage?.(); if (L) return this.anzeige(...L);
    if (!this.n || W.mis.cur || W.title || W.resp) { if (!W.mis.cur) this.anzeige(); return; } if (W.raum.an) return this.anzeige(`Beute <b>${euro(this.n)}</b>`, 'Draußen warten sechs Sterne auf dich'); if (H.level < 6) H.crime(6, 6); // auch nach dem Laden oder einer Mission geht die Jagd weiter
    const r = Math.ceil(this.bis - W.time), v = Math.ceil(H.braucht - H.lost); this.anzeige(`Entkomme mit <b>${euro(this.n)}</b>`, this.komet ? this.tarn ? `Tarnfeld an: noch ${v} s Vollgas` : 'Gib Gas! Bei Tempo schaltet der Komet sein Tarnfeld ein' : W.versteck.an ? `Versteckt: noch etwa ${Math.ceil(Math.max(0, r) / 40 + v / 6)} s` : r > 0 ? `Noch ${r} s suchen dich alle. In einem Versteck (Karte) geht es viel schneller` : H.lost > .5 ? `Sie haben dich verloren: noch ${v} s versteckt bleiben` : 'Sie sehen dich! Raus aus ihrem Blick');
  }
}
