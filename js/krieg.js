// Krieg um Kaldera: der Stadt den Krieg erklaeren, acht Gebiete nacheinander erobern, Gegenangriffe abwehren, am Ende faellt das Regierungsviertel. Die Schlachten selbst laufen in feldzug.js.
// Gespeichert in records.krieg = { an: 1 im Krieg, f: { Gebiet: 1 = erobert }, r: gewonnene Kriege }
import * as M from './world_map.js';
import { dist2 } from './util.js';
import { ORTE } from './feldzug.js';
const R = Math.random, euro = n => Math.round(n).toLocaleString('de-DE') + ' €', MIND = 10, SOLD = 5000, FRIST = 180;
/** Reihenfolge ist die Front: erst wenn eins gefallen ist, geht es ans naechste. Kennungen stehen in Spielstaenden */
export const GEBIETE = [['wein', 'Weinhänge', -599, -10], ['brisa', 'Brisa Nova', -1170, 130], ['puerto', 'Puerto Sombra', -1070, -344], ['kap', 'Kap Norden', 12, -699], ['strand', 'Safranstrand', 230, 405], ['neu', 'Neustadt', 225, 130], ['alt', 'Altstadt', -270, 240], ['mitte', 'Regierungsviertel', -5, 130]].map(([id, n, x, z], i) => ({ id, n, x, z, i }));
/** Platz auf der Strasse, etwa 50 m vor der Mitte */
function start({ x, z }) { let b = [x, z], bd = 1e9; for (let i = 0; i < 16; i++) { const w = i * .3927, e = M.nearestEdge(x + Math.sin(w) * 52, z + Math.cos(w) * 52), d = Math.abs(dist2(e.x, e.z, x, z) - 50); if (d < bd) { bd = d; b = [e.x, e.z]; } } return [b[0], b[1], Math.atan2(x - b[0], z - b[1])]; }
for (const g of GEBIETE) ORTE['k_' + g.id] = { n: g.n, x: g.x, z: g.z, krieg: g.id, get an() { return this.a_ ||= start(g); }, beute: 500000 + g.i * 150000, soll: 26 + g.i * 5, w: { militaer: 4 + (g.i > 3 ? 1 : 0), panzer: 1 + (g.i > 1 ? 1 : 0) + (g.i > 5 ? 1 : 0), sek: g.i > 4 ? 2 : 0 }, h: g.i > 2 ? 2 : 1, j: g.i > 3 ? 2 : 1 };
export class Krieg {
  constructor(W) { this.W = W; this.gt = 540; this.G = null; this.st = 60; }
  get d() { const q = this.W.records; if (!q.krieg || typeof q.krieg !== 'object' || Array.isArray(q.krieg)) q.krieg = { an: 0, f: {}, r: 0 }; const d = q.krieg; if (!d.f || typeof d.f !== 'object' || Array.isArray(d.f)) d.f = {}; d.r = Math.max(0, Math.min(99, d.r | 0)); return d; }
  get zahl() { return GEBIETE.filter(g => this.d.f[g.id]).length; }
  /** das naechste Gebiet an der Front */
  get front() { return GEBIETE.find(g => !this.d.f[g.id]) || null; }
  /** wie stark die Stadtarmee ist: jeder gewonnene Krieg macht sie haerter, besetzte Basen schneiden ihr den Nachschub ab */
  get kraft() { const F = this.W.feldzug; return (1 + Math.min(8, this.d.r) * .2) * (F.hat('basis') ? .85 : 1) * (F.hat('marine') ? .9 : 1); }
  erklaeren() { const W = this.W, d = this.d; if (d.an) return; if (W.feldzug.zahl < MIND && !W.feldzug.rot) return W.hud.toast(`Dafür brauchst du mindestens ${MIND} Einheiten.`, 4); d.an = 1; d.f = {}; this.gt = 540; W.audio.alert(); W.hud.banner('Krieg!', 'Du hast der Stadt den Krieg erklärt'); W.later(3.5, () => W.hud.toast('Erobere acht Gebiete. Erst fallen die Weinhänge, zuletzt das Regierungsviertel.', 6)); W.save(0); }
  frieden() { const W = this.W, d = this.d; d.an = 0; d.f = {}; this.G = null; W.audio.radio(); W.hud.banner('Frieden', 'Deine Truppen ziehen sich zurück'); W.save(0); }
  /** aus feldzug.js: Schlacht vorbei */
  schlacht(id, sieg) {
    const W = this.W, d = this.d, g = GEBIETE.find(q => q.id === id), ab = this.G?.id === id; if (ab) this.weg(); if (!d.an) return; if (!sieg) { if (ab) this.verloren(g); return; }
    d.f[id] = 1; this.gt = Math.max(this.gt, 300); if (this.zahl < GEBIETE.length) { const v = this.front; W.later(5.5, () => d.an && W.hud.toast(ab ? `${g.n} gehalten! Die Front steht.` : `Nächstes Ziel: ${v.n}. Noch ${GEBIETE.length - this.zahl} bis zum Sieg.`, 6)); return; }
    const p = 25000000 + d.r * 5000000; d.an = 0; d.f = {}; d.r++; W.cash += p; W.earn?.(2000); W.later(5, () => { W.hud.banner('Kaldera gehört dir!', `Die Stadt gibt auf. ${euro(p)} Kriegsbeute`); W.audio.good(); const P = W.player; W.sil?.zuend('S', P.x + Math.sin(W.camYaw) * 130, Math.max(1, P.y), P.z + Math.cos(W.camYaw) * 130, 0, R() * 1e9 | 0); }); W.save(0);
  }
  weg() { const G = this.G, W = this.W; this.G = null; if (G?.way && W.way === G.way) { W.way = null; W.updRoute(); } }
  verloren(g) { const W = this.W; delete this.d.f[g.id]; W.audio.bad(); W.hud.banner('Gebiet verloren!', `Die Stadtarmee hat sich ${g.n} zurückgeholt`); W.save(0); }
  gegen() { const W = this.W, L = GEBIETE.filter(g => this.d.f[g.id]), g = L[R() * L.length | 0]; if (!g) return; this.G = { id: g.id, t: FRIST }; W.audio.alert(); W.hud.banner('Gegenangriff!', `Die Stadtarmee greift an: ${g.n}`); W.later(3.5, () => this.G && W.hud.toast('Drei Minuten Zeit! Fahr hin oder tippe im Handy bei Krieg auf „Verteidigen“.', 6)); if (!W.way) { W.way = this.G.way = { x: g.x, z: g.z }; W.updRoute(); } }
  update(dt) {
    const W = this.W, d = this.d, F = W.feldzug, P = W.player; if (W.title || !d.an) { this.G = null; return; } if ((this.st -= dt) <= 0) { this.st = 60; const n = this.zahl; if (n) W.cash += n * SOLD; }
    if (F.d) return; const G = this.G; if (G) { const g = GEBIETE.find(q => q.id === G.id); G.t -= dt; if (G.t <= 0) { this.weg(); return this.verloren(g); } if (dist2(P.x, P.z, g.x, g.z) < 85 && P.y < 60 && !P.dead && !W.resp && !W.mis.cur && !W.job && W.feldzug.zahl && !G.v) { G.v = 1; F.start('k_' + g.id); if (!F.d) W.later(6, () => { if (this.G === G) G.v = 0; }); } return; }
    if (this.zahl && !W.mis.cur && !W.job && !W.act.level && !W.raum.an && !W.resp && !P.dead && !W.mafia?.K && !W.firmen.U && !W.wett?.an && !W.fangen?.an && !P.car?.fly && !P.car?.boat && (this.gt -= dt) <= 0) { this.gt = 540 + R() * 300; this.gegen(); }
  }
  /** Karte: Frontlinie */
  male(x, q, k, D) { const d = this.d; if (!d.an) return false; const v = this.front; x.save(); x.lineCap = 'round'; x.setLineDash([9 * D, 8 * D]); x.lineWidth = 3 * D; x.strokeStyle = '#3a2f2acc'; x.beginPath(); GEBIETE.forEach((g, i) => { const [a, b] = q(g.x, g.z); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.setLineDash([]); for (const g of GEBIETE) { const [a, b] = q(g.x, g.z), c = this.G?.id === g.id ? '#ff8a1f' : d.f[g.id] ? '#2f8f4e' : '#c0342b'; x.beginPath(); x.arc(a, b, 88 * k, 0, 7); x.globalAlpha = .24; x.fillStyle = c; x.fill(); x.globalAlpha = 1; x.lineWidth = (g === v ? 5 : 2.4) * D; x.strokeStyle = c; x.stroke(); } x.restore(); return true; }
  // ---- Handy
  /** Basis und Marinehafen, fuer die Rote Garde ohne Umweg ueber die Privatarmee */
  orte(n, el, row, S) { const F = this.W.feldzug; n.append(el('h3', '', 'Große Ziele für die Rote Garde')); for (const k in ORTE) { if (ORTE[k].krieg) continue; const w = F.warte(k); row(`${ORTE[k].n} angreifen`, F.hat(k) ? 'Gehört gerade dir' : w ? `Die Stadtarmee stellt sich neu auf, noch ${w} Min.` : `Es geht sofort los. Beute: ${euro(ORTE[k].beute)}`, () => { S.close(); F.start(k); }, w > 0 || !!F.d); } }
  seite(n, el, row, S) {
    const W = this.W, d = this.d, F = W.feldzug, p = t => n.append(el('p', 'text', t)), A = F, rot = F.rot, zu = A.zahl < MIND && !rot;
    if (!d.an) { p(`Erkläre der Stadt den Krieg. Du eroberst mit ${rot ? 'der Roten Garde' : 'deiner Armee'} acht Gebiete, eins nach dem anderen. Die Stadt schlägt zurück. Wer alles hält, bekommt ${euro(25000000 + d.r * 5000000)}.`); if (d.r) p(`Schon gewonnen: ${d.r} ${d.r === 1 ? 'Krieg' : 'Kriege'}. Die Stadtarmee wird jedes Mal stärker.`); row('Krieg erklären', zu ? `Du brauchst mindestens ${MIND} Einheiten, du hast ${A.zahl}` : rot ? `Mit der Roten Garde: ${A.zahl.toLocaleString('de-DE')} Einheiten` : `Mit ${A.zahl} Einheiten in die Schlacht`, () => { S.close(); this.erklaeren(); }, zu || !!F.d); if (rot) this.orte(n, el, row, S); return row('Privatarmee', 'Truppen kaufen und trainieren', () => S.handy('armee')); }
    p(`Krieg um Kaldera: ${this.zahl} von ${GEBIETE.length} Gebieten erobert. Du bekommst ${euro(this.zahl * SOLD)} Steuern pro Minute.`); if (F.d) row('Schlacht abbrechen', 'Rückzug! Das Gebiet bleibt beim Gegner', () => { if (F.an) F.ende(0, 'Du bläst den Angriff ab.'); S.close(); });
    else if (this.G) { const g = GEBIETE.find(q => q.id === this.G.id); row(`${g.n} verteidigen`, `Die Stadtarmee kommt! Noch ${Math.ceil(this.G.t)} s`, () => { S.close(); F.start('k_' + g.id); }); } else { const g = this.front, w = F.warte('k_' + g.id); row(`${g.n} angreifen`, w ? `Deine Truppen sammeln sich, noch ${w} Min.` : `Es geht sofort los. Beute: ${euro(ORTE['k_' + g.id].beute)}`, () => { S.close(); F.start('k_' + g.id); }, w > 0); }
    n.append(el('h3', '', 'Die Front')); for (const g of GEBIETE) row(g.n, this.G?.id === g.id ? 'Wird angegriffen!' : d.f[g.id] ? 'Gehört dir' : g === this.front ? 'Nächstes Ziel' : 'Stadtarmee', () => { W.way = { x: g.x, z: g.z }; W.updRoute(); S.close(); });
    n.append(el('h3', '', 'Hilfe')); p(`Militärbasis und Marinehafen sind der Nachschub der Stadt. Besetzt du sie, wird ihre Armee schwächer. ${F.hat('basis') ? 'Die Basis gehört dir.' : ''} ${F.hat('marine') ? 'Der Marinehafen gehört dir.' : ''}`); if (rot) this.orte(n, el, row, S); row('Privatarmee', 'Truppen kaufen, trainieren, Basis angreifen', () => S.handy('armee')); row('Frieden schließen', 'Der Krieg endet, alle Gebiete gehen zurück', () => { W.hud.dialog('Frieden schließen?', 'Alle eroberten Gebiete gehen verloren.', [['Frieden', '', () => { if (F.an) F.ende(0, 'Der Krieg ist vorbei.'); this.frieden(); }], ['Weiter kämpfen', '']]); S.close(); });
  }
}
