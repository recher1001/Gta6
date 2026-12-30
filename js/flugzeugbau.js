// Drachenhangar am Flughafen München: hier baut man sein eigenes Flugzeug. Drei Bauabschnitte, jeder wird bezahlt und dauert eine Weile; zusammen billiger als bei Kaldera Air. Fertig rollt die Maschine auf die Startbahn.
import { JETS } from './jets.js'; import { SPEC, Car } from './vehicles.js'; import { MUC } from './flughafen.js'; import { dist2, clamp } from './util.js';
const H = MUC.hangar, TEIL = [['Rumpf und Flügel', .3], ['Triebwerke', .3], ['Cockpit und Waffen', .2]], DAUER = 75, LACK = { 'Drachenrot': [.42, .02, .015], 'Mattschwarz': [.02, .021, .024], 'Perlweiß': [.82, .82, .8], 'Gold': [.62, .4, .1], 'Meerblau': [.02, .1, .26] };
const euro = v => Math.round(v).toLocaleString('de-DE') + ' €', runden = v => Math.round(v / 500) * 500;
export class Flugzeugbau {
  constructor(W) { this.W = W; this.t = 0; this.c = null; W.shops.push({ x: H.x - 5.5, z: H.z + 8.6, typ: 'festung', fk: 'bau', k: 'F', n: 'Drachenhangar', u: 'Flugzeugbau', c: '#ffcf6b', d: 1 }); }
  /** { k: Flugzeug, i: Abschnitt, t: Restzeit, col } */
  get plan() { const b = this.W.records.flugbau; return b && JETS[b.k] ? b : null; }
  open(seite = 0) {
    const W = this.W, D = W.hud, b = this.plan, zu = ['Ein andermal', '']; if (W.mis.cur || W.act.level) return D.toast('Gerade nicht, du hast zu tun.');
    if (b) {
      const n = SPEC[b.k].n; if (b.t > 0) return D.dialog('Drachenhangar', `${n}: ${TEIL[b.i][0]} werden gerade montiert. Noch etwa ${Math.ceil(b.t)} Sekunden.`, [['Ich komme wieder', '']]);
      if (b.i >= TEIL.length - 1) return D.dialog('Drachenhangar', `Der ${n} ist fertig und gehört dir. Er wartet ab jetzt auch auf den Flugplätzen.`, [['Auf die Startbahn und einsteigen', '', () => this.fertig(b)]]);
      const [t, a] = TEIL[b.i + 1], p = runden(JETS[b.k].p * a); return D.dialog('Drachenhangar', `${n}: ${TEIL[b.i][0]} sitzen. Als Nächstes: ${t}.`, [[`${t} einbauen`, euro(p), () => this.zahle(p, () => { b.i++; b.t = DAUER; })], zu]);
    }
    const L = Object.keys(JETS).filter(k => !W.flug[k] && JETS[k].p > 0).sort((x, y) => JETS[x].p - JETS[y].p), n = 4; if (!L.length) return D.dialog('Drachenhangar', 'Du besitzt schon jedes Flugzeug, das wir bauen können.', [['Stimmt', '']]);
    D.dialog('Drachenhangar', 'Hier baust du dein Flugzeug selbst: drei Abschnitte, zusammen ein Fünftel billiger als beim Händler.', [...L.slice(seite * n, seite * n + n).map(k => [SPEC[k].n, `Anfangen: ${euro(runden(JETS[k].p * TEIL[0][1]))} · gesamt ${euro(TEIL.reduce((s, q) => s + runden(JETS[k].p * q[1]), 0))}`, () => W.later(.05, () => this.farbe(k))]), ...(L.length > n ? [['Weitere', '', () => W.later(.05, () => this.open((seite + 1) * n < L.length ? seite + 1 : 0))]] : []), zu]);
  }
  farbe(k) { const p = runden(JETS[k].p * TEIL[0][1]); this.W.hud.dialog(SPEC[k].n, 'Welche Farbe soll er bekommen?', [...Object.entries(LACK).map(([n, c]) => [n, '', () => this.zahle(p, () => { this.W.records.flugbau = { k, i: 0, t: DAUER, col: c }; })]), ['Zurück', '', () => this.W.later(.05, () => this.open())]]); }
  zahle(p, f) { const W = this.W; if (W.cash < p) return W.hud.toast('Dafür reicht dein Geld nicht.'); W.cash -= p; f(); W.audio.coin(); W.save(0); W.hud.toast('Die Mechaniker legen los. Etwas über eine Minute, dann geht es weiter.', 4); }
  fertig(b) { const W = this.W; W.flug[b.k] = { col: [...b.col] }; delete W.records.flugbau; this.raeum(); W.earn?.(200); W.save(0); W.festung.muc = 1; W.festung.flug(b.k, W.flug[b.k]); }
  raeum() { if (this.c) { this.W.cars.remove(this.c); this.c = null; } }
  update(dt) {
    const b = this.plan; if (!b) return; const W = this.W, P = W.player; if (b.t > 0 && !W.paused) { b.t = Math.max(0, b.t - dt); if (!b.t) { W.audio.good(); W.hud.toast(`Drachenhangar: ${TEIL[b.i][0]} für deinen ${SPEC[b.k].n} sind fertig.`, 4.5); W.save(0); } }
    const d = dist2(P.x, P.z, H.x, H.z); if (d > 260 || W.raum.an) return this.raeum();
    /* Funken an der Baustelle; ab dem zweiten Abschnitt steht die Maschine in der Halle */ if (b.i > 0 && (!this.c || this.c.gone)) { const c = this.c = W.cars.add(new Car(b.k, H.x + 1.5, H.z, -Math.PI / 2, [...b.col])); c.free = c.keep = c.locked = c.god = 1; c.klau = 0; } if (b.t > 0 && d < 90 && (this.t -= dt) < 0) { this.t = .12 + Math.random() * .7; const x = H.x + (Math.random() - .5) * 11, z = H.z + (Math.random() - .5) * 9; W.fx.sparks(x, 5 + Math.random() * 2.6, z, 9); W.fx.flash(x, 6.5, z, 18, 0xbfd8ff); W.audio.noise(.09, 3400, 'highpass', clamp(.16 - d / 600), 2); }
  }
}
