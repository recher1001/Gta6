// Welche Grafikstufe dieses Geraet nimmt. Sie gehoert zum Geraet, nicht zum Konto: sonst bekaeme ein iPhone die Grafik vom PC und Safari wuerde die Seite wegen vollem Speicher beenden.
// Wunsch der Spieler: Normal ist immer die schoene Grafik. Nichts wird von selbst heruntergestellt; nach einem unerwarteten Ende wird nur klein in der Ecke gefragt.
const KEY = 'salzwind_grafik', NEU = 'salzwind_grafik2', LEBT = 'salzwind_lebt', NOT = 'salzwind_not', NAMEN = ['low', 'mid', 'high', 'ultra'], D = document, IPHONE = /iPhone|iPod/.test(navigator.userAgent);
const lies = k => { try { return localStorage.getItem(k); } catch { return null; } }, setz = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* gesperrt */ } };
const el = (t, c, h) => { const n = D.createElement(t); if (c) n.className = c; if (h) n.textContent = h; return n; };
/** eigene Grafikkarte der Mittelklasse oder besser? Dann wird am Computer Ultra vorgeschlagen */
const stark = () => { try { const g = D.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return /RTX|GTX 1[06-9][6-8]|RX (5[67]|6|7|9)\d|Arc|Apple M[1-9]/i.test(n); } catch { return false; } };
export const stufe = {
  /** die Seite wurde letztes Mal mitten im Bild beendet, und es ginge noch einfacher */
  sturz: 0, jetzt: '',
  merke(q) { setz(IPHONE ? KEY : NEU, q); setz(NOT, null); },
  async waehle(url, touch, QUALITY) {
    if (NAMEN.includes(url)) return url; const klein = touch && Math.min(screen.width, screen.height) < 560;
    // Auf iPad und Android zaehlt der alte Eintrag nicht: den hat eine Weile auch die Absturzerkennung geschrieben
    const mein = IPHONE ? lies(KEY) : lies(NEU) || (touch ? null : lies(KEY)), auto = !touch ? stark() ? 'ultra' : 'high' : IPHONE || klein && (navigator.deviceMemory || 4) < 6 ? 'low' : 'mid';
    let q = NAMEN.includes(mein) ? mein : 0; if (!q) { q = await this.frage(auto, QUALITY); this.merke(q); } this.jetzt = q; if (!touch) return q;
    // Das Zeichen bleibt nur liegen, wenn die Seite mitten im Bild beendet wurde: beim Verlassen, Neuladen und Wegwischen wird es geloescht
    const T = Date.now(), t = +(lies(LEBT) || '').split(':')[0], weg = t && T - t < 9e5; if (weg && q !== 'low') this.sturz = 1; else if (weg && IPHONE) setz(NOT, String(T));
    if (IPHONE && q === 'low' && T - (+lies(NOT) || 0) < 4 * 864e5) /* Notbetrieb: gilt vier Tage oder bis man selbst eine Stufe waehlt */ Object.assign(QUALITY.low, { out: 1, shadow: 512, peds: 10, amb: 8, cars: 8, not: 1 });
    const an = () => setz(LEBT, `${Date.now()}:1`), aus = () => setz(LEBT, null); if (!D.hidden) an(); setInterval(() => { if (!D.hidden) an(); }, 20000);
    for (const e of ['pagehide', 'beforeunload']) addEventListener(e, aus); addEventListener('pageshow', e => { if (e.persisted) an(); }); D.addEventListener('visibilitychange', () => D.hidden ? aus() : an()); return q;
  },
  /** beim allerersten Start, noch bevor etwas geladen wird: Grafik aussuchen. Wer nichts tippt, bekommt nach ein paar Sekunden die vorgewaehlte Stufe */
  frage(auto, QUALITY) {
    return new Promise(ok => {
      const n = el('div'), h = el('h2', '', 'Welche Grafik möchtest du?'), g = el('div', 'wahl'), u = el('p'); n.id = 'gwahl'; let s = 9, uhr = 0; const fertig = k => { clearInterval(uhr); n.remove(); ok(k); };
      for (const k of NAMEN) { const b = el('button', k === auto ? 'vor' : ''); b.append(el('b', '', QUALITY[k].name), el('span', '', QUALITY[k].txt)); b.onclick = () => fertig(k); g.append(b); }
      const zeig = () => { u.textContent = `Ohne Auswahl startet das Spiel in ${s} s mit „${QUALITY[auto].name}“. Ändern kannst du das immer in den Einstellungen.`; }; zeig(); uhr = setInterval(() => { if (--s < 1) fertig(auto); else zeig(); }, 1000); n.append(h, g, u); D.body.append(n);
    });
  },
  /** kleine Frage links unten nach einem unerwarteten Ende; verschwindet von selbst */
  ecke() {
    if (!this.sturz) return; this.sturz = 0; /* hoechstens einmal in drei Tagen fragen */ if (Date.now() - (+lies('salzwind-gefragt') || 0) < 2592e5) return; setz('salzwind-gefragt', String(Date.now())); const n = el('div'), j = el('button', '', 'Ja'), x = el('button', '', 'Nein'); n.id = 'gecke'; n.append(el('span', '', 'Lief das Spiel nicht rund? Mit einfacherer Grafik spielen?'), j, x); x.onclick = () => n.remove(); j.onclick = () => { this.merke(NAMEN[NAMEN.indexOf(this.jetzt) - 1]); location.reload(); }; D.body.append(n); setTimeout(() => n.remove(), 15000);
  }
};
