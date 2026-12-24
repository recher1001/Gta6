// Vollbild im Browser ohne Adressleiste, dazu der Umzug des Kontos in die App auf dem Home-Bildschirm
const D = document, R = D.documentElement;
const an_ = () => D.fullscreenElement || D.webkitFullscreenElement || null, rein = R.requestFullscreen || R.webkitRequestFullscreen, raus = D.exitFullscreen || D.webkitExitFullscreen;
export const voll = {
  /** laeuft schon als App vom Home-Bildschirm, also ohne jede Leiste */
  get app() { return navigator.standalone === true || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !an_(); },
  get kann() { return !!rein && !this.app && (D.fullscreenEnabled ?? D.webkitFullscreenEnabled ?? true); }, get an() { return !!an_(); },
  /** nur auf Knopfdruck, nie von allein; nur waehrend eines Fingertipps erlaubt; ein Nein des Browsers stoert das Spiel nicht */
  async rein() { if (!this.kann || an_()) return false; try { await rein.call(R, { navigationUI: 'hide' }); screen.orientation?.lock?.('landscape').catch?.(() => { }); return true; } catch { return false; } },
  async raus() { if (an_()) try { await raus.call(D); } catch { /* schon draussen */ } },
  um() { return !an_() ? this.rein() : this.raus(); },
  start(f) { const g = () => { D.body.classList.toggle('vollan', !!an_()); D.body.classList.toggle('vollkann', this.kann); dispatchEvent(new Event('resize')); f?.(!!an_()); }; for (const e of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(e, g); g(); }
};
const MEINE = k => /^salzwind(1o?|_konten)(:|$)/.test(k);
/** Konto und Spielstand als Text: Safari und die App auf dem Home-Bildschirm haben getrennte Speicher */
export function packen() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MEINE(k)) o[k] = localStorage.getItem(k); } return 'SALZWIND1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
/** liefert null, wenn alles geklappt hat, sonst den Grund */
export function auspacken(t) {
  const falsch = 'Das ist kein Spielstand-Code von Salzwind.'; t = String(t).replace(/\s+/g, ''); if (!t.startsWith('SALZWIND1.') || t.length > 4e6) return falsch; let o; try { o = JSON.parse(decodeURIComponent(escape(atob(t.slice(10))))); const L = Object.entries(o); if (!L.length || L.some(([k, v]) => !MEINE(k) || typeof v !== 'string' || typeof JSON.parse(v) !== 'object')) return falsch; } catch { return falsch; }
  try { const a = JSON.parse(localStorage.getItem('salzwind_konten') || '{}') || {}, b = JSON.parse(o.salzwind_konten || '{}') || {}; for (const [k, v] of Object.entries(o)) if (k !== 'salzwind_konten') localStorage.setItem(k, v); localStorage.setItem('salzwind_konten', JSON.stringify({ ...a, ...b })); return null; } catch { return 'Dein Browser speichert gerade nichts.'; }
}
