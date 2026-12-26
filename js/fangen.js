// Fangen mit Mitspielern: Einer laedt ein und leitet das Spiel. Er rechnet allein, wer Faenger ist und wie lange, und schickt den Stand mit seiner Meldung mit.
// Wer mitmacht, meldet nur, bei wem. Gewonnen hat, wer am kuerzesten Faenger war.
import { dist2, fmtTime } from './util.js';
const LANG = 180, WARTEN = 16, VORSPRUNG = 5, SCHUTZ = 3, HAUS = 7, SCHLUSS = 9, MAX = 8, $ = s => document.querySelector(s), jetzt = () => performance.now();
const zahl = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
export class Fangen {
  constructor(W) { this.W = W; this.S = null; this.bei = null; this.t = 0; this.marks = []; }
  /** laeuft gerade ein Spiel oder eine Einladung? */
  get an() { return !!(this.S || this.bei); }
  get ich() { return this.W.net.me; }
  frei() { const W = this.W; return !W.title && !W.mis.cur && !W.side.street.r && !W.job && !W.liefer.d && !W.rund?.d && !W.wett?.an; }
  name(id) { return id === this.ich ? 'Du' : this.W.net.map.get(id)?.name || 'Jemand'; }
  // ---- Leiter
  laden() {
    const W = this.W, N = W.net, L = N.others.filter(o => !(o.f & 1)).slice(0, MAX - 1); if (this.an) return; if (!this.frei()) return W.hud.toast('Du hast gerade zu tun.', 3); if (!L.length) return W.hud.toast('Gerade hat niemand Zeit zum Spielen.', 3);
    this.S = { nr: 1 + Math.floor(Math.random() * 1e6), ph: 'ruf', t: WARTEN, F: null, D: new Map([[this.ich, this.neu()]]), offen: new Set(L.map(o => o.id)), schutz: 0 }; for (const o of L) N.note(`f:${o.id}:${this.S.nr}`); N.send(true); W.hud.toast(`Einladung an ${L.length === 1 ? L[0].name : L.length + ' Spieler'} geschickt`, 3);
  }
  neu() { return { s: 0, weg: 0, haus: 0 }; }
  /** Antwort auf eine Einladung */
  antwort(o, nr, ja) { const S = this.S; if (!S || S.nr !== nr || S.ph !== 'ruf' || !S.offen.delete(o.id)) return; if (ja) S.D.set(o.id, this.neu()); this.W.hud.toast(ja ? `${o.name} spielt mit` : `${o.name} möchte gerade nicht`, 3); }
  leiten(dt) {
    const S = this.S, W = this.W, N = W.net; S.t -= dt; S.schutz -= dt;
    if (S.ph === 'ruf') { if (S.t > 0 && S.offen.size) return; if (S.D.size < 2) { this.S = null; W.hud.toast('Niemand macht beim Fangen mit.', 3); return; } const L = [...S.D.keys()]; S.F = L[Math.random() * L.length | 0]; S.ph = 'los'; S.t = VORSPRUNG; return; }
    if (S.ph === 'los') { if (S.t > 0) return; S.ph = 'lauf'; S.t = LANG; } if (S.ph === 'ende') { if (S.t <= 0) this.S = null; return; }
    for (const [id, d] of S.D) { if (id === this.ich) continue; const o = N.map.get(id); if (o?.live && !(o.f & 33) && o.fb === this.ich) d.weg = 0; else if ((d.weg += dt) > 6) { S.D.delete(id); W.hud.toast(`${o?.name || 'Ein Spieler'} ist nicht mehr dabei`, 3); } }
    if (S.D.size < 2) { this.S = null; W.hud.toast('Das Fangen ist vorbei, niemand ist mehr da.', 4); return; } if (!S.D.has(S.F)) { this.faenger([...S.D.keys()][Math.random() * S.D.size | 0]); }
    const orte = new Map(); for (const id of S.D.keys()) { const p = this.ort(id); if (p) orte.set(id, p); } const f = orte.get(S.F); S.D.get(S.F).s += dt;
    if (f && !f.tot && S.schutz <= 0) for (const [id, p] of orte) if (id !== S.F && !p.tot && Math.abs(p.y - f.y) < 2.6 && dist2(p.x, p.z, f.x, f.z) < (p.auto && f.auto ? 4.6 : p.auto || f.auto ? 3.4 : 1.9)) { this.faenger(id); break; }
    /* wer sich zu lange im Haus versteckt, faengt */ for (const [id, p] of orte) { const d = S.D.get(id); d.haus = p.y > 550 && id !== S.F ? d.haus + dt : 0; if (d.haus > HAUS) { d.haus = 0; this.faenger(id); break; } }
    if (S.t <= 0) { S.ph = 'ende'; S.t = SCHLUSS; }
  }
  faenger(id) { this.S.F = id; this.S.schutz = SCHUTZ; }
  ort(id) { const W = this.W, P = W.player; if (id === this.ich) return { x: P.x, y: P.y, z: P.z, auto: !!P.car, tot: P.dead || !!W.resp }; const o = W.net.map.get(id), b = o?.buf[o.buf.length - 1]; return b && { x: b.x, y: b.y, z: b.z, auto: !!(b.c || o.ride), tot: !!(o.f & 16) }; }
  // ---- Meldungen: 'l' leitet, 'm' macht mit. Fremdes wird nur in festen Grenzen uebernommen
  pack() { const S = this.S; if (S) { const L = [...S.D]; return ['l', S.nr, S.ph, Math.ceil(S.t), S.F, L.map(e => e[0]), L.map(e => Math.round(e[1].s)), S.schutz > 0 ? 1 : 0]; } return this.bei ? ['m', this.bei] : null; }
  lesen(o, q) {
    o.fb = null; o.fl = null; if (!Array.isArray(q)) return; if (q[0] === 'm') { if (typeof q[1] === 'string') o.fb = q[1].slice(0, 80); return; }
    if (q[0] !== 'l' || !Array.isArray(q[5]) || !Array.isArray(q[6]) || !['ruf', 'los', 'lauf', 'ende'].includes(q[2])) return; const L = q[5].slice(0, MAX).filter(i => typeof i === 'string'); o.fl = { nr: zahl(q[1], 0, 1e7) | 0, ph: q[2], t: zahl(q[3], 0, 999), F: L.includes(q[4]) ? q[4] : null, L: L.map((id, i) => ({ id, s: zahl(q[6][i], 0, 999) })), schutz: q[7] ? 1 : 0 };
  }
  /** jemand laedt mich ein */
  gefragt(o, nr) {
    const W = this.W, N = W.net, ant = ja => { N.note(`e:${o.id}:${nr}:${ja ? 1 : 0}`); N.send(true); }; if (!this.frei() || this.an || W.hud.frageAn || W.player.dead) return ant(0);
    W.audio.click(); W.hud.frage(`${o.name} möchte mit dir Fangen spielen`, WARTEN - 2, ja => { if (ja && (this.an || !this.frei())) ja = false; ant(ja ? 1 : 0); if (!ja) return; this.bei = o.id; this.still = 0; if (o.x_ !== undefined && dist2(o.x_, o.z_, W.player.x, W.player.z) > 90) W.visit(o); W.hud.toast('Du spielst mit. Gleich geht es los.', 3); });
  }
  raus(t = 'Du spielst nicht mehr mit.') { if (!this.an) return; this.S = null; this.bei = null; this.stand = null; this.marks = []; this.zeig(null); if (t) this.W.hud.toast(t, 3); }
  /** gehoeren wir beide zum selben Spiel? Dann tun wir uns nicht weh */
  mit(o) { return !!this.stand && this.stand.ph !== 'ende' && this.stand.L.some(e => e.id === o.id); }
  update() {
    const n = jetzt(), dt = Math.min(1, (n - (this.vor ?? n)) / 1000); this.vor = n; if (!this.an) { if (this.stand) { this.stand = null; this.marks = []; this.zeig(null); } return; } const W = this.W, P = W.player; if (W.title) return this.raus(''); if (W.mis.cur) return this.raus();
    if (this.S) { this.leiten(dt); const S = this.S; if (!S) { this.raus(''); return; } this.nimm({ nr: S.nr, ph: S.ph, t: S.t, F: S.F, L: [...S.D].map(([id, d]) => ({ id, s: Math.round(d.s) })), schutz: S.schutz > 0 ? 1 : 0 }); }
    else { const o = W.net.map.get(this.bei), s = o?.live ? o.fl : null; if (s && (s.ph === 'ruf' || s.L.some(e => e.id === this.ich))) { this.still = 0; this.nimm(s); } else if ((this.still = (this.still || 0) + dt) > (this.stand?.ph === 'ende' ? .5 : 6)) return this.raus(this.stand?.ph === 'ende' ? '' : 'Das Fangen ist zu Ende.'); }
    const s = this.stand; this.marks = []; if (!s) return; if (s.F && s.ph !== 'ende') { const p = this.ort(s.F); if (p && dist2(p.x, p.z, P.x, P.z) < 250) { const h = s.F === this.ich ? P : W.net.map.get(s.F).h || p; this.marks.push({ x: h.x, y: h.y, z: h.z }); } if (s.F === this.ich) P.stam = 1; /* der Faenger wird nicht muede */ }
    if ((this.ut = (this.ut || 0) - dt) < 0) { this.ut = .2; this.zeig(s); }
  }
  /** neuer Stand: was sich geaendert hat, sagen */
  nimm(s) {
    const a = this.stand, W = this.W, H = W.hud, ich = s.F === this.ich; this.stand = s; if (s.F && s.F !== a?.F && s.ph !== 'ende') { if (ich) { H.toast(s.ph === 'los' ? 'Du bist der erste Fänger! Lass den anderen fünf Sekunden Vorsprung.' : 'Du bist jetzt der Fänger! Berühre jemanden.', 4); W.audio.alert(); } else { H.toast(a?.F === this.ich ? `Gefangen! ${this.name(s.F)} ist dran, lauf weg!` : `${this.name(s.F)} ist der Fänger, lauf weg!`, 4); W.audio.good(); } }
    if (s.ph === 'lauf' && a?.ph === 'los') { H.count('Los!'); W.audio.good(); }
    if (s.ph === 'ende' && a && a.ph !== 'ende') { const L = this.liste(s), i = L.findIndex(e => e.id === this.ich); if (i < 0) return; const platz = L.findIndex(e => e.s === L[i].s), g = platz ? 150 : 400; W.cash += g; W.earn(platz ? 50 : 100); H.banner(platz ? `Platz ${platz + 1}` : 'Sieg', `Fangen · ${g} €`); platz ? W.audio.good() : W.audio.passed(); W.save(); }
  }
  liste(s) { return [...s.L].sort((a, b) => a.s - b.s); }
  zeig(s) {
    const W = this.W, e = W.evt.tafel(!!s); if (!e || !s) return; const [b, i, sp, ol] = e.children, F = s.F; b.textContent = 'Fangen'; i.textContent = s.ph === 'ende' ? 'vorbei' : s.ph === 'ruf' ? '' : fmtTime(s.t); sp.textContent = s.ph === 'ruf' ? 'Warte auf die anderen' : s.ph === 'ende' ? 'Am kürzesten Fänger war' : s.ph === 'los' ? 'Gleich geht es los' : F === this.ich ? (s.schutz ? 'Du bist dran, gleich darfst du fangen' : 'Du bist der Fänger!') : `${this.name(F)} fängt${s.schutz ? ' gleich' : ''}`;
    const L = this.liste(s).slice(0, 4), key = 'f' + s.ph + F + L.map(e => e.id + e.s + this.name(e.id)).join(); if (key === W.evt.lk) return; W.evt.lk = key; ol.textContent = ''; if (s.ph !== 'ruf') for (const o of L) { const li = document.createElement('li'), n = document.createElement('u'), z = document.createElement('s'); n.textContent = this.name(o.id); const c = W.net.map.get(o.id)?.col; if (c) n.style.color = c; if (o.id === this.ich) li.className = 'ich'; z.textContent = `${o.s} s`; li.append(n, z); ol.append(li); }
  }
}
