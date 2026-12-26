import * as THREE from '../vendor/three.module.min.js';
import { patch } from './materials.js';
import { rng } from './util.js';
import * as M from './world_map.js';
// Leuchtreklame: Stockschilder, Dachschriften und Lichtkanten an Hotels und Tuermen. Alles eine Geometrie, ein Zeichenaufruf.
// Jedes Schild wirft seine Farbe ueber die Lichtkarte auf Gehweg und Strasse.
const FARBE = ['#ff2f7e', '#19d8e8', '#ff8a1f', '#a45bff', '#35f0a0', '#ff4538', '#ffd23a', '#4a8bff'];
const HOCH = ['HOTEL', 'BAR', 'CORAL', 'LIDO', 'CLUB', 'PALMA', 'CASINO', 'MIRAMAR', 'BISTRO', 'SAFRAN', 'KINO', 'TACOS', 'DINER', 'MOTEL', 'JAZZ', 'SALSA'];
const QUER = ['SAFRAN PALACE', 'CORALINA', 'HOTEL LUMERA', 'BAHIA AZUL', 'THE MERIDIAN', 'PUNTA ROSA', 'OCEANA', 'NOVA TOWER'];
const lin = c => new THREE.Color(c);
function atlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#05060a'; g.fillRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const schrift = (t, x, y, s, f, w) => { g.font = `800 ${s}px Barlow, "Arial Narrow", sans-serif`; g.save(); g.shadowColor = f; g.shadowBlur = 16; g.strokeStyle = f; g.lineWidth = w; g.strokeText(t, x, y); g.strokeText(t, x, y); g.restore(); g.fillStyle = '#fff'; g.globalAlpha = .88; g.fillText(t, x, y); g.globalAlpha = 1; };
  HOCH.forEach((t, i) => { const x = i % 16 * 64, f = FARBE[i * 3 % 8], n = t.length, h = 500 / n, s = Math.min(58, h * .98); g.save(); g.beginPath(); g.rect(x, 0, 64, 512); g.clip(); g.strokeStyle = f; g.lineWidth = 3; g.strokeRect(x + 4, 4, 56, 504); [...t].forEach((b, k) => schrift(b, x + 32, 8 + h * (k + .53), s, f, 5)); g.restore(); });
  QUER.forEach((t, i) => { const x = i % 2 * 512, y = 512 + (i >> 1) * 112, f = FARBE[(i * 5 + 1) % 8]; g.save(); g.beginPath(); g.rect(x, y, 512, 112); g.clip(); g.fillStyle = '#000'; g.fillRect(x, y, 512, 112); let s = 92; g.font = `800 ${s}px Barlow, "Arial Narrow", sans-serif`; s = Math.min(s, s * 470 / g.measureText(t).width); schrift(t, x + 256, y + 58, s, f, 6); g.restore(); });
  g.fillStyle = '#fff'; g.fillRect(0, 976, 1024, 48);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** haeuser: [x0, z0, x1, z1, Hoehe, Stil, Oberkante]; glow malt in die Lichtkarte */
export function neon(group, haeuser, glow) {
  const P = [], N = [], U = [], C = [], I = [], q = rng(20261); let n = 0;
  const vier = (a, b, c, d, no, uv, f) => { for (const [p, u] of [[a, [uv[0], uv[1]]], [b, [uv[2], uv[1]]], [c, [uv[2], uv[3]]], [d, [uv[0], uv[3]]]]) { P.push(...p); N.push(...no); U.push(...u); C.push(f.r, f.g, f.b); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  const WS = [.3, .01, .6, .03], weiss = new THREE.Color(1, 1, 1), grau = new THREE.Color(.12, .12, .13), DU = [.001, .5005, .002, .501];
  const kasten = (x0, y0, z0, x1, y1, z1, uv, f) => { vier([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv, f); vier([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv, f); vier([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv, f); vier([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv, f); vier([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], uv, f); };
  const rgba = c => { const v = parseInt(c.slice(1), 16); return `rgba(${(v >> 16) * .62 | 0},${(v >> 8 & 255) * .62 | 0},${(v & 255) * .62 | 0},`; };
  for (const [x0, z0, x1, z1, hh, st, top] of haeuser) {
    const T = M.TOWNS.find(t => x0 > t.XS[0] - 30 && x1 < t.XS[t.XS.length - 1] + 30 && z0 > t.ZS[0] - 30 && z1 < t.ZS[t.ZS.length - 1] + 70); if (!T || st === 'shed' || st === 'brick') continue;
    const y = top - hh, W = x1 - x0, D = z1 - z0, turm = st === 'glass' || st === 'bronze' || st === 'office', nah = (v, L) => Math.min(...L.map(a => Math.abs(a - v))) < 13;
    const seiten = [[0, 1, (x0 + x1) / 2, z1, W, nah(z1, T.ZS)], [1, 0, x1, (z0 + z1) / 2, D, nah(x1, T.XS)], [0, -1, (x0 + x1) / 2, z0, W, nah(z0, T.ZS)], [-1, 0, x0, (z0 + z1) / 2, D, nah(x0, T.XS)]].filter(s => s[5] && s[4] > 7);
    // Lichtkante ums Dach, bei Tuermen auch an den Ecken
    if (hh > 15 && (turm || st === 'hotel') && q() < .72) { const f = lin(FARBE[Math.floor(q() * 8)]), e = .4, r = .26, Y = top + .62; kasten(x0 - e, Y, z1 + e - r, x1 + e, Y + r * 1.5, z1 + e, WS, f); kasten(x0 - e, Y, z0 - e, x1 + e, Y + r * 1.5, z0 - e + r, WS, f); kasten(x0 - e, Y, z0 - e, x0 - e + r, Y + r * 1.5, z1 + e, WS, f); kasten(x1 + e - r, Y, z0 - e, x1 + e, Y + r * 1.5, z1 + e, WS, f);
      if (turm && hh > 34 && q() < .75) for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) kasten(a - .2, y + 5, b - .2, a + .2, top + .6, b + .2, WS, f); }
    // Dachschrift
    if (hh > 17 && W > 13 && seiten.length && q() < .5) { const s = seiten[Math.floor(q() * seiten.length)], k = Math.floor(q() * 8), b = Math.min(s[4] * .72, 17), h = b * 112 / 512, u0 = k % 2 * .5 + .004, v1 = 1 - (.5 + (k >> 1) * .109375) - .003, uv = [u0, v1 - .103, u0 + .492, v1], ax = s[1], az = -s[0], X = s[2] - s[0] * .7, Z = s[3] - s[1] * .7, Y = top + 1.5, w = (t, yy, o) => [X + ax * t + s[0] * o, yy, Z + az * t + s[1] * o];
      vier(w(-b / 2, Y, .12), w(b / 2, Y, .12), w(b / 2, Y + h, .12), w(-b / 2, Y + h, .12), [s[0], 0, s[1]], uv, weiss); vier(w(b / 2, Y, 0), w(-b / 2, Y, 0), w(-b / 2, Y + h, 0), w(b / 2, Y + h, 0), [-s[0], 0, -s[1]], DU, grau); for (const t of [-.4, 0, .4]) { const p = w(t * b, 0, -.1); kasten(p[0] - .07, top, p[2] - .07, p[0] + .07, Y + h, p[2] + .07, DU, grau); } }
    // Stockschild an der Hauskante
    for (const s of seiten) if (hh > 7 && q() < (st === 'old' ? .34 : st === 'classic' ? .5 : .72)) { const k = Math.floor(q() * 16), hoch = st === 'old' ? 2.6 : Math.min(hh - 6, 5 + q() * 3.5), b = hoch / 8 * 1.12, un = hoch < 3 ? 3.4 : 4.6, seite = (q() < .5 ? -1 : 1) * (s[4] / 2 - .9), ax = s[1], az = -s[0], X = s[2] + ax * seite, Z = s[3] + az * seite, Y = y + un, a = .3, uv = [k / 16 + .002, .502, (k + 1) / 16 - .002, .998], d = .09, w = (o, yy, t) => [X + s[0] * (a + o) + ax * t, yy, Z + s[1] * (a + o) + az * t];
      vier(w(b, Y, d), w(0, Y, d), w(0, Y + hoch, d), w(b, Y + hoch, d), [ax, 0, az], uv, weiss); vier(w(0, Y, -d), w(b, Y, -d), w(b, Y + hoch, -d), w(0, Y + hoch, -d), [-ax, 0, -az], uv, weiss); vier(w(b, Y, -d), w(b, Y, d), w(b, Y + hoch, d), w(b, Y + hoch, -d), [s[0], 0, s[1]], WS, lin(FARBE[k * 3 % 8]));
      for (const h of [.12, .88]) { const p = w(-a, Y + hoch * h, 0), r = w(0, Y + hoch * h, 0); kasten(Math.min(p[0], r[0]) - .03, p[1] - .03, Math.min(p[2], r[2]) - .03, Math.max(p[0], r[0]) + .03, p[1] + .03, Math.max(p[2], r[2]) + .03, DU, grau); }
      glow(X + s[0] * 2.4, Z + s[1] * 2.4, 8.5, rgba(FARBE[k * 3 % 8])); }
  }
  // Lichterketten ueber den Gassen der Altstadt und an der Promenade
  { const W_ = [new THREE.Color(1, .72, .36), new THREE.Color(1, .72, .36), new THREE.Color(1, .3, .42), new THREE.Color(.25, .85, 1), new THREE.Color(1, .8, .3)], perle = (x, y, z, f) => { const r = .085, o = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]], u = [WS[0], WS[1]]; const a = n; for (const p of [[0, r * 1.2, 0], [0, -r * 1.2, 0], ...o]) { P.push(x + p[0], y + p[1], z + p[2]); const l = Math.hypot(...p); N.push(p[0] / l, p[1] / l, p[2] / l); U.push(...u); C.push(f.r, f.g, f.b); } for (let i = 0; i < 4; i++) { const p = a + 2 + i, s = a + 2 + (i + 1) % 4; I.push(a, s, p, a + 1, p, s); } n += 6; };
    const kette = (x0, z0, x1, z1, y0, bunt) => { const l = Math.hypot(x1 - x0, z1 - z0), k = Math.round(l / .95), sx = -(z1 - z0) / l * .012, sz = (x1 - x0) / l * .012, p = i => { const t = i / k; return [x0 + (x1 - x0) * t, y0 - 1.25 * (1 - (2 * t - 1) ** 2), z0 + (z1 - z0) * t]; }; for (let i = 0; i < k; i++) { const a = p(i), b = p(i + 1); vier([a[0], a[1] - .012, a[2]], [b[0], b[1] - .012, b[2]], [b[0], b[1] + .012, b[2]], [a[0], a[1] + .012, a[2]], [sx * 80, 0, sz * 80], DU, grau); vier([b[0], b[1] - .012, b[2]], [a[0], a[1] - .012, a[2]], [a[0], a[1] + .012, a[2]], [b[0], b[1] + .012, b[2]], [-sx * 80, 0, -sz * 80], DU, grau); if (i) perle(a[0], a[1] - .1, a[2], W_[bunt ? i % 5 : 0]); } glow((x0 + x1) / 2, (z0 + z1) / 2, 10, bunt ? 'rgba(255,120,110,' : 'rgba(255,170,90,'); };
    const { XS, ZS, RW } = M, frei = RW + 3.4, wand = (x, z) => haeuser.some(h => x > h[0] - .1 && x < h[2] + .1 && z > h[1] - .1 && z < h[3] + .1 && h[4] > 7.4), Y0 = M.CITY_Y + 7;
    for (let i = 1; i < 4; i++) for (let j = 0; j < ZS.length - 1; j++) for (const t of [.2, .36, .52, .68, .84]) { const x = XS[i], z = ZS[j] + (ZS[j + 1] - ZS[j]) * t; if (wand(x - frei - .5, z) && wand(x + frei + .5, z)) kette(x - frei, z, x + frei, z, Y0, j % 2); }
    for (let j = 1; j < ZS.length - 1; j++) for (let i = 0; i < 4; i++) for (const t of [.2, .4, .6, .8]) { const z = ZS[j], x = XS[i] + (XS[i + 1] - XS[i]) * t; if (wand(x, z - frei - .5) && wand(x, z + frei + .5)) kette(x, z - frei, x, z + frei, Y0, i % 2); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); g.computeBoundingSphere();
  const m = patch(new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: .5, metalness: 0 }), { fe: 'gEmit += diffuseColor.rgb * (.06 + (3.4 + 2.6 * smoothstep(60., 400., distance(vW, cameraPosition))) * uLicht * (.94 + .06 * sin(uTime * 9. + vW.x)));' });
  const o = new THREE.Mesh(g, m); o.name = 'neon'; o.receiveShadow = true; group.add(o); return o;
}
