// Lenkraketen fuer die Kampfjets (Speerfisch, Manta, Wanderfalke): Taste X oder Knopf „Rakete“. Ein rotes Viereck zeigt das erfasste Ziel, ohne Ziel fliegt die Rakete geradeaus.
import * as THREE from '../vendor/three.module.min.js';
import { button } from './input.js';
import { dist2 } from './util.js';
export const SATZ = 6, RAKETE = { n: 'Jetrakete', dmg: 280, rak: 1, no: 1, rad: 10 };
const NACH = 4, WEIT = 750;
export class Jetraketen {
  constructor(W) {
    this.W = W; this.L = []; this.cd = 0; this.t = 0; this.z = null; this.v = new THREE.Vector3(); this.r = new THREE.Vector3();
    const n = this.n = document.createElement('div'); n.id = 'erfasst'; n.style.cssText = 'position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border:3px solid #ff3b2f;box-shadow:0 0 0 1px #0009,inset 0 0 0 1px #0009;pointer-events:none;display:none;z-index:3;color:#fff;font:700 13px "Barlow Condensed",sans-serif;text-align:center;text-shadow:0 1px 3px #000;line-height:112px;white-space:nowrap'; document.body.append(n);
    const q = this.q = document.createElement('div'); q.id = 'jetrak'; q.className = 'hide'; q.innerHTML = 'Rakete<i></i>'; button(q, 'rohr'); (document.querySelector('#rakete')?.parentNode || document.body).append(q);
  }
  kann(c) { return !!(c?.s.kan && c.s.jet); }
  /** Ziel vor der Nase: je naeher an der Flugrichtung, desto eher, Verfolger und Feinde zuerst */
  suche(c) {
    const W = this.W, H = new Set(W.seeschlacht.gegner()), f = this.r.set(Math.sin(c.yaw) * Math.cos(c.pitch), -Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)); for (const u of [...W.act.cops, ...W.act.helis.L]) H.add(u.c); let z = null, b = 1;
    for (const q of W.cars.list) { if (q === c || q.hp <= 0 || q.gone || q.sunk || q.own || q.auto || q.schiff === c.schiff && c.schiff || q.tief > 1.5 || q.rp && W.bomber.heimlich(q.rp) || Math.abs(q.x - c.x) > WEIT || Math.abs(q.z - c.z) > WEIT) continue; const x = q.x - c.x, y = q.y - c.y, k = q.z - c.z, d = Math.hypot(x, y, k); if (d > WEIT || d < 25) continue; const w = Math.acos(Math.min(1, (x * f.x + y * f.y + k * f.z) / d)); if (w > .55) continue; const s = w + d / 3000 + (H.has(q) || q.cop ? 0 : q.rp ? .15 : q.mode === 'parked' ? .4 : .28) - (q === this.z ? .06 : 0); if (s < b) { b = s; z = q; } }
    return z;
  }
  los() {
    const W = this.W, P = W.player, c = P.car; if (!c || c.hp <= 0 || !this.kann(c) || this.cd > 0) return; if (P.ride) return W.hud.toast('Die Raketen feuert der Pilot ab.', 2); if (!c.fly) return W.hud.toast('Raketen gehen erst in der Luft.', 2); if (c.jr < 1) return W.hud.toast('Die Raketen werden nachgeladen.', 2);
    c.jr--; c.jl = 0; this.cd = c.km ? .2 : .35; this.s = -(this.s || 1); const v = Math.max(230, (c.fv || c.v || 0) + 110), k = Math.cos(c.pitch), a = this.s * 2.6, s = { x: c.x + Math.cos(c.yaw) * a, y: c.y + 1.1, z: c.z - Math.sin(c.yaw) * a, vx: Math.sin(c.yaw) * k * v, vy: -Math.sin(c.pitch) * v, vz: Math.cos(c.yaw) * k * v, t: 6, k: 'geschoss', yaw: c.yaw, dr: 0, from: 'player', w: RAKETE, zi: this.z, sp: v }, z = this.z;
    W.act.shots.push(s); this.L.push(s); W.net.shoot(z ? [s.x, s.y, s.z, z.x, z.y + 1, z.z, 10] : [s.x, s.y, s.z, s.x + s.vx, s.y + s.vy, s.z + s.vz, 10]); W.audio.rakete(c.x, c.z); W.fx.flash(s.x, s.y, s.z, 60, 0xffc27a); W.shake(.08);
  }
  update(dt) {
    const W = this.W, P = W.player, c = P.car, da = this.kann(c) && c.hp > 0, an = da && c.fly && !P.ride; this.cd -= dt;
    for (let i = this.L.length - 1; i >= 0; i--) { const s = this.L[i], z = s.zi; if (!W.act.shots.includes(s)) { this.L.splice(i, 1); continue; } if (!z || z.hp <= 0 || z.gone) continue; let x = z.x - s.x, y = z.y + (z.boat ? 1.5 : (z.H || 2) * .45) - s.y, q = z.z - s.z; const d = Math.hypot(x, y, q); if (d < (z.fly ? 6 : 3)) { s.t = 0; continue; } const t = d / s.sp; x += (z.vx || 0) * t; y += (z.fly ? z.vy || 0 : 0) * t; q += (z.vz || 0) * t; const l = Math.hypot(x, y, q) || 1, k = Math.min(1, dt * 6); s.vx += (x / l * s.sp - s.vx) * k; s.vy += (y / l * s.sp - s.vy) * k; s.vz += (q / l * s.sp - s.vz) * k; s.yaw = Math.atan2(s.vx, s.vz); }
    if (da) { /* der verwandelte Komet hat 16 und laedt jede halbe Sekunde eine nach */ const voll = c.km ? 16 : SATZ; c.jr ??= voll; if (c.jr < voll && (c.jl = (c.jl || 0) + dt) > (c.km ? .5 : NACH)) { c.jl = 0; c.jr++; } }
    if (an && !this.tipp) { this.tipp = 1; W.hud.toast(W.touch() ? 'Neu: Lenkraketen. Nimm ein Ziel ins rote Viereck und tipp auf „Rakete“.' : 'Neu: Lenkraketen. Nimm ein Ziel ins rote Viereck und drück X.', 5); }
    const kn = an && W.touch() ? c.jr : -1; if (kn !== this.kn) { this.kn = kn; this.q.classList.toggle('hide', kn < 0); this.q.lastChild.textContent = kn > 6 ? `● ${kn}` : kn > 0 ? '●'.repeat(kn) : 'lädt'; }
    if (!an) this.z = null; else if ((this.t -= dt) <= 0) { this.t = .15; this.z = this.suche(c); }
    let o = false; const z = this.z; if (z && !W.cam3.cine && !W.title) { W.cam.updateMatrixWorld(); const v = this.v.set(z.x, z.y + (z.H || 2) * .5, z.z).project(W.cam); o = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; if (o) { this.n.style.transform = `translate(${((v.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - v.y) * innerHeight / 2).toFixed(1)}px)`; const m = Math.round(dist2(z.x, z.z, c.x, c.z) / 10) * 10; if (m !== this.m) { this.m = m; this.n.textContent = m + ' m'; } } } if (o !== this.o) { this.o = o; this.n.style.display = o ? 'block' : 'none'; }
  }
}
