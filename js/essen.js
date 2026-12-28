// Essen und Trinken zum Mitnehmen: liegt im Rucksack und kommt als eigener Platz in der Waffenauswahl in die Hand. Gegessen wird immer das teuerste zuerst.
// [Name, Preis, Leben, Modell, Getraenk]  Reihenfolge nie aendern, nur anhaengen: die Nummern stehen in Spielstaenden
import { RAMPEN } from './sprung.js';
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { kometVoll, dist2 } from './util.js';
export const SPEISEN = [
  ['Espresso', 5, 15, 'becher', 1], ['Limo', 7, 20, 'becher', 1], ['Croissant', 10, 25, 'e_croissant'], ['Riesenbreze', 12, 30, 'e_brezn'], ['Gebrannte Mandeln', 10, 25, 'e_mandeln'], ['Obst', 6, 15, 'e_apfel'], ['Lebkuchenherz', 14, 30, 'e_herz'],
  ['Fischbrötchen', 16, 35, 'e_fisch'], ['Burger', 28, 55, 'e_burger'], ['Halbes Hendl', 35, 60, 'e_hendl'], ['Frische Maß', 15, 25, 'masskrug', 1], ['Großes Frühstück', 38, 65, 'e_teller'], ['Käsespätzle', 30, 55, 'e_teller'],
  ['Jakobsmuschel auf Safran', 95, 80, 'e_teller'], ['Rinderfilet „Sternenmeer“', 160, 100, 'e_teller'], ['Schokolade mit Meersalz', 75, 70, 'e_teller'], ['Kokosnuss mit Strohhalm', 14, 30, 'becher', 1], ['Mangolimo', 9, 20, 'becher', 1]];
const OBEN = new THREE.Vector3(0, 1, 0); export const PLATZ = 12, SLOT = 12;
const zahl = o => Object.values(o).reduce((a, b) => a + b, 0);
export class Essen {
  constructor(W) { this.W = W; }
  /** Vorrat { Nummer: Anzahl }, wird mit dem Spielstand gespeichert */
  get L() { const r = this.W.records; if (!r.essen || typeof r.essen !== 'object') r.essen = {}; return r.essen; }
  get n() { return zahl(this.L); }
  /** das Teuerste im Rucksack */
  get best() { let b = -1; for (const k in this.L) if (this.L[k] > 0 && SPEISEN[k] && (b < 0 || SPEISEN[k][1] > SPEISEN[b][1])) b = +k; return b; }
  get modell() { return SPEISEN[this.best]?.[3] || 'e_burger'; }
  /** eine Zeile fuer die Karte im Laden. ids: eine Nummer oder mehrere als Paket; danach geht die Karte mit neu() wieder auf */
  zeile(ids, neu, name, preis) {
    const W = this.W, A = [].concat(ids), p = preis ?? A.reduce((s, i) => s + SPEISEN[i][1], 0), hp = SPEISEN[A[0]][2];
    return [name || SPEISEN[A[0]][0], `${p} € · ${A.length > 1 ? A.length + ' Portionen' : hp >= 100 ? 'volles Leben' : '+' + hp + ' Leben'}`, () => {
      const D = W.hud; if (W.cash < p) return D.toast('Dafür reicht dein Geld nicht.'); if (this.n + A.length > PLATZ) return D.toast(`Dein Rucksack ist voll. Mehr als ${PLATZ} Portionen passen nicht hinein.`);
      W.cash -= p; for (const i of A) this.L[i] = (this.L[i] || 0) + 1; W.audio.coin(); D.toast(`Eingepackt. Im Rucksack: ${this.n} von ${PLATZ}. ${W.player.weapon === SLOT ? '' : 'Essen findest du in der Waffenauswahl.'}`, 3.5); W.save(0); neu?.();
    }];
  }
  /** Karte mit Speisen; mehr: weitere Zeilen */
  karte(titel, text, ids, mehr = []) {
    const W = this.W, neu = () => this.karte(titel, text, ids, mehr), b = this.best, P = W.player;
    W.hud.dialog(titel, `${text}\nIm Rucksack: ${this.n} von ${PLATZ} Portionen.`, [...ids.map(i => Array.isArray(i) ? this.zeile(i[0], neu, i[1], i[2]) : this.zeile(i, neu)), ...(b >= 0 && P.hp < 100 ? [['Jetzt etwas essen', SPEISEN[b][0], () => { this.iss(); }]] : []), ...mehr, ['Schließen', '']]);
  }
  /** abbeissen: das Teuerste zuerst, nur wenn Leben fehlt */
  iss() {
    const W = this.W, P = W.player, h = P.h, i = this.best; if (P.dead || P.cd > 0) return; if (i < 0) { P.weapon = 0; return; } if (P.hp >= 100) { P.cd = .8; return W.hud.toast('Du bist satt. Dein Leben ist voll.'); }
    const [n, , hp, m, trinkt] = SPEISEN[i]; P.cd = 2; if (--this.L[i] <= 0) delete this.L[i]; if (!P.car && P.state === 'foot') { P.mime = 'drink'; h.speise = m; }
    if (trinkt) for (const t of [0, .28, .56]) W.audio.tone(230, .09, .1, 'sine', 330, t); else for (const t of [0, .24, .5]) W.later(t, () => W.audio.noise(.07, 2600, 'bandpass', .35, 1.2, 1100));
    W.later(.45, () => { if (P.dead) return; P.hp = Math.min(100, P.hp + hp); W.hud.toast(`${n}: +${hp} Leben${this.n ? `. Noch ${this.n} im Rucksack` : '. Der Rucksack ist leer'}`, 2.2); W.save(0); });
    W.later(1.5, () => { if (P.mime === 'drink') P.mime = null; h.speise = 0; if (!this.n && P.weapon === SLOT) P.weapon = 0; });
  }
}
/** Schutzwesten: Name, Preis, Haltbarkeit, Anteil des Schadens, den sie abfaengt */
export const WESTEN = [{ n: 'Schutzweste', p: 400, k: 100, q: .65, t: 'Hält 65 % vom Schaden ab' }, { n: 'Verstärkte Weste', p: 1600, k: 250, q: .8, t: 'Hält 80 % vom Schaden ab und viel länger' }, { n: 'Panzerweste „Leviathan“', p: 9000, k: 1400, q: .99, t: 'Hält 99 % vom Schaden ab und am längsten' }];
export function westeKaufen(W, a) { const w = WESTEN[a]; if (W.cash < w.p) return false; W.cash -= w.p; W.records.westA = a; W.player.west = 100; W.save(0); return true; }
/** kaputte Weste gleich ersetzen, wenn das in „Eisen und Meer“ so eingestellt ist */
export function westeNach(W) {
  const r = W.records, a = (r.westAuto | 0) - 1; if (!WESTEN[a] || W.nachT > W.time) return; W.nachT = W.time + 1.5;
  W.later(.8, () => { if (W.player.dead || W.player.west > 0) return; if (W.cash - WESTEN[a].p < (r.westRest | 0) || !westeKaufen(W, a)) { W.nachT = W.time + 90; return W.hud.toast('Weste kaputt. Zum Nachkaufen reicht dein Geld nicht.'); } W.audio.coin(); W.hud.toast(`${WESTEN[a].n} nachgekauft, ${WESTEN[a].p.toLocaleString('de-DE')} €.`); });
}
/** Bordkanone im Komet: ein kleiner Drehturm faehrt aus dem Dach und schiesst immer rundum; zusaetzlich zielt er von selbst auf das naechste Ziel. Die Kamera bleibt dabei ruhig */
const KAN = { n: 'Bordkanone', v: 240, dmg: 40, pvp: 12, auto: 1, no: 1, sh: .05 };
/** Automatik: sucht rundum das naechste Ziel, Gegner zuerst, Mitspieler nur, wenn sonst niemand da ist */
function autoZiel(P, c, W, dt) {
  const z = c.az, gut = q => q && !q.gone && !q.sunk && (q.hp === undefined || q.hp > 0); if (z && (c.an_ = (c.an_ || 0) - dt) > 0 && gut(z.r)) return z; c.an_ = .3; let b = null, bs = 1e9;
  const T = (h, r, y, plus, weit) => { const d = Math.hypot(h.x - c.x, h.z - c.z), s = d + plus - (z?.r === r ? 12 : 0); if (d < weit && d > 1 && s < bs && W.act.los(P, h)) { bs = s; b = { h, r, y }; } };
  for (const n of W.act.npcs) if (n.hp > 0 && (n.ai || n.cop) && !n.friend) T(n.h, n, 1.15, 0, 80); for (const q of W.cars.list) if (q !== c && gut(q) && !q.rp) { if (q.fly && (q.cop || q.driver || q.target)) T(q, q, (q.H || 2) * .5, 0, 150); else if (q.target || q.cop) T(q, q, .7, 8, 90); }
  for (const u of W.act.helis?.L || []) { const q = u.c || u; if (q.x !== undefined && gut(q)) T(q, q, (q.H || 2) * .5, 0, 150); } for (const o of W.net?.others || []) if (o.live && o.x_ !== undefined) { const q = o.car || o.h; if (q) T(q, q, o.car ? .7 : 1.15, 400, 80); }
  for (const q of W.act.jaeger?.dr || []) T(q, q, 0, -10, 90); return c.az = b;
}
export function kometFeuer(P, c, W, dt, feuer) {
  P.kk = (P.kk || 0) - dt; c.tur = Math.max(0, Math.min(1, (c.tur || 0) + (feuer || (c.tz = (c.tz || 0) - dt) > 0 ? dt * 5 : -dt * 2.5))); if (feuer) c.tz = 1.6; if (!feuer || c.hp <= 0 || c.sunk || c.tur < .8) return;
  const y0 = c.y + .95, schuss = (a, dy) => {
    const s = Math.sin(a), k = Math.cos(a), x = c.x + s * .8, z = c.z + k * .8, q = () => (Math.random() - .5) * .016, v = KAN.v; W.act.shots.push({ x, y: y0 + .25, z, vx: (s + q()) * v + c.vx, vy: (dy + q() * .6) * v, vz: (k + q()) * v + c.vz, t: .8, from: 'player', w: KAN, age: 0 });
    W.fx.flash(x, y0 + .25, z, 26, 0xffc27a); W.fx.emit(x + s * .3, y0 + .25, z + k * .3, 0, 0, 0, .05, .2, 1, 8, 4.6, 1.8, 0); W.net.shoot([c.x, c.y - .3, c.z, c.x + s * 40, y0 + dy * 40, c.z + k * 40, 6]);
  }, hang = a => { const x = c.x + Math.sin(a) * 26, z = c.z + Math.cos(a) * 26; return Math.max(-.25, Math.min(.35, (M.groundH(x, z, c.y + 2) + 1 - y0 - .25) / 26)); };
  const q = autoZiel(P, c, W, dt); let a, dy; P.tgt = null; P.kv = (P.kv || 0) - dt;
  if (q) { const h = q.h, w = Math.hypot(h.x - c.x, h.z - c.z) / KAN.v, t = P.tgt = { x: h.x + ((h.vx || 0) - c.vx) * w, y: h.y + q.y + (h.fly ? (h.vy || 0) * w : 0), z: h.z + ((h.vz || 0) - c.vz) * w, r: q.r }, x = t.x - c.x, z = t.z - c.z; a = Math.atan2(x, z); dy = (t.y - y0 - .25) / Math.max(3, Math.hypot(x, z)); const d = a - (c.ta ?? a); c.ta = (c.ta ?? a) + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 22); } else c.ta = (c.ta || 0) + dt * 14;
  if (P.kk > 0) return; P.kk = .13; if (q) schuss(a, dy); if (P.kv <= 0) { P.kv = .5; for (let i = 0; i < 8; i++) { const b = c.yaw + i * Math.PI / 4; schuss(b, hang(b)); } } else if (!q) return;
  W.audio.gun(c.x, c.z, KAN); W.shake(.04); if (M.inCity(c.x, c.z) && !W.noShotCrime) W.act.crime(1, 3);
}
/** zweiter Schiessknopf: gezielt dorthin, wo das Fadenkreuz steht, ohne Zielhilfe */
export function kometZiel(P, c, W, dt, an) {
  P.kz_ = (P.kz_ || 0) - dt; if (!an) return; c.tz = 1.6; if (c.hp <= 0 || c.sunk || !(c.tur >= .8)) return; if (P.kz_ > 0) return; const o = W.cam.position, f = W.camDir, y0 = c.y + 1.2; let w = 140;
  /* so weit reicht der Blick: bis zum ersten Wagen, Menschen oder Boden im Fadenkreuz */ { const Z = []; for (const q of W.cars.list) if (q !== c && !q.gone && !q.sunk && dist2(q.x, q.z, c.x, c.z) < 140) Z.push([q.x, q.y + .7, q.z, q.fly ? 5 : 1.7]); const mensch = h => h && Z.push([h.x, h.y + 1, h.z, .9]); for (const n of W.act.npcs) if (n.hp > 0) mensch(n.h); for (const u of [...W.act.cops, ...W.act.rest]) for (const n of u.men) if (n.hp > 0) mensch(n.h); for (const p of W.act.peds) if (p.st !== 'down') mensch(p.h); for (let t = 6; t < 140; t += 1.5) { const x = o.x + f.x * t, y = o.y + f.y * t, z = o.z + f.z * t; if (Math.hypot(x - c.x, z - c.z) < 2.5) continue; if (y <= Math.max(0, M.groundH(x, z, y + .5)) || Z.some(q => Math.hypot(q[0] - x, q[1] - y, q[2] - z) < q[3])) { w = t; break; } } }
  const tx = o.x + f.x * w - c.x, ty = o.y + f.y * w - y0, tz = o.z + f.z * w - c.z, l = Math.hypot(tx, ty, tz) || 1, v = KAN.v; c.ta = Math.atan2(tx, tz); P.kz_ = .13;
  const x = c.x + tx / l * .8, z = c.z + tz / l * .8; W.act.shots.push({ x, y: y0, z, vx: tx / l * v + c.vx, vy: ty / l * v, vz: tz / l * v + c.vz, t: 1.4, from: 'player', w: KAN, age: 0 }); W.fx.flash(x, y0, z, 30, 0xffc27a); W.net.shoot([c.x, c.y - .3, c.z, c.x + tx / l * 60, y0 + ty / l * 60, c.z + tz / l * 60, 6]); W.audio.gun(c.x, c.z, KAN); W.shake(.05); if (M.inCity(c.x, c.z) && !W.noShotCrime) W.act.crime(1, 3);
}
/** Flugbild: Raeder klappen flach nach unten, blaue Duesen in den Naben */
function klappe(c, W, dt, hoch, schub) {
  const nass = c.schwimmt ? 1 : 0; if (nass && !c.nass_) { W.audio.tone(160, .7, .14, 'sawtooth', 620); W.audio.noise(.8, 1500, 'bandpass', .5, .5); } c.nass_ = nass; c.wu = Math.max(0, Math.min(1, (c.wu || 0) + (nass ? dt * 1.7 : -dt * 2.6)));
  const z = hoch || nass ? 1 : 0; c.kl = Math.max(0, Math.min(1, (c.kl || 0) + (z ? dt * 4.2 : -dt * 5))); if (!(c.kl > .35) || !schub) return; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), g = c.g;
  for (const lz of [g.wf, g.wr]) for (const lx of [g.track, -g.track]) { const x = c.x + k * lx + s * lz, y = c.y + .02 - Math.sin(c.pitch) * lz, q = c.z - s * lx + k * lz; W.fx.emit(x, y, q, c.vx, c.vy - 7 - schub * 5, c.vz, .09 + schub * .06, .3, .05, .22, .7, 2.3, 0); if (Math.random() < schub * .35) W.fx.emit(x, y - .5, q, c.vx * .7, c.vy - 4, c.vz * .7, .35, .15, .9, .75, .8, .88, .12); }
  const b = M.groundH(c.x, c.z, c.y + .5); if (c.y - b < 5 && Math.random() < .5) { const a = Math.random() * 6.283; W.fx.emit(c.x + Math.sin(a) * 1.6, Math.max(0, b) + .12, c.z + Math.cos(a) * 1.6, Math.sin(a) * 5, .4, Math.cos(a) * 5, .6, .25, 1.5, .8, .75, .68, .16); }
}
/** Abtrieb: ueber Kanten, Bordsteine und nach leichten Stoessen hebt der Komet nur kurz ab. Sprungknopf und Schanzen bleiben frei */
function kleben(c, dt) {
  if (!c.air) { c.schanze = RAMPEN.some(r => dist2(c.x, c.z, r[0], r[1]) < 16) ? 1 : 0; return; } if (c.hn_ || c.schanze || c.ov || c.sunk) return;
  const g = M.groundH(c.x, c.z, c.y + .5), h = c.y - Math.max(0, g); if (h > 24) return; /* von einer hohen Klippe faellt er normal */ const v = Math.max(-38, Math.min(0, (M.groundH(c.x + c.vx * .12, c.z + c.vz * .12, c.y + .5) - g) / .12)) - 3.5;
  if (c.vy > 1.6) c.vy = 1.6; if (c.vy > v) c.vy = Math.max(v, c.vy - 95 * dt); c.vm = Math.max(c.vm || 0, -5); const k = Math.min(1, 7 * dt), p = (c.pitch || 0) + (c.lp || 0), r = (c.roll || 0) + (c.lr || 0); c.vp += (-p * 5 - c.vp) * k; c.vq += (-r * 5 - c.vq) * k;
}
/** Komet: springt aus dem Stand oder in voller Fahrt, in der Luft geht noch ein zweiter Sprung */
export function kometSprung(c, W, dt, drueckt, haelt) {
  kleben(c, dt); /* repariert sich langsam selbst, wenn ihn acht Sekunden nichts trifft */ if (c.hp < (c.hpv ?? c.hp) - .01) c.rep = 8; else if (c.hp > 0 && (c.rep = (c.rep || 0) - dt) < 0) c.hp = Math.min(100, c.hp + 2 * dt); c.hpv = c.hp;
  { /* Knopf halten: steigt auf vier Duesen ueber Zaeune und kleine Haeuser, bis 9 m ueber Boden oder Dach, drei Sekunden lang, danach eine Sekunde Pause am Boden, und laesst sich dabei lenken; losgelassen faellt er und faengt sich kurz vor dem Boden ab */ const luft = c.air > .06 && c.hn_ > 0, h = c.y - Math.max(0, M.groundH(c.x, c.z, c.y + .5)); c.fp = Math.max(0, (c.fp || 0) - dt); if (!luft) { if (c.sb < 2.7 && !c.air) c.fp = 1; if (!c.air || !(c.sb < 3)) c.sb = 3; } const an = luft && haelt && c.sb > 0 && !c.ov; if (an) { c.sb -= dt * (c.tb > 0 ? .5 : 1); c.vy += 9.81 * dt + (Math.max(0, Math.min(7, (9 - h) * 2.5)) - c.vy) * Math.min(1, 5 * dt); c.yaw += c.steer * 1.1 * dt; const v = Math.hypot(c.vx, c.vz), s = Math.sin(c.yaw), k = Math.cos(c.yaw); if (c.thr > 0 && v < 45) { c.vx += s * 14 * dt; c.vz += k * 14 * dt; } } else if (luft && h < 14 && c.vy < -8) c.vy = Math.min(-8, c.vy + 60 * dt); if (luft) { const p = (c.pitch || 0) + (c.lp || 0), r = (c.roll || 0) + (c.lr || 0), zp = an ? (c.thr > 0 ? .05 : -.02) : c.vy > 1 ? -.1 : .03; c.vp += ((zp - p) * 14 - c.vp * 4) * dt; c.vq += ((-c.steer * .22 * (an ? 1 : .3) - r) * 14 - c.vq * 4) * dt; } if ((c.ds = (c.ds || 0) - dt) < 0 && (an || luft && c.vy > 3)) { c.ds = .13; W.audio.noise(.2, an ? 1100 : 1700, 'bandpass', .35, .35); } klappe(c, W, dt, luft && (an || c.vy > -3 || h > 3), an ? 1 : luft && c.vy > 0 ? .8 : luft && h < 3 ? .5 : 0); }
  c.hz = Math.max(0, (c.hz || 0) - dt); const boden = !c.air; if (boden && !c.hz) c.hn_ = 0; if (!boden) { const k = Math.exp(-3 * dt); c.vp *= k; c.vq *= k; }
  if (!drueckt || c.fp > 0 || !boden && c.sb < 2.7 || c.hz || c.hp <= 0 || c.sunk || c.ov || !boden && c.hn_ !== 1) return; c.hn_ = boden ? 1 : 2; c.hz = .3; c.ruhe = 0; c.vy = Math.max(0, c.vy) + (boden ? 11 : 9); const s = Math.sin(c.yaw), k = Math.cos(c.yaw), v = c.speed > 2 ? 3 : 0; c.vx += s * v; c.vz += k * v;
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; W.fx.emit(c.x + Math.sin(a) * 1.2, c.y + .15, c.z + Math.cos(a) * 1.2, Math.sin(a) * 3.5, .5, Math.cos(a) * 3.5, .5, .2, 1.3, .8, .75, .68, .25); } W.audio.noise(.3, 900, 'lowpass', .8, .6); W.audio.tone(170, .28, .16, 'sine', 420); W.shake(.12);
}
/** Bomben hinter dem Komet: W.minen = [{ x, y, z, id, t, mein }]. Wer sie legt, rechnet; die anderen sehen sie ueber die Notiz m:an:id:x:y:z */
const REIF = .7, LANG = 20, NAH = 4.2; let mnr = 0;
/** die Extras des Komet: jedes hat seinen eigenen Knopf; los sind die vier Knoepfe: Bombe, Nebelwand, Oelspur, Turbo; gedrueckt halten wiederholt */
export function kometExtras(P, c, W, dt, los) {
  /* druecken, dann wirkt es einige Sekunden von allein, danach zwei Sekunden Pause; die Bombe hat keine */ const an = c.xa ||= [0, 0, 0, 0], warten = c.xz ||= [0, 0, 0, 0]; for (let i = 1; i < 3; i++) { if (an[i] > 0) { an[i] -= dt; if (an[i] <= 0) warten[i] = 2; } else warten[i] = Math.max(0, warten[i] - dt); }
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
  if (c.tb > 0) { c.tb -= dt; const v = c.vx * s + c.vz * k; if (!c.air || c.y < 200) { /* so schnell wie der Wanderfalke, 576 km/h */ const fl = c.air > .06 && c.hn_ > 0, q = v < 160 ? (fl ? 110 : 80) * dt : 0; if (fl && c.vy < 0) c.vy *= Math.exp(-4 * dt); c.vx += s * q; c.vz += k * q; } for (const d of [-.45, .45]) for (let i = 0; i < 2; i++) W.fx.emit(c.x - s * 2.4 + k * d, c.y + .28, c.z - k * 2.4 - s * d, c.vx - s * 9, .3, c.vz - k * 9, .16, .3, .05, 2.2, .8 + Math.random() * .8, .22, 0); W.shake(.05); c.tn = 1.6; } else if (c.tn > 0) { /* nach dem Turbo wieder auf normales Tempo */ c.tn -= dt; if (c.v > 82) { const q = Math.exp(-1.6 * dt); c.vx *= q; c.vz *= q; } }
  if (an[2] > 0 && !c.air && !c.schwimmt && c.hp > 0 && (c.ot = (c.ot || 0) - dt * (1 + c.v * .12)) < 0) { c.ot = 1.1; lege(c, W, 'o'); }
  if (c.nt > 0) { c.nt -= dt; if ((c.nq = (c.nq || 0) - dt) < 0) { c.nq = .05; for (let i = 0; i < 2; i++) W.fx.smoke(c.x - s * 2.6 + (Math.random() - .5) * 2, c.y + .5, c.z - k * 2.6 + (Math.random() - .5) * 2, 3.4, .8); } }
  /* Turbo wirkt nur, solange der Knopf gehalten wird */ if (los[3] && c.hp > 0 && !c.sunk) { if (!(an[3] > 0)) { W.audio.noise(1.6, 700, 'lowpass', .9, .7); W.audio.tone(90, 1.4, .2, 'sawtooth', 260); } an[3] = 1; c.tb = .12; } else an[3] = 0;
  /* in der Luft bremst nur die Handbremse, dafuer stark: die Duesen drehen nach vorn, bis er steht */ if (c.air > .06 && los[4]) { c.tb = 0; const v = c.vx * s + c.vz * k, q = Math.exp(-4.5 * dt); if (v > 0) { c.vx *= q; c.vz *= q; const n = Math.min(Math.max(0, c.vx * s + c.vz * k), 24 * dt); c.vx -= s * n; c.vz -= k * n; } if (v > 6 && Math.random() < dt * 40) for (const d of [-.8, .8]) W.fx.emit(c.x + s * 2.2 + k * d, c.y + .4, c.z + k * 2.2 - s * d, c.vx + s * 9, .2, c.vz + k * 9, .14, .24, .05, 2, .8, .22, 0); }
  kometBombe(P, c, W, dt, los[0]); if (c.hp <= 0 || c.sunk) return;
  for (let e = 1; e < 3; e++) if (los[e] && !warten[e] && !(an[e] > 0)) if (e === 1) { an[1] = 6; c.nt = 6; W.nebel = W.time + 9; W.audio.noise(1.2, 1400, 'lowpass', .5, .5); } else { an[2] = 4; c.ot = 0; W.audio.noise(.5, 500, 'lowpass', .5, .5); }
}
function lege(c, W, art) { if (art === 'o') { const O = (W.minen || []).filter(m => m.mein && m.art === 'o'); if (O.length >= 24) W.minen.splice(W.minen.indexOf(O[0]), 1); } const x = c.x - Math.sin(c.yaw) * 3.4, z = c.z - Math.cos(c.yaw) * 3.4, y = art === 'o' ? Math.max(0, M.groundH(x, z, c.y + 1)) : c.air ? c.y : Math.max(0, M.groundH(x, z, c.y + 1)), id = `${W.net.me || 0}_${++mnr}`; (W.minen ||= []).push({ x, y, z, id, art, t: 0, mein: 1, vy: 0, piep: 0 }); W.net.note(`m:1:${id}:${x.toFixed(1)}:${y.toFixed(1)}:${z.toFixed(1)}:${art}`); }
/** wer ueber Oel faehrt, dreht sich; jeder rechnet seinen eigenen Wagen, der Leger dazu die Wagen der Stadt */
function oel(W, m, dt) { const P = W.player; for (const c of W.cars.list) { if (c.rp || c.fly || c.boat || c.gone || c.air > .3 || c === P.car && (m.mein || kometVoll(c)) || c !== P.car && !m.mein) continue; if (!(c.oel > 0) && dist2(c.x, c.z, m.x, m.z) < 3.2 && Math.abs(c.y - m.y) < 2 && Math.hypot(c.vx || 0, c.vz || 0, c.v || 0) > 3) { if (c.mode === 'rail') W.act.loosen(c); c.oel = 1.7; c.od = Math.random() < .5 ? 1 : -1; W.audio.noise(.6, 1800, 'bandpass', .5, .5); if (c !== P.car) c.damage(18, W); } } }
export function kometBombe(P, c, W, dt, drueckt) {
  const neu = drueckt && !(c.bh > 0); c.bh = drueckt ? .15 : (c.bh || 0) - dt; c.bz = Math.max(0, (c.bz || 0) - dt); if (!drueckt || c.bz || c.hp <= 0 || c.sunk) return; const L = W.minen ||= []; { /* liegen zwoelf, zuendet der naechste Druck alle nacheinander */ const da = L.filter(m => m.mein && m.art !== 'o'); if (da.length >= 12 || da.some(m => m.zu > 0)) { if (neu && !da.some(m => m.zu > 0)) { da.forEach((m, i) => { m.zu = .05 + i * .12; }); W.audio.tone(1500, .12, .16, 'square', 900); W.hud.toast('Alle Bomben zünden!', 1.6); } return; } }
  c.bz = .3; lege(c, W, 'b'); W.audio.tone(520, .09, .12, 'square', 260); W.audio.thud(.5);
}
export function minen(W, dt) {
  for (const c of W.cars.list) if (c.kind === 'komet' && c.rp) { const b = M.groundH(c.x, c.z, c.y + .5); c.schwimmt = b < -.75 && c.y < 1.6 ? 1 : 0; klappe(c, W, dt, !c.schwimmt && c.y - Math.max(0, b) > 1.2, .7); }
  for (const c of W.cars.list) if (c.oel > 0) { c.oel -= dt; c.yr = c.od * 5.5 * Math.min(1, c.oel); c.steer = 0; }
  const L = W.minen; if (!L?.length) return; if (W.title) { L.length = 0; return; } const P = W.player;
  for (const m of [...L]) {
    m.t += dt; if (m.art === 'o') { if (m.t > 25) L.splice(L.indexOf(m), 1); else oel(W, m, dt); continue; } const g = Math.max(0, M.groundH(m.x, m.z, m.y + .5)); if (m.y > g) { m.vy -= 14 * dt; m.y = Math.max(g, m.y + m.vy * dt); } if ((m.piep -= dt) < 0) { m.piep = m.t > LANG - 3 ? .18 : .9; W.fx.flash(m.x, m.y + .3, m.z, 5, 0xff3a20); if (dist2(m.x, m.z, P.x, P.z) < 25) W.audio.tone(1500, .05, .05, 'square', 1500); }
    if (!m.mein) { if (m.t > LANG + 4) L.splice(L.indexOf(m), 1); continue; } if (m.t < REIF) continue;
    const nah = (x, y, z, r = NAH) => Math.abs(y - m.y) < 4 && dist2(x, z, m.x, m.z) < r, los = m.t > LANG || m.zu > 0 && (m.zu -= dt) <= 0
      || W.cars.list.some(c => c !== P.car && !c.gone && !c.sunk && c.hp > 0 && (c.rp || c.cop || c.driver || c.mode === 'rail' || Math.hypot(c.vx || 0, c.vz || 0) > 1.5) && nah(c.x, c.y, c.z, NAH + 1))
      || W.act.npcs.some(n => n.hp > 0 && !n.friend && nah(n.h.x, n.h.y, n.h.z)) || W.act.peds.some(o => o.st !== 'down' && nah(o.h.x, o.h.y, o.h.z, 2.6)) || [...W.act.cops, ...W.act.rest].some(u => u.men.some(n => n.hp > 0 && nah(n.h.x, n.h.y, n.h.z)))
      || W.net.others.some(o => o.live && !o.car && o.x_ !== undefined && o.h?.show && nah(o.h.x, o.h.y, o.h.z));
    if (los) { L.splice(L.indexOf(m), 1); W.net.note(`m:0:${m.id}:${m.x.toFixed(1)}:${m.y.toFixed(1)}:${m.z.toFixed(1)}`); W.explo(m.x, m.y + .2, m.z, 'player', BOMBE); }
  }
}
const BOMBE = { n: 'Bombe', rak: 1, dmg: 130 };
/** Notiz eines Mitspielers */
export function mineNetz(W, a, o) { const [, an, id, x, y, z, art] = a, q = [x, y, z].map(Number); if (!q.every(Number.isFinite) || !id) return; const L = W.minen ||= [], i = L.findIndex(m => m.id === id && !m.mein); if (an === '1') { if (i < 0 && L.length < 40) L.push({ x: q[0], y: q[1], z: q[2], id, art: art === 'o' ? 'o' : 'b', t: 0, vy: 0, piep: 0 }); } else { if (i >= 0) L.splice(i, 1); if (dist2(q[0], q[2], W.player.x, W.player.z) < 250) W.explo(q[0], q[1] + .2, q[2], { net: 1, name: o.name }, BOMBE); } }
export function minenBild(W, put, m, q, v, e) {
  for (const c of W.cars.list) if (c.wu > .02 && !c.gone && dist2(c.x, c.z, W.cam.position.x, W.cam.position.z) < 160) { const u = c.wu * c.wu * (3 - 2 * c.wu); q.setFromEuler(new THREE.Euler(c.pitch || 0, c.yaw, c.roll || 0, 'YXZ')); v.set(0, .26, 0).applyQuaternion(q); m.compose(v.set(c.x + v.x, c.y + v.y, c.z + v.z), q, e.set(.35 + .65 * u, u, .9 + .1 * u)); put('komet_foil', m); } for (const b of W.minen || []) { q.setFromAxisAngle(OBEN, b.x); m.compose(v.set(b.x, b.y + .01, b.z), q, e.setScalar(b.art === 'o' ? Math.min(1, .2 + b.t * 1.6) : 1.3)); put(b.art === 'o' ? 'komet_oel' : 'komet_bombe', m); } }
/** der Drehturm auf dem Dach, aus tools/make_essen.py (komet_turm) */
export function turm(c, put, m, q, v, e) { const k = c.tur; q.setFromEuler(new THREE.Euler(c.pitch || 0, c.yaw, c.roll || 0, 'YXZ')); v.set(0, .98 + .24 * k, -.35).applyQuaternion(q); q.setFromAxisAngle(OBEN, c.ta ?? c.yaw); m.compose(v.set(c.x + v.x, c.y + v.y, c.z + v.z), q, e.set(1, 1, 1)); put('komet_turm', m); }
