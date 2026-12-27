// Blick von draussen durch die Fenster in die Haeuser. Jeder Raum ist von allen vier Seiten mit Tiefe aufgenommen (tools/einblick.cjs); die Scheibe verfolgt den Blick in diese Aufnahme,
// Moebel und Waende verschieben sich deshalb wie in einem echten Zimmer. Gezeichnet werden nur Scheiben naher Haeuser, ein Zeichenaufruf je Raum und Haus.
import * as THREE from '../vendor/three.module.min.js';
import { G } from './materials.js';
import { props } from './city.js';
import { frisch } from './util.js';
/** Scheiben eines Hausmodells: senkrechte Flaechen aus Fensterglas; Deko, die auf einer Scheibe klebt, zaehlt nicht. a, b: links und rechts, u, o: unten und oben, t: Dreiecke */
export function scheiben(g) {
  const p = g.attributes.position.array, m = g.attributes.aMat.array, ix = g.index.array, L = new Map(), glas = i => { const a = m[i * 4], b = m[i * 4 + 1], e = m[i * 4 + 2]; return Math.abs(a - 13) < 3 && b > 80 && b < 115 || Math.abs(a - 28) < 3 && e === 3; };
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]]; if (!glas(a) || !glas(b) || !glas(c)) continue; const P = [a, b, c].map(i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]), u = P[1].map((v, k) => v - P[0][k]), v = P[2].map((q, k) => q - P[0][k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-6 || Math.abs(n[1] / l) > .1) continue; const w = Math.hypot(n[0], n[2]), nx = n[0] / w, nz = n[2] / w, d = P[0][0] * nx + P[0][2] * nz;
    const s = P.map(q => q[0] * nz - q[2] * nx), k = [nx.toFixed(1), nz.toFixed(1), d.toFixed(2), Math.min(...s).toFixed(1), Math.max(...s).toFixed(1)].join(), o = L.get(k) || L.set(k, { nx, nz, d, a: 1e9, b: -1e9, u: 1e9, o: -1e9, t: [] }).get(k); o.t.push(...P); for (let i = 0; i < 3; i++) { o.a = Math.min(o.a, s[i]); o.b = Math.max(o.b, s[i]); o.u = Math.min(o.u, P[i][1]); o.o = Math.max(o.o, P[i][1]); }
  }
  const F = [...L.values()].filter(f => f.b - f.a > .3 && f.o - f.u > .35);
  return F.filter(f => !F.some(q => q !== f && Math.abs(q.nx - f.nx) + Math.abs(q.nz - f.nz) < .1 && Math.abs(q.d - f.d) < .06 && q.a < f.a + .02 && q.b > f.b - .02 && q.u < f.u + .02 && q.o > f.o - .02 && (q.b - q.a) * (q.o - q.u) > (f.b - f.a) * (f.o - f.u) * 1.05));
}
/** Aufnahmen: Kasten, genauso wie in tools/einblick_raeume.cjs */
const KASTEN = {
  wohnung: [[-6.5, 0, -5], [6.5, 3, 5]], loft: [[-10, 0, -7], [10, 3, 7]], huette: [[-7.5, 0, -6], [7.5, 3, 6]], oben: [[-10, 3.3, -.4], [1, 7, 7]], halle: [[-5, 0, -9], [5, 3.4, 9]], salon: [[-14, 0, -9], [-5, 3.4, 2.2]], essen: [[5, 0, -9], [14, 3.4, 2.2]],
  festhalle: [[-8, 0, -12], [8, 9.4, 12]], kamin: [[-19, 0, -12], [-8, 4, .5]], tafel: [[8, 0, -12], [19, 4, .5]], bad: [[8, 0, .6], [19, 4, 12]]
};
/** Zimmer je Haus in Hauskoordinaten: x0, z0, x1, z1, Boden, Decke, Aufnahme. vor: Seite der Haustuer (-1 = -z, dann steht die Aufnahme verkehrt herum), ab: Abstand der Scheibe vor dem Glas, r: Halbmesser */
const HAUS = {
  haus_a: { vor: -1, ab: .045, r: 8, z: [[-6.5, -4.5, 4.5, 4.5, .3, 3.3, 'loft'], [-3.6, -5.6, 7, 3.4, 3.6, 6.7, 'oben']] },
  haus_b: { vor: -1, ab: .045, r: 8, z: [[-6.1, -4.3, 3.1, 4.3, .3, 3.2, 'huette'], [3.1, -3, 7.5, 3.4, .3, 3.2, 'huette'], [-6.2, -4.4, 3.1, 4.4, 3.5, 6.4, 'oben']] },
  haus_c: { vor: -1, ab: .045, r: 7, z: [[-5, -4, 5, 4.6, .3, 3, 'wohnung'], [-5.2, -4, 5.2, 4.6, 3.3, 6, 'oben']] },
  haus_d: { vor: -1, ab: .045, r: 8, z: [[-4.2, -6, 4.2, 6.5, .3, 3.45, 'loft'], [-4.2, -6, 4.2, 6.5, 3.5, 7.4, 'oben']] },
  villa: { vor: -1, ab: .056, r: 16, z: [[-14.2, -6.2, -4.2, 5.9, .35, 3.7, 'essen'], [-4.2, -6.2, 3.7, 5.9, .35, 3.7, 'halle'], [3.7, -6.2, 10.2, 5.9, .35, 3.7, 'salon'], [-8.2, -5.6, 2.8, 4.7, 4.2, 7.2, 'oben'], [2.8, -5.6, 13.8, 4.7, 4.2, 7.2, 'oben']] },
  inselvilla: { vor: -1, ab: .056, r: 34, z: [[-15.6, -9.5, -7, 9, .35, 3.7, 'essen'], [-7, -9.5, 7, 9, .35, 3.7, 'halle'], [7, -9.5, 15.6, 9, .35, 3.7, 'salon'], [-15.4, -9.3, 0, 8.8, 4.05, 7.45, 'oben'], [0, -9.3, 15.4, 8.8, 4.05, 7.45, 'oben']] },
  meervilla: { vor: -1, ab: .056, r: 26, z: [[-15.1, -5.2, -4, 7.9, .35, 3.6, 'essen'], [-4, -7.2, 5.4, 7.1, .35, 3.6, 'halle'], [5.4, -7.2, 15.1, 7.1, .35, 3.6, 'salon'], [-12.1, -6.5, .4, 7.8, 4.1, 7.4, 'oben'], [.4, -6.5, 13.5, 7.8, 4.1, 7.4, 'oben'], [1.1, -4.9, 10.9, 2.8, 7.9, 10.7, 'loft']] },
  palazzo: { vor: -1, ab: .056, r: 26, z: [[-17.1, -6.1, -8, 5.1, .35, 3.9, 'essen'], [-8, -8.1, 8, 7.1, .35, 3.9, 'halle'], [8, -6.1, 17.1, 5.1, .35, 3.9, 'salon'], [-17.1, -6.1, -8, 5.1, 4.3, 7, 'oben'], [-8, -8.1, 8, 7.1, 4.4, 8.2, 'oben'], [8, -6.1, 17.1, 5.1, 4.3, 7, 'oben'], [8.9, -5.8, 14.3, -.4, 8.5, 11, 'oben']] },
  schloss: { vor: 1, ab: .056, r: 34, z: [[-8.6, -12.2, 8.6, 16.8, 1, 16.4, 'festhalle'], [-19.2, -12.2, -8.6, 0, 1, 5, 'kamin'], [-19.2, 0, -8.6, 12.2, 1, 5, 'kamin'], [8.6, -12.2, 19.2, 0, 1, 5, 'tafel'], [8.6, 0, 19.2, 12.2, 1, 5, 'bad'], [-19.2, -12.2, -8.6, 12.2, 5.4, 9.4, 'oben'], [8.6, -12.2, 19.2, 12.2, 5.4, 9.4, 'oben'], [-33.2, -9.2, -19.2, 9.7, .8, 12.6, 'festhalle'], [19.2, -9.2, 33.2, 9.7, .8, 12.6, 'festhalle']] },
  // Palas (fuenf Geschosse, je zwei mal zwei Zimmer, im vierten der Thronsaal), Ritterhaus, Kemenate, Verbindungsbau, Torbau
  neuschwanstein: { vor: 1, ab: .012, r: 44, z: [...[[1.2, 5.4, ['kamin', 'tafel']], [6, 9.8, ['oben', 'kamin']], [10, 13.8, ['tafel', 'oben']], [20.2, 23.8, ['oben', 'oben']]].flatMap(([a, b, r]) => [[-38.2, -23, r[0]], [-23, -7.8, r[1]]].flatMap(([p, q, n]) => [[p, -9.8, q, 0, a, b, n], [p, 0, q, 9.8, a, b, n]])), [-38.2, -9.8, -7.8, 9.8, 14.8, 20, 'festhalle'], ...[1.4, 5.4, 9.2].flatMap((a, i) => [[-8.4, -14.7, 9.7, -7.2, a, a + 3.6, i % 2 ? 'oben' : 'kamin'], [-8.4, 8, 6.4, 14.7, a, a + 3.4, i % 2 ? 'kamin' : 'oben']]), [16.8, -13.2, 28.4, -7.4, 4.2, 8, 'tafel'], [27.8, -9.7, 37.2, 9.7, 1.6, 5.6, 'kamin'], [27.8, -9.7, 37.2, 9.7, 5.9, 9.8, 'oben']] }
};
const VS = `attribute vec4 aFen; attribute vec3 aLo, aHi; varying vec3 vP, vC, vW, vN, vWN; varying vec4 vF; flat varying vec3 vLo, vHi; void main(){ vP = position; vN = normal; vF = aFen; vLo = aLo; vHi = aHi; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; varying vec3 vP, vC, vW, vN, vWN; varying vec4 vF; flat varying vec3 vLo, vHi; uniform sampler2D tT, tN, tD; uniform samplerCube uEnv; uniform vec3 kLo, kHi, uSunCol; uniform float uVor, uNight, uWarm, uAn, uWeit, uDa, uDt;
vec3 I, E, U; float tief, halb, ab, zeile;
// Raumpunkt -> Bildpunkt der Aufnahme (xy) und Tiefe (z), 0 an der Scheibe, 1 an der Rueckwand
vec3 ort(vec3 p){ vec3 s = p - E; float z = dot(s, I), k = ab / (ab + z); return vec3(clamp(dot(s, U) * k / halb * .5 + .5, .002, .998), clamp((kHi.y - (E.y + s.y * k)) / (kHi.y - kLo.y), .004, .996), z / tief); }
vec2 tz(vec2 u){ return textureLod(tD, vec2(u.x, (u.y + zeile) * .25), 0.).rg; }
vec2 bild(vec2 u, float schicht){ return vec2((u.x + schicht) * .5, (u.y + zeile) * .25); }
void main(){
  float D = distance(vW, cameraPosition); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < smoothstep(uWeit - 9., uWeit, D)) discard;
  vec3 n = normalize(vN), V = normalize(vP - vC); float nv = max(dot(-V, n), .02);
  // Blick in den aufgenommenen Raum umrechnen: das Zimmer des Hauses wird auf den Kasten der Aufnahme gespannt
  vec3 m = vec3(uVor, 1., uVor), sz = (kHi - kLo) / (vHi - vLo), mi = (kHi + kLo) * .5, p = mi + (vP - (vLo + vHi) * .5) * sz * m, d = V * sz * m; p = clamp(p, kLo + .01, kHi - .01);
  I = -sign(n * m) * step(.5, abs(n)); I.y = 0.; U = vec3(-I.z, 0., I.x); zeile = abs(I.z) > .5 ? (I.z < 0. ? 0. : 1.) : I.x < 0. ? 2. : 3.; bool q = abs(I.x) > .5; tief = q ? kHi.x - kLo.x : kHi.z - kLo.z; halb = (q ? kHi.z - kLo.z : kHi.x - kLo.x) * .5; ab = tief * .9; E = mix(mi, mix(kHi, kLo, step(0., I)), abs(I)); E.y = kLo.y + 1.6;
  vec3 g = max((kHi - p) / d, (kLo - p) / d); float T = min(min(g.x, g.y), g.z), t0 = 0., t1 = T, sch = -1., dick = .5 / tief, korn = .6 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.00583715, .06711056)))); bool vor1 = true; vec3 o; // vorn kleine Schritte, leicht verwuerfelt gegen Treppen
  for (int i = 1; i <= SCHR; i++) {
    float f = min((float(i) - korn) / float(SCHR), 1.), t = T * f * (.35 + .65 * f); o = ort(p + d * t); vec2 z = tz(o.xy).rg; bool hin = o.z > z.r + .006;
    if (hin && vor1) { float a = t0, b = t; for (int j = 0; j < 5; j++) { float c = (a + b) * .5; vec3 w = ort(p + d * c); if (w.z > tz(w.xy).r + .006) b = c; else a = c; } vec3 w = ort(p + d * b); if (w.z - tz(w.xy).r < dick * 1.8) { t1 = b; sch = 0.; break; } }
    if (hin && o.z - z.r < dick * 1.8) { float a = t0, b = t; for (int j = 0; j < 5; j++) { float c = (a + b) * .5; vec3 w = ort(p + d * c); if (w.z - tz(w.xy).r < dick * 1.8) b = c; else a = c; } t1 = b; sch = 0.; break; } // Moebel gelten als knapp einen Meter tief, sonst franst ihre Rueckseite aus
    if (o.z > z.g + .006) { float a = t0, b = t; for (int j = 0; j < 5; j++) { float c = (a + b) * .5; vec3 w = ort(p + d * c); if (w.z > tz(w.xy).g + .006) b = c; else a = c; } t1 = b; sch = 1.; break; }
    vor1 = !hin; t0 = t; }
  o = ort(p + d * t1); if (sch < 0.) sch = o.z > tz(o.xy).r + dick ? 1. : 0.; float l = clamp(log2(D / 11.), 0., 3.); vec2 uv = bild(o.xy, sch); vec3 a = textureLod(tT, uv, l).rgb, b = textureLod(tN, uv, l).rgb; a *= a * 4.; b *= b * 4.; b = mix(a * vec3(.42, .3, .18), b, uDa); a = mix(b, a, uDt); // solange ein Bild noch laedt, springt das andere ein
  vec3 tag = vec3(1., 1. - uWarm * .22, 1. - uWarm * .48), c = mix(a * tag * .85, mix(b * .05, b * 1.9, uAn), uNight);
  // duenne Vorhaenge knapp hinter dem Glas, abwechselnd links und rechts
  float w = abs(vF.z), h = vF.w; if (h > 1.1) { vec3 sd = normalize(cross(vec3(0., 1., 0.), n)); float x = vF.x * w + dot(V, sd) / nv * .1, r = min(w * .17, .34), k = vF.z > 0. ? x : w - x; if (k < r && k > -.4) { float fa = .5 + .5 * sin(k * 52. + sin(k * 17.) * 1.5); vec3 st = vec3(.86, .83, .76) * (.62 + .38 * fa); vec3 li = mix(vec3(.62) * tag, mix(vec3(.02), vec3(.95, .66, .38), uAn), uNight); c = mix(c, st * li, .9 - .22 * fa); } }
  vec3 R = reflect(normalize(vW - cameraPosition), normalize(vWN)); float F = .05 + .9 * pow(1. - nv, 5.); vec3 e = min(textureLod(uEnv, R, 1.).rgb, vec3(4.)); gl_FragColor = vec4(c * vec3(.9, .97, .95) * (1. - F) + e * F, 1.); }`;
/** Bild als Textur; klein: halbe Groesse fuer schwache Geraete */
const farbe = async (n, k) => { const i = new Image(); i.src = frisch('assets/innen/ein/' + n + '.webp'); await i.decode(); const c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const t = new THREE.CanvasTexture(c); t.flipY = false; return t; };
/** Tiefe beider Schichten in ein Bild: rot das Sichtbare, gruen was dahinter liegt */
const tiefe = async n => { const i = new Image(); i.src = frisch('assets/innen/ein/' + n + '.webp'); await i.decode(); const c = document.createElement('canvas'), w = i.width / 2, h = c.height = i.height; c.width = i.width; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const a = x.getImageData(0, 0, 2 * w, h).data, o = new Uint8Array(w * h * 2); for (let k = 0; k < w * h; k++) { const q = (Math.floor(k / w) * 2 * w + k % w) * 4; o[k * 2] = a[q]; o[k * 2 + 1] = a[q + w * 4]; } const t = new THREE.DataTexture(o, w, h, THREE.RGFormat); t.needsUpdate = true; return t; };
export class Einblick {
  constructor(W, geo) {
    this.W = W; this.t = 0; this.raum = new Map(); this.haus = []; this.da = new Set(); this.teile = {};
    for (const k in HAUS) if (geo[k] && props[k]) { this.teile[k] = this.bau(k, geo[k]); for (const p of props[k]) this.haus.push({ k, p, m: null, an: Math.abs(Math.sin(p.x * 12.9 + p.z * 78.2)) < .88 || HAUS[k].r > 10 ? 1 : 0 }); }
  }
  /** Scheiben eines Haustyps nach Aufnahme sortiert zu Netzen zusammenfassen */
  bau(k, g) {
    const H = HAUS[k], G_ = {}; for (const f of scheiben(g)) {
      if (Math.max(Math.abs(f.nx), Math.abs(f.nz)) < .99) continue; const s = (f.a + f.b) / 2, x = f.nx * f.d + f.nz * s, z = f.nz * f.d - f.nx * s, y = (f.u + f.o) / 2, ix = x - f.nx * .5, iz = z - f.nz * .5, Z = H.z.find(q => ix > q[0] && ix < q[2] && iz > q[1] && iz < q[3] && y > q[4] && y < q[5] + .3); if (!Z) continue;
      const lo = [Z[0], Math.min(Z[4], f.u), Z[1]], hi = [Z[2], Math.max(Z[5], f.o), Z[3]]; if (Math.abs(f.nx) > .5) (f.nx > 0 ? hi : lo)[0] = x; else (f.nz > 0 ? hi : lo)[2] = z; // die Zimmerwand liegt genau an der Scheibe
      const o = G_[Z[6]] ||= { p: [], n: [], f: [], lo: [], hi: [] }; for (const q of f.t) { o.p.push(q[0] + f.nx * H.ab, q[1], q[2] + f.nz * H.ab); o.n.push(f.nx, 0, f.nz); o.f.push((q[0] * f.nz - q[2] * f.nx - f.a) / (f.b - f.a), (q[1] - f.u) / (f.o - f.u), (f.b - f.a) * (Math.round((f.a + f.b) / 2 / (f.b - f.a) - .25) % 2 ? 1 : -1), f.o - f.u); o.lo.push(...lo); o.hi.push(...hi); }
    }
    return Object.entries(G_).map(([r, o]) => { const b = new THREE.BufferGeometry(), a = (n, v, w) => b.setAttribute(n, new THREE.Float32BufferAttribute(v, w)); a('position', o.p, 3); a('normal', o.n, 3); a('aFen', o.f, 4); a('aLo', o.lo, 3); a('aHi', o.hi, 3); b.computeBoundingSphere(); return { r, g: b }; });
  }
  /** Aufnahme laden: Tiefe immer, von Tag und Nacht nur, was gerade gebraucht wird */
  hol(r) {
    let o = this.raum.get(r); if (!o) { o = { d: null, zeit: 0, t: { value: null }, n: { value: null }, dt: { value: 0 }, dn: { value: 0 }, laed: {} }; this.raum.set(r, o); tiefe(r + '_d').then(t => { o.d = t; }).catch(e => console.warn('Einblick fehlt', r, e.message)); }
    const N = G.uNight.value; for (const [a, soll] of [['t', N < .995], ['n', N > .003]]) { if (soll && !o[a].value && !o.laed[a]) { o.laed[a] = 1; farbe(r + '_' + a, this.W.e.qn === 'low' ? .5 : 1).then(t => { o[a].value = t; }).catch(e => console.warn('Einblick fehlt', r, e.message)); } else if (!soll && o[a].value) { o[a].value.dispose(); o[a].value = null; o.laed[a] = 0; } }
    o.dt.value = o.t.value ? 1 : 0; o.dn.value = o.n.value ? 1 : 0; return o;
  }
  mat(r, o, H, an) {
    const K = KASTEN[r], v = a => ({ value: new THREE.Vector3(...a) }); return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: { SCHR: { low: 20, mid: 36 }[this.W.e.qn] || 44 }, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { tT: o.t, tN: o.n, tD: { value: o.d }, uDt: o.dt, uDa: o.dn, uEnv: G.uEnv, uNight: G.uNight, uWarm: G.uWarm, uSunCol: G.uSunCol, kLo: v(K[0]), kHi: v(K[1]), uVor: { value: H.vor }, uAn: { value: an }, uWeit: { value: this.weit(H) } } });
  }
  /** ein winziges, leeres Netz haelt das Grafikprogramm am Leben. Sonst wuerde es mit dem letzten Haus geloescht und beim naechsten neu uebersetzt, das ruckelt */
  halter() { const q = this.W.e.qn; if (this.hq === q) return; this.hq = q; const alt = this.hm, o = { d: null, t: { value: null }, n: { value: null }, dt: { value: 0 }, dn: { value: 0 } }, k = Object.keys(HAUS)[0], m = this.hm = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), this.mat(Object.keys(KASTEN)[0], o, HAUS[k], 0)); m.scale.setScalar(1e-6); m.position.y = -500; m.name = 'halter'; m.frustumCulled = false; this.W.e.scene.add(m); if (alt) { this.W.e.scene.remove(alt); this.W.later(3, () => { alt.material.dispose(); alt.geometry.dispose(); }); } }
  weit(H) { return (this.W.e.qn === 'low' ? 34 : 48) + H.r; }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .25; this.halter(); const W = this.W, c = W.e.cam.position, drin = W.raum?.an, P = drin ? drin.s : c; this.uhr = (this.uhr || 0) + 1;
    for (const h of this.haus) {
      const p = h.p, H = HAUS[h.k], d = Math.hypot(p.x - P.x, p.z - P.z), nah = d < this.weit(H) + H.r && !p.off && !(drin && d < H.r + 12); // das eigene Haus steht beim Blick nach draussen nicht im Weg
      if (!nah) { if (h.m) { for (const m of h.m) { W.e.scene.remove(m); m.material.dispose(); } h.m = null; } continue; }
      const T = this.teile[h.k]; let fertig = true; for (const t of T) { const o = this.hol(t.r); o.zeit = this.uhr; if (!o.d || !o.t.value && !o.n.value) fertig = false; } if (h.m || !fertig) continue;
      h.m = T.map(t => { const m = new THREE.Mesh(t.g, this.mat(t.r, this.raum.get(t.r), H, h.an)); m.position.set(p.x, p.y, p.z); m.rotation.y = p.r; m.scale.setScalar(p.s); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.name = 'einblick'; W.e.scene.add(m); return m; });
    }
    for (const [r, o] of this.raum) if (o.d && this.uhr - o.zeit > 60) { o.d.dispose(); o.t.value?.dispose(); o.n.value?.dispose(); this.raum.delete(r); } // nach 15 Sekunden ohne Haus in der Naehe wieder freigeben
  }
}
