// Die Schar der Roten Garde: bis zu hundert Soldaten im Gleichschritt. Weil alle dieselbe Bewegung machen, wird jede Haltung nur einmal gerechnet (Vorlagen in humans.js) und fuer alle benutzt: ein Soldat kostet nur noch einen Platz und eine Drehung.
// Kommt am Fallschirm, Reihe fuer Reihe. Plaetze rechnet garde.js (feld). Die Mitspieler sehen sie ueber fremdschar.js, Verluste gibt es nur bei den Soldaten der ersten Reihen (armee.js).
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { A } from './assets.js'; import { Pool, huelle } from './props.js'; import { modelMaterial } from './materials.js';
import { Human, kopf } from './humans.js'; import { kleiden } from './fahndung.js'; import { ARMS } from './arms.js'; import { WEHR } from './inselwehr.js';
import { SICHT, EB } from './sicht.js'; import { clamp, damp, dampA, dist2 } from './util.js';
const MAX = 230, AV = ['m1', 'm2', 'm4'], ART = ['geht', 'steht', 'zielt'], WA = 8, R = Math.random, mi = new THREE.Matrix4(), mh = new THREE.Matrix4(), mz = new THREE.Matrix4(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler();
/** den Leibwaechtern ausweichen: nie durch sie hindurch */
export const aus = (o, X) => { for (const h of X) { const a = o.x - h.x, b = o.z - h.z, d = Math.hypot(a, b); if (d < .8) { const k = (.8 - d) / (d || 1); o.x += d ? a * k : .8; o.z += b * k; } } };
export class Schar {
  constructor(W, max = MAX) { this.W = W; this.max = max; this.L = []; this.V = null; this.fr = 0; this.zt = 0; this.cd = 0; this.z = null; }
  get wand() { return this.W.garde.wand; }
  /** Vorlagen: je Figur gehen, stehen und zielen */
  bau() {
    const W = this.W, F = W.humans, s = W.e.scene; this.V = AV.map(av => ART.map(a => { const h = new Human(av, 0, 0, 0, 0, { av, seed: .4 }); kleiden({ h }, WEHR.militaer); h.vorlage = 1; h.hand = new THREE.Matrix4(); h.anim = a === 'geht' ? 'move' : 'idle'; h.aim = a === 'zielt' ? 1 : 0; h.sv = 0; return h; }));
    this.T = {}; for (const av of AV) for (const l of [1, 2, 3]) { const p = F.pools[av + Math.min(l, 2)], g = huelle(l > 2 ? p.s.m.geometry : p.m.geometry), row = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1); row.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iRow', row); const m = new THREE.InstancedMesh(g, p.m.material, this.max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = l < 3; m.castShadow = l > 2; m.customDepthMaterial = F.dm; if (l > 2) m.layers.set(EB.schatten); s.add(m); this.T[av + l] = { m, row, n: 0 }; }
    const mat = modelMaterial({ blank: true }); this.P = { helm: new Pool(s, A.geo.helm, mat, this.max), weste: new Pool(s, A.geo.weste, mat, this.max), waffe: new Pool(s, A.geo[ARMS[WA].k], mat, this.max), schirm: new Pool(s, A.geo.iwschirm, modelMaterial(), this.max) }; const f = WEHR.militaer.stoff[0]; this.C = [f >> 16, f >> 8 & 255, f & 255].map(q => (q / 255) ** 2.2);
  }
  weg() { this.L.length = 0; if (!this.V) return; if (this.W.humans.vorlagen.length) { const F = this.W.humans, E = this.V.flat(); if (F.vorlagen.includes(E[0])) { for (const h of E) F.drop(h); F.vorlagen = F.vorlagen.filter(h => !E.includes(h)); } } for (const k in this.T) { this.T[k].m.count = 0; this.T[k].m.visible = false; } for (const k in this.P) { this.P[k].begin(); this.P[k].end(); } }
  update(dt, soll, frei) {
    const W = this.W, G = W.garde, P = W.player, L = this.L; if (!soll) { if (L.length) this.weg(); return; } if (!this.V) this.bau(); const da = frei && !P.car && !W.raum.an && !P.hidden && P.state !== 'swim' && !P.boat; this.da = da; if (!da) { if (L.length) for (const u of L) u.neu = 1; return; }
    if (L.length > soll) L.length = soll; const n0 = G.vorn; while (L.length < soll) { const i = L.length, q = G.feld(n0 + i); L.push({ x: q.x, y: P.y, z: q.z, yaw: q.yaw, sv: 0, by: P.y, a: R() * 6, f: 9 + (i / 10 | 0) * .4 + R() * .2, art: 0 }); if (!i) { W.audio.radio(); W.hud.toast('Schau hoch: Deine Armee springt ab!', 4); } }
    const X = W.wache.L.filter(n => n.h?.show && n.hp > 0).map(n => n.h); this.fr++; if ((this.zt -= dt) <= 0) { this.zt = .45; const u = L[R() * L.length | 0]; this.z = u.f > 0 ? null : G.ziel({ h: { x: u.x, y: u.y, z: u.z, yaw: u.yaw } }, W.act.level ? 60 : 34); } const z = this.z && (this.z.o ? this.z.o.live : this.z.n.hp > 0) ? this.z : null, T0 = G.S[0]?.h, B = []; let mv = 0, mn = 0;
    for (let i = 0; i < L.length; i++) {
      const u = L[i], q = G.halt && u.hq ? u.hq : G.feld(n0 + i), dx = q.x - u.x, dz = q.z - u.z, e = Math.hypot(dx, dz); if (G.halt && !(u.f > 0)) u.hq = q; else u.hq = null;
      if (u.f > 0) { u.f -= dt; const k = 1 - Math.exp(-3 * dt); u.x += dx * k; u.z += dz * k; u.yaw = q.yaw; u.by = M.groundH(u.x, u.z, P.y + 1.2); u.y = u.by + Math.max(0, u.f) * 6.5; u.art = 1; if (u.f <= 0 && i % 5 === 0) W.fx.smoke(u.x, u.y + .1, u.z, .9, .6); continue; }
      if (u.neu || e > 38) { u.neu = 0; u.x = q.x; u.z = q.z; u.y = u.by = M.groundH(q.x, q.z, P.y + 1.2); u.yaw = q.yaw; u.sv = 0; u.art = 1; continue; }
      if (z && e < 13 && dist2(z.h.x, z.h.z, u.x, u.z) < 62) { u.yaw = dampA(u.yaw, Math.atan2(z.h.x - u.x, z.h.z - u.z), 10, dt); u.sv = 0; u.art = 2; B.push(u); continue; }
      const v = e < .1 ? 0 : Math.min(e > 7 ? 7.6 : 7, e * 2.8); u.sv = damp(u.sv, v, 9, dt); if (v) { const s = Math.min(e, u.sv * dt); u.x += dx / e * s; u.z += dz / e * s; } const geht = u.sv > .35; if (!geht) u.sv = 0; aus(u, X); if ((i + this.fr) % 4 === 0) { M.pushOut(u, .34, u.y, u.y + 1.7); u.by = M.walkH(u.x, u.z, u.y + 1); } u.y = damp(u.y, u.by, 14, dt); u.yaw = dampA(u.yaw, geht && e > .6 ? Math.atan2(dx, dz) : q.yaw, geht ? 9 : 5, dt); u.art = geht ? 0 : 1; if (geht) { mv += u.sv; mn++; }
    }
    /* eine Haltung fuer alle: Takt von der ersten Reihe */ const v = mn ? mv / mn : 0, ph = this.V[0][0]; ph.speed = ph.sv = damp(ph.sv, v, 8, dt); if (T0?.anim === 'move' && T0.sv > .4) ph.ph = T0.ph; for (const [g, , a] of this.V) { if (g !== ph) { g.speed = g.sv = ph.sv; g.ph = ph.ph; } if (z && B.length) a.aimP = Math.atan2(z.h.y - B[0].y, Math.max(3, dist2(z.h.x, z.h.z, B[0].x, B[0].z))); }
    if (z && B.length && !G.ruhig && (this.cd -= dt) <= 0) { this.cd = .09; const u = B[R() * B.length | 0]; if (W.act.los(u, z.h)) W.wache.feuer({ s: 3, tr: .8, kr: 1.4, bu: 0, h: { x: u.x, y: u.y, z: u.z, yaw: u.yaw } }, z, null); }
  }
  /** nach humans.update: die Vorlagen sind frisch gerechnet */
  zeichnen(cam) {
    const W = this.W, L = this.L; if (!L.length) return; const F = W.humans, drin = F.vorlagen.includes(this.V[0][0]); if (!this.da) { if (drin) { const l = L.splice(0); this.weg(); this.L = l; } return; } if (!drin) { F.vorlagen = [...F.vorlagen, ...this.V.flat()]; return; }
    const T = this.T, P = this.P, klein = W.q.small; for (const k in T) T[k].n = 0; for (const k in P) P[k].begin(); for (const c of this.wand.L) if (c.f > 0) { mh.compose(v0.set(c.x, c.y + 2, c.z), q0.setFromEuler(e0.set(0, c.yaw, Math.sin(c.f * 1.3 + c.ry) * .06)), v1.setScalar(1.7 * clamp(c.f / .8, .2, 1))); P.schirm.add(mh.elements, 1, 1, 1, 0); } const D = klein ? 32 : 48, K = AV.map(kopf);
    for (let i = 0; i < L.length; i++) {
      const u = L[i], a = i % 3, h = this.V[a][u.art], d = Math.hypot(u.x - cam.x, u.z - cam.z); if (h.row < 0 || d > 190 || d < .7 && Math.abs(cam.y - u.y - 1.3) < .9) continue; const da = SICHT.da(u.x, u.y + .95, u.z, 1.4, u.y + 2.3 + (u.f > 0 ? 8 : 0)), sw = d < (klein ? 60 : 120) && SICHT.wirft(u.x, u.y + .95, u.z, 1.4, 4); if (!da && !sw) continue;
      const w = u.f > 0 ? Math.sin(u.f * 1.7 + u.a) * .09 : 0; q0.setFromEuler(e0.set(w, u.yaw, w * .6, 'YXZ')); mi.compose(v0.set(u.x, u.y, u.z), q0, v1.set(1, 1, 1)); const leg = l => { const p = T[AV[a] + l]; p.m.setMatrixAt(p.n, mi); p.row.array[p.n++] = h.row; }; if (da) leg(d < (klein ? 7 : 12) ? 1 : 2); if (sw) leg(3);
      if (!da) continue; if (u.f > 0) { mh.copy(mi).multiply(mz.makeTranslation(0, 1.4, 0).scale(v1.setScalar(.62 * clamp(u.f / .8, .2, 1)))); P.schirm.add(mh.elements, 1, 1, 1, 0); } if (d > D || !h.MK) continue; const k = K[a], m = h.MK, hol = (o, y, z, sx, sy, sz) => { mz.set(m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 5], m[o + 6], m[o + 7], m[o + 8], m[o + 9], m[o + 10], m[o + 11], 0, 0, 0, 1); mh.copy(mi).multiply(mz).multiply(mz.makeScale(sx, sy, sz).setPosition(0, y, z)); return mh.elements; };
      P.helm.add(hol(0, k.y - .012, k.z + .004, k.rx * 1.16, (k.top - k.y + .012) * 1.1, k.rz * 1.16), ...this.C, 0); P.weste.add(hol(16, k.brust - .02, k.back + .005, 1, 1, 1), ...this.C, 0); mh.copy(mi).multiply(W.halte(h, WA)); P.waffe.add(mh.elements, 1, 1, 1, 0);
    }
    for (const k in T) { const p = T[k]; p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) { p.row.needsUpdate = true; p.m.instanceMatrix.needsUpdate = true; } } for (const k in P) P[k].end();
  }
}
