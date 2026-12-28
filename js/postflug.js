// Postflug: mit dem Wasserflugzeug zu Postbojen auf See, wassern, Post abgeben, weiter. Start ueber die Auftragstaste im Pelikan
import { A } from './assets.js';
import * as M from './world_map.js';
import { bake, box, tube } from './plane.js';
import { clamp, dist2 } from './util.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + '\u00a0€', LOHN = 1200, SPAET = 500, BONUS = 25, HALTE = 5, NAH = 28;
const bx = (x, y, z, a, b, c) => box(x, y, z, a / 2, b / 2, c / 2);
/** ungefaehre Lage; der genaue Platz ist das naechste tiefe, freie Wasser */
const ORTE = [[860, -60, 'Leuchtturm'], [1090, -950, 'Isla Fortaleza'], [-1190, 470, 'Brisa Nova'], [520, -620, 'Nordküste'], [-640, 960, 'Militärhafen'], [330, 640, 'Safranstrand'], [-250, 1180, 'Hohe See'], [-1080, -260, 'Marina Brisa'], [900, 420, 'Ostkap']];
export function postModell() {
  const O = [255, 176, 18, 110, 0, 0, 0], W = [240, 238, 230, 110, 0, 0, 0], D = [40, 44, 50, 140, 60, 0, 0], B = [24, 74, 140, 90, 0, 0, 0], L = [255, 170, 40, 60, 0, 9, 0], ring = (y, r, h) => [bx(0, y, 0, r, h, r * .42), bx(0, y, 0, r * .42, h, r), bx(0, y, 0, r * .8, h, r * .8)];
  A.geo.postboje = bake([...ring(.1, 2.6, .5).map(g => [g, O]), ...ring(.42, 2.2, .16).map(g => [g, W]), ...[0, 1, 2, 3].map(i => [tube([Math.sin(i * 1.571 + .785) * .8, .4, Math.cos(i * 1.571 + .785) * .8], [Math.sin(i * 1.571 + .785) * .16, 2.7, Math.cos(i * 1.571 + .785) * .16], .06), D]), [bx(0, 1.25, 0, 1, .62, .74), B], [bx(0, 1.3, .38, .66, .07, .03), W], [bx(0, 1.6, 0, 1.08, .09, .82), W], [tube([0, 2.6, 0], [0, 4.1, 0], .045), D], [bx(.42, 3.72, 0, .8, .52, .03), O], [bx(0, 2.78, 0, .22, .24, .22), L]]);
}
export class Postflug {
  constructor(W) { this.W = W; this.d = null; this.an = 0; const h = W.hud, f = h.icons; h.icons = () => { const o = f.call(h), d = this.d; if (d) d.S.forEach((s, i) => { if (i >= d.k) o.push({ x: s.x, z: s.z, a: 'post', n: `Postboje ${s.n}` }); }); return o; }; }
  text(a, b) { const W = this.W; if (a) { this.an = 1; W.hud.goal(a, b); } else if (this.an) { this.an = 0; if (!W.mis.cur) W.hud.goal(''); } }
  frei(x, z) { for (const r of [45, 100]) for (let i = 0; i < 12; i++) if (M.groundH(x + Math.sin(i * .5236) * r, z + Math.cos(i * .5236) * r, 6) > -3) return false; const F = this.W.seeminen?.F; return M.groundH(x, z, 6) < -4 && !M.schiffe.some(s => dist2(s.x, s.z, x, z) < s.L + 70) && !(F && dist2(F.x, F.z, x, z) < 210) && Math.hypot(x + 350, z) < 1600; }
  platz([x, z, n]) { for (let r = 0; r < 260; r += 20) for (let i = 0; i < (r ? 12 : 1); i++) { const a = i * .5236, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (this.frei(X, Z)) return { x: X, z: Z, n }; } return null; }
  los(c) {
    const W = this.W; if (W.act.level || W.act.hetze) return W.hud.toast('Mit der Polizei im Rücken gibt dir keiner die Post mit.'); if (W.schmuggel.d || W.kran.d || W.geleit.d || W.einsatz?.an || W.luft.an()) return W.hud.toast('Beende erst deinen anderen Auftrag.');
    const Q = ORTE.map(o => this.platz(o)).filter(o => o && dist2(o.x, o.z, c.x, c.z) > 180), S = []; let p = c, l = 0; while (S.length < HALTE && Q.length) { Q.sort((a, b) => dist2(a.x, a.z, p.x, p.z) - dist2(b.x, b.z, p.x, p.z)); const q = Q.splice(Math.min(Q.length - 1, R() * 2.4 | 0), 1)[0]; l += dist2(q.x, q.z, p.x, p.z); S.push(q); p = q; } if (S.length < 3) return W.hud.toast('Heute ist keine Post da.');
    const T = Math.round((l / 38 + S.length * 24) / 5) * 5; this.d = { c, S, k: 0, t: T, geld: 0, ohne: 0, auf: 0 }; for (const s of S) W.items.push(s.i = { k: 'postboje', x: s.x, y: -.1, z: s.z, r: R() * 6, s: 1.25, c: [1, 1, 1], bob: 1 }); W.audio.good(); W.hud.banner('Postflug', `${S.length} Bojen warten`); W.hud.toast('Lande neben der gelben Boje auf dem Wasser und roll langsam heran. Je schneller, desto mehr Geld.', 7);
  }
  weg(t) { const W = this.W, d = this.d; if (!d) return; this.d = null; const I = d.S.map(s => s.i); W.items = W.items.filter(i => !I.includes(i)); if (W.hud.markers[0]?.post) W.hud.markers = []; this.text(''); if (t) W.hud.toast(t, 4); W.save(); }
  update(dt) {
    const W = this.W, P = W.player, d = this.d; if (!d) return; const c = d.c; if (W.title || W.mis.cur || W.schmuggel.d || W.kran.d || W.geleit.d) return this.weg(); if (P.dead || W.resp || c.hp <= 0 || c.gone) return this.weg('Die Post ist nass geworden. Der Postflug ist vorbei.'); d.ohne = P.car === c ? 0 : d.ohne + dt; if (d.ohne > 30) return this.weg('Ohne Flugzeug keine Post. Der Postflug ist vorbei.');
    const alt = d.t; d.t -= dt; if (alt > 0 && d.t <= 0) { W.audio.alert(); W.hud.toast('Die Zeit ist um. Den Rest kannst du noch abliefern, aber für weniger Geld.', 5); } const s = d.S[d.k], e = dist2(c.x, c.z, s.x, s.z), da = e < NAH && !c.fly && P.car === c;
    if (e < 900 && (this.rt = (this.rt || 0) - dt) <= 0) { this.rt = .2; for (let i = 0; i < 2; i++) W.fx.emit(s.x + (R() - .5), 4 + R() * 3, s.z + (R() - .5), .8, 5 + R() * 3, .3, 4, 1.3, 2.4, 1.6, 1.1, .1, .45); }
    if (da && c.v < 9) { d.auf += dt; if (d.auf > .5) { d.auf = 0; d.k++; const n = d.t > 0 ? LOHN : SPAET; d.geld += n; W.cash += n; W.audio.coin(); W.items = W.items.filter(i => i !== s.i); if (d.k >= d.S.length) return this.fertig(); W.hud.toast(`Post für ${s.n} abgegeben: ${euro(n)}`, 3); return; } } else d.auf = 0;
    if (!W.hud.markers.length || W.hud.markers[0].post) W.hud.markers = [{ x: s.x, z: s.z, y: 5, h: 5, post: 1 }];
    if ((this.gt = (this.gt || 0) - dt) <= 0) { this.gt = .2; const u = Math.max(0, Math.ceil(d.t)), z = d.t > 0 ? `noch ${u / 60 | 0}:${String(u % 60).padStart(2, '0')}` : 'zu spät'; this.text(`Bring die Post zur Boje <b>${s.n}</b>`, `${d.k} von ${d.S.length} · ${z} · ${da ? 'langsamer heranrollen' : e < 160 && c.fly ? 'jetzt wassern' : Math.round(e / 10) * 10 + ' m'}`); }
  }
  fertig() { const W = this.W, d = this.d, b = Math.round(Math.max(0, d.t)) * BONUS, n = d.geld + b; W.cash += b; W.records.post = (W.records.post | 0) + 1; W.earn?.(clamp(120 + b / 20, 120, 260)); W.audio.good(); W.hud.banner('Alle Post zugestellt', `${euro(n)}${b ? ` · davon ${euro(b)} für ${Math.round(d.t)} Sekunden Vorsprung` : ''}`); this.weg(); }
}
