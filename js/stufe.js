// Welche Grafikstufe dieses Geraet nimmt. Sie gehoert zum Geraet, nicht zum Konto: sonst bekaeme ein iPhone die Grafik vom PC und Safari wuerde die Seite wegen vollem Speicher beenden.
// Wunsch der Spieler: Normal ist immer die schoene Grafik (Standard, am PC Sehr schoen). Von selbst dauerhaft heruntergestellt wird nur auf dem iPhone.
const KEY = 'salzwind_grafik', NEU = 'salzwind_grafik2', LEBT = 'salzwind_lebt', KURZ = 'salzwind_kurz', NOT = 'salzwind_not', NAMEN = ['low', 'mid', 'high'], D = document, IPHONE = /iPhone|iPod/.test(navigator.userAgent);
const lies = k => { try { return localStorage.getItem(k); } catch { return null; } }, setz = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* gesperrt */ } };
export const stufe = {
  /** nach einem Absturz: 1 = eine Stufe tiefer, 2 = schon ganz unten, also Notbetrieb (beides nur iPhone), 3 = nur dieses Mal tiefer */
  sturz: 0,
  merke(q) { setz(IPHONE ? KEY : NEU, q); setz(NOT, null); setz(KURZ, null); },
  waehle(url, touch, QUALITY) {
    if (NAMEN.includes(url)) return url; const klein = touch && Math.min(screen.width, screen.height) < 560;
    // Auf iPad und Android zaehlt der alte Eintrag nicht: den hat eine Weile auch die Absturzerkennung geschrieben
    const mein = IPHONE ? lies(KEY) : lies(NEU) || (touch ? null : lies(KEY)), auto = !touch ? 'high' : IPHONE || klein && (navigator.deviceMemory || 4) < 6 ? 'low' : 'mid';
    let q = NAMEN.includes(mein) ? mein : auto; if (!touch) return q;
    // Das Zeichen bleibt nur liegen, wenn die Seite mitten im Bild beendet wurde: beim Verlassen und Wegwischen wird es geloescht
    const T = Date.now(), [t, , t0] = (lies(LEBT) || '').split(':').map(Number), weg = t && T - t < 9e5;
    if (IPHONE) { if (weg) { if (q !== 'low') { q = NAMEN[NAMEN.indexOf(q) - 1]; this.merke(q); this.sturz = 1; } else { this.sturz = 2; setz(NOT, String(T)); } }
      if (q === 'low' && T - (+lies(NOT) || 0) < 4 * 864e5) /* gilt vier Tage oder bis man selbst eine Stufe waehlt */ Object.assign(QUALITY.low, { out: 1, shadow: 512, peds: 10, amb: 8, cars: 8, not: 1 });
    } else { /* zweimal hintereinander kurz nach dem Start beendet: nur dieses eine Mal tiefer, damit man ueberhaupt hineinkommt */ const n = weg && t - (t0 || t) < 6e4 ? (+lies(KURZ) || 0) + 1 : 0; setz(KURZ, String(n % 2)); if (n > 1 && q !== 'low') { q = NAMEN[NAMEN.indexOf(q) - 1]; this.sturz = 3; } }
    const an = () => setz(LEBT, `${Date.now()}:1:${T}`), aus = () => setz(LEBT, null); if (!D.hidden) an(); setInterval(() => { if (!D.hidden) an(); }, 20000);
    addEventListener('pagehide', aus); addEventListener('pageshow', e => { if (e.persisted) an(); }); D.addEventListener('visibilitychange', () => D.hidden ? aus() : an()); return q;
  }
};
