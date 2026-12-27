// Fotomodus: Das Spiel steht still, die Kamera fliegt frei um die Figur. Bild mit Filter aufnehmen und sichern (iPad und Handy ueber "Teilen", PC als Download).
import { clamp } from './util.js';
import { I, unlock, relock } from './input.js';
import { GESTEN } from './gesten.js';
import { pruefe } from './motive.js';
import * as M from './world_map.js';
const WEIT = 16, FARBEN = [['Normal', 0, 1, 1, 1], ['Warm', 0, 1.1, 1, .84], ['Kühl', .12, .9, 1, 1.13], ['Verblasst', .5, 1.08, 1, .88], ['Schwarzweiß', 1, 1, 1.04, 1.09]];
const el = (t, c = '', s = '') => { const n = document.createElement(t); if (c) n.className = c; if (s) n.textContent = s; return n; };
export class Foto {
  constructor(W) { this.W = W; this.an = false; this.f = 0; this.P = new Map(); }
  frei() { const W = this.W; return !(W.title || W.mis.cine || W.resp || W.player.dead || W.act.level || W.laden.on || W.raum.lad || !W.control); }
  auf() {
    const W = this.W, c = W.cam; if (this.an) return; if (!this.frei()) return W.hud.toast(W.act.level ? 'Mit Sternen geht kein Foto.' : 'Gerade geht kein Foto.', 3); W.hud.pages.close(); unlock(); this.an = true; W.paused = true; W.lauf = W.halt = false; W.audio.hold(true);
    const m = this.mitte(); this.o = [c.position.x - m[0], c.position.y - m[1], c.position.z - m[2]]; /* gewuenschter Platz, von der Figur aus */ const d = W.camDir; c.getWorldDirection(d); this.yaw = Math.atan2(d.x, d.z); this.pitch = Math.asin(clamp(d.y, -1, 1)); this.fov = this.fov0 = c.fov; this.zeig = W.player.h.show; this.gray = W.e.post.u.gray.value; this.farbe(0); this.bau(); document.body.classList.add('seite', 'foto');
  }
  mitte() { const P = this.W.player, o = P.car || P; return [o.x, o.y + (P.car ? 1.1 : P.state === 'swim' ? .4 : 1.35), o.z]; }
  /** um die Figur drehen: Platz und Blick zugleich, sie bleibt im Bild stehen */
  dreh(a, b) { const O = this.o, c = Math.cos(a), s = Math.sin(a), p = clamp(this.pitch + b, -1.45, 1.3); b = p - this.pitch; [O[0], O[2]] = [O[0] * c + O[2] * s, O[2] * c - O[0] * s]; this.yaw += a; const S = Math.sin(this.yaw), K = Math.cos(this.yaw), v = O[0] * S + O[2] * K, q = O[2] * S - O[0] * K, w = v * Math.cos(b) - O[1] * Math.sin(b); O[1] = v * Math.sin(b) + O[1] * Math.cos(b); O[0] = w * S - q * K; O[2] = w * K + q * S; this.pitch = p; }
  /** weiter = 0: es oeffnet sich gleich eine andere Seite, das Spiel bleibt also angehalten */
  zu(weiter = 1) {
    if (!this.an) return; const W = this.W; this.an = false; this.P.clear(); this.weg(); this.n.remove(); this.n = null; document.body.classList.remove('seite', 'foto'); W.player.h.show = this.zeig; if (this.ps) { this.ps = 0; W.player.h.anim = this.an0; } W.e.post.u.gray.value = this.gray; W.e.post.u.ton.value.set(1, 1, 1); W.cam.fov = this.fov0; W.cam3.snap(); if (weiter) { W.pause(false); relock(); }
  }
  farbe(i) { const u = this.W.e.post.u, f = FARBEN[this.f = i]; u.gray.value = f[1]; u.ton.value.set(f[2], f[3], f[4]); }
  bau() {
    const W = this.W, n = this.n = el('div'); n.id = 'foto'; const feld = el('div', 'ffeld'), kn = (c, t, f, s = '') => { const b = el('button', c, s); b.type = 'button'; b.setAttribute('aria-label', t); b.onclick = () => { W.audio.click(); f(b); }; return b; };
    const leiste = el('div', 'fleiste'), farb = kn('fk', 'Filter wechseln', b => { this.farbe((this.f + 1) % FARBEN.length); b.textContent = 'Filter: ' + FARBEN[this.f][0]; }, 'Filter: Normal'), ich = kn('fk', 'Figur ein- oder ausblenden', b => { const h = W.player.h; h.show = !h.show; b.textContent = h.show ? 'Figur: an' : 'Figur: aus'; }, this.zeig ? 'Figur: an' : 'Figur: aus'), zoom = el('input'); if (!this.zeig) ich.disabled = true;
    zoom.type = 'range'; zoom.min = 15; zoom.max = 90; zoom.step = 1; zoom.value = 105 - this.fov; zoom.setAttribute('aria-label', 'Zoom'); zoom.oninput = () => { this.fov = 105 - zoom.value; }; this.zr = zoom; const z = el('label', 'fz'); z.append(el('span', '', 'Zoom'), zoom); const P0 = W.player, pose = kn('fk', 'Pose wechseln', b => { this.ps = (this.ps + 1) % (GESTEN.length + 1); const g = GESTEN[this.ps - 1]; W.gesten.pose(g ? g[1] : '', g?.[3]); b.textContent = 'Pose: ' + (g ? (g[1] === 'text' ? 'Handy' : g[0]) : 'Normal'); }, 'Pose: Normal'); this.ps = 0; this.an0 = P0.h.anim; if (P0.car || P0.state !== 'foot' || P0.h.anim === 'fall' || P0.h.anim === 'jump') pose.hidden = true; leiste.append(farb, ich, pose, z);
    const aus = kn('faus', 'Foto aufnehmen', () => this.knips()); const steuer = el('div', 'fsteuer'); for (const [k, t, s] of [['v', 'Vorwärts', '▲'], ['l', 'Nach links', '◀'], ['r', 'Nach rechts', '▶'], ['z', 'Zurück', '▼'], ['h', 'Höher', '+'], ['t', 'Tiefer', '−']]) { const b = el('button', 'fs f' + k, s); b.type = 'button'; b.setAttribute('aria-label', t); b.onpointerdown = e => { e.preventDefault(); this['k' + k] = 1; b.setPointerCapture?.(e.pointerId); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { this['k' + k] = 0; }; this['k' + k] = 0; steuer.append(b); }
    n.append(feld, kn('fzu', 'Fotomodus beenden', () => this.zu(), 'Fertig'), el('p', 'fhilf', I.touch ? 'Ziehen dreht die Kamera, zwei Finger zoomen, Pfeile verschieben' : 'Ziehen dreht die Kamera, WASD und Q, E verschieben, Leertaste macht das Foto'), steuer, leiste, aus); document.body.append(n);
    /* ein Finger dreht, zwei Finger zoomen */ const P = this.P; feld.onpointerdown = e => { P.set(e.pointerId, [e.clientX, e.clientY]); try { feld.setPointerCapture(e.pointerId); } catch { /* schon wieder weg */ } this.kn = 0; };
    feld.onpointermove = e => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; if (P.size === 1) { const s = .0058 * Math.min(1, this.fov / 50); this.dreh(-dx * s, -dy * s); } q[0] = e.clientX; q[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()], w = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.kn) this.zoom(this.fov * this.kn / Math.max(20, w)); this.kn = w; } };
    feld.onpointerup = feld.onpointercancel = e => { P.delete(e.pointerId); this.kn = 0; }; feld.onwheel = e => { e.preventDefault(); this.zoom(this.fov * (1 + clamp(e.deltaY, -60, 60) * .0016)); };
  }
  zoom(f) { this.fov = clamp(f, 15, 90); this.zr.value = 105 - this.fov; }
  taste(k) { if (k === 'Escape' || k === 'KeyP') { if (this.b) this.weg(); else this.zu(); } else if ((k === 'Space' || k === 'Enter') && !this.b && document.activeElement?.tagName !== 'BUTTON') this.knips(); }
  /** jedes Bild: bewegen, aber nahe bei der Figur und nie durch Waende oder in den Boden */
  bild(dt) {
    const W = this.W, P = W.player, D = I.down, t = this.b ? 0 : dt * 4.2, s = Math.sin(this.yaw), k = Math.cos(this.yaw), v = (D.KeyW || D.ArrowUp || this.kv ? 1 : 0) - (D.KeyS || D.ArrowDown || this.kz ? 1 : 0), r = (D.KeyD || D.ArrowRight || this.kr ? 1 : 0) - (D.KeyA || D.ArrowLeft || this.kl ? 1 : 0), h = (D.KeyE || this.kh ? 1 : 0) - (D.KeyQ || this.kt ? 1 : 0);
    const O = this.o, [mx, my, mz] = this.mitte(), weit = P.car ? WEIT + P.car.L * 2 : WEIT; if (t && (v || r || h)) { O[0] += (s * v - k * r) * t; O[1] += h * t * .7; O[2] += (k * v + s * r) * t; }
    const l = Math.hypot(...O) || .01, w = Math.min(weit, M.ray(mx, my, mz, O[0] / l, O[1] / l, O[2] / l, Math.min(l, weit) + .3) - .25), f = l > w ? Math.max(.35, w) / l : 1, x = mx + O[0] * f, z = mz + O[2] * f, g = Math.max(M.groundH(x, z, my + O[1] * f + .5), W.raum.an ? -1e9 : 0) + .25, y = Math.max(g, my + O[1] * f); if (v || r || h) { O[0] = x - mx; O[1] = y - my; O[2] = z - mz; } // beim Schieben gilt, was wirklich ging
    const c = W.cam, p = Math.cos(this.pitch); c.position.set(x, y, z); c.lookAt(x + s * p, y + Math.sin(this.pitch), z + k * p); c.fov = this.fov; c.getWorldDirection(W.camDir);
  }
  knips() {
    const W = this.W, e = W.e; if (this.b) return; this.b = 1; const skala = e.scale; e.scale = 1; /* fuer das Foto volle Aufloesung */ W.tick(.001); W.tick(.001); e.canvas.toBlob(q => { e.scale = skala; if (!this.an) return; if (!q) { this.b = null; return W.hud.toast('Das Foto hat nicht geklappt.', 3); } this.vorschau(q, neu); }, 'image/jpeg', .93); W.tages.tat('foto'); const neu = pruefe(W); W.audio.click();
  }
  vorschau(q, neu) {
    const d = new Date(), z = v => String(v).padStart(2, '0'), name = `salzwind-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.jpg`, u = this.u = URL.createObjectURL(q), n = this.b = el('div', 'fvor'), i = el('img'), r = el('div', 'fwahl'), datei = new File([q], name, { type: 'image/jpeg' }); let teil = false; try { teil = I.touch && !!navigator.canShare?.({ files: [datei] }); } catch { /* kann es nicht */ }
    i.src = u; i.alt = 'Dein Foto'; const nochmal = el('button', 'fk', 'Noch ein Foto'), sich = el('button', 'fk erst', 'Foto sichern'); nochmal.type = sich.type = 'button'; nochmal.onclick = () => { this.W.audio.click(); this.weg(); };
    sich.onclick = async () => { const laden = () => { const a = el('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); sich.textContent = 'Gesichert'; }; if (!teil) return laden(); try { await navigator.share({ files: [datei] }); sich.textContent = 'Gesichert'; } catch (x) { if (x?.name !== 'AbortError') laden(); } }; r.append(nochmal, sich); n.append(i); if (neu) n.append(el('p', 'fneu', neu)); n.append(r); this.n.append(n);
  }
  weg() { if (this.b?.remove) this.b.remove(); this.b = null; const u = this.u; this.u = null; if (u) setTimeout(() => URL.revokeObjectURL(u), 20000); }
}
