// Regen: haengt nur an der Uhrzeit, darum regnet es fuer alle Mitspieler gleichzeitig. Himmel und Wellen reagieren ueber uStorm, der Boden ueber uNass.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { G } from './materials.js';
import { A } from './assets.js';
import { bake } from './plane.js';
import { rng, clamp, damp, smooth } from './util.js';
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const TAKT = 540, TEIL = .24, BX = 24, BY = 14;
/** Staerke 0 bis 1 zu einem Zeitpunkt in Sekunden: jeder neunminuetige Abschnitt ist nass oder trocken */
export function staerke(s) { const k = Math.floor(s / TAKT), u = s - k * TAKT, r = rng(k % 1e6 * 17 + 3), an = r() < TEIL, a = .5 + .5 * r(), l = 240 + 240 * r(); return an ? a * smooth(20, 80, u) * (1 - smooth(l, l + 60, u)) : 0; }
const FARBEN = [[.02, .022, .03], [.02, .022, .03], [.03, .07, .2], [.36, .03, .03], [.03, .16, .11], [.55, .36, .05], [.5, .5, .48], [.24, .05, .16]];
/** Schirm: Griff im Ursprung, acht Bahnen, innen und aussen sichtbar */
function modell() {
  const R = .62, H = .92, STOFF = [236, 236, 236, 150, 0, 0, 1], INNEN_ = [130, 130, 130, 170, 0, 0, 1], STAHL = [70, 72, 76, 70, 160, 0, 0], GRIFF = [26, 16, 10, 120, 0, 0, 0], dach = (r, y, um) => { const p = [], ix = [], n = 16, k = 5; for (let j = 0; j <= k; j++) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, t = j / k * 1.08, zug = 1 - (i % 2 ? .055 : 0) * (j / k), q = Math.sin(t) * r * zug; p.push(Math.sin(a) * q, y + Math.cos(t) * r - r + (i % 2 ? .02 * j / k : 0), Math.cos(a) * q); } for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; um ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  A.geo.schirm = bake([[dach(R, H, 0), STOFF], [dach(R * .985, H - .006, 1), INNEN_], [new THREE.CylinderGeometry(.007, .007, H + .1, 6).translate(0, H / 2, 0), STAHL], [new THREE.CylinderGeometry(.004, .009, .06, 6).translate(0, H + .03, 0), STAHL], [new THREE.CylinderGeometry(.015, .017, .16, 8).translate(0, -.03, 0), GRIFF]]);
}
export class Regen {
  constructor(W, scene) {
    modell(); this.W = W; this.st = 0; this.a = 0; this.nass = 0; this.dach = 0; this.nah = 1; this.envA = 0; this.fest = null; const N = this.N = W.q.small ? 2600 : 5200, R = rng(71), a = new Float32Array(N * 3); for (let i = 0; i < a.length; i++) a[i] = R();
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iS', new THREE.InstancedBufferAttribute(a, 3));
    this.u = { ...G, uO: { value: new THREE.Vector3() }, uA: { value: 0 }, uD: { value: 1.2 }, uDach: { value: null } };
    /* Karte der Dachhoehen rund um die Kamera, 16 x 16 Felder zu 2 m, wandert mit: unter Daechern faellt kein Tropfen */ this.kh = new Float32Array(256).fill(-1e3); this.kk = new Array(256); const T = this.kt = this.u.uDach.value = new THREE.DataTexture(this.kh, 16, 16, THREE.RedFormat, THREE.FloatType); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = T.minFilter = THREE.NearestFilter; T.needsUpdate = true;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec3 iS; uniform vec3 uO; uniform float uD; uniform highp sampler2D uDach; varying vec2 u; varying float a; void main(){ u = position.xy; vec3 B = vec3(${BX}., ${BY}., ${BX}.), p = mod(iS * B - uO - cameraPosition, B) - B * .5; vec4 v = viewMatrix * vec4(p + cameraPosition, 1.); vec3 f = mat3(viewMatrix) * vec3(.13, 1., .07); float d = -v.z; vec3 s = normalize(cross(f, v.xyz) + 1e-5);
        v.xyz += f * position.y * (.42 + .35 * iS.y) + s * position.x * (.0035 + .0011 * max(d, 0.)); vec3 w = p + cameraPosition; a = step(textureLod(uDach, (floor(w.xz * .5) + .5) / 16., 0.).r, w.y) * smoothstep(uD, uD + 1.6, d) * smoothstep(13., 8., length(p.xz)) * step(cameraPosition.y, 500.); gl_Position = a > 0. ? projectionMatrix * v : vec4(0., 0., -2., 1.); }`,
      fragmentShader: `uniform vec3 uHor; uniform float uNight, uA; varying vec2 u; varying float a; void main(){ gl_FragColor = vec4(mix(min(uHor * .55 + .28, vec3(.95)), vec3(.20, .23, .32), uNight * .85), a * uA * (1. - u.x * u.x) * u.y * (1. - u.y) * 4. * .4); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 24; this.m.visible = false; this.m.name = 'regen'; scene.add(this.m);
  }
  /** Prolog und Bergmission haben ihr eigenes Wetter */
  soll() { const W = this.W; if (this.fest !== null) return this.fest; if (W.title || ['prolog', 'lawine'].includes(W.mis.cur?.id)) return 0; return staerke(Date.now() / 1000); }
  /** Passanten spannen Schirme auf: wer rennt, telefoniert oder etwas traegt, hat keinen */
  schirme() {
    const W = this.W, an = this.a * (1 - W.schnee.cold) > .15 && !W.raum.an; for (const o of W.act.peds) { const h = o.h; if (!h || h === W.player.h || !/^[fm]\d/.test(h.av)) continue; /* gemeinsame Passanten haben eine Nummer: bei beiden Spielern tragen dieselben einen Schirm */ const nr = o.net ? o.net.id : o.nid; if (o.sz === undefined || nr && o.sn !== nr) { o.sn = nr; o.sz = nr ? rng(nr * 7919)() : Math.random(); if (o.sz <= .62) h.schirmC = FARBEN[o.sz / .62 * FARBEN.length | 0]; } if (o.sz > .62) { if (h.schirm) h.schirm = 0; continue; } const ja = an && (h.anim === 'move' && h.speed < 2.3 || h.anim === 'idle') && !h.traegt && !h.helm && !h.rag && o.st !== 'flee'; if (ja && !h.schirm) { h.schirm = 1; } else if (!ja && h.schirm) h.schirm = 0; }
  }
  /** Lage des Schirms: nah in der Hand, fern ueber dem Kopf */
  schirm(h, m) { const c = this.W.cam.position, d = Math.max(Math.abs(h.x - c.x), Math.abs(h.z - c.z)); if (d > 90 || h.y > 500) return false; const s = Math.sin(h.yaw), k = Math.cos(h.yaw), e = h.hand?.elements; let x = h.x + s * .24 - k * .06, y = h.y + 1.2, z = h.z + k * .24 + s * .06; if (d < 21 && e && e[13] > h.y + .6) { x = e[12]; y = e[13]; z = e[14]; } m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(-.16, h.yaw, 0, 'YXZ')), _s.setScalar(h.ws)); return true; }
  daecher(c) {
    const X = Math.floor(c.x / 2), Z = Math.floor(c.z / 2); let n = 24, neu = 0; for (let i = -7; i <= 7 && n; i++) for (let j = -7; j <= 7 && n; j++) { const x = X + i, z = Z + j, o = (z & 15) * 16 + (x & 15), k = x * 8192 + z; if (this.kk[o] === k) continue; this.kk[o] = k; n--; neu = 1; const a = x * 2 + 1, b = z * 2 + 1, g = Math.max(0, M.groundH(a, b, Math.max(M.terrainH(a, b), 0) + 2)) + 1.6, r = M.ray(a, g, b, 0, 1, 0, 40); this.kh[o] = r < 39 ? g + r : -1e3; }
    if (neu) this.kt.needsUpdate = true; this.dach = +(this.kh[(Z & 15) * 16 + (X & 15)] > c.y);
  }
  update(dt) {
    const W = this.W, c = W.cam.position, P = W.player, warm = 1 - W.schnee.cold; this.a = damp(this.a, this.soll(), .5, dt); if (this.a < .003) this.a = 0; const a = this.a * warm; /* Strassen trocknen langsam */ this.nass = a > this.nass ? damp(this.nass, Math.min(1, a * 1.6), .12, dt) : Math.max(a, this.nass - dt / 150); G.uNass.value = this.nass; G.uRegen.value = a;
    G.uStorm.value = Math.max(G.uStorm.value, a * .78); if (!W.raum.an) G.uFogD.value *= 1 + a * 1.3; if (Math.abs(a - this.envA) > .22 || !a && this.envA) { this.envA = a; W.e.sky.envT = -99; }
    if ((this.st -= dt) < 0) { this.st = .4; this.schirme(); }
    this.m.visible = a > .02 && !W.title; if (!this.m.visible) return; if (W.raum.an) this.dach = 0; else this.daecher(c);
    this.nah = damp(this.nah, P.car ? 2.4 : 1.1, 5, dt); this.u.uD.value = this.nah; this.u.uA.value = clamp(a * 1.5); this.g.instanceCount = Math.round(this.N * (.35 + .65 * a)); const o = this.u.uO.value; o.y = (o.y + 12.5 * dt) % BY; o.x = (o.x + 1.6 * dt) % BX; o.z = (o.z + .9 * dt) % BX;
  }
}
