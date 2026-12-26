// Seeschlacht: Zustand gegnerischer Schiffe ueber dem Rumpf, Wasserbomben gegen flach getauchte U-Boote, Werft im Marinehafen
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { SEE } from './frachter.js';
import { clamp, dist2, wrap } from './util.js';
const R = Math.random, v = new THREE.Vector3(), LENKRAKETE = { n: 'Lenkrakete', dmg: 300, v: 105, rak: 1, no: 1 }, SALVE = 4,
  /** Beute je Schiffsart: Kisten und Wert je Kiste */ BEUTE = { schnellboot: [1, 800], renner: [1, 700], patrouille: [2, 1200], uboot: [3, 2500], kreuzer: [4, 3000], traeger: [6, 5000], kuemo: [2, 1500], frachter: [3, 2500], massengut: [4, 3000], goliath: [6, 4000] }, KLEIN = { patrouille: 1, schnellboot: 1 };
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
  /** Zielpunkt fuer Bordwaffen: das Schiff in Blickrichtung, mit Vorhalt fuer die Flugzeit */
  vorhalt(c, v) { const z = this.z; if (!z || z.gone || z.hp <= 0) return null; const t = dist2(c.x, c.z, z.x, z.z) / v; return { x: z.x + (z.vx || 0) * t, y: z.y + Math.min(2.2, (z.g.deck ? z.g.deck[0][1] : 1.2) * .6), z: z.z + (z.vz || 0) * t, r: z }; }
  /** Lenkrakete aus den Schaechten von Kreuzer und Traeger: steigt senkrecht auf und sucht sich das anvisierte Schiff oder Flugzeug */
  rakete() {
    const W = this.W, P = W.player, c = P.car; if (!c || c.hp <= 0 || !this.kann(c)) return; const luft = P.tgt?.r?.fly && P.tgt.r.hp > 0 ? P.tgt.r : null, z = luft || (this.z && this.z.hp > 0 ? this.z : null); if (!z) return W.hud.toast('Kein Ziel. Schau auf ein feindliches Schiff.', 2); c.rak ??= SALVE; if (c.rak < 1) return W.hud.toast('Die Raketen werden nachgeladen.', 2); c.rak--; const t = c.kind === 'traeger', [x, zz] = SEE.welt(c, t ? -14 : (c.rak % 2 ? .6 : -.6), t ? 50 : 16 + c.rak), y = c.y + (t ? c.g.deck[0][1] + 1 : 6.2), a = Math.atan2(z.x - x, z.z - zz);
    W.act.shots.push({ x, y, z: zz, vx: Math.sin(a) * 14, vy: 100, vz: Math.cos(a) * 14, t: 11, k: 'geschoss', yaw: a, dr: 0, from: 'player', w: LENKRAKETE, ziel: z }); W.net.shoot([x, y - 1, zz, z.x, z.y + 2, z.z, 10]); W.audio.rakete(x, zz); W.fx.flash(x, y, zz, 90, 0xffc27a); for (let i = 0; i < 12; i++) W.fx.smoke(x + (R() - .5) * 2, y, zz + (R() - .5) * 2, 2, .7); W.shake(.15);
  }
  kann(c) { return c?.kind === 'kreuzer' || c?.kind === 'traeger'; }
  laden(dt) { const c = this.W.player.car; if (!this.kann(c) || (c.rak ??= SALVE) >= SALVE) return; c.rl = (c.rl || 0) + dt; if (c.rl > 5) { c.rl = 0; c.rak++; } }
  /** versenkte Schiffe lassen Kisten zurueck */
  treibgut(dt) {
    const W = this.W, P = W.player, K = this.K ||= []; if ((this.kt = (this.kt || 0) - dt) <= 0) { this.kt = .4; const L = [...this.gegner(), ...(W.geleit.d?.W || []).map(u => u.c), ...Object.values(W.frachter.S).map(s => s.c).filter(Boolean)]; for (const c of L) if (c.hp <= 0 && !c.kisten && BEUTE[c.kind] && dist2(c.x, c.z, P.x, P.z) < 700) { c.kisten = 1; const [n, wert] = BEUTE[c.kind]; for (let i = 0; i < n && K.length < 24; i++) { const a = R() * 6.28, r = c.W + 3 + R() * (5 + c.L * .5), k = { k: 'treibkiste', x: c.x + Math.sin(a) * r, y: -.12, z: c.z + Math.cos(a) * r, r: R() * 6, s: 1, c: [1, 1, 1], bob: 1, wert, t: -2.5 }; K.push(k); } if (!this.sagt) { this.sagt = 1; W.later(3, () => W.hud.toast('Beute treibt im Wasser. Fahr über die orangen Kisten.', 4)); } } }
    for (let i = K.length; i--;) { const k = K[i], o = k.t; k.t += dt; if (o < 0 && k.t >= 0) { W.items.push(k); W.fx.splash(k.x, k.z, 10, 1); } if (k.t < 0) continue; const c = P.car, d = c?.boat && !(c.tief > 2) ? this.abstand(c, k) : c ? 99 : P.state === 'swim' ? dist2(P.x, P.z, k.x, k.z) - 1.6 : 99, nimm = d < 1.6 && !P.dead; if (!nimm && k.t < 150 && !W.mis.cur) continue; K.splice(i, 1); W.items = W.items.filter(q => q !== k); if (nimm) { W.cash += k.wert; W.audio.coin(); W.fx.splash(k.x, k.z, 8, .8); W.hud.toast(`Beute geborgen: ${k.wert.toLocaleString('de-DE')} €`, 2); W.save(0); } }
  }
  /** Abstand eines Punktes zum Rumpf */
  abstand(c, k) { const [a, b] = SEE.lokal(c, k.x, k.z); return Math.hypot(Math.max(0, Math.abs(a) - c.W), Math.max(0, Math.abs(b) - c.L)); }
  update(dt) { this.anzeige(dt); if (this.W.title) { this.B.length = 0; if (this.K?.length) { this.W.items = this.W.items.filter(i => !this.K.includes(i)); this.K = []; } return; } this.laden(dt); this.treibgut(dt); this.bomben(dt); this.werft(dt); }
}
