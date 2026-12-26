// Seeschlacht: Zustand gegnerischer Schiffe ueber dem Rumpf, Wasserbomben gegen flach getauchte U-Boote, Werft im Marinehafen
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { SEE } from './frachter.js';
import { clamp, dist2, wrap } from './util.js';
const R = Math.random, v = new THREE.Vector3(), KLEIN = { patrouille: 1, schnellboot: 1 };
/** ab dieser Tiefe findet einen niemand mehr */
export const SICHER = 12;
export class Seeschlacht {
  constructor(W) { this.W = W; this.B = []; this.wt = 0; this.t = 0; const n = this.n = document.createElement('div'); n.id = 'feind'; n.className = 'hide'; n.innerHTML = '<b></b><i><u></u></i>'; document.body.append(n); }
  gegner() { const W = this.W, L = W.frachter.L.map(u => u.c); if (W.geleit.d) for (const u of W.geleit.d.P) L.push(u.c); return L; }
  /** das Schiff, auf das man schaut */
  anzeige(dt) {
    const W = this.W, P = W.player, n = this.n; if ((this.t -= dt) <= 0) { this.t = .15; let b = .16, z = null; if (!W.title && !W.mis.cine && !W.laden.on && !P.dead && !W.raum?.an && W.control && (P.car || P.weapon !== 'faust')) { const c = W.cam.position, a = Math.atan2(W.camDir.x, W.camDir.z); for (const s of this.gegner()) { const d = dist2(s.x, s.z, c.x, c.z); if (s.gone || s.hp <= 0 || d > 480 || s === P.car) continue; const w = Math.max(0, Math.abs(wrap(Math.atan2(s.x - c.x, s.z - c.z) - a)) - Math.atan2(s.L * .5, d)); if (w < b) { b = w; z = s; } } } this.z = z; if (z) { const h = Math.max(1, Math.ceil(z.hp)); n.firstChild.textContent = `${z.s.n} · ${Math.round(dist2(z.x, z.z, P.x, P.z) / 5) * 5} m`; n.lastChild.firstChild.style.width = `${h}%`; n.classList.toggle('matt', h < 35); } }
    const z = this.z; if (!z || z.gone || z.hp <= 0) return n.classList.add('hide'); v.set(z.x, z.y + (A.meta[z.kind].H || 5) * .8 + 2, z.z).project(W.cam); if (v.z > 1 || Math.abs(v.x) > 1) return n.classList.add('hide'); n.classList.remove('hide'); n.style.transform = `translate(${((v.x * .5 + .5) * innerWidth).toFixed(1)}px,${clamp((.5 - v.y * .5) * innerHeight, 120, innerHeight * .7).toFixed(1)}px) translate(-50%,-100%)`;
  }
  /** Boote in der Naehe werfen Faesser auf ein flach getauchtes U-Boot, unter 12 Metern ist Ruhe */
  bomben(dt) {
    const W = this.W, P = W.player, c = P.car, tief = c?.tief || 0; this.wt -= dt; if (tief > 2 && tief < SICHER && c.hp > 0 && this.wt <= 0 && !P.dead) for (const q of this.gegner()) { const d = dist2(q.x, q.z, P.x, P.z); if (!KLEIN[q.kind] || q.hp <= 0 || q.gone || d > 75) continue; this.wt = 2.6 + R() * 1.6; const t = 1.3, a = R() * 6.28, r = 4 + R() * 13, x = P.x + c.vx * t * 1.6 + Math.sin(a) * r, z = P.z + c.vz * t * 1.6 + Math.cos(a) * r, y = q.y + 2.6; this.B.push({ x: q.x, y, z: q.z, vx: (x - q.x) / t, vz: (z - q.z) / t, vy: 4.9 * t - y / t, t: 0, w: 0, tief }); W.audio.boom(q.x, q.z); W.fx.smoke(q.x, y, q.z, 1.4, .5); if (W.time > (this.warn || 0)) { this.warn = W.time + 16; W.hud.toast(`Wasserbomben! Tauch tiefer als ${SICHER} Meter.`, 3); W.audio.alert(); } break; }
    for (let i = this.B.length; i--;) { const b = this.B[i]; b.t += dt; if (!b.w) { b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; W.fx.emit(b.x, b.y, b.z, 0, 0, 0, .09, .55, 0, .05, .06, .06, .95, 0); if (b.y < .2) { b.w = 1; b.t = 0; W.fx.splash(b.x, b.z, 16, 1.2); W.audio.splash(); } continue; } if (b.t < .5 + b.tief * .09) continue; this.B.splice(i, 1); W.fx.saeule(b.x, b.z); W.audio.boom(b.x, b.z); const e = dist2(b.x, b.z, P.x, P.z); W.shake(clamp(1 - e / 40)); if (c && c.tief > 1 && c.hp > 0 && e < 17) { const s = c.schutz; c.schutz = 0; c.damage(190 * (1 - e / 17) + 25, W); c.schutz = s; } }
  }
  /** Werft: wer im Marinehafen festmacht und keine Verfolger hat, bekommt sein Schiff repariert */
  werft(dt) { const W = this.W, P = W.player, c = P.car, da = c?.boat && P.boat !== 0 && c.hp > 0 && c.hp < 100 && c.v < 1.5 && !(c.tief > .5) && !W.act.level && !W.geleit.d && c.x > -665 && c.x < -425 && c.z > 465 && c.z < 640; if (!da) { if (this.rep && c?.hp >= 100) { W.hud.toast('Fertig, wie neu!', 2.5); W.audio.good(); } this.rep = 0; return; } if (!this.rep) { this.rep = 1; W.hud.toast('Die Werft repariert dein Schiff. Bleib stehen.', 3); } c.hp = Math.min(100, c.hp + 6 * dt); if (R() < dt * 9) { const [x, z] = SEE.welt(c, (R() < .5 ? -1 : 1) * c.W * .95, (R() - .5) * c.L * 1.2); W.fx.sparks(x, 1.2 + R() * 1.5, z, 4); } }
  update(dt) { this.anzeige(dt); if (this.W.title) { this.B.length = 0; return; } this.bomben(dt); this.werft(dt); }
}
