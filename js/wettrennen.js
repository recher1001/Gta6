// Strassenrennen gegen Mitspieler: Einer laedt ein und waehlt die Strecke, alle bekommen denselben Leihwagen. Der Einladende gibt nur den Start frei.
// Danach misst jeder seine eigene Zeit ab dem eigenen „Los!“, deshalb macht eine langsame Leitung keinen Unterschied. Verglichen werden nur Zeiten.
import { fmtTime } from './util.js'; import { RACES } from './race.js';
const WARTEN = 18, FRIST = 60, SCHLUSS = 9, MAX = 6, jetzt = () => performance.now(), zeit = t => `${fmtTime(t)},${Math.floor(t * 10 + 1e-6) % 10}`, ganz = (v, a, b) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : 0;
export class Wettrennen {
  constructor(W) { this.W = W; this.E = this.bei = this.R = null; }
  get an() { return !!(this.E || this.bei || this.R); }
  get ich() { return this.W.net.me; }
  frei() { const W = this.W; return !(W.title || W.mis.cur || W.side.street.r || W.job || W.fangen.an || W.luft.an() || W.streife.d || W.liefer.d || W.rund.d || W.angeln.a || W.raum.lad || W.act.level || W.player.dead || W.resp); }
  name(id) { return id === this.ich ? 'Du' : this.W.net.map.get(id)?.name || 'Jemand'; }
  // ---- Einladen
  laden(i) {
    const W = this.W, N = W.net, L = N.others.filter(o => !(o.f & 1)).slice(0, MAX - 1); if (this.an) return; if (!this.frei()) return W.hud.toast(W.act.level ? 'Erst die Inselwacht abhängen.' : 'Du hast gerade zu tun.', 3); if (!L.length) return W.hud.toast('Gerade hat niemand Zeit zum Fahren.', 3);
    const nr = 1 + Math.floor(Math.random() * 1e6); this.E = { nr, i, t: WARTEN, offen: new Set(L.map(o => o.id)), da: [] }; for (const o of L) N.note(`w:${o.id}:${nr}:${i}`); N.send(true); W.hud.toast(`Einladung an ${L.length === 1 ? L[0].name : L.length + ' Spieler'} geschickt`, 3);
  }
  gefragt(o, nr, i) {
    const W = this.W, N = W.net, r = RACES[i], ant = ja => { N.note(`v:${o.id}:${nr}:${ja ? 1 : 0}`); N.send(true); }; if (!r || !this.frei() || this.an || W.hud.frageAn) return ant(0);
    W.audio.click(); W.hud.frage(`${o.name} möchte gegen dich fahren: ${r.n}`, WARTEN - 3, ja => { if (ja && (this.an || !this.frei())) ja = false; ant(ja); if (!ja) return; this.bei = { id: o.id, nr, t: WARTEN + 6 }; W.hud.toast('Du fährst mit. Der Wagen steht am Start bereit.', 4); });
  }
  antwort(o, nr, ja) { const E = this.E; if (!E || E.nr !== nr || !E.offen.delete(o.id)) return; if (ja) E.da.push(o.id); this.W.hud.toast(ja ? `${o.name} fährt mit` : `${o.name} möchte gerade nicht`, 3); }
  // ---- Meldungen. Fremdes wird nur in festen Grenzen uebernommen
  pack() { const R = this.R, E = this.E; return R?.weg ? null : R ? [R.nr, R.i, R.leit ? R.ids : 0, R.k, R.t] : E ? [E.nr, E.i, 0, 0, 0] : null; }
  lesen(o, q) { o.wr = Array.isArray(q) ? { nr: ganz(q[0], 0, 1e7) | 0, i: ganz(q[1], 0, RACES.length - 1) | 0, ids: Array.isArray(q[2]) ? q[2].slice(0, MAX).filter(s => typeof s === 'string') : null, k: ganz(q[3], 0, 99) | 0, t: ganz(q[4], 0, 3600) } : null; }
  start(nr, i, ids, leit) {
    const W = this.W; this.E = this.bei = null; if (!this.frei()) return this.raus('Du konntest nicht mitfahren, du hattest gerade zu tun.'); if (W.raum.an) W.raum.raus(true); if (W.paused) W.pause(false);
    this.R = { nr, i, ids, leit, k: 0, t: 0, weg: 0, D: new Map(ids.map(id => [id, { k: 0, t: 0, still: 0, weg: 0 }])) }; W.side.street.start(RACES[i], { platz: ids.indexOf(this.ich), ops: ids.filter(id => id !== this.ich).map(id => ({ id, k: 0 })), t0: jetzt() }); this.zeig(null); W.net.send(true);
  }
  raus(t) { if (!this.an) return; this.E = this.bei = this.R = null; this.zeig(null); if (this.W.side.street.r?.w) this.W.side.street.stop('', -1); if (t) this.W.hud.toast(t, 4); }
  /** aus dem Rennen: t > 0 im Ziel, sonst ausgeschieden */
  ziel(t, why) { const R = this.R; if (!R) return; if (t > 0) { R.t = Math.round(t * 100) / 100; this.W.audio.good(); this.W.hud.count('Ziel!'); } else this.raus(why); this.W.net.send(true); }
  /** fahren wir gerade gegeneinander? Dann tun Schuesse nichts */
  mit(o) { return !!this.R && !this.R.end && this.R.ids.includes(o.id); }
  update() {
    const n = jetzt(), dt = Math.min(1, (n - (this.vor ?? n)) / 1000); this.vor = n; if (!this.an) return; const W = this.W, N = W.net, E = this.E, B = this.bei, R = this.R; if (W.title) return this.raus(''); if (W.mis.cur) return this.raus('Du fährst nicht mehr mit.');
    if (E) { E.t -= dt; if (E.t > 0 && E.offen.size) return this.tafel([], 'Warte auf die anderen', E.t); const L = E.da.filter(id => N.map.get(id)?.live); if (!L.length) return this.raus('Niemand fährt mit.'); return this.start(E.nr, E.i, [this.ich, ...L], 1); }
    if (B) { const w = N.map.get(B.id)?.wr; if (w?.nr === B.nr && w.ids?.includes(this.ich)) return this.start(w.nr, w.i, w.ids, 0); if ((B.t -= dt) < 0) return this.raus('Das Rennen findet nicht statt.'); return this.tafel([], 'Warte auf die anderen'); }
    if (R.end) { if ((R.end -= dt) <= 0) this.raus(''); return; }
    let offen = 0; for (const [id, d] of R.D) { if (id === this.ich) { d.k = R.k; d.t = R.t; d.weg = R.weg; } else if (!d.t && !d.weg) { const o = N.map.get(id), w = o?.live ? o.wr : null; if (w?.nr === R.nr) { d.still = 0; d.k = w.k; d.t = w.t; } else if ((d.still += dt) > 8) { d.weg = 1; W.hud.toast(`${this.name(id)} ist nicht mehr dabei`, 3); } } if (d.t) R.frist ??= FRIST; else if (!d.weg) offen++; }
    if (R.frist !== undefined) R.frist -= dt; const um = R.frist <= 0; if (um && !R.t && !R.weg) { R.weg = 1; W.side.street.stop('', -1); W.hud.toast('Die Zeit ist um.', 4); }
    if (!offen || um) return this.schluss(); if (R.t || R.weg) this.tafel(this.liste(), 'Die anderen fahren noch', R.frist);
  }
  liste() { return [...this.R.D].map(([id, d]) => ({ id, ...d })).sort((a, b) => (a.t || 1e6 - a.k) - (b.t || 1e6 - b.k)); }
  schluss() {
    const W = this.W, R = this.R, L = this.liste(), i = L.findIndex(e => e.id === this.ich); R.end = SCHLUSS; this.tafel(L, 'Ergebnis'); if (!R.t) return; const g = i ? 200 : 600; W.cash += g; W.earn(i ? 40 : 90); W.hud.banner(i ? `Platz ${i + 1}` : 'Gewonnen!', `${zeit(R.t)} · ${g} €`); if (i) W.audio.coin(); else { W.tages?.tat('rennen'); W.audio.passed(); } W.save();
  }
  zeig(L) { this.W.evt.tafel(!!L); }
  tafel(L, text, sek) {
    const W = this.W, e = W.evt.tafel(true), [b, i, sp, ol] = e.children, key = 'w' + text + Math.ceil(sek || 0) + L.map(o => o.id + this.name(o.id) + o.t + o.weg).join(); if (key === W.evt.lk) return; W.evt.lk = key; b.textContent = 'Wettrennen'; i.textContent = sek > 0 ? fmtTime(Math.ceil(sek)).replace(/[.,]\d+$/, '') : ''; sp.textContent = text; ol.textContent = '';
    for (const o of L) { const li = document.createElement('li'), n = document.createElement('u'), z = document.createElement('s'), c = W.net.map.get(o.id)?.col; n.textContent = this.name(o.id); if (c) n.style.color = c; if (o.id === this.ich) li.className = 'ich'; z.textContent = o.t ? zeit(o.t) : o.weg || this.R?.end ? 'nicht im Ziel' : 'fährt'; li.append(n, z); ol.append(li); }
  }
}
