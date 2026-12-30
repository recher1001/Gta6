// Geldwert im Handy: Wie viel ist ein Euro auf Kaldera gerade wert? Je mehr Geld alle Spieler zusammen haben, desto weniger.
// Jeder Spieler meldet alle vier Stunden seinen gerundeten Besitz ohne Namen (funk.js, welt/<Konto>~g<Fach>). Daraus rechnet jedes Geraet denselben Verlauf der letzten sieben Tage.
import { clamp } from './util.js'; import { kasse, FACH, FAECHER } from './funk.js'; import { chef } from './net.js'; import { konto } from './konto.js';
const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
const euro = v => Math.round(v).toLocaleString('de-DE') + ' €', kurz = v => v >= 1e9 ? `${(v / 1e9).toLocaleString('de-DE', { maximumFractionDigits: 2 })} Mrd. €` : v >= 1e6 ? `${(v / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 })} Mio. €` : euro(v), wert2 = v => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €', proz = v => `${v > .0005 ? '▲' : v < -.0005 ? '▼' : '='} ${Math.abs(v * 100).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const FARBE = v => v >= 0 ? 'auf' : 'abw', DAUER = [[6, '1 Tag'], [FAECHER, '7 Tage'], [0, 'Alle Zeiten']], ART = [['wert', 'Geldwert'], ['mittel', 'Durchschnitt'], ['median', 'Median']];
const JE = 86400 / FACH, runden = v => { if (!(v > 0)) return 0; const z = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / z) * z; };
/** aus den Vermoegen aller Spieler: Durchschnitt, Median und was ein Euro wert ist. 1,00 € gilt, wenn ein typischer Spieler 100.000 € hat; das geometrische Mittel haelt einzelne sehr Reiche im Zaum */
export function rechne(L) {
  const n = L.length; if (!n) return null; const s = [...L].sort((a, b) => a - b), mittel = s.reduce((a, b) => a + b, 0) / n, median = n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2, geo = Math.exp(s.reduce((a, b) => a + Math.log(b + 1000), 0) / n);
  return { n, mittel, median, wert: clamp((1e5 / geo) ** .4, .01, 10) };
}
/** Verlauf: zu jedem Zeitfach zaehlt von jedem Konto die letzte Meldung davor */
export function verlauf(da, jetzt, N) {
  const K = new Map(); for (const r of da.values()) { if (r.n > jetzt || r.n <= jetzt - FAECHER) continue; (K.get(r.u) || K.set(r.u, []).get(r.u)).push(r); } for (const L of K.values()) L.sort((a, b) => a.n - b.n);
  const P = []; for (let t = jetzt - N; t <= jetzt; t++) { const V = []; for (const L of K.values()) { let q = null; for (const r of L) if (r.n <= t) q = r; if (q) V.push(q.b); } const w = rechne(V); if (w) P.push({ t, ...w }); } return P;
}
/** alles, was es je gab: Tageswerte, die letzten sieben Tage genauer */
export function immer(da, tage, jetzt) { const L = verlauf(da, jetzt, FAECHER - 1), ab = L.length ? L[0].t : jetzt + 1; return [...[...tage].map(([d, q]) => ({ t: d * JE + JE - 1, ...q })).filter(p => p.t < ab).sort((a, b) => a.t - b.t), ...L]; }
export class Geldwert {
  constructor(W) { this.W = W; this.uhr = 20; this.dauer = 1; this.art = 0; this.f = -1; this.b = -1; }
  fach() { return Math.floor(Date.now() / 1000 / FACH); }
  /** fehlt ein vergangener Tag noch, rechnet dieses Geraet ihn aus und legt ihn fuer immer ab */
  tage() { if (!kasse.tag) return; const jetzt = this.fach(), heute = Math.floor(jetzt / JE); for (const p of verlauf(kasse.da, jetzt, FAECHER - 1)) { const d = Math.floor(p.t / JE); if (d < heute && p.t % JE === JE - 1 && !kasse.tage.has(d)) return kasse.tag(d, p); } }
  /** Bargeld, Bank und Aktien */
  besitz() { const W = this.W; return runden(Math.max(0, W.cash || 0) + Math.max(0, W.safe || 0) + (W.boerse?.wert() || 0)); }
  update(dt) { const W = this.W; if (W.title || (this.uhr -= dt) > 0) return; this.uhr = 60; this.tage(); if (!kasse.setz || !konto.id || chef(konto.id)) return; const f = this.fach(), b = this.besitz(); if (f === this.f && Math.abs(b - this.b) <= this.b * .03) return; this.f = f; this.b = b; kasse.setz(f, b); }
  seite(n, S) {
    const kopf = el('div', 'depot'), A = el('div', 'dreier'), c = el('canvas', 'kurve'), z = el('div', 'dreier'), info = el('div'); c.setAttribute('role', 'img'); let zeig = null, P = [];
    ART.forEach(([, t], i) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { this.W.audio.click(); this.art = i; zeig = null; neu(); }; A.append(b); }); DAUER.forEach(([, t], i) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { this.W.audio.click(); this.dauer = i; zeig = null; neu(); }; z.append(b); });
    n.append(kopf, A, c, z, info, el('p', 'text', 'Haben die Spieler viel Geld, ist jeder Euro weniger wert. Haben sie wenig, ist er mehr wert. Bei 1,00 € besitzt ein typischer Spieler ungefähr 100.000 €. Recher1001 und Bayernmaxxer werden nicht mitgezählt.'));
    const wo = e => { const r = c.getBoundingClientRect(); zeig = clamp((e.clientX - r.left - 4) / (r.width - 8), 0, 1); mal(); }; c.onpointerdown = c.onpointermove = wo; c.onpointerleave = () => { zeig = null; mal(); };
    const mal = () => {
      const D = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'); if (!w) return; if (c.width !== Math.round(w * D)) { c.width = Math.round(w * D); c.height = Math.round(h * D); } x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, w, h); x.font = '600 14px system-ui, sans-serif'; x.textBaseline = 'middle'; if (!P.length) { x.fillStyle = '#b9c6d0'; x.fillText('Noch keine Werte da.', 10, h / 2); return; }
      const k = ART[this.art][0], F = k === 'wert' ? wert2 : kurz, V = P.map(p => p[k]), t1 = P[P.length - 1].t, N = DAUER[this.dauer][0] || Math.max(JE, t1 - P[0].t); let lo = Math.min(...V), hi = Math.max(...V); const flach = hi - lo < hi * .002, X = p => 6 + (1 - (t1 - p.t) / N) * (w - 12), Y = v => flach ? h / 2 : 26 + (1 - (v - lo) / (hi - lo)) * (h - 52);
      x.strokeStyle = '#ffffff1f'; x.lineWidth = 1; for (const v of flach ? [hi] : [hi, lo]) { x.beginPath(); x.moveTo(4, Y(v)); x.lineTo(w - 4, Y(v)); x.stroke(); } x.beginPath(); P.forEach((p, i) => i ? x.lineTo(X(p), Y(p[k])) : x.moveTo(X(p), Y(p[k]))); x.strokeStyle = '#3987e5'; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke();
      let q = P[P.length - 1]; if (zeig !== null) for (const p of P) if (Math.abs((X(p) - 6) / (w - 12) - zeig) < Math.abs((X(q) - 6) / (w - 12) - zeig)) q = p; x.beginPath(); x.arc(clamp(X(q), 7, w - 7), Y(q[k]), 5, 0, 7); x.fillStyle = '#3987e5'; x.fill(); x.strokeStyle = '#121b24'; x.stroke();
      if (zeig === null) { x.fillStyle = '#b9c6d0'; if (flach) x.fillText(P.length > 1 ? 'Bisher gleich geblieben' : 'Der Graph wächst ab jetzt alle vier Stunden', 6, 12); else { x.fillText(`Hoch ${F(hi)}`, 6, 11); x.fillText(`Tief ${F(lo)}`, 6, h - 10); } } else { x.strokeStyle = '#ffffff55'; x.lineWidth = 1; x.beginPath(); x.moveTo(X(q), 24); x.lineTo(X(q), h - 22); x.stroke(); const d = (t1 - q.t) * FACH / 3600, t = `${F(q[k])}, ${d ? d < 48 ? `vor ${d} Std.` : d < 336 ? `vor ${Math.round(d / 24)} Tagen` : new Date(q.t * FACH * 1000).toLocaleDateString('de-DE') : 'jetzt'}`, b = x.measureText(t).width; x.fillStyle = '#e8eef2'; x.fillText(t, clamp(X(q) - b / 2, 6, w - b - 6), 11); }
    };
    const neu = () => {
      P = this.dauer === 2 ? immer(kasse.da, kasse.tage, this.fach()) : verlauf(kasse.da, this.fach(), Math.min(FAECHER - 1, DAUER[this.dauer][0])); const k = ART[this.art][0], F = k === 'wert' ? wert2 : euro, q = P[P.length - 1], v = q ? q[k] / (P[0][k] || 1) - 1 : 0; kopf.textContent = ''; kopf.append(el('small', '', k === 'wert' ? '1 € ist gerade so viel wert' : k === 'mittel' ? 'So viel besitzt ein Spieler im Durchschnitt' : 'Median: Die Hälfte hat mehr, die Hälfte weniger'), el('b', '', q ? F(q[k]) : 'Noch offen'));
      if (P.length > 1) { const s = el('small', k === 'wert' ? FARBE(v) : '', `${proz(v)} ${Math.abs(v) < .0005 ? 'unverändert' : v > 0 ? 'gestiegen' : 'gesunken'} ${['seit gestern', 'in 7 Tagen', `seit dem ${new Date(P[0].t * FACH * 1000).toLocaleDateString('de-DE')}`][this.dauer]}`); kopf.append(s); } c.setAttribute('aria-label', q ? `${ART[this.art][1]}: ${F(q[k])}, ${proz(v)}` : 'Noch keine Werte');
      [...A.children].forEach((b, i) => b.setAttribute('aria-pressed', i === this.art)); [...z.children].forEach((b, i) => b.setAttribute('aria-pressed', i === this.dauer)); info.textContent = ''; if (q) for (const [t, w] of [['Durchschnitt', euro(q.mittel)], ['Median', euro(q.median)], ['Gezählte Spieler', String(q.n)]]) { const r = el('div', 'hz ak tag'), a = el('span'), b = el('span', 'kr'); a.append(el('b', '', t)); b.append(el('b', '', w)); r.append(a, b); info.append(r); } mal();
    };
    neu(); S.iv = setInterval(() => { if (zeig === null) neu(); }, 3000);
  }
}
