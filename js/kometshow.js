// Bewegliche Teile des Komet: Heckfluegel, drehbares Kennzeichen, Turboduesen. Modelle: tools/make_komet.py
import * as THREE from '../vendor/three.module.min.js';
import { clamp, damp } from './util.js';
import { wank } from './zweirad.js';
const M = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), weich = t => t * t * (3 - 2 * t);
const teil = (put, k, x, y, z, rx = 0, sx = 1, sy = 1, sz = 1) => { M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, 0, 0)), S.set(sx, sy, sz)).premultiply(B); put(k, M); };
/** jedes Bild: Ziele aus Tempo, Bremse, Waffen und Turbo; c.ks = { f Fluegel, w Winkel, k Kennzeichen, d Duesen } laeuft weich hinterher */
export function kometShow(W, put, dt) {
  const P = W.player, o = W.cam.position; for (const c of W.cars.list) {
    if (c.kind !== 'komet' || c.gone || c.hid || c.um || Math.hypot(c.x - o.x, c.z - o.z) > 140) continue; const s = c.ks ||= { f: 0, w: 0, k: 0, kz: 0, d: 0, t: 9 }, ich = c === P.car, tot = c.hp <= 0 || c.sunk, v = c.v || Math.abs(c.speed || 0), luft = c.air > .2;
    if (ich && !s.ich && !tot) { /* einsteigen: Fluegel und Schild zeigen kurz, was sie koennen */ s.t = 0; s.kz += 3; W.audio.tone(210, .55, .05, 'sawtooth', 520); W.later(.55, () => W.audio.thud(.25)); } s.ich = ich; s.t += dt;
    const zeig = s.t > .15 && s.t < 1.3, brems = !tot && (c.brk > 0 || c.hb) && v > 9, auf = !tot && (zeig || v > 24 || brems || luft); s.f = damp(s.f, auf ? 1 : 0, 5, dt); s.w = damp(s.w, brems ? 1.02 : zeig ? .55 : auf ? .16 + clamp((v - 24) / 60) * .1 : 0, brems ? 12 : 6, dt);
    const scharf = ich ? c.tur > .3 : false; if (scharf !== !!s.sc) { s.sc = scharf; s.kz += scharf ? 2 : 1; if (ich) W.audio.tone(900, .16, .03, 'square', 1300); } s.k = damp(s.k, s.kz, 7, dt); s.d = damp(s.d, !tot && (c.tb > 0 || luft && ich) ? 1 : 0, 9, dt);
    B.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.pitch + (c.lp || 0), c.yaw, wank(c), 'YXZ')), S.set(1, 1, 1)); const f = weich(clamp(s.f)), h = .815 + f * .165;
    if (f > .02) { for (const x of [-.40, .40]) teil(put, 'komet_strebe', x, .74, -2.075, 0, 1, h - .728, 1); } teil(put, 'komet_spoiler', 0, h, -2.05, s.w); teil(put, 'komet_kz', 0, .47, -2.405, s.k * 2.0944);
    if (s.d > .03) for (const x of [-.17, .17]) teil(put, 'komet_duese', x, .30, -2.40 + .20 * (1 - s.d) - .02);
  }
}
