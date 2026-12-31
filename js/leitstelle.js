// Leitstelle der Inselabwehr auf Isla Fortaleza (Control Center): Gebaeude, Platz, Radar und Raketenwerfer. Modelle: tools/make_abwehr.py. Leben, Raketen und Schaltpult: js/abwehr.js.
import * as M from './world_map.js';
const X = 1394, Z = -1270, Y = 4.4, PI = Math.PI;
/** Schaltpult in der Halle, Radar auf dem Dach und die Werfer rings um die Insel */
export const LEIT = { x: X - 2.5, z: Z, tuer: [X - 9, Z] }, RADAR = { x: X + 4, z: Z + 26 }, WERFER = [[1428, -1190], [1428, -1372], [1108, -1398], [1108, -1148], [950, -1072], [780, -1072], [625, -1300], [742, -1524], [1010, -1526]];
/** wer ankommt oder auftaucht, steht nie in der Leitstelle, sondern draussen auf dem Vorplatz; sonst null */
export const vorLeit = (x, z) => Math.abs(x - X) < 17 && Math.abs(z - Z) < 17 ? { x: X - 24, z: Z + Math.max(-6, Math.min(6, z - Z)) } : null;
export function leitstelle({ put, flach, bau, lampsAt, frei, mast }) {
  const b = bau(X, Z, Y, 1), { K, l } = b; b.stell('leit'); b.stell('leitd'); K(-12, -9, -2, -8.6, -1, 5); K(2, -9, 12, -8.6, -1, 5); K(-2, -9, 2, -8.6, 3.4, 5); K(-12, 8.6, 12, 9, -1, 5); for (const q of [-1, 1]) { K(q * 11.6, -9, q * 12, 9, -1, 5); l(q * 6, 3.6, 0); l(q * 5, 3.4, -11); } K(-14, -13.8, 14, 9, 4.7, 5.5); b.deck(-11.6, -8.6, 11.6, 8.6, .15); b.P(0, 0, 9.6, 5.4, 5); K(-3.2, .6, 3.2, 1.8, 0, 1.15);
  flach(X - 27, Z - 16, X - 9, Z + 16, Y + .055); flach(X - 9, Z - 16, X + 12, Z - 12.4, Y + .055); flach(X - 9, Z + 12.4, X + 12, Z + 16, Y + .055); lampsAt.push([X, Y + 21, Z, 3]); for (const q of [-1, 1]) mast(X - 20, Z + q * 14, q > 0 ? PI : 0);
  frei.push([X, Z, 20], [X - 18, Z, 14]);
  put('radarfuss', RADAR.x, Y, RADAR.z, 0); M.addPost(RADAR.x, RADAR.z, 2.4, Y, 7); frei.push([RADAR.x, RADAR.z, 6]);
}
/** erst wenn der Boden beider Inselhaelften steht */
export function werfer({ put, flach, lampsAt, frei }) { for (const [x, z] of WERFER) { put('flakfuss', x, Y, z, 0); M.addKahl(x - 5, z - 5, x + 5, z + 5); M.addPost(x, z, 2.6, Y - 1, 3.6); frei.push([x, z, 7]); lampsAt.push([x, Y + 4.6, z, 3]); } void flach; }
