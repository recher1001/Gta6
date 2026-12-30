// Drachenresidenz am Flughafen München: Schwesterhaus der Villa Goldener Drache, Garten mit Pagode, und die Startroehre, in der der Komet zum Flugzeug wird (js/startroehre.js). Modelle: china (js/villeninsel.js), drachentor.json.
import * as M from './world_map.js';
import { chinabau } from './villeninsel.js'; import { werfer } from './leitstelle.js';
const Y = 4.4, PI = Math.PI;
export const RESIDENZ = { id: 'fort_drache', x: 1000, z: -1184, y: Y, d: -1, s: 1 };
/** Startroehre: laeuft neben dem Haus nach Sueden, dann ueber die Mauer hinaus. a: Eingang, b: Beginn der Rampe, c: Luke */
export const ROEHRE = { x: 1040, a: -1220, b: -1108, c: -1040, y: Y, hw: 5.6 };
export const rampe = z => { const t = Math.max(0, Math.min(1, (z - ROEHRE.b) / (ROEHRE.c - ROEHRE.b))); return Y + .06 + 10.4 * (t * t * (3 - 2 * t) * .55 + t * t * .45); };
export function residenz({ put, flach, lampsAt, frei, parking, T, mast }) {
  const V = RESIDENZ, X = V.x, Z = V.z; chinabau({ put, lampsAt, flach, frei, parking }, V); M.addKahl(X - 19, Z - 40, X + 19, Z + 48); flach(X - 4, -1229.7, X + 4, Z - 38, Y + .06);
  // ---- Drachengarten im Westen: Pagode, Teiche des Hauses als Spiegel, Kirschbaeume, Laternen
  const gx = 953, gz = -1176; put('china3', gx - 11.2 * 1.25, Y, gz - 38.5 * 1.25, 0, 1.25); M.addPost(gx, gz, 6.2, Y - .5, 1.7); M.addPost(gx, gz, 4.4, Y + 1, 30); frei.push([gx, gz, 9]); flach(gx - 9, gz - 9, gx + 9, gz + 9, Y + .05); flach(gx - 1.6, -1228, gx + 1.6, gz - 9, Y + .05); flach(gx + 9, gz - 1.4, X - 19.4, gz + 1.4, Y + .05); lampsAt.push([gx, Y + 34, gz, 3]);
  for (let k = 0; k < 8; k++) { const a = k * PI / 4 + .39, x = gx + Math.cos(a) * 14, z = gz + Math.sin(a) * 14; if (Math.abs(x - gx) < 3 || Math.abs(z - gz) < 3) continue; put('kirsche1', x, T(x, z) - .05, z, k, 1.1); M.addPost(x, z, .32, Y, 4, { thin: 1 }); frei.push([x, z, 4]); } for (const [x, z] of [[gx - 7, gz - 7], [gx + 7, gz - 7], [gx - 7, gz + 7], [gx + 7, gz + 7], [gx - 3, -1222], [gx + 3, -1222], [gx - 3, -1204], [gx + 3, -1204]]) { put('steinlat', x, Y, z, 0, 1.1); M.addPost(x, z, .35, Y, 2, { thin: 1 }); lampsAt.push([x, Y + 1.5, z]); }
  put('pool', gx, Y + .07, gz + 34, 0); M.addPool('pool', gx, gz + 34, 0, Y + .07); flach(gx - 15, gz + 40, gx + 15, gz + 43, Y + .055); flach(gx - 15, gz + 25, gx + 15, gz + 28, Y + .055); flach(gx - 15, gz + 28, gx - 8, gz + 40, Y + .055); flach(gx + 8, gz + 28, gx + 15, gz + 40, Y + .055); flach(gx - 1.6, gz + 9, gx + 1.6, gz + 25, Y + .05); lampsAt.push([gx, Y + 1.2, gz + 34, 0, 1]); for (const q of [-1, 1]) for (const z of [30, 34, 38]) put('lounger', gx + q * 11.5, Y + .06, gz + z, q > 0 ? -PI / 2 : PI / 2); frei.push([gx, gz + 34, 17]);
  // ---- Startroehre
  const R = ROEHRE; for (let z = R.a + 4; z < R.b; z += 8) put('roehre', R.x, Y, z, 0); put('roehrrampe', R.x, Y, R.b, PI); put('roehrtor', R.x, Y, R.a - .4, PI); M.addKahl(R.x - 7, R.a - 2, R.x + 7, R.c + 4);
  for (const q of [-1, 1]) { M.addBox(R.x + q * 5.9 - .4, R.a, R.x + q * 5.9 + .4, R.b, Y - 1, Y + 5); M.addBox(R.x + q * 4 - 1, R.a, R.x + q * 4 + 1, R.b, Y + 5.4, Y + 7); M.addBox(R.x + q * 5.9 - .4, R.b, R.x + q * 5.9 + .4, R.c, Y - 1, Y + 15); M.addBox(R.x + q * 8.2 - 1.6, R.a - 2.6, R.x + q * 8.2 + 1.6, R.a + 1.8, Y - 1, Y + 7.4); } M.addBox(R.x - 3, R.a, R.x + 3, R.b, Y + 6.2, Y + 7); for (let z = R.b; z < R.c - 1; z += 8.5) M.addBox(R.x - 5.5, z, R.x + 5.5, z + 8.5, rampe(z + 8.5) + 6.4, rampe(z + 8.5) + 7.2);
  flach(R.x - 5.5, -1229.7, R.x + 5.5, R.a, Y + .06); flach(X + 13, -1229.7, R.x - 5.5, Z - 38, Y + .06); for (let z = R.a + 6; z < R.b; z += 16) lampsAt.push([R.x, Y + 5.6, z, 0, 1]); for (let z = R.b + 10; z < R.c; z += 18) lampsAt.push([R.x, rampe(z) + 5.4, z, 0, 1]); for (const q of [-1, 1]) lampsAt.push([R.x + q * 7, Y + 16, R.c, 3]);
  for (let z = R.a; z <= R.c; z += 8) frei.push([R.x, z, 9]); parking.push({ x: X + 24, z: -1225, y: Y, yaw: PI / 2, p: .95 }); mast(X - 23, -1228, 0); werfer({ put, flach, lampsAt, frei });
}
