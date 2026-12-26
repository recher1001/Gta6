import { dist2, rng, clamp, fmtTime } from './util.js';
import * as M from './world_map.js';
// Freie Events im Mehrspieler: alle fuenf Minuten, fuer alle Spieler zur selben Zeit am selben Ort (aus der Weltzeit berechnet).
export const TAKT = 300, VOR = 35, LANG = 170, SCHLUSS = 14;
const ORTE = [['Altstadt', -230, 250], ['Neustadt', 135, 165], ['Safranstrand', 230, 420], ['Brisa Nova', -1170, 200], ['Hafen', -190, 420]];
const ART = [
  { id: 'kisten', n: 'Kistenjagd', u: 'Kisten', t: 'Sammle Schmugglerkisten, bevor andere sie finden', los: 'Zwölf Kisten liegen im Viertel. Wer die meisten holt, gewinnt.' },
  { id: 'zone', n: 'Revierkampf', u: 's', t: 'Bleib im Lichtkreis und halte das Revier', los: 'Jede Sekunde im Lichtkreis zählt.' },
  { id: 'tempo', n: 'Tempojagd', u: 'km/h', t: 'Fahr so schnell du kannst, irgendwo auf der Insel', los: 'Der höchste Tacho gewinnt. Hol dir einen schnellen Wagen.' }];
const PREIS = [800, 450, 250, 100], euro = n => n.toLocaleString('de-DE') + ' €', $ = s => document.querySelector(s);
export class Events {
  constructor(W) { this.W = W; this.cur = null; this.off = 0; this.items = []; this.marks = []; }
  now() { return Date.now() / 1000 + this.off; }
  plan(s) { const r = rng(s * 7919 + 13), a = ART[s % 3], o = ORTE[Math.floor(r() * ORTE.length)]; return { s, a, o, r }; }
  /** Abschnitt: vor, lauf, ende oder nichts */
  phase(t) { const u = t % TAKT; return u < VOR ? ['vor', VOR - u] : u < VOR + LANG ? ['lauf', VOR + LANG - u] : u < VOR + LANG + SCHLUSS ? ['ende', VOR + LANG + SCHLUSS - u] : ['', TAKT - u]; }
  start(p) {
    const W = this.W, r = p.r; this.cur = p; p.sc = 0; p.mask = 0; p.top = []; p.frei = 0; const [, x, z] = p.o;
    if (p.a.id === 'kisten') { p.k = []; for (let i = 0, g = 0; i < 12 && g < 400; g++) { const q = { x: x + (r() - .5) * 230, z: z + (r() - .5) * 190 }; if (!M.inCity(q.x, q.z, 2)) continue; M.pushOut(q, 1.1, 2.6, 4.6); q.y = M.groundH(q.x, q.z, 3); if (!M.inCity(q.x, q.z, 1) || q.y > 3.4 || q.y < 1.5 || p.k.some(o => dist2(o.x, o.z, q.x, q.z) < 22)) continue; const it = { k: 'crate', x: q.x, y: q.y + .25, z: q.z, r: r() * 6, s: .8, c: [1.5, 1.05, .55], spin: .9, bob: 1, ev: 1 }; p.k.push({ x: q.x, y: q.y, z: q.z, i: i++, it }); W.items.push(it); } }
    if (p.a.id === 'zone') { const q = { x, z }; M.pushOut(q, 3, 2.6, 4.6); p.z = { x: q.x, z: q.z, y: M.groundH(q.x, q.z, 3) }; }
  }
  stop() { const W = this.W; if (!this.cur) return; W.items = W.items.filter(i => !i.ev); this.cur = null; this.marks = []; this.show(null); }
  ziel() { const p = this.cur, W = this.W; if (!p) return null; if (p.a.id === 'kisten') { const P = W.player, k = (p.k || []).filter(k => !(this.weg() >> k.i & 1)).sort((a, b) => dist2(a.x, a.z, P.x, P.z) - dist2(b.x, b.z, P.x, P.z))[0]; return k || null; } return p.a.id === 'zone' ? p.z : null; }
  weg() { let m = this.cur?.mask || 0; for (const o of this.W.net.others) if (o.ev && o.ev.s === this.cur?.s % 1e6) m |= o.ev.m; return m; }
  route() { const z = this.ziel(), W = this.W; if (!z) { W.hud.toast(this.cur?.a.t || 'Gerade läuft kein Event.', 4); return; } W.way = { x: z.x, z: z.z }; W.updRoute(); W.audio.click(); W.hud.toast('Route zum Event gesetzt'); }
  liste() { const W = this.W, p = this.cur, L = [{ n: W.nick, v: p.sc, me: 1 }]; for (const o of W.net.others) if (o.ev && o.ev.s === p.s % 1e6) L.push({ n: o.name, v: o.ev.p, col: o.col }); return L.sort((a, b) => b.v - a.v || (b.me || 0) - (a.me || 0)); }
  pack() { const p = this.cur; return p ? [p.s % 1e6, Math.round(p.sc), p.mask] : null; }
  update(dt) {
    const W = this.W, P = W.player; if (W.mode !== 'online' || W.title) { if (this.cur) this.stop(); return; } const t = this.now(), s = Math.floor(t / TAKT), [ph, left] = this.phase(t);
    if (!ph) { if (this.cur) this.stop(); return; } if (this.cur?.s !== s) { if (ph === 'ende') return; this.stop(); this.start(this.plan(s)); this.ph = ''; }
    const p = this.cur, frei = !W.mis.cur && !P.dead && !W.resp; if (this.ph !== ph) { const war = this.ph; this.ph = ph; if (frei) { if (ph === 'vor') { W.hud.toast(`Event in Kürze: ${p.a.n}${p.a.id === 'tempo' ? '' : ', ' + p.o[0]}`, 5); W.audio.click(); } if (ph === 'lauf') { W.hud.toast(war ? `Los! ${p.a.los}` : `${p.a.n} läuft. ${p.a.los}`, 5); W.audio.good(); } } if (ph === 'ende' && war) this.lohn(frei); }
    if (ph === 'lauf' && frei) {
      if (p.a.id === 'kisten') { const w = this.weg(); for (const k of p.k) { if (w >> k.i & 1) { if (k.it) { W.items = W.items.filter(i => i !== k.it); k.it = null; } continue; } if (Math.abs(P.y - k.y) < 3 && dist2(P.x, P.z, k.x, k.z) < (P.car ? 2.8 : 1.6)) { p.mask |= 1 << k.i; p.sc++; W.cash += 15; W.audio.coin(); W.fx.burst?.(k.x, k.y + .6, k.z, 5, 2, .5); } } if (w === 4095 && !p.leer) { p.leer = 1; W.hud.toast('Alle Kisten sind gefunden.', 3); } }
      else if (p.a.id === 'zone') { const drin = dist2(P.x, P.z, p.z.x, p.z.z) < 9 && !P.car; if (drin) { p.sc += dt; if (Math.floor(p.sc) !== Math.floor(p.sc - dt) && Math.floor(p.sc) % 5 === 0) W.audio.click(); } p.in = drin; }
      else if (P.car && !P.ride && !P.car.boat && !P.car.plane && !P.car.air) p.sc = Math.max(p.sc, P.car.v * 3.6);
    }
    this.marks = ph === 'ende' ? [] : p.a.id === 'zone' ? [{ x: p.z.x, z: p.z.z, y: p.z.y, r: 9, h: 2.2 }] : p.a.id === 'kisten' ? p.k.filter(k => k.it).map(k => ({ x: k.x, z: k.z, y: k.y, r: .8, h: 3.4 })) : [];
    if ((this.ut = (this.ut || 0) - dt) < 0) { this.ut = .25; this.show(frei && !W.mis.cine ? p : null, ph, left); }
  }
  lohn(frei) { const W = this.W, p = this.cur, L = this.liste(), i = L.findIndex(o => o.me), allein = L.length < 2; p.end = L; const min = { kisten: 1, zone: 3, tempo: 60 }[p.a.id]; if (p.sc < min) return; const g = allein ? 200 : PREIS[Math.min(i, 3)]; W.cash += g; W.earn(allein ? 50 : [140, 100, 80, 50][Math.min(i, 3)]); if (frei) { W.hud.banner(allein ? 'Event geschafft' : i ? `Platz ${i + 1}` : 'Sieg', `${p.a.n} · ${euro(g)}`); i ? W.audio.good() : W.audio.passed(); } W.save(); }
  /** die Tafel oben in der Mitte, auch fuer das Fangen */
  tafel(an) { let e = $('#event'); if (!an) { e?.classList.add('hide'); document.body.classList.remove('mitev'); this.lk = ''; return null; } if (!e) { e = document.createElement('button'); e.id = 'event'; e.innerHTML = '<b></b><i></i><span></span><ol></ol>'; e.addEventListener('click', () => { if (!this.W.fangen.an && !this.W.wett.an) this.route(); }); $('#ui').append(e); } e.classList.remove('hide'); document.body.classList.add('mitev'); return e; }
  show(p, ph, left) {
    if (this.W.fangen?.an || this.W.wett?.an) return; const e = this.tafel(!!p); if (!e) return; const [b, i, sp, ol] = e.children, L = ph === 'ende' ? p.end || this.liste() : this.liste(), v = o => p.a.id === 'kisten' ? Math.round(o.v) : `${Math.round(o.v)} ${p.a.u}`, T = `${p.a.n}`; b.textContent = T; i.textContent = ph === 'ende' ? 'vorbei' : fmtTime(left).replace(/[.,]\d+$/, ''); const d = this.ziel(), P = this.W.player; sp.textContent = ph === 'vor' ? `Startet gleich${p.a.id === 'tempo' ? '' : ': ' + p.o[0]}` : ph === 'ende' ? 'Ergebnis' : p.in && p.a.id === 'zone' ? 'Du hältst das Revier' : d ? `${p.a.id === 'zone' ? p.o[0] : 'Nächste Kiste'}, ${Math.round(dist2(d.x, d.z, P.x, P.z))} m` : p.a.id === 'tempo' ? 'Gib Gas!' : 'Alle gefunden'; const key = L.slice(0, 3).map(o => o.n + v(o)).join('|') + ph; if (key === this.lk) return; this.lk = key; ol.textContent = ''; if (ph !== 'vor') for (const o of L.slice(0, 3)) { const li = document.createElement('li'), n = document.createElement('u'), z = document.createElement('s'); n.textContent = o.n; if (o.col) n.style.color = o.col; if (o.me) li.className = 'ich'; z.textContent = v(o); li.append(n, z); ol.append(li); }
  }
}
