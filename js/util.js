// Kleine Mathe-Helfer
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const dampA = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const P = new Float32Array(65536); { const r = rng(99); for (let i = 0; i < 65536; i++) P[i] = r(); }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const g = (i, j) => P[((j & 255) << 8) | (i & 255)];
  return lerp(lerp(g(xi, yi), g(xi + 1, yi), a), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), a), b);
}
export function fbm(x, y, o = 4) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; } return s / t; }
export const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
export const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function hex(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); }
/** haengt an eine Datei ihre Fassung an, damit der Browser nach einem Update nicht die alte nimmt (tools/stand.py) */
export const frisch = u => { const h = typeof SALZ === 'object' && SALZ.a?.[u]; return h ? u + '?v=' + h : u; };
/** Kann dieser Komet alles? Seine Funktionen gibt es erst ab Stufe 3; k3 traegt nur, wer ihn nach dieser Regel gekauft hat, aeltere behalten alles */
export const kometVoll = c => !!c && (!!c.km || c.kind === 'komet' && !(c.auto?.k3 && (c.auto.tune | 0) < 3));
