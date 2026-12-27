// Schiffspult fuer Touch: Fahrhebel mit fuenf Stellungen, der stehen bleibt, dazu Tiefer und Hoeher fuers U-Boot
import { I, button } from './input.js';
const STUFEN = [['Voll', 1], ['Halb', .5], ['Langsam', .2], ['Stopp', 0], ['Zurück', -1]];
export const gross = c => !!(I.touch && c?.boat);
export class Pult {
  constructor(pad) {
    this.n = document.createElement('div'); this.n.id = 'hebel'; this.n.className = 'hide'; this.n.setAttribute('role', 'group'); this.n.setAttribute('aria-label', 'Fahrhebel'); for (const [t] of STUFEN) { const b = document.createElement('div'); b.textContent = t; this.n.append(b); } pad.append(this.n);
    let id = null; const setz = e => { const r = this.n.getBoundingClientRect(), i = Math.max(0, Math.min(4, Math.floor((e.clientY - r.top) / r.height * 5))); if (this.c) this.c.hebel = STUFEN[i][1]; };
    this.n.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; try { this.n.setPointerCapture(id); } catch { /* Finger schon weg */ } setz(e); }); this.n.addEventListener('pointermove', e => { if (e.pointerId === id) { e.preventDefault(); setz(e); } }); for (const k of ['pointerup', 'pointercancel']) this.n.addEventListener(k, e => { if (e.pointerId === id) id = null; });
    this.t = document.createElement('div'); this.t.id = 'tiefe'; this.t.className = 'hide'; for (const [t, v] of [['▲ Höher', -1], ['▼ Tiefer', 1]]) { const b = document.createElement('div'); b.textContent = t; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); I.tief = v; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ } }); for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, () => { I.tief = 0; b.classList.remove('on'); }); this.t.append(b); } this.r = document.createElement('div'); this.r.textContent = 'Sehrohr'; button(this.r, 'rohr'); this.t.append(this.r); pad.append(this.t); this.q = document.createElement('div'); this.q.id = 'rakete'; this.q.className = 'hide'; this.q.innerHTML = 'Rakete<i></i>'; button(this.q, 'rohr'); pad.append(this.q);
  }
  zeig(P) {
    const c = gross(P.car) ? P.car : null; if (this.c && this.c !== c) { this.c.hebel = 0; I.tief = 0; } this.c = c; const gast = !!P.ride; /* Mitfahrer steuern nicht */ this.n.classList.toggle('hide', !c || gast); document.body.classList.toggle('schiff', !!c); this.t.classList.toggle('hide', !c?.s.tauch || gast); this.r.classList.toggle('an', !!c?.rohr); { const f = c && (c.kind === 'patrouille' || c.kind === 'schnellboot'), k = c && !gast && (f || c.kind === 'kreuzer' || c.kind === 'traeger') && c.hp > 0, b = k && !f && !!W.seeschlacht.tauchziel(c, W.seeschlacht.z), n = f ? 9 : b ? 8 : k ? c.rak ?? 4 : -1; this.q.classList.toggle('hide', !k); if (n !== this.rn) { this.rn = n; this.q.firstChild.data = f ? 'Fass' : b ? 'Bombe' : 'Rakete'; this.q.lastChild.textContent = f ? 'Heck' : b ? 'U-Boot' : n > 0 ? '●'.repeat(n) : 'lädt'; } } if (!c) return false;
    const h = c.hebel || 0, k = STUFEN.findIndex(s => s[1] === h); if (this.k !== k) { this.k = k; [...this.n.children].forEach((b, i) => b.classList.toggle('an', i === k)); } return true;
  }
}
