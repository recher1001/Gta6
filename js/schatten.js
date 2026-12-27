// Der Broker in der Hoehle: eine Aktie, die alle zehn Minuten Spielzeit um 100 % des Einsatzes steigt. Sein Platz steht mit Absicht auf keiner Karte und in keiner Liste.
import * as M from './world_map.js';
import { Human } from './humans.js';
import { dist2 } from './util.js';
const ORT = { x: -426, z: -1245, a: [0, -1] }, WORT = 'aktie', TAKT = 600, MAX = 1e6, STUFEN = [10000, 100000, MAX], euro = v => Math.floor(v).toLocaleString('de-DE') + ' €';
const NAME = 'Nachtfalter AG';
/** seine Hoehle: wie die Verstecke, aber sie kommt nicht in deren Liste */
export function hoehleBauen(put) {
  const { x, z, a: [a, b] } = ORT, y = M.terrainH(x, z), k = (x0, z0, x1, z1, y0, y1) => { const p = (u, v) => [x + b * u + a * v, z - a * u + b * v], [X, Z] = p(x0, z0), [U, W] = p(x1, z1); M.addBox(Math.min(X, U), Math.min(Z, W), Math.max(X, U), Math.max(Z, W), y + y0, y + y1); };
  put('hoehle', x, y, z, Math.atan2(a, b), 1, [.92, .92, .95]); for (const s of [-1, 1]) { k(s * 1.45, -3.2, s * 3.7, 1.7, -1, 3.2); k(s * 1.45, 1.7, s * 2.5, 2.9, -1, 2.6); } k(-2.8, -4.9, 2.8, -2.7, -1, 3); k(-1.45, -2.7, 1.45, 2.7, 2.7, 4); M.addKahl(x - 3.4, z - 3.4, x + 3.4, z + 3.4);
}
export class Schatten {
  constructor(W) { this.W = W; this.h = null; this.ft = 0; }
  /** e: Einsatz, b: schon verdient, t: Sekunden seit dem letzten Einzahlen, k: kennt das Codewort */
  get d() { const R = this.W.records; if (!R.schatten || typeof R.schatten !== 'object') R.schatten = { e: 0, b: 0, t: 0, k: 0 }; return R.schatten; }
  get an() { return (this.W.records.schatten?.e || 0) > 0; }
  wert() { const d = this.d; return Math.floor(d.e * (1 + d.t / TAKT) + d.b); }
  rein(n) { const W = this.W, d = this.d; n = Math.floor(Math.min(n, MAX - d.e, W.cash)); if (!(n > 0)) { W.audio.bad?.(); return W.hud.toast(d.e >= MAX ? `Mehr als ${euro(MAX)} nimmt er nicht.` : 'Dafür reicht dein Geld nicht.', 3); } d.b += d.e * d.t / TAKT; d.t = 0; d.e += n; W.cash -= n; W.audio.coin(); W.save(0); W.hud.toast(`${euro(n)} in ${NAME} angelegt. In zehn Minuten ist es das Doppelte.`, 5); }
  raus() { const W = this.W, d = this.d, w = this.wert(), g = w - d.e; if (!(w > 0)) return; W.cash += w; d.e = d.b = d.t = 0; W.audio.coin(); W.save(0); W.hud.toast(`Ausgezahlt: ${euro(w)}, davon ${euro(g)} Gewinn.`, 5); }
  nahe(P) { if (this.W.mis.cur || P.car || Math.abs(P.x - ORT.x) > 5 || !this.h || dist2(P.x, P.z, this.h.x, this.h.z) > 2.6) return null; return { t: this.d.k ? 'Mit dem Broker reden' : 'Den Fremden ansprechen', f: () => this.reden() }; }
  reden() {
    const W = this.W, H = W.hud, d = this.d; if (W.act.level) return H.toast('„Mit der Polizei im Rücken? Verschwinde!“', 3);
    if (!d.k) { let i; H.dialog('„Du hast dich verlaufen.“', 'Er mustert dich. „Oder kennst du das Wort?“', [['Codewort sagen', '', () => { if (i.value.trim().toLowerCase().replace(/[^a-zäöüß]/g, '') === WORT) { d.k = 1; W.audio.win?.(); W.save(0); this.handel(); } else { W.audio.bad?.(); H.toast('„Falsches Wort. Geh nach Hause.“', 3); } }], ['Weitergehen', '']]); const n = document.getElementById('dlg'); i = document.createElement('input'); i.type = 'text'; i.maxLength = 24; i.autocomplete = 'off'; i.spellcheck = false; i.placeholder = 'Codewort'; i.className = 'codew'; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') n.querySelector('button').click(); }; n.insertBefore(i, n.querySelector('button')); setTimeout(() => i.focus(), 60); return; }
    this.handel();
  }
  handel() { const W = this.W, d = this.d, o = []; if (this.an) o.push(['Alles auszahlen', `${euro(this.wert())}, davon ${euro(this.wert() - d.e)} Gewinn`, () => this.raus()]); for (const n of STUFEN) if (n <= MAX - d.e) o.push([`${euro(n)} anlegen`, W.cash < n ? 'Dafür reicht dein Geld nicht' : `nach 10 Minuten ${euro(n * 2)}`, () => this.rein(n)]); o.push(['Gehen', '']); W.hud.dialog(NAME, `„Alle zehn Minuten hundert Prozent, solange du spielst. Höchstens ${euro(MAX)}. Und du hast mich nie gesehen.“`, o); }
  update(dt) {
    const W = this.W, P = W.player; if (this.an && !W.title) this.d.t += dt; if ((this.ft -= dt) > 0) return; this.ft = .3; const n = !W.title && !W.mis.cur && dist2(P.x, P.z, ORT.x, ORT.z) < 80;
    if (n && !this.h) { const [a, b] = ORT.a, h = this.h = W.humans.add(new Human('m2', ORT.x - a * 1.1, M.terrainH(ORT.x, ORT.z) + .05, ORT.z - b * 1.1, Math.atan2(a, b), { av: 'm2', seed: .31 })); h.farbe = [0x17181c + 1, 0x1c1a20 + 1]; h.acc = 8 | 16; h.kalt = 0; h.wolle = [[.012, .013, .016], [.012, .013, .016]]; h.anim = 'idle'; } else if (!n && this.h) { W.humans.remove(this.h); this.h = null; }
    if (this.h && dist2(P.x, P.z, this.h.x, this.h.z) < 9) this.h.yaw = Math.atan2(P.x - this.h.x, P.z - this.h.z);
  }
}
