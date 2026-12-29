// Kleines Material fuer Metall, Geldscheine und Glas in Innenraeumen. Es spiegelt den Spiegelwuerfel direkt; MeshStandardMaterial mit envMap laesst Three.js erst eine eigene Fassung davon rechnen, das haelt das Bild an.
import * as THREE from '../vendor/three.module.min.js';
import { G } from './materials.js';
const VS = 'varying vec3 vW, vN; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }';
const FS = `varying vec3 vW, vN; varying vec2 vU; uniform vec3 uC; uniform vec3 uK; uniform samplerCube uEnv;
#ifdef BILD
uniform sampler2D uB;
#endif
void main(){ vec3 N = normalize(vN), V = normalize(vW - cameraPosition), c = uC; if (!gl_FrontFacing) N = -N;
#ifdef BILD
  c *= texture2D(uB, vU).rgb;
#endif
  float r = uK.x, m = uK.y, F = pow(1. - max(dot(-V, N), 0.), 5.); vec3 e = min(textureLod(uEnv, reflect(V, N), r * 6.5).rgb, vec3(6.)), l = min(textureLod(uEnv, N, 7.).rgb, vec3(2.)) + .06 + .25 * max(dot(N, vec3(.35, .8, .48)), 0.);
  vec3 f = mix(vec3(.04), c, m); f += (max(vec3(1. - r), f) - f) * F; vec3 o = e * f * 1.4;
  gl_FragColor = uK.z < 1. ? vec4(c * l * uK.z + o, clamp(uK.z + F * .6, 0., 1.)) : vec4(c * l * (1. - m) + o, 1.); }`;
/** farbe, rau, metall wie beim Standardmaterial; x: { map, opacity } */
export function blank(farbe, rau, metall, x = {}) {
  const klar = x.opacity < 1; return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: x.map ? { BILD: 1 } : {}, transparent: !!klar, depthWrite: !klar, side: klar ? THREE.DoubleSide : THREE.FrontSide, uniforms: { uC: { value: new THREE.Color(farbe) }, uK: { value: new THREE.Vector3(rau, metall, klar ? x.opacity : 1) }, uB: { value: x.map || null }, uEnv: G.uEnv } });
}
