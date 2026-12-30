// Ziele: zeigt im Handy das naechste Auto, Haus, Fluggeraet und grosse Traeume mit Fortschrittsbalken und meldet einmal, wenn das Geld fuer das naechste Auto reicht
import { AUTOS, HAEUSER, KOMET3 } from './laden.js';
import { SPEC } from './vehicles.js';
import { HELIS } from './helis.js';
import { JETS } from './jets.js';
import { konto } from './konto.js';
import { halb, EDEL } from './balance.js';
const euro = v => Math.round(v).toLocaleString('de-DE') + ' €', el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h) n.textContent = h; return n; };
const NUTZ = ['roller', 'motorrad', 'van', 'mlaster', 'panzer', 'panzerwagen'];
/** das kleinste Ziel, fuer das man noch sparen muss oder das zum Geld passt: Reiche sollen keinen Kleinwagen vorgeschlagen bekommen */
const passend = (W, L, p) => L.find(q => p(q) >= W.cash * .2) || L[L.length - 1];
/** die naechsten Ziele: [Art, Name, Preis, Laden] */
export function ziele(W) {
  const o = [], best = Math.max(0, ...(W.autos || []).map(a => a.kind === 'komet' ? 1e12 : AUTOS.find(q => q[0] === a.kind)?.[1] || 0));
  const a = passend(W, AUTOS.filter(q => !NUTZ.includes(q[0]) && q[1] > best).sort((x, y) => x[1] - y[1]), q => q[1]); if (a) o.push(['Nächstes Auto', SPEC[a[0]].n, halb(W, a[1]) || a[1], 'auto', a[0]]);
  const mein = Math.max(0, ...HAEUSER.filter(h => W.haus.has(h.id)).map(h => h.p || 0)), fest = HAEUSER.some(h => h.fest && h.fest === konto.id); const h = !fest && passend(W, HAEUSER.filter(q => !q.fest && q.p > mein && !W.besitz?.anderer(q.id)).sort((x, y) => x.p - y.p), q => q.p); if (h) o.push([mein ? 'Nächstes Haus' : 'Erstes Haus', h.n, h.p, 'haus', h.id]);
  const F = { ...HELIS, ...JETS }, f = passend(W, Object.keys(F).filter(k => !W.flug?.[k] && F[k].p && SPEC[k]).sort((x, y) => F[x].p - F[y].p), k => F[k].p); if (f) o.push(['Zum Fliegen', SPEC[f].n, F[f].p, 'flug', f]);
  const g = W.cash >= 5e6 && EDEL.find(e => e[1] > W.cash); if (g) o.push(['Für Reiche', g[0], g[1], 'auto', '']);
  const km = (W.autos || []).find(q => q.kind === 'komet'); if (km) { if (km.k3 && (km.tune | 0) < 3) o.push(['Alle Funktionen', 'Komet Stufe 3', KOMET3, 'auto', 'komet']); } else { const k = AUTOS.find(q => q[0] === 'komet'); if (k && a?.[0] !== 'komet') o.push(['Der große Traum', SPEC.komet.n, k[1], 'auto', 'komet']); } return o;
}
/** Seite im Handy */
export function seite(W, n, S) {
  const free = !W.mis.cur && !W.side.street.r && !W.job && !W.act.level, geld = W.cash;
  for (const [art, name, p, laden] of ziele(W)) {
    const b = el('button', 'hz ziel'), k = Math.min(1, geld / p), bar = el('i', 'zbar'), f = el('i'); b.type = 'button'; f.style.width = Math.max(1.5, k * 100) + '%'; if (k >= 1) bar.classList.add('voll'); bar.append(f);
    b.append(el('b', '', name), el('small', '', `${art}, ${euro(p)}`), bar, el('small', '', k >= 1 ? 'Reicht! Tippen und kaufen' : `Noch ${euro(p - geld)}`)); b.disabled = !free; b.onclick = () => { W.audio.click(); S.close(); W.laden.platz = null; W.laden.open(laden); }; n.append(b);
  }
  if (!W.autos?.length || geld < 5000) n.append(el('p', 'text', 'Schnelles Geld am Anfang: Jobs im Handy, die Aufgaben unter „Heute“ und die ersten Missionen. Jede neue Stufe bringt einen Bonus.')); if (!free) n.append(el('p', 'text', 'Einkaufen geht gerade nicht.'));
}
/** einmal Bescheid sagen, wenn das Geld fuer das naechste Auto reicht */
export function melder(W) {
  let t = 5, alt = null; return dt => {
    if ((t -= dt) > 0) return; t = 3; if (W.title || W.mis.cur || W.mis.cine || W.act.level || W.raum.an || W.resp) return; const z = ziele(W)[0]; if (z?.[0] !== 'Nächstes Auto') return; const da = W.cash >= z[2];
    if (da && alt === z[4] + 0) W.hud.toast(`Dein Geld reicht für: ${z[1]}. Schau im Handy unter „Ziele“.`, 6); alt = z[4] + +da;
  };
}
