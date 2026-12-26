// Vollbild im Browser ohne Adressleiste, dazu der Umzug des Kontos in die App auf dem Home-Bildschirm
const D = document, R = D.documentElement;
const an_ = () => D.fullscreenElement || D.webkitFullscreenElement || null, rein = R.requestFullscreen || R.webkitRequestFullscreen, raus = D.exitFullscreen || D.webkitExitFullscreen;
/** iPad gibt sich als Mac aus, hat aber einen Touchschirm; dort gibt es bewusst kein Vollbild */
export const IPAD = /iPad/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, HANDY = !IPAD && (/iPhone|iPod|Android.*Mobile/.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600);
export const IPHONE = /iPhone|iPod/.test(navigator.userAgent);
export const voll = {
  /** laeuft schon als App vom Home-Bildschirm, also ohne jede Leiste */
  get app() { return navigator.standalone === true || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !an_(); },
  get kann() { return !!rein && !IPAD && !this.app && (D.fullscreenEnabled ?? D.webkitFullscreenEnabled ?? true); }, get an() { return !!an_(); },
  /** nur auf Knopfdruck, nie von allein; nur waehrend eines Fingertipps erlaubt; ein Nein des Browsers stoert das Spiel nicht */
  async rein() { if (!this.kann || an_()) return false; try { await rein.call(R, { navigationUI: 'hide' }); try { screen.orientation?.lock?.('landscape')?.catch?.(() => { }); } catch { /* Drehen gesperrt: Vollbild gilt trotzdem */ } return true; } catch { return false; } },
  async raus() { if (an_()) try { await raus.call(D); } catch { /* schon draussen */ } },
  um() { return !an_() ? this.rein() : this.raus(); },
  start(f) { const g = () => { D.body.classList.toggle('vollan', !!an_()); D.body.classList.toggle('vollkann', !this.app && !IPAD); D.body.classList.toggle('handy', HANDY); D.body.classList.toggle('kanndrehen', HANDY && this.kann); dispatchEvent(new Event('resize')); f?.(!!an_()); }; for (const e of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(e, g); g(); }
};
const MEINE = k => /^salzwind(1o?|_konten)(:|$)/.test(k);
/** Konto und Spielstand als Text: Safari und die App auf dem Home-Bildschirm haben getrennte Speicher */
export function packen() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MEINE(k)) o[k] = localStorage.getItem(k); } return 'SALZWIND1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
/** gleicher Name, anderer Stand: der bisherige wird nicht ueberschrieben, sondern bleibt als Konto "Name alt" mit seinem alten Passwort */
function behalte(a, b, o) {
  const P = ['salzwind1:', 'salzwind1o:'], hol = k => localStorage.getItem(k), zeit = v => { try { return +JSON.parse(v)?.wann || 0; } catch { return 0; } };
  for (const i of Object.keys(b)) {
    if (!Object.hasOwn(a, i)) continue; const da = P.filter(k => hol(k + i)); if (!da.length || da.every(k => o[k + i] === hol(k + i))) continue;
    if (a[i].h === b[i].h && da.every(k => zeit(o[k + i]) >= zeit(hol(k + i)))) continue; // dasselbe Konto, nur ein neuerer Stand
    let n, j, z = 0; do { n = `${a[i].n.slice(0, z ? 8 : 10).trim()} alt${++z > 1 ? z : ''}`; j = n.toLowerCase(); } while (Object.hasOwn(a, j) || Object.hasOwn(b, j));
    for (const k of da) localStorage.setItem(k + j, hol(k + i)); a[j] = { ...a[i], n };
  }
}
/** liefert null, wenn alles geklappt hat, sonst den Grund */
export function auspacken(t) {
  const falsch = 'Das ist kein Spielstand-Code von Salzwind.'; t = String(t).replace(/\s+/g, ''); if (!t.startsWith('SALZWIND1.') || t.length > 4e6) return falsch; let o; try { o = JSON.parse(decodeURIComponent(escape(atob(t.slice(10))))); const L = Object.entries(o); if (!L.length || L.some(([k, v]) => !MEINE(k) || typeof v !== 'string' || typeof JSON.parse(v) !== 'object')) return falsch; } catch { return falsch; }
  try { const a = JSON.parse(localStorage.getItem('salzwind_konten') || '{}') || {}, b = JSON.parse(o.salzwind_konten || '{}') || {}; behalte(a, b, o); for (const [k, v] of Object.entries(o)) if (k !== 'salzwind_konten') localStorage.setItem(k, v); localStorage.setItem('salzwind_konten', JSON.stringify({ ...a, ...b })); return null; } catch { return 'Dein Browser speichert gerade nichts.'; }
}
