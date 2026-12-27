// Chat zwischen allen auf der Insel. Eintippen mit Enter (Tastatur) oder ueber die Sprechblase neben der Karte.
// Netz: Feld `a` der Meldung, die letzten drei eigenen Saetze der letzten zehn Sekunden als [Marke, Text]. Die Marke waechst, so zaehlt jeder Satz nur einmal.
const LANG = 120, BLEIBT = 12, HALT = 40, $ = s => document.querySelector(s), el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
/** fremder Text: keine Steuer- und Richtungszeichen, keine Zeichentuerme, eine Zeile, begrenzte Laenge */
export const satz = t => [...String(t ?? '').slice(0, 600).normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\u2028\u2029]/gu, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, LANG).join('');
const BLASE = 'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 4.500V17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 8v1.800h10V8zM7 11.500v1.800h7v-1.800z';
export class Chat {
  constructor(W) {
    this.W = W; this.L = []; this.raus = []; this.stumm = new Set(); this.marke = 0; this.auf = false; this.neu = 0; this.zeit = [];
    const h = $('#hud'), b = this.b = el('button'); b.id = 'cbtn'; b.setAttribute('aria-label', 'Chat öffnen'); b.innerHTML = `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${BLASE}"/></svg><i></i>`; b.onclick = () => { b.blur(); this.auf ? this.zu() : this.rein(); }; h.append(b);
    this.log = el('div'); this.log.id = 'chatlog'; this.log.setAttribute('role', 'log'); h.append(this.log);
    const f = this.f = el('div', 'hide'); f.id = 'chat'; const oben = el('div', 'cz'), i = this.i = el('input'); i.type = 'text'; i.maxLength = LANG; i.autocomplete = 'off'; i.enterKeyHint = 'send'; i.placeholder = 'Nachricht an alle'; i.setAttribute('aria-label', 'Nachricht an alle auf der Insel');
    const s = el('button', 'cs', 'Senden'), x = el('button', 'cx', '✕'); x.setAttribute('aria-label', 'Chat schließen'); for (const q of [s, x]) q.type = 'button'; s.onclick = () => this.los(); x.onclick = () => this.zu(); oben.append(i, s, x); this.alt = el('div', 'calt'); f.append(oben, this.alt); $('#ui').append(f);
    i.onkeydown = e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); this.i.value.trim() ? this.los() : this.zu(); } else if (e.key === 'Escape') { e.preventDefault(); this.zu(); } };
    i.oninput = () => { const v = i.value; if ([...v].length > LANG) i.value = [...v].slice(0, LANG).join(''); };
  }
  /** gerade offen oder eben erst zu: dann soll das Freigeben der Maus nicht die Pause oeffnen */
  get still() { return this.auf || performance.now() - (this.weg || -1e9) < 700; }
  rein() {
    const W = this.W; if (this.auf || W.title || W.paused || W.mis.cine || W.resp || W.hud.pages.now || W.hud.wahlAn) return; if (W.net.state !== 'an') return W.hud.toast(W.online === false ? 'Du spielst allein. In den Einstellungen kommst du zu den anderen auf die Insel.' : 'Der Chat geht, sobald du mit der Insel verbunden bist.', 4);
    this.auf = true; this.neu = 0; document.body.classList.add('chatan'); this.f.classList.remove('hide'); this.i.value = ''; this.i.placeholder = W.net.others.length ? 'Nachricht an alle' : 'Gerade ist sonst niemand hier'; this.zeig(); this.i.focus({ preventScroll: true });
  }
  zu() { if (!this.auf) return; this.auf = false; this.weg = performance.now(); document.body.classList.remove('chatan'); this.f.classList.add('hide'); this.i.blur(); scrollTo(0, 0); }
  los() {
    const W = this.W, t = satz(this.i.value), j = performance.now(); if (!t) return; if (!W.net.others.length) { this.zu(); return W.hud.toast('Gerade ist sonst niemand auf der Insel.', 3); }
    this.zeit = this.zeit.filter(q => j - q < 10000); if (this.zeit.length > 4) return W.hud.toast('Langsam, warte ein paar Sekunden.', 2); this.zeit.push(j); this.marke = Math.max(this.marke + 1, Date.now()); this.raus = [...this.raus.slice(-2), [this.marke, t, j]]; this.dazu(W.net.nick, t, null); W.net.send(true); this.zu();
  }
  /** fuer net.js: was gerade mitgeschickt wird */
  pack() { if (!this.raus.length) return undefined; const j = performance.now(); this.raus = this.raus.filter(r => j - r[2] < 10000); return this.raus.length ? this.raus.map(r => [r[0], r[1]]) : undefined; }
  /** von o gekommen; erst: die allererste Meldung dieses Spielers, die ist schon vor uns gesagt worden */
  lesen(o, a, erst) {
    if (!Array.isArray(a)) return; for (const m of a.slice(0, 3)) {
      if (!Array.isArray(m) || !Number.isSafeInteger(m[0]) || m[0] <= (o.cm || 0)) continue; o.cm = m[0]; const t = typeof m[1] === 'string' ? satz(m[1]) : ''; if (!t || erst || this.W.title || this.stumm.has(o.id)) continue;
      const j = performance.now(); o.cz = (o.cz || []).filter(q => j - q < 10000); if (o.cz.length > 6) continue; o.cz.push(j); o.say = t.length > 60 ? t.slice(0, 58) + '…' : t; o.sayT = j + 7000; this.dazu(o.name, t, o); this.W.audio.tone?.(620, .06, .035, 'sine'); if (!this.auf) this.neu++;
    }
  }
  dazu(n, t, o) { this.L.push({ n, t, id: o?.id, c: o?.col, bis: this.W.time + BLEIBT }); if (this.L.length > HALT) this.L.shift(); this.zeig(); }
  zeile(m, knopf) { const p = el('p'), b = el(knopf ? 'button' : 'b', knopf ? 'cn' : '', m.n + ':'); if (m.id) b.classList.add('an'); p.append(b, ' ' + m.t); if (knopf) { b.type = 'button'; const st = this.stumm.has(m.id); b.title = st ? 'Wieder anzeigen' : 'Stummschalten'; if (st) p.classList.add('st'); b.onclick = () => { st ? this.stumm.delete(m.id) : this.stumm.add(m.id); this.W.hud.toast(st ? `Du siehst wieder, was ${m.n} schreibt.` : `${m.n} ist für dich stumm.`, 3); this.zeig(); }; } return p; }
  zeig() {
    const t = this.W.time, D = this.L.filter(m => m.bis > t && !this.stumm.has(m.id)).slice(-5); this.log.replaceChildren(...D.map(m => this.zeile(m)));
    if (this.auf) { this.alt.replaceChildren(...(this.L.length ? this.L.map(m => this.zeile(m, !!m.id)) : [el('p', 'leer', 'Noch keine Nachrichten.')]), ...(this.L.some(m => m.id) ? [el('p', 'leer', 'Tippe auf einen Namen, um ihn stummzuschalten.')] : [])); this.alt.scrollTop = 1e6; }
  }
  update(dt) {
    if ((this.z = (this.z || 0) - dt) > 0) return; this.z = .5; const W = this.W, da = W.net.state === 'an' && W.net.others.length > 0; if (this.auf && (W.title || W.paused || W.mis.cine || W.resp || W.hud.pages.now)) this.zu(); if (this.da !== da) document.body.classList.toggle('chatda', this.da = da);
    const k = this.neu ? String(Math.min(9, this.neu)) : ''; if (this.k !== k) this.b.lastChild.textContent = this.k = k; if (this.log.childElementCount && this.L.filter(m => m.bis > W.time && !this.stumm.has(m.id)).slice(-5).length !== this.log.childElementCount) this.zeig();
  }
}
