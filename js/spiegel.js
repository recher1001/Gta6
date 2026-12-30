import * as THREE from '../vendor/three.module.min.js';
import { G } from './materials.js';
// Echtes Spiegelbild der Umgebung: ein kleiner Wuerfel um den Spieler, je Bild wird nur eine Seite neu gezeichnet. Zwei Wuerfel wechseln sich ab.
export class Spiegel {
  constructor(r, scene, size) { this.r = r; this.scene = scene; this.i = 0; this.full = 1; this.make(size); }
  make(size) { this.t?.forEach(t => t.dispose()); this.size = size; this.t = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })); this.cc = new THREE.CubeCamera(.3, 1400, this.t[0]); this.cc.layers.set(1); this.cc.children.forEach(c => { c.layers.mask = 2; }); this.cc.coordinateSystem = this.r.coordinateSystem; this.cc.updateCoordinateSystem(); this.f = 0; this.full = 1; G.uEnv.value = this.t[1].texture; }
  add(...o) { for (const x of o) x.traverse(c => c.layers.enable(1)); }
  update(p, frame) {
    let n = 1; const q = this.cc.position; if (Math.hypot(p.x - q.x, p.z - q.z) > 45) { this.full = 1; this.f = 0; } if (this.full) { n = 6 - this.f; this.full = 0; } else if (this.halt || this.every > 1 && (frame + 1) % this.every) return; /* um ein Bild versetzt zum Schatten: beide im selben Bild ergaben abwechselnd ein teures und ein billiges Bild */ const r = this.r, s = this.scene, au = s.matrixWorldAutoUpdate, sh = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; s.matrixWorldAutoUpdate = false;
    while (n--) { const t = this.t[this.i]; if (this.f === 0) { this.cc.position.set(p.x, p.y, p.z); this.cc.updateMatrixWorld(true); } t.texture.generateMipmaps = this.f === 5; r.setRenderTarget(t, this.f); r.clear(); r.render(s, this.cc.children[this.f]); if (++this.f === 6) { this.f = 0; this.i ^= 1; G.uEnv.value = t.texture; G.uEnvP.value.copy(this.cc.position); } }
    r.setRenderTarget(null); s.matrixWorldAutoUpdate = au; r.shadowMap.needsUpdate = sh;
  }
}
