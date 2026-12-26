// Tiere: Tauben in den Staedten, Moewen am Wasser, Schafe und Hasen auf dem Land, Schmetterlinge am Tag. Wo sie wohnen, steht je Feld fest (eigener Zufall), darum sehen alle Mitspieler dieselben Orte.
// Keinem Tier passiert etwas: Sie fliegen auf, laufen weg oder springen zur Seite. Fluegel und Beine bewegt der Shader (materials.js, tier).
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { Pool } from './props.js';
import { modelMaterial } from './materials.js';
import { A } from './assets.js';
import { rng, clamp, damp, dampA, dist2, wrap } from './util.js';
const mx = new THREE.Matrix4(), q0 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), R = Math.random, F = 56, _n = [];
/** aT: Fluegel = (Weg ab dem Gelenk mit Seite, 1, 0), Beine = (Takt, 2, Hoehe des Gelenks) */
const teile = (k, art, g, h) => { const G = A.geo[k], p = G.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (art === 1) { const d = Math.max(Math.abs(x) - g, 0); a[i * 3] = Math.sign(x) * d; a[i * 3 + 1] = d > 0 ? 1 : 0; } else if (y < h) { a[i * 3] = h > .3 ? (x > 0) === (z > 0) ? 0 : Math.PI : z > 0 ? 0 : 2.4; a[i * 3 + 1] = 2; a[i * 3 + 2] = h; } } G.setAttribute('aT', new THREE.BufferAttribute(a, 3)); };
/** Abstand zur Mitte der naechsten Strasse, Stadtstrassen eingeschlossen */ const weit = (x, z) => { const t = M.townAt(x, z, 2); let d = M.roadDist(x, z); if (t) { for (const v of t.XS) d = Math.min(d, Math.abs(x - v)); for (const v of t.ZS) d = Math.min(d, Math.abs(z - v)); } return d; };
const HASE = [[.27, .19, .12], [.34, .25, .17], [.2, .16, .13]], FALTER = [[.95, .55, .08], [.9, .88, .8], [.2, .42, .85], [.95, .82, .2], [.75, .2, .1]], WOLLE = [[1, 1, 1]];
export class Tiere {
  constructor(W, scene) {
    this.W = W; this.L = []; this.feld = new Map(); this.t = 0; this.G = []; this.an = !!A.geo.schaf; if (!this.an) return; const s = W.q.small; teile('taubef', 1, .046); teile('moewef', 1, .072); teile('falter', 1, .0015); teile('schaf', 2, 0, .42); teile('hase', 2, 0, .075); for (const k of ['taube', 'moewe']) teile(k, 2, 0, 0);
    const mat = modelMaterial({ blank: true, tier: true }), P = (k, n, sch) => new Pool(scene, A.geo[k], mat, n, sch); this.P = { taube: P('taube', 60, true), taubef: P('taubef', 60, false), moewe: P('moewe', 24, true), moewef: P('moewef', 34, false), schaf: P('schaf', s ? 12 : 28, true), hase: P('hase', 16, true), falter: P('falter', 14, false) }; this.max = s ? .6 : 1;
  }
  // ---- Wo wohnt was
  frei(x, z, r) { M.near(x, z, r, _n); return !_n.length; }
  besetzen(i, j) {
    const r = rng(i * 7919 + j * 104729 + 5), L = []; let x, z; /* freie Stelle im Feld suchen */ for (let v = 0; v < 9; v++) { x = (i + .1 + .8 * r()) * F; z = (j + .1 + .8 * r()) * F; const c = M.inCity(x, z, 6); if (M.terrainH(x, z) > .5 && weit(x, z) > (c ? 7.6 : 16) && this.frei(x, z, c ? 1 : 5)) break; } const w = r(), n = r(), h = M.terrainH(x, z), stadt = M.inCity(x, z, 6), add = (art, X, Z, o = {}) => L.push({ art, x: X, z: Z, hx: x, hz: z, y: 0, yaw: r() * 6.28, st: 'ruh', t: r() * 5, ph: r(), am: 0, s: .92 + r() * .18, v: 0, pit: 0, rol: 0, sx: X, sz: Z, ...o });
    if (h < .5) return L; const kueste = !stadt && h < 4 && [[40, 0], [-40, 0], [0, 40], [0, -40]].some(([a, b]) => M.terrainH(x + a, z + b) < -.3), am = M.QUAY && x > M.QUAY.x0 && x < M.QUAY.x1 && z > 422 && z < M.QUAY.z - 3;
    const gruppe = (art, k, R0, o) => { for (let q = 0, v = 0; q < k && v < 40; v++) { const a = r() * 6.28, d = R0 * Math.sqrt(r()), X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (!this.frei(X, Z, art === 'schaf' ? 1.2 : .5) || weit(X, Z) < (art === 'schaf' ? 9 : art === 'hase' ? 8 : stadt ? 6.8 : 5) || M.terrainH(X, Z) < .5 || M.poolAt(X, Z)) continue; add(art, X, Z, o?.()); q++; } };
    if (am || kueste) { if (w < .3) gruppe('moewe', 2 + (n * 3 | 0), 7); return L; }
    if (stadt) { if (w < .6) gruppe('taube', 4 + (n * 5 | 0), 3.4); return L; }
    const schnee = M.snowAt(x, z) > .5, hang = Math.hypot(M.terrainH(x + 6, z) - M.terrainH(x - 6, z), M.terrainH(x, z + 6) - M.terrainH(x, z - 6)) / 12; if (h < 5 || hang > .32 || M.istKahl(x, z, 6) || (z > -520 && z < -400 && x < -960)) return L;
    if (!schnee && w < .24 && this.frei(x, z, 5) && weit(x, z) > 16) gruppe('schaf', 4 + (n * 5 | 0), 11); else if (w > .72) gruppe('hase', 1 + (n * 2.6 | 0), 8, () => ({ c: schnee ? [.95, .95, .97] : HASE[r() * 3 | 0] })); return L;
  }
  /** Laerm oder ein Schuss: alles in der Naehe erschrickt */
  schreck(x, z, r = 40) { for (const o of this.L) if (dist2(o.x, o.z, x, z) < r * 1.4) this.flucht(o, x, z, 1); }
  flucht(o, x, z, arg) {
    const vogel = o.art === 'taube' || o.art === 'moewe', a = Math.atan2(o.x - x, o.z - z); if (vogel) { if (o.st === 'flug') { o.t = Math.max(o.t, 5); return; } o.st = 'flug'; o.t = 6 + R() * 7; o.yaw = a + (R() - .5) * 1.4; o.vy = 2.4 + R() * 1.6; o.v = o.art === 'moewe' ? 4 : 5; o.dr = (R() < .5 ? -1 : 1) * (.35 + R() * .4); o.am = 1; if (this.W.time - (this.ft || 0) > .25) { this.ft = this.W.time; this.W.audio.fluegel?.(o.x, o.z); } return; }
    if (o.st !== 'weg' && o.art === 'schaf' && R() < .3) this.W.audio.maeh?.(o.x, o.z, o.s); o.st = 'weg'; o.arg = arg ? 1 : 0; o.t = o.art === 'hase' ? 2.2 + R() * 1.5 : arg ? 2.5 + R() * 2 : 1.2 + R(); o.ziel = a + (R() - .5) * .7;
  }
  // ---- Ablauf
  update(dt) {
    if (!this.an) return; const W = this.W, C = W.cam.position, P = W.player, L = this.L; if ((this.t -= dt) < 0) {
      this.t = .15; const ci = Math.floor(C.x / F), cj = Math.floor(C.z / F), k = 2; let neu = 0; for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) { const key = i * 4096 + j; if (this.feld.has(key) || neu > 2) continue; neu++; const B = this.besetzen(i, j); this.feld.set(key, B); for (const o of B) { if (R() > this.max) continue; if (o.art === 'taube' && W.night > .7) continue; o.y = M.groundH(o.x, o.z); this.neigen(o); L.push(o); } }
      for (const [key] of this.feld) { const i = Math.round(key / 4096), j = key - i * 4096; if (Math.abs(i - ci) > k + 1 || Math.abs(j - cj) > k + 1) this.feld.delete(key); } for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; if (dist2(o.hx, o.hz, C.x, C.z) > F * 5.2 || o.fort && dist2(o.x, o.z, C.x, C.z) > 60) L.splice(i, 1); }
      const G = this.G; G.length = 0; if (!W.raum.an) { if (!P.car) G.push([P.x, P.z, P.h.speed > 4 ? 1.7 : 1, 0, P.y]); for (const c of W.cars.list) if (c.v > 2.5 && Math.abs(c.x - C.x) < 130 && Math.abs(c.z - C.z) < 130 && !(c.y - M.terrainH(c.x, c.z) > 12)) G.push([c.x + c.vx * .35, c.z + c.vz * .35, 2 + clamp(c.v / 12, 0, 2), 1, c.y]); for (const o of W.net.others) if (o.h?.show && o.x_ !== undefined && !o.car) G.push([o.x_, o.z_, 1, 0, o.h.y]); } if (!W.raum.an) for (const o of W.act.peds) if (o.h.speed > .3 && Math.abs(o.h.x - C.x) < 45 && Math.abs(o.h.z - C.z) < 45) G.push([o.h.x, o.h.z, .45, 0, o.h.y]); this.streifen();
    }
    for (const o of L) this[o.art === 'taube' || o.art === 'moewe' ? 'vogel' : 'laeufer'](o, dt); this.falter(dt);
  }
  gefahr(o, r) { for (const g of this.G) if (dist2(g[0], g[1], o.x, o.z) < r * g[2] && Math.abs(g[4] - o.y) < 6) return g; return null; }
  neigen(o) { const s = Math.sin(o.yaw) * .35, c = Math.cos(o.yaw) * .35, l = o.art === 'schaf' ? 1.2 : .6; o.gn = Math.atan2(M.groundH(o.x - s * l, o.z - c * l, o.y + 1) - M.groundH(o.x + s * l, o.z + c * l, o.y + 1), .7 * l); if (Math.abs(o.gn) > .7) o.gn = 0; }
  vogel(o, dt) {
    const W = this.W, m = o.art === 'moewe'; o.t -= dt; if (o.st === 'flug') {
      const nah = o.t < 0, d = dist2(o.x, o.z, o.sx, o.sz), g = M.groundH(o.x, o.z, o.y + .5), hoch = m ? 13 : 8; o.ph += dt * (m ? 2.7 : 6.2) * (o.am > .4 ? 1 : .5);
      if (!nah) { o.v = damp(o.v, m ? 8.5 : 10, 1, dt); o.vy = damp(o.vy, clamp((Math.max(g, 0) + hoch - o.y) * .8, -2, 3.4), 1.6, dt); if (d > 26) o.yaw = dampA(o.yaw, Math.atan2(o.sx - o.x, o.sz - o.z), 1.1, dt); else o.yaw += o.dr * dt; if (this.G.some(q => dist2(q[0], q[1], o.sx, o.sz) < 9 * q[2])) o.t = Math.max(o.t, 1.5); }
      else { /* Anflug auf den alten Platz */ const w = Math.atan2(o.sx - o.x, o.sz - o.z), dy = M.groundH(o.sx, o.sz) - o.y; o.yaw = dampA(o.yaw, w, d < 6 ? 6 : 2, dt); o.v = damp(o.v, clamp(d * .75, .6, m ? 8 : 9), 2.5, dt); o.vy = damp(o.vy, clamp(dy / Math.max(d / Math.max(o.v, 1), .25), -5, 3), 4, dt); if (d < .5 && dy > -.25) { o.st = 'ruh'; o.x = o.sx; o.z = o.sz; o.y = M.groundH(o.x, o.z); o.t = 1 + R() * 3; o.v = 0; o.rol = o.pit = 0; this.neigen(o); return; } }
      const yv = o.yaw; o.x += Math.sin(yv) * o.v * dt; o.z += Math.cos(yv) * o.v * dt; o.y = Math.max(o.y + o.vy * dt, g + .12); o.rol = damp(o.rol, nah ? 0 : -wrap(o.yaw - (o.ya ?? o.yaw)) / Math.max(dt, .001) * .55, 3, dt); o.ya = o.yaw; o.am = damp(o.am, o.vy > .4 || nah && d < 7 ? 1 : m ? .16 : .75, 3, dt); o.pit = damp(o.pit, clamp(-o.vy * .09, -.45, .3), 4, dt); return; }
    const g = this.gefahr(o, m ? 4.2 : 3); if (g && !(g[3] === 0 && g[2] === 1 && W.player.h.speed < 1.2 && dist2(g[0], g[1], o.x, o.z) > 1.5)) return this.flucht(o, g[0], g[1]);
    if (o.t < 0) { const z = R(); if (z < .5) { o.st = 'lauf'; o.t = .6 + R() * 1.6; o.ziel = dist2(o.x, o.z, o.hx, o.hz) > 5 ? Math.atan2(o.hx - o.x, o.hz - o.z) : o.yaw + (R() - .5) * 2.4; } else if (!m || z > .85) { o.st = 'pick'; o.t = .8 + R() * 1.6; } else { o.st = 'ruh'; o.t = 1 + R() * 4; } }
    if (o.st === 'lauf') { o.yaw = dampA(o.yaw, o.ziel, 5, dt); const v = m ? .35 : .42, x = o.x + Math.sin(o.yaw) * v * dt, z = o.z + Math.cos(o.yaw) * v * dt; if (this.weg(x, z, .25, 1)) { o.x = x; o.z = z; o.sx = x; o.sz = z; o.y = M.groundH(x, z, o.y + .6); } else o.t = 0; o.pit = Math.sin(W.time * 13 + o.ph * 9) * .06; }
    else if (o.st === 'pick') o.pit = damp(o.pit, .32 + .3 * Math.max(0, Math.sin(W.time * 9 + o.ph * 20)), 16, dt); else o.pit = damp(o.pit, 0, 8, dt); o.am = 0;
  }
  /** darf ein Tier dort hin? Nicht ins Wasser, nicht in Dinge, beim Bummeln nicht auf die Fahrbahn */
  weg(x, z, r, ruhig) { return M.terrainH(x, z) > .45 && this.frei(x, z, r) && !M.poolAt(x, z) && !(ruhig && weit(x, z) < 6.3); }
  laeufer(o, dt) {
    const W = this.W, h = o.art === 'hase'; o.t -= dt; const g = this.gefahr(o, h ? 7 : 3.2); if (g && (o.st !== 'weg' || o.t < .5)) this.flucht(o, g[0], g[1], g[3] || g[2] > 1); let v = 0;
    if (o.st === 'weg') { v = h ? 7.5 : o.arg ? 5 : 1.5; if (h && R() < dt * 2.2) o.ziel += (R() - .5) * 1.8; if (o.t < 0) { o.st = 'ruh'; o.t = 1 + R() * 3; } }
    else if (o.t < 0) { if (R() < .45) { o.st = 'lauf'; o.t = h ? .5 + R() : 2 + R() * 3; o.ziel = dist2(o.x, o.z, o.hx, o.hz) > (h ? 9 : 12) ? Math.atan2(o.hx - o.x, o.hz - o.z) : o.yaw + (R() - .5) * 2.6; } else { o.st = 'ruh'; o.t = 2 + R() * 7; if (!h && R() < .06 && dist2(o.x, o.z, W.cam.position.x, W.cam.position.z) < 45) W.audio.maeh?.(o.x, o.z, o.s); } } if (o.st === 'lauf') v = h ? 1.5 : .55;
    o.v = damp(o.v, v, 6, dt); if (o.v > .05) { o.yaw = dampA(o.yaw, o.ziel ?? o.yaw, o.st === 'weg' ? 9 : 2.5, dt); const x = o.x + Math.sin(o.yaw) * o.v * dt, z = o.z + Math.cos(o.yaw) * o.v * dt; if (this.weg(x, z, h ? .3 : .55, o.st !== 'weg')) { o.x = x; o.z = z; } else { o.ziel = (o.ziel ?? o.yaw) + (R() < .5 ? 1 : -1) * 1.3; if (o.st !== 'weg') o.t = Math.min(o.t, .2); } o.y = M.groundH(o.x, o.z, o.y + 1); this.neigen(o); }
    o.ph += dt * (h ? clamp(o.v * .45, 0, 3.2) : clamp(o.v * .62, 0, 2.7)); o.am = damp(o.am, o.v > .1 ? h ? .8 : clamp(.22 + o.v * .09, 0, .62) : 0, 8, dt); o.pit = o.gn || 0; o.hub = h ? Math.abs(Math.sin(o.ph * Math.PI)) * Math.min(.17, o.v * .04) : o.v > 2 ? Math.abs(Math.sin(o.ph * Math.PI * 2)) * .06 : 0; if (h) o.pit += -Math.cos(o.ph * Math.PI * 2) * Math.min(.3, o.v * .05);
    /* ganz nah: zur Seite geschoben, nie ueberfahren */ for (const c of [W.player.car, ...(this.nahA || [])]) if (c && !c.boat && c.y - o.y < 2.5) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = o.x - c.x, dz = o.z - c.z, l = dx * s + dz * k, q = dx * k - dz * s, br = c.W + (h ? .3 : .55); if (Math.abs(l) < c.L + 1 && Math.abs(q) < br) { const w = (Math.sign(q) || 1) * br - q; o.x += k * w; o.z -= s * w; o.y = M.groundH(o.x, o.z, o.y + 1); if (o.st !== 'weg') this.flucht(o, c.x, c.z, 1); o.ziel = Math.atan2(k * Math.sign(q || 1), -s * Math.sign(q || 1)); } }
    if (!h && !W.player.car && !W.raum.an) { const P = W.player, d = dist2(o.x, o.z, P.x, P.z); if (d < .75 && d > .01 && Math.abs(P.y - o.y) < 1.2) { o.x += (o.x - P.x) / d * (.75 - d); o.z += (o.z - P.z) / d * (.75 - d); } }
  }
  /** Moewen, die ueber der Kueste segeln */
  streifen() {
    const W = this.W, C = W.cam.position; let n = 0; this.nahA = W.cars.list.filter(c => c !== W.player.car && c.v > 1 && Math.abs(c.x - C.x) < 60 && Math.abs(c.z - C.z) < 60); for (let i = this.L.length - 1; i >= 0; i--) { const o = this.L[i]; if (!o.seg) continue; if (dist2(o.x, o.z, C.x, C.z) > 190) this.L.splice(i, 1); else n++; } if (n >= (W.q.small ? 5 : 9) || C.y > 500 || W.night > .8) return;
    const a = R() * 6.28, d = 90 + R() * 70, x = C.x + Math.sin(a) * d, z = C.z + Math.cos(a) * d, h = M.terrainH(x, z); if (h > 3.5 || h < -9 || !(Math.min(M.terrainH(x + 45, z), M.terrainH(x - 45, z), M.terrainH(x, z + 45), M.terrainH(x, z - 45)) < -.5)) return; this.L.push({ art: 'moewe', seg: 1, x, z, hx: x, hz: z, sx: x, sz: z, y: 12 + R() * 14, yaw: R() * 6.28, st: 'flug', t: 1e9, ph: R(), am: .2, s: .95 + R() * .15, v: 8, vy: 0, dr: (R() < .5 ? -1 : 1) * (.22 + R() * .25), pit: 0, rol: 0 });
  }
  falter(dt) {
    const W = this.W, C = W.cam.position, T = this.F ||= [], ok = W.night < .15 && !(W.regen?.a > .1) && C.y < 500; for (let i = T.length - 1; i >= 0; i--) { const o = T[i]; o.t -= dt; o.ph += dt * 7; if (dist2(o.x, o.z, C.x, C.z) > 26 || !ok || o.t < 0) { T.splice(i, 1); continue; } if (R() < dt * 2.5) { o.w = R() * 6.28; o.hz = .35 + R() * 1.1; } o.yaw = dampA(o.yaw, o.w, 3, dt); o.x += Math.sin(o.yaw) * 1.1 * dt; o.z += Math.cos(o.yaw) * 1.1 * dt; o.y = damp(o.y, M.groundH(o.x, o.z, o.y + .5) + o.hz + Math.sin(o.ph * 2.1) * .12, 2.5, dt); }
    if (!ok || T.length >= 7 || (this.ftt = (this.ftt || 0) - dt) > 0) return; this.ftt = .4; const a = R() * 6.28, d = 7 + R() * 14, x = C.x + Math.sin(a) * d, z = C.z + Math.cos(a) * d, h = M.terrainH(x, z); if (h < 3.4 || M.snowAt(x, z) > .02 || weit(x, z) < 8 || M.inCity(x, z, 4) || !this.frei(x, z, .6)) return; T.push({ x, z, y: h + .7, yaw: a, w: a, hz: .7, ph: R(), t: 15 + R() * 20, c: FALTER[R() * FALTER.length | 0] });
  }
  /** Zeichnen: nahe zuerst ist unnoetig, die Toepfe reichen fuer alles in Sichtweite */
  draw() {
    if (!this.an) return; const W = this.W, C = W.cam.position, P = this.P; for (const k in P) P[k].begin(); if (C.y < 500) {
      for (const o of this.L) { const f = o.st === 'flug', d = dist2(o.x, o.z, C.x, C.z); if (d > (o.art === 'schaf' ? 150 : f ? o.art === 'moewe' ? 200 : 90 : o.art === 'hase' ? 65 : 75)) continue; q0.setFromEuler(eu.set(o.pit, o.yaw, f ? o.rol : 0)); mx.compose(v0.set(o.x, o.y + (f ? .1 : o.hub || 0), o.z), q0, v1.setScalar(o.s)); const c = o.c || WOLLE[0]; P[f ? o.art + 'f' : o.art].add(mx.elements, c[0], c[1], c[2], Math.floor(clamp(o.am) * 60) + clamp(o.ph - Math.floor(o.ph), 0, .998)); }
      for (const o of this.F || []) { q0.setFromEuler(eu.set(-.15, o.yaw, 0)); mx.compose(v0.set(o.x, o.y, o.z), q0, v1.setScalar(1.1)); P.falter.add(mx.elements, ...o.c, 72 + clamp(o.ph - Math.floor(o.ph), 0, .998)); }
    } for (const k in P) P[k].end();
  }
}
