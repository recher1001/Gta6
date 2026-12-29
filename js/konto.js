// Konten: Benutzername und Passwort, je Konto ein eigener Spielstand. Mit Firebase (wolke.js) gelten sie auf allen Geraeten, sonst nur in diesem Browser; hier liegt das Passwort nur als Pruefwert (PBKDF2).
import { cleanName } from './net.js';
import { wolke } from './wolke.js';
const LISTE = 'salzwind_konten', ICH = 'salzwind_ich', VOR = 'salzwind_vorher', ALT = ['salzwind1', 'salzwind1o'], IT = 210000, enc = new TextEncoder();
const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), id = n => n.toLowerCase();
const pruef = async (pw, salz, it) => b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un(salz), iterations: it }, await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), 256));
const alle = () => { const a = lies(LISTE); return a && typeof a === 'object' ? a : {}; };
const grund = e => e.code === 'NETZ' ? 'Keine Verbindung ins Internet. Prüf das WLAN und versuch es noch einmal.' : e.code === 'TOO_MANY_ATTEMPTS_TRY_LATER' ? 'Zu viele Versuche. Warte ein paar Minuten.' : e.code === 'WEAK_PASSWORD' ? 'Das Passwort ist zu einfach. Nimm mindestens 6 Zeichen.' : 'Das hat nicht geklappt. Versuch es gleich noch einmal.';
let ich = null; { const i = lies(ICH), k = typeof i === 'string' && Object.hasOwn(alle(), i) ? alle()[i] : null; if (k) ich = { id: i, name: k.n }; }
export const konto = {
  get name() { return ich?.name || null; }, get gibt() { return Object.keys(alle()).length > 0; }, get zuletzt() { return Object.values(alle()).sort((a, b) => (b.z || 0) - (a.z || 0))[0]?.n || ''; },
  /** Speicherplatz: ohne Konto wie frueher, mit Konto getrennt */
  platz: k => ich ? `${k}:${ich.id}` : k,
  /** alle Konten dieses Browsers mit ihrem Stand, das zuletzt benutzte zuerst */
  get liste() { return Object.entries(alle()).sort((a, b) => (b[1].z || 0) - (a[1].z || 0)).map(([i, k]) => { const s = lies(`${ALT[0]}:${i}`), o = lies(`${ALT[1]}:${i}`), l = Math.max(s?.wann || 0, o?.wann || 0); return { name: k.n, miss: Array.isArray(s?.done) ? s.done.length : 0, geld: Math.max(0, Math.round((+s?.cash || 0) + (+o?.cash || 0))), wann: l || k.z || 0 }; }); },
  /** das zuletzt abgemeldete Konto: sein Fortschritt darf in ein neues mitgenommen werden */
  get vorher() { const i = lies(VOR), A = alle(); return typeof i === 'string' && Object.hasOwn(A, i) && ALT.some(k => lies(`${k}:${i}`)) ? { id: i, name: A[i].n } : null; },
  get id() { return ich?.id || null; },
  /** Konto im Browser eintragen; das Passwort nur als Pruefwert, damit es auch ohne Netz weitergeht */
  async merk(i, n, pw) { const A = alle(), s = b64(crypto.getRandomValues(new Uint8Array(16))); A[i] = { n, s, h: await pruef(pw, s, IT), it: IT, z: Date.now() }; return schreib(LISTE, A); },
  /** ein gleichnamiger alter Spielstand, dessen Passwort nicht passt, bleibt als "Name alt" erhalten */
  weg(i) { const A = alle(); if (!Object.hasOwn(A, i)) return; let n, j, z = 0; do { n = `${A[i].n.slice(0, z ? 8 : 10).trim()} alt${++z > 1 ? z : ''}`; j = id(n); } while (Object.hasOwn(A, j)); for (const k of ALT) { const v = localStorage.getItem(`${k}:${i}`); if (v) { localStorage.setItem(`${k}:${j}`, v); localStorage.removeItem(`${k}:${i}`); } } A[j] = { ...A[i], n }; delete A[i]; schreib(LISTE, A); },
  async passt(i, pw) { const k = Object.hasOwn(alle(), i) ? alle()[i] : null; return !!k && await pruef(pw, k.s, k.it) === k.h; },
  /** liefert null, wenn alles geklappt hat, sonst den Grund. mit: Fortschritt des vorigen Kontos uebernehmen */
  async neu(name, pw, mit = false) {
    const n = cleanName(name), i = id(n), da = Object.hasOwn(alle(), i); if (n.length < 3) return 'Der Name braucht mindestens 3 Zeichen.'; if (pw.length < 6) return 'Das Passwort braucht mindestens 6 Zeichen.';
    if (wolke.an) { try { await wolke.rein(i, pw, true); } catch (e) { return e.code === 'EMAIL_EXISTS' ? 'Diesen Namen gibt es schon. Gehört er dir, dann tippe auf „Ich habe schon ein Konto“.' : grund(e); } if (da && !await this.passt(i, pw)) this.weg(i); }
    else if (da) return 'Diesen Namen gibt es hier schon. Melde dich damit an.';
    const erst = !Object.keys(alle()).length, eigen = ALT.some(k => lies(`${k}:${i}`)), v0 = this.vorher; if (!await this.merk(i, n, pw)) return 'Dein Browser speichert gerade nichts. Schalte das private Surfen aus.';
    if (eigen) { /* der bisherige Stand dieses Namens geht mit ins Online-Konto */ } else if (erst) for (const k of ALT) { const v = lies(k); if (v) schreib(`${k}:${i}`, v); } // der bisherige Spielstand geht an das erste Konto
    else if (mit && v0) for (const k of ALT) { const v = lies(`${k}:${v0.id}`); if (v) schreib(`${k}:${i}`, v); }
    if (wolke.da) await wolke.abgleich(n).catch(() => { }); this.rein(i, n); return null;
  },
  async an(name, pw) {
    const n = cleanName(name), i = id(n), k = Object.hasOwn(alle(), i) ? alle()[i] : null, hier = await this.passt(i, pw);
    if (wolke.an) {
      try { await wolke.rein(i, pw); } catch (e) {
        if (e.code === 'NETZ') { if (hier) { this.rein(i, k.n); return null; } return grund(e); } if (!/INVALID|NOT_FOUND/.test(e.code)) return grund(e);
        if (!hier) return 'Name oder Passwort stimmt nicht. Hast du dein Online-Konto noch nicht angelegt, tippe auf „Neues Konto anlegen“.';
        try { await wolke.rein(i, pw, true); } catch (x) { return x.code === 'EMAIL_EXISTS' ? 'Diesen Namen gibt es online schon mit einem anderen Passwort. Nimm das Passwort, mit dem du ihn zuerst online angelegt hast.' : grund(x); }
      }
      if (k && !hier) this.weg(i); if (!hier && !await this.merk(i, n, pw)) return 'Dein Browser speichert gerade nichts. Schalte das private Surfen aus.'; try { await wolke.abgleich(n); } catch { return 'Angemeldet, aber dein Spielstand ließ sich gerade nicht holen. Versuch es gleich noch einmal.'; } this.rein(i, k && hier ? k.n : n); return null;
    }
    if (!k) return 'In diesem Browser gibt es noch kein Konto mit diesem Namen. Hast du es auf einem anderen Gerät, in einem anderen Browser oder in der App vom Home-Bildschirm angelegt? Dann melde dich dort an, oder hol den Stand mit dem Spielstand-Code hierher.'; if (!hier) return 'Das Konto ist da, aber das Passwort stimmt nicht.';
    const A = alle(); A[i].z = Date.now(); schreib(LISTE, A); this.rein(i, k.n); return null;
  },
  /** Passwort aendern: null, wenn es geklappt hat, sonst der Grund */
  async wechsel(alt, neu) {
    if (!ich) return 'Melde dich erst an.'; const { id: i, name: n } = ich; if (neu.length < 6) return 'Das neue Passwort braucht mindestens 6 Zeichen.'; if (neu === alt) return 'Das ist dein bisheriges Passwort. Nimm ein anderes.';
    if (wolke.an) { try { await wolke.wechsel(i, alt, neu); } catch (e) { return /INVALID|NOT_FOUND/.test(e.code) ? 'Das alte Passwort stimmt nicht.' : grund(e); } } else if (!await this.passt(i, alt)) return 'Das alte Passwort stimmt nicht.';
    await this.merk(i, n, neu); return null;
  },
  rein(i, n) { ich = { id: i, name: n }; schreib(ICH, i); navigator.storage?.persist?.().catch(() => { }); },
  ab() { wolke.ab(); if (ich) schreib(VOR, ich.id); ich = null; try { localStorage.removeItem(ICH); } catch { /* egal */ } }
};
