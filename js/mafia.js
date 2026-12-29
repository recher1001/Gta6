// Eigene Mafia: Familie gruenden, Maenner anheuern, Reviere erobern und verteidigen, Kriege gegen drei Familien und gegen Mitspieler.
// Gespeichert in records.mafia = { n: Name, r: { Revier: Wachen 0-3 }, k: Kasse, m: [Stufe je Mann], b: { Familie: 1 = Boss schon besiegt }, p: 1 = Pate-Praemie bekommen, v: { Revier: Familie } }
// Netz: Paket q.mf = [Name, [[Revier, Wachen], ...]], Notizen ma:<Ziel>:<Revier>:<nr> (Angriff), mg:<Ziel>:<Revier>:<nr> (erobert), mv:<Ziel>:<Revier>:<nr> (abgewehrt)
import * as M from './world_map.js';
import { ARMS } from './arms.js';
import { clamp, dist2, dampA } from './util.js';
const R = Math.random, euro = n => Math.round(n).toLocaleString('de-DE') + ' €', DUNKEL = 0x131418 + 1, GRUND = 250000, VOLL = 40, RUHE = 600, NAH = 45, WEIT = 120;
/** drei Familien vom Computer. Reihenfolge nie aendern */
export const FAMILIEN = [{ n: 'Familie Rovanti', b: 'Don Rovanti', c: '#e0483a', f: 0x5a1512 }, { n: 'Kesselbande', b: 'Kessel-Kurt', c: '#4fc46a', f: 0x1c4a26 }, { n: 'Clan Sturmvogel', b: 'Der Sturmvogel', c: '#4a9dff', f: 0x173a66 }];
/** f: Familie, der es am Anfang gehoert, e: Schutzgeld je Minute, s: wie schwer. Kennungen nie aendern, sie stehen in Spielstaenden */
export const REVIERE = [
  { id: 'hafen', n: 'Hafen', x: -190, z: 410, r: 78, f: 0, e: 3000, s: 1 }, { id: 'alt', n: 'Altstadt', x: -270, z: 240, r: 85, f: 0, e: 5000, s: 2 }, { id: 'mitte', n: 'Mitte', x: -5, z: 130, r: 88, f: 0, e: 12000, s: 3 },
  { id: 'wein', n: 'Weinhänge', x: -599, z: -10, r: 100, f: 1, e: 2500, s: 1 }, { id: 'strand', n: 'Safranstrand', x: 230, z: 405, r: 78, f: 1, e: 6000, s: 2 }, { id: 'neu', n: 'Neustadt', x: 225, z: 130, r: 88, f: 1, e: 10000, s: 3 },
  { id: 'kap', n: 'Kap Norden', x: 12, z: -699, r: 95, f: 2, e: 2500, s: 1 }, { id: 'puerto', n: 'Puerto Sombra', x: -1070, z: -344, r: 95, f: 2, e: 5000, s: 2 }, { id: 'brisa', n: 'Brisa Nova', x: -1170, z: 130, r: 110, f: 2, e: 11000, s: 3 }];
/** Maenner. Reihenfolge nie aendern, die Nummern stehen in Spielstaenden */
export const MAENNER = [{ n: 'Schläger', t: 'Kräftig, mit Pistole', p: 5000, hp: 140, wa: 2, tr: .4 }, { n: 'Vollstrecker', t: 'Erfahren, mit Maschinenpistole', p: 40000, hp: 320, wa: 4, tr: .52 }, { n: 'Capo', t: 'Der Beste: Sturmgewehr und Schutzweste', p: 180000, hp: 750, wa: 6, tr: .66 }];
const REV = Object.fromEntries(REVIERE.map(r => [r.id, r])), MAXM = 8, WPREIS = [30000, 80000, 200000], WEHR = [0, .35, .6, .8], RANG = [[9, 'Pate von Kaldera'], [6, 'Don'], [3, 'Capo'], [1, 'Bandenchef'], [0, 'Kleiner Fisch']], TYP = ['m1', 'm3', 'm2'];
export class Mafia {
  constructor(W) { this.W = W; this.L = []; this.K = null; this.mit = 1; this.ut = 420; this.zu = {}; this.an = {}; this.nr = 0; this.t = 0; }
  get d() { const d = this.W.records.mafia; if (!d || typeof d !== 'object') return null; if (d === this.ok) return d; const o = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}; d.n = String(d.n || 'Meine Familie').slice(0, 26); d.r = o(d.r); d.b = o(d.b); d.v = o(d.v); for (const k in d.r) if (!REV[k]) delete d.r[k]; else d.r[k] = clamp(d.r[k] | 0, 0, 3); d.k = Math.max(0, +d.k || 0); d.m = (Array.isArray(d.m) ? d.m : []).filter(s => MAENNER[s]).slice(0, MAXM); return this.ok = d; }
  hat(id) { const d = this.d; return !!d && Object.hasOwn(d.r, id); }
  get zahl() { return this.d ? Object.keys(this.d.r).length : 0; }
  rang() { return RANG.find(r => this.zahl >= r[0])[1]; }
  rate() { let s = 0; if (this.d) for (const k in this.d.r) s += REV[k].e; return s; }
  /** Mitspieler, der dieses Revier haelt */
  spieler(id) { return this.W.net.others.find(o => o.live && o.maf && Object.hasOwn(o.maf.r, id) && this.W.time - o.maf.t < 25) || null; }
  fam(id) { return FAMILIEN[this.d?.v[id]] ? this.d.v[id] : REV[id].f; }
  wem(id) { if (this.hat(id)) return { n: this.d.n, c: '#ffb02e', ich: 1 }; const o = this.spieler(id); return o ? { n: `${o.maf.n} (${o.name})`, c: o.col || '#c07bff', o } : { ...FAMILIEN[this.fam(id)], fam: this.fam(id) }; }
  hier(id, r = NAH) { const P = this.W.player, q = REV[id]; return !this.W.raum.an && dist2(P.x, P.z, q.x, q.z) < r; }
  neuNr() { return `${++this.nr}${R().toString(36).slice(2, 5)}`; }
  route(id) { const W = this.W; W.way = { x: REV[id].x, z: REV[id].z }; W.updRoute(); }
  /** waehrend des Krieges schaut die Inselwacht weg */
  deckt() { const K = this.K; return !!(K?.los && this.hier(K.id, WEIT + 20)); }
  // ---- Netz
  pack() { const d = this.d; return d ? [d.n, Object.entries(d.r)] : null; }
  lesen(o, a) { if (!Array.isArray(a) || !Array.isArray(a[1])) { o.maf = null; return; } const r = {}; for (const e of a[1].slice(0, 9)) if (Array.isArray(e) && Object.hasOwn(REV, e[0])) r[e[0]] = clamp(e[1] | 0, 0, 3); o.maf = { n: String(a[0]).replace(/[<>&]/g, '').slice(0, 26), r, t: this.W.time }; }
  netz(o, a) {
    const W = this.W, id = a[2], q = Object.hasOwn(REV, id) && REV[id], k = o.id + id; if (a[1] !== W.net.me || !q || !this.hat(id)) return;
    if (a[0] === 'ma') { if (this.zu['o' + k] > W.time) return; this.an[k] = W.time; W.audio.alert(); W.hud.banner('Mafiakrieg!', `${o.name} greift dein Revier an: ${q.n}`); if (!W.way && !W.mis.cur) this.route(id); }
    if (a[0] === 'mv') delete this.an[k];
    if (a[0] === 'mg' && W.time - (this.an[k] ?? 1e9) > 15) { delete this.an[k]; this.zu['o' + k] = W.time + RUHE; if (this.K?.id === id) this.ende(); delete this.d.r[id]; W.audio.bad(); W.hud.banner('Revier verloren!', `${o.name} hat ${q.n} erobert`); W.save(0); }
  }
  // ---- eigene Maenner
  gruenden(n) { const W = this.W; if (this.d || W.cash < GRUND) return; W.cash -= GRUND; W.records.mafia = { n, r: {}, k: 0, m: [0, 0], b: {}, v: {} }; W.audio.coin(); W.audio.good(); W.hud.banner(n, 'Deine Familie ist gegründet!'); W.later(3.5, () => W.hud.toast('Zwei Schläger sind schon dabei. Erobere dein erstes Revier: Handy, Mafia.', 6)); W.save(0); }
  platz(i) { const P = this.W.player, w = P.yaw + Math.PI + (i - 3.5) * .42, r = 3.2 + (i % 2) * 1.5, q = { x: P.x + Math.sin(w) * r, z: P.z + Math.cos(w) * r }; M.pushOut(q, .4, P.y + .1, P.y + 1.7); return Math.abs(M.groundH(q.x, q.z, P.y + 1) - P.y) < 1.4 ? q : { x: P.x, z: P.z }; }
  fort(m) { if (m.n) { if (this.W.act.npcs.includes(m.n)) this.W.act.removeNpc(m.n); m.n = null; } }
  mann(m, i) { const W = this.W, t = MAENNER[m.s], q = this.platz(i), n = m.n = W.act.npc(TYP[i % 3], q.x, q.z, W.player.yaw, { y: W.player.y + 1, armed: 1, wa: t.wa, hp: 1e6, keep: 1, friend: 1, voll: 1, sight: 0, maf: 1 }); n.h.farbe = [DUNKEL, DUNKEL]; if (m.s > 1) n.h.acc = 0; n.cd = R(); return n; }
  leute(dt) {
    const W = this.W, P = W.player, S = this.d?.m || [], raus = W.title || W.mis.cur || W.mis.cine || P.dead || W.resp || W.raum.an || P.car || P.state !== 'foot' || !this.mit; while (this.L.length > S.length) this.fort(this.L.pop());
    S.forEach((s, i) => {
      let m = this.L[i]; if (!m || m.s !== s) { if (m) this.fort(m); m = this.L[i] = { s, hp: MAENNER[s].hp, aus: 0, n: null }; } const t = MAENNER[s];
      if (m.hp <= 0) { if (m.n) { m.n.hp = 0; m.n.keep = 0; m.n = null; } if (m.aus < W.time) m.hp = t.hp; return; } if (raus) return this.fort(m); if (!this.K?.los) m.hp = Math.min(t.hp, m.hp + t.hp * .03 * dt);
      const n = m.n && W.act.npcs.includes(m.n) ? m.n : this.mann(m, i), h = n.h, e0 = dist2(h.x, h.z, P.x, P.z); n.hp = 1e6; n.cd -= dt; if (n.stun > 0) return; if (e0 > 60 || Math.abs(h.y - P.y) > 10) { const q = this.platz(i); h.x = q.x; h.z = q.z; h.y = M.groundH(q.x, q.z, P.y + 1); }
      if ((n.zt = (n.zt || 0) - dt) <= 0) { n.zt = .4 + R() * .3; n.z = this.feind(h); } const z = n.z?.hp > 0 ? n.z : null, q = this.platz(i), e = dist2(h.x, h.z, q.x, q.z);
      if (z && e < 26) { const w = ARMS[t.wa], d = dist2(z.h.x, z.h.z, h.x, h.z); h.yaw = dampA(h.yaw, Math.atan2(z.h.x - h.x, z.h.z - h.z), 12, dt); h.speed = h.sv = 0; h.anim = 'idle'; h.aim = 1; if (n.cd > 0) return; this.takt(n, w); const gut = R() < t.tr * clamp(1.25 - d / 55, .35, 1), x = gut ? .1 : 1.2; W.act.shoot(h, z.h.x + (R() - .5) * x, z.h.y + 1.15, z.h.z + (R() - .5) * x, { net: 1 }, w); if (gut) { W.wache.still = 1; /* fuer ihre Schuesse gibt es keine Sterne */ W.act.hitNpc(z, w.dmg, 0, 0); W.wache.still = 0; } return; }
      h.aim = 0; if (e > (h.sv > .2 ? .8 : 1.8)) W.act.moveTo(h, q.x, q.z, e > 7 ? 7 : e > 3 ? 5 : 2, dt, .7); else { h.speed = h.sv = 0; h.anim = 'idle'; h.y = M.walkH(h.x, h.z, h.y + 1); }
    });
  }
  takt(n, w) { if (w.auto) { n.bu = n.bu > 0 ? n.bu - 1 : 3; n.cd = n.bu > 0 ? w.cd * 1.2 : .8 + R() * .7; } else n.cd = .7 + R() * .5; }
  feind(h) { const A = this.W.act; let b = null, bd = 38; for (const q of A.npcs) { if (q.hp <= 0 || q.friend || q.god || q.zivil || !(q.ai === 'fight' || q.ai === 'cop' && A.level > 1)) continue; const d = dist2(q.h.x, q.h.z, h.x, h.z); if (d < bd && Math.abs(q.h.y - h.y) < 12 && A.los(h, q.h)) { bd = d; b = q; } } return b; }
  // ---- Krieg
  nein(id) { const W = this.W, d = this.d, o = this.spieler(id); if (!d) return 'Gründe zuerst eine Familie.'; if (this.hat(id)) return 'Das Revier gehört dir schon.'; if (o && this.zu[o.id + id] > W.time) return `Waffenruhe, noch ${Math.ceil((this.zu[o.id + id] - W.time) / 60)} Min.`; if (this.K || W.mis.cur || W.job || W.side.street.r || W.fangen?.an || W.wett?.an || W.act.slave || W.firmen.U && W.firmen.da(W.firmen.U.id, 150)) return 'Du hast gerade zu tun.'; if (!this.hier(id)) return 'Dafür musst du dort sein.'; return ''; }
  angriff(id) {
    const W = this.W, q = REV[id], v = this.nein(id); if (v) return W.hud.toast(v, 4); const o = this.spieler(id), f = o ? null : this.fam(id), letzte = f !== null && !REVIERE.some(r => r.id !== id && !this.hat(r.id) && !this.spieler(r.id) && this.fam(r.id) === f), g = o ? o.maf.r[id] : 0;
    this.K = W.job = { fremd: 1, mafia: 1, id, o: o?.id, f, los: 1, w: 0, max: o ? 2 + (g > 1 ? 1 : 0) : 1 + q.s, st: o ? 1 + g * .6 : q.s, boss: letzte, L: [], weg: 0, pause: 1.5, start: W.time }; if (o) { W.net.note(`ma:${o.id}:${id}:${this.neuNr()}`); this.zu[o.id + id] = W.time + RUHE; }
    W.audio.alert(); W.hud.banner('Mafiakrieg!', `${q.n}: gegen ${this.wem(id).n}`); if (letzte) W.later(3.5, () => this.K && W.hud.toast(`Das ist ihr letztes Revier. ${FAMILIEN[f].b} kommt persönlich!`, 5));
  }
  /** eine Familie will ein Revier von dir */
  ueberfall(id) {
    const W = this.W, q = REV[id], f = q.f, g = this.d.r[id]; if (R() < WEHR[g]) return W.hud.toast(`Deine Wachen haben ${FAMILIEN[f].n} abgewehrt: ${q.n}`, 5);
    this.K = { id, f, ab: 1, los: 0, w: 0, max: 1 + (q.s > 1 ? 1 : 0), st: q.s * .8, L: [], weg: 0, pause: 1, t: 240 }; W.audio.alert(); W.hud.banner('Mafiakrieg!', `${FAMILIEN[f].n} greift an: ${q.n}`); W.later(3.5, () => this.K?.id === id && W.hud.toast('Fahr hin und verteidige dein Revier, sonst ist es weg! Du hast vier Minuten.', 5)); if (!W.way) { this.route(id); this.K.way = W.way; }
  }
  welle() {
    const W = this.W, K = this.K, P = W.player, q = REV[K.id], boss = K.boss && K.w === K.max - 1, n = Math.min(W.q.small ? 7 : 11, Math.round(3 + K.st * 1.5 + K.w)), F = FAMILIEN[K.f] || { f: 0x3b2052 }; K.w++; for (const g of K.L) if (g.hp <= 0) g.keep = 0; K.L = [];
    const w0 = R() * 6.28; for (let i = 0; i < n + (boss ? 1 : 0); i++) {
      const p = { x: q.x, z: q.z }; for (let k = 0; k < 14; k++) { const w = w0 + (i % 3) * 2.09 + (R() - .5) * .9 + k * .45, d = 21 + R() * 13, a = { x: P.x + Math.sin(w) * d, z: P.z + Math.cos(w) * d }, y = M.groundH(a.x, a.z); if (y < .6 || Math.abs(y - P.y) > 7 || M.pushOut(a, .6, y + .1, y + 1.8) || dist2(a.x, a.z, P.x, P.z) < 14) continue; p.x = a.x; p.z = a.z; break; }
      const chef = boss && i === n, st = clamp(K.st, 1, 3), g = W.act.npc(chef ? 'm1' : TYP[i % 3], p.x, p.z, Math.atan2(P.x - p.x, P.z - p.z), { armed: 1, wa: chef ? 8 : st > 1.9 && i % 2 ? 6 : i % 2 || st > 2.5 ? 4 : 2, hp: chef ? 2400 : 80 + st * 65, sight: 60, keep: 1, ai: 'fight' }); g.h.farbe = chef ? [0xe8e2d4 + 1, 0xe8e2d4 + 1] : [F.f + 1, DUNKEL]; g.cd = 1 + R() * 2; if (chef) { K.chef = g; } K.L.push(g);
    }
    W.audio.alert(); W.hud.toast(boss ? `${F.b} ist da!` : K.w === 1 ? 'Sie kommen!' : 'Verstärkung! Die nächste Welle kommt.', 3.5);
  }
  /** jeder zweite Gegner nimmt sich deine Maenner vor */
  gegner(dt) {
    const W = this.W, P = W.player, F = this.L.filter(m => m.n && m.hp > 0); this.K.L.forEach((g, i) => {
      if (g.hp <= 0 || g.stun > 0) return; const h = g.h; if ((g.wt = (g.wt || 0) - dt) <= 0) { g.wt = .6 + R() * .5; let b = null, bd = 30; if (i % 2 && dist2(h.x, h.z, P.x, P.z) > 6) for (const m of F) { const d = dist2(m.n.h.x, m.n.h.z, h.x, h.z); if (d < bd && W.act.los(h, m.n.h)) { bd = d; b = m; } } g.mz = b; }
      const m = g.mz?.n && g.mz.hp > 0 ? g.mz : null; g.maf = m ? 1 : 0; if (!m) return; const z = m.n.h, w = ARMS[g.wa], d = dist2(z.x, z.z, h.x, h.z); h.guard = 0; h.yaw = dampA(h.yaw, Math.atan2(z.x - h.x, z.z - h.z), 10, dt); h.speed = h.sv = 0; h.anim = 'idle'; h.aim = 1; if ((g.cd -= dt) > 0) return; this.takt(g, w); g.cd *= 1.4; const gut = R() < .5 * clamp(1.2 - d / 50, .3, 1); W.act.shoot(h, z.x + (R() - .5) * (gut ? .1 : 1.4), z.y + 1.15, z.z + (R() - .5) * (gut ? .1 : 1.4), { net: 1 }, w);
      if (gut) { m.hp -= w.dmg * .9; z.flinch?.(1, 0); if (m.hp <= 0) { m.aus = W.time + 120; z.aim = 0; z.drop?.([0, 1.4, 0], .8); z.anim = 'down'; } }
    });
  }
  ende(t) { const W = this.W, K = this.K; if (!K) return; this.K = null; for (const g of K.L) { g.maf = 0; if (g.hp > 0) W.act.removeNpc(g); else g.keep = 0; } if (W.job === K) W.job = null; if (K.way && W.way === K.way) { W.way = null; W.updRoute(); } if (K.los) { W.hud.goal(''); W.hud.timer(null); W.hud.markers = []; } if (t) W.hud.toast(t, 5); }
  sieg() {
    const W = this.W, K = this.K, d = this.d, q = REV[K.id]; this.ende(); W.audio.good(); if (K.ab) { const v = q.e * 4; W.cash += v; W.earn(40); W.hud.banner('Revier verteidigt!', `${euro(v)} Beute`); return W.save(0); }
    if (K.o) W.net.note(`mg:${K.o}:${K.id}:${this.neuNr()}`); d.r[K.id] = 0; delete d.v[K.id]; const v = q.e * 5; W.cash += v; W.earn(60); W.hud.banner('Revier erobert!', `${q.n} gehört jetzt dir. ${euro(v)} Beute`);
    if (K.boss && !d.b[K.f]) { d.b[K.f] = 1; W.cash += 1000000; W.later(4, () => W.hud.banner(`${FAMILIEN[K.f].n} besiegt!`, `${euro(1000000)} aus dem Tresor vom Boss`)); } if (this.zahl === REVIERE.length && !d.p) { d.p = 1; W.cash += 5000000; W.later(8, () => W.hud.banner('Pate von Kaldera!', `Alle Reviere gehören dir. ${euro(5000000)} Prämie`)); } this.ut = Math.max(this.ut, 420); W.save(0);
  }
  verloren(t) { const W = this.W, K = this.K; if (K.ab) { const q = REV[K.id]; this.ende(); delete this.d.r[K.id]; this.d.v[K.id] = K.f; W.audio.bad(); W.hud.banner('Revier verloren!', `${FAMILIEN[K.f].n} hat ${q.n} übernommen`); return W.save(0); } if (K.o) W.net.note(`mv:${K.o}:${K.id}:${this.neuNr()}`); this.ende(t); }
  krieg(dt) {
    const W = this.W, K = this.K, P = W.player, q = REV[K.id], H = W.hud; if (W.title || W.mis.cur || !this.d || K.ab && !this.hat(K.id)) return this.ende(); if (!K.ab && W.job !== K) return this.ende();
    if (K.o && !W.net.others.some(o => o.live && o.id === K.o && o.maf && Object.hasOwn(o.maf.r, K.id))) return this.ende('Der Gegner ist nicht mehr da, der Krieg ist abgeblasen.');
    if (!K.los) { K.t -= dt; if (K.t <= 0) return this.verloren(); if (W.job || P.dead || W.resp || !this.hier(K.id, 60)) return; K.los = 1; W.job = K; K.fremd = 1; K.mafia = 1; }
    if (K.ab && W.job !== K) return this.ende(); if (P.dead || W.resp) return this.verloren('Der Angriff ist gescheitert.'); K.weg = this.hier(K.id, WEIT) ? 0 : K.weg + dt; if (K.weg > 10) return this.verloren('Du hast das Revier verlassen, der Angriff ist vorbei.');
    const L = K.L.filter(g => g.hp > 0 && W.act.npcs.includes(g)); H.markers = L.length ? L.map(g => ({ x: g.h.x, z: g.h.z, ring: g === K.chef ? 2.2 : 1.3 })) : [{ x: q.x, z: q.z, ring: 4 }]; H.goal(K.weg ? 'Zurück ins <b>Revier</b>' : K.chef?.hp > 0 ? `Besiege <b>${FAMILIEN[K.f].b}</b>, noch ${L.length}` : `Schalte die <b>Gegner</b> aus, noch ${L.length}`, `${q.n} · Welle ${Math.max(1, K.w)} von ${K.max}`);
    for (const g of L) if (dist2(g.h.x, g.h.z, P.x, P.z) > 75) { g.fern = (g.fern || 0) + dt; if (g.fern > 6) { g.fern = 0; const w = R() * 6.28, a = { x: P.x + Math.sin(w) * 28, z: P.z + Math.cos(w) * 28 }, y = M.groundH(a.x, a.z); if (y > .6 && !M.pushOut(a, .6, y + .1, y + 1.8)) { g.h.x = a.x; g.h.z = a.z; g.h.y = y; } } } else g.fern = 0;
    if (L.length) return this.gegner(dt); if ((K.pause -= dt) > 0) return; if (K.w < K.max) { K.pause = 2.5; return this.welle(); } if (K.o && W.time - K.start < 20) return; this.sieg();
  }
  update(dt) {
    const W = this.W, d = this.d; this.leute(dt); if (this.K) this.krieg(dt); if (!d || W.title) return; const m = this.rate() * VOLL; if (d.k < m) d.k = Math.min(m, d.k + this.rate() * dt / 60); if ((this.t -= dt) > 0) return; this.t = .5;
    const id = REVIERE.find(q => this.hier(q.id))?.id; if (id !== this.war) { this.war = id; if (id && !this.K && !this.hat(id) && !W.job && !W.mis.cur && !W.player.car?.plane) W.hud.toast(`${REV[id].n}: Revier von ${this.wem(id).n}. Angreifen: Handy, Mafia.`, 5); }
    const L = Object.keys(d.r); if (!this.K && L.length && !W.firmen.U && !W.mis.cur && !W.job && !W.act.level && !W.raum.an && !W.fangen?.an && !W.wett?.an && !W.resp && !W.player.dead && !W.player.car?.plane && !W.player.car?.boat && (this.ut -= .5) <= 0) { this.ut = 720 + R() * 480; this.ueberfall(L[R() * L.length | 0]); }
  }
  // ---- Karte: Reviere als farbige Kreise
  male(x, q, k, D) { if (!this.d) return; for (const r of REVIERE) { const [u, v] = q(r.x, r.z), c = this.wem(r.id).c; x.beginPath(); x.arc(u, v, r.r * k, 0, 7); x.globalAlpha = .2; x.fillStyle = c; x.fill(); x.globalAlpha = .9; x.lineWidth = (this.K?.id === r.id ? 4.5 : 2.2) * D; x.strokeStyle = c; x.stroke(); x.globalAlpha = 1; } }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, d = this.d, neu = () => S.handy('mafia'), p = t => n.append(el('p', 'text', t)), h = t => n.append(el('h3', '', t));
    if (!d) { p(`Gründe deine eigene Mafia. Du heuerst Männer an, eroberst Reviere und kassierst Schutzgeld. Drei Familien und deine Mitspieler wollen dasselbe. Kostet ${euro(GRUND)}.`); h('Wie soll deine Familie heißen?'); const ich = String(W.nick || '').replace(/[<>&]/g, '').slice(0, 14); for (const t of [...ich ? [`Familie ${ich}`] : [], 'Familie Salvatico', 'Die Salzkönige', 'Schwarze Welle', 'Kaldera-Syndikat']) row(t, W.cash < GRUND ? 'Dafür reicht dein Geld nicht' : `Gründen für ${euro(GRUND)}`, () => { S.close(); this.gruenden(t); }, W.cash < GRUND); return; }
    p(`${d.n}. Dein Rang: ${this.rang()}. ${this.zahl} von ${REVIERE.length} Revieren, ${euro(this.rate())} Schutzgeld pro Minute.`); row(`Kasse abholen: ${euro(d.k)}`, this.zahl ? `Höchstens ${euro(this.rate() * VOLL)}` : 'Erobere ein Revier, dann kommt Schutzgeld rein', () => { const v = Math.floor(d.k); if (v < 1) return; d.k = 0; W.cash += v; W.audio.coin(); W.save(0); neu(); }, d.k < 1);
    h('Reviere'); for (const q of REVIERE) { const w = this.wem(q.id); row(q.n, `${w.ich ? 'Gehört dir' : w.n}, ${euro(q.e)} pro Minute${this.K?.id === q.id ? ', Krieg!' : ''}`, () => { this.wahl = q.id; S.handy('revier'); }); }
    h(`Deine Männer, ${d.m.length} von ${MAXM}`); if (d.m.length) row(this.mit ? 'Männer wegschicken' : 'Männer rufen', this.mit ? 'Sie laufen mit und kämpfen für dich' : 'Sie warten auf deinen Anruf', () => { this.mit = this.mit ? 0 : 1; neu(); });
    d.m.forEach((s, i) => { const m = this.L[i], t = MAENNER[s]; row(t.n, m && m.hp <= 0 ? `Verletzt, in ${Math.max(1, Math.ceil(m.aus - W.time))} s zurück` : 'Antippen zum Entlassen', () => { W.hud.dialog(`${t.n} entlassen?`, 'Das Geld bekommst du nicht zurück.', [['Entlassen', '', () => { d.m.splice(i, 1); const x = this.L.splice(i, 1)[0]; if (x) this.fort(x); W.save(0); }], ['Behalten', '']]); S.close(); }); });
    h('Anheuern'); MAENNER.forEach((t, s) => { const v = d.m.length >= MAXM || W.cash < t.p; row(`${t.n} · ${euro(t.p)}`, d.m.length >= MAXM ? 'Mehr Männer gehen nicht' : W.cash < t.p ? `${t.t}. Dafür reicht dein Geld nicht` : t.t, () => { if (v) return; W.cash -= t.p; d.m.push(s); W.audio.coin(); W.save(0); neu(); }, v); });
  }
  blatt(n, el, row, S) {
    const W = this.W, q = REV[this.wahl] || REVIERE[0], w = this.wem(q.id), d = this.d; if (!d) return; n.append(el('h3', '', q.n)); n.append(el('p', 'text', `${w.ich ? 'Gehört dir' : `Gehört: ${w.n}`}. Schutzgeld: ${euro(q.e)} pro Minute. ${['', 'Leicht', 'Mittel', 'Schwer'][q.s]} zu erobern.`));
    if (w.ich) { const g = d.r[q.id], c = WPREIS[g], o = this.spieler(q.id); row(g < 3 ? `Wache anheuern · ${euro(c)}` : 'Alle Wachen sind da', `${g} von 3 Wachen. Sie wehren viele Angriffe allein ab`, () => { if (g > 2 || W.cash < c) return; W.cash -= c; d.r[q.id]++; W.audio.coin(); W.save(0); S.handy('revier'); }, g > 2 || W.cash < c); if (o) n.append(el('p', 'text', `Auch ${o.name} hält dieses Revier.`)); }
    else { const v = this.nein(q.id); row('Krieg beginnen', v || `Gegen ${w.n}. Bring deine Männer mit!`, () => { S.close(); this.angriff(q.id); }, !!v); }
    row('Route zeigen', 'Auf der Karte', () => { this.route(q.id); S.close(); });
  }
}
