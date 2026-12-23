import * as THREE from 'three';
import { A } from './assets.js';
// Gemeinsame Uniforms aller Materialien
export const G = {
  uTime: { value: 0 }, uNight: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
  uFogD: { value: .00062 }, uLamp: { value: null }, uLampR: { value: new THREE.Vector4(-1400, 40, 1820, 460) }, uNoise: { value: null }, uCloud: { value: .5 }, uExposure: { value: 1 }, uHeight: { value: null }, uHeightR: { value: new THREE.Vector4(-1620, -1620, 3240, 3240) }, uCityY: { value: 2.4 }, uWind: { value: 1 }
};
export const SKY = /* glsl */`
uniform vec3 uSun, uZen, uHor, uSunCol; uniform float uTime, uNight, uCloud; uniform sampler2D uNoise;
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.); float s = max(dot(d, uSun), 0.);
  vec3 c = mix(uHor, uZen, 1. - exp(-h * 3.6)); c = mix(c, uHor * 1.12, exp(-h * 11.) * .6);
  c += uSunCol * (pow(s, 6.) * .09 + pow(s, 48.) * .22) * (1. - uNight * .85) * (1. - h * .45);
  return c;
}
vec3 fogColor(vec3 d){ d.y = max(d.y, .02); return skyBase(normalize(d)); }
float n2(vec2 p){ return texture2D(uNoise, p).r; }
float cloudD(vec2 p){ float t = uTime * .0011; float n = n2(p * .055 + t) * .52 + n2(p * .13 - t * 1.4) * .27 + n2(p * .31 + t * 2.) * .14 + n2(p * .74) * .07; return smoothstep(.62 - uCloud * .24, .86 - uCloud * .12, n); }
vec4 clouds(vec3 d){
  if (d.y < .015) return vec4(0.);
  vec2 p = d.xz / (d.y + .09) * 1.35; float a = cloudD(p); if (a < .003) return vec4(0.);
  float l = cloudD(p + uSun.xz * .16 / (abs(uSun.y) + .35)); float s = max(dot(d, uSun), 0.);
  float lit = exp(-l * 1.7) * .85 + .2; vec3 sh = mix(uZen, uHor, .5) * .72 + .02;
  vec3 c = mix(sh, (uSunCol * .82 + uHor * .35), lit * (1. - uNight * .8)); c += uSunCol * pow(s, 14.) * (1. - a) * .9 * (1. - uNight * .7);
  return vec4(c, a * smoothstep(.015, .16, d.y) * .93);
}`;
const COMMON_F = /* glsl */`
varying vec3 vW; uniform sampler2D uLamp; uniform vec4 uLampR; uniform float uFogD, uCityY;
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vno(vec2 p){ return texture2D(uNoise, p).r; }
vec3 lampLight(vec3 w, vec3 n){ vec2 u = (w.xz - uLampR.xy) / uLampR.zw; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec3(0.);
  float h = w.y - uCityY; return texture2D(uLamp, u).rgb * 1.9 * uNight * exp(-max(h - 4., 0.) * .28) * (.62 + .38 * abs(n.y)); }
float gAO = 1.; vec3 gEmit = vec3(0.);`;
let id = 0;
/** Haengt Welt-Nebel, Laternenlicht und eigene Schnipsel in ein Standardmaterial. */
export function patch(mat, o = {}) {
  const key = 'sw' + (id++); mat.customProgramCacheKey = () => key; mat.fog = false;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime, uWind;\n${o.vd || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vn || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vp || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n vec4 swp = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n swp = instanceMatrix * swp;\n#endif\n swp = modelMatrix * swp; vW = swp.xyz; ${o.vw || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define SW\n${SKY}\n${COMMON_F}\n${o.refl ? REFL : ''}\n${o.fd || ''}`)
      .replace('#include <map_fragment>', o.noMap ? '' : '#include <map_fragment>')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fc || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.fr || ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.fm || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fn || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.fe || ''}\n totalEmissiveRadiance += gEmit;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO; reflectedLight.directDiffuse *= mix(1., gAO, .35);
        { vec3 wn = inverseTransformDirection(normal, viewMatrix); reflectedLight.indirectDiffuse += lampLight(vW, wn) * diffuseColor.rgb * (1. - metalnessFactor * .8) * mix(1., gAO, .6); }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n { vec3 vd = vW - cameraPosition; float fd = length(vd); float fh = exp(-max(vW.y, 0.) * .006); float fa = 1. - exp(-pow(fd * uFogD * (.35 + .65 * fh), 1.25)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor(vd / fd), fa * ${o.fogK || '.94'}); }`);
    if (o.post) o.post(s);
  };
  return mat;
}
// Spiegelbild der Umgebung: Himmel, Wolken, vorbeiziehende Stadtsilhouette, Strasse
export const REFL = /* glsl */`
vec3 envRefl(vec3 p, vec3 R, float blur){
  vec3 S = skyBase(vec3(R.x, max(R.y, 0.), R.z)); if (R.y > .02) { vec4 cl = clouds(R); S = mix(S, cl.rgb, cl.a * .9); }
  float az = atan(R.x, R.z) * .1592; vec2 sh = p.xz * .0016; float sk = texture2D(uNoise, vec2(az * 3. + sh.x, sh.y + .13)).r * .3 + texture2D(uNoise, vec2(az * 9. + sh.x * 3., sh.y * 2.)).g * .16 - .12;
  float town = smoothstep(9., 3., p.y - uCityY); sk *= mix(.35, 1., town); float w = .012 + blur * .25; float b = smoothstep(sk + w, sk - w, R.y);
  float win = texture2D(uNoise, vec2(az * 26. + sh.x * 5., R.y * 5.)).b; vec3 bl = (uHor * .30 + uSunCol * .16) * mix(vec3(.62, .55, .46), vec3(.95, .88, .76), win) * mix(1., .25, uNight) + vec3(1., .66, .34) * step(.62, win) * uNight * .55;
  vec3 g = vec3(.115, .108, .1) * (dot(uHor, vec3(.33)) + dot(uSunCol, vec3(.33)) * .55); vec3 c = mix(S, bl, b); return mix(c, g, smoothstep(.0 + w, -.06 - w, R.y));
}`;
// Material fuer alle Blender-Modelle: Farbe, AO, Rauheit, Metall und Leuchtcode stecken in den Vertices
export function modelMaterial({ car = false, foliage = false, human = null, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side });
  const vd = `attribute vec4 aCol, aMat; varying vec4 vCol; varying vec4 vMat; ${human ? human.vd : 'attribute vec4 aInst; varying vec4 vInst;'}`;
  if (foliage) { m.map = A.tex.leaf; m.alphaTest = .42; m.alphaToCoverage = true; m.side = THREE.DoubleSide; }
  return patch(m, {
    refl: car, vd, vn: human ? human.vn : '', uniforms: human ? human.uniforms : {},
    vp: `vCol = aCol; vMat = aMat; ${human ? human.vp : 'vInst = aInst;'} ${foliage ? `{ vec3 ip = instanceMatrix[3].xyz; float k = smoothstep(.2, 6., position.y) * .16 + .02; float ph = uTime * 1.5 + ip.x * .3 + ip.z * .23; transformed.x += (sin(ph + position.y * .5) + .5 * sin(ph * 2.7 + position.x * 2.)) * k * uWind; transformed.z += cos(ph * .8 + position.x) * k * .7 * uWind; }` : ''}`,
    fd: `varying vec4 vCol, vMat; ${human ? human.fd : 'varying vec4 vInst;'}`,
    fc: `{ vec3 c = pow(vCol.rgb, vec3(2.2)); gAO = vCol.a; ${human ? human.fc : 'if (vMat.w > .5) c *= vInst.rgb;' + (car || foliage ? '' : ' if (vMat.x > 249.) { float a1 = vno(vec2((vW.x - vW.z) * .55, vW.y * .07)), a2 = vno(vec2((vW.x + vW.z) * .5, vW.y * .06 + .4)), n = vno(vW.xz * .8 + vW.y * .3); if (vMat.x > 252.5) { float r = fract(vW.y * 5.5 + n * .5 + a1 * .3); c *= (.62 + .5 * smoothstep(0., .3, r) - .22 * smoothstep(.7, 1., r)) * (.75 + .5 * a2); } else c *= .4 + 1.2 * smoothstep(.3, .7, a1 * .5 + a2 * .5) * (.7 + .6 * n); }')} diffuseColor.rgb ${foliage ? '*=' : '='} c; ${foliage ? 'if (vMat.w < .5) diffuseColor.rgb *= vInst.rgb;' : ''} }`,
    fr: 'roughnessFactor = max(vMat.x / 255., .04);', fm: 'metalnessFactor = vMat.y / 255.;',
    fn: foliage ? 'normal = normalize(vNormal);' : '',
    fe: human ? '' : foliage ? 'gEmit += diffuseColor.rgb * uSunCol * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * .5 * gAO * (1. - uNight);' : `{ int code = int(vMat.z + .5); if (code > 0) { float st = vInst.w; float lights = mod(st, 2.); float brake = mod(floor(st / 2.), 2.); float siren = mod(floor(st / 4.), 2.); float sig = floor(st / 8.);
      float n = smoothstep(.25, .6, uNight);
      if (code == 1) gEmit = vec3(1., .93, .8) * (.12 + 5. * lights); else if (code == 2) gEmit = vec3(1., .035, .03) * (.06 + 1.1 * lights + 4.5 * brake);
      else if (code == 3) gEmit = diffuseColor.rgb * n * 5.; else if (code == 4) gEmit = vec3(.05, .25, 1.) * siren * step(0., sin(uTime * 17.)) * 11.; else if (code == 5) gEmit = vec3(.05, .25, 1.) * siren * step(sin(uTime * 17.), 0.) * 11.;
      else if (code == 9) gEmit = vec3(1., .4, .08) * step(.3, sin(uTime * 4.)) * 4.;
      else { float on = float(code == 6 && sig == 0. || code == 7 && sig == 1. || code == 8 && sig == 2.); gEmit = diffuseColor.rgb * on * 5.; diffuseColor.rgb *= .18 + on; } } ${car ? `
      if (code < 1 || code > 2) { float rg = roughnessFactor, me = metalnessFactor; bool paint = vMat.w > .5; if (paint || rg < .42) { vec3 V = normalize(vW - cameraPosition), wn = inverseTransformDirection(normal, viewMatrix), R = reflect(V, wn); float nv = max(dot(-V, wn), 0.), F = .045 + .955 * pow(1. - nv, 5.);
        vec3 e = envRefl(vW, R, rg * .5) * gAO; if (paint) { float up = .5 + .5 * wn.y; gEmit += e * F * 1.05 + diffuseColor.rgb * e * (.12 + .4 * pow(1. - nv, 2.)); diffuseColor.rgb *= .9; float s = max(dot(R, uSun), 0.); gEmit += uSunCol * (pow(s, 1400.) * 22. + pow(s, 90.) * .22) * gAO * (1. - uNight * .8); }
        else gEmit += e * mix(vec3(F), diffuseColor.rgb, me) * (1. - rg) * .8; } }
      else { vec3 V = normalize(vW - cameraPosition), wn = inverseTransformDirection(normal, viewMatrix); float F = .05 + .95 * pow(1. - max(dot(-V, wn), 0.), 4.); gEmit += envRefl(vW, reflect(V, wn), .02) * F * .9; }` : ''} }`
  });
}
// Grashalme: laufen am Rand des Bewuchses weich aus, wiegen sich im Wind, Licht scheint durch
export const GR = { uGR: { value: 24 } };
export function bladeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide });
  return patch(m, { uniforms: GR, vd: 'attribute vec4 aInst; varying vec3 vC; varying float vH; uniform float uGR;', vn: 'objectNormal = vec3(0., 1., 0.);',
    vp: `{ vec3 ip = instanceMatrix[3].xyz; float d = distance(ip.xz, cameraPosition.xz); float k = smoothstep(uGR, uGR * .62, d); vH = position.y * 3.2; transformed.y *= k; float ph = uTime * 1.7 + ip.x * .35 + ip.z * .27; transformed.x += (sin(ph) + .4 * sin(ph * 2.9 + position.x * 4.)) * vH * vH * .035 * uWind; vC = aInst.rgb * mix(.42, 1.25, clamp(vH, 0., 1.)) * (.86 + .28 * fract(position.x * 7.3 + position.z * 3.1)); }`,
    fd: 'varying vec3 vC; varying float vH;', fc: 'diffuseColor.rgb = vC; gAO = mix(.5, 1., clamp(vH, 0., 1.));', fn: 'normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);',
    fe: 'gEmit += diffuseColor.rgb * uSunCol * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * .35 * gAO * (1. - uNight);' });
}
// Autoscheiben: getoent, durchsichtig, mit Spiegelung
export function glassMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: true, depthWrite: false, side: THREE.FrontSide }); m.premultipliedAlpha = true;
  return patch(m, { refl: true, vd: 'attribute vec4 aCol, aMat, aInst;', fogK: '0.', post: s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `{ vec3 V = normalize(vW - cameraPosition), wn = inverseTransformDirection(normal, viewMatrix), R = reflect(V, wn); float F = .06 + .94 * pow(1. - max(dot(-V, wn), 0.), 4.5); vec3 e = envRefl(vW, R, .01); float sp = pow(max(dot(R, uSun), 0.), 1200.) * 14.; gl_FragColor = vec4(e * F + uSunCol * sp * (1. - uNight * .8) + vec3(.006, .01, .011), clamp(.34 + F * .66, 0., 1.)); }`); } });
}
// Fassaden: Texture-Array, Fensterlicht bei Nacht
export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 }); m.defines = { USE_UV: '' };
  return patch(m, {
    uniforms: { fA: { value: A.tex.facA }, fB: { value: A.tex.facB } },
    vd: 'attribute vec4 aLay; attribute vec3 aTint; attribute float aSh; varying vec2 vU; flat varying vec4 vLay; varying vec3 vTint; varying vec3 vWN; varying float vSh;', vp: 'vU = uv; vLay = aLay; vTint = aTint; vWN = normal; vSh = aSh;',
    fd: 'uniform mediump sampler2DArray fA, fB; varying vec2 vU; flat varying vec4 vLay; varying vec3 vTint, vWN; varying float vSh; vec4 tB; float gGlass;',
    fc: `{ vec2 cell = floor(vU + .0001); float h = hash12(cell + floor(vLay.w + .5) * 13.); float L = floor((h < vLay.z ? vLay.y : vLay.x) + .5); vec3 a = texture(fA, vec3(vU, L)).rgb; tB = texture(fB, vec3(vU, L));
      float wall = 1. - smoothstep(.1, .4, tB.b); gGlass = smoothstep(.68, .9, tB.b); a *= mix(vec3(1.), vTint, wall); if (L < 1.5 && gGlass < .1 && wall < .5 && a.g > a.r * 1.45) { float hs = hash12(vec2(floor(vLay.w * .25 + .01), 3.)); float lu = a.g * 6.8; a = lu * (hs < .3 ? vec3(.05, .147, .112) : hs < .5 ? vec3(.07, .13, .2) : hs < .68 ? vec3(.19, .09, .045) : hs < .85 ? vec3(.42, .4, .34) : vec3(.22, .045, .035)); } float g = vno(vW.xz * .021 + vW.y * .017); a *= .86 + .26 * g; diffuseColor.rgb = a; gAO = vSh;
      if (gGlass > .01) { float h2 = hash12(cell * 7. + floor(vLay.w + .5) * 31.); float n = smoothstep(.3, .75, uNight); float on = (L > 20.5 || abs(L - 3.5) < .6 ? 1. : step(h2, .46)) * n; vec2 f = fract(vU); vec3 warm = mix(vec3(1., .62, .28), vec3(1., .84, .6), hash12(cell + 4.)); if (h2 < .05 && L < 20.5) warm = vec3(.45, .65, 1.); float body = .35 + .65 * smoothstep(.1, .75, f.y); float cur = L > 9.5 && L < 11.5 ? step(.35, hash12(floor(vU * vec2(L < 10.5 ? 3. : 4., 1.) + .0001) + h * 9.)) * .55 : 1.; gEmit = warm * gGlass * on * cur * body * (.35 + .55 * h); gEmit *= .5 + 5. * dot(a, vec3(.33)); if (L > 20.5 || abs(L - 3.5) < .6) gEmit = (a * 5.5 + .035) * vec3(1., .8, .55) * gGlass * n * (.7 + .5 * f.y); diffuseColor.rgb *= mix(1., .55, gGlass); } }`,
    fr: 'roughnessFactor = mix(.92, .3, gGlass);',
    fe: `if (gGlass > .02) { vec3 V = normalize(vW - cameraPosition); vec3 wn = inverseTransformDirection(normal, viewMatrix); vec3 R = reflect(V, wn); float F = .1 + .9 * pow(1. - max(dot(-V, wn), 0.), 4.); vec3 sk = skyBase(vec3(R.x, abs(R.y), R.z)); vec4 cl = clouds(R); sk = mix(sk, cl.rgb, cl.a * .85); float oc = smoothstep(-.12, .3, R.y + (vW.y - 6.) * .012); vec3 low = vec3(.2, .17, .14) * dot(uHor + uSunCol * .4, vec3(.33)); gEmit += mix(low, sk, oc) * F * gGlass * (.35 + .65 * smoothstep(9.5, 10., vLay.x) * step(vLay.x, 11.5) + .25) * vSh; }`,
    fn: `{ vec3 N = normalize(vWN); vec3 T = abs(N.y) > .97 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), N)); vec3 B = cross(N, T); vec2 t = tB.xy * 2. - 1.; t *= mix(1., .35, gGlass); vec3 w = normalize(T * t.x + B * t.y + N * sqrt(max(.05, 1. - dot(t, t)))); if (gGlass > .5) { vec2 q = floor(vU * vec2(3., 1.)); w = normalize(w + (vec3(hash12(q), hash12(q + 7.), hash12(q + 3.)) - .5) * .035); } normal = normalize((viewMatrix * vec4(w, 0.)).xyz); }`
  });
}
// Stadtboden und Strassen mit gestochen scharfen, berechneten Markierungen
export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  return patch(m, {
    uniforms: { gA: { value: A.tex.gndA }, gB: { value: A.tex.gndB } },
    vd: 'attribute vec4 aG; attribute vec2 aUV; varying vec4 vG; varying vec2 vU; varying vec3 vWN;', vp: 'vG = aG; vU = aUV; vWN = normal;',
    fd: `uniform mediump sampler2DArray gA, gB; varying vec4 vG; varying vec2 vU; varying vec3 vWN; vec4 tB; float gPaint; float wetR;
      float band(float x, float c, float w){ float a = fwidth(x) * .75 + .001; return smoothstep(w + a, w - a, abs(x - c)); }`,
    fc: `{ float L = floor(vG.x + .5), ty = floor(vG.y + .5); vec2 u = abs(vWN.y) > .5 ? vW.xz : vec2(vW.x + vW.z, vW.y); float sc = L == 0. ? .25 : .25; vec3 a = texture(gA, vec3(u * sc, L)).rgb; tB = texture(gB, vec3(u * sc, L)); if (L < .5 || L > 2.5 && L < 8.5) { vec2 u2 = mat2(.8, -.6, .6, .8) * u * sc * .73 + .37; float m2 = smoothstep(.38, .62, vno(u * .047 + .2)); a = mix(a, texture(gA, vec3(u2, L)).rgb, m2); tB = mix(tB, texture(gB, vec3(u2, L)), m2); }
      float mac = vno(vW.xz * .011) * .6 + vno(vW.xz * .043) * .4; a *= .78 + .42 * mac; if (L < .5) a *= vec3(1.16, 1.08, .97); gPaint = 0.; wetR = 0.;
      if (ty > .5) { float x = vU.x, s = vU.y, hw = vG.z, wear = smoothstep(.2, .55, vno(vW.xz * .19) * .6 + vno(vW.xz * .83) * .4 + .1);
        float tr = smoothstep(.55, .0, abs(abs(abs(x) - 2.) - .8)); a *= 1. - .1 * tr; a *= mix(1., .82, smoothstep(hw - .9, hw, abs(x)));
        if (ty == 1.) { float d = band(mod(s, 6.), 1.5, 1.5) * band(x, 0., .07); gPaint = max(d, band(abs(x), 3.75, .05) * step(.35, fract(s / 1.6)) * .0); }
        if (ty == 2.) { gPaint = step(.5, fract(x / 1.1 + .25)) * band(s, 1.6, 1.5) * step(abs(x), hw - .3); float aa = fwidth(x / 1.1) ; gPaint = smoothstep(.5 - aa, .5 + aa, abs(fract(x / 1.1) - .5) * 2.) * band(s, 1.7, 1.5) * step(abs(x), hw - .35); gPaint = max(gPaint, band(s, 4.1, .2) * step(x * vG.w, 0.) * step(abs(x), hw - .4)); }
        if (ty == 3.) { gPaint = max(band(mod(s, 9.), 1.5, 1.5) * band(x, 0., .06), band(abs(x), hw - .35, .07)); }
        if (ty == 4.) { gPaint = band(mod(s, 5.6), 2.8, .05) * step(abs(x), 2.); }
        if (ty == 5.) { gPaint = step(.5, fract((x + s) * .7)) * .9; a = mix(a, vec3(.02), .5); }
        a = mix(a, vec3(.78, .77, .72), gPaint * wear * .92); }
      diffuseColor.rgb = a; gAO = 1.; }`,
    fr: 'roughnessFactor = .93 - gPaint * .25;',
    fn: `{ vec2 t = (tB.xy * 2. - 1.) * (1. - gPaint * .7); vec3 N = normalize(vWN); vec3 T = abs(N.y) > .5 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), N)); vec3 B = abs(N.y) > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); normal = normalize((viewMatrix * vec4(normalize(T * t.x + B * t.y + N * .95), 0.)).xyz); }`
  });
}
export function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .97, metalness: 0 });
  return patch(m, {
    uniforms: { gA: { value: A.tex.gndA }, gB: { value: A.tex.gndB } },
    vd: 'attribute vec4 aW; varying vec4 vWt; varying vec3 vWN;', vp: 'vWt = aW; vWN = normal;',
    fd: `uniform mediump sampler2DArray gA, gB; varying vec4 vWt; varying vec3 vWN; vec2 tN;
      void lay(inout vec3 c, inout vec2 n, vec2 u, vec2 dx, vec2 dy, float L, float w){ if (w > .02) { vec3 a = textureGrad(gA, vec3(u, L), dx, dy).rgb; c += a * w; n += (textureGrad(gB, vec3(u, L), dx, dy).xy * 2. - 1.) * w; } }`,
    fc: `{ vec3 N = normalize(vWN); float n1 = vno(vW.xz * .037), n2x = vno(vW.xz * .0061), n3 = vno(vW.xz * .17); float slope = 1. - N.y;
      float sand = vWt.x, soil = vWt.y, ash = vWt.z; float rock = smoothstep(.15, .29, slope + (n1 - .5) * .22 + (n3 - .5) * .1); rock = max(rock, ash * smoothstep(.25, .6, ash + n1 - .3)); sand *= 1. - rock; soil *= (1. - rock) * (1. - sand); float rest = max(0., 1. - rock - sand - soil); float gr = smoothstep(.36, .6, n1 * .6 + n2x * .5 + (n3 - .5) * .15); 
      vec2 u = vW.xz * .22; vec2 u2 = mat2(.8, -.6, .6, .8) * u * .77 + .4; float m2 = smoothstep(.44, .56, vno(vW.xz * .0113 + .4)), m1 = 1. - m2; vec2 dx = dFdx(u), dy = dFdy(u); vec3 c = vec3(0.); tN = vec2(0.); lay(c, tN, u, dx, dy, 3., sand * m1); lay(c, tN, u, dx, dy, 4., rest * gr * m1); lay(c, tN, u, dx, dy, 5., rest * (1. - gr) * m1); lay(c, tN, u, dx, dy, 7., soil * m1);
      dx = dFdx(u2); dy = dFdy(u2); lay(c, tN, u2, dx, dy, 3., sand * m2); lay(c, tN, u2, dx, dy, 4., rest * gr * m2); lay(c, tN, u2, dx, dy, 5., rest * (1. - gr) * m2); lay(c, tN, u2, dx, dy, 7., soil * m2);
      if (rock > .02) { vec3 bw = pow(abs(N), vec3(4.)); bw /= bw.x + bw.y + bw.z; vec3 p = vW * .11; vec3 dX = dFdx(p), dY = dFdy(p); vec3 r = textureGrad(gA, vec3(p.xz, 6.), dX.xz, dY.xz).rgb * bw.y; if (bw.x > .05) r += textureGrad(gA, vec3(p.zy, 6.), dX.zy, dY.zy).rgb * bw.x; if (bw.z > .05) r += textureGrad(gA, vec3(p.xy, 6.), dX.xy, dY.xy).rgb * bw.z; r = mix(r * vec3(1.5, 1.32, 1.12), r * vec3(.9, .82, .85), ash); r *= .8 + .4 * sin(vW.y * .55 + n1 * 9.) * .5 + .2; c += r * rock; tN += (textureGrad(gB, vec3(p.xz, 6.), dX.xz, dY.xz).xy * 2. - 1.) * rock * 1.2; }
      float n4 = vno(vW.xz * .6), n5 = vno(vW.xz * .0021 + .3); c *= .62 + .75 * n2x; c = mix(c, c * vec3(1.12, .98, .74), smoothstep(.35, .7, n5)); c *= mix(vec3(1.), vec3(.55, .66, .5), smoothstep(.52, .7, n1 * .7 + n4 * .3) * rest * .8); c *= .86 + .28 * n4; c *= vec3(.92, .9, .86); float wet = smoothstep(.9, .1, vW.y); c *= mix(1., .5, wet); diffuseColor.rgb = c; gAO = vWt.w; }`,
    fn: 'normal = normalize((viewMatrix * vec4(normalize(vWN + vec3(tN.x, 0., tN.y) * .85), 0.)).xyz);'
  });
}
