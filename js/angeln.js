// Angeln: ueberall, wo man still am Wasser steht. Auswerfen, auf den Biss warten, einholen, ohne dass die Schnur reisst.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { bake, loft, box, tube } from './plane.js';
import { hoehe } from './wellen.js';
import { clamp, damp, dist2, wrap } from './util.js';
const F = (c, r, m = 0, t = 0) => [c >> 16, c >> 8 & 255, c & 255, r, m, 0, t], R = Math.random;
/** Art: Name, Gewicht von bis in kg, Euro je kg, Haeufigkeit, Kampfkraft, Farbe, nur an tiefen Stellen */
export const FISCHE = [
  ['sardine', 'Sardine', .1, .3, 40, 30, .5, [.42, .5, .56]], ['brasse', 'Goldbrasse', .5, 2.4, 14, 24, .8, [.6, .5, .26]], ['makrele', 'Makrele', .4, 1.6, 16, 22, .9, [.1, .3, .36]],
  ['rot', 'Rotbarbe', .3, 1.1, 30, 16, .8, [.72, .16, .09]], ['wolf', 'Wolfsbarsch', 1, 6, 15, 12, 1.1, [.3, .35, .36]], ['zacken', 'Zackenbarsch', 4, 22, 7, 6, 1.35, [.2, .12, .06], 1],
  ['bonito', 'Bonito', 2, 7, 13, 7, 1.3, [.06, .13, .3], 1], ['thun', 'Blauflossen-Thun', 18, 70, 6, 2.4, 1.7, [.02, .06, .2], 1], ['mond', 'Laternenfisch', .2, .6, 260, 4, .9, [.05, .5, .62], 2], ['gold', 'Goldene Safranbrasse', 1.5, 4, 170, .9, 1.4, [.95, .5, .03]]];
const MUELL = ['einen alten Stiefel', 'einen Regenschirm ohne Schirm', 'ein Nummernschild', 'ein nasses Kochbuch'];
/** gute Plaetze: tiefes Wasser, groessere Fische; stehen auch auf der Karte */
export const PLAETZE = [{ x: -98.5, z: 536, n: 'Jachthafen' }, { x: 28, z: 556, n: 'Fährpier' }];
function modelle() {
  const haut = F(0xffffff, 60, 50, 1), hell = F(0xdfe3e2, 80, 30), auge = F(0x0a0a0a, 20), kork = F(0xb98a58, 190), stab = F(0x1c2024, 70, 40), ring = F(0xb9bfc4, 60, 220);
  A.geo.fisch = bake([[loft([[0, 0, .5, .008, .012], [0, 0, .44, .035, .06], [0, .005, .3, .062, .115], [0, .008, .1, .072, .14], [0, .005, -.12, .056, .11], [0, 0, -.32, .025, .05], [0, 0, -.42, .012, .032]], 14), haut], [loft([[0, -.05, .36, .03, .04], [0, -.058, .1, .052, .088], [0, -.045, -.2, .03, .06]], 10), hell], [box(0, .085, -.49, .004, .1, .035, -.75), haut], [box(0, -.085, -.49, .004, .1, .035, .75), haut], [box(0, .155, .04, .004, .045, .13, .15), haut], [box(0, -.13, -.16, .004, .04, .05, -.4), haut], [box(.075, -.03, .2, .003, .03, .06, .5, .7), haut], [box(-.075, -.03, .2, .003, .03, .06, .5, -.7), haut], [new THREE.SphereGeometry(.014, 8, 6).translate(.047, .03, .37), auge], [new THREE.SphereGeometry(.014, 8, 6).translate(-.047, .03, .37), auge]]);
  const rute = [[new THREE.CylinderGeometry(.016, .018, .42, 10).rotateX(Math.PI / 2).translate(0, 0, -.02), kork], [new THREE.CylinderGeometry(.034, .034, .05, 14).rotateZ(Math.PI / 2).translate(0, -.055, .22), ring], [box(0, -.03, .22, .008, .03, .012), stab], [tube([.03, -.055, .22], [.075, -.055, .25], .005), stab], [new THREE.SphereGeometry(.012, 8, 6).translate(.08, -.055, .25), stab]]; for (let i = 0; i < 6; i++) { const a = .19 + i * .37, y = i => (i / 6) ** 2 * .1; rute.push([tube([0, y(i), a], [0, y(i + 1), a + .37], .0095 - i * .0013), stab], [new THREE.TorusGeometry(.017 - i * .0015, .0022, 5, 12).translate(0, y(i + 1) - .017, a + .36), ring]); } A.geo.angel = bake(rute);
  A.geo.pose = bake([[new THREE.SphereGeometry(.06, 12, 8), F(0xd8301c, 70)], [new THREE.SphereGeometry(.0605, 12, 5, 0, 7, 0, 1.25), F(0xf2efe6, 70)], [tube([0, .05, 0], [0, .17, 0], .007), F(0xffb52a, 80)]]); A.geo.schnur = bake([[new THREE.CylinderGeometry(1, 1, 1, 4).rotateX(Math.PI / 2).translate(0, 0, .5), F(0xe9eef0, 90)]]);
}
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
export class Angeln {
  constructor(W) { this.W = W; this.a = null; this.st = 0; modelle(); const d = document.createElement('div'); d.id = 'angel'; d.className = 'hide'; d.innerHTML = '<p></p><i><b></b></i><p></p><i><b></b></i>'; document.querySelector('#hud, body').append(d); this.d = d; }
  /** Wasser vor der Figur? Richtung suchen, die der Blickrichtung am naechsten liegt */
  wasser(P) { const c = this.W.camYaw; for (const o of [0, .4, -.4, .8, -.8]) { const a = c + o; let ok = 1; for (const d of [4.5, 7, 9]) { const x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; if (M.groundH(x, z, P.y + 1) > (d < 5 ? -.2 : -.5)) { ok = 0; break; } } if (ok && M.ray(P.x, P.y + 1.5, P.z, Math.sin(a), 0, Math.cos(a), 7) > 6.9) return a; } return null; }
  /** Vorschlag fuer die Benutzen-Taste */
  nahe(P) {
    const W = this.W, a = this.a; if (a) return { t: a.ph === 'biss' ? 'Anhieb! Jetzt!' : a.ph === 'drill' ? (a.zug ? 'Warten, er zieht!' : 'Einholen') : a.ph === 'da' ? 'Noch einmal auswerfen' : 'Einpacken', f: () => this.taste() };
    if (this.st < .7 || W.mis.cur || W.act.level || W.job || P.y > 7 || P.nearCar()) return null; if (this.pr > W.time && this.px === P.x && this.pz === P.z) { } else { this.pr = W.time + .5; this.px = P.x; this.pz = P.z; this.ri = this.wasser(P); } return this.ri === null ? null : { t: 'Angeln', f: () => this.los(this.ri) };
  }
  los(ri) {
    const W = this.W, P = W.player; if (P.weapon) P.weapon = 0; const w = 6.6 + R() * 2.2, tief = PLAETZE.some(p => dist2(p.x, p.z, P.x, P.z) < 16) || M.terrainH(P.x + Math.sin(ri) * 9, P.z + Math.cos(ri) * 9) < -4;
    this.a = { ph: 'wurf', t: 0, ri, x: P.x, z: P.z, y: P.y, d: w, w, tief, sp: 0, bieg: 0, px: P.x, py: P.y + 2, pz: P.z }; P.yaw = ri; W.audio.swing(); if (!W.records.fisch) W.hud.toast('Warte, bis die Pose untertaucht. Dann zieh an.', 5);
  }
  taste() {
    const W = this.W, a = this.a; if (a.ph === 'biss') { a.ph = 'drill'; a.t = 0; a.sp = .3; a.zug = 0; a.zt = 1.2 + R(); a.f = this.fang(a.tief); W.audio.splash(); if (!W.records.fisch) W.hud.toast('Tippe zum Einholen. Zieht der Fisch, lass ihn, sonst reißt die Schnur.', 6); }
    else if (a.ph === 'drill') { a.sp += a.zug ? .34 * a.f.k : .15; a.d -= a.zug ? .12 : .62 / Math.sqrt(a.f.k); a.kur = .25; W.audio.click(); }
    else if (a.ph === 'da') this.los(a.ri); else this.ende();
  }
  fang(tief) { const n = this.W.night > .5; const L = FISCHE.filter(f => f[8] === 1 ? tief : f[8] === 2 ? n : 1); let s = 0; for (const f of L) s += f[5]; let v = R() * (s + 9); for (const f of L) if ((v -= f[5]) < 0) { const g = f[2] + (f[3] - f[2]) * R() ** 1.8; return { id: f[0], n: f[1], kg: Math.round(g * 10) / 10 || .1, e: Math.max(3, Math.round(g * f[4])), k: f[6], c: f[7], s: clamp(.32 * Math.cbrt(g / .35), .24, 1.5) }; } return { n: MUELL[R() * MUELL.length | 0], k: .4, e: 0 }; }
  ende() { this.a = null; this.d.classList.add('hide'); this.W.items = this.W.items.filter(i => !i.angel); }
  /** Fisch ist da: verkaufen, Bestmarke merken */
  gelandet(a) {
    const W = this.W, f = a.f, r = W.records.fisch ||= {}; a.ph = 'da'; a.t = 0; W.audio.splash(); if (!f.id) { W.hud.toast(`Du ziehst ${f.n} aus dem Wasser.`, 4); W.earn(2); return; } W.tages?.tat('fisch');
    const neu = !r[f.id], best = !neu && f.kg > r[f.id], z = f.kg.toLocaleString('de-DE'); if (neu || best) r[f.id] = f.kg; W.cash += f.e; W.earn(neu ? 25 : 6); W.audio.good(); const n = FISCHE.filter(q => r[q[0]]).length; W.hud.toast(`${f.n}, ${z} kg, für ${f.e} € verkauft. ${neu ? `Neue Art: ${n} von ${FISCHE.length}!` : best ? 'Dein schwerster!' : ''}`, 6);
    if (neu && n === FISCHE.length && !r.alle) { r.alle = 1; W.cash += 3000; W.later(3, () => W.hud.toast('Alle zehn Fischarten gefangen! Die Fischer von Port Safran schenken dir 3.000 €.', 7)); } W.save(0);
  }
  update(dt) {
    const W = this.W, P = W.player; this.st = P.state === 'foot' && !P.car && Math.hypot(P.vx, P.vz) < .25 ? this.st + dt : 0; const a = this.a; if (!a) return;
    if (P.state !== 'foot' || P.car || P.dead || W.mis.cur || W.act.level || P.weapon || W.raum.an || W.title || dist2(P.x, P.z, a.x, a.z) > 1.1) return this.ende();
    a.t += dt; P.yaw += wrap(a.ri - P.yaw) * Math.min(1, dt * 8); const h = P.h; h.yaw = P.yaw; const s = Math.sin(a.ri), c = Math.cos(a.ri); let zx = P.x + s * a.d, zz = P.z + c * a.d; const wy = hoehe(zx, zz); let y = wy + .01, bieg = .02;
    if (a.ph === 'wurf') { const k = Math.min(1, a.t / .85); zx = P.x + s * (1.5 + (a.d - 1.5) * k); zz = P.z + c * (1.5 + (a.d - 1.5) * k); y = (P.y + 2.2) * (1 - k) + wy * k + Math.sin(k * Math.PI) * 1.7; if (k === 1) { a.ph = 'warten'; a.t = 0; a.wt = 3 + R() * 6; W.fx.spur.ring(zx, zz, .5, 1.2, .5); W.audio.tick(zx, zz); } }
    else if (a.ph === 'warten') { y += Math.sin(a.t * 2.1) * .01; if (a.wt - a.t < 1.6 && a.wt - a.t > .5 && Math.sin(a.t * 19) > .7) { y -= .05; if (!a.zup) { a.zup = 1; W.fx.spur.ring(zx, zz, .3, .8, .35); } } if (a.t > a.wt) { a.ph = 'biss'; a.t = 0; a.zup = 0; W.fx.splash(zx, zz, 5, .5); W.audio.beep?.(0); } }
    else if (a.ph === 'biss') { y -= .16 + Math.sin(a.t * 30) * .03; bieg = .12; if (a.t > 1.25) { a.ph = 'warten'; a.t = 0; a.wt = 3 + R() * 5; W.hud.toast('Zu langsam, der Köder ist weg.', 2); } }
    else if (a.ph === 'drill') {
      const f = a.f; a.zt -= dt; if (a.zt < 0) { a.zug = a.zug ? 0 : 1; a.zt = a.zug ? .7 + R() * .9 * f.k : 1.1 + R() * 1.6 / f.k; if (a.zug) W.fx.splash(zx, zz, 8, .7); } a.kur = Math.max(0, (a.kur || 0) - dt); a.sp = Math.max(0, a.sp + (a.zug ? .06 * f.k : -.34) * dt); a.d += (a.zug ? .75 * f.k : .1) * dt; a.sw = damp(a.sw || 0, a.zug ? Math.sin(a.t * 2.6) * 1.1 : 0, 3, dt); zx += c * a.sw; zz -= s * a.sw; y -= .1; bieg = .1 + a.sp * .32; if (R() < dt * (a.zug ? 5 : 1.4)) W.fx.spur.ring(zx, zz, .4, 1, .4);
      if (a.sp >= 1) { W.audio.clang?.(); W.hud.toast(f.id && f.kg > 5 ? `Schnur gerissen! Das war etwas Großes.` : 'Schnur gerissen!', 3); a.f = null; a.ph = 'warten'; a.d = a.w; a.t = 0; a.wt = 4 + R() * 5; } else if (a.d > a.w + 5) { W.hud.toast('Entwischt!', 2); a.f = null; a.ph = 'warten'; a.d = a.w; a.t = 0; a.wt = 4 + R() * 5; } else if (a.d < 1.9) this.gelandet(a);
    }
    a.bieg = damp(a.bieg, bieg, 9, dt); this.bild(a, zx, y, zz, dt); const dr = this.a && a.ph === 'drill'; this.d.classList.toggle('hide', !dr); if (dr) { const [p1, i1, p2, i2] = this.d.children; p1.textContent = a.zug ? 'Spannung: er zieht!' : 'Spannung'; p2.textContent = 'Entfernung'; i1.firstChild.style.width = clamp(a.sp) * 100 + '%'; i1.firstChild.style.background = a.sp > .72 ? '#ff4b35' : a.sp > .45 ? '#ffb52a' : '#4ac26b'; i2.firstChild.style.width = clamp((a.d - 1.9) / (a.w + 3)) * 100 + '%'; this.d.classList.toggle('zug', !!a.zug); }
  }
  /** Rute, Schnur, Pose und Fisch als Dinge in die Welt legen */
  bild(a, px, py, pz) {
    const W = this.W, P = W.player, h = P.h, I = W.items = W.items.filter(i => !i.angel), add = (k, m, c = [1, 1, 1]) => I.push({ k, m: m.clone(), c, x: P.x, y: P.y, z: P.z, angel: 1, fest: 0 }), s = Math.sin(a.ri), c = Math.cos(a.ri), H = h.hand?.elements;
    h.aim = 1; h.lg = 1; h.aimP = .12 + a.bieg * .5; const gx = H ? H[12] : P.x + s * .35, gy = H ? H[13] : P.y + 1.15, gz = H ? H[14] : P.z + c * .35, neig = a.ph === 'wurf' ? .35 + Math.max(0, .5 - a.t) * 2.6 : a.ph === 'da' ? .8 : .62 + (a.kur || 0) * .8 - a.bieg * .5;
    q.setFromEuler(e.set(-neig, a.ri, 0, 'YXZ')); add('angel', m4.compose(a3.set(gx, gy, gz), q, b3.set(1, 1, 1))); const L = 2.4, tx = gx + s * Math.cos(neig) * L, ty = gy + Math.sin(neig) * L + .09, tz = gz + c * Math.cos(neig) * L;
    if (a.ph === 'da') { px = tx; pz = tz; py = ty - 1.05; if (a.f?.id) { const w = Math.sin(a.t * 9) * Math.exp(-a.t * .5) * .35; q.setFromEuler(e.set(-Math.PI / 2, a.ri + 1.57 + w, 0, 'YXZ')); add('fisch', m4.compose(a3.set(px, py - a.f.s * .5, pz), q, b3.set(a.f.s, a.f.s, a.f.s)), a.f.c.map(v => v * .55)); } }
    else add('pose', m4.compose(a3.set(px, py, pz), q.setFromEuler(e.set(Math.sin(a.t * 1.7) * .15, 0, Math.cos(a.t * 1.3) * .15)), b3.set(1, 1, 1)));
    const N = 7, lose = a.ph === 'da' ? 0 : a.ph === 'drill' ? .06 : .55; let ox = tx, oy = ty, oz = tz; for (let i = 1; i <= N; i++) { const k = i / N, x = tx + (px - tx) * k, z = tz + (pz - tz) * k, y = Math.max(ty + (py + .04 - ty) * k - Math.sin(k * Math.PI) * lose, i === N ? -9 : py - .02), l = Math.hypot(x - ox, y - oy, z - oz) || .001; q.setFromUnitVectors(Z, a3.set((x - ox) / l, (y - oy) / l, (z - oz) / l)); add('schnur', m4.compose(a3.set(ox, oy, oz), q, b3.set(.0035, .0035, l))); ox = x; oy = y; oz = z; }
  }
}
