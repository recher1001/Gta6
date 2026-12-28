// Jobs Kapitaen und Pilot fuer js/jobs.js: Fahrgaeste zwischen den Haefen und den drei Flugplaetzen befoerdern. Wer aufsteigt, bekommt groessere Schiffe.
import * as M from './world_map.js';
import { Human, randomLook } from './humans.js';
import { fest } from './vehicles.js';
import { PLATZ } from './rundfahrt.js';
import { dist2, clamp } from './util.js';
const R = Math.random, pick = a => a[R() * a.length | 0], TYP = ['m1', 'm2', 'm3', 'm4', 'f1', 'f2', 'f3'], P2 = M.PISTE2, P3 = M.PISTE3, P4 = M.PISTE4, S = M.STRIP;
export const LINIENJOBS = {
  kapitaen: { n: 'Kapitän', t: 'Gäste zwischen den Häfen fahren, mit jedem Aufstieg größere Schiffe', col: [.8, .8, .76], je: 260, ca: 420, runde: 3, extra: 600, linie: 1, was: ['Fahrt', 'Fahrten'] },
  pilot: { n: 'Pilot', t: 'Mit dem Reisejet Gäste zwischen den Flugplätzen fliegen, sanft landen', col: [.93, .9, .82], je: 380, ca: 600, runde: 3, extra: 900, linie: 1, was: ['Flug', 'Flüge'] }
};
/** Haefen: Haltepunkt im tiefen Wasser und Richtung beim Ablegen */
const HAEFEN = [{ n: 'Port Safran', x: -190, z: 500, yaw: 0 }, { n: 'Isla Fortaleza', x: 1200, z: -885, yaw: 0 }, { n: 'Isla Dorada', x: 886, z: 704, yaw: -Math.PI / 2 }, { n: 'Marina Brisa', x: -885, z: -26, yaw: Math.PI / 2, um: 1.8 /* nur aussen herum erreichbar */ }];
/** Flugplaetze: Startpunkt mit Richtung, dazu die Bahn als Rechteck */
const PLAETZE = [{ n: 'Isla Sombra', x: -1232, z: S.z, yaw: Math.PI / 2, y: S.y, b: [S.x0, S.z - S.hw, S.x1, S.z + S.hw] }, { n: 'Isla Fortaleza', x: P2.x, z: P2.z1 - 14, yaw: Math.PI, y: P2.y, b: [P2.x - P2.hw, P2.z0, P2.x + P2.hw, P2.z1] }, { n: 'Isla Dorada', x: P3.x, z: P3.z1 - 12, yaw: Math.PI, y: P3.y, b: [P3.x - P3.hw, P3.z0, P3.x + P3.hw, P3.z1] }, { n: 'Flughafen München', x: P4.x, z: P4.z1 - 14, yaw: Math.PI, y: P4.y, b: [P4.x - P4.hw, P4.z0, P4.x + P4.hw, P4.z1] }];
const mitte = o => o.b ? [(o.b[0] + o.b[2]) / 2, (o.b[1] + o.b[3]) / 2] : [o.x, o.z], SCHIFF = [['ausflug', 1], ['jacht', 1.25], ['jacht', 1.25], ['mega', 1.6], ['mega', 1.6], ['mega', 1.6]];
export class Linien {
  constructor(J) { this.J = J; this.W = J.W; }
  orte(a) { return a === 'pilot' ? PLAETZE : HAEFEN; }
  kind(a) { return a === 'pilot' ? 'kormoran' : SCHIFF[this.J.rang(a)][0]; }
  naechster(a, x, z) { return [...this.orte(a)].sort((p, q) => dist2(p.x, p.z, x, z) - dist2(q.x, q.z, x, z))[0]; }
  /** wo es losgeht: am naechsten Hafen oder Flugplatz */
  start(a) { const W = this.W, P = W.player, o = this.naechster(a, P.x, P.z); this.frei(o); return { x: o.x, z: o.z, yaw: o.yaw }; }
  /** Startbahn raeumen: herrenlose Maschinen und Wagen im Weg verschwinden */
  frei(o) { const W = this.W; for (const q of [...W.cars.list]) if (q !== W.player.car && !q.rp && !q.net && !q.boat && o.b && q.x > o.b[0] && q.x < o.b[2] && q.z > o.b[1] && q.z < o.b[3]) W.cars.remove(q); if (!o.b) for (const q of [...W.cars.list]) if (q !== W.player.car && q.boat && !q.rp && !q.net && !q.g.deck && dist2(q.x, q.z, o.x, o.z) < 14) W.cars.remove(q); }
  weg(d) { d.c.landen = 0; for (const h of d.G || []) this.W.humans.remove(h); d.G = null; }
  weiter(d) {
    const W = this.W, c = d.c, a = d.art, hier = d.o = d.z || this.naechster(a, c.x, c.z); this.weg(d); d.z = pick(this.orte(a).filter(o => o !== hier)); d.q = dist2(...mitte(d.z), c.x, c.z) * (hier.um || d.z.um || 1); d.ganz = 1; d.l = 0; d.flog = 0; c.hp = 100; d.T = d.t = a === 'pilot' ? 55 + d.q * .022 : 40 + d.q * .062;
    d.n = a === 'pilot' ? 5 + (R() * 4 | 0) : c.kind === 'ausflug' ? 6 + (R() * 3 | 0) : c.kind === 'jacht' ? 8 + (R() * 5 | 0) : 16 + (R() * 12 | 0); if (c.kind === 'ausflug') d.G = PLATZ.slice(0, d.n).map(() => W.humans.add(new Human(pick(TYP), c.x, c.y, c.z, c.yaw, randomLook(R))));
    W.audio.door(); W.hud.toast(a === 'pilot' ? `${d.n} Gäste sind eingestiegen. Flieg sie nach ${d.z.n}!` : `${d.n} Gäste an Bord. Kurs auf ${d.z.n}!`, 5);
  }
  /** harte Stoesse verderben die Stimmung */
  stoss(d, c, v) { if (c !== d.c || v < 3 || !d.z || this.W.time < (d.sp || 0)) return; d.sp = this.W.time + 1.5; d.ganz = Math.max(.3, d.ganz - clamp(v / 30, .12, .4)); this.W.hud.toast(pick(d.art === 'pilot' ? ['„Hilfe, was war das?“', '„Ich fliege nie wieder!“'] : ['„Hilfe, mein Eis!“', '„Haben Sie überhaupt einen Bootsführerschein?“', '„Ich will sofort an Land!“']), 3); }
  laune(d) { return d.ganz > .8 ? 'Stimmung bestens' : d.ganz > .5 ? 'Stimmung geht so' : 'Stimmung mies'; }
  update(d, dt, drin, rest, geld) {
    const W = this.W, P = W.player, c = d.c, J = this.J, z = d.z; if (!z || d.warte) return; const [X, Z] = mitte(z), e = dist2(c.x, c.z, X, Z), weit = e > 950 ? `${(e / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(e / 10) * 10} m`; (d.G || []).forEach((h, i) => { h.anim = 'sit'; h.speed = h.sv = 0; fest(c, h, ...PLATZ[i]); });
    const f = d.art === 'pilot' ? 1 : SCHIFF.find(s => s[0] === c.kind)?.[1] || 1, lohn = (d.J.je + d.q * (d.art === 'pilot' ? .08 : .1) + 90 * rest) * f * d.ganz, x = J.lohn(lohn); W.hud.timer(Math.max(0, d.t)); W.hud.markers = [{ x: X, z: Z, ring: d.art === 'pilot' ? 9 : 8 }];
    if (!drin) return W.hud.goal(`Zurück ${d.art === 'pilot' ? 'ins Flugzeug' : 'aufs Schiff'}`, 'Deine Gäste warten'); let da = false;
    if (d.art === 'pilot') {
      const b = z.b, r = 9, bahn = c.x > b[0] - r && c.x < b[2] + r && c.z > b[1] - r && c.z < b[3] + r, luft = c.fly && c.y - z.y > 1.2;
      /* Aufsetzen: je sanfter, desto besser die Stimmung */ if (c.fly) { d.flog = Math.max(d.flog, c.y - Math.max(0, M.groundH(c.x, c.z, c.y))); d.vy = c.vy; } else if (d.flog > 6) { d.flog = 0; const v = Math.abs(d.vy || 0); if (bahn) { d.ganz = Math.max(.3, d.ganz - clamp((v - 3) / 14, 0, .45)); W.hud.toast(v < 3 ? '„Butterweich gelandet!“ Die Gäste klatschen.' : v < 6 ? '„Gute Landung!“' : '„Uff, das war hart!“', 3); } }
      c.landen = bahn ? 1 : 0; da = bahn && !c.fly && c.v < 4; const auf = !c.fly && dist2(c.x, c.z, d.o.x, d.o.z) < 330 && !bahn;
      W.hud.goal(auf ? c.v > 38 ? '<b>Jetzt hochziehen!</b>' : `Gib Gas und heb ab nach <b>${z.n}</b>` : bahn && !c.fly ? 'Bremsen und <b>anhalten</b>' : bahn ? '<b>Jetzt bremsen</b>, dann setzt er sanft auf' : e < 700 && luft ? `<b>${z.n}</b> voraus: tief und langsam über die Bahn fliegen` : `Flieg nach <b>${z.n}</b>`, `${weit}${luft ? ` · Höhe ${Math.round(c.y - z.y)} m` : ''} · ${this.laune(d)} · ${x} €`);
    } else { const nah = e < 16 + c.L; da = nah && c.v < 2.5; W.hud.goal(nah ? 'Fahr langsamer und <b>halt an</b>' : e < 160 ? `<b>${z.n}</b> voraus: Fahrt wegnehmen` : `Kurs auf <b>${z.n}</b>`, `${weit} · ${this.laune(d)} · ${x} € · ${geld}`); }
    d.l = da ? d.l + dt : 0; if (d.l < .8) return; d.l = 0; this.weg(d); J.zahle(lohn, d.ganz > .8 ? pick(['„Wunderbar, gern wieder!“', '„So reist man gern!“']) : d.ganz > .5 ? '„Na ja, angekommen sind wir.“' : '„Nie wieder!“'); if (J.d !== d) return;
    if (d.art !== 'pilot') return J.weiter();
    /* Flugzeug wenden: kurz abblenden, dann steht es wieder am Anfang der Bahn */ d.warte = 1; W.control = false; W.later(1.4, () => W.hud.fade(1, .4)); W.later(2, () => { W.control = true; W.hud.fade(0, .6); if (J.d !== d || P.car !== c || c.hp <= 0) { d.warte = 0; return; } this.frei(z); c.x = z.x; c.z = z.z; c.y = z.y; c.yaw = z.yaw; c.vx = c.vy = c.vz = c.fv = c.pitch = c.roll = c.fp = c.lastP = c.yr = c.thr = 0; c.fly = false; c.settle(); P.x = c.x; P.y = c.y; P.z = c.z; W.cam3.snap(); W.cam3.yaw = c.yaw; d.warte = 0; J.weiter(); });
  }
}
