// Fernwaffen der Privatarmee: Artillerie und Raketen, die jeden Punkt der Karte treffen. Das Ziel waehlt man auf der grossen Karte.
// Gespeichert wird nur records.fern = { a, r }: Batterien und Raketen im Lager. Mitspieler bekommen fw:<a|r>:<x>:<z>:<x Start>:<z Start>:<Batterien>:<Kennzahl>; den Schaden an sich selbst rechnet jedes Spiel fuer sich.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { clamp, dist2 } from './util.js';
const R = Math.random, euro = n => Math.round(n).toLocaleString('de-DE') + ' €', MAXA = 3, MAXR = 10;
export const PREIS = { a: 12000000, r: 1500000, salve: 40000 };
export class Fernwaffen {
  constructor(W) { this.W = W; this.L = []; this.wahl = null; this.ziel = null; this.za = this.zr = 0; this.nr = 0; this.M = []; this.kam = null; }
  get d() { const q = this.W.records; if (!q.fern || typeof q.fern !== 'object' || Array.isArray(q.fern)) q.fern = {}; const n = (v, m) => Math.max(0, Math.min(m, Math.floor(+v) || 0)); q.fern.a = n(q.fern.a, MAXA); q.fern.r = n(q.fern.r, MAXR); return q.fern; }
  /** warum geht es gerade nicht? */
  nein(k) { const W = this.W, P = W.player, w = k === 'a' ? this.za : this.zr; return W.mis.cur || W.job || W.wett?.an || W.fangen?.an ? 'Gerade nicht, beende erst deinen Auftrag.' : P.dead || W.resp ? 'Gerade geht das nicht.' : w > W.time ? `Wird geladen, noch ${Math.ceil(w - W.time)} s.` : k === 'a' ? !this.d.a ? 'Du hast noch keine Artillerie.' : W.cash < PREIS.salve * this.d.a ? 'Dafür reicht dein Geld nicht.' : '' : !this.d.r ? 'Du hast keine Raketen mehr.' : ''; }
  // ---- Zielen auf der Karte
  auf(k, S) { const n = this.nein(k); if (n) return this.W.hud.toast(n, 3); S.karte(); this.wahl = k; this.ziel = null; S.kopf({ a: 'ziel', c: '#e0342a' }, k === 'a' ? 'Artillerie: Ziel wählen' : 'Rakete: Ziel wählen', 'Tipp die Stelle an, die getroffen werden soll. Du kannst die Karte schieben und vergrößern.'); }
  tipp(x, z, S) {
    const W = this.W, k = this.wahl; { let b = 40; for (const o of W.net.others) if (o.x_ !== undefined && !W.bomber.heimlich(o)) { const d = dist2(o.x_, o.z_, x, z); if (d < b) { b = d; [x, z] = [o.x_, o.z_]; } } } this.ziel = { x, z }; W.audio.click(); const P = W.player, m = Math.round(dist2(P.x, P.z, x, z) / 10) * 10; S.kopf({ a: 'ziel', c: '#e0342a' }, k === 'a' ? 'Artillerie' : 'Rakete', `Ziel ist ${m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`} entfernt · ${k === 'a' ? `Salve für ${euro(PREIS.salve * this.d.a)}` : `noch ${this.d.r} im Lager`}`);
    const n = document.querySelector('#kheim'); n.classList.remove('hide'); n.textContent = 'Feuer!'; n.onclick = () => { const q = this.nein(k); if (q) return void (document.querySelector('#kkopf p').textContent = q); W.pause(false); this.feuer(k, x, z); }; S.draw();
  }
  /** Fadenkreuz auf der Karte */
  male(x, q, k, D) { const o = this.ziel; if (!this.wahl || !o) return; const [u, v] = q(o.x, o.z), r = Math.max(9 * D, (this.wahl === 'a' ? 20 : 24) * k); x.beginPath(); x.arc(u, v, r, 0, 7); x.fillStyle = '#e0342a44'; x.fill(); x.lineWidth = 2.5 * D; x.strokeStyle = '#e0342a'; x.stroke(); x.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(u + a * r * .5, v + b * r * .5); x.lineTo(u + a * r * 1.5, v + b * r * 1.5); } x.stroke(); }
  // ---- Abschuss
  feuer(k, x, z) {
    const W = this.W, P = W.player, d = this.d, a = P.yaw + Math.PI + .5, s = { x: P.x + Math.sin(a) * 45, z: P.z + Math.cos(a) * 45 }, kz = `${++this.nr}${R().toString(36).slice(2, 5)}`; if (k === 'a') { W.cash -= PREIS.salve * d.a; this.za = W.time + 40; } else { d.r--; this.zr = W.time + 6; } W.save(0); W.audio.radio();
    W.net.note(`fw:${k}:${Math.round(x)}:${Math.round(z)}:${Math.round(s.x)}:${Math.round(s.z)}:${d.a}:${kz}`); W.net.send(true); this.start(k, x, z, s.x, s.z, d.a, 1); W.hud.toast(k === 'a' ? 'Feuerbefehl! Deine Artillerie schießt.' : 'Rakete gestartet!', 3);
    if (dist2(P.x, P.z, x, z) > 150 && !W.act.level && !P.car && !W.raum.an) this.kam = { x, z, t: 0 };
  }
  netz(o, a) {
    const W = this.W, k = a[1], x = clamp(+a[2] || 0, -1620, 1620), z = clamp(+a[3] || 0, -1620, 1620); if (k !== 'a' && k !== 'r' || W.title || W.mis.cur || this.L.length > 11) return; const l = this.start(k, x, z, clamp(+a[4] || 0, -1700, 1700), clamp(+a[5] || 0, -1700, 1700), clamp(a[6] | 0, 1, MAXA), 0, o.name), P = W.player;
    if (dist2(P.x, P.z, x, z) < 110 && !P.dead) { W.audio.alert(); W.hud.toast(k === 'a' ? `Artilleriefeuer von ${o.name}! Lauf weg!` : `Raketenalarm! ${o.name} hat auf dich gefeuert. Einschlag in ${Math.ceil(l)} Sekunden, lauf!`, 5); }
  }
  /** gibt die Sekunden bis zum ersten Einschlag zurueck */
  start(k, x, z, sx, sz, n, ich, wer) {
    const W = this.W, d = dist2(x, z, sx, sz); if (k === 'a') { const T = 3.5 + Math.min(3, d / 700), kl = W.q.small; let tat = 0; if (dist2(sx, sz, W.player.x, W.player.z) < 250) for (let i = 0; i < 4; i++) W.later(.2 + i * .35, () => W.audio.boom(sx, sz)); W.later(T, () => W.beschuss.salve((kl ? 5 : 8) + (n - 1) * (kl ? 2 : 4), () => { if (ich && !tat) { tat = 1; this.tat(x, z); } const a = R() * 6.28, r = Math.sqrt(R()) * 20; return [x + Math.sin(a) * r, z + Math.cos(a) * r]; }, [sx, sz], { eigen: ich, fern: 1, wer: wer && `Die Artillerie von ${wer} hat dich getroffen.` })); return T + 2; }
    const T = clamp(3.5 + d / 190, 4, 15); this.L.push({ x, z, y: this.oben(x, z), sx, sz, sy: Math.max(0, M.groundH(sx, sz, 60)), h: clamp(90 + d * .3, 110, 620), t: 0, T, ich, wer }); W.audio.rakete(sx, sz); for (let i = 0; i < 14; i++) { const a = R() * 6.28; W.fx.smoke(sx + Math.sin(a) * 2, 1 + Math.max(0, M.groundH(sx, sz, 60)), sz + Math.cos(a) * 2, 3, .5); } return T;
  }
  /** wer in die Stadt oder auf Leute schiesst, wird gesucht */
  tat(x, z) { const W = this.W; if (W.noShotCrime || W.act.hetze) return; if (M.inCity(x, z) || W.act.peds.some(o => dist2(o.h.x, o.h.z, x, z) < 24) || W.act.npcs.some(n => n.hp > 0 && !n.friend && dist2(n.h.x, n.h.z, x, z) < 24)) W.act.crime(2, 5); }
  bild(i) {
    if (this.M[i]) return this.M[i]; const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: 0xd9dcd8, roughness: .38, metalness: .35 }), r = new THREE.MeshStandardMaterial({ color: 0xb3261c, roughness: .45, metalness: .2 }), s = new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: .6, metalness: .5 }), f = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.6, .7) }), n = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); }, Q = Math.PI / 2;
    n(new THREE.CylinderGeometry(.42, .42, 5.4, 20).rotateX(Q), w); n(new THREE.ConeGeometry(.42, 1.7, 20).rotateX(Q).translate(0, 0, 3.55), r); for (const z of [1.9, -1.5]) n(new THREE.CylinderGeometry(.43, .43, .22, 20).rotateX(Q).translate(0, 0, z), s); n(new THREE.CylinderGeometry(.3, .4, .5, 16).rotateX(Q).translate(0, 0, -2.9), s); for (let k = 0; k < 4; k++) n(new THREE.BoxGeometry(.05, .95, 1.1).translate(0, .82, -2.2).rotateZ(k * Q), r); n(new THREE.ConeGeometry(.3, 2.6, 12).rotateX(-Q).translate(0, 0, -4.4), f);
    this.W.e.scene.add(g); return this.M[i] = g;
  }
  /** hoechste Stelle ueber dem Punkt: Dach, Berg oder Wasser */
  oben(x, z) { const l = M.ray(x, 400, z, 0, -1, 0, 420); return Math.max(0, M.groundH(x, z, 60), l < 419 ? 400 - l : 0); }
  ort(o, t) { const k = clamp(t); return [o.sx + (o.x - o.sx) * k, o.sy + (o.y - o.sy) * k + 4 * o.h * k * (1 - k), o.sz + (o.z - o.sz) * k]; }
  einschlag(o) {
    const W = this.W, { x, z, y } = o; if (o.ich) this.tat(x, z); W.beschuss.knall({ x, y, z, o: { eigen: o.ich, fern: 1, gross: 1, wer: o.wer && `Eine Rakete von ${o.wer} hat dich getroffen.` } });
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 7; W.fx.burst(x + Math.sin(a) * r, y + 1.5, z + Math.cos(a) * r, 8, 5, 1.6); } W.fx.burst(x, y + 5, z, 16, 8, 2.2); W.fx.saeule(x, z); /* Feuerball, Druckwelle am Boden, dann eine hohe Rauchwolke */ const kl = W.q.small ? .5 : 1;
    for (let i = 0; i < 26 * kl; i++) { const a = R() * 6.28, r = R() * 7, v = 3 + R() * 9; W.fx.emit(x + Math.sin(a) * r, y + 2 + R() * 6, z + Math.cos(a) * r, Math.sin(a) * v, 3 + R() * 9, Math.cos(a) * v, .9 + R() * .9, 5 + R() * 3, 2.2, 7, 2.6 + R(), .6, .1); } for (let i = 0; i < 26 * kl; i++) { const a = i / 26 / kl * 6.28; W.fx.emit(x + Math.sin(a) * 4, y + 1, z + Math.cos(a) * 4, Math.sin(a) * 20, .8, Math.cos(a) * 20, 1.6, 3, 2.6, .5, .45, .38, .5); }
    for (let i = 0; i < 30 * kl; i++) { const g = .1 + R() * .12; W.fx.emit(x + (R() - .5) * 13, y + 4 + R() * 9, z + (R() - .5) * 13, (R() - .5) * 3, 4 + R() * 8, (R() - .5) * 3, 5 + R() * 4, 6, 1.6, g, g * .95, g * .9, .75); } W.fx.flash(x, y + 6, z, 500, 0xffb060); W.later(.12, () => W.audio.boom(x, z)); W.later(.3, () => W.audio.boom(x, z));
  }
  update(dt) {
    const W = this.W; if (W.title) { this.L = []; this.zuschauen(null); } for (const o of [...this.L]) {
      o.t += dt; if (o.t >= o.T) { this.L.splice(this.L.indexOf(o), 1); this.einschlag(o); continue; } if (o.T - o.t < 2 && !o.pf) { o.pf = 1; const v = clamp(.2 - dist2(o.x, o.z, W.player.x, W.player.z) / 1000, 0, .2); if (v > .02) W.audio.tone(1300, 2, v, 'sine', 260); }
      /* erst langsam, dann immer schneller */ const k = o.t / o.T, s = k * (.45 + .55 * k); [o.px, o.py, o.pz] = this.ort(o, s); o.q = this.ort(o, Math.min(1, s + .012)); if (s > .988) { const v = this.ort(o, s - .012); o.q = [o.px * 2 - v[0], o.py * 2 - v[1], o.pz * 2 - v[2]]; }
      if (dist2(o.px, o.pz, W.cam.position.x, W.cam.position.z) < 500) { W.fx.emit(o.px, o.py, o.pz, (R() - .5) * 2, -1, (R() - .5) * 2, 2.6, .9, 1.6, .8, .79, .77, .4); W.fx.flash(o.px, o.py, o.pz, 60, 0xffa050); }
    }
    for (let i = 0; i < Math.max(this.L.length, this.M.length); i++) { const o = this.L[i], m = o ? this.bild(i) : this.M[i]; m.visible = !!o; if (!o) continue; m.position.set(o.px, o.py, o.pz); m.lookAt(...o.q); }
    const K = this.kam; if (!K) return; K.t += dt; const o = this.L.find(q => q.ich && q.x === K.x && q.z === K.z), g = W.beschuss.L.some(q => q.o.fern && q.o.eigen); if (!K.an && (o ? o.T - o.t < 2.4 : g)) this.zuschauen(K); if (K.an) { if ((K.d -= dt) <= 0 || W.player.dead || W.act.level && K.d < 2 || W.mis.cine) this.zuschauen(null); } else if (K.t > 20) this.kam = null;
  }
  /** kurz am Ziel zuschauen, danach geht die Kamera zurueck */
  zuschauen(K) { const W = this.W; if (!K) { if (this.kam?.an && W.cam3.cine === this.kam.an) { W.cam3.cine = null; W.cam3.snap(); } this.kam = null; return; } if (W.cam3.cine || W.mis.cur || W.raum.an || hudOffen(W)) { this.kam = null; return; } const y = this.oben(K.x, K.z), a = Math.atan2(W.player.x - K.x, W.player.z - K.z) + 1.35, x = K.x + Math.sin(a) * 85, z = K.z + Math.cos(a) * 85, h = Math.max(y, this.oben(x, z)) + 34; K.d = 6.5; K.an = W.cam3.cine = { t: 0, d: 99, from: () => [x, h, z], look: () => [K.x, y + 9, K.z], fov: 58 }; }
  // ---- Handy
  zeilen(n, el, row, S) {
    const W = this.W, d = this.d, neu = () => S.handy('armee'); n.append(el('h3', '', 'Artillerie und Raketen')); n.append(el('p', 'text', 'Sie treffen jeden Punkt der Karte. Du wählst das Ziel auf der großen Karte aus. Deine eigene Armee und du selbst bleiben verschont.'));
    { const q = d.a ? this.nein('a') : ''; if (d.a) row('Artillerie abfeuern', q || `Salve mit ${d.a} ${d.a > 1 ? 'Batterien' : 'Batterie'} für ${euro(PREIS.salve * d.a)}`, () => this.auf('a', S), !!q); } { const q = d.r ? this.nein('r') : ''; if (d.r) row('Rakete abfeuern', q || `${d.r} im Lager, riesige Explosion`, () => this.auf('r', S), !!q); }
    const kauf = (k, t, i, max) => row(`${t}: ${d[k]} von ${max}`, d[k] >= max ? 'Mehr geht nicht' : `${i} für ${euro(PREIS[k])}`, () => { if (W.cash < PREIS[k] || this.d[k] >= max) return; W.cash -= PREIS[k]; this.d[k]++; W.audio.coin(); W.save(0); neu(); }, d[k] >= max || W.cash < PREIS[k]); kauf('a', 'Artillerie-Batterien', 'Bleibt für immer, mehr Batterien schießen mehr Granaten. Noch eine', MAXA); kauf('r', 'Raketen', 'Jede fliegt einmal. Noch eine', MAXR);
  }
}
const hudOffen = W => !!W.hud.pages.now;
