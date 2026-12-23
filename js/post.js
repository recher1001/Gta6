import * as THREE from 'three';
// HDR-Ziel mit Kantenglaettung -> Lichtgluehen -> Filmkurve, Farbstimmung, Vignette, Tempo-Unschaerfe
const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(r, q) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.s = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q); this.b = [];
    const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.mBright = M('varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1) - .5, float(i >> 1) - .5) * 2.; vec3 s = min(texture2D(t, vU + o * px).rgb, vec3(24.)); c += s / (1. + dot(s, vec3(.3)) * .25); } c *= .25; float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.6, l); gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mDown = M('varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, vU).rgb * 4.; c += texture2D(t, vU + px).rgb + texture2D(t, vU - px).rgb + texture2D(t, vU + vec2(px.x, -px.y)).rgb + texture2D(t, vU + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mUp = M('varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); c += (texture2D(t, vU + vec2(px.x, 0.)).rgb + texture2D(t, vU - vec2(px.x, 0.)).rgb + texture2D(t, vU + vec2(0., px.y)).rgb + texture2D(t, vU - vec2(0., px.y)).rgb) * 2.; c += texture2D(t, vU + px).rgb + texture2D(t, vU - px).rgb + texture2D(t, vU + vec2(px.x, -px.y)).rgb + texture2D(t, vU + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 12., 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } }); this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;
    // Umgebungsverdeckung aus der Tiefe (halbe Aufloesung), danach kantentreue Glaettung
    const DEPTH = 'uniform highp sampler2D d; uniform vec2 nf; uniform vec2 pj; float lz(vec2 u){ float z = texture2D(d, u).r * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); } vec3 vp(vec2 u){ float z = lz(u); return vec3((u * 2. - 1.) * pj * z, -z); }';
    this.mAO = M(`varying vec2 vU; ${DEPTH} uniform vec2 px; uniform float tm;
      void main(){ vec3 P = vp(vU); if (-P.z > 160.) { gl_FragColor = vec4(1.); return; } vec3 r = vp(vU + vec2(px.x, 0.)) - P, l = P - vp(vU - vec2(px.x, 0.)), t = vp(vU + vec2(0., px.y)) - P, b = P - vp(vU - vec2(0., px.y)); vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(t.z) < abs(b.z) ? t : b; vec3 N = normalize(cross(dx, dy));
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); float R = mix(.55, 1.5, smoothstep(6., 60., -P.z)), rs = clamp(R / (-P.z * pj.y) * .5, .004, .16), o = 0.; const int K = 11;
        for (int i = 0; i < K; i++) { float a = (float(i) + n) * 2.39996, q = sqrt((float(i) + .5 + n * .5) / float(K)); vec2 u = vU + vec2(cos(a) * px.x / px.y, sin(a)) * q * rs; vec3 v = vp(u) - P; float dd = dot(v, v), w = max(0., 1. - dd / (R * R * 1.6)); o += max(0., dot(v, N) - .02 - .0022 * -P.z) / (sqrt(dd) + .01) * w; }
        float ao = clamp(1. - o * 1.6 / float(K), 0., 1.); gl_FragColor = vec4(mix(ao, 1., smoothstep(90., 160., -P.z)), clamp(-P.z / 300., 0., 1.), 0., 1.); }`, { d: { value: null }, nf: { value: new THREE.Vector2(.1, 1000) }, pj: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() }, tm: { value: 0 } });
    this.mBl = M('varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec2 c = texture2D(t, vU).rg; float s = c.r, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, vU + px * float(i)).rg; float k = max(0., 1. - abs(q.g - c.g) * 300. / (.25 + c.g * 12.)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.u = { ao: { value: null }, d: { value: null }, aoK: { value: 0 }, px: { value: new THREE.Vector2() }, asp: { value: 1 }, sunC: { value: new THREE.Color() }, sharp: { value: .5 }, t: { value: null }, b: { value: null }, bloom: { value: .55 }, expo: { value: 1 }, blur: { value: 0 }, fade: { value: 0 }, gray: { value: 0 }, time: { value: 0 }, sun: { value: new THREE.Vector3() }, night: { value: 0 } };
    this.mOut = M(`varying vec2 vU; uniform sampler2D t, b, ao; uniform highp sampler2D d; uniform vec2 px; uniform vec3 sunC; uniform float bloom, expo, blur, fade, gray, time, night, aoK, asp, sharp; uniform vec3 sun;
      vec3 film(vec3 x){ x *= .92; const mat3 A = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); x = A * x * 1.6; vec3 n = x * (x + .0245786) - .000090537, q = x * (.983729 * x + .432951) + .238081; return clamp(B * (n / q), 0., 1.); }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vU - .5; vec3 h = texture2D(t, vU).rgb; if (sharp > .01) { vec3 a = texture2D(t, vU + vec2(px.x, 0.)).rgb, e = texture2D(t, vU - vec2(px.x, 0.)).rgb, f = texture2D(t, vU + vec2(0., px.y)).rgb, g = texture2D(t, vU - vec2(0., px.y)).rgb; vec3 mn = min(h, min(min(a, e), min(f, g))), mx = max(h, max(max(a, e), max(f, g))); h = clamp(h + (h * 4. - a - e - f - g) * .18 * sharp, mn * .92, mx * 1.06); }
        if (aoK > .01) { float o = texture2D(ao, vU).r; h *= mix(vec3(1.), mix(vec3(o * o * .9 + .1 * o, o, o), vec3(o), .8), aoK); }
        if (blur > .01) { float k = blur * smoothstep(.2, .8, length(c)) * .022, j = hs(gl_FragCoord.xy); h *= .28; for (int i = 0; i < 6; i++) h += min(texture2D(t, vU - c * k * (float(i) + j)).rgb, vec3(12.)) * .12; }
        if (sun.z > .01) { vec2 s = sun.xy, dl = (s - vU) / 14.; float j = hs(gl_FragCoord.xy + 3.), q = 0., w = 1.; vec2 u = vU + dl * j; for (int i = 0; i < 12; i++) { q += step(.99999, texture2D(d, clamp(u, 0., 1.)).r) * w * step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); u += dl; w *= .9; } float di = length((s - vU) * vec2(asp, 1.)); h += sunC * q * .021 * sun.z * exp(-di * 1.7); }
        vec3 g = texture2D(b, vU).rgb; h += g * bloom; h *= expo; h = film(h); float l = dot(h, vec3(.2126, .7152, .0722));
        vec3 sh = mix(vec3(.965, 1., 1.05), vec3(.9, .98, 1.14), night), hi = mix(vec3(1.035, 1.005, .95), vec3(1.02, 1., .97), night); h *= mix(sh, hi, smoothstep(.05, .7, l)); h = mix(vec3(l), h, 1.1); h = mix(h, vec3(l) * vec3(1., .96, .92), gray);
        h *= 1. - dot(c, c) * .5; h = pow(max(h, 0.), vec3(1. / 2.2)); h = mix(h, h * h * (3. - 2. * h), .16); { float q = dot(h, vec3(.33)); h += mix(vec3(.004, .012, .024), vec3(.02, .006, -.022), smoothstep(.08, .75, q)) * (1. - gray); } h += (hs(gl_FragCoord.xy + time) - .5) * .014; gl_FragColor = vec4(h * (1. - fade), 1.); }`, this.u);
    this.set(q);
  }
  set(q) { this.opt = q; this.w = 0; }
  size(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.rt?.dispose(); this.b.forEach(x => x.dispose()); this.b = [];
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.opt.msaa, depthBuffer: true }); const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rt.depthTexture = dt; this.a?.forEach(x => x.dispose()); this.a = this.opt.ao ? [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { depthBuffer: false })) : null; this.rt.texture.generateMipmaps = false;
    let a = w, c = h; for (let i = 0; i < (this.opt.bloom ? 5 : 1); i++) { a = Math.max(2, a >> 1); c = Math.max(2, c >> 1); this.b.push(new THREE.WebGLRenderTarget(this.opt.bloom ? a : 2, this.opt.bloom ? c : 2, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }
  pass(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.r.render(this.s, this.cam); }
  render(scene, cam) {
    const r = this.r, B = this.b; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); const sm = r.shadowMap.autoUpdate; r.autoClear = false;
    if (this.opt.bloom) {
      this.mBright.uniforms.t.value = this.rt.texture; this.mBright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mBright, B[0]);
      for (let i = 1; i < B.length; i++) { this.mDown.uniforms.t.value = B[i - 1].texture; this.mDown.uniforms.px.value.set(1 / B[i - 1].width, 1 / B[i - 1].height); this.pass(this.mDown, B[i]); }
      for (let i = B.length - 1; i > 0; i--) { this.mUp.uniforms.t.value = B[i].texture; this.mUp.uniforms.px.value.set(1 / B[i].width, 1 / B[i].height); this.pass(this.mUp, B[i - 1]); }
    }
    this.u.d.value = this.rt.depthTexture; this.u.px.value.set(1 / this.w, 1 / this.h); this.u.asp.value = this.w / this.h; this.u.aoK.value = this.a ? 1 : 0; this.u.sharp.value = this.opt.sharp ?? .6;
    if (this.a) { const u = this.mAO.uniforms, [x, y] = this.a, a = 1 / x.width, c = 1 / x.height, e = cam.projectionMatrix.elements; u.d.value = this.rt.depthTexture; u.nf.value.set(cam.near, cam.far); u.pj.value.set(1 / e[0], 1 / e[5]); u.px.value.set(a, c); this.pass(this.mAO, x); this.mBl.uniforms.t.value = x.texture; this.mBl.uniforms.px.value.set(a, 0); this.pass(this.mBl, y); this.mBl.uniforms.t.value = y.texture; this.mBl.uniforms.px.value.set(0, c); this.pass(this.mBl, x); this.u.ao.value = x.texture; }
    this.u.t.value = this.rt.texture; this.u.b.value = B[0].texture; this.u.bloom.value = this.opt.bloom ? .27 + this.u.night.value * .12 : 0; this.pass(this.mOut, null); r.autoClear = true;
  }
}
