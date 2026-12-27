// Auftraege in der Luft: Ringfluege auf Zeit und Luftrettung mit dem Hubschrauber. Beides startet im stehenden Fluggeraet.
import * as M from './world_map.js';
import { Human } from './humans.js';
import { PADS } from './heli.js';
import { dist2, clamp, fmtTime } from './util.js';
const R = Math.random, S = M.STRIP;
/** Strecken: Punkte x, z und Hoehe ueber dem Boden (ueber Wasser ueber dem Meer) */
export const FLUG = [
  { id: 'kueste', n: 'Küstenflug', p: [[-820, -380, 60], [-790, -40, 75], [-790, 200, 95], [-640, 420, 55], [-380, 610, 40], [-60, 640, 35], [230, 560, 40], [480, 380, 60], [690, 60, 60], [800, -170, 55]] },
  { id: 'krater', n: 'Kraterrunde', p: [[-500, 330, 70], [-330, 90, 80], [-60, -60, 60], [150, -180, 70], [240, -400, 60], [60, -560, 55], [-180, -480, 60], [-240, -260, 60], [-120, -90, 70]] },
  { id: 'firn', n: 'Gipfelflug', p: [[-520, -640, 80], [-250, -860, 70], [-40, -1010, 55], [90, -1130, 50], [230, -1230, 45], [120, -1380, 60], [-140, -1300, 60], [-300, -1080, 70], [-560, -800, 80]] }];
const MED = ['Gold', 'Silber', 'Bronze'], GELD = [900, 500, 250];
/** Einsatzorte der Luftrettung: x, z, Ort, was passiert ist */
const NOT = [[-16, -205, 'am Kraterrand', 'Wanderer mit verstauchtem Fuß'], [728, -128, 'am Leuchtturm', 'Fotografin von der Mauer gefallen'], [150, -375, 'auf der Bergstraße', 'Radfahrer gestürzt'], [-60, -1090, 'im Schnee von Firnland', 'Skifahrer mit gebrochenem Bein'], [230, 432, 'am Safranstrand', 'Badegast mit Sonnenstich'], [-1130, 380, 'in Brisa Nova', 'Koch hat sich in den Finger geschnitten'], [-560, 170, 'an der Meerbrücke', 'Angler von der Böschung gerutscht'], [430, -470, 'an der Nordküste', 'Kletterer hängt fest'], [-250, -540, 'in den Hügeln', 'Bauer vom Traktor gefallen']];
export class Luft {
  constructor(W) { this.W = W; this.f = null; this.r = null; }
  an() { return !!(this.f || this.r); }
  /** Angebot fuer die Q-Taste */
  aktion(c) {
    const W = this.W; if (!c?.plane || W.mis.cur || c.hp <= 0) return null; if (this.f) return { t: 'Ringflug abbrechen', f: () => this.aus('Ringflug abgebrochen.') }; if (this.r) return c.fly ? null : { t: 'Dienst beenden', f: () => this.aus('Danke für deinen Einsatz!') };
    if (W.post?.d?.c === c) return { t: 'Postflug abbrechen', f: () => W.post.weg('Postflug abgebrochen.') }; if (c.fly || c.v > 2 || W.act.level || W.job) return null; const flug = { t: 'Ringflug auf Zeit', f: () => this.wahl(c) }; return c.heli ? { t: 'Aufträge: Ringflug, Luftrettung', f: () => W.hud.dialog('Auftrag in der Luft', 'Was steht an?', [['Luftrettung', 'Verletzte holen', () => this.rettung(c)], ['Ringflug auf Zeit', '', () => W.later(.05, () => this.wahl(c))], ['Schließen', '']]) } : c.s.schwimm ? { t: 'Aufträge: Postflug, Ringflug', f: () => W.hud.dialog('Auftrag in der Luft', 'Was steht an?', [['Postflug', 'Post zu Bojen auf See bringen', () => W.post.los(c)], ['Ringflug auf Zeit', '', () => W.later(.05, () => this.wahl(c))], ['Schließen', '']]) } : flug;
  }
  art(c) { return c.heli ? 'heli' : c.jet ? 'jet' : 'prop'; }
  best(r, c) { return this.W.records['ring_' + r.id + '_' + this.art(c)]; }
  wahl(c) { const W = this.W; W.hud.dialog('Ringflug', 'Flieg durch alle Ringe. Die Uhr läuft ab dem ersten Ring.', [...FLUG.map(r => [r.n, this.best(r, c) ? `Bestzeit ${fmtTime(this.best(r, c))}` : `${r.p.length} Ringe`, () => this.start(r, c)]), ['Schließen', '']]); }
  hoehe(x, z, h) { let y = Math.max(0, M.terrainH(x, z)) + h; for (let i = 0; i < 8; i++) y = Math.max(y, Math.max(0, M.terrainH(x + Math.sin(i * .785) * 30, z + Math.cos(i * .785) * 30)) + h * .6); return y; }
  start(r, c) {
    const W = this.W, P0 = r.p.map(([x, z, h]) => ({ x, z, y: this.hoehe(x, z, h) })); if (dist2(c.x, c.z, P0[0].x, P0[0].z) > dist2(c.x, c.z, P0.at(-1).x, P0.at(-1).z)) P0.reverse(); // vom naeheren Ende aus
    P0.forEach((p, i) => { const a = P0[Math.max(0, i - 1)], b = P0[Math.min(P0.length - 1, i + 1)]; p.yaw = Math.atan2(b.x - a.x, b.z - a.z); }); let l = 0; for (let i = 1; i < P0.length; i++) l += Math.hypot(P0[i].x - P0[i - 1].x, P0[i].z - P0[i - 1].z, P0[i].y - P0[i - 1].y);
    const v = c.heli ? 36 : c.jet ? 88 : 46, g = l / v; this.f = { r, c, p: P0, k: 0, t: 0, z: [g, g * 1.25, g * 1.7], gr: c.jet ? 20 : 13 }; W.hud.toast(`${r.n}: Gold unter ${fmtTime(g)}`, 5); W.audio.good();
  }
  aus(t) { const W = this.W; if (this.r?.h) W.humans.remove(this.r.h); this.f = this.r = null; W.rings = []; W.hud.markers = []; W.hud.goal(''); W.hud.timer(null); if (t) W.hud.toast(t, 4); }
  ziel() { const f = this.f, W = this.W, t = f.t, m = f.z.findIndex(z => t <= z), id = 'ring_' + f.r.id + '_' + this.art(f.c), alt = W.records[id], neu = !alt || t < alt, vor = alt ? f.z.findIndex(z => alt <= z) : -1; if (neu) W.records[id] = Math.round(t * 100) / 100; let e = 0; if (m >= 0 && (vor < 0 || m < vor)) e = GELD[m]; else if (m >= 0) e = 60; W.cash += e; W.earn(m === 0 ? 40 : 20); this.aus(''); W.audio.good(); W.hud.toast(`${m >= 0 ? MED[m] : 'Geschafft'}! ${fmtTime(t)}${neu ? ', deine neue Bestzeit' : ''}${e ? `. ${e} €` : ''}`, 6); W.save(0); }
  // ---- Luftrettung
  rettung(c) { this.r = { c, n: 0, sum: 0 }; this.einsatz(); }
  einsatz() {
    const W = this.W, r = this.r, P = W.player, L = NOT.filter(o => o !== r.o && dist2(o[0], o[1], P.x, P.z) > 200), o = r.o = L[R() * L.length | 0], p = { x: o[0], z: o[1] }; M.pushOut(p, 1, M.groundH(p.x, p.z) + .1, M.groundH(p.x, p.z) + 1.8);
    r.st = 'hin'; r.x = p.x; r.z = p.z; r.y = M.groundH(p.x, p.z); const d = dist2(p.x, p.z, P.x, P.z); r.t = 45 + d / 15; r.h = W.humans.add(new Human(['m1', 'm2', 'f1', 'f2'][R() * 4 | 0], p.x, r.y, p.z, R() * 6)); r.h.anim = 'cower'; W.hud.toast(`Notruf: ${o[3]} ${o[2]}.`, 6); W.audio.radio();
  }
  update(dt) {
    const W = this.W, P = W.player, f = this.f, r = this.r; if (!f && !r) return; const q = f || r, c = q.c; if (W.mis.cur) { if (r?.h) W.humans.remove(r.h); this.f = this.r = null; W.rings = []; return; }
    if (P.dead || c.hp <= 0 || c.sunk || c.gone) return this.aus('Auftrag gescheitert.'); q.weg = P.car === c ? 0 : (q.weg || 0) + dt; if (q.weg > 25) return this.aus('Auftrag beendet.');
    if (f) {
      if (f.k) f.t += dt; const p = f.p[f.k], n = f.p[f.k + 1]; W.rings = [{ ...p, ring: 1, r: f.gr - 1 }, ...(n ? [{ ...n, ring: 1, dim: 1, r: f.gr - 1 }] : [])]; W.hud.markers = [{ x: p.x, z: p.z, y: p.y, h: 0 }]; W.hud.goal(`${f.r.n}`, `Ring ${f.k + 1} von ${f.p.length}`); W.hud.timer(f.t, 1);
      const s = Math.sin(p.yaw), k = Math.cos(p.yaw), vor = (c.x - p.x) * s + (c.z - p.z) * k, seit = Math.hypot((c.x - p.x) * k - (c.z - p.z) * s, c.y + 1.2 - p.y), alt = f.vk === f.k ? f.v0 : vor; f.vk = f.k; f.v0 = vor; // Ebene des Rings durchflogen?
      if (alt * vor <= 0 && alt !== vor && seit < f.gr || Math.hypot(vor, seit) < f.gr * .55) { f.k++; W.audio.beep?.(f.k >= f.p.length ? 1 : 0); if (f.k >= f.p.length) this.ziel(); } return;
    }
    if (r.st === 'pause') { W.hud.goal('Bereitschaft', `${r.n} gerettet, ${r.sum} €`); W.hud.markers = []; W.hud.timer(null); if ((r.w -= dt) < 0) this.einsatz(); return; }
    if (r.st !== 'ein') r.t -= dt; W.hud.timer(Math.max(0, r.t)); const d = dist2(c.x, c.z, r.x, r.z), steht = !c.fly && c.v < 1.5;
    if (r.st === 'hin') { W.hud.goal(`Hol die verletzte Person <b>${r.o[2]}</b> ab`, d < 45 ? 'Lande daneben' : `${Math.round(d / 10) * 10} m`); W.hud.markers = [{ x: r.x, z: r.z, y: r.y, ring: 5, h: 3 }]; if (d < 20 && steht) { r.st = 'ein'; r.w = 0; r.h.anim = 'idle'; } }
    else if (r.st === 'ein') { r.w += dt; W.hud.goal('Warte, bis die Person <b>eingestiegen</b> ist'); const s = 3, x = c.x + Math.cos(c.yaw) * s, z = c.z - Math.sin(c.yaw) * s; if (c.fly) { r.st = 'hin'; r.x = r.h.x; r.z = r.h.z; r.h.anim = 'cower'; } else if (W.act.moveTo(r.h, x, z, 2.6, dt, 1.9) || r.w > 9) { W.humans.remove(r.h); r.h = null; r.st = 'zurueck'; W.audio.door(); const p = PADS.map(p => [dist2(p.x, p.z, c.x, c.z), p]).filter(q => q[0] > 90).sort((a, b) => a[0] - b[0])[0][1]; r.x = p.x; r.z = p.z; r.y = M.groundH(p.x, p.z); r.pn = p.n; r.t += 30 + dist2(c.x, c.z, p.x, p.z) / 18; } }
    else { W.hud.goal(`Flieg zum Landeplatz <b>${r.pn}</b>`, 'Dort wartet der Arzt'); W.hud.markers = [{ x: r.x, z: r.z, y: r.y, ring: 5, h: 4 }]; if (d < 9 && steht) { const e = 180 + Math.round(clamp(r.t, 0, 90)) * 2; W.cash += e; W.earn(30); r.n++; r.sum += e; W.audio.good(); W.hud.toast(`Gerettet! ${e} €. Nächster Notruf kommt gleich.`, 5); W.save(0); r.st = 'pause'; r.w = 6; } }
    if (r.t <= 0) { W.humans.remove(r.h); r.h = null; W.hud.toast('Zu spät, ein anderer Hubschrauber war schneller.', 4); r.st = 'pause'; r.w = 6; }
  }
}
