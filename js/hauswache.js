// Bodyguards fuers Grundstueck: bewachen das eigene Haus, laufen Streife, schiessen auf Angreifer und auf Wunsch auf jeden Fremden. Gespeichert wird nur records.hwache = { L: [Stufe aus leibwache.js], m: 1 = Fremde duerfen nicht rein, x: { name: 1 darf rein, 0 gesperrt } }.
// Im Netz erzaehlt der Besitzer, wer steht (Schluessel m); jeder Mitspieler stellt sich die Wachen selbst hin und wird auf seinem eigenen Geraet angegriffen. Wer eine ausschaltet, meldet es mit hk:<Besitzer>:<Nr>.
import * as M from './world_map.js';
import { HAEUSER } from './laden.js';
import { STUFEN } from './leibwache.js';
import { ARMS } from './arms.js';
import { clamp, dist2, dampA } from './util.js';
const R = Math.random, euro = n => n.toLocaleString('de-DE') + ' €', PAUSE = 180, FRIST = 7, SEH = 130;
/** so viele Wachen haben auf dem Grundstueck Platz */
export const platz = h => h.p < 15000 ? 4 : h.p < 5e4 ? 6 : h.p < 2e5 ? 10 : h.p < 8e5 ? 16 : 24;
/** Reichweite des Grundstuecks: an der Strasse nur der Eingang */
const WEIT = { dach: 5, loft: 5, meer: 5, nova: 5, firn: 13, hof: 16, villa: 30, schloss: 36, neusch: 42, fort_modern: 42, fort_palast: 46, dor_china: 30, fort_drache: 40, feuer: 40 }, weit = h => WEIT[h.id] || (h.sied ? 15 : 29);
export class Hauswache {
  constructor(W) { this.W = W; this.G = new Map(); this.P = {}; this.t = 0; this.nr = 0; this.aus = []; this.al = {}; }
  get d() { const q = this.W.records; let d = q.hwache; if (!d || typeof d !== 'object' || !Array.isArray(d.L)) d = q.hwache = { L: [], m: 0 }; return d; }
  /** mein Haus und die Wachen, die dort Platz haben */
  haus() { const W = this.W, id = W.haus.has(W.home) ? W.home : [...W.haus][0]; return HAEUSER.find(h => h.id === id) || null; }
  meine() { const h = this.haus(); return h ? this.d.L.slice(0, platz(h)).map(s => STUFEN[s] ? s : 0) : []; }
  // ---- Gaesteliste: wer drinsteht, fuer den gilt sie, fuer alle anderen m
  schl(name) { return '_' + String(name || '').trim().toLowerCase().slice(0, 24); }
  /** 1 darf rein, 0 gesperrt, undefined steht nicht auf der Liste */
  regel(name) { return this.d.x?.[this.schl(name)]?.r; }
  darf(name) { return this.regel(name) ?? (this.d.m ? 0 : 1); }
  setze(name, r) { const D = this.d, k = this.schl(name), x = D.x ||= {}; delete x[k]; if (r !== undefined) { x[k] = { n: String(name).slice(0, 24), r }; const K = Object.keys(x); if (K.length > 40) delete x[K[0]]; } }
  // ---- Netz: [Haus, Stufen, Fremde duerfen nicht rein, wer gerade am Boden liegt, Kennungen mit Erlaubnis, gesperrte Kennungen]
  pack() { const L = this.meine(); return L.length ? [this.haus().id, L.join(''), this.d.m ? 1 : 0, L.reduce((a, s, i) => a | (this.aus[i] > this.W.time ? 1 << i : 0), 0), ...[1, 0].map(r => this.W.net.others.filter(o => o.live && this.regel(o.name) === r).slice(0, 20).map(o => o.id))] : null; }
  lesen(o, a) { const ich = L => Array.isArray(L) && L.includes(this.W.net.me), h = Array.isArray(a) && HAEUSER.find(h => h.id === a[0]); o.hw = h && typeof a[1] === 'string' && /^[0-3]{1,24}$/.test(a[1]) ? { id: h.id, L: [...a[1]].slice(0, platz(h)).map(Number), m: ich(a[5]) ? 1 : ich(a[4]) ? 0 : a[2] ? 1 : 0, sp: ich(a[5]) ? 1 : 0, aus: a[3] | 0 } : null; }
  netz(o, a) {
    const W = this.W; if (a[1] !== W.net.me) return; const L = this.meine(), h = this.haus(); if (!L.length) return;
    if (a[0] === 'hk') { const i = a[2] | 0; if (!(i >= 0 && i < L.length) || this.aus[i] > W.time) return; this.aus[i] = W.time + PAUSE; const n = this.G.get(h.id)?.L[i]; if (n && n.hp > 0) { n.friend = 0; W.act.hitNpc(n, 1e5, 1, 0); n.friend = 1; } W.hud.toast(`${o.name} hat bei dir zu Hause einen Bodyguard ausgeschaltet. In drei Minuten ist er wieder da.`, 5); }
    if (a[0] === 'hi' && !((this.al[o.id] || 0) > W.time)) { this.al[o.id] = W.time + 60; W.audio.alert(); W.hud.toast(`Einbrecher! ${o.name} ist auf deinem Grundstück, deine Bodyguards greifen ein.`, 6); }
  }
  melde(k) { this.W.net.note(`${k}:${++this.nr}${R().toString(36).slice(2, 5)}`); }
  /** Mitspieler, dessen Bodyguards dieses Haus bewachen */
  besitzer(id) { return this.W.net.others.find(o => o.live && o.hw?.id === id) || null; }
  /** laesst mich dort jemand nicht hinein? Dann sein Name */
  zu(id) { const o = this.besitzer(id); return o && o.hw.m && o.hw.L.some((s, i) => !(o.hw.aus >> i & 1) && !(this.G.get(id)?.L[i]?.hp <= 0)) ? o.name : ''; }
  // ---- Plaetze: zwei an der Tuer, die anderen weit verteilt auf dem Grundstueck
  orte(h) {
    if (this.P[h.id]) return this.P[h.id]; const s = this.W.shops.find(s => s.typ === 'haus' && s.h === h); if (!s) return null; const y = M.groundH(s.x, s.z, (h.tuer?.y ?? 1e9) + 1), r = weit(h), [cx, cz] = r > 6 && h.mitte ? h.mitte : [s.x, s.z], L = [], O = [];
    const gut = (x, z, tuer) => { /* an der Tuer darf ein Vordach darueber sein */ const g = M.groundH(x, z, tuer ? y + 1 : 1e9), p = { x, z }; if (g < .5 || Math.abs(g - y) > (r > 20 ? 4 : 2.2) || !tuer && h.id !== 'villa' && M.roadDist(x, z) < (r < 6 ? 2 : 5.5)) return false; M.pushOut(p, .75, g + .1, g + 1.8); return dist2(p.x, p.z, x, z) < .02; };
    const quer = s.q ? Math.PI / 2 : 0, frei = w => M.ray(s.x, y + 1, s.z, Math.sin(w), 0, Math.cos(w), 14), a = frei(quer) > frei(quer + Math.PI) ? quer : quer + Math.PI; /* wohin die Tuer zeigt */
    for (const u of [1, -1]) for (const v of [2.4, 3, 1.9, 3.8, 4.6]) { const w = [0, .8, -.8, 1.8].find(w => gut(s.x + Math.cos(a) * v * u + Math.sin(a) * w, s.z - Math.sin(a) * v * u + Math.cos(a) * w, 1)); if (w !== undefined) { L.push([s.x + Math.cos(a) * v * u + Math.sin(a) * w, s.z - Math.sin(a) * v * u + Math.cos(a) * w, y + 1]); break; } }
    const w = r < 6 ? 6.5 : r; for (let x = -w; x <= w; x += r > 20 ? 2.5 : 1.5) for (let z = -w; z <= w; z += r > 20 ? 2.5 : 1.5) if (x * x + z * z < w * w && dist2(cx + x, cz + z, s.x, s.z) > 2.5 && gut(cx + x, cz + z)) O.push([cx + x, cz + z]);
    for (let x = -11; r > 6 && x <= 11; x += 2) for (let z = -11; z <= 11; z += 2) if (x * x + z * z < 121 && x * x + z * z > 9 && gut(s.x + x, s.z + z)) O.push([s.x + x, s.z + z]); while (L.length < 24 && O.length) { let k = 0, m = -1; O.forEach(([x, z], i) => { const e = Math.min(...L.map(q => dist2(q[0], q[1], x, z)), 99) - dist2(x, z, s.x, s.z) * .25; if (e > m) { m = e; k = i; } }); if (m === -1) k = 0; L.push(O.splice(k, 1)[0]); } if (!L.length) L.push([s.x + 1, s.z + 1]);
    return this.P[h.id] = { L, x: cx, z: cz, y, r, a };
  }
  weg(id) { const W = this.W, g = this.G.get(id); if (!g) return; for (const n of g.L) if (n && W.act.npcs.includes(n)) { if (n.hp > 0) W.act.removeNpc(n); else n.keep = 0; } this.G.delete(id); }
  /** wer soll gerade wo stehen? */
  stimmt() {
    const W = this.W, P = W.player, S = new Map(), los = !W.title && !W.mis.cur && !W.raum.an; if (los) { const h = this.haus(), L = this.meine(); if (L.length) S.set(h.id, { h, o: null, L, m: this.d.m, aus: 0 }); for (const o of W.net.others) if (o.live && o.hw && !S.has(o.hw.id)) S.set(o.hw.id, { h: HAEUSER.find(q => q.id === o.hw.id), o, L: o.hw.L, m: o.hw.m, aus: o.hw.aus }); }
    for (const [id, g] of this.G) { const s = S.get(id), o = g.o; if (!s || s.o !== o || s.L.join('') !== g.k || dist2(P.x, P.z, g.p.x, g.p.z) > SEH + 40) this.weg(id); else { if (g.m && !s.m && o) { /* gerade eingeladen: Waffen runter */ g.zorn = g.da = 0; for (const n of g.L) if (n && n.hp > 0) n.hp = n.voll; W.hud.toast(`${o.name} lässt dich jetzt auf das Grundstück.`, 4); } g.m = s.m; } }
    for (const [id, s] of S) {
      const p = this.orte(s.h); if (!p || dist2(P.x, P.z, p.x, p.z) > SEH) continue; let g = this.G.get(id); if (!g) this.G.set(id, g = { id, h: s.h, o: s.o, k: s.L.join(''), m: s.m, p, L: [], da: 0, tot: [], ruf: 0 });
      s.L.forEach((q, i) => { if (!s.o && W.q.small && i > 13) return; /* schwache Geraete stellen vom eigenen Team hoechstens 14 hin */ let n = g.L[i]; if (n && !W.act.npcs.includes(n)) n = g.L[i] = null; const tot = s.o ? s.aus >> i & 1 || g.tot[i] > W.time : this.aus[i] > W.time; if (n && n.hp <= 0) { if (!tot) { n.keep = 0; g.L[i] = null; } return; } if (n || tot) return;
        const t = STUFEN[q], [x0, z0, y] = p.L[i % p.L.length], neben = i >= p.L.length ? { x: x0 + Math.sin(i * 2.4) * 1.3, z: z0 + Math.cos(i * 2.4) * 1.3 } : { x: x0, z: z0 }, typ = t.typ[i % t.typ.length]; if (i >= p.L.length) M.pushOut(neben, .5, (y ?? p.y) + .1, (y ?? p.y) + 1.8); const { x, z } = neben; n = g.L[i] = W.act.npc(typ, x, z, i < 2 ? p.a : Math.atan2(x - p.x, z - p.z), { armed: 1, wa: t.wa, hp: t.hp, sight: 0, y, keep: 1, friend: s.o ? 0 : 1, s: q, voll: t.hp }); t.zieh?.(n.h); n.warte = 5 + R() * 15; n.i = i; n.bu = 0; if (s.o) n.onDown = () => { g.tot[i] = W.time + PAUSE; this.melde(`hk:${s.o.id}:${i}`); W.act.crime(1, 3); }; });
    }
  }
  /** der Schuss ist nur zu sehen, getroffen wird auf dem Geraet des Einbrechers */
  schein(n, h) { const w = ARMS[n.wa]; this.W.act.shoot(n.h, h.x + (R() - .5) * 1.4, h.y + 1.1, h.z + (R() - .5) * 1.4, { net: 1 }, w); if (w.auto) { n.bu = n.bu > 0 ? n.bu - 1 : 3; n.cd = n.bu > 0 ? w.cd * 1.2 : 1.2 + R(); } else n.cd = 1.2 + R(); }
  /** eigene Bodyguards: Angreifer, dann Einbrecher, sonst Streife */
  hueten(g, n, dt) {
    const W = this.W, h = n.h, t = STUFEN[n.s]; n.cd -= dt; if ((n.st_ = (n.st_ || 0) - dt) <= 0) { n.st_ = .4 + R() * .3; n.z = W.player.dead ? null : W.wache.suche(n, t.weit); n.e = n.z ? null : W.net.others.find(o => o.live && o.h?.show && !(o.hp <= 0) && !this.darf(o.name) && this.drin(g, o.h) && (this.regel(o.name) === 0 || dist2(o.h.x, o.h.z, W.player.x, W.player.z) > 14) && (this.al[o.id] || 0) > W.time && W.act.los(h, o.h)) || null; }
    const z = n.z && (n.z.o ? n.z.o.live : n.z.n.hp > 0) ? n.z.h : n.e?.live ? n.e.h : null; if (!z) { const P = W.player; /* Schuesse gehoert: zum Hausherrn laufen */ if (W.time - (W.wache.akut ?? -99) < 5 && !P.dead && this.drin(g, P, 12) && dist2(h.x, h.z, P.x, P.z) > 5) { h.aim = 0; if (!n.go || n.go.v < 5) { const k = n.i * 1.7; n.go = { x: P.x + Math.sin(k) * 2.5, z: P.z + Math.cos(k) * 2.5, v: 5.6 }; n.bis = W.time + 3; } n.warte = 8; } return false; } n.go = null; h.yaw = dampA(h.yaw, Math.atan2(z.x - h.x, z.z - h.z), 12, dt); h.anim = 'idle'; h.speed = h.sv = 0; h.aim = 1; h.aimP = Math.atan2(z.y - h.y, Math.max(2, dist2(z.x, z.z, h.x, h.z))); if (n.cd <= 0) n.z ? W.wache.feuer(n, n.z, null) : this.schein(n, z); return true;
  }
  streife(g, n, dt) {
    const W = this.W, h = n.h, P = W.player; h.aim = 0; if (n.go) { if (W.time > n.bis) { n.go = null; n.warte = 2; } return; } h.speed = h.sv = 0; h.anim = 'idle'; h.y = M.walkH(h.x, h.z, h.y + 1); if (dist2(P.x, P.z, h.x, h.z) < 6 && !P.car) h.yaw = dampA(h.yaw, Math.atan2(P.x - h.x, P.z - h.z), 4, dt); if ((n.warte -= dt) > 0) return; n.warte = 9 + R() * 16;
    const heim = g.p.L[n.i % g.p.L.length], fern = dist2(h.x, h.z, heim[0], heim[1]) > 1.5; if (n.i < 2 && !fern) return; /* zwei bleiben an der Tuer */ const L = g.p.L.filter(([x, z], j) => { const d = dist2(x, z, h.x, h.z); return j > 1 && d > 3 && d < 30 && M.ray(h.x, h.y + 1, h.z, (x - h.x) / d, 0, (z - h.z) / d, d) >= d - .3 && Math.abs(M.groundH(x, z) - h.y) < 3 && !g.L.some(q => q && q !== n && dist2(q.go?.x ?? q.h.x, q.go?.z ?? q.h.z, x, z) < 1.5); }), q = n.i < 2 ? heim : L.length ? L[R() * L.length | 0] : fern ? heim : null; if (q) { n.go = { x: q[0], z: q[1], v: 1.4 }; n.bis = W.time + 30; }
  }
  drin(g, q, m = 0) { return dist2(q.x, q.z, g.p.x, g.p.z) < g.p.r + m && Math.abs(q.y - g.p.y) < 14; }
  /** fremdes Grundstueck: erst warnen, dann schiessen */
  fremd(g, dt) {
    const W = this.W, P = W.player, o = g.o, L = g.L.filter(n => n && n.hp > 0), hier = this.drin(g, P), frei = P.dead || W.resp || P.god || W.fangen?.mit?.(o) || W.wett?.mit?.(o); if (!L.length) { g.da = 0; g.zorn = 0; return; }
    if (frei) g.zorn = 0; else if (!g.zorn && L.some(n => n.hp < n.voll)) g.zorn = 1; const gast = !o.hw?.sp && o.h?.show && !W.fangen?.an && dist2(o.h.x, o.h.z, P.x, P.z) < 14;
    if (g.m && hier && !gast && !frei && !g.zorn) { if (!g.da && !(g.ruf > W.time)) { g.ruf = W.time + 12; W.audio.alert(); W.hud.toast(`${o.hw?.sp ? `${o.name} hat dich vom Grundstück gesperrt!` : `Privatgrundstück von ${o.name}!`} Geh weg, sonst schießen die Bodyguards.`, 5); } g.da += dt; if (g.da > FRIST) { g.zorn = 1; if (!(this.al['x' + o.id] > W.time)) { this.al['x' + o.id] = W.time + 45; this.melde(`hi:${o.id}`); } } } else if (!hier) g.da = Math.max(0, g.da - dt);
    if (g.zorn && !this.drin(g, P, 28)) { g.zorn = 0; g.da = 0; for (const n of L) n.hp = n.voll; }
    for (const n of L) { if (g.zorn) { if (n.ai !== 'fight') { n.ai = 'fight'; n.go = null; n.cd = .4 + R(); } } else { if (n.ai) { n.ai = null; n.h.aim = 0; n.h.guard = 0; n.warte = 1 + R() * 3; } if (hier && g.m && !gast && !frei) { n.go = null; n.h.anim = 'idle'; n.h.speed = n.h.sv = 0; n.h.aim = g.da > 2.5 && dist2(n.h.x, n.h.z, P.x, P.z) < 30 ? 1 : 0; n.h.yaw = dampA(n.h.yaw, Math.atan2(P.x - n.h.x, P.z - n.h.z), 8, dt); } else this.streife(g, n, dt); } }
  }
  update(dt) {
    const W = this.W; if ((this.t -= dt) <= 0) { this.t = .5; this.stimmt(); }
    for (const g of this.G.values()) { if (g.o) this.fremd(g, dt); else for (const n of g.L) if (n && n.hp > 0 && !this.hueten(g, n, dt)) this.streife(g, n, dt); }
  }
  // ---- Handy
  seite(n, el, row, S) {
    const W = this.W, D = this.d, L = D.L, h = this.haus(), max = h ? platz(h) : 0, neu = () => S.handy('hauswache');
    n.append(el('p', 'text', h ? `Bodyguards für „${h.n}“: Sie bewachen Tür und Garten und schießen auf alle, die dich dort angreifen, auch auf die Polizei. Hier haben ${max} Platz. Du zahlst nur einmal, und beim Umziehen kommen sie mit.` : 'Dafür brauchst du zuerst ein eigenes Haus. Auf der Karte siehst du, welche zu haben sind.')); if (!h && !L.length) return;
    if (h) { n.append(el('h3', '', 'Wer darf rein?')); const da = W.net.others.filter(o => o.live && o.name), namen = new Map(da.map(o => [this.schl(o.name), o.name])); for (const [k, q] of Object.entries(D.x || {})) if (q?.n && !namen.has(k)) namen.set(k, q.n);
      const fertig = () => { W.audio.click(); W.save(0); neu(); }; row(D.m ? 'Alle anderen: dürfen nicht rein' : 'Alle anderen: dürfen rein', D.m ? 'Wer nicht mit dir kommt, wird gewarnt und dann beschossen. Antippen zum Ändern' : 'Geschossen wird nur, wenn jemand angreift. Antippen zum Ändern', () => { D.m = D.m ? 0 : 1; fertig(); });
      for (const [k, name] of namen) { const g = this.regel(name), on = da.some(o => this.schl(o.name) === k) ? 'Gerade online. ' : ''; row(`${g === 1 ? '✅' : g === 0 ? '⛔' : '👤'} ${name}: ${g === 1 ? 'darf immer rein' : g === 0 ? 'darf nie rein' : `wie alle anderen (${D.m ? 'nein' : 'ja'})`}`, `${on}Antippen zum Ändern`, () => { this.setze(name, g === undefined ? 1 : g === 1 ? 0 : undefined); fertig(); }); }
      if (!namen.size) n.append(el('p', 'text', 'Sobald andere Spieler online sind, kannst du hier für jeden einzeln entscheiden.')); }
    if (L.length) n.append(el('h3', '', `Dein Team, ${L.length} von ${Math.max(max, L.length)}`)); L.forEach((s, i) => { const t = STUFEN[s] || STUFEN[0], w = this.aus[i] - W.time; row(t.n, i >= max ? h ? 'Hat bei diesem Haus keinen Platz und wartet' : 'Wartet, bis du wieder ein Haus hast' : w > 0 ? `verletzt, in ${Math.ceil(w)} s zurück` : `${i < 2 ? 'Steht an der Tür' : 'Läuft Streife'}. Antippen zum Entlassen`, () => { S.close(); W.hud.dialog(`${t.n} entlassen?`, 'Das Geld bekommst du nicht zurück.', [['Entlassen', '', () => { L.splice(i, 1); this.aus.splice(i, 1); W.save(0); }], ['Behalten', '']]); }); });
    if (h) { n.append(el('h3', '', 'Anheuern')); STUFEN.forEach((t, s) => { const nein = L.length >= max || W.cash < t.p; row(`${t.n} · ${euro(t.p)}`, L.length >= max ? 'Alle Plätze sind besetzt' : W.cash < t.p ? `${t.t}. Dafür reicht dein Geld nicht` : t.t, () => { if (W.cash < t.p || L.length >= max) return; W.cash -= t.p; L.push(s); W.audio.coin(); W.save(0); W.hud.toast(`${t.n} bewacht ab jetzt dein Haus.`, 4); neu(); }, nein); }); }
  }
}
