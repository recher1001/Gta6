import * as THREE from 'three';
import { G, SKY } from './materials.js';
import { clamp, lerp, smooth, noise } from './util.js';
// Himmel, Sonne/Mond, Umgebungslicht, Wasser
const K = [ // Stunde, Zenit, Horizont, Sonnenfarbe, Lichtstaerke, Umgebung
  [0, 0x050b1c, 0x0d1a30, 0x7f9cd8, .42, .34], [4.6, 0x07102a, 0x18243f, 0x7f9cd8, .4, .34], [5.8, 0x25406f, 0xe08a62, 0xff9a5a, .9, .6], [7, 0x3f78bb, 0xf4c79a, 0xffc48a, 2.5, .85],
  [10, 0x2f74c8, 0xb9d9ee, 0xfff0d8, 3.7, 1.], [14, 0x2c6fc4, 0xb4d6ec, 0xfff1dc, 3.8, 1.], [17, 0x3472bb, 0xe2d3b8, 0xffdca6, 3.3, .95], [18.8, 0x3a5f9e, 0xf3a467, 0xffa65a, 2.3, .78], [19.8, 0x24406f, 0xd98a5c, 0xff7a3e, .9, .55], [20.8, 0x0b1c36, 0x25405a, 0x8fa8d8, .36, .38], [24, 0x050b1c, 0x0d1a30, 0x7f9cd8, .42, .34]];
const cA = new THREE.Color(), cB = new THREE.Color();
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene; this.r = renderer; this.t = 17.4; this.speed = 1 / 60; this.envT = -99;
    const n = 256, d = new Uint8Array(n * n * 4); const tn = (x, y, f, s) => { const w = f; const a = (i, j) => noise(((i % w) + w) % w + s, ((j % w) + w) % w + s * 1.7); const X = x * w, Y = y * w, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return lerp(lerp(a(i, j), a(i + 1, j), p), lerp(a(i, j + 1), a(i + 1, j + 1), p), q); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n; const v = tn(x, y, 4, 3) * .5 + tn(x, y, 8, 21) * .25 + tn(x, y, 16, 47) * .14 + tn(x, y, 32, 80) * .08 + tn(x, y, 64, 100) * .05; const o = (j * n + i) * 4; d[o] = clamp((v - .5) * 1.7 + .5) * 255; d[o + 1] = tn(x, y, 32, 5) * 255; d[o + 2] = tn(x, y, 64, 9) * 255; d[o + 3] = 255; }
    const nt = new THREE.DataTexture(d, n, n); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true; G.uNoise.value = nt;
    const mk = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: G, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `${SKY} varying vec3 vD; float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){ vec3 d = normalize(vD); vec3 c = skyBase(vec3(d.x, max(d.y, 0.), d.z)); ${env ? 'if (d.y < 0.) c = mix(uHor * .35, vec3(.16,.14,.11) * dot(uHor + uSunCol * .6, vec3(.33)), smoothstep(0., -.25, d.y));' : `
        float s = dot(d, uSun); if (uNight > .05 && d.y > 0.) { vec3 g = floor(d * 190.); float st = h3(g); vec3 f = fract(d * 190.) - .5; c += step(.9965, st) * smoothstep(.45, .0, length(f)) * uNight * (.5 + .5 * sin(uTime * 2. + st * 900.)) * vec3(.9, .95, 1.1) * smoothstep(0., .25, d.y); }
        c += uSunCol * (smoothstep(.99955, .99975, s) * mix(14., 2.2, uNight) + pow(max(s, 0.), 900.) * mix(2.4, .35, uNight));`}
        vec4 cl = clouds(d); c = mix(c, cl.rgb, cl.a); ${env ? 'c = mix(vec3(dot(c, vec3(.3, .5, .2))) * vec3(1.04, 1., .95), c, .38);' : ''} gl_FragColor = vec4(c, 1.); }` });
    const geo = new THREE.SphereGeometry(1, 32, 20); this.dome = new THREE.Mesh(geo, mk(false)); this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
    this.envScene = new THREE.Scene(); const ed = new THREE.Mesh(geo, mk(true)); ed.frustumCulled = false; this.envScene.add(ed); this.pm = new THREE.PMREMGenerator(renderer);
    const L = this.light = new THREE.DirectionalLight(0xffffff, 3); L.castShadow = true; this.setShadow(q); scene.add(L, L.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a60, .35); scene.add(this.hemi);
  }
  setShadow(q) { const L = this.light, s = q.shadow; L.castShadow = s > 0; if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; } L.shadow.mapSize.set(s || 512, s || 512); const r = this.sr = q.shadowR; const c = L.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; c.updateProjectionMatrix(); L.shadow.bias = -.0004; L.shadow.normalBias = .03; L.shadow.radius = 2.2; }
  update(dt, focus, env = true) {
    this.t = (this.t + dt * this.speed) % 24; const t = this.t; let i = 0; while (K[i + 1][0] < t) i++; const a = K[i], b = K[i + 1], k = (t - a[0]) / (b[0] - a[0]), c = (n, o) => o.copy(cA.setHex(a[n])).lerp(cB.setHex(b[n]), k);
    c(1, G.uZen.value); c(2, G.uHor.value); c(3, G.uSunCol.value); const I = lerp(a[4], b[4], k), E = lerp(a[5], b[5], k); this.night = clamp(1 - smooth(5.2, 6.6, t) + smooth(19, 20.6, t)); G.uNight.value = this.night;
    const day = t > 5.4 && t < 20.2, w = day ? (t - 5.4) / 14.8 : ((t + 24 - 20.2) % 24) / 9.2, el = Math.sin(w * Math.PI), az = lerp(1.9, -1.55, w); const s = G.uSun.value.set(Math.sin(az), day ? Math.max(.045, el * 1.25) : .35 + el * .7, Math.cos(az) * .75 + .15).normalize();
    this.light.color.copy(G.uSunCol.value); this.light.intensity = I * smooth(0, .12, s.y) * (day ? smooth(5.4, 5.9, t) * (1 - smooth(19.8, 20.2, t)) : 1) + .001; this.hemi.color.copy(G.uZen.value).lerp(G.uHor.value, .6); { const h = this.hemi.color, l = h.r * .3 + h.g * .5 + h.b * .2; h.lerp(cA.setRGB(l * 1.05, l, l * .94), .6); } this.hemi.intensity = .8 * E + this.night * .1; this.scene.environmentIntensity = 1.2 * E + this.night * .2;
    // Schatten an Texel ausrichten, damit nichts flimmert
    const r = this.sr, tx = 2 * r / this.light.shadow.mapSize.x, L = this.light; const m = this._m || (this._m = new THREE.Matrix4()), inv = this._i || (this._i = new THREE.Matrix4()), v = this._v || (this._v = new THREE.Vector3()); m.lookAt(s, v.set(0, 0, 0), THREE.Object3D.DEFAULT_UP); inv.copy(m).invert(); v.copy(focus).applyMatrix4(inv); v.x = Math.round(v.x / tx) * tx; v.y = Math.round(v.y / tx) * tx; v.applyMatrix4(m); L.target.position.copy(v); L.position.copy(v).addScaledVector(s, 200);
    if (env && Math.abs(t - this.envT) > .3) { this.envT = t; const old = this.env; const vis = G.uTime.value; this.env = this.pm.fromScene(this.envScene, 0, .1, 10); this.scene.environment = this.env.texture; if (old) old.dispose(); }
  }
}
export class Water {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2); this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: G, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${SKY} varying vec3 vW; uniform sampler2D uHeight, uLamp; uniform vec4 uHeightR, uLampR; uniform float uFogD;
      vec2 wn(vec2 p){ float t = uTime; vec2 a = texture2D(uNoise, p * .021 + vec2(t * .006, t * .004)).rg + texture2D(uNoise, p * .047 - vec2(t * .011, -t * .008)).gr + texture2D(uNoise, p * .13 + vec2(-t * .02, t * .026)).rb * .6; return a - 1.3; }
      void main(){ vec3 V = vW - cameraPosition; float D = length(V); V /= D; vec2 uvh = (vW.xz - uHeightR.xy) / uHeightR.zw; float bed = (uvh.x > 0. && uvh.y > 0. && uvh.x < 1. && uvh.y < 1.) ? texture2D(uHeight, uvh).r : -60.; float dep = max(-bed, 0.);
        vec2 s = wn(vW.xz) * (.55 / (1. + D * .006)); s += (vec2(texture2D(uNoise, vW.xz * .33 + uTime * .05).b, texture2D(uNoise, vW.zx * .31 - uTime * .045).g) - .5) * .3 / (1. + D * .03); vec3 N = normalize(vec3(s.x, 1.55, s.y));
        float F = .02 + .98 * pow(1. - max(dot(-V, N), 0.), 5.); vec3 R = reflect(V, N); R.y = abs(R.y); vec3 sky = skyBase(R); vec4 cl = clouds(R); sky = mix(sky, cl.rgb, cl.a * .7);
        float day = 1. - uNight * .9; float sunA = .3 + .7 * clamp(uSun.y * 2., 0., 1.); vec3 shal = vec3(.055, .42, .42), mid = vec3(.012, .19, .27), deep = vec3(.004, .045, .1);
        vec3 body = mix(shal, mid, smoothstep(.4, 6., dep)); body = mix(body, deep, smoothstep(4., 30., dep)); body *= (dot(uHor, vec3(.3)) * .9 + dot(uSunCol, vec3(.33)) * .5) * day * sunA + .012;
        vec3 c = mix(body, sky, F); float sp = pow(max(dot(R, uSun), 0.), 420.) * 26. + pow(max(dot(R, uSun), 0.), 60.) * .5; c += uSunCol * sp * mix(1., .16, uNight);
        vec2 lu = (vW.xz + N.xz * 9. - uLampR.xy) / uLampR.zw; if (lu.x > 0. && lu.y > 0. && lu.x < 1. && lu.y < 1.) c += texture2D(uLamp, lu).rgb * uNight * .5;
        float w = sin(dep * 5.5 - uTime * 1.1 + texture2D(uNoise, vW.xz * .03).r * 9.); float foam = smoothstep(.9, .05, dep) * .75 + smoothstep(1.9, .3, dep) * smoothstep(.55, 1., w) * .7; foam *= smoothstep(.36, .62, texture2D(uNoise, vW.xz * .16 + uTime * .012).r * .65 + texture2D(uNoise, vW.xz * .55 - uTime * .02).g * .4);
        vec2 q1 = mat2(.83, .56, -.56, .83) * vW.xz, q2 = mat2(.42, -.91, .91, .42) * vW.xz; float cr = smoothstep(.6, .85, texture2D(uNoise, q1 * vec2(.006, .021) + uTime * .003).r) * smoothstep(.5, .8, texture2D(uNoise, q2 * vec2(.034, .071) - uTime * .009).r * .7 + texture2D(uNoise, vW.xz * .17 + uTime * .01).r * .3) * smoothstep(6., 18., dep) * smoothstep(420., 60., D) * .34; foam = clamp(foam + cr, 0., 1.);
        c = mix(c, (uHor * .7 + uSunCol * .35) * (day * .9 + .1), foam); float a = max(smoothstep(-.05, 2.6, dep) * .82 + F * .5, foam); a = max(a, smoothstep(2., 5., dep) * .97); if (dep <= 0. && bed > .02) a = 0.;
        float fa = 1. - exp(-pow(D * uFogD, 1.25)); c = mix(c, fogColor(V), fa * .94); gl_FragColor = vec4(c, clamp(a, 0., 1.)); }` });
    this.m = new THREE.Mesh(g, this.mat); this.m.scale.setScalar(9000); this.m.frustumCulled = false; this.m.renderOrder = 10; scene.add(this.m);
  }
}
