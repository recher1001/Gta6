// Bankraub von innen: Wachleute, ein verriegeltes Gitter vor dem Tresorraum mit einem Schloss zum Knacken und das Einsatzkommando, das nach und nach hereinstuermt.
import * as THREE from '../vendor/three.module.min.js';
import * as M from './world_map.js';
import { G } from './materials.js';
import { kleiden, TRUPP } from './fahndung.js';
import { dist2, clamp } from './util.js';
const R = Math.random, /* halbe Breite des gruenen Felds und Tempo des Zeigers je Riegel */ RIEGEL = [[.12, .5], [.095, .68], [.075, .86]], TOR = -3.9;
export class Bankraub {
  constructor(W, a, Y) {
    this.W = W; this.a = a; this.Y = Y; this.L = []; this.t = 13; this.welle = 0; this.riegel = 0; this.offen = 0; this.an = 0; this.p = 0;
    const m = this.m = new THREE.MeshStandardMaterial({ color: 0x4a4d50, roughness: .32, metalness: .9, envMap: G.uEnv?.value || null, envMapIntensity: 1.5 }), g = this.g = new THREE.Group(), add = (w, h, d, x, y, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
    for (let i = 0; i < 9; i++) add(.035, 2.36, .035, -.8 + i * .2, 1.18); for (const y of [.05, .8, 1.6, 2.34]) add(1.72, .07, .05, 0, y); add(.3, .34, .12, 0, 1.18, .05); g.position.set(a.x, Y, a.z + TOR); g.userData.innen = 1; W.e.scene.add(g);
    this.box = M.addBox(a.x - .9, a.z + TOR - .12, a.x + .9, a.z + TOR + .12, Y, Y + 2.4); a.K.push(this.box);
    for (const s of [-1, 1]) this.wache(s * 3.6, 1.9, 0, { hp: 90, wa: 2, waechter: 1 });
  }
  wache(x, z, yaw, o) { const a = this.a, n = this.W.act.npc(o.t ? 'm' + (2 + (R() * 3 | 0)) : 'guard', a.x + x, a.z + z, yaw, { col: o.t ? null : 'watch', armed: 1, keep: 1, y: this.Y + .4, onDown: q => { q.armed = 0; }, ...o }); n.h.y = this.Y; if (o.t) kleiden(n, o.t); this.L.push(n); return n; }
  alarm() { for (const n of this.L) if (!n.ai) { n.ai = 'fight'; n.cd = 1 + R(); } }
  auf(still) { if (this.offen) return; this.offen = 1; this.an = 0; this.zeig(0); const K = this.a.K, i = K.indexOf(this.box); if (i >= 0) K.splice(i, 1); this.box.off = true; M.boxWeg([this.box]); if (!still) { this.W.audio.good(); this.W.hud.toast('Das Gitter ist offen. Pack ein, so viel du schaffst!', 3.5); } this.W.audio.door(); }
  nah(P) { return !this.offen && P.z > this.a.z + TOR && dist2(P.x, P.z, this.a.x, this.a.z + TOR + .7) < 1.5; }
  /** Knopf am Gitter */
  tat() { return { t: this.an ? 'Jetzt!' : 'Schloss knacken', f: () => this.druck() }; }
  druck() {
    const W = this.W; if (!this.an) { this.an = 1; this.neu(); return W.audio.click(); } const [b] = RIEGEL[this.riegel];
    if (Math.abs(this.p - this.ziel) <= b + .012) { W.audio.coin(); if (++this.riegel >= RIEGEL.length) return this.auf(); W.hud.toast(`Riegel ${this.riegel} von ${RIEGEL.length} ist auf.`, 1.8); } else { W.audio.bad(); this.t = Math.min(this.t, 3); W.hud.toast('Daneben! Das Einsatzkommando beeilt sich.', 2.2); } this.neu();
  }
  neu() { this.ziel = .2 + R() * .6; this.u = this.ziel > .5 ? 0 : 1; }
  zeig(an) {
    let e = this.e; if (!an) { if (e) { e.remove(); this.e = null; } return; }
    if (!e) { e = this.e = document.createElement('div'); e.style.cssText = 'position:fixed;left:50%;top:45%;transform:translateX(-50%);width:min(320px,56vw);height:26px;border-radius:13px;background:rgba(12,18,24,.82);border:2px solid rgba(255,255,255,.55);z-index:30;pointer-events:none;overflow:hidden'; e.innerHTML = '<i style="position:absolute;top:0;bottom:0;background:#45c46b"></i><b style="position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;background:#fff"></b>'; document.body.append(e); }
    const [b] = RIEGEL[this.riegel]; e.children[0].style.left = (this.ziel - b) * 100 + '%'; e.children[0].style.width = b * 200 + '%'; e.children[1].style.left = this.p * 100 + '%';
  }
  /** Laufweg: um den Schalter herum und durch das Tor, sonst direkt auf den Spieler zu */
  weg(n) { const a = this.a, P = this.W.player, x = n.h.x - a.x, z = n.h.z - a.z, pz = P.z - a.z; if (pz < -1.5 && z > -1.7) return x > 5.8 && z < .2 ? [6.4, -2.5] : x > 4.1 && z < .35 ? [6.5, -.15] : [4.4, -.1]; if (pz > -.8 && z < -1.4) return z < TOR ? [0, -3.1] : x < 5.9 ? [6.4, -2.5] : [6.3, .2]; if (pz < TOR && z > TOR && Math.abs(x) > .5) return [0, -3.2]; return null; }
  update(dt) {
    const W = this.W, P = W.player, H = W.act, a = this.a; if (this.an && (!this.nah(P) || P.dead)) { this.an = 0; this.zeig(0); } if (this.an) { this.u += dt * RIEGEL[this.riegel][1]; const f = this.u % 2; this.p = f > 1 ? 2 - f : f; this.zeig(1); }
    if (this.offen && this.g.position.x < a.x + 1.75) this.g.position.x = Math.min(a.x + 1.75, this.g.position.x + dt * 1.6);
    if (a.uhr === undefined) { for (const n of this.L) { n.h.speed = 0; n.h.lookY = 0; } return; }
    this.L = this.L.filter(n => n.hp > 0 || H.npcs.includes(n)); const da = this.L.filter(n => n.hp > 0);
    if (!P.dead && (this.t -= dt) < 0) { const k = this.welle ? 3 : 2; if (da.length > 2) this.t = 4; else { this.welle++; this.t = 17; for (let i = 0; i < k; i++) { const n = this.wache((i - (k - 1) / 2) * 1.1, 5.3 - i % 2 * .5, Math.PI, { hp: 80, wa: 6, t: TRUPP.sek }); n.ai = 'fight'; n.cd = .8 + R(); } W.audio.door(); W.audio.radio(); W.hud.toast(this.welle === 1 ? 'Das Einsatzkommando stürmt die Bank!' : 'Noch mehr vom Einsatzkommando!', 3); } }
    for (const n of [...this.L]) { const w = n.hp > 0 && !(n.stun > 0) && !P.dead && (!H.los(n.h, P) || dist2(n.h.x, n.h.z, P.x, P.z) > 15) && this.weg(n); if (w) { n.h.aim = 0; /* haengt er fest, kurz zur Seite ausweichen */ n.ft = (n.ft || 0) + dt; if (n.ft > 1) { n.ft = 0; if (n.fx !== undefined && dist2(n.h.x, n.h.z, n.fx, n.fz) < .5) { const q = R() * 6.28; n.aus = [n.h.x + Math.cos(q) * 1.4, n.h.z + Math.sin(q) * 1.4, .7]; } n.fx = n.h.x; n.fz = n.h.z; } if (n.aus && (n.aus[2] -= dt) > 0) H.moveTo(n.h, n.aus[0], n.aus[1], 4, dt, .2); else H.moveTo(n.h, a.x + w[0], a.z + w[1], 4.4, dt, .35); } else H.npcStep(n, dt); if (n.dt > 14) H.removeNpc(n); } H.shots = H.shots.filter(s => H.shotStep(s, dt));
  }
  ende() { this.zeig(0); this.W.e.scene.remove(this.g); for (const o of this.g.children) o.geometry.dispose(); this.m.dispose(); for (const n of this.L) this.W.act.removeNpc(n); this.L = []; this.W.act.shots = []; }
}
void clamp;
