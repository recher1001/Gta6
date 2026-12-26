// Haustueren fuer (fast) alle normalen Haeuser: Vordach, Zarge, offene Tuer mit Blick hinein. Laeuft als Letztes beim Stadtbau und wuerfelt fuer sich, damit sonst nichts verrutscht.
import * as THREE from '../vendor/three.module.min.js';
import { dist2, hex, rng } from './util.js';
import * as M from './world_map.js';
import { ORTE } from './eingang.js';
import { HAEUSER } from './laden.js';
const WAND = [0xd9cdb8, 0xe6ddcc, 0xcdbfa6, 0xb9b2a4, 0xe9e4d8, 0xc9b39a], HOLZ = [0x4b2c1c, 0x1f3d4a, 0x24402f, 0x6b2a22, 0x2b2b2e, 0x7a5a36], B2 = 1.12, D = .62;
/** haeuser: [x0, z0, x1, z1, Dachhoehe, Stil]; tuer: Material mit dem Bild vom Hausinneren (eingang.js) */
export function haustueren({ Builder, group, bm, L, props, lampsAt, keep, parking, haeuser, laeden, tuer }) {
  const r = rng(90210), P1 = [L.PLAIN, L.PLAIN, 0, 1], teile = new Map(), bild = { p: [], n: [], u: [], i: [] }, zahl = { p: [], n: [], u: [], i: [] }, nb = [], belegt = ORTE.filter(o => !o.weg).map(o => [o[5], o[6], 7]).concat(HAEUSER.map(h => h.hof ? [M.FARMS[0].x + 9, M.FARMS[0].z + 3.4, 6] : [h.x, h.z, 5]), laeden.map(s => [s[0], s[1], 2.7])), felder = new Map(); let nr = 100, n = 0;
  const seiten = ([x0, z0, x1, z1]) => [[x0, x1, z0, 0, 1], [x0, x1, z1, 0, -1], [z0, z1, x0, 1, 1], [z0, z1, x1, 1, -1]]; // [von, bis, Wand, quer zu x?, Richtung zum Haus]
  for (const h of haeuser) {
    if (h[2] - h[0] < 5 || h[3] - h[1] < 5) continue; const S = seiten(h).map(s => { const m = (s[0] + s[1]) / 2, a = s[2] - s[4] * 3, x = s[3] ? a : m, z = s[3] ? m : a, e = M.nearestEdge(x, z); return [e ? e.d - e.e.hw : 99, s]; }).sort((a, b) => a[0] - b[0]); let ort = null; const ty = r(), tw = r(), th = r();
    for (const [, [a, b, w, q, d]] of S) {
       const at = (u, t) => q ? [w - d * t, u] : [u, w - d * t];
      for (let k = 0; k < 40 && !ort; k++) {
        const u = (a + b) / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .8; if (u < a + 1.6 || u > b - 1.6) continue; const [x, z] = at(u, D + .75), y = M.groundH(x, z); if (belegt.some(o => dist2(o[0], o[1], x, z) < o[2]) || keep.some(o => dist2(o[0], o[1], x, z) < o[2] * .6) || parking.some(p => dist2(p.x, p.z, x, z) < 2.7)) continue;
        if ([[-1, .1], [1, .1], [-1, 1.6], [1, 1.6]].some(([i, t]) => Math.abs(M.groundH(...at(u + i, t)) - y) > .45)) continue;
        if ([[0, D + .75, .7], [0, D + 1.7, .5], [-.9, .75, .5], [.9, .75, .5]].some(([i, t, m]) => { const [X, Z] = at(u + i, t); return M.pushOut({ x: X, z: Z }, m, y + .2, y + 1.6); })) continue;
        { const [X, Z] = at(u, .2), p = { x: X, z: Z }; if (!M.pushOut(p, .4, y + 1.2, y + 1.6)) continue; } ort = { u, x, z, y, w, q, d, at };
      } if (ort) break;
    }
    if (!ort) continue; const { u, x, z, y, q, d, at } = ort; n++; const no = nr++, land = !M.inCity(x, z), key = Math.floor(x / 160) + '_' + Math.floor(z / 160); let B = teile.get(key); if (!B) teile.set(key, B = new Builder()); belegt.push([x, z, 5]);
    const K = (u0, y0, t0, u1, y1, t1, c) => { const A = at(u + u0, t0), E = at(u + u1, t1); B.box(Math.min(A[0], E[0]), y + y0, Math.min(A[1], E[1]), Math.max(A[0], E[0]), y + y1, Math.max(A[1], E[1]), P1, hex(c), { s0: 1, under: 1 }); };
    const f = (G_, u0, u1, y0, y1, t, uv) => { const l = q ? -d : d, A = at(u + (l > 0 ? u1 : u0), t), E = at(u + (l > 0 ? u0 : u1), t), o = G_.p.length / 3; G_.p.push(A[0], y + y0, A[1], E[0], y + y0, E[1], E[0], y + y1, E[1], A[0], y + y1, A[1]); for (let k = 0; k < 4; k++) G_.n.push(q ? -d : 0, 0, q ? 0 : -d); G_.u.push(uv[0], uv[3], uv[2], uv[3], uv[2], uv[1], uv[0], uv[1]); G_.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const wa = WAND[tw * WAND.length | 0], ho = HOLZ[th * HOLZ.length | 0], me = 0x2c2d30, su = q ? d : -d, [X0, Z0] = at(u, 0), T = { x: X0, z: Z0, y, q, d, s: su, w: .56, h0: .12, h1: 2.34, t: .27, tb: -.12, uv: [.881, .657, .994, .337], art: 'holz', c: ho, wa };
    K(-B2, -.7, 0, B2, .1, D + .25, 0x9c9488); K(-B2, .1, 0, -.62, 2.62, D - .22, wa); K(.62, .1, 0, B2, 2.62, D - .22, wa); K(-B2, 2.4, 0, B2, 2.86, D - .22, wa); K(-.62, .1, .1, -.56, 2.4, .3, ho); K(.56, .1, .1, .62, 2.4, .3, ho); K(-.62, 2.34, .1, .62, 2.4, .3, ho);
    K(-.56, .12, .1, .56, 2.34, .22, ho); { /* geschlossenes Blatt mit zwei Fuellungen und Griff; beim Oeffnen uebernimmt tueroeffner.js */ const dk = [16, 8, 0].reduce((v, s) => v | Math.round((ho >> s & 255) * .72) << s, 0); K(-.44, .34, .22, .44, 1.1, .235, dk); K(-.44, 1.27, .22, .44, 2.2, .235, dk); K(.45, 1.08, .22, .485, 1.3, .233, 0xa8863f); K(.37, 1.18, .255, .48, 1.21, .272, 0xa8863f); }
    if (ty < .4) { K(-B2 - .1, 2.86, 0, B2 + .1, 2.98, D + .42, wa); K(-B2, 2.78, 0, -B2 + .1, 2.86, D + .3, me); K(B2 - .1, 2.78, 0, B2, 2.86, D + .3, me); } else if (ty < .75) { K(-B2 - .05, 2.66, D - .22, B2 + .05, 2.7, D + .5, me); for (const s of [-1, 1]) K(s * B2 - .02, 2.7, 0, s * B2 + .02, 2.74, D + .5, me); } else { K(-B2 - .12, 2.86, 0, B2 + .12, 2.96, D - .08, wa); K(-B2 + .12, 2.96, 0, B2 - .12, 3.1, D - .14, wa); }
    K(.78, 1.42, D - .22, .98, 1.6, D - .2, 0xc9a45a); K(-.94, 1.95, D - .22, -.8, 2.2, D - .1, 0xfff0cf); if (land) for (const s of [-.95, .95]) { K(s - .17, .1, D - .2, s + .17, .42, D + .14, 0xa5603c); }
    String(no).split('').forEach((c, j, l) => { const i = su > 0 ? j : l.length - 1 - j; f(zahl, .74 + i * .1, .84 + i * .1, 1.68, 1.84, D - .212, [c / 10 + .012, .02, (+c + 1) / 10 - .012, .98]); });
    { const A = at(u - B2, 0), E = at(u + B2, D - .24); M.addBox(Math.min(A[0], E[0]), Math.min(A[1], E[1]), Math.max(A[0], E[0]), Math.max(A[1], E[1]), y - .5, y + 3); } { const l = at(u, D + .1); lampsAt.push([l[0], y + 2.5, l[1], 0, 1]); }
    { const c = Math.floor(x / 8) + '_' + Math.floor(z / 8); (felder.get(c) || felder.set(c, []).get(c)).push([x, z, y]); }
    ORTE.push(['wohn', (land ? 'Haus Nummer ' : 'Wohnung Nummer ') + no, 'Nicht abgeschlossen', 'T', '#b8c4cc', x, z, d, { tuer: T, nr: no, still: 1, leise: 1, land, q }]);
  }
  const weg = p => { const i = Math.floor(p.x / 8), j = Math.floor(p.z / 8); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const f of felder.get(a + '_' + b) || []) if (dist2(p.x, p.z, f[0], f[1]) < 1.25 && Math.abs(p.y - f[2]) < 1.6) return true; return false; }; for (const k in props) if (!/lamp|ampel|^r_/.test(k)) props[k] = props[k].filter(p => !weg(p));
  for (const B of teile.values()) { const m = B.mesh(bm); m.name = 'haustueren'; group.add(m); }
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 640; cv.height = 96; g.font = '700 92px Barlow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2e2a26'; for (let i = 0; i < 10; i++) g.fillText(i, i * 64 + 32, 52); const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  for (const [q, m] of [[bild, tuer], [zahl, new THREE.MeshStandardMaterial({ map: t, roughness: .5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })]]) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); o.setIndex(q.i); o.computeBoundingSphere(); const e = new THREE.Mesh(o, m); e.receiveShadow = true; e.matrixAutoUpdate = false; group.add(e); }
  return { n, von: haeuser.length };
}
