// Pizza ausliefern mit dem Roller: am Café laden, vier Kunden beliefern, bevor die Pizza kalt wird. Start mit Q im Stand auf dem Roller "Hummel".
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { A } from './assets.js';
import { bake } from './plane.js';
import { fest } from './vehicles.js';
import { randomLook } from './humans.js';
import { dist2, clamp } from './util.js';
const R = Math.random, pick = a => a[R() * a.length | 0], KISTE = 4, _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), _o = {};
const SORTE = ['Margherita', 'Salami', 'Vier Käse', 'Funghi', 'Tonno', 'Diavola', 'Hawaii', 'Spinat'];
const GUT = ['„Noch richtig heiß, danke!“', '„Das ging ja schnell!“', '„Riecht herrlich!“'], LAU = ['„Na ja, lauwarm.“', '„Endlich, ich verhungere!“'], KALT = ['„Die ist ja eiskalt …“', '„Ist da jemand draufgetreten?“'];
function modell() {
  const ROT = [190, 34, 26, 90, 0, 0, 0], DKL = [26, 26, 30, 130, 0, 0, 0], WEISS = [236, 232, 220, 120, 0, 0, 0], b = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  A.geo.pizzakiste = bake([[b(.44, .36, .42, 0, .2, 0), ROT], [b(.46, .05, .44, 0, .395, 0), DKL], [b(.46, .04, .44, 0, .02, 0), DKL], [b(.445, .1, .425, 0, .23, 0), WEISS], [b(.1, .035, .02, 0, .36, -.22), DKL]]);
  A.geo.pizzakarton = bake([[b(.34, .045, .34, 0, 0, 0), WEISS], [new THREE.CylinderGeometry(.1, .1, .004, 18).translate(0, .025, 0), ROT]]);
}
export class Lieferung {
  constructor(W) { this.W = W; this.d = null; modell(); }
  frei(c) { const W = this.W; return c.kind === 'roller' && c.v < 2 && c.hp > 0 && !belegt(W) && !(W.mis.cur || W.job || W.side.street.r || W.act.level || W.act.slave || W.fangen.an || W.wett?.an || W.raum.an) && M.townAt(c.x, c.z, 20); }
  aktion(c) { const d = this.d; if (d) return c === d.c && c.v < 2 ? { t: 'Lieferdienst beenden', f: () => this.aus(1) } : null; return this.frei(c) ? { t: 'Pizza ausliefern', f: () => this.los(c) } : null; }
  los(c) { this.d = { c, n: 0, sum: 0, rest: 0, st: 'laden', weg: 0 }; this.W.audio.click(); this.laden(); }
  /** naechstes Café im selben Ort */
  laden() { const W = this.W, d = this.d, T = M.townAt(d.c.x, d.c.z, 20) || M.TOWNS[0]; let b = null, bd = 1e9; for (const s of W.shops) if (s.typ === 'cafe' && M.townAt(s.x, s.z, 20) === T) { const q = dist2(s.x, s.z, d.c.x, d.c.z); if (q < bd) { bd = q; b = s; } } if (!b) return this.aus(0, 'Hier gibt es kein Café, das ausliefert.'); d.st = 'laden'; d.z = { sx: b.x, sz: b.z, n: b.n, r: 11 }; }
  kunde() {
    const W = this.W, d = this.d, k = W.side.kerb(110, 380) || W.side.kerb(50, 900); if (!k) return this.aus(1); this.mann(); const t = pick(['m1', 'm2', 'm3', 'm4', 'f1', 'f2']); d.st = 'fahrt'; d.z = { ...k, r: 8 }; d.m = W.act.npc(t, k.x, k.z, Math.atan2(k.sx - k.x, k.sz - k.z), { keep: 1, zivil: 1, hp: 60, col: randomLook(R) }); d.q = dist2(k.sx, k.sz, d.c.x, d.c.z); d.T = d.t = 18 + d.q * .115; d.ganz = 1; d.s = pick(SORTE);
  }
  /** der letzte Kunde geht seiner Wege */
  mann(sofort) { const d = this.d, W = this.W; for (const k of sofort ? ['m', 'alt'] : ['alt']) if (d[k]) { const m = d[k]; m.keep = 0; if (m.hp > 0) W.act.removeNpc(m); /* Tote raeumt actors.js selbst weg */ d[k] = null; } if (!sofort && d.m) { d.alt = d.m; d.m = null; d.alt.h.traegt = 'pizzakarton'; d.alt.h.schirm = 1; /* Arm vor der Brust wie mit Schirm */ } }
  aus(zahl, t) { const W = this.W, d = this.d; if (!d) return; this.mann(1); this.d = null; W.hud.markers = []; W.hud.goal(''); W.hud.timer(null); if (t || zahl && d.n) W.hud.toast(t || `Feierabend! ${d.n} ${d.n === 1 ? 'Pizza' : 'Pizzen'} ausgeliefert, ${d.sum} € verdient.`, 5); if (d.n) W.save(0); }
  /** Sturz oder Aufprall: die Pizza leidet */
  stoss(c, v) { const d = this.d; if (!d || c !== d.c || d.st !== 'fahrt' || v < 4 || this.W.time < (d.sp || 0)) return; d.sp = this.W.time + 1; d.ganz = Math.max(.2, d.ganz - clamp(v / 30, .12, .4)); this.W.hud.toast('Autsch, die Pizza ist verrutscht!', 2.5); }
  update(dt) {
    const d = this.d; if (!d) return; const W = this.W, P = W.player, c = d.c; if (W.mis.cur || W.title) return this.aus(0); if (P.dead || W.resp || c.hp <= 0 || c.sunk || c.gone) return this.aus(1, `Der Lieferdienst ist vorbei. ${d.n} geliefert, ${d.sum} €.`); if (W.act.level) return this.aus(1, 'Mit der Inselwacht im Nacken liefert man keine Pizza.');
    d.weg = P.car === c ? 0 : d.weg + dt; if (d.weg > 45 || P.car && P.car !== c) return this.aus(1); const z = d.z, da = P.car === c && c.v < 1.6 && dist2(c.x, c.z, z.sx, z.sz) < z.r; W.hud.markers = [{ x: z.sx, z: z.sz, ring: 4 }];
    if (d.st === 'laden') { W.hud.timer(null); W.hud.goal(`Hol Pizzen bei <b>${z.n}</b>`, d.n ? `${d.n} geliefert, ${d.sum} €` : 'Halt vor dem Café an'); d.l = da ? (d.l || 0) + dt : 0; if (d.l > 1.1) { d.l = 0; d.rest = KISTE; W.audio.door(); W.hud.toast(`${KISTE} Pizzen an Bord. Liefere sie heiß aus!`, 4); this.kunde(); } return; }
    d.t -= dt; const heiss = clamp(d.t / d.T * 1.5), g = heiss * d.ganz, lohn = Math.round(28 + d.q * .12 + 45 * g); W.hud.timer(Math.max(0, d.t)); W.hud.goal(`Liefere <b>Pizza ${d.s}</b>`, `${g > .7 ? 'Heiß' : g > .3 ? 'Lauwarm' : 'Kalt'} · ${lohn} € · noch ${d.rest}`);
    const h = d.m?.h; if (h) { if (d.t < -60) return this.aus(1, 'Der Kunde hat aufgegeben und kocht selbst.'); if (dist2(P.x, P.z, h.x, h.z) < 30) { h.yaw += clamp(Math.atan2(Math.sin(Math.atan2(P.x - h.x, P.z - h.z) - h.yaw), Math.cos(Math.atan2(P.x - h.x, P.z - h.z) - h.yaw)), -4 * dt, 4 * dt); } }
    if (!da) return; W.cash += lohn; W.earn(10); d.n++; d.sum += lohn; d.rest--; W.audio.coin(); W.hud.toast(`${pick(g > .7 ? GUT : g > .3 ? LAU : KALT)} ${lohn} € kassiert.`, 4);
    if (d.rest) this.kunde(); else { const e = 60; W.cash += e; d.sum += e; this.mann(); W.later(1.8, () => this.d === d && W.hud.toast(`Alle ${KISTE} Pizzen ausgeliefert: ${e} € extra. Neue gibt es am Café.`, 5)); W.save(0); this.laden(); }
  }
  /** Thermokiste auf dem Gepaecktraeger, Karton beim Kunden in der Hand */
  zeichnen(put) {
    const d = this.d; if (!d) return; fest(d.c, _o, 0, .755, -.78); _m.compose(_p.set(_o.x, _o.y, _o.z), _q.setFromEuler(_e.set(_o.tilt, _o.yaw, _o.roll, 'YXZ')), _s); put('pizzakiste', _m);
    const h = d.alt?.h; if (h?.show) { const s = Math.sin(h.yaw), q = Math.cos(h.yaw), e = h.hand?.elements, nah = e && e[13] > h.y + .5, x = nah ? e[12] : h.x + s * .24 - q * .1, y = nah ? e[13] : h.y + 1.1, z = nah ? e[14] : h.z + q * .24 + s * .1; _m.compose(_p.set(x + s * .1 + q * .1, y + .05, z + q * .1 - s * .1), _q.setFromEuler(_e.set(0, h.yaw, 0)), _s); put('pizzakarton', _m); }
  }
}
const belegt = W => W.streife?.d || W.rund?.d || W.luft?.an() || W.angeln?.a;
