// Schneller Start: meldet den Speicher im Geraet (sw.js) an und sagt ihm nach dem Laden, welche Dateien das Spiel braucht
/** erst wenn das Spiel laeuft, damit der Start nicht langsamer wird */
export function lager(W) {
  if (W.manual || !navigator.serviceWorker || !isSecureContext || typeof SALZ !== 'object' || !SALZ.v) return;
  setTimeout(async () => { try { await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const r = await navigator.serviceWorker.ready; const L = performance.getEntriesByType('resource').map(e => e.name).filter(u => /\?v=[0-9a-f]{8}$/.test(u)); r.active?.postMessage({ lager: [...new Set(L)] }); } catch (e) { console.warn('ohne Speicher', e); } }, 12000);
}
