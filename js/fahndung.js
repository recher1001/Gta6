import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import * as M from './world_map.js';
import { ARMS } from './arms.js';
import { Car, SPEC } from './vehicles.js';
import { Human } from './humans.js';
import { clamp, dist2, wrap } from './util.js';
// Fahndung ab drei Sternen: welche Einheiten kommen, wie sie aussehen und wie die Hubschrauber fliegen
const R = Math.random, da = (k, ersatz) => SPEC[k] && A.geo[k] ? k : ersatz;
/** Trupps: Wagen, Lack, Waffen (Nummern aus ARMS), Lebenspunkte, Schussweite, Kleidung und Ausruestung (Bits wie Human.acc) */
export const TRUPP = {
  polizei: { kind: () => 'police', wa: [2, 4], hp: 110, weit: 28, siren: 1 },
  sek: { kind: () => da('panzerwagen', 'suv'), lack: [.012, .014, .018], wa: [6, 4, 6], men: 3, hp: 280, weit: 42, siren: 1, stoff: [0x14171b, 0x17191d], acc: () => A.geo.helm_s ? 64 | 128 : 8 },
  militaer: { kind: () => da('mlaster', 'pickup'), lack: [.075, .088, .04], wa: [6, 8, 6, 6], men: 4, hp: 340, weit: 52, siren: 0, stoff: [0x4c5236, 0x474b33], acc: () => A.geo.helm ? 32 | 128 : 1 | 4 },
  panzer: { kind: () => da('panzer', 'panzerwagen'), lack: [.075, .088, .04], wa: [6], hp: 200, weit: 46, siren: 0, panzer: 1 }
};
/** gewuenschte Wagen und Hubschrauber je Stern */
export const WUNSCH = [{}, { polizei: 1 }, { polizei: 2 }, { polizei: 3 }, { polizei: 1, sek: 3 }, { polizei: 1, sek: 1, militaer: 3, panzer: 2 }, { polizei: 1, sek: 4, militaer: 6, panzer: 3 }], HELIS = [0, 0, 0, 1, 1, 3, 4];
export const RUF = { 3: 'Drei Sterne! Ein Hubschrauber sucht nach dir.', 4: 'Vier Sterne! Die Spezialeinheit rückt aus.', 5: 'Fünf Sterne! Das Militär greift ein.', 6: 'Sechs Sterne! Armee, Kampfjets und Drohnen: Sie stürzen sich auf dich.' };
/** so viele duerfen gleichzeitig schiessen, sonst ist man sofort hinueber */
export const FEUER = [0, 0, 1, 2, 4, 6, 20];
/** zieht einen Mann seines Trupps an */
export function kleiden(n, t) { if (!t.stoff) return; const h = n.h; h.farbe = [t.stoff[0] + 1, t.stoff[1] + 1]; h.acc = t.acc(); h.kalt = 0; h.wolle = [[.012, .013, .016], [.012, .013, .016]]; }
/** hoechster Punkt unter und vor dem Hubschrauber */
const nb = []; function hoch(x, z) { let y = Math.max(0, M.groundH(x, z)); nb.length = 0; for (const b of M.near(x, z, 5, nb)) if (b.y1 > y && b.y1 < 400 && x > b.x0 - 5 && x < b.x1 + 5 && z > b.z0 - 5 && z < b.z1 + 5) y = b.y1; return y; }
/** jagt gerade die Inselwehr (inselwehr.js)? Dann dunkelrot */ const H_ = W => W.act?.hetze?.insel, LACK = [.078, .004, .007], STOFF = [0x641218, 0x43090e];
export class Helis {
  constructor(W) {
    this.W = W; this.L = []; this.t = 0; this.licht = null; const g = new THREE.CylinderGeometry(.09, 1, 1, 28, 1, true).translate(0, -.5, 0).rotateX(-Math.PI / 2);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } }, vertexShader: 'varying float k; varying vec3 n, v; void main() { k = position.z; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * vec3(normal.xy, 0.); v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float uA; varying float k; varying vec3 n, v; void main() { float f = pow(abs(dot(normalize(n), normalize(v))), 1.6), a = (1. - k) * (1. - k) * .75 + .1 * (1. - k); gl_FragColor = vec4(vec3(.82, .9, 1.) * f * a * uA, 1.); }' });
    this.k = [0, 1].map(() => { const o = new THREE.Mesh(g, this.m); o.visible = false; o.frustumCulled = false; W.e.scene.add(o); return o; });
  }
  neu(armee) {
    const W = this.W, P = W.player, a = W.camYaw + Math.PI + (R() - .5) * 1.6, x = clamp(P.x + Math.sin(a) * 150, -1600, 1600), z = clamp(P.z + Math.cos(a) * 150, -1600, 1600), c = W.cars.add(new Car('heli', x, z, wrap(a + Math.PI), H_(W) ? [...LACK] : armee ? [.06, .072, .035] : [.03, .06, .13], Math.max(hoch(x, z) + 26, P.y + 40)));
    const u = { c, heli: 1, armee, cd: 3, bu: 0, s: this.L[0] ? -this.L[0].s : R() < .5 ? 1 : -1, r: 25 + this.L.length * 12, men: [] }; c.mode = 'ai'; c.fly = true; c.rot = 1; c.lights = c.keep = 1; c.siren = armee ? 0 : 1; c.cop = u; c.vx = Math.sin(c.yaw) * 20; c.vz = Math.cos(c.yaw) * 20;
    u.leute = [0, 1].map(i => { const h = W.humans.add(new Human(armee ? 'm' + (2 + i) : 'watch', x, c.y, z, c.yaw, armee ? { av: 'm' + (2 + i) } : null)); if (armee) kleiden({ h }, H_(W) ? { ...TRUPP.militaer, stoff: STOFF } : TRUPP.militaer); return h; }); this.L.push(u); return u;
  }
  weg(u) { const c = u.c; for (const h of u.leute) this.W.humans.remove(h); u.leute = []; c.cop = null; this.L.splice(this.L.indexOf(u), 1); }
  alle() { for (const u of [...this.L]) { this.weg(u); if (!u.c.gone) this.W.cars.remove(u.c); } }
  /** ein Schritt; gibt zurueck, ob einer die Figur sieht */
  update(dt, level) {
    const W = this.W, P = W.player, H = W.act, n = P.dead ? 0 : H.jagd && level ? H.jagd.h : HELIS[level] || 0; let sieht = false; this.licht = null; this.t -= dt;
    if (this.L.filter(u => !u.fort).length < n && this.t <= 0 && !W.raum?.an) { this.t = H.jagd ? 3 : 5; this.neu(level >= 5 && (H_(W) || this.L.some(u => !u.armee))); }
    for (const u of [...this.L]) {
      const c = u.c; if (c.gone) { this.weg(u); continue; } const d = dist2(c.x, c.z, P.x, P.z); if (c.hp <= 0) { c.siren = 0; c.keep = 0; c.lights = 0; if (c.boom || c.sunk) { this.weg(u); c.mode = 'loose'; c.lt = 0; this.t = 16; } else this.sitz(u); continue; }
      u.fort = !level || n === 0; if (u.fort && d > 240 || d > 620) { this.weg(u); W.cars.remove(c); continue; }
      const T = u.fort ? { x: c.x + (c.x - P.x) * 9, z: c.z + (c.z - P.z) * 9, y: P.y + 40 } : H.lost > 1.5 && H.seenAt ? { ...H.seenAt, y: P.y } : P, dt_ = dist2(T.x, T.z, c.x, c.z), a = Math.atan2(T.x - c.x, T.z - c.z), nah = dt_ < u.r + 16 && !u.fort, soll = a + (nah ? u.s * (1.57 + clamp((u.r - dt_) / 13, -1, 1) * .95) : 0), q = wrap(soll - c.yaw), v = c.fv || 0;
      let g = hoch(c.x, c.z); for (const k of [.7, 1.5]) g = Math.max(g, hoch(c.x + c.vx * k, c.z + c.vz * k)); const yS = Math.max(g + 13, T.y + (nah ? 19 : 26) + (u.r > 30 ? 8 : 0));
      c.thr = clamp((yS - c.y) / 5, -1, 1); c.steer = clamp(q * 1.7, -1, 1); c.el = c.y < g + 5 && g > 6 ? -.4 : (nah ? .26 : clamp((dt_ - 26) / 55, .3, 1)) * Math.max(.12, Math.cos(q)); this.sitz(u); if (u.fort) continue;
      const los = !W.raum?.an && d < 95 && !H.dach && H.los({ x: c.x, y: c.y - 1.2, z: c.z }, { x: P.x, y: P.y + 1.1, z: P.z }); if (los) sieht = true; if (los && d < 70 && (!this.licht || d < this.licht.d)) this.licht = { u, d };
      /* der Schuetze feuert kurze Salven aus der Tuer */ u.cd -= dt; if (u.bu > 0) { if (u.cd <= 0) { u.bu--; u.cd = .1; const s = 2.6 + v * .03, yaw = Math.atan2(P.x - c.x, P.z - c.z); H.shoot({ x: c.x, y: c.y - .55, z: c.z, yaw }, P.x + (R() - .5) * s, P.y + 1 + (R() - .5) * .8, P.z + (R() - .5) * s, { car: c, cop: 1 }, ARMS[4]); if (!u.bu) { u.cd = 1.5 + R(); H.feuer--; } } } else if (los && d < 58 && u.cd <= 0 && H.feuer < FEUER[level] && !P.dead && W.time > H.free) { u.bu = level > 3 ? 8 : 5; H.feuer++; }
    }
    return sieht;
  }
  sitz(u) { u.leute.forEach((h, i) => { h.aim = 0; h.speed = 0; this.W.cars.seatAt(u.c, h, u.c.g.seat[0] * (i ? -1 : 1), 0); h.anim = i ? 'pass' : 'drive'; }); }
  /** Suchscheinwerfer: heller Kegel und echtes Licht auf der Figur. Gibt true zurueck, wenn der Strahler benutzt wurde */
  strahl(spot, nacht) {
    const W = this.W, P = W.player, an = nacht > .25 && !W.raum?.an && !W.mis.cine; let n = 0; this.m.uniforms.uA.value = clamp((nacht - .25) * 1.8) * .62;
    if (an) for (const u of this.L) { const c = u.c; if (n > 1 || c.hp <= 0 || u.fort) continue; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), x = c.x + s * 1.9, y = c.y + .75, z = c.z + q * 1.9, T = this.W.act.lost > 1.5 && W.act.seenAt || P, w = W.act.lost > 1.5 ? 7 : .8, tx = T.x + Math.sin(W.time * .7 + n) * w, tz = T.z + Math.cos(W.time * .53 + n * 2) * w, ty = Math.max(0, M.groundH(tx, tz, P.y + 1)), l = Math.hypot(tx - x, ty - y, tz - z), o = this.k[n++]; o.visible = l < 130; o.position.set(x, y, z); o.lookAt(tx, ty, tz); o.scale.set(l * .125, l * .125, l); u.ziel = [x, y, z, tx, ty, tz, l]; }
    for (let i = n; i < 2; i++) this.k[i].visible = false; spot.penumbra = 1; const L = this.licht?.u; if (!an || !L?.ziel) return false; const z = L.ziel; spot.position.set(z[0], z[1], z[2]); spot.target.position.set(z[3], z[4], z[5]); spot.angle = .13; spot.color.setHex(0xdfeaff); spot.penumbra = .35; spot.intensity = 200 + 1500 * clamp((nacht - .25) * 1.6); return true;
  }
}

