// Meldung, sobald auf der Webseite eine neuere Fassung liegt: fragt alle zwei Minuten nach und beim Zurueckkommen auf die Seite. Neu geladen wird nur auf Knopfdruck, vorher wird gespeichert.
import { wolke } from './wolke.js';
import { konto } from './konto.js';
export class Neu {
  constructor(W) {
    this.W = W; this.v = null; this.ruhe = 0; const V = typeof SALZ === 'object' && SALZ.v; if (!V) return; this.V = V;
    const n = this.n = document.createElement('div'); n.id = 'neu'; n.className = 'hide'; n.setAttribute('role', 'status'); n.innerHTML = '<b>Neue Version ist da</b><p></p><div><button class="ja">Aktualisieren<kbd>U</kbd></button><button class="nein">Später</button></div>'; document.body.append(n);
    const [ja, nein] = n.querySelectorAll('button'); for (const b of [ja, nein]) b.onpointerdown = e => e.stopPropagation(); ja.onclick = e => { e.stopPropagation(); this.los(); }; nein.onclick = e => { e.stopPropagation(); this.ruhe = Date.now() + 600000; this.zeigen(); };
    setInterval(() => { if (!document.hidden) this.fragen(); }, 120000); setInterval(() => this.zeigen(), 1000); addEventListener('visibilitychange', () => { if (!document.hidden) this.fragen(); });
  }
  async fragen() {
    if (Date.now() - (this.lt || 0) < 20000) return; this.lt = Date.now(); const hol = f => fetch(f + '?' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => '');
    const v = (await hol('stand.txt')).trim(); if (!/^[0-9a-f]{8}$/.test(v) || v === this.v) return; if (v === this.V) { this.v = null; return; }
    const t = (await hol('neues.txt')).trim().slice(0, 160); this.n.children[1].textContent = t && !t.startsWith('<') ? 'Neu: ' + t : 'Dein Spielstand bleibt erhalten.'; this.v = v; this.ruhe = 0; this.zeigen();
  }
  /** nicht mitten in einer Mission, einem Film oder ueber einer anderen Frage */
  get an() { const W = this.W; return !!this.v && Date.now() > this.ruhe && !W.hud.frageAn && (W.title || !W.mis.cur && !W.mis.cine && !W.resp); }
  zeigen() { const a = this.an; this.n.classList.toggle('titel', !!this.W.title); if (a === this.war) return; this.war = a; this.n.classList.toggle('hide', !a); if (a && !this.W.title && this.laut !== this.v) { this.laut = this.v; this.W.audio.click(); } }
  async los() {
    if (this.geht || !this.v) return; this.geht = 1; const W = this.W; this.n.querySelector('.ja').textContent = 'Wird geladen'; W.save(0); /* danach ohne Titelbild gleich weiterspielen */ try { if (!W.title) sessionStorage.salzwind_weiter = W.mode === 'online' ? 'frei' : 'go'; } catch { /* privater Modus */ }
    try { await Promise.race([W.title ? 0 : wolke.merke(konto.name, 1), new Promise(r => setTimeout(r, 2500))]); } catch { /* der Stand liegt auch auf dem Geraet und wird beim naechsten Mal hochgeladen */ }
    const u = new URL(location.href); u.searchParams.set('v', this.v); location.replace(u);
  }
}
