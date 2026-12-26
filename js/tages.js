// Tagesaufgaben: jeden Tag drei kleine Ziele, fuer alle Spieler dieselben. Der Stand liegt unter records.tag: d ist der Tag, v der Fortschritt.
import { rng } from './util.js';
import * as M from './world_map.js';
export const LOHN = 500, ALLE = 1500;
const m = v => v >= 1000 ? (v / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km' : Math.floor(v / 10) * 10 + ' m', st = v => String(Math.floor(v));
/** id, Aufgabe, Ziel, Anzeige, Hinweis. Jeden Tag kommt aus jeder Gruppe eine dran. */
const GRUPPEN = [[
  ['auto', 'Fahr 8 Kilometer mit dem Auto', 8000, m, 'Egal wohin und mit welchem Wagen'],
  ['lauf', 'Geh oder lauf einen Kilometer', 1000, m, 'Zu Fuß, in der Stadt oder draußen'],
  ['boot', 'Fahr 2 Kilometer mit dem Boot', 2000, m, 'Boote liegen am Hafen'],
  ['flug', 'Flieg 6 Kilometer', 6000, m, 'Hubschrauber oder Flugzeug'],
  ['schwimm', 'Schwimm 200 Meter', 200, m, 'Zum Beispiel am Safranstrand'],
  ['ski', 'Fahr 600 Meter Ski', 600, m, 'Skier gibt es in Hochfirn']
], [
  ['fisch', 'Fang drei Fische', 3, st, 'Angeln kannst du an den Piers'],
  ['taxi', 'Bring drei Fahrgäste ans Ziel', 3, st, 'Steig in ein Taxi und starte die Schicht'],
  ['rennen', 'Gewinne ein Straßenrennen', 1, st, 'Die Starts siehst du auf der Karte'],
  ['sprung', 'Spring zweimal über 15 Meter weit', 2, st, 'Mit Schwung über eine Stuntrampe'],
  ['flucht', 'Häng die Inselwacht bei 3 Sternen ab', 1, st, 'Versteck dich, bis die Sterne weg sind'],
  ['tempo', 'Fahr 10 Sekunden schneller als 150', 10, v => Math.floor(v) + ' s', 'Am besten auf einer langen geraden Straße']
], [
  ['foto', 'Mach drei Fotos', 3, st, 'Mit der Kamera im Handy'],
  ['gruss', 'Bring fünf Leute zum Mitmachen', 5, st, 'Mach eine Geste, wenn jemand in der Nähe ist'],
  ['haus', 'Geh in vier verschiedene Häuser', 4, st, 'Läden, Cafés und Wohnungen zählen'],
  ['gegend', 'Besuche sechs verschiedene Gegenden', 6, st, 'Der Name steht beim Ankommen im Bild']
]];
export const heute = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
/** die drei Aufgaben eines Tages; (fast) nie dieselbe wie am Tag davor */
export function plan(tag) { return GRUPPEN.map((G, i) => { const wahl = t => Math.floor(rng(t * 131 + i * 7 + 5)() * G.length); let a = 0; /* von einem festen Tag aus, damit alle dasselbe sehen */ const von = tag - tag % 16; for (let t = von; t <= tag; t++) { const n = wahl(t); a = t > von && n === a ? (n + 1) % G.length : n; } const [id, t, ziel, zeig, tipp] = G[a]; return { id, t, ziel, zeig, tipp }; }); }
export class Tages {
  constructor(W) { this.W = W; this.L = []; this.tag = 0; this.orte = new Set(); this.haeuser = new Set(); this.ut = 0; this.sn = {}; }
  /** Stand von heute; ein neuer Tag faengt bei null an */
  get v() { const R = this.W.records, d = this.tag; if (R.tag?.d !== d || !Array.isArray(R.tag.v) || R.tag.v.length !== 3) R.tag = { d, v: [0, 0, 0] }; return R.tag.v; }
  neu() { const d = heute(); if (d === this.tag) return; this.tag = d; this.L = plan(d); this.orte.clear(); this.haeuser.clear(); }
  /** etwas ist passiert: n dazuzaehlen, wenn es heute gefragt ist */
  tat(id, n = 1) {
    const W = this.W, i = this.L.findIndex(a => a.id === id); if (i < 0 || W.title || !(n > 0)) return; const v = this.v, a = this.L[i]; if (v[i] >= a.ziel) return; v[i] = Math.min(a.ziel, Math.round((v[i] + n) * 100) / 100); if (v[i] < a.ziel) return;
    const alle = this.L.every((b, k) => v[k] >= b.ziel), g = LOHN + (alle ? ALLE : 0); W.cash += g; W.earn(alle ? 120 : 50); W.audio.good(); W.later(.8, () => W.hud.banner(alle ? 'Alles für heute!' : 'Tagesaufgabe', `${a.t} · ${g.toLocaleString('de-DE')} €`)); W.save(0);
  }
  update(dt) {
    const W = this.W, P = W.player; if ((this.ut -= dt) < 0) { this.ut = 1; this.neu(); if (!W.title && !W.raum.an && !W.mis.cine && W.hud.an) { const o = W.hud.an.split(', ').pop(); if (!this.orte.has(o)) { this.orte.add(o); this.tat('gegend'); } } const a = W.raum.an?.s; if (a && !this.haeuser.has(a)) { this.haeuser.add(a); this.tat('haus'); } }
    const nah = this.px !== undefined ? Math.hypot(P.x - this.px, P.z - this.pz) : 0; this.px = P.x; this.pz = P.z; const j = W.job?.n || 0; if (j > (this.j || 0)) this.tat('taxi', j - (this.j || 0)); this.j = j;
    if (W.title || W.mis.cine || P.dead || P.ride || W.resp || nah > 130 * dt + .5) return; const c = P.car; if (!c) { if (P.state === 'foot' && P.h.anim === 'move') this.sammle('lauf', nah); else if (P.state === 'swim') this.sammle('schwimm', nah); else if (P.state === 'ski') this.sammle('ski', nah); return; }
    if (c.boat) this.sammle('boot', nah); else if (c.plane || c.heli) { if (c.y > M.groundH(c.x, c.z, c.y) + 4) this.sammle('flug', nah); } else { this.sammle('auto', nah); if (c.v > 150 / 3.6) this.sammle('tempo', dt); }
  }
  /** kleine Stuecke erst sammeln, dann zaehlen */
  sammle(id, n) { const s = this.sn; s[id] = (s[id] || 0) + n; if (s[id] >= (id === 'tempo' ? .5 : 5)) { this.tat(id, s[id]); s[id] = 0; } }
}
/** Seite im Handy */
export function seite(W, n, el, row) {
  const T = W.tages; T.neu(); const v = T.v, fertig = T.L.every((a, i) => v[i] >= a.ziel), rest = 24 - new Date().getHours();
  n.append(el('p', 'text', fertig ? 'Für heute hast du alles geschafft. Morgen gibt es drei neue Aufgaben.' : `Jede Aufgabe bringt ${LOHN} €, alle drei zusammen noch ${ALLE.toLocaleString('de-DE')} € dazu. Neue gibt es ${rest > 1 ? `in ${rest} Stunden` : 'bald'}.`));
  T.L.forEach((a, i) => { const voll = v[i] >= a.ziel, z = row(a.t, voll ? 'Geschafft' : a.tipp, () => { }, 1); z.classList.add('fort', 'tag'); if (voll) z.classList.add('voll'); z.querySelector('b').append(el('span', '', voll ? '' : `${a.zeig(v[i])} von ${a.zeig(a.ziel)}`)); const l = el('i'); l.style.setProperty('--v', `${v[i] / a.ziel * 100}%`); z.append(l); });
}
