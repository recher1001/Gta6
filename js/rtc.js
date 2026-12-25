// Mehrspieler auf der Website: direkte Verbindungen zwischen den Browsern (WebRTC).
// Der oeffentliche PeerJS-Dienst vermittelt nur den Kontakt. Es gibt genau eine Welt mit 30 festen Plaetzen; wer kommt, nimmt irgendeinen freien (zufaellig, damit niemand lange sucht)
// und ruft alle anderen Plaetze an. Abgerissene oder misslungene Verbindungen werden immer wieder versucht; finden zwei gar nicht direkt zueinander,
// reicht ein Dritter, der beide kennt, ihre Nachrichten weiter. Nach aussen sieht das aus wie die room-Schnittstelle von claude.ai.
export const SLOTS = 30;
const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('PeerJS fehlt')); document.head.append(s); });
/** eigene Welt nur zum Testen auf dem eigenen Rechner, im Netz spielen alle zusammen */
export const world = () => !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : (new URLSearchParams(location.search).get('welt') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
export async function rtcRoom() {
  await script('vendor/peerjs.min.js'); const folge = Array.from({ length: SLOTS }, (_, i) => i).sort(() => Math.random() - .5), base = `salzwind-v2-${world() || 'alle'}-`, ids = Array.from({ length: SLOTS }, (_, i) => base + String(i).padStart(2, '0')); const hs = [], cs = [], asked = new Map(), peers = new Map(), conns = new Map(); let me = null, peer = null, mine = null, seq = 0, slot = 0, up = false, tries = 0, timer = 0, born = 0; const da = new Set(), fehl = new Map(), bits = new Map(), via = new Map(), jetzt = () => performance.now(), offen = id => (conns.get(id) || []).find(q => q.open && jetzt() - q.heard < 20000);
  const obj = (p, pr) => ({ peer: p, kind: 'viewer', sameTab: p === me, presence: pr }), tell = left => { const all = [...peers.values()]; hs.forEach(h => h({ peers: all, left })); }, conn = ok => { if (up !== ok) { up = ok; cs.forEach(c => c(ok)); } };
  const gone = (id, c) => { const L = conns.get(id); if (L) { const n = L.filter(q => q !== c); if (n.length) { conns.set(id, n); return; } conns.delete(id); } bits.delete(id); const o = peers.get(id); if (o && !(jetzt() - via.get(id)?.t < 8000)) { peers.delete(id); tell([o]); } };
  const add = c => {
    const id = c.peer; if (!ids.includes(id) || id === me) { c.close(); return; } const L = conns.get(id) || []; if (L.length > 2) { c.close(); return; } L.push(c); conns.set(id, L); c.seq = -1; da.add(id);
    c.on('open', () => { c.heard = jetzt(); fehl.delete(id); if (mine) put(c, pack()); });
    c.on('data', m => { if (typeof m !== 'string' || m.length > 9000) return; let q; try { q = JSON.parse(m); } catch { return; } if (!Array.isArray(q) || typeof q[0] !== 'number') return; if (typeof q[3] === 'number') return fremd(id, q); if (q[0] <= c.seq || !q[1] || typeof q[1] !== 'object') return; c.seq = q[0]; c.heard = jetzt(); via.delete(id); peers.set(id, obj(id, q[1])); tell([]); bits.set(id, q[2] | 0); reiche(id, m, q[2] | 0); /* wer kennt wen: fehlende Verbindungen nachholen */ if (typeof q[2] === 'number') { ids.forEach((k, i) => { if (q[2] >> i & 1 && k !== me && !conns.has(k)) da.add(k); }); nach(); } });
    c.on('close', () => gone(id, c)); c.on('error', () => gone(id, c)); setTimeout(() => { if (!c.open) { c.close(); fehl.set(id, (fehl.get(id) || 0) + 1); gone(id, c); } }, 15000);
  };
  /** alle, von denen bekannt ist, dass es sie gibt, die aber gerade fehlen, noch einmal anrufen; nach jedem Fehlschlag etwas seltener */
  const nach = () => { const t = jetzt(); if (!me || t - born < 3000) return; for (const k of da) if (k !== me && !conns.has(k) && t - (asked.get(k) ?? -9e9) > Math.min(60000, 8000 * 2 ** (fehl.get(k) || 0))) { asked.set(k, t); call(k); } };
  /** Nachricht von a an alle weitergeben, die a nicht selbst hoeren; von mehreren moeglichen Boten macht es der mit dem kleinsten Platz */
  const reiche = (a, m, ba) => { const ich = ids.indexOf(me), ia = ids.indexOf(a); if (!(ba >> ich & 1)) return; for (const [b, bb] of bits) { if (b === a || bb >> ia & 1 || ba >> ids.indexOf(b) & 1) continue; const g = ba & bb; if (!(g >> ich & 1) || g & ((1 << ich) - 1)) continue; const c = offen(b); if (c) put(c, m.slice(0, -1) + ',' + ia + ']'); } };
  /** ueber einen Boten gehoert */
  const fremd = (bote, q) => { const id = ids[q[3]]; if (!id || id === me || id === bote || offen(id) || !q[1] || typeof q[1] !== 'object') return; const v = via.get(id), t = jetzt(); if (v && t - v.t < 3000 && q[0] <= v.n) return; via.set(id, { t, n: q[0] }); da.add(id); peers.set(id, obj(id, q[1])); tell([]); };
  const call = q => { const p = peer; if (p && me && q !== me && !p.destroyed && !p.disconnected && !conns.has(q)) { const c = p.connect(q, { reliable: false, serialization: 'raw' }); if (c) { c.mine = 1; add(c); } } };
  const pack = () => { let b = 0; ids.forEach((q, i) => { if (q === me || offen(q)) b |= 1 << i; }); return JSON.stringify([++seq, mine, b]); };
  const put = (c, s) => { if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send(s); };
  const again = ms => { clearTimeout(timer); timer = setTimeout(open, ms); };
  function open() {
    if (peer) { const p = peer; peer = null; p.destroy(); } for (const id of [...conns.keys()]) { conns.get(id).forEach(c => c.close()); conns.delete(id); } if (peers.size) { const L = [...peers.values()].filter(o => !o.sameTab); peers.clear(); tell(L); } const p = peer = new window.Peer(ids[folge[slot]], { debug: 0, ...(window.PEERCFG || {}) });
    p.on('open', id => { if (p !== peer) return; tries = 0; born = jetzt(); me = id; ids.forEach(q => q !== id && da.add(q)); asked.clear(); fehl.clear(); peers.set(id, obj(id, {})); conn(true); tell([]); ids.forEach((q, i) => { if (q !== id) setTimeout(() => { if (p === peer) call(q); }, 70 * i); asked.set(q, born + 70 * i); }); });
    p.on('connection', c => { if (p === peer) add(c); });
    p.on('disconnected', () => { if (p === peer && !p.destroyed) setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 1500 + Math.random() * 1500); });
    p.on('error', e => {
      if (p !== peer) return; if (e.type === 'peer-unavailable') { const q = ids.find(i => String(e.message).includes(i)); da.delete(q); for (const c of [...(conns.get(q) || [])]) if (c.mine && !c.open) { c.close(); gone(q, c); } return; }
      if (e.type === 'unavailable-id') { if (p.belegt) return; p.belegt = 1; slot++; if (slot >= SLOTS) { slot = 0; conn(false); again(5000); } else again(120); return; } if (e.type === 'webrtc' || (e.type === 'network' && !p.destroyed && me)) return; conn(false); again(Math.min(30000, 2000 * 2 ** tries++));
    });
    p.on('close', () => { if (p === peer) { conn(false); again(3000); } });
  }
  open(); addEventListener('pagehide', () => peer?.destroy()); addEventListener('pageshow', e => { if (e.persisted) { slot = 0; open(); } });
  setInterval(() => { const t = performance.now(); for (const [id, L] of conns) for (const c of [...L]) if (c.open && c.heard && t - c.heard > 20000) { c.close(); gone(id, c); } for (const [id, v] of via) if (t - v.t > 8000) { via.delete(id); const o = peers.get(id); if (o && !offen(id)) { peers.delete(id); tell([o]); } } nach(); }, 4000);
  /* zurueck aus einer anderen App: tote Leitungen sofort weg und alle neu anrufen */
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; const t = jetzt(); fehl.clear(); asked.clear(); if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); setTimeout(() => { for (const [id, L] of conns) for (const c of [...L]) if (c.open && jetzt() - c.heard > 5000) { c.close(); gone(id, c); } nach(); }, t - born > 3000 ? 2500 : 5000); });
  return {
    async presence(o, sparen) { mine = o; const s = pack(); for (const [id, L] of conns) { const c = L.find(q => q.open); if (c && !sparen?.(id)) put(c, s); } }, onPeers(f) { hs.push(f); f({ peers: [...peers.values()], left: [] }); }, onConnection(f) { cs.push(f); f(up); }
  };
}
