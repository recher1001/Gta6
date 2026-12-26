import * as M from './world_map.js';
import { props, P as L } from './city.js';
import { Human } from './humans.js';
import { rng, dist2 } from './util.js';
import { festLeute, zeltNah } from './oktoberfest.js';
import { schlossLeute } from './neuschwanstein.js';
// Leben am Wegesrand: Badegaeste, Cafes, Marktstaende, Gespraeche, Promenaden. Jeder Platz ist fest, darum sehen alle Spieler dieselben Leute.
const G = 40, F = ['f1', 'f2', 'f3', 'f4'], N = ['m1', 'm2', 'm3', 'm4'];
/** Rundwege ausserhalb der Haeuserbloecke */
export const strolls = [[84, 427, 368, 429.5], [-372, 440, 40, 462], [-1330, 366, -1000, 370], [-1286, -342, -966, -338], [96, 452, 366, 455], [-49, -1160, -46.500, -1094], [-34, -1160, -31.500, -1094]];
export class Crowd {
  constructor(W) {
    this.W = W; this.t = 0; this.grid = new Map(); const r = rng(977), pick = a => a[Math.floor(r() * a.length * .999)], any = () => pick(r() < .5 ? F : N); this.n = 0;
    const add = (x, z, yaw, anim, o = {}) => { const y = o.y ?? M.groundH(x, z, 60), k = `${Math.floor(x / G)}_${Math.floor(z / G)}`; if (o.y === undefined && (y < .6 || y > M.groundH(x, z, M.terrainH(x, z) + 2.6) + 1.5)) return; /* nie auf Daecher stellen */ const s = { x, y, z, yaw, anim, type: o.type || any(), seed: r(), p: o.p ?? r(), talk: o.talk, fest: o.fest | 0, halle: o.halle | 0, wies: o.fest === undefined ? 0 : 1, cool: 0 }; this.n++; this.grid.has(k) ? this.grid.get(k).push(s) : this.grid.set(k, [s]); };
    const at = (p, f, s) => [p.x + Math.sin(p.r) * f + Math.cos(p.r) * s, p.z + Math.cos(p.r) * f - Math.sin(p.r) * s], frei = (x, z) => { const y = M.groundH(x, z, 60); return !M.pushOut({ x, z }, .75, y + .2, y + 1.6); }, pair = (x, z, d = .55) => { const a = r() * 6.28; if (!frei(x, z)) return; for (const q of [1, -1]) add(x + Math.sin(a) * d * q, z + Math.cos(a) * d * q, a + (q > 0 ? Math.PI : 0), r() < .12 ? pick(['laugh', 'excited', 'drink']) : 'idle', { talk: 1, p: .3 }); };
    for (const p of props.lounger || []) if (r() < .62) add(...at(p, .12, 0), p.r, 'sun', { y: p.y });
    for (const p of props.bench_t || []) if (r() < .7) { const steht = r() < .25, [x, z] = steht ? at(p, .95, (r() - .5) * .8) : at(p, 0, (r() - .5) * .8); add(x, z, p.r + (steht ? (r() - .5) * 1.6 : 0), steht ? 'text' : 'seat', { y: p.y }); }
    for (const p of props.stall || []) { const a = at(p, -.95, .1), b = at(p, 1.5, (r() - .5)); add(...a, p.r, 'idle', { talk: 1, p: 0 }); if (r() < .7) add(...b, p.r + Math.PI, 'idle', { talk: 1 }); }
    for (const p of props.kiosk || []) { add(...at(p, 1.7, .4), p.r + Math.PI, r() < .5 ? 'phone' : 'idle', { talk: 1 }); add(...at(p, .32, .12), p.r, 'idle', { y: p.y + .06, talk: 1, p: 0 }); }
    for (const p of props.busstop || []) { add(...at(p, .5, -.9), p.r, 'text'); if (r() < .6) add(...at(p, .8, .7), p.r + .4, 'idle'); }
    for (const p of props.tisch_t || []) for (const q of [1, -1]) if (r() < .78) { const f = q * .72; add(p.x + Math.sin(p.r) * f, p.z + Math.cos(p.r) * f, p.r + (q > 0 ? Math.PI : 0), 'seat', { y: p.y, talk: r() < .6 }); }
    for (const p of props.bar || []) { add(...at(p, .1, .2), p.r + Math.PI, 'idle', { y: p.y, talk: 1, p: 0 }); for (const q of [-2.4, 2.5]) if (r() < .8) add(...at(p, -3.4, q), p.r + r(), pick(['dance', 'drink', 'dance', 'laugh']), { y: p.y }); for (const q of [-1.2, 0, 1.2]) if (r() < .7) add(...at(p, -2.35, q), p.r, 'seat', { y: p.y + .3, talk: r() < .5 }); }
    for (const p of props.volley || []) for (const [f, s] of [[2.6, 1.8], [4.4, -1.5], [-2.4, -1.6], [-4.6, 1.2]]) add(...at(p, s, f), p.r + (f > 0 ? -1.57 : 1.57), pick(['cheer', 'wait', 'cheer', 'idle']), { p: .5 });
    // Gespraeche und Telefonierende auf den Gehwegen
    for (const [X, Z] of [[M.XS, M.ZS], [M.XS2, M.ZS2]]) for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) for (let q = 0; q < 5; q++) { const e = r() * 4 | 0, u = .12 + r() * .76, a = M.RW + 1.05, x0 = X[i] + a, x1 = X[i + 1] - a, z0 = Z[j] + a, z1 = Z[j + 1] - a, x = e < 2 ? x0 + (x1 - x0) * u : e < 3 ? x0 : x1, z = e > 1 ? z0 + (z1 - z0) * u : e ? z0 : z1; if (q < 3) pair(x, z); else if (frei(x, z)) add(x, z, r() * 6.28, pick(['phone', 'text', 'phone', 'text', 'wait', 'drink'])); }
    for (const [x, z] of [[-44, -1174], [-36, -1190], [-45, -1192], [-40, -1172], [-48, -1178], [-32, -1181], [32, -1163], [-50, -1108], [-30, -1130]]) pair(x, z); for (const [x, z, a] of [[-198, -1150, 1], [-225, -1168, 2.5], [-210, -1175, 4], [-232, -1148, 5]]) add(x, z, a, pick(['cheer', 'dance', 'laugh', 'wave'])); for (const [x, z] of [[256, -1318], [268, -1312]]) add(x, z, 1.4, pick(['wait', 'phone', 'wave']));
    if (L.plaza) for (let i = 0; i < 9; i++) pair(L.plaza.x + (r() - .5) * 34, L.plaza.z + (r() - .5) * 22);
    // Strand: Leute am Wasser, Schwimmer
    for (const [x0, x1, z0, z1, n] of [[90, 366, 440, 540, 70], [-1330, -990, 366, 440, 46], [-1290, -960, -370, -230, 34]]) for (let i = 0, c = 0; i < 900 && c < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), h = M.terrainH(x, z); if (h > .35 && h < 1.15 && r() < .4) { c++; r() < .6 ? pair(x, z, .7) : add(x, z, r() * 6.28, pick(['idle', 'wait', 'dance', 'wave', 'drink', 'cheer']), { y: h }); } else if (h < -1.25 && h > -2.1) { c++; add(x, z, r() * 6.28, 'swim', { y: -.05 }); } }
    for (let i = 0; i < 16; i++) pair(-350 + r() * 380, 428 + r() * 34); for (const p of [...(props.kiste_t || [])].slice(0, 30)) if (r() < .25) add(p.x + 1.3, p.z, r() * 6, 'idle', { type: 'dock' });
    M.pools.forEach((p, i) => { if (p.typ === 'pool' && p.y < 5) for (const [u, v] of [[1.6 + i % 3, -1.4], [-.9 + i % 2, 1.5]]) add(p.x + u, p.z + v, i * 1.7 + u, 'swim', { y: p.w - .12 }); }); // Badegaeste in den Hotelbecken
    festLeute(add); schlossLeute(add);
  }
  /** sichtbare Plaetze besetzen, ferne raeumen */
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .25; const W = this.W, A = W.act, c = W.cam.position, zn = zeltNah(c.x, c.z) /* 0: weit weg, sonst Festzelt; negativ: noch davor */, zi = Math.abs(zn), max = (W.q.amb || 24) + (zi ? W.q.small ? 6 : 16 : 0), R = W.q.ambR || 60, P = [], jump = dist2(c.x, c.z, this.lx ?? 1e9, this.lz ?? 0) > 40, v = 1 - W.night * .75, nass = W.regen?.a > .35; let n = 0; this.lx = c.x; this.lz = c.z; if (jump) this.warm = 0;
    for (let i = A.peds.length - 1; i >= 0; i--) { const o = A.peds[i]; if (!o.amb) continue; const s = o.amb; if (o.st !== 'amb') { s.cool = W.time + 90; if (s.o === o) s.o = null; continue; } const weg = s.halle ? s.halle !== zi : zi && s.wies && (sd => zn > 0 ? sd > 24 || sd > 8 && A.hidden(s.x, s.z, 6) : sd > 38 || A.hidden(s.x, s.z, 7))(dist2(s.x, s.z, c.x, c.z)); if (weg || nass && s.anim === 'sun' && (dist2(s.x, s.z, c.x, c.z) > 45 || A.hidden(s.x, s.z, 3)) || dist2(s.x, s.z, c.x, c.z) > R + 14 || (W.mis.cur && W.mis.cine && dist2(s.x, s.z, c.x, c.z) < 9)) { W.humans.remove(o.h); A.peds.splice(i, 1); s.o = null; } else n++; }
    if (n >= max || W.player.v > 45) return; const gx = Math.floor(c.x / G), gz = Math.floor(c.z / G), k = Math.ceil(R / G); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) for (const s of this.grid.get(`${gx + i}_${gz + j}`) || []) { if (s.o || s.cool > W.time || nass && s.anim === 'sun' /* bei Regen bleiben die Liegen leer */ || s.p > v * A.density + .02) continue; const d = dist2(s.x, s.z, c.x, c.z); if (s.halle ? s.halle !== zi : zi && s.wies && (d > (zn > 0 ? 22 : 34) || A.hidden(s.x, s.z, 7))) continue; if (d < R && (d > R * .62 || s.halle && (zn < 0 || d > 9) || d < R && A.hidden(s.x, s.z, 6) || !this.warm)) P.push([s.fest === 1 && s.p === 0 ? d - 40 : d, s]); }
    P.sort((a, b) => a[0] - b[0]); for (const [, s] of P) { if (n >= max) break; if (W.cars.list.some(q => Math.abs(q.x - s.x) < 3 && Math.abs(q.z - s.z) < 3 && dist2(q.x, q.z, s.x, s.z) < q.L + .6)) continue; const h = W.humans.add(new Human(s.type, s.x, s.y, s.z, s.yaw, { seed: s.seed })); h.anim = s.anim; h.speed = s.anim === 'swim' ? .6 : 0; h.k = 13; h.still = 1; if (s.fest & 1) h.acc = h.acc & ~9 | 256; if (s.fest & 2) h.mass = 1; if (s.talk) h.talk = 1e6; A.peds.push(s.o = { st: 'amb', amb: s, h, hp: 40 }); n++; } this.warm = 1;
  }
  reset() { this.warm = 0; this.t = 0; for (const a of this.grid.values()) for (const s of a) s.o = null; }
}
export const strollBox = (p, R) => { const L = strolls.filter(b => p.x > b[0] - 60 && p.x < b[2] + 60 && p.z > b[1] - 70 && p.z < b[3] + 70); return L.length ? L[Math.floor(R() * L.length)] : null; };
