// Konten: Benutzername und Passwort, je Konto ein eigener Spielstand. Alles liegt im Browser dieses Geraets, das Passwort nur als Pruefwert (PBKDF2).
import { cleanName } from './net.js';
const LISTE = 'salzwind_konten', ICH = 'salzwind_ich', VOR = 'salzwind_vorher', ALT = ['salzwind1', 'salzwind1o'], IT = 210000, enc = new TextEncoder();
const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), id = n => n.toLowerCase();
const pruef = async (pw, salz, it) => b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un(salz), iterations: it }, await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), 256));
const alle = () => { const a = lies(LISTE); return a && typeof a === 'object' ? a : {}; };
let ich = null; { const i = lies(ICH), k = typeof i === 'string' && Object.hasOwn(alle(), i) ? alle()[i] : null; if (k) ich = { id: i, name: k.n }; }
export const konto = {
  get name() { return ich?.name || null; }, get gibt() { return Object.keys(alle()).length > 0; }, get zuletzt() { return Object.values(alle()).sort((a, b) => (b.z || 0) - (a.z || 0))[0]?.n || ''; },
  /** Speicherplatz: ohne Konto wie frueher, mit Konto getrennt */
  platz: k => ich ? `${k}:${ich.id}` : k,
  /** alle Konten dieses Browsers mit ihrem Stand, das zuletzt benutzte zuerst */
  get liste() { return Object.entries(alle()).sort((a, b) => (b[1].z || 0) - (a[1].z || 0)).map(([i, k]) => { const s = lies(`${ALT[0]}:${i}`), o = lies(`${ALT[1]}:${i}`), l = Math.max(s?.wann || 0, o?.wann || 0); return { name: k.n, miss: Array.isArray(s?.done) ? s.done.length : 0, geld: Math.max(0, Math.round(+s?.cash || 0)), online: o ? Math.max(0, Math.round(+o.cash || 0)) : null, wann: l || k.z || 0 }; }); },
  /** das zuletzt abgemeldete Konto: sein Fortschritt darf in ein neues mitgenommen werden */
  get vorher() { const i = lies(VOR), A = alle(); return typeof i === 'string' && Object.hasOwn(A, i) && ALT.some(k => lies(`${k}:${i}`)) ? { id: i, name: A[i].n } : null; },
  /** liefert null, wenn alles geklappt hat, sonst den Grund. mit: Fortschritt des vorigen Kontos uebernehmen */
  async neu(name, pw, mit = false) {
    const n = cleanName(name), A = alle(), i = id(n); if (n.length < 3) return 'Der Name braucht mindestens 3 Zeichen.'; if (pw.length < 6) return 'Das Passwort braucht mindestens 6 Zeichen.'; if (Object.hasOwn(A, i)) return 'Diesen Namen gibt es hier schon. Melde dich damit an.';
    const s = b64(crypto.getRandomValues(new Uint8Array(16))), erst = !Object.keys(A).length; A[i] = { n, s, h: await pruef(pw, s, IT), it: IT, z: Date.now() }; if (!schreib(LISTE, A)) return 'Dein Browser speichert gerade nichts. Schalte das private Surfen aus.';
    if (erst) for (const k of ALT) { const v = lies(k); if (v) schreib(`${k}:${i}`, v); } // der bisherige Spielstand geht an das erste Konto
    else if (mit && this.vorher) { const q = this.vorher.id; for (const k of ALT) { const v = lies(`${k}:${q}`); if (v) schreib(`${k}:${i}`, v); } }
    this.rein(i, n); return null;
  },
  async an(name, pw) { const i = id(cleanName(name)), A = alle(), k = Object.hasOwn(A, i) ? A[i] : null; if (!k) return 'In diesem Browser gibt es noch kein Konto mit diesem Namen. Hast du es auf einem anderen Gerät, in einem anderen Browser oder in der App vom Home-Bildschirm angelegt? Dann melde dich dort an, oder hol den Stand mit dem Spielstand-Code hierher.'; if (await pruef(pw, k.s, k.it) !== k.h) return 'Das Konto ist da, aber das Passwort stimmt nicht.'; k.z = Date.now(); schreib(LISTE, A); this.rein(i, k.n); return null; },
  rein(i, n) { ich = { id: i, name: n }; schreib(ICH, i); navigator.storage?.persist?.().catch(() => { }); },
  ab() { if (ich) schreib(VOR, ich.id); ich = null; try { localStorage.removeItem(ICH); } catch { /* egal */ } }
};
