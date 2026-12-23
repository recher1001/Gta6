import { clamp, dist2, lerp } from './util.js';
import * as M from './world_map.js';
import { P as L } from './city.js';
// Vorgeschichte: Tilo entdeckt die Ruettler im Krater und flieht. Danach der Titelfilm.
const R = Math.random;
/** Felsbrocken, die vom Hang auf die Strasse rollen */
class Rocks {
  constructor(m, W, car) { this.m = m; this.W = W; this.car = car; this.l = []; m.bg(dt => this.step(dt)); }
  drop(x, z, tx, tz, v = 9, s = 1) { const y = M.terrainH(x, z), d = dist2(x, z, tx, tz) || 1, i = this.m.item('rock', x, y + 1, z, { s: .75 * s, c: [.62, .58, .55], e: [R() * 6, R() * 6, 0] }); this.l.push({ i, x, y: y + 2, z, vx: (tx - x) / d * v, vz: (tz - z) / d * v, vy: 1, r: .8 * s, t: 0 }); }
  step(dt) {
    const W = this.W; for (const b of [...this.l]) {
      b.t += dt; b.vy -= 14 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; const g = M.groundH(b.x, b.z, b.y + 1) + b.r * .7, e = 1.2; if (b.y < g) { b.y = g; const sx = (M.terrainH(b.x + e, b.z) - M.terrainH(b.x - e, b.z)) / (2 * e), sz = (M.terrainH(b.x, b.z + e) - M.terrainH(b.x, b.z - e)) / (2 * e); b.vx -= sx * 7 * dt * 3; b.vz -= sz * 7 * dt * 3; if (b.vy < -4) { b.vy *= -.35; W.audio.thud(clamp(-b.vy * W.audio.at(b.x, b.z, 70) * .4)); W.fx.smoke(b.x, b.y, b.z, 1.4, .42); } else b.vy = Math.max(b.vy, 0); }
      const v = Math.hypot(b.vx, b.vz), i = b.i; i.x = b.x; i.y = b.y; i.z = b.z; i.e[0] += v * dt / b.r * .8; if (v > 3 && R() < dt * 16) W.fx.smoke(b.x, b.y - .4, b.z, 1.1, .4);
      for (const c of W.cars.list) if (Math.abs(c.x - b.x) < 5 && dist2(c.x, c.z, b.x, b.z) < 1.9 + b.r && Math.abs(c.y - b.y) < 2.5) { if (c !== this.car && c.mode === 'ai') { this.kill(c); } else { c.vx = c.vx * .72 + b.vx * .3; c.vz = c.vz * .72 + b.vz * .3; W.shake(.7); W.audio.crash(13, b.x, b.z); } b.t = 99; for (let k = 0; k < 7; k++) W.fx.smoke(b.x + R() - .5, b.y, b.z + R() - .5, 1.8, .4); break; }
      if (b.t > 11 || b.y < .3) { this.l.splice(this.l.indexOf(b), 1); this.m.drop(i); }
    }
  }
  kill(c) { if (c.hp <= 0) return; c.hp = 0; c.boom = 0; c.bt = 0; c.yr = 2; c.vy = 3; }
}
const quake = (W, s) => { W.quake = Math.max(W.quake || 0, s); W.audio.rumble?.(s); };
/** sechs Geraete im Kraterboden: Blinklichter und Staubringe */
function rigs(m, W) {
  const C = [8, -258], G = []; for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .3, x = C[0] + Math.sin(a) * 17, z = C[1] + Math.cos(a) * 17, y = M.terrainH(x, z); m.item('ac', x, y, z, { s: 2.3, r: a, c: [1, .8, .5] }); m.item('antenna', x, y + 2, z, { s: 1.6 }); G.push([x, y, z]); } let t = 0, n = 0;
  m.bg(dt => { if (dist2(W.cam.position.x, W.cam.position.z, ...C) > 330) return; t += dt; const on = t % 1.6 < .8; for (const g of G) W.fx.emit(g[0], g[1] + 6.2, g[2], 0, 0, 0, dt * 1.6 + .02, on ? 1.5 : .5, 0, on ? 3.4 : .5, on ? 1.3 : .2, .15, 0); if (t - n > .8) { n = t; if (on) for (const g of G) for (let k = 0; k < 5; k++) { const a = R() * 6.28; W.fx.emit(g[0], g[1] + .4, g[2], Math.sin(a) * 5, 1.4, Math.cos(a) * 5, 1.5, .8, 2.6, .85, .6, .42, .3); } if (on) W.fx.flash(C[0], 118, C[1], 380, 0xff7a2a); } });
}
export const PROLOG = {
  id: 'prolog', ganz: 1, name: 'Neun Tage zuvor', k: 'T', pay: 0, hid: true, quiet: true, next: 'faehre', at: () => [L.crater.x, L.crater.z],
  async run(m, W) {
    const P = W.player, A = W.audio; m.me = 'Tilo'; P.god = true; P.wear('tilo'); m.time(20.3); W.clock = '21:40'; W.e.sky.speed = 0; W.act.noPolice = true; W.act.density = 0; W.act.clear(); W.music = 0; m.bg(dt => { if (W.quake > 0) { W.shake(W.quake * .55); W.quake = Math.max(0, W.quake - dt * .3); } });
    const pts = []; const add = (a, b) => { for (const p of M.route(...a, ...b)) if (!pts.length || dist2(...pts.at(-1), p[0], p[1]) > 4) pts.push([p[0], p[1]]); }; add([-20, -199], [24, -500]); add([24, -500], [0, -640]); const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + dist2(...pts[i], ...pts[i - 1]));
    const at = s => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const k = clamp((s - S[i - 1]) / (S[i] - S[i - 1] || 1)); return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k), Math.atan2(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])]; };
    const c0 = at(26), car = m.car('sport', c0[0], c0[1], c0[2], 0xd9502f, { god: true }); car.lights = 1; rigs(m, W); const tx = -17, tz = -213.4; P.place(tx, tz, Math.PI); const ty = P.y; P.h.anim = 'idle';
    const vik = m.npc('m3', -25, -192, 2.6, { col: 'viktor', name: 'Viktor' }), g1 = m.npc('m2', -28.5, -192.500, 2.5, { col: 'thug', name: 'Wache' }), g2 = m.npc('m2', -22.500, -190, 2.7, { col: 'thug', name: 'Wache' });
    // ---- Film: Kraterrand
    const pit = { p: [8, 152, -240], a: [8, 111, -259], i: 9000, c: 0xff8a3c }, face = (x, y, z, a, i, c) => ({ p: [x, y, z], a, i, c }), T = () => [P.x, ty + 1.5, P.z], V = () => [vik.h.x, vik.h.y + 1.52, vik.h.z], g = (x, z, h) => [x, M.groundH(x, z) + h, z]; m.cineStart(); vik.h.show = g1.h.show = g2.h.show = false; W.hud.fade(1, 0); W.key = pit; W.music = 6;
    m.shot(0, 0, { path: [[-150, 262, -120], [-86, 226, -178], [-40, 186, -217]], lookp: [[0, 128, -245], [6, 114, -256], [8, 111, -258]], d: 9.5, fov: 48, fov2: 40, lin: 1 }); await m.wait(.5); W.hud.fade(0, 2.2); await m.wait(1.4); W.hud.place('Kaldera, Kraterrand', '21:40 Uhr'); await m.wait(4.6);
    m.shot([tx - 1.9, ty + 2.9, tz + 2.4], [6, 114, -255], { to: [tx - 1.3, ty + 2.6, tz + 1.7], d: 6, fov: 46 }); await m.say('Tilo', 'Sechs Geräte. Mitten im Krater.'); await m.wait(.3);
    m.shot([tx + 1.2, ty + 1.45, tz - 1.9], T(), { to: [tx + .8, ty + 1.5, tz - 1.5], d: 6, fov: 30 }); W.key = face(tx + 5, ty + .4, tz - 5, [tx, ty + 1.3, tz], 46, 0xff9a50); quake(W, .35); await m.say('Tilo', 'Der Vulkan wacht nicht auf. Den rüttelt jemand.');
    const s1 = m.car('suv', -30, -189, 2.75, 0x0c0d0f, { locked: true, mode: 'ai' }), s2 = m.car('suv', -25, -183, 2.9, 0x0c0d0f, { locked: true, mode: 'ai' }); s1.off = s2.off = 1; s1.brk = s2.brk = 1; s1.lights = s2.lights = 1; vik.h.show = g1.h.show = g2.h.show = true; W.audio.door(); P.yaw = Math.atan2(vik.h.x - tx, vik.h.z - tz); P.sync(); for (const n of [vik, g1, g2]) n.h.y = M.groundH(n.h.x, n.h.z); vik.h.x = -23; vik.h.z = -197; g1.h.x = -27; g1.h.z = -198.5; g2.h.x = -20; g2.h.z = -196; vik.go = { x: tx - 1.8, z: tz + 5.4, v: 1.15 }; g1.go = { x: tx - 5, z: tz + 6.5, v: 1.15 }; g2.go = { x: tx + 1.2, z: tz + 8, v: 1.15 }; W.key = face(-31, 153.5, -184, [tx, ty + .8, tz], 150, 0xe8f0ff);
    m.shot(g(tx - 4.6, tz + 4.2, .5), () => [vik.h.x, vik.h.y + 1.15, vik.h.z], { to: g(tx - 4.2, tz + 3.6, .62), d: 6, fov: 44 }); await m.wait(.8); await m.say('Viktor', 'Sie messen zu genau, Herr Tilo.');
    m.shot([tx - 1.5, ty + 1.55, tz + 1.7], T(), { to: [tx - 1.2, ty + 1.55, tz + 1.35], d: 5, fov: 32 }); W.key = face(tx - 5, ty + 3, tz + 4, [tx, ty + 1.3, tz], 34, 0xe8f0ff); await m.say('Tilo', 'Und Sie lügen zu schlecht, Herr Meridian.');
    m.shot(g(tx - .6, tz + 2.7, 1.72), V, { to: g(tx - .75, tz + 3, 1.7), d: 5, fov: 32 }); W.key = face(tx + 1.500, ty + 3, tz + 2, [tx - 1.8, ty + 2.6, tz + 5.4], 44, 0xffb070); await m.say('Viktor', 'Holt mir das Heft. Den Rest regelt der Berg.');
    if (!m.skip) { quake(W, .9); A.whoosh(); W.key = face(-31, 154, -186, [-8, 150, -196], 260, 0xe8f0ff); W.auto = { x: -6, z: -188, v: 7 }; P.place(-12, -196, .9); m.shot(g(-3.5, -186, .9), () => [P.x, P.y + 1.1, P.z], { to: g(-1.5, -183, 1), d: 2.6, fov: 48 }); await m.wait(2); }
    W.auto = null; W.key = null; P.enter(car); car.lights = 1; W.cam3.snap(); m.cineEnd(); W.hud.fade(0, 0);
    // ---- Flucht
    W.music = 4; W.act.density = 0; for (const n of [vik, g1, g2]) { W.act.removeNpc(n); } W.hud.toast(W.touch() ? 'Rechts Gas und Bremse. Links die Pfeile zum Lenken.' : 'W: Gas. S: Bremse. A und D: lenken. Leertaste: Handbremse.', 7); let si = 1, prog = 26, off = 0, stage = 0; const rocks = new Rocks(m, W, car);
    m.chaser(s1, 27); m.chaser(s2, 25); W.later(1.8, () => { if (W.mis.cur === PROLOG) { s1.off = 0; } }); W.later(3.4, () => { if (W.mis.cur === PROLOG) s2.off = 0; });
    const falls = [[150, 3], [265, 3], [372, 4], [505, 3], [640, 4], [735, 3]]; m.chatBg([['Tilo', 'Komm schon, altes Mädchen. Einmal noch den Berg runter.'], ['Viktor', 'Er hat das Heft. Schaltet die Geräte ein. Alle sechs.'], ['Tilo', 'Das ist kein Beben. Das sind die!']]);
    m.bg(dt => { // Fortschritt, Felsschlag, Hilfe beim Abkommen
      car.hp = Math.max(car.hp, 55); let b = si, bd = 1e9; for (let i = Math.max(1, si - 3); i < Math.min(pts.length, si + 14); i++) { const d = dist2(car.x, car.z, ...pts[i]); if (d < bd) { bd = d; b = i; } } si = b; prog = S[si]; if (stage) return;
      while (falls.length && prog > falls[0][0] - 20) { const [s, n] = falls.shift(); quake(W, .85); for (let k = 0; k < n; k++) W.later(k * .55, () => { if (W.mis.cur !== PROLOG) return; const q = at(s + 30 + car.v * .9 + k * 13), dx = q[0] - M.PEAK.x, dz = q[1] - M.PEAK.z, l = Math.hypot(dx, dz) || 1; let up = 1; { const nx = Math.cos(q[2]), nz = -Math.sin(q[2]); if (M.terrainH(q[0] + nx * 18, q[1] + nz * 18) < M.terrainH(q[0] - nx * 18, q[1] - nz * 18)) up = -1; rocks.drop(q[0] + nx * up * 20, q[1] + nz * up * 20, q[0] - nx * up * 6, q[1] - nz * up * 6, 9 + R() * 3, .9 + R() * .9); } void l; }); }
      off = bd > 24 || car.v < .6 && bd > 11 ? off + dt : 0; if (off > 2.2) { off = -3; W.hud.fade(1, .25); W.later(.35, () => { const q = at(prog); car.x = q[0]; car.z = q[1]; car.yaw = q[2]; car.vx = car.vz = car.yr = 0; car.y = M.groundH(q[0], q[1]); car.settle(); W.cam3.snap(); W.hud.fade(0, .4); }); } });
    if (W.jump) { const q = at(S.at(-1) - 100); si = pts.length - 20; car.x = q[0]; car.z = q[1]; car.yaw = q[2]; car.settle(); prog = S.at(-1) - 100; }
    W.hud.goal('Flieh den <b>Kraterpass</b> hinunter', 'Gib Gas und weich den Felsen aus'); await m.until(() => { const q = at(Math.min(S.at(-1), prog + 90)); W.hud.markers = [{ x: q[0], z: q[1], h: 3 }]; return prog > S.at(-1) - 330 || dist2(car.x, car.z, 24, -500) < 26; });
    // ein Verfolger wird getroffen
    { const c = dist2(s1.x, s1.z, car.x, car.z) < dist2(s2.x, s2.z, car.x, car.z) ? s1 : s2; if (dist2(c.x, c.z, car.x, car.z) > 60) { const q = at(prog - 26); c.x = q[0]; c.z = q[1]; c.yaw = q[2]; c.vx = car.vx * .8; c.vz = car.vz * .8; c.settle(); } rocks.drop(c.x + 6, c.z + 6, c.x + c.vx * .8, c.z + c.vz * .8, 12, 1.7); W.later(1.1, () => { if (W.mis.cur === PROLOG && c.hp > 0) rocks.kill(c); }); m.chatBg([['Tilo', 'Einer weniger.']]); }
    await m.until(() => { const q = at(Math.min(S.at(-1), prog + 90)); W.hud.markers = [{ x: q[0], z: q[1], h: 3 }]; return prog > S.at(-1) - 95; }); stage = 1;
    const b1 = m.car('suv', -17, -640, 1.1, 0x0c0d0f, { locked: true, mode: 'ai' }), b2 = m.car('suv', 19, -637, -1.2, 0x0c0d0f, { locked: true, mode: 'ai' }); for (const b of [b1, b2]) { b.off = 1; b.lights = 1; b.brk = 1; b.heavy = 4; } m.chatBg([['Tilo', 'Die Straße ist dicht. Dann eben ohne Straße!']]);
    const bx = 4, bz = -732; await m.goal('Quer über die Wiese zum <b>Strand</b>', bx, bz, 17, { quiet: 1 });
    // ---- Film: Kap Norden
    W.hud.fade(1, .2); await m.wait(.25); W.music = 0; W.later(.1, () => A.rumble?.(0)); car.vx = car.vz = car.thr = 0; P.leave(true); car.x = 9; car.z = -734; car.yaw = 2.8; car.settle(); car.lights = 1; car.brk = 1; for (const b of [b1, b2, s1, s2]) { b.off = 1; b.vx = b.vz = b.thr = 0; } b1.x = -4; b1.z = -722; b1.yaw = 2.9; b2.x = 17; b2.z = -721; b2.yaw = -2.9; b1.settle(); b2.settle(); b1.y += 0; if (s1.hp > 0) W.cars.remove(s1); if (s2.hp > 0) W.cars.remove(s2);
    P.place(3, -746, Math.PI); const v2 = m.npc('m3', 5, -730, Math.PI, { col: 'viktor', name: 'Viktor' }), g3 = m.npc('m2', 1, -727, Math.PI, { col: 'thug', name: 'Wache' }), g4 = m.npc('m2', 9.500, -726, Math.PI, { col: 'thug', name: 'Wache' }); const py = P.y; m.cineStart(); W.key = { p: [8, py + 5, -724], a: [3, py + 1, -746], i: 110, c: 0xf0f4ff }; W.music = 6; W.hud.fade(0, .5);
    m.shot([-9, .9, -768], [4, 2.6, -736], { to: [-3, 1.3, -763], d: 7, fov: 40 }); await m.wait(2.2); v2.go = { x: 4, z: -737, v: 1.1 }; await m.say('Viktor', 'Hier ist die Insel zu Ende, Herr Tilo.');
    m.shot([1.9, py + 1.5, -748.3], [2.7, py + 1.52, -746], { to: [2.15, py + 1.52, -747.9], d: 8, fov: 30 }); W.key = { p: [0, py + 3, -750], a: [3, py + 1.4, -746], i: 30, c: 0xbcd4ff }; P.mime = 'phone'; if (!m.skip) { W.hud.call({ n: 'Juno', av: 'juno', s: 'wird angerufen …' }); A.dial?.(); await m.wait(1.5); W.hud.call({ n: 'Juno', av: 'juno', s: 'Mailbox · Aufnahme läuft' }); await m.wait(.35); } await m.say('Tilo', 'Juno, ich bin’s. Komm heim. Und ruf nicht an.'); if (!m.skip) { A.hang?.(); W.hud.call({ n: 'Juno', av: 'juno', s: 'Anruf beendet', tot: 1 }); await m.wait(.8); } W.hud.call(); P.mime = null;
    m.shot([2.3, py + 1.72, -746.9], () => [v2.h.x, v2.h.y + 1.45, v2.h.z], { d: 5, fov: 28 }); W.key = { p: [0, py + 3, -742], a: [4, py + 1.2, -737], i: 40, c: 0xffc090 }; await m.say('Viktor', 'Wen haben Sie angerufen?');
    P.yaw = Math.PI + .7; P.sync(); m.shot([1.7, py + 1.55, -747.9], [2.8, py + 1.56, -746], { to: [2, py + 1.56, -747.5], d: 5, fov: 27 }); W.key = { p: [0, py + 3, -750], a: [3, py + 1.4, -746], i: 32, c: 0xbcd4ff }; await m.say('Tilo', 'Die Einzige, die besser fährt als ich.');
    if (!m.skip) { W.key = { p: [8, py + 5, -724], a: [3, .6, -765], i: 210, c: 0xf0f4ff }; W.auto = { x: 1, z: -800, v: 6.5 }; m.shot([-4, .55, -775], () => [P.x, 1.1, P.z], { to: [-3, .7, -772], d: 5, fov: 44 }); await m.wait(2.7); W.audio.splash(); await m.wait(.3); }
    W.hud.fade(1, .04); W.music = 0; A.boomer?.(); W.auto = null; W.key = null; await m.wait(1.7); for (const n of [v2, g3, g4]) W.act.removeNpc(n); P.wear('juno'); P.h.show = false;
    await film(m, W); P.h.show = true; m.cineEnd(); P.god = false; m.me = null;
  }
};
/** Titelfilm: Rundflug im Morgenlicht, Junos Stimme, grosses Logo */
async function film(m, W) {
  const P = W.player, cut = async (o, t, h, at) => { if (m.skip) return; if (h !== undefined) m.time(h); if (at) { W.act.density = .8; P.place(at[0], at[1], 0); P.h.show = false; } m.shot(0, 0, { lin: 1, hand: 0, ...o }); await m.wait(t); };
  W.act.clear(); W.music = 5; await cut({ path: [[-900, 5, 640], [-740, 6, 610], [-560, 13, 585]], lookp: [[200, 38, 300], [200, 44, 260], [240, 52, 200]], d: 9.5, fov: 38 }, .3, 6.42, [-160, 420]); W.hud.fade(0, 1.6);
  if (!m.skip) { await m.wait(1.2); await m.say('Juno', 'Drei Jahre war ich nicht zu Hause.'); await m.wait(2.2); }
  await cut({ path: [[-520, 24, 330], [-700, 17, 262], [-850, 26, 246]], lookp: [[-760, 9, 200], [-900, 9, 200], [-1120, 24, 170]], d: 7.500, fov: 48 }, .4, 7.1, [-760, 200]); if (!m.skip) W.hud.call({ n: 'Tilo', av: 'tilo', s: 'Sprachnachricht · 0:04', txt: '„Komm heim. Und ruf nicht an.“' }); await m.say('Juno', 'Dann kam Tilos Nachricht. Sechs Wörter.'); await m.wait(1.6); W.hud.call();
  { const T = L.lightTop; await cut({ path: [[T.x + 74, T.y + 6, T.z + 40], [T.x + 58, T.y + 2, T.z - 34], [T.x + 6, T.y + 8, T.z - 74]], lookp: [[T.x, T.y - 6, T.z], [T.x, T.y - 5, T.z], [T.x, T.y - 5, T.z]], d: 7, fov: 44 }, .5, 6.7, [T.x - 30, T.z + 30]); } if (!m.skip) { W.hud.call({ n: 'Tilo', av: 'tilo', s: 'wird angerufen …' }); W.audio.dial?.(); W.later(1.7, () => { if (W.mis.cur === PROLOG && W.hud.cl) { W.audio.hang?.(); W.hud.call({ n: 'Tilo', av: 'tilo', s: 'Nicht erreichbar', tot: 1 }); } }); } await m.say('Juno', 'Seitdem geht er nicht mehr ans Telefon.'); await m.wait(1.2); W.hud.call();
  await cut({ path: [[0, 46, 470], [0, 24, 330], [0, 20, 200]], lookp: [[0, 60, 100], [0, 62, -40], [0, 84, -160]], d: 6.500, fov: 52 }, 3.4, 7.3, [6, 270]);
  await cut({ path: [[-250, 5, 700], [-160, 11, 664], [-96, 22, 632]], lookp: [[40, 14, 520], [60, 20, 490], [120, 34, 380]], d: 13, fov: 42, fov2: 48 }, .6, 6.48, [20, 440]); await m.say('Juno', 'Also nahm ich die letzte Fähre.'); if (!m.skip) { W.hud.logo(true); W.audio.boomer?.(); await m.wait(6.4); W.hud.fade(1, 1); await m.wait(1.1); } W.hud.logo(false); W.hud.fade(1, 0); W.music = 0;
}
