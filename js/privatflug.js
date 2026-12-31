// Ticketfluege ab Flughafen München: Ticket am Schalter kaufen, Ort auf der Karte antippen, im Privatjet hinfliegen. Man sitzt in der Kabine (Modell tools/make_privatjet.py -> assets/privatjet.json) und sieht durch die Fenster die echte Insel.
// Ansicht-Knopf wechselt zwischen Kabine und Aussenansicht. Fuer Mitspieler sieht es aus wie ein normaler Reisejet.
import { vorLeit } from './leitstelle.js';
import * as M from './world_map.js';
import { MUC } from './flughafen.js';
import { A, decode } from './assets.js'; import { Pool } from './props.js'; import { modelMaterial, glassMaterial } from './materials.js';
import { Car, fest } from './vehicles.js';
import { frisch, clamp, dist2, wrap } from './util.js';
const P2 = M.PISTE2, Y = P2.y, HOCH = 1.05 /* Kabinenboden ueber dem Fahrwerk */, SITZ = [-.8, -.55], AUGE_ = [-.72, HOCH + 1.16, -.42], euro = n => n.toLocaleString('de-DE') + ' €', weitT = d => d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d / 10) * 10} m`;
/** ein Privatjet ist teuer: 20.000 € fuer den Start, dazu 40 € je Meter */
export const ticketpreis = d => Math.round((20000 + d * 40) / 500) * 500;
const e = new Float32Array(16);
export class Privatflug {
  constructor(W) { this.W = W; this.f = null; this.p = null; this.z = null; W.shops.push({ x: MUC.schalter.x, z: MUC.schalter.z + 3.6, typ: 'reise', linie: 1, ticket: 1, d: 1, k: 'T', n: 'Privatjet', u: 'Flugticket kaufen', c: '#e9c46a' }); }
  async laden() {
    if (this.p) return; const j = await fetch(frisch('assets/privatjet.json')).then(r => { if (!r.ok) throw new Error('Privatjet fehlt'); return r.json(); }); for (const k in j) A.geo[k] = decode(j[k], k);
    const s = this.W.e.scene, m = modelMaterial(), alt = m.onBeforeCompile; m.envMapIntensity = .6;
    /* innen scheint keine Sonne durch die Decke: Kabinenlicht statt Sonnenlicht, Tag und Nacht gleich */ m.onBeforeCompile = (q, r) => { alt(q, r); q.fragmentShader = q.fragmentShader.replace('vMat.z < .5 && vMat.x > 60.', 'false' /* hier ist nichts abgenutzt */).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float li = .62 + .3 * normalize((vec4(normal, 0.) * viewMatrix).xyz).y; reflectedLight.directDiffuse = reflectedLight.directDiffuse * .06 + diffuseColor.rgb * vec3(.6, .53, .43) * li * mix(1., .42, uNight); reflectedLight.directSpecular *= .1; }'); }; this.p = { innen: new Pool(s, A.geo.pjet, m, 1), glas: new Pool(s, A.geo.pjetglas, glassMaterial(), 1, false) }; this.p.glas.m.renderOrder = 26; for (const k in this.p) { this.p[k].begin(); this.p[k].end(); }
  }
  nein() { const W = this.W; return W.mis.cur || W.job || W.resp || W.jobs?.d || W.reise.f || this.f ? 'Gerade nicht, du hast zu tun.' : W.act.level ? 'Mit Sternen bekommst du kein Ticket. Erst die Verfolger abhängen.' : W.player.car ? 'Steig erst aus.' : !W.abwehr.fliegen() ? 'Zum Flughafen darf nur, wer auf der Liste der Insel steht.' : ''; }
  open() {
    const W = this.W, n = this.nein(); if (n) return W.hud.toast(n, 3); this.laden().catch(x => console.error(x)); W.pause(true, 'karte'); const S = W.hud.pages; S.flug = this; this.z = null;
    S.kopf({ a: 'linie' }, 'Wohin möchtest du fliegen?', `Tipp einen Ort auf der Karte an. Du hast ${euro(Math.floor(W.cash))}.`);
  }
  /** Stelle zum Aussteigen: auf festem Boden, notfalls an der naechsten Strasse */
  platz(x, z) {
    if (M.terrainH(x, z) > .5 && Math.abs(x) < M.HALF - 20 && Math.abs(z) < M.HALF - 20) return { x, z }; const g = M.nearestEdge(x, z); if (g && dist2(g.x, g.z, x, z) < 160) return { x: g.x, z: g.z }; return null;
  }
  /** Tipp auf die Karte (pages.js) */
  tipp(x, z, S, o) {
    const W = this.W, P = W.player, q = this.platz(x, z); W.audio.click(); if (!q) { this.z = null; W.way = null; S.draw(); return S.kopf({ a: 'linie' }, 'Dort ist nur Wasser', 'Tipp einen Ort an Land an.'); }
    const d = dist2(P.x, P.z, q.x, q.z), p = ticketpreis(d), n = o?.n || 'deinem Ziel'; W.way = { x: q.x, z: q.z }; this.z = { ...q, n, p }; S.draw(); if (d < 350) return S.kopf({ a: 'linie' }, 'Das ist gleich nebenan', 'Dafür startet kein Jet. Tipp einen Ort an, der weiter weg ist.');
    S.kopf({ a: 'linie' }, o?.n ? `Flug nach ${n}` : 'Flug zu diesem Ort', `${weitT(d)} · ${W.cash < p ? `kostet ${euro(p)}, dafür reicht dein Geld nicht` : 'im Privatjet, mit Aussicht'}`); const k = document.querySelector('#kheim'); k.classList.remove('hide'); k.textContent = `Ticket kaufen · ${euro(p)}`; k.disabled = W.cash < p; k.onclick = () => { k.disabled = false; this.kauf(); };
  }
  kauf() {
    const W = this.W, z = this.z; if (!z || this.nein() || W.cash < z.p) return; W.way = null; W.updRoute(); W.pause(false); W.cash -= z.p; W.audio.coin(); W.save(0); this.los(z);
  }
  /** Flugweg: Start auf der Piste nach Sueden, Steigflug, Bogen zum Ziel, Sinkflug bis knapp davor. Immer mit Abstand ueber Bergen und Daechern */
  weg(z) {
    const X = P2.x, Q = [[X, Y, P2.z0 + 60], [X, Y, -1360], [X, Y, -1290], [X, Y, -1240], [X + 1, 14, -1160], [X, 42, -1040]], s = Math.sign(z.x - X) || 1, ost = z.x > 1000 && z.z < -900, a = [X + s * (ost ? 130 : 60), -900], l = dist2(a[0], a[1], z.x, z.z), n = Math.max(2, Math.round(l / 130)), H = (x, w) => { let h = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) h = Math.max(h, M.terrainH(x + i * 35, w + j * 35)); return h; }, L = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (z.x - a[0]) * t, w = a[1] + (z.z - a[1]) * t, b = Math.sin(Math.PI * t) * Math.min(60, l * .06); /* sanfter Bogen, damit man aus dem Fenster etwas sieht */ const dx = (z.z - a[1]) / l * b, dz = -(z.x - a[0]) / l * b, h = Math.min(150, 88 + i * 24); L.push([x + dx, Math.max(t > .999 ? 74 : h, H(x + dx, w + dz) + 72), w + dz]); }
    for (let r = 0; r < 3; r++) for (let i = 1; i < L.length - 1; i++) L[i][1] = Math.max(L[i][1], (L[i - 1][1] + L[i + 1][1]) / 2 - 6); Q.push(...L); const P = []; let g = 0;
    for (let i = 0; i < Q.length - 1; i++) { const a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 3)); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, p = [0, 1, 2].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3)); p[1] = Math.max(Y, p[1]); if (P.length) { const q = P[P.length - 1]; g += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } P.push([...p, g]); } } return P;
  }
  auf(s) { const P = this.f.P; let i = this.f.i || 0; while (i > 0 && P[i][3] > s) i--; while (i < P.length - 2 && P[i + 1][3] < s) i++; this.f.i = i; const a = P[i], b = P[i + 1], k = clamp((s - a[3]) / (b[3] - a[3] || 1)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  async los(z) {
    const W = this.W, P = W.player; W.control = false; W.hud.fade(1, .4); W.audio.door(); try { await Promise.all([this.laden(), new Promise(r => W.later(.6, r))]); } catch (x) { console.error(x); W.cash += z.p; W.control = true; W.hud.fade(0, .3); return W.hud.toast('Der Jet ist gerade nicht bereit. Du hast dein Geld zurück.', 4); }
    if (W.title || P.dead) { W.control = !W.title; W.hud.fade(0, .3); return; } const w = this.weg(z), a = w[0]; for (const q of [...W.cars.list]) if (q !== P.car && !q.rp && !q.net && Math.abs(q.x - a[0]) < 16 && q.z > P2.z0 - 10 && q.z < P2.z1 + 10) W.cars.remove(q);
    const c = W.cars.add(new Car('kormoran', a[0], a[2], 0, [.42, .02, .03])); c.free = c.keep = c.linie = c.chauf = c.god = 1; c.klau = 0; c.sitz = AUGE_; c.lehn = 1; P.leave(true); P.enter(c); this.f = { c, z, P: w, g: w[w.length - 1][3], s: 0, v: 0, t: 0, ly: 0, mode: W.cam3.mode }; c.bahn = (_, h) => { if (this.f?.c === c) this.flug(h); };
    W.cam3.mode = 3; W.cam3.snap(); W.cam3.yaw = c.yaw; W.cam3.free = 9; this.kino(0); W.control = true; W.hud.fade(0, .7); W.hud.lc = c; W.hud.toast(`„Willkommen an Bord! ${z.n === 'deinem Ziel' ? 'Lehn dich zurück, wir bringen dich hin.' : `Wir fliegen nach ${z.n}.`}“`, 4.5); W.later(5.5, () => { if (this.f?.c === c) W.hud.toast('Wischen: umsehen und aus dem Fenster schauen. Ansicht-Knopf: Jet von außen.', 5); });
  }
  /** Lage in der Kabine -> Welt */
  welt(x, y, z) { const c = this.f?.c || this.gast, n = { x: 0, y: 0, z: 0 }; fest(c, n, x, y, z); return [n.x, n.y, n.z]; }
  /** Bilder beim Start: durch die Kabine, dann neben dem Sitz */
  kino(n) { const S = [[[.12, HOCH + 1.72, -3.6], [.1, HOCH + 1.55, -1.7], [-.15, HOCH + .95, 2.5], 66, 3.6], [[.18, HOCH + 1.36, 1.15], [.05, HOCH + 1.3, .9], [-.95, HOCH + .92, -.75], 58, 3.4]][n]; this.f.kn = n; this.f.kt = S?.[4] || 0; const c3 = this.W.cam3; if (!S) { c3.cine = null; c3.snap(); this.fenster(this.f.c); return; } c3.cine = { t: 0, d: S[4], from: () => this.welt(...S[0]), to: () => this.welt(...S[1]), look: () => this.welt(...S[2]), fov: S[3], hand: .004, lin: 1 }; }
  flug(dt) {
    const f = this.f; if (!f) return; const W = this.W, P = W.player, c = f.c, h = Math.max(dt, .001); f.t += dt; if (c.gone || c.hp <= 0 || P.car !== c) return this.weg_();
    if (f.t > 3.4) f.v = Math.min(f.v + (f.s > 60 ? 11 : 9) * dt, f.s < 190 ? 58 : 84); f.s = Math.min(f.g, f.s + f.v * dt); const [x, y, z] = this.auf(f.s), [x1, y1, z1] = this.auf(Math.min(f.g, f.s + 14)), [x0, y0, z0] = this.auf(Math.max(0, f.s - 9)), l = Math.hypot(x1 - x0, z1 - z0) || 1; c.vx = (x - c.x) / h; c.vz = (z - c.z) / h; c.vy = (y - c.y) / h;
    const yaw = Math.atan2(x1 - x0, z1 - z0), yr = wrap(yaw - f.ly) / h; f.ly = yaw; const k = 1 - Math.exp(-2.2 * dt), luft = y > Y + .5; c.yr += (clamp(yr, -1, 1) - c.yr) * k; c.x = x; c.y = y; c.z = z; c.yaw = yaw; c.pitch += (-Math.atan2(y1 - y0, l) * .7 - c.pitch) * k; c.roll += ((luft ? clamp(-c.yr * 1.9, -.42, .42) : 0) - c.roll) * k; c.fp = c.pitch; c.fly = luft; c.air = luft ? 1 : 0; c.fv = f.v; c.thr = .8; c.brk = 0; c.steer = 0;
    if (!f.nah && f.s > f.g - 520) { f.nah = 1; W.hud.toast('„Bitte anschnallen, wir setzen zur Landung an.“', 4); } if (f.s >= f.g - 2) this.ende();
  }
  /** Linienflug (reise.js): dieselbe Kabine, man sitzt drin und schaut sich um */
  async einladen(c) { try { await this.laden(); } catch (x) { return console.error(x); } const W = this.W; if (c.gone || W.player.car !== c || this.f) return; c.sitz = AUGE_; c.lehn = 1; c.chauf = c.god = 1; this.gast = c; this.gm = W.cam3.mode; W.cam3.mode = 3; W.cam3.snap(); this.fenster(c); }
  /** Blick aus dem Fenster neben dem Sitz, schraeg nach vorn und hinunter; Wischen schaut woandershin und bleibt dort */
  fenster(c) { const k = this.W.cam3; k.yaw = wrap(c.yaw - 1.25); k.pitch = .16; k.kopf = -1.25; k.free = 0; }
  gastSitz() { const W = this.W, P = W.player, c = this.gast, h = P.h; if (W.title || P.dead || P.car !== c || c.gone) { this.gast = null; c.hid = 0; c.chauf = 0; h.show = true; h.anim = 'idle'; W.cam3.mode = this.gm === 3 ? 0 : this.gm; return; } const drin = W.cam3.cockpit; c.hid = drin ? 1 : 0; h.show = false; h.aim = 0; h.speed = h.sv = 0; h.anim = 'sit'; fest(c, h, SITZ[0], HOCH, SITZ[1]); }
  /** statt der Eingaben des Spielers (player.js) */
  lenk() { }
  weg_() { const f = this.f, c3 = this.W.cam3; this.f = null; if (!f) return; if (f.kt > 0 && c3.cine) c3.cine = null; c3.mode = f.mode === 3 ? 0 : f.mode; f.c.bahn = null; f.c.hid = 0; f.c.chauf = 0; if (this.W.player.car !== f.c) this.W.cars.remove(f.c); this.W.player.h.show = true; this.W.player.h.anim = 'idle'; }
  ende() {
    const f = this.f, W = this.W, P = W.player; if (!f || f.zu) return; f.zu = 1; W.control = false; W.hud.fade(1, .5); W.later(.8, () => { if (this.f !== f) return; const drin = P.car === f.c; this.weg_(); if (drin) P.leave(true); W.cars.remove(f.c); if (W.title || P.dead) return; const g = M.groundH(f.z.x, f.z.z), q = vorLeit(f.z.x, f.z.z) || { x: f.z.x, z: f.z.z }; M.pushOut(q, .6, g + .1, g + 1.7); P.place(q.x, q.z, 0); W.net?.daneben(); W.cam3.snap(); W.control = true; W.hud.fade(0, .7); W.audio.good(); W.hud.toast(f.z.n === 'deinem Ziel' ? 'Angekommen! Danke für deinen Flug.' : `Angekommen: ${f.z.n}. Danke für deinen Flug!`, 4); W.save(0); });
  }
  update(dt) {
    if (this.gast) this.gastSitz(); const f = this.f; if (!f) return; const W = this.W, P = W.player, c = f.c, h = P.h; if (W.title || P.dead || P.car !== c) return this.weg_(); if (f.kt > 0 && (f.kt -= dt) <= 0) this.kino(f.kn + 1);
    const drin = !!W.cam3.cine || W.cam3.cockpit; c.hid = drin ? 1 : 0; h.show = !!W.cam3.cine; h.aim = 0; h.speed = h.sv = 0; h.steer = 0; h.anim = 'sit'; fest(c, h, SITZ[0], HOCH, SITZ[1]);
  }
  zeichnen() {
    const p = this.p; if (!p) return; const f = this.f, an = f && f.c.hid || this.gast?.hid; if (!an && !this.war) return; this.war = an; for (const k in p) p[k].begin(); if (an) { const o = this.welt(0, HOCH, 0), r = [this.welt(1, HOCH, 0), this.welt(0, HOCH + 1, 0), this.welt(0, HOCH, 1)]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) e[i * 4 + j] = r[i][j] - o[j]; e[12 + i] = o[i]; } e[15] = 1; for (const k in p) p[k].add(e, 1, 1, 1, 0); } for (const k in p) p[k].end();
  }
}
