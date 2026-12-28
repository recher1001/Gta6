// Zurufe: Passanten, Fahrer, Polizei, Gauner, Verkaeufer, Fahrgaeste und die Spielfigur selbst. Alle Saetze liegen als kleine Aufnahmen hintereinander in einer Datei
// und werden erst beim ersten Gebrauch entpackt; so kosten sie kaum Speicher.
import * as M from './world_map.js';
import { frisch, dist2, clamp } from './util.js';
const R = Math.random, LAUT = { polizei: 1.15, meute: 1.1, funk: 1.1, luft: 1.3, militaer: 1.15, angst: 1.1, klau: 1.1, gruss: .8, schnee: .8 }, WEIT = { polizei: 48, meute: 44, meute_f: 44, meute_auto: 40, meute_auto_f: 40, funk: 70, luft: 130, militaer: 60, angst: 42, klau: 40, gauner: 42, fahrer: 34, auto: 30 }, PAUSE = { gruss: 7, meute: 3.2, meute_f: 3.2, meute_auto: 5, meute_auto_f: 5, meute_ende: 6, meute_ende_f: 6, schnee: 7, rempel: 2, angst: 2.6, auto: 3, fahrer: 5, polizei: 3.6, funk: 12, luft: 16, militaer: 4, gauner: 5 };
/** was die Spielfigur sagt; die Nummer geht ueber das Netz, darum nur hinten anhaengen */
export const ICH = ['i_stern', 'i_weg', 'i_unfall', 'i_flug', 'i_geld', 'i_wasser', 'i_wrack', 'i_tuer', 'i_sport', 'i_drift', 'i_sprung', 'i_treff', 'i_aua', 'i_sieg', 'i_kauf', 'i_tempo', 'i_ab', 'i_boot', 'i_faul', 'i_hallo', 'i_ski', 'i_zorn', 'i_leer'];
export class Rufe {
  constructor(W) { this.W = W; this.ruh = {}; this.zul = []; this.frei = 0; this.v = {}; }
  async laden() { if (this.J || this.lad) return; this.lad = 1; try { const [j, b] = await Promise.all([fetch(frisch('assets/audio/rufe.json')).then(r => r.json()), fetch(frisch('assets/audio/rufe.mp3')).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })]); this.B = b; this.J = j; this.C = new Map(); } catch { this.lad = 0; this.spaet = this.W.time + 30; } }
  /** Satz aus einer Gruppe; h ist wer spricht (x, z, g), ohne h spricht die Spielfigur oder ein Funkgeraet. Liefert den Text oder null */
  sag(kat, h, o = {}) {
    const W = this.W, A = W.audio, T = W.time; if (this.J?.[kat + '_f'] && (W.player.h.g || 'f') === 'f') kat += '_f'; if (!this.J) { if (!(this.spaet > T)) this.laden(); return null; } if (!A.on || A.still() || A.vol.voc === 0 || W.title || W.mis.cine || A.vs || W.player.dead) return null; if (!o.vor && T < this.frei || T < (this.ruh[kat] || 0)) return null;
    const P = W.player, d = h ? dist2(h.x, h.z, P.x, P.z) : 0, w = WEIT[kat] || 24; if (d > w) return null; const g = o.g || h?.g || P.h.g || 'f', L = this.J[kat]; if (!L) return null; let q = L.filter(l => l[0] === g); if (!q.length) q = L; { const n = q.filter(l => !this.zul.includes(l[5])); if (n.length) q = n; } if (h && !q.some(l => l[1] === h.stimme) && h.stimme === undefined) h.stimme = q[R() * q.length | 0][1]; else if (h) { const n = q.filter(l => l[1] === h.stimme); if (n.length) q = n; } const l = q[R() * q.length | 0]; this.zul.push(l[5]); if (this.zul.length > 14) this.zul.shift();
    this.frei = T + l[4] + .5; this.ruh[kat] = T + l[4] + (PAUSE[kat] || 1); if (h?.anim !== undefined) h.talk = l[4] + .1; this.spiel(l, h, (LAUT[kat] || 1) * (h ? clamp(1 - (d - 3) / w, 0, 1) ** 1.5 : 1), kat); return l[5];
  }
  async spiel(l, h, v, kat) {
    const A = this.W.audio, c = A.c; let b = this.C.get(l[2]); if (!b) { try { b = await new Promise((ok, no) => c.decodeAudioData(this.B.slice(l[2], l[2] + l[3]), ok, no)); } catch { return; } this.C.set(l[2], b); if (this.C.size > 16) this.C.delete(this.C.keys().next().value); }
    if (A.vs || A.still()) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = v * (A.vol.voc ?? 1) * 1.55; let n = s; if (kat === 'funk' || kat === 'luft' || kat.startsWith('leitung')) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .75; n.connect(f); n = f; g.gain.value *= 1.7; } n.connect(g); if (h && c.createStereoPanner) { const k = this.W.cam.position, y = this.W.camDir, dx = h.x - k.x, dz = h.z - k.z, e = Math.hypot(dx, dz) || 1, p = c.createStereoPanner(); p.pan.value = clamp((dz * y.x - dx * y.z) / e, -1, 1) * -.65; g.connect(p); p.connect(A.out); } else g.connect(A.out); s.start(); this.cur = s;
  }
  hush() { try { this.cur?.stop(); } catch { } this.cur = null; }
  /** Zusammenstoss: der andere Fahrer schimpft, bei harten Stoessen man selbst */
  unfall(a, b, v) { const c = this.W.player.car; if (!c || c.fly || a !== c && b !== c) return; const o = a === c ? b : a; if (o?.driver && !o.cop && !o.meute && v > 1.5) this.W.later(.35, () => { if (o.hp > 0 && o.driver) this.sag('fahrer', { x: o.x, z: o.z, g: /^(juno|mara|f\d)$/.test(o.driver.type) ? 'f' : 'm', stimme: o.stimme ??= R() * 5 | 0 }); }); else if (v > 11 && R() < .4) this.W.later(.5, () => this.ich('i_unfall', 40)); if (this.W.job?.st === 'go' && v > 5) this.gast('schnell', 9); }
  ich(kat, pause = 30, vor) { if ((this.v[kat] || 0) > this.W.time || !vor && (this.v.ich || 0) > this.W.time) return; if (this.sag(kat, null)) { this.v[kat] = this.W.time + pause; this.v.ich = this.W.time + 7; const h = this.W.player.h; h.talk = 1.6; this.W.net?.rufen(ICH.indexOf(kat)); return 1; } }
  gast(kat, pause = 0) { const W = this.W; if ((this.v.gast || 0) > W.time && pause) return; this.v.gast = W.time + (pause || 14); return this.sag(kat, W.job?.wer ? { x: W.player.x, z: W.player.z, ...W.job.wer } : null, { vor: !pause }); }
  /** Verkaeufer im Laden */
  verkauf(kat) { if (kat === 'danke') this.W.later(2.2, () => this.ich('i_kauf', 120)); const P = this.W.player, h = this.W.raum.an?.leute?.[0]; return this.sag(kat, h || { x: P.x, z: P.z, g: 'f', stimme: 1 }, { vor: 1 }); }
  /** Bemerkungen der eigenen Figur zu dem, was sie gerade tut */
  figur(P, A, l) {
    const W = this.W, c = P.car, Z = this.z ||= {}; if (W.raum.an) { Z.c = c; return; }
    if (c !== Z.c) { Z.c = c; if (c) W.later(1.4, () => { if (P.car !== c) return; if (c.boat) this.ich('i_boot', 240); else if (!c.fly && c.s.top > 52) this.ich('i_sport', 200); }); }
    if (c) {
      const y = c.y - (M.groundH(c.x, c.z, c.y + .5) ?? 0); if (c.fly) { if (y > 14 && !Z.ab) { Z.ab = 1; this.ich('i_ab', 260); } else if (y < 2) Z.ab = 0; }
      else if (!c.boat) { const q = Math.abs(c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw)); Z.q = q > 5.5 && c.v > 11 && y < .8 ? (Z.q || 0) + .3 : 0; if (Z.q > 1.1) this.ich('i_drift', 45); if (y > 2.4 && c.v > 12) this.ich('i_sprung', 40); Z.t = c.v > 58 ? (Z.t || 0) + .3 : 0; if (Z.t > 2.5) this.ich('i_tempo', 150); if (c.horn && c.v < 3 && !c.siren && R() < .3) this.ich('i_zorn', 45); }
      Z.f = 0;
    } else { Z.q = Z.t = 0; Z.f = P.state === 'foot' && P.v < .2 && !(P.h.aim > 0) && !W.mis.cur ? (Z.f || 0) + .3 : 0; if (Z.f > 45) { Z.f = -40; this.ich('i_faul', 90); } if (P.state === 'ski' && Z.s !== 'ski') W.later(2, () => this.ich('i_ski', 90)); }
    Z.s = P.state; if (P.hp < (Z.hp ?? 100) - 7 && R() < .5) this.ich('i_aua', 14); Z.hp = P.hp;
    if (!l && !W.mis.cur && W.net?.others) for (const o of W.net.others) { const d = o.h?.show ? dist2(o.h.x, o.h.z, P.x, P.z) : 1e9; if (d > 40) o.gr = 0; else if (d < 7 && !o.gr) { o.gr = 1; this.ich('i_hallo', 25); } }
  }
  update(dt) {
    const W = this.W, P = W.player, A = W.act; if (W.title || W.mis.cine) return; if (!this.J) { if ((this.t0 = (this.t0 || 0) + dt) > 5 && !(this.spaet > W.time) && W.audio.on) this.laden(); return; }
    if ((this.t = (this.t || 0) - dt) > 0) return; this.t = .3; const l = A.level, alt = this.l || 0; this.l = l; if (l && !alt) W.later(1.6, () => A.level && this.ich('i_stern', 50)); else if (!l && alt && !P.dead && !W.raum.an) W.later(1, () => this.ich('i_weg', 40));
    if (P.state === 'swim' && this.st && this.st !== 'swim' && P.z < 600) W.later(.9, () => P.state === 'swim' && this.ich('i_wasser', 90)); if (P.state === 'glide' && this.st !== 'glide') W.later(2.5, () => P.state === 'glide' && this.ich('i_flug', 60)); this.st = P.state;
    if (l) { for (const u of A.cops) { for (const n of u.men) if (n.hp > 0 && R() < .22) this.sag(u.t.stoff ? 'militaer' : 'polizei', n.h); if (!u.men.length && P.car && !u.t.panzer && R() < .12) this.sag('funk', { x: u.c.x, z: u.c.z, g: R() < .5 ? 'f' : 'm', stimme: u.stimme ??= R() * 5 | 0 }); } const o = A.helis?.L?.find(u => !u.fort && u.c.hp > 0); if (o && R() < .1) this.sag('luft', { x: o.c.x, z: o.c.z, g: 'm' }); }
    else if (!P.car && !W.raum.an && P.state === 'foot' && !(P.h.aim > 0) && !W.mis.cur) for (const o of A.peds) { const h = o.h; if (o.gr || o.net || o.amb && h.anim === 'swim' || o.st !== 'walk' && o.st !== 'halt' && o.st !== 'stand' || dist2(h.x, h.z, P.x, P.z) > 3.4 || Math.abs(h.y - P.y) > 2 || h.anim === 'phone') continue; if (R() < .3) { if (this.sag(P.z < -800 && P.x < 575 ? 'schnee' : 'gruss', h)) o.gr = 1; } else if (R() < .25) o.gr = 1; break; }
    this.figur(P, A, l);
    if (W.job?.st === 'go' && (this.v.gast || 0) < W.time) { this.gast(P.v > 30 ? 'schnell' : 'fahrt', 22); }
  }
}
