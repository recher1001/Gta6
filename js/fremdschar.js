// Die Rote Garde der Mitspieler: Schar und Wagenwand rechnet jeder nur fuer sich (schar.js, wagenwand.js). Damit die anderen die ganze Armee sehen, gehen alle Plaetze zweimal in der Sekunde als kurze Zeichenkette mit (net.js, Feld ga).
// Soldat = 6 Zeichen: x (2) und z (2) vom Spieler aus, Richtung, Haltung oder Fallhoehe. Wagen = 7 Zeichen, dazu der Turm. Hier wird nur gezeigt: getroffen und gerechnet wird beim Besitzer.
import { Staffel } from './staffel.js';
import * as M from './world_map.js';
import { Schar } from './schar.js'; import { ART } from './wagenwand.js'; import { Car } from './vehicles.js'; import { LACK } from './inselwehr.js'; import { ARMS } from './arms.js';
import { clamp, damp, dampA, dist2 } from './util.js';
const Z = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter(c => c !== '\\').join(''), B = Z.length, H = B * B / 2 | 0, W0 = Object.fromEntries([...Z].map((c, i) => [c, i])), PI2 = Math.PI * 2, R = Math.random;
const eins = v => Z[clamp(Math.round(v), 0, B - 1)], zwei = v => { const n = clamp(Math.round(v * 10) + H, 0, B * B - 1); return Z[n / B | 0] + Z[n % B]; }, dreh = a => Z[Math.round(((a % PI2 + PI2) % PI2) / PI2 * B) % B];
const lies = (s, i) => W0[s[i]] ?? 0, lies2 = (s, i) => (lies(s, i) * B + lies(s, i + 1) - H) / 10, winkel = (s, i) => lies(s, i) / B * PI2;
export class FremdSchar extends Schar {
  constructor(W) { super(W, 2100); this.fremd = 1; this.auto = []; this.nr = 0; this.flug = new Staffel(W, () => this.keil(), 0); }
  /** Flugstaffel ueber der naechsten fremden Armee */
  keil() { const W = this.W; if (W.raum.an || W.mis.cine || W.title) return null; let b = null; for (const o of W.net.others) if (o.ga?.S.length > 20 && (!b || o.d < b.d)) b = o; const u = b?.ga.S[0]; return u && { x: u.zx, y: b.ga.y, z: u.zz, yaw: u.zy, n: b.ga.l ? W.q.small ? 7 : 9 : 5, flug: null }; }
  get wand() { return { L: this.auto }; }
  /** die eigene Armee einpacken; null: gerade nichts zu schicken */
  pack() {
    const W = this.W, G = W.garde, P = W.player; if (!G?.an || !G.d.g) return null; if (++this.nr % 6 > 1 /* zweimal hintereinander, der Ersatzweg nimmt nur jede zweite Meldung */ || !W.net.others.some(o => !(o.d > 420))) return null;
    let s = '', c = ''; const br = G.d.l && G.e[0] < 3 ? 10 : 1; /* Riesenkolonne: je Reihe nur die Mitte, den Rest stellt der andere selbst dazu */ if (G.schar.da) for (let i = 0; i < G.schar.L.length && s.length < 1390; i += br) { const a = G.schar.L[i], b = br > 1 ? G.schar.L[i + 9] : a; if (!b) break; const u = br > 1 ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: a.yaw, f: a.f, art: a.art } : a; s += zwei(u.x - P.x) + zwei(u.z - P.z) + dreh(u.yaw) + eins(u.f > 0 ? 3 + u.f * 4 : u.art); } if (W.cars.mehr) for (const u of G.wand.L) c += zwei(u.x - P.x) + zwei(u.z - P.z) + dreh(u.yaw) + dreh(u.ty ?? u.yaw) + eins(u.f > 0 ? 3 + u.f * 4 : 0); return [Math.round(P.x * 10) / 10, Math.round(P.y * 10) / 10, Math.round(P.z * 10) / 10, s, c, ...(br > 1 ? [br] : [])];
  }
  /** ungeprueft von anderen: nur Zahlen in festen Grenzen */
  lesen(o, q) {
    if (!Array.isArray(q) || typeof q[3] !== 'string' || typeof q[4] !== 'string' || q[3].length > 1400 || q[4].length > 800) return; const t = this.W.time, g = o.ga ||= { S: [], C: [], t: -9 }; if (t - g.t < .25) return; const T = clamp(t - g.t, .25, 1.5), ok = (v, m) => typeof v === 'number' && isFinite(v) ? clamp(v, -m, m) : 0, x = ok(q[0], 1600), y = ok(q[1], 760), z = ok(q[2], 1600); g.t = t; g.y = y;
    const nimm = (L, s, n, f) => { const N = s.length / n | 0; if (L.length > N) L.length = N; for (let i = 0; i < N; i++) { const k = i * n, u = L[i], a = x + lies2(s, k), b = z + lies2(s, k + 2), e = u ? dist2(a, b, u.zx, u.zz) : 99, v = e < 25 ? 1 / T : 0, w = u || (L[i] = { neu: 1 }); w.wx = v ? (a - u.zx) * v : 0; w.wz = v ? (b - u.zz) * v : 0; w.zx = a; w.zz = b; w.zy = winkel(s, k + 4); if (e >= 25) w.neu = 1; f(w, lies(s, k + n - 1), k); } };
    const br = q[5] === 10 ? 10 : 1; g.l = br > 1; if (br > 1) { /* aus jeder Reihe werden zehn Mann */ const N = q[3].length / 6 | 0; let s = ''; for (let i = 0; i < N; i++) { const k = i * 6, a = lies2(q[3], k), b = lies2(q[3], k + 2), w = winkel(q[3], k + 4); for (let j = 0; j < 10; j++) { const u = (j - 4.5) * 1.2; s += zwei(a + Math.cos(w) * u) + zwei(b - Math.sin(w) * u) + q[3].slice(k + 4, k + 6); } } q = [x, y, z, s, q[4]]; }
    nimm(g.S, q[3], 6, (u, a) => { u.zf = a > 2 ? (a - 3) / 4 : 0; u.za = a > 2 ? 1 : a; }); nimm(g.C, q[4], 7, (u, a, k) => { u.zf = a > 2 ? (a - 3) / 4 : 0; u.zt = winkel(q[4], k + 5); });
  }
  update(dt) {
    this.flug.update(dt); const W = this.W, klein = W.q.small, S = [], C = []; for (const o of W.net.others) { const g = o.ga; if (!g) continue; if (W.time - g.t > 5 || o.d > 420 || o.f & 7) { o.ga = null; continue; } for (const u of g.S) { if (S.length >= 2000) break; u.gy = g.y; S.push(u); } for (const u of g.C) { if (C.length >= (klein ? 60 : 110)) break; u.gy = g.y; u.i = g.C.indexOf(u); C.push(u); } }
    const an = !W.raum.an && !W.mis.cine && !W.title; if (!S.length && !C.length || !an) { if (this.L.length || this.auto.length) { this.weg(); this.auto = []; } W.cars.mehr2 = null; this.da = false; return; } if (!this.V) this.bau(); this.da = true; this.fr++; this.L = S;
    const zug = (u, k) => { u.zx += u.wx * dt; u.zz += u.wz * dt; if (u.neu) { u.x = u.zx; u.z = u.zz; u.yaw = u.zy; } else { u.x = damp(u.x, u.zx, k, dt); u.z = damp(u.z, u.zz, k, dt); u.yaw = dampA(u.yaw, u.zy, 7, dt); } u.wx *= 1 - .5 * dt; u.wz *= 1 - .5 * dt; u.zf = Math.max(0, u.zf - dt); u.f = u.zf; }; let mv = 0, mn = 0; const ziel = [];
    for (let i = 0; i < S.length; i++) { const u = S[i]; zug(u, 7); if (u.neu) { u.neu = 0; u.a = R() * 6; u.y = u.by = M.groundH(u.x, u.z, u.gy + 1.2); } if ((i + this.fr) % 5 === 0) { u.by = u.f > 0 ? M.groundH(u.x, u.z, u.gy + 1.2) : M.walkH(u.x, u.z, u.y + 1); if (Math.abs(u.by - u.gy) > 12) u.by = M.groundH(u.x, u.z, u.gy + 1.2); } u.y = u.f > 0 ? u.by + u.f * 6.5 : damp(u.y, u.by, 14, dt); const v = Math.hypot(u.wx, u.wz); u.art = u.f > 0 ? 1 : u.za === 2 ? 2 : u.za === 0 || v > .5 ? 0 : 1; if (u.art === 0) { mv += v; mn++; } else if (u.art === 2) ziel.push(u); }
    const p = this.V[0][0], v = mn ? Math.min(7.5, mv / mn) : 0; p.speed = p.sv = damp(p.sv, v, 6, dt); for (const [g] of this.V) if (g !== p) { g.speed = g.sv = p.sv; g.ph = p.ph; }
    if (ziel.length && (this.cd -= dt) <= 0) { /* nur zu sehen und zu hoeren */ this.cd = .14; const u = ziel[R() * ziel.length | 0]; W.act.shoot({ x: u.x, y: u.y, z: u.z, yaw: u.yaw }, u.x + Math.sin(u.yaw) * 30, u.y + 1.3, u.z + Math.cos(u.yaw) * 30, { net: 1 }, ARMS[8]); }
    let bau = 1; const A = []; for (const u of C) {
      if (!u.c) { if (!bau) continue; bau = 0; /* einer je Bild, sonst ruckt es */ const c = u.c = new Car(ART[u.i % ART.length], u.zx, u.zz, u.zy, [...LACK], u.gy); c.mode = 'net'; c.lights = 1; c.heer = 1; c.ry = R() * 6; u.neu = 1; } const c = u.c, neu = u.neu; if (neu) { u.x = u.zx; u.z = u.zz; } zug(u, 5); u.neu = 0; const w = Math.hypot(u.wx, u.wz); c.x = u.x; c.z = u.z; c.yaw = u.yaw; c.f = u.f; c.ty = dampA(c.ty ?? u.zt, u.zt, 5, dt); c.spin += w * dt / (c.wr || .4); c.vx = u.wx; c.vz = u.wz;
      if (neu || c.f > 0 || w > .05 && (this.fr + u.i) % 3 === 0 || !c.fest) { if (neu || c.f > 0 || Math.abs(c.y - u.gy) > 12) c.y = u.gy; c.settle(); c.fest = 1; if (c.f > 0) { c.y += c.f * 6.5; c.fest = 0; } } A.push(c);
    }
    this.auto = A; W.cars.mehr2 = A;
  }
}
