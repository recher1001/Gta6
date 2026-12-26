// Gesten der eigenen Figur: winken, tanzen, jubeln … Mitspieler sehen sie (Haltung laeuft ueber net.js mit), Leute in der Naehe antworten.
import { dampA, dist2 } from './util.js';
import { I } from './input.js';
/** Name, Haltung, Dauer, schoenster Augenblick fuer das Foto */
export const GESTEN = [['Winken', 'wave', 2.9, 1.3], ['Tanzen', 'dance', 60, 2.65], ['Klatschen', 'cheer', 9, 1.9], ['Arme hoch', 'up', 6], ['Lachen', 'laugh', 7, 2.65], ['Freuen', 'excited', 7, .4], ['Schimpfen', 'angry', 7, 4.15], ['Aufs Handy schauen', 'text', 60, 1]];
const ANTWORT = { wave: ['wave'], dance: ['dance', 'cheer', 'laugh', 'dance'], cheer: ['cheer', 'laugh'], laugh: ['laugh'], up: ['cheer', 'up'], excited: ['cheer', 'wave'], angry: ['angry', 'wait'] };
export class Gesten {
  constructor(W) { this.W = W; this.g = null; this.leute = []; }
  frei() { const W = this.W, P = W.player; return !W.title && !W.mis.cine && !W.resp && !P.dead && !P.car && !P.ein && !P.aus && P.state === 'foot' && !(P.kn > 0) && !(P.gu > 0) && W.control && (!P.mime || !!this.g); }
  los(i) {
    const W = this.W, P = W.player, q = GESTEN[i]; if (!q) return; if (!this.frei()) return W.hud.toast(P.car ? 'Gesten gehen nur zu Fuß.' : 'Das geht gerade nicht.', 3);
    this.g = { a: q[1], t: q[2], r: W.raum.an }; P.mime = q[1]; P.h.xn = 1; const A = ANTWORT[q[1]]; if (!A || W.raum.an || W.act.level) return;
    /* bis zu drei Leute in der Naehe bleiben stehen und machen mit */ let n = 0; for (const o of W.act.peds) { const d = dist2(o.h.x, o.h.z, P.x, P.z); if (d > 8 || o.net || o.amb || o.zu || o.mit || o.st !== 'walk' && o.st !== 'halt' || Math.random() < .2) continue; o.st = 'halt'; o.pt = 1e3; this.leute = this.leute.filter(l => l.o !== o); this.leute.push({ o, w: .5 + Math.random() * .8, t: q[1] === 'dance' ? 7 : 3.4, a: A[Math.random() * A.length | 0] }); if (++n > 2) break; } W.tages.tat('gruss', n);
  }
  update(dt) {
    for (const l of this.leute) { const o = l.o, P = this.W.player; if (o.st !== 'halt') { l.t = 0; continue; } o.h.yaw = dampA(o.h.yaw, Math.atan2(P.x - o.h.x, P.z - o.h.z), 5, dt); if (l.w > 0) { o.h.anim = 'idle'; l.w -= dt; continue; } o.h.anim = l.a; if ((l.t -= dt) <= 0) { o.h.anim = 'idle'; o.pt = .4; } } if (this.leute.length) this.leute = this.leute.filter(l => l.t > 0);
    const W = this.W, g = this.g, P = W.player; if (!g) return; if (P.mime !== g.a) { this.g = null; return; } // ein Anruf oder eine Szene hat uebernommen
    if ((g.t -= dt) <= 0 || W.raum.lad || W.raum.an !== g.r || P.car || P.dead || P.state !== 'foot' || I.fire || I.aim || I.jump || P.h.aim || Math.hypot(P.vx, P.vz) > .3) { P.mime = null; this.g = null; }
  }
  /** Fotomodus: die stehende Figur nimmt eine Pose ein; '' stellt sie wieder normal hin */
  pose(a, t) { const h = this.W.player.h; h.anim = a || 'idle'; h.xn = 1; for (let i = 0; i < 40; i++) h.pose(.03); if (t !== undefined) { h.xt = t; h.pose(.001); } }
}
