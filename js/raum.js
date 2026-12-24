import * as THREE from 'three';
import * as M from './world_map.js';
import { G } from './materials.js';
import { arrayTex } from './assets.js';
import { P as L } from './city.js';
import { Human } from './humans.js';
import { clamp, dist2, damp } from './util.js';
import { I } from './input.js';
// Innenraeume: Licht fuer Tag und Nacht ist vorberechnet (tools/make_raum.py). Ein Raum liegt hoch ueber der Welt, die Aussenwelt wird solange nicht gezeichnet.
const Y = 600, D = 'assets/innen/', euro = v => Math.round(v).toLocaleString('de-DE') + ' €';
const IM = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bild fehlt: ' + u)); i.src = u; });
const tex = async (u, srgb) => { const t = new THREE.Texture(await IM(D + u)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
const VS = `attribute vec4 aN, aC, aD, aM; varying vec3 vW, vP, vN, vC; varying vec4 vD, vM; varying vec2 vU; varying float vL, vG;
void main(){ vP = position; vN = aN.xyz; vC = aC.rgb * aC.rgb * 1.25; vL = aC.a * 255. / 8.; vG = aN.w; vD = aD; vM = aM; vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; precision highp sampler2DArray; varying vec3 vW, vP, vN, vC; varying vec4 vD, vM; varying vec2 vU; varying float vL, vG;
uniform sampler2D tL, tA, tN, tB; uniform mediump sampler2DArray sA, sB; uniform samplerCube uEnv; uniform vec3 uEnvP, uMin, uMax, uTag; uniform float uN, uAn, uTime, uSp;
float mass(int i){ return i == 0 ? .62 : i == 1 ? .5 : i == 2 ? .55 : i == 3 ? .4 : i == 4 ? .55 : i == 5 ? .5 : i == 6 ? .45 : i == 7 ? .8 : i == 8 ? .55 : i == 9 ? 1.6 : i == 10 ? .9 : i == 11 ? 1.2 : i == 12 ? .4 : i == 13 ? 1.6 : i == 14 ? 1. : .32; }
void main(){
  int l = int(vL + .5); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(vW - cameraPosition), c, n = N; float r = .8;
  if (l == 17) { vec2 u = vec2(vU.x, vU.y * .5); vec3 a = texture2D(tB, u + vec2(0., .5)).rgb, b = texture2D(tB, u).rgb; gl_FragColor = vec4(mix(a * uTag * 1.7, b * .75, uN), 1.); return; }
  if (l == 16) { float f = vC.r > .8 && vC.b < .2 && vC.g < .5 ? .8 + .2 * sin(uTime * 11. + vP.z * 9.) * sin(uTime * 7.3 + vP.y * 5.) : 1.; gl_FragColor = vec4(vC * vG * 127. * uAn * f * .8, 1.); return; }
  if (l == 18) { vec4 t = texture2D(tA, vU); if (t.a < .45) discard; c = t.rgb * vC; vec3 q = texture2D(tN, vU).rgb; r = q.b; vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 a = cross(dy, N), b = cross(N, dx), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float k = max(dot(T, T), dot(B, B)); if (k > 0.) { k = inversesqrt(k); n = normalize(N + (T * (q.x * 2. - 1.) + B * (q.y * 2. - 1.)) * k * .9); } }
  else { vec3 w = abs(N); vec2 u = w.y > w.x && w.y > w.z ? vP.xz : w.x > w.z ? vP.zy : vP.xy; if (l == 7 && w.y <= max(w.x, w.z)) u = u.yx; u *= mass(l); c = texture(sA, vec3(u, float(l))).rgb * vC; vec3 q = texture(sB, vec3(u, float(l))).rgb; r = q.b; vec2 t = q.xy * 2. - 1.; if (l != 14) n = normalize(N + (w.y > w.x && w.y > w.z ? vec3(t.x, 0., t.y) : w.x > w.z ? vec3(0., t.y, t.x) : vec3(t, 0.)) * .8); }
  vec3 d, m; if (vD.a > .5) { d = texture2D(tL, vec2(vU.x * .5, vU.y)).rgb; m = texture2D(tL, vec2(vU.x * .5 + .5, vU.y)).rgb; } else { d = vD.rgb; m = vM.rgb; }
  vec3 li = mix(d * d * uTag, m * m, uN) * 4. + .012; float g = vG; r = clamp(mix(r, .06 + r * .14, g), .04, 1.);
  // das Grobe steckt im vorberechneten Licht, die feine Struktur hellt und dunkelt nach
  li *= 1. + clamp(dot(n - N, normalize(vec3(.35, .8, .45))), -.5, .5) * .8;
  vec3 R = reflect(V, n); float F = .04 + (1. - r) * .96 * pow(1. - max(dot(-V, n), 0.), 5.); if (dot(R, N) < 0.) R = reflect(R, N);
  vec3 a = (uMax - vW) / R, b = (uMin - vW) / R, k = max(a, b); float t = min(min(k.x, k.y), k.z); vec3 e = min(textureLod(uEnv, vW + R * t - uEnvP, r * 6.5).rgb, vec3(6.));
  gl_FragColor = vec4(c * li + e * F * uSp * (1. - r * .55), 1.); }`;
const LEUTE = { m2: 'Der Verkäufer', f3: 'Die Verkäuferin' }; void LEUTE;
/** fertig gebaute Raeume */
const FERTIG = new Set(['wohnung', 'loft', 'huette', 'mode', 'waffen', 'cafe', 'markt']);
/** Raumart je Haus */
const HAUS = { dach: ['wohnung', 'stadt'], loft: ['loft', 'stadt'], meer: ['loft', 'meer'], hof: ['huette', 'hain'], firn: ['huette', 'schnee'], nova: ['loft', 'nova'] };
export class Raum {
  constructor(W) {
    this.W = W; this.an = null; this.bau = new Map(); this.leer = new Map(); W.raum = this;
    const ort = (typ, n, u, k, c, x, z, d = 1, o = {}) => { if (!FERTIG.has(typ === 'wohn' ? 'wohnung' : typ)) return; const p = { x, z }, g = M.groundH(x, z); M.pushOut(p, .5, g + .1, g + 1.7); W.shops.push({ x: p.x, z: p.z, k, typ, n, u, c, d, ...o }); };
    const B = M.TOWNS[1], bx = (B.XS[1] + B.XS[2]) / 2, bz = B.ZS[2] + 8.6;
    ort('cafe', 'Café Salz', 'Café', 'C', '#f0c27a', 45, 208.6); ort('cafe', 'Zum Anker', 'Café', 'C', '#f0c27a', 135, 402, -1); ort('cafe', 'Café Brisa', 'Café', 'C', '#f0c27a', bx, B.ZS[1] + 8.6);
    ort('markt', 'Frisch', 'Supermarkt', 'F', '#8fe08a', -45, 278.6); ort('markt', 'Frisch', 'Supermarkt', 'F', '#8fe08a', 315, 278.6); ort('markt', 'Frisch', 'Supermarkt', 'F', '#8fe08a', bx + 60, B.ZS[1] + 8.6);
    [[-225, 138.6], [-45, 138.6], [135, 138.6], [225, 278.6], [-315, 332, -1], [45, 332, -1], [-135, 278.6], [315, 402, -1]].forEach(([x, z, d], i) => ort('wohn', ['Wohnung Nummer 7', 'Wohnung Nummer 12', 'Wohnung Nummer 3', 'Wohnung Nummer 21', 'Wohnung Nummer 5', 'Wohnung Nummer 9', 'Wohnung Nummer 16', 'Wohnung Nummer 18'][i], 'Tür steht offen', 'T', '#b8c4cc', x, z, d, { nr: i, still: 1 }));
  }
  /** was hinter dieser Tuer liegt: [Raum, Ausblick] */
  art(s) { const a = this.art_(s); return a && FERTIG.has(a[0]) ? a : null; }
  art_(s) { return s.typ === 'haus' ? HAUS[s.h.id] : s.typ === 'cafe' ? ['cafe', 'strasse'] : s.typ === 'markt' ? ['markt', 'strasse'] : s.typ === 'kleid' ? ['mode', 'strasse'] : s.typ === 'waffe' ? ['waffen', 'strasse'] : s.typ === 'wohn' ? [s.nr % 3 === 2 ? 'loft' : 'wohnung', 'stadt'] : null; }
  async laden(n, b) {
    const T = this.T ||= (async () => { const [a, nn, sA, sB] = await Promise.all([tex('moebel_c.webp', 1), tex('moebel_n.webp'), arrayTex(D + 'flaechen_a.webp', 16, this.W.e.q.small ? 256 : 512, true, 8), arrayTex(D + 'flaechen_b.webp', 16, this.W.e.q.small ? 256 : 512, false, 4)]); return { a, nn, sA, sB }; })(); T.catch(() => { this.T = null; });
    const holen = async () => { const [j, buf, l] = await Promise.all([fetch(D + n + '.json').then(r => r.json()), fetch(D + n + '.bin').then(r => { if (!r.ok) throw new Error('Raum fehlt'); return r.arrayBuffer(); }), tex(n + '_l.webp')]), g = new THREE.BufferGeometry(), N = j.n, ib = new THREE.InterleavedBuffer(new Uint16Array(buf, 0, N * 14), 14), i8 = new THREE.InterleavedBuffer(new Int8Array(buf, 0, N * 28), 28), u8 = new THREE.InterleavedBuffer(new Uint8Array(buf, 0, N * 28), 28); void i8; l.anisotropy = 2;
      const pos = new Float32Array(N * 3), q = ib.array; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = j.lo[k] + q[i * 14 + k] / 65535 * j.ext[k]; const sl = (o, T_, w) => { const s = new T_(N * w), a = T_ === Int8Array ? i8.array : u8.array; for (let i = 0; i < N; i++) for (let k = 0; k < w; k++) s[i * w + k] = a[i * 28 + o + k]; return s; }; const uv = new Uint16Array(N * 2); for (let i = 0; i < N; i++) { uv[i * 2] = q[i * 14 + 12]; uv[i * 2 + 1] = q[i * 14 + 13]; }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(sl(8, Int8Array, 4), 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(sl(12, Uint8Array, 4), 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(sl(16, Uint8Array, 4), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(sl(20, Uint8Array, 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(N > 65535 ? new Uint32Array(buf, N * 28, j.i) : new Uint16Array(buf, N * 28, j.i), 1)); return { j, g, l }; };
    const p = this.bau.get(n) || holen(); this.bau.set(n, p); p.catch(() => this.bau.delete(n)); const [r, t, bl] = await Promise.all([p, T, r_blick(b)]); return { ...r, t, bl };
  }
  mat() {
    return this.m ||= new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: { tL: { value: null }, tA: { value: null }, tN: { value: null }, tB: { value: null }, sA: { value: null }, sB: { value: null }, uEnv: G.uEnv, uEnvP: G.uEnvP, uMin: { value: new THREE.Vector3() }, uMax: { value: new THREE.Vector3() }, uTag: { value: new THREE.Color(1, 1, 1) }, uN: { value: 0 }, uAn: { value: 1 }, uSp: { value: 1 }, uTime: G.uTime } });
  }
  async rein(s) {
    const W = this.W, P = W.player, art = this.art(s); if (this.an || this.lad || !art) return; if (W.mis.cur || W.side.street.r || W.job || W.resp || W.title || P.dead || P.car) return W.hud.toast('Gerade nicht, du hast zu tun.'); if (W.act.level) return W.hud.toast('Erst die Inselwacht abhängen.');
    this.lad = 1; W.control = false; W.hud.hint(null); W.audio.door(); W.hud.fade(1, .3); const w = new Promise(r => setTimeout(r, 330)); let q; try { [q] = await Promise.all([this.laden(...art), w]); } catch (x) { console.error(x); this.lad = 0; W.control = true; W.hud.fade(0, .3); return W.hud.toast('Die Tür klemmt. Versuch es gleich noch einmal.'); }
    this.lad = 0; if (W.title || W.mis.cur || P.dead) { W.control = !W.title; W.hud.fade(0, .3); return; } const j = q.j, m = this.mat(), u = m.uniforms, x = s.x, z = s.z, tag = { ...s, vor: { x: P.x, z: P.z, yaw: P.yaw } };
    u.tL.value = q.l; u.tA.value = q.t.a; u.tN.value = q.t.nn; u.sA.value = q.t.sA; u.sB.value = q.t.sB; u.tB.value = q.bl; u.uMin.value.set(x - j.w / 2, Y, z - j.d / 2); u.uMax.value.set(x + j.w / 2, Y + j.h, z + j.d / 2);
    const mesh = new THREE.Mesh(q.g, m); mesh.position.set(x, Y, z); mesh.frustumCulled = false; mesh.layers.enable(1); W.e.scene.add(mesh); const K = [], box = (a, b, c, d, y0, y1) => K.push(M.addBox(x + a, z + b, x + c, z + d, Y + y0, Y + y1)), w2 = j.w / 2, d2 = j.d / 2; box(-w2 - 2, -d2 - 2, -w2, d2 + 2, -1, 9); box(w2, -d2 - 2, w2 + 2, d2 + 2, -1, 9); box(-w2, -d2 - 2, w2, -d2, -1, 9); box(-w2, d2, w2, d2 + 2, -1, 9); box(-w2, -d2, w2, d2, j.h, j.h + 2); for (const b of j.boxes) box(b[0], b[1], b[2], b[3], 0, b[4]);
    this.an = { s: tag, j, mesh, K, art: art[0], x, z, leute: [], beute: 0 }; M.INNEN.y = Y; for (const [t, a, b, yw] of j.leute) if (s.typ !== 'haus' && s.typ !== 'wohn') { const h = W.humans.add(new Human(t, x + a, Y, z + b, yw)); h.still = 1; this.an.leute.push(h); }
    this.W.act.clear?.(); { let E = [0, 1.5]; for (const q of [[0, 3], [0, 2.7], [-1.3, 2.7], [1.3, 2.7], [-2, 2.6], [2, 2.6], [0, 2.3], [-1.2, 2.2], [1.2, 2.2]]) if (Math.abs(q[0]) < w2 - 1 && !M.pushOut({ x: x + q[0], z: z + d2 - q[1] }, .4, Y + .2, Y + 1.5) && !M.pushOut({ x: x + q[0], z: z + d2 - q[1] + 1 }, .25, Y + .2, Y + 1.5)) { E = q; break; } P.place(x + E[0], z + d2 - E[1], Math.PI, Y + .5); } W.cam3.snap(); this.zeig(1); W.control = true; W.hud.fade(0, .45); W.hud.gebiet?.(s.n); if (!this.hin) { this.hin = 1; W.hud.toast('Geh zur Tür, um wieder hinauszugehen.', 4); }
  }
  /** Aussenwelt aus- und wieder einblenden */
  zeig(an) {
    const W = this.W, e = W.e; document.body.classList.toggle('drin', !!an); if (an) { const S = e.sky, F = W.fx, da = new Set([this.an.mesh, S.light, S.light.target, S.hemi, F.cm, F.m, F.spot, F.spot.target, F.point, F.blue, ...Object.values(W.humans.pools).flatMap(p => [p.m, p.s?.m])]); for (const o of W.humans.extra || []) da.add(o); this.weg = e.scene.children.filter(o => o.visible && !da.has(o) && !o.userData.innen); for (const o of this.weg) o.visible = false; e.innen = this; e.spiegel.full = 1; e.spiegel.f = 0; this.sp = 3; this.ls = e.sky.sr; } else { for (const o of this.weg || []) o.visible = true; this.weg = null; e.innen = null; e.spiegel.full = 1; e.spiegel.f = 0; e.sky.envT = -99; W.e.props.last.x = 1e9; }
  }
  weg_() { const a = this.an; if (!a) return; for (const b of a.K) b.off = true; aufraeumen(a.K); this.W.e.scene.remove(a.mesh); for (const h of a.leute) this.W.humans.remove(h); this.an = null; M.INNEN.y = 0; this.zeig(0); }
  raus(schnell) {
    const W = this.W, P = W.player, a = this.an; if (!a) return; const zur = () => { if (this.an !== a) return; this.weg_(); const v = a.s; P.place(v.x, v.z, v.d === -1 ? Math.PI : 0); W.cam3.snap(); }; if (schnell) return zur(); W.control = false; W.hud.hint(null); W.audio.door(); W.hud.fade(1, .28); W.later(.32, () => { zur(); W.control = true; W.hud.fade(0, .45); W.save(0); if (a.alarm) W.later(.6, () => { W.act.noPolice || W.act.crime(2, 3); W.hud.toast('Jemand hat die Inselwacht gerufen!', 4); }); });
  }
  update(dt) { const a = this.an, W = this.W, P = W.player; if (!a) return; if (P.car || P.y < Y - 30 || P.y > Y + 30) return this.weg_(); if (W.mis.cur && !W.resp || W.title) return this.raus(1); I.fire = false; if (P.weapon) I.fireH = false; for (const h of a.leute) { h.t = h.t || 0; const d = dist2(h.x, h.z, P.x, P.z); if (h.anim !== 'cower') h.lookY = d < 5 ? clamp(Math.atan2(P.x - h.x, P.z - h.z) - h.yaw, -.9, .9) : 0; } }
  /** Licht im Raum: je Bild vor dem Zeichnen */
  licht(dt) {
    const e = this.W.e, a = this.an, u = this.m.uniforms, n = G.uNight.value, S = e.sky, L_ = S.light, w = G.uWarm.value, zu = a.art === 'waffen' || a.art === 'markt' || a.art === 'mode'; u.uN.value = zu ? 0 : clamp(n * 1.25); u.uTag.value.setRGB(1, 1 - w * .22, 1 - w * .48).multiplyScalar(zu ? 1 : (1 - w * .25) * (a.art === 'loft' ? .74 : 1)); u.uAn.value = zu || a.art === 'cafe' ? 1 : .12 + .88 * clamp(n * 1.25); if (zu) u.uTag.value.setRGB(1, 1, 1);
    const N = u.uN.value; L_.color.setRGB(1, .93 - N * .14, .82 - N * .3); L_.intensity = 1.5 - N * .55; const f = e.focus, d = zu || N > .5 ? [.25, 1, .35] : [-.75, .8, .2], l = Math.hypot(...d); L_.target.position.copy(f); L_.position.set(f.x + d[0] / l * 200, f.y + d[1] / l * 200, f.z + d[2] / l * 200); S.hemi.color.setRGB(1, .95, .88); S.hemi.intensity = .85 - N * .4; e.scene.environmentIntensity = .35; void dt;
  }
  /** was man hier tun kann */
  nahe(P) {
    const a = this.an, W = this.W, s = a.s; let b = null, bd = 1.25; for (const [k, x, z] of a.j.spots) { const d = dist2(a.x + x, a.z + z, P.x, P.z); if (d < bd && (b = this.tat(k, s) || b)) { if (b.k === k || !b.k) b.k = k; bd = d; } } return b; void W;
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
    if (k === 'kasse' && P.weapon && !(s.shut > W.time)) return { t: 'Kasse ausrauben', f: () => this.raub(s) }; void a; return null;
  }
  umzug() { const W = this.W, P = W.player, a = this.an; P.yaw = Math.atan2(a.x - P.x, a.z - P.z); P.h.yaw = P.yaw; W.laden.open('kleid', a.s); }
  such(s, k, t) { const W = this.W, a = this.an, id = s.n + k; if (s.typ !== 'wohn' || (this.leer.get(id) || -1) > W.time) return null; return { t, f: () => { this.leer.set(id, W.time + 900); const n = 15 + Math.round(Math.random() * 14) * 5; W.cash += n; W.audio.coin(); if (Math.random() < .3) { a.alarm = 1; W.hud.toast(`${euro(n)} gefunden. Aber da war ein Geräusch im Treppenhaus …`, 4); } else W.hud.toast(`${euro(n)} gefunden.`); W.save(0); } }; }
  raub(s) { const W = this.W, a = this.an, n = 240 + Math.round(Math.random() * 30) * 10, o = W.shops.find(q => q.x === s.x && q.z === s.z) || s; o.shut = s.shut = W.time + 420; a.alarm = 1; for (const h of a.leute) { h.anim = 'cower'; h.lookY = 0; } W.hud.toast('„Schon gut, nimm alles!“', 3); W.audio.alert(); W.later(1.2, () => { W.cash += n; W.audio.coin(); W.hud.toast(`${euro(n)} aus der Kasse. Raus hier!`, 4); W.save(0); }); }
}
const BL = new Map(); function r_blick(b) { const p = BL.get(b) || tex('blick_' + b + '.webp', 1).catch(() => { BL.delete(b); return new THREE.DataTexture(new Uint8Array([150, 180, 210, 255]), 1, 1); }).then(t => { t.needsUpdate = true; return t; }); BL.set(b, p); return p; }
function aufraeumen(K) { M.boxWeg(K); }
void L; void damp;
