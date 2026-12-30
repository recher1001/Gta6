// Inselabwehr von Isla Fortaleza: neun Raketenwerfer und ein Radar schuetzen die Festung. Wer keine Erlaubnis hat, wird gewarnt und dann beschossen. In der Leitstelle stellen die drei Bewohner ein, wer herein darf und wer nicht; die Liste gilt fuer alle.
import { A } from './assets.js'; import { Pool } from './props.js'; import { modelMaterial, G } from './materials.js';
import { LEIT, RADAR, WERFER } from './leitstelle.js'; import { HERREN } from './festungswache.js'; import { chef } from './net.js'; import { konto } from './konto.js';
import { clamp, wrap, dist2 } from './util.js';
const Y = 4.4, PI = Math.PI, FRIST = 12, ABW = { n: 'Inselabwehr', dmg: 210, rak: 1, no: 1, rad: 10 }, klein = n => String(n || '').trim().toLowerCase(), bewohner = n => HERREN.includes(klein(n)) || chef(n);
/** Luftraum ueber der Insel samt Rand */ const B = [560, -1590, 1470, -1010];
export const imRaum = (x, z, r = 0) => x > B[0] - r && x < B[2] + r && z > B[1] - r && z < B[3] + r;
const MODUS = ['Aus: jeder darf auf die Insel', 'An: nur wer auf der Liste steht'];
export class Abwehr {
  constructor(W) { this.W = W; const m = modelMaterial(); this.k = new Pool(W.e.scene, A.geo.flakkopf, m, 9); this.r = new Pool(W.e.scene, A.geo.radarkopf, m, 1); this.T = WERFER.map(([x, z], i) => ({ x, z, yaw: i * 2.1, cd: i * .4, ru: 0 })); this.L = []; this.t = 0; this.e = new Float32Array(16); this.e[15] = 1; W.shops.push({ x: LEIT.x, z: LEIT.z, typ: 'festung', fk: 'abwehr', k: 'L', n: 'Leitstelle', u: 'Inselabwehr', c: '#ff8a5c', d: 1 }); }
  /** [Nummer, Betrieb, erlaubt, gesperrt]; hoehere Nummer gilt */
  get buch() { const R = this.W.records, b = R.abwehr; if (!Array.isArray(b) || !Array.isArray(b[2]) || !Array.isArray(b[3])) R.abwehr = [0, 1, [], []]; return R.abwehr; }
  get bewohner() { return this.W.festung.freund; }
  /** darf dieser Name auf die Insel? */
  erlaubt(n) { const b = this.buch, k = klein(n); return bewohner(n) || (b[3].includes(k) ? false : !b[1] || b[2].includes(k)); }
  get ich() { return this.bewohner || this.erlaubt(konto.id || this.W.nick); }
  /** gerade im Dienst oder in einer Mission: dann schweigt die Abwehr */
  pause() { const W = this.W; return !!(W.mis.cur || W.job || W.jobs?.d || W.geleit?.d || W.kran?.d || W.reise?.f || W.title || W.resp || W.raum.an || W.player.dead || W.player.god || W.player.hidden); }
  update(dt) {
    const W = this.W, P = W.player, d = dist2(P.x, P.z, 1020, -1300); this.L = this.L.filter(s => W.act.shots.includes(s)); if (d > 1150) { this.w = 0; if (this.k.m.visible) { this.k.begin(); this.k.end(); this.r.begin(); this.r.end(); } return; }
    const c = P.car, drin = imRaum(P.x, P.z) && P.y < 330, feind = drin && !this.pause() && !this.ich, H = this.hauptziel(feind);
    if (feind) { this.w = (this.w || 0) + dt; if (this.w < FRIST) { const s = Math.ceil(FRIST - this.w); if (s !== this.s) { this.s = s; if (s === FRIST) { W.audio.alert(); W.hud.toast('Gesperrter Luftraum! Dreh um, sonst schießt die Inselabwehr.', 4); } else if (s <= 5) W.audio.tone(980, .09, .12, 'square', 980); if (s === 8 || s <= 4) W.hud.toast(`Inselabwehr feuert in ${s}`, 1.2); } } } else { this.w = Math.max(0, (this.w || 0) - dt * 2); this.s = 0; }
    /* Raketen lenken nach; in engen Kurven und mit eigenen Raketen wird man sie los */ for (const s of this.L) { const z = s.zi, q = z.ich ? P.car || P : z; s.al += dt; s.sp = Math.min(s.sp + 170 * dt, Math.max(210, (z.ich ? Math.hypot(P.vx || 0, P.vz || 0) : q.v || 0) + 95)); if (s.al > .45) W.jetrak.lenk(s, { x: q.x, y: q.y, z: q.z, H: q.H || 1.6, fly: q.fly, vx: q.vx, vy: q.vy, vz: q.vz }, dt, 3.1); if (z.ich ? this.pause() || !imRaum(P.x, P.z, 420) : q.hp <= 0 || q.gone) s.t = Math.min(s.t, .3); }
    const feuer = H && (H.ich ? this.w >= FRIST : true); if (feuer && (this.t -= dt) <= 0 && this.L.length < (H.ich ? 3 : 2)) this.schuss(H);
    this.bild(dt, H, d); void c;
  }
  /** eigener Eindringling, sonst Hubschrauber und Jets, die einen Bewohner auf der Insel jagen; Mitspieler ohne Erlaubnis verfolgen die Werfer nur mit dem Blick */
  hauptziel(feind) {
    const W = this.W, P = W.player; if (feind) return { ich: 1 }; if (this.bewohner && !this.pause()) { let z = null, b = 420; for (const u of [...W.act.helis?.L || [], ...W.act.jaeger?.L || []]) if (u.c && u.c.hp > 0 && !u.c.gone && u.c.y > Y + 8 && imRaum(u.c.x, u.c.z)) { const d = dist2(u.c.x, u.c.z, P.x, P.z); if (d < b) { b = d; z = u.c; } } if (z) return z; } return null;
  }
  schuss(z) {
    const W = this.W, q = z.ich ? W.player.car || W.player : z, T = this.T.filter(t => t.cd <= 0).sort((a, b) => dist2(a.x, a.z, q.x, q.z) - dist2(b.x, b.z, q.x, q.z)).find(t => dist2(t.x, t.z, q.x, q.z) > 14); if (!T) return; this.t = z.ich ? 1.8 : 2.2; T.cd = 5; T.ru = 1; const s = Math.sin(T.yaw), c = Math.cos(T.yaw), x = T.x + s * 2, y = Y + 5, k = T.z + c * 2, sp = 70, r = { x, y, z: k, vx: s * sp * .55, vy: sp * .84, vz: c * sp * .55, t: 9, k: 'geschoss', yaw: T.yaw, dr: 0, from: { abwehr: 1 }, w: ABW, sp, zi: z, al: 0, sucht: 1 };
    W.act.shots.push(r); this.L.push(r); W.audio.rakete(x, k); W.fx.flash(x, y, k, 60, 0xffb060); for (let i = 0; i < 9; i++) W.fx.smoke(T.x - s * i * .3, y - i * .25, T.z - c * i * .3, 1, .4); if (z.ich) { W.audio.alert(); W.hud.toast(q.fly ? 'Rakete im Anflug! Enge Kurve oder abfangen!' : 'Die Inselabwehr schießt auf dich! Weg hier!', 2.4); }
  }
  bild(dt, H, d) {
    const e = this.e, setz = (P, x, y, z, a) => { e[0] = e[10] = Math.cos(a); e[2] = -Math.sin(a); e[8] = Math.sin(a); e[5] = 1; e[12] = x; e[13] = y; e[14] = z; P.add(e, 1, 1, 1, 0); }, T = G.uTime.value, W = this.W; let q = H ? H.ich ? W.player : H : null; if (!q && (this.nt = (this.nt || 0) - dt) < 0) { this.nt = .5; this.fremder = this.buch[1] || this.buch[3].length ? W.net.others.find(o => o.live && o.h && !this.erlaubt(o.echt) && imRaum(o.h.x, o.h.z)) : null; } q ||= this.fremder?.h;
    this.k.begin(); for (const t of this.T) { t.cd -= dt; const a = q ? Math.atan2(q.x - t.x, q.z - t.z) : t.x * .13 + Math.sin(T * .13 + t.z) * 1.4, v = clamp(wrap(a - t.yaw), -1.7 * dt, 1.7 * dt); t.yaw += q ? v : v * .3; t.ru = Math.max(0, t.ru - dt * 2.2); setz(this.k, t.x - Math.sin(t.yaw) * t.ru * .35, Y, t.z - Math.cos(t.yaw) * t.ru * .35, t.yaw); } this.k.end(); this.r.begin(); setz(this.r, RADAR.x, Y, RADAR.z, T * .9 % (2 * PI)); this.r.end(); void d;
  }
  // ---- Schaltpult
  aendern(f) { const b = this.buch; f(b); b[0]++; b[2] = b[2].slice(-24); b[3] = b[3].slice(-24); this.st = 0; this.W.audio.click(); this.W.save(0); }
  pult(seite = 0) {
    const W = this.W, H = W.hud, b = this.buch; if (!this.bewohner) return H.dialog('Leitstelle', 'Der Handscanner bleibt rot. Zugang haben nur die Bewohner der Insel.', [['Schade', '']]);
    const N = [...new Map([...W.net.others.filter(o => o.live).map(o => [klein(o.echt), o.echt]), ...b[2].map(n => [n, n]), ...b[3].map(n => [n, n])])].filter(([k]) => k && !bewohner(k)), n = 4, S = N.slice(seite * n, seite * n + n), art = k => b[3].includes(k) ? 'wird abgeschossen' : b[2].includes(k) ? 'darf auf die Insel' : b[1] ? 'nicht auf der Liste: wird abgeschossen' : 'darf auf die Insel', neu = s => W.later(.05, () => this.pult(s));
    H.dialog('Leitstelle der Inselabwehr', `${b[1] ? 'Die Abwehr ist scharf. Bewohner werden nie beschossen.' : 'Die Abwehr ist aus. Nur gesperrte Spieler werden beschossen.'}${N.length ? ' Tippe einen Spieler an, um ihn umzuschalten.' : ' Gerade ist sonst niemand da.'}`, [[b[1] ? 'Abwehr ausschalten' : 'Abwehr scharf schalten', MODUS[b[1]], () => { this.aendern(b => { b[1] = b[1] ? 0 : 1; }); neu(seite); }], ...S.map(([k, name]) => [name, art(k), () => { const auf = !this.erlaubt(k); this.aendern(b => { b[2] = b[2].filter(q => q !== k); b[3] = b[3].filter(q => q !== k); b[auf ? 2 : 3].push(k); }); neu(seite); }]), ...(N.length > n ? [[(seite + 1) * n < N.length ? 'Weitere' : 'Zum Anfang', `Seite ${seite + 1} von ${Math.ceil(N.length / n)}`, () => neu((seite + 1) * n < N.length ? seite + 1 : 0)]] : []), ['Fertig', '']]);
  }
  // ---- fuer alle gleich: nur Bewohner senden, die hoehere Nummer gilt
  pack() { const b = this.buch; return this.bewohner && b[0] ? b : null; }
  lesen(o, a) { if (!Array.isArray(a) || !bewohner(o.echt)) return; const v = a[0] | 0, L = q => (Array.isArray(q) ? q : []).filter(n => typeof n === 'string').slice(0, 24).map(n => klein(n).slice(0, 24)); if (v <= this.buch[0] || v > 1e6) return; this.W.records.abwehr = [v, a[1] ? 1 : 0, L(a[2]), L(a[3])]; }
}
