import * as M from './world_map.js';
// Fallende Koerper: 15 Punkte mit festen Abstaenden (Verlet). Daraus entstehen die Drehungen der Knochen.
const PE = 0, CH = 1, HE = 2, SL = 3, EL = 4, HL = 5, SR = 6, ER = 7, HR = 8, TL = 9, KL = 10, FL = 11, TR = 12, KR = 13, FR = 14, N = 15;
const LINK = [[PE, CH], [CH, HE], [CH, SL], [SL, EL], [EL, HL], [CH, SR], [SR, ER], [ER, HR], [PE, TL], [TL, KL], [KL, FL], [PE, TR], [TR, KR], [KR, FR], [SL, SR], [TL, TR], [SL, TL], [SR, TR], [SL, TR], [SR, TL], [HE, SL], [HE, SR], [PE, SL], [PE, SR]];
// Mindestabstaende halten Gelenke davon ab, durchzuklappen
const MIN = [[HL, SL, .55], [HR, SR, .55], [FL, TL, .62], [FR, TR, .62], [KL, KR, .4], [KL, CH, .75], [KR, CH, .75], [HE, PE, .93], [EL, PE, .5], [ER, PE, .5]];
const RAD = [.13, .15, .11, .09, .05, .04, .09, .05, .04, .1, .07, .06, .1, .07, .06], v0 = [0, 0, 0], v1 = [0, 0, 0], v2 = [0, 0, 0];
export class Ragdoll {
  /** p: 15 Weltpunkte, vel: Grundgeschwindigkeit, hit: Hoehe des Treffers (0 Fuss .. 1 Kopf) */
  constructor(p, vel, hit = .6) {
    this.p = Float32Array.from(p); this.o = new Float32Array(N * 3); this.t = 0; this.acc = 0; this.still = 0; const y0 = Math.min(p[FL * 3 + 1], p[FR * 3 + 1]), H = Math.max(.5, p[HE * 3 + 1] - y0), sp = Math.random() - .5; this.L = LINK.map(([a, b]) => this.d(a, b)); this.sp = MIN.map(([a, b]) => this.span(a, b)); this.m = MIN.map((q, i) => q[2] * this.sp[i]); const h = 1 / 60;
    for (let i = 0; i < N; i++) { const y = (p[i * 3 + 1] - y0) / H, k = .72 + .56 * Math.max(0, 1 - Math.abs(y - hit) * 1.7), j = .35; const w = [vel[0] * k + sp * (p[i * 3 + 2] - p[2]) * 3 + (Math.random() - .5) * j, vel[1] * (.75 + .5 * y) + (Math.random() - .5) * j, vel[2] * k - sp * (p[i * 3] - p[0]) * 3 + (Math.random() - .5) * j]; for (let c = 0; c < 3; c++) this.o[i * 3 + c] = p[i * 3 + c] - w[c] * h; }
  }
  d(a, b) { const p = this.p; return Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]); }
  /** groesster moeglicher Abstand zweier Punkte ueber die Glieder dazwischen */
  span(a, b) { const via = { [HL + '_' + SL]: EL, [HR + '_' + SR]: ER, [FL + '_' + TL]: KL, [FR + '_' + TR]: KR, [KL + '_' + KR]: TL, [KL + '_' + CH]: TL, [KR + '_' + CH]: TR, [HE + '_' + PE]: CH, [EL + '_' + PE]: SL, [ER + '_' + PE]: SR }[a + '_' + b]; return a === KL && b === KR ? .34 : (this.d(a, via) + this.d(via, b)) * (b === CH ? .72 : 1); }
  step(dt) {
    if (this.still > 1.2) return; this.acc = Math.min(.12, this.acc + dt); const h = 1 / 60, p = this.p, o = this.o; let n = 0; while (this.acc >= h && n++ < 8) {
      this.acc -= h; this.t += h; let mv = 0; for (let i = 0; i < N * 3; i++) { const v = (p[i] - o[i]) * .992; o[i] = p[i]; p[i] += v; if (i % 3 === 1) p[i] -= 11.5 * h * h; mv += Math.abs(v); } { const e = Math.min(1, Math.max(0, (this.t - .45) / .9)) * .5; if (e > 0 && this.t < 1.6) MIN.forEach((q, i) => { if (i !== 4) this.m[i] = this.sp[i] * (q[2] + (.96 - q[2]) * (i < 2 ? e * .8 : e * 1.8)); }); }
      for (let it = 0; it < 7; it++) {
        LINK.forEach(([a, b], k) => this.link(a, b, this.L[k], 1)); if (it % 2 === 0) MIN.forEach(([a, b], k) => { if (this.d(a, b) < this.m[k]) this.link(a, b, this.m[k], .5); });
        if (it === 2 || it === 6) for (let i = 0; i < N; i++) { const j = i * 3; if (it === 2 && this.t % .1 < h * 1.5) this.gy ||= new Float32Array(N); const g = (this.gy && it === 6 ? this.gy[i] : (this.gy ||= new Float32Array(N))[i] = M.groundH(p[j], p[j + 2], p[j + 1] + .7)) + RAD[i]; if (p[j + 1] < g) { p[j + 1] = g; const f = this.t < .8 ? .16 : .3; o[j] += (p[j] - o[j]) * f; o[j + 2] += (p[j + 2] - o[j + 2]) * f; if (o[j + 1] < p[j + 1]) o[j + 1] = p[j + 1]; } }
      }
      for (const i of [PE, HE, KL, KR]) { const q = { x: p[i * 3], z: p[i * 3 + 2] }; if (M.pushOut(q, .16, p[i * 3 + 1] - .1, p[i * 3 + 1] + .25)) { o[i * 3] = p[i * 3] = q.x; o[i * 3 + 2] = p[i * 3 + 2] = q.z; } }
      this.still = mv < .03 && this.t > .8 ? this.still + h : 0;
    }
  }
  link(a, b, L, s) { const p = this.p, i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.hypot(x, y, z) || 1e-5, k = (d - L) / d * .5 * s; p[i] += x * k; p[i + 1] += y * k; p[i + 2] += z * k; p[j] -= x * k; p[j + 1] -= y * k; p[j + 2] -= z * k; }
  /** globale Drehung der 16 Rechengelenke, gedreht in das Koerpersystem (yaw), in out (Quaternionen) */
  joints(out, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = this.p, dir = (r, a, b) => { const x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], l = 1 / (Math.hypot(x, y, z) || 1); r[0] = (x * c - z * s) * l; r[1] = y * l; r[2] = (x * s + z * c) * l; return r; };
    const base = (i, up, side) => { /* side zeigt zur linken Koerperseite (+x) */ const u = up, d = side[0] * u[0] + side[1] * u[1] + side[2] * u[2]; let x = side[0] - u[0] * d, y = side[1] - u[1] * d, z = side[2] - u[2] * d; const l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l; mat(out, i * 4, x, y, z, u[0], u[1], u[2], y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]); };
    base(0, dir(v0, PE, CH), dir(v1, TR, TL)); base(1, dir(v0, PE, CH), dir(v1, SR, SL)); base(2, dir(v0, PE, CH), dir(v1, SR, SL)); base(3, dir(v0, CH, HE), dir(v1, SR, SL));
    const limb = (i, par, a, b) => { const q = par * 4, x = out[q], y = out[q + 1], z = out[q + 2], w = out[q + 3]; /* -Y des Elterngelenks */ const f = [-2 * (x * y - w * z), -(1 - 2 * (x * x + z * z)), -2 * (y * z + w * x)], t = dir(v2, a, b); let k = 1 + f[0] * t[0] + f[1] * t[1] + f[2] * t[2], ax = f[1] * t[2] - f[2] * t[1], ay = f[2] * t[0] - f[0] * t[2], az = f[0] * t[1] - f[1] * t[0]; if (k < 1e-3) { k = 0; ax = 1 - 2 * (y * y + z * z); ay = 2 * (x * y + w * z); az = 2 * (x * z - w * y); } const l = 1 / Math.hypot(ax, ay, az, k); ax *= l; ay *= l; az *= l; k *= l; const o = i * 4; out[o] = k * x + ax * w + ay * z - az * y; out[o + 1] = k * y - ax * z + ay * w + az * x; out[o + 2] = k * z + ax * y - ay * x + az * w; out[o + 3] = k * w - ax * x - ay * y - az * z; };
    limb(4, 2, SL, EL); limb(5, 4, EL, HL); limb(6, 5, EL, HL); limb(7, 2, SR, ER); limb(8, 7, ER, HR); limb(9, 8, ER, HR); limb(10, 0, TL, KL); limb(11, 10, KL, FL); limb(13, 0, TR, KR); limb(14, 13, KR, FR); out.copyWithin(48, 44, 48); out.copyWithin(60, 56, 60);
  }
}
const mat = (o, i, a, b, c, d, e, f, g, h, k) => { /* Spalten x=(a,b,c) y=(d,e,f) z=(g,h,k) */ const t = a + e + k; let x, y, z, w; if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (f - h) / s; y = (g - c) / s; z = (b - d) / s; } else if (a > e && a > k) { const s = Math.sqrt(1 + a - e - k) * 2; w = (f - h) / s; x = s / 4; y = (d + b) / s; z = (g + c) / s; } else if (e > k) { const s = Math.sqrt(1 + e - a - k) * 2; w = (g - c) / s; x = (d + b) / s; y = s / 4; z = (h + f) / s; } else { const s = Math.sqrt(1 + k - a - e) * 2; w = (b - d) / s; x = (g + c) / s; y = (h + f) / s; z = s / 4; } o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w; };
