// Lädt und entpackt alle Modelle, Texturen, Himmel und Figuren beim Start und meldet den Fortschritt an den Ladebalken.
import * as THREE from '../vendor/three.module.min.js';
import { loadPeople } from './humans.js';
import { frisch } from './util.js';
import { tor, einmal } from './speicher.js';
export const A = { geo: {}, meta: {}, tex: {} };
const b64 = s => { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u; };

const BARK = { pine0: 251, pine1: 251, olive: 251, plane: 251, cypress: 251, palm: 254 }; // Rauheit als Kennung fuer Rindenmuster
/** Gepackte Modelldaten (tools/packen.py) zurueckrechnen: Spalten mit Unterschieden -> Zeilen */
const auf = (q, n, s) => { const o = new Uint8Array(q.length); for (let c = 0, i = 0; c < s; c++) for (let k = 0, v = 0, p = c; k < n; k++, p += s) { v = v + q[i++] & 255; o[p] = v; } return o; };
const aufI = (q, gross) => { const n = q.length / 3, o = gross ? new Uint32Array(n) : new Uint16Array(n); for (let k = 0, v = 0; k < n; k++) { const z = q[k] | q[n + k] << 8 | q[2 * n + k] << 16; v += z & 1 ? -(z + 1 >> 1) : z >> 1; o[k] = v; } return o; };
export function decode(m, name) {
  const bark = BARK[name];
  const n = m.v, s = m.s, vb = m.p ? auf(b64(m.vb), n, s) : b64(m.vb), dv = new DataView(vb.buffer), g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4);
  const uv = m.uv ? new Uint16Array(n * 2) : null, bone = m.sk ? new Uint8Array(n * 4) : null;
  for (let i = 0; i < n; i++) {
    const o = i * s;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = m.lo[k] + dv.getUint16(o + k * 2, true) / 65535 * m.ext[k]; nor[i * 4 + k] = vb[o + 8 + k] << 24 >> 24; } if (!nor[i * 4] && !nor[i * 4 + 1] && !nor[i * 4 + 2]) nor[i * 4 + 1] = 127; /* sonst rechnet die Karte mit einer Null und es entstehen schwarze Flecken */
    for (let k = 0; k < 4; k++) { col[i * 4 + k] = vb[o + 12 + k]; mat[i * 4 + k] = vb[o + 16 + k]; } if (bark && mat[i * 4] > 235) mat[i * 4] = bark;
    let p = o + 20;
    if (uv) { uv[i * 2] = dv.getUint16(p, true); uv[i * 2 + 1] = dv.getUint16(p + 2, true); p += 4; }
    if (bone) for (let k = 0; k < 4; k++) bone[i * 4 + k] = vb[p + k];
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, false));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  if (bone) g.setAttribute('aBone', new THREE.BufferAttribute(bone, 4, false));
  const ib = b64(m.ib); g.setIndex(new THREE.BufferAttribute(m.p ? aufI(ib, m.v >= 65536) : m.v < 65536 ? new Uint16Array(ib.buffer) : new Uint32Array(ib.buffer), 1));
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
/** Felsblock: Kugelnetz, von Bruchflaechen beschnitten, Kanten verwittert; Struktur kommt aus dem Fels-Foto */
/** Kleinkram mit sauber neu gebautem Modell statt der vereinfachten Vorlage */
export const NEU = { hydrant_t: 'hydrant_s', fass_t: 'fass_s' };
/** Kunststoffkiste aus Leisten: das vereinfachte Gitter der Vorlage hatte Loecher. Farbe: haeufigster Bildpunkt der Vorlage */
function kasten(v) {
  const B = v.boundingBox.max, X = B.x, Y = B.y, Z = B.z, w = .007, L = [[0, .012, 0, X - .01, .012, Z - .01]], U = v.attributes.uv, zl = new Map(); for (let i = 0; i < U.count; i++) { const k = (U.array[i * 2] >> 7) + '_' + (U.array[i * 2 + 1] >> 7), e = zl.get(k) || [0, i]; e[0]++; zl.set(k, e); } const u0 = [...zl.values()].sort((a, b) => b[0] - a[0])[0][1];
  for (const s of [-1, 1]) { for (const t of [-1, 1]) L.push([s * (X - .014), Y / 2, t * (Z - .014), .014, Y / 2, .014]); // Ecken
    for (const [y, h] of [[.035, .035], [.115, .012], [.16, .012]]) { L.push([s * (X - w), y, 0, w, h, Z - .02], [0, y, s * (Z - w), X - .02, h, w]); }
    L.push([s * (X - w - .002), Y - .018, 0, w + .004, .018, Z - .01], [0, Y - .018, s * (Z - w - .002), X - .01, .018, w + .004]); for (const t of [-.5, 0, .5]) L.push([s * (X - w), Y * .45, t * Z, w * .9, Y * .4, .011], [t * X, Y * .45, s * (Z - w), .011, Y * .4, w * .9]); for (const t of [-1, 1]) L.push([t * X * .68, Y - .06, s * (Z - w), X * .3, .03, w * .95], [s * (X - w), Y - .06, t * Z * .68, w * .95, .03, Z * .3]); }
  const p = [], n = [], ix = []; for (const [x, y, z, a, b, c] of L) { const g = new THREE.BoxGeometry(a * 2, b * 2, c * 2).translate(x, y, z), o = p.length / 3; p.push(...g.attributes.position.array); for (let i = 0; i < 24; i++) n.push(g.attributes.normal.getX(i) * 127, g.attributes.normal.getY(i) * 127, g.attributes.normal.getZ(i) * 127, 0); for (const i of g.index.array) ix.push(i + o); }
  const N = p.length / 3, g = new THREE.BufferGeometry(), fest = (q, m) => { const a = v.attributes[q], C = a.array.constructor, r = new C(N * m); for (let i = 0; i < N; i++) for (let j = 0; j < m; j++) r[i * m + j] = a.array[u0 * m + j]; g.setAttribute(q, new THREE.BufferAttribute(r, m, a.normalized)); }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 4, true)); fest('aCol', 4); fest('aMat', 4); fest('uv', 2); g.setIndex(ix); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
function boulder(bb) {
  const s = new THREE.IcosahedronGeometry(1, 7), P = s.attributes.position, key = new Map(), v = [], ix = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(q => Math.round(q * 1e4)).join(); let j = key.get(k); if (j === undefined) { key.set(k, j = v.length); v.push([P.getX(i), P.getY(i), P.getZ(i)]); } ix.push(j); }
  const pl = [[.2, 1, .1, .62], [.9, .3, .2, .82], [-.8, .4, .5, .8], [.1, .35, 1, .86], [-.2, .3, -1, .78], [.7, .7, -.6, .84], [-.6, .8, -.3, .74], [.5, -.1, .85, .9], [-1, -.1, -.2, .88], [.6, .75, .5, .8]].map(q => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0] / l, q[1] / l, q[2] / l, q[3]]; }), sn = Math.sin, pos = new Float32Array(v.length * 3), lo = [9, 9, 9], hi = [-9, -9, -9];
  v.forEach(([x, y, z], i) => { let q = 0; for (const p of pl) { const d = x * p[0] + y * p[1] + z * p[2]; if (d > .05) q += (d / p[3]) ** 14; } let r = Math.min(1.15, q ** (-1 / 14)); r *= 1 + .05 * sn(x * 5 + 1.3) * sn(y * 6 + z * 4) + .032 * sn(x * 13 + y * 9) * sn(z * 14 + 2) + .018 * sn(x * 27 + z * 19) * sn(y * 25 + 1); [x * r, y * r, z * r].forEach((c, k) => { pos[i * 3 + k] = c; lo[k] = Math.min(lo[k], c); hi[k] = Math.max(hi[k], c); }); });
  const A0 = [bb.min.x, bb.min.y - .15, bb.min.z], B0 = [bb.max.x, bb.max.y, bb.max.z]; for (let i = 0; i < pos.length; i++) { const k = i % 3; pos[i] = A0[k] + (pos[i] - lo[k]) / (hi[k] - lo[k]) * (B0[k] - A0[k]); }
  const g = new THREE.BufferGeometry(), n = v.length; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); const m = new Uint8Array(n * 4); for (let i = 0; i < n; i++) m.set([247, 0, 0, 255], i * 4); g.setAttribute('aMat', new THREE.BufferAttribute(m, 4, false)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const loadImg = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bild fehlt: ' + url)); i.src = frisch(url); });

// Kachelbogen -> Texture-Array (wiederholt sich sauber, ohne Naehte)
export async function arrayTex(url, layers, size, srgb, aniso, url2, n2 = 0) { // url2: zweiter Bogen, dessen Ebenen hinten angehaengt werden
  const n1 = layers, [img, im2] = await Promise.all([loadImg(url), url2 ? loadImg(url2) : null]); layers += n2; const src = img.width / 4, c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * layers);
  for (let i = 0; i < layers; i++) {
    x.save(); x.translate(0, size); x.scale(1, -1); { const j = i < n1 ? i : i - n1, s = i < n1 ? src : im2.width / 4; x.drawImage(i < n1 ? img : im2, (j % 4) * s, Math.floor(j / 4) * s, s, s, 0, 0, size, size); } x.restore();
    data.set(x.getImageData(0, 0, size, size).data, i * size * size * 4);
  }
  const t = new THREE.DataArrayTexture(data, size, size, layers); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };   // Kopie im Hauptspeicher freigeben
  t.needsUpdate = true; c.width = 1; return t;
}
// Himmelsfotos je Tageszeit als Ebenen
export const SKIES = ['night', 'dawn', 'day', 'late', 'sunset', 'dusk'];
/** Morgenfoto: die Sonne im Bild steht fest am Horizont, die gezeichnete steigt. Also hier wegnehmen, sonst sind es zwei */
function sonneWeg(x, w, h) {
  const R = w * .034 | 0, X = (w >> 1) - 3 * R, Y = h * .86 | 0, W = 6 * R, H = h - Y, D = x.getImageData(X, Y, W, H), d = D.data, s = d.slice(), cy = h * (1 - .0244) - Y;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i - 3 * R) / R, v = (j - cy) / (R * 1.1), q = Math.hypot(u, v); if (q > 1.6) continue; const k = Math.min(1, (1.6 - q) / .9), g = k * k * (3 - 2 * k), l = (j * W + Math.round(3 * R - (1.7 + .5 * Math.abs(u)) * R)) * 4, r = (j * W + Math.round(3 * R + (1.7 + .5 * Math.abs(u)) * R)) * 4, m = u / 3.2 + .5, o = (j * W + i) * 4; for (let c = 0; c < 3; c++) d[o + c] = s[o + c] * (1 - g) + (s[l + c] * (1 - m) + s[r + c] * m) * g; }
  x.putImageData(D, X, Y);
}
async function skyTex(w) {
  const h = w >> 2, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(w * h * 4 * SKIES.length), im = await Promise.all(SKIES.map(n => loadImg(`assets/sky/sky_${n}.webp`)));
  im.forEach((q, i) => { x.drawImage(q, 0, 0, w, h); if (i === 1) sonneWeg(x, w, h); data.set(x.getImageData(0, 0, w, h).data, i * w * h * 4); });
  const t = new THREE.DataArrayTexture(data, w, h, SKIES.length); t.format = THREE.RGBAFormat; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; c.width = 1; return t;
}
export async function loadAssets(renderer, small, skyW, progress) {
  let done = 0; const total = 31, tick = l => progress((done += 1) / total, l), an = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy()), size = small ? 256 : 512;
  const bildTex = (u, farbe) => loadImg(u).then(i => { const t = new THREE.Texture(i); if (farbe) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; t.needsUpdate = true; return einmal(t); }), t_ = tor(3 /* sonst liegen ueber hundert Megabyte Text zugleich im Speicher */);
  const jobs = [
    t_(() => fetch(frisch('assets/draussen/dinge.json')).then(r => { if (!r.ok) throw new Error('Dinge fehlen'); return r.json(); }).then(j => { for (const k in j) { if (!NEU[k]) A.geo[k] = decode(j[k], k); j[k].vb = j[k].ib = null; } for (const k of ['pkiste_t', 'pkisteb_t']) A.geo[k] = kasten(A.geo[k]); tick('Kleinkram'); })),
    t_(() => Promise.all([bildTex('assets/draussen/atlas_c.webp', 1), bildTex('assets/draussen/atlas_n.webp')]).then(([a, b]) => { A.tex.dingC = a; A.tex.dingN = b; tick('Kleinkram'); })),
    loadPeople(small, k => progress((done += k * 3) / total, 'Figuren'), renderer, an),
    t_(() => fetch(frisch('assets/schloss.json')).then(r => { if (!r.ok) throw new Error('Residenz fehlt'); return r.json(); }).then(j => { A.geo.schloss = decode(j.schloss, 'schloss'); tick('Residenz'); })),
    t_(() => fetch(frisch('assets/inselvilla.json')).then(r => { if (!r.ok) throw new Error('Inselvilla fehlt'); return r.json(); }).then(j => { A.geo.inselvilla = decode(j.inselvilla, 'inselvilla'); tick('Privatinsel'); })),
    t_(() => fetch(frisch('assets/villeninsel.json')).then(r => { if (!r.ok) throw new Error('Villeninsel fehlt'); return r.json(); }).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); tick('Villeninsel'); })),
    t_(() => fetch(frisch('assets/dorado.json')).then(r => { if (!r.ok) throw new Error('Palazzo Dorado fehlt'); return r.json(); }).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); tick('Villeninsel'); })),
    t_(() => fetch(frisch('assets/krater.json')).then(r => { if (!r.ok) throw new Error('Villa am Krater fehlt'); return r.json(); }).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); tick('Vulkan'); })),
    t_(() => fetch(frisch('assets/china.json')).then(r => { if (!r.ok) throw new Error('Chinesische Villa fehlt'); return r.json(); }).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); tick('Villeninsel'); })),
    t_(() => fetch(frisch('assets/festung.json')).then(r => { if (!r.ok) throw new Error('Festungsinsel fehlt'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); j[k].vb = j[k].ib = null; } tick('Festungsinsel'); })),
    t_(() => fetch(frisch('assets/flughafen.json')).then(r => { if (!r.ok) throw new Error('Flughafen fehlt'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); j[k].vb = j[k].ib = null; } tick('Flughafen'); })),
    ...['abwehr', 'drachentor', 'residenz', 'inselwehr'].map(d => t_(() => fetch(frisch(`assets/${d}.json`)).then(r => { if (!r.ok) throw new Error('Drachentor fehlt'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); j[k].vb = j[k].ib = null; } tick('Flughafen'); }))),
    t_(() => fetch(frisch('assets/palast.json')).then(r => { if (!r.ok) throw new Error('Palazzo Dorado fehlt'); return r.json(); }).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); tick('Villeninsel'); })),
    t_(() => fetch(frisch('assets/firmen.json')).then(r => { if (!r.ok) throw new Error('Firmen fehlen'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); j[k].vb = j[k].ib = null; } tick('Firmen'); })),
    t_(() => fetch(frisch('assets/firmen2.json')).then(r => { if (!r.ok) throw new Error('Firmen fehlen'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); j[k].vb = j[k].ib = null; } tick('Firmen'); })),
    t_(() => fetch(frisch('assets/neuschwanstein.json')).then(r => { if (!r.ok) throw new Error('Schloss fehlt'); return r.json(); }).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); tick('Schloss'); })),
    t_(() => fetch(frisch('assets/fest.json')).then(r => { if (!r.ok) throw new Error('Oktoberfest fehlt'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); j[k].vb = j[k].ib = null; } tick('Oktoberfest'); })),
    t_(() => fetch(frisch('assets/exklusiv.json')).then(r => { if (!r.ok) throw new Error('Exklusive Autos fehlen'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); A.meta[k] = j[k]; j[k].vb = j[k].ib = null; } tick('Autos'); })),
    t_(() => fetch(frisch('assets/basis.json')).then(r => { if (!r.ok) throw new Error('Militärbasis fehlt'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); A.meta[k] = j[k]; j[k].vb = j[k].ib = null; } tick('Militärbasis'); })),
    t_(() => fetch(frisch('assets/zweirad.json')).then(r => { if (!r.ok) throw new Error('Zweiräder fehlen'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); A.meta[k] = j[k]; j[k].vb = j[k].ib = null; } tick('Zweiräder'); })),
    t_(() => fetch(frisch('assets/avatar.json')).then(r => { if (!r.ok) throw new Error('Zubehör fehlt'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); A.meta[k] = j[k]; j[k].vb = j[k].ib = null; } tick('Kleidung'); })),
    t_(() => fetch(frisch('assets/tiere.json')).then(r => r.json()).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); }).catch(e => console.warn('ohne Tiere', e)).then(() => tick('Tiere'))),
    t_(() => fetch(frisch('assets/waffen.json')).then(r => { if (!r.ok) throw new Error('Waffen fehlen'); return r.json(); }).then(j => { for (const k in j) A.geo[k] = decode(j[k], k); tick('Waffen'); })),
    t_(() => fetch(frisch('assets/models.json')).then(r => { if (!r.ok) throw new Error('Modelle fehlen'); return r.json(); }).then(j => { for (const k in j) { A.geo[k] = decode(j[k], k); A.meta[k] = j[k]; j[k].vb = j[k].ib = null; } for (const [k, c] of [['campanile', 238], ['liftst', 238], ['liftmast', 238], ['parasol_n', 238], ['vine', 244], ['vine_n', 244], ['planter', 238]]) { const m = A.geo[k].attributes.aMat.array; for (let i = 0; i < m.length; i += 4) if (m[i] > 240 && m[i] < 244 || m[i] === 234) m[i] = c; } { const c = A.geo.tlight.attributes.aCol.array, m = A.geo.tlight.attributes.aMat.array; for (let i = 0; i < c.length; i += 4) if (m[i + 1] === 153 && m[i + 2] === 0) { c[i] = 128; c[i + 1] = 133; c[i + 2] = 134; m[i] = 150; m[i + 1] = 90; } } A.geo.rock = boulder(A.geo.rock.boundingBox); for (const k in NEU) { A.geo[k] = A.geo[NEU[k]]; A.meta[k] = A.meta[NEU[k]]; } A.meta.sport.seat = [0, .24, .14]; for (const k of ['sport', 'sport_lo']) { const p = A.geo[k].attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < .18 && Math.abs(p.getZ(i)) > 1.85 && Math.abs(Math.abs(p.getX(i)) - .85) < .012) { p.setZ(i, Math.sign(p.getZ(i)) * 1.68); p.setY(i, p.getY(i) + .07); } } tick('Autos und Figuren'); })),
    t_(() => arrayTex('assets/facade_a.webp', 24, size, true, an).then(t => { A.tex.facA = t; tick('Fassaden'); })),
    t_(() => arrayTex('assets/facade_b.webp', 24, size, false, an).then(t => { A.tex.facB = t; tick('Fassaden'); })),
    t_(() => arrayTex('assets/schau.webp', 7, size, true, an).then(t => { A.tex.schau = t; tick('Läden'); })),
    t_(() => arrayTex('assets/ground_a.webp', 12, size, true, an, 'assets/rinde_a.webp', 4).then(t => { A.tex.gndA = t; tick('Straßen'); })),
    t_(() => arrayTex('assets/ground_b.webp', 12, size, false, an, 'assets/rinde_b.webp', 4).then(t => { A.tex.gndB = t; tick('Straßen'); })),
    t_(() => skyTex(skyW).then(t => { A.tex.sky = t; tick('Himmel'); })),
    t_(() => loadImg('assets/sky/waves.webp').then(i => { const t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; t.needsUpdate = true; A.tex.wave = einmal(t); tick('Meer'); })),
    t_(() => loadImg('assets/leaves.webp').then(i => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; t.needsUpdate = true; A.tex.leaf = einmal(t); tick('Bäume'); }))];
  await Promise.all(jobs);
}
