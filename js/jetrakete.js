// Lenkraketen fuer die Kampfjets (Speerfisch, Manta, Wanderfalke): Taste X oder Knopf „Rakete“. Ein rotes Viereck zeigt das erfasste Ziel, ohne Ziel fliegt die Rakete geradeaus. Mitspieler kommen immer zuerst, dann das gefaehrlichste Ziel (Jet, Hubschrauber, Panzer, Schiff, Wagen), egal ob vorne oder hinten. Wer nach hinten schaut, schiesst nach hinten. Fliegt eine fremde Rakete heran, geht das Viereck zuerst auf sie: so faengt man sie ab.
import * as THREE from '../vendor/three.module.min.js';
import { button } from './input.js';
import { dist2 } from './util.js'; import * as M from './world_map.js';
export const SATZ = 6, RAKETE = { n: 'Jetrakete', dmg: 280, rak: 1, no: 1, rad: 10 };
const NACH = 4, WEIT = 750, NAHE = 8;
export class Jetraketen {
  constructor(W) {
    this.W = W; this.L = []; this.N = []; this.cd = 0; this.t = 0; this.z = null; this.v = new THREE.Vector3(); this.r = new THREE.Vector3();
    const n = this.n = document.createElement('div'); n.id = 'erfasst'; n.style.cssText = 'position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border:3px solid #ff3b2f;box-shadow:0 0 0 1px #0009,inset 0 0 0 1px #0009;pointer-events:none;display:none;z-index:3;color:#fff;font:700 13px "Barlow Condensed",sans-serif;text-align:center;text-shadow:0 1px 3px #000;line-height:112px;white-space:nowrap'; document.body.append(n);
    const q = this.q = document.createElement('div'); q.id = 'jetrak'; q.className = 'hide'; q.innerHTML = 'Rakete<i></i>'; button(q, 'rohr'); (document.querySelector('#rakete')?.parentNode || document.body).append(q);
  }
  kann(c) { return !!(c?.s.kan && c.s.jet); }
  /** fremde Rakete in der Luft (keine Bomben, Granaten oder Torpedos) */
  fremd(s) { return s.k === 'geschoss' && !!s.w?.rak && !s.bombe && s.from !== 'player' && s.y > 1.5 && s.t > 0; }
  /** gefaehrlichste Rakete, die gerade auf das eigene Flugzeug zufliegt, egal aus welcher Richtung. Jede wird nur einmal beschossen */
  anflug(c) {
    let z = null, b = 1e9; for (const s of this.W.act.shots) { if (!this.fremd(s) || this.L.some(r => r.zi === s)) continue; const x = c.x - s.x, y = c.y - s.y, k = c.z - s.z, d = Math.hypot(x, y, k); if (d > 650 || d < 35) continue; const a = s.vx - (c.vx || 0), e = s.vy - (c.vy || 0), g = s.vz - (c.vz || 0), v = a * a + e * e + g * g || 1, t = (x * a + y * e + k * g) / v; if (t <= 0 || t > 5 || !s.auf && !s.sucht && Math.hypot(x - a * t, y - e * t, k - g * t) > 45) continue; if (t < b) { b = t; z = s; } }
    return z;
  }
  /** Raketen von Mitspielern fliegen hier nur als Bild mit: ist man selbst gemeint, kommt sie auch wirklich angeflogen und laesst sich abfangen */
  netz(dt, c) {
    const W = this.W; this.N = this.N.filter(s => { if (W.act.shots.includes(s)) return true; if (s.warte && c?.hp > 0 && !W.player.ride) { c.taet = [s.from.net.name, W.time]; for (const d of s.warte) c.damage(d, W); W.shake(.2); } return false; }); for (const s of W.act.shots) { if (!s.from?.net || !this.fremd(s) || !s.from.car?.s.kan) continue; if (s.auf === undefined) { s.auf = 0; if (c?.fly && c !== s.from.car) { const v = Math.hypot(s.vx, s.vy, s.vz) || 1, x = c.x - s.x, y = c.y + 1 - s.y, k = c.z - s.z, t = (x * s.vx + y * s.vy + k * s.vz) / v; if (t > 0 && Math.hypot(x - s.vx / v * t, y - s.vy / v * t, k - s.vz / v * t) < 14 + t * .06) { s.auf = 1; this.N.push(s); if (W.time > (this.wt || 0)) { this.wt = W.time + 6; W.hud.toast('Rakete im Anflug! Fang sie mit einer Rakete ab!', 2.5); W.audio.alert(); } } } s.sp = Math.max(230, (s.from.car.v || 0) + 110); const v = Math.hypot(s.vx, s.vy, s.vz) || 1; s.vx *= s.sp / v; s.vy *= s.sp / v; s.vz *= s.sp / v; }
      if (s.auf && c?.fly) this.lenk(s, c, dt, 6); }
  }
  /** Schaden der Rakete eines Mitspielers kommt oft vor ihrem Bild an: er wartet, bis sie hier einschlaegt, und verfaellt, wenn sie abgefangen wurde */
  halte(o, dmg) { if (dmg < 20) return false; if (o.abw > this.W.time) return true; const s = this.N.find(s => s.from.net === o); if (!s) return false; (s.warte ||= []).push(dmg); return true; }
  lenk(s, z, dt, w) { const h = z.k ? 0 : z.boat ? 1.5 : (z.H || 2) * .45; const X = z.x - s.x, Y = z.y + h - s.y, Z = z.z - s.z, a = z.vx || 0, b = z.fly || z.k || z.net ? z.vy || 0 : 0, c = z.vz || 0, d = Math.hypot(X, Y, Z), k = Math.min(1, dt * w); /* Treffpunkt genau vorausrechnen: wo ist das Ziel, wenn die Rakete dort ankommt? */ let t = d / s.sp, x, y, q; for (let i = 0; i < 3; i++) { x = X + a * t; y = Y + b * t; q = Z + c * t; t = Math.min(6, Math.hypot(x, y, q) / s.sp); } /* Huegel im Weg: erst darueber steigen */ if (d > 90 && s.from === 'player') { const n = 70 / d, g = M.groundH(s.x + x * n, s.z + q * n) + 9; if (g > s.y + y * n) y = (g - s.y) / n; } const l = Math.hypot(x, y, q) || 1; s.vx += (x / l * s.sp - s.vx) * k; s.vy += (y / l * s.sp - s.vy) * k; s.vz += (q / l * s.sp - s.vz) * k; s.yaw = Math.atan2(s.vx, s.vz); return d; }
  knall(x, y, z) { const W = this.W; W.fx.burst(x, y, z, 9, 4, 1.2); W.fx.burst(x, y, z, 6, 2, .6); W.fx.flash(x, y, z, 90, 0xffb469); for (let i = 0; i < 6; i++) W.fx.smoke(x, y, z, 2, .16); W.audio.boom(x, z); }
  /** eigene Jetrakete trifft fremde Rakete: beide zerplatzen in der Luft. Geprueft wird der ganze Weg dieses Bildes, so schnell fliegen sie aneinander vorbei */
  abfang(dt) {
    const W = this.W, A = W.act; if (!this.L.length) return; const weg = new Set();
    for (const s of this.L) { if (weg.has(s) || !A.shots.includes(s)) continue; for (const o of A.shots) { if (weg.has(o) || !this.fremd(o)) continue; const x = o.x - s.x, y = o.y - s.y, z = o.z - s.z; if (Math.abs(x) + Math.abs(z) > 90) continue; const a = o.vx - s.vx, e = o.vy - s.vy, g = o.vz - s.vz, t = Math.max(-dt, Math.min(dt, -(x * a + y * e + z * g) / (a * a + e * e + g * g || 1))); if (Math.hypot(x + a * t, y + e * t, z + g * t) > (s.zi === o ? NAHE * 1.5 : NAHE)) continue; weg.add(s); weg.add(o); this.knall(o.x, o.y, o.z); W.hud.mark?.(1); W.hud.toast('Rakete abgefangen!', 2); if (o.from?.net) { o.from.net.abw = W.time + 2.5; this.N = this.N.filter(q => q !== o); } if (o.from?.net) W.net.note(`ra:${o.from.net.id}:${Math.random().toString(36).slice(2, 8)}`); break; } }
    if (weg.size) { A.shots = A.shots.filter(s => !weg.has(s)); this.L = this.L.filter(s => !weg.has(s)); }
  }
  /** ein Mitspieler hat unsere Rakete abgefangen */
  verloren(o) { const W = this.W, s = this.L.find(s => s.zi && (s.zi === o.car || s.zi.rp === o)); if (!s) return; this.knall(s.x, s.y, s.z); this.L.splice(this.L.indexOf(s), 1); W.act.shots = W.act.shots.filter(q => q !== s); W.hud.toast(`${o.name} hat deine Rakete abgefangen!`, 3); }
  /** liegt das Ziel hinter dem Fluegel? */
  heck(c, z) { return !!z && (z.x - c.x) * Math.sin(c.yaw) + (z.z - c.z) * Math.cos(c.yaw) < 0; }
  /** Mitspieler zu Fuss als Ziel: ein Platzhalter je Spieler, der immer die Lage der Figur zeigt */
  fuss(o) { return o.jz ||= { fuss: 1, rp: o, H: 1.8, get x() { return o.h.x; }, get y() { return o.h.y; }, get z() { return o.h.z; }, get hp() { return o.live && o.h?.show && !o.car && !o.ride && !(o.f & 17) ? 1 : 0; } }; }
  /** Rang eines Ziels, klein ist wichtig: 0 Mitspieler, 1 feindlicher Jet, 2 feindlicher Hubschrauber, 3 Panzer, 4 feindliches Schiff, 5 Einsatzwagen, 6 alles andere (nur wenn man genau darauf zufliegt) */
  rang(q, H) { if (q.rp) return 0; if (!H.has(q) && !q.cop) return 6; return q.fly || q.jet ? q.s?.jet || q.jet ? 1 : 2 : q.s?.panzer || q.kind === 'panzer' ? 3 : q.boat ? 4 : 5; }
  /** eigene Raketen, die schon zu diesem Ziel unterwegs sind */
  unterwegs(q) { let n = 0; for (const s of this.L) if (s.zi === q) n++; return n; }
  /** steht ein Berg zwischen Flugzeug und Ziel? */
  verdeckt(c, q) { for (let i = 1; i < 6; i++) { const t = i / 6; if (M.groundH(c.x + (q.x - c.x) * t, c.z + (q.z - c.z) * t) > c.y + 2 + (q.y + 2 - c.y) * t) return true; } return false; }
  /** Wie klug ist dieses Ziel gerade? Minus ist gut: wer auf mich zielt oder mich eben getroffen hat, zuerst, fast Zerstoerte fertig machen. Sind schon genug Raketen unterwegs, kommt das naechste dran */
  klug(c, q, g, d) {
    let s = 0; if (g === 6) return 0; if (q.rp?.name && c.taet?.[0] === q.rp.name && this.W.time - c.taet[1] < 12) s -= 6; if ((q.fly || g === 0) && d > 1) { const yw = q.yaw ?? 0, m = (Math.sin(yw) * (c.x - q.x) + Math.cos(yw) * (c.z - q.z)) / d; if (m > .93 && d < 500) s -= 2.5; } if (q.hp > 0 && q.hp < 40 && !q.fuss) s -= 1.5; const n = this.unterwegs(q); if (n >= (q.rp && !q.fuss ? 2 : 1)) s += 30 + n * 4; return this.verdeckt(c, q) ? s + 8 : s;
  }
  /** Das wichtigste Ziel ringsum: Mitspieler immer zuerst, dann was am gefaehrlichsten ist, bei gleichem Rang das naechste an der Flugrichtung. zur: nur was hinter einem ist */
  suche(c, zur) {
    const W = this.W, H = this.H = new Set(W.seeschlacht.gegner()), f = this.r.set(Math.sin(c.yaw) * Math.cos(c.pitch), -Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)); for (const u of [...W.act.cops, ...W.act.rest, ...W.act.helis.L, ...W.act.jaeger?.L || []]) if (u.c) H.add(u.c); let z = null, b = 1e9;
    const pr = q => {
      const x = q.x - c.x, y = q.y - c.y, k = q.z - c.z, d = Math.hypot(x, y, k); if (d > WEIT || d < 15) return; const g = this.rang(q, H), w = Math.acos(Math.max(-1, Math.min(1, (x * f.x + y * f.y + k * f.z) / d))), h = Math.PI - w; if (zur ? h > 1.3 : false) return;
      /* Mitspieler rundherum, Verfolger vorne und im Nacken, alles andere nur vor der Nase */ if (g === 6 ? zur || w > .42 || d < 25 : g > 0 && w > 1 && h > .9) return;
      const s = g * 10 + (zur ? h : Math.min(w, h + .8)) + d / 400 + this.klug(c, q, g, d) + (q.mode === 'parked' ? .4 : 0) - (q === this.z ? .5 : 0); if (s < b) { b = s; z = q; }
    };
    for (const q of W.cars.list) { if (q === c || q.hp <= 0 || q.gone || q.sunk || q.own || q.heer || q.auto || q.schiff === c.schiff && c.schiff || q.tief > 1.5 || q.rp && W.bomber.heimlich(q.rp)) continue; pr(q); }
    if (!W.mis.cur) for (const o of W.net.others) if (o.h && this.fuss(o).hp) pr(this.fuss(o));
    return z;
  }
  /** fremde Rakete kurz vor dem Einschlag, sonst das wichtigste Ziel; schaut man nach hinten, zaehlt nur, was hinten ist */
  ziel(c) { return this.anflug(c) || this.suche(c, this.blick()); }
  /** schaut die Kamera gerade nach hinten? Dann fliegen die Raketen auch nach hinten */
  blick() { const c = this.W.player.car, e = this.W.cam.matrixWorld.elements; return !!c && !this.W.cam3.cine && -(e[8] * Math.sin(c.yaw) + e[10] * Math.cos(c.yaw)) < -.35; }
  los() {
    const W = this.W, P = W.player, c = P.car; if (!c || c.hp <= 0 || !this.kann(c) || this.cd > 0) return; if (P.ride) return W.hud.toast('Die Raketen feuert der Pilot ab.', 2); if (!c.fly) return W.hud.toast('Raketen gehen erst in der Luft.', 2); if (c.jr < 1) return W.hud.toast('Die Raketen werden nachgeladen.', 2);
    c.jr--; c.jl = 0; this.cd = c.km ? .2 : .35; this.s = -(this.s || 1); const zur = this.blick() || this.heck(c, this.z), r = zur ? -1 : 1, v = Math.max(230, (c.fv || c.v || 0) + 110), k = Math.cos(c.pitch) * r, a = this.s * 2.6, s = { x: c.x + Math.cos(c.yaw) * a, y: c.y + 1.1, z: c.z - Math.sin(c.yaw) * a, vx: Math.sin(c.yaw) * k * v, vy: -Math.sin(c.pitch) * v * r, vz: Math.cos(c.yaw) * k * v, t: 6, k: 'geschoss', yaw: c.yaw + (zur ? Math.PI : 0), dr: 0, from: 'player', w: RAKETE, zi: this.z, sp: v }, z = this.z;
    W.act.shots.push(s); this.L.push(s); if (!z?.k) /* Abwehrraketen melden sich erst beim Treffer, sonst bekommt der Schuetze falschen Alarm */ W.net.shoot(z ? [s.x, s.y, s.z, z.x, z.y + 1, z.z, 10] : [s.x, s.y, s.z, s.x + s.vx, s.y + s.vy, s.z + s.vz, 10]); W.audio.rakete(c.x, c.z); W.fx.flash(s.x, s.y, s.z, 60, 0xffc27a); W.shake(.08);
  }
  update(dt) {
    const W = this.W, P = W.player, c = P.car, da = this.kann(c) && c.hp > 0, an = da && c.fly && !P.ride; this.cd -= dt;
    this.netz(dt, c); this.abfang(dt); for (let i = this.L.length - 1; i >= 0; i--) { const s = this.L[i], z = s.zi; if (!W.act.shots.includes(s)) { this.L.splice(i, 1); continue; } if (z && (z.hp <= 0 || z.gone || z.k && !W.act.shots.includes(z)) && da) { /* Ziel schon weg: die Rakete sucht sich selbst das naechste */ const n = this.suche(c, false); s.zi = n && this.rang(n, this.H) < 6 ? n : null; continue; } if (!z) continue; if (this.lenk(s, z, dt, z.k ? 9 : 6) < (z.fly ? 6 : 3) && !z.k) s.t = 0; }
    if (da) { /* der verwandelte Komet hat 16 und laedt jede halbe Sekunde eine nach */ const voll = c.km ? 16 : SATZ; c.jr ??= voll; if (c.jr < voll && (c.jl = (c.jl || 0) + dt) > (c.km ? .5 : NACH)) { c.jl = 0; c.jr++; } }
    if (an && !this.tipp) { this.tipp = 1; W.hud.toast(W.touch() ? 'Lenkraketen: Nimm ein Ziel ins rote Viereck und tipp auf „Rakete“. Schau nach hinten, dann fliegen sie auch nach hinten.' : 'Lenkraketen: Nimm ein Ziel ins rote Viereck und drück X. Schau nach hinten, dann fliegen sie auch nach hinten.', 5); }
    const kn = an && W.touch() ? c.jr : -1; if (kn !== this.kn) { this.kn = kn; this.q.classList.toggle('hide', kn < 0); this.q.lastChild.textContent = kn > 6 ? `● ${kn}` : kn > 0 ? '●'.repeat(kn) : 'lädt'; }
    if (!an) this.z = null; else if ((this.t -= dt) <= 0) { this.t = .15; this.z = this.ziel(c); if (this.z?.k && !this.tippr) { this.tippr = 1; W.hud.toast('Neu: Deine Raketen können andere Raketen abfangen. Feuer, wenn das Viereck auf der Rakete liegt!', 4); } } else if (this.z?.k && !W.act.shots.includes(this.z)) this.z = this.ziel(c);
    let o = false; const z = this.z; if (z && !W.cam3.cine && !W.title) { W.cam.updateMatrixWorld(); const v = this.v.set(z.x, z.y + (z.H || 2) * .5, z.z).project(W.cam); o = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; if (!o && (z.k || z.rp || this.heck(c, z))) { /* Rakete oder Verfolger von hinten oder der Seite: Viereck am Bildrand */ o = true; v.set(v.z < 1 ? Math.max(-.85, Math.min(.85, v.x)) : 0, v.z < 1 ? Math.max(-.6, Math.min(.7, v.y)) : -.6, 0); } if (o) { this.n.style.transform = `translate(${((v.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - v.y) * innerHeight / 2).toFixed(1)}px)${z.k ? ' scale(.8)' : ''}`; const m = Math.round(dist2(z.x, z.z, c.x, c.z) / 10) * 10, tx = (z.k ? 'Rakete ' : (z.rp ? (z.rp.name || 'Spieler') + ' ' : '') + (this.heck(c, z) ? 'hinten ' : '')) + m + ' m'; if (tx !== this.m) { this.m = tx; this.n.textContent = tx; } } } if (o !== this.o) { this.o = o; this.n.style.display = o ? 'block' : 'none'; }
  }
}
