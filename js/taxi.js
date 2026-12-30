// Taxiziele: dieselbe Liste fuer das Handy und die Karte
import { P as L } from './city.js';
let L_ = null;
/** erst beim Aufruf: die Werkstatt steht erst fest, wenn die Stadt gebaut ist */
export const taxiorte = () => L_ ||= [
  ['Bartos’ Werkstatt', L.garage.x + 6, L.garage.z + 4],
  ['Hafen', -190, 450],
  ['Marinehafen', -404, 440],
  ['Safranstrand', 236, 428],
  ['Kraterrand', -20, -196],
  ['Brisa Nova', -1080, 206],
  ['Flugplatz Sombra', -1150, -480],
  ['Bergdorf Hochfirn', -40, -1128],
  ['Jachthafen', -98, 452],
  ['Marina Brisa', -1040, 0],
  ['Isla Fortaleza', 1208, -1118],
  ['Isla Dorada', 1066, 641],
  ['Schloss Neuschwanstein', -262, -1290],
  ['Residenz Firnhorn', 212, -1340],
  ['Oktoberfest', 376, 340],
  ['Restaurant Sternenmeer', -46, 411],
  ['Flughafen München', 892, -1225]
];
export const taxipreis = d => Math.round((20 + d * .3) / 5) * 5;
