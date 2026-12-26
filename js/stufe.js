// Welche Grafikstufe dieses Geraet nimmt. Sie gehoert zum Geraet, nicht zum Konto: sonst bekaeme ein iPhone die Grafik vom PC und Safari wuerde die Seite wegen vollem Speicher beenden.
const KEY = 'salzwind_grafik', LEBT = 'salzwind_lebt', NOT = 'salzwind_not', NAMEN = ['low', 'mid', 'high'], D = document;
const lies = k => { try { return localStorage.getItem(k); } catch { return null; } }, setz = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* gesperrt */ } };
export const stufe = {
  /** nach einem Absturz: 1 = eine Stufe tiefer, 2 = schon ganz unten, also Notbetrieb */
  sturz: 0,
  merke(q) { setz(KEY, q); setz(NOT, null); },
  /** alt: Stufe aus dem Spielstand, kann von einem anderen Geraet stammen */
  waehle(url, alt, touch, QUALITY) {
    const handy = touch && Math.min(screen.width, screen.height) < 560, auto = handy ? 'low' : touch ? 'mid' : 'high', mein = lies(KEY); if (NAMEN.includes(url)) return url;
    let q = NAMEN.includes(mein) ? mein : handy || !NAMEN.includes(alt) || touch && alt === 'high' ? auto : alt; if (!touch) return q;
    // Das Zeichen bleibt nur liegen, wenn die Seite mitten im Bild beendet wurde: beim Verlassen und Wegwischen wird es geloescht
    const [t, n] = (lies(LEBT) || '').split(':').map(Number); if (t && Date.now() - t < 9e5) { if (q !== 'low') { q = NAMEN[NAMEN.indexOf(q) - 1]; this.merke(q); this.sturz = 1; } else { this.sturz = 2; setz(NOT, String(Date.now())); } }
    if (q === 'low' && Date.now() - (+lies(NOT) || 0) < 4 * 864e5) /* gilt vier Tage oder bis man selbst eine Stufe waehlt */ Object.assign(QUALITY.low, { out: 1, shadow: 512, peds: 10, amb: 8, cars: 8, not: 1 });
    const an = () => setz(LEBT, `${Date.now()}:${(n || 0) + 1}`), aus = () => setz(LEBT, null); if (!D.hidden) an(); setInterval(() => { if (!D.hidden) an(); }, 20000);
    addEventListener('pagehide', aus); addEventListener('pageshow', e => { if (e.persisted) an(); }); D.addEventListener('visibilitychange', () => D.hidden ? aus() : an()); return q;
  }
};
