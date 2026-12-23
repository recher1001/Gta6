import * as THREE from 'three';
import { loadPeople } from './humans.js';
export const A = { geo: {}, meta: {}, tex: {} };
const b64 = s => { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u; };

const BARK = { pine0: 251, pine1: 251, olive: 251, plane: 251, cypress: 251, palm: 254 }; // Rauheit als Kennung fuer Rindenmuster
function decode(m, name) {
  const bark = BARK[name];
  const vb = b64(m.vb), n = m.v, s = m.s, dv = new DataView(vb.buffer), g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4);
  const uv = m.uv ? new Uint16Array(n * 2) : null, bone = m.sk ? new Uint8Array(n * 4) : null;
  for (let i = 0; i < n; i++) {
    const o = i * s;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = m.lo[k] + dv.getUint16(o + k * 2, true) / 65535 * m.ext[k]; nor[i * 4 + k] = vb[o + 8 + k] << 24 >> 24; }
    for (let k = 0; k < 4; k++) { col[i * 4 + k] = vb[o + 12 + k]; mat[i * 4 + k] = vb[o + 16 + k]; } if (bark && mat[i * 4] > 235) mat[i * 4] = bark;
    let p = o + 20;
    if (uv) { uv[i * 2] = dv.getUint16(p, true); uv[i * 2 + 1] = dv.getUint16(p + 2, true); p += 4; }
    if (bone) for (let k = 0; k < 4; k++) bone[i * 4 + k] = vb[p + k];
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, false));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  if (bone) g.setAttribute('aBone', new THREE.BufferAttribute(bone, 4, false));
  const ib = b64(m.ib); g.setIndex(new THREE.BufferAttribute(m.v < 65536 ? new Uint16Array(ib.buffer) : new Uint32Array(ib.buffer), 1));
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const loadImg = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bild fehlt: ' + url)); i.src = url; });

// Kachelbogen -> Texture-Array (wiederholt sich sauber, ohne Naehte)
async function arrayTex(url, layers, size, srgb, aniso) {
  const img = await loadImg(url), src = img.width / 4, c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * layers);
  for (let i = 0; i < layers; i++) {
    x.save(); x.translate(0, size); x.scale(1, -1); x.drawImage(img, (i % 4) * src, Math.floor(i / 4) * src, src, src, 0, 0, size, size); x.restore();
    data.set(x.getImageData(0, 0, size, size).data, i * size * size * 4);
  }
  const t = new THREE.DataArrayTexture(data, size, size, layers); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };   // Kopie im Hauptspeicher freigeben
  t.needsUpdate = true; c.width = 1; return t;
}
export async function loadAssets(renderer, small, progress) {
  let done = 0; const total = 9, tick = l => progress((done += 1) / total, l), an = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy()), size = small ? 256 : 512;
  const jobs = [
    loadPeople(small, k => progress((done += k * 3) / total, 'Figuren'), renderer, an),
    fetch('assets/models.json').then(r => { if (!r.ok) throw new Error('Modelle fehlen'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); A.meta[k] = j[k]; j[k].vb = j[k].ib = null; } tick('Autos und Figuren'); }),
    arrayTex('assets/facade_a.webp', 24, size, true, an).then(t => { A.tex.facA = t; tick('Fassaden'); }),
    arrayTex('assets/facade_b.webp', 24, size, false, an).then(t => { A.tex.facB = t; tick('Fassaden'); }),
    arrayTex('assets/ground_a.webp', 10, size, true, an).then(t => { A.tex.gndA = t; tick('Straßen'); }),
    arrayTex('assets/ground_b.webp', 10, size, false, an).then(t => { A.tex.gndB = t; tick('Straßen'); }),
    loadImg('assets/leaves.webp').then(i => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; t.needsUpdate = true; A.tex.leaf = t; tick('Bäume'); })];
  await Promise.all(jobs);
}
