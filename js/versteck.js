// Verstecke: Muellcontainer in den Staedten, Strohballen auf dem Land. Wer Sterne hat und ungesehen hineinklettert, wird viel schneller vergessen.
import * as M from './world_map.js';
import { dist2, rng } from './util.js';
export const VERSTECKE = [];
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** ganz am Ende des Stadtbaus, eigener Zufall: nur wo Platz ist und man von der Strasse aus hinkommt */
export function versteckeBauen({ put, keep, shops, parking }) {
  const r = rng(60606), V = VERSTECKE; V.length = 0; const ok = (x, z, m) => { const y = M.groundH(x, z); if (y < 1.1 || M.roadDist(x, z) < m || !M.inCity(x, z) && M.istKahl(x, z, 2) || M.poolAt?.(x, z, y) || keep.some(k => dist2(x, z, k[0], k[1]) < k[2]) || shops.some(s => dist2(x, z, s[0], s[1]) < 6) || parking.some(p => dist2(x, z, p.x, p.z) < 5) || V.some(v => dist2(x, z, v.x, v.z) < 45)) return false; for (const [a, b] of DIR) if (Math.abs(M.groundH(x + a * 1.6, z + b * 1.6, y + 1) - y) > .35) return false; return !M.pushOut({ x, z }, 1.35, y + .1, y + 1.8); };
  const stell = (x, z, k) => { const y = M.groundH(x, z); if (k) { let d = 2.6, w = 0; DIR.forEach(([a, b], i) => { const l = M.ray(x, y + .8, z, a, 0, b, 2.6); if (l < d) { d = l; w = i; } }); if (d < 2.5) { x += DIR[w][0] * (d - .72); z += DIR[w][1] * (d - .72); } const q = DIR[w], rot = Math.atan2(-q[0], -q[1]); put('dumpster', x, y, z, rot, 1.12, [[.32, .5, .36], [.3, .42, .52], [.5, .5, .46]][V.length % 3]); const l = w % 2 ? [.62, 1.05] : [1.05, .62]; M.addBox(x - l[0], z - l[1], x + l[0], z + l[1], y, y + 1.4); V.push({ x, z, y, n: 'Müllcontainer', a: [-q[0], -q[1]] }); }
    else { const w = r() * 6.28, s = Math.sin(w), c = Math.cos(w); for (const [u, v, h, g] of [[-.72, 0, 0, 1.1], [.74, .1, 0, 1.05], [.05, .05, 1.28, 1]]) { const X = x + u * c + v * s, Z = z - u * s + v * c; put('ballen', X, y - .06 + h, Z, w + (r() - .5) * .5, g); } M.addPost(x, z, 1.25, y - .3, 2.6); V.push({ x, z, y, n: 'Strohballen', a: [s, c] }); } };
  // in den Staedten an einer Hauswand, von der Strasse aus zu sehen
  const strasse = (x, z, a, b, c, d) => { const y = M.groundH(x, z) + .9; return [b - z, c - x, d - z, x - a].some((l, i) => (l = Math.abs(l)) < 34 && M.ray(x, y, z, DIR[i][0], 0, DIR[i][1], l) > l - .2); };
  for (const [X, Z, o] of [[M.XS, M.ZS, 0], [M.XS2, M.ZS2, 1]]) for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) { if ((i + j + o) % 2) continue; for (let k = 0; k < 260; k++) { const x = X[i] + 9 + r() * (X[i + 1] - X[i] - 18), z = Z[j] + 9 + r() * (Z[j + 1] - Z[j] - 18); if (!ok(x, z, 1.6)) continue; const y = M.groundH(x, z) + .8; if (!DIR.some(([a, b]) => M.ray(x, y, z, a, 0, b, 2.6) < 2.5) || !strasse(x, z, X[i], Z[j], X[i + 1], Z[j + 1])) continue; stell(x, z, 1); break; } }
  // feste Gegenden, dann verstreut an den Landstrassen
  for (const [x0, z0, k] of [[-190, 452, 1], [-404, 436, 1], [150, 452, 1], [236, 424, 0], [-1150, -468, 1], [-20, -200, 0], [-40, -1128, 0], [40, -1100, 0], [-262, -1282, 0], [212, -1330, 0], [404, 330, 1], [640, 1186, 0], [1060, 652, 0], [1300, 640, 0], [1380, 676, 1]]) for (let i = 0; i < 160; i++) { const w = i * 2.4, d = 2 + i * .32, x = x0 + Math.cos(w) * d, z = z0 + Math.sin(w) * d; if (ok(x, z, 1.4)) { stell(x, z, k); break; } }
  for (let i = 0, n = 0; i < 9000 && n < 34; i++) { const x = (r() - .5) * 2 * 1500, z = (r() - .5) * 2 * 1500, d = M.roadDist(x, z); if (d < 2.5 || d > 8 || M.inCity(x, z, 12) || V.some(v => dist2(x, z, v.x, v.z) < 230) || !ok(x, z, 2.5)) continue; stell(x, z, 0); n++; }
}
export class Versteck {
  constructor(W) {
    this.W = W; this.an = null; const h = W.hud, f = h.bewegt; h.bewegt = () => { const o = f.call(h), P = W.player; if (W.act.level && !P.car?.plane && !W.raum.an) for (const v of VERSTECKE.map(v => [dist2(v.x, v.z, P.x, P.z), v]).filter(q => q[0] < 420).sort((a, b) => a[0] - b[0]).slice(0, 5)) o.push({ x: v[1].x, z: v[1].z, a: 'versteck', n: `Versteck · ${v[1].n}` }); return o; };
  }
  /** wird man gerade von jemandem am Boden gesehen? */
  gesehen() { const A = this.W.act, P = this.W.player; return !!A.level && [...A.cops, ...A.rest].some(u => u.men.some(n => n.hp > 0 && dist2(n.h.x, n.h.z, P.x, P.z) < 32 && A.los(n.h, P)) || u.c && u.c.hp > 0 && u.c.v > 1 && dist2(u.c.x, u.c.z, P.x, P.z) < 28 && A.los({ x: u.c.x, y: u.c.y, z: u.c.z }, P)); }
  nahe(P) { const v = VERSTECKE.find(v => Math.abs(v.x - P.x) < 2.7 && Math.abs(v.z - P.z) < 2.7 && Math.abs(v.y - P.y) < 2); return v ? { t: 'Verstecken', f: () => this.rein(v) } : null; }
  rein(v) {
    const W = this.W, P = W.player; if (this.an || P.car || P.dead || P.state !== 'foot') return; if (this.gesehen()) return W.hud.toast('Sie sehen dich gerade! Häng sie erst ab, dann ins Versteck.');
    this.an = v; P.state = 'versteck'; P.hidden = 1; P.h.show = false; P.vx = P.vy = P.vz = 0; P.x = v.x + v.a[0] * 1.35; P.z = v.z + v.a[1] * 1.35; P.y = M.groundH(P.x, P.z, v.y + 1); P.h.x = P.x; P.h.y = P.y; P.h.z = P.z; W.audio.door(); W.fx.smoke?.(v.x, v.y + 1.2, v.z, .5, .5); if (W.act.level) W.hud.toast('Du bist versteckt. Bleib still, bis die Sterne weg sind.', 4);
  }
  raus() { const W = this.W, P = W.player; if (!this.an) return; this.an = null; P.hidden = 0; if (P.state === 'versteck') { P.state = 'foot'; P.h.show = !P.car; P.h.anim = 'idle'; W.audio.door(); } }
  /** statt der Figur nachzulaufen, suchen die Verfolger rund um das Versteck */
  ziel(n) { const t = this.W.time, P = this.W.player; if (!(n.suT > t)) { n.suT = t + 2 + Math.random() * 3; const w = Math.random() * 6.28, d = 7 + Math.random() * 16; n.su = [P.x + Math.cos(w) * d, P.z + Math.sin(w) * d]; } return n.su; }
  update(dt) {
    const W = this.W, P = W.player; if (!this.an) return; if (P.state !== 'versteck' || P.dead || P.car || W.mis.cine) return this.raus(); P.inv = .6; P.h.show = false; W.act.free = Math.max(W.act.free, W.time + 5); /* niemand greift an, auch nicht kurz nach dem Herauskommen */ if (W.act.level) { W.act.lost += dt * 5; if (W.beute.n) W.beute.bis -= dt * 39; /* sechsmal so schnell vergessen, die vier Minuten nach dem Bankraub sind in sechs Sekunden um */ this.war = 1; } else if (this.war) { this.war = 0; this.raus(); }
  }
}
