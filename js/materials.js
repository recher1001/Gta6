import * as THREE from 'three';
import { A } from './assets.js';
// Gemeinsame Uniforms aller Materialien
export const G = {
  uTime: { value: 0 }, uNight: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
  uFogD: { value: .00098 }, uLamp: { value: null }, uLampR: { value: new THREE.Vector4(-1400, 40, 1820, 460) }, uNoise: { value: null }, uCloud: { value: .5 }, uStorm: { value: 0 }, uExposure: { value: 1 }, uHeight: { value: null }, uHeightR: { value: new THREE.Vector4(-1620, -1620, 3240, 3240) }, uCityY: { value: 2.4 }, uL2: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uWind: { value: 1 }, uSky: { value: null }, uWave: { value: null }, uSkyA: { value: new THREE.Vector4() }, uSkyE: { value: new THREE.Vector4(.1, .1, .2, 1) }, uWarm: { value: 0 }, uEnv: { value: null }, uEnvP: { value: new THREE.Vector3() }
};
export const SKY = /* glsl */`
uniform vec3 uSun, uZen, uHor, uSunCol; uniform float uTime, uNight, uCloud, uWarm, uStorm; uniform sampler2D uNoise; uniform mediump sampler2DArray uSky; uniform vec4 uSkyA, uSkyE;
// Himmelsfoto: uSkyA = Ebene a, Ebene b, Mischung, Sonnenrichtung; uSkyE = Sonnenhoehe im Foto a, b, im Spiel, Helligkeit
float skyV(float e, float p, float s){ s = clamp(s, p * .6, p * 1.7); return e < s ? e * p / s : p + (e - s) * (1. - p) / (1. - s); }
vec3 skyTex(vec3 d, float lod){
  float e = asin(clamp(d.y, 0., 1.)) * .63662, u = (atan(d.x, d.z) - uSkyA.w) * .159155 + .5;
  vec3 a = textureLod(uSky, vec3(u, clamp(1. - skyV(e, uSkyE.x, uSkyE.z), .002, .992), uSkyA.x), lod).rgb; if (uSkyA.z > .003) a = mix(a, textureLod(uSky, vec3(u, clamp(1. - skyV(e, uSkyE.y, uSkyE.z), .002, .992), uSkyA.y), lod).rgb, uSkyA.z);
  a = a * a * (.25 + .75 * a); a = min(a / (1.012 - a), vec3(9.)) * uSkyE.w;
  // Abendrot: Lila wird Rose und Gold, zum Horizont hin gluehend, oben bleibt es blau
  if (uWarm > .001) { float l = dot(a, vec3(.3, .5, .2)), h = exp(-max(d.y, 0.) * 3.4), z = .5 + .5 * dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4)); vec3 w = mix(vec3(.60, .90, 1.52), mix(vec3(1.62, .80, .80), vec3(1.75, .86, .36), z), h); a = mix(a, w * (l * mix(1.5, .82, z * z) + .05 + h * mix(.34, .2, z)), uWarm * mix(.88, .3, smoothstep(.8, 2.5, l))); }
  if (uNight > .01) { float l = dot(a, vec3(.3, .5, .2)), h = exp(-max(d.y, 0.) * 5.), m = pow(max(dot(normalize(d), uSun), 0.), 6.); a = mix(a, vec3(.42, .86, 1.72) * l * (1. + m * .7) + vec3(.004, .011, .030) + h * vec3(.020, .034, .062), uNight * .85); }
  if (uStorm > .01) a = mix(a, vec3(.80, .88, 1.) * (min(dot(a, vec3(.33)), 1.) * .3 + .3 * (1. - uNight * .93)), uStorm * .94);
  return a;
}
vec3 skyBase(vec3 d){ return skyTex(d, 2.); }
vec3 fogColor(vec3 d){ d.y = clamp(d.y, .03, .5); return skyTex(normalize(d), 5.); }
vec4 clouds(vec3 d){ return vec4(0.); }`;
const COMMON_F = /* glsl */`
varying vec3 vW; uniform sampler2D uLamp; uniform vec4 uLampR; uniform float uFogD, uCityY;
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vno(vec2 p){ return texture2D(uNoise, p).r; }
uniform vec4 uL2[10];
// Schneegebiet im Norden: Schnee liegt ab einer Hoehe, die Laternen dort sind einzelne Punkte
float snowK(vec3 w){ if (w.z > -790.) return 0.; return smoothstep(-815., -900., w.z + (vno(w.xz * .01) - .5) * 60.) * smoothstep(5., 13., w.y + (vno(w.xz * .02) - .5) * 8.); }
vec3 lampLight(vec3 w, vec3 n){ if (w.z < -1000.) { vec3 c = vec3(0.); for (int i = 0; i < 10; i++) { vec3 d = uL2[i].xyz - w; float l = dot(d, d); c += max(dot(n, d) / sqrt(l) * .75 + .25, 0.) * uL2[i].w / (1. + l * .09) * smoothstep(520., 60., l); } return c * vec3(1., .62, .3) * uNight; } vec2 u = (w.xz - uLampR.xy) / uLampR.zw; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec3(0.);
  float h = w.y - uCityY; vec3 c = texture2D(uLamp, u).rgb; c /= 1. + .75 * dot(c, vec3(.33)) * abs(n.y); c *= 1. - .62 * (1. - abs(n.y)) * smoothstep(.12, .7, c.r); return c * 1.45 * uNight * exp(-max(h - 4., 0.) * .28) * (.62 + .38 * abs(n.y)); }
uniform samplerCube uEnv; uniform vec3 uEnvP;
// Spiegelung aus dem Umgebungswuerfel; der Strahl trifft eine Kugel um den Spieler, so passt der Blickwinkel
vec3 envRefl(vec3 p, vec3 R, float blur){ vec3 o = p - uEnvP; float l = dot(o, o), r2 = max(676., l * 1.7), b = dot(o, R), t = -b + sqrt(max(b * b - l + r2, 0.)); return min(textureLod(uEnv, o + R * t, blur * 8.).rgb, vec3(9.)); }
float gAO = 1., gSn = 0.; vec3 gEmit = vec3(0.);`;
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define SW\n${SKY}\n${COMMON_F}\n${o.fd || ''}`)
      .replace('#include <map_fragment>', o.noMap ? '' : '#include <map_fragment>')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fc || ''}\n${o.snow ? `{ float sk = snowK(vW); if (sk > .01) { vec3 sn = normalize((vec4(vNormal, 0.) * viewMatrix).xyz); float a = vno(vW.xz * .45 + vW.y * .2), b = vno(vW.xz * .09); sk *= ${o.snow}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .80, .97) * (.92 + .12 * a), clamp(sk, 0., 1.)); gSn = sk; } }` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.fr || ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.fm || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fn || ''}\n${o.edge ? '{ vec3 gv = normalize(vViewPosition); float gn = dot(normal, gv); if (gn < .14) normal = normalize(normal + gv * (.14 - gn)); }' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.fe || ''}\n totalEmissiveRadiance += gEmit;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n { float cs = smoothstep(.36, .56, vno(vW.xz * .0011 + uTime * vec2(.0011, .0006)) * .75 + vno(vW.xz * .0043 + uTime * .0016) * .25); reflectedLight.directDiffuse *= 1. - uStorm * .82; reflectedLight.directDiffuse *= mix(1., .42 + .58 * cs, uCloud); reflectedLight.directSpecular *= mix(1., cs, uCloud); }\n reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO; reflectedLight.directDiffuse *= mix(1., gAO, .35);
        { vec3 wn = inverseTransformDirection(normal, viewMatrix); reflectedLight.indirectDiffuse += lampLight(vW, wn) * diffuseColor.rgb * (1. - metalnessFactor * .8) * mix(1., gAO, .6); }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n ${o.edge ? 'gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(9.));' : ''} { vec3 vd = vW - cameraPosition; float fd = length(vd); float fh = exp(-max(vW.y, 0.) * .006); vec3 vn = vd / fd; float su = pow(max(dot(vn, uSun), 0.), 5.) * (1. - uNight); float fa = 1. - exp(-pow(fd * uFogD * (.35 + .65 * fh) * (1. + su * 1.6), 1.15)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor(vn) + uSunCol * su * .32, fa * ${o.fogK || '.94'}); }`);
    if (o.post) o.post(s);
  };
  return mat;
}
// Material fuer alle Blender-Modelle: Farbe, AO, Rauheit, Metall und Leuchtcode stecken in den Vertices
export function modelMaterial({ blank = false, car = false, foliage = false, human = null, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side });
  const vd = `attribute vec4 aCol, aMat; varying vec4 vCol; varying vec4 vMat; ${human ? human.vd : 'attribute vec4 aInst; varying vec4 vInst;'}`;
  const rock = !car && !foliage && !human;
  if (foliage) { m.map = A.tex.leaf; m.alphaTest = .42; m.alphaToCoverage = true; m.side = THREE.DoubleSide; }
  return patch(m, {
    snow: car || human || blank ? 0 : foliage ? '(.25 + .75 * smoothstep(-.1, .75, sn.y + (a - .5) * .6))' : 'smoothstep(.5, .85, sn.y + (a - .5) * .35)', edge: !foliage, refl: car, vd: vd + (rock ? ' varying vec3 vO, vON;' : ''), vn: human ? human.vn : '', uniforms: human ? human.uniforms : rock ? { gA: { value: A.tex.gndA } } : {},
    vp: `vCol = aCol; vMat = aMat; ${rock ? 'vO = position * length(instanceMatrix[0].xyz) + instanceMatrix[3].x * .37; vON = normal;' : ''} ${human ? human.vp : 'vInst = aInst;'} ${foliage ? `{ vec3 ip = instanceMatrix[3].xyz; float k = smoothstep(.2, 6., position.y) * .16 + .02; float ph = uTime * 1.5 + ip.x * .3 + ip.z * .23; transformed.x += (sin(ph + position.y * .5) + .5 * sin(ph * 2.7 + position.x * 2.)) * k * uWind; transformed.z += cos(ph * .8 + position.x) * k * .7 * uWind; }` : ''}`,
    fd: `varying vec4 vCol, vMat; ${human ? human.fd : 'varying vec4 vInst;'} ${rock ? 'uniform mediump sampler2DArray gA; varying vec3 vO, vON; float gRk = 0.;' : ''}`,
    fc: `{ vec3 c = pow(vCol.rgb, vec3(2.2)); gAO = vCol.a; ${human ? human.fc : 'if (vMat.w > .5) c *= vInst.rgb;' + (car || foliage ? '' : ' if (vMat.x > 245.5 && vMat.x < 248.5) { vec3 b = pow(abs(vON), vec3(5.)); b /= b.x + b.y + b.z; vec3 q = vO * .34, dx = dFdx(q), dy = dFdy(q); vec3 r = textureGrad(gA, vec3(q.xz, 6.), dx.xz, dy.xz).rgb * b.y + textureGrad(gA, vec3(q.zy, 6.), dx.zy, dy.zy).rgb * b.x + textureGrad(gA, vec3(q.xy, 6.), dx.xy, dy.xy).rgb * b.z; gRk = dot(r, vec3(.4)); float n = vno(vO.xz * .9 + vO.y); c = r * vec3(1.5, 1.38, 1.22) * vInst.rgb * (.75 + .5 * n); c = mix(c, vec3(.1, .115, .035), smoothstep(.55, .95, vON.y + (n - .5) * .7) * .42); gAO *= .45 + .55 * smoothstep(-.5, .5, vON.y); } else if (vMat.x > 240.5 && vMat.x < 243.5) { float r = fract(vO.y * 19.), fw = fwidth(vO.y * 19.); c *= mix(.9, .5 + .62 * smoothstep(.0, .75, r) - .3 * smoothstep(.86, 1., r), clamp(1.3 - fw * 1.6, 0., 1.)); } else if (vMat.x > 249.) { float a1 = vno(vec2((vW.x - vW.z) * .55, vW.y * .07)), a2 = vno(vec2((vW.x + vW.z) * .5, vW.y * .06 + .4)), n = vno(vW.xz * .8 + vW.y * .3); if (vMat.x > 252.5) { float r = fract(vW.y * 5.5 + n * .5 + a1 * .3); c *= (.62 + .5 * smoothstep(0., .3, r) - .22 * smoothstep(.7, 1., r)) * (.75 + .5 * a2); } else c *= .4 + 1.2 * smoothstep(.3, .7, a1 * .5 + a2 * .5) * (.7 + .6 * n); }')} diffuseColor.rgb ${foliage ? '*=' : '='} c; ${foliage ? 'if (vMat.w < .5) diffuseColor.rgb *= vInst.rgb;' : ''} }`,
    fr: 'roughnessFactor = max(vMat.x / 255., .04);', fm: 'metalnessFactor = vMat.y / 255.;',
    fn: foliage ? 'normal = normalize(vNormal);' : rock ? 'if (gRk > 0.) { vec2 dH = vec2(dFdx(gRk), dFdy(gRk)) * .16; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (dH.x * r1 + dH.y * r2)); }' : '',
    fe: human ? '' : foliage ? 'gEmit += diffuseColor.rgb * uSunCol * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * .5 * gAO * (1. - uNight);' : `{ int code = int(vMat.z + .5); if (code > 0) { float st = vInst.w; float lights = mod(st, 2.); float brake = mod(floor(st / 2.), 2.); float siren = mod(floor(st / 4.), 2.); float sig = floor(st / 8.);
      float n = smoothstep(.25, .6, uNight);
      if (code == 1) gEmit = vec3(1., .93, .8) * (.12 + 6.5 * lights); else if (code == 2) gEmit = vec3(1., .035, .03) * (.07 + 1.5 * lights + 4. * brake);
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
    fd: `uniform mediump sampler2DArray fA, fB; varying vec2 vU; flat varying vec4 vLay; varying vec3 vTint, vWN; varying float vSh; vec4 tB; float gGlass, gRoom, gSeed;
      // Zimmer hinter der Scheibe: Sehstrahl gegen Wuerfel, davor eine Ebene mit Moebeln und Leuten
      vec3 room(vec2 f, vec3 d, float h, float shop, float night){
        float W = 4., H = 3.2, D = shop > .5 ? 5.5 : 3.8; vec3 p = vec3(f.x * W, clamp(f.y, 0., 1.) * H, 0.); float tx = ((d.x > 0. ? W : 0.) - p.x) / d.x, ty = ((d.y > 0. ? H : 0.) - p.y) / d.y, tz = D / max(d.z, .02), t = min(min(tx, ty), tz); vec3 q = p + d * t;
        vec3 wall = shop > .5 ? mix(vec3(.62, .55, .45), vec3(.34, .4, .42), step(.5, fract(h * 7.))) : mix(vec3(.6, .5, .38), vec3(.42, .5, .5), fract(h * 11.)); vec3 c;
        if (t == ty) { if (d.y > 0.) { float l = smoothstep(.55, .5, abs(fract(q.x / 2.) - .5) * 2.) * smoothstep(.35, .3, abs(fract(q.z / 1.8) - .5)); c = vec3(.6) + l * 3.2; } else { vec2 g = q.xz; c = shop > .5 ? vec3(.4, .37, .33) * (.8 + .2 * step(.5, fract(floor(g.x) * .5 + floor(g.y) * .5))) : vec3(.3, .18, .1) * (.8 + .3 * hash12(floor(g * vec2(6., .8)))); } }
        else if (t == tz) { c = wall; if (shop > 1.5) { c = vec3(.42, .25, .13) * (.55 + .45 * smoothstep(.1, .25, fract(q.x * 6.))); vec2 b = abs(q.xy - vec2(2., 2.05)) - vec2(1.15, .42); if (max(b.x, b.y) < 0.) c = mix(vec3(.12, .3, .34), vec3(.75, .42, .2), smoothstep(-.2, .3, sin(q.x * 3. + h * 20.) * .25 + q.y - 2.)); c += vec3(1.5, 1., .5) * exp(-max(max(b.x, b.y), 0.) * 9.) * step(0., max(b.x, b.y)) * .8; } else if (shop > .5) { vec2 s = vec2(q.x * 3.4, q.y * 2.1), id = floor(s), u = fract(s); float k = hash12(id + h * 50.); vec3 ware = mix(mix(vec3(.62, .5, .34), vec3(.3, .4, .46), step(.5, fract(gSeed * 3.))), mix(vec3(.6, .16, .1), vec3(.14, .34, .28), fract(gSeed * 7.)), step(.62, k)) * (.55 + .7 * hash12(id + 3. + h)); if (hash12(id + 9.) > .86) ware = vec3(.85, .8, .7); if (q.y < 2.35) c = u.y < .1 ? vec3(.24, .16, .1) : u.y < .3 + k * .55 && abs(u.x - .5) < .24 + k * .18 ? ware * .8 : wall * .42; } else { vec2 u = (q.xy - vec2(1. + h * 1.4, 1.35)) / vec2(.9, .7); if (all(lessThan(abs(u - .5), vec2(.5)))) c = all(lessThan(abs(u - .5), vec2(.42))) ? mix(vec3(.7, .4, .2), vec3(.15, .35, .45), fract(h * 23. + u.y * .6)) : vec3(.12, .08, .05); } }
        else { c = wall * .8; if (shop > 1.5) c = vec3(.62, .57, .5) * (.8 + .3 * texture2D(uNoise, q.zy * .23 + h).r) * (.75 + .25 * step(.02, fract(q.z * .7))); else if (shop > .5) { vec2 s = vec2(q.z * 2.6, q.y * 2.1), id = floor(s); if (q.y < 1.9) c = mix(c * .4, mix(vec3(.5, .4, .28), vec3(.25, .36, .4), step(.5, fract(gSeed * 3.))) * (.5 + .8 * hash12(id)), step(.18, fract(s.y)) * step(.2, fract(s.x))); } }
        float tm = (shop > .5 ? 2.2 : 1.7) / max(d.z, .02); vec3 m = p + d * tm; if (tm < t) { float a = 0.; vec3 mc = vec3(.2, .13, .08);
          if (shop > .5) { if (m.y < 1.02 && abs(m.x - 2.) < 1.35) { a = 1.; mc = m.y > .94 ? vec3(.5, .36, .22) : vec3(.27, .17, .1); } float px = 1. + 2. * fract(h * 31.); vec2 b = vec2(m.x - px, m.y); if (h < .62 && b.y > .9 && b.y < 1.5 && abs(b.x) < .23) { a = 1.; mc = mix(vec3(.1, .15, .24), vec3(.5, .16, .1), fract(h * 91.)); } if (h < .62 && length((b - vec2(0., 1.64)) * vec2(1.15, 1.)) < .135) { a = 1.; mc = vec3(.42, .26, .18); } }
          else { float sx = 1. + h * 1.6; if (m.y < .82 && abs(m.x - sx) < .8) { a = 1.; mc = mix(vec3(.32, .2, .16), vec3(.16, .24, .28), fract(h * 41.)); } vec2 b = m.xy - vec2(sx + 1.15, 1.45); if (length(b * vec2(1., 1.3)) < .24) { a = 1.; mc = vec3(1.5, 1.05, .6); } if (abs(b.x) < .02 && b.y < 0.) a = 1.; } if (a > .5) { c = mc; q = m; } }
        float day = (uHor.r + uHor.g + uHor.b) * .16; vec3 sunl = vec3(day) * exp(-q.z * .42) * 1.15; float lamp = .35 + .65 / (1. + .18 * dot(q - vec3(2., 2.9, D * .5), q - vec3(2., 2.9, D * .5))); vec3 lc = shop > .5 ? vec3(1.15, .92, .66) : mix(vec3(1.2, .74, .38), vec3(1.05, .9, .7), fract(h * 3.)); float on = shop > .5 ? mix(.72, 1., uNight) : night; return c * (sunl + lc * lamp * on * .85) * (.55 + .45 * smoothstep(0., .25, min(q.y, min(q.x, W - q.x)))); }`,
    fc: `{ vec2 cell = floor(vU + .0001); float h = hash12(cell + floor(vLay.w + .5) * 13.); float L = floor((h < vLay.z ? vLay.y : vLay.x) + .5); vec3 a = texture(fA, vec3(vU, L)).rgb; tB = texture(fB, vec3(vU, L));
      float wall = 1. - smoothstep(.1, .4, tB.b); gGlass = smoothstep(.68, .9, tB.b); a *= mix(vec3(1.), vTint, wall); if (L < 1.5 && gGlass < .1 && wall < .5 && a.g > a.r * 1.45) { float hs = hash12(vec2(floor(vLay.w * .25 + .01), 3.)); float lu = a.g * 6.8; a = lu * (hs < .3 ? vec3(.05, .147, .112) : hs < .5 ? vec3(.07, .13, .2) : hs < .68 ? vec3(.19, .09, .045) : hs < .85 ? vec3(.42, .4, .34) : vec3(.22, .045, .035)); } float g = vno(vW.xz * .021 + vW.y * .017); a *= .86 + .26 * g; diffuseColor.rgb = a; gAO = vSh;
      if (gGlass > .01) { float h2 = hash12(cell * 7. + floor(vLay.w + .5) * 31.); float n = smoothstep(.3, .75, uNight); float on = (L > 20.5 || abs(L - 3.5) < .6 ? 1. : step(h2, .46)) * n; vec2 f = fract(vU); vec3 warm = mix(vec3(1., .62, .28), vec3(1., .84, .6), hash12(cell + 4.)); if (h2 < .05 && L < 20.5) warm = vec3(.45, .65, 1.); float body = .35 + .65 * smoothstep(.1, .75, f.y); float cur = L > 9.5 && L < 11.5 ? step(.35, hash12(floor(vU * vec2(L < 10.5 ? 3. : 4., 1.) + .0001) + h * 9.)) * .55 : 1.; gEmit = warm * gGlass * on * cur * body * (.35 + .55 * h); gRoom = L > 8.5 && L < 9.5 || L > 12.5 && L < 13.5 ? 3. : abs(L - 3.5) < .6 || L > 20.5 ? 0. : 1.; if (gRoom > .5) { vec3 Vr = normalize(vW - cameraPosition), Nr = normalize(vWN), Tr = abs(Nr.y) > .97 ? vec3(1., 0., 0.) : vec3(Nr.z, 0., -Nr.x); gSeed = hash12(vec2(floor(vLay.w * .25 + .01), 7.)); float dst = length(vW - cameraPosition); vec3 rc = room(f, vec3(dot(Vr, Tr), Vr.y, -dot(Vr, Nr)) + vec3(1e-4), hash12(cell * 3. + floor(vLay.w + .5) * 17.), gRoom - 1., on); float cw = hash12(cell + floor(vLay.w + .5) * 5.); if (gRoom < 1.5 && cw > .38) { float open = .1 + .26 * fract(cw * 17.), cu = L > 9.5 && L < 11.5 ? step(f.y, fract(cw * 9.) * .9) : step(abs(f.x - .5), open); vec3 cc = mix(vec3(.62, .57, .48), vec3(.5, .36, .28), fract(cw * 29.)) * (.75 + .25 * sin(f.x * 90.)); rc = mix(cc * ((uHor.r + uHor.g + uHor.b) * .1 + warm * on * .5), rc, cu); } gEmit = rc * gGlass * mix(1., .55, smoothstep(60., 160., dst)); } else gEmit *= .5 + 5. * dot(a, vec3(.33)); if (L > 20.5 || abs(L - 3.5) < .6) gEmit = (a * 5.5 + .035) * vec3(1., .8, .55) * gGlass * max(n, .2) * (.7 + .5 * f.y); diffuseColor.rgb *= mix(1., gRoom > .5 ? .06 : .55, gGlass); } }`,
    fr: 'roughnessFactor = mix(.92, .3, gGlass);',
    fe: `if (gGlass > .02) { vec3 V = normalize(vW - cameraPosition); vec3 wn = inverseTransformDirection(normal, viewMatrix); vec3 R = reflect(V, wn); float tw = step(9.5, vLay.x) * step(vLay.x, 11.5); float F = mix(.13, .34, tw) + mix(.87, .66, tw) * pow(1. - max(dot(-V, wn), 0.), 4.); vec3 sk = skyTex(vec3(R.x, abs(R.y), R.z), 1.); float oc = smoothstep(-.12, .3, R.y + (vW.y - 6.) * .012); vec3 low = vec3(.2, .17, .14) * dot(uHor + uSunCol * .4, vec3(.33)); vec3 rf = mix(low, sk, oc); float nah = 1. - smoothstep(70., 120., length(vW.xz - uEnvP.xz)); if (nah > 0.) rf = mix(rf, envRefl(vW, R, .04), nah); float sg = max(dot(R, uSun), 0.); gEmit = gEmit * (1. - F * .6 * gGlass) + (rf * F + uSunCol * (pow(sg, 900.) * 7. + pow(sg, 60.) * .1) * (1. - uNight * .8)) * gGlass * vSh; }`,
    fn: `{ vec3 N = normalize(vWN); vec3 T = abs(N.y) > .97 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), N)); vec3 B = cross(N, T); vec2 t = tB.xy * 2. - 1.; t *= mix(1., .35, gGlass); vec3 w = normalize(T * t.x + B * t.y + N * sqrt(max(.05, 1. - dot(t, t)))); if (gGlass > .5) { vec2 q = floor(vU * vec2(3., 1.)); w = normalize(w + (vec3(hash12(q), hash12(q + 7.), hash12(q + 3.)) - .5) * .035); } normal = normalize((viewMatrix * vec4(w, 0.)).xyz); }`
  });
}
// Stadtboden und Strassen mit gestochen scharfen, berechneten Markierungen
export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  return patch(m, { snow: '(.22 + .78 * max(smoothstep(.55, .95, abs(vU.x) / max(vG.z, 1.) + (a - .5) * .5), smoothstep(.45, .7, b + (a - .5) * .3) * .7 * (1. - .6 * smoothstep(.6, .1, abs(abs(abs(vU.x) - 2.) - .8)))))',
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
    fr: `{ float ro = step(.5, floor(vG.y + .5)); wetR = smoothstep(.44 - .22 * uNight, .7 - .16 * uNight, vno(vW.xz * .023) * .65 + vno(vW.xz * .11) * .35) * step(.5, abs(vWN.y)) * mix(1., .55 + .45 * ro, uNight); roughnessFactor = mix(.8, .7, ro) - wetR * mix(.2, .34, ro) - gPaint * .12 + (.5 - dot(diffuseColor.rgb, vec3(.33))) * .1; }`,
    fe: `{ vec3 V = normalize(vW - cameraPosition), N = normalize(mix(vec3(0., 1., 0.), inverseTransformDirection(normal, viewMatrix), .35)), R = reflect(V, N); float F = .03 + .97 * pow(1. - max(-V.y, 0.), 5.); F *= (.3 + .7 * wetR) * step(.5, abs(vWN.y)); if (F > .004) gEmit += min(envRefl(vW, R, mix(.42, .05, wetR)), vec3(2.2)) * F * mix(.25, .9, wetR) * (1. + uNight * .35); if (uNight > .05) { vec2 l1 = (vW.xz + normalize(R.xz + 1e-4) * (1.5 + 3.5 / max(-V.y, .12)) - uLampR.xy) / uLampR.zw; vec2 l2 = (vW.xz + normalize(R.xz + 1e-4) * (4. + 9. / max(-V.y, .1)) - uLampR.xy) / uLampR.zw; gEmit += (texture2D(uLamp, l1).rgb * .5 + texture2D(uLamp, l2).rgb * .3) * uNight * F + texture2D(uLamp, l1).rgb * uNight * .05 * wetR; gEmit += min(skyTex(vec3(R.x, abs(R.y) + .02, R.z), 3.), vec3(1.5)) * uNight * F * wetR * .15; float ms = pow(max(dot(normalize(vec3(R.x * .55, R.y, R.z * .55)), normalize(vec3(uSun.x * .55, uSun.y, uSun.z * .55))), 0.), 220.); gEmit += uSunCol * ms * uNight * wetR * .5; } }`,
    fn: `{ vec2 t = (tB.xy * 2. - 1.) * (1. - gPaint * .7); vec3 N = normalize(vWN); vec3 T = abs(N.y) > .5 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), N)); vec3 B = abs(N.y) > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); normal = normalize((viewMatrix * vec4(normalize(T * t.x + B * t.y + N * .95), 0.)).xyz); }`
  });
}
export function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .97, metalness: 0 });
  return patch(m, {
    uniforms: { gA: { value: A.tex.gndA }, gB: { value: A.tex.gndB } },
    vd: 'attribute vec4 aW; varying vec4 vWt; varying vec3 vWN;', vp: 'vWt = aW; vWN = normal;',
    fd: `uniform mediump sampler2DArray gA, gB; varying vec4 vWt; varying vec3 vWN; vec2 tN; float gIce;
      void lay(inout vec3 c, inout vec2 n, vec2 u, vec2 dx, vec2 dy, float L, float w){ if (w > .02) { vec3 a = textureGrad(gA, vec3(u, L), dx, dy).rgb; c += a * w; n += (textureGrad(gB, vec3(u, L), dx, dy).xy * 2. - 1.) * w; } }`,
    fc: `{ vec3 N = normalize(vWN); float n1 = vno(vW.xz * .037), n2x = vno(vW.xz * .0061), n3 = vno(vW.xz * .17); float slope = 1. - N.y;
      float sand = vWt.x, soil = vWt.y, ash = vWt.z; float rock = smoothstep(.15, .29, slope + (n1 - .5) * .22 + (n3 - .5) * .1); rock = max(rock, ash * smoothstep(.25, .6, ash + n1 - .3)); sand *= 1. - rock; soil *= (1. - rock) * (1. - sand); float rest = max(0., 1. - rock - sand - soil); float gr = smoothstep(.36, .6, n1 * .6 + n2x * .5 + (n3 - .5) * .15); 
      vec2 u = vW.xz * .22; vec2 u2 = mat2(.8, -.6, .6, .8) * u * .77 + .4; float m2 = smoothstep(.44, .56, vno(vW.xz * .0113 + .4)), m1 = 1. - m2; vec2 dx = dFdx(u), dy = dFdy(u); vec3 c = vec3(0.); tN = vec2(0.); lay(c, tN, u, dx, dy, 3., sand * m1); lay(c, tN, u, dx, dy, 4., rest * gr * m1); lay(c, tN, u, dx, dy, 5., rest * (1. - gr) * m1); lay(c, tN, u, dx, dy, 7., soil * m1);
      dx = dFdx(u2); dy = dFdy(u2); lay(c, tN, u2, dx, dy, 3., sand * m2); lay(c, tN, u2, dx, dy, 4., rest * gr * m2); lay(c, tN, u2, dx, dy, 5., rest * (1. - gr) * m2); lay(c, tN, u2, dx, dy, 7., soil * m2);
      if (rock > .02) { vec3 bw = pow(abs(N), vec3(4.)); bw /= bw.x + bw.y + bw.z; vec3 p = vW * .11; vec3 dX = dFdx(p), dY = dFdy(p); vec3 r = textureGrad(gA, vec3(p.xz, 6.), dX.xz, dY.xz).rgb * bw.y; if (bw.x > .05) r += textureGrad(gA, vec3(p.zy, 6.), dX.zy, dY.zy).rgb * bw.x; if (bw.z > .05) r += textureGrad(gA, vec3(p.xy, 6.), dX.xy, dY.xy).rgb * bw.z; r = mix(r * vec3(1.5, 1.32, 1.12), r * vec3(.9, .82, .85), ash); r *= .8 + .4 * sin(vW.y * .55 + n1 * 9.) * .5 + .2; c += r * rock; tN += (textureGrad(gB, vec3(p.xz, 6.), dX.xz, dY.xz).xy * 2. - 1.) * rock * 1.2; }
      float n4 = vno(vW.xz * .6), n5 = vno(vW.xz * .0021 + .3); c *= .62 + .75 * n2x; c = mix(c, c * vec3(1.12, .98, .74), smoothstep(.35, .7, n5)); c *= mix(vec3(1.), vec3(.55, .66, .5), smoothstep(.52, .7, n1 * .7 + n4 * .3) * rest * .8); c *= .86 + .28 * n4; c *= vec3(.92, .9, .86); float wet = smoothstep(.9, .1, vW.y); c *= mix(1., .5, wet); gIce = 0.; { float sk = snowK(vW); if (sk > .01) { sk *= smoothstep(.5, .66, N.y + (n3 - .5) * .14 + (n4 - .5) * .1); c = mix(c, vec3(dot(c, vec3(.36, .4, .24))) * vec3(.86, .93, 1.06), sk * .8); vec3 sn = vec3(.70, .80, .97) * (.93 + .05 * n4 + .07 * n1); float dr = vno(vW.xz * vec2(.21, .07) + n1); sn *= .96 + .06 * dr; c = mix(c, sn, sk); tN = mix(tN, vec2(dr - vno(vW.xz * vec2(.21, .07) + vec2(.06, .02) + n1), dr - vno(vW.xz * vec2(.21, .07) + vec2(-.02, .05) + n1)) * 1.1, sk); gSn = sk;
        vec2 lp = vW.xz - vec2(-215., -1160.); lp.y *= 1.12; gIce = smoothstep(40.4, 38.6, length(lp) + (n4 - .5) * 1.2) * step(vW.y, 43.9); if (gIce > 0.) { float cr = abs(vno(vW.xz * .13) - .5), c2 = abs(vno(vW.xz * .037 + .3) - .5); vec3 ic = mix(vec3(.10, .22, .30), vec3(.30, .44, .52), n2x * .5 + n4 * .3); ic = mix(ic, vec3(.72, .82, .9), smoothstep(.012, .0, cr) * .7 + smoothstep(.007, .0, c2) * .8); ic = mix(ic, sn, smoothstep(.5, .72, vno(vW.xz * .05 + .7)) * .85); gIce *= 1. - smoothstep(.5, .72, vno(vW.xz * .05 + .7)) * .8; c = mix(c, ic, step(.01, gIce)); tN *= 1. - gIce; } } } diffuseColor.rgb = c; gAO = vWt.w; }`,
    fr: 'roughnessFactor = mix(mix(roughnessFactor, .72, gSn), .07, gIce);',
    fe: `if (gSn > .1) { vec3 V = normalize(vW - cameraPosition); float D = length(vW - cameraPosition); vec2 gc = floor(vW.xz * 34.); float gl = hash12(gc), f = fract(gl * 57. + dot(V, vec3(23., 31., 27.)) * .9); gEmit += uSunCol * step(.985, gl) * smoothstep(.93, 1., f) * 1.6 * gSn * smoothstep(26., 6., D) * (1. - uNight * .8); gEmit += vec3(.02, .035, .06) * gSn * uNight; if (gIce > .01) { vec3 R = reflect(V, vec3(0., 1., 0.)); float F = .04 + .96 * pow(1. - max(-V.y, 0.), 5.); gEmit += min(skyTex(vec3(R.x, abs(R.y) + .02, R.z), 2.), vec3(2.5)) * F * gIce; } }`,
    fn: 'normal = normalize((viewMatrix * vec4(normalize(vWN + vec3(tN.x, 0., tN.y) * .85), 0.)).xyz);'
  });
}
