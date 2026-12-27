// Beute aus dem Bankraub: Man traegt sie bei sich und hat sie erst sicher, wenn man alle sechs Sterne abgehaengt hat. Wer erwischt wird, verliert alles.
const euro = n => n.toLocaleString('de-DE') + ' €', PAUSE = 20 * 60e3;
export class Beute {
  constructor(W) { this.W = W; this.bis = 0; this.t = 0; this.ziel = 0; }
  get n() { return this.W.records.raub || 0; }
  /** im Komet: keine Wartezeit, und bei Tempo macht ihn sein Tarnfeld fuer die Inselwacht unsichtbar */
  get komet() { const c = this.W.player.car; return !!c && (c.kind === 'komet' || !!c.km); }
  get tarn() { return !!this.n && this.komet && this.W.player.car.v > 12; }
  dazu(n) { this.W.records.raub = this.n + n; }
  /** Bank bleibt zwanzig Minuten echte Zeit zu, auch nach dem Neuladen */
  zu(s) { (this.W.records.bank ||= {})[`${Math.round(s.x)}_${Math.round(s.z)}`] = Date.now() + PAUSE; }
  /** laengste noch laufende Pause in Millisekunden; auf() oeffnet alle Banken wieder (Admin-App) */
  get pause() { return Math.max(0, ...Object.values(this.W.records.bank || {}).map(t => t - Date.now())); }
  auf() { delete this.W.records.bank; for (const s of this.W.shops) if (s.typ === 'bank') s.shut = 0; this.W.save(0); }
  /** aus der Bank hinaus: sechs Sterne, und vier Minuten lang hilft kein Verstecken */
  los() { if (!this.n) return; this.bis = this.W.time + 240; this.W.act.crime(6, 6); }
  /** entkommen */
  frei() { const W = this.W, n = this.n; if (!n) return; delete W.records.raub; W.records.fluchten = (W.records.fluchten | 0) + 1; /* zaehlt fuer den Komet im Autohaus */ W.cash += n; W.audio.coin(); W.audio.good(); W.hud.banner('Entkommen!', `${euro(n)} gehören dir`); W.earn(300); this.anzeige(); W.save(); }
  /** erwischt oder ohnmaechtig */
  weg(s) { const n = this.n; if (!n) return s; delete this.W.records.raub; this.anzeige(); return `${s} Die Beute von ${euro(n)} ist weg.`; }
  anzeige(t, u) { const H = this.W.hud; if (t) { this.ziel = 1; H.goal(t, u); } else if (this.ziel) { this.ziel = 0; H.goal(''); } }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .25; const W = this.W, H = W.act; for (const s of W.shops) if (s.typ === 'bank') { const r = (W.records.bank?.[`${Math.round(s.x)}_${Math.round(s.z)}`] || 0) - Date.now(); if (r > 0) s.shut = Math.max(s.shut || 0, W.time + r / 1000); }
    const L = !W.mis.cur && !W.title && !W.resp && W.raum.lage?.(); if (L) return this.anzeige(...L);
    if (!this.n || W.mis.cur || W.title || W.resp) { if (!W.mis.cur) this.anzeige(); return; } if (W.raum.an) return this.anzeige(`Beute <b>${euro(this.n)}</b>`, 'Draußen warten sechs Sterne auf dich'); if (H.level < 6) H.crime(6, 6); // auch nach dem Laden oder einer Mission geht die Jagd weiter
    const r = Math.ceil(this.bis - W.time), v = Math.ceil(H.braucht - H.lost); this.anzeige(`Entkomme mit <b>${euro(this.n)}</b>`, this.komet ? this.tarn ? `Tarnfeld an: noch ${v} s Vollgas` : 'Gib Gas! Bei Tempo schaltet der Komet sein Tarnfeld ein' : r > 0 ? `Noch ${r} s suchen dich alle, verstecken hilft erst danach` : H.lost > .5 ? `Sie haben dich verloren: noch ${v} s versteckt bleiben` : 'Sie sehen dich! Raus aus ihrem Blick');
  }
}
