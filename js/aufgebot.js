// Aufgebot der Einsatzleitung: wie viele Einheiten welcher Art gehetzt werden. Zusammen hoechstens 50, jede Zahl stellt man im Handy selbst ein.
export const GESAMT = 50;
/** Schluessel, Name, Obergrenze (so viele kann das Spiel je Art gleichzeitig zeichnen), Vorgabe */
export const EINHEITEN = [['polizei', 'Polizei', 25, 9], ['sek', 'SWAT', 25, 9], ['militaer', 'Militär', 25, 9], ['panzer', 'Panzer', 15, 6], ['heli', 'Hubschrauber', 6, 4], ['leute', 'Bevölkerung', 25, 9], ['jets', 'Kampfjets', 10, 4]];
export const summe = z => EINHEITEN.reduce((n, [k]) => n + (z[k] || 0), 0);
/** ungepruefte Zahlen in die Grenzen bringen, der Reihe nach, bis 50 voll sind */
export function pruefe(z) { const o = {}; let frei = GESAMT; for (const [k, , max] of EINHEITEN) { const n = Math.max(0, Math.min(max, frei, Math.floor(+z?.[k]) || 0)); o[k] = n; frei -= n; } return o; }
export const vorgabe = () => Object.fromEntries(EINHEITEN.map(([k, , , n]) => [k, n]));
/** fuer die Nachricht an den Gejagten: ein Zeichen je Art */
export const packe = z => { const o = pruefe(z); return EINHEITEN.map(([k]) => o[k].toString(36)).join(''); };
export const lies = s => { const t = String(s ?? ''); return pruefe(Object.fromEntries(EINHEITEN.map(([k], i) => [k, parseInt(t[i] || '0', 36) || 0]))); };
/** alles auf Maximum: 50 im selben Verhaeltnis wie die Vorgabe; nur: diese Art allein */
export function voll(nur) { if (!nur) return pruefe(vorgabe()); const z = {}; for (const [k, , max] of EINHEITEN) if (k === nur) z[k] = max; return pruefe(z); }
/** Einstell-Seite: aendert z direkt. Minus und Plus gedrueckt halten zaehlt weiter */
export function einstellen(n, el, z, klick = () => { }) {
  const kopf = el('p', 'text aufg'), zahl = {}, box = el('div', 'aufz'); let uhr = 0; const zeig = () => { const s = summe(z); kopf.textContent = `${s} von ${GESAMT} Einheiten`; kopf.classList.toggle('voll', s >= GESAMT); for (const [k] of EINHEITEN) { const [b, ab, zu] = zahl[k], max = EINHEITEN.find(e => e[0] === k)[2]; b.textContent = z[k] || 0; ab.disabled = !z[k]; zu.disabled = s >= GESAMT || (z[k] || 0) >= max; } }, setz = o => { Object.assign(z, Object.fromEntries(EINHEITEN.map(([k]) => [k, 0])), o); klick(); zeig(); };
  const aus = () => { clearTimeout(uhr); uhr = 0; }, knopf = (k, t, q) => { const b = el('button', q < 0 ? 'ab' : 'zu', q < 0 ? '−' : '+'), max = EINHEITEN.find(e => e[0] === k)[2], mach = () => { const v = z[k] || 0, w = v + q; if (w < 0 || w > max || q > 0 && summe(z) >= GESAMT) return aus(); z[k] = w; zeig(); }; b.type = 'button'; b.setAttribute('aria-label', `${t} ${q < 0 ? 'weniger' : 'mehr'}`); let kam = 0; b.onpointerdown = () => { kam = 1; klick(); mach(); aus(); const lauf = () => { if (!b.isConnected) return aus(); mach(); if (uhr) uhr = setTimeout(lauf, 70); }; uhr = setTimeout(lauf, 420); }; b.onpointerup = b.onpointerleave = b.onpointercancel = aus; b.onclick = () => { if (!kam) { klick(); mach(); } kam = 0; }; b.oncontextmenu = e => e.preventDefault(); return b; };
  for (const [k, t] of EINHEITEN) { const r = el('div', 'gz az'), b = el('span'), ab = knopf(k, t, -1), zu = knopf(k, t, 1); zahl[k] = [b, ab, zu]; r.append(el('b', '', t), ab, b, zu); box.append(r); }
  const w = el('div', 'reihe'), kn = (t, f) => { const b = el('button', 'knopf still', t); b.type = 'button'; b.onclick = f; w.append(b); }; kn('Volle 50', () => setz(voll())); kn('Alles auf 0', () => setz({})); n.append(kopf, box, w); zeig(); return zeig;
}
