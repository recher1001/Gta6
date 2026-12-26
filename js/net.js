import { ICH } from './rufe.js';
import { schwimmen } from './wellen.js';
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, wrap, dist2 } from './util.js';
import * as M from './world_map.js';
import { Car, SPEC, fest } from './vehicles.js';
import { Human, look, who } from './humans.js';
import { rtcRoom } from './rtc.js';
import { ARMS } from './arms.js';
import { warp } from './sky.js';
import { MASKE } from './avatar.js';
export { PLAY } from './avatar.js';
// Mehrspieler: alle, die die Seite offen haben, sind auf derselben Insel.
// Jeder sendet nur seinen eigenen Zustand. Verkehr und Passanten einer Gegend rechnet genau ein Spieler, die anderen zeigen sie an.
export const AVS = ['juno', 'falk', 'mara', 'bartos', 'tilo', 'viktor', 'm1', 'm2', 'm3', 'm4', 'f1', 'f2', 'f3', 'f4', 'dock', 'thug', 'watch'];
/** diese beiden Spielernamen duerfen sich im Handy Geld geben und wegnehmen und haben die Einsatzleitung. Sie gelten nur mit angemeldetem Online-Konto (W.echt), ohne Anmeldung heisst man fuer alle „Gast“ (siehe Net.rufname) */
export const chef = n => ['recher1001', 'bayernmaxxer'].includes(String(n || '').trim().toLowerCase());
export const PHRASES = ['Komm mit!', 'Hier bin ich!', 'Rennen?', 'Steig ein!', 'Danke!', 'Warte kurz'];
const KIND = Object.keys(SPEC), ANIM = ['idle', 'move', 'fall', 'swim', 'glide', 'sit', 'cower', 'down', 'drive', 'lean', 'getup', 'jump', 'phone', 'text', 'wait', 'drink', 'dance', 'laugh', 'excited', 'angry', 'cheer', 'wave', 'door', 'pass', 'board', 'up'], JOIN = 90, SPLIT = 145, DELAY = 170;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? (v < a ? a : v > b ? b : v) : d, arr = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
const pack = c => (Math.round(clamp(c[0]) * 255) << 16) | (Math.round(clamp(c[1]) * 255) << 8) | Math.round(clamp(c[2]) * 255), unpack = v => { v = num(v, 0, 0xffffff) | 0; return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const colOf = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${h % 360} 95% 78%)`; };

export class Net {
  constructor(W) {
    this.W = W; this.list = []; this.map = new Map(); this.on = false; this.state = 'aus'; this.me = null; this.room = null; this.cid = 0; this.tk = []; this.seenTk = new Set(); this.hits = []; this.hc = 0; this.sc = 0; this.shot = null; this.pc = 0; this.qc = 0; this.say = null; this.ruf = null; this.rc = 0; this.host = null; this.wc = new Map(); this.wp = new Map(); this.gone = new Map(); this.tags = [];
    this.start().catch(e => { console.warn('Mehrspieler', e); this.state = 'aus'; });
  }
  get others() { return this.list.filter(p => p.live); }
  get count() { return 1 + this.others.length; }
  async start() {
    this.state = 'sucht'; for (let i = 0; i < (/claude/.test(location.hostname) ? 40 : 3) && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 250)); this.web = !window.claude?.use; if (this.web) { this.state = 'bereit'; if (!this.link) await new Promise(r => { this.go = r; }); /* wer schneller gestartet hat, ist schon dabei */ this.state = 'sucht'; }
    const room = this.room = this.web ? await rtcRoom() : await window.claude.use('room'); if (!room) { this.state = 'aus'; return; } const dead = () => { this.state = 'aus'; this.on = false; this.drop(); };
    room.onPeers(c => this.peers(c), dead); room.onConnection(ok => { this.on = ok; if (ok) this.state = 'an'; else { clearTimeout(this.ct); this.ct = setTimeout(() => { if (!this.on && this.state !== 'aus') this.state = 'sucht'; }, 2500); } }, dead);
    setInterval(() => this.send(), 85); addEventListener('visibilitychange', () => this.send(true)); this.send(true);
  }
  /** Auf der Website wird erst beim Spielstart verbunden: mit „Online“ immer, in der Geschichte nur, wenn es in den Einstellungen an ist */
  join() { this.link = this.W.mode === 'online' || this.W.online !== false; if (!this.link) for (const o of this.list) this.hide(o); if (this.link && this.go) { this.go(); this.go = null; } }
  drop() { for (const p of [...this.list]) this.bye(p); this.list = []; this.map.clear(); this.release(); }
  // ---- Senden
  send(force) {
    const W = this.W, P = W.player; if (!this.room || !P || this.state === 'aus') return; const now = Math.round(performance.now()); if (document.hidden && !force) { if (now - (this.ht || 0) < 3000) return; this.ht = now; } /* im Hintergrund nur ein Lebenszeichen, damit die Verbindung bleibt */
    if (W.title || !this.link) { this.seit = 0; if (now - (this.lt || 0) < 1000 && !force) return; this.lt = now; this.push({ t: now, n: this.rufname, f: 32 | (document.hidden ? 4 : 0), s: null, c: null, w: null, r: null }); return; }
    const bt = W.raum?.an?.s.boot, c = P.car || (bt && !bt.rp && !bt.gone ? bt : null) /* unter Deck: das Boot bleibt fuer die anderen da */, h = P.h, ride = P.ride, mis = !!W.mis.cur, f = (mis ? 1 : 0) | (W.paused ? 2 : 0) | (document.hidden ? 4 : 0) | (P.dead ? 16 : 0);
    this.seit ||= Date.now(); const o = { t: now, n: this.rufname, j: this.seit, f, l: W.prog.level, h: this.host, s: [AVS.indexOf(h.av), r2(P.x), r2(P.y), r2(P.z), r2(P.yaw), r1(h.speed), Math.max(0, ANIM.indexOf(P.car && !P.car.boat ? 'drive' : h.anim)), h.aim ? 1 : 0, r2(h.aimP || 0), P.weapon, Math.round(P.hp), r2(h.tilt), r2(h.roll), P.h.farbe ? P.h.farbe[0] : 0, P.h.farbe ? P.h.farbe[1] : 0, P.h.acc & 31, P.h.farbe?.[2] | 0, P.h.farbe?.[3] | 0, P.h.acc & MASKE],
      c: c && !ride ? [KIND.indexOf(c.kind), r2(c.x), r2(c.y), r2(c.z), r2(c.yaw), r2(c.pitch + c.lp), r2(c.roll + c.lr), r2(c.steer), r1(c.speed), (c.lights ? 1 : 0) | (c.brk || c.hb ? 2 : 0) | (c.siren ? 4 : 0) | (c.horn ? 8 : 0), pack(c.col), Math.round(c.hp), c.s.kette || c.g.tuerme ? r2(wrap(c.ty ?? c.yaw)) : 0] : null, r: ride ? ride.id : null, x: this.shot, u: this.pc, d: this.hits, k: this.tk, q: this.say, z: this.ruf, i: W.raum?.netz() || null, w: this.world(mis), e: W.evt?.pack(), y: W.fangen?.pack() || null, v: W.wett?.pack() || null };
    this.push(o);
  }
  /** sind viele da, bekommen weit entfernte Spieler nur jede vierte Meldung */
  push(o) { const n = this.nn = (this.nn || 0) + 1, viele = this.others.length > 5; this.room.presence(o, viele ? id => { const q = this.map.get(id); return q?.live && q.d > 420 && (n + this.list.indexOf(q)) % 4; } : null).catch(() => { }); }
  world(mis) {
    const W = this.W, P = W.player; if (mis || !this.others.length) return null; const lead = this.host === this.me, C = [], N = [];
    for (const c of W.cars.list) { if ((c.g.deck && c.genutzt || c.flotte || c.geleit) && c !== P.car && !c.net && !c.rp && !c.gone && dist2(c.x, c.z, P.x, P.z) < 480) { C.push([0, c]); continue; } /* eigenes grosses Schiff bleibt fuer die anderen da, auch wenn man an Deck steht */ if (c.net || c === P.car || c.boat || c.keep && !(c.jet && c.cop) || c.gone || !(c.mode === 'loose' || c.cop || c.meute || c.esk || (lead && c.mode === 'rail'))) continue; const d = dist2(c.x, c.z, P.x, P.z); if (d < (c.jet ? 480 : 210)) C.push([c.jet ? 0 : d, c]); } C.sort((a, b) => a[0] - b[0]);
    if (lead) for (const o of W.act.peds) if (!o.net && !o.amb) N.push([dist2(o.h.x, o.h.z, P.x, P.z), o]); for (const u of W.act.cops) for (const n of u.men) N.push([0, n]); for (const n of W.act.meute.L) N.push([dist2(n.h.x, n.h.z, P.x, P.z), n]); N.sort((a, b) => a[0] - b[0]);
    return { c: C.slice(0, 30).map(([, c]) => [c.nid ||= ++this.cid, KIND.indexOf(c.kind), r1(c.x), r1(c.y), r1(c.z), r2(c.yaw), r1(c.speed), (c.lights ? 1 : 0) | (c.brk ? 2 : 0) | (c.siren ? 4 : 0) | (c.boom ? 8 : 0), pack(c.col), c.driver ? AVS.indexOf(who(c.driver.type, c.driver.col)) : -1, Math.round(c.hp), c.s.kette || c.g.tuerme ? r2(wrap(c.ty ?? c.yaw)) : 0]), p: N.slice(0, 30).map(([, o]) => [o.nid ||= ++this.cid, AVS.indexOf(o.h.av), r1(o.h.x), r1(o.h.y), r1(o.h.z), r2(o.h.yaw), r1(o.h.speed), Math.max(0, ANIM.indexOf(o.h.anim))]) };
  }
  // ---- Empfangen. Alles von anderen ist ungeprueft: nur Zahlen in festen Grenzen uebernehmen
  peers(ch) {
    for (const p of ch.left) { const o = this.map.get(p.peer); if (o) this.bye(o); } const now = performance.now();
    for (const p of ch.peers) {
      if (p.sameTab) { this.me = p.peer; continue; } if (p.kind !== 'viewer') continue; let o = this.map.get(p.peer); if (!o) { if (this.list.length > 40) continue; o = { id: p.peer, buf: [], off: null, live: false, col: colOf(p.peer), last: 0, wc: null, wp: null }; this.map.set(p.peer, o); this.list.push(o); } if (o.raw === p.presence) continue; o.raw = p.presence; try { this.read(o, p.presence || {}, now); } catch (e) { console.warn('Mehrspieler: unlesbar', e); }
    }
  }
  read(o, q, now) {
    const t = num(q.t, 0, 1e12, -1); if (t < 0) return; const f = num(q.f, 0, 63) | 0, off = t - now; if (o.off === null || Math.abs(off - o.off) > 1500) { o.off = off; o.buf = []; } else o.off = off > o.off ? off : o.off + (off - o.off) * .01;
    o.echt = cleanName(q.n) || 'Gast'; o.j = num(q.j, 0, 1e14); if (o.basis !== o.echt) { o.basis = o.echt; o.nr = 1; } o.name = o.nr > 1 ? `${o.echt} ${o.nr}` : o.echt; o.lv = num(q.l, 1, 999, 1) | 0; o.f = f; o.title = !!(f & 32); o.away = !!(f & 4); o.mis = !!(f & 1); o.last = now; o.ev = Array.isArray(q.e) ? { s: num(q.e[0], 0, 1e6, -1) | 0, p: num(q.e[1], 0, 999), m: num(q.e[2], 0, 4095) | 0 } : null; this.W.fangen?.lesen(o, q.y); this.W.wett?.lesen(o, q.v); o.host = typeof q.h === 'string' ? q.h : null; o.ride = typeof q.r === 'string' ? q.r : null; if (o.title || o.away || !this.link || !Array.isArray(q.s)) { this.hide(o); return; }
    const s = q.s, S = { t, x: num(s[1], -1600, 1600), y: num(s[2], -20, 760), z: num(s[3], -1600, 1600), yaw: num(s[4], -7, 7), sp: num(s[5], 0, 12), an: ANIM[num(s[6], 0, ANIM.length - 1) | 0], aim: s[7] ? 1 : 0, ap: num(s[8], -1, 1), wp: num(s[9], 0, ARMS.length - 1) | 0, hp: num(s[10], 0, 100), tilt: num(s[11], -2, 2), roll: num(s[12], -2, 2) }; o.farbe = [num(s[13], 0, 16777216) | 0, num(s[14], 0, 16777216) | 0, num(s[16], 0, 16777216) | 0, num(s[17], 0, 16383) | 0]; o.acc = s.length > 18 ? num(s[18], 0, MASKE) & MASKE : num(s[15], 0, 31) | 0; o.av = AVS[num(s[0], 0, AVS.length - 1) | 0]; o.hp = S.hp; o.raum = Array.isArray(q.i) ? [num(q.i[0], -1700, 1700, 1e6), num(q.i[1], -1700, 1700, 1e6), num(q.i[2], -1, 999, -1), num(q.i[3], 0, 1073741823) | 0] : null; if (!o.hi) this.namen(o);
    if (Array.isArray(q.c)) { const c = q.c; S.c = { k: KIND[num(c[0], 0, KIND.length - 1) | 0], x: num(c[1], -1600, 1600), y: num(c[2], -20, 400), z: num(c[3], -1600, 1600), yaw: num(c[4], -7, 7), p: num(c[5], -1.5, 1.5), r: num(c[6], -1.5, 1.5), st: num(c[7], -1, 1), v: num(c[8], -30, 170), f: num(c[9], 0, 15) | 0, col: num(c[10], 0, 0xffffff), hp: num(c[11], 0, 100), ty: num(c[12], -7, 7) }; }
    if (q.w && typeof q.w === 'object') { S.C = new Map(); for (const c of arr(q.w.c, 32)) if (Array.isArray(c)) S.C.set(num(c[0], 0, 1e9) | 0, { k: KIND[num(c[1], 0, KIND.length - 1) | 0], x: num(c[2], -1600, 1600), y: num(c[3], -20, 400), z: num(c[4], -1600, 1600), yaw: num(c[5], -7, 7), v: num(c[6], -30, 80), f: num(c[7], 0, 15) | 0, col: num(c[8], 0, 0xffffff), dr: num(c[9], -1, AVS.length - 1, -1) | 0, hp: num(c[10], 0, 100), ty: num(c[11], -7, 7) }); S.P = new Map(); for (const c of arr(q.w.p, 32)) if (Array.isArray(c)) S.P.set(num(c[0], 0, 1e9) | 0, { av: AVS[num(c[1], 0, AVS.length - 1) | 0], x: num(c[2], -1600, 1600), y: num(c[3], -20, 400), z: num(c[4], -1600, 1600), yaw: num(c[5], -7, 7), sp: num(c[6], 0, 12), an: ANIM[num(c[7], 0, ANIM.length - 1) | 0] }); }
    const L = o.buf[o.buf.length - 1]; if (!L || t > L.t) { if (L && t - L.t < 1500) o.iv = (o.iv || 85) + (t - L.t - (o.iv || 85)) * .08; /* kommt seltener etwas an, wird etwas spaeter gezeigt, dafuer fliessend */ o.buf.push(S); if (o.buf.length > 24) o.buf.shift(); }
    if (!o.live) { o.live = true; if (!o.hi && !this.W.title) this.W.hud.toast(`${o.name} ist auf der Insel`); o.hi = 1; }
    // einmalige Ereignisse ueber Zaehler
    const first = o.x === undefined, ev = (k, v, g) => { if (o[k] !== v) { o[k] = v; if (!first) g(); } }; const W = this.W, near = !W.title && !W.mis.cine && dist2(S.x, S.z, W.player.x, W.player.z) < 170;
    const x = arr(q.x, 8); ev('x', num(x[0], 0, 1e9), () => { if (!near || x.length < 7) return; if (ARMS[x[7] | 0]?.wurf) o.h?.wurf(); const a = x.map(v => num(v, -1700, 1700)), yaw = Math.atan2(a[4] - a[1], a[6] - a[3]); W.act.shoot({ x: a[1], y: a[2], z: a[3], yaw }, a[4], a[5], a[6], { net: o, car: o.car }, ARMS[a[7] | 0]?.v ? ARMS[a[7] | 0] : null); });
    ev('u', num(q.u, 0, 1e9), () => { if (near && o.h) { ARMS[S.wp].nah ? o.h.hieb() : o.h.punch(); W.audio.swing(); } }); const ru = arr(q.z, 2); ev('z', num(ru[0], 0, 1e9), () => { if (near && o.h?.show) W.rufe?.sag(ICH[num(ru[1], 0, ICH.length - 1) | 0], o.h, { vor: 1, netz: 1 }); }); const sy = arr(q.q, 2); ev('q', num(sy[0], 0, 1e9), () => { o.say = PHRASES[num(sy[1], 0, PHRASES.length - 1) | 0]; o.sayT = now + 5000; if (o.h) W.rufe?.sag('n' + PHRASES.indexOf(o.say), o.h, { vor: 1 }); if (!W.title) W.hud.toast(`${o.name}: ${o.say}`, 4); });
    for (const d of arr(q.d, 6)) { if (!Array.isArray(d) || typeof d[0] !== 'number') continue; const old = d[0] <= (o.dc ?? (first ? 1e9 : 0)); if (old) continue; o.dc = d[0]; if (d[1] === this.me) this.struck(o, num(d[2], 0, 30), num(d[3], -12, 12), num(d[4], -12, 12)); } if (first) o.dc = Math.max(0, ...arr(q.d, 6).map(d => num(d?.[0], 0, 1e9)));
    for (const k of arr(q.k, 10)) if (typeof k === 'string' && k.length < 60) { if (first && k[0] !== 'p') this.seenTk.add(o.id + k); /* was vor der eigenen Ankunft verschickt wurde, galt jemand anderem */ else this.taken(k, o); }
  }
  /** jeder Name nur einmal: wer zuerst auf der Insel war, behaelt ihn, die anderen heissen "Name 2", "Name 3". Alle rechnen das gleich aus. neu: Spieler, der gerade etwas geschickt hat */
  namen(neu) {
    const jetzt = performance.now(), G = new Map(), dazu = o => { const k = o.echt.toLowerCase(); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); };
    if (this.seit && !this.W.title) dazu(Object.assign(this.ich ||= { ich: 1 }, { echt: String(this.rufname), j: this.seit, id: String(this.me) }));
    for (const o of this.list) if (o.echt && !o.title && !o.away && (o === neu || jetzt - o.last < 9000)) dazu(o);
    let nr = 1; for (const L of G.values()) { if (L.length > 1) L.sort((a, b) => a.j - b.j || (a.id < b.id ? -1 : 1)); L.forEach((o, i) => { if (o.ich) nr = i + 1; else { o.nr = i + 1; o.name = i ? `${o.echt} ${i + 1}` : o.echt; } }); }
    if (nr === (this.nr || 1)) return; const vor = this.nr || 1; this.nr = nr; if (nr > 1 && vor === 1) this.W.hud.toast(`${this.rufname} ist schon online, vielleicht auf einem anderen Gerät. Du heißt hier solange „${this.rufname} ${nr}“ und kannst kein Geld verschicken.`, 8); else if (nr === 1) this.W.hud.toast(`Du heißt wieder ${this.rufname}.`, 4);
  }
  /** der eigene Name, wie ihn alle sehen */
  get nick() { return this.nr > 1 ? `${this.rufname} ${this.nr}` : this.rufname; }
  /** geschuetzte Namen nur mit Anmeldung */
  get rufname() { const W = this.W; return chef(W.nick) && !W.echt ? 'Gast' : W.nick; }
  struck(o, dmg, vx, vz) { const W = this.W, P = W.player, now = performance.now(); if (W.title || W.mis.cur || P.dead || W.paused || W.fangen?.mit(o) || W.wett?.mit(o)) return; if (now - (o.sk || 0) >= 250) o.sn = 0; else if (vx || vz || ++o.sn > 3) return; /* ein grosser Treffer kommt in Teilen (siehe wucht), nur die Teile duerfen dicht aufeinander folgen */ const b = o.buf[o.buf.length - 1]; if (!b || dist2(b.x, b.z, P.x, P.z) > 75) return; if (!o.sn) o.sk = now; if (P.car) { P.car.taet = [o.name, W.time]; if (!P.ride) P.car.damage(dmg, W); W.shake(.2); } else { P.kx = vx; P.kz = vz; W.hurt(dmg, 0, 0, `${o.name} hat dich getötet.`); } }
  taken(k, o) {
    const id = o.id + k; if (this.seenTk.has(id)) return; this.seenTk.add(id); if (this.seenTk.size > 400) this.seenTk.delete(this.seenTk.values().next().value); const W = this.W, a = k.split(':'); if (a[0] === 'm') return W.mine?.(a, o); if (a[0] === 'bk') { /* ein Besitzer hebt die Pause der Banken auf */ if (a[1] === this.me && chef(o.name)) { W.beute.auf(); W.hud.toast(`${o.name} hat für dich alle Banken wieder geöffnet.`, 4); W.audio.good(); } return; } if (a[0] === 'gs') { /* einer der beiden Besitzer setzt den Kontostand auf eine feste Summe */ const v = Math.trunc(+a[2]); if (a[1] === this.me && v >= 0 && v <= 1e9 && chef(o.name)) { W.cash = v; W.hud.toast(`${o.name} setzt dein Geld auf ${v.toLocaleString('de-DE')} €`, 4); W.audio.good(); W.save(0); } return; } if (a[0] === 'g') { const v = Math.trunc(+a[2]) || 0; if (a[1] === this.me && v && Math.abs(v) <= 1e7 && chef(o.name) && (v < 0 || chef(this.nick))) { W.cash = Math.max(0, W.cash + v); W.hud.toast(`${o.name} ${v > 0 ? 'gibt dir' : 'nimmt dir'} ${Math.abs(v).toLocaleString('de-DE')} €`, 4); W.audio.good(); W.save(0); } return; } if (a[0] === 'p') { if (+a[1] >= 1e5) return W.roller.fort(a[1] - 1e5); const p = W.act.pk[a[1] | 0]; if (p?.on) { p.on = false; if (p.c && p.c !== W.player.car && p.c.mode === 'parked') W.cars.remove(p.c); p.c = null; } return; }
    if (a[0] === 's') return W.party?.einladung(o, clamp(+a[1] || 0, 0, 240));
    if (a[1] !== this.me) return; if (a[0] === 'u') return W.zahlen.da(o, a[2], a[3]); if (a[0] === 'q') return W.zahlen.quittung(o, a[2]); const n = a[2] | 0; if (a[0] === 'r') return this.gefragt(o, n); if (a[0] === 'f') return W.fangen.gefragt(o, n); if (a[0] === 'e') return W.fangen.antwort(o, n, a[3] === '1'); if (a[0] === 'w') return W.wett.gefragt(o, n, a[3] | 0); if (a[0] === 'v') return W.wett.antwort(o, n, a[3] === '1'); if (a[0] === 'h') return W.einsatz.befehl(o, n, a[4]); if (a[0] === 'i') return W.einsatz.antwort(o, n); if (a[0] === 'j') return this.antwort(o, n, a[3] === '1'); if (a[0] === 'c') { const c = W.cars.list.find(c => c.nid === n && !c.net); if (c && c !== W.player.car) { if (c.cop) { const u = W.act.cops.find(u => u.c === c); if (u) W.act.dropCop(u); } W.cars.remove(c); } } else if (a[0] === 'k') { const q = W.act.peds.find(q => q.nid === n && !q.net); if (q && q.st !== 'down') W.act.knock(q, 0, 0); const v = !q && W.act.meute.L.find(v => v.nid === n); if (v) W.act.hitNpc(v, 200, 0, 0); } }
  note(k) { this.tk = [...this.tk.slice(-7), k]; }
  // ---- Reisen zu Mitspielern: erst fragen, dann reisen
  /** Route zu einem Mitspieler; sie wandert mit ihm mit (siehe folge) */
  wegZu(o) { const W = this.W; if (!o.live || o.x_ === undefined) return W.hud.toast(`${o.name} ist gerade nicht auf der Insel.`); W.way = { x: o.x_, z: o.z_, o }; W.updRoute(); W.audio.click(); W.hud.toast(`Route zu ${o.name} gesetzt. Sie folgt automatisch.`, 3); }
  folge() { const w = this.W.way, o = w?.o; if (!o) return; if (!o.live) { this.W.way = null; return this.W.hud.toast(`${o.name} hat die Insel verlassen.`, 3); } w.x = o.x_; w.z = o.z_; }
  /** fragt o, ob man zu ihm reisen darf */
  anfragen(o) {
    const W = this.W, H = W.hud, now = performance.now(); if (!o.live) return H.toast(`${o.name} ist gerade nicht auf der Insel.`); if (W.mis.cur) return H.toast('Während einer Mission kannst du nicht reisen.'); if (W.beute.n || W.act.level) return H.toast('Erst musst du die Inselwacht abhängen.'); if (W.chef) { H.toast(`Du reist zu ${o.name}`, 3); if (W.paused) W.pause(false); return W.visit(o); } /* die beiden Besitzer reisen ohne Anfrage */ if (this.fr && now < this.fr.bis) return H.toast(this.fr.id === o.id ? `${o.name} hat noch nicht geantwortet.` : `Du wartest noch auf eine Antwort von ${this.fr.name}.`); if (now < (o.sp || 0)) return H.toast(`${o.name} möchte gerade keinen Besuch.`);
    const f = this.fr = { id: o.id, name: o.name, n: ++this.cid, bis: now + 24000 }; this.note(`r:${o.id}:${f.n}`); this.send(true); H.toast(`Anfrage an ${o.name} geschickt`, 3); setTimeout(() => { if (this.fr === f) { this.fr = null; H.toast(`${o.name} hat nicht geantwortet.`, 3); } }, 24000);
  }
  /** jemand will zu mir */
  gefragt(o, n) {
    const W = this.W, now = performance.now(), ant = ja => { this.note(`j:${o.id}:${n}:${ja ? 1 : 0}`); this.send(true); }; if (W.title || o.f & 32) return; if (now < (o.zu || 0) || W.hud.frageAn) return ant(false);
    W.audio.click(); W.hud.frage(`${o.name} möchte zu dir reisen`, 20, ja => { if (ja === null) return; if (!ja) o.zu = performance.now() + 60000; ant(ja); W.hud.toast(ja ? `${o.name} kommt zu dir` : `Du hast ${o.name} abgelehnt`, 3); });
  }
  antwort(o, n, ja) { const f = this.fr, W = this.W; if (!f || f.id !== o.id || f.n !== n || performance.now() > f.bis) return; this.fr = null; if (!ja) { o.sp = performance.now() + 30000; return W.hud.toast(`${o.name} hat abgelehnt.`, 3); } if (W.title) return; if (W.mis.cur) return W.hud.toast('Während einer Mission kannst du nicht reisen.'); W.hud.toast(`${o.name} hat angenommen`, 3); W.audio.good(); if (W.paused) W.pause(false); W.visit(o); }
  /** trifft ein eigener Schuss jemanden zu Fuss? */
  struckBy(s) { for (const o of this.list) if (o.live && o.h && !o.car && !o.ride && dist2(s.x, s.z, o.h.x, o.h.z) < .6 && s.y > o.h.y && s.y < o.h.y + 1.95) return o; return null; }
  // ---- Aktionen des eigenen Spielers
  shoot(a) { this.shot = [++this.sc, ...a.map(r1)]; } punch() { this.pc++; }
  /** grosse Treffer gehen in Teilen zu je 30 hinueber */
  wucht(o, dmg, vx, vz) { for (let k = 0; k < 4 && dmg > 1; k++, dmg -= 30) this.hit(o, Math.min(30, dmg), k ? 0 : clamp(vx, -12, 12), k ? 0 : clamp(vz, -12, 12)); }
  hit(o, dmg, vx, vz) { if (o.f & 1 || this.W.mis.cur) return; this.hits = [...this.hits.slice(-3), [++this.hc, o.id, dmg, r1(vx), r1(vz)]]; }
  /** die eigene Figur hat etwas gesagt: andere in der Naehe hoeren es auch */
  rufen(i) { if (i >= 0) this.ruf = [++this.rc, i]; }
  speak(i) { this.say = [++this.qc, i]; this.W.rufe?.sag('n' + i, null, { vor: 1 }); this.W.hud.toast(`Du: ${PHRASES[i]}`, 2.4); }
  /** fremdgerechnetes Auto uebernehmen, bevor man einsteigt */
  claim(c) { const W = this.W, n = new Car(c.kind, c.x, c.z, c.yaw, [...c.col], c.y); n.hp = c.hp; n.vx = c.vx; n.vz = c.vz; n.driver = c.driver; n.mode = 'loose'; n.lt = 0; this.note(`c:${c.net.p.id}:${c.net.id}`); this.gone.set('c' + c.net.p.id + c.net.id, performance.now() + 4000); this.wc.delete(c.net.p.id + ':' + c.net.id); W.cars.remove(c); return W.cars.add(n); }
  // ---- Welt
  hide(o) { if (o.live) o.live = false; this.strip(o); }
  strip(o) { const W = this.W; if (W.player?.ride === o) W.player.alight(); if (o.h) { W.humans.remove(o.h); o.h = null; } if (o.car) { W.cars.remove(o.car); o.car = null; } }
  bye(o) { if (o.live && !this.W.title) this.W.hud.toast(`${o.name} ist gegangen`); this.hide(o); this.map.delete(o.id); const i = this.list.indexOf(o); if (i >= 0) this.list.splice(i, 1); if (this.host === o.id) this.release(); }
  /** Zustand eines Spielers zur Anzeigezeit */
  at(o, now) { const B = o.buf; if (!B.length) return null; const t = now + o.off - Math.max(DELAY, Math.min(520, (o.iv || 85) * 1.7)); let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1]; if (!b) return { a, b: a, k: 0, e: clamp((t - a.t) / 1000, 0, .35) }; return { a, b, k: clamp((t - a.t) / (b.t - a.t)), e: 0 }; }
  mix(a, b, k, e, v, out) { const far = Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 25; if (far) k = 1; out.x = lerp(a.x, b.x, k); out.y = lerp(a.y, b.y, k); out.z = lerp(a.z, b.z, k); out.yaw = wrap(a.yaw + wrap(b.yaw - a.yaw) * k); if (e && v) { out.x += Math.sin(out.yaw) * v * e; out.z += Math.cos(out.yaw) * v * e; } }
  setCar(c, a, b, k, e, dt) { if (c.heli) { c.rot = 1; c.prop = (c.prop || 0) + 31 * dt; } const v = lerp(a.v, b.v, k); this.mix(a, b, k, e, v, c); c.vx = Math.sin(c.yaw) * v; c.vz = Math.cos(c.yaw) * v; c.spin += v * dt / c.wr; const f = b.f; c.lights = f & 1; c.brk = f & 2 ? 1 : 0; c.thr = 0; c.hb = 0; c.siren = f & 4 ? 1 : 0; c.hp = b.hp; if (c.s.kette || c.g.tuerme) /* Turm eines Panzers */ c.ty = wrap(a.ty + wrap(b.ty - a.ty) * k); if (c.boat) { c.y = c.sy ?? 0; schwimmen(c, dt, .06, -clamp(v / 18) * .06, 0, this.W); c.sy = c.y; if (c.s.tauch || c.g.deck && c.hp <= 0) { const T = -lerp(a.y, b.y, k); c.tief = T > 1.5 ? T : 0; if (c.tief) c.y = -T; if (c.hp <= 0 && c.g.deck) { const u = c.unt ||= {}; u.p = c.pitch = Math.min(.5, c.tief * .02); u.r = c.roll = Math.min(.4, c.tief * .03); } } } }
  update(dt) {
    const W = this.W, P = W.player, now = performance.now(); if (!this.room) { return; }
    for (const o of this.list) {
      if (!o.live) continue; if (now - o.last > 9000) { this.hide(o); continue; } const s = this.at(o, now); if (!s) continue; const { a, b, k, e } = s, d = dist2(b.x, b.z, P.x, P.z); o.x_ = b.x; o.z_ = b.z; o.d = d; if (W.mis.cine) { this.strip(o); continue; }
      if (b.c) { if (o.car && (o.car.kind !== b.c.k || o.car.gone)) { if (P.ride === o) P.alight(); W.cars.remove(o.car); o.car = null; } if (!o.car) { o.car = W.cars.add(new Car(b.c.k, b.c.x, b.c.z, b.c.yaw, unpack(b.c.col), b.c.y)); o.car.mode = 'net'; o.car.rp = o; o.car.net = { p: o, id: 0 }; o.car.keep = 1; } const c = o.car, A = a.c && a.c.k === b.c.k ? a.c : b.c; this.setCar(c, A, b.c, k, e, dt); c.pitch = lerp(A.p, b.c.p, k); c.roll = lerp(A.r, b.c.r, k); c.lp = c.lr = 0; c.steer = lerp(A.st, b.c.st, k); c.col = unpack(b.c.col); } else if (o.car) { if (P.ride === o) P.alight(); W.cars.remove(o.car); o.car = null; }
      if (d > 230) { if (o.h) { W.humans.remove(o.h); o.h = null; } continue; } if (!o.h) { o.h = W.humans.add(new Human('juno', b.x, b.y, b.z, b.yaw, look(o.av))); o.h.setAv(o.av); o.h.hand = null; } const h = o.h; if (h.av !== o.av) h.setAv(o.av); h.farbe = o.farbe; h.acc = o.acc; h.show = true; o.wp_ = 0;
      if (o.car && !o.raum) { this.seat(o.car, h, 0); } else if (o.ride) { const drv = o.ride === this.me ? P : this.map.get(o.ride), car = drv?.car || drv === P && W.raum?.an?.s.boot; if (car && !drv.ride) this.seat(car, h, 1 + this.riders(o.ride).indexOf(o)); else h.show = false; }
      else { this.mix(a, b, k, e, b.an === 'move' || b.an === 'glide' ? b.sp : 0, h); h.anim = b.an === 'drive' ? 'idle' : b.an; h.fern = 1; h.speed = lerp(a.sp, b.sp, k); h.aim = b.aim; h.aimP = b.ap; h.tilt = b.tilt; h.roll = b.roll; if (h.anim === 'move' || h.anim === 'idle') { const g = M.groundH(h.x, h.z, h.y + .6); if (Math.abs(g - h.y) < .5) h.y = g; } o.wp_ = b.wp; if (b.wp) h.hand ||= new THREE.Matrix4(); else h.hand = null; }
    }
    if (P.ride) { const c = P.ride.car; if (!c || c.gone) P.alight(); else { this.seat(c, P.h, 1 + this.riders(P.ride.id).filter(o => o.id < this.me).length); P.h.show = true; } }
    if (now - (this.nt || 0) > 400) { this.nt = now; this.namen(); } this.share(dt, now); this.clock(dt); this.drawTags(now);
  }
  /** steht hier schon ein Mitspieler, stellt sich die eigene Figur daneben statt in ihn hinein */
  daneben() {
    const P = this.W.player, voll = (x, z) => this.others.some(o => { const b = o.buf[o.buf.length - 1]; return b && !b.c && Math.abs(b.y - P.y) < 2 && dist2(b.x, b.z, x, z) < .7; }); if (!voll(P.x, P.z)) return; const c = Math.cos(P.yaw), s = Math.sin(P.yaw);
    for (const [r, v] of [[.9, 0], [-.9, 0], [0, 1], [1.8, 0], [-1.8, 0], [.9, 1], [-.9, 1], [0, 2], [.8, 2], [-.8, 2], [0, 3], [.6, -.7], [-.6, -.7]]) { const x = P.x + c * r + s * v, z = P.z - s * r + c * v; if (voll(x, z) || M.pushOut({ x, z }, .35, P.y + .2, P.y + 1.6) || Math.abs(M.groundH(x, z, P.y + .5) - P.y) > .35) continue; P.place(x, z, P.yaw, P.y); return; }
  }
  riders(id) { return this.list.filter(o => o.live && o.ride === id); }
  seat(c, h, i) { const st = c.g.seat; h.aim = 0; h.speed = 0; if (!st) { h.anim = 'sit'; fest(c, h, i % 2 ? -.38 : .38, .34, -.52 - (i >> 1) * .8); return; } if (c.s.rad) return this.W.cars.seatAt(c, h, 0, i); this.W.cars.seatAt(c, h, i === 0 || i === 3 ? st[0] : i === 2 ? -st[0] : -st[0], i > 1 ? -.85 : 0); if (i) { h.steer = 0; h.anim = 'pass'; } }
  // ---- Gemeinsamer Verkehr: der Spieler mit der kleinsten Kennung in der Naehe rechnet ihn fuer alle
  share(dt, now) {
    const W = this.W, P = W.player, free = !W.mis.cur; let best = free ? this.me : null; if (free) for (const o of this.others) { if (o.f & 7 || o.d === undefined || o.host !== o.id) continue; if (o.d < (this.host === o.id ? SPLIT : JOIN) && o.id < best) best = o.id; }
    if (best !== this.host) { const old = this.host; this.host = best; if (best && best !== this.me) { this.fadeOwn = 7; } if (old && old !== this.me) this.release(best === this.me); } const slave = W.act.slave = !!best && best !== this.me; if (slave && this.fadeOwn > 0) { this.fadeOwn -= dt; const F = this.fadeOwn <= 0; for (const c of [...W.cars.list]) if (c.mode === 'rail' && !c.net && !c.keep && (F || W.act.hidden(c.x, c.z, 25))) W.cars.remove(c); W.act.peds = W.act.peds.filter(o => { if (o.net || !(F || W.act.hidden(o.h.x, o.h.z, 15))) return true; W.humans.remove(o.h); return false; }); }
    for (const [k, t] of this.gone) if (now > t) this.gone.delete(k); const wc = new Set(), wp = new Set();
    if (free) for (const o of this.others) { if (o.d > 330 || o.f & 7) continue; const s = this.at(o, now); if (!s?.b.C) continue; const { a, b, k, e } = s, lead = o.id === best;
      for (const [id, B] of b.C) { const key = o.id + ':' + id; if (this.gone.has('c' + o.id + id)) continue; let c = this.wc.get(key); if (!lead && B.dr >= 0 && !(B.f & 4)) continue; wc.add(key); if (!c || c.gone) { c = W.cars.add(new Car(B.k, B.x, B.z, B.yaw, unpack(B.col), B.y)); c.mode = 'net'; c.net = { p: o, id }; if (B.dr >= 0) c.driver = { type: 'm1', col: { av: AVS[B.dr] } }; this.wc.set(key, c); c.boom = c.bm = B.f & 8 ? 1 : 0; } const A = a.C?.get(id) || B; this.setCar(c, A, B, k, e, dt); if (!c.boat && !c.heli) { const y = c.y; c.settle(); if (Math.abs(c.y - y) > 1.5) c.y = y; } c.lp = c.lr = 0; c.boom = B.f & 8 ? 1 : 0; if (c.boom && !c.bm) { c.bm = 1; W.fx.burst(c.x, c.y + .8, c.z, 9, 4, 1.2); for (let i = 0; i < 6; i++) W.fx.smoke(c.x, c.y + 1, c.z, 2.2, .14); W.audio.boom(c.x, c.z); } const dy = wrap(B.yaw - A.yaw); c.steer += (clamp(dy * 3, -1, 1) - c.steer) * Math.min(1, dt * 6); c.col = unpack(B.col); }
      for (const [id, B] of b.P || []) { const key = o.id + ':' + id; wp.add(key); let q = this.wp.get(key); if (!q || !W.act.peds.includes(q)) { q = { net: { p: o, id }, st: 'net', hp: 40, h: W.humans.add(new Human('m1', B.x, B.y, B.z, B.yaw, { av: B.av })) }; W.act.peds.push(q); this.wp.set(key, q); } const h = q.h, A = a.P?.get(id) || B; if (q.st === 'down') { if (!q.told) { q.told = 1; this.note(`k:${o.id}:${id}`); q.dn = now + 5000; } h.anim = 'down'; if (now > q.dn && B.an !== 'down') { q.st = 'net'; q.told = 0; q.hp = 40; } continue; } this.mix(A, B, k, e, B.sp, h); h.anim = B.an; h.speed = B.sp; } }
    for (const [k, c] of this.wc) if (!wc.has(k)) { if (!c.gone && c !== P.car) W.cars.remove(c); this.wc.delete(k); } for (const [k, q] of this.wp) if (!wp.has(k)) { W.humans.remove(q.h); const i = W.act.peds.indexOf(q); if (i >= 0) W.act.peds.splice(i, 1); this.wp.delete(k); }
  }
  /** beim Auseinandergehen fahren die gezeigten Autos als eigener Verkehr weiter */
  release(keep = true) { const W = this.W; for (const [, c] of this.wc) { if (keep && c.driver && !c.gone && !W.mis?.cur) { c.net = null; c.nid = 0; c.mode = 'loose'; c.lt = 2.5; } else if (!c.gone) W.cars.remove(c); } this.wc.clear(); for (const [, q] of this.wp) { if (keep && !W.mis?.cur) { q.net = null; q.nid = 0; if (q.st === 'net') { q.st = 'stand'; q.h.anim = 'idle'; q.h.speed = 0; } } else { W.humans.remove(q.h); const i = W.act.peds.indexOf(q); if (i >= 0) W.act.peds.splice(i, 1); } } this.wp.clear(); }
  /** gleiche Tageszeit und Ampelphase fuer alle, aus der Weltzeit berechnet */
  clock(dt) { const W = this.W, s = W.e.sky; if (!this.others.length || W.mis.cur) { return; } const S = Date.now() / 1000; M.signal.t = S % 86400; const t = warp(S / 60); let d = t - s.t; if (d > 12) d -= 24; if (d < -12) d += 24; const step = Math.abs(d) < .02 ? d : clamp(d, -1.6 * dt - Math.abs(d) * dt * .5, 1.6 * dt + Math.abs(d) * dt * .5); s.t = (s.t + step + 24) % 24; }
  // ---- Namensschilder
  drawTags(now) {
    const W = this.W, box = this.box ||= document.getElementById('tags'); if (!box) return; const v = this.v ||= W.cam.position.clone(); let n = 0; if (!W.title && !W.mis.cine) for (const o of this.others) { const h = o.h; if (!h || !h.show || o.d > 160) continue; v.set(h.x, h.y + (o.car || o.ride ? 1.35 : 2.12), h.z).project(W.cam); if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue; let t = this.tags[n]; if (!t) { const e = document.createElement('div'); e.innerHTML = '<q></q><b><em></em><span></span></b><i><s></s></i>'; box.append(e); t = this.tags[n] = { e, q: e.children[0], b: e.children[1].children[1], l: e.children[1].children[0], s: e.children[2].firstChild }; } n++; const say = o.sayT > now ? o.say : '', fg = W.fangen?.stand?.F === o.id && W.fangen.stand.ph !== 'ende', key = o.name + '|' + (fg ? 'F' : '') + say + '|' + (o.hp | 0) + (o.mis ? 'm' : '') + o.lv; if (t.key !== key) { t.key = key; t.b.textContent = o.name + (o.mis ? ' · Mission' : fg ? ' · Fänger' : ''); t.l.textContent = o.lv || 1; t.q.textContent = say; t.q.hidden = !say; t.s.style.width = o.hp + '%'; t.b.style.color = o.col; } t.e.style.display = ''; t.e.style.opacity = clamp(1.4 - o.d / 130); t.e.style.transform = `translate(${((v.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - v.y) * innerHeight / 2).toFixed(1)}px) translate(-50%,-100%) scale(${clamp(1.05 - o.d / 220, .62, 1)})`; }
    for (let i = n; i < this.tags.length; i++) this.tags[i].e.style.display = 'none';
  }
}
