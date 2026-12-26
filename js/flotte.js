// Flottenschlacht: Welle um Welle Piratenschiffe gegen die eigene Flotte um den Flugzeugtraeger „Leviathan“. Laeuft auf dem Geruest vom Geleitschutz (js/geleit.js), endlos, der Rekord zaehlt
import { A } from './assets.js';
import { Car } from './vehicles.js';
import { SEE } from './frachter.js';
import { clamp, damp, dist2, wrap } from './util.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + ' €';
export const ORT = { x: -462, z: 546.5 }, MITTE = [-250, 1090];
export const SCHLACHT = { flotte: 1, n: 'Verteidige die Leviathan', ich: 'kreuzer', f: 'traeger', hilf: 2, gross: 1, w: [], e: 0 };
const PREIS = [['kreuzer', 5, 4, 2], ['uboot', 3.5, 3, 2], ['patrouille', 2.4, 2, 4], ['schnellboot', 1.4, 1, 5], ['renner', 1, 1, 4]];
export const lohn = n => 1500 + n * 500 + (n % 5 ? 0 : 10000);
/** Zusammenstellung der n-ten Welle: jede fuenfte bringt den schwarzen Traeger mit */
export function welle(n) {
  let b = 2 + n * 1.45; const L = [], z = {}, boss = n % 5 === 0; if (boss) { L.push('traeger'); b *= .6; } if (n === 3) { L.push('uboot'); b -= 3.5; } if (n === 4) { L.push('kreuzer'); b -= 5; }
  for (let v = 0; v < 60 && b >= 1 && L.length < 9; v++) { const [k, p, ab, max] = PREIS[R() * PREIS.length | 0]; if (n < ab || p > b || (z[k] || 0) >= max || p > 3 && n < 6) continue; z[k] = (z[k] || 0) + 1; b -= p; L.push(k); } return L.length ? L : ['schnellboot', 'renner'];
}
/** je Bild: Pause, naechste Welle, Lohn, Reparatur, Anzeige. G = W.geleit */
export function schlacht(G, d, dt) {
  const W = G.W, { f, m } = d; if (d.P.length) d.leer = 0; else if (d.nr && !d.leer) { // Welle geschafft
    d.leer = 1; d.pause = 9; const n = lohn(d.nr); W.cash += n; d.verdient = (d.verdient || 0) + n; W.records.flotte = Math.max(W.records.flotte | 0, d.nr); W.earn?.(60 + d.nr * 15); W.audio.coin(); W.audio.good(); W.hud.banner(`Welle ${d.nr} geschafft`, `${euro(n)} · Reparatur läuft`); W.save();
  }
  if (!d.P.length) { d.pause = (d.pause ?? 7) - dt; for (const c of [f, m, ...d.H.map(q => q.c)]) if (c.hp > 0) c.hp = Math.min(100, c.hp + dt * (c === f ? 2 : 4)); if (d.pause <= 0) { d.nr = (d.nr || 0) + 1; d.hart = .5 + Math.min(d.nr, 20) * .045; const L = welle(d.nr); G.welle(L); if (!d.P.length) { d.nr--; d.pause = 2; d.leer = 1; } else W.hud.banner(`Welle ${d.nr}`, L.includes('traeger') ? 'Der schwarze Flugzeugträger kommt!' : `${d.P.length} Schiffe im Anmarsch`); } }
  for (const u of [...(d.W || [])]) { u.weg = (u.weg || 0) + dt; if (u.weg > (A.meta[u.k].L > 20 ? 45 : 14) && dist2(u.c.x, u.c.z, W.player.x, W.player.z) > 40) { G.ohne(u); if (!u.c.gone) { if (u.c.g.deck) W.marina.schiffe.weg(u.c); else W.cars.remove(u.c); } d.W.splice(d.W.indexOf(u), 1); } }
  if ((G.hz = (G.hz || 0) - dt) <= 0) { G.hz = .2; const r = W.records.flotte | 0; W.hud.goal('Verteidige den <b>Flugzeugträger</b>', `Träger ${Math.ceil(f.hp)} % · ${d.P.length ? `Welle ${d.nr} · noch ${d.P.length}` : `Welle ${(d.nr || 0) + 1} in ${Math.max(1, Math.ceil(d.pause))} s`}${r ? ` · Rekord ${r}` : ''}`); }
}
const JAGD = { n: 'Jagdrakete', dmg: 120, v: 150, rak: 1, no: 1 };
/** Kampfjet vom Deck eines Traegers. feind: gehoert den Piraten und laesst sich abschiessen */
function start(G, d, t, feind) { const W = G.W, [x, z] = SEE.welt(t, 0, -10), c = W.cars.add(new Car('jet', x, z, t.yaw, feind ? [.03, .008, .008] : [.2, .24, .28], t.y + t.g.deck[0][1] + 1.6)); c.mode = 'net'; c.fly = true; c.keep = c.lights = c.nachbrenner = c.geleit = 1; c.klau = 0; c.thr = 1; if (feind) c.target = c.flotte = 1; (d.J ||= []).push({ c, feind, k: 'jet', t: 0, v: 22, w: 0, yr: 0, pi: 0, schuss: feind ? 0 : 2, cd: 0, bu: 0, rk: 0 }); if (dist2(x, z, W.player.x, W.player.z) < 400) W.audio.rakete(x, z); }
export function jetsWeg(G, d) { for (const j of d.J || []) if (!j.c.gone) G.W.cars.remove(j.c); d.J = []; }
/** Jets fliegen Angriffe: die eigenen mit je zwei Raketen auf Schiffe, die der Piraten mit Bordkanone auf Traeger und Spieler */
export function jets(G, d, dt) {
  const W = G.W; if (d.P.length && !d.fertig) { if (d.jw !== d.nr) { d.jw = d.nr; d.js = d.nr < 2 ? 0 : d.nr < 6 ? 1 : 2; d.jt = 5; d.ft = 9; d.fj = d.P.some(u => u.k === 'traeger') ? 2 + (d.nr > 9 ? 1 : 0) : 0; } if (d.js > 0 && d.f.hp > 0 && (d.jt -= dt) <= 0) { d.js--; d.jt = 4; start(G, d, d.f, 0); if (!d.gj) { d.gj = 1; W.hud.toast('Die Leviathan schickt dir einen Kampfjet zur Hilfe!', 3.5); } } const b = d.P.find(u => u.k === 'traeger')?.c; if (d.fj > 0 && b && (d.ft -= dt) <= 0) { d.fj--; d.ft = 3.5; start(G, d, b, 1); if (!d.gf) { d.gf = 1; W.hud.toast(`Feindliche Jets! Schau hin und ${W.touch() ? 'tipp auf „Rakete“' : 'drück X'}.`, 4); W.audio.alert(); } } }
  for (const j of [...(d.J || [])]) {
    const c = j.c, fort = () => { d.J.splice(d.J.indexOf(j), 1); if (!c.gone) W.cars.remove(c); }; if (c.gone) { fort(); continue; } j.t += dt;
    if (c.hp <= 0) { if (!j.tot) { j.tot = 1; c.nachbrenner = 0; if (j.feind) { d.geld += 2000; W.hud.toast('Jet abgeschossen! +2.000 €', 2); W.audio.coin(); } } c.roll += dt * 3.2; j.pi = damp(j.pi, .7, 1.2, dt); if (R() < dt * 26) W.fx.smoke(c.x, c.y + 1.5, c.z, 2.2, .1); if (c.y < .5) { W.boom(c); W.fx.saeule(c.x, c.z); fort(); continue; } }
    else if (j.t < 2.2) { j.v += dt * 26; if (j.t > 1.5) j.pi = damp(j.pi, -.35, 3, dt); } // Startlauf ueber das Deck
    else {
      const z = j.feind ? (j.t % 24 < 12 ? d.f : d.m) : d.P.map(u => u.c).filter(q => q.hp > 0 && !(q.tief > 1.5)).sort((a, b) => dist2(a.x, a.z, c.x, c.z) - dist2(b.x, b.z, c.x, c.z))[0], heim = d.fertig || (j.feind ? j.t > 55 || !d.P.length : j.schuss < 1 || !z && j.t > 6), e = z ? dist2(z.x, z.z, c.x, c.z) : 0; if (heim && dist2(c.x, c.z, W.player.x, W.player.z) > 620) { fort(); continue; } j.v = damp(j.v, 78, .8, dt);
      let wa = heim ? Math.atan2(c.x - d.f.x, c.z - d.f.z) : z ? Math.atan2(z.x + (z.vx || 0) * e / 80 - c.x, z.z + (z.vz || 0) * e / 80 - c.z) : c.yaw + .5, ty = heim ? 90 : 30; if (!heim && j.w > 0) { j.w -= dt; wa = j.wa; ty = 58; } else if (!heim && z && e < 70) { j.w = 2.6 + R(); j.wa = wrap(c.yaw + (R() < .5 ? -.5 : .5)); }
      const q = wrap(wa - c.yaw); j.yr = damp(j.yr, clamp(q * 1.6, -.95, .95), 3, dt); c.yaw = wrap(c.yaw + j.yr * dt); c.roll = damp(c.roll, -j.yr * 1.35, 4, dt); j.pi = damp(j.pi, -clamp((ty - c.y) / 70, -.4, .5), 2.4, dt); j.rk -= dt;
      if (z && !heim && j.w <= 0 && Math.abs(q) < .25) { if (j.feind) G.feuer(j, z, dt, .3 * d.hart); else if (j.rk <= 0 && e < 230 && e > 90) { j.rk = 3; j.schuss--; const l = Math.hypot(z.x - c.x, z.y + 2 - c.y, z.z - c.z); W.act.shots.push({ x: c.x, y: c.y - 1, z: c.z, vx: (z.x - c.x) / l * JAGD.v, vy: (z.y + 2 - c.y) / l * JAGD.v, vz: (z.z - c.z) / l * JAGD.v, t: 5, k: 'geschoss', yaw: c.yaw, dr: 0, from: { car: c, t: {} }, w: JAGD, ziel: z }); W.audio.rakete(c.x, c.z); W.later(l / JAGD.v + .1, () => { if (z.hp > 0 && !z.gone) W.seeschlacht.schaden(z, 130 * Math.max(1, (z.s.pz || 1) * .45)); }); } }
    }
    c.pitch = j.pi; const cp = Math.cos(c.pitch); c.vx = Math.sin(c.yaw) * cp * j.v; c.vz = Math.cos(c.yaw) * cp * j.v; c.vy = -Math.sin(c.pitch) * j.v; c.fv = j.v; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.hp > 0 && j.t > 2.2) c.y = Math.max(c.y, 14);
  }
}
export function schluss(G, d, t) { const n = (d.nr || 0) - (d.P.length ? 1 : 0); G.W.hud.banner(n > 0 ? `${n} ${n > 1 ? 'Wellen' : 'Welle'} geschafft` : 'Schlacht verloren', `${t}${d.verdient || d.geld ? ` ${euro((d.verdient || 0) + d.geld)} verdient` : ''}`); }
