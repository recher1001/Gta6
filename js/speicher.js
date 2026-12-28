// Speicher sparen, ohne dass sich am Bild etwas aendert (vor allem fuer das iPad: Safari beendet Seiten, die zu viel belegen).
// 1. Beim Laden nur wenige Dateien gleichzeitig auspacken. 2. Was in der Grafikkarte liegt, braucht im Hauptspeicher keine zweite Kopie.
// Geht das Bild der Grafikkarte verloren, laedt main.js die Seite ohnehin neu; darum muss nichts ein zweites Mal hochgeladen werden.
const TOUCH = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1;
/** so viele Innenraeume bleiben fertig liegen */
export const RAEUME = TOUCH ? 1 : 2, KNAPP = TOUCH;
/** Tor: hoechstens n Aufgaben zugleich, die anderen warten der Reihe nach */
export function tor(n) {
  let frei = n; const L = [], los = () => { while (frei > 0 && L.length) { frei--; const [f, ok, no] = L.shift(); Promise.resolve().then(f).then(ok, no).finally(() => { frei++; los(); }); } };
  return f => new Promise((ok, no) => { L.push([f, ok, no]); los(); });
}
/** Bild einer Textur nach dem Hochladen vergessen; needsUpdate darf danach nicht mehr gesetzt werden */
export function einmal(t) { t.onUpdate = () => { t.onUpdate = null; const i = t.source.data; if (i) t.source.data = { width: i.width, height: i.height }; }; return t; }
const weg = function () { this.array = null; };
/** Eckpunkte nach dem Hochladen vergessen: nur fuer Netze, die danach niemand mehr liest oder aendert */
export function nurKarte(g, index = true) { if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox(); /* spaeter ist nichts mehr zum Rechnen da */ for (const k in g.attributes) { const a = g.attributes[k]; if (!a.isInterleavedBufferAttribute) a.onUpload(weg); } if (index) g.index?.onUpload(weg); return g; }
