// Sehenswuerdigkeiten: Wer sie im Fotomodus aufnimmt, bekommt eine Belohnung. Steht im Spielstand unter records.motive.
import { dist2 } from './util.js';
import * as M from './world_map.js';
import { P as L } from './city.js';
import { FEST } from './oktoberfest.js';
import { NEUSCH } from './neuschwanstein.js';
import { SCHLOSS } from './schloss.js';
import { VILLA } from './villa.js'; import { INSEL } from './festung.js';
import { baum } from './schnee.js';
const H = (x, z, h) => M.groundH(x, z) + h;
export const LOHN = 300, ALLE = 5000;
let liste = null;
/** id, Name, Hinweis, Punkt in der Mitte, groesste Entfernung, eigene Dicke (so nah am Punkt darf etwas im Weg sein) */
export const motive = () => liste ||= [
  ['leucht', 'Leuchtturm', 'Ganz im Osten auf der Klippe', L.lightTop.x, L.lightTop.y - 6, L.lightTop.z, 150, 9],
  ['turm', 'Glockenturm der Altstadt', 'Am großen Platz', L.turm.x, H(L.turm.x, L.turm.z, 26), L.turm.z, 110, 6],
  ['kran', 'Hafenkran', 'Er überragt die Schiffe', -205, 26, 456, 140, 16],
  ['rad', 'Riesenrad', 'Auf dem Oktoberfest', FEST.rad[0], H(FEST.rad[0], FEST.rad[1], 16), FEST.rad[1], 170, 14],
  ['bruecke', 'Meerbrücke', 'Zwischen Port Safran und Brisa Nova', -787, 40, 200, 280, 30],
  ['stern', 'Sternwarte', 'Oben am Kraterrand', L.crater.x - 26, H(L.crater.x - 26, L.crater.z + 4, 4), L.crater.z + 4, 80, 9],
  ['villa', 'Villa am Hang', 'Hoch über der Stadt', VILLA.x, VILLA.y + 9, VILLA.z, 200, 14],
  ['festung', 'Alte Festung', 'Auf der Isla Sombra', L.fort.x, H(L.fort.x, L.fort.z, 7), L.fort.z, 150, 30],
  ['baum', 'Lichterbaum', 'Auf dem Dorfplatz von Hochfirn', baum.x, H(baum.x, baum.z, 6), baum.z, 70, 5],
  ['see', 'Spiegelsee', 'Der See in Firnland', M.FIRN.lake.x, M.FIRN.lake.y + .5, M.FIRN.lake.z, 58, 2],
  ['neusch', 'Schloss Neuschwanstein', 'Auf dem Felsen über Firnland', NEUSCH.x, NEUSCH.y + 22, NEUSCH.z, 260, 48],
  ['residenz', 'Residenz Firnhorn', 'Ganz oben am Schneeberg', SCHLOSS.x, SCHLOSS.y + 14, SCHLOSS.z, 220, 45],
  ['insel', 'Isla Fortaleza', 'Die Festungsinsel weit draußen im Nordosten', INSEL.haus.x, INSEL.y + 12, INSEL.haus.z, 260, 42]
].map(([id, n, t, x, y, z, r, dick]) => ({ id, n, t, x, y, z, r, dick }));
export const hat = (W, id) => (W.records.motive || []).includes(id);
/** ist das Motiv auf dem Bild gut zu sehen? Nah genug, nicht am Rand, nichts davor */
export function drauf(W, m, v = W.cam.position.clone()) {
  const c = W.cam.position, dx = m.x - c.x, dy = m.y - c.y, dz = m.z - c.z, d = Math.hypot(dx, dy, dz); if (d > m.r * Math.min(2, 50 / W.cam.fov) || d < 4 || W.raum.an) return false; v.set(m.x, m.y, m.z).project(W.cam); if (v.z > 1 || Math.abs(v.x) > .8 || Math.abs(v.y) > .85) return false;
  const frei = d - m.dick; if (frei > 0 && M.ray(c.x, c.y, c.z, dx / d, dy / d, dz / d, frei) < frei - .1) return false; for (let k = 1; k < 24; k++) { const f = k / 24 * frei / d; if (frei > 0 && M.terrainH(c.x + dx * f, c.z + dz * f) > c.y + dy * f) return false; } return true;
}
/** nach dem Ausloesen: neue Motive eintragen und belohnen; gibt die Namen zurueck */
export function pruefe(W) {
  const neu = motive().filter(m => !hat(W, m.id) && drauf(W, m)); if (!neu.length) return null; const R = W.records; R.motive = [...(R.motive || []), ...neu.map(m => m.id)]; const alle = motive().every(m => hat(W, m.id)), g = LOHN * neu.length + (alle ? ALLE : 0); W.cash += g; W.earn(40 * neu.length); W.audio.good(); W.save(0);
  return `${neu.map(m => m.n).join(' und ')} im Bild! ${g.toLocaleString('de-DE')} €${alle ? '. Alle Sehenswürdigkeiten geschafft!' : `, ${R.motive.length} von ${motive().length}`}`;
}
/** Seite im Handy */
export function seite(W, n, el, row, S, frei) {
  const P = W.player; n.append(el('p', 'text', `Fotografiere die Sehenswürdigkeiten der Inseln. Jede bringt ${LOHN} €, alle zusammen noch einmal ${ALLE.toLocaleString('de-DE')} €.`)); for (const m of motive()) { const da = hat(W, m.id), d = dist2(m.x, m.z, P.x, P.z); const z = row(m.n, da ? 'Fotografiert' : `${m.t}, ${d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d) + ' m'}`, () => { W.way = { x: m.x, z: m.z }; W.updRoute(); S.close(); W.hud.toast(`Route gesetzt: ${m.n}`, 3); }, da || !frei); if (da) z.classList.add('voll'); }
}
