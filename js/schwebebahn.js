// Magnetbahn zwischen Villa Goldener Drache (Isla Dorada) und Drachenresidenz (Isla Fortaleza): Bahnhof unter jedem Haus, einsteigen, Fahrt durch den Lichttunnel, am anderen Haus aussteigen.
// Laeuft wie ein Raum (js/raum.js, Hoehe Y), Modelle: tools/make_bahn.py -> assets/bahn.json. Waehrend der Fahrt steht der Zug, und die Tunnelringe ziehen vorbei.
import * as M from './world_map.js';
import { A, decode } from './assets.js'; import { Pool } from './props.js'; import { modelMaterial, glassMaterial } from './materials.js'; import { frisch, clamp } from './util.js';
const Y = 600, X0 = 953, Z0 = -1120, SITZ = [-.86, 1.7], PI = Math.PI, HAUS = { dor_china: ['Villa Goldener Drache', [-6.4, 11.2, PI / 2]], fort_drache: ['Drachenresidenz', [-20.6, 9.3, PI / 2]] }, ANDERS = { dor_china: 'fort_drache', fort_drache: 'dor_china' };
const T = { zu: 1.7, ab: 2.7, innen: 6.2, neben: 11, vorn: 14.6, ein: 17.6, auf: 21.4, aus: 22.2, ende: 23.6 }, sm = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const e = new Float32Array(16); e[15] = 1;
export class Schwebebahn {
  constructor(W) { this.W = W; this.f = null; this.p = null; this.tk = 0; this.lauf = 0; this.v = 0; /* Tippen oder Leertaste: Fahrt abkuerzen */ const w = () => { if (this.f && this.f.t > 4) this.weiter = 1; }; addEventListener('pointerdown', w); addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'KeyE') w(); }); }
  async laden() {
    if (this.p) return; const j = await fetch(frisch('assets/bahn.json')).then(r => { if (!r.ok) throw new Error('Bahn fehlt'); return r.json(); }); for (const k in j) A.geo[k] = decode(j[k], k);
    const s = this.W.e.scene, m = modelMaterial(), c = modelMaterial({ car: true }), g = glassMaterial(), gi = glassMaterial(1); c.envMapIntensity = .7; this.p = { ring: new Pool(s, A.geo.bahn_ring, m, 16, false), halle: new Pool(s, A.geo.bahn_halle, m, 1), zug: new Pool(s, A.geo.bahn_zug, c, 1), tuer: new Pool(s, A.geo.bahn_tuer, c, 2), glas: new Pool(s, A.geo.bahn_glas, g, 1, false), innen: new Pool(s, A.geo.bahn_glas, gi, 1, false), tglas: new Pool(s, A.geo.bahn_tglas, g, 2, false) };
    for (const k in this.p) { const q = this.p[k].m; q.userData.innen = 1; q.visible = false; q.layers.enable(1); if (/glas|innen/.test(k)) q.receiveShadow = false; } this.p.innen.m.renderOrder = 24; this.p.glas.m.renderOrder = 26; this.p.tglas.m.renderOrder = 27;
  }
  /** aus dem Haus hinunter in den Bahnhof */
  async start(von) {
    const W = this.W, R = W.raum, P = W.player; if (R.lad || this.an || !HAUS[von]) return; R.lad = 1; W.control = false; W.audio.door(); W.hud.hint(null); W.hud.fade(1, .3);
    try { await Promise.all([this.laden(), new Promise(r => W.later(.34, r))]); } catch (x) { console.error(x); R.lad = 0; W.control = true; W.hud.fade(0, .3); return W.hud.toast('Die Bahn fährt gerade nicht. Versuch es gleich noch einmal.'); }
    R.lad = 0; if (W.title || P.dead || !R.an) { W.control = !W.title; W.hud.fade(0, .3); return; } R.weg_(); this.an = 1; const q = W.shops.find(s => s.typ === 'haus' && s.h?.id === von); this.von = von; R.mat();
    const K = [], box = (a, b, c, d, y0, y1) => K.push(M.addBox(X0 + a, Z0 + b, X0 + c, Z0 + d, Y + y0, Y + y1)); box(-6, -24, 1.95, 24, -1, 9); box(8.0, -24, 12, 24, -1, 9); box(1, -24, 9, -19.4, -1, 9); box(1, 19.4, 9, 24, -1, 9); for (const z of [-15, -10, -5, 5, 10, 15]) box(7.5, z - 1.15, 8.3, z + 1.15, 0, 1.1); for (const s of [-1, 1]) box(7.2, s * 2.35 - .4, 8, s * 2.35 + .4, 0, 1.6);
    R.an = { s: { ...q, tunnel: 1, tuer: null, n: 'Drachenbahn', u: HAUS[von][0], vor: { x: q.x, z: q.z } }, j: { spots: [['raus', 7.6, 0], ['bahn', 2.4, 0]], boxes: [], leute: [], w: 40, d: 60, h: 8 }, mesh: this.p.halle.m, zu: null, le: [], K, art: 'bahn', kn: 'bahn', x: X0, z: Z0, leute: [], beute: 0, bahn: this }; M.INNEN.y = Y; M.INNEN.et = []; M.INNEN.pool = null;
    P.place(X0 + 6.6, Z0, -PI / 2, Y + .05); W.act.clear?.(); this.tk = 0; this.zz = 0; this.halle = true; this.bild(); W.net?.daneben(); W.cam3.snap(); R.zeig(1); await W.e.bereit(Object.values(this.p).map(p => p.m)); if (!this.an) return; W.control = true; W.hud.fade(0, .45); W.hud.gebiet?.('Drachenbahn'); W.audio.tone(660, .5, .08, 'sine', 660); W.audio.tone(880, .7, .08, 'sine', 880, .25);
  }
  /** von raum.js: was man im Bahnhof tun kann */
  tat(k) { if (this.f) return null; const z = ANDERS[this.von]; return k === 'raus' ? { t: 'Ins Haus gehen', f: () => this.haus() } : k === 'bahn' ? { t: `Einsteigen: ${HAUS[z][0]}`, f: () => this.los() } : null; }
  haus() { const h = this.von; this.W.raum.wechsel(h, HAUS[h][1]); }
  los() {
    const W = this.W, P = W.player; if (this.f) return; if (W.act.level) return W.hud.toast('Erst die Inselwacht abhängen.'); this.weiter = 0; this.f = { t: 0, x: P.x - X0, z: P.z - Z0, ph: '' }; W.control = false; W.hud.hint(null); P.vx = P.vz = 0; P.state = 'lift'; W.audio.beep?.(1); W.hud.cine(true);
    W.cam3.cine = { t: 0, d: 6, from: [X0 + 4.7, Y + 1.75, Z0 - 6.4], to: [X0 + 4.3, Y + 1.7, Z0 - 2.6], look: () => [X0, Y + 1.05, Z0 + this.zz * .92 + 1], fov: 58, hand: .01 };
  }
  /** beim Verlassen des Raums (auch Hauptmenue, Tod) aufraeumen */
  weg() { this.an = null; if (this.f) { this.W.hud.cine(false); this.f = null; this.W.cam3.cine = null; if (this.W.player.state === 'lift') this.W.player.state = 'foot'; } if (this.p) for (const k in this.p) { this.p[k].begin(); this.p[k].end(); } }
  kamera(ph) {
    const c = (from, look, fov, d, to, look2) => { const v = q => [X0 + q[0], Y + q[1], Z0 + q[2]]; this.W.cam3.cine = { t: 0, d, from: v(from), to: v(to || from), look: v(look), look2: v(look2 || look), fov, hand: .03, lin: 1 }; };
    if (ph === 'innen') c([.42, 1.62, -1.0], [-.55, 1.25, 4], 66, 5, [.2, 1.5, -.5], [-.3, 1.3, 5]); else if (ph === 'neben') c([2.45, 2.5, 13], [-.1, .75, 0], 62, 3.8, [2.5, 1.1, 8.6], [-.2, .9, -2]); else if (ph === 'vorn') c([0, 1.42, 5.9], [0, 1.25, 20], 74, 3); else if (ph === 'ein') c([4.6, 1.7, 7.2], [-.2, 1, -14], 60, 3.6, [4.2, 1.65, 5.4], [-.2, 1, 0]);
  }
  update(dt) {
    if (!this.an) return; const W = this.W, P = W.player, h = P.h, f = this.f; if (!W.raum.an?.bahn) return this.weg(); let zug = 0, tuer = 0;
    if (!f) { const d = Math.hypot(P.x - X0 - 1.8, P.z - Z0); tuer = d < 4.2 ? 1 : 0; if (tuer && !this.ta) W.audio.whoosh?.(); this.ta = tuer; this.tk += clamp(tuer - this.tk, -dt * 1.6, dt * 1.6); this.lauf = this.v = 0; this.halle = true; this.zz = 0; return this.bild(); }
    f.t += dt; if (f.t > T.ab && f.t < T.ein - .4 && this.weiter) { this.weiter = 0; f.t = T.ein - .4; } const t = f.t, ph = t < T.innen ? 'ab' : t < T.neben ? 'innen' : t < T.vorn ? 'neben' : t < T.ein ? 'vorn' : 'ein'; let x = SITZ[0], z = SITZ[1], y = 0, sitz = true, yaw = 0;
    if (ph !== f.ph) { if (f.ph && ph !== 'ab') { W.hud.fade(1, .1); W.later(.14, () => W.hud.fade(0, .22)); this.kamera(ph); if (ph === 'innen') { this.halle = false; W.audio.noise(11.6, 300, 'lowpass', .5, .6, 520); W.audio.tone(92, 11.4, .05, 'sawtooth', 128); W.hud.toast(`Nächster Halt: ${HAUS[ANDERS[this.von]][0]}. Tippen: gleich ankommen.`, 3); } if (ph === 'ein') { this.halle = true; W.audio.noise(3.4, 520, 'lowpass', .5, .6, 90); W.audio.tone(130, 3.3, .06, 'sawtooth', 44); } } f.ph = ph; }
    if (t < T.zu) { /* zum Platz gehen: hinein, in den Gang, hinsetzen */ const W_ = [[f.x, f.z], [1.9, 0], [0, .1], [-.1, 1.75], [SITZ[0], SITZ[1]]], L = []; let g = 0; for (let i = 1; i < W_.length; i++) L.push(g += Math.hypot(W_[i][0] - W_[i - 1][0], W_[i][1] - W_[i - 1][1])); const s = clamp(t / (T.zu - .1)) * g; let i = 0; while (i < 3 && L[i] < s) i++; const a = W_[i], b = W_[i + 1], q = clamp((s - (L[i - 1] || 0)) / (L[i] - (L[i - 1] || 0) || 1)); x = a[0] + (b[0] - a[0]) * q; z = a[1] + (b[1] - a[1]) * q; yaw = i === 3 ? 0 : Math.atan2(b[0] - a[0], b[1] - a[1]); sitz = i === 3 && q > .4; tuer = 1; h.speed = sitz ? 0 : 2.6; }
    else if (t < T.ab) tuer = 0; else if (t < T.innen) { const q = t - T.ab; if (!f.an) { f.an = 1; W.audio.tone(48, 3.6, .1, 'sawtooth', 190); W.audio.noise(3.6, 160, 'lowpass', .55, .6, 900); } zug = 3.4 * q * q; } else if (ph !== 'ein') { this.v = Math.min(92, (this.v || 34) + 26 * dt); this.lauf = (this.lauf + this.v * dt) % 16; } else if (t < T.auf - .5) { const q = clamp((t - T.ein) / (T.auf - .5 - T.ein)); zug = -64 * (1 - q) ** 2; } else if (t < T.aus) { tuer = 1; if (!f.da) { f.da = 1; W.audio.whoosh?.(); W.audio.tone(660, .5, .08, 'sine', 660); W.audio.tone(880, .7, .08, 'sine', 880, .25); } }
    else { tuer = 1; const q = clamp((t - T.aus) / (T.ende - T.aus)), W_ = [[SITZ[0], SITZ[1]], [-.1, 1.6], [.2, .1], [3.4, 0]], n = q * 3, i = Math.min(2, n | 0), k = n - i, a = W_[i], b = W_[i + 1]; x = a[0] + (b[0] - a[0]) * k; z = a[1] + (b[1] - a[1]) * k; yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); sitz = false; h.speed = 2.6; }
    const heb = t > T.zu && t < T.auf ? .05 * sm((t - T.zu) * 1.5) * sm((T.auf - t) * 3) : 0; this.zz = zug; this.hy = heb + (this.halle ? 0 : Math.sin(t * 7) * .004); this.tk += clamp(tuer - this.tk, -dt * 1.6, dt * 1.6);
    P.state = 'lift'; P.vx = P.vz = P.vy = 0; P.x = X0 + x; P.y = Y + y + this.hy; P.z = Z0 + z + zug; P.yaw = h.yaw = yaw; h.anim = sitz ? 'sit' : null; if (sitz) h.speed = 0; h.aim = 0; P.sync(); this.bild();
    if (t >= T.ende) { this.von = ANDERS[this.von]; const q = W.shops.find(s => s.typ === 'haus' && s.h?.id === this.von), a = W.raum.an; a.s = { ...q, tunnel: 1, tuer: null, n: 'Drachenbahn', u: HAUS[this.von][0], vor: { x: q.x, z: q.z } }; this.f = null; h.anim = null; P.state = 'foot'; P.yaw = PI / 2; W.cam3.cine = null; W.cam3.snap(); W.hud.cine(false); W.control = !W.title; W.hud.gebiet?.(HAUS[this.von][0]); W.save(0); }
  }
  setz(p, x, y, z, s = 1, sz = s) { e[0] = s; e[5] = 1; e[10] = sz; e[12] = X0 + x; e[13] = Y + y; e[14] = Z0 + z; p.add(e, 1, 1, 1, 0); }
  bild() {
    const p = this.p, zz = this.zz || 0, y = this.hy || 0; for (const k in p) p[k].begin(); if (this.halle) { this.setz(p.halle, 0, 0, 0); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) this.setz(p.ring, 0, 0, s * (28 + i * 16)); } else for (let i = -7; i <= 7; i++) this.setz(p.ring, 0, 0, i * 16 + 8 - this.lauf);
    this.setz(p.zug, 0, y, zz); this.setz(p.glas, 0, y, zz); this.setz(p.innen, 0, y, zz); const k = sm(this.tk), o = k ? .12 * Math.min(1, k * 5) : 0; for (const s of [1, -1]) for (const q of [p.tuer, p.tglas]) { e[0] = 1; e[5] = 1; e[10] = s; e[12] = X0 + o; e[13] = Y + y; e[14] = Z0 + zz + s * k * .92; q.add(e, 1, 1, 1, 0); } for (const q in p) p[q].end();
  }
  /** Licht, je Bild von raum.js: helle Halle, im Tunnel huschen die Lichtringe ueber die Gesichter */
  licht(L, S, sc) { const fahrt = !this.halle; L.color.setRGB(1, .96, .9); S.hemi.color.setRGB(.95, .97, 1); if (fahrt) { const w = .5 + .5 * Math.cos((this.lauf % 8) / 8 * 2 * PI); L.intensity = .4 + w * 1.1; S.hemi.intensity = .8 + w * .6; sc.environmentIntensity = .5; } else { L.intensity = 1.5; S.hemi.intensity = 1.7; sc.environmentIntensity = .7; } }
}
