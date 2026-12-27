// Hafenrundfahrt mit dem Ausflugsboot "Seeschwalbe": Gaeste am Anleger abholen, an den Sehenswuerdigkeiten vorbeifahren, sanft anlegen. Start mit Q im Stand am Anleger.
import { Human, randomLook } from './humans.js';
import { fest } from './vehicles.js';
import { STEGE } from './kanal.js';
import * as M from './world_map.js';
import { dist2, clamp } from './util.js';
const R = Math.random, pick = a => a[R() * a.length | 0], _o = {}, TYP = ['m1', 'm2', 'm3', 'm4', 'f1', 'f2', 'f3'];
/** Sitzplaetze im Boot [quer, hoch, laengs] */
export const PLATZ = [[-1.2, .5, -.9], [1.2, .5, -.9], [-1.2, .5, .1], [1.2, .5, .1], [-1.2, .5, 1.1], [1.2, .5, 1.1], [-1.2, .5, -1.9], [1.2, .5, -1.9]];
const HALT = [
  { x: -1171, z: -14, r: 13, n: 'Sombrabogen', s: '„Und hier fahren wir unter dem Sombrabogen durch. Bitte Köpfe einziehen!“' },
  { x: -1000, z: -22, r: 17, n: 'Marina Brisa', s: '„Links die Marina Brisa. Wer hier ein Boot liegen hat, muss nicht mehr arbeiten.“' },
  { x: -972, z: -108, r: 18, n: 'Leuchtfeuer', s: '„Das rot-weiße Leuchtfeuer bringt jeden Kapitän sicher nach Hause.“' },
  { x: -1030, z: -190, r: 28, n: 'Blick auf Isla Sombra', s: '„Drüben liegt Isla Sombra. Jetzt bitte alle fürs Foto lächeln!“' }
];
export class Rundfahrt {
  constructor(W) { this.W = W; this.d = null; }
  frei(c) { const W = this.W; return c.kind === 'ausflug' && c.v < 2 && c.hp > 0 && !(W.mis.cur || W.job || W.side.street.r || W.act.level || W.act.slave || W.fangen.an || W.wett?.an || W.raum.an || W.streife?.d || W.liefer?.d || W.luft?.an() || W.angeln?.a); }
  aktion(c) { const d = this.d; if (d) return c === d.c && c.v < 2 ? { t: 'Rundfahrt beenden', f: () => this.aus(1) } : null; return this.frei(c) ? { t: 'Hafenrundfahrt anbieten', f: () => this.los(c) } : null; }
  los(c) { this.d = { c, n: 0, sum: 0, weg: 0, g: [], alt: [] }; this.W.audio.click(); this.warten(); }
  /** Gaeste stellen sich an den naechsten Anleger der Suedseite */
  warten() { const d = this.d, S = STEGE.filter(s => s.s > 0).sort((a, b) => dist2(a.x, a.z, d.c.x, d.c.z) - dist2(b.x, b.z, d.c.x, d.c.z))[0]; d.st = 'holen'; d.s = S; d.l = 0; d.ruhe = 1; const n = 6 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const x = S.x - 3.6 + i * 1.02, z = S.z - 1.1 - (i % 2) * .7, h = this.W.humans.add(new Human(pick(TYP), x, M.groundH(x, z, 1.2), z, Math.PI + (R() - .5) * .9, randomLook(R))); d.g.push(h); } }
  raus(L) { for (const h of L) this.W.humans.remove(h); L.length = 0; }
  aus(zahl, t) { const W = this.W, d = this.d; if (!d) return; this.raus(d.g); this.raus(d.alt); this.d = null; W.hud.markers = []; W.hud.goal(''); W.hud.timer(null); if (t || zahl && d.n) W.hud.toast(t || `Feierabend, Kapitän! ${d.n} ${d.n === 1 ? 'Rundfahrt' : 'Rundfahrten'}, ${d.sum} € verdient.`, 5); if (d.n) W.save(0); }
  update(dt) {
    const d = this.d; if (!d) return; const W = this.W, P = W.player, c = d.c; if (W.mis.cur || W.title) return this.aus(0); if (P.dead || W.resp || c.hp <= 0 || c.sunk || c.gone) return this.aus(1, `Die Rundfahrt ist vorbei. ${d.sum} € verdient.`); if (W.act.level) return this.aus(1, 'Die Gäste wollen nicht mit der Inselwacht um die Wette fahren.');
    d.weg = P.car === c ? 0 : d.weg + dt; if (d.weg > 30 || P.car && P.car !== c) return this.aus(1);
    const S = d.s, am = P.car === c && c.v < 1.8 && Math.abs(c.x - S.x) < 9 && Math.abs(c.z - (S.z - 5.6)) < 5.5;
    // Aufprall verdirbt die Stimmung
    if (d.st === 'fahrt' || d.st === 'zurueck') { const dv = (d.v || 0) - c.v; d.v = c.v; if (dv > 2.2 && dv / Math.max(dt, .01) > 25) { d.ruhe = Math.max(0, d.ruhe - clamp(dv / 14, .15, .5)); W.hud.toast(pick(['„Hilfe, mein Eis!“', '„Haben Sie überhaupt einen Bootsführerschein?“', '„Ich will sofort an Land!“']), 3); } for (let i = 0; i < d.g.length; i++) this.sitz(d.g[i], i); }
    if (d.st === 'holen') { W.hud.markers = [{ x: S.x, z: S.z - 5.6, ring: 5 }]; W.hud.goal('Leg am <b>Anleger</b> an', d.n ? `${d.n} gefahren, ${d.sum} €` : `${d.g.length} Gäste warten`); d.l = am ? d.l + dt : 0; if (d.l > 1.4) { d.st = 'fahrt'; d.k = 0; d.v = 0; W.audio.door(); W.hud.toast(`${d.g.length} Gäste an Bord. Fahr ruhig, dann gibt es Trinkgeld.`, 4); } }
    else if (d.st === 'fahrt') { const h = HALT[d.k]; W.hud.markers = [{ x: h.x, z: h.z, ring: 7 }]; W.hud.goal(`Zeig den Gästen: <b>${h.n}</b>`, this.laune()); if (dist2(c.x, c.z, h.x, h.z) < h.r) { W.hud.sub?.('', ''); W.hud.toast(h.s, 5); W.audio.click(); if (++d.k >= HALT.length) d.st = 'zurueck'; } }
    else { W.hud.markers = [{ x: S.x, z: S.z - 5.6, ring: 5 }]; W.hud.goal('Bring die Gäste zurück zum <b>Anleger</b>', this.laune()); d.l = am ? d.l + dt : 0; if (d.l > 1) { const n = d.g.length, lohn = Math.round(n * (20 + 18 * d.ruhe)); W.cash += lohn; W.earn(18); d.n++; d.sum += lohn; W.audio.coin(); W.hud.toast(`${d.ruhe > .8 ? '„Wunderschön war das!“' : d.ruhe > .4 ? '„Ganz nett, aber etwas ruppig.“' : '„Nie wieder!“'} ${lohn} € verdient.`, 5); this.raus(d.alt); d.alt = d.g; d.g = []; d.alt.forEach((h, i) => { h.anim = 'idle'; h.tilt = h.tiltT = h.roll = 0; h.x = S.x - 3.6 + i * 1.02; h.z = S.z - 1.2; h.y = M.groundH(h.x, h.z, 1.2); h.yaw = 0; h.ziel = 0; }); d.at = 9; W.save(0); this.warten(); } }
    // die alten Gaeste gehen ueber die Treppe an Land
if (d.alt.length) { d.at -= dt; for (const h of d.alt) { const w = [[S.x - 8.5, S.z - 1.1], [S.x - 8.5, S.z + 6], [S.x - 30, S.z + 6.6]][h.ziel]; if (!w) { h.anim = 'idle'; h.speed = 0; continue; } const e = dist2(h.x, h.z, ...w), v = Math.min(e, 1.35 * dt); if (e < .12) { h.ziel++; continue; } h.yaw = Math.atan2(w[0] - h.x, w[1] - h.z); h.x += Math.sin(h.yaw) * v; h.z += Math.cos(h.yaw) * v; h.speed = h.sv = 1.35; h.anim = 'walk'; const t = S.x - 6 - h.x, g = h.z > S.z - .02 ? 2.54 : t > 2 ? 2.2 : t > 1 ? 1.8 : t > 0 ? 1.4 : 1; h.y += clamp(g - h.y, -2 * dt, 2 * dt); } if (d.at < 0 && dist2(P.x, P.z, S.x, S.z) > 40 || d.at < -20) this.raus(d.alt); }
  }
  laune() { const r = this.d.ruhe; return r > .8 ? 'Stimmung: bestens' : r > .4 ? 'Stimmung: na ja' : 'Stimmung: seekrank'; }
  sitz(h, i) { const p = PLATZ[i]; h.anim = 'sit'; h.speed = h.sv = 0; fest(this.d.c, h, ...p); }
}
