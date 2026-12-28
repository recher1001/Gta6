import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { props, lampsAt } from './city.js';
import { wucht } from './fahrwerk.js';
import { kometVoll, clamp, dist2 } from './util.js';
import * as M from './world_map.js';
// Was am Strassenrand steht, gibt nach: Masten kippen um, Kisten und Baenke fliegen als echte Koerper weg, Hydranten sprudeln.
const MAST = { lamp: [5, 8, .16], tlight: [5.4, 8.5, .14], hwlamp: [8, 10, .2], laterneh: [2.9, 5.5, .14] };              // Laenge, Mindesttempo, Radius
const LOSE = { bench_t: 48, bin_t: 34, hydrant_t: 60, kasten_t: 38, kastenb_t: 38, pkiste_t: 5, pkisteb_t: 5, sack_t: 9, karton_t: 3, barrel_t: 30, barrelb_t: 30, crate_t: 36, crateb_t: 36, kiste_t: 34, tisch_t: 22, reifen_t: 12, gas_t: 18, karre_t: 20, fass_t: 45, barrier_t: 26, picknick_t: 70, parasol: 8, lounger: 18, schneemann: 60 }; // Masse in kg
const BAUM = { palm: 7, pine0: 9, pine1: 10, plane: 7, olive: 4.5, cypress: 7, fir0: 8, fir1: 9 }; // Hoehe; nur der Komet faehrt sie um, danach wachsen sie nach
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), nb = [], C = 8, gk = (i, j) => i * 8192 + j;
export class Bruch {
  constructor(W) {
    this.W = W; this.g = new Map(); this.los = []; this.weg = []; this.spr = []; this.T = 0; this.n = 0;
    for (const k of [...Object.keys(MAST), ...Object.keys(LOSE)]) { const bb = A.geo[k]?.boundingBox; if (!bb) continue; for (const p of props[k] || []) {
      if (!p.e) continue; const t = { k, p, x: p.x, y: p.y, z: p.z, m: LOSE[k] || 0, an: 1, r: MAST[k] ? MAST[k][2] : Math.min(1.2, Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * .5 * p.s) * (k === 'parasol' ? .1 : .9), b: null };
      M.near(p.x, p.z, .6, nb); for (const b of nb) if (b.x1 - b.x0 < 2.4 && b.z1 - b.z0 < 2.4 && Math.abs((b.x0 + b.x1) / 2 - p.x) < .5 && Math.abs((b.z0 + b.z1) / 2 - p.z) < .5) t.b = b;
      if (MAST[k]) lampsAt.forEach((l, i) => { if (Math.abs(l[0] - p.x) < 2.6 && Math.abs(l[2] - p.z) < 2.6 && !l[3] && Math.hypot(l[0] - p.x, l[2] - p.z) < 2.6) p.lp = i; });
      this.rein(t); } }
    this.gb = new Map(); this.liegt = []; const X = p => Math.round(p.x * 50) + '_' + Math.round(p.z * 50); for (const k in BAUM) { const L = new Map(); for (const p of props[k + '_l'] || []) L.set(X(p), p); for (const p of props[k] || []) { if (!p.e) continue; const t = { k, baum: 1, p, l: L.get(X(p)), x: p.x, y: p.y, z: p.z, r: .3 * p.s, h: BAUM[k] * p.s, an: 1, b: null }; if (t.l && !t.l.e) t.l = null; M.near(p.x, p.z, .5, nb); for (const b of nb) if (b.x1 - b.x0 < 1.6 && b.z1 - b.z0 < 1.6 && Math.abs((b.x0 + b.x1) / 2 - p.x) < .3 && Math.abs((b.z0 + b.z1) / 2 - p.z) < .3) t.b = b; const q = gk(Math.floor(t.x / C) + 400, Math.floor(t.z / C) + 400); (this.gb.get(q) || this.gb.set(q, []).get(q)).push(t); } }
  }
  /** Der Komet maeht Baeume um und wird dabei kaum langsamer */
  maehen(c, dt) {
    const v = Math.hypot(c.vx, c.vz); if (v < 7) return; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), ux = c.vx / v, uz = c.vz / v, vor = v * dt * 1.6 + .3, R = c.L + 1 + vor;
    for (let i = Math.floor((c.x - R) / C); i <= Math.floor((c.x + R) / C); i++) for (let j = Math.floor((c.z - R) / C); j <= Math.floor((c.z + R) / C); j++) for (const t of this.gb.get(gk(i + 400, j + 400)) || []) {
      if (!t.an || t.y > c.y + 1.6 || t.y + t.h * .7 < c.y) continue; const dx = t.x - c.x, dz = t.z - c.z, l = dx * ux + dz * uz, o = Math.abs(dx * uz - dz * ux), B = c.W + Math.abs(ux * q - uz * s) * (c.L - c.W); if (l < -c.L || l > c.L + t.r + vor || o > B + t.r + .25) continue;
      t.an = 0; t.t0 = this.T; if (t.b) t.b.off = 1; t.u = { e: t.p.e.slice(0), x: t.x, y: t.y, z: t.z }; const seit = (dx * uz - dz * ux) / (B + .3) * .5, fx = ux + uz * seit, fz = uz - ux * seit, n = Math.hypot(fx, fz) || 1, g = M.groundH(t.x + fx / n * t.h * .8, t.z + fz / n * t.h * .8, t.y + 2); t.f = { a: .05, w: clamp(v / t.h * .5, .9, 3), dx: fx / n, dz: fz / n, h: t.h, end: 1.5 - Math.atan2(clamp(g - t.y, -3, 3), t.h), sl: 0, sm: Math.min(2.6, v * .05), n: 0 }; this.liegt.push(t);
      c.vx *= .985; c.vz *= .985; const W = this.W; W.audio.crash(5, t.x, t.z); if (c === W.player.car) W.shake(.09); for (let k = 0; k < 4; k++) W.fx.smoke(t.x + (Math.random() - .5), t.y + .4 + k * .5, t.z + (Math.random() - .5), .9, .55); for (let k = 0; k < 12; k++) W.fx.emit(t.x + (Math.random() - .5) * 2, t.y + 1 + Math.random() * 3, t.z + (Math.random() - .5) * 2, c.vx * .25 + (Math.random() - .5) * 6, 1 + Math.random() * 4, c.vz * .25 + (Math.random() - .5) * 6, 1.1, .09, .05, .16, .26, .07, .9, 6);
    }
  }
  /** Stamm und Krone gemeinsam: Kippwinkel a, Groesse w */
  baumLage(t, a, w) { const u = t.u, f = t.f; for (const p of [t.p, t.l]) { if (!p) continue; const S = p.s * w; _r.makeRotationAxis(_n.set(f.dz, 0, -f.dx), a); _m.compose(_p.set(0, 0, 0), _q.setFromAxisAngle(UP, p.r), _s.set(S, S, S)).premultiply(_r); _m.elements[12] = u.x + f.dx * f.sl; _m.elements[13] = u.y; _m.elements[14] = u.z + f.dz * f.sl; p.e.set(_m.elements); const m = p.cy - p.y; this.neu({ p }, u.x + f.dx * (f.sl + m * Math.sin(a)), u.y + m * Math.cos(a), u.z + f.dz * (f.sl + m * Math.sin(a))); } }
  baeume(dt) {
    const W = this.W; for (let i = this.liegt.length - 1; i >= 0; i--) { const t = this.liegt[i], f = t.f, alt = this.T - t.t0; if (t.wa === undefined) {
      if (!f.ruht) { f.w += (1.5 * 9.81 / f.h) * Math.sin(f.a) * dt; f.a += f.w * dt; f.sl += (f.sm - f.sl) * Math.min(1, dt * 5); if (f.a >= f.end) { f.a = f.end; if (!f.n++) { W.audio.crash(4, t.x, t.z); for (let k = 1; k < 4; k++) W.fx.smoke(t.x + f.dx * f.h * k * .28, t.y + .3, t.z + f.dz * f.h * k * .28, 1.4, .5); f.w *= -.16; } else { f.w = 0; f.ruht = 1; } } this.baumLage(t, f.a, 1); if (f.ruht) for (const p of [t.p, t.l]) if (p) { p.dy = 0; p.id = NID.n++; } }
      /* nach zwanzig Sekunden waechst er nach, sobald niemand auf der Stelle steht */ if (alt > 20 && dist2(t.x, t.z, W.player.x, W.player.z) > 9 && !W.cars.list.some(c => dist2(c.x, c.z, t.x, t.z) < 4)) { t.wa = 0; f.sl = 0; } }
      else { t.wa = Math.min(1, t.wa + dt / 1.6); const k = t.wa * t.wa * (3 - 2 * t.wa); this.baumLage(t, 0, .06 + .94 * k); if (t.wa === 1) { this.liegt.splice(i, 1); for (const p of [t.p, t.l]) if (p) { this.neu({ p }, p.x, p.cy, p.z); p.dy = 0; p.id = NID.n++; } t.p.e.set(t.u.e); if (t.b) t.b.off = 0; t.u = t.f = null; t.wa = undefined; t.an = 1; } } }
  }
  rein(t) { const k = t.gk = gk(Math.floor(t.x / C) + 400, Math.floor(t.z / C) + 400); (this.g.get(k) || this.g.set(k, []).get(k)).push(t); }
  raus(t) { const L = this.g.get(t.gk), i = L ? L.indexOf(t) : -1; if (i >= 0) L.splice(i, 1); }
  um(x, z, r, f) { for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) { const L = this.g.get(gk(i + 400, j + 400)); if (L) for (let q = L.length - 1; q >= 0; q--) if (L[q]) f(L[q]); } }
  /** Autos gegen alles, was nachgibt: laeuft vor der Autophysik, damit der Wagen nicht erst haengen bleibt */
  auto(c, dt) {
    let v = Math.hypot(c.vx, c.vz); const schub = v < 1.6 && Math.abs(c.thr) > .2; if (v < 1.6 && !schub) return; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), g = schub ? Math.sign(c.thr) * 1.6 : 0; if (schub) v = 1.6; const vl = g || c.vx * s + c.vz * q, vor = v * dt * 1.6 + .14;
    this.um(c.x, c.z, c.L + 1.4 + vor, t => { if (!t.an || t.y > c.y + 1.3 || t.y < c.y - 1.6) return; const dx = t.x - c.x, dz = t.z - c.z, l = dx * s + dz * q, o = dx * q - dz * s, M_ = MAST[t.k]; if (Math.abs(o) > c.W + t.r + .1 || l > c.L + t.r + (vl > 0 ? vor : .08) || -l > c.L + t.r + (vl < 0 ? vor : .08)) return;
      const wx = (g ? s * g : c.vx) + c.yr * dz, wz = (g ? q * g : c.vz) - c.yr * dx, w = Math.hypot(wx, wz) || 1; if ((wx * dx + wz * dz) < 0 && Math.abs(l) > c.L * .8) return; if (M_ && w < M_[1]) return; const me = c === this.W.player.car;
      if (M_) { const dv = Math.min(v * .4, 1.1 + v * .05) / v; wucht(c, -c.vx * dv, -c.vz * dv); c.vx *= 1 - dv; c.vz *= 1 - dv; c.yr += clamp(o * .16 * Math.sign(vl) * w * .06, -.7, .7); c.damage(Math.min(9, v * .28), this.W, 1); this.W.crash(c, Math.min(8, 3 + v * .16), t.x, t.z); this.kipp(t, wx / w, wz / w, w); }
      else { const dv = Math.min(.35, t.m / 1500 * 1.3); c.vx *= 1 - dv; c.vz *= 1 - dv; const e = clamp(o / (c.W + .1), -1, 1); this.stoss(t, wx * 1.06 + q * e * w * .22, 1.1 + w * .13 + Math.random() * .9, wz * 1.06 - s * e * w * .22, w, l * .1); if (w > 3) { const h = Math.min(6, 1.6 + t.m * .04 + w * .06); if (me && this.T - (this.ton || 0) > .09) { this.ton = this.T; this.W.shake(.03 + t.m * .0016 * Math.min(1, w / 14)); } this.W.audio.crash(h, t.x, t.z); if (t.m > 25) c.damage(w * .06, this.W, 1); } } });
  }
  /** nimmt das Hindernis weg und reisst mit, was am selben Fleck steht oder darauf liegt */
  los_(t, mit) { this.raus(t); t.an = 0; t.t0 = this.T; for (const o of this.W.act.peds) if (o.st === 'amb' && dist2(o.h.x, o.h.z, t.x, t.z) < 1.4) this.W.act.scare(o, t.x, t.z); if (!t.u) { t.u = { e: t.p.e.slice(0), x: t.x, y: t.y, z: t.z }; this.weg.push(t); } if (t.b) t.b.off = 1; if (t.k === 'hydrant_t' && !t.nass) { t.nass = 1; this.spr.push({ x: t.x, y: t.y + .1, z: t.z, t: 26 }); } if (mit) { const L = []; this.um(t.x, t.z, .6, o => { if (o !== t && o.an && o.m && dist2(o.x, o.z, t.x, t.z) < .56) L.push(o); }); for (const o of L) mit(o); } }
  kipp(t, dx, dz, v) {
    this.los_(t, o => this.stoss(o, dx * v * .8, 2, dz * v * .8, v, 0)); const h = MAST[t.k][0], wd = M.ray(t.x + dx * .6, t.y + 1.2, t.z + dz * .6, dx, 0, dz, h), g = M.groundH(t.x + dx * h, t.z + dz * h, t.y + 1.5); let end = 1.515 - Math.atan2(clamp(g - t.y, -1.6, 1.6), h); if (wd < h - .4) end = Math.asin(clamp((wd + .5) / h, .12, 1)); t.f = { a: .02, w: clamp(v / h * .62, .7, 2.6), dx, dz, h, end, sl: 0, sm: Math.min(1.1, v * .045), n: 0 }; this.los.push(t); t.p.aus = 1; const i = t.p.lp; if (i !== undefined) this.W.fx.lampe(i, -1);
    for (let k = 0; k < 2; k++) this.W.fx.smoke(t.x, t.y + .2, t.z, .8, .6); if (this.W.night > .3) this.W.fx.sparks(t.x, t.y + h * .8, t.z, 12);
  }
  /** (vx, vy, vz) Geschwindigkeit nach dem Treffer, v Tempo des Autos */
  stoss(t, vx, vy, vz, v, dreh = 0) {
    this.los_(t, o => this.stoss(o, vx * (.75 + Math.random() * .3), vy + Math.random() * 1.6, vz * (.75 + Math.random() * .3), v)); const p = t.p, bb = A.geo[t.k].boundingBox, S = p.s; let c = t.c;
    if (!c) { bb.getCenter(_c).multiplyScalar(S); c = t.c = { o: _c.clone(), h: bb.getSize(new THREE.Vector3()).multiplyScalar(S * .5), q: new THREE.Quaternion().setFromAxisAngle(UP, p.r), p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), z: 0 }; if (t.k === 'parasol') { c.h.x *= .8; c.h.z *= .8; } c.h.max(_v.set(.05, .05, .05)); c.p.copy(c.o).applyQuaternion(c.q).add(_v.set(p.x, p.y, p.z)); const a = c.h.x * c.h.x, b = c.h.y * c.h.y, d = c.h.z * c.h.z; c.i = new THREE.Vector3(3 / (b + d), 3 / (a + d), 3 / (a + b)); }
    const sw = 1 / (1 + t.m * .012); c.v.set(vx, vy * (.6 + sw * .7), vz); const l = Math.hypot(vx, vz) || 1, r = Math.min(9, v * .42) * (.5 + sw); c.w.set(vz / l * r + (Math.random() - .5) * 2, (Math.random() - .5) * r * .9, -vx / l * r + (Math.random() - .5) * 2); c.z = 0; if (!this.los.includes(t)) this.los.push(t);
  }
  /** Druckwelle */
  knall(x, z, R = 7) { const L = []; this.um(x, z, R, t => { if (t.an && dist2(t.x, t.z, x, z) < R) L.push(t); }); for (const t of L) { if (!t.an) continue; const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) || 1, k = 1 - d / R; if (MAST[t.k]) { if (k > .35) this.kipp(t, dx / d, dz / d, 9 + k * 6); } else this.stoss(t, dx / d * (3 + k * 12), 3 + k * 6, dz / d * (3 + k * 12), 10); } }
  koerper(t, dt) {
    const c = t.c, n = dt > .02 ? 3 : 2, h = dt / n; let g = M.groundH(c.p.x, c.p.z, c.p.y + .6), auf = 0; if (g < -.4) { if (c.p.y < .1) { c.v.multiplyScalar(1 - dt * 3); c.v.y += (c.p.y < -.25 ? 7 : -3) * dt; c.w.multiplyScalar(1 - dt * 2); if (!t.pl) { t.pl = 1; this.W.fx.splash(c.p.x, c.p.z, 14, .8); this.W.audio.splash?.(); } } g = -9; }
    for (let s = 0; s < n; s++) {
      c.v.y -= 9.81 * h; c.p.addScaledVector(c.v, h); const wl = c.w.length(); if (wl > 1e-4) { if (wl > 14) c.w.multiplyScalar(14 / wl); _w.setFromAxisAngle(_n.copy(c.w).normalize(), Math.min(wl, 14) * h); c.q.premultiply(_w).normalize(); }
      if (c.p.y - Math.hypot(c.h.x, c.h.y, c.h.z) > g) continue; let tief = 0; _q.copy(c.q).invert();
      for (let i = 0; i < 8; i++) { const r = _v.set(i & 1 ? c.h.x : -c.h.x, i & 2 ? c.h.y : -c.h.y, i & 4 ? c.h.z : -c.h.z).applyQuaternion(c.q), e = g - (c.p.y + r.y); if (e <= 0) continue; tief = Math.max(tief, e); auf++; const ux = c.v.x + c.w.y * r.z - c.w.z * r.y, uy = c.v.y + c.w.z * r.x - c.w.x * r.z, uz = c.v.z + c.w.x * r.y - c.w.y * r.x; if (uy >= 0) continue;
        const wirk = (nx, ny, nz) => { _n.set(r.y * nz - r.z * ny, r.z * nx - r.x * nz, r.x * ny - r.y * nx).applyQuaternion(_q); return 1 / (1 + _n.x * _n.x * c.i.x + _n.y * _n.y * c.i.y + _n.z * _n.z * c.i.z); }, stoss = (jx, jy, jz) => { c.v.x += jx; c.v.y += jy; c.v.z += jz; _n.set(r.y * jz - r.z * jy, r.z * jx - r.x * jz, r.x * jy - r.y * jx).applyQuaternion(_q).multiply(c.i).applyQuaternion(c.q); c.w.add(_n); };
        const j = -(1 + (uy < -1.2 ? .28 : 0)) * uy * wirk(0, 1, 0); stoss(0, j, 0); const ut = Math.hypot(ux, uz); if (ut > 1e-3) { const jt = Math.min(.55 * j, ut * wirk(ux / ut, 0, uz / ut)); stoss(-ux / ut * jt, 0, -uz / ut * jt); } if (uy < -2.2 && this.T - (t.kl || 0) > .12) { t.kl = this.T; const a = clamp(-uy / 9, .1, .8) * clamp(t.m / 22, .3, 1.2); if (dist2(c.p.x, c.p.z, this.W.player.x, this.W.player.z) < 50) this.W.audio.thud(a * clamp(1 - dist2(c.p.x, c.p.z, this.W.player.x, this.W.player.z) / 50)); if (t.m > 8) this.W.fx.smoke(c.p.x, g + .1, c.p.z, .5, .6); } }
      if (tief > .004) c.p.y += tief * .5;
    }
    { const q = nq; q.x = c.p.x; q.z = c.p.z; const w = M.pushOut(q, Math.min(.5, Math.min(c.h.x, c.h.z) + .05), c.p.y - .1, c.p.y + .3); if (w) { c.p.x = q.x; c.p.z = q.z; const vn = c.v.x * w.nx + c.v.z * w.nz; if (vn < 0) { c.v.x -= w.nx * vn * 1.35; c.v.z -= w.nz * vn * 1.35; c.w.multiplyScalar(.7); if (vn < -3) this.W.audio.crash(-vn * .5, c.p.x, c.p.z); } } }
    if (auf) { c.w.multiplyScalar(1 - dt * 1.4); } this.lage(t); t.t += dt; if (t.pl ? this.T - t.t0 > 9 : auf && c.v.lengthSq() < .05 && c.w.lengthSq() < .16) c.z += dt; else c.z = 0; return c.z > .35 || this.T - t.t0 > 14;
  }
  lage(t) { const c = t.c, S = t.p.s, e = t.p.e; _p.copy(c.o).applyQuaternion(c.q).negate().add(c.p); _m.compose(_p, c.q, _s.set(S, S, S)); e.set ? e.set(_m.elements) : _m.toArray(e); t.x = c.p.x; t.z = c.p.z; t.y = c.p.y - c.h.y; this.neu(t, t.x, c.p.y, t.z); }
  neu(t, x, y, z) { const p = t.p, b = p.bk; p.dy = 1; if (b) { const o = p.bi * 5; b.d[o] = x; b.d[o + 1] = y; b.d[o + 2] = z; b.d[o + 4] = Math.max(b.d[o + 4], y + 1); const r = Math.hypot(x - b.x, z - b.z) + p.R + 1; if (r > b.rh) { b.rh = r; b.r = Math.max(b.r, r + 4); b.f.rh = Math.max(b.f.rh, r); } } }
  fall(t, dt) {
    const f = t.f; f.w += (1.5 * 9.81 / f.h) * Math.sin(f.a) * dt; f.a += f.w * dt; f.sl += (f.sm - f.sl) * Math.min(1, dt * 5); let aus = 0;
    if (f.a >= f.end) { f.a = f.end; if (f.w > .5) { const x = t.u.x + f.dx * f.h * Math.sin(f.a), z = t.u.z + f.dz * f.h * Math.sin(f.a), y = t.u.y + f.h * Math.cos(f.a) + .1; this.W.audio.crash(3 + f.w * 1.6, x, z); if (!f.n++) { this.W.fx.sparks(x, y + .2, z, 10); for (let k = 0; k < 4; k++) this.W.fx.smoke(t.u.x + f.dx * f.h * (.4 + k * .2), y - .1, t.u.z + f.dz * f.h * (.4 + k * .2), 1, .65); } f.w *= -.2; } else { f.w = 0; aus = 1; } }
    const S = t.p.s; _r.makeRotationAxis(_n.set(f.dz, 0, -f.dx), f.a); _m.compose(_p.set(0, 0, 0), _q.setFromAxisAngle(UP, t.p.r), _s.set(S, S, S)).premultiply(_r); _m.elements[12] = t.u.x + f.dx * f.sl; _m.elements[13] = t.u.y + .06 * Math.sin(f.a); _m.elements[14] = t.u.z + f.dz * f.sl; t.p.e.set(_m.elements); this.neu(t, t.u.x + f.dx * f.h * .5 * Math.sin(f.a), t.u.y + f.h * .5 * Math.cos(f.a), t.u.z + f.dz * f.h * .5 * Math.sin(f.a)); return aus;
  }
  still(t) { t.p.dy = 0; t.p.id = NID.n++; if (t.c && !t.pl) { t.an = 1; t.r = Math.max(.25, Math.min(t.c.h.x, t.c.h.z)); this.rein(t); } if (t.pl) t.p.off = 1; }
  /** steht wieder da, sobald niemand mehr in der Naehe ist */
  heil(t) { if (t.an) this.raus(t); const p = t.p, u = t.u; p.e.set(u.e); t.x = u.x; t.y = u.y; t.z = u.z; p.off = 0; p.aus = 0; this.neu(t, p.x, p.cy, p.z); p.dy = 0; p.id = NID.n++; t.u = t.c = t.f = null; t.nass = t.pl = 0; t.an = 1; const bb = A.geo[t.k].boundingBox; t.r = MAST[t.k] ? MAST[t.k][2] : Math.min(1.2, Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * .5 * p.s) * (t.k === 'parasol' ? .1 : .9); this.rein(t); if (t.b) t.b.off = 0; if (p.lp !== undefined) this.W.fx.lampe(p.lp, 0); }
  update(dt) {
    this.T += dt; const W = this.W, P = W.player; for (const c of W.cars.list) if (!c.boat && !c.air && !c.sunk && !c.gone && c.mode !== 'rail' && dist2(c.x, c.z, P.x, P.z) < 140 && c.y - M.groundH(c.x, c.z, c.y + 1) < 1.4) this.auto(c, dt);
    for (const c of W.cars.list) if (kometVoll(c) && !c.sunk && !c.gone && dist2(c.x, c.z, P.x, P.z) < 200) this.maehen(c, dt); if (this.liegt.length) this.baeume(dt);
    for (let i = this.los.length - 1; i >= 0; i--) { const t = this.los[i]; if (t.f && !t.c ? this.fall(t, dt) : this.koerper(t, dt)) { this.los.splice(i, 1); this.still(t); } }
    for (let i = this.spr.length - 1; i >= 0; i--) { const s = this.spr[i]; s.t -= dt; if (s.t < 0) { this.spr.splice(i, 1); continue; } const d = dist2(s.x, s.z, P.x, P.z); if (d > 90) continue; const k = Math.min(1, s.t / 4), R = Math.random; s.a = (s.a || 0) + dt * 90; while (s.a > 1) { s.a--; W.fx.emit(s.x + (R() - .5) * .1, s.y + R() * .15, s.z + (R() - .5) * .1, (R() - .5) * 1.5, (7.2 + R() * 2.6) * k, (R() - .5) * 1.5, 1.35, .06, .24 + R() * .16, .84, .92, 1, .3, 9.5); } if ((s.s = (s.s || 0) - dt) < 0) { s.s = .22; W.audio.noise(.34, 2600, 'bandpass', clamp(1 - d / 45) * .22 * k, .6, 1700); } }
    if (this.weg.length && (this.ht = (this.ht || 0) + dt) > 1) { this.ht = 0; for (let i = this.weg.length - 1; i >= 0; i--) { const t = this.weg[i]; if (this.los.includes(t)) continue; const d = Math.min(dist2(t.u.x, t.u.z, P.x, P.z), dist2(t.x, t.z, P.x, P.z)); if (d > 170 && this.T - t.t0 > 25 || this.weg.length > 160 && i < 20 && d > 60) { this.weg.splice(i, 1); this.heil(t); } } }
  }
}
export const NID = { n: 1e6 }; const nq = { x: 0, z: 0 };
