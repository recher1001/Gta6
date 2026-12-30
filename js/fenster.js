// Echte Fenster: Wer drinnen steht, sieht durch die Scheiben die wirkliche Insel. Dazu wird die Aussenwelt von der Stelle des Hauses aus in ein eigenes Bild gezeichnet;
// die Scheibe (raum.js, Schicht 17) blickt in dieses Bild, bricht es leicht und spiegelt den Raum. Kein festes Foto: Tageszeit, Wetter und Autos sind die von draussen.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { G, NAH } from './materials.js';
import { SICHT } from './sicht.js';
import { props } from './city.js';
import { wandNaehe } from './city.js';
import { dist2 } from './util.js'; import { DECK } from './raum.js';
const Y = 600, HEIM = /^(villa|inselvilla|meervilla|palazzo|doradod?|palastd?|modernd?|prunkd?|china[234]?|resi[a-z]+|kraterd?|schloss|neuschwansteind?|chalet\d|haus_[a-d])$/;
const ART = { low: [.5, 3, 0], mid: [.7, 2, 4], high: [.85, 2, 4] };      // Bildgroesse, jedes wievielte Bild, Kantenglaettung
export class Fenster {
  constructor(W, u) { this.W = W; this.u = u; this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.vp = u.uFvp.value; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.b = new THREE.Box3(); }
  /** Haus am Tuerpunkt s: wo liegt der Raum in der wirklichen Welt? */
  an(s, j, art, x, z, tafeln) {
    this.aus(); if (!tafeln.length) return; const bo = s.boot; const g = M.groundH(s.x, s.z), nb = [], hoch = (ax, az) => { let h = 0; for (const e of [1.5, 3, 5, 7, 9]) { const X = s.x + ax * e, Z = s.z + az * e; M.near(X, Z, .3, nb); for (const b of nb) if (!b.off && X > b.x0 && X < b.x1 && Z > b.z0 && Z < b.z1 && b.y0 < g + 1.5) h = Math.max(h, b.y1 - g); } return h; };
    const d = s.d === -1 ? -1 : 1, soll = s.q ? [d, 0] : [0, d], alle = [soll, [0, d], [0, -d], [1, 0], [-1, 0]]; let r = soll, h = hoch(...soll); if (h < 1.8) for (const c of alle) { const k = hoch(...c); if (k > 1.8) { r = c; h = k; break; } } // r zeigt ins Haus
    let th = Math.atan2(-r[0], -r[1]), y = g + .3, l = [x, z + j.d / 2]; const nur = tafeln.length === 1 && tafeln[0].min.x > 0 && tafeln[0].max.x - tafeln[0].min.x < .5; // einziges Fenster rechts: dann ist das die Strassenseite
    if (nur) { th -= Math.PI / 2; l = [x + j.w / 2, z]; } else if (!s.innen && !s.h?.sied && art !== 'huette' && art !== 'villa' && !/^(inselhaus|schloss|neusch|palazzo|drache|perle|feuerkrone)$/.test(art)) y = g + (h > 5 ? h + 1.1 : 9);   // Stadtwohnungen liegen ganz oben, ueber den Daechern
    let ox = s.x, oz = s.z; if (bo) { const D = DECK[bo.kind], a = Math.sin(bo.yaw), b = Math.cos(bo.yaw); th = Math.atan2(-a, -b); ox += a * D[0]; oz += b * D[0]; y = Math.max(0, bo.y) + D[1]; l = [x, z + j.d / 2]; }
    this.o = { x: ox, z: oz, y, th, lx: l[0], lz: l[1], boden: !bo && y < g + 1, boot: bo }; this.t = tafeln.map(b => b.clone().translate(new THREE.Vector3(x, Y, z))); this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), th); this.u.uFm.value.setFromMatrix4(this.m4.makeRotationY(th));
    this.heim = []; if (this.o.boden) for (const k in props) if (HEIM.test(k)) for (const p of props[k]) if (!p.off && dist2(p.x, p.z, s.x, s.z) < (k === 'schloss' || k.startsWith('neu') || k === 'inselvilla' || k === 'meervilla' || k === 'palazzo' || k.startsWith('china') || k.startsWith('resi') || k.startsWith('krater') || k.startsWith('palast') || k.startsWith('modern') || k.startsWith('prunk') || k.startsWith('dorado') ? 40 : 16)) this.heim.push(p); this.n = 0; this.tk = -99; this.v = null;
  }
  aus() { this.o = null; this.u.uF.value = 0; }
  weg() { this.aus(); this.rt?.dispose(); this.rt = null; }
  /** vor dem Raumbild: Welt durch die Fenster zeichnen, wenn eines im Bild liegt */
  bild(e, dt) {
    const o = this.o, W = this.W, cam = e.cam, R = W.raum; if (!o || !R.weg) return; const [gr, takt, sa] = ART[e.qn] || ART.mid; this.verkehr(dt);
    cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); if (!this.t.some(b => this.fr.intersectsBox(b))) { this.n = 0; return; } if (this.n++ % takt && this.u.uF.value) return;
    const w = Math.max(2, Math.round(e.post.w * gr)), h = Math.max(2, Math.round(e.post.h * gr)); if (!this.rt || this.rt.width !== w || this.rt.height !== h || this.rt.samples !== sa) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: sa }); this.u.tF.value = this.rt.texture; }
    const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), f0 = cam.fov, c = Math.cos(o.th), s = Math.sin(o.th), dx = p0.x - o.lx, dz = p0.z - o.lz, S = e.sky, L = S.light, r = e.r, ei = e.scene.environmentIntensity, uw = NAH.uNah.value.w, uenv = G.uEnv.value, uep = G.uEnvP.value.clone(); this.u.uF.value = 0;
    cam.position.set(o.x + dx * c + dz * s, o.y + p0.y - Y, o.z - dx * s + dz * c); cam.quaternion.premultiply(this.q); cam.fov = Math.min(100, f0 * 1.1); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); const V = cam.position;
    const innen = R.innenTeile(), sicht = innen.map(m => m.visible); for (const m of innen) m.visible = false; for (const m of R.weg) m.visible = true; for (const p of this.heim) p.off = true;
    const f = this.f ||= new THREE.Vector3(); S.update(0, f.copy(V), false); SICHT.licht ||= { m: S._m, p: L.target.position, r: 0 }; SICHT.licht.r = S.sr; SICHT.bild(cam); NAH.uNah.value.w = 0; e.terrain.update(V.x, V.z, 330 * e.q.dist);
    for (const T of [e.city.group.children, e.terrain.obj()]) for (const m of T) { wandNaehe(m, V.x, V.z, e.q.small ? 26 : 42); const g = m.geometry.boundingSphere, k = g.center; if (SICHT.imBild(k.x, k.y, k.z, g.radius) && SICHT.kastenZu(m.userData.kasten)) m.layers.disable(0); else m.layers.enable(0); }
    e.props.update(cam, 0, false); if (o.boot) o.boot.hid = 1; W.cars.update(V, e.qn === 'low' ? 13 : 21); if (o.boot) o.boot.hid = 0; const leute = e.qn !== 'low' && o.boden; if (leute) W.humans.update(0, V); e.water.m.position.set(V.x, 0, V.z); e.fern.update(false); G.uFernF.value.set(V.x, V.z, .01, 1); // Schatten draussen kommen aus der Fernkarte
    const si = L.shadow.intensity; L.shadow.intensity = 0; r.shadowMap.needsUpdate = false;
    if (Math.abs(S.t - this.tk) > .7) { this.tk = S.t; const P = e.spiegel, i = P.i; P.full = 1; P.f = 0; P.update(V, e.frame); this.v?.dispose(); this.v = P.t[i]; P.t[i] = this.v.clone(); P.i = i; /* der Raumspiegel behaelt seine zwei Wuerfel */ (this.vp0 ||= new THREE.Vector3()).copy(V); R.sp = Math.max(R.sp, 2); }
    if (this.v) { G.uEnv.value = this.v.texture; G.uEnvP.value.copy(this.vp0); }
    r.setRenderTarget(this.rt); r.clear(); r.render(e.scene, cam); r.setRenderTarget(null); this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.u.uFc.value.copy(V);
    // alles zurueck fuer den Raum
    L.shadow.intensity = si; G.uEnv.value = uenv; G.uEnvP.value.copy(uep); NAH.uNah.value.w = uw; e.scene.environmentIntensity = ei; for (const p of this.heim) p.off = false; innen.forEach((m, i) => { m.visible = sicht[i]; }); R.verbergen(); cam.position.copy(p0); cam.quaternion.copy(q0); cam.fov = f0; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); SICHT.neu(); if (leute) { SICHT.bild(cam); W.humans.update(0, p0); } this.u.uF.value = 1;
  }
  /** Ampeln und Autos laufen weiter, solange man hinausschaut */
  verkehr(dt) {
    const W = this.W, A = W.act, C = W.cars.list; if (!dt || A.slave || W.steht) return; M.signal.t += dt; let n = 0; for (let i = C.length - 1; i >= 0; i--) { const c = C[i]; if (c.mode !== 'rail') continue; n++; const w = A.rail(c, dt); if ((dist2(c.x, c.z, this.o.x, this.o.z) > 235 || w > 16) && !c.keep) W.cars.remove(c); }
    if ((this.sp = (this.sp || 0) - dt) < 0) { this.sp = .3; if (n < W.q.cars * A.density) A.spawnTraffic(); }
  }
}
