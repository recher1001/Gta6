// Eigene Firmen: kaufen, ausbauen, Ware holen, Kasse abholen, gegen Banditen und Mitspieler verteidigen. Gebaeude: firmenbau.js. Gespeichert in records.firmen = { id: { s: Stufe 1-3, w: Ware 0-100, k: Kasse, g: Wachen 0-3 } }
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { PLATZ, BAU, ort, zeigen } from './firmenbau.js';
import { STUFEN } from './leibwache.js';
import { clamp, dist2 } from './util.js';
const R = Math.random, euro = n => Math.round(n).toLocaleString('de-DE') + ' €', MAL = [0, 1, 1.6, 2.4], BAUT = [0, .6, 1.2], WACHE = [0, .08, .15, .25], WNAME = ['Keine Wachen', 'Ein Wachmann', 'Zwei Wachleute', 'Drei Wachleute mit Sturmgewehr'], WEHR = [0, .4, .65, .85];
/** p: Preis, e: Einnahmen je gespielter Minute auf Stufe 1, ware: was sie braucht, teil: was bei Stufe 2 und 3 dazukommt. Kennungen nie aendern, sie stehen in Spielstaenden */
export const FIRMEN = [
  { id: 'eis', n: 'Eisfabrik Gelato Polare', p: 50000, e: 1100, c: '#ff9cc0', ware: 'Milch und Früchte', teil: ['Eislager mit Kühlanlage', 'Riesiger Eisbecher und Stieleis'], t: 'Für den Anfang: Eis für die ganze Insel' },
  { id: 'wein', n: 'Weingut Monte Sale', p: 120000, e: 2500, c: '#b5505f', ware: 'Trauben', teil: ['Kelterei mit Stahltanks', 'Turm und Weinlaube'], t: 'Klein, aber fein: Wein seit 1897' },
  { id: 'bier', n: 'Brauerei Kaldera Bräu', p: 250000, e: 4600, c: '#f2a51c', ware: 'Hopfen und Malz', teil: ['Abfüllung mit Stahltanks', 'Biergarten mit Riesenkrug'], t: 'Kupferkessel, Ziegelbau und ein frisches Helles' },
  { id: 'club', n: 'Nachtclub Laguna', p: 400000, e: 7000, c: '#ff4fa8', ware: 'Getränke', teil: ['Dachterrasse mit Bar', 'Lichterturm und Diskokugel'], t: 'Neonlicht, roter Teppich, volle Tanzfläche' },
  { id: 'wind', n: 'Windpark Brisa Energie', p: 800000, e: 12500, c: '#4fd98a', ware: 'Ersatzteile', teil: ['Zweites Windrad und Solarfeld', 'Riesenwindrad und Stromspeicher'], t: 'Strom aus dem Salzwind' },
  { id: 'auto', n: 'Autofabrik Volta Motors', p: 1200000, e: 18000, c: '#6fa8e6', ware: 'Stahl', teil: ['Zweite Halle', 'Gläserner Autoturm'], t: 'Hier laufen Sportwagen vom Band' },
  { id: 'film', n: 'Filmstudio Sole', p: 3000000, e: 40000, c: '#f0c860', ware: 'Requisiten', teil: ['Westernkulisse', 'Zweites Studio und goldene Statue'], t: 'Ruhe am Set! Und bitte …' },
  { id: 'oel', n: 'Ölfeld Schwarzgold', p: 4500000, e: 58000, c: '#ff8a4a', ware: 'Bohrköpfe', teil: ['Zwei weitere Pumpen', 'Bohrturm mit Fackel'], t: 'Tag und Nacht nicken die Pumpen' },
  { id: 'gold', n: 'Goldmine Firngold', p: 7000000, e: 85000, c: '#ffd24a', ware: 'Sprengstoff', teil: ['Aufbereitung mit Förderband', 'Goldtresor'], t: 'Tief im Schneeberg liegt das Gold' },
  { id: 'tv', n: 'Fernsehsender Kanal Sole', p: 12000000, e: 140000, c: '#5aa8ff', ware: 'Sendetechnik', teil: ['Sendewagen und Satellitenschüsseln', 'Fernsehturm mit Aussichtskanzel'], t: 'Ganz Kaldera schaut zu' },
  { id: 'raum', n: 'Raumfahrt Sternfahrt', p: 20000000, e: 220000, c: '#8fb7ff', ware: 'Treibstoff', teil: ['Labor und Tanklager', 'Sternwarte und zweiter Funkturm'], t: 'Alle zehn Minuten startet eine echte Rakete' },
  { id: 'kasino', n: 'Casino Fortuna', p: 50000000, e: 500000, c: '#ffcf4a', ware: 'Chips', teil: ['Hotelturm mit goldenen Bändern', 'Springbrunnen und Rouletterad'], t: 'Gold, Marmor und Neonlicht: die teuerste Firma der Insel' }
];
const ART = Object.fromEntries(FIRMEN.map(f => [f.id, f])), VOLL = 40, WZEIT = 20, TAKT = 600, WEG = 45, ZURUECK = 240, KNACK = 30, RUHE = 600, CASINO = [[120, 5, 260], [80, 7, 420], [35, 8, 750]]; /* Welle: ab dieser Restzeit am Tresor, Leute, Leben */
export const fid = id => id.startsWith('f_') ? id.slice(2) : '';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _s2 = new THREE.Vector3();
/** bewegte Teile: Firma, ab Stufe, Modell, x, y, z, Sichtweite, Art */
const TEILE = [['wind', 1, 'fi_rotor', -12, 22, -7.9, 900, 'wind'], ['wind', 2, 'fi_rotor', 12, 22, -8.9, 900, 'wind'], ['wind', 3, 'fi_rotor', 0, 34, -10.9, 900, 'wind'], ['oel', 1, 'fi_balken', -13, 4.6, 0, 420, 'nick'], ['oel', 2, 'fi_balken', -8.4, 4.6, 0, 420, 'nick'], ['oel', 2, 'fi_balken', -3.8, 4.6, 0, 420, 'nick'], ['kasino', 3, 'fi_roulette', -14.5, 4.2, 8.2, 420, 'rad']];
export class Firmen {
  constructor(W) {
    this.W = W; this.d = null; this.U = null; this.R = null; this.t = 0; this.ut = 900 + R() * 600; this.wach = {}; this.zu = {}; this.nr = 0; this.rt = 0; this.dreh = 0; if (!BAU.wein) return; const F = this;
    for (const f of FIRMEN) { const [x, z] = ort(f.id, ...PLATZ[f.id].da); W.shops.push({ x, z, k: 'F', typ: 'firma', fid: f.id, n: f.n, c: f.c, d: 1, get u() { return F.hat(f.id) ? 'Dein Büro' : F.wem(f.id) ? `Firma von ${F.wem(f.id)}` : 'Zu verkaufen'; } }); }
  }
  // ---- Bestand
  get mein() { const q = this.W.records; if (!q.firmen || typeof q.firmen !== 'object' || Array.isArray(q.firmen)) q.firmen = {}; return q.firmen; }
  hat(id) { return !!this.mein[id]; }
  /** Name des anderen Besitzers, sonst leer */
  wem(id) { if (this.hat(id)) return ''; const o = this.chefin(id); return o ? o.name : this.W.besitz?.anderer('f_' + id) || ''; }
  /** Mitspieler, dem die Firma gehoert und der gerade da ist */
  chefin(id) { return this.W.net.others.find(o => o.live && o.fi?.[id] && this.W.time - o.fi[id].t < 25) || null; }
  rate(id, s = this.mein[id]?.s || 1) { return ART[id].e * MAL[s]; }
  max(id) { return this.rate(id) * VOLL; }
  wert(id) { const f = this.mein[id], p = ART[id].p; return f ? p * (1 + (f.s > 1 ? BAUT[1] : 0) + (f.s > 2 ? BAUT[2] : 0) + WACHE.slice(1, f.g + 1).reduce((a, b) => a + b, 0)) : 0; }
  warenpreis(id) { return Math.round(this.rate(id) * WZEIT * .3 * (1 - this.mein[id].w / 100) / 50) * 50; }
  da(id, r = 30) { const P = this.W.player, [x, z] = ort(id, ...PLATZ[id].da); return !this.W.raum.an && dist2(P.x, P.z, x, z) < r; }
  /** aus dem Grundbuch: jemand war schneller */
  verlieren(id) { const v = Math.round(this.wert(id) + (this.mein[id]?.k || 0)); delete this.mein[id]; if (this.U?.id === id) this.uebEnde(); if (this.d?.id === id) this.aus(null); return v; }
  kaufen(id) { const W = this.W, f = ART[id]; if (this.hat(id) || this.wem(id)) return W.hud.toast('Diese Firma gehört schon jemandem.'); if (W.cash < f.p) return W.hud.toast('Dafür reicht dein Geld nicht.'); W.cash -= f.p; this.mein[id] = { s: 1, w: 60, k: 0, g: 0 }; W.audio.coin(); W.audio.good(); W.hud.banner(f.n, 'gehört jetzt dir!'); W.save(0); this.t = 0; }
  sammeln(id, bote) { const W = this.W, f = this.mein[id], v = Math.floor(f.k), g = Math.round(bote ? v * .9 : v); if (v < 1) return W.hud.toast('Die Kasse ist noch leer.'); f.k = 0; W.cash += g; W.audio.coin(); W.earn(5); W.hud.toast(`${euro(g)} aus deiner Firma ${bote ? 'kommen per Bote' : 'eingesteckt'}.`, 4); W.save(0); }
  // ---- Netz: reihum eine eigene Firma [id, Stufe, Kasse, Wachen]
  pack() { const L = Object.keys(this.mein).filter(k => ART[k]); if (!L.length) return null; const n = performance.now(); if (n - (this.pz || 0) > 900) { this.pz = n; this.pn = (this.pn || 0) + 1; } const id = L[(this.pn || 0) % L.length], f = this.mein[id]; return [id, f.s, Math.floor(f.k), f.g]; }
  lesen(o, a) { if (!Array.isArray(a) || !Object.hasOwn(ART, a[0])) return; (o.fi ||= {})[a[0]] = { s: clamp(a[1] | 0, 1, 3), k: clamp(+a[2] || 0, 0, 1e8), g: clamp(a[3] | 0, 0, 3), t: this.W.time }; }
  netz(o, a) {
    const W = this.W, id = a[2]; if (a[1] !== W.net.me || !Object.hasOwn(ART, id)) return; const f = this.mein[id];
    if (a[0] === 'fa' && f) { W.audio.alert(); W.hud.banner('Überfall!', `${o.name} überfällt: ${ART[id].n}`); if (!W.way && !W.mis.cur) { const [x, z] = ort(id, ...PLATZ[id].da); W.way = { x, z }; W.updRoute(); } }
    if (a[0] === 'fr' && f) { const jetzt = performance.now(), v = jetzt - (this.zu['r' + id] ?? -1e9) < RUHE * 900 ? 0 : Math.floor(f.k * .3); if (v) { this.zu['r' + id] = jetzt; f.k -= v; W.hud.toast(`${o.name} hat ${euro(v)} aus der Kasse geraubt: ${ART[id].n}`, 6); W.save(0); } W.net.note(`fb:${o.id}:${id}:${v}:${this.neuNr()}`); }
    if (a[0] === 'fb' && this.wart?.id === id && this.wart.o === o.id) { const v = clamp(Math.floor(+a[3]) || 0, 0, this.wart.k * .4 + 5000); this.wart = null; W.cash += v; if (v) { W.audio.coin(); W.earn(30); } W.hud.banner(v ? 'Kasse geknackt!' : 'Die Kasse war leer', v ? `${euro(v)} erbeutet` : ''); W.save(0); }
  }
  neuNr() { return `${++this.nr}${R().toString(36).slice(2, 5)}`; }
  /** beim Verteidigen gibt es keine Sterne */
  deckt() { const U = this.U; return !!(this.d?.ph === 'kampf' || U?.L.length && this.da(U.id, 90)); }
  // ---- Ware holen: Lieferwagen, Abholort, Hinterhalt, zurueck
  holen(id) {
    const W = this.W, B = BAU[id]; return W.jobs.wagen('van', [.5, .5, .48], 0, c => { const d = this.d = W.job = { fremd: 1, firma: 1, id, c, ph: 'hin', weg: 0, L: [] }; W.audio.radio(); d.k = W.side.kerb(180, 650) || W.side.kerb(60, 1200) || W.side.kerb(60, 4000); if (!d.k) return this.aus('Heute gibt es keine Ware.'); W.hud.toast(`Hol ${ART[id].ware} ab und bring sie zurück.`, 5); }, { ab: B.str });
  }
  aus(t) { const W = this.W, d = this.d; if (!d) return; this.d = null; for (const n of d.L) if (n.hp > 0) W.act.removeNpc(n); else n.keep = 0; d.c.keep = 0; if (W.job === d) { W.job = null; W.hud.markers = []; W.hud.goal(''); W.hud.timer(null); } if (t) W.hud.toast(t, 5); }
  bandit(x, z, i, stark) { const W = this.W, p = { x, z }; M.pushOut(p, .5, M.groundH(x, z) + .1, M.groundH(x, z) + 1.7); const n = W.act.npc(['thug', 'm3', 'm2'][i % 3], p.x, p.z, R() * 6, { armed: 1, wa: stark && i % 2 ? 4 : 2, hp: 80 + stark * 25, keep: 1, sight: 0 }); n.h.acc = 0; return n; }
  fahrt(dt) {
    const d = this.d, W = this.W, P = W.player, c = d.c, H = W.hud, k = d.k, F = ART[d.id]; if (W.job !== d || W.mis.cur || W.title || !this.hat(d.id)) return this.aus(null); if (P.dead || W.resp) return this.aus('Die Lieferung ist verloren.'); if (c.hp <= 0 || c.sunk || c.gone) return this.aus('Dein Lieferwagen ist hinüber, die Ware ist weg.');
    const drin = P.car === c; d.weg = drin || d.ph === 'kampf' || !P.car && dist2(P.x, P.z, c.x, c.z) < 90 ? 0 : d.weg + dt; if (d.weg > 40) return this.aus('Du hast den Lieferwagen stehen lassen.');
    if (d.ph === 'hin') { H.markers = [{ x: k.sx, z: k.sz, ring: 5 }]; H.goal(`Hol <b>${F.ware}</b> ab`, F.n); if (drin && c.v < 2 && dist2(c.x, c.z, k.sx, k.sz) < 9) { d.ph = 'kampf'; const s = this.mein[d.id].s; for (let i = 0; i < 2 + s; i++) { const w = i * 2.1 + .5; const n = this.bandit(k.x + Math.sin(w) * 17, k.z + Math.cos(w) * 17, i, s - 1); n.ai = 'fight'; n.cd = 1.5 + R(); d.L.push(n); } W.audio.alert(); H.toast('Ein Hinterhalt! Banditen wollen die Ware.', 4); } }
    else if (d.ph === 'kampf') { const L = d.L.filter(n => n.hp > 0 && W.act.npcs.includes(n)); H.markers = L.map(n => ({ x: n.h.x, z: n.h.z, ring: 1.4 })); H.goal('Schalte die <b>Banditen</b> aus', `Noch ${L.length}`); if (!L.length || L.every(n => dist2(n.h.x, n.h.z, P.x, P.z) > 160)) { for (const n of L) W.act.removeNpc(n); d.ph = 'rueck'; W.audio.good(); H.toast(`${F.ware} geladen. Zurück zur Firma!`, 4); } }
    else { const [x, z] = BAU[d.id].tor; H.markers = [{ x, z, ring: 5 }]; H.goal(drin ? `Bring <b>${F.ware}</b> zur Firma` : 'Steig in den <b>Lieferwagen</b>', F.n); if (drin && c.v < 2.5 && dist2(c.x, c.z, x, z) < 8) { const f = this.mein[d.id]; f.w = Math.min(100, f.w + 50); W.earn(25); W.audio.good(); this.aus(`${F.ware} geliefert! Das Lager ist zu ${Math.round(f.w)} % voll.`); W.save(0); } }
  }
  // ---- Banditen ueberfallen die eigene Firma
  ueberfall(id) {
    const W = this.W, f = this.mein[id], F = ART[id]; if (R() < WEHR[f.g]) return W.hud.toast(`Deine Wachen haben einen Überfall abgewehrt: ${F.n}`, 5);
    this.U = { id, t: 200, n: 3 + f.s, L: [], da: 0, tot: 0 }; W.audio.alert(); W.hud.banner('Überfall!', `Banditen sind da: ${F.n}`); W.later(3.5, () => this.U?.id === id && W.hud.toast('Fahr hin und vertreib sie, sonst ist die halbe Kasse weg!', 5)); if (!W.way) { const [x, z] = ort(id, ...PLATZ[id].da); W.way = { x, z }; W.updRoute(); this.U.way = W.way; }
  }
  uebEnde(gut) { const W = this.W, U = this.U; if (!U) return; this.U = null; for (const n of U.L) if (n.hp > 0) W.act.removeNpc(n); else n.keep = 0; if (U.way && W.way === U.way) { W.way = null; W.updRoute(); } if (U.hud && !W.job) { W.hud.goal(''); W.hud.timer(null); W.hud.markers = []; } const f = this.mein[U.id]; if (!f || gut === undefined) return; if (gut) { const v = Math.round(this.rate(U.id) * 6); W.cash += v; W.earn(40); W.audio.good(); W.hud.banner('Firma verteidigt!', `${euro(v)} Prämie`); } else { const v = Math.floor(f.k * .5); f.k -= v; W.audio.bad(); W.hud.toast(`Die Banditen sind mit ${euro(v)} entkommen: ${ART[U.id].n}`, 6); } W.save(0); }
  abwehr(dt) {
    const U = this.U, W = this.W, P = W.player; if (W.mis.cur || W.title || !this.hat(U.id)) return this.uebEnde(); U.t -= dt; const [x, z] = ort(U.id, ...PLATZ[U.id].da), d = dist2(P.x, P.z, x, z);
    if (!U.da && d < 120 && !W.raum.an) { U.da = 1; for (let i = U.tot; i < U.n; i++) { const [a, b] = ort(U.id, PLATZ[U.id].da[0] + (i - U.n / 2) * 2.6, PLATZ[U.id].da[1] + 1.5 + (i % 2) * 2.2); U.L.push(this.bandit(a, b, i, this.mein[U.id].s - 1)); } } else if (U.da && d > 190) { U.da = 0; U.tot += U.L.filter(n => n.hp <= 0).length; for (const n of U.L) if (n.hp > 0) W.act.removeNpc(n); else n.keep = 0; U.L = []; }
    if (U.da) { const L = U.L.filter(n => n.hp > 0 && W.act.npcs.includes(n)); for (const n of L) if (!n.ai && (dist2(n.h.x, n.h.z, P.x, P.z) < 34 || n.hp < 80)) for (const q of L) q.ai = 'fight'; if (!L.length) return this.uebEnde(1); if (!W.job) { U.hud = 1; W.hud.goal('Vertreib die <b>Banditen</b>', `Noch ${L.length} · ${ART[U.id].n}`); W.hud.markers = L.map(n => ({ x: n.h.x, z: n.h.z, ring: 1.3 })); W.hud.timer(Math.max(0, U.t)); } if (U.t <= 0 && L.some(n => n.ai)) U.t = 1; /* mitten im Kampf laeuft keiner mit der Kasse weg */ }
    else if (U.hud && !W.job) { U.hud = 0; W.hud.goal(''); W.hud.timer(null); W.hud.markers = []; } if (U.t <= 0) this.uebEnde(0); if (P.dead && d < 120) this.uebEnde(0);
  }
  // ---- Casino Fortuna: der schwerste Ueberfall der Insel. Drei Wellen Sicherheitsleute, dazwischen wird am Tresor gebohrt
  welle() {
    const W = this.W, Q = this.R, k = Q.w++, s = STUFEN[k + 1], n = CASINO[k][1], [x, z] = ort('kasino', ...PLATZ.kasino.da), y0 = BAU.kasino.yaw; for (const g of Q.L) if (g.hp <= 0) g.keep = 0;
    Q.L = Q.L.filter(g => g.hp > 0); for (let i = 0; i < n; i++) { const w = y0 - 1.2 + 2.4 * i / (n - 1), d = 15 + (i % 3) * 4, p = { x: x + Math.sin(w) * d, z: z + Math.cos(w) * d }, y = M.groundH(p.x, p.z); M.pushOut(p, .6, y + .1, y + 1.8); const g = W.act.npc(s.typ[i % s.typ.length], p.x, p.z, w + Math.PI, { armed: 1, wa: s.wa, hp: CASINO[k][2], sight: 60, keep: 1, friend: 0 }); s.zieh?.(g.h); g.ai = 'fight'; g.cd = .8 + R() * 1.6; Q.L.push(g); }
    W.audio.alert(); W.hud.toast(['Die Sicherheitsleute vom Casino greifen an!', 'Der Alarm ist raus: Verstärkung mit Sturmgewehren!', 'Die Elite-Agenten sind da!'][k], 4);
  }
  // ---- die Firma eines Mitspielers ueberfallen
  raubNein(id) { const W = this.W, o = this.chefin(id); if (!o) return 'Solange der Besitzer nicht online ist, liegt das Geld im Tresor.'; if ((this.zu[id] || 0) > W.time) return `Zu viel Aufsehen. Warte noch ${Math.ceil((this.zu[id] - W.time) / 60)} Min.`; if (o.fi[id].k < 500) return 'In der Kasse ist fast nichts.'; if (!this.da(id, 40)) return 'Dafür musst du dort sein.'; if (W.mis.cur || W.job || W.side.street.r || W.fangen?.an || W.wett?.an || W.act.slave || this.R || this.U && this.da(this.U.id, 120)) return 'Du hast gerade zu tun.'; return ''; }
  raub(id) { const W = this.W, o = this.chefin(id), n = this.raubNein(id); if (n) return W.hud.toast(n, 4); this.zu[id] = W.time + RUHE; this.R = { id, o: o.id, k: o.fi[id].k, t: id === 'kasino' ? 120 : KNACK, weg: 0, w: 0, L: [] }; W.job = this.R; this.R.fremd = 1; W.net.note(`fa:${o.id}:${id}:${this.neuNr()}`); W.audio.alert(); W.hud.banner('Überfall!', 'Bleib an der Kasse, bis sie offen ist'); W.act.crime(id === 'kasino' ? 5 : 3, id === 'kasino' ? 5 : 3); if (id === 'kasino') this.welle(); for (const g of this.wach[id] || []) if (g.hp > 0) { g.friend = 0; g.ai = 'fight'; g.cd = 1 + R(); } }
  raubEnde(t) { const W = this.W; for (const g of this.R?.L || []) if (g.hp > 0) W.act.removeNpc(g); else g.keep = 0; if (W.job === this.R) W.job = null; this.R = null; W.hud.goal(''); W.hud.timer(null); W.hud.markers = []; if (t) W.hud.toast(t, 5); }
  raubt(dt) {
    const Q = this.R, W = this.W, P = W.player, L = [...(this.wach[Q.id] || []), ...Q.L].filter(n => n.hp > 0 && W.act.npcs.includes(n)), [x, z] = ort(Q.id, ...PLATZ[Q.id].da), nah = dist2(P.x, P.z, x, z) < 9 && !P.car; if (W.job !== Q || W.title || W.mis.cur) return this.raubEnde(); if (P.dead || W.resp) return this.raubEnde('Der Überfall ist gescheitert.'); if (!W.net.others.some(o => o.live && o.id === Q.o)) return this.raubEnde('Der Besitzer ist weg, der Tresor ist zu.');
    Q.weg = dist2(P.x, P.z, x, z) > 60 ? Q.weg + dt : 0; if (Q.weg > 6) return this.raubEnde('Du bist abgehauen, die Kasse bleibt zu.'); if (nah && !L.length) Q.t -= dt; if (Q.id === 'kasino' && Q.w < 3 && !L.length && Q.t <= CASINO[Q.w][0]) { this.welle(); return; } W.hud.markers = L.length ? L.map(n => ({ x: n.h.x, z: n.h.z, ring: 1.3 })) : [{ x, z, ring: 3 }]; W.hud.timer(Math.max(0, Q.t)); W.hud.goal(L.length ? Q.w ? `Schalte die <b>Wachen</b> aus, noch ${L.length} · Welle ${Q.w} von 3` : 'Schalte die <b>Wachen</b> aus' : nah ? 'Kasse wird <b>geknackt</b>' : 'Geh zurück zur <b>Kasse</b>', ART[Q.id].n);
    if (Q.t <= 0) { this.wart = { id: Q.id, o: Q.o, k: Q.k, bis: W.time + 15 }; W.net.note(`fr:${Q.o}:${Q.id}:${this.neuNr()}`); this.raubEnde(); }
  }
  // ---- Wachen vor der Tuer: bei der eigenen Firma Freunde, bei anderen erst einmal ruhig
  posten() {
    const W = this.W; for (const f of FIRMEN) { const id = f.id, meins = this.mein[id], o = meins ? null : this.chefin(id), soll = meins ? meins.g : o ? o.fi[id].g : 0, L = this.wach[id] ||= [], nah = this.da(id, 110) && !W.mis.cur, los = this.R?.id === id;
      if (nah && !L.length && soll && !los && !(this.wz?.[id] > W.time)) { for (let i = 0; i < soll; i++) { const [x, z] = ort(id, ...PLATZ[id].w[i]), n = W.act.npc('guard', x, z, BAU[id].yaw, { col: 'watch', armed: 1, wa: soll > 2 ? 6 : 4, hp: 90 + soll * 30, sight: 0, keep: 1, friend: meins ? 1 : 0 }); n.h.acc = 0; L.push(n); } }
      else if (L.length && (!this.da(id, 150) || W.mis.cur || !los && L.length !== soll && L.every(n => n.hp > 0) || L.some(n => n.hp > 0 && !W.act.npcs.includes(n)))) { for (const n of L) if (n.hp > 0 && W.act.npcs.includes(n)) W.act.removeNpc(n); else n.keep = 0; this.wach[id] = []; }
      else if (L.length && L.every(n => n.hp <= 0)) { for (const n of L) n.keep = 0; this.wach[id] = []; (this.wz ||= {})[id] = W.time + 180; } else if (!los) for (const n of L) { if (meins) { n.friend = 1; if (n.ai) { n.ai = null; n.h.aim = 0; } } else if (n.hp > 0 && n.ai !== 'fight' && n.hp < 90 + soll * 30) for (const q of L) q.ai = 'fight'; } }
  }
  /** Wachen helfen gegen Banditen */
  helfen(dt) { const U = this.U; if (!U?.da) return; const W = this.W; for (const n of this.wach[U.id] || []) { if (n.hp <= 0) continue; n.sc = (n.sc || 1) - dt; if (n.sc > 0) continue; n.sc = .9 + R() * .6; const z = U.L.find(q => q.hp > 0 && dist2(q.h.x, q.h.z, n.h.x, n.h.z) < 30 && W.act.los(n.h, q.h)); if (!z) { n.h.aim = 0; continue; } n.h.yaw = Math.atan2(z.h.x - n.h.x, z.h.z - n.h.z); n.h.aim = 1; W.act.shoot(n.h, z.h.x, z.h.y + 1.1, z.h.z, { net: 1 }); if (R() < .45) W.act.hitNpc(z, 26, 0, 0); } }
  // ---- Rakete: startet fuer alle zur selben Uhrzeit
  start() { return (Date.now() / 1000) % TAKT; }
  hoehe() { const t = this.start(); return t < WEG ? 1.5 * t * t : t < ZURUECK ? -1 : 0; }
  rakete(dt) {
    const W = this.W, t = this.start(), B = BAU.raum, [x, z] = ort('raum', -7, -3), P = W.player, d = dist2(P.x, P.z, x, z), y = B.y + .6; if (W.raum.an) return;
    if (t > TAKT - 30 && this.an !== 1) { this.an = 1; if ((d < 450 || this.hat('raum')) && !W.mis.cur) W.hud.toast('Raketenstart bei Sternfahrt in 30 Sekunden!', 5); } if (t < WEG && this.an !== 2) { const live = this.an === 1; this.an = 2; if (live && this.hat('raum')) { const f = this.mein.raum, v = Math.round(this.rate('raum') * 1.5); f.k = Math.min(this.max('raum'), f.k + v); W.hud.toast(`Start geglückt! ${euro(v)} Startprämie in der Kasse.`, 5); } } if (t > WEG && t < TAKT - 30) this.an = 0;
    if (d > 1500 || t > 26 && t < TAKT - 4) return; const h = t < WEG ? 1.5 * t * t : 0, X = W.fx; this.rz = (this.rz || 0) - dt; if (this.rz <= 0) { this.rz = .45; const a = W.audio.at(x, z, 700); if (a > .01) W.audio.noise(1.1, 340, 'lowpass', a * .9, .7, 90); }
    this.rq = Math.min(.1, (this.rq || 0) + dt); while (this.rq > .022) { this.rq -= .022; const s = () => (R() - .5); if (h < 60) { const w = R() * 6.28, v = 9 + R() * 9; X.emit(x + Math.cos(w) * 2, y + .6, z + Math.sin(w) * 2, Math.cos(w) * v, 1 + R() * 2, Math.sin(w) * v, 2.6 + R(), 2.2, 3.4, .82, .8, .78, .4); } if (t < WEG) { X.emit(x + s(), y + h + .4, z + s(), s() * 3, -16, s() * 3, .5, 1.6, 1.5, 9, 4.6, 1.4, .3); X.emit(x + s() * 1.6, y + h - 5, z + s() * 1.6, s() * 2.4, -5, s() * 2.4, 3.4, 2, 2.6, .85, .83, .82, .34); } }
    if (t < 7 && d < 70) W.shake?.(.12 * dt * 8); X.flash?.(x, y + h - 1, z, 60, 0xffa050);
  }
  zeichnen(put) {
    const W = this.W, P = W.player; if (!BAU.raum || W.raum.an) return; const h = this.hoehe(); if (h >= 0) { const [x, z] = ort('raum', -7, -3); if (dist2(P.x, P.z, x, z) < 1600) put('fi_rakete', _m.compose(_p.set(x, BAU.raum.y + 1.35 + h, z), _q.setFromEuler(_e.set(0, .4, 0)), _s)); }
    const [a, b] = ort('gold', -4, -4); if (dist2(P.x, P.z, a, b) < 420) put('fi_rad', _m.compose(_p.set(a, BAU.gold.y + 14.2, b), _q.setFromEuler(_e.set(this.dreh, BAU.gold.yaw, 0, 'YXZ')), _s));
    for (const [id, s, k, x, y, z, weit, art] of TEILE) { const B = BAU[id]; if (B.s < s) continue; const [X, Z] = ort(id, x, z); if (dist2(P.x, P.z, X, Z) > weit) continue; const w = this.dreh, g = k === 'fi_rotor' && s === 3 ? 1.5 : 1; put(k, _m.compose(_p.set(X, B.y + y, Z), _q.setFromEuler(art === 'nick' ? _e.set(Math.sin(w * 1.5 + x) * .27, B.yaw, 0, 'YXZ') : _e.set(0, B.yaw, art === 'wind' ? w * 1.4 / g + x : w * .7, 'YXZ')), _s2.setScalar(g))); }
  }
  /** Fackel im Oelfeld und Springbrunnen am Casino, nur in der Naehe */
  leben(dt) {
    const W = this.W, P = W.player, X = W.fx; if (W.raum.an || (this.lt = (this.lt || 0) + dt) < .05) return; this.lt = 0;
    if (BAU.oel.s > 2) { const [x, z] = ort('oel', 3.4, -12.6), y = BAU.oel.y + 14.6; if (dist2(P.x, P.z, x, z) < 260) { X.emit(x, y, z, (R() - .5) * .8 + .8, 3 + R() * 2, (R() - .5) * .8, .5, .8, .6, 7, 3.2, .7, .3); if (R() < .3) X.emit(x + .5, y + 2, z, 1.2, 2.4, 0, 1.8, .7, 1, .1, .1, .1, .3); } }
    if (BAU.kasino.s > 2) { const [x, z] = ort('kasino', 12.6, 6.6), y = BAU.kasino.y + .7; if (dist2(P.x, P.z, x, z) < 120) { const w = R() * 6.28; X.gischt(x, y + 2.7, z, Math.cos(w) * 1.1, 4.6, Math.sin(w) * 1.1, 1.1, .16, .3, .5, 9); const v = R() * 6.28; X.gischt(x + Math.cos(v) * 2.7, y, z + Math.sin(v) * 2.7, -Math.cos(v) * 1.7, 5, -Math.sin(v) * 1.7, 1, .12, .25, .45, 9); } }
  }
  update(dt) {
    const W = this.W; if (!BAU.wein) return; this.dreh += dt * .9; if (W.title) { if (this.U) this.uebEnde(); return; } this.rakete(dt); this.leben(dt);
    for (const id in this.mein) { const f = this.mein[id]; if (!ART[id]) continue; f.s = clamp(f.s | 0, 1, 3); f.g = clamp(f.g | 0, 0, 3); f.w = clamp(+f.w || 0, 0, 100); f.k = Math.max(0, +f.k || 0); const m = this.max(id); if (f.w > 0 && f.k < m) { f.k = Math.min(m, f.k + this.rate(id) * dt / 60); f.w = Math.max(0, f.w - dt / (WZEIT * 60) * 100); if (!f.w) W.hud.toast(`Keine Ware mehr: ${ART[id].n}`, 5); } }
    if (this.wart && this.wart.bis < W.time) { this.wart = null; W.hud.toast('Der Tresor war schneller zu, nichts erbeutet.', 4); }
    if (this.d) this.fahrt(dt); if (this.R) this.raubt(dt); if (this.U) { this.abwehr(dt); this.helfen(dt); } if ((this.t -= dt) > 0) return; this.t = .5;
    for (const { id } of FIRMEN) { const f = this.mein[id], o = f ? null : this.chefin(id); zeigen(id, f ? f.s : o ? o.fi[id].s : 1, !!(f || o || W.besitz?.anderer('f_' + id))); } this.posten();
    const L = Object.keys(this.mein).filter(k => ART[k] && this.mein[k].k > this.max(k) * .12); if (!this.U && L.length && !W.mis.cur && !W.job && !W.act.level && !W.raum.an && !W.fangen?.an && !W.wett?.an && !W.resp && !W.player.dead && !W.player.car?.plane && !W.player.car?.boat && (this.ut -= .5) <= 0) { this.ut = 900 + R() * 600; this.ueberfall(L[R() * L.length | 0]); }
  }
  // ---- Handy
  open(id) { this.wahl = id; this.W.hud.pages.handy('firma'); }
  seite(n, el, row, S) {
    const W = this.W, L = FIRMEN.filter(f => this.hat(f.id)), geh = f => () => { this.wahl = f.id; S.handy('firma'); }; n.append(el('p', 'text', L.length ? 'Deine Firmen verdienen Geld, solange du spielst und Ware im Lager ist.' : 'Kauf eine Firma. Sie verdient Geld für dich, solange du spielst.'));
    for (const f of L) { const m = this.mein[f.id]; row(f.n, `Kasse ${euro(m.k)}, Ware ${Math.round(m.w)} %${this.U?.id === f.id ? ', wird überfallen!' : ''}`, geh(f)); } if (L.length < FIRMEN.length) n.append(el('h3', '', L.length ? 'Weitere Firmen' : 'Alle Firmen')); for (const f of FIRMEN) if (!this.hat(f.id)) { const w = this.wem(f.id); row(f.n, w ? `Gehört ${w}` : `${euro(f.p)}, bringt ${euro(f.e)} pro Minute`, geh(f)); }
  }
  blatt(n, el, row, S) {
    const W = this.W, id = this.wahl, F = ART[id] || FIRMEN[0], f = this.mein[F.id], neu = () => S.handy('firma'), route = () => { const [x, z] = ort(F.id, ...PLATZ[F.id].da); W.way = { x, z }; W.updRoute(); S.close(); }, zahl = (c, g) => { if (W.cash < c) return; W.cash -= c; W.audio.coin(); g(); W.save(0); neu(); };
    n.append(el('h3', '', F.n));
    if (!f) { const w = this.wem(F.id); n.append(el('p', 'text', `${F.t}. ${w ? `Gehört ${w}.` : `Bringt am Anfang ${euro(F.e)} pro Minute, voll ausgebaut ${euro(F.e * MAL[3])}.`}`)); if (w) { const g = this.raubNein(F.id); row('Überfallen', g || `Etwa ${euro(this.chefin(F.id).fi[F.id].k * .3)} zu holen. ${F.id === 'kasino' ? 'Sehr schwer: drei Wellen Wachen und fünf Sterne' : 'Das gibt Sterne'}`, () => { S.close(); this.raub(F.id); }, !!g); } else row(`Kaufen für ${euro(F.p)}`, W.cash < F.p ? 'Dafür reicht dein Geld nicht' : 'Gehört dann nur dir', () => { S.close(); this.kaufen(F.id); }, W.cash < F.p); return void row('Route zeigen', 'Auf der Karte', route); }
    const da = this.da(F.id), m = this.max(F.id), wp = this.warenpreis(F.id), bz = !!this.d; n.append(el('p', 'text', `Kasse ${euro(f.k)} von höchstens ${euro(m)}. ${f.w > 0 ? f.k >= m ? 'Die Kasse ist voll, hol das Geld ab!' : `Verdient ${euro(this.rate(F.id))} pro Minute.` : 'Ohne Ware verdient die Firma nichts.'}`));
    if (da) row('Kasse leeren', euro(f.k), () => { this.sammeln(F.id); neu(); }, f.k < 1); else row('Geld per Bote schicken lassen', `${euro(f.k * .9)}. Der Bote behält 10 %, vor Ort bekommst du alles`, () => { this.sammeln(F.id, 1); neu(); }, f.k < 1);
    if (bz) row('Lieferung abbrechen', ART[this.d.id].n, () => { S.close(); this.aus('Lieferung abgebrochen.'); }); else { row(`${F.ware} selbst holen`, f.w > 95 ? 'Das Lager ist voll' : `Lager ${Math.round(f.w)} % voll. Kostenlos, aber gefährlich: +50 %`, () => { const x = W.jobs.nein() || this.holen(F.id); if (x) W.hud.toast(x, 4); S.close(); }, f.w > 95); }
    row(`${F.ware} liefern lassen`, f.w > 95 ? 'Das Lager ist voll' : `${euro(wp)}, macht das Lager sofort voll`, () => zahl(wp, () => { f.w = 100; }), f.w > 95 || W.cash < wp);
    if (f.s < 3) { const c = F.p * BAUT[f.s]; row(`Ausbauen auf Stufe ${f.s + 1} · ${euro(c)}`, `${F.teil[f.s - 1]}. Danach ${euro(this.rate(F.id, f.s + 1))} pro Minute`, () => zahl(c, () => { f.s++; this.t = 0; W.audio.good(); }), W.cash < c); } else row('Voll ausgebaut', 'Stufe 3 von 3', () => { }, 1);
    if (f.g < 3) { const c = F.p * WACHE[f.g + 1]; row(`Bessere Wachen · ${euro(c)}`, `Jetzt: ${WNAME[f.g]}. Danach: ${WNAME[f.g + 1]}`, () => zahl(c, () => { f.g++; }), W.cash < c); } else row(WNAME[3], 'Besser geht es nicht', () => { }, 1);
    row('Route zeigen', 'Auf der Karte', route); const v = Math.round(this.wert(F.id) * .7); row('Firma verkaufen', `Du bekommst ${euro(v)} und den Inhalt der Kasse`, () => { S.close(); W.hud.dialog(`${F.n} verkaufen?`, `Du bekommst ${euro(v + f.k)}. Ausbau und Wachen sind dann weg.`, [['Verkaufen', '', () => { if (!this.hat(F.id)) return; const g = Math.round(v + f.k); delete this.mein[F.id]; if (this.U?.id === F.id) this.uebEnde(); W.cash += g; W.audio.coin(); W.hud.toast(`Verkauft für ${euro(g)}.`, 4); this.t = 0; W.save(0); }], ['Behalten', '']]); });
  }
}
