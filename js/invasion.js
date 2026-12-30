// Sturm auf Isla Fortaleza ab drei Sternen: die Gelandeten nehmen Ort fuer Ort ein, Panzer rollen aus den Booten, und die Boote geben Feuerschutz. Wer genug von ihnen ausschaltet, hat die Invasion abgewehrt.
import * as M from './world_map.js';
import { INSEL } from './festung.js';
import { inselweg } from './landung.js';
import { ARMS } from './arms.js';
import { Car } from './vehicles.js';
import { driveTo } from './actors.js';
import { panzerZiel } from './militaer.js';
import { clamp, dist2 } from './util.js';
const R = Math.random, X = INSEL.x, Z = INSEL.z, Y = INSEL.y;
/** Orte, die eingenommen werden: Name, Satz beim Fall, Lage zur Inselmitte */
const ORTE = [['Westtor', 'Das Westtor ist gefallen!', -179, 36], ['Südtor', 'Das Südtor ist gefallen!', -66, 139], ['Brunnenplatz', 'Der Brunnenplatz ist gefallen!', -66, 50], ['Leitstelle', 'Der Weg zur Leitstelle ist frei!', 62, 36], ['Tempel', 'Der Tempel ist gefallen!', -66, -76]], RAUM = 26;
/** so viele Verluste (Punkte) haelt das Militaer je Stern aus */
const STARK = [0, 0, 0, 60, 120, 210, 320];
/** Wagen auf der Insel ohne Strassennetz zu einem Ziel lenken */
export function inselfahrt(c, x, z, v, dt, halt = 14) { const q = inselweg(c, { x, z }); if (q.l < halt) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; return q.l; } driveTo(c, q.x, q.z, v, dt); return q.l; }
/** freie Stellen auf den Wegen der Insel, fuer die Wagen der Privatarmee */
export const PARK = [[-66, 118], [-66, 92], [-66, 14], [-66, -12], [-66, -40], [-100, 36], [-130, 36], [-160, 36], [-30, 36], [0, 36], [30, 36], [62, 14], [62, -20], [62, -50]].map(([u, v]) => [X + u, Z + v]);
export class Invasion {
  constructor(W, L) { this.W = W; this.L = L; this.T = []; this.leer(); }
  leer() { this.P = ORTE.map(([n, t, u, v]) => ({ n, t, x: X + u, z: Z + v, a: 0, weg: 0 })); this.toll = 0; this.t = 0; this.alle = 0; this.nr = 0; this.hier = 0; }
  /** Invasion mit Einnahme gibt es nur, wenn die Wachen auf der eigenen Seite stehen */
  get an() { return this.W.act.level > 2 && this.W.festung.freund; }
  get stark() { return Math.round((STARK[this.W.act.level] || 0) * (this.W.q.small ? .55 : 1)); }
  /** liegt die Stelle an einem eingenommenen Ort? Dort kommt keine Wache nach */
  fest(x, z) { return this.alle || this.P.some(p => p.weg && dist2(p.x, p.z, x, z) < 62); }
  verlust(n) { if (this.an) this.toll += n; }
  /** wohin laeuft ein Gelandeter? Zwei von fuenf suchen den Gesuchten, der Rest den naechsten Ort, der noch steht */
  wohin(n) {
    const P = this.W.player; if (!this.an || this.alle) return P; n.inr ??= this.nr++; if (n.inr % 5 < 2 || dist2(n.h.x, n.h.z, P.x, P.z) < 26) return P; if (n.ort && !n.ort.weg && this.P.includes(n.ort)) return n.ortp; let b = null, w = 1e9; for (const p of this.P) if (!p.weg) { const l = inselweg({ x: n.h.x, z: n.h.z }, p).l + (n.inr % 3) * 25 * (p === this.P[n.inr % 5] ? -1 : 0); if (l < w) { w = l; b = p; } }
    if (!b) return P; n.ort = b; const a = n.inr * 2.4, r = 2 + n.inr % 4 * 1.6; return n.ortp = { x: b.x + Math.sin(a) * r, z: b.z + Math.cos(a) * r };
  }
  // ---- Panzer aus dem Landungsboot
  laden(u) { const W = this.W, c = new Car(this.nr++ % 3 === 2 ? 'panzerwagen' : 'panzer', u.c.x, u.c.z, u.c.yaw, [.075, .088, .04], 1); c.mode = 'net'; c.keep = c.lights = 1; c.klau = 0; W.cars.add(c); u.pz = { c, sz: 0, u }; c.cop = u.pz; this.stell(u, 0); }
  /** haelt den Panzer im Boot fest und laesst ihn ueber die Klappe fahren; false: er ist draussen */
  stell(u, dt) {
    const p = u.pz, c = p.c, b = u.c; if (u.kl >= 1) p.sz += dt * 3.6; const s = Math.sin(b.yaw), q = Math.cos(b.yaw), z = p.sz - .2; c.x = b.x + s * z; c.z = b.z + q * z; const g = Math.max(M.groundH(c.x, c.z, Y + 3), -.4), k = clamp((z - 4.5) / 6); c.yaw = b.yaw; c.pitch = (b.pitch || 0) * (1 - k); c.roll = 0; c.y = (b.y + .36) * (1 - k) + g * k; c.vx = c.vz = c.vy = 0; if (p.sz < 11.5) return true;
    u.pz = null; c.mode = 'ai'; c.y = g + .05; p.v = 1; p.i = this.nr++; this.T.push(p); return false;
  }
  /** Boot weg oder versenkt: der Panzer geht mit unter */
  ohne(u) { const p = u.pz; if (!p) return; u.pz = null; p.c.cop = null; this.W.cars.remove(p.c); }
  get wagen() { return this.T.map(p => p.c); }
  /** naechster Gegner eines Panzers: Wachen, Privatarmee oder die Figur */
  gegner(c, weit) {
    const W = this.W, P = W.player, A = W.act, K = [], von = { x: c.x, y: c.y + .8, z: c.z }, rein = (o, x, y, z, m) => { const d = dist2(x, z, c.x, c.z); if (d < weit) K.push([d + m, { x, y, z, o, d }]); }; if (!P.dead && !W.raum.an && !P.hidden && W.time > A.free) rein(P.car || P, P.x, P.y, P.z, -8);
    if (W.festung.freund) for (const n of W.festung.L) if (n && n.hp > 0) rein(n, n.h.x, n.h.y, n.h.z, 0); for (const n of W.armee.S) if (n.hp > 0 && n.h.show) rein(n, n.h.x, n.h.y, n.h.z, 0); for (const u of W.armee.V) if (u.c.hp > 0 && !u.c.fly && !u.c.boat) rein(u.c, u.c.x, u.c.y, u.c.z, -14);
    K.sort((a, b) => a[0] - b[0]); for (const [, z] of K.slice(0, 5)) if (A.los(von, { x: z.x, y: z.y + .3, z: z.z })) return z; return null;
  }
  panzer(p, dt) {
    const W = this.W, c = p.c, P = W.player, A = W.act; if (c.gone || c === P.car) { this.T.splice(this.T.indexOf(p), 1); c.cop = null; return; } if (c.hp <= 0) { this.T.splice(this.T.indexOf(p), 1); c.cop = null; c.keep = 0; c.mode = 'loose'; c.lt = 0; this.verlust(6); W.hud.toast(c.kind === 'panzer' ? 'Panzer zerstört!' : 'Panzerwagen zerstört!', 2.5); return; }
    if ((p.zt = (p.zt || 0) - dt) <= 0) { p.zt = .6; p.z = this.gegner(c, 85); } const z = p.z; if (z && z.o.h) { z.x = z.o.h.x; z.y = z.o.h.y; z.z = z.o.h.z; }
    /* im Gefecht haelt er kurz an, rollt dann aber weiter auf sein Ziel zu */ const o = this.an && !this.alle ? this.P.find((q, i) => !q.weg && (i > 1 || i === p.i % 2)) || this.P.find(q => !q.weg) || P : P; if (z && (W.time * .5 + p.i * 1.3) % 5 < 2.6 || this.T.some(q => q !== p && q.i < p.i && dist2(q.c.x, q.c.z, c.x, c.z) < 11)) { c.thr = 0; c.brk = 1; c.steer = 0; c.stuck = 0; } else inselfahrt(c, o.x, o.z, 8, dt, 13);
    if (!z || !(z.o.hp > 0)) return; panzerZiel(A, p, z, dt);
  }
  /** Bord-MG der Landungsboote: haelt die Wachen auf der Mauer nieder */
  feuerschutz(u, dt) {
    const c = u.c; if (!(c.hp > 0) || u.st === 'weg' || !this.W.festung.freund || (u.mg = (u.mg ?? 1 + R()) - dt) > 0) return; u.ms = u.ms > 0 ? u.ms - 1 : 7; u.mg = u.ms > 0 ? .11 : 1.6 + R() * 1.4; const W = this.W, A = W.act, h = { x: c.x, y: c.y + 1.4, z: c.z }; if (!u.mz || !(u.mz.hp > 0) || !u.ms) { u.mz = null; let b = 115; for (const n of W.festung.L) if (n && n.hp > 0) { const d = dist2(n.h.x, n.h.z, c.x, c.z); if (d < b && A.los(h, n.h)) { b = d; u.mz = n; } } } const n = u.mz; if (!n) return;
    h.yaw = Math.atan2(n.h.x - c.x, n.h.z - c.z); A.shoot(h, n.h.x + (R() - .5) * 1.6, n.h.y + 1.1, n.h.z + (R() - .5) * 1.6, { net: 1, car: c }, ARMS[8]); if (R() < .3) A.hitNpc(n, 26, Math.sin(h.yaw) * 3, Math.cos(h.yaw) * 3);
  }
  /** wer steht wo? Ein Ort faellt, wenn die Angreifer dort lange genug in der Ueberzahl sind; genauso holt man ihn zurueck */
  orte(dt) {
    const W = this.W, H = W.act, P = W.player, zahl = (L, p) => L.reduce((n, h) => n + (dist2(h.x, h.z, p.x, p.z) < RAUM ? 1 : 0), 0), G = H.rest.filter(u => u.insel).flatMap(u => u.men).filter(n => n.hp > 0).map(n => n.h), T = this.T.map(p => p.c), E = [...W.festung.L.filter(n => n && n.hp > 0 && !n.turm).map(n => n.h), ...W.armee.S.filter(n => n.hp > 0 && n.h.show).map(n => n.h), ...W.armee.V.filter(u => u.c.hp > 0 && !u.c.fly && !u.c.boat).map(u => u.c)];
    for (const p of this.P) {
      const a = zahl(G, p) + zahl(T, p) * 4, v = zahl(E, p) + (!P.dead && dist2(P.x, P.z, p.x, p.z) < RAUM ? 3 : 0); p.a = clamp(p.a + (a > v ? Math.min(3, a - v) * .035 : v > a ? -Math.min(4, v - a) * .03 : 0) * dt); if (!p.weg && p.a >= 1) { p.weg = 1; W.audio.alert(); W.hud.toast(`${p.t} Hol den Ort mit deinen Leuten zurück!`, 4); } else if (p.weg && p.a <= 0) { p.weg = 0; this.alle = 0; W.audio.good(); W.hud.toast(`${p.n} zurückerobert!`, 3); }
    }
    if (!this.alle && this.P.every(p => p.weg)) { this.alle = 1; W.audio.alert(); W.hud.banner('Die Insel ist gefallen!', 'Das Militär hält alle Orte. Jetzt suchen sie nur noch dich.'); }
  }
  update(dt) {
    const W = this.W, H = W.act; for (const p of [...this.T]) this.panzer(p, dt); for (const u of this.L.B) this.feuerschutz(u, dt); if (!H.level) return this.aus(); if (!this.an) return; if ((this.t -= dt) > 0) return; this.t = .5; if (!this.L.gelandet && !this.toll) return; this.orte(.5);
    if (this.toll >= this.stark) { this.zeig(0); H.setLevel(0); this.aus(); W.audio.good(); W.hud.banner('Invasion abgewehrt!', 'Das Militär zieht sich von Isla Fortaleza zurück.'); return; } this.zeig(1);
  }
  zeig(an) { const W = this.W; if (!an) { if (this.hier) W.hud.goal(''); this.hier = 0; return; } if (W.job || W.jobs?.d || W.feldzug?.an) return; this.hier = 1; const w = this.P.filter(p => p.weg).map(p => p.n); W.hud.goal('Verteidige <b>Isla Fortaleza</b>', `Militär noch bei ${Math.max(1, Math.round((1 - this.toll / this.stark) * 100))} %${w.length ? ` · Verloren: ${w.length > 2 ? `${w.length} von ${this.P.length} Orten` : w.join(', ')}` : ''}`); }
  /** Sterne weg: die Panzer bleiben kurz stehen und verschwinden */
  aus(sofort) { this.zeig(0); if (this.T.length) for (const p of this.T.splice(0)) { p.c.cop = null; if (p.c === this.W.player.car) continue; if (sofort) this.W.cars.remove(p.c); else { p.c.keep = 0; p.c.mode = 'loose'; p.c.lt = 0; p.c.lights = 0; } } if (this.toll || this.alle || this.P.some(p => p.a)) this.leer(); }
}
