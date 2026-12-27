// Jobs aus dem Handy: Paketbote, Muellabfuhr, Rettungsdienst, Feuerwehr. Der Dienstwagen steht sofort bereit, wer oft arbeitet, steigt auf und verdient mehr.
// Laeuft einer davon, zeigt W.job auf den Stand hier (fremd: 1), damit alle anderen Nebenaufgaben wissen, dass man beschaeftigt ist.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { P as L } from './city.js';
import { A } from './assets.js';
import { bake } from './plane.js';
import { Car, fest } from './vehicles.js';
import { randomLook } from './humans.js';
import { PLAETZE } from './angeln.js';
import { dist2, clamp } from './util.js';
import { LINIENJOBS, Linien } from './linien.js';
import { MILJOBS, Militaerjobs, strasse } from './miljobs.js';
const R = Math.random, pick = a => a[R() * a.length | 0], LEUTE = ['m1', 'm2', 'm3', 'f1', 'f2'], _o = {}, _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4();
/** kind: Dienstwagen, je: Lohn fuer einen Schritt, runde: so viele Schritte sind eine Runde, extra: Zuschlag fuer die ganze Runde */
export const JOBS = {
  paket: { n: 'Paketbote', t: 'Fünf Pakete zu Fuß an die Tür bringen', kind: 'van', col: [.62, .33, .03], je: 55, ca: 110, runde: 5, extra: 250, was: ['Paket', 'Pakete'] },
  muell: { n: 'Müllabfuhr', t: 'Säcke einsammeln und hinten einwerfen', kind: 'mlaster', col: [.72, .2, .01], je: 45, ca: 45, runde: 8, extra: 300, was: ['Sack', 'Säcke'] },
  rettung: { n: 'Rettungsdienst', t: 'Verletzte schnell und sanft in die Klinik fahren', kind: 'van', col: [.8, .8, .78], je: 120, ca: 250, runde: 3, extra: 400, blau: 1, was: ['Einsatz', 'Einsätze'] },
  feuer: { n: 'Feuerwehr', t: 'Brennende Autos löschen, bevor sie ausbrennen', kind: 'mlaster', col: [.55, .012, .01], je: 200, ca: 280, runde: 3, extra: 450, blau: 1, was: ['Brand', 'Brände'] },
  ...LINIENJOBS,
  ...MILJOBS
};
const RANG = ['Aushilfe', 'Angestellt', 'Erfahren', 'Profi', 'Meister', 'Legende'], DANK = ['„Endlich, darauf warte ich schon seit Tagen!“', '„Danke, stell es einfach hin.“', '„Oh, das ging ja flott!“', '„Ist das für mich? Ich habe gar nichts bestellt …“', '„Vorsicht, zerbrechlich!“'];
function modelle() {
  const PAPPE = [186, 138, 84, 210, 0, 0, 0], BAND = [222, 196, 150, 120, 0, 0, 0], SACK = [22, 23, 26, 70, 0, 0, 0], GRAU = [40, 42, 46, 90, 0, 0, 0], BLAU = [40, 110, 255, 60, 0, 0, 6], b = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  A.geo.paket = bake([[b(.42, .3, .34, 0, .15, 0), PAPPE], [b(.07, .304, .344, 0, .15, 0), BAND]]);
  const s = new THREE.SphereGeometry(.34, 14, 10); { const q = s.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), f = 1 + Math.sin(x * 17 + z * 13) * .05; q.setXYZ(i, x * f * (y > 0 ? 1 - y * .7 : 1), y < -.2 ? -.2 : y * 1.15, z * f * (y > 0 ? 1 - y * .7 : 1)); } s.computeVertexNormals(); s.translate(0, .2, 0); }
  A.geo.muellsack = bake([[s, SACK], [new THREE.ConeGeometry(.09, .16, 8).rotateX(Math.PI).translate(0, .63, 0), SACK]]);
  A.geo.blaulicht = bake([[b(1.1, .07, .26, 0, .035, 0), GRAU], [b(.42, .13, .22, -.32, .13, 0), BLAU], [b(.42, .13, .22, .32, .13, 0), BLAU]]);
}
export class Jobs {
  constructor(W) { this.W = W; this.d = null; this.feuer = []; this.mil = new Militaerjobs(this); this.linie = new Linien(this); modelle(); }
  /** Einsatz fuers Militaer: ausserhalb der Orte und in der Luft gibt es dafuer keine Sterne */
  deckt() { const P = this.W.player; return !!this.d?.J.mil && (!!P.car?.fly || !M.inCity(P.x, P.z, 20)); }
  rang(a) { return Math.min(5, Math.floor(Math.max(0, +this.W.records['job_' + a] || 0) / 2)); }
  stufe(a) { const r = this.rang(a); return RANG[r] + (r ? `, ${r * 15} % mehr Lohn` : ''); }
  /** warum gerade nicht? Leer heisst: es geht */
  nein() { const W = this.W, P = W.player; if (W.act.level) return 'Solange du gesucht wirst, stellt dich niemand ein.'; if (W.raum.an) return 'Geh erst nach draußen.'; if (P.boot || P.car?.boat || P.car?.plane) return 'Steig erst aus.'; return W.mis.cur || W.job || W.side.street.r || W.liefer.d || W.rund.d || W.streife.d || W.luft.an() || W.geleit?.d || W.kran?.d || W.angeln?.a || W.einsatz?.an || W.act.slave || W.fangen?.an || W.wett?.an || W.resp || P.dead || !W.control || !['foot', undefined].includes(P.state) && !P.car ? 'Bring erst zu Ende, was du gerade machst.' : ''; }
  /** Dienstwagen auf die naechste freie Spur stellen und einsteigen; ausserhalb der Stadt (oder fern der Klinik) geht es in Port Safran los */
  wagen(kind, col, stadt, f, J = {}, a) {
    const W = this.W, P = W.player, T0 = M.townAt(L.clinic.x, L.clinic.z, 60) || M.TOWNS[0], T = M.townAt(P.x, P.z, 20), da = T && (!stadt || T === T0), X = da ? P.x : L.garage.x, Z = da ? P.z : L.garage.z; let b = null, bd = 1e9;
    for (const l of M.lanes) for (let s = 6; s < l.len - 4; s += 6) { const t = {}; M.laneAt(l, s, t); const q = dist2(t.x, t.z, X, Z); if (q > 5 && q < bd && !W.cars.list.some(c => c !== P.car && dist2(c.x, c.z, t.x, t.z) < 9)) { bd = q; b = t; } } if (J.ab) b = strasse(...J.ab); if (J.luft) b = { x: J.luft[0], z: J.luft[1], yaw: J.luft[3] }; if (J.linie) b = this.linie.start(a); if (!b) return 'Hier ist gerade kein Platz für den Dienstwagen.';
    W.control = false; W.hud.fade(1, .35); W.audio.door(); W.later(.5, () => { P.leave(true); const c = W.cars.add(new Car(kind, b.x, b.z, b.yaw, col ? [...col] : null)); c.mode = 'loose'; c.free = c.keep = 1; if (J.luft) { c.y = J.luft[2]; c.fly = true; c.fv = 95; c.vx = Math.sin(c.yaw) * 95; c.vz = Math.cos(c.yaw) * 95; c.vy = 0; } P.enter(c); W.cam3.snap(); W.cam3.yaw = c.yaw; W.control = true; W.hud.fade(0, .5); f(c); }); return '';
  }
  /** vom Handy: eigene Jobs und die, die es schon laenger gibt */
  start(a) {
    const W = this.W, n = this.nein(); if (n) return n;
    if (a === 'taxi') return this.wagen('taxi', null, 0, () => W.side.nextFare()); if (a === 'pizza') return this.wagen('roller', null, 0, c => W.liefer.los(c)); if (a === 'streife') return this.wagen('police', null, 0, c => { c.vx = c.vz = 0; W.streife.aktion(c)?.f(); });
    const J = JOBS[a]; return this.wagen(J.linie ? this.linie.kind(a) : J.kind, J.col, J.blau, c => { this.d = W.job = { fremd: 1, art: a, J, c, zahl: 0, sum: 0, weg: 0, ph: '', T: 1, t: 1 }; W.hud.toast(`${J.n}: ${J.luft ? 'Du bist in der Luft.' : a === 'pilot' ? 'Dein Reisejet steht auf der Startbahn.' : a === 'kapitaen' ? `Willkommen auf der „${c.s.n}“, Kapitän!` : 'Dein Dienstwagen steht bereit.'}`, 4); this.weiter(); }, J, a);
  }
  aktion(c) { const d = this.d; return d && c === d.c && c.v < 2 ? { t: 'Feierabend machen', f: () => this.aus() } : null; }
  lohn(x) { return Math.round(x * (1 + .15 * this.rang(this.d.art))); }
  zahle(x, t) { const W = this.W, d = this.d, g = this.lohn(x); W.cash += g; d.sum += g; d.zahl++; W.earn(10); W.audio.coin(); W.hud.toast(`${t} ${g} € verdient.`, 3.5); if (d.zahl % d.J.runde) return; const k = 'job_' + d.art, r = this.rang(d.art); W.records[k] = (+W.records[k] || 0) + 1; const e = this.lohn(d.J.extra); W.cash += e; d.sum += e; W.audio.good(); const auf = this.rang(d.art) > r; W.later(2.2, () => this.d === d && W.hud.toast(auf ? `Runde geschafft: ${e} € extra. Du steigst auf: ${this.stufe(d.art)}!` : `Runde geschafft: ${e} € extra. Weiter geht’s!`, 5)); W.save(0); }
  mann(n) { if (!n) return; n.keep = 0; if (n.hp > 0) this.W.act.removeNpc(n); }
  raeumen() { const d = this.d; if (d.J.mil) this.mil.weg(d); if (d.J.linie) this.linie.weg(d); for (const k of ['m', 'alt']) { this.mann(d[k]); d[k] = null; } if (d.wrack) { d.wrack.keep = d.wrack.locked = 0; d.wrack = null; } this.feuer.length = 0; const h = this.W.player.h; if (d.hand && h) { h.traegt = null; h.schirm = 0; } d.hand = 0; }
  aus(t) { const W = this.W, d = this.d; if (!d) return; this.raeumen(); this.d = null; d.c.keep = 0; d.c.siren = 0; if (W.job === d) { W.job = null; W.hud.markers = []; W.hud.goal(''); W.hud.timer(null); if (t !== null) W.hud.toast(`${t ? t + ' ' : ''}Feierabend! ${d.zahl} ${d.J.was[d.zahl === 1 ? 0 : 1]}, ${d.sum} € verdient.`, 5); } if (d.sum) W.save(0); }
  ort(a, b) { const S = this.W.side; return S.kerb(a, b) || S.kerb(50, 900); }
  /** naechster Auftrag */
  weiter() {
    if (this.d.J.mil) return this.mil.weiter(this.d); if (this.d.J.linie) return this.linie.weiter(this.d); const W = this.W, d = this.d, k = d.k = d.art === 'muell' ? this.ort(80, 300) : this.ort(120, 480); if (!k) return this.aus('Hier gibt es gerade nichts zu tun.'); d.q = dist2(k.sx, k.sz, d.c.x, d.c.z); d.ph = 'hin'; d.T = d.t = 24 + d.q * .13; const w = Math.atan2(k.sx - k.x, k.sz - k.z);
    if (d.art === 'paket') { this.mann(d.alt); d.alt = d.m; d.m = W.act.npc(pick(LEUTE), k.x, k.z, w, { keep: 1, zivil: 1, hp: 60, col: randomLook(R) }); }
    if (d.art === 'muell') { d.S = []; for (let i = 0; i < 2; i++) { const p = { x: k.x + Math.cos(w) * (i - .5) * 1.5, z: k.z - Math.sin(w) * (i - .5) * 1.5 }; M.pushOut(p, .4, 2.6, 4); d.S.push({ ...p, y: M.groundH(p.x, p.z), r: R() * 6 }); } }
    if (d.art === 'rettung') { d.m = W.act.npc(pick(LEUTE), k.x, k.z, w, { keep: 1, zivil: 1, hp: 60, col: randomLook(R) }); d.m.h.anim = 'wave'; d.ganz = 1; d.c.siren = 1; W.audio.radio(); W.hud.toast('Funk: Verletzte Person, bitte beeilen!', 4); }
    if (d.art === 'feuer') { const c = d.wrack = W.cars.add(new Car(pick(['compact', 'sedan', 'suv']), k.sx, k.sz, w + Math.PI / 2, null)); c.keep = c.locked = 1; c.hp = 24; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), y = M.groundH(k.sx, k.sz); for (const [l, h, g] of [[1.3, .75, .75], [-1.1, .8, .6], [6, 0, .5]]) this.feuer.push({ x: k.sx + s * l, y: y + h, z: k.sz + q * l, g, k: 1 }); d.T = d.t = 55 + d.q * .13; d.c.siren = 1; W.audio.radio(); W.hud.toast('Funk: Ein Auto brennt, rückt aus!', 4); }
  }
  /** harte Stoesse tun dem Patienten weh */
  stoss(c, v) { const d = this.d; if (d?.J.linie) return this.linie.stoss(d, c, v); if (!d || d.art !== 'rettung' || d.ph !== 'klinik' || c !== d.c || v < 4 || this.W.time < (d.sp || 0)) return; d.sp = this.W.time + 1; d.ganz = Math.max(.3, d.ganz - clamp(v / 35, .1, .3)); this.W.hud.toast('„Aua! Fahr doch vorsichtiger!“', 2.5); }
  nimm(an) { const d = this.d, h = this.W.player.h; d.hand = an ? 1 : 0; if (an) { this.W.player.weapon = 0; h.traegt = 'pizzakarton'; } else { h.traegt = null; h.schirm = 0; } }
  update(dt) {
    const d = this.d; if (!d) return; const W = this.W, P = W.player, c = d.c, k = d.k; if (W.job !== d || W.mis.cur || W.title) return this.aus(null); if (P.dead || W.resp) return this.aus(''); if (c.hp <= 0 || c.sunk || c.gone) return this.aus(d.art === 'pilot' ? 'Dein Flugzeug ist hinüber.' : d.art === 'kapitaen' ? 'Dein Schiff ist hinüber.' : 'Dein Dienstwagen ist hinüber.'); if (W.act.level) return this.aus('Du wirst gesucht und bist den Job los.');
    const drin = P.car === c, wd = dist2(P.x, P.z, c.x, c.z); d.weg = drin || !P.car && wd < 90 ? 0 : d.weg + dt; if (d.weg > 30) return this.aus(d.J.linie ? 'Du hast deine Gäste sitzen lassen.' : 'Du hast deinen Dienstwagen stehen lassen.'); if (d.hand) { P.h.schirm = 1; if (P.car) this.nimm(0); }
    d.t -= dt; const rest = clamp(d.t / d.T), mark = (x, z, r = 4) => { W.hud.markers = [{ x, z, ring: r }]; }, geld = `${d.sum} € verdient`; if (d.J.mil) return this.mil.update(d, dt, drin, rest, mark, geld); if (d.J.linie) return this.linie.update(d, dt, drin, rest, geld); const nah = dist2(c.x, c.z, k.sx, k.sz), nr = `${d.zahl % d.J.runde + 1} von ${d.J.runde}`;
    if (d.art === 'paket') {
      const x = this.lohn(d.J.je + d.q * .15 + 45 * rest); W.hud.timer(Math.max(0, d.t)); const h = d.m?.h; if (!d.m || d.m.hp <= 0) return this.weiter(); if (dist2(P.x, P.z, h.x, h.z) < 25) h.yaw = Math.atan2(P.x - h.x, P.z - h.z);
      if (nah > 16) { mark(k.sx, k.sz); return void W.hud.goal(`Bring <b>Paket ${nr}</b> zum Kunden`, `${x} € · ${geld}`); } if (drin) { mark(k.sx, k.sz); return void W.hud.goal('Halt an und <b>steig aus</b>', 'Das Paket nimmst du automatisch mit'); }
      if (!d.hand && wd < 6) { this.nimm(1); W.audio.click(); } mark(h.x, h.z, 1.4); W.hud.goal(d.hand ? 'Übergib das <b>Paket</b>' : 'Hol das Paket <b>am Wagen</b>', `${x} € · ${geld}`); if (!d.hand || dist2(P.x, P.z, h.x, h.z) > 2.2) return; this.nimm(0); h.traegt = 'pizzakarton'; h.schirm = 1; /* Armhaltung wie beim Pizzakunden, gezeichnet wird das Paket */ this.zahle(d.J.je + d.q * .15 + 45 * rest, pick(DANK)); this.weiter();
    } else if (d.art === 'muell') {
      W.hud.timer(null); const s = Math.sin(c.yaw), q = Math.cos(c.yaw), l = c.L / 2 + .7, hx = c.x - s * l, hz = c.z - q * l, off = d.S.filter(o => !o.weg); if (nah > 22) { mark(k.sx, k.sz); return void W.hud.goal('Fahr zu den <b>Müllsäcken</b>', `Sack ${nr} · ${geld}`); } if (drin) { mark(k.sx, k.sz); return void W.hud.goal('Halt an und <b>steig aus</b>', 'Die Säcke stehen am Gehweg'); }
      if (d.hand) { mark(hx, hz, 1.6); W.hud.goal('Wirf den Sack <b>hinten in den Laster</b>', geld); if (dist2(P.x, P.z, hx, hz) < 2.1) { this.nimm(0); W.audio.door(); this.zahle(d.J.je, 'Drin!'); if (!off.length) this.weiter(); } return; }
      const o = off.sort((a, b) => dist2(a.x, a.z, P.x, P.z) - dist2(b.x, b.z, P.x, P.z))[0]; if (!o) return this.weiter(); mark(o.x, o.z, 1.2); W.hud.goal('Heb einen <b>Müllsack</b> auf', geld); if (dist2(P.x, P.z, o.x, o.z) < 1.5) { o.weg = 1; this.nimm(1); W.audio.click(); }
    } else if (d.art === 'rettung') {
      const K = L.clinic, x = this.lohn((d.J.je + d.q * .25 + 110 * rest) * (d.ganz || 1)); W.hud.timer(Math.max(0, d.t)); c.siren = 1; if (d.ph !== 'klinik' && (!d.m || d.m.hp <= 0)) return this.weiter();
      if (d.ph === 'hin') { mark(k.sx, k.sz); W.hud.goal('Fahr zum <b>Verletzten</b>', geld); d.m.h.anim = 'wave'; if (drin && nah < 9 && c.v < 1.5) { d.ph = 'ein'; d.w = 0; } }
      else if (d.ph === 'ein') { d.w += dt; W.hud.goal('Warte, bis der Patient <b>drin ist</b>'); if (nah > 14) d.ph = 'hin'; else if (W.act.moveTo(d.m.h, c.x, c.z, 2.2, dt, 2.5) || d.w > 5) { this.mann(d.m); d.m = null; W.audio.door(); let b = null, bd = 1e9; for (const l of M.lanes) for (let s = 0; s < l.len; s += 4) { const t = {}; M.laneAt(l, s, t); const e = dist2(t.x, t.z, K.x, K.z); if (e < bd) { bd = e; b = t; } } d.z = b; d.ph = 'klinik'; d.q = dist2(b.x, b.z, c.x, c.z); d.T = d.t = 16 + d.q * .11; } }
      else { mark(d.z.x, d.z.z, 5); W.hud.goal('Bring den Patienten in die <b>Klinik</b>', `Zustand ${Math.round(d.ganz * 100)} % · ${x} €`); if (drin && dist2(c.x, c.z, d.z.x, d.z.z) < 11 && c.v < 1.5) { this.zahle((d.J.je + d.q * .25 + 110 * rest) * d.ganz, d.ganz > .8 ? 'Der Patient ist gut angekommen.' : 'Der Patient hat jetzt noch ein paar Beulen mehr.'); this.weiter(); } }
    } else {
      const F = this.feuer, an = F.filter(f => f.k > 0); W.hud.timer(Math.max(0, d.t)); c.siren = 1; mark(k.sx, k.sz, 5); if (d.t <= 0) { W.hud.toast('Zu spät, das Auto ist ausgebrannt.', 4); W.audio.bad(); d.wrack.keep = d.wrack.locked = 0; d.wrack = null; F.length = 0; return this.weiter(); }
      const z = an.map(f => [dist2(f.x, f.z, c.x, c.z), f]).sort((a, b) => a[0] - b[0])[0], los = drin && z && z[0] < 17 && c.v < 2.5; W.hud.goal(los ? 'Wasser marsch! <b>Bleib stehen</b>' : nah < 26 ? 'Halt <b>neben dem Feuer</b> an' : 'Fahr zum <b>brennenden Auto</b>', los || nah < 26 ? `Noch ${Math.ceil(an.reduce((s, f) => s + f.k, 0) / F.length * 100)} % Feuer` : geld);
      for (const f of an) { if (los && f === z[1]) { f.k -= dt * .3; this.strahl(c, f, dt); if (f.k <= 0) { f.k = 0; for (let i = 0; i < 5; i++) W.fx.smoke(f.x, f.y + .4, f.z, 1.6, .8); } } else f.k = Math.min(1, f.k + dt * .03); }
      if (!F.some(f => f.k > 0)) { const w = d.wrack; w.hp = Math.max(w.hp, 30); w.keep = w.locked = 0; d.wrack = null; F.length = 0; this.zahle(d.J.je + 130 * rest, 'Feuer aus, gut gemacht!'); this.weiter(); }
    }
  }
  /** Wasserwerfer vom Dach: Tropfen auf einer Wurfbahn bis zur Flamme */
  strahl(c, f, dt) { const W = this.W, x = c.x + Math.sin(c.yaw) * 1.2, z = c.z + Math.cos(c.yaw) * 1.2, y = c.y + c.H + .2, T = clamp(dist2(x, z, f.x, f.z) / 15, .35, 1.1); this.sr = (this.sr || 0) + dt * 110; for (; this.sr >= 1; this.sr--) { const j = () => (R() - .5) * .9; W.fx.gischt(x, y, z, (f.x - x) / T + j(), (f.y + .2 - y) / T + 3.5 * T + j() * .5, (f.z - z) / T + j(), T, .16, .6, .8, 7); } }
  zeichnen(put) {
    const d = this.d; if (!d) return; const c = d.c, P = this.W.player, setz = (g, x, y, z, w, k = [1, 1, 1]) => { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, w, 0)), _s); put(g, _m, k); };
    if (d.J.blau) { fest(c, _o, 0, c.H + .02, c.kind === 'van' ? .5 : c.L * .2); _m.compose(_p.set(_o.x, _o.y, _o.z), _q.setFromEuler(_e.set(_o.tilt, _o.yaw, _o.roll, 'YXZ')), _s); const an = c.siren && (this.W.time * 3.2 % 1 < .5); put('blaulicht', _m, an ? [1.7, 1.7, 1.7] : [.35, .35, .35]); }
    const vor = (h, g) => { const s = Math.sin(h.yaw), q = Math.cos(h.yaw); setz(g, h.x + s * .4, h.y + (g === 'paket' ? .92 : .55), h.z + q * .4, h.yaw); }; if (d.hand && P.h.show && !P.car) vor(P.h, d.art === 'muell' ? 'muellsack' : 'paket'); if (d.alt?.h.show && d.alt.h.traegt) vor(d.alt.h, 'paket');
    if (d.S) for (const o of d.S) if (!o.weg) setz('muellsack', o.x, o.y, o.z, o.r);
  }
}
/** Zeilen fuer die Handy-App: [Name, Text, was beim Antippen passiert] */
export function jobListe(W) {
  const J = W.jobs, P = W.player, los = a => () => J.start(a), weg = (x, z) => () => { W.way = { x, z }; W.updRoute(); return ''; }, L_ = [...PLAETZE].sort((a, b) => dist2(a.x, a.z, P.x, P.z) - dist2(b.x, b.z, P.x, P.z))[0];
  const Z = m => Object.entries(JOBS).filter(([, j]) => !j.mil === !m).map(([a, j]) => [j.n, `${j.t}. Etwa ${Math.round(j.ca * (1 + .15 * J.rang(a)))} € je ${j.was[0]} · ${J.stufe(a)}`, los(a)]);
  return [...Z(0), ['Militär'], ...Z(1), ['Geleitschutz', 'Marineauftrag auf See, Route zum Marinehafen zeigen', weg(-424, 440)], ['Weitere Jobs'], ['Taxi fahren', 'Fahrgäste ans Ziel bringen, je schneller, desto mehr', los('taxi')], ['Pizza ausliefern', 'Mit dem Roller, solange sie heiß ist', los('pizza')], ['Streife fahren', 'Verdächtige verfolgen und festnehmen', los('streife')],
    ['Kranführer', 'Container verladen am Hafen, Route zeigen', weg(-137.5, 454)], ['Postflug und Schmuggel', 'Wasserflugzeug und Boot am Jachthafen, Route zeigen', weg(-98, 452)], ...L_ ? [['Angeln', `Fische verkaufen: ${L_.n}, Route zeigen`, weg(L_.x, L_.z)]] : []];
}
