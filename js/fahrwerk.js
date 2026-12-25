import { clamp, damp, wrap, noise } from './util.js';
import * as M from './world_map.js';
// Fahrphysik der Autos: feste Teilschritte, Reifen mit Schraeglauf und Reibungskreis, Achslasten aus vier Federn, Getriebe, Ueberschlag.
// Vorzeichen: vx nach vorn, vy nach links, Gieren links positiv, Nicken Nase runter positiv, Wanken linke Seite hoch positiv. Alle Kraefte je Kilogramm.
export const G0 = 9.81;
const HP = 1 / 120, HK = 1 / 60, DROOP = .1, HUB = .15; // Teilschritt Spieler und andere, Aus- und Einfederweg
// va Antriebsanteil vorn, hz Federfrequenz, ro Wankwinkel und ni Nickwinkel je g, ap bestes Schraeglaufgefaehrt, le Lenkeinschlag, an Ansprechen, he Heckfreude, sh Schaltpause, br Bremse, pw Leistungsverlauf, dn Abtrieb
const T0 = { va: 0, hz: 1.45, ro: .05, ni: .03, ap: .115, le: .6, an: 3, he: .5, sh: .2, br: 1, pw: .3, dn: 0, dr: .62 };
const TYP = { compact: { va: 1, hz: 1.6, ro: .052, ni: .032, ap: .11, le: .64, an: 3.6, he: .35, sh: .2 }, sedan: {}, taxi: { hz: 1.35, ro: .058, ni: .035, an: 2.8 }, sport: { va: .3, hz: 2.15, ro: .024, ni: .016, ap: .095, an: 4.6, he: 1, sh: .09, br: 1.08, dn: .0011, dr: .72 }, police: { va: .25, hz: 1.75, ro: .036, ni: .024, ap: .1, an: 3.8, he: .7, sh: .13, br: 1.05 }, suv: { va: .5, hz: 1.35, ro: .066, ni: .04, ap: .125, an: 2.5, he: .4, sh: .24 }, pickup: { va: .15, hz: 1.45, ro: .062, ni: .042, ap: .13, le: .62, an: 2.3, he: .65, sh: .26 }, van: { va: 1, hz: 1.3, ro: .078, ni: .046, ap: .13, le: .66, an: 2.1, he: .25, sh: .28 },
  muskel: { hz: 1.6, ro: .044, ni: .034, ap: .12, le: .6, an: 4.2, he: .95, sh: .15, br: .98, dr: .6 }, limo: { hz: 1.25, ro: .05, ni: .032, ap: .115, le: .58, an: 2.9, he: .35, sh: .2 }, gelaende: { va: .5, hz: 1.2, ro: .062, ni: .042, ap: .135, le: .66, an: 2.8, he: .45, sh: .22 },
  mlaster: { va: .5, hz: 1.2, ro: .055, ni: .034, ap: .13, le: .62, an: 1.9, he: .2, sh: .32 }, panzerwagen: { va: .5, hz: 1.25, ro: .055, ni: .036, ap: .13, le: .62, an: 2.2, he: .3, sh: .28 },
  panzer: { va: .5, hz: 1.5, ro: .02, ni: .05, ap: .12, le: .85, an: 2.4, he: .1, sh: .2, br: 1.3 },
  perle: { hz: 1.5, ro: .042, ni: .03, ap: .11, le: .62, an: 4, he: .7, sh: .16 }, titan: { va: .5, hz: 1.35, ro: .05, ni: .036, ap: .13, le: .66, an: 3.2, he: .35, sh: .16, br: 1.1 }, monarch: { va: .15, hz: 1.6, ro: .034, ni: .024, ap: .105, an: 4, he: .6, sh: .1, br: 1.06 }, komet: { va: .35, hz: 2.3, ro: .018, ni: .012, ap: .09, an: 5.2, he: .75, sh: .06, br: 1.18, dn: .0016, dr: .72 } };
for (const k in TYP) TYP[k] = { ...T0, ...TYP[k] };
export const GANG = [0, .155, .27, .41, .58, .79, 1.07]; // Endtempo je Gang als Anteil der Spitze
const tq = r => r < .18 ? .8 : clamp(1 - 1.15 * (r - .66) ** 2, .2, 1); // Drehmoment ueber Drehzahl (0..1)
const zug = (S, T, v, g) => S.acc * 1.12 * (GANG[1] / GANG[g]) ** T.pw * tq(v / (S.top * GANG[g]));
const kurve = (s, f) => s < 1 ? s * (1.5 - .5 * s * s) : 1 - f * (1 - Math.exp((1 - s) * .8)); // Seitenkraft ueber Schraeglauf, 1 = Scheitel
const _d = {};
/** Zwei Tasten lenken: zuegig hinein, noch schneller zurueck in die Mitte, bei hohem Tempo ruhiger */
export function lenken(c, st, dt) { const v = Math.abs(c.speed), z = c.steer * st < 0 || Math.abs(st) < Math.abs(c.steer), r = z ? 1 / (.035 + v * .0007) : 1 / (.04 + v * .0016); c.steer += clamp(st - c.steer, -r * dt, r * dt); }
function daten(c) { const S = c.s, T = TYP[c.kind] || TYP.sedan, g = c.g, a = g.wf || 1.4, b = -g.wr || 1.4, t = g.track || .8; let e = 0; { const v = S.top; e = zug(S, T, v, 6) - .25; } return c.fz = { S, T, a, b, t, Lw: a + b, kz: a * b * (c.kind === 'van' || c.kind === 'pickup' ? 1.12 : .98), kx: (c.W * c.W + c.H * c.H * .25) / 3 + .08, ky: (c.L * c.L + c.H * c.H * .25) / 3 * .86, cd: Math.max(.2, e) / (S.top * S.top), om: 2 * Math.PI * T.hz }; }
const LX = [1, 1, -1, -1], LW = [1, -1, 1, -1];
export function autoPhysik(c, dt, W) {
  const me = c === W.player?.car; c.t += dt; if (c.hp <= 0) c.thr = 0;
  // Schlaf: stehende Wagen kosten nichts
  if (!me && !c.ov && c.ruhe > .6 && !c.thr && c.vx === 0 && c.vz === 0 && !c.yr && !c.vy && c.rx === c.x && c.rz === c.z && !c.sunk) return; if (c.rx !== c.x || c.rz !== c.z) c.ruhe = 0;
  const F = c.fz?.S === c.s ? c.fz : daten(c), n = Math.max(1, Math.round(dt / (me || c.keep ? HP : HK))), h = dt / n, q = _d; q.off = M.roadDist(c.x, c.z) > 1.5 && !M.inCity(c.x, c.z, 10) && c.z < 420 && c.y > .5 ? 1 : 0; q.eis = c.z > -800 ? 0 : M.snowAt(c.x, c.z); q.me = me; q.nass = c.y < 1.9 ? 1 : 0;
  q.fall = 0; const y0 = c.y; for (let i = 0; i < n; i++) { if (c.ov) rollen(c, F, h, W, q); else schritt(c, F, h, W, q); if (!c.sunk) c.collide(W); if (!Number.isFinite(c.x + c.z + c.y + c.yaw + c.vx + c.vz)) { c.x = c.rx ?? 0; c.z = c.rz ?? 0; c.y = y0 || 3; c.yaw = c.yaw || 0; c.vx = c.vz = c.vy = c.yr = c.vp = c.vq = 0; c.ov = 0; c.hub = null; c.settle(); } }
  if (!c.thr && !c.air && !c.ov && Math.hypot(c.vx, c.vz) < .05 && Math.abs(c.yr) < .03 && Math.abs(c.vy) < .05) { c.vx = c.vz = c.yr = 0; c.ruhe = (c.ruhe || 0) + dt; if (c.ruhe > .6) c.vy = 0; } else c.ruhe = 0; c.rx = c.x; c.rz = c.z;
  if (c.y < -.5 && !c.sunk) { c.sunk = .001; W.fx?.splash(c.x, c.z, 26, 1.6); W.onSink?.(c); } if (c.sunk) { c.sunk += dt; const k = Math.exp(-3 * dt); c.vx *= k; c.vz *= k; c.vy = 0; c.hy = 0; c.y = Math.max(-6, -.4 - c.sunk * .8); c.thr = 0; c.sf = c.sr = c.slip = c.sq = 0; }
}
function schritt(c, F, h, W, q) {
  const { S, T, a, b, t, Lw } = F, s = Math.sin(c.yaw), co = Math.cos(c.yaw), hub = c.hub || (c.hub = [NaN, NaN, NaN, NaN]), dw = c.dw || (c.dw = [0, 0, 0, 0]), fi = c.fi || (c.fi = [0, 0, 0, 0]);
  // ---- Federung: vier Raeder tasten den Boden ab, der Aufbau steht auf ihnen
  let Y = c.y + (c.hy || 0), P = c.pitch + (c.lp || 0), R = wrap(c.roll + (c.lr || 0)), vY = c.vy || 0, vP = c.vp || 0, vR = c.vq || 0; const K = F.om * F.om, C = 2 * F.om * .4, sf = b / Lw, sr = a / Lw, v0 = Math.hypot(c.vx, c.vz), rauh = q.me && q.off && v0 > 1 ? .05 : 0;
  let N = 0, aP = 0, aR = 0, cont = 0, nf = 0, nr = 0, J = 0;
  for (let i = 0; i < 4; i++) {
    const lx = LX[i] > 0 ? a : -b, lw = LW[i] * t, px = c.x + s * lx + co * lw, pz = c.z + co * lx - s * lw; let g = M.groundH(px, pz, c.y + 1.5); if (rauh) g += (noise(px * 1.1, pz * 1.1) - .5) * rauh; const z = Y - lx * Math.sin(P) + lw * Math.sin(R), vz = vY - lx * vP + lw * vR, st = LX[i] > 0 ? sf : sr;
    const o = hub[i], neu = !(Math.abs(g - o) < .7); { /* Kanten: der Reifen schluckt den Bordstein, statt den Wagen hochzuwerfen; Steigungen folgt das Rad ohne Verzug */ const gl = c.gl || (c.gl = [g, g, g, g]), ra = c.ra || (c.ra = [0, 0, 0, 0]); if (neu) ra[i] = 0; else { ra[i] += (clamp((g - gl[i]) / h, 0, 14) - ra[i]) * Math.min(1, 7 * h); gl[i] = g; if (g > o) g = Math.max(g - .17, Math.min(g, o + (1.5 + ra[i] * 1.2) * h)); } gl[i] = neu ? g : gl[i]; } const w = Math.max(g, z - DROOP), dv = neu ? 0 : (w - o) / h; hub[i] = w; if (w > g + 1e-6) { dw[i] = vz; fi[i] = 0; continue; }
    dw[i] = dv; const x = w - z; cont++; let f = st * .5 * G0 + K * .25 * x + C * .25 * (dv < vz ? 1.8 * Math.max(dv - vz, -2.4) : Math.min(dv - vz, 1.5)); if (x > .075) f += K * (dv > vz ? 2.2 : .2) * (x - .075); fi[i] = f = Math.max(0, f); N += f; aP -= f * lx; aR += f * lw; if (i < 2) nf += f; else nr += f;
    if (x > HUB) { const m = 1 / (1 + lx * lx / F.ky + lw * lw / F.kx), e = (x - HUB) * m, vn = Math.min(dv, 14) - vz, j = vn > 0 ? vn * m : 0; Y += e; P -= e * lx / F.ky; R += e * lw / F.kx; vY += j; vP -= j * lx / F.ky; vR += j * lw / F.kx; J += j; if (vn > q.fall) q.fall = vn; } // durchgeschlagen
  }
  const wf = (hub[0] + hub[1]) / 2, wh = (hub[2] + hub[3]) / 2, gp = Math.atan2(wh - wf, Lw), gr = Math.atan2((hub[0] + hub[2] - hub[1] - hub[3]) / 2, 2 * t), py = (wf * b + wh * a) / Lw, boden = cont > 0; c.gp = gp; c.gr = gr;
  // ---- Laengs und quer
  let vx = c.vx * s + c.vz * co, vy = c.vx * co - c.vz * s, r = c.yr; const tp = clamp(Math.tan(gp), -1.7, 1.7), tr = clamp(Math.tan(gr), -1.7, 1.7), Nt = N + J / h; let ax = 0, ay = 0, ar = 0; c.vor = (c.vor || 0);
  if (boden) { ax += Nt * tp / (1 + tp * tp); ay -= Nt * tr / (1 + tr * tr); } { const w = Math.hypot(vx, vy), k = F.cd * w + (boden ? (q.off ? .13 : 0) + (q.nass ? .3 : 0) : 0); ax -= vx * k; ay -= vy * k; } vx += clamp(ax, -400, 400) * h; vy += clamp(ay, -400, 400) * h;
  const thr0 = c.sunk ? 0 : c.thr, cmd = clamp(c.steer, -1, 1), av = Math.abs(vx), w = Math.hypot(vx, vy); let rev = 0, B = c.brk ? 1 : 0, gas = 0; if (thr0 > 0) { if (vx < -.6) B = 1; else gas = thr0; c.rw = 0; } else if (thr0 < 0) { if (vx > .7 || (c.rw = (c.rw || 0) + h) < .22 && vx > -.4 && c.kam) B = 1; else { rev = -thr0; B = 0; } if (vx > 3) { c.rw = 0; c.kam = 1; } } else c.rw = 0; if (rev && vx < -1) c.kam = 0;
  // Getriebe
  c.gear ||= 1; c.sh = Math.max(0, (c.sh || 0) - h); const vg = S.top * GANG[c.gear]; if (vx < -.5) c.gear = 1; else if (!c.sh && boden && !c.hb && !(c.dk > .3)) { const dreh = av / vg; if (dreh > (gas > .6 ? .97 : .7) && c.gear < 6) { c.gear++; if (gas) c.sh = T.sh; } else if (c.gear > 1 && av < S.top * GANG[c.gear - 1] * (gas > .6 ? .8 : .45)) { c.gear--; } }
  let Fe = gas ? gas * zug(S, T, av, c.gear) * (c.sh > 0 ? .12 : 1) : 0; if (rev) Fe = -rev * S.acc * .62 * Math.max(0, 1 - (av / 11.5) ** 3);
  const mu = S.grip * .147 * (q.off ? .8 : 1) * (1 - .47 * q.eis), hb = c.hb && !c.sunk ? 1 : 0, /* Spielgriff: der eigene Wagen haelt in Kurven mehr als ein echter, und mit Bremse dreht er sich scharf ein */ wd = c.wd = damp(c.wd || 0, q.me && (B || hb) && vx > 4 ? Math.abs(cmd) : 0, 10, h), gq = (q.me ? 1.35 - .25 * q.eis : 1) * (1 + .4 * wd), aL = mu * gq * G0, be = w > 1.5 ? Math.atan2(vy, Math.max(.5, av)) : 0, vor = vx >= -.3;
  let sfv = 0, srv = 0, use = 0, dfe = 0;
  if (boden) {
    // geglaettete Achslasten: auf Kuppen leicht, beim Bremsen vorn schwer
    const lg = 1 - Math.exp(-h * 26); c.nf = (c.nf ?? sf * G0) + (Math.min(nf, G0 * 1.3) - (c.nf ?? sf * G0)) * lg; c.nr = (c.nr ?? sr * G0) + (Math.min(nr, G0 * 1.3) - (c.nr ?? sr * G0)) * lg; const Nf = c.nf * .75 + sf * G0 * .25, Nr = c.nr * .75 + sr * G0 * .25;
    // Drift: von Hand eingeleitet oder mit Gas ausgebrochen; Winkel folgt der Lenkung und laesst sich abfangen
    const dz = vor && w > 5 && (hb && Math.abs(cmd) > .15 || c.dk > .04 && Math.abs(be) > .14 || gas > .5 && T.he > .6 && Math.abs(be) > .3); c.dk = damp(c.dk || 0, dz ? 1 : 0, dz ? 9 : 6, h); const dk = c.dk;
    // Lenkwinkel: Tastendruck voll = Reifen kurz vor dem Scheitel, egal bei welchem Tempo; im Drift lenkt die Vorderachse gegen
    const geo = Math.atan(Lw * aL / Math.max(9, vx * vx)), dm = Math.min(T.le, geo + T.ap * (q.off || q.eis ? .75 : .5)), bf = Math.atan2(vy + a * r, Math.max(1, av)); let de = cmd * dm; if (vor && w > 3) { const e = be - clamp(be, -.1, .1); de += e * .8 * (1 - dk); if (dk > .02) de += (clamp(bf + cmd * T.ap * .95, -.7, .7) - de) * dk; } de = clamp(de, -.72, .72); c.de = (c.de || 0) + clamp(de - (c.de || 0), -10 * h, 10 * h); de = c.de; const cd = Math.cos(de), sd = Math.sin(de);
    // Bremse mit ABS: beim Lenken bleibt Seitenfuehrung uebrig; am Berg haelt der Wagen von selbst
    if (!gas && !rev && av < .7) B = 1; const bk = B ? 11.6 * T.br * Math.min(1.35, mu) * (1 - (.5 + .3 * clamp((18 - av) / 9, 0, 1)) * wd) : gas || rev ? 0 : .55 + av * .018, fr = (1 - .3 * Math.abs(cmd) * (av > 4 ? 1 : 0)) , mf = mu * Nf, mr = mu * 1.05 * Nr;
    let bxf = Math.min(bk * .62, mf * .95 * fr), bxr = hb ? 0 : Math.min(bk * .38, mr * .85 * fr); { const mx = Math.abs(vx) / h, su = bxf + bxr; if (su > mx) { bxf *= mx / su; bxr *= mx / su; } } const sg = vx > 0 ? -1 : 1;
    // Antrieb mit Schlupfregelung: in der Kurve nimmt sie Gas weg, im Drift darf das Heck drehen
    const lf = mf * Math.sqrt(Math.max(.12, 1 - (c.uf || 0) ** 2 * .9)), lr = mr * (dk > .2 ? .72 : Math.sqrt(Math.max(.12, 1 - (c.ur || 0) ** 2 * (1.05 - .4 * T.he)))); let df = Fe * T.va, dr = hb ? 0 : Fe * (1 - T.va); const ew = Math.abs(df) - lf + Math.abs(dr) - lr; df = clamp(df, -lf, lf); dr = clamp(dr, -lr, lr); const zw = Math.max(Math.abs(Fe * T.va) - lf, hb ? 0 : Math.abs(Fe * (1 - T.va)) - lr, 0) * 1.5 + (dk > .2 && gas && T.va < .9 ? 5 * T.he * dk : 0); c.ws = damp(c.ws || 0, ew > -2 || dk > .2 ? zw : 0, 9, h);
    const Fxf = df + sg * bxf, Fxr = dr + sg * bxr;
    // Seitenkraefte
    const uy = vy + a * r, wx = vx * cd + uy * sd, wy = uy * cd - vx * sd, af = Math.atan2(wy, Math.abs(wx) + .6), kf = Math.sqrt(Math.max(.2, 1 - (Fxf / (mf + .01)) ** 2)), mfE = .7 / (h * (1 + a * a / F.kz)), xf = Math.abs(af) / T.ap; let fy = -Math.sign(wy) * Math.min(kurve(xf, .12) * mf * gq * kf, Math.abs(wy) * mfE);
    const ry = vy - b * r; let Fy, Fx = Fxr; const ap = T.ap * 1.06; const al = Math.atan2(ry, av + .6), xr = Math.abs(al) / ap;
    if (hb && w > .3) { const l = Math.hypot(vx, ry), m = Math.min(mr * T.dr * (1 + .5 * wd), l * .8 / h); Fx = -vx / l * m; Fy = -ry / l * m; srv = l; } else { const kr = Math.sqrt(Math.max(.2, 1 - (Fxr / (mr + .01)) ** 2)); Fy = -Math.sign(ry) * Math.min(kurve(xr, .16 + .1 * dk) * mr * gq * kr, Math.abs(ry) * .7 / (h * (1 + b * b / F.kz))); }
    c.uf = clamp(Math.abs(fy) / (mf * gq + .01), 0, 1); c.ur = clamp(Math.abs(Fy) / (mr * gq + .01), 0, 1); use = Math.max(xf, xr);
    ax = Fxf * cd - fy * sd + Fx; ay = Fxf * sd + fy * cd + Fy; ar = (a * (Fxf * sd + fy * cd) - b * Fy) / F.kz; vx += ax * h; vy += ay * h; dfe = ax;
    // Stabilitaetshilfe: Sollgierrate aus Lenkung und Haftung, im Drift Sollwinkel
    const rk = vx * Math.tan(de) / Lw, rs = vor ? clamp(cmd * aL * .96 / Math.max(2.5, av), -Math.abs(rk), Math.abs(rk)) : rk, rp = ay / Math.max(4, w); const g1 = (rs - r) * T.an * clamp(av / 3), bz = -cmd * (gas ? .74 : .45) * (hb ? 1.12 : 1), kb = cmd * be < 0 ? 2.4 : Math.abs(cmd) > .1 ? 3.6 : 2.5, g2 = (rp + (be - bz) * kb - r) * 6.5; ar += clamp(g1 * (1 - dk) + g2 * dk, -9, 9) * (cont > 1 ? 1 : .4);
    if (!srv) srv = Math.max(0, xr - 1.05) * ap * av * 1.5 + (T.va < .95 ? c.ws : 0) * .9; sfv = Math.max(0, xf - 1.05) * T.ap * av * 1.5 + (T.va > .4 ? c.ws : 0) * .9 + (B && !q.off ? Math.max(0, bk / G0 / mu - .75) * av * .22 : 0);
    if (Math.abs(vx) < .06 && !gas && !rev) vx = 0; if (w < .12 && !gas && !rev) { vy *= .5; r *= .7; }
  } else { ar = -r * .25; c.dk = damp(c.dk || 0, 0, 1, h); c.ws = damp(c.ws || 0, gas * 9, 3, h); c.de = damp(c.de || 0, cmd * .35, 8, h); c.uf = c.ur = 0; }
  r = clamp(r + ar * h, -4.5, 4.5); c.yr = r;
  const vsx = s * vx + co * vy, vsz = co * vx - s * vy; c.vx = vsx; c.vz = vsz; c.yaw = wrap(c.yaw + r * h); c.x += c.vx * h; c.z += c.vz * h;
  // ---- Aufbau: Reifenkraefte kippen ihn, Federn und Stabilisator fangen ihn auf
  const Kr = K * t * t, Kp = K * (a * a * sf + b * b * sr); aR /= F.kx; aP /= F.ky; if (boden) { aR += (ay / gq * T.ro / G0 * Kr * 1.9 - (wrap(R - gr)) * Kr * .9 - (vR - (dw[0] + dw[2] - dw[1] - dw[3]) / 4 / t * (cont > 3 ? 1 : 0)) * 1.6) / F.kx; aP -= dfe * T.ni / G0 * Kp / F.ky; } else { const zp = clamp(Math.atan2(-vY, Math.max(8, w)) * .75, -.5, .6); aP += (zp - P) * 1.5 - vP * .8; aR += -R * 1.6 - vR * .7; }
  const Nd = boden ? T.dn * av * av : 0; vY = Math.min(vY + (N - G0 - Nd) * h, 8); vP += clamp(aP, -90, 90) * h; vR += clamp(aR, -90, 90) * h; if (c.ld > 0 && cont > 1) { c.ld -= h; const o = (dw[0] + dw[1] + dw[2] + dw[3]) / 4 + .55; if (vY > o) vY += (o - vY) * Math.min(1, 30 * h); } Y += vY * h; P = clamp(P + vP * h, -1.15, 1.15); R = wrap(R + vR * h);
  // ---- Raeder und Aufbau getrennt ablegen: y, pitch, roll ist die Ebene der Raeder
  c.pitch = gp; c.roll = gr; c.y = py; c.hy = Y - py; c.lp = P - gp; c.lr = wrap(R - gr); c.vy = vY; c.vp = vP; c.vq = vR; const wy = c.wy || (c.wy = [0, 0, 0, 0]); { const sp = Math.sin(gp), sr_ = Math.sin(gr); for (let i = 0; i < 4; i++) wy[i] = clamp(hub[i] - (py - (LX[i] > 0 ? a : -b) * sp + LW[i] * t * sr_), -.16, .16); }
  c.spin += (hb ? 0 : vx + c.ws * Math.sign(Fe || 1) * (T.va > .9 ? 0 : 1)) * h / c.wr; c.ax = damp(c.ax || 0, boden ? dfe : 0, 8, h); c.ay = damp(c.ay || 0, boden ? ay : 0, 8, h);
  c.sf = sfv; c.sr = srv; c.slip = boden && (c.dk > .25 || use > 1.7) ? Math.abs(vy) : 0; c.sq = boden ? clamp((use - .8) * .5) * clamp(w / 7) + clamp(c.dk * .8 * clamp(w / 9)) * .5 + clamp(c.ws * .09) + (hb && w > 3 ? .45 : 0) + (B && av > 6 && !q.off ? .16 : 0) : 0;
  const rz = clamp(vx < -.4 ? av / 11.5 * .75 : (av + c.ws * .8) / (S.top * GANG[c.gear]), 0, 1.04); c.rpm = damp(c.rpm || 0, Math.max(rz, thr0 && av < 4 ? .3 * Math.abs(thr0) : .12, hb && gas ? .7 : 0, !boden && gas ? .95 : 0) - (c.sh > 0 ? .1 : 0), 14, h);
  // ---- Luft und Landung
  if (boden) { if (c.air > .2 && !c.sunk) landung(c, W, q, h); if (c.air) c.vm = 0; c.air = 0; } else { c.air += h; c.vm = Math.min(c.vm || 0, vY); }
  const kp = Math.abs(wrap(R - (boden ? gr : 0))); if (boden && kp > .8) { c.ov = .001; c.oy = 0; c.y = Y; c.hy = 0; c.pitch = P; c.roll = R; c.lp = c.lr = 0; }
}
function landung(c, W, q) { const v = -(c.vm || 0); if (v < 1.6) return; c.land = v; c.ld = .35; if (v > 2.4) W.audio?.thud(clamp(v / 11)); if (q.me) W.shake?.(clamp((v - 1.5) / 13, 0, .75)); if (v > 10.5) c.damage((v - 10.5) * 5, W); const n = Math.min(14, v * 1.6 | 0), sn = q.eis > .4; if (c.v > 3 || v > 4) for (let i = 0; i < n; i++) W.fx?.emit(c.x + (Math.random() - .5) * 2.4, c.y + .15, c.z + (Math.random() - .5) * 3, c.vx * .25 + (Math.random() - .5) * 4, .7 + Math.random(), c.vz * .25 + (Math.random() - .5) * 4, .9, .35, 2.4, sn ? .9 : .6, sn ? .94 : .54, sn ? 1 : .44, .2 * (1 - (W.night || 0) * .7), .4); }
/** Ueberschlag: Kasten rollt ueber seine Kanten, bleibt liegen und richtet sich nach kurzer Zeit selbst auf */
function rollen(c, F, h, W, q) {
  const s = Math.sin(c.yaw), co = Math.cos(c.yaw), g = M.groundH(c.x, c.z, c.y + 1.5); let R = c.roll, vR = c.vq || 0; c.ov += h; const gy = M.groundH(c.x + co * .8, c.z - s * .8, c.y + 1.5), gz = M.groundH(c.x - co * .8, c.z + s * .8, c.y + 1.5), gr = Math.atan2(gy - gz, 1.6); c.sf = c.sr = c.slip = c.sq = 0; c.wy = null; c.hub = null; c.dk = 0; c.ws = 0;
  const kante = R => { let m = 9, X = 0; for (const [x, y] of [[c.W, .1], [-c.W, .1], [c.W * .82, c.H], [-c.W * .82, c.H], [c.W, c.H * .55], [-c.W, c.H * .55]]) { const z = x * Math.sin(R) + y * Math.cos(R); if (z < m) { m = z; X = x * Math.cos(R) - y * Math.sin(R); } } return [-m, X]; };
  if (c.auf) { c.auf = Math.min(1, c.auf + h / .85); const u = c.auf * c.auf * (3 - 2 * c.auf); c.roll = wrap(c.r0 + wrap(gr - c.r0) * u); c.pitch = damp(c.pitch, 0, 6, h); c.y = g + kante(c.roll)[0] * (1 - u) + Math.sin(u * Math.PI) * .25; c.vx = c.vz = c.vy = c.vq = c.vp = c.yr = 0; if (c.auf >= 1) { c.auf = 0; c.ov = 0; c.y = g; c.hy = .03; c.settle(); } return; }
  c.vy -= G0 * h; c.y += c.vy * h; c.x += c.vx * h; c.z += c.vz * h; const [lift, X] = kante(R), hc = c.H * .42, Xc = -hc * Math.sin(R), Yc = hc * Math.cos(R) + lift; if (c.y <= g + lift) { const j = Math.max(0, -c.vy); if (j > 2.5) { W.audio?.thud(clamp(j / 9)); if (q.me) W.shake?.(clamp(j / 14, 0, .5)); if (j > 5) c.damage(j * .8, W); } c.y = g + lift; if (c.vy < 0) c.vy *= -.12; const N = G0 + j / h * .5; vR += clamp(N * (X - Xc) / (F.kx + hc * hc), -60, 60) * h; const vl = c.vx * co - c.vz * s, sl = vl + vR * Yc, f = clamp(sl * 6, -.6 * G0, .6 * G0); vR += -f * Yc / (F.kx + hc * hc) * h * .5; c.vx -= f * co * h; c.vz += f * s * h; const w = Math.hypot(c.vx, c.vz), k = Math.min(1, 4.6 * h / (w + .01)); c.vx -= c.vx * k; c.vz -= c.vz * k; vR *= Math.exp(-1.1 * h); c.yr *= Math.exp(-2.5 * h); c.air = 0; if (w > 3 && Math.random() < h * 26) W.fx?.sparks?.(c.x, c.y + .2, c.z, 2); } else c.air += h;
  c.vq = clamp(vR, -9, 9); c.roll = wrap(R + c.vq * h); c.pitch = damp(c.pitch, 0, 3, h); c.vp = 0; c.hy = c.lp = c.lr = 0; c.yaw = wrap(c.yaw + c.yr * h); c.rpm = damp(c.rpm || 0, .12, 3, h);
  const k = Math.abs(wrap(c.roll - gr)), still = Math.hypot(c.vx, c.vz) < 1.4 && Math.abs(c.vq) < .5; if (k < .45 && Math.abs(c.vq) < 2.5 && !c.air) { c.ov = 0; c.y = g; c.hy = 0; return; } c.oy = still ? (c.oy || 0) + h : 0; if (c.oy > .7 || c.ov > 3.2) { c.auf = .001; c.r0 = c.roll; c.oy = 0; }
}
// ---- Stoesse: starre Koerper mit Hebelarm, Restitution sinkt mit der Haerte
const reib = (vt, m, mj) => clamp(-vt * m, -mj, mj);
export function stoss(c, nx, nz, rx, rz, W, mu = .1) {
  const kz = c.fz?.kz || c.L * c.L / 2.4, wx = c.vx + c.yr * rz, wz = c.vz - c.yr * rx, vn = wx * nx + wz * nz; if (vn >= 0) return 0; const e = vn > -1 ? 0 : clamp(.26 + vn * .011, .1, .25), rn = rz * nx - rx * nz, j = -(1 + e) * vn / (1 + rn * rn / kz), tx = -nz, tz = nx, rt = rz * tx - rx * tz, vt = wx * tx + wz * tz, jt = reib(vt, 1 / (1 + rt * rt / kz), mu * j);
  c.vx += nx * j + tx * jt; c.vz += nz * j + tz * jt; c.yr = clamp(c.yr + (rn * j + rt * jt) / kz, -4.5, 4.5); wucht(c, nx * j, nz * j); return -vn;
}
/** Aufbau nickt und wankt mit dem Stoss (dvx, dvz) */
export function wucht(c, dvx, dvz) { if (c.boat || c.plane) return; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), l = dvx * s + dvz * q, o = dvx * q - dvz * s; if (Math.abs(l) + Math.abs(o) < .6) return; c.vp = clamp((c.vp || 0) - l * .11, -2.2, 2.2); c.vq = clamp((c.vq || 0) + clamp(o * .16, -2.6, 2.6), -4, 4); c.stx = (c.stx || 0) + dvx; c.stz = (c.stz || 0) + dvz; }
export function autoAuto(a, b, W) {
  const D = a.L + b.L; if (Math.abs(a.x - b.x) > D || Math.abs(a.z - b.z) > D || Math.abs(a.y - b.y) > 1.7) return false; const R = (a.W + b.W) * .94, ma = a.s.m * (a.heavy || 1), mb = b.s.m * (b.heavy || 1), ka = a.fz?.kz || a.L * a.L / 2.4, kb = b.fz?.kz || b.L * b.L / 2.4; let hit = false, mx = 0, cx = 0, cz = 0; const A = a.pts(), B = b.pts();
  let bd = 0, bp = null; for (const p of A) for (const q of B) { const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz); if (d < R && d > 1e-4 && R - d > bd) { bd = R - d; bp = [p, q, dx / d, dz / d]; } } if (!bp) return false; // tiefster Kontakt zuerst
  const los = []; los.push(bp); for (const p of A) for (const q of B) { const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz); if (d < R && d > 1e-4 && !(p === bp[0] && q === bp[1])) los.push([p, q, dx / d, dz / d]); }
  const k = mb / (ma + mb), oz = Math.max(0, bd - .01) * .8; a.x += bp[2] * oz * k; a.z += bp[3] * oz * k; b.x -= bp[2] * oz * (1 - k); b.z -= bp[3] * oz * (1 - k);
  for (const [p, q, nx, nz] of los) { const f = a.W / (a.W + b.W), px = p[0] + (q[0] - p[0]) * f, pz = p[1] + (q[1] - p[1]) * f, ax = px - a.x, az = pz - a.z, bx = px - b.x, bz = pz - b.z, ux = a.vx + a.yr * az - b.vx - b.yr * bz, uz = a.vz - a.yr * ax - b.vz + b.yr * bx, vn = ux * nx + uz * nz; if (vn >= 0) continue; hit = true;
    const e = vn > -1 ? 0 : clamp(.3 + vn * .012, .1, .28), ra = az * nx - ax * nz, rb = bz * nx - bx * nz, j = -(1 + e) * vn / (1 / ma + 1 / mb + ra * ra / ka / ma + rb * rb / kb / mb), tx = -nz, tz = nx, ta = az * tx - ax * tz, tb = bz * tx - bx * tz, jt = reib(ux * tx + uz * tz, 1 / (1 / ma + 1 / mb + ta * ta / ka / ma + tb * tb / kb / mb), .25 * j), Jx = nx * j + tx * jt, Jz = nz * j + tz * jt;
    a.vx += Jx / ma; a.vz += Jz / ma; b.vx -= Jx / mb; b.vz -= Jz / mb; a.yr = clamp(a.yr + (az * Jx - ax * Jz) / ka / ma, -4.5, 4.5); b.yr = clamp(b.yr - (bz * Jx - bx * Jz) / kb / mb, -4.5, 4.5); wucht(a, Jx / ma, Jz / ma); wucht(b, -Jx / mb, -Jz / mb); a.ruhe = b.ruhe = 0; if (-vn > mx) { mx = -vn; cx = px; cz = pz; } }
  { // wer Gas gibt, schiebt stehende Wagen weg: niemand bleibt zwischen Autos eingekeilt
    const p = a.mode === 'player' ? a : b.mode === 'player' ? b : null; if (p && Math.abs(p.thr || 0) > .1) { const o = p === a ? b : a, s = p === a ? -1 : 1, nx = bp[2] * s, nz = bp[3] * s, d = Math.sign(p.thr), f = (Math.sin(p.yaw) * nx + Math.cos(p.yaw) * nz) * d; if (f > .15 && o.mode !== 'net' && o.vx * nx + o.vz * nz < 2.2) { o.vx += nx * .5; o.vz += nz * .5; o.ruhe = 0; } } }
  if (mx > 2.2) { if (mx > 4) { const D = mx - 3.4, da = o => o.weich || .8; a.damage(D * da(a), W); b.damage(D * da(b), W); } W.crash?.(a, mx, cx, cz, b); } return hit;
}
