// Villa Vulkan: Grundstueck am Suedhang des Kraters mit Zufahrt, Hof, Pool und Garten
import { clamp, lerp, dist2, rng, smooth } from './util.js';
import * as M from './world_map.js';
export const VILLA = { x: 112, z: -136, y: 93, x0: 88, x1: 136, z0: -156, z1: -112 };
const V = VILLA, HW = 3.2, WEG = [[133, 102.6, -218], [137.5, 101.2, -206], [139.5, 98.6, -192], [138, 95.8, -177], [134, 93.6, -164], [130, 93, -152]];
const weg = []; { const n = WEG.length; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6, a = WEG[Math.max(0, i - 1)], b = WEG[i], c = WEG[i + 1], d = WEG[Math.min(n - 1, i + 2)]; weg.push([0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } weg.push(WEG[n - 1]); }
export const zufahrt = weg;
const zumWeg = (x, z) => { let b = 1e9, y = 0; for (let i = 0; i < weg.length - 1; i++) { const p = weg[i], q = weg[i + 1], ux = q[0] - p[0], uz = q[2] - p[2], t = clamp(((x - p[0]) * ux + (z - p[2]) * uz) / (ux * ux + uz * uz)), d = Math.hypot(x - p[0] - ux * t, z - p[2] - uz * t); if (d < b) { b = d; y = lerp(p[1], q[1], t); } } return [b - HW, y]; };
const zumHof = (x, z) => Math.hypot(Math.max(V.x0 - x, 0, x - V.x1), Math.max(V.z0 - z, 0, z - V.z1));
/** ebnet Hof und Zufahrt ins Gelaende; die Kraterstrasse selbst bleibt, wie sie ist. Laeuft nach der Bepflanzung, damit sich sonst nichts verschiebt. */
function ebnen() {
  const { H, N, HALF, CELL, roadMask: R } = M, frei = []; for (let j = Math.floor((-250 + HALF) / CELL); j <= (-84 + HALF) / CELL; j++) for (let i = Math.floor((58 + HALF) / CELL); i <= (172 + HALF) / CELL; i++) { const o = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, s = smooth(1, 8, R[o]), h = zumHof(x, z), [w, y] = zumWeg(x, z); H[o] = lerp(H[o], V.y, s * (1 - smooth(0, 24, h))); H[o] = lerp(H[o], y, s * (1 - smooth(2.5, 17, w))); if (h <= 1 || w < 1) frei.push(o); } for (const o of frei) R[o] = 0;
}
export function villa({ put, props, Builder, group, bm, GB, heben, L, hex, lampsAt, parking }) {
  ebnen(); const T = M.terrainH, q = rng(2612), B = new Builder(), nb = [], y = V.y, X = V.x, Z = V.z;
  // alten Bewuchs raeumen, sonst haengt er in der Luft
  const nah = (x, z) => Math.min(zumHof(x, z) - 24, zumWeg(x, z)[0] - 15) < 0; for (const k in props) if (/^(rock|shrub|oleander|pine|olive|cypress|plane|palm|busch|rooi|farn|mohn|wiesenbl)/.test(k)) props[k] = props[k].filter(p => !nah(p.x, p.z) || M.roadDist(p.x, p.z) > 0 && T(p.x, p.z) > 0 && zumHof(p.x, p.z) > 20 && zumWeg(p.x, p.z)[0] > 13 && Math.abs(p.y - T(p.x, p.z)) < .4);
  props.hwlamp = props.hwlamp?.filter(p => zumWeg(p.x, p.z)[0] > 1.2); M.near(114, -166, 60, nb); for (const b of nb) if (b.x1 - b.x0 < 8 && b.z1 - b.z0 < 8 && nah((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)) b.off = true;
  // Zufahrt: Pflasterband, das unter der Fahrbahn der Kraterstrasse beginnt, Hof, Rasen und Poolterrasse
  let last = null; weg.forEach((p, i) => { const a = weg[Math.max(0, i - 1)], b = weg[Math.min(weg.length - 1, i + 1)], l = dist2(a[0], a[2], b[0], b[2]) || 1, fx = (b[0] - a[0]) / l, fz = (b[2] - a[2]) / l, row = []; for (const [u, d] of [[-1.2, -.06], [-1, .04], [-.5, .045], [0, .045], [.5, .045], [1, .04], [1.2, -.06]]) { const x = p[0] - fz * u * HW, z = p[2] + fx * u * HW; row.push(GB.c++); GB.p.push(x, T(x, z) + d, z); GB.n.push(0, 1, 0); GB.g.push(2, 0, 0, 1); GB.u.push(x, z); } if (last && i > 1) { for (let k = 0; k < 6; k++) GB.i.push(last[k], row[k + 1], row[k], last[k], last[k + 1], row[k + 1]); heben(last, row); } last = row; });
  const feld = (x0, z0, x1, z1, lay, h = .05) => { const o = GB.c; for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]) { GB.p.push(X + x, y + h, Z + z); GB.n.push(0, 1, 0); GB.g.push(lay, 0, 0, 1); GB.u.push(X + x, Z + z); } GB.i.push(o, o + 1, o + 2, o, o + 2, o + 3); GB.c += 4; };
  feld(-23.4, -19.4, 23.4, -5, 2, .1); feld(-23.4, -5, -14, 23.4, 4); feld(18, -5, 23.4, 23.4, 4); feld(-14, 9, 18, 23.4, 2, .06); feld(10, 0, 18, 9, 2, .06);
  // Stuetzmauern aus Bruchstein: hinten hoch gegen den Hang, vorn als Bruestung
  const mauer = (x0, z0, x1, z1, h, tief) => { x0 += X; x1 += X; z0 += Z; z1 += Z; B.box(x0, y - tief, z0, x1, y + h, z1, [L.STONE, L.STONE, 0, 5], hex(0xc9bba4), { s0: .8 }); B.box(x0 - .06, y + h, z0 - .06, x1 + .06, y + h + .1, z1 + .06, [L.PLAIN, L.PLAIN, 0, 2], hex(0xd8d0c0)); M.addBox(x0, z0, x1, z1, y - tief, y + h + .1); };
  mauer(-24.3, -20.4, 13.6, -19.6, 3.2, 1); mauer(-24.3, -19.6, -23.5, 23.4, 1.1, 2.5); mauer(-24.3, 23.4, 24.3, 24.2, .62, 3); mauer(23.5, -9.6, 24.3, 23.4, .9, 3); for (const s of [13.1, 23.5]) { const x = X + s; mauer(s - .1, -20.5, s + .9, -19.5, 1.9, 1); lampsAt.push([x + .4, y + 2.6, Z - 20]); }
  // Haus
  put('villa', X, y, Z, 0); const K = (a, b, c, d, u, o) => M.addBox(X + a, Z + b, X + c, Z + d, y + u, y + o); K(-14, -6.1, 10, 5.8, -1, 4.12); K(-8, -5.4, 13.6, 4.7, 3.8, 7.7); K(10, -5.9, 18.4, 1.2, -1, 3.72); K(-17.3, -5.7, -13.8, -2.1, -1, 9.7); K(-15.2, -6.4, 10.6, 9, 3.7, 4.12); for (const x of [-14.4, -8.2, -2, 4.2, 9.8]) M.addPost(X + x, Z + 8.5, .12, y, 3.7, { thin: 1 }); for (const x of [-3, 3]) M.addPost(X + x, Z - 8.8, .1, y, 3.9, { thin: 1 }); M.addDeck(X - 15, Z - 7, X + 11, Z + 9.5, y + .3);
  for (const [x, z, h] of [[-9, 7.4, 3.4], [0, 7.4, 3.4], [8, 7.4, 3.4], [0, -7.6, 3.6], [14.2, -7, 3], [-11.5, 3, 6.4], [2, 6.4, 7]]) lampsAt.push([X + x, y + h, Z + z, 0, 1]);
  // Pool und Garten
  const pz = Z + 16.6; put('pool', X - 3, y + .06, pz, 0); M.addBox(X - 9.85, pz - 3.65, X + 3.85, pz + 3.65, y, y + .5); 
  for (let k = 0; k < 4; k++) { const x = X + 6.4 + k * 2.6; put('lounger', x, y + .06, pz - .4 + (k % 2) * .4, 0); if (k % 2 === 0) put('parasol', x + 1.3, y + .06, pz, q() * 3, 1, [.9, .87, .8]); }
  const palme = (t, x, z, s) => { const a = q() * 6.28; put(t, X + x, y - .02, Z + z, a, s); put(t + '_l', X + x, y - .02, Z + z, a, s); M.addPost(X + x, Z + z, .3, y, 6, { thin: 1 }); };
  for (const [x, z, s] of [[-19, 3, 1.05], [-20.4, 12, .9], [-17.6, 20.6, 1.15], [20.8, 20.4, 1.1], [21, 10, .95], [20.7, 2.6, .85]]) palme('palm', x, z, s); for (let k = 0; k < 6; k++) palme('cypress', -21.8, -16 + k * 2.5, .62 + q() * .12); for (let k = 0; k < 6; k++) palme('cypress', -20 + k * 5.4, -18.4, .5 + q() * .12);
  for (const [a, b, c, d] of [[-22.4, 1, -22.4, 21], [22.4, -4, 22.4, 21]]) for (let k = 0; k < 9; k++) { const t = (k + .5) / 9; put(k % 3 ? 'shrub' : 'oleander', X + lerp(a, c, t), y - .05, Z + lerp(b, d, t), q() * 6, .7 + q() * .35); }
  for (const x of [-12.8, -10.6, 5.6, 7.4]) put('oleander', X + x, y, Z - 7.9 + q() * .3, q() * 6, .55 + q() * .15);
  // Hang rundum neu bewachsen
  for (let k = 0, n = 0; k < 700 && n < 150; k++) { const x = lerp(62, 164, q()), z = lerp(-214, -86, q()), h = zumHof(x, z), [w] = zumWeg(x, z), a = q() * 6.28, v = q(); if (h < 3 || w < 2.2 || M.roadDist(x, z) < 3 || !nah(x, z)) continue; const g = T(x, z), st = Math.hypot(T(x + 3, z) - T(x - 3, z), T(x, z + 3) - T(x, z - 3)) / 6; n++;
    if (v < .42) { const s = .7 + q() * (st > .8 ? 2.4 : 1.1); if (Math.min(h, w) < s * 1.7) continue; put('rock', x, Math.min(g, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(e => T(x + e[0] * s, z + e[1] * s) + s * .35)) - .3, z, a, s, [.72, .6, .5]); } else if (v < .84 || st > .7) put(v < .7 ? 'shrub' : 'oleander', x, g - .08, z, a, .8 + q() * .6); else { const t = v < .92 ? 'pine0' : 'cypress', s = .75 + q() * .3; put(t, x, g - .15, z, a, s); put(t + '_l', x, g - .15, z, a, s); M.addPost(x, z, .3, g, 6, { thin: 1 }); } }
  { const m = B.mesh(bm); m.name = 'villa_mauer'; group.add(m); }
  parking.push({ x: X + 6, z: Z - 14.5, y: y + .1, yaw: Math.PI / 2, p: 1, farm: 1 });
}
