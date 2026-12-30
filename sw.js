// Speicher im Geraet: Dateien mit Pruefsumme (?v=xxxxxxxx) aendern sich nie und kommen beim naechsten Start sofort von hier.
// Die Seite selbst, stand.txt und alles ohne Pruefsumme laufen immer uebers Netz, damit ein Update nie haengen bleibt.
const LAGER = 'salzwind-1', GUT = /\/(assets|js|css)\/[^?]+\?v=[0-9a-f]{8}$/;
const passt = r => r.method === 'GET' && r.mode !== 'navigate' && !r.headers.has('range') && r.url.startsWith(self.location.origin) && GUT.test(r.url);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (!passt(r)) return;
  e.respondWith((async () => {
    let c = null; try { c = await caches.open(LAGER); const da = await c.match(r.url); if (da) return da; } catch { /* Speicher gesperrt: einfach uebers Netz */ }
    const a = await fetch(r); if (c && a.status === 200 && a.type === 'basic') { const k = a.clone(); e.waitUntil(c.put(r.url, k).catch(() => { /* Speicher voll */ })); } return a;
  })());
});
// Das Spiel schickt nach dem Start, was es geladen hat: Fehlendes ablegen, Veraltetes wegwerfen
let laeuft = 0;
self.addEventListener('message', e => {
  const L = e.data?.lager; if (!Array.isArray(L) || laeuft) return; laeuft = 1;
  e.waitUntil((async () => {
    try {
      const c = await caches.open(LAGER), soll = new Set(L.filter(u => typeof u === 'string' && u.startsWith(self.location.origin) && GUT.test(u))), pfad = new Map([...soll].map(u => [u.split('?')[0], u])), da = new Set();
      for (const k of await c.keys()) { const u = k.url, n = pfad.get(u.split('?')[0]); if (n && n !== u) await c.delete(k); else da.add(u); }
      for (const u of soll) if (!da.has(u)) { const a = await fetch(u, { cache: 'force-cache' }); if (a.status === 200) await c.put(u, a); await new Promise(f => setTimeout(f, 60)); }
    } catch { /* voll oder ohne Netz: beim naechsten Mal weiter */ } laeuft = 0;
  })());
});
