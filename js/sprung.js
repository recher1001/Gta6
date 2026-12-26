// Stuntrampen in der Landschaft: Anlauf nehmen, abheben, weit fliegen, auf den Raedern landen.
import { A } from './assets.js';
import * as M from './world_map.js';
import { bake, box, tube } from './plane.js';
import { dist2 } from './util.js';
export const RL = 9, RH = 2.5, RB = 2.5; // Laenge, Hoehe, halbe Breite
/** x, z des Rampenfusses, Richtung, Name, Weite fuer die Praemie */
export const RAMPEN = [[-437, 321, 1.5708, 'Westhang'], [700, -20, 0, 'Osthang'], [456, -397, 3.14159, 'Klippenwiese'], [-377, -200, -1.5708, 'Kraterblick'], [129, -682, 1.5708, 'Nordufer'], [-455, -537, -1.5708, 'Nordwesten'], [-1027, 8, 1.5708, 'Nova Nord'], [-642, -323, 3.14159, 'Brisenweg'], [-1428, 203, 0, 'Westkap'], [649, -275, 3.14159, 'Leuchtturmwiese'], [15, -1143, 3.14159, 'Schneeschanze'], [-690, -86, 3.14159, 'Muschelbucht']].map(([x, z, a, n], i) => ({ i, x, z, a, n, s: Math.round(Math.sin(a)), k: Math.round(Math.cos(a)), y: 0, ziel: 30 }));
function modell() {
  const H = [122, 84, 48, 205, 0, 0, 0], H2 = [104, 70, 40, 215, 0, 0, 0], S = [70, 76, 80, 110, 190, 0, 0], G = [232, 172, 22, 120, 0, 0, 0], B = [22, 22, 24, 140, 0, 0, 0], T = [], n = 30, w = Math.atan2(RH, RL), l = Math.hypot(RL, RH), P = (u, x, y = 0) => [x, u / RL * RH + y, u];
  for (let i = 0; i < n; i++) T.push([box(0, 0, 0, RB, .035, l / n / 2 - .012).rotateX(-w).translate(0, (i + .5) / n * RH - .05, (i + .5) / n * RL), i % 5 === 2 ? H2 : H]);
  for (const s of [1, -1]) { T.push([tube(P(0, s * RB, -.12), P(RL, s * RB, -.12), .07), S], [tube(P(.2, s * RB, .1), P(RL, s * RB, .1), .045), G]); for (const u of [2.6, 4.6, 6.7, 8.9]) T.push([tube(P(u, s * RB, -.1), [s * RB, -1, u], .06), S]); for (const [a, b] of [[2.6, 4.6], [4.6, 6.7], [6.7, 8.9]]) T.push([tube(P(b, s * RB, -.15), [s * RB, .05, a], .035), S]); }
  for (const u of [4.6, 6.7, 8.9]) T.push([tube(P(u, -RB, -.14), P(u, RB, -.14), .06), S]); for (const [a, b] of [[-1, 1], [1, -1]]) T.push([tube([a * RB, .1, 8.9], [b * RB, RH - .2, 8.9], .035), S]);
  for (let i = 0; i < 10; i++) T.push([box(-RB + (i + .5) * RB / 5, RH - .16, RL + .03, RB / 10, .11, .02), i % 2 ? B : G]); for (let k = 0; k < 3; k++) for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const u = 2.4 + k * 2.1 - i * .16, x = s * (.12 + i * .2); T.push([box(0, 0, 0, .11, .006, .13).rotateX(-w).translate(x, u / RL * RH + .004, u), G]); }
  A.geo.rampe = bake(T);
}
export class Spruenge {
  constructor(W) {
    this.W = W; this.auf = null; modell(); this.dinge = []; for (const r of RAMPEN) { r.y = M.groundH(r.x, r.z); M.decks.push({ rampe: r, x0: r.x - (r.s ? (r.s < 0 ? RL : 0) : RB), x1: r.x + (r.s ? (r.s > 0 ? RL : 0) : RB), z0: r.z - (r.k ? (r.k < 0 ? RL : 0) : RB), z1: r.z + (r.k ? (r.k > 0 ? RL : 0) : RB), y: r.y }); const q = (a, b) => { const X = [r.x + r.s * a - r.k * RB * .9, r.x + r.s * b + r.k * RB * .9].sort((a, b) => a - b), Z = [r.z + r.k * a - r.s * RB * .9, r.z + r.k * b + r.s * RB * .9].sort((a, b) => a - b); M.addBox(X[0], Z[0], X[1], Z[1], r.y - 1, r.y + a / RL * RH - .35); }; q(4.4, 6.4); q(6.4, 8.8); this.dinge.push({ k: 'rampe', x: r.x, y: r.y, z: r.z, r: r.a, s: 1, c: [1, 1, 1], fest: 1 }); }
  }
  /** nur Rampen in Sichtweite zeichnen */
  zeigen() { const W = this.W, c = W.cam.position; for (const d of this.dinge) { const da = W.items.includes(d), nah = Math.abs(d.x - c.x) < 330 && Math.abs(d.z - c.z) < 330; if (nah && !da) W.items.push(d); else if (!nah && da) W.items.splice(W.items.indexOf(d), 1); } }
  update(dt) {
    const W = this.W, c = W.player.car; if ((this.t = (this.t || 0) - dt) < 0) { this.t = .6; this.zeigen(); } if (!c || c.boat || c.plane || W.mis.cur) { this.auf = null; return; }
    const f = this.auf; if (!f) { for (const r of RAMPEN) { const X = c.x - r.x, Z = c.z - r.z; if (Math.abs(X) > 14 || Math.abs(Z) > 14) continue; const u = X * r.s + Z * r.k, v = X * r.k - Z * r.s; if (u > 5 && u < RL + 3 && Math.abs(v) < RB + .5 && c.y > r.y + RH * .45 && c.vx * r.s + c.vz * r.k > 7) { this.auf = { r, c, z: 0, luft: 0, x: r.x + r.s * RL, zz: r.z + r.k * RL, hoch: 0 }; break; } } return; }
    f.z += dt; if (f.c !== c || f.z > 9) { this.auf = null; return; } if (c.air > .05) { f.luft += dt; f.hoch = Math.max(f.hoch, c.y - M.groundH(c.x, c.z)); f.am = 0; return; } if (!f.luft && f.z < 1) return; f.am = (f.am || 0) + dt; f.weit ||= dist2(c.x, c.z, f.x, f.zz); if (f.am < .45) return; this.auf = null; if (c.ov || c.hp <= 0 || c.sunk) { W.hud.toast('Zu wild gelandet. Versuch es noch einmal!', 3); return; } this.wertung(f);
  }
  wertung(f) {
    const W = this.W, r = f.r, w = Math.round(f.weit * 10) / 10, S = W.records.sprung ||= {}, alt = S[r.i] || 0, z = w.toLocaleString('de-DE'); if (w < 4) return; if (w >= 15) W.tages?.tat('sprung'); if (w > alt) S[r.i] = w; if (w < r.ziel) { W.hud.toast(`${r.n}: ${z} m. Für die Prämie brauchst du ${r.ziel} m.`, 4); return; }
    const neu = alt < r.ziel, n = RAMPEN.filter(q => (S[q.i] || 0) >= q.ziel).length; if (neu) { W.cash += 200; W.earn(30); W.audio.good(); W.hud.toast(`${r.n}: ${z} m geschafft! 200 €. Rampe ${n} von ${RAMPEN.length}`, 6); if (n === RAMPEN.length) W.later(4, () => { W.cash += 3000; W.audio.good(); W.hud.toast('Alle Rampen gemeistert! 3.000 € vom Stuntclub.', 7); }); } else { W.earn(8); W.hud.toast(`${r.n}: ${z} m${w > alt ? ', neuer Rekord!' : ''}`, 4); } W.save(0);
  }
}
