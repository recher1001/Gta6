// Zweiter Weg fuer den Mehrspieler: Wer sich nicht direkt erreicht (gleiches WLAN, strenger Router, gesperrtes lokales Netz), hoert sich ueber die Firebase Realtime Database.
// Jeder meldet sich unter welt/<Schluessel> (Platz, wen er direkt hoert). Nur wenn ihn jemand nicht direkt hoert, schickt er seinen Zustand nach zug/<Schluessel>.
// Beim Trennen loescht der Server beides von selbst. Regeln: tools/database.rules.json. Es wird das Leitungsprotokoll der Datenbank gesprochen, ohne fremde Bibliothek.
const HOSTS = window.FUNK || ['wss://salzwind-default-rtdb.europe-west1.firebasedatabase.app', 'wss://salzwind-default-rtdb.firebaseio.com', 'wss://salzwind-default-rtdb.asia-southeast1.firebasedatabase.app'], NS = 'salzwind-default-rtdb', SID = Math.random().toString(36).slice(2, 10), jetzt = () => performance.now();
/** tok: liefert { uid, tok }; lage: liefert [Platz oder -1, Bits]; hoert(i, key): kommt der schon direkt an? zug(i, key, text): Zustand eines anderen */
export function funk({ tok, lage, hoert, zug, weg, an }) {
  let ws = null, host = 0, nr = 0, wart = new Map(), key = null, takt = 0, teile = null, rest = 0, fehl = 0, zt = 0, letzt = 0, mz = 0, zu = false; const da = new Map(), abo = new Set();
  const F = { an: false, get key() { return key; }, da, state: 'aus' };
  const roh = o => { const s = JSON.stringify(o); if (ws?.readyState !== 1) return; if (s.length < 16000) return ws.send(s); const n = Math.ceil(s.length / 16000); ws.send(String(n)); for (let i = 0; i < n; i++) ws.send(s.slice(i * 16000, (i + 1) * 16000)); };
  const ruf = (a, b) => new Promise((ok, no) => { const r = ++nr; wart.set(r, [ok, no]); roh({ t: 'd', d: { r, a, b } }); }), setz = (p, d) => ruf('p', { p, d }), still = () => { };
  const melde = () => { const [i, b] = lage(); letzt = jetzt(); setz('/welt/' + key, { i, b, n: ++mz }).catch(still); };
  const hin = (k, v) => { if (k === key) return; if (!v || typeof v !== 'object') { const i = da.get(k)?.i ?? -1; da.delete(k); if (abo.delete(k)) ruf('n', { p: '/zug/' + k }).catch(still); return weg(i, k); } const o = da.get(k); if (!o && da.size > 40) return; da.set(k, { i: Number.isInteger(v.i) && v.i >= 0 && v.i < 30 ? v.i : -1, b: v.b | 0, t: jetzt(), seit: o?.seit ?? jetzt(), zt: o?.zt }); };
  const daten = (p, d, m) => { const a = p.split('/').filter(Boolean); if (a[0] === 'welt') { if (a.length === 1) { if (!m) for (const k of [...da.keys()]) if (!d?.[k]) hin(k, null); for (const k in d || {}) hin(k, d[k]); } else if (a.length === 2) hin(a[1], m ? { ...(da.get(a[1]) || {}), ...d } : d); } else if (a[0] === 'zug' && a[1] && typeof d === 'string' && d.length < 9000) { const o = da.get(a[1]); if (o) { o.zt = jetzt(); if (!hoert(o.i, a[1])) zug(o.i, a[1], d); } } };
  const pflege = () => {
    if (!F.an) return; const t = jetzt(); if (t - letzt > 5000) melde(); for (const [k, o] of [...da]) if (t - o.t > 20000) { hin(k, null); continue; } else { const brauch = !hoert(o.i, k) && t - o.seit > 2500; if (brauch && !abo.has(k)) { abo.add(k); ruf('q', { p: '/zug/' + k, h: '' }).catch(() => abo.delete(k)); } else if (!brauch && abo.has(k) && hoert(o.i, k)) { abo.delete(k); ruf('n', { p: '/zug/' + k }).catch(still); } }
  };
  /** hoert mich jemand nicht direkt? */
  F.gesucht = () => { if (!F.an) return false; const [i] = lage(), t = jetzt(); for (const [k, o] of da) if (t - o.seit > 1500 && (i < 0 || !(o.b >> i & 1)) || abo.has(k)) return true; return false; };
  F.sende = (s, eilig) => { const t = jetzt(); if (!F.an || ws.bufferedAmount > 40000 || !eilig && t - zt < 165 || !F.gesucht()) return; zt = t; setz('/zug/' + key, s).catch(still); };
  F.neu = () => { if (F.an) melde(); else if (!ws) los(); };
  const aus = () => { const w = F.an; F.an = false; clearInterval(takt); ws = null; wart.forEach(q => q[1](new Error('getrennt'))); wart = new Map(); abo.clear(); for (const [k, o] of [...da]) { da.delete(k); weg(o.i, k); } if (w) an(false); };
  const spaeter = ms => { clearTimeout(F.uhr); F.uhr = setTimeout(los, ms); };
  async function los() {
    if (ws || zu) return; clearTimeout(F.uhr); let T; try { T = await tok(); } catch { T = null; } if (!T?.tok) { F.state = 'konto'; return spaeter(15000); } if (ws) return; F.state = 'sucht'; key = T.uid + '~' + SID; let gut = false; const s = ws = new WebSocket(`${HOSTS[host]}/.ws?v=5&ns=${NS}`), ab = setTimeout(() => s.close(), 9000);
    s.onmessage = async e => {
      if (s !== ws || typeof e.data !== 'string') return; let x = e.data; if (rest) { teile.push(x); if (--rest) return; x = teile.join(''); teile = null; } else if (/^\d{1,4}$/.test(x)) { rest = +x; teile = []; return; } let m; try { m = JSON.parse(x); } catch { return; }
      if (m.t === 'c') { if (m.d?.t === 'r') { HOSTS[host] = 'wss://' + String(m.d.d).replace(/[^\w.:-]/g, ''); s.close(); return; } if (m.d?.t !== 'h' || gut) { if (m.d?.t === 's') { gut = false; } return; } gut = true; clearTimeout(ab);
        try { await ruf('auth', { cred: T.tok }); await ruf('q', { p: '/welt', h: '' }); await ruf('o', { p: '/welt/' + key, d: null }); await ruf('o', { p: '/zug/' + key, d: null }); if (s !== ws) return; fehl = 0; F.an = true; F.state = 'an'; melde(); an(true); clearInterval(takt); takt = setInterval(pflege, 700); clearInterval(F.lebt); F.lebt = setInterval(() => ws?.readyState === 1 && ws.send('0'), 40000); }
        catch (e) { F.state = 'zu'; F.grund = String(e?.message || e); s.close(); } return; }
      const d = m.d; if (!d) return; if (d.r !== undefined) { const w = wart.get(d.r); wart.delete(d.r); if (w) d.b?.s === 'ok' ? w[0](d.b.d) : w[1](new Error(d.b?.s || 'fehler')); return; } if (d.a === 'd' || d.a === 'm') daten(String(d.b?.p || ''), d.b?.d, d.a === 'm'); else if (d.a === 'ac') s.close(); /* Ausweis abgelaufen: neu anmelden */
    };
    s.onclose = s.onerror = () => { if (s !== ws) return; clearTimeout(ab); rest = 0; aus(); if (!gut) { host = (host + 1) % HOSTS.length; F.state = F.state === 'zu' ? 'zu' : 'fehlt'; } fehl++; spaeter(!gut && host ? 300 : Math.min(60000, 1500 * 2 ** Math.min(6, fehl))); };
  }
  addEventListener('pagehide', () => { zu = true; ws?.close(); }); addEventListener('pageshow', e => { if (e.persisted) { zu = false; if (!ws) los(); } }); los(); return F;
}
