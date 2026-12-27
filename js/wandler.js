// Der Komet wird auf Knopfdruck zum Wanderfalken und zurueck: gleiches Fahrzeug, andere Form.
import { A } from './assets.js';
import * as M from './world_map.js';
import { G } from './materials.js';
import { clamp } from './util.js';
export const DAUER = 1.35, FORMEN = ['komet', 'falke'];
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, feder = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
/** nur die Felder tauschen; auch fuer Wagen der Mitspieler, die mitten in der Fahrt die Form wechseln */
export function tausche(c, k, SPEC) { const g = A.meta[k]; c.kind = k; c.s = SPEC[k]; c.g = g; c.L = g.L; c.W = g.W; c.H = g.H; c.wr = g.wr_ || .3; c.jet = c.plane = k === 'falke'; c.kz = c.jet ? 1 : 0; c.um = G.uTime.value; }
/** eigener Wagen: umbauen und dabei starten oder als Auto weiterfliegen */
export function form(c, W, SPEC) {
  const k = c.km ? 'komet' : 'falke', s = Math.sin(c.yaw), q = Math.cos(c.yaw), v = Math.max(0, c.vx * s + c.vz * q), ich = c === W.player.car; if (c.hp <= 0 || c.sunk) return; tausche(c, k, SPEC); c.kl = c.tb = 0; c.lp = c.lr = c.vp = c.vq = 0; c.steer *= .3;
  if (k === 'falke') { c.km = 1; c.jr = 16; c.fly = true; c.schwimmt = 0; c.xa = c.xz = null; c.tur = 0; c.fv = Math.max(v, 62); c.vy = Math.max(c.vy || 0, 15); c.fp = -.26; c.el = 0; c.y += .4; c.air = 1; c.uz = 1.6; if (ich) { W.player.dauer = false; W.player.h.show = false; } }
  else { c.km = 0; c.fly = false; c.roll = 0; c.pitch *= .3; c.yr *= .3; c.air = .2; c.hn_ = 1; c.sb = 3; c.fp = 0; c.vy = Math.max(-20, c.vy || 0); }
  if (!ich) return; const x = c.x, y = c.y + 1, z = c.z; W.fx.flash(x, y, z, 40, 0xffb469); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; W.fx.emit(x + Math.sin(a) * 1.6, y, z + Math.cos(a) * 1.6, c.vx * .9 + Math.sin(a) * 6, 1, c.vz * .9 + Math.cos(a) * 6, .35, .1, .4, 3, 2, .9, 0); }
  /* Stellmotoren, Verriegelung, dann zuenden die Duesen */ const T = W.audio; T.tone(k === 'falke' ? 180 : 520, .7, .16, 'sawtooth', k === 'falke' ? 760 : 170); T.noise(.7, 2600, 'bandpass', .35, .5); W.later(.45, () => T.thud(.6)); W.later(.8, () => { T.thud(.9); T.tone(1400, .08, .1, 'square', 900); if (k === 'falke') { T.whoosh(); T.noise(1.4, 600, 'lowpass', .9, .7); } }); W.shake(.15);
  W.hud.toast(k === 'falke' ? 'Flugform! Landen macht ihn wieder zum Komet.' : 'Wieder ein Komet.', 2.6);
}
/** Turbo in der Flugform: rund 1600 km/h, solange der Knopf gehalten wird */
export function flugTurbo(c, W, dt, an) { const x = c.xa ||= [0, 0, 0, 0]; if (an) { if (!x[3]) { W.audio.noise(1.8, 800, 'lowpass', 1, .8); W.audio.tone(80, 1.5, .2, 'sawtooth', 300); } x[3] = 1; c.tb = .12; c.thr = 1; c.brk = 0; W.shake(.06); } else { x[3] = 0; c.tb = Math.max(0, (c.tb || 0) - dt); } }
/** vor jedem Rechenschritt der Flugform: am Boden, auf dem Wasser oder ohne Fahrer wird er wieder zum Auto */
export function pruefe(c, dt, W, SPEC) { c.uz = Math.max(0, (c.uz || 0) - dt); if (c.uz) c.el = Math.max(c.el || 0, .8); /* zieht beim Start von selbst hoch */ if (c.hp <= 0) return; let h = c.y - Math.max(0, M.groundH(c.x, c.z, c.y + 1.5)); if (c.uz && c.mode === 'player' && h < 1.5) { /* Start am Hang: folgt dem Boden nach oben */ c.y += 1.5 - h; h = 1.5; c.fly = true; c.vy = Math.max(c.vy, 14); } if (!c.fly || c.mode !== 'player' || !c.uz && h < 1.5 && c.vy <= 0) form(c, W, SPEC); }
const w = new Float32Array(16), b = new Float32Array(16);
/** Teil anhaengen: gestreckt um (sx, sy, sz), um die Laengsachse am Scharnier (hx, hy) gedreht, verschoben um (dx, dy, dz) */
function setze(P, name, e, c, sv, sw, sx, sy, sz, a = 0, hx = 0, hy = 0, dx = 0, dy = 0, dz = 0) {
  const p = P[name]; if (!p) return; const k = Math.cos(a), s = Math.sin(a), tx = hx + dx - (k * sx * hx - s * sy * hy), ty = hy + dy - (s * sx * hx + k * sy * hy);
  for (let r = 0; r < 3; r++) { const X = e[r], Y = e[4 + r], Z = e[8 + r]; w[r] = (X * k + Y * s) * sx; w[4 + r] = (-X * s + Y * k) * sy; w[8 + r] = Z * sz; w[12 + r] = X * tx + Y * ty + Z * dz + e[12 + r]; } w[3] = w[7] = w[11] = 0; w[15] = 1;
  if (sv) p.add(w, c.col[0], c.col[1], c.col[2], 0); if (sw) p.s?.add(w, 1, 1, 1, 0);
}
/** zeichnet den Umbau; false, sobald er fertig ist */
export function umbau(P, c, e, sv, sw, T, teile) {
  const t = (T - c.um) / DAUER; if (!(t >= 0 && t < 1)) { c.um = 0; return false; } const f = c.kind === 'falke' ? t : 1 - t, auto = 1 - sm(.12, .6, f), rumpf = sm(.08, .58, f), K = A.meta.komet, sy = .3 + .7 * rumpf, sx = .42 + .58 * rumpf;
  if (auto > .02) { setze(P, 'komet', e, c, sv, sw, .2 + .8 * auto, .3 + .7 * auto, .75 + .25 * auto, 0, 0, 0, 0, (1 - auto) * 1.2); if (sv && auto > .7) P.komet_g?.add(e, 1, 1, 1, 1); }
  /* Raeder drehen nach innen und verschwinden im Rumpf */ const r = sm(.02, .4, f); if (r < 1) for (const z of [K.wf, K.wr]) for (const s of [1, -1]) setze(P, 'w' + K.wheel, e, c, sv, sw, s > 0 ? -(1 - r * .6) : 1 - r * .6, 1 - r * .6, s > 0 ? -1 : 1, s * r * 1.5, 0, 0, s * K.track * (1 - r * .7), (K.wr_ || .34) + r * .8, z);
  if (rumpf < .02) return true; for (let i = 0; i < 3; i++) { b[i] = e[i] * sx; b[4 + i] = e[4 + i] * sy; b[8 + i] = e[8 + i] * (.36 + .64 * rumpf); b[12 + i] = e[12 + i]; } b[3] = b[7] = b[11] = 0; b[15] = 1;
  setze(P, 'falke_b', b, c, sv, sw, 1, 1, 1); setze(P, 'falke_k', b, c, sv, 0, 1, 1, 1);
  /* Fluegel klappen von oben herunter und rasten mit Nachfedern ein, dann stellt sich das Leitwerk auf */ const fl = feder(sm(.34, .86, f)), gr = .25 + .75 * sm(.3, .7, f); if (f > .3) for (const s of [1, -1]) setze(P, s > 0 ? 'falke_fl' : 'falke_fr', b, c, sv, sw, gr, gr, gr, s * (1 - fl) * 1.9, s * .95, 1.86);
  const h = feder(sm(.5, .95, f)); if (h > .02) setze(P, 'falke_h', b, c, sv, sw, .35 + .65 * h, h, 1, 0, 0, 1.8);
  if (sv && c.kind === 'falke' && f > .6) teile(P, c, e, T); return true;
}
