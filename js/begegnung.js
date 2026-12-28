// Zufaellige Begegnungen beim freien Spiel: Geldtransporter, Panne am Strassenrand, Kopfgeld. Immer nur eine zur Zeit, nie in Missionen.
import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
import { bake, tube } from './plane.js';
import * as M from './world_map.js';
import { Car, PAINT } from './vehicles.js';
import { RouteAI } from './actors.js';
import { randomLook } from './humans.js';
import { dist2 } from './util.js';
const R = Math.random, pick = a => a[R() * a.length | 0], ROT = '#ff5a4a', GELB = '#ffc23c';
const NAMEN = ['Zahnlos-Zeno', 'der lange Lutz', 'Kalle Kassensturz', 'Messer-Mimi', 'der Dünne Dino', 'Tresor-Theo'], FREUND = ['Danke! Der Pannendienst käme morgen. Vielleicht.', 'Du bist ein Engel mit öligen Fingern.', 'Und ich dachte, der braucht nur Sprit.'];
/** Geldsack: Leinen, zugebunden, mit Euro-Zeichen */
function sack() {
  const L = [150, 122, 78, 225, 0, 0, 0], D = [70, 48, 26, 215, 0, 0, 0], G = [28, 74, 42, 200, 0, 0, 0], g = new THREE.LatheGeometry([[0, 0], [.2, .01], [.27, .1], [.27, .22], [.2, .36], [.09, .44], [.07, .47], [.12, .55], [.1, .56], [0, .5]].map(p => new THREE.Vector2(...p)), 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + Math.sin(a * 5 + y * 9) * .035 + Math.sin(a * 2 - y * 14) * .03; p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals();
  const T = [[g, L], [new THREE.TorusGeometry(.082, .016, 6, 16).rotateX(Math.PI / 2).translate(0, .455, 0), D]]; for (const s of [1, -1]) { const q = a => [Math.sin(a) * .085 * s + .012 * s, .2 + Math.cos(a) * .085, .285 * s]; for (let i = 0; i < 8; i++) T.push([tube(q(-.75 - i * .435), q(-.75 - (i + 1) * .435), .011), G]); for (const y of [.18, .215]) T.push([tube([-.11 * s, y, .283 * s], [.02 * s, y, .29 * s], .009), G]); } A.geo.geldsack = bake(T);
}
export class Begegnung {
  constructor(W) { this.W = W; sack(); this.b = null; this.t = 70; this.letzte = ''; }
  frei() { const W = this.W, P = W.player; return !(W.mis.cur || W.job || W.act.level || W.act.slave || W.side.street.r || W.side.street.th || W.luft.an() || W.streife.d || W.liefer.d || W.rund.d || W.angeln.a || W.raum.an || W.title || P.dead || P.car?.fly || P.car?.boat || W.evt?.cur || P.state === 'swim' || P.z < -800 && P.x < 900); }
  /** Stelle auf der Strasse, die man gerade nicht sieht */
  spur(min, max) { const W = this.W, P = W.player, o = {}; for (let k = 0; k < 50; k++) { const l = pick(M.lanes); M.laneAt(l, R() * l.len, o); const d = dist2(o.x, o.z, P.x, P.z); if (d > min && d < max && W.act.hidden(o.x, o.z, 50) && !W.cars.list.some(c => dist2(c.x, c.z, o.x, o.z) < 10)) return { ...o }; } return null; }
  wagen(kind, o, col) { const c = this.W.cars.add(new Car(kind, o.x, o.z, o.yaw, [...col])); c.keep = 1; return c; }
  weg(nah) { const W = this.W, b = this.b; if (!b) return; for (const c of b.cars || []) { c.keep = 0; c.locked = 0; if (c.gone || c === W.player.car) continue; if (nah) { c.mode = 'loose'; c.lt = 0; } else W.cars.remove(c); } for (const n of b.men || []) { n.keep = 0; if (!nah || n.hp > 0 && !n.armed) W.act.removeNpc(n); else if (n.hp > 0) W.later(45, () => W.act.removeNpc(n)); } for (const i of b.items || []) W.items = W.items.filter(q => q !== i); if (b.blip) W.hud.blips = []; this.b = null; this.t = 130 + R() * 110; }
  los(art) { const W = this.W, b = this[art](); if (!b) { this.t = 12; return; } this.b = { art, z: 0, ...b }; this.letzte = art; this.b.blip = 1; W.audio.radio(); }
  update(dt) {
    const W = this.W, P = W.player, b = this.b; if (!b) { if (!this.frei()) { this.t = Math.max(this.t, 25); return; } if ((this.t -= dt) < 0) this.los(pick(['transporter', 'panne', 'kopfgeld'].filter(a => a !== this.letzte))); return; }
    b.z += dt; if (W.mis.cur || W.raum.an || P.dead) return this.weg(); b.schritt(b, dt);
  }
  // ---- Geldtransporter: rammen oder beschiessen, bis die Tueren aufspringen; die Saecke liegen auf der Strasse
  transporter() {
    const W = this.W, o = this.spur(90, 220); if (!o) return null; const c = this.wagen('van', o, [.055, .075, .085]); c.mode = 'ai'; c.locked = 1; c.driver = { type: 'm2', col: randomLook(R) }; W.hud.toast('Ein Geldtransporter ist in der Nähe unterwegs. Er ist gelb auf der Karte.', 6); const ai = new RouteAI(); let ziel = null;
    return { cars: [c], items: [], schritt: (b, dt) => {
      const P = W.player, d = dist2(c.x, c.z, P.x, P.z); if (!b.offen) {
        W.hud.blips = [{ x: c.x, z: c.z, c: GELB }]; if (d > 480 || b.z > 260 || c.sunk) return this.weg(); if (!ziel || dist2(c.x, c.z, ziel.x, ziel.z) < 26) { const l = pick(M.lanes), q = {}; M.laneAt(l, R() * l.len, q); ziel = q; } const flucht = c.hp < 97; if (flucht && !b.al) { b.al = 1; W.act.crime(2, 3); W.audio.alert(); } ai.step(c, ziel.x, ziel.z, flucht ? 20 : 11, dt, 24);
        if (c.hp < 62) { b.offen = 1; b.z = 0; c.thr = 0; c.brk = 1; c.off = 1; const s = Math.sin(c.yaw), k = Math.cos(c.yaw); W.fx.burst(c.x - s * c.L, c.y + 1.2, c.z - k * c.L, 4, 2, .5); for (let i = 0; i < 6; i++) { const x = c.x - s * (c.L + 1.2 + R() * 4) + (R() - .5) * 4, z = c.z - k * (c.L + 1.2 + R() * 4) + (R() - .5) * 4, p = { x, z }; M.pushOut(p, .4, c.y + .2, c.y + 1.5); const it = { k: 'geldsack', x: p.x, y: M.groundH(p.x, p.z, c.y + 1), z: p.z, r: R() * 6, s: 1, c: [1, 1, 1], e_: 90 + Math.round(R() * 9) * 10 }; b.items.push(it); W.items.push(it); } W.hud.toast('Die Türen sind aufgesprungen! Sammel die Geldsäcke ein.', 5); }
      } else { c.thr = 0; c.brk = 1; for (const i of [...b.items]) if (dist2(i.x, i.z, P.x, P.z) < (P.car ? 2.6 : 1.4) && Math.abs(i.y - P.y) < 2.5) { b.items.splice(b.items.indexOf(i), 1); W.items = W.items.filter(q => q !== i); W.cash += i.e_; W.audio.coin(); W.hud.toast(`${i.e_} € eingesammelt`, 2); W.save(0); } W.hud.blips = b.items.map(i => ({ x: i.x, z: i.z, c: GELB })); if (!b.items.length || b.z > 120 || d > 300) this.weg(1); }
    } };
  }
  // ---- Panne: jemand winkt neben einem qualmenden Wagen
  panne() {
    const W = this.W, o = this.spur(70, 170); if (!o) return null; const s = Math.sin(o.yaw), k = Math.cos(o.yaw), r = o.x * 0 - 2.6; o.x += k * r; o.z -= s * r; const c = this.wagen(pick(['compact', 'sedan', 'pickup']), o, pick(PAINT)); c.mode = 'parked'; c.locked = 1; c.lights = 1; const x = o.x + s * (c.L + 1.1), z = o.z + k * (c.L + 1.1), n = W.act.npc(pick(['f1', 'f2', 'm1', 'm3']), x, z, o.yaw, { keep: 1, zivil: 1, hp: 60, col: randomLook(R) }); W.hud.toast('Jemand in der Nähe hat eine Panne und braucht Hilfe.', 5);
    return { cars: [c], men: [n], schritt: (b, dt) => {
      const P = W.player, d = dist2(n.h.x, n.h.z, P.x, P.z); W.hud.blips = [{ x: c.x, z: c.z, c: '#5ad18a' }]; if (d > 420 || b.z > 240 || c.hp < 60) return this.weg(c.hp < 60); if (n.hp <= 0 || n.weg) { W.hud.goal(''); b.men = []; n.keep = 0; W.later(20, () => W.act.npcs.includes(n) && W.act.removeNpc(n)); return this.weg(1); } if (!b.fertig && d < 90 && R() < dt * 9) W.fx.smoke(c.x + s * c.L * .75, c.y + 1, c.z + k * c.L * .75, 1.1, .45); if (d < 16 && !b.ruf && !P.car && W.rufe?.sag('winken', n.h)) b.ruf = 1; if (d < 30) n.h.yaw = Math.atan2(P.x - n.h.x, P.z - n.h.z);
      if (b.arbeit > 0) { b.arbeit -= dt; W.hud.goal('Motor <b>reparieren</b>', '▮'.repeat(Math.ceil((1 - b.arbeit / 4) * 8)).padEnd(8, '▯')); if (dist2(P.x, P.z, b.px, b.pz) > 1.6) { b.arbeit = 0; W.hud.goal(''); W.hud.toast('Bleib beim Wagen, bis er läuft.', 3); } else if (b.arbeit <= 0) { W.hud.goal(''); b.fertig = 1; b.z = 200; const e = 70 + Math.round(R() * 8) * 10; W.cash += e; W.earn(20); W.audio.good(); W.hud.toast(`„${W.rufe?.sag('panne', n.h, { vor: 1 }) || pick(FREUND)}“ ${e} €`, 6); W.save(0); W.later(3, () => { if (this.b !== b) return; W.act.removeNpc(n); b.men = []; c.driver = { type: n.type, col: n.col }; c.keep = c.locked = 0; c.mode = 'loose'; c.lt = 1; b.cars = []; this.weg(1); }); } }
    }, nahe: P => { const b = this.b; return !b.fertig && !(b.arbeit > 0) && !P.car && dist2(P.x, P.z, n.h.x, n.h.z) < 3 ? { t: 'Beim Reparieren helfen', f: () => { b.arbeit = 4; b.px = P.x; b.pz = P.z; W.audio.clang?.(); } } : null; } };
  }
  // ---- Kopfgeld: gesuchter Gauner mit zwei Leibwaechtern
  kopfgeld() {
    const W = this.W, P = W.player; if (!W.armed && !P.weapon) return null; const k = W.side.kerb(80, 230); if (!k) return null; const name = pick(NAMEN), y = Math.atan2(k.sx - k.x, k.sz - k.z), men = [[0, 0, 110], [1.8, .8, 65], [-1.8, .8, 65]].map(([a, v, hp], i) => { const p = { x: k.x + a, z: k.z + v }; M.pushOut(p, .5, M.groundH(p.x, p.z) + .1, M.groundH(p.x, p.z) + 1.7); return W.act.npc(i ? 'm2' : 'guard', p.x, p.z, y, { col: 'thug', ai: 'guard', armed: 1, wa: i ? 2 : 4, hp, keep: 1, sight: 13 }); }), lohn = 450 + Math.round(R() * 6) * 50; W.hud.toast(`Kopfgeld: ${name} steht in der Nähe, mit zwei Leibwächtern. ${lohn} € Belohnung.`, 7);
    return { men, schritt: b => { const h = men[0].h, d = dist2(h.x, h.z, P.x, P.z); W.hud.blips = men.filter(n => n.hp > 0).map((n, i) => ({ x: n.h.x, z: n.h.z, c: n === men[0] ? ROT : '#ff9d7a' })); if (men[0].hp <= 0) { W.cash += lohn; W.earn(35); W.audio.good(); W.hud.toast(`${name} ist erledigt. ${lohn} € Kopfgeld!`, 5); W.save(0); return this.weg(1); } if (d > 420 || b.z > 280) this.weg(); } };
  }
  nahe(P) { return this.b?.nahe?.(P) || null; }
}
