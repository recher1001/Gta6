// Minenfeld auf See: sechzehn alte Treibminen. Abschiessen bringt Geld, Verfolger lassen sich hineinlocken. Ort und Lage haengen an der Uhr, darum sehen alle Mitspieler dasselbe Feld
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, tube } from './plane.js';
import * as M from './world_map.js';
import { FRACHTER, SEE } from './frachter.js';
import { hoehe } from './wellen.js';
import { dist2, rng, wrap } from './util.js';
const euro = n => n.toLocaleString('de-DE') + '\u00a0€', DAUER = 1200e3, ZAHL = 16, LOHN = 500, BONUS = 6000, FREI = [[21, 490], [-1022, -52], [-455, 540], [616, 1098], [-560, 620]], V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), EINS = new THREE.Vector3(1, 1, 1);
export function minenModell() {
  const S = [52, 54, 52, 150, 120, 0, 0], R = [112, 58, 30, 210, 30, 0, 0], B = [150, 152, 150, 90, 160, 0, 0], T = [], k = (y, a) => [Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y)];
  T.push([new THREE.SphereGeometry(.8, 28, 20), S], [new THREE.TorusGeometry(.805, .035, 8, 36).rotateX(Math.PI / 2), R]); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, q = k(.08, a); T.push([new THREE.SphereGeometry(.035, 6, 5).translate(q[0] * .8, .1, q[2] * .8), R]); }
  for (const [y, n, o] of [[.62, 5, 0], [-.35, 6, .5], [.98, 1, 0]]) for (let i = 0; i < n; i++) { const d = k(y, (i + o) / n * 6.283), p = r => d.map(v => v * r); T.push([tube(p(.76), p(.86), .13), R], [tube(p(.84), p(1.06), .06), B], [new THREE.SphereGeometry(.062, 10, 8).translate(...p(1.06)), B]); }
  T.push([tube([.3, .7, .1], [.3, 1.5, .1], .016), S], [new THREE.SphereGeometry(.06, 10, 8).translate(.3, 1.52, .1), [255, 120, 20, 60, 0, 9, 0]]); for (let i = 0; i < 6; i++) T.push([new THREE.TorusGeometry(.11, .03, 6, 12).rotateY(i % 2 * 1.57).translate(0, -.92 - i * .17, 0), R]);
  A.geo.seemine = bake(T);
}
export class Seeminen {
  constructor(W) {
    this.W = W; this.F = null; this.an = 0; this.t = 0; this.mein = 0; const h = W.hud, f = h.icons; h.icons = () => { const o = f.call(h), F = this.F; if (F && !W.mis.cur && this.zahl) o.push({ x: F.x, z: F.z, a: 'minen', n: `Minenfeld: noch ${this.zahl} Minen` }); return o; };
    const ex = W.explo; W.explo = (x, y, z, von, w) => { ex.call(W, x, y, z, von, w); if (!von?.net) this.knall(x, y, z, von === 'player'); };
  }
  get zahl() { return this.F ? this.F.M.filter(m => m.da).length : 0; }
  get zeigt() { return this.an; }
  /** ein tiefer Platz fern von Haefen und Frachterrouten */
  feld(e) {
    const r = rng(e % 100000 * 31 + 7), tief = (x, z) => M.terrainH(x, z) < -6; for (let v = 0; v < 500; v++) {
      const x = -1500 + r() * 2400, z = -1100 + r() * 2500; if (!tief(x, z) || Math.hypot(x + 350, z) > 1420 || FREI.some(q => dist2(...q, x, z) < 260)) continue; let ok = 1; for (let i = 0; i < 12 && ok; i++) if (!tief(x + Math.sin(i * .5236) * 85, z + Math.cos(i * .5236) * 85)) ok = 0;
      if (ok) for (const k in FRACHTER) { const [a, b, c, d] = FRACHTER[k].bahn; for (let i = 0; i < 40 && ok; i++) if (dist2(a + Math.cos(i * .157) * c, b + Math.sin(i * .157) * d, x, z) < 140) ok = 0; } if (!ok) continue;
      const L = []; for (let i = 0; i < 400 && L.length < ZAHL; i++) { const a = r() * 6.283, s = Math.sqrt(r()) * 66, p = x + Math.sin(a) * s, q = z + Math.cos(a) * s; if (L.every(m => dist2(m.x, m.z, p, q) > 14)) L.push({ x: p, z: q, a: r() * 6.28, da: 1, i: { k: 'seemine', m: new THREE.Matrix4(), c: [1, 1, 1] } }); } return { e, x, z, M: L };
    } return null;
  }
  zeig(an) { const W = this.W, F = this.F; if (!F || !!F.auf === !!an) return; F.auf = an; const I = F.M.map(m => m.i); W.items = W.items.filter(q => !I.includes(q)); if (an) for (const m of F.M) if (m.da) W.items.push(m.i); }
  text(a, b) { const W = this.W; if (a) { this.an = 1; W.hud.goal(a, b); } else if (this.an) { this.an = 0; if (!W.mis.cur) W.hud.goal(''); } }
  /** eine Mine geht hoch. ich: vom Spieler abgeschossen; netz: ein Mitspieler hat sie ausgeloest, der hat die Boote der anderen schon gerechnet */
  hoch(m, ich, netz) {
    const W = this.W, P = W.player, F = this.F; if (!m.da || !F) return; m.da = 0; W.items = W.items.filter(q => q !== m.i); const y = hoehe(m.x, m.z), d = dist2(m.x, m.z, P.x, P.z); if (!netz) W.net.note(`sm:${F.e}:${F.M.indexOf(m)}`);
    if (d < 900) { W.fx.saeule(m.x, m.z); W.fx.burst(m.x, y + 1, m.z, 9, 4, 1.2); W.fx.flash(m.x, y + 2, m.z, 120, 0xffb469); for (let i = 0; i < 5; i++) W.fx.smoke(m.x, y + 1.5, m.z, 2.4, .2); W.audio.boom(m.x, m.z); W.shake(Math.max(0, 1.1 - d / 60)); }
    const c = P.car, wucht = (q, n) => { const e = Math.max(0, W.seeschlacht.abstand(q, m)); return e < 9 ? n * (1 + ((q.s.pz || 1) - 1) * .45) * (1 - e / 10) : 0; };
    if (c?.boat && c.hp > 0 && !(c.tief > 5)) { const n = wucht(c, 230); if (n) { c.damage(n, W); W.hud.toast('Eine Seemine hat dein Schiff getroffen!', 3); } } else if (!c && !P.dead && P.y < 3 && d < 11) W.hurt(110 * (1 - d / 13), 0, 0, 'Eine Seemine ist neben dir explodiert.');
    if (!netz) for (const q of W.seeschlacht.gegner()) if (q !== c && !q.net && q.boat && q.hp > 0 && !q.gone && !(q.tief > 5)) { const n = wucht(q, 125); if (n) W.seeschlacht.schaden(q, n); }
    if (ich) { this.mein++; W.records.minen = (W.records.minen | 0) + 1; W.cash += LOHN; W.audio.coin(); W.hud.toast(`Mine geräumt: ${euro(LOHN)}`, 1.6); }
    if (!netz) for (const o of F.M) if (o.da && dist2(o.x, o.z, m.x, m.z) < 16) W.later(.3 + Math.random() * .25, () => { if (this.F === F) this.hoch(o, ich); }); if (!this.zahl) this.fertig();
  }
  fertig() { const W = this.W; if (this.mein >= ZAHL / 2) { W.cash += BONUS; W.earn?.(120); W.audio.good(); W.hud.banner('Minenfeld geräumt!', `${euro(BONUS)} Prämie von der Marine`); W.save(); } else if (this.mein) W.hud.toast('Das Minenfeld ist geräumt.', 3); this.text(''); }
  knall(x, y, z, ich) { const F = this.F; if (!F?.auf || y > 9) return; for (const m of F.M) if (m.da && dist2(m.x, m.z, x, z) < 7.5) this.hoch(m, ich); }
  /** die Mine in Blickrichtung, damit die Bordkanone sie auch trifft; zu nahe zielt sie nicht */
  visier(c) { const W = this.W, F = this.F; if (!F?.auf) return null; const k = W.cam.position, a = Math.atan2(W.camDir.x, W.camDir.z); let b = 1, z = null; for (const m of F.M) if (m.da) { const d = dist2(m.x, m.z, k.x, k.z); if (d > 260 || W.seeschlacht.abstand(c, m) < 14) continue; const w = Math.abs(wrap(Math.atan2(m.x - k.x, m.z - k.z) - a)) / .09 + d / 900; if (w < b) { b = w; z = m; } } return z && { x: z.x, y: hoehe(z.x, z.z) + .45, z: z.z }; }
  /** Nachricht eines Mitspielers */
  netz(a) { const F = this.F, m = F && +a[1] === F.e && F.M[a[2] | 0]; if (m) this.hoch(m, 0, 1); }
  update(dt) {
    const W = this.W, P = W.player, e = Math.floor(Date.now() / DAUER); if (W.title) { this.zeig(0); return; }
    if ((!this.F && this.fuer !== e) || this.F && this.F.e !== e && dist2(this.F.x, this.F.z, P.x, P.z) > 420) { this.zeig(0); this.text(''); this.F = this.feld(e); this.fuer = e; this.mein = 0; this.gewarnt = 0; } const F = this.F; if (!F) return;
    const k = W.cam.position, d = dist2(F.x, F.z, P.x, P.z), an = Math.min(d, dist2(F.x, F.z, k.x, k.z)) < 760 && !W.mis.cur; this.zeig(an); if (!an) return this.text('');
    for (const m of F.M) if (m.da) { const x = m.x, z = m.z, y = hoehe(x, z), nx = hoehe(x + .9, z) - hoehe(x - .9, z), nz = hoehe(x, z + .9) - hoehe(x, z - .9), t = W.time + m.a; m.i.m.compose(V.set(x, y + .06 + Math.sin(t * .8) * .06, z), Q.setFromEuler(E.set(nz * .5 + Math.sin(t * .9) * .09, m.a, -nx * .5 + Math.cos(t * .7) * .09, 'YXZ')), EINS); }
    // Schuesse: Kugeln des Spielers, der Weg in diesem Bild gegen jede Mine
    for (const s of W.act.shots) if (s.from === 'player' && s.y < 7 && s.t > 0) { const l = Math.hypot(s.vx, s.vy, s.vz) || 1, n = Math.min(l * dt, 30), r = s.k ? 1.8 : 1.35; for (const m of F.M) if (m.da) { const ax = m.x - s.x, ay = .4 - s.y, az = m.z - s.z; if (Math.abs(ax) > n + 3 || Math.abs(az) > n + 3) continue; const f = Math.max(-n, Math.min(n * .2, (ax * s.vx + ay * s.vy + az * s.vz) / l)); if (Math.hypot(ax - s.vx / l * f, ay - s.vy / l * f, az - s.vz / l * f) < r) { s.t = 0; W.hud.mark?.(); this.hoch(m, 1); break; } } }
    const c = P.car, ber = (q, m) => W.seeschlacht.abstand(q, m) < .95; if (d < 150) for (const m of F.M) if (m.da && (c?.boat ? c.hp > 0 && !(c.tief > 3) && Math.abs(m.x - c.x) < 90 && ber(c, m) : !c && !P.dead && P.y < 1.5 && dist2(m.x, m.z, P.x, P.z) < 1.5)) this.hoch(m, 0);
    if ((this.t -= dt) > 0) return; this.t = .15; for (const q of W.seeschlacht.gegner()) if (!q.net && q !== c && q.boat && q.hp > 0 && !q.gone && !(q.tief > 3) && dist2(q.x, q.z, F.x, F.z) < 150) for (const m of F.M) if (m.da && ber(q, m)) { this.hoch(m, 0); break; }
    const ruhig = !W.act.level && !W.geleit?.d && !W.geist?.c && !W.act.hetze && !W.job && !W.resp && !P.dead && !W.seenot?.zeigt && !W.schmuggel?.d && !W.wracks?.ziel; if (c?.boat && d < 260 && this.zahl) { if (!this.gewarnt) { this.gewarnt = 1; W.audio.alert(); W.hud.toast(`Achtung, Minenfeld! Schieß die Minen aus der Entfernung ab. Jede bringt ${euro(LOHN)}. Du kannst auch Verfolger hineinlocken.`, 7); } } if (c?.boat && d < 230 && this.zahl && ruhig) this.text('Räum das <b>Minenfeld</b>', `Noch ${this.zahl} Minen · halt Abstand und schieß`); else this.text('');
  }
}
