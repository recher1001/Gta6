// Dienst im Streifenwagen: Funkspruch, Verfolgung, stellen, festnehmen. Start mit Q im stehenden Streifenwagen.
import * as M from './world_map.js';
import { Car, PAINT } from './vehicles.js';
import { RouteAI } from './actors.js';
import { randomLook } from './humans.js';
import { dist2, clamp } from './util.js';
const R = Math.random, pick = a => a[R() * a.length | 0];
const FALL = [['sport', 25, 'Raser in einem Sportwagen'], ['sedan', 20, 'Gestohlener Wagen'], ['suv', 21, 'Schmuggler im Geländewagen'], ['van', 18, 'Geklauter Lieferwagen voller Fernseher'], ['pickup', 19, 'Fahrerflucht mit einem Pickup'], ['compact', 19, 'Tankstelle geprellt, Kleinwagen']];
const DANK = ['„Schon gut, ich gebe auf!“', '„Das war mein Bruder, ehrlich!“', '„Ich wollte nur kurz probefahren.“', '„Kann ich noch meine Mutter anrufen?“'];
export class Streife {
  constructor(W) { this.W = W; this.d = null; }
  aktion(c) { const W = this.W; if (this.d) return c === this.d.c && c.v < 3 ? { t: 'Dienst beenden', f: () => this.aus(`Dienst beendet. ${this.d.n} Festnahmen, ${this.d.sum} €`) } : null; if (c.kind !== 'police' || c.cop || c.v > 2 || W.mis.cur || W.job || W.act.level || W.act.slave) return null; return { t: 'Streife fahren', f: () => { this.d = { c, n: 0, sum: 0, w: 1.5 }; W.audio.radio(); W.hud.toast('Du bist im Dienst. Warte auf den Funkspruch.', 4); } }; }
  weg() { const W = this.W, d = this.d; if (!d) return; if (d.z) { const z = d.z; z.keep = 0; z.cop = null; z.mode = 'loose'; z.lt = 0; z.locked = 0; d.z = null; } if (d.mann) { d.mann.keep = 0; W.act.removeNpc(d.mann); d.mann = null; } W.hud.blips = []; W.hud.markers = []; W.hud.goal(''); W.hud.timer(null); }
  aus(t) { this.weg(); this.d = null; if (t) this.W.hud.toast(t, 5); }
  funk() {
    const W = this.W, d = this.d, P = W.player, o = {}; let ok = 0; for (let k = 0; k < 60 && !ok; k++) { const l = pick(M.lanes); M.laneAt(l, R() * l.len, o); const q = dist2(o.x, o.z, P.x, P.z); ok = q > 75 && q < 210 && W.act.hidden(o.x, o.z, 60) && !W.cars.list.some(c => dist2(c.x, c.z, o.x, o.z) < 9); } if (!ok) { d.w = 1.5; return; }
    const f = pick(FALL), z = W.cars.add(new Car(f[0], o.x, o.z, o.yaw, [...pick(PAINT)])); z.mode = 'ai'; z.keep = 1; z.locked = 1; z.lights = 1; z.driver = { type: pick(['m1', 'm2', 'm3', 'f1']), col: randomLook(R) }; Object.assign(d, { z, f, ai: new RouteAI(), zi: null, t: 110, halt: 0, hp: z.hp, c0: d.c.hp }); W.audio.radio(); W.hud.toast(`Funk: ${f[2]}. Halt den Wagen an!`, 6); d.c.siren = 1;
  }
  update(dt) {
    const d = this.d; if (!d) return; const W = this.W, P = W.player, c = d.c; if (W.mis.cur) return this.aus(''); if (P.dead || c.hp <= 0 || c.sunk || c.gone) return this.aus('Dein Streifenwagen ist hinüber. Dienst beendet.'); if (W.act.level) return this.aus('Du wirst selbst gesucht. Dein Dienst ist vorbei.');
    d.weg = P.car === c ? 0 : (d.weg || 0) + dt; if (d.weg > 40) return this.aus('Du hast den Streifenwagen verlassen. Dienst beendet.');
    if (d.mann) { d.mw -= dt; d.mann.h.anim = 'cower'; if (d.mw < 0) { const m = d.mann; d.mann = null; W.act.removeNpc(m); } }
    if (!d.z) { W.hud.goal('Auf <b>Streife</b>', `${d.n} Festnahmen, ${d.sum} €`); if ((d.w -= dt) < 0) this.funk(); return; }
    const z = d.z, q = dist2(z.x, z.z, P.x, P.z); d.t -= dt; W.hud.timer(Math.max(0, d.t)); W.hud.blips = [{ x: z.x, z: z.z, c: '#ff5a4a' }]; W.hud.goal(`Stoppe: <b>${d.f[2]}</b>`, d.halt > .2 ? 'Gleich hast du ihn!' : q < 14 ? 'Drängle ihn ab, bis er steht' : `${Math.round(q)} m`);
    if (d.t < 0 || q > 420) { W.hud.toast('Der Wagen ist entkommen.', 4); this.weg(); d.w = 6; return; }
    if (z.sunk || z.hp <= 0) return this.fest(z.sunk ? 'Der Wagen liegt im Wasser. Der Fahrer schwimmt direkt zu den Kollegen.' : 'Der Wagen ist hinüber, der Fahrer gibt auf.');
    // Fluchtziel weit weg vom Spieler, wird langsamer, je mehr der Wagen abbekommt
    if (!d.zi || dist2(z.x, z.z, d.zi.x, d.zi.z) < 28) { let b = null, bw = -1e9, o = {}; for (let k = 0; k < 9; k++) { const l = pick(M.lanes); M.laneAt(l, R() * l.len, o); const e = dist2(o.x, o.z, z.x, z.z), w = dist2(o.x, o.z, P.x, P.z) - Math.abs(e - 260) * .7; if (e > 80 && w > bw) { bw = w; b = { x: o.x, z: o.z }; } } if (b) d.zi = b; }
    const k = clamp((z.hp - 25) / 75, .35, 1); if (d.zi) d.ai.step(z, d.zi.x, d.zi.z, d.f[1] * (.72 + .28 * k) * (q > 120 ? .7 : 1), dt, 24); if (z.hp < 40) { z.thr *= .4; } d.halt = q < 9 && z.v < 3.2 && c.v < 6 ? d.halt + dt : Math.max(0, d.halt - dt * .7); if (d.halt > 1.6 || z.hp < 28 && q < 25) this.fest(pick(DANK));
  }
  fest(t) {
    const W = this.W, d = this.d, z = d.z, e = 120 + Math.round(clamp(d.t, 0, 100)) * 2; z.thr = 0; z.brk = 1; if (!z.sunk && z.hp > 0) { const x = z.x + Math.cos(z.yaw) * (z.W + .8), y = z.z - Math.sin(z.yaw) * (z.W + .8), dr = z.driver; z.driver = null; d.mann = W.act.npc(dr?.type || 'm1', x, y, Math.atan2(d.c.x - x, d.c.z - y), { col: dr?.col, keep: 1, god: 1 }); d.mw = 9; }
    const m = d.mann; d.mann = null; this.weg(); d.mann = m; d.n++; d.sum += e; d.w = 7; W.cash += e; W.earn(25); W.audio.good(); W.hud.toast(`${t} Festnahme! ${e} €`, 6); W.save(0); if (d.c.hp < 60) d.c.hp = Math.min(100, d.c.hp + 20);
  }
}
