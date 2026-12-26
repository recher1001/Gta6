// Gewitter: in starken Regenabschnitten blitzt es, der Donner kommt je nach Entfernung spaeter. Haengt an der Uhrzeit, darum sehen alle Mitspieler dieselben Blitze.
import * as THREE from '../vendor/three.module.min.js';
import { rng, clamp } from './util.js';
const TAKT = 11, NS = 420, sanft = matchMedia('(prefers-reduced-motion:reduce)');
export class Gewitter {
  constructor(W, scene) {
    this.W = W; this.k = 0; this.t = 9; this.next = null; this.offen = []; this.fest = null;
    const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(NS * 6); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setDrawRange(0, 0);
    this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.6, 8), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = this.m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.visible = false; m.renderOrder = 5; scene.add(m);
  }
  /** Bahn des Blitzes von der Wolke zum Boden, als schmale Baender quer zum Blick */
  bahn(x, z, saat) {
    const r = rng(saat), c = this.W.cam.position, l = Math.hypot(x - c.x, z - c.z) || 1, qx = -(z - c.z) / l, qz = (x - c.x) / l, p = this.p; let n = 0;
    const ast = (px, py, pz, ziel, breit, tiefe) => { const st = tiefe ? 7 : 24, dy = (py - ziel) / st, zug = tiefe ? (r() < .5 ? -1 : 1) * (10 + 14 * r()) : 0; let seite = 0;
      for (let i = 0; i < st && n < NS / 2 - 1; i++) { seite = seite * .35 + (r() - .5) * 34 + zug; const nx = px + qx * seite, nz = pz + qz * seite, ny = i === st - 1 && !tiefe ? ziel : py - dy * (.7 + .6 * r()), b0 = breit * (tiefe ? 1 - i / st : 1), b1 = breit * (tiefe ? 1 - (i + 1) / st : 1), o = n++ * 18; const L = Math.hypot(seite, ny - py) || 1, ux = (py - ny) / L, uy = seite / L;
        const e = (k, X, Y, Z, b) => { p[o + k * 3] = X + qx * ux * b; p[o + k * 3 + 1] = Y + uy * b; p[o + k * 3 + 2] = Z + qz * ux * b; }; e(0, px, py, pz, b0); e(1, px, py, pz, -b0); e(2, nx, ny, nz, b1); e(3, nx, ny, nz, b1); e(4, px, py, pz, -b0); e(5, nx, ny, nz, -b1);
        px = nx; py = ny; pz = nz; if (!tiefe && i > 3 && i < 20 && r() < .24) ast(px, py, pz, py - 90 - 90 * r(), breit * .5, 1); } };
    ast(x + (r() - .5) * 160, 430, z + (r() - .5) * 160, -4, .55 + l * .0011, 0); this.g.setDrawRange(0, n * 6); this.g.attributes.position.needsUpdate = true;
  }
  schlag(x, z, saat, nah = 1) { const c = this.W.cam.position, d = Math.hypot(x - c.x, z - c.z); if (nah) this.bahn(x, z, saat); else this.g.setDrawRange(0, 0); this.t = 0; this.st = clamp(1.25 - d / 1500, .3, 1); this.m.visible = !!nah && !this.W.raum.an; this.offen.push([d / 340, d]); }
  update(dt) {
    const W = this.W, a = W.regen.a * (1 - W.schnee.cold), an = this.fest ?? (a > .68 && !W.title && !W.mis.cine); if (an) { const s = Date.now() / 1000, k = Math.floor(s / TAKT); if (k !== this.k) { this.k = k; const r = rng(k % 1e6 * 31 + 7); this.next = r() < .62 ? { u: r() * (TAKT - 1), x: -1500 + 2300 * r(), z: -900 + 1500 * r(), saat: k % 1e6, nah: r() < .7 } : null; } const n = this.next; if (n && s - k * TAKT > n.u) { this.next = null; if (s - k * TAKT < n.u + 1.5) this.schlag(n.x, n.z, n.saat, n.nah); } } else this.next = null;
    for (const o of this.offen) if ((o[0] -= dt) < 0) W.audio.donner(o[1], W.raum.an); if (this.offen.length) this.offen = this.offen.filter(o => o[0] >= 0);
    let f = 0; if (this.t < 1) { this.t += dt; const t = this.t; f = Math.max(0, 1 - t / .11) + .75 * Math.max(0, 1 - Math.abs(t - .2) / .07) + .3 * Math.max(0, 1 - Math.abs(t - .42) / .2); this.mat.opacity = Math.min(1, f * 1.3); if (t >= 1 || t > .65) { this.m.visible = false; f = 0; } }
    W.e.sky.blitz = sanft.matches || W.raum.an ? 0 : f * (this.st || 0); W.e.spiegel.halt = W.e.sky.blitz > .01; /* sonst bliebe der Blitz in Pfuetzen haengen */
  }
}
