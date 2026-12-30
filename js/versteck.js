// Verstecke: Felsenhoehlen auf dem Land, Schaechte zur Kanalisation in den Staedten. Wer Sterne hat und ungesehen hineingeht, wird viel schneller vergessen.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { A } from './assets.js';
import { bake } from './plane.js';
import { dist2, rng, clamp } from './util.js';
import { kraterweg } from './kraterhaus.js'; import { INSEL } from './festung.js';
/** a: Richtung des Eingangs, h: Hoehle, px/pz: Platz im Versteck */
export const VERSTECKE = [];
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** Hoehle: eine durchgehende Haut, erst innen von der Rueckwand zum Eingang, dann aussen ueber den Felsen zurueck. Eingang bei +z */
function modelle() {
  const rau = (x, y, z) => Math.sin(x * 1.7 + z * 2.3) * .5 + Math.sin(y * 2.9 + x * 3.1 + 1.3) * .3 + Math.sin(z * 4.7 - y * 3.7 + x * 1.1) * .2;
  /* [z, halbe Breite, Hoehe, Rauheit] */ const S = [[-3.12, 0, .5, 0], [-2.95, .95, 1.5, .1], [-2.2, 1.5, 2.25, .16], [-1, 1.62, 2.45, .16], [.4, 1.5, 2.35, .16], [1.8, 1.4, 2.25, .14], [2.75, 1.5, 2.4, .14], [3.1, 1.85, 2.75, .2], [2.85, 2.5, 3.2, .4], [1.7, 3.4, 3.9, .6], [.1, 4.1, 4.6, .7], [-1.7, 4.2, 4.7, .75], [-3.3, 3.5, 3.9, .7], [-4.6, 2.3, 2.5, .5], [-5.4, .6, .6, .1]], N = 26, p = [], ix = [], al = [];
  S.forEach(([z, w, h, k], j) => { for (let i = 0; i <= N; i++) { const a = Math.PI * i / N, c = Math.cos(a), s = Math.sin(a), X = -Math.sign(c) * Math.abs(c) ** .8 * w, Y = i === 0 || i === N ? -1.6 : Math.abs(s) ** .75 * h, q = rau(X * .9 + 3, Y * .9, z * .9) * k; p.push(X + q * -c, Y + q * s * .8, z + rau(Y, z, X) * k * .6); al.push(j < 7 ? clamp((z + 3.6) / 7.2, .07, 1) * 255 : j < 8 ? 235 : 255); } });
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = 10 * (N + 1) + N / 2; if (g.attributes.normal.getY(o) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
  const bod = new THREE.PlaneGeometry(4.7, 6.2, 1, 6).rotateX(-Math.PI / 2).translate(0, .05, -.15), FELS = [120, 112, 100, 247, 0, 0, 1], HOLZ = [96, 68, 42, 210, 0, 0, 0], k = (w, h, d, x, y, z, r = 0) => new THREE.BoxGeometry(w, h, d).rotateY(r).translate(x, y, z);
  A.geo.hoehle = bake([[g, FELS], [bod, FELS], [k(.62, .5, .5, -.95, .3, -2, .3), HOLZ], [k(.5, .4, .44, -1.02, .75, -2, -.2), HOLZ], [k(.17, .2, .17, .95, .17, -1.7), [255, 176, 84, 90, 0, 3, 0]], [k(.21, .035, .21, .95, .29, -1.7), [40, 42, 46, 90, 0, 0, 0]], [k(.21, .03, .21, .95, .06, -1.7), [40, 42, 46, 90, 0, 0, 0]]]);
  { const c = A.geo.hoehle.attributes.aCol, n = al.length; for (let i = 0; i < c.count; i++) if (i < n) c.setW(i, al[i] / 255); else if (i < n + 14) c.setW(i, clamp((A.geo.hoehle.attributes.position.getZ(i) + 3.6) / 6.6, .1, 1)); }
  // Schacht: Betonring, dunkles Loch, Steigbuegel, zur Seite geschobener Deckel
  const BETON = [150, 148, 142, 225, 0, 0, 0], LOCH = [5, 5, 6, 250, 0, 0, 0], EISEN = [58, 58, 60, 120, 120, 0, 0], GELB = [214, 160, 24, 110, 40, 0, 0], T = [[new THREE.CylinderGeometry(.82, .88, .42, 28, 1, true).translate(0, .21, 0), BETON], [new THREE.RingGeometry(.62, .82, 28).rotateX(-Math.PI / 2).translate(0, .42, 0), BETON], [new THREE.CylinderGeometry(.62, .62, .4, 28, 1, true).scale(-1, 1, 1).translate(0, .22, 0), [40, 40, 40, 235, 0, 0, 0]], [new THREE.CircleGeometry(.63, 28).rotateX(-Math.PI / 2).translate(0, .06, 0), LOCH]];
  for (const s of [-1, 1]) T.push([new THREE.TorusGeometry(.2, .024, 8, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 2.6, 1).translate(s * .3, .36, -.6), GELB]); T.push([new THREE.CylinderGeometry(.66, .66, .06, 28).rotateX(-1.18).translate(0, .57, -1.02), EISEN], [new THREE.TorusGeometry(.5, .02, 6, 28).rotateX(Math.PI / 2 - 1.18).translate(0, .585, -.988), EISEN], [new THREE.TorusGeometry(.28, .02, 6, 24).rotateX(Math.PI / 2 - 1.18).translate(0, .585, -.988), EISEN]);
  A.geo.schacht = bake(T);
}
/** ganz am Ende des Stadtbaus, eigener Zufall: nur wo Platz ist und man von der Strasse aus hinkommt */
export function versteckeBauen({ put, keep, shops, parking }) {
  modelle(); const r = rng(60606), V = VERSTECKE; V.length = 0;
  const ok = (x, z, m) => { const y = M.groundH(x, z); if (y < 1.1 || M.roadDist(x, z) < m || !M.inCity(x, z) && M.istKahl(x, z, 2) || M.poolAt?.(x, z, y) || keep.some(k => dist2(x, z, k[0], k[1]) < k[2]) || shops.some(s => dist2(x, z, s[0], s[1]) < 6) || parking.some(p => dist2(x, z, p.x, p.z) < 5) || V.some(v => dist2(x, z, v.x, v.z) < 45)) return false; for (const [a, b] of DIR) if (Math.abs(M.groundH(x + a * 1.6, z + b * 1.6, y + 1) - y) > .35) return false; return !M.pushOut({ x, z }, 1.35, y + .1, y + 1.8); };
  const schacht = (x, z) => { const y = M.groundH(x, z); let w = 0, d = 9; DIR.forEach(([a, b], i) => { const l = M.ray(x, y + .8, z, a, 0, b, 9); if (l < d) { d = l; w = i; } }); const q = [-DIR[w][0], -DIR[w][1]]; put('schacht', x, y, z, Math.atan2(q[0], q[1])); M.addPost(x, z, .8, y, .5); V.push({ x, z, y, n: 'Kanalschacht', a: q, px: x, pz: z }); };
  /** Hoehle: vorn eben und frei, hinten darf der Hang ansteigen. Liefert die beste Richtung oder null */
  const passt = (x, z) => { const h = M.terrainH, y = h(x, z); if (y < 1.6 || M.inCity(x, z, 14) || M.roadDist(x, z) < 8 || M.istKahl(x, z, 5) || V.some(v => dist2(x, z, v.x, v.z) < 90) || keep.some(k => dist2(x, z, k[0], k[1]) < k[2] + 6) || shops.some(s => dist2(x, z, s[0], s[1]) < 14) || parking.some(p => dist2(x, z, p.x, p.z) < 12) || Math.abs(M.groundH(x, z) - y) > .1) return null; let bi = null, bw = -9;
    for (const [a, b] of DIR) { const H = (f, s) => h(x + a * f - b * s, z + b * f + a * s) - y; if ([1.5, 3, 5, 7].some(f => Math.abs(H(f, 0)) > .3 + f * .13) || Math.abs(H(-1.5, 0)) > .3 || H(-2.8, 0) > .7 || [-3, 3].some(s => H(0, s) < -1.1 || H(0, s) > 2.6) || H(-4.5, 0) < -1.2) continue; const w = H(-6, 0) - H(6, 0); if (w > bw && !M.pushOut({ x: x + a * 6.5, z: z + b * 6.5 }, 1.6, y - .5, y + 2)) { bw = w; bi = [a, b]; } }
    return bi && !M.pushOut({ x, z }, 5, y - 1, y + 4) && !M.pushOut({ x: x + bi[0] * 3, z: z + bi[1] * 3 }, 9, y + 4, y + 5) ? bi : null; };
  const hoehle = (x, z, [a, b]) => { const y = M.terrainH(x, z), k = (x0, z0, x1, z1, y0, y1) => { /* Eingang bei +z des Modells zeigt nach (a, b) */ const p = (u, v) => [x + b * u + a * v, z - a * u + b * v], [X, Z] = p(x0, z0), [U, W] = p(x1, z1); M.addBox(Math.min(X, U), Math.min(Z, W), Math.max(X, U), Math.max(Z, W), y + y0, y + y1); };
    put('hoehle', x, y, z, Math.atan2(a, b), 1, [.92, .88, .82]); for (const s of [-1, 1]) { k(s * 1.45, -3.2, s * 3.7, 1.7, -1, 3.2); k(s * 1.45, 1.7, s * 2.5, 2.9, -1, 2.6); } k(-2.8, -4.9, 2.8, -2.7, -1, 3); k(-1.45, -2.7, 1.45, 2.7, 2.7, 4); M.addKahl(x - 3.4, z - 3.4, x + 3.4, z + 3.4);
    V.push({ x, z, y, n: 'Höhle', h: 1, a: [a, b], px: x + b * .45 - a * .9, pz: z - a * .45 - b * .9 }); };
  // in den Staedten hinter den Haeusern, von der Strasse aus zu sehen
  const strasse = (x, z, a, b, c, d) => { const y = M.groundH(x, z) + .9; return [b - z, c - x, d - z, x - a].some((l, i) => (l = Math.abs(l)) < 34 && M.ray(x, y, z, DIR[i][0], 0, DIR[i][1], l) > l - .2); };
  for (const [X, Z, o] of [[M.XS, M.ZS, 0], [M.XS2, M.ZS2, 1]]) for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) { if ((i + j + o) % 2) continue; for (let k = 0; k < 260; k++) { const x = X[i] + 9 + r() * (X[i + 1] - X[i] - 18), z = Z[j] + 9 + r() * (Z[j + 1] - Z[j] - 18); if (!ok(x, z, 1.6)) continue; const y = M.groundH(x, z) + .8; if (!DIR.some(([a, b]) => M.ray(x, y, z, a, 0, b, 3.4) < 3.3) || !strasse(x, z, X[i], Z[j], X[i + 1], Z[j + 1])) continue; schacht(x, z); break; } }
  // feste Gegenden, dann verstreut auf dem Land, nicht weit von den Strassen
  { const b = INSEL.bunker; V.push({ x: b.x - 4, z: b.z, y: INSEL.y + .05, n: 'Bunker', h: 1, bunker: 1, a: [-1, 0], px: b.x - .6, pz: b.z }); }
  for (const [x0, z0, k] of [[-190, 452, 1], [-404, 436, 1], [150, 452, 1], [404, 330, 0], [-1150, -500, 0], [-20, -200, 0], [-170, -1120, 0], [130, -1000, 0], [-262, -1240, 0], [212, -1330, 0], [1060, 652, 0], [1300, 640, 0]]) for (let i = 0; i < 700; i++) { const w = i * 2.4, d = 2 + i * .16, x = x0 + Math.cos(w) * d, z = z0 + Math.sin(w) * d; if (k) { if (ok(x, z, 1.4)) { schacht(x, z); break; } } else { const a = !kraterweg.some(g => dist2(x, z, g[0], g[2]) < 11) && passt(x, z); if (a) { hoehle(x, z, a); break; } } }
  for (let i = 0, n = 0; i < 26000 && n < 30; i++) { const x = (r() - .5) * 2 * 1500, z = (r() - .5) * 2 * 1500, d = M.roadDist(x, z); if (d < 8 || d > 75 || V.some(v => dist2(x, z, v.x, v.z) < 170)) continue; const a = passt(x, z); if (a) { hoehle(x, z, a); n++; } }
}
export class Versteck {
  constructor(W) {
    this.W = W; this.an = null; const h = W.hud, f = h.bewegt; h.bewegt = () => { const o = f.call(h), P = W.player; if (W.act.level && !P.car?.plane && !W.raum.an) for (const v of VERSTECKE.map(v => [dist2(v.x, v.z, P.x, P.z), v]).filter(q => q[0] < 420).sort((a, b) => a[0] - b[0]).slice(0, 5)) o.push({ x: v[1].x, z: v[1].z, a: 'versteck', n: `Versteck · ${v[1].n}` }); return o; };
  }
  /** wird man gerade von jemandem am Boden gesehen? */
  gesehen() { const A = this.W.act, P = this.W.player; return !!A.level && [...A.cops, ...A.rest].some(u => u.men.some(n => n.hp > 0 && dist2(n.h.x, n.h.z, P.x, P.z) < 32 && A.los(n.h, P)) || u.c && u.c.hp > 0 && u.c.v > 1 && dist2(u.c.x, u.c.z, P.x, P.z) < 28 && A.los({ x: u.c.x, y: u.c.y, z: u.c.z }, P)); }
  nahe(P) { const v = VERSTECKE.find(v => Math.abs(v.x - P.x) < 7 && Math.abs(v.z - P.z) < 7 && Math.abs(v.y - P.y) < 2.2 && (v.h ? dist2(v.x + v.a[0] * 1.2, v.z + v.a[1] * 1.2, P.x, P.z) < 3.4 : dist2(v.x, v.z, P.x, P.z) < 2.3)); return v ? { t: v.bunker ? 'Im Bunker verstecken' : v.h ? 'In der Höhle verstecken' : 'In den Schacht klettern', f: () => this.rein(v) } : null; }
  rein(v) {
    const W = this.W, P = W.player, [a, b] = v.a; if (this.an || P.car || P.dead || P.state !== 'foot') return; if (this.gesehen()) return W.hud.toast('Sie sehen dich gerade! Häng sie erst ab, dann ins Versteck.');
    this.an = v; P.state = 'versteck'; P.hidden = 1; P.vx = P.vy = P.vz = 0; P.x = v.px; P.z = v.pz; P.y = v.y + (v.h ? .05 : 0); P.yaw = Math.atan2(a, b); P.h.x = P.x; P.h.y = P.y; P.h.z = P.z; P.h.yaw = P.yaw; P.h.anim = 'cower'; P.h.speed = 0; P.h.show = !!v.h; W.audio.thud(.4);
    /* Blick aus dem Versteck hinaus: in der Hoehle von hinten zum Eingang, aus dem Schacht knapp ueber den Rand */
    const s = () => Math.sin(W.time * .32) * (v.h ? 1.6 : 11); W.cam3.cine = v.h ? { t: 0, d: 1, fov: 66, hand: .01, from: () => [v.x - a * 2.15 - b * .75, v.y + 1.75, v.z - b * 2.15 + a * .75], look: () => { const q = s(); return [v.x + a * 5 + b * q, v.y + 1, v.z + b * 5 - a * q]; } } : { t: 0, d: 1, fov: 62, hand: .01, from: () => [v.x, v.y + .78, v.z], look: () => { const q = s(); return [v.x + a * 9 + b * q, v.y + 1.3, v.z + b * 9 - a * q]; } };
    if (W.act.level) W.hud.toast('Du bist versteckt. Bleib still, bis die Sterne weg sind.', 4);
  }
  raus() { const W = this.W, P = W.player, v = this.an; if (!v) return; this.an = null; P.hidden = 0; W.cam3.cine = null; if (P.state === 'versteck') { P.state = 'foot'; P.h.show = !P.car; P.h.anim = 'idle'; const d = v.h ? 1.4 : 1.5; P.x = v.x + v.a[0] * d; P.z = v.z + v.a[1] * d; P.y = M.groundH(P.x, P.z, v.y + 1); P.sync?.(); W.audio.thud(.4); } W.cam3.snap(); W.cam3.yaw = Math.atan2(v.a[0], v.a[1]); }
  /** statt der Figur nachzulaufen, suchen die Verfolger rund um das Versteck */
  /** hier sucht der Polizist gerade: rund um den Ort, an dem man zuletzt gesehen wurde */
  ziel(n, P = this.W.player) { const t = this.W.time; if (!(n.suT > t)) { n.suT = t + 2 + Math.random() * 3; const w = Math.random() * 6.28, d = 7 + Math.random() * 16; n.su = [P.x + Math.cos(w) * d, P.z + Math.sin(w) * d]; const Q = this.W.player, e = dist2(n.su[0], n.su[1], Q.x, Q.z); if (this.W.act.dach && e < 14) { /* unter ein Dach schaut so schnell keiner */ const k = 14 / (e || 1); n.su = [Q.x + (n.su[0] - Q.x) * k, Q.z + (n.su[1] - Q.z) * k]; } } return n.su; }
  update(dt) {
    const W = this.W, P = W.player; if (!this.an) return; if (P.state !== 'versteck' || P.dead || P.car || W.mis.cine) return this.raus(); P.inv = .6; W.act.free = Math.max(W.act.free, W.time + 5); /* niemand greift an, auch nicht kurz nach dem Herauskommen */ if (W.act.level) { W.act.lost += dt * 5; if (W.beute.n) W.beute.bis -= dt * 39; /* sechsmal so schnell vergessen, die vier Minuten nach dem Bankraub sind in sechs Sekunden um */ this.war = 1; } else if (this.war) { this.war = 0; this.raus(); }
  }
}
