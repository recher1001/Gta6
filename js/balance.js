// Balance: schneller Einstieg fuer Neue (Startgeld, Stufengeld, Gutschein fuer den ersten guten Wagen) und teure Ziele fuer Reiche (Edellacke im Autohaus, Drachenfeuerwerk)
/** Geld beim allerersten Start */
export const START = 500;
/** Bonus fuer Stufe b: am Anfang kraeftig, spaeter gleichmaessig */
export const stufengeld = b => b <= 10 ? b * 250 : b * 100;
/** Gutschein: der erste Wagen zwischen 2.500 und 15.000 Euro kostet einmal die Haelfte. Gibt den Preis zurueck oder 0 */
export const halb = (W, p) => p >= 2500 && p <= 15000 && !W.records.gut && W.autos.every(o => ['compact', 'roller', 'van'].includes(o.kind)) ? Math.round(p / 200) * 100 : 0;
/** Lacke fuer Reiche: Name, Preis, Farbe. Nur zu sehen, wenn man fuenf Millionen hat */
export const EDEL = [['Lack aus Echtgold', 25e6, [1, .56, .1]], ['Lack aus Rosengold', 60e6, [.93, .36, .27]], ['Lack aus Platin', 150e6, [.86, .88, .92]]];
/** Drachenfeuerwerk: drei grosse Feuerwerke nacheinander */
export const DRACHE = 3e6;
