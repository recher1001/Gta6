// Mehrspieler auf der Website: direkte Verbindungen zwischen den Browsern (WebRTC).
// Der oeffentliche PeerJS-Dienst vermittelt nur den Kontakt. Jede Welt hat 16 feste Plaetze; wer kommt, nimmt den ersten freien
// und ruft alle anderen Plaetze an. Nach aussen sieht das aus wie die room-Schnittstelle von claude.ai.
export const SLOTS = 16;
const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('PeerJS fehlt')); document.head.append(s); });
export const world = () => (new URLSearchParams(location.search).get('welt') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
export async function rtcRoom() {
  await script('vendor/peerjs.min.js'); const base = `salzwind-v2-${world() || 'alle'}-`, ids = Array.from({ length: SLOTS }, (_, i) => base + String(i).padStart(2, '0')); const hs = [], cs = [], asked = new Map(), peers = new Map(), conns = new Map(); let me = null, peer = null, mine = null, seq = 0, slot = 0, up = false, tries = 0, timer = 0, born = 0;
  const obj = (p, pr) => ({ peer: p, kind: 'viewer', sameTab: p === me, presence: pr }), tell = left => { const all = [...peers.values()]; hs.forEach(h => h({ peers: all, left })); }, conn = ok => { if (up !== ok) { up = ok; cs.forEach(c => c(ok)); } };
  const gone = (id, c) => { const L = conns.get(id); if (L) { const n = L.filter(q => q !== c); if (n.length) { conns.set(id, n); return; } conns.delete(id); } const o = peers.get(id); if (o) { peers.delete(id); tell([o]); } };
  const add = c => {
    const id = c.peer; if (!ids.includes(id) || id === me) { c.close(); return; } const L = conns.get(id) || []; if (L.length > 2) { c.close(); return; } L.push(c); conns.set(id, L); c.seq = -1;
    c.on('open', () => { if (mine) put(c, pack()); });
    c.on('data', m => { if (typeof m !== 'string' || m.length > 9000) return; let q; try { q = JSON.parse(m); } catch { return; } if (!Array.isArray(q) || typeof q[0] !== 'number' || q[0] <= c.seq || !q[1] || typeof q[1] !== 'object') return; c.seq = q[0]; c.heard = performance.now(); peers.set(id, obj(id, q[1])); tell([]); /* wer kennt wen: fehlende Verbindungen nachholen */ if (typeof q[2] === 'number') { const t = performance.now(); ids.forEach((k, i) => { if (q[2] >> i & 1 && k !== me && !conns.has(k) && t - (asked.get(k) || -9e9) > 9000 && t - born > 3000) { asked.set(k, t); call(k); } }); } });
    c.on('close', () => gone(id, c)); c.on('error', () => gone(id, c)); setTimeout(() => { if (!c.open) { c.close(); gone(id, c); } }, 15000);
  };
  const call = q => { const p = peer; if (p && me && q !== me && !p.destroyed && !p.disconnected && !conns.has(q)) { const c = p.connect(q, { reliable: false, serialization: 'raw' }); if (c) { c.mine = 1; add(c); } } };
  const pack = () => { let b = 0; ids.forEach((q, i) => { if (q === me || peers.has(q)) b |= 1 << i; }); return JSON.stringify([++seq, mine, b]); };
  const put = (c, s) => { if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send(s); };
  const again = ms => { clearTimeout(timer); timer = setTimeout(open, ms); };
  function open() {
    if (peer) { const p = peer; peer = null; p.destroy(); } for (const id of [...conns.keys()]) { conns.get(id).forEach(c => c.close()); conns.delete(id); } if (peers.size) { const L = [...peers.values()].filter(o => !o.sameTab); peers.clear(); tell(L); } const p = peer = new window.Peer(ids[slot], { debug: 0, ...(window.PEERCFG || {}) });
    p.on('open', id => { if (p !== peer) return; tries = 0; born = performance.now(); me = id; peers.set(id, obj(id, {})); conn(true); tell([]); ids.forEach((q, i) => { if (q !== id) setTimeout(() => { if (p === peer) call(q); }, 60 * i); }); });
    p.on('connection', c => { if (p === peer) add(c); });
    p.on('disconnected', () => { if (p === peer && !p.destroyed) setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 1500 + Math.random() * 1500); });
    p.on('error', e => {
      if (p !== peer) return; if (e.type === 'peer-unavailable') { const q = ids.find(i => String(e.message).includes(i)); for (const c of [...(conns.get(q) || [])]) if (c.mine && !c.open) { c.close(); gone(q, c); } return; }
      if (e.type === 'unavailable-id') { slot++; if (slot >= SLOTS) { slot = 0; conn(false); again(20000); } else again(120); return; } if (e.type === 'webrtc' || (e.type === 'network' && !p.destroyed && me)) return; conn(false); again(Math.min(30000, 2000 * 2 ** tries++));
    });
    p.on('close', () => { if (p === peer) { conn(false); again(3000); } });
  }
  open(); addEventListener('pagehide', () => peer?.destroy()); addEventListener('pageshow', e => { if (e.persisted) { slot = 0; open(); } });
  setInterval(() => { const t = performance.now(); for (const [id, L] of conns) for (const c of [...L]) if (c.open && c.heard && t - c.heard > 20000) { c.close(); gone(id, c); } }, 5000);
  return {
    async presence(o) { mine = o; const s = pack(); for (const L of conns.values()) { const c = L.find(q => q.open); if (c) put(c, s); } }, onPeers(f) { hs.push(f); f({ peers: [...peers.values()], left: [] }); }, onConnection(f) { cs.push(f); f(up); }
  };
}
