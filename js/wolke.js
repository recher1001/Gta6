// Online-Konten: Anmeldung und Spielstand liegen bei Firebase, damit ein Konto auf jedem Geraet gilt und jeder Name nur einmal vergeben wird.
// Der Schluessel ist kein Geheimnis, er nennt nur das Projekt. Wer was lesen darf, regeln die Firestore-Regeln (tools/firestore.rules). Ohne Eintrag bleibt alles wie bisher im Browser.
const CFG = window.WOLKE || { key: 'AIzaSyASaQbPHL2nUq0BY0zdj-c7FKtcd7_AFLY', projekt: 'salzwind' };
const META = 'salzwind_wolke:', SICHER = 'salzwind_sicher:', SLOT = ['salzwind1', 'salzwind1o'], ICH = Math.random().toString(36).slice(2, 12), TAKT = 30000;
const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll oder gesperrt */ } };
const fehler = (code, m) => Object.assign(new Error(m || code), { code });
/** aus dem Namen wird eine feste Adresse, an die nie Post geht (example ist dafuer reserviert) */
const mail = i => [...i].map(c => /[a-z0-9]/.test(c) ? c : `-${c.codePointAt(0).toString(16)}-`).join('') + '@konto.salzwind.example';
async function ruf(url, o = {}, ms = 8000) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), ms); let r, j; try { r = await fetch(url, { ...o, signal: a.signal }); j = await r.json().catch(() => ({})); } catch { throw fehler('NETZ'); } finally { clearTimeout(t); }
  if (!r.ok) { const e = (Array.isArray(j) ? j[0] : j)?.error || {}; throw Object.assign(fehler(r.status >= 500 ? 'NETZ' : String(e.status === 'FAILED_PRECONDITION' || r.status === 409 ? 'VERALTET' : e.message || e.status || r.status).split(' ')[0], e.message), { http: r.status }); } return j;
}
const post = b => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const stand = i => { const v = SLOT.map(k => localStorage.getItem(`${k}:${i}`)), w = Math.max(0, ...v.map(x => { try { return +JSON.parse(x)?.wann || 0; } catch { return 0; } })); return { s: v[0] || '', o: v[1] || '', w }; };
/** die letzten drei verdraengten Staende eines Kontos */
const sichern = (i, L) => { if (!L.w) return; const A = lies(SICHER + i); schreib(SICHER + i, [L, ...(Array.isArray(A) ? A : []).filter(x => x.w !== L.w)].slice(0, 3)); };
/** Hochgeladene Staende, deren Antwort nie ankam (Netz weg, Seite zu): liegt so einer im Netz, ist es unser eigener und nicht der eines anderen Geraets */
const offen = i => { const p = lies(META + i)?.offen; return Array.isArray(p) ? p : []; }, eigen = (i, R) => !!R && offen(i).some(p => p[0] === R.g && p[1] === R.w);
let T = null, ut = null, weg = 0, uhr = 0, laeuft = null, nochmal = false, letzte = 0;
export const wolke = {
  get an() { return !!(CFG.key && CFG.projekt); }, get da() { return !!T; }, /** Ausweis fuer die Realtime Database (js/funk.js) */ async pass() { const tok = await this.tok(); return { uid: T.uid, tok }; }, bereit: Promise.resolve(), /** wird gerufen, wenn das Konto auf einem anderen Geraet weiterspielt */ woanders: null,
  kennt: i => !!lies(META + i)?.ref, kannte: n => !!lies(META + n.toLowerCase()),
  nimm(i, j) { T = { i, uid: j.localId || j.user_id, tok: j.idToken || j.id_token, ref: j.refreshToken || j.refresh_token, bis: Date.now() + (+(j.expiresIn || j.expires_in) || 3600) * 1000 }; schreib(META + i, { ...(lies(META + i) || {}), uid: T.uid, ref: T.ref }); },
  async rein(i, pw, neu) { const j = await ruf(`https://identitytoolkit.googleapis.com/v1/accounts:${neu ? 'signUp' : 'signInWithPassword'}?key=${CFG.key}`, post({ email: mail(i), password: pw.normalize('NFC'), returnSecureToken: true })); ut = null; weg = 0; this.nimm(i, j); },
  async tok() { if (!T) throw fehler('NICHT'); if (T.bis - Date.now() > 90000) return T.tok; const i = T.i; try { this.nimm(i, await ruf(`https://securetoken.googleapis.com/v1/token?key=${CFG.key}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(T.ref)}` })); } catch (e) { if (e.code !== 'NETZ') { localStorage.removeItem(META + i); T = null; } throw e; } return T.tok; },
  url: () => `https://firestore.googleapis.com/v1/projects/${CFG.projekt}/databases/(default)/documents/staende/${T.uid}`,
  async hole() { const t = await this.tok(); let j; try { j = await ruf(this.url(), { headers: { Authorization: 'Bearer ' + t } }); } catch (e) { if (e.http === 404) { ut = 0; return null; } throw e; } ut = j.updateTime; const f = j.fields || {}; return { s: f.s?.stringValue || '', o: f.o?.stringValue || '', w: +(f.w?.integerValue || 0), g: f.g?.stringValue || '' }; },
  /** Stand hochladen; nur wenn seit dem letzten Abgleich niemand anders geschrieben hat */
  async lege(name, eilig) {
    const i = T.i, L = stand(i), t = await this.tok(), q = ut ? `currentDocument.updateTime=${encodeURIComponent(ut)}` : 'currentDocument.exists=false', b = JSON.stringify({ fields: { n: { stringValue: name || i }, s: { stringValue: L.s }, o: { stringValue: L.o }, w: { integerValue: String(L.w) }, g: { stringValue: ICH } } });
    schreib(META + i, { ...lies(META + i), offen: [...offen(i), [ICH, L.w]].slice(-6) }); const j = await ruf(`${this.url()}?${q}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: b, keepalive: !!eilig && b.length < 60000 }); ut = j.updateTime; weg = L.w; schreib(META + i, { ...lies(META + i), w: L.w, offen: [] });
  },
  setz(i, d) { SLOT.forEach((k, n) => { const v = n ? d.o : d.s; try { v ? localStorage.setItem(`${k}:${i}`, v) : localStorage.removeItem(`${k}:${i}`); } catch { /* voll */ } }); weg = d.w; schreib(META + i, { ...lies(META + i), w: d.w, offen: [] }); },
  /** gleicht Geraet und Netz ab. Liefert true, wenn der Stand auf diesem Geraet ersetzt wurde. Haben beide Seiten Neues, gilt der aus dem Netz; der andere bleibt als Sicherung auf dem Geraet */
  async abgleich(name) {
    const i = T.i, R = await this.hole(), L = stand(i), alt = eigen(i, R) ? R.w : lies(META + i)?.w; if (!R) { await this.lege(name); return false; }
    if (R.s === L.s && R.o === L.o) { weg = R.w; schreib(META + i, { ...lies(META + i), w: R.w }); return false; }
    if (!L.w || L.w === alt) { this.setz(i, R); return true; } if (R.w === alt || !R.w) { await this.lege(name); return false; }
    sichern(i, L); this.setz(i, R); return true;
  },
  /** beim Oeffnen der Seite mit gemerktem Konto; faellt das Netz aus, geht es mit dem Stand auf dem Geraet weiter */
  start(i, name, neu) { const m = lies(META + i); if (!this.an || !m?.ref) return; T = { i, uid: m.uid, tok: '', ref: m.ref, bis: 0 }; ut = null; this.bereit = this.abgleich(name).then(w => { if (w) neu?.(); }, () => { }); },
  /** direkt vor dem Losspielen: neuesten Stand holen und das Konto fuer dieses Geraet beanspruchen. true: Stand wurde ersetzt */
  async los(name) { await this.bereit; if (!T) return false; try { const w = await this.abgleich(name); await this.lege(name); return w; } catch { return false; } },
  /** nach jedem Speichern: hoechstens alle 30 Sekunden hochladen, beim Verlassen sofort */
  merke(name, sofort) {
    if (!T) return; const los = () => { clearTimeout(uhr); uhr = 0; if (laeuft) { nochmal = true; return laeuft; } if (!T || ut === null && sofort !== 2 && !navigator.onLine) return; letzte = Date.now(); return laeuft = this.schick(name, sofort).finally(() => { laeuft = null; if (nochmal) { nochmal = false; this.merke(name); } }); };
    if (sofort) return los(); if (!uhr) uhr = setTimeout(los, Math.max(1500, TAKT - (Date.now() - letzte)));
  },
  async schick(name, sofort) {
    const i = T?.i; try { if (ut === null) { const R = await this.hole(), alt = lies(META + i)?.w; if (R && R.w !== alt && !eigen(i, R)) throw fehler('VERALTET'); } if (stand(i).w === weg && sofort !== 2) return; await this.lege(name, sofort); }
    catch (e) { if (e.code !== 'VERALTET' || T?.i !== i) return; try { const R = await this.hole(); if (R && R.g !== ICH) { T = null; sichern(i, stand(i)); this.woanders?.(); schreib(META + i, { ...lies(META + i), w: stand(i).w }); } else await this.lege(name); } catch { /* naechstes Mal */ } }
  },
  /** beim Abgleich verdraengte Staende, die noch auf diesem Geraet liegen (hoechstens drei, neueste zuerst) */
  frueher(i) { const A = lies(SICHER + i), j = stand(i), kurz = x => { try { const o = JSON.parse(x); return o && { geld: Math.max(0, Math.round(+o.cash || 0)), miss: Array.isArray(o.done) ? o.done.length : 0 }; } catch { return null; } }; return (Array.isArray(A) ? A : []).filter(x => x && x.w && (x.s || x.o) && !(x.s === j.s && x.o === j.o)).map(x => ({ w: x.w, s: kurz(x.s), o: kurz(x.o) })).filter(x => x.s || x.o); },
  /** so einen Stand wieder zum aktuellen machen. Der bisherige kommt dafuer in die Sicherung, es geht also nichts verloren */
  zurueck(i, w) {
    const e = (lies(SICHER + i) || []).find(x => x.w === w); if (!e) return false; const L = stand(i), v = [e.s, e.o].map(x => { try { return x ? JSON.stringify({ ...JSON.parse(x), wann: Date.now() }) : ''; } catch { return ''; } }); if (!v[0] && !v[1]) return false;
    sichern(i, L); if (L.w && !(lies(SICHER + i) || []).some(x => x.w === L.w)) return false; /* Speicher voll: lieber nichts anfassen */ for (let n = 0; n < 2; n++) if (v[n]) try { localStorage.setItem(`${SLOT[n]}:${i}`, v[n]); } catch { return false; } schreib(SICHER + i, lies(SICHER + i).filter(x => x.w !== w)); return true;
  },
  ab() { clearTimeout(uhr); uhr = 0; const i = T?.i; T = null; ut = null; if (i) { const m = lies(META + i); if (m) schreib(META + i, { ...m, ref: null }); } }
};
