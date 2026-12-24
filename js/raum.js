import * as THREE from 'three';
import { ORTE } from './eingang.js';
import * as M from './world_map.js';
import { G } from './materials.js';
import { arrayTex } from './assets.js';
import { P as L } from './city.js';
import { Human } from './humans.js';
import { clamp, frisch, dist2, damp } from './util.js';
import { I } from './input.js';
// Innenraeume: Licht fuer Tag und Nacht ist vorberechnet (tools/make_raum.py). Ein Raum liegt hoch ueber der Welt, die Aussenwelt wird solange nicht gezeichnet.
const Y = 600, D = 'assets/innen/', euro = v => Math.round(v).toLocaleString('de-DE') + ' €';
const IM = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bild fehlt: ' + u)); i.src = frisch(u); });
const tex = async (u, srgb) => { const t = new THREE.Texture(await IM(D + u)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
const VS = `attribute vec4 aN, aC, aD, aM; centroid varying vec3 vW, vP, vN, vC; centroid varying vec4 vD, vM; centroid varying vec2 vU; centroid varying float vL, vG;
void main(){ vP = position; vN = aN.xyz; vC = aC.rgb * aC.rgb * 1.25; vL = aC.a * 255. / 8.; vG = aN.w; vD = aD; vM = aM; vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; precision highp sampler2DArray; centroid varying vec3 vW, vP, vN, vC; centroid varying vec4 vD, vM; centroid varying vec2 vU; centroid varying float vL, vG;
uniform sampler2D tL, tA, tN, tB; uniform mediump sampler2DArray sA, sB; uniform samplerCube uEnv; uniform float uNk; uniform vec3 uEnvP, uMin, uMax, uTag; uniform float uN, uAn, uTime, uSp;
float mass(int i){ return i == 0 ? .62 : i == 1 ? .5 : i == 2 ? .55 : i == 3 ? .4 : i == 4 ? .55 : i == 5 ? .5 : i == 6 ? .45 : i == 7 ? .8 : i == 8 ? .55 : i == 9 ? 1.6 : i == 10 ? .9 : i == 11 ? 1.2 : i == 12 ? .4 : i == 13 ? 1.6 : i == 14 ? 1. : .32; }
// wie viel Eigenmuster eine Flaeche behaelt: Waende, Bretter und Beton bleiben ruhig
float ruhe(int i){ return i == 3 ? .62 : i == 8 ? .8 : i == 15 ? .55 : i == 7 ? .4 : i == 5 ? .25 : i == 2 ? .5 : i == 1 || i == 0 ? .3 : .12; }
void main(){
  int l = int(vL + .5); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(vW - cameraPosition), c, n = N; float r = .8;
  if (l == 17) { vec2 u = vec2(vU.x, vU.y * .5); vec3 a = texture2D(tB, u + vec2(0., .5)).rgb, b = texture2D(tB, u).rgb; gl_FragColor = vec4(mix(a * uTag * 1.7, b * .75, uN), 1.); return; }
  if (l == 16) { float f = vC.r > .8 && vC.b < .2 && vC.g < .5 ? .8 + .2 * sin(uTime * 11. + vP.z * 9.) * sin(uTime * 7.3 + vP.y * 5.) : 1.; gl_FragColor = vec4(vC * vG * 127. * uAn * f * .8, 1.); return; }
  if (l == 18) { vec4 t = texture2D(tA, vU); if (t.a < .45) discard; c = t.rgb * vC; vec3 q = texture2D(tN, vU).rgb; r = q.b; vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 a = cross(dy, N), b = cross(N, dx), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float k = max(dot(T, T), dot(B, B)); if (k > 0.) { k = inversesqrt(k); n = normalize(N + (T * (q.x * 2. - 1.) + B * (q.y * 2. - 1.)) * k * .9); } }
  else { vec3 w = abs(N); vec2 u = w.y > w.x && w.y > w.z ? vP.xz : w.x > w.z ? vP.zy : vP.xy; if (l == 7 && w.y <= max(w.x, w.z)) u = u.yx; u *= mass(l); float ru = ruhe(l); c = mix(texture(sA, vec3(u, float(l))).rgb, textureLod(sA, vec3(u, float(l)), 12.).rgb, ru) * vC; vec3 q = texture(sB, vec3(u, float(l))).rgb; r = mix(q.b, max(q.b, .55), ru); vec2 t = (q.xy * 2. - 1.) * (1. - ru * .75); if (l != 14) n = normalize(N + (w.y > w.x && w.y > w.z ? vec3(t.x, 0., t.y) : w.x > w.z ? vec3(0., t.y, t.x) : vec3(t, 0.)) * .8); }
  vec3 d, m; if (vD.a > .5) { d = texture2D(tL, vec2(vU.x * .5, vU.y)).rgb; m = texture2D(tL, vec2(vU.x * .5 + .5, vU.y)).rgb; } else { d = vD.rgb; m = vM.rgb; }
  vec3 li = mix(d * d * uTag, m * m * uNk, uN) * 4. + .012; { vec3 ho = max(li - .95, 0.); li = min(li, vec3(.95)) + ho / (1. + ho * 1.1); } float g = vG; r = clamp(mix(r, .06 + r * .14, g), .04, 1.);
  // das Grobe steckt im vorberechneten Licht, die feine Struktur hellt und dunkelt nach
  li *= 1. + clamp(dot(n - N, normalize(vec3(.35, .8, .45))), -.5, .5) * .8;
  vec3 R = reflect(V, n); float F = .04 + (1. - r) * .96 * pow(max(1. - max(dot(-V, n), 0.), 0.), 5.); if (dot(R, N) < 0.) R = reflect(R, N);
  vec3 a = (uMax - vW) / R, b = (uMin - vW) / R, k = max(a, b); float t = min(min(k.x, k.y), k.z); vec3 e = min(textureLod(uEnv, vW + R * t - uEnvP, r * 6.5).rgb, vec3(6.));
  gl_FragColor = vec4(c * li + e * F * uSp * (1. - r * .55), 1.); }`;
const LEUTE = { m2: 'Der Verkäufer', f3: 'Die Verkäuferin' }; void LEUTE;
/** fertig gebaute Raeume */
const FERTIG = new Set(['bank', 'juwel', 'wohnung', 'loft', 'huette', 'villa', 'mode', 'waffen', 'cafe', 'markt']);
/** Raumart je Haus */
const HAUS = { dach: ['wohnung', 'stadt'], loft: ['loft', 'stadt'], meer: ['loft', 'meer'], hof: ['huette', 'hain'], firn: ['huette', 'schnee'], nova: ['loft', 'nova'], villa: ['villa', 'meer'] };
export class Raum {
  constructor(W) {
    this.W = W; this.an = null; this.bau = new Map(); this.leer = new Map(); W.raum = this;
    for (const o of ORTE) { const [typ, n, u, k, c, x, z, d, w] = o; if (o.weg || !FERTIG.has(typ === 'wohn' ? 'wohnung' : typ)) continue; W.shops.push({ x, z, k, typ, n, u, c, d, ...w }); }
  }
  /** was hinter dieser Tuer liegt: [Raum, Ausblick] */
  art(s) { const a = this.art_(s); return a && FERTIG.has(a[0]) ? a : null; }
  art_(s) { return s.typ === 'haus' ? HAUS[s.h.id] : s.typ === 'cafe' ? ['cafe', 'strasse'] : s.typ === 'markt' || s.typ === 'bank' || s.typ === 'juwel' ? [s.typ, 'strasse'] : s.typ === 'kleid' ? ['mode', 'strasse'] : s.typ === 'waffe' ? ['waffen', 'strasse'] : s.typ === 'wohn' ? [s.nr % 3 === 2 ? 'loft' : 'wohnung', 'stadt'] : null; }
  async laden(n, b) {
    const T = this.T ||= (async () => { const [a, nn, sA, sB] = await Promise.all([tex('moebel_c.webp', 1), tex('moebel_n.webp'), arrayTex(D + 'flaechen_a.webp', 16, this.W.e.q.small ? 256 : 512, true, 8), arrayTex(D + 'flaechen_b.webp', 16, this.W.e.q.small ? 256 : 512, false, 4)]); return { a, nn, sA, sB }; })(); T.catch(() => { this.T = null; });
    const holen = async () => { const [j, buf, l] = await Promise.all([fetch(frisch(D + n + '.json')).then(r => r.json()), fetch(frisch(D + n + '.bin')).then(r => { if (!r.ok) throw new Error('Raum fehlt'); return r.arrayBuffer(); }), tex(n + '_l.webp')]), g = new THREE.BufferGeometry(), N = j.n, ib = new THREE.InterleavedBuffer(new Uint16Array(buf, 0, N * 14), 14), i8 = new THREE.InterleavedBuffer(new Int8Array(buf, 0, N * 28), 28), u8 = new THREE.InterleavedBuffer(new Uint8Array(buf, 0, N * 28), 28); void i8; l.anisotropy = 2;
      const pos = new Float32Array(N * 3), q = ib.array; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = j.lo[k] + q[i * 14 + k] / 65535 * j.ext[k]; const sl = (o, T_, w) => { const s = new T_(N * w), a = T_ === Int8Array ? i8.array : u8.array; for (let i = 0; i < N; i++) for (let k = 0; k < w; k++) s[i * w + k] = a[i * 28 + o + k]; return s; }; const uv = new Uint16Array(N * 2); for (let i = 0; i < N; i++) { uv[i * 2] = q[i * 14 + 12]; uv[i * 2 + 1] = q[i * 14 + 13]; }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(sl(8, Int8Array, 4), 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(sl(12, Uint8Array, 4), 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(sl(16, Uint8Array, 4), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(sl(20, Uint8Array, 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(N > 65535 ? new Uint32Array(buf, N * 28, j.i) : new Uint16Array(buf, N * 28, j.i), 1)); return { j, g, l }; };
    const p = this.bau.get(n) || holen(); this.bau.set(n, p); p.catch(() => this.bau.delete(n)); const [r, t, bl] = await Promise.all([p, T, r_blick(b)]); return { ...r, t, bl };
  }
  mat() {
    return this.m ||= new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: { tL: { value: null }, tA: { value: null }, tN: { value: null }, tB: { value: null }, sA: { value: null }, sB: { value: null }, uEnv: G.uEnv, uEnvP: G.uEnvP, uMin: { value: new THREE.Vector3() }, uMax: { value: new THREE.Vector3() }, uNk: { value: 1 }, uTag: { value: new THREE.Color(1, 1, 1) }, uN: { value: 0 }, uAn: { value: 1 }, uSp: { value: 1 }, uTime: G.uTime } });
  }
  async rein(s) {
    const W = this.W, P = W.player, art = this.art(s); if (this.an || this.lad || !art) return; if (W.mis.cur || W.side.street.r || W.job || W.resp || W.title || P.dead || P.car) return W.hud.toast('Gerade nicht, du hast zu tun.'); if (W.act.level) return W.hud.toast('Erst die Inselwacht abhängen.'); if ((s.typ === 'bank' || s.typ === 'juwel') && s.shut > W.time) return W.hud.toast('Nach dem Überfall bleibt hier erst einmal zu.');
    this.lad = 1; W.control = false; W.hud.hint(null); W.audio.door(); W.hud.fade(1, .3); const w = new Promise(r => setTimeout(r, 330)); let q; try { [q] = await Promise.all([this.laden(...art), w]); } catch (x) { console.error(x); this.lad = 0; W.control = true; W.hud.fade(0, .3); return W.hud.toast('Die Tür klemmt. Versuch es gleich noch einmal.'); }
    this.lad = 0; if (W.title || W.mis.cur || P.dead) { W.control = !W.title; W.hud.fade(0, .3); return; } const j = q.j, m = this.mat(), u = m.uniforms, x = s.x, z = s.z, tag = { ...s, vor: { x: P.x, z: P.z, yaw: P.yaw } };
    u.tL.value = q.l; u.tA.value = q.t.a; u.tN.value = q.t.nn; u.sA.value = q.t.sA; u.sB.value = q.t.sB; u.tB.value = q.bl; u.uMin.value.set(x - j.w / 2, Y, z - j.d / 2); u.uMax.value.set(x + j.w / 2, Y + j.h, z + j.d / 2);
    const mesh = new THREE.Mesh(q.g, m); mesh.position.set(x, Y, z); mesh.frustumCulled = false; mesh.layers.enable(1); W.e.scene.add(mesh); const K = [], box = (a, b, c, d, y0, y1) => K.push(M.addBox(x + a, z + b, x + c, z + d, Y + y0, Y + y1)), w2 = j.w / 2, d2 = j.d / 2; box(-w2 - 2, -d2 - 2, -w2, d2 + 2, -1, 9); box(w2, -d2 - 2, w2 + 2, d2 + 2, -1, 9); box(-w2, -d2 - 2, w2, -d2, -1, 9); box(-w2, d2, w2, d2 + 2, -1, 9); box(-w2, -d2, w2, d2, j.h, j.h + 2); for (const b of j.boxes) { box(b[0], b[1], b[2], b[3], b[5] || 0, b[4]); if (b[6]) K[K.length - 1].thin = 1; }
    this.an = { s: tag, j, mesh, K, art: art[0], x, z, leute: [], beute: 0 }; M.INNEN.y = Y; M.INNEN.et = (j.etagen || []).map(e => [x + e[0], z + e[1], x + e[2], z + e[3], Y + e[4], e.length > 5 ? Y + e[5] : null, e[6]]); for (const [t, a, b, yw] of j.leute) if (s.typ !== 'haus' && s.typ !== 'wohn') { const h = W.humans.add(new Human(t, x + a, Y, z + b, yw)); h.still = 1; this.an.leute.push(h); }
    this.schatz(); this.W.act.clear?.(); { let E = [0, 1.5]; for (const q of [[0, 3], [0, 2.7], [-1.3, 2.7], [1.3, 2.7], [-2, 2.6], [2, 2.6], [0, 2.3], [-1.2, 2.2], [1.2, 2.2]]) if (Math.abs(q[0]) < w2 - 1 && !M.pushOut({ x: x + q[0], z: z + d2 - q[1] }, .4, Y + .2, Y + 1.5) && !M.pushOut({ x: x + q[0], z: z + d2 - q[1] + 1 }, .25, Y + .2, Y + 1.5)) { E = q; break; } P.place(x + E[0], z + d2 - E[1], Math.PI, Y + .5); } W.cam3.snap(); this.zeig(1); W.control = true; W.hud.fade(0, .45); W.hud.gebiet?.(s.n); if (!this.hin) { this.hin = 1; W.hud.toast('Geh zur Tür, um wieder hinauszugehen.', 4); }
  }
  /** Aussenwelt aus- und wieder einblenden */
  zeig(an) {
    const W = this.W, e = W.e; document.body.classList.toggle('drin', !!an); if (an) { const S = e.sky, F = W.fx, da = new Set([this.an.mesh, S.light, S.light.target, S.hemi, F.cm, F.m, F.spot, F.spot.target, F.point, F.blue, ...Object.values(W.humans.pools).flatMap(p => [p.m, p.s?.m])]); for (const o of W.humans.extra || []) da.add(o); this.weg = e.scene.children.filter(o => o.visible && !da.has(o) && !o.userData.innen); for (const o of this.weg) o.visible = false; e.innen = this; e.spiegel.full = 1; e.spiegel.f = 0; this.sp = 3; this.ls = e.sky.sr; } else { for (const o of this.weg || []) o.visible = true; this.weg = null; e.innen = null; e.spiegel.full = 1; e.spiegel.f = 0; e.sky.envT = -99; W.e.props.last.x = 1e9; }
  }
  weg_() { const a = this.an; if (!a) return; for (const b of a.K) b.off = true; aufraeumen(a.K); this.W.e.scene.remove(a.mesh); for (const b of a.gut || []) b.g && this.W.e.scene.remove(b.g); for (const h of a.leute) this.W.humans.remove(h); this.an = null; M.INNEN.y = 0; M.INNEN.et = null; this.zeig(0); }
  raus(schnell) {
    const W = this.W, P = W.player, a = this.an; if (!a) return; const zur = () => { if (this.an !== a) return; this.weg_(); const v = a.s, d = v.d === -1 ? -1 : 1, q = { x: v.x, z: v.z - d * 1.3 }; M.pushOut(q, .5, M.groundH(q.x, q.z) + .1, M.groundH(q.x, q.z) + 1.7); P.place(q.x, q.z, d > 0 ? Math.PI : 0); W.cam3.snap(); W.cam3.yaw += .95; }; /* Blick zur Strasse, Kamera schraeg an der Hauswand entlang */ if (schnell) return zur(); W.control = false; W.hud.hint(null); W.audio.door(); W.hud.fade(1, .28); W.later(.32, () => { zur(); W.control = true; W.hud.fade(0, .45); W.save(0); if (a.alarm) W.later(.6, () => { if (!W.act.noPolice) { const n = a.uhr === undefined ? 3 : Math.min(5, a.st + Math.floor(a.uhr / 16)); W.act.crime(a.uhr === undefined ? 2 : n, n); } W.hud.toast('Jemand hat die Inselwacht gerufen!', 4); }); });
  }
  update(dt) { const a = this.an, W = this.W, P = W.player; if (!a) return; if (a.uhr !== undefined) { const v = Math.floor(a.uhr / 16); a.uhr += dt; if (Math.floor(a.uhr / 16) > v && a.st + v < 5) { W.audio.radio(); W.hud.toast(`Sirenen! Draußen warten schon ${Math.min(5, a.st + v + 1)} Sterne auf dich.`, 3); } } if (P.car || P.y < Y - 30 || P.y > Y + 30) return this.weg_(); if (W.mis.cur && !W.resp || W.title) return this.raus(1); I.fire = false; if (P.weapon) I.fireH = false; for (const h of a.leute) { h.t = h.t || 0; const d = dist2(h.x, h.z, P.x, P.z); if (h.anim !== 'cower') h.lookY = d < 5 ? clamp(Math.atan2(P.x - h.x, P.z - h.z) - h.yaw, -.9, .9) : 0; } }
  /** Licht im Raum: je Bild vor dem Zeichnen */
  licht(dt) {
    const e = this.W.e, a = this.an, u = this.m.uniforms, n = G.uNight.value, S = e.sky, L_ = S.light, w = G.uWarm.value, zu = a.art === 'waffen' || a.art === 'markt' || a.art === 'mode'; u.uN.value = zu ? 0 : clamp(n * 1.25); u.uNk.value = a.art === 'huette' ? 1.7 : 1; u.uTag.value.setRGB(1, 1 - w * .22, 1 - w * .48).multiplyScalar(zu ? 1 : (1 - w * .25) * 1); u.uAn.value = zu || a.art === 'cafe' ? 1 : .12 + .88 * clamp(n * 1.25); if (zu) u.uTag.value.setRGB(1, 1, 1);
    const N = u.uN.value; L_.color.setRGB(1, .93 - N * .14, .82 - N * .3); L_.intensity = 1.5 - N * .55; const f = e.focus, d = zu || N > .5 ? [.25, 1, .35] : [-.75, .8, .2], l = Math.hypot(...d); L_.target.position.copy(f); L_.position.set(f.x + d[0] / l * 200, f.y + d[1] / l * 200, f.z + d[2] / l * 200); S.hemi.color.setRGB(1, .95, .88); S.hemi.intensity = .85 - N * .4; e.scene.environmentIntensity = .35; void dt;
  }
  /** was man hier tun kann */
  nahe(P) {
    const a = this.an, W = this.W, s = a.s; let b = null, bd = 1.25; for (const [k, x, z, y = 0] of a.j.spots) { if (Math.abs(Y + y - P.y) > 1.3) continue; const d = dist2(a.x + x, a.z + z, P.x, P.z); if (d < bd && (b = this.tat(k, s) || b)) { if (b.k === k || !b.k) b.k = k; bd = d; } } return b; void W;
  }
  tat(k, s) {
    const W = this.W, P = W.player, a = this.an, mein = s.typ === 'haus' && W.haus.has(s.h.id), kauf = (c, f) => () => { if (W.cash < c) return W.hud.toast('Dafür reicht dein Geld nicht.'); W.cash -= c; f(); W.audio.coin(); W.save(0); };
    if (k === 'raus') return { t: 'Hinausgehen', f: () => this.raus() };
    if (k === 'bett') return mein ? { t: 'Schlafen', f: () => W.hud.dialog(s.h.n, 'Wie lange willst du schlafen?', [['Bis morgens', 'Halb acht', () => W.sleep(7.5)], ['Bis abends', 'Halb acht am Abend', () => W.sleep(19.6)], ['Nur kurz ausruhen', 'Volle Gesundheit', () => { P.hp = 100; W.audio.good(); W.save(); }], ['Aufstehen', '']]) } : null;
    if (k === 'kuehl') return mein ? { t: 'Etwas essen', f: () => { P.hp = 100; W.audio.good(); W.hud.toast('Das tat gut. Volle Gesundheit.'); } } : this.such(s, k, 'Kühlschrank durchsuchen');
    if (k === 'schrank') return mein ? { t: 'Umziehen', f: () => this.umzug() } : this.such(s, k, 'Schrank durchsuchen');
    if (k === 'kleid') return { t: 'Kleidung ansehen', f: () => this.umzug() };
    if (k === 'waffe') return { t: 'Waffen ansehen', f: () => { P.yaw = 0; W.laden.open('waffe', s); } };
    if (k === 'cafe') return { t: 'Bestellen', f: () => W.hud.dialog(s.n, 'Was darf es sein?', [['Espresso', '4 € · etwas Gesundheit', kauf(4, () => { P.hp = Math.min(100, P.hp + 25); })], ['Kaffee und Croissant', '9 € · halbe Gesundheit', kauf(9, () => { P.hp = Math.min(100, P.hp + 50); })], ['Frühstück mit Karottenkuchen', '16 € · volle Gesundheit', kauf(16, () => { P.hp = 100; })], ['Schließen', '']]) };
    if (k === 'markt') return { t: 'Einkaufen', f: () => W.hud.dialog(s.n, 'Was legst du aufs Band?', [['Obst und Wasser', '8 € · halbe Gesundheit', kauf(8, () => { P.hp = Math.min(100, P.hp + 50); })], ['Großer Einkauf', '14 € · volle Gesundheit', kauf(14, () => { P.hp = 100; })], ['12 Leuchtpatronen', '55 €', kauf(55, () => { P.ammo += 12; W.armed = true; })], ['Schließen', '']]) };
    if (k === 'kasse' && !(s.shut > W.time)) return { t: 'Kasse ausrauben', f: () => P.weapon ? s.typ === 'juwel' ? this.alarm(s, () => this.raub(s, 1)) : this.raub(s) : W.hud.toast('Dafür brauchst du eine Waffe in der Hand.') };
    if (k === 'tresor' || k === 'kommode') return s.typ === 'wohn' ? this.such(s, k, k === 'tresor' ? 'Tresor knacken' : 'Schubladen durchsuchen') : mein && k === 'tresor' ? { t: 'Tresor öffnen', f: () => this.tresor() } : null;
    if (k === 'bank') return a.uhr !== undefined ? null : { t: P.weapon ? 'Bank überfallen' : 'Zum Schalter', f: () => P.weapon ? this.alarm(s) : W.hud.dialog(s.n, `Dein Kontostand: ${euro(W.cash)}. Der Tresorraum liegt hinter dem Schalter, rechts herum.`, [['Danke', '']]) };
    if (k === 'juwel') return a.uhr !== undefined ? null : { t: 'Schmuck ansehen', f: () => W.hud.dialog(s.n, 'Alles echt. Und alles gesichert, falls jemand auf Ideen kommt.', [['Nur schauen', '']]) };
    if (a.gut && k[0] === 'b' && a.gut[+k.slice(1)]) { const b = a.gut[+k.slice(1)]; if (b.weg) return null; const v = b.art !== 'geld' && b.art !== 'gold'; return { t: v ? 'Vitrine einschlagen' : b.art === 'gold' ? 'Goldbarren einpacken' : 'Geld einpacken', f: () => { if (!P.weapon && !(v && a.uhr !== undefined)) return W.hud.toast(v ? 'Mit bloßen Händen? Nimm etwas in die Hand.' : 'Ohne Waffe in der Hand lässt dich hier niemand an den Tresor.'); if (a.uhr === undefined) this.alarm(s, () => this.nimm(b)); else this.nimm(b); } }; }
    return null;
  }
  umzug() { const W = this.W, P = W.player, a = this.an; P.yaw = Math.atan2(a.x - P.x, a.z - P.z); P.h.yaw = P.yaw; W.laden.open('kleid', a.s); }
  /* eigener Tresor: Geld darin bleibt sicher, wenn die Figur umfaellt oder verhaftet wird; gilt in allen eigenen Haeusern */
  tresor() {
    const W = this.W, ok = t => { W.audio.coin(); W.save(0); W.hud.toast(t); }, o = [], halb = v => Math.floor(v / 2);
    const rein = f => () => { const v = f(W.cash); W.cash -= v; W.safe += v; ok(`${euro(v)} liegen im Tresor.`); }, raus = f => () => { const v = f(W.safe); W.safe -= v; W.cash += v; ok(`${euro(v)} herausgenommen.`); }, alles = v => v;
    if (W.cash > 0) o.push(['Alles hineinlegen', euro(W.cash), rein(alles)]); if (W.cash > 1) o.push(['Die Hälfte hineinlegen', euro(halb(W.cash)), rein(halb)]);
    if (W.safe > 0) o.push(['Alles herausnehmen', euro(W.safe), raus(alles)]); if (W.safe > 1) o.push(['Die Hälfte herausnehmen', euro(halb(W.safe)), raus(halb)]);
    W.hud.dialog('Tresor', `Im Tresor: ${euro(W.safe)}. Bei dir: ${euro(W.cash)}. Was hier liegt, kann dir niemand abnehmen.`, [...o, ['Schließen', '']]);
  }
  such(s, k, t) { const W = this.W, a = this.an, id = s.n + k; if (s.typ !== 'wohn' || (this.leer.get(id) || -1) > W.time) return null; return { t, f: () => { this.leer.set(id, W.time + 900); const n = k === 'tresor' ? 300 + Math.round(Math.random() * 60) * 10 : 15 + Math.round(Math.random() * 14) * 5; W.cash += n; W.audio.coin(); if (Math.random() < (k === 'tresor' ? .7 : .3)) { a.alarm = 1; W.hud.toast(`${euro(n)} gefunden. Aber da war ein Geräusch im Treppenhaus …`, 4); } else W.hud.toast(`${euro(n)} gefunden.`); W.save(0); } }; }
  /** Ueberfall beginnt: je laenger man drin bleibt, desto mehr Sterne warten draussen */
  alarm(s, f) {
    const W = this.W, a = this.an, o = W.shops.find(q => q.x === s.x && q.z === s.z) || s; if (a.uhr === undefined) { a.uhr = 0; a.st = s.typ === 'bank' ? 3 : 2; a.alarm = 1; o.shut = W.time + 900; for (const h of a.leute) { h.anim = 'cower'; h.lookY = 0; } W.audio.alert(); W.hud.toast(s.typ === 'bank' ? 'Alarm! Der Tresor steht offen. Pack ein, was geht, und dann raus.' : 'Alarm! Schnapp dir den Schmuck und dann raus.', 5); } f?.();
  }
  nimm(b) {
    if (b.weg) return; b.weg = 1; const W = this.W, P = W.player, a = this.an, n = b.art === 'geld' ? 700 + Math.round(Math.random() * 50) * 10 : b.art === 'gold' ? 1500 + Math.round(Math.random() * 50) * 10 : 450 + Math.round(Math.random() * 45) * 10; P.yaw = Math.atan2(b.x - P.x, b.z - P.z); P.h.yaw = P.yaw; P.h.anim = 'idle';
    if (b.glas) { b.glas.visible = false; W.fx.burst(b.x, b.y + .3, b.z, 2.2, 2.6, 3); W.audio.noise(.35, 5200, 'highpass', .9, .7); W.audio.tone(2600, .3, .12, 'triangle', 4100); W.audio.tone(3400, .22, .09, 'triangle', 2100, .05); } a.beute += n; W.later(.35, () => { b.teil.visible = false; W.cash += n; W.audio.coin(); W.hud.toast(`+${euro(n)}  ·  Beute ${euro(a.beute)}`, 2.5); W.save(0); });
  }
  /** Geld, Gold und Schmuck liegen als eigene Teile im Raum */
  schatz() {
    const a = this.an, W = this.W, L_ = a.j.beute; if (!L_?.length) return; const T = this.gutT ||= (() => { const mt = (c, r, m, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMap: G.uEnv.value, envMapIntensity: 1.6, ...x }), c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#b9c7ae'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#5e7a5c'; g.lineWidth = 3; g.strokeRect(5, 5, 118, 54); g.fillStyle = '#6d8a6a'; g.beginPath(); g.arc(64, 32, 17, 0, 7); g.fill(); g.font = 'bold 20px sans-serif'; g.fillText('50', 12, 28); g.fillText('50', 94, 54); g.fillStyle = '#e9dcc0'; g.fillRect(54, 0, 5, 64); g.fillRect(69, 0, 5, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const kante = mt(0x9fae95, .9, 0), oben = mt(0xffffff, .85, 0, { map: t }); return { geld: [kante, kante, oben, kante, kante, kante], gold: mt(0xffc24a, .22, 1), silber: mt(0xdfe4ea, .18, 1), rot: mt(0xb00d2a, .08, .2), blau: mt(0x1440c8, .08, .2), glas: new THREE.MeshStandardMaterial({ color: 0xcfe6ea, roughness: .04, metalness: 0, transparent: true, opacity: .16, envMap: G.uEnv.value, envMapIntensity: 2.5, depthWrite: false, side: THREE.DoubleSide }), bx: new THREE.BoxGeometry(.17, .045, .085), ba: new THREE.BoxGeometry(.25, .055, .09), ke: new THREE.TorusGeometry(.075, .006, 8, 28), ri: new THREE.TorusGeometry(.016, .0035, 8, 20), st: new THREE.OctahedronGeometry(.011), uh: new THREE.CylinderGeometry(.021, .021, .009, 20), gl: new THREE.BoxGeometry(1.22, .34, .62) }; })();
    a.gut = L_.map(([art, x, y, z], n) => { const g = new THREE.Group(), teil = new THREE.Group(), add = (G_, m, px, py, pz, rx = 0, ry = 0, s = 1) => { const o = new THREE.Mesh(G_, m); o.position.set(px, py, pz); o.rotation.set(rx, ry, 0); o.scale.setScalar(s); teil.add(o); }, R = k => (Math.sin(k * 12.9898 + n * 78.2) * 43758.5) % 1; g.position.set(a.x + x, Y + y, a.z + z); g.add(teil); let glas = null;
      if (art === 'geld') for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0, h = 3 + (i + j + n) % 3; k < h; k++) add(T.bx, T.geld, -.28 + i * .185, .023 + k * .046, -.1 + j * .1, 0, R(i * 9 + j * 3 + k) * .1); else if (art === 'gold') for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - k; i++) add(T.ba, T.gold, 0, .028 + k * .056, (i - (3 - k) / 2) * .1); else { const M_ = [T.gold, T.silber]; for (let i = 0; i < (art === 'kette' ? 5 : 8); i++) { const px = art === 'kette' ? -.42 + i * .21 : -.44 + i * .126, m = M_[(i + n) % 2], e = [T.rot, T.blau, T.silber][(i + n) % 3]; if (art === 'kette') { add(T.ke, m, px, .05, -.02, -1.15); add(T.st, e, px, .02, .065, 0, 0, 1.7); } else if (art === 'ring') for (const q of [-.12, .06]) { add(T.ri, m, px, .02, q); add(T.st, e, px, .042, q); } else { add(T.ke, i % 2 ? m : T.blau, px, .022, 0, -1.57, 0, .42); add(T.uh, m, px, .024, .032); } } }
      if (art !== 'geld' && art !== 'gold') { glas = new THREE.Mesh(T.gl, T.glas); glas.position.y = .17; glas.renderOrder = 5; g.add(glas); } this.W.e.scene.add(g); return { art, x: a.x + x, y: Y + y, z: a.z + z, g, teil, glas }; });
  }
  raub(s, j) { const W = this.W, a = this.an, n = (j ? 600 : 240) + Math.round(Math.random() * 30) * 10, o = W.shops.find(q => q.x === s.x && q.z === s.z) || s; s.shut = W.time + 420; o.shut = Math.max(o.shut || 0, s.shut); a.alarm = 1; for (const h of a.leute) { h.anim = 'cower'; h.lookY = 0; } W.hud.toast('„Schon gut, nimm alles!“', 3); W.audio.alert(); W.later(1.2, () => { W.cash += n; W.audio.coin(); W.hud.toast(`${euro(n)} aus der Kasse. Raus hier!`, 4); W.save(0); }); }
}
const BL = new Map(); function r_blick(b) { const p = BL.get(b) || tex('blick_' + b + '.webp', 1).catch(() => { BL.delete(b); return new THREE.DataTexture(new Uint8Array([150, 180, 210, 255]), 1, 1); }).then(t => { t.needsUpdate = true; return t; }); BL.set(b, p); return p; }
function aufraeumen(K) { M.boxWeg(K); }
void L; void damp;
