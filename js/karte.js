// Kartenbild und Kartensymbole: Gelaende als Bild, Strassen, Haeuser und Baeume gestochen scharf darueber
import { MARINE } from './marine.js';
import * as M from './world_map.js';
import { lawns, paths, props, haeuser } from './city.js';
import { zufahrt, VILLA } from './villa.js'; import { kraterweg } from './kraterhaus.js';
import { bergstrasse } from './neuschwanstein.js'; import { DORADAWEGE } from './villeninsel.js';
import { clamp, lerp, rng } from './util.js';
const TAU = Math.PI * 2;

/** Symbole im Raster 24 x 24 */
export const SYM = {
  versteck: 'M12 6.500c4.400 0 8 2.500 9.800 5.500-.8 1.300-1.900 2.500-3.200 3.400L16 12.900a4.100 4.100 0 0 0-5-5L9.400 6.800c.8-.2 1.700-.3 2.600-.3zM3.600 2.500l18 18-1.600 1.600-3.700-3.700c-1.300.4-2.800.6-4.300.6-4.400 0-8-2.500-9.800-5.500.9-1.500 2.300-2.900 4-3.900L2 4.100z',
  minen: 'M12 6.200a5.800 5.800 0 1 0 0 11.600 5.800 5.800 0 0 0 0-11.600zM11 2h2v5h-2zM11 17h2v5h-2zM2 11h5v2H2zM17 11h5v2h-5zM4.200 5.600l1.400-1.400 3.600 3.600-1.400 1.400zM14.800 16.200l1.400-1.400 3.600 3.600-1.400 1.400zM18.400 4.200l1.400 1.400-3.600 3.600-1.400-1.400zM7.800 14.800l1.400 1.400-3.600 3.600-1.400-1.400z',
  post: 'M3 5.500h18v13H3zM5.200 7.500L12 12.700l6.800-5.200zM5 9.800v6.700h14V9.800l-7 5.300z', schmuggel: 'M3.500 4h17v3.200h-17zM4.500 8.800h15V20h-15zM8.200 10.900l3.800 2.500 3.800-2.500v2l-2.300 1.500 2.300 1.500v2L12 15.400l-3.800 2.500v-2l2.300-1.500-2.300-1.500z',
  sos: 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zm0 5.700a3.800 3.800 0 1 1 0 7.600 3.800 3.800 0 0 1 0-7.600zM10.800 3.900v3.100h2.400V3.900zM10.800 17v3.100h2.400V17zM3.900 10.800v2.400H7v-2.400zM17 10.800v2.400h3.100v-2.400z',
  geleit: 'M12 2l8 3v6.500c0 5-3.400 8.600-8 10.500-4.600-1.900-8-5.500-8-10.500V5zM11 7v2H9v2h2v5.500c-1.500-.3-2.600-1.200-3.200-2.500l-1 1.500c1 2 2.900 3 5.200 3s4.200-1 5.200-3l-1-1.500c-.6 1.300-1.700 2.200-3.200 2.500V11h2V9h-2V7z',
  pirat: 'M12 3c4.400 0 7.500 3 7.500 7 0 2.500-1.200 4.300-3 5.400V19h-9v-3.600c-1.800-1.100-3-2.900-3-5.400 0-4 3.100-7 7.500-7zM9 9a1.800 1.800 0 1 0 0 3.600A1.800 1.800 0 0 0 9 9zm6 0a1.800 1.800 0 1 0 0 3.600A1.800 1.800 0 0 0 15 9z',
  frachter: 'M3 14.500h18l-2.200 5.500H5.200zM5 9h4v4.500H5zM10 9h4v4.500h-4zM10 4h4v4h-4zM15 6h4v7.500h-4z',
  sprung: 'M2 20L15 13V20zM16.500 4.500l5.500 1.500-4 4-.6-2.200c-3.200.4-6 1.600-8.600 3.700l-1.300-1.700c2.900-2.300 6-3.700 9.500-4.100z',
  angel: 'M2 12c3-5 9-6.500 14-2l4.500-3.500-1 5.500 1 5.500-4.500-3.500c-5 4.500-11 3-14-2zM7 10a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z',
  mission: 'M12 2.200l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.100l-5.900 3.100 1.200-6.500L2.500 9.100l6.600-.9z',
  quest: 'M10 3h4l-.6 11h-2.800zM12 16.200a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600z',
  rennen: 'M4 2.500h2V22H4zM7 3.500h13.500l-2.700 4.700 2.700 4.800H7zm2.300 0v2.400h2.400V3.500zm4.700 0v2.400h2.400V3.500zm-2.300 2.400v2.400H14V5.900zM9.300 8.300v2.400h2.400V8.300zm4.700 0v2.400h2.400V8.300z',
  ereignis: 'M13.700 1.800 4.800 13.600h6L9.300 22.200 19.300 9.700h-6.400z',
  haus: 'M12 2.800 1.800 11.600l1.500 1.700 1.600-1.400V21h5.500v-5.800h3.200V21h5.500v-9.100l1.600 1.400 1.500-1.700z',
  hochhaus: 'M4 3h9v5h7v13h-6.500v-3.500h-3V21H4zm2.500 2.500v2.200h1.700V5.500zm2.800 0v2.200H11V5.500zM6.500 9.700v2.200h1.700V9.700zm2.800 0v2.200H11V9.700zM6.500 13.900v2.200h1.700v-2.200zm2.800 0v2.200H11v-2.200zm6-3.200v2.200H17v-2.200zm0 4.200v2.200H17v-2.200z',
  villa: 'M2 8.500 13 4v2.300h9v2.400h-1.300V19H22v2H2v-2h1.300V8.900zM5.600 11v8h2.200v-8zm4.400 0v3.500h3V11zm5.200 0v3.500h3V11zM10 16.200V19h8.200v-2.800z',
  huette: 'M12 2.500 1.300 14.700l1.700 1.500 1.600-1.800V21h5v-4.700h4.800V21h5v-6.600l1.600 1.800 1.700-1.500zm0 6.300a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  fest: 'M5 5.500h10v2h2.500a2.500 2.500 0 0 1 2.500 2.500v5a2.500 2.500 0 0 1-2.500 2.500H15V20H5zM15 9.500v6h2.300a.7.7 0 0 0 .7-.7v-4.600a.7.7 0 0 0-.7-.7zM7.200 9.500h1.600v8H7.200zM11.200 9.500h1.600v8h-1.600z',
  firma: 'M3 21V9l5 3V9l5 3V9l5 3V3h3v18zM6 15v3h2.500v-3zm4.500 0v3H13v-3zm4.500 0v3h2.500v-3z',
  kleid: 'M8.300 3 1.800 6.300 4 11.400l2.600-.9V21h10.800V10.500l2.600.9 2.200-5.100L15.700 3a3.800 3.800 0 0 1-7.400 0z',
  auto: 'M6.300 5h11.400l2.300 5.600 1.500 1.400v6h-1.300v2h-3v-2H6.800v2h-3v-2H2.500v-6L4 10.600zm1.500 2-1.300 3.300h11L16.200 7zM6 12.600a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm12 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z',
  taxi: 'M9 2h6v2.800H9zM6.300 6h11.400l2.300 5.100 1.500 1.400v5.500h-1.300v2h-3v-2H6.800v2h-3v-2H2.500v-5.500L4 11.100zm1.500 2-1.200 2.800h10.800L16.200 8zM6 13a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm12 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z',
  waffe: 'M2 6.500h18.500V8H22v3.200h-8.200v1.600a2.200 2.200 0 0 1-2.200 2.200H9.200L7.600 20H2.800l2.100-8.300L2 10.500zm8.200 4.700-.5 1.900h1.500a.6.6 0 0 0 .6-.6v-1.300z',
  cafe: 'M4 8h13v1.300h1.200a3.600 3.600 0 0 1 0 7.200h-1.900A5.800 5.800 0 0 1 11.200 20H9.800A5.800 5.800 0 0 1 4 14.200zm13 3.300v2.900l-.1.300h1.300a1.600 1.600 0 0 0 0-3.200zM7 2.500h2v3.800H7zm4.600 0h2v3.800h-2z',
  markt: 'M1.500 3.500h3.800l.8 3h15.400l-2.200 8.700H7.300L4.200 5.500H1.500zM8.700 17a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm8.300 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  kiosk: 'M4.300 3h15.400L22 8.700a3 3 0 0 1-2 2.800V21H4v-9.500a3 3 0 0 1-2-2.800zM6.600 12v4h10.800v-4a3 3 0 0 1-2.700-.9 3.700 3.700 0 0 1-5.400 0 3 3 0 0 1-2.700.9z',
  werkstatt: 'M21.300 6.700a5.700 5.700 0 0 1-7.700 5.900l-7 7.500a2.400 2.400 0 0 1-3.500-3.400l7.400-7.100A5.700 5.700 0 0 1 16.800 2.500l-2.900 3.300.7 3.100 3.100.6z',
  bank: 'M12 1.800 2 7.600V10h20V7.600zM4 11.500h3.200v6H4zm6.400 0h3.200v6h-3.200zm6.400 0H20v6h-3.200zM2 19h20v2.700H2z',
  juwel: 'M6 3h12l4.300 6L12 21.500 1.700 9zm1 2.200L5 8h3.300zm5 .3L10.300 8h3.400zm5-.3L15.700 8H19zM5.500 10l4.200 5.100L8.300 10zm4.900 0L12 15.800 13.600 10zm5.300 0-1.400 5.100L18.500 10z',
  einbruch: 'M1.800 8.300c3.200-2.500 7-3 10.200-1.200 3.200-1.800 7-1.300 10.200 1.200-.1 5.200-2.500 8.700-6.200 8.700-2 0-3-1.300-4-1.300s-2 1.300-4 1.300c-3.700 0-6.100-3.500-6.200-8.700zM5.600 10.600c.2 1.600 1.300 2.500 2.700 2.500 1.300 0 2.200-.8 2.200-1.800-1.200-1.300-3.200-1.600-4.900-.7zm12.800 0c-1.700-.9-3.700-.6-4.900.7 0 1 .9 1.800 2.200 1.800 1.400 0 2.500-.9 2.700-2.500z',
  heli: 'M3.500 3h17v2h-7.300v2.200c4.500.2 7.800 2.700 7.800 6.300v2.300h-8.300a5.400 5.400 0 0 1-4.900-3.200L3 11.800 1.500 7.500h2.200l1.400 2.200h5.600V5H3.500zm10.700 6.300v4.200h4.500c-.3-2.400-1.900-4-4.500-4.200zM8 18h12.500v2.200H8z',
  flugzeug: 'M12 1.800c1.100 0 1.800 1.300 1.800 3.200v4l8.400 5v2.300l-8.400-2.500v4.300l2.900 2v1.700L12 20.500l-4.700 1.300v-1.700l2.900-2v-4.300l-8.400 2.500V14l8.400-5V5c0-1.900.7-3.200 1.800-3.200z',
  jet: 'M12 1.300 13.800 7l.9 4.500 7.500 5.300v2.300L14.500 18l-.8 3.700h-3.400L9.500 18l-7.700 1.100v-2.300l7.500-5.300L10.200 7z',
  boot: 'M11 2h2v2.200h3.500v5.300l3.900 1.500-2 6.600c-1.300 0-2-.7-3.200-.7s-1.900.9-3.200.9-2-.9-3.200-.9-1.900.7-3.200.7l-2-6.600 3.900-1.500V4.200H11zm-1.500 4.200v2.600L12 7.900l2.500.9V6.200zM3 20c1.500 0 2-.9 3.500-.9s2 .9 5.500.9 4-.9 5.500-.9 2 .9 3.500.9v2c-1.500 0-2-.7-3.500-.7s-2 .9-5.500.9-4-.9-5.500-.9-2 .7-3.500.7z',
  basis: 'M12 1.500 21 4.600v7c0 5.300-3.600 9.100-9 11.200-5.400-2.100-9-5.900-9-11.200v-7zM12 6.200 7 10.200v2.800l5-4 5 4v-2.800zM12 11.400 7 15.400v2.600l5-4 5 4v-2.600z',
  lift: 'M1.500 5.200 22.500 2v2.200l-9.400 1.400v3.600h3.200v7.300h4.200v2.300H8.200a2.200 2.200 0 0 1-2.200-2.200V9.200h5V6L1.500 7.400zM8.200 11.400v5.100h5.900v-5.100z',
  person: 'M12 2.800a4.300 4.300 0 1 1 0 8.600 4.300 4.300 0 0 1 0-8.600zM3.800 20.500c0-4.500 3.500-7.300 8.200-7.300s8.200 2.800 8.200 7.300z',
  bar: 'M4 3.500h16l-6.800 8V18.500h3.800v2H7v-2h3.800v-7zM7.900 5.500l1.700 2h4.800l1.700-2z',
  stern_: 'M7 2.500v7a2.500 2.500 0 0 1-1.700 2.400V21.500H3.700V11.900A2.500 2.500 0 0 1 2 9.500v-7h1.300V8h.6V2.500h1.200V8h.6V2.500zM10 21.500V2.500c2.600 0 4 3.200 4 7 0 2-.8 3.300-2.200 3.800v8.200zM18.500 3l1.200 2.500 2.700.3-2 1.900.5 2.700-2.400-1.300-2.400 1.300.5-2.700-2-1.900 2.700-.3z',
  hotel: 'M2.500 5h2v8.500h6V8.500H18a3.500 3.500 0 0 1 3.500 3.500v7h-2v-3h-15v3h-2zM7.500 8.300a2.100 2.100 0 1 1 0 4.200 2.100 2.100 0 0 1 0-4.200z',
  ziel: 'M12 2a7.200 7.200 0 0 1 7.200 7.200C19.200 14.500 12 22 12 22S4.800 14.500 4.800 9.200A7.200 7.200 0 0 1 12 2zm0 4.500a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z',
  achtung: 'M12 4.500a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15z'
};
/** Art -> Symbol, Farbe, Filter, Beschreibung, Form (r rund, e eckig, p Stecknadel), dunkles Symbol */
const A = (s, c, f, t, form = 'r', dunkel = 0) => ({ s, c, f, t, form, dunkel });
export const ARTEN = {
  mission: A('mission', '#ff8a1f', '', 'Mission', 'p'), quest: A('quest', '#3f9d45', 'q', 'Quest'), rennen: A('rennen', '#f0c528', 'r', 'Rennen', 'r', 1), ereignis: A('ereignis', '#12b3a6', '', 'Ereignis'),
  haus: A('haus', '#1f9d6b', 'h', 'Haus zu kaufen', 'e'), hochhaus: A('hochhaus', '#1f9d6b', 'h', 'Wohnung zu kaufen', 'e'), villa: A('villa', '#1f9d6b', 'h', 'Villa zu kaufen', 'e'), huette: A('huette', '#1f9d6b', 'h', 'Hütte zu kaufen', 'e'),
  kleid: A('kleid', '#c850b4', 's', 'Kleidung', 'e'), auto: A('auto', '#2f73dd', 's', 'Autohaus', 'e'), waffe: A('waffe', '#c9402f', 's', 'Waffen', 'e'), cafe: A('cafe', '#a8652a', 's', 'Café', 'e'), bar: A('bar', '#b8482f', 's', 'Bar', 'e'), hotel: A('hotel', '#a5812c', 's', 'Hotel', 'e'), stern: A('stern_', '#1f3b66', 's', 'Drei-Sterne-Restaurant', 'e'), markt: A('markt', '#4f9a2f', 's', 'Supermarkt', 'e'), kiosk: A('kiosk', '#16899a', 's', 'Kiosk', 'e'), werkstatt: A('werkstatt', '#5d6b79', 's', 'Werkstatt', 'e'),
  firma: A('firma', '#c9741a', 'h', 'Firma', 'e'),
  bank: A('bank', '#6f4bc4', 'b', 'Bank', 'e'), juwel: A('juwel', '#6f4bc4', 'b', 'Juwelier', 'e'), wohn: A('einbruch', '#4b3f63', 'b', 'Fremde Wohnung', 'e'),
  wagen: A('auto', '#0d8f86', '', 'Dein Wagen'), heli: A('heli', '#2a93cf', 'f', 'Hubschrauber'), flugzeug: A('flugzeug', '#2a93cf', 'f', 'Flugzeug'), flug: A('jet', '#2a93cf', 'f', 'Jets und Hubschrauber kaufen', 'e'), boot: A('boot', '#2a93cf', 'f', 'Boote und Yachten kaufen', 'e'), lift: A('lift', '#2a93cf', 'f', 'Sessellift'), faehre: A('boot', '#138a92', 'f', 'Fähre'), versteck: A('versteck', '#2f8f4e', 'f', 'Versteck'), linie: A('jet', '#138a92', 'f', 'Linienflug', 'e'), fest: A('fest', '#2463b4', 'f', 'Oktoberfest'),
  jaeger: A('jet', '#e0352b', '', 'Kampfjet, der dich jagt'),
  taxi: A('taxi', '#ffd21f', 't', 'Taxi', 'r', 1),
  sprung: A('sprung', '#d8642a', 'r', 'Stuntrampe'),
  angel: A('angel', '#1787b8', 'f', 'Angelplatz mit großen Fischen'),
  basis: A('basis', '#5d6b3a', 'f', 'Militärbasis', 'e'),
  sos: A('sos', '#d4431c', 'r', 'Notruf auf See'), schmuggel: A('schmuggel', '#5b3f22', 'r', 'Schmuggelfahrt'), post: A('post', '#d08a00', 'r', 'Postboje'), minen: A('minen', '#3d4450', 'r', 'Minenfeld auf See'), geleit: A('geleit', '#2f5d8a', 'r', 'Marineauftrag: Geleitschutz'), pirat: A('pirat', '#8a1f1f', 'r', 'Piraten'),
  frachter: A('frachter', '#b4531f', 'r', 'Frachter zum Entern')
};
export const HAUSART = { dach: 'haus', loft: 'hochhaus', meer: 'hochhaus', nova: 'hochhaus', hof: 'haus', firn: 'huette', villa: 'villa', schloss: 'villa', neusch: 'villa', fort_modern: 'villa', fort_palast: 'villa', fort_drache: 'villa', dor_mar: 'villa', dor_kap: 'villa', dor_licht: 'villa', dor_nord: 'villa', dor_lagune: 'villa', dor_rosa: 'villa', dor_palazzo: 'villa', dor_china: 'villa', feuer: 'villa', strand: 'haus', finca: 'haus', mangrove: 'haus', scheune: 'haus', klippe: 'haus' };
const P2 = {}, pfad = k => P2[k] ||= new Path2D(SYM[k]), CACHE = new Map();
/** fertiges Zeichen als kleine Leinwand; r = Halbmesser in Bildpunkten */
export function zeichen(art, r, o = {}) {
  r = Math.round(r); const T = ARTEN[art] || { s: art, c: '#ff8a1f', form: 'r' }, col = o.c || T.c, key = art + r + col + (o.mein ? 'm' : ''); let c = CACHE.get(key); if (c) return c; c = document.createElement('canvas'); const R = Math.ceil(r * 1.75), x = c.getContext('2d'); c.width = R * 2; c.height = R * 2; c.R = R; x.translate(R, R);
  const form = g => { x.beginPath(); if (T.form === 'e') { const q = r * .93 + g, e = r * .42 + g * .6; x.moveTo(-q + e, -q); x.arcTo(q, -q, q, q, e); x.arcTo(q, q, -q, q, e); x.arcTo(-q, q, -q, -q, e); x.arcTo(-q, -q, q, -q, e); } else if (T.form === 'p') { const q = r + g; x.arc(0, 0, q, Math.PI * .78, Math.PI * .22); x.lineTo(0, r * 1.52 + g * 1.3); } else x.arc(0, 0, r + g, 0, TAU); x.closePath(); };
  x.shadowColor = '#0009'; x.shadowBlur = r * .4; x.shadowOffsetY = r * .13; form(0); x.fillStyle = o.mein ? '#ff8a1f' : '#fff'; x.fill(); x.shadowColor = 'transparent'; form(-r * .13); x.fillStyle = o.mein ? '#fff' : col; x.fill(); if (!o.mein) { form(-r * .13); const g = x.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#ffffff3d'); g.addColorStop(.55, '#ffffff00'); g.addColorStop(1, '#00000026'); x.fillStyle = g; x.fill(); }
  const s = r * (T.form === 'e' ? 1.34 : 1.2) / 24; x.scale(s, s); x.translate(-12, -12); x.fillStyle = o.mein ? '#1f9d6b' : T.dunkel ? '#201703' : '#fff'; x.fill(pfad(T.s), 'evenodd'); if (CACHE.size > 260) CACHE.clear(); CACHE.set(key, c); return c;
}

/** Gelaende: Meer mit Tiefenstufen, Schummerung, Hoehenlinien, Strand, Schnee */
export function gelaende() {
  const Q = M.MAP, S = Math.round(Q.w * .75), SH = Math.round(S * Q.h / Q.w), c = document.createElement('canvas'); c.width = S; c.height = SH; const x = c.getContext('2d'), im = x.createImageData(S, SH), D = im.data, k = Q.w / S, H = new Float32Array(S * SH);
  for (let j = 0, o = 0; j < SH; j++) for (let i = 0; i < S; i++, o++) H[o] = M.terrainH(i * k + Q.x, j * k + Q.z);
  // Meerestiefe grob gerastert und weichgezeichnet: keine harten Kanten, wo das Gelaende endet
  const g = 10, gw = Math.ceil(S / g) + 1, gh = Math.ceil(SH / g) + 1; let T = new Float32Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) T[j * gw + i] = clamp(-H[Math.min(SH - 1, j * g) * S + Math.min(S - 1, i * g)] / 26); for (let n = 0; n < 5; n++) { const U = new Float32Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let s = 0, c = 0; for (let b = -3; b <= 3; b++) { const q = n % 2 ? i + b : i, w = n % 2 ? j : j + b; if (q < 0 || w < 0 || q >= gw || w >= gh) { s++; c++; continue; } s += T[w * gw + q]; c++; } U[j * gw + i] = s / c; } T = U; }
  const tief = (i, j) => { const a = i / g, b = j / g, u = a | 0, v = b | 0, p = a - u, q = b - v, o = v * gw + u; return (T[o] * (1 - p) + T[o + 1] * p) * (1 - q) + (T[o + gw] * (1 - p) + T[o + gw + 1] * p) * q; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], F = 4;
  for (let j = 0, o = 0; j < SH; j++) for (let i = 0; i < S; i++, o++) {
    const X = i * k + Q.x, Z = j * k + Q.z, h = H[o], e = H[j > 1 && i > 1 ? o - 2 * S - 2 : o], f = H[j < SH - 2 && i < S - 2 ? o + 2 * S + 2 : o]; let q;
    if (h < .1) { const nah = clamp(-h / 5), d = lerp(clamp(-h / 26), clamp(tief(i, j) * 1.12 - .06), nah), st = Math.floor(d * F) / F, t = lerp(d, st + (d * F % 1 > .86 ? .035 : .1), .55); q = mix([96, 178, 184], [31, 84, 112], clamp(t * 1.15)); if (h > -.9) q = mix(q, [214, 236, 226], .45 * (1 + h / .9)); }
    else {
      const sh = clamp((e - f) / k * .16 + .5, .1, .98), vul = clamp(1 - Math.hypot(X - 8, Z + 258) / 250) * clamp(h / 70), t = clamp(h / 95); q = mix([188, 200, 146], [150, 158, 112], t); q = mix(q, [126, 108, 96], clamp(vul * 1.35)); const steil = clamp(Math.abs(e - f) / k / 7 - .35); q = mix(q, [142, 128, 112], steil * .8); if (X < -960 && Z < -240 && Z > -790) q = mix(q, [122, 166, 104], .45);
      if (Z < -790 && X < 575) { const sn = clamp((M.snowAt(X, Z) - .1) * 2.2); q = mix(q, [238, 243, 250], sn); if (Math.hypot(X + 215, (Z + 1160) * 1.12) < 40) q = [168, 208, 230]; } else if (h < 2.2 && (Z < 424 || X < -800 || Z > 1000 || X > 575)) q = mix([240, 224, 180], q, clamp((h - 1.5) / .7));
      const l = .66 + sh * .62; q = [q[0] * l, q[1] * l, q[2] * (l * .94 + .05)]; const hl = h > 12 && i < S - 1 && j < SH - 1 ? Math.floor(h / 20) !== Math.floor(H[o + 1] / 20) || Math.floor(h / 20) !== Math.floor(H[o + S] / 20) : 0; if (hl) q = mix(q, [92, 78, 58], .2);
    }
    const w = o * 4; D[w] = q[0]; D[w + 1] = q[1]; D[w + 2] = q[2]; D[w + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}
let V = null;
/** Umrisse einmal sammeln: Strassen, Bloecke, Gruen, Haeuser, Baeume, nach Feldern sortiert */
function sammeln() {
  const V = { feld: new Map(), str: [], stadt: [] }, G = 160, ins = (art, x0, z0, x1, z1, d) => { const key = Math.floor((x0 + x1) / 2 / G) + '_' + Math.floor((z0 + z1) / 2 / G); let f = V.feld.get(key); if (!f) V.feld.set(key, f = { x: Math.floor((x0 + x1) / 2 / G) * G, z: Math.floor((z0 + z1) / 2 / G) * G, alt: [], hell: [], hoch: [], klein: [], gruen: [], platz: [], baum: [] }); f[art].push(d); };
  const w = []; for (const [x0, z0, x1, z1, top, st] of haeuser) { const b = [x0, z0, x1, z1, Math.min(7, top * .16)]; w.push(b); ins(st === 'old' ? 'alt' : top > 34 ? 'hoch' : 'hell', x0, z0, x1, z1, b); }
  for (const b of M.boxes) if (b.y1 - b.y0 > 4 && b.y1 > 4 && b.x1 - b.x0 > 5 && b.z1 - b.z0 > 3 && !w.some(q => q[0] < b.x1 && q[2] > b.x0 && q[1] < b.z1 && q[3] > b.z0)) ins('klein', b.x0, b.z0, b.x1, b.z1, [b.x0, b.z0, b.x1, b.z1, 1.6]);
  for (const q of lawns) ins('gruen', ...q.slice(0, 4), q); for (const q of paths) ins('platz', ...q.slice(0, 4), q);
  for (const [n, r] of [['olive', 2.6], ['pine0', 3], ['pine1', 3], ['plane', 3.2], ['cypress', 1.7], ['palm', 2], ['fir0', 2.6], ['fir1', 2.6]]) for (const p of props[n] || []) ins('baum', p.x, p.z, p.x, p.z, [p.x, p.z, r * (typeof p.s === 'number' ? clamp(p.s, .6, 1.5) : 1), n[0] === 'f' ? 1 : 0]);
  for (const f of V.feld.values()) { const pf = (L, d = 0) => { if (!L.length) return null; const p = new Path2D(); for (const q of L) { if (d) { const s = q[4]; p.moveTo(q[0], q[1]); p.lineTo(q[2], q[1]); p.lineTo(q[2] + s, q[1] + s); p.lineTo(q[2] + s, q[3] + s); p.lineTo(q[0] + s, q[3] + s); p.lineTo(q[0], q[3]); p.closePath(); } else p.rect(q[0], q[1], q[2] - q[0], q[3] - q[1]); } return p; }; f.sch = pf([...f.alt, ...f.hell, ...f.hoch, ...f.klein], 1); for (const a of ['alt', 'hell', 'hoch', 'klein', 'gruen', 'platz']) f[a] = pf(f[a]); for (const e of [0, 1]) { const L = f.baum.filter(b => b[3] === e); let p = null, s = null; if (L.length) { p = new Path2D(); s = new Path2D(); for (const [x, z, r] of L) { p.moveTo(x + r, z); p.arc(x, z, r, 0, TAU); s.moveTo(x + r + 1.2, z + 1.2); s.arc(x + 1.2, z + 1.2, r, 0, TAU); } } f['b' + e] = p; f['s' + e] = s; } }
  const E = [...M.edges, { hw: 3, pts: zufahrt }, { hw: 3, pts: kraterweg }, { hw: 2.5, pts: bergstrasse }, ...DORADAWEGE], L = [new Path2D(), new Path2D()]; V.hw = []; const N = new Map(); for (const e of E) { const g = e.hw; if (!N.has(g)) N.set(g, new Path2D()); const p = N.get(g); e.pts.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](q[0], q[2])); } V.str = [...N].sort((a, b) => a[0] - b[0]);
  const n = new Map(); for (const e of M.edges) { if (!e.name) continue; let l = n.get(e.name); if (!l) n.set(e.name, l = []); l.push(e); } V.namen = []; for (const [t, L] of n) { const eb = L[0].city ? L.filter((_, i) => i % 3 === 1 || L.length < 3) : L; for (const e of eb) { const P = e.pts; let best = 0, bi = 0; if (P.length === 2) bi = 0; else { const m = Math.floor(P.length / 2); bi = m - 1; } const a = P[bi], b = P[bi + 1]; best = Math.hypot(b[0] - a[0], b[2] - a[2]); let w = Math.atan2(b[2] - a[2], b[0] - a[0]); if (w > Math.PI / 2 + .01) w -= Math.PI; else if (w < -Math.PI / 2 + .01) w += Math.PI; const l = P.reduce((s, q, i) => i ? s + Math.hypot(q[0] - P[i - 1][0], q[2] - P[i - 1][2]) : 0, 0); V.namen.push({ t, x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, w, l, seg: best }); } }
  return V;
}
export const strassennamen = () => (V ||= sammeln()).namen;
/** zeichnet alles Gebaute; x steht schon in Weltkoordinaten, k = Bildpunkte je Meter, Rahmen in Metern */
export function gebaut(x, k, x0, z0, x1, z1, fein = 1) {
  V ||= sammeln(); const F = []; for (const f of V.feld.values()) if (f.x < x1 + 40 && f.x + 160 > x0 - 40 && f.z < z1 + 40 && f.z + 160 > z0 - 40) F.push(f); const fl = (a, c) => { x.fillStyle = c; for (const f of F) if (f[a]) x.fill(f[a]); };
  x.fillStyle = '#ddd5c4'; const eck = (a, b, w, h) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, 9); else x.rect(a, b, w, h); x.fill(); }; eck(-385, 46, 759, 424); eck(-1364, 46, 388, 308); x.fillStyle = '#ecdcae'; x.fillRect(66, 426, 308, 44);
  { const h = MARINE; x.fillStyle = '#b9b6ad'; x.fillRect(h.x0, h.z0, h.x1 - h.x0, h.z1 - h.z0); for (const [a, b, c, d] of [...h.piers, h.mole, [h.mole[2], h.z0, h.x0, h.z0 + 9]]) x.fillRect(a, b, c - a, d - b); }
  for (const s of [M.PISTE2, M.PISTE3]) { const V = s.vor; x.fillStyle = '#c9c4b6'; x.fillRect(Math.min(s.x, V[0]), V[1], Math.max(V[2], s.x) - Math.min(s.x, V[0]), V[3] - V[1]); x.fillStyle = '#5b626b'; x.fillRect(s.x - s.hw, s.z0, s.hw * 2, s.z1 - s.z0); x.strokeStyle = '#f7f4ea'; x.lineWidth = Math.max(1, 1.2 * k) / k; x.setLineDash([14, 10]); x.beginPath(); x.moveTo(s.x, s.z0 + 10); x.lineTo(s.x, s.z1 - 10); x.stroke(); x.setLineDash([]); }
  { const s = M.STRIP; x.fillStyle = '#c9c4b6'; x.fillRect(s.x0 - 14, s.z - 48, s.x1 - s.x0 + 28, 74); x.fillStyle = '#5b626b'; x.fillRect(s.x0, s.z - s.hw, s.x1 - s.x0, s.hw * 2); x.strokeStyle = '#f7f4ea'; x.lineWidth = Math.max(1, 1.2 * k) / k; x.setLineDash([14, 10]); x.beginPath(); x.moveTo(s.x0 + 14, s.z); x.lineTo(s.x1 - 14, s.z); x.stroke(); x.setLineDash([]); }
  { const v = VILLA; x.fillStyle = '#a9c488'; x.beginPath(); x.rect(v.x0, v.z0, v.x1 - v.x0, v.z1 - v.z0); x.fill(); }
  fl('gruen', '#a5c882'); if (fein) fl('platz', '#e9dfc9'); x.fillStyle = '#a98a62'; for (const d of M.decks) x.fillRect(d.x0, d.z0, d.x1 - d.x0, d.z1 - d.z0); if (fein && k > .8) { fl('s0', '#2b3a2230'); fl('s1', '#2b3a4a30'); fl('b0', '#7fa365'); fl('b1', '#6f9a86'); }
  x.lineCap = x.lineJoin = 'round'; for (const [hw, p] of V.str) { x.lineWidth = Math.max(3.2 / k, hw * 1.85 + 2.2 / k); x.strokeStyle = '#8b8069'; x.stroke(p); } for (const [hw, p] of V.str) { x.lineWidth = Math.max(1.7 / k, hw * 1.85); x.strokeStyle = hw === 4.4 ? '#ffe6a6' : '#fffdf6'; x.stroke(p); }
  fl('sch', '#4a3f3040'); fl('klein', '#d2c3a8'); fl('hell', '#f3ead9'); fl('alt', '#dd9b78'); fl('hoch', '#b9c8d6'); if (k > 1.3) { x.lineWidth = 1 / k; for (const [a, c] of [['klein', '#a8957588'], ['hell', '#bcae9688'], ['alt', '#a9654688'], ['hoch', '#8194a888']]) { x.strokeStyle = c; for (const f of F) if (f[a]) x.stroke(f[a]); } }
}
/** Ausschnitt fuer die kleine Karte: ein Bild um die Figur herum, nur neu gezeichnet, wenn man sich weit genug bewegt */
/** Kartenbild fuer die kleine Karte aus Kacheln von 70 m. Je Aufruf entsteht hoechstens eine: alles auf einmal kostete alle 64 m ein ruckelndes Bild */
export class Kachel {
  constructor() { this.m = 70; this.n = 128; this.r = 2; this.k = this.n / this.m; this.da = new Map(); this.alt = []; this.nr = 0; }
  bau(map, i, j) {
    const n = this.n, r = this.r, k = this.k, m = this.m, c = this.alt.pop() || document.createElement('canvas'), x0 = i * m - r / k, z0 = j * m - r / k, g = (n + 2 * r) / k; if (c.width !== n + 2 * r) c.width = c.height = n + 2 * r; const x = c.getContext('2d'), Q = M.MAP, f = map.width / Q.w, h = map.height / Q.h; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1f5470'; x.fillRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); x.imageSmoothingQuality = 'high';
    const a = Math.max(0, Math.floor((x0 - Q.x) * f) - 2), b = Math.min(map.width, Math.ceil((x0 + g - Q.x) * f) + 2), o = Math.max(0, Math.floor((z0 - Q.z) * h) - 2), u = Math.min(map.height, Math.ceil((z0 + g - Q.z) * h) + 2); if (b > a && u > o) x.drawImage(map, a, o, b - a, u - o, Q.x + a / f, Q.z + o / h, (b - a) / f, (u - o) / h); gebaut(x, k, x0 - 6, z0 - 6, x0 + g + 6, z0 + g + 6); const t = { c, i, j, t: 0 }; this.da.set(i * 1e4 + j, t); return t;
  }
  /** in Weltkoordinaten um X, Z malen, R: sichtbarer Umkreis */
  male(x, map, X, Z, R) {
    const m = this.m, s = 1 / this.k, q = this.r * s, g = m + 2 * q, V = R + 40, D = this.da, nr = ++this.nr, alles = !D.has(Math.floor(X / m) * 1e4 + Math.floor(Z / m)); let f = null, fd = 1e9;
    for (let i = Math.floor((X - V) / m); i <= Math.floor((X + V) / m); i++) for (let j = Math.floor((Z - V) / m); j <= Math.floor((Z + V) / m); j++) { const d = Math.hypot((i + .5) * m - X, (j + .5) * m - Z); if (d > V + m * .71) continue; let t = D.get(i * 1e4 + j); if (!t) { if (alles && d < R + m * .71) t = this.bau(map, i, j); else { if (d < fd) { fd = d; f = [i, j]; } continue; } } t.t = nr; if (d < R + m * .71) x.drawImage(t.c, i * m - q, j * m - q, g, g); }
    if (f && !alles) this.bau(map, f[0], f[1]).t = nr; if (D.size > 110) for (const [k, t] of D) if (t.t < nr - 60) { D.delete(k); this.alt.push(t.c); if (D.size < 80) break; }
  }
}
