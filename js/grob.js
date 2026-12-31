// Grobe Fassung eines Modells fuer die Ferne: Eckpunkte, die in derselben kleinen Zelle liegen, werden zu einem. Damit kostet ein Soldat der grossen Kolonne weit weg nur noch einen Bruchteil (schar.js).
import * as THREE from '../vendor/three.module.min.js';
/** zelle in Metern; teil(i): Gruppe, ueber deren Grenze nie verschmolzen wird */
export function grob(g, zelle, teil = () => 0) {
  const P = g.attributes.position, I = g.index?.array, n = I ? I.length : P.count, K = new Map(), an = new Int32Array(P.count), k = [], da = new Set(), z = v => Math.round(v / zelle);
  for (let i = 0; i < P.count; i++) { const s = z(P.getX(i)) + ',' + z(P.getY(i)) + ',' + z(P.getZ(i)) + ',' + teil(i), v = K.get(s); if (v === undefined) { K.set(s, i); an[i] = i; } else an[i] = v; }
  for (let i = 0; i < n; i += 3) { const a = an[I ? I[i] : i], b = an[I ? I[i + 1] : i + 1], c = an[I ? I[i + 2] : i + 2]; if (a === b || b === c || a === c) continue; const m = Math.min(a, b, c), s = a === m ? a + ',' + b + ',' + c : b === m ? b + ',' + c + ',' + a : c + ',' + a + ',' + b; if (da.has(s)) continue; da.add(s); k.push(a, b, c); }
  /* nur die benutzten Eckpunkte mitnehmen */ const neu = new Map(), idx = k.map(i => { let v = neu.get(i); if (v === undefined) neu.set(i, v = neu.size); return v; }), o = new THREE.BufferGeometry(); o.setIndex(idx);
  for (const q in g.attributes) { const a = g.attributes[q]; if (a.isInstancedBufferAttribute) continue; const s = a.itemSize, C = a.array.constructor, r = new C(neu.size * s), st = a.isInterleavedBufferAttribute ? a.data.stride : s, of = a.offset || 0; for (const [alt, v] of neu) for (let j = 0; j < s; j++) r[v * s + j] = a.array[alt * st + of + j]; const b = new THREE.BufferAttribute(r, s, a.normalized); b.gpuType = a.gpuType; o.setAttribute(q, b); }
  o.computeBoundingSphere(); o.computeBoundingBox(); return o;
}
