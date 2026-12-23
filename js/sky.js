import * as THREE from 'three';
import { G, SKY } from './materials.js';
import { A } from './assets.js';
import { clamp, lerp, smooth, noise } from './util.js';
// Himmel, Sonne/Mond, Umgebungslicht, Wasser
const K = [ // Stunde, Zenit, Horizont, Sonnenfarbe, Lichtstaerke, Umgebung. Die Sonne steht nie steil: das Licht kommt immer von der Seite, wie im Film
  [0, 0x0a1a3c, 0x1b3358, 0x8fb4ff, 1.3, .6], [4.6, 0x0a1a3c, 0x1f3560, 0x8fb4ff, 1.2, .58], [5.6, 0x25406f, 0xe08a62, 0xff8f4a, 1.3, .55], [6.6, 0x3f78bb, 0xf4c79a, 0xffa860, 3.6, .72], [8.5, 0x3f78bb, 0xf4c79a, 0xffc88c, 4.6, .8],
  [11, 0x2f74c8, 0xb9d9ee, 0xffdcac, 4.9, .84], [14, 0x2c6fc4, 0xb4d6ec, 0xffd6a0, 4.9, .82], [16.5, 0x3472bb, 0xe2d3b8, 0xffc27e, 4.8, .78], [18.6, 0x3a5f9e, 0xf3a467, 0xff9c4e, 3.7, .7], [19.8, 0x24406f, 0xd98a5c, 0xff6f34, 1.4, .52], [20.8, 0x0f2548, 0x2a4a70, 0x92b2fa, 1.2, .6], [24, 0x0a1a3c, 0x1b3358, 0x8fb4ff, 1.3, .6]];
/** Uhr: eine Runde dauert 24 Minuten, davon gehoeren zehn dem goldenen Abendlicht. u in Minuten -> Stunde */
const WP = [[0, 16.2], [7, 18.9], [10, 20.2], [13, 28.6], [15.6, 30.8], [19, 33.4], [24, 40.2]];
export const warp = u => { u = ((u % 24) + 24) % 24; let i = 0; while (WP[i + 1][0] <= u && i < WP.length - 2) i++; const a = WP[i], b = WP[i + 1]; return (a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])) % 24; };
const rate = t => { const h = t < 16.2 ? t + 24 : t; let i = 0; while (WP[i + 1][1] <= h && i < WP.length - 2) i++; const a = WP[i], b = WP[i + 1]; return (b[1] - a[1]) / (b[0] - a[0]); };
// Fotoebenen: Hoehe der Sonne im Bild, Farbe im Zenit, am Horizont, am Horizont unter der Sonne
const PH = [[0.1533, [0.018, 0.0362, 0.0693], [0.1323, 0.1798, 0.2284], [0.6975, 0.778, 0.7647]], [0.0244, [0.0798, 0.2318, 0.479], [0.3075, 0.4323, 0.5059], [1.7897, 1.1826, 0.6782]], [0.5322, [0.6069, 0.6784, 0.9226], [0.4703, 0.5162, 0.6522], [0.9853, 1.1639, 1.5828]], [0.1111, [0.1183, 0.2535, 0.4337], [0.4294, 0.5181, 0.548], [0.3557, 0.4152, 0.4561]], [0.0233, [0.2559, 0.2889, 0.5077], [0.2373, 0.2025, 0.2464], [3.7545, 2.0374, 0.9739]], [0.0444, [0.0977, 0.1151, 0.2169], [0.1374, 0.1133, 0.1614], [1.4243, 0.4888, 0.3134]]];
// Stunde, Ebene, Helligkeit
const PL = [[0, 0, .8], [4.7, 0, .85], [5.7, 5, .95], [6.5, 1, 1], [8.2, 1, 1], [10, 2, .95], [14, 2, .95], [16.2, 3, 1.15], [17.6, 4, 1.5], [18.9, 4, 1.4], [20, 5, 1.15], [21, 0, .85], [24, 0, .8]];
const cA = new THREE.Color(), cB = new THREE.Color();
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene; this.r = renderer; G.uSky.value = A.tex.sky; this.t = 17.4; this.speed = 1 / 60; this.envT = -99;
    const n = 256, d = new Uint8Array(n * n * 4); const tn = (x, y, f, s) => { const w = f; const a = (i, j) => noise(((i % w) + w) % w + s, ((j % w) + w) % w + s * 1.7); const X = x * w, Y = y * w, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return lerp(lerp(a(i, j), a(i + 1, j), p), lerp(a(i, j + 1), a(i + 1, j + 1), p), q); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n; const v = tn(x, y, 4, 3) * .5 + tn(x, y, 8, 21) * .25 + tn(x, y, 16, 47) * .14 + tn(x, y, 32, 80) * .08 + tn(x, y, 64, 100) * .05; const o = (j * n + i) * 4; d[o] = clamp((v - .5) * 1.7 + .5) * 255; d[o + 1] = tn(x, y, 32, 5) * 255; d[o + 2] = tn(x, y, 64, 9) * 255; d[o + 3] = 255; }
    const nt = new THREE.DataTexture(d, n, n); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true; G.uNoise.value = nt;
    const mk = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: G, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `${SKY} varying vec3 vD;
      void main(){ vec3 d = normalize(vD); vec3 c = skyTex(vec3(d.x, max(d.y, 0.), d.z), ${env ? '3.' : '0.'}); ${env ? 'c = min(c, vec3(3.2)); if (d.y < 0.) c = mix(uHor * .4, vec3(.17, .15, .12) * dot(uHor + uSunCol * clamp(uSun.y * 1.4, .05, 1.) * .5, vec3(.33)), smoothstep(0., -.25, d.y)); c = mix(vec3(dot(c, vec3(.3, .5, .2))) * mix(vec3(1.03, 1., .97), vec3(.72, .95, 1.4), uNight), c, .55);' : `
        c = mix(fogColor(d), c, smoothstep(-.004, .055, d.y)); float s = dot(d, uSun); c += uSunCol * (smoothstep(.99962, .99982, s) * 16. * (1. - uNight) + pow(max(s, 0.), 1400.) * mix(2.6, .5, uNight) + pow(max(s, 0.), 90.) * mix(.22, .16, uNight)) * smoothstep(-.01, .02, d.y);
        if (uNight > .05) { vec3 rx = normalize(vec3(uSun.z, 0., -uSun.x)), ry = cross(uSun, rx); vec2 m = vec2(dot(d, rx), dot(d, ry)) / .026; float r2 = dot(m, m);
          if (r2 < 1.1 && s > 0.) { float cr = texture2D(uNoise, m * .11 + .3).r * .65 + texture2D(uNoise, m * .31 + .7).r * .35; c = mix(c, vec3(1.02, 1.1, 1.25) * (.55 + .9 * smoothstep(.3, .62, cr)) * (1. - .35 * r2) * 2.6, smoothstep(1.02, .94, r2) * uNight); }
          else { float h = max(d.y, 0.); vec3 a = abs(d); vec2 q = (a.y > a.x && a.y > a.z ? d.xz / a.y : a.x > a.z ? d.zy / a.x + 3. : d.xy / a.z + 7.) * 95.; vec2 ip = floor(q), f = fract(q) - .5; vec3 k = fract(sin(vec3(dot(ip, vec2(127.1, 311.7)), dot(ip, vec2(269.5, 183.3)), dot(ip, vec2(419.2, 371.9)))) * 43758.5453);
            float mw = exp(-pow(dot(d, normalize(vec3(.62, .34, -.7))) * 3.4, 2.)), dust = texture2D(uNoise, d.xz * .9 + d.y * .4).r * texture2D(uNoise, d.zy * 1.9 + .3).r; float th = .93 - mw * .09; float st = step(th, k.x) * exp(-dot(f - (k.yz - .5) * .7, f - (k.yz - .5) * .7) * mix(120., 26., pow(k.y, 6.))) * (.25 + 2.6 * pow(k.z, 5.)) * (.75 + .25 * sin(uTime * (2. + k.y * 4.) + k.z * 40.));
            c += (mix(vec3(.75, .88, 1.25), vec3(1.25, 1., .75), k.y) * st + vec3(.10, .13, .23) * mw * smoothstep(.12, .42, dust)) * smoothstep(.02, .3, h) * uNight * smoothstep(.998, .97, s); } }
        vec2 q = d.xz / (abs(d.y) + .2) * 3.; c *= 1. + (texture2D(uNoise, q * .31 + uTime * .0012).b - .5) * .05 * smoothstep(.1, .5, d.y);`} gl_FragColor = vec4(c, 1.); }` });
    const geo = new THREE.SphereGeometry(1, 32, 20); this.dome = new THREE.Mesh(geo, mk(false)); this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
    this.envScene = new THREE.Scene(); const ed = new THREE.Mesh(geo, mk(true)); ed.frustumCulled = false; this.envScene.add(ed); this.pm = new THREE.PMREMGenerator(renderer);
    const L = this.light = new THREE.DirectionalLight(0xffffff, 3); L.castShadow = true; this.setShadow(q); scene.add(L, L.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a60, .35); scene.add(this.hemi);
  }
  setShadow(q) { const L = this.light, s = q.shadow; L.castShadow = s > 0; if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; } L.shadow.mapSize.set(s || 512, s || 512); const r = this.sr = q.shadowR; const c = L.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; c.updateProjectionMatrix(); L.shadow.bias = -.0004; L.shadow.normalBias = .03; L.shadow.radius = 2.2; }
  update(dt, focus, env = true) {
    this.t = (this.t + dt * this.speed * (this.speed > .001 ? rate(this.t) : 1)) % 24; const t = this.t; let i = 0; while (K[i + 1][0] < t) i++; const a = K[i], b = K[i + 1], k = (t - a[0]) / (b[0] - a[0]), c = (n, o) => o.copy(cA.setHex(a[n])).lerp(cB.setHex(b[n]), k);
    c(3, G.uSunCol.value); { let p = 0; while (PL[p + 1][0] < t) p++; const A0 = PL[p], B0 = PL[p + 1], m = smooth(0, 1, (t - A0[0]) / (B0[0] - A0[0])), pa = PH[A0[1]], pb = PH[B0[1]], g = lerp(A0[2], B0[2], m); G.uSkyA.value.set(A0[1], B0[1], A0[1] === B0[1] ? 0 : m, 0); G.uSkyE.value.set(pa[0], pb[0], .1, g); const col = (o, n) => o.setRGB(...[0, 1, 2].map(k => lerp(pa[n][k], pb[n][k], m) * g)); col(G.uZen.value, 1); col(G.uHor.value, 2); } const I = lerp(a[4], b[4], k), E = lerp(a[5], b[5], k); this.night = clamp(1 - smooth(5.2, 6.6, t) + smooth(19, 20.6, t)); G.uNight.value = this.night; G.uWarm.value = smooth(16.6, 17.8, t) * (1 - smooth(19.3, 20.3, t));
    const day = t > 5.4 && t < 20.2, w = day ? (t - 5.4) / 14.8 : ((t + 24 - 20.2) % 24) / 9.2, el = Math.sin(w * Math.PI), az = lerp(1.9, -1.55, w); const s = G.uSun.value.set(Math.sin(az), day ? Math.max(.04, Math.pow(Math.max(el, 0), 1.45) * .7) : .16 + el * .42, Math.cos(az) * .75 + .15).normalize(); G.uSkyA.value.w = Math.atan2(s.x, s.z); G.uSkyE.value.z = Math.asin(s.y) * .63662; G.uCloud.value = day ? .75 * smooth(6.5, 9, t) * (1 - smooth(16.5, 18.5, t)) + .15 : 0;
    this.light.color.copy(G.uSunCol.value); this.light.intensity = I * (1.16 - this.night * .06) * smooth(0, .12, s.y) * (day ? smooth(5.4, 5.9, t) * (1 - smooth(19.8, 20.2, t)) : t > 12 ? smooth(20.2, 20.9, t) : 1 - smooth(4.9, 5.4, t)) + .001; this.hemi.color.copy(G.uZen.value).lerp(G.uHor.value, .6); { const h = this.hemi.color, l = h.r * .3 + h.g * .5 + h.b * .2; h.lerp(cA.setRGB(l * 1.05, l, l * .94), .6 - this.night * .35); } { const c = this.light.color, l = c.r * .3 + c.g * .5 + c.b * .2, n = this.night * .4; c.r += (l - c.r) * n; c.g += (l - c.g) * n; c.b += (l - c.b) * n; } this.hemi.intensity = .82 * E + this.night * .16; this.scene.environmentIntensity = 1.36 * E + this.night * .3;
    // Schatten an Texel ausrichten, damit nichts flimmert
    const r = this.sr, tx = 2 * r / this.light.shadow.mapSize.x, L = this.light; const m = this._m || (this._m = new THREE.Matrix4()), inv = this._i || (this._i = new THREE.Matrix4()), v = this._v || (this._v = new THREE.Vector3()); m.lookAt(s, v.set(0, 0, 0), THREE.Object3D.DEFAULT_UP); inv.copy(m).invert(); v.copy(focus).applyMatrix4(inv); v.x = Math.round(v.x / tx) * tx; v.y = Math.round(v.y / tx) * tx; v.applyMatrix4(m); L.target.position.copy(v); L.position.copy(v).addScaledVector(s, 200);
    if (env && Math.abs(t - this.envT) > .3) { this.envT = t; const old = this.env; const vis = G.uTime.value; this.env = this.pm.fromScene(this.envScene, 0, .1, 10); this.scene.environment = this.env.texture; if (old) old.dispose(); }
  }
}
export class Water {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2); G.uWave.value = A.tex.wave; this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: G, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${SKY} varying vec3 vW; uniform sampler2D uHeight, uLamp, uWave; uniform vec4 uHeightR, uLampR; uniform float uFogD;
      void main(){ vec3 V = vW - cameraPosition; float D = length(V); V /= D; vec2 p = vW.xz, uvh = (p - uHeightR.xy) / uHeightR.zw; float bed = (uvh.x > 0. && uvh.y > 0. && uvh.x < 1. && uvh.y < 1.) ? texture2D(uHeight, uvh).r : -60.; float dep = max(-bed, 0.), t = uTime;
        // drei Lagen echter Meereswellen, gedreht und verschieden schnell, damit sich nichts wiederholt
        float gust = smoothstep(.3, .72, texture2D(uNoise, p * .0016 + t * .0009).r), calm = mix(.45, 1., smoothstep(.5, 9., dep));
        vec3 a = texture2D(uWave, p * .0137 + t * vec2(.0052, .0021)).rgb, b = texture2D(uWave, mat2(.8, -.6, .6, .8) * p * .0391 - t * vec2(.0071, -.0112)).rgb, c3 = texture2D(uWave, mat2(.28, .96, -.96, .28) * p * .121 + t * vec2(.021, .017)).rgb;
        vec2 s = ((a.xy - .5) * .75 + (b.xy - .5) * .9 + (c3.xy - .5) * .85) * calm * mix(.55, 1.05, gust); float far = 1. / (1. + D * .0045); vec2 sf = s * mix(.32, 1., far); vec3 N = normalize(vec3(-sf.x, 1., -sf.y));
        float nv = max(dot(-V, N), .0), F = .02 + .98 * pow(1. - nv, 5.) * mix(.62, 1., far); vec3 R = reflect(V, N); R.y = abs(R.y) + .012; R = normalize(R); vec3 sky = min(skyTex(R, mix(4.2, 1.6, far)), vec3(3.));
        float lum = dot(uHor, vec3(.3, .5, .2)) * 1.05 + dot(uSunCol, vec3(.33)) * clamp(uSun.y * 1.7, .05, 1.) * .62 * (1. - uNight * .8); vec3 shal = vec3(.05, .40, .40), mid = vec3(.010, .145, .205), deep = vec3(.004, .040, .078);
        vec3 body = mix(shal, mid, smoothstep(.5, 7., dep)); body = mix(body, deep, smoothstep(5., 34., dep)); body *= lum; float back = pow(max(dot(V, uSun), 0.), 3.) * max(0., s.x * V.x + s.y * V.z) * 1.6; body += vec3(.02, .22, .2) * back * uSunCol * (1. - uNight);
        vec3 c = mix(body, sky, F); vec3 H = normalize(uSun - V); float nh = max(dot(N, H), 0.), rg = mix(.075, .028, far), aa = rg * rg, q = nh * nh * (aa - 1.) + 1., sp = aa / (3.14159 * q * q); c += uSunCol * min(sp * (.02 + .98 * pow(1. - max(dot(-V, H), 0.), 5.)) * max(uSun.y + .12, 0.) * 1.1, 26.) * mix(1., .55, uNight);
        vec2 lu = (p + N.xz * 14. - uLampR.xy) / uLampR.zw; if (lu.x > 0. && lu.y > 0. && lu.x < 1. && lu.y < 1.) c += texture2D(uLamp, lu).rgb * uNight * (.12 + F * 1.4);
        float cap = max(a.z * .9 + b.z * .5 - .35, 0.) * gust * smoothstep(5., 18., dep) * smoothstep(900., 120., D) * 1.1; vec2 fp = p * .061 + s * .03; float lace = texture2D(uWave, fp + t * .004).r * .5 + texture2D(uWave, fp.yx * 2.7 - t * .007).g * .5; lace = 1. - smoothstep(.0, .16, abs(lace - .5));
        float ph = dep * 4.6 - t * .85 + texture2D(uNoise, p * .021).r * 7., run = smoothstep(.45, 1., sin(ph)) * smoothstep(1.5, .15, dep); float foam = clamp(cap * (.35 + lace) + run * (.25 + lace * .9) + smoothstep(.16, .01, dep) * (.3 + lace * .5), 0., 1.);
        c = mix(c, (uHor * .75 + uSunCol * clamp(uSun.y * 1.6, .08, 1.) * .3) * (1. - uNight * .75) + .01, foam * .92); float al = max(smoothstep(-.02, 2.2, dep) * .84 + F * .6, foam); al = max(al, smoothstep(1.6, 4.5, dep) * .985); if (dep <= 0. && bed > .02) al = 0.;
        float fa = 1. - exp(-pow(D * uFogD, 1.25)); c = mix(c, fogColor(V), fa * .94); gl_FragColor = vec4(c, clamp(al, 0., 1.)); }` });
    this.m = new THREE.Mesh(g, this.mat); this.m.scale.setScalar(9000); this.m.frustumCulled = false; this.m.renderOrder = 10; scene.add(this.m);
  }
}
