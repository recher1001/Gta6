import { JETS } from './jets.js';
import { clamp, dist2, hex } from './util.js';
import * as M from './world_map.js';
import { P as L } from './city.js';
import { Car, SPEC } from './vehicles.js';
import { ARMS } from './arms.js';
import { SCHLOSS } from './schloss.js';
import { VILLA } from './villa.js';
// Laeden: Autohaus, Kleidung, Waffen und Haeuser. Alles wird vor dem Kauf im Spiel selbst gezeigt und bleibt gespeichert.
const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; }, euro = v => Math.round(v).toLocaleString('de-DE') + ' €', css = c => '#' + c.toString(16).padStart(6, '0');
const AUTOS = [['compact', 900, 'Klein, wendig, zuverlässig'], ['van', 1900, 'Viel Platz, wenig Eile'], ['sedan', 2900, 'Bequem durch die Stadt'], ['pickup', 4200, 'Zieht dich aus jedem Acker'], ['suv', 5200, 'Schwer und unaufhaltsam'], ['gelaende', 7800, 'Fährt dorthin, wo keine Straße ist'], ['muskel', 9600, 'Langer Bug, lautes Herz, breite Reifen'], ['limo', 11500, 'Fährt vor wie ein Minister'], ['sport', 14000, 'Der schnellste Wagen der Insel']];
const LACK = [[0xb4231c, 'Rot'], [0xd9902a, 'Safran'], [0xe6e2d8, 'Weiß'], [0x23262a, 'Schwarz'], [0x8f979c, 'Silber'], [0x1f5f86, 'Meerblau'], [0x2c5b3c, 'Tannengrün'], [0x5a2f7a, 'Violett'], [0x1aa39a, 'Türkis'], [0xc95f8a, 'Koralle']];
const STOFF = [[0, 'Original', 0], [0xe9e4d8, 'Leinen', 70], [0x17191c, 'Schwarz', 90], [0xa8231f, 'Rot', 90], [0x1e4a78, 'Marine', 90], [0xd58a2b, 'Safran', 110], [0x2f5d43, 'Oliv', 110], [0x6f7c86, 'Grau', 70], [0x1c948c, 'Türkis', 130], [0x7a3f8c, 'Violett', 130], [0xe07a94, 'Rosa', 130], [0x8b5a3a, 'Leder', 260]];
const DAZU = [[1, 'Kappe', 120], [2, 'Sonnenbrille', 180], [4, 'Rucksack', 240], [8, 'Strickmütze', 90], [16, 'Schal', 60]];
/** Haeuser: Preis, Tuer, Blick */
/** Papiere fuer einen gefundenen Wagen: ein Fuenftel des Neupreises; null, wenn er sich nicht behalten laesst */
export const papiere = c => { const a = !c.own && !c.cop && AUTOS.find(q => q[0] === c.kind); return a ? Math.round(a[1] / 50) * 10 : null; };
export const HAEUSER = [
  { id: 'dach', n: 'Dachzimmer in der Altstadt', t: 'Klein, laut und mittendrin', p: 2500, x: -315, z: 208.6 },
  { id: 'loft', n: 'Loft in der Neustadt', t: 'Große Fenster, kurze Wege', p: 8000, x: 315, z: 138.6 },
  { id: 'meer', n: 'Wohnung am Safranstrand', t: 'Frühstück mit Meerblick', p: 18000, x: 225, z: 402, d: -1 },
  { id: 'hof', n: 'Finca im Zitronenhain', t: 'Ruhe, Schatten und ein eigener Hof', p: 26000, hof: 1 },
  { id: 'firn', n: 'Berghütte in Hochfirn', t: 'Kamin, Schnee vor der Tür, Piste ums Eck', p: 32000, x: -56.8, z: -1124, mitte: [-66, -1124] },
  { id: 'strand', n: 'Strandhaus an der Ostküste', t: 'Veranda, Garten und das Meer vor der Tür', p: 14000, sied: ['c', 583, 148] },
  { id: 'finca', n: 'Finca an der Küstenstraße', t: 'Dicke Mauern, Bogengang und Olivenbäume', p: 21000, sied: ['b', -583, 103] },
  { id: 'mangrove', n: 'Haus am Mangrovenweg', t: 'Still gelegen auf der Isla Sombra', p: 16000, sied: ['c', -1195, -352] },
  { id: 'scheune', n: 'Schwarzes Haus im Norden', t: 'Holz, Glas und eine eigene Garage', p: 30000, sied: ['d', 461, -433] },
  { id: 'klippe', n: 'Architektenhaus an der Klippe', t: 'Zwei Etagen, Pool und viel Glas', p: 45000, sied: ['a', -590, -134] },
  { id: 'nova', n: 'Penthouse in Brisa Nova', t: 'Die Westinsel liegt dir zu Füßen', p: 50000, nova: 1 },
  { id: 'villa', n: 'Villa Vulkan', t: 'Ganz oben am Berg, mit Pool und Blick übers Meer', p: 120000, x: VILLA.x, z: VILLA.z - 7.4, d: -1, mitte: [VILLA.x + 6, VILLA.z + 30, 34, 13] },
  { id: 'schloss', n: 'Residenz Firnhorn', t: 'Bergschloss auf dem Gipfel: Festhalle, Kino, Hallenbad, Landeplatz', p: 350000, x: SCHLOSS.x, z: SCHLOSS.z + 18, d: -1, mitte: [SCHLOSS.x, SCHLOSS.z + 8, 34, 15, 50] }
];
const T = { auto: ['Riva Motors', 'Autohaus', 'A', '#ffb35c'], kleid: ['Nodo', 'Kleidung', 'N', '#e79be0'], waffe: ['Eisen und Meer', 'Waffen und Schutz', 'E', '#ff8a7a'], haus: ['', 'Haus', 'H', '#9fd86b'], flug: ['Kaldera Air', 'Jets', 'J', '#7fd0ff'] };
export class Laden {
  constructor(W) {
    this.W = W; this.on = null; const n = el('div', 'hide'); n.id = 'laden'; document.getElementById('ui').append(n); this.n = n; const B = M.TOWNS[1], bx = (B.XS[1] + B.XS[2]) / 2, bz = B.ZS[2] + 8.6;
    const ort = (typ, x, z, o = {}) => { const p = { x, z }; M.pushOut(p, .5, M.groundH(x, z) + .1, M.groundH(x, z) + 1.7); W.shops.push({ x: p.x, z: p.z, k: T[typ][2], typ, n: T[typ][0], u: T[typ][1], c: T[typ][3], d: 1, ...o }); };
    ort('auto', 225, 208.6); ort('kleid', -225, 278.6); ort('kleid', -31, -1172); ort('waffe', -135, 402, { d: -1 }); ort('kleid', bx, bz); ort('auto', bx + 60, bz);
    ort('flug', -1151, M.STRIP.z - 31.6, { d: -1 });
    for (const h of HAEUSER) { let x = h.x, z = h.z; if (h.hof) { const f = M.FARMS[0]; x = f.x + 9; z = f.z + 3.4; } if (h.nova) { x = bx - 60; z = bz; } if (h.sied && !h.vorn) continue; ort('haus', x, z, { h, n: h.n, d: h.d || 1, q: h.q }); }
    addEventListener('keydown', e => { if (this.on && e.code === 'Escape') this.close(); });
  }
  load(S, neu) { const W = this.W; W.safe = neu ? 0 : Math.max(0, +S.safe || 0); W.autos = neu ? [] : Array.isArray(S.autos) ? S.autos.filter(a => SPEC[a?.kind] && Array.isArray(a.col)) : S.own ? [S.own] : []; W.own = W.autos[clamp(S.ownI | 0, 0, 99)] || W.autos[0] || null; const k = !neu && S.kleid || {}; W.kleid = { o: k.o | 0, u: k.u | 0, acc: k.acc | 0, hat: Array.isArray(k.hat) ? k.hat : [] }; W.haus = new Set(neu ? [] : S.haus || []); W.home = !neu && W.haus.has(S.home) ? S.home : null; W.flug = {}; if (!neu) for (const q in JETS) if (Array.isArray(S.flug?.[q]?.col)) W.flug[q] = { col: S.flug[q].col.slice(0, 3).map(v => clamp(+v || 0)) }; W.player.west = neu ? 0 : clamp(+S.west || 0, 0, 100); W.player.wear(W.av); }
  store() { const W = this.W; return { safe: W.safe || 0, autos: W.autos || [], ownI: Math.max(0, (W.autos || []).indexOf(W.own)), kleid: W.kleid, haus: [...(W.haus || [])], home: W.home, flug: W.flug || {}, west: Math.round(W.player.west || 0) }; }
  /** Wagen mit seinem Ausbau auf die Strasse stellen */
  bau(o, x, z, yaw) { const c = new Car(o.kind, x, z, yaw, [...o.col]), t = o.tune | 0; if (t) c.s = { ...c.s, acc: c.s.acc * (1 + .12 * t), top: c.s.top * (1 + .06 * t), grip: c.s.grip * (1 + .05 * t) }; return c; }
  home() { const h = HAEUSER.find(h => h.id === this.W.home); return h && this.W.shops.find(s => s.h === h); }
  open(typ, s) {
    const W = this.W, P = W.player; if (W.mis.cur || W.side.street.r || W.job || W.resp || W.title || P.dead) return W.hud.toast('Gerade nicht, du hast zu tun.'); if (W.act.level) return W.hud.toast('Erst die Inselwacht abhängen, dann einkaufen.'); if (typ === 'kleid' && P.car) return W.hud.toast('Steig zum Umziehen erst aus.');
    this.on = typ; this.s = s || null; this.i = 0; this.farbe = LACK[0][0]; this.teil = 'o'; W.hud.pages.show('laden'); W.control = false; P.god = true; P.vx = P.vz = 0; W.hud.hint(null); this.t0 = W.time; this.zeig(); this.kamera();
  }
  close() {
    const W = this.W, P = W.player; if (!this.on) return; if (this.wagen) { W.cars.remove(this.wagen); this.wagen = null; } P.wear(W.av); this.on = null; W.cam3.cine = null; W.cam3.snap(); W.control = true; P.god = false; W.hud.pages.close(); W.save(0);
  }
  zahle(p, f) { const W = this.W; if (W.cash < p) { W.audio.bad?.(); W.hud.toast(`Dir fehlen noch ${euro(p - W.cash)}.`); return; } W.cash -= p; f(); W.audio.coin(); W.audio.good(); W.save(); this.zeig(); }
  // ---- Blick
  kamera() {
    const W = this.W, P = W.player, k = this, a = () => W.time - k.t0; let c = null;
    if (this.on === 'auto') c = { from: () => { const q = k.wagen || P, w = (q.yaw || 0) + .75 + Math.sin(a() * .16) * 1.15; return [q.x + Math.sin(w) * 5.6, q.y + 1.35, q.z + Math.cos(w) * 5.6]; }, look: () => { const q = k.wagen || P; return [q.x, q.y + .5, q.z]; }, fov: 42 };
    if (this.on === 'flug') { const j = () => JETS[Object.keys(JETS)[k.i]] || JETS.jet; c = { from: () => { const J = j(), w = J.yaw + (J.yaw ? .7 : .55) + Math.sin(a() * .13) * (J.yaw ? 1.2 : .7); return [J.x + Math.sin(w) * J.r, M.STRIP.y + 3.1, J.z + Math.cos(w) * J.r]; }, look: () => { const J = j(); return [J.x, M.STRIP.y + 1.5, J.z]; }, fov: 44 }; }
    if (this.on === 'kleid') { const y = P.yaw; c = { from: () => { const w = y + Math.sin(a() * .22) * .7, d = k.teil === 'u' ? 2.7 : k.teil === 'd' ? 1.9 : 2.3; return [P.x + Math.sin(w) * d, P.y + (k.teil === 'u' ? 1 : 1.45), P.z + Math.cos(w) * d]; }, look: () => [P.x, P.y + (k.teil === 'u' ? .8 : 1.22), P.z], fov: 40 }; }
    if (this.on === 'waffe') { const y = P.yaw; c = { from: () => [P.x + Math.sin(y + .7) * 2.1, P.y + 1.5, P.z + Math.cos(y + .7) * 2.1], look: () => [P.x, P.y + 1.15, P.z], fov: 38 }; }
    if (this.on === 'haus') c = { from: () => { const s = k.blick(), w = Math.sin(a() * .1) * .35, d = s.d || 1, g = M.groundH(s.x, s.z); const m = s.h.mitte, V = s.h.vorn; if (V) return [V[0][0] + (V[1][0] - V[0][0]) * (w + .35) / .7, g + 4.6, V[0][1] + (V[1][1] - V[0][1]) * (w + .35) / .7]; return m ? [m[0] + (m[2] || 21) + Math.sin(a() * .1) * 5, g + (m[3] || 6), m[1] + (m[4] || 0) + Math.cos(a() * .1) * 12] : s.h?.hof ? [s.x - 9 + Math.sin(a() * .08) * 27, g + 9, s.z - 9 + Math.cos(a() * .08) * 27] : [s.x + 13 * Math.cos(w), g + 5.2, s.z - d * (15 + 5 * Math.sin(w))]; }, look: () => { const s = k.blick(), g = M.groundH(s.x, s.z); const m = s.h.mitte; return m ? [m[0], g + 3.6, m[1]] : s.h?.hof ? [s.x - 9, g + 3, s.z - 9] : [s.x - 1, g + 7, s.z + (s.d || 1) * 6]; }, fov: 46 };
    // Tafel links: Motiv in die freie rechte Haelfte ruecken
    if (c) { const f = c.from, l = c.look, br = innerWidth, k = clamp(Math.min(400, br * .44) / br) * .5; W.cam3.cine = { t: 0, d: 1, hand: .004, ...c, look: () => { const a = f(), b = l(), dx = b[0] - a[0], dz = b[2] - a[2], q = Math.tan(c.fov * Math.PI / 360) * W.cam.aspect * 2 * k * .8; return [b[0] + dz * q, b[1], b[2] - dx * q]; } }; }
  }
  blick() { const H = this.W.shops.filter(s => s.typ === 'haus'); return H[this.i % H.length]; }
  /** Vorfuehrwagen am Strassenrand */
  stell(o) {
    const W = this.W, P = W.player; if (!this.platz) { let b = null, bd = 1e9; const s = this.s || P; for (const l of M.lanes) for (let q = 4; q < l.len - 4; q += 4) { const t = {}; M.laneAt(l, q, t); const d = dist2(t.x, t.z, s.x, s.z); if (d > 4 && d < bd) { bd = d; b = t; } } this.platz = b || { x: P.x + 4, z: P.z, yaw: 0 }; }
    const p = this.platz; if (this.wagen) W.cars.remove(this.wagen); for (const c of [...W.cars.list]) if (!c.rp && c !== P.car && dist2(c.x, c.z, p.x, p.z) < 7.5) W.cars.remove(c); const c = this.wagen = W.cars.add(this.bau(o, p.x, p.z, p.yaw)); c.mode = 'parked'; c.keep = c.locked = 1; c.lights = W.night > .28 ? 1 : 0;
  }
  // ---- Tafel
  zeig() {
    const W = this.W, n = this.n, on = this.on; if (!on) return; const sc = n.querySelector('.lwahl')?.scrollTop || 0; n.textContent = ''; const kopf = el('div', 'lkopf'); kopf.append(el('h2', 'wort', on === 'haus' ? 'Häuser' : T[on][0]), el('b', '', euro(W.cash))); const zu = el('button', 'lzu', 'Fertig'); zu.type = 'button'; zu.onclick = () => { W.audio.click(); this.platz = null; this.close(); }; const wahl = el('div', 'lwahl'), fuss = el('div', 'lfuss'); n.append(kopf, wahl, fuss, zu); this['w_' + on](wahl, fuss); wahl.scrollTop = sc;
  }
  reihe(b, t, u, p, an, f) { const r = el('button', 'lrow' + (an ? ' an' : '')); r.type = 'button'; const s = el('span'); s.append(el('b', '', t)); if (u) s.append(el('small', '', u)); r.append(s, el('i', '', p)); r.onclick = () => { this.W.audio.click(); f(); }; b.append(r); return r; }
  farben(b, F, an, f, besitz) { const g = el('div', 'lfarb'); for (const [c, n, p] of F) { const k = el('button', (c === an ? 'an' : '') + (besitz?.(c) ? ' mein' : '')); k.type = 'button'; k.style.background = c ? css(c) : 'linear-gradient(135deg,#7c8790 50%,#c9d0d4 50%)'; k.setAttribute('aria-label', n); k.title = p ? `${n}, ${euro(p)}` : n; k.onclick = () => { this.W.audio.click(); f(c, n, p); }; g.append(k); } b.append(g); }
  kauf(b, t, u, f, aus) { const k = el('button', 'lkauf'); k.type = 'button'; k.append(el('b', '', t)); if (u) k.append(el('small', '', u)); k.disabled = !!aus; k.onclick = f; b.append(k); return k; }
  balken(b, s) { const g = el('dl', 'lwerte'); for (const [n, v] of [['Tempo', s.top / 64], ['Antrieb', s.acc / 15], ['Halt', s.grip / 15]]) { const d = el('dd'), i = el('i'); i.style.width = clamp(v) * 100 + '%'; d.append(i); g.append(el('dt', '', n), d); } b.append(g); }
  w_auto(b, f) {
    const W = this.W, mein = W.autos; mein.length && b.append(el('h3', '', 'Deine Garage')); mein.forEach((o, i) => this.reihe(b, SPEC[o.kind].n + (o.tune ? ` · Stufe ${o.tune}` : ''), W.cars.list.some(c => c.auto === o && c.own) ? 'Steht draußen bereit' : 'In deiner Garage', '', this.i === -1 - i, () => { this.i = -1 - i; this.zeig(); })); b.append(el('h3', '', 'Neu kaufen')); AUTOS.forEach(([k, p, t], i) => this.reihe(b, SPEC[k].n, t, euro(p), this.i === i, () => { this.i = i; this.zeig(); }));
    const key = this.i + ':' + this.farbe + ':' + mein.length; if (this.i >= 0) { const [k, p] = AUTOS[this.i]; if (this.key !== key || !this.wagen) { this.key = key; this.stell({ kind: k, col: hex(this.farbe) }); } this.balken(f, SPEC[k]); this.farben(f, LACK, this.farbe, c => { this.farbe = c; this.zeig(); }); this.kauf(f, 'Kaufen', euro(p), () => this.zahle(p, () => { const o = { kind: k, col: hex(this.farbe), tune: 0 }; mein.push(o); W.own = o; this.i = -mein.length; W.hud.toast(mein.length > 1 ? `${SPEC[k].n} gekauft. Du hast jetzt ${mein.length} Autos, such dir im Handy eins aus.` : `${SPEC[k].n} gekauft. Ruf ihn jederzeit mit dem Handy.`, 6); })); }
    else { const o = mein[-1 - this.i]; if (!o) { this.i = 0; return this.zeig(); } const kk = key + (o.tune | 0) + o.col; if (this.key !== kk || !this.wagen) { this.key = kk; this.stell(o); } this.balken(f, this.wagen.s); this.farben(f, LACK, 0, c => this.zahle(300, () => { o.col = hex(c); }), null); f.append(el('small', 'lhin', 'Neue Farbe: 300 €')); const t = o.tune | 0, p = Math.round((AUTOS.find(a => a[0] === o.kind)?.[1] || 5000) * .3 * (t + 1) / 100) * 100; if (t < 3) this.kauf(f, `Motor auf Stufe ${t + 1}`, euro(p), () => this.zahle(p, () => { o.tune = t + 1; })); this.kauf(f, 'Hier einsteigen', '', () => { W.own = o; const c = this.wagen; this.wagen = null; this.platz = null; for (const q of [...W.cars.list]) if (q.own && q !== c && (q.auto === o || !W.autos.includes(q.auto))) W.cars.remove(q); c.locked = 0; c.own = c.free = c.keep = 1; c.auto = o; this.close(); W.later(.05, () => { if (!W.player.car) W.player.enter(c); }); }); }
  }
  /** Jet: kaufen, umlackieren, einsteigen */
  w_flug(b, f) {
    const W = this.W, arten = Object.keys(JETS), k = arten[this.i] || arten[0], J = JETS[k], mein = W.flug[k], lack = mein ? mein.col : this.jl === k ? hex(this.farbe) : J.col;
    if (!this.wagen || this.wagen.kind !== k) { if (this.wagen) { this.wagen.locked = 0; this.wagen.klau = W.flug[this.wagen.kind] ? 0 : 1; this.wagen.col = [...(W.flug[this.wagen.kind]?.col || JETS[this.wagen.kind].col)]; this.wagen = null; } for (const c of [...W.cars.list]) if ((c.kind === k || dist2(c.x, c.z, J.x, J.z) < 9) && !c.rp && c !== W.player.car && dist2(c.x, c.z, -1150, M.STRIP.z) < 420) W.cars.remove(c); this.wagen = W.cars.add(new Car(k, J.x, J.z, J.yaw, [...lack])); this.wagen.free = this.wagen.keep = this.wagen.locked = 1; } this.wagen.col = [...lack];
    arten.forEach((q, i) => this.reihe(b, SPEC[q].n, W.flug[q] ? 'Gehört dir und steht hier bereit' : JETS[q].t, W.flug[q] ? '' : euro(JETS[q].p), q === k, () => { this.i = i; this.zeig(); })); b.append(el('p', 'text', 'Vollgas auf der Piste, dann ziehen. Zum Landen Gas weg und bremsen.'));
    { const s = SPEC[k], g = el('dl', 'lwerte'); for (const [n, v] of [['Tempo', s.top / 165], ['Antrieb', s.acc / 40], ['Wendig', (s.rr || 1) / 1.3]]) { const d = el('dd'), i = el('i'); i.style.width = clamp(v) * 100 + '%'; d.append(i); g.append(el('dt', '', n), d); } f.append(g); }
    this.farben(f, LACK, mein || this.jl !== k ? 0 : this.farbe, c => { if (mein) this.zahle(900, () => { mein.col = hex(c); }); else { this.farbe = c; this.jl = k; this.zeig(); } });
    if (!mein) return void this.kauf(f, `${SPEC[k].n} kaufen`, euro(J.p), () => this.zahle(J.p, () => { W.flug[k] = { col: [...lack] }; W.earn(120); W.hud.toast(`Der ${SPEC[k].n} gehört dir. Er wartet ab jetzt immer am Flugplatz.`, 5); })); f.append(el('small', 'lhin', 'Neue Farbe: 900 €')); this.kauf(f, 'Einsteigen', '', () => { const c = this.wagen; this.wagen = null; c.locked = c.klau = 0; c.free = 1; this.close(); W.later(.05, () => { if (!W.player.car) W.player.enter(c); }); });
  }
  w_kleid(b, f) {
    const W = this.W, K = W.kleid, P = W.player, v = this.vor ||= {}, tab = el('div', 'ltab'); for (const [k, t] of [['o', 'Oberteil'], ['u', 'Hose'], ['d', 'Dazu']]) { const q = el('button', this.teil === k ? 'an' : '', t); q.type = 'button'; q.onclick = () => { W.audio.click(); this.teil = k; this.vor = {}; this.zeig(); }; tab.append(q); } b.append(tab); const t = this.teil, zieh = (o, u, a) => { P.h.farbe = [o, u]; P.h.acc = a; };
    if (t === 'd') { zieh(K.o, K.u, K.acc | (v.d || 0)); DAZU.forEach(([m, n, p]) => { const hat = K.hat.includes('d' + m); this.reihe(b, n, hat ? K.acc & m ? 'Trägst du gerade' : 'Gehört dir' : 'Neu', hat ? '' : euro(p), v.d === m || !v.d && K.acc & m, () => { if (hat) { K.acc ^= m; v.d = 0; W.save(0); } else v.d = m; this.zeig(); }); }); const d = DAZU.find(q => q[0] === v.d); if (d) this.kauf(f, `${d[1]} kaufen`, euro(d[2]), () => this.zahle(d[2], () => { K.hat.push('d' + d[0]); K.acc |= d[0]; v.d = 0; })); return; }
    const jetzt = K[t] ? K[t] - 1 : 0, c = v[t] ?? jetzt, S = STOFF.find(q => q[0] === c) || STOFF[0], hat = !S[0] || K.hat.includes(t + S[0]); zieh(t === 'o' ? c && c + 1 : K.o, t === 'u' ? c && c + 1 : K.u, K.acc); this.farben(b, STOFF, c, q => { v[t] = q; if (!q || K.hat.includes(t + q)) { K[t] = q ? q + 1 : 0; W.save(0); } this.zeig(); }, q => K.hat.includes(t + q)); b.append(el('p', 'text', `${S[1]}${hat ? ', gehört dir' : ''}`)); if (!hat) this.kauf(f, `${t === 'o' ? 'Oberteil' : 'Hose'} in ${S[1]}`, euro(S[2]), () => this.zahle(S[2], () => { K.hat.push(t + c); K[t] = c + 1; }));
  }
  w_waffe(b, f) {
    const W = this.W, P = W.player, L = ARMS.map((a, i) => [i, a]).filter(q => q[1].p).sort((x, y) => x[1].p - y[1].p), nL = L.length; L.forEach(([i, a], q) => { const hat = P.has(i), je = a.je || (a.rak ? 'Raketen' : 'Schuss'); this.reihe(b, hat && !a.nah && !a.wurf ? `${a.n}, Munition` : a.n, a.nah ? hat ? 'Gehört dir' : 'Braucht keine Munition' : hat ? `${a.pack} ${je}, du hast ${P.mags[i] | 0}` : `Mit ${a.pack} ${je}`, a.nah && hat ? '' : euro(hat ? a.m : a.p), this.i === q, () => { this.i = q; if (P.has(i)) P.weapon = i; this.zeig(); }); }); this.reihe(b, 'Leuchtpatronen', `12 Stück, du hast ${P.ammo}`, euro(60), this.i === nL, () => { this.i = nL; this.zeig(); }); this.reihe(b, 'Schutzweste', P.west > 0 ? `Noch ${Math.round(P.west)} % ganz` : 'Fängt drei Viertel jedes Treffers ab', euro(400), this.i === nL + 1, () => { this.i = nL + 1; this.zeig(); });
    if (this.i < nL) { const [i, a] = L[Math.max(0, this.i)], hat = P.has(i), m = hat ? a.m : a.p, g = el('dl', 'lwerte'); for (const [n, v] of [['Wucht', a.dmg * (a.no || 1) / 150], ['Tempo', .09 / a.cd], [a.nah || a.wurf ? 'Weite' : 'Genau', a.nah ? .08 : a.wurf ? .3 : 1 - (a.sp || 0) / .07]]) { const d = el('dd'), k = el('i'); k.style.width = clamp(v, .06, 1) * 100 + '%'; d.append(k); g.append(el('dt', '', n), d); } f.append(g); if (!(a.nah && hat)) this.kauf(f, hat ? a.wurf ? 'Nachkaufen' : 'Munition kaufen' : 'Kaufen', euro(m), () => this.zahle(m, () => { P.give(i, a.pack); P.weapon = i; })); }
    else if (this.i === nL) this.kauf(f, 'Patronen kaufen', euro(60), () => this.zahle(60, () => { P.ammo += 12; W.armed = true; })); else this.kauf(f, P.west >= 100 ? 'Weste ist ganz' : 'Weste anziehen', euro(400), () => this.zahle(400, () => { P.west = 100; }), P.west >= 100);
  }
  w_haus(b, f) {
    const W = this.W, H = W.shops.filter(s => s.typ === 'haus'); H.forEach((s, i) => this.reihe(b, s.h.n, W.haus.has(s.h.id) ? W.home === s.h.id ? 'Hier wohnst du' : 'Gehört dir' : s.h.t, W.haus.has(s.h.id) ? '' : euro(s.h.p), this.i === i, () => { this.i = i; this.zeig(); })); const s = this.blick(), h = s.h; if (!W.haus.has(h.id)) return void (dist2(s.x, s.z, W.player.x, W.player.z) < 12 && W.raum.art(s) && !W.raum.an && this.kauf(f, 'Besichtigen', 'Einmal hineinschauen', () => { this.close(); W.raum.rein(s); }), this.kauf(f, 'Haus kaufen', euro(h.p), () => this.zahle(h.p, () => { W.haus.add(h.id); W.home = h.id; W.earn(80); W.hud.toast('Willkommen zu Hause! Hier startest du ab jetzt.', 5); })));
    if (W.home !== h.id) this.kauf(f, 'Hier einziehen', 'Startpunkt beim Laden', () => { W.home = h.id; W.save(); this.zeig(); }); if (dist2(s.x, s.z, W.player.x, W.player.z) > 12) this.kauf(f, 'Nach Hause gehen', '', () => { this.close(); W.hud.fade(1, .35); W.later(.45, () => { W.player.leave(true); W.act.clear(); W.player.place(s.x, s.z, 0); W.cam3.snap(); W.hud.fade(0, .5); W.save(); }); }); else { const zeit = t => () => { this.close(); W.sleep(t); }; if (!W.net.others.length) { this.kauf(f, 'Bis morgens schlafen', '', zeit(7.5)); this.kauf(f, 'Bis abends schlafen', '', zeit(19.6)); } this.kauf(f, 'Ausruhen', 'Volle Gesundheit', () => { W.player.hp = 100; W.audio.good(); W.save(); }); }
  }
}
