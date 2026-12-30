// Inselabwehr von Isla Fortaleza: neun Raketenwerfer und ein Radar schuetzen die Festung. Wer keine Erlaubnis hat, wird gewarnt und dann beschossen. In der Leitstelle stellen die drei Bewohner ein, wer herein darf und wer nicht; die Liste gilt fuer alle.
import { A } from './assets.js'; import { Pool } from './props.js'; import { modelMaterial, G } from './materials.js';
import { LEIT, RADAR, WERFER } from './leitstelle.js'; import { HERREN } from './festungswache.js'; import { chef } from './net.js'; import { konto } from './konto.js';
import * as M from './world_map.js';
import { clamp, wrap, dist2 } from './util.js';
const Y = 4.4, PI = Math.PI, FRIST = 12, ABW = { n: 'Inselabwehr', dmg: 210, rak: 1, no: 1, rad: 10 }, klein = n => String(n || '').trim().toLowerCase(), bewohner = n => HERREN.includes(klein(n)) || chef(n);
/** Luftraum ueber der Insel samt Rand */ const B = [560, -1590, 1470, -1010];
export const imRaum = (x, z, r = 0) => x > B[0] - r && x < B[2] + r && z > B[1] - r && z < B[3] + r;
const MODUS = ['Aus: jeder darf auf die Insel', 'An: nur wer auf der Liste steht'];
export class Abwehr {
  constructor(W) { this.W = W; const m = modelMaterial(); this.k = new Pool(W.e.scene, A.geo.flakkopf, m, 9); this.r = new Pool(W.e.scene, A.geo.radarkopf, m, 1); this.T = WERFER.map(([x, z], i) => ({ x, z, yaw: i * 2.1, cd: i * .4, ru: 0 })); this.L = []; this.t = 0; this.e = new Float32Array(16); this.e[15] = 1; W.shops.push({ x: LEIT.x, z: LEIT.z, typ: 'festung', fk: 'abwehr', k: 'L', n: 'Leitstelle', u: 'Inselabwehr', c: '#ff8a5c', d: 1 }); }
  /** [Nummer, Betrieb, erlaubt, wird abgeschossen, wird von der Insel gebracht, Flughafen nur fuer die Liste, darf fliegen, darf nicht fliegen]; hoehere Nummer gilt */
  get buch() { const R = this.W.records; let b = R.abwehr; if (!Array.isArray(b) || !Array.isArray(b[2]) || !Array.isArray(b[3])) b = R.abwehr = [0, 1, [], []]; for (const i of [4, 6, 7]) if (!Array.isArray(b[i])) b[i] = []; b[5] = b[5] ? 1 : 0; return b; }
  get bewohner() { return this.W.festung.freund; }
  /** darf dieser Name auf die Insel? */
  erlaubt(n) { const b = this.buch, k = klein(n); return bewohner(n) || (b[3].includes(k) || b[4].includes(k) ? false : !b[1] || b[2].includes(k)); }
  /** nur die Bewohner duerfen der Inselwehr befehlen */ herr(n) { return bewohner(n); }
  /** wird er beschossen? Verwiesene bringt die Inselwehr nur hinaus */
  schuss_(n) { return !this.erlaubt(n) && !this.buch[4].includes(klein(n)); }
  /** darf er vom Flughafen aus fliegen? Das bestimmt, wem der Flughafen gehoert */
  fliegen(n = konto.id || this.W.nick) { const b = this.buch, k = klein(n); return bewohner(n) || (b[7].includes(k) ? false : !b[5] || b[6].includes(k)); }
  get wer() { return konto.id || this.W.nick; }
  get ich() { return this.bewohner || this.erlaubt(konto.id || this.W.nick); }
  /** gerade im Dienst oder in einer Mission: dann schweigt die Abwehr */
  pause() { const W = this.W; return !!(W.mis.cur || W.job || W.jobs?.d || W.geleit?.d || W.kran?.d || W.reise?.f || W.pflug?.f || W.title || W.resp || W.raum.an || W.player.dead || W.player.god || W.player.hidden); }
  update(dt) {
    const W = this.W, P = W.player, d = dist2(P.x, P.z, 1020, -1300); this.L = this.L.filter(s => W.act.shots.includes(s)); if (d > 1150) { this.w = 0; if (this.k.m.visible) { this.k.begin(); this.k.end(); this.r.begin(); this.r.end(); } return; }
    const c = P.car, drin = imRaum(P.x, P.z, 45) && P.y < 330, /* auch dicht vor der Kueste */ weg = drin && !this.pause() && !this.ich, raus = weg && !this.schuss_(this.wer), feind = weg && !raus, H = this.hauptziel(feind);
    if (raus) this.verweis(dt); else this.vt = 0;
    if (feind) { this.w = (this.w || 0) + dt; if (this.w < FRIST) { const s = Math.ceil(FRIST - this.w); if (s !== this.s) { this.s = s; if (s === FRIST) { W.audio.alert(); W.hud.toast('Gesperrter Luftraum! Dreh um, sonst schießt die Inselabwehr.', 4); } else if (s <= 5) W.audio.tone(980, .09, .12, 'square', 980); if (s === 8 || s <= 4) W.hud.toast(`Inselabwehr feuert in ${s}`, 1.2); } } } else { this.w = Math.max(0, (this.w || 0) - dt * 2); this.s = 0; }
    /* Raketen lenken nach; in engen Kurven und mit eigenen Raketen wird man sie los */ for (const s of this.L) { const z = s.zi, q = z.ich ? P.car || P : z; s.al += dt; s.sp = Math.min(s.sp + 170 * dt, Math.max(210, (z.ich ? Math.hypot(P.vx || 0, P.vz || 0) : q.v || 0) + 95)); if (s.al > .45) W.jetrak.lenk(s, { x: q.x, y: q.y, z: q.z, H: q.H || 1.6, fly: q.fly, vx: q.vx, vy: q.vy, vz: q.vz }, dt, 3.1); if (z.ich ? this.pause() || !imRaum(P.x, P.z, 420) : q.hp <= 0 || q.gone) s.t = Math.min(s.t, .3); }
    this.w0 = feind; if (feind && this.w >= FRIST && !W.act.hetze) W.iwehr?.jage();
    const feuer = H && (H.ich ? this.w >= FRIST : true); if (feuer && (this.t -= dt) <= 0 && this.L.length < (H.ich ? 3 : 2)) this.schuss(H);
    this.bild(dt, H, d); void c;
  }
  /** Verwiesene bekommen eine Frist, dann bringt die Inselwehr sie aufs Festland. Ohne Schuss und ohne Schaden */
  verweis(dt) {
    const W = this.W, P = W.player; if (!this.vt) { this.vt = FRIST + 3; W.audio.alert(); W.hud.toast('Du darfst nicht auf diese Insel. Dreh um, sonst bringt dich die Inselwehr weg.', 5); return; } const a = Math.ceil(this.vt), s = Math.ceil(this.vt -= dt); if (s !== a && s > 0 && s <= 5) W.hud.toast(`Die Inselwehr bringt dich in ${s} weg`, 1.2); if (this.vt > 0) return;
    this.vt = FRIST + 3; W.control = false; W.hud.fade(1, .5); W.later(.7, () => { const c = P.car; if (W.title || P.dead) return; P.leave(true); if (c && !c.rp && !c.net) W.cars.remove(c); const g = M.nearestEdge(330, -420) || { x: 0, z: 0 }, q = { x: g.x, z: g.z }, y = M.groundH(q.x, q.z); M.pushOut(q, .6, y + .1, y + 1.7); P.place(q.x, q.z, 0); W.net?.daneben(); W.cam3.snap(); W.control = true; W.hud.fade(0, .7); W.hud.toast('Die Inselwehr hat dich aufs Festland gebracht.', 4); });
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
  aendern(f) { const b = this.buch; f(b); b[0]++; b[2] = b[2].slice(-24); for (const i of [3, 4, 6, 7]) b[i] = b[i].slice(-24); this.st = 0; this.W.audio.click(); this.W.save(0); }
  /** alle, ueber die man entscheiden kann: wer da ist und wer schon auf einer Liste steht */
  namen() { const b = this.buch; return [...new Map([...[2, 3, 4, 6, 7].flatMap(i => b[i].map(n => [n, n])), ...this.W.net.others.filter(o => o.live).map(o => [klein(o.echt), o.echt])])].filter(([k]) => k && !bewohner(k)); }
  pult(seite = 0) {
    const W = this.W, H = W.hud, b = this.buch; if (!this.bewohner) return H.dialog('Leitstelle', 'Der Handscanner bleibt rot. Zugang haben nur die Bewohner der Insel.', [['Schade', '']]);
    const N = this.namen(), n = 2, S = N.slice(seite * n, seite * n + n), da = k => W.net.others.some(o => o.live && klein(o.echt) === k), neu = s => W.later(.05, () => this.pult(s));
    H.dialog('Meine Insel', `${b[1] ? 'Die Abwehr ist scharf: Wer nicht auf der Liste steht, wird beschossen.' : 'Jeder darf auf die Insel, außer du verbietest es ihm.'}${N.length ? ' Tippe einen Spieler an und entscheide.' : ' Gerade ist sonst niemand da.'}`, [['Rote Garde', W.garde.an ? 'Ist bei dir. Aufstellung und Halt' : 'Deine Truppe marschiert hinter dir', () => W.later(.05, () => W.garde.menue())], ['Inselwehr losschicken', 'Auf irgendwen, egal wo er gerade ist', () => W.later(.05, () => this.schick())], [b[1] ? 'Abwehr ausschalten' : 'Abwehr scharf schalten', MODUS[b[1]], () => { this.aendern(b => { b[1] = b[1] ? 0 : 1; }); neu(seite); }], [b[5] ? 'Flughafen für alle öffnen' : 'Flughafen nur mit Erlaubnis', b[5] ? 'Jetzt fliegen nur, wem du es erlaubst' : 'Jetzt darf jeder hier fliegen, außer du verbietest es', () => { this.aendern(b => { b[5] = b[5] ? 0 : 1; }); neu(seite); }], ...S.map(([k, name]) => [name, `${da(k) ? 'Online' : 'Offline'} · ${this.lage(k)} · ${this.fliegen(k) ? 'darf fliegen' : 'darf nicht fliegen'}`, () => W.later(.05, () => this.einer(k, name, seite))]), ...(N.length > n ? [[(seite + 1) * n < N.length ? 'Weitere' : 'Zum Anfang', `Seite ${seite + 1} von ${Math.ceil(N.length / n)}`, () => neu((seite + 1) * n < N.length ? seite + 1 : 0)]] : []), ['Fertig', '']]);
  }
  /** die Inselwehr auf jemanden schicken, auch wenn er der Insel nie zu nahe kam */
  schick(seite = 0) {
    if (!this.bewohner) return this.pult();
    const W = this.W, H = W.hud, P = W.player, n = 4, N = W.net.others.filter(o => o.live && !bewohner(o.echt)), S = N.slice(seite * n, seite * n + n), zurueck = () => W.later(.05, () => this.pult()), weit = o => { if (!o.h) return 'Online'; const d = dist2(o.h.x, o.h.z, P.x, P.z); return d < 1000 ? `${Math.round(d / 10) * 10} m von dir` : `${(d / 1000).toFixed(1).replace('.', ',')} km von dir`; };
    H.dialog('Inselwehr losschicken', N.length ? 'Wen soll sie jagen? Das Transportflugzeug fliegt sofort hin, egal wo er ist.' : 'Gerade ist niemand online, den sie jagen kann.', [...S.map(o => [o.echt || o.name, weit(o), () => W.iwehr.befehl(o)]), ...(N.length > n ? [[(seite + 1) * n < N.length ? 'Weitere' : 'Zum Anfang', '', () => W.later(.05, () => this.schick((seite + 1) * n < N.length ? seite + 1 : 0))]] : []), ['Zurück', '', zurueck]]);
  }
  lage(k) { return this.erlaubt(k) ? 'darf auf die Insel' : this.schuss_(k) ? 'wird abgeschossen' : 'wird weggebracht'; }
  /** ein Spieler: Insel und Flughafen getrennt */
  einer(k, name, seite) {
    const W = this.W, f = this.fliegen(k), o = W.net.others.find(o => o.live && klein(o.echt) === k), setz = i => () => { this.aendern(b => { for (const j of [2, 3, 4]) b[j] = b[j].filter(q => q !== k); b[i].push(k); }); W.later(.05, () => this.einer(k, name, seite)); }, jetzt = this.erlaubt(k) ? 2 : this.schuss_(k) ? 3 : 4, m = i => i === jetzt ? '✓ ' : '';
    W.hud.dialog(name, `Jetzt: ${this.lage(k)}, ${f ? 'darf' : 'darf nicht'} von deinem Flughafen fliegen.`, [[m(2) + 'Darf auf die Insel', 'Niemand schießt auf ihn', setz(2)], [m(4) + 'Darf nicht auf die Insel', 'Die Inselwehr bringt ihn aufs Festland, ohne Schuss', setz(4)], [m(3) + 'Abschießen', 'Raketen, sobald er der Insel zu nahe kommt', setz(3)], [f ? 'Fliegen verbieten' : 'Fliegen erlauben', f ? 'Kein Ticket und keine Maschine mehr am Flughafen' : 'Darf wieder Tickets kaufen und Maschinen holen', () => { this.aendern(b => { b[6] = b[6].filter(q => q !== k); b[7] = b[7].filter(q => q !== k); b[f ? 7 : 6].push(k); }); W.later(.05, () => this.einer(k, name, seite)); }], ...(o ? [['Jetzt jagen lassen', 'Das Transportflugzeug fliegt hin und wirft Panzer, Boote und Soldaten ab', () => W.iwehr.befehl(o)]] : []), ['Zurück', '', () => W.later(.05, () => this.pult(seite))]]);
  }
  // ---- fuer alle gleich: nur Bewohner senden, die hoehere Nummer gilt
  pack() { const b = this.buch; return this.bewohner && b[0] ? b : null; }
  lesen(o, a) { if (!Array.isArray(a) || !bewohner(o.echt)) return; const v = a[0] | 0, L = q => (Array.isArray(q) ? q : []).filter(n => typeof n === 'string').slice(0, 24).map(n => klein(n).slice(0, 24)); if (v <= this.buch[0] || v > 1e6) return; this.W.records.abwehr = [v, a[1] ? 1 : 0, L(a[2]), L(a[3]), L(a[4]), a[5] ? 1 : 0, L(a[6]), L(a[7])]; }
}
