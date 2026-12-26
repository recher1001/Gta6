// Essen und Trinken zum Mitnehmen: liegt im Rucksack und kommt als eigener Platz in der Waffenauswahl in die Hand. Gegessen wird immer das teuerste zuerst.
// [Name, Preis, Leben, Modell, Getraenk]  Reihenfolge nie aendern, nur anhaengen: die Nummern stehen in Spielstaenden
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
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
  W.later(.8, () => { if (W.player.dead || W.player.west > 0) return; if (W.cash - WESTEN[a].p < (r.westRest | 0) || !westeKaufen(W, a)) return W.hud.toast('Weste kaputt. Zum Nachkaufen reicht dein Geld nicht.'); W.audio.coin(); W.hud.toast(`${WESTEN[a].n} nachgekauft, ${WESTEN[a].p.toLocaleString('de-DE')} €.`); });
}
/** Bordkanone im Komet: ein kleiner Drehturm faehrt aus dem Dach und schiesst in jede Richtung. Der Tauschen-Knopf wechselt die Richtung */
const RICHT = [['Automatik', 'auto'], ['Blickrichtung'], ['Vorne', 0], ['Hinten', Math.PI], ['Links', Math.PI / 2], ['Rechts', -Math.PI / 2], ['Rundum']], KAN = { n: 'Bordkanone', v: 240, dmg: 22, auto: 1, no: 1, sh: .05 };
export const richtung = P => RICHT[P.kr || 0][0];
export function kometRichtung(W) { const P = W.player; P.kr = ((P.kr || 0) + 1) % RICHT.length; W.audio.click(); W.hud.toast(`Bordkanone: ${richtung(P)}`, 1.6); }
/** Automatik: sucht rundum das naechste Ziel, Gegner zuerst, Mitspieler nur, wenn sonst niemand da ist */
function autoZiel(P, c, W, dt) {
  const z = c.az, gut = q => q && !q.gone && !q.sunk && (q.hp === undefined || q.hp > 0); if (z && (c.an_ = (c.an_ || 0) - dt) > 0 && gut(z.r)) return z; c.an_ = .3; let b = null, bs = 1e9;
  const T = (h, r, y, plus, weit) => { const d = Math.hypot(h.x - c.x, h.z - c.z), s = d + plus - (z?.r === r ? 12 : 0); if (d < weit && d > 1 && s < bs && W.act.los(P, h)) { bs = s; b = { h, r, y }; } };
  for (const n of W.act.npcs) if (n.hp > 0 && (n.ai || n.cop) && !n.friend) T(n.h, n, 1.15, 0, 80); for (const q of W.cars.list) if (q !== c && gut(q) && !q.rp) { if (q.fly && (q.cop || q.driver || q.target)) T(q, q, (q.H || 2) * .5, 0, 150); else if (q.target || q.cop) T(q, q, .7, 8, 90); }
  for (const u of W.act.helis?.L || []) { const q = u.c || u; if (q.x !== undefined && gut(q)) T(q, q, (q.H || 2) * .5, 0, 150); } for (const o of W.net?.others || []) if (o.live && o.x_ !== undefined) { const q = o.car || o.h; if (q) T(q, q, o.car ? .7 : 1.15, 400, 80); }
  return c.az = b;
}
export function kometFeuer(P, c, W, dt, feuer) {
  P.kk = (P.kk || 0) - dt; c.tur = Math.max(0, Math.min(1, (c.tur || 0) + (feuer || (c.tz = (c.tz || 0) - dt) > 0 ? dt * 5 : -dt * 2.5))); if (feuer) c.tz = 1.6; if (!feuer || c.hp <= 0 || c.sunk || c.tur < .8) return;
  const r = RICHT[P.kr || 0], ring = P.kr === 6, y0 = c.y + .95, schuss = (a, dy) => {
    const s = Math.sin(a), k = Math.cos(a), x = c.x + s * .8, z = c.z + k * .8, q = () => (Math.random() - .5) * .016, v = KAN.v; W.act.shots.push({ x, y: y0 + .25, z, vx: (s + q()) * v + c.vx, vy: (dy + q() * .6) * v, vz: (k + q()) * v + c.vz, t: .8, from: 'player', w: KAN, age: 0 });
    W.fx.flash(x, y0 + .25, z, 26, 0xffc27a); W.fx.emit(x + s * .3, y0 + .25, z + k * .3, 0, 0, 0, .05, .2, 1, 8, 4.6, 1.8, 0); W.net.shoot([c.x, c.y - .3, c.z, c.x + s * 40, y0 + dy * 40, c.z + k * 40, 6]);
  }, hang = a => { const x = c.x + Math.sin(a) * 26, z = c.z + Math.cos(a) * 26; return Math.max(-.25, Math.min(.35, (M.groundH(x, z, c.y + 2) + 1 - y0 - .25) / 26)); };
  let a, dy; if (r[1] >= -9) { a = c.yaw + r[1]; dy = hang(a); } else { let t = null; if (r[1]) { const q = autoZiel(P, c, W, dt); if (q) { const h = q.h, w = Math.hypot(h.x - c.x, h.z - c.z) / KAN.v; t = { x: h.x + ((h.vx || 0) - c.vx) * w, y: h.y + q.y + (h.fly ? (h.vy || 0) * w : 0), z: h.z + ((h.vz || 0) - c.vz) * w, r: q.r }; } } t ||= P.target(KAN.v); const f = W.camDir; P.tgt = t; if (t) { const x = t.x - c.x, z = t.z - c.z; a = Math.atan2(x, z); dy = (t.y - y0 - .25) / Math.max(3, Math.hypot(x, z)); } else { a = Math.atan2(f.x, f.z); dy = Math.max(hang(a), Math.min(1.5, f.y / Math.max(.3, Math.hypot(f.x, f.z)))); } }
  c.ta = ring ? (c.ta || 0) + dt * 14 : a; if (P.kk > 0) return; P.kk = ring ? .3 : .085; if (ring) for (let i = 0; i < 8; i++) { const b = c.yaw + i * Math.PI / 4; schuss(b, hang(b)); } else schuss(a, dy);
  W.audio.gun(c.x, c.z, KAN); W.shake(.04); if (M.inCity(c.x, c.z) && !W.noShotCrime) W.act.crime(1, 3);
}
/** Komet: springt aus dem Stand oder in voller Fahrt, in der Luft geht noch ein zweiter Sprung */
export function kometSprung(c, W, dt, drueckt) {
  c.hz = Math.max(0, (c.hz || 0) - dt); const boden = !c.air; if (boden && !c.hz) c.hn_ = 0; if (!boden) { const k = Math.exp(-3 * dt); c.vp *= k; c.vq *= k; }
  if (!drueckt || c.hz || c.hp <= 0 || c.sunk || c.ov || !boden && c.hn_ !== 1) return; c.hn_ = boden ? 1 : 2; c.hz = .3; c.ruhe = 0; c.vy = Math.max(0, c.vy) + (boden ? 11 : 9); const s = Math.sin(c.yaw), k = Math.cos(c.yaw), v = c.speed > 2 ? 3 : 0; c.vx += s * v; c.vz += k * v;
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; W.fx.emit(c.x + Math.sin(a) * 1.2, c.y + .15, c.z + Math.cos(a) * 1.2, Math.sin(a) * 3.5, .5, Math.cos(a) * 3.5, .5, .2, 1.3, .8, .75, .68, .25); } W.audio.noise(.3, 900, 'lowpass', .8, .6); W.audio.tone(170, .28, .16, 'sine', 420); W.shake(.12);
}
/** der Drehturm auf dem Dach, aus tools/make_essen.py (komet_turm) */
export function turm(c, put, m, q, v, e) { const k = c.tur; q.setFromEuler(new THREE.Euler(c.pitch || 0, c.yaw, c.roll || 0, 'YXZ')); v.set(0, .98 + .24 * k, -.35).applyQuaternion(q); q.setFromAxisAngle(OBEN, c.ta ?? c.yaw); m.compose(v.set(c.x + v.x, c.y + v.y, c.z + v.z), q, e.set(1, 1, 1)); put('komet_turm', m); }
