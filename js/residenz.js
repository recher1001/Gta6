// Drachenresidenz am Flughafen München: grosser Drachenpalast (tools/make_residenz.py), Garten mit Pagode, und die Startroehre, in der der Komet zum Flugzeug wird (js/startroehre.js). Modelle: residenz.json, china3/china4 (Pagode, Teichgarten), drachentor.json.
import * as M from './world_map.js';
import { werfer } from './leitstelle.js';
const Y = 4.4, PI = Math.PI;
export const RESIDENZ = { id: 'fort_drache', x: 1000, z: -1184, y: Y, d: -1, s: 1 };
/** Startroehre: laeuft neben dem Haus nach Sueden, dann ueber die Mauer hinaus. a: Eingang, b: Beginn der Rampe, c: Luke */
export const ROEHRE = { x: 1040, a: -1220, b: -1108, c: -1040, y: Y, hw: 5.6 };
export const rampe = z => { const t = Math.max(0, Math.min(1, (z - ROEHRE.b) / (ROEHRE.c - ROEHRE.b))); return Y + .06 + 10.4 * (t * t * (3 - 2 * t) * .55 + t * t * .45); };
/** Palast mit Terrasse, Tuermen, Mauer und Vorhof: Kollision, Wege und Licht. Masse wie in tools/make_residenz.py (vorn -z) */
function palast({ put, lampsAt, flach, frei }, { x: X, z: Z, y }) {
  const K = (a, b, c, d, u, o) => M.addBox(X + Math.min(a, c), Z + Math.min(b, d), X + Math.max(a, c), Z + Math.max(b, d), y + u, y + o), P = (a, b, w, u, h) => M.addPost(X + a, Z + b, w, y + u, h, { thin: 1 }), deck = (a, b, c, d, h) => M.addDeck(X + Math.min(a, c), Z + b, X + Math.max(a, c), Z + d, y + h), l = (a, h, b, w = 0) => lampsAt.push([X + a, y + h, Z + b, w, w ? 0 : 1]), W = 28.2;
  for (const k of ['resihalle', 'resigarten', 'resitor', 'china3', 'china4']) put(k, X, y, Z, 0, 1);
  // Thronhalle, drei Daecher, Terrasse mit Treppen vorn und hinten
  K(-16, -5.8, 16, 8.5, -1, 8.4); K(-19.6, -11, 19.6, 13.8, 8.6, 10.4); K(-13.2, -6, 13.2, 8.8, 10.4, 16); K(-16.8, -9.2, 16.8, 12, 16, 17.6); K(-9.2, -4, 9.2, 6.8, 17.6, 23); K(-13, -7.2, 13, 10, 23, 25); K(-7, -2, 7, 4.8, 25, 31); deck(-26.4, -11.5, 26.4, 11.8, 1.2);
  for (let i = 0; i < 5; i++) { const h = 1.2 - (i + 1) * .2; deck(-5.2, -11.7 - (i + 1) * .42, 5.2, -11.5 - i * .42, h); deck(-5.2, 11.8 + i * .42, 5.2, 12 + (i + 1) * .42, h); }
  for (const x of [2.3, 5.8, 9.4, 13.2, 17.2]) for (const q of [-1, 1]) for (const z of [-8.6, 10.4]) P(q * x, z, .4, 1.2, 7);
  for (const q of [-1, 1]) {
    for (const z of [-4.4, -.6, 3.2, 7]) P(q * 17.2, z, .34, 1.2, 7); for (const z of [-11.3, 11.6]) K(q * 5.6, z - .12, q * 26.3, z + .12, 0, 2.15); K(q * 26.1, -11.4, q * 26.35, 11.7, 0, 2.15); K(q * 5.15, -14, q * 5.65, -11.5, -1, 1); K(q * 5.15, 11.8, q * 5.65, 14, -1, 1);
    K(q * 19.9, -1.3, q * 25.3, 4.1, -1, 6.4); K(q * 18.1, -3.1, q * 27.1, 5.9, 6.5, 8); K(q * 20.2, -1, q * 25, 3.8, 8, 12.4); K(q * 18.6, -2.7, q * 26.6, 5.5, 12.5, 14.5); K(q * 21.6, .4, q * 23.6, 2.4, 14.5, 18.5); K(q * 16, -.2, q * 19.9, 3, -1, 4.7); for (const a of [-3.2, 3.2]) for (const b of [-1.8, 4.6]) P(q * 22.6 + a, b, .28, 1.2, 5); P(q * 22.9, -8.5, 1.4, 1.2, 9);
    /* Seitenhalle, Lotusbecken, Loewen, Ehrentor, Mauer */
    K(q * 13.4, -28.4, q * 17.4, -16.1, -1, 4.4); K(q * 12.2, -29.8, q * 18.6, -14.7, 4.7, 6.6); deck(q * 12.8, -29, q * 18, -15.5, .5); for (const z of [-28.6, -24.2, -20.3, -15.9]) P(q * 13.05, z, .22, .5, 4); K(q * 4.6, -30, q * 10.4, -17, -.5, .47); K(q * 6.85, -15.4, q * 7.95, -14, 0, 1.9); K(q * 4.5, -38.4, q * 5.9, -36.5, 0, 2.7); P(q * 3.6, -35, .72, 0, 7); P(q * 8.2, -35, .72, 0, 6);
    K(q * 8.8, -35.24, q * W, -34.76, -1, 2.9); K(q * 3.6, -35.3, q * 8.4, -34.7, 3.9, 6.7); for (const z of [-26, -19]) P(q * 11.7, z, .7, 0, 1.9); for (const z of [-35, 48]) K(q * (W - 1.1), z - 1.1, q * (W + 1.1), z + 1.1, -1, 5.4); for (const z of [-31.5, -23.5, -15.6]) { P(q * 3.7, z, .35, 0, 2); l(q * 3.7, 1.6, z); }
    l(q * 9.4, 5.6, -10.4); for (const z of [-1.8, 4.6]) l(q * 26, 4.4, z); l(q * 22.9, 9.6, -8.5, 3); l(q * 12, 3, -22); l(q * 2, 4.2, -36); l(q * 14, 9.4, -11.6, 3); l(q * 11, 17, -9, 3); l(q * 22.6, 13.4, -3.2, 3);
    K(q * 19.8, 18, q * 26.4, 45, -.5, .5); for (let i = 0; i < 12; i++) { const h = .5 + .9 * Math.sin(Math.PI * (i + .5) / 12), a = 19.3 + 7.6 * i / 12; deck(q * a, 30.4, q * (a + .68), 32.6, h); } for (const z of [22.5, 41]) l(q * 23.1, 1.6, z);
  }
  K(W - .24, -35.2, W + .24, 48.2, -1, 2.9); K(-W - .24, -35.2, -W + .24, 13.6, -1, 2.9); K(-W - .24, 17.8, -W + .24, 48.2, -1, 2.9); K(-W - .4, 13.2, -W + .4, 18.2, 4.4, 6); l(-W, 3.8, 15.7);
  K(-W, 47.76, W, 48.24, -1, 2.9); K(-3.6, -35.3, 3.6, -34.7, 5.3, 8.1); P(0, -20.5, 1.15, 0, 2.5); l(0, 30.4, 1.4, 3); l(0, 4.4, 12.6);
  /* Pagode, Pavillon, Bogenbruecke, Laternen im Garten (china3, china4) */
  P(11.2, 38.5, 5, -.5, 1.4); P(11.2, 38.5, 3.5, .9, 24); for (let k = 0; k < 8; k++) { const w = k * PI / 4; if (k % 2) l(11.2 + Math.cos(w) * 4.8, 3.4, 38.5 + Math.sin(w) * 4.8); P(-13.2 + Math.cos(w) * 2.6, 28.6 + Math.sin(w) * 2.6, .2, .4, 3.2); } deck(-16.3, 25.5, -10.1, 31.7, .4); P(-13.2, 28.6, .8, .4, .8); l(-13.2, 3, 28.6);
  for (let i = 0; i < 20; i++) { const x = -16.4 + 18.8 * i / 20 + .47; deck(x - .5, 36, x + .5, 38, .25 + 1.75 * Math.pow(Math.max(0, Math.cos((x + 7) / 9.6 * PI / 2)), 1.3)); }
  for (const [x, z] of [[2.8, 35.2], [-9.5, 27.6], [4.8, 45.6], [-10.5, 12.2], [10.5, 12.2], [-10.5, 25.4], [10.5, 25.4]]) { P(x, z, .35, 0, 2); l(x, 1.6, z); } for (const [x, z] of [[-16.6, 44.6], [1.2, 45], [3.4, 30.5], [-16.8, 22.5], [16.6, 24.5], [16.4, 30.6], [-17, -32.4], [17, -32.4], [-17.3, -12.8], [17.3, -12.8]]) P(x, z, .25, 0, 4); for (const [x, z, w] of [[-2.2, 44.2, 1.4], [4.6, 41.5, 1.1], [-15.8, 35.6, 1]]) P(x, z, w, 0, 1.3);
  // Wege und Badebecken hinter der Halle
  const f = (a, b, c, d) => flach(X + a, Z + b, X + c, Z + d, y + .055); f(-8, -38.2, 8, -34); f(-27.8, -34.6, 27.8, -11.5); f(-15, 13.9, 15, 14.5); f(-27.8, 11.8, -5.2, 13.9); f(5.2, 11.8, 27.8, 13.9); f(-28.6, 13.9, -15, 17.6); f(15, 13.9, 27.8, 17.6); f(-9.5, 23.5, 9.5, 27); f(6, 26.9, 9, 34); f(-19.6, 17.6, -18, 45); f(18, 17.6, 19.6, 45); f(-27.8, -11.5, -26.4, 11.8); f(26.4, -11.5, 27.8, 11.8);
  for (const q of [-1, 1]) { f(Math.min(q * 8, q * 15), 14.5, Math.max(q * 8, q * 15), 23.5); for (const z of [16.4, 19, 21.6]) put('lounger', X + q * 11.5, y + .04, Z + z, q > 0 ? -PI / 2 : PI / 2); } put('pool', X, y + .07, Z + 19, 0); M.addPool('pool', X, Z + 19, 0, y + .07); l(0, 1.2, 19);
  for (let a = -28; a <= 28; a += 8) for (let b = -40; b <= 48; b += 8) frei.push([X + a, Z + b, 7]);
}
export function residenz({ put, flach, lampsAt, frei, parking, T, mast }) {
  const V = RESIDENZ, X = V.x, Z = V.z; palast({ put, lampsAt, flach, frei }, V); M.addKahl(X - 29.5, Z - 40, X + 29.5, Z + 49); flach(X - 4, -1229.7, X + 4, Z - 38, Y + .06);
  // ---- Drachengarten im Westen: Pagode, Teiche des Hauses als Spiegel, Kirschbaeume, Laternen
  const gx = 953, gz = -1176; put('china3', gx - 11.2 * 1.25, Y, gz - 38.5 * 1.25, 0, 1.25); M.addPost(gx, gz, 6.2, Y - .5, 1.7); M.addPost(gx, gz, 4.4, Y + 1, 30); frei.push([gx, gz, 9]); flach(gx - 9, gz - 9, gx + 9, gz + 9, Y + .05); flach(gx - 1.6, -1228, gx + 1.6, gz - 9, Y + .05); flach(gx + 9, gz - 1.4, gx + 13, gz + 9.1, Y + .05); flach(gx + 10, gz + 6.3, X - 26, gz + 9.1, Y + .052); lampsAt.push([gx, Y + 34, gz, 3]);
  for (let k = 0; k < 8; k++) { const a = k * PI / 4 + .39, x = gx + Math.cos(a) * 14, z = gz + Math.sin(a) * 14; if (Math.abs(x - gx) < 3 || Math.abs(z - gz) < 3) continue; put('kirsche1', x, T(x, z) - .05, z, k, 1.1); M.addPost(x, z, .32, Y, 4, { thin: 1 }); frei.push([x, z, 4]); } for (const [x, z] of [[gx - 7, gz - 7], [gx + 7, gz - 7], [gx - 7, gz + 7], [gx + 7, gz + 7], [gx - 3, -1222], [gx + 3, -1222], [gx - 3, -1204], [gx + 3, -1204]]) { put('steinlat', x, Y, z, 0, 1.1); M.addPost(x, z, .35, Y, 2, { thin: 1 }); lampsAt.push([x, Y + 1.5, z]); }
  put('pool', gx, Y + .07, gz + 34, 0); M.addPool('pool', gx, gz + 34, 0, Y + .07); flach(gx - 15, gz + 40, gx + 15, gz + 43, Y + .055); flach(gx - 15, gz + 25, gx + 15, gz + 28, Y + .055); flach(gx - 15, gz + 28, gx - 8, gz + 40, Y + .055); flach(gx + 8, gz + 28, gx + 15, gz + 40, Y + .055); flach(gx - 1.6, gz + 9, gx + 1.6, gz + 25, Y + .05); lampsAt.push([gx, Y + 1.2, gz + 34, 0, 1]); for (const q of [-1, 1]) for (const z of [30, 34, 38]) put('lounger', gx + q * 11.5, Y + .06, gz + z, q > 0 ? -PI / 2 : PI / 2); frei.push([gx, gz + 34, 17]);
  // ---- Startroehre
  const R = ROEHRE; for (let z = R.a + 4; z < R.b; z += 8) put('roehre', R.x, Y, z, 0); put('roehrrampe', R.x, Y, R.b, PI); put('roehrtor', R.x, Y, R.a - .4, PI); M.addKahl(R.x - 7, R.a - 2, R.x + 7, R.c + 4);
  for (const q of [-1, 1]) { M.addBox(R.x + q * 5.9 - .4, R.a, R.x + q * 5.9 + .4, R.b, Y - 1, Y + 5); M.addBox(R.x + q * 4 - 1, R.a, R.x + q * 4 + 1, R.b, Y + 5.4, Y + 7); M.addBox(R.x + q * 5.9 - .4, R.b, R.x + q * 5.9 + .4, R.c, Y - 1, Y + 15); M.addBox(R.x + q * 8.2 - 1.6, R.a - 2.6, R.x + q * 8.2 + 1.6, R.a + 1.8, Y - 1, Y + 7.4); } M.addBox(R.x - 3, R.a, R.x + 3, R.b, Y + 6.2, Y + 7); for (let z = R.b; z < R.c - 1; z += 8.5) M.addBox(R.x - 5.5, z, R.x + 5.5, z + 8.5, rampe(z + 8.5) + 6.4, rampe(z + 8.5) + 7.2);
  flach(R.x - 5.5, -1229.7, R.x + 5.5, R.a, Y + .06); flach(X + 13, -1229.7, R.x - 5.5, Z - 38, Y + .06); for (let z = R.a + 6; z < R.b; z += 16) lampsAt.push([R.x, Y + 5.6, z, 0, 1]); for (let z = R.b + 10; z < R.c; z += 18) lampsAt.push([R.x, rampe(z) + 5.4, z, 0, 1]); for (const q of [-1, 1]) lampsAt.push([R.x + q * 7, Y + 16, R.c, 3]);
  for (let z = R.a; z <= R.c; z += 8) frei.push([R.x, z, 9]); parking.push({ x: X + 24, z: -1225, y: Y, yaw: PI / 2, p: .95 }); mast(X - 23, -1228, 0); werfer({ put, flach, lampsAt, frei });
}
