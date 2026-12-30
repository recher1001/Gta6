// Innenraum der Autos: Armaturenbrett, Anzeigen, Mittelkonsole, Lenkrad und Sitze entstehen aus Formeln, nicht aus Dateien.
// Leder, Stoff, Holz, Carbon und die leuchtenden Anzeigen rechnet das Material selbst aus und braucht dafuer keine eigene Textur.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { patch } from './materials.js';
import { Pool } from './props.js';
import { clamp, frisch } from './util.js';
// Masse je Modell: Lenkrad (Hoehe, Laenge), Sitz (Unterkante, Mitte), halbe Breite, Rueckbank (Abstand, 0 = keine), Spiegel (Hoehe, Laenge), Zierleiste
const HOLZ = 4, CARBON = 5, ALU = 6;
const MASS = { sedan: [.89, .29, .44, -.21, .7, -.8, 1.31, .088, ALU], compact: [.88, .39, .43, -.11, .66, -.8, 1.36, .318, CARBON], suv: [1.03, .34, .54, -.16, .73, -.92, 1.62, .378, HOLZ], muskel: [.89, -.04, .28, -.54, .74, 0, 1.2, -.132, ALU], limo: [.93, .52, .44, .02, .72, -.8, 1.37, .378, HOLZ], van: [1.06, 1.36, .49, 1.09, .74, 0, 1.99, 1.278, ALU], pickup: [1.07, .51, .62, .01, .74, 0, 1.72, .578, ALU], gelaende: [1.3, .26, .76, -.24, .75, -.92, 1.93, .618, CARBON],
  komet: [.77, .18, .16, -.32, .72, 0, 1.06, -.032, CARBON], perle: [.86, -.14, .28, -.64, .64, 0, 1.17, .068, HOLZ], monarch: [.92, -.04, .28, -.54, .75, 0, 1.23, -.172, HOLZ], titan: [1.36, .46, .8, -.04, .8, -.92, 1.93, .388, CARBON] };
MASS.taxi = MASS.police = MASS.sedan;
export const hatKabine = k => !!MASS[k];
// ---- Teile aus Blender (tools/make_innenteile.py): Ort, Normale, Farbe mit Umgebungsschatten, Material [Rauheit, Metall, -, Muster], uv
// Muster: 0 glatt, 1 Leder dunkel, 2 Leder in Wagenfarbe, 3 Stoff, 4 Holz, 5 Carbon, 6 gebuerstet, 7 Steppleder, 8 Tacho, 9 Bildschirm, 10 Lichtband
const TEILE = {}, b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/** laedt neben dem Rest der Stadt her; ohne die Datei bleiben die einfachen Einbauten im Wagen */
export const teileDa = fetch(frisch('assets/innenteile.json')).then(r => { if (!r.ok) throw new Error('Innenteile fehlen'); return r.json(); }).then(j => { for (const k in j) { const t = j[k], q = new Uint16Array(b64(t.p).buffer), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = t.lo[i % 3] + q[i] / 65535 * t.ext[i % 3]; TEILE[k] = { p, n: new Int8Array(b64(t.n).buffer), c: b64(t.c), m: b64(t.m), u: new Uint16Array(b64(t.u).buffer), x: new Uint16Array(b64(t.x).buffer) }; } return true; }).catch(x => { console.warn('Innenteile', x); return false; });
export const teil = k => TEILE[k];
/** Teile an ihren Platz stellen: [Name, x, y, z, Streckung in x]; zier: Muster der Zierleiste; ao(y) dunkelt zum Boden hin ab */
export function giessen(L, zier = 4, ao = () => 1) {
  let n = 0, k = 0; for (const [t] of L) { n += TEILE[t].p.length / 3; k += TEILE[t].x.length; } const p = new Float32Array(n * 3), N = new Int8Array(n * 4), uv = new Uint16Array(n * 2), c = new Uint8Array(n * 4), m = new Uint8Array(n * 4), ix = new (n > 65535 ? Uint32Array : Uint16Array)(k); let o = 0, q = 0;
  for (const [t, X, Y, Z, sx = 1] of L) { const T = TEILE[t], l = T.p.length / 3; N.set(T.n, o * 4); uv.set(T.u, o * 2); c.set(T.c, o * 4); m.set(T.m, o * 4); for (let i = 0; i < l; i++) { const e = (o + i) * 4, y = T.p[i * 3 + 1] + Y; p[(o + i) * 3] = T.p[i * 3] * sx + X; p[(o + i) * 3 + 1] = y; p[(o + i) * 3 + 2] = T.p[i * 3 + 2] + Z; c[e + 3] *= ao(y); if (m[e + 3] === 4 && zier !== 4) { m[e + 3] = zier; if (zier === ALU) { c[e] = c[e + 1] = 186; c[e + 2] = 192; m[e] = 86; m[e + 1] = 235; } } } for (const i of T.x) ix[q++] = i + o; o += l; }
  const g = new THREE.BufferGeometry(), B = THREE.BufferAttribute; g.setAttribute('position', new B(p, 3)); g.setAttribute('normal', new B(N, 4, true)); g.setAttribute('uv', new B(uv, 2, true)); g.setAttribute('aCol', new B(c, 4, true)); g.setAttribute('aMat', new B(m, 4, false)); g.setIndex(new B(ix, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
function kabineGeo(kind) {
  const [wy, wz, sy, zc, hw, rd, my, mz, zier] = MASS[kind], fl = sy - .12, alt = kind === 'muskel' || kind === 'van' || kind === 'pickup' || kind === 'gelaende' || kind === 'komet' || kind === 'perle' || kind === 'monarch' || kind === 'titan';
  const L = [[alt ? 'cockpit_alt' : 'cockpit', 0, wy, wz], ['pedale', 0, fl, wz], ['konsole', 0, sy + .2, wz], ['sitz', .37, sy, zc], ['sitz', -.37, sy, zc], ['spiegel', 0, my, mz]], flach = kind === 'sedan' || kind === 'compact' || kind === 'limo'; if (rd) L.push([flach ? 'bank_f' : 'bank', .4, sy, zc + rd], [flach ? 'bank_f' : 'bank', -.4, sy, zc + rd], ['bank_m', 0, sy, zc + rd]);
  return giessen(L, zier, y => clamp(.4 + .6 * (y - fl) / (wy - fl), .4, 1));
}
/** alte, einfache Sitze und Bretter aus dem Karosseriemodell nehmen (gilt nur fuer die Naehe) */
function leeren(kind) {
  const [wy, wz, sy, zc, hw, rd] = MASS[kind], g = A.geo[kind], P = g.attributes.position, C = g.attributes.aCol, ix = g.index.array, e = .015, neu = kind === 'komet' || kind === 'perle' || kind === 'monarch' || kind === 'titan', ho = neu ? .93 : .95, K = [[-hw - .02, wy - .2, wz + .05, hw + .02, wy + .035, wz + .56], [.17, wy - .19, wz - .11, .58, wy + .19, wz + .29], [-.095, sy - .04, zc - .06, .095, sy + .2, wz + .38]]; for (const s of [1, -1]) K.push(s > 0 ? [.11, sy - .01, zc - .46, .63, sy + ho, zc + .28] : [-.63, sy - .01, zc - .46, -.11, sy + ho, zc + .28]); if (rd) K.push([-.63, sy - .01, zc + rd - .46, .63, sy + .8, zc + rd + .28]);
  const F = new Set(['107,90,74', '47,49,52', '31,32,34', '29,30,32']), k = C.array, cs = C.itemSize, da = v => K.map(b => P.getX(v) > b[0] - e && P.getY(v) > b[1] - e && P.getZ(v) > b[2] - e && P.getX(v) < b[3] + e && P.getY(v) < b[4] + e && P.getZ(v) < b[5] + e), out = new ix.constructor(ix.length); let n = 0;
  const platte = i => { let y = 9, m = 0, z = -9, x = 0, h = 9; for (let j = 0; j < 3; j++) { const v = ix[i + j]; y = Math.min(y, P.getY(v)); m = Math.max(m, P.getY(v)); x = Math.max(x, Math.abs(P.getX(v))); z = Math.max(z, P.getZ(v)); h = Math.min(h, P.getZ(v)); } return m - y < .05 && y > sy + .15 && m < wy + .1 && x < hw + .3 && z < wz + .62 && !(z - h < .006 && z < zc - 1.4) && !(neu && h < (kind === 'komet' ? -.86 : zc - 1.5)); }; // alte Platte auf Hoehe der Fensterkante: darunter liegen jetzt Fussraum und Sitze; senkrechte Dreiecke ganz hinten sind die Schrift am Kennzeichen
  for (let i = 0; i < ix.length; i += 3) { const o = ix[i] * cs; if (Math.max(k[o], k[o + 1], k[o + 2]) < 125 && platte(i)) continue; if (F.has(k[o] + ',' + k[o + 1] + ',' + k[o + 2])) { const a = da(ix[i]), b = da(ix[i + 1]), c = da(ix[i + 2]); if (a.some((v, j) => v && b[j] && c[j])) continue; } out[n++] = ix[i]; out[n++] = ix[i + 1]; out[n++] = ix[i + 2]; } g.setIndex(new THREE.BufferAttribute(out.slice(0, n), 1));
}
const FARBE = 'vec3 polster(float k){ return k < .5 ? vec3(.052, .054, .060) : k < 1.5 ? vec3(.36, .155, .06) : k < 2.5 ? vec3(.62, .52, .39) : vec3(.20, .022, .026); }';
export function kabinenMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
  return patch(m, {
    vd: 'attribute vec4 aCol, aMat, aInst; varying vec4 vCol, vMat, vInst; varying vec3 vO, vNo; varying vec2 vT;', vp: 'vCol = aCol; vMat = aMat; vInst = aInst; vO = position; vNo = normal; vT = uv;',
    fd: `varying vec4 vCol, vMat, vInst; varying vec3 vO, vNo; varying vec2 vT; float gH = 0., gK = 0.; ${FARBE}
      float strich(float d, float w){ float a = fwidth(d); return 1. - smoothstep(w - a, w + a, d); }
      /* Rundinstrument: Kranz, Teilstriche, gefuellter Bogen, Zeiger */
      vec3 uhr(vec2 p, float v, vec3 F){ float r = length(p), a = atan(p.x, p.y), t = (a + 2.3) / 4.6; vec3 o = vec3(0.); float im = step(0., t) * step(t, 1.); o += vec3(.5, .56, .62) * strich(abs(r - .445), .008) * im; float s = abs(fract(t * 10. + .5) - .5) / 10. * 4.6 * r; o += vec3(.95) * strich(s, .007) * step(.36, r) * step(r, .43) * im; float s2 = abs(fract(t * 50. + .5) - .5) / 50. * 4.6 * r; o += vec3(.35) * strich(s2, .003) * step(.395, r) * step(r, .43) * im; o += F * step(t, v) * im * smoothstep(.27, .345, r) * step(r, .35) * .75; float an = v * 4.6 - 2.3; vec2 d = vec2(sin(an), cos(an)); float l = dot(p, d), q = abs(p.x * d.y - p.y * d.x); o += vec3(1., .22, .06) * strich(q, .011) * step(.08, l) * step(l, .4) * 1.5; o += vec3(.12) * strich(r, .075); return o; }
      vec3 tacho(vec2 u, float v){ vec2 p = (u - .5) * vec2(3.9, 1.); vec3 F = vec3(.12, .5, .75), o = uhr(p - vec2(-1.22, -.02), clamp(v, 0., 1.), F) + uhr(p - vec2(1.22, -.02), .14 + .7 * fract(v * 4.6), F); vec2 q = p; if (abs(q.x) < .66 && abs(q.y) < .4) { float z = floor((q.y + .4) / .16); vec2 f = vec2(q.x, fract((q.y + .4) / .16)); float len = .2 + .4 * fract(sin(z * 12.9) * 43.); o += vec3(.45, .5, .55) * step(abs(f.y - .5), .14) * step(abs(f.x), len * .8) * .55; o += vec3(.1, .8, .45) * strich(abs(length(q - vec2(0., .02)) - .3), .012) * .0; } return o; }
      vec3 navi(vec2 u, float v){ vec2 q = u; vec3 o = vec3(.012, .02, .03); if (q.x < .68) { vec2 w = vec2(-1., 1.) * (q - vec2(.34, .35)) * vec2(1.3, .75) * 150. + vW.xz * .9; vec2 g = abs(fract(w / 45.) - .5) * 45.; float n = vno(floor(w / 45.) * .37); o = mix(vec3(.02, .035, .045), vec3(.02, .05, .035), step(.55, n)); o = mix(o, vec3(.15, .18, .21), max(strich(22.5 - g.x, 2.6), strich(22.5 - g.y, 2.6))); vec2 c = q - vec2(.34, .35); c.x *= 1.75; o = mix(o, vec3(.05, .42, .95), strich(abs(c.x), .016) * step(0., c.y)); o = mix(o, vec3(1.), step(abs(c.x) * 2., .07 - abs(c.y + .02) * .9) * step(-.05, c.y)); } else { float z = (q.x - .7) / .28; o = vec3(.02, .024, .03); if (q.y > .5 && q.y < .92 && z > .08 && z < .92) o = mix(vec3(.75, .2, .1), vec3(.95, .55, .12), q.y * 2. - 1.) * (.45 + .4 * step(length(vec2(z - .5, (q.y - .71) * 2.)), .3)); float b = floor(z * 9.), h = .06 + .2 * abs(sin(uTime * (2.1 + b * .37) + b * 1.7)) ; if (q.y > .1 && q.y < .1 + h && fract(z * 9.) < .6 && z > 0. && z < 1.) o = vec3(.1, .65, .6); } if (q.y > .93) o = vec3(.03, .035, .045) + step(.35, fract(q.x * 9.)) * step(abs(q.y - .965), .012) * .3; return o * 1.15; }`,
    fc: `{ int pt = int(vMat.w + .5); vec3 c = pow(vCol.rgb, vec3(2.2)); gAO = vCol.a; vec3 a = abs(vNo); vec2 u = a.y > a.x && a.y > a.z ? vO.xz : a.x > a.z ? vO.zy : vO.xy; float D = length(vW - cameraPosition), k = smoothstep(4.5, .8, D); gK = k;
      if (pt == 1 || pt == 2 || pt == 7) { if (pt != 1) c *= polster(vInst.z); float n = vno(u * 330.), n2 = vno(u * 170. + 7.); gH = (n * .5 + n2 * .6) * .00035 * k; c *= 1. - .16 * k * (1. - smoothstep(.25, .6, n2)); c *= .9 + .2 * vno(u * 9.);
        if (pt == 7) { vec2 q = vec2(u.x + u.y, u.x - u.y) / .075, f = abs(fract(q) - .5); float s = .5 - max(f.x, f.y), kk = smoothstep(9., 2.5, D); gH += smoothstep(0., .2, s) * .0045 * kk; float along = f.x > f.y ? q.y : q.x; c *= mix(1., .55, (1. - smoothstep(.0, .07, s)) * kk); c = mix(c, vec3(.5, .44, .36), (1. - smoothstep(.012, .03, abs(s - .045))) * step(.4, fract(along * 11.)) * k * .5); } }
      else if (pt == 3) { float w = sin(u.x * 1900.) * sin(u.y * 1900.); c *= .8 + .35 * vno(u * 240.) + .12 * w * k; gH = vno(u * 420.) * .0008 * k; }
      else if (pt == 4) { float r = vno(vec2(vO.x * 3.2, vO.y * 34. + vO.z * 20.)) * 2.2 + vno(vec2(vO.x * 14., vO.y * 160.)) * .5; float l = .5 + .5 * sin(r * 11.); c = mix(vec3(.10, .036, .014), vec3(.30, .125, .045), l) * (.75 + .4 * vno(vec2(vO.x * 42., vO.y * 700.))); }
      else if (pt == 5) { vec2 q = u / .0065, i = floor(q), f = fract(q); float s = mod(i.x + i.y, 4.) < 2. ? 1. : 0.; float g = s > .5 ? sin(f.x * 3.1416) : sin(f.y * 3.1416); c = vec3(.014) + mix(.022, (s > .5 ? .055 : .022) * (.4 + .6 * g), k); }
      else if (pt == 6) { c *= .86 + .2 * vno(vec2(vO.x * 5., vO.y * 900.)); }
      if (vInst.w > .5) c = vec3(.009) + c * .05 + vec3(.09, .035, .012) * smoothstep(.55, .75, vno(u * 7.)); /* ausgebrannt */ diffuseColor.rgb = c; }`,
    fr: 'roughnessFactor = max(vMat.x / 255., .04); { int pt = int(vMat.w + .5); if (pt == 1 || pt == 2 || pt == 7) roughnessFactor += (vno(vO.xz * 26. + vO.y * 19.) - .5) * .16; }', fm: 'metalnessFactor = vMat.y / 255.;',
    fn: 'if (gK > 0. || gH != 0.) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 g = sign(dt) * (dFdx(gH) * r1 + dFdy(gH) * r2); normal = normalize(abs(dt) * normal - clamp(g, -abs(dt) * .8, abs(dt) * .8)); }',
    fe: `{ int pt = int(vMat.w + .5); float on = vInst.y; if (pt == 8 || pt == 9) { vec3 e = pt == 8 ? tacho(vT, vInst.x) : navi(vT, vInst.x); gEmit += e * on * mix(1.5, .8, uNight); }
      else if (pt == 10) { vec3 f = vInst.z < .5 ? vec3(.10, .62, .95) : vInst.z < 1.5 ? vec3(1., .42, .10) : vInst.z < 2.5 ? vec3(1., .66, .34) : vec3(1., .10, .07); gEmit += f * on * mix(.35, 1.5, uNight); diffuseColor.rgb *= .25; }
      if (vMat.x < 60.) { vec3 V = normalize(vW - cameraPosition), wn = inverseTransformDirection(normal, viewMatrix); float F = .04 + .96 * pow(max(1. - max(dot(-V, wn), 0.), 0.), 5.), me = vMat.y / 255.; gEmit += envRefl(vW, reflect(V, wn), vMat.x / 255. * .5) * mix(vec3(F * .45), diffuseColor.rgb * .55, me) * gAO; }
      /* Schein der Anzeigen auf Lenkrad, Haende und Konsole */ gEmit += diffuseColor.rgb * vec3(.35, .55, .75) * on * uNight * .5 * vCol.a * (.4 + .6 * max(0., -vNo.z)) * float(pt < 8); }`
  });
}
const _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), _c = new THREE.Matrix4(), NEIG = new THREE.Matrix4().makeRotationX(.46);
const form = k => k === 'taxi' || k === 'police' ? 'sedan' : k;
/** vor den Toepfen der Autos aufrufen: raeumt die alten Einbauten aus */
export function raeumeAus() { if (!TEILE.sitz) return; for (const k in MASS) if (A.geo[k] && !A.geo[k].leer) { leeren(k); A.geo[k].leer = 1; } }
export function kabinen(feld, scene) {
  if (!TEILE.sitz) return;
  const mat = kabinenMaterial(); mat.envMapIntensity = .5; for (const k in MASS) if (A.geo[k] && k === form(k)) { feld[k + '_i'] = new Pool(scene, kabineGeo(k), mat, 26, false); } feld.sport_i = new Pool(scene, giessen([['sport', -.005, .745, 1.043]]), mat, 26, false); feld.rad_i = new Pool(scene, giessen([['rad', 0, 0, 0]]), mat, 40, false);
}
const art = c => c.kr ??= c.kind === 'police' ? 0 : c.kind === 'taxi' ? 1 : c.kind === 'limo' ? 2 : Math.floor((c.col[0] * 37.7 + c.col[1] * 91.3 + c.col[2] * 53.9) * 7) % 4;
/** zeichnet den Innenraum; e = Lage der Karosserie */
export function kabine(p, c, e) {
  const k = form(c.kind), P = p[k + '_i']; if (!P) return; const an = c.hp > 0 && (c.driver || c.mode === 'player' || c.mode === 'rail') ? 1 : 0, v = Math.min(1, c.v / 62), z = art(c); const br = c.boom ? 1 : 0; P.add(e, v, an, z, br); const M = MASS[k]; if (!M) return;
  _a.fromArray(e).multiply(_b.makeTranslation(.37, M[0], M[1])).multiply(NEIG).multiply(_c.makeRotationZ(-(c.steer || 0) * 1.5)); p.rad_i.add(_a.elements, v, an, z, br);
}
/** Augen des Fahrers. Komet und Perle haben ein sehr flaches Dach: dort sitzt der Blick tiefer und weiter vorn, sonst verdeckt der Himmel die Strasse */
export const auge = c => { if (c.sitz) return c.sitz; const s = c.g.seat, k = c.kind === 'komet', p = c.kind === 'perle'; return [s[0], s[1] + (k || p ? .54 : .6), s[2] + (k ? .2 : p ? .28 : .1)]; };
