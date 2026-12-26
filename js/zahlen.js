// Geld an Mitspieler ueberweisen. Der Absender zahlt sofort, der Empfaenger quittiert; ohne Quittung kommt das Geld zurueck.
// Nachrichten: u:<an>:<betrag>:<marke> und als Quittung q:<an>:<marke>
const MAX = 1e7, FRIST = 15000, euro = v => `${v.toLocaleString('de-DE')} €`;
export class Zahlen {
  constructor(W) { this.W = W; this.offen = new Map(); this.an = null; this.v = 0; setInterval(() => this.pruef(), 1000); }
  senden(o, v) {
    const W = this.W; v = Math.trunc(+v) || 0; if (!o?.live) { W.hud.toast('Dieser Spieler ist nicht mehr da.', 3); return false; } if (v < 1 || v > MAX || v > W.cash) return false; if (this.offen.size > 3) { W.hud.toast('Einen Moment, die letzten Überweisungen laufen noch.', 3); return false; }
    const m = Date.now().toString(36) + Math.random().toString(36).slice(2, 5), k = `u:${o.id}:${v}:${m}`; W.cash -= v; this.offen.set(m, { v, k, id: o.id, n: o.name, t: performance.now() }); W.net.note(k); W.audio.click(); W.save(0); W.hud.toast(`Überweise ${euro(v)} an ${o.name} …`, 3); return true;
  }
  /** jemand schickt uns Geld */
  da(o, v, m) { const W = this.W; v = Math.trunc(+v) || 0; return; /* Ueberweisen ist abgeschaltet; ohne Quittung bekommt der Absender einer alten Fassung sein Geld zurueck */ if (W.title || v < 1 || v > MAX || !m) return; W.cash += v; W.net.note(`q:${o.id}:${m}`); W.hud.toast(`${o.name} hat dir ${euro(v)} überwiesen`, 5); W.audio.good(); W.save(0); }
  quittung(o, m) { const q = this.offen.get(m); if (!q || q.id !== o.id) return; this.offen.delete(m); this.W.hud.toast(`${euro(q.v)} sind bei ${q.n} angekommen`, 4); this.W.audio.good(); }
  pruef() { const W = this.W, N = W.net; for (const [m, q] of this.offen) if (performance.now() - q.t > FRIST) { this.offen.delete(m); N.tk = N.tk.filter(k => k !== q.k); W.cash += q.v; W.save(0); W.hud.toast(`${q.n} war nicht erreichbar. Du hast deine ${euro(q.v)} zurück.`, 5); } }
  /** Seite im Handy: erst Mitspieler, dann Betrag */
  seite(n, el, btn, row, hud) {
    const W = this.W, O = W.net.others, o = O.find(o => o.id === this.an) || (O.length === 1 ? O[0] : null), neu = () => hud.handy('zahl');
    if (!O.length) { n.append(el('p', 'text', W.net.state === 'an' ? 'Gerade ist sonst niemand online. Sobald jemand da ist, kannst du hier Geld schicken.' : 'Dafür musst du online sein.')); return; }
    if (!o) { this.an = null; n.append(el('p', 'text', 'Wem möchtest du Geld schicken?')); for (const o of O) row(o.name, `Stufe ${o.lv || 1}`, () => { this.an = o.id; this.v = 0; neu(); }); return; }
    const max = Math.min(MAX, Math.floor(W.cash)); n.append(el('h3', '', `An ${o.name}`)); if (O.length > 1) row('Jemand anderen wählen', '', () => { this.an = null; neu(); });
    const f = el('input', 'zahl'), los = btn('lkauf', '', () => { if (this.senden(W.net.others.find(p => p.id === o.id), this.v)) { this.v = 0; neu(); } }), setz = (v, tippt) => { this.v = Math.max(0, Math.min(max, Math.trunc(v) || 0)); if (!tippt || +f.value !== this.v) f.value = this.v || ''; los.disabled = !this.v; los.textContent = this.v ? `${euro(this.v)} überweisen` : 'Betrag wählen'; };
    f.type = 'number'; f.inputMode = 'numeric'; f.min = 0; f.placeholder = 'Betrag in €'; f.setAttribute('aria-label', 'Betrag in Euro'); f.oninput = () => setz(+f.value, 1); f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') f.blur(); };
    const g = el('div', 'zplus'); for (const v of [100, 1000, 10000, 100000, 1000000]) g.append(btn('', v >= 1e6 ? '+1 Mio.' : `+${v.toLocaleString('de-DE')}`, () => { W.audio.click(); setz(this.v + v); })); g.append(btn('', 'Leeren', () => { W.audio.click(); setz(0); }));
    n.append(f, g, los, el('p', 'text', `Du hast ${euro(W.cash)}. Höchstens 10 Mio. € auf einmal.`)); setz(this.v);
  }
}
