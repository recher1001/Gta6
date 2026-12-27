// Aus zwei Spielstaenden wird einer: Geschichte (s) und Online (o) werden genau einmal zusammengelegt (Wunsch der Besitzer, 27.12.2026).
// Geld, Tresor, Erfahrung, Autos, Munition und Aktien werden addiert. Sammelsachen und Missionen werden vereinigt, bei Bestwerten zaehlt der bessere.
// Zwei Haeuser bleiben beide im Stand, danach fragt der Laden, welches man behaelt. Was man doppelt hat und nur einmal besitzen kann (Boot, Flugzeug, gleiches Haus), steht in `doppelt` und wird beim Laden ausgezahlt.
const zahl = v => Number.isFinite(+v) ? +v : 0, plus = v => Math.max(0, zahl(v)), ob = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, li = v => Array.isArray(v) ? v : [];
const SUMME = /^(job_|gerettet$|schmuggel$|post$|minen$|geist$|frachten$|fluchten$|raub$)/, HOCH = /^(flotte|geleit|kran|westA|westAuto|kschw|tausch|storyFrei)$/;
const eins = L => { const S = new Set(), r = []; for (const x of L) { const k = JSON.stringify(x); if (!S.has(k)) { S.add(k); r.push(x); } } return r; };
const je = (a, b, f) => { const r = { ...ob(a) }; for (const [k, v] of Object.entries(ob(b))) r[k] = k in r ? f(r[k], v) : v; return r; };
function merken(a, b, neuO) {
  const r = { ...a }; for (const [k, v] of Object.entries(b)) {
    if (!(k in r) || r[k] === null || r[k] === undefined) { r[k] = v; continue; } const u = r[k];
    if (k === 'depot') r[k] = je(u, v, (p, q) => [plus(p?.[0]) + plus(q?.[0]), Math.round((plus(p?.[1]) + plus(q?.[1])) * 100) / 100]);
    else if (k === 'essen') r[k] = je(u, v, (p, q) => plus(p) + plus(q));
    else if (k === 'tag') r[k] = neuO ? v : u;
    else if (k === 'wahl') r[k] = { ...ob(v), ...ob(u) };
    else if (k === 'kweg') r[k] = [...li(u), ...li(v)];
    else if (Array.isArray(u) && Array.isArray(v)) r[k] = eins([...u, ...v]);
    else if (k === 'wracks') r[k] = u | v;
    else if (typeof u === 'number' && typeof v === 'number') r[k] = SUMME.test(k) ? u + v : HOCH.test(k) ? Math.max(u, v) : u && v ? Math.min(u, v) : u || v; /* der Rest sind Bestzeiten */
    else if (typeof u === 'object' && typeof v === 'object') r[k] = je(u, v, (p, q) => typeof p === 'number' && typeof q === 'number' ? Math.max(p, q) : p); /* Sprungweiten, Fische */
  } return r;
}
/** s und o sind gelesene Staende oder null; liefert den gemeinsamen */
export function zusammen(s, o) {
  if (!o) return s; s = ob(s); o = ob(o); const neuO = zahl(o.wann) > zahl(s.wann) || !Array.isArray(s.done), jung = neuO ? o : s, doppelt = [];
  const as = Array.isArray(s.autos) ? s.autos : s.own ? [s.own] : [], ao = Array.isArray(o.autos) ? o.autos : o.own ? [o.own] : [], ab = neuO ? as.length : 0;
  const einmal = (a, b, art) => { for (const k in ob(b)) if (k in ob(a)) doppelt.push([art, k]); return neuO ? { ...ob(a), ...ob(b) } : { ...ob(b), ...ob(a) }; }, hs = li(s.haus), ho = li(o.haus); for (const h of ho) if (hs.includes(h)) doppelt.push(['haus', h]);
  const ks = ob(s.kleid), ko = ob(o.kleid), r = {
    ...o, ...s, cash: plus(s.cash) + plus(o.cash), safe: plus(s.safe) + plus(o.safe), xp: plus(s.xp) + plus(o.xp), ammo: plus(s.ammo) + plus(o.ammo), mags: je(s.mags, o.mags, (p, q) => plus(p) + plus(q)),
    /* online galten die ersten beiden Teile der Geschichte immer als geschafft, das zaehlt hier nicht */ done: eins([...li(s.done), ...li(o.done).filter(d => d !== 'prolog' && d !== 'faehre')]), gulls: eins([...li(s.gulls), ...li(o.gulls)]),
    armed: !!(s.armed || o.armed), glider: !!(s.glider || o.glider && o.gk), gk: s.glider || o.glider && o.gk ? 1 : 0, weapon: jung.weapon | 0, west: Math.max(plus(s.west), plus(o.west)),
    autos: [...as, ...ao], ownI: (jung.ownI | 0) + ab, haus: eins([...hs, ...ho]), home: jung.home || s.home || o.home || null, flug: einmal(s.flug, o.flug, 'flug'), boote: einmal(s.boote, o.boote, 'boote'),
    kleid: { ...ko, ...ks, hat: eins([...li(ks.hat), ...li(ko.hat)]), looks: [...li(ks.looks), ...li(ko.looks)].slice(0, 6) }, records: merken(ob(s.records), ob(o.records), neuO), mis: neuO ? null : s.mis || null,
    ...Object.fromEntries(['x', 'z', 'y', 'yw', 't'].filter(k => jung[k] !== undefined).map(k => [k, jung[k]])), wg: Number.isFinite(jung.wg) && jung.wg >= 0 ? jung.wg + ab : -1,
    doppelt: [...li(s.doppelt), ...doppelt], eins: Math.max(1, zahl(o.wann)), wann: Date.now(), online: true
  }; delete r.own; return r;
}
