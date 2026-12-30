// Salto des Komet-Flugzeugs: Wer lange steil hochzieht, fliegt ueber den Kopf nach hinten, bleibt kurz verkehrt herum und rollt dann von allein wieder richtig herum (Immelmann).
import { clamp, wrap } from './util.js';
const PI = Math.PI, HALTEN = .55 /* so lange steil ziehen, bis es ein Salto wird */, KOPF = 1.3 /* so lange kopfueber */, ROLLE = 1.15, weich = k => k * k * (3 - 2 * k);
/** nach der normalen Fluglage aufrufen (plane.js); setzt dann Neigung, Richtung und Rolle. Gibt true zurueck, solange der Salto laeuft */
export function salto(c, dt, el, boden, W) {
  let s = c.sal; if (s && W.time - s.T > .4) s = c.sal = null;
  if (!s) {
    const zieht = c.km && c === W.player.car && c.hp > 0 && el > .8 && c.fp < -.78 && c.fv > 48 && c.y - boden > 25 && !c.bahn && !W.roehre?.f; c.hoch = zieht ? (c.hoch || 0) + dt : 0; if (c.hoch < HALTEN) return false;
    c.hoch = 0; s = c.sal = { p: -c.fp, w: 1, r: c.roll, k: 0, t: 0, st: 0, T: W.time }; W.audio.whoosh();
  }
  s.T = W.time; c.fv = Math.max(c.fv, 46);
  if (s.st === 0) { /* hinauf und ueber den Kopf; wer vor der Senkrechten loslaesst, fliegt normal weiter */
    if (el < .25 && s.p < 1.35) { c.sal = null; c.fp = -s.p; return false; }
    s.w += (clamp(170 / c.fv, 1.15, 2) - s.w) * Math.min(1, 3 * dt); s.p += s.w * dt; s.r *= Math.exp(-4 * dt); c.yr *= Math.exp(-6 * dt);
    if (!s.k && s.p > PI / 2) { s.k = 1; c.yaw = wrap(c.yaw + PI); c.yr = 0; if (c === W.player.car) W.cam3.wende(); }
    if (s.p >= PI - .02) { s.p = PI; s.st = 1; s.t = 0; s.seite = c.steer > .25 ? -1 : 1; }
    c.fp = s.k ? s.p - PI : -s.p; c.roll = (s.k ? PI : 0) + s.r;
  } else if (s.st === 1) { c.fp = 0; c.roll = PI - c.yr * .5; if ((s.t += dt) > KOPF || c.y - boden < 30 || el < -.5) { s.st = 2; s.t = 0; } }
  else { s.t += dt; const k = weich(clamp(s.t / ROLLE)); c.fp = 0; c.roll = PI + s.seite * PI * k - c.yr * 1.5 * k; if (s.t >= ROLLE) { c.sal = null; c.roll = wrap(c.roll); W.hud.style?.('Salto', 5); } }
  c.pitch = c.lastP = c.fp; c.vy = -Math.sin(c.fp) * c.fv; return true;
}
