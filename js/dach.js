// Trittflaechen aller Boote und Schiffe: aus dem sichtbaren Modell entsteht einmal ein Raster mit den Hoehen jeder Flaeche. Darauf steht die Figur, und auf grossen Schiffen landen Helis, Jets und der Komet. Gelesen von js/schiffe.js
import { A } from './assets.js';
const Z = .4, NEIN = new Set(['jetski']), T = new Map();
/** je Zelle: h = begehbare Hoehen, w = Hoehenstufen (.3 m), in denen eine Wand steht */
export function dach(k) {
  if (T.has(k)) return T.get(k); const g = A.geo[k], m = A.meta[k]; if (!g?.attributes?.position || !m || NEIN.has(k)) return T.set(k, null), null;
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, X = Math.ceil((m.W + 2.4) / Z), Y = Math.ceil((m.L + 2.4) / Z), B = 2 * X + 1, F = [], WA = [], v = [0, 1, 2].map(() => [0, 0, 0]), nr = (i, j) => i < -X || i > X || j < -Y || j > Y ? -1 : (j + Y) * B + i + X;
  for (let t = 0; t < n; t += 3) {
    for (let q = 0; q < 3; q++) { const i = ix ? ix.getX(t + q) : t + q; v[q][0] = p.getX(i); v[q][1] = p.getY(i); v[q][2] = p.getZ(i); }
    const [a, b, c] = v, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz); if (l < 1e-6 || Math.max(a[1], b[1], c[1]) < -.12) continue;
    if (Math.abs(ny) > l * .6) { const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), z0 = Math.min(a[2], b[2], c[2]), z1 = Math.max(a[2], b[2], c[2]); for (let i = Math.ceil(x0 / Z); i * Z <= x1; i++) for (let j = Math.ceil(z0 / Z); j * Z <= z1; j++) { const x = i * Z - a[0], z = j * Z - a[2], D = ux * wz - uz * wx, s = (x * wz - z * wx) / D, r = (ux * z - uz * x) / D; if (s < -1e-4 || r < -1e-4 || s + r > 1.0001) continue; const k = nr(i, j), h = a[1] + uy * s + wy * r; if (k >= 0 && h > -.12) (F[k] ||= []).push(h); } }
    else if (Math.abs(ny) < l * .5) { const e = Math.min(40, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])) / .2)); for (let i = 0; i <= e; i++) for (let j = 0; j <= e - i; j++) { const s = i / e, r = j / e, y = a[1] + uy * s + wy * r, k = nr(Math.round((a[0] + ux * s + wx * r) / Z), Math.round((a[2] + uz * s + wz * r) / Z)); if (k >= 0 && y > -.12) (WA[k] ||= new Set()).add(Math.floor(y / .3)); } }
  }
  // nur Flaechen mit Nachbarn auf gleicher Hoehe (Masten und Relinge fallen weg), darueber genug Platz zum Stehen
  const H = []; for (let j = -Y; j <= Y; j++) for (let i = -X; i <= X; i++) { const k = nr(i, j), f = F[k]; if (!f) continue; const gut = f.filter(h => { let s = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = (a || b) && nr(i + a, j + b); if (q && q > 0 && F[q]?.some(e => Math.abs(e - h) < .3)) s++; } return s > 2; }).sort((a, b) => b - a), o = []; let oben = 1e9; for (const h of gut) { if (oben - h > 1.5) o.push(h); oben = h; } if (o.length) H[k] = o; }
  const d = { B, X, Y, H, WA }; T.set(k, d); return d;
}
const zelle = (d, a, b) => { const i = Math.round(a / Z), j = Math.round(b / Z); return i < -d.X || i > d.X || j < -d.Y || j > d.Y ? -1 : (j + d.Y) * d.B + i + d.X; };
/** hoechste Flaeche bis y an dieser Stelle (alles in Schiffsmassen), ueber die Nachbarzellen geglaettet; ab: nur Flaechen ueber dieser Hoehe */
export function hoehe(d, a, b, y, ab = -1) {
  const z = d.H[zelle(d, a, b)]; if (!z) return null; let h = null; for (const q of z) if (q <= y && q > ab) { h = q; break; } if (h === null) return null;
  const i = Math.floor(a / Z), j = Math.floor(b / Z), u = a / Z - i, v = b / Z - j; let s = 0, g = 0; for (const [e, f, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const q = d.H[zelle(d, (i + e) * Z, (j + f) * Z)]?.find(q => Math.abs(q - h) < .3); if (q !== undefined) { s += q * w; g += w; } } return g > .01 ? s / g : h;
}
/** Wand oder zu hohe Stufe: hier kommt man mit den Fuessen auf Hoehe y nicht hinein */
export function zu(d, a, b, y) { const k = zelle(d, a, b), w = d.WA[k]; if (w && w.has(Math.floor((y + .75) / .3)) && w.has(Math.floor((y + 1.35) / .3))) return true; const z = d.H[k]; return !!z && !z.some(h => h <= y + 1) && z.some(h => h < y + 3); }
