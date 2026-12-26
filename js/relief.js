import * as THREE from '../vendor/three.module.min.js';
import { A } from './assets.js';
// Plastische Fassadenteile: Gesimse, Fensterbaenke, Laeden, Balkone. Sie sitzen genau auf den gemalten Fenstern (Feld 4 m breit) und werfen echte Schatten.
const f = Math.fround, fr = v => f(v - Math.floor(v));
/** gleicher Zufall wie hash12 im Fassaden-Shader */
export function hash12(x, y) { let a = fr(f(f(x) * f(.1031))), b = fr(f(f(y) * f(.1031))), c = a; const k = f(33.33), d = f(f(f(a * f(b + k)) + f(b * f(c + k))) + f(c * f(a + k))); a = f(a + d); b = f(b + d); c = f(c + d); return fr(f(f(a + b) * c)); }
const LADEN = [[.05, .147, .112], [.07, .13, .2], [.19, .09, .045], [.42, .4, .34], [.22, .045, .035]];
export const laden = sd => { const h = hash12(Math.floor(sd * .25 + .01), 3), c = LADEN[h < .3 ? 0 : h < .5 ? 1 : h < .68 ? 2 : h < .85 ? 3 : 4]; return c.map(v => v * 1.35); };
const STEIN = [226, 216, 196], EISEN = [30, 31, 33], ALU = [168, 174, 178], BRONZE = [122, 84, 48], BETON = [176, 170, 160], DUNKEL = [46, 48, 50];
/** Teile: [u0, u1, v0, v1, z0, z1, Farbe, Rauheit, Metall, eingefaerbt] in Feldanteilen; z in Metern */
function bau(H, T) {
  const p = [], n = [], c = [], m = [], ix = []; for (const [u0, u1, v0, v1, z0, z1, col, ro = 215, me = 0, ti = 0, ao = 1] of T) {
    const x0 = (u0 - .5) * 4, x1 = (u1 - .5) * 4, y0 = v0 * H, y1 = v1 * H, F = [[[0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1], [[1, 0, 0], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], .8], [[-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], .8], [[0, 1, 0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], .9], [[0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], .55]];
    for (const [N, a, b, d, e, s] of F) { const o = p.length / 3; for (const q of [a, b, d, e]) { p.push(...q); n.push(...N); c.push(...col, Math.round(255 * ao * (q[2] < z1 - .001 && N[2] === 0 ? s * .72 : s))); m.push(ro, me, 0, ti); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(c), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(m), 4, false)); g.setIndex(ix); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const W3 = [255, 255, 255], laeden = (v0, v1) => { const L = []; for (const [a, b] of [[.202, .346], [.652, .797]]) { L.push([a, b, v0, v1, .03, .062, W3, 242, 0, 1]); L.push([a, a + .013, v0, v1, .062, .078, W3, 180, 0, 1], [b - .013, b, v0, v1, .062, .078, W3, 180, 0, 1]); for (const v of [v0, (v0 + v1) / 2 - .012, v1 - .024]) L.push([a + .013, b - .013, v, v + .024, .062, .078, W3, 180, 0, 1]); } return L; };
const gitter = (u0, u1, z, H, top, n, col, w = .004, ro = 120, me = 160) => { const L = [[u0, u1, top - .012, top, z - .02, z + .025, col, ro, me], [u0, u1, .055, .068, z - .012, z + .012, col, ro, me]]; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; L.push([u - w / 2, u + w / 2, .02, top, z - w * 2, z + w * 2, col, ro, me]); } for (const u of [u0, u1]) { L.push([u - .003, u + .003, top - .012, top, 0, z, col, ro, me]); for (let q = 1; q < 5; q++) L.push([u - w / 2, u + w / 2, .02, top, z * q / 5 - w * 2, z * q / 5 + w * 2, col, ro, me]); } return L; };
/** echter Fensterrahmen in der Oeffnung: Rand, Pfosten (u) und Sprossen (v); t = Tiefe der Scheibe */
const rahmen = (u0, u1, v0, v1, t, pf, sp, col, b = .017, ro = 190) => { const h = b * 1.2, a = -t - .01, z = -t + .07, y = -t + .045; return [[u0, u0 + b, v0, v1, a, z, col, ro], [u1 - b, u1, v0, v1, a, z, col, ro], [u0, u1, v1 - h, v1, a, z, col, ro], [u0, u1, v0, v0 + h, a, z + .02, col, ro], ...pf.map(u => [u - b * .5, u + b * .5, v0, v1, a, z, col, ro]), ...sp.map(v => [u0, u1, v - .008, v + .008, a, y, col, ro])]; };
const HOLZW = [232, 228, 218], HOLZD = [58, 46, 38], HOLZB = [72, 46, 34];
/** Kasten voller Blaetter und Blueten */
function blumen(g) {
  let s = 91; const R = () => (s = s * 16807 % 2147483647) / 2147483647, at = {}; for (const k of ['position', 'normal', 'aCol', 'aMat']) at[k] = [...g.attributes[k].array]; const ix = [...g.index.array];
  for (let i = 0; i < 74; i++) { const bl = i % 3 === 0, x = -.68 + R() * 1.36, y = .99 + Math.pow(R(), .7) * (bl ? .2 : .16) - (R() < .2 ? .12 : 0), z = .06 + R() * (y < .99 ? .24 : .2), a = R() * 6.28, r = bl ? .032 + R() * .016 : .05 + R() * .035, u = [Math.cos(a) * r, (R() - .5) * r, Math.sin(a) * r], v = [-Math.sin(a) * r * .5, r * .75, Math.cos(a) * r * .5], o = at.position.length / 3, h = 175 + R() * 80 | 0, c = bl ? [h, h, h] : [44 + R() * 34, 78 + R() * 40, 26 + R() * 18].map(q => q | 0);
    for (const [p, q] of bl ? [[-1, -.6], [.6, -1], [1, .6], [-.6, 1]] : [[-1, -.2], [0, -.9], [1, .1], [0, 1]]) { at.position.push(x + u[0] * p + v[0] * q, y + u[1] * p + v[1] * q, z + u[2] * p + v[2] * q); at.normal.push(Math.cos(a) * .3, .75, .6); at.aCol.push(...c, 150 + (y - .95) * 380 | 0); at.aMat.push(225, 0, 0, bl ? 1 : 0); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); }
  const n = new THREE.BufferGeometry(); n.setAttribute('position', new THREE.Float32BufferAttribute(at.position, 3)); n.setAttribute('normal', new THREE.Float32BufferAttribute(at.normal, 3)); n.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(at.aCol.map(v => Math.min(255, v))), 4, true)); n.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(at.aMat), 4, false)); n.setIndex(ix); n.computeBoundingSphere(); n.computeBoundingBox(); return n;
}
export function relief() {
  const R = {
    r_oldw: [3.2, [[.315, .685, .785, .822, 0, .09, STEIN], [.3, .7, .228, .268, 0, .19, STEIN], [.32, .345, .268, .785, 0, .05, STEIN], [.655, .68, .268, .785, 0, .05, STEIN], ...laeden(.288, .785)]],
    r_oldb: [3.2, [[.315, .685, .815, .848, 0, .09, STEIN], [.165, .835, -.012, .036, 0, .86, STEIN], [.22, .25, -.1, -.012, 0, .6, STEIN], [.75, .78, -.1, -.012, 0, .6, STEIN], ...laeden(.06, .805)]],
    r_oldg: [3.2, gitter(.18, .82, .8, 3.2, .335, 17, EISEN)],
    r_clw: [3.7, [[.29, .343, .17, .865, 0, .1, STEIN], [.657, .71, .17, .865, 0, .1, STEIN], [.343, .657, .81, .865, 0, .1, STEIN], [.25, .75, .115, .168, 0, .24, STEIN], [.27, .33, .07, .115, 0, .14, STEIN], [.67, .73, .07, .115, 0, .14, STEIN], [.245, .755, .865, .905, 0, .27, STEIN], [.3, .7, .905, .932, 0, .22, STEIN], [.38, .62, .932, .957, 0, .19, STEIN], [.47, .53, .8, .865, 0, .15, STEIN]]],
    r_clb: [3.7, [[.29, .343, .3, .865, 0, .1, STEIN], [.657, .71, .3, .865, 0, .1, STEIN], [.343, .657, .81, .865, 0, .1, STEIN], [.245, .755, .865, .905, 0, .27, STEIN], [.3, .7, .905, .932, 0, .22, STEIN], [.38, .62, .932, .957, 0, .19, STEIN], [.115, .885, -.01, .045, 0, 1.02, STEIN], [.18, .22, -.13, -.01, 0, .7, STEIN], [.78, .82, -.13, -.01, 0, .7, STEIN], [.12, .88, .262, .3, .84, 1.01, STEIN], [.12, .152, .262, .3, 0, .84, STEIN], [.848, .88, .262, .3, 0, .84, STEIN], [.12, .155, .045, .262, .86, 1, STEIN], [.845, .88, .045, .262, .86, 1, STEIN]]],
    r_clg: [3.7, [...Array.from({ length: 10 }, (_, i) => { const u = .19 + i * .0688; return [[u - .008, u + .008, .045, .262, .9, .96, STEIN], [u - .015, u + .015, .09, .16, .87, .99, STEIN]]; }).flat(), ...[.2, .42, .64].flatMap(z => [.13, .858].map(u => [u, u + .014, .045, .262, z - .03, z + .03, STEIN]))]],
    r_hot: [3.3, [[-.012, .012, .02, .97, 0, 1.2, [236, 232, 224]], [0, 1, .345, .36, 1.17, 1.215, ALU, 70, 200], [0, 1, .27, .277, 1.185, 1.2, ALU, 70, 200], [0, 1, .195, .202, 1.185, 1.2, ALU, 70, 200], [0, 1, .12, .127, 1.185, 1.2, ALU, 70, 200], ...[.001, .25, .5, .75].map(u => [u, u + .009, .03, .35, 1.175, 1.21, ALU, 70, 200])]],
    r_cur: [3.6, [[-.008, .008, 0, 1, 0, .17, ALU, 80, 190], [.328, .34, 0, 1, 0, .1, ALU, 80, 190], [.66, .672, 0, 1, 0, .1, ALU, 80, 190], [0, 1, .228, .245, 0, .08, ALU, 80, 190], [0, 1, -.012, .012, 0, .13, ALU, 80, 190]]],
    r_curb: [3.6, [[-.012, .012, 0, 1, 0, .22, BRONZE, 90, 170], ...[.265, .515, .765].map(u => [u - .012, u + .012, 0, 1, 0, .22, BRONZE, 90, 170]), [0, 1, .228, .245, 0, .1, BRONZE, 90, 170], [0, 1, -.012, .014, 0, .14, BRONZE, 90, 170]]],
    r_conc: [3.4, [[-.035, .07, 0, 1, 0, .26, BETON, 229], [0, 1, .262, .3, 0, .2, BETON, 229], [0, 1, .775, .82, 0, .42, BETON, 229]]],
    r_brw: [4, [[.21, .785, .186, .235, 0, .2, [186, 176, 158], 225], [-.045, .045, 0, 1, 0, .17, [136, 82, 66], 231], [0, 1, -.02, .02, 0, .1, [138, 85, 69], 231]]],
    r_shop: [3.5, [[.02, .98, .895, .93, 0, .3, STEIN], [.02, .055, 0, .895, 0, .13, STEIN], [.945, .98, 0, .895, 0, .13, STEIN], [.03, .97, .715, .735, 0, .16, DUNKEL, 150], [.05, .66, 0, .06, 0, .12, BETON, 229], [.655, .685, .02, .715, 0, .07, DUNKEL, 140]]],
    r_door: [3.5, [[.22, .78, -.06, .035, 0, .42, BETON, 229], [.17, .83, -.09, -.02, 0, .75, BETON, 229], [.9, .92, .6, .615, 0, .16, EISEN, 120, 150], [.888, .932, .655, .667, .06, .24, EISEN, 120, 150], [.888, .932, .59, .6, .06, .24, EISEN, 120, 150], [.896, .924, .6, .655, .09, .21, [255, 226, 176], 120]]],
    r_lob: [3.6, [[0, 1, .865, .925, 0, 1.35, [196, 160, 104], 90, 150], [0, 1, .845, .865, .1, 1.25, [240, 236, 226], 200], [-.02, .02, 0, .865, 0, .2, STEIN]]],
    r_lob2: [3.9, [[0, 1, .875, .93, 0, 1.2, DUNKEL, 80, 180], [-.018, .018, 0, .875, 0, .18, DUNKEL, 80, 180]]],
    r_rohr: [3.2, [[.486, .514, 0, 1, .05, .15, [104, 92, 78], 150, 90], [.478, .522, .48, .5, 0, .16, EISEN, 140, 120]]],
    r_klima: [3.2, [[.42, .6, .03, .19, .05, .36, [222, 222, 216], 140, 30], [.435, .54, .05, .17, .36, .372, [70, 72, 74], 180], [.42, .43, -.01, .03, 0, .36, EISEN], [.59, .6, -.01, .03, 0, .36, EISEN]]],
    r_ra0: [3.2, rahmen(.345, .655, .268, .785, .28, [.5], [.445, .612], HOLZW)], r_ra1: [3.2, rahmen(.345, .655, .038, .815, .32, [.5], [.3, .56], HOLZW)],
    r_ra5: [3.7, rahmen(.343, .657, .168, .81, .36, [.5], [.56], HOLZD)], r_ra6: [3.7, rahmen(.343, .657, .046, .81, .4, [.5], [.56], HOLZD)],
    r_ra7: [3.7, [...rahmen(.217, .783, .004, .66, .56, [.41, .59], [.16], HOLZB, .02), [.217, .783, .63, .672, -.57, -.44, HOLZB, 190]]],
    r_ra8: [3.3, rahmen(.03, .97, .035, .86, .75, [.27, .5, .73], [], [214, 216, 214], .012, 120)], r_ra12: [3.4, rahmen(.07, 1, .31, .77, .34, [.34, .665], [], DUNKEL, .011, 120)],
    r_ra14: [4, rahmen(.263, .737, .238, .85, .3, [.38, .5, .62], [.4, .56, .71], DUNKEL, .009, 150)], r_ra3: [3.5, [...rahmen(.066, .649, .127, .708, .19, [], [], DUNKEL, .013, 140), ...rahmen(.684, .949, .017, .717, .19, [], [.12], DUNKEL, .017, 140)]],
    /* Ecksteine: greifen um die Hauskante, abwechselnd lang und kurz */
    r_ecke: [3.7, Array.from({ length: 7 }, (_, i) => { const l = i % 2, h = .92 / 7; return [.5 - (l ? .16 : .095), .5175, .012 + i / 7, .012 + i / 7 + h, l ? -.38 : -.64, .07, i % 3 ? STEIN : [214, 203, 182], 228]; })],
    r_pfei: [3.7, [[.458, .542, 0, 1, 0, .13, STEIN, 226], [.444, .556, 0, .05, 0, .17, STEIN, 226], [.444, .556, .93, .965, 0, .18, STEIN, 226], [.436, .564, .965, 1, 0, .22, STEIN, 226]]],
    /* Sparrenkoepfe unter dem Ziegeldach, Zahnschnitt unter dem Steingesims */
    r_spar: [3.2, Array.from({ length: 6 }, (_, i) => { const u = (i + .5) / 6; return [u - .013, u + .013, .845, .893, 0, .62, [92, 66, 46], 228]; })],
    r_zahn: [3.7, [[0, 1, .885, .9, 0, .1, STEIN, 226], ...Array.from({ length: 9 }, (_, i) => { const u = (i + .5) / 9; return [u - .024, u + .024, .915, .972, 0, i % 3 === 1 ? .44 : .26, STEIN, 226]; })]],
    r_sock: [3.2, [[0, 1, -.08, .15, 0, .07, [158, 148, 132], 229], [0, 1, .15, .168, 0, .1, STEIN, 226]]],
    r_blum: [3.2, [[.33, .67, .268, .315, .03, .23, [146, 78, 50], 225], ]]
  }; for (const k in R) A.geo[k] = bau(...R[k]); A.geo.r_blum = blumen(A.geo.r_blum);
}
export const LAYER = { 0: 'r_oldw', 1: 'r_oldb', 5: 'r_clw', 6: 'r_clb', 8: 'r_hot', 10: 'r_cur', 11: 'r_curb', 12: 'r_conc', 14: 'r_brw', 3: 'r_shop', 4: 'r_shop', 21: 'r_shop', 22: 'r_shop', 23: 'r_shop', 2: 'r_door', 9: 'r_lob', 13: 'r_lob2' };
/** Fensterrahmen je Fassadenebene */
export const RAHMEN = { 0: 'r_ra0', 1: 'r_ra1', 5: 'r_ra5', 6: 'r_ra6', 7: 'r_ra7', 8: 'r_ra8', 12: 'r_ra12', 14: 'r_ra14', 3: 'r_ra3', 4: 'r_ra3', 21: 'r_ra3', 22: 'r_ra3', 23: 'r_ra3' }, RAHMENH = { r_ra0: 3.2, r_ra1: 3.2, r_ra5: 3.7, r_ra6: 3.7, r_ra7: 3.7, r_ra8: 3.3, r_ra12: 3.4, r_ra14: 4, r_ra3: 3.5 };
export const HOEHE = { r_oldw: 3.2, r_oldb: 3.2, r_clw: 3.7, r_clb: 3.7, r_hot: 3.3, r_cur: 3.6, r_curb: 3.6, r_conc: 3.4, r_brw: 4, r_shop: 3.5, r_door: 3.5, r_lob: 3.6, r_lob2: 3.9 };
