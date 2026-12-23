'use strict';
/* ALTIPATLAR sunucusu - bagimliligi yok. Calistir: node server.js  (PORT ortam degiskeni desteklenir) */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const PORT = process.env.PORT || 3000, DIR = __dirname, MAX_ROOM = 10, MAX_MSG = 8192, TICK = 42;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const FILES = new Set(['/index.html', '/models.js', '/vol.js', '/actors.js', '/ragdoll.js', '/sounds.js', '/engine.js', '/world.js', '/audio.js', '/net.js', '/game.js', '/ui.js']);

/* dosyalar bir kez okunur ve sikistirilir; degisiklikten sonra sunucuyu yeniden baslat */
const CACHE = new Map();
for (const u of FILES) {
  let d = fs.readFileSync(path.join(DIR, u)); if (u === '/index.html') d = Buffer.from(d.toString().replace('<!--WS-->', '<script>window.ALTI_WS=1</script>'));
  CACHE.set(u, { raw: d, gz: zlib.gzipSync(d, { level: 9 }), tag: '"' + crypto.createHash('sha1').update(d).digest('hex').slice(0, 16) + '"', type: TYPES[path.extname(u)] });
}
const server = http.createServer((q, s) => {
  let u = q.url.split('?')[0]; if (u === '/') u = '/index.html';
  if (u === '/saglik') { s.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); return s.end('tamam, oyuncu ' + clients.size + ', giden ' + (sent / 1048576).toFixed(1) + ' MB'); }
  const f = CACHE.get(u); if (!f || q.method !== 'GET' && q.method !== 'HEAD') { s.writeHead(404); return s.end('yok'); }
  const h = { 'Content-Type': f.type, 'Cache-Control': 'no-cache', ETag: f.tag, Vary: 'Accept-Encoding' }; if (q.headers['if-none-match'] === f.tag) { s.writeHead(304, h); return s.end(); }
  const gz = /\bgzip\b/.test(q.headers['accept-encoding'] || ''), d = gz ? f.gz : f.raw; if (gz) h['Content-Encoding'] = 'gzip'; h['Content-Length'] = d.length; s.writeHead(200, h); if (q.method !== 'HEAD') sent += d.length; s.end(q.method === 'HEAD' ? undefined : d);
});

const TAIL = Buffer.from([0, 0, 255, 255]);
const clients = new Map(), rooms = new Map();
let sent = 0; // giden bayt (/saglik gosterir)
function frame(c, d, b0) {
  let h; if (d.length < 126) h = Buffer.from([b0, d.length]); else if (d.length < 65536) { h = Buffer.alloc(4); h[0] = b0; h[1] = 126; h.writeUInt16BE(d.length, 2); } else { h = Buffer.alloc(10); h[0] = b0; h[1] = 127; h.writeBigUInt64BE(BigInt(d.length), 2); }
  sent += h.length + d.length; c.sock.write(Buffer.concat([h, d]));
}
/* permessage-deflate: ardisik mesajlar birbirine cok benzedigi icin veri cok kuculur */
function pump(c) {
  if (c.busy || !c.q.length || c.sock.destroyed) return; c.busy = true; c.def.write(c.q.shift());
  c.def.flush(zlib.constants.Z_SYNC_FLUSH, () => { const o = Buffer.concat(c.out); c.out = []; c.busy = false; if (!c.sock.destroyed) { frame(c, o.subarray(0, o.length - 4), 0xC1); pump(c); } });
}
function send(c, o) {
  if (c.sock.destroyed || c.sock.writableLength > 262144 || c.q.length > 60) return; const d = Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)); if (c.def) { c.q.push(d); pump(c); } else frame(c, d, 0x81);
}
function leave(c) {
  const r = rooms.get(c.room); c.room = null; c.p = null; if (!r) return; r.set.delete(c); r.gone.push(c.id); if (!r.set.size) rooms.delete(r.name); lobby();
}
let lobbyT = null;
function lobby() { if (lobbyT) return; lobbyT = setTimeout(() => { lobbyT = null; const o = {}; for (const r of rooms.values()) if (!r.name.startsWith('oz-')) o[r.name] = r.set.size; const m = JSON.stringify({ t: 'lobby', rooms: o, n: clients.size }); for (const c of clients.values()) send(c, m); }, 250); }
function onMsg(c, txt) {
  const now = Date.now(); if (now - c.win > 1000) { c.win = now; c.cnt = 0; } if (++c.cnt > 90) return;
  let m; try { m = JSON.parse(txt); } catch { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'join' && typeof m.r === 'string' && /^[a-z0-9][a-z0-9_.-]{0,47}$/.test(m.r)) {
    if (c.room) leave(c); let r = rooms.get(m.r); if (!r) rooms.set(m.r, r = { name: m.r, set: new Set(), gone: [], dirty: new Set() }); if (r.set.size >= MAX_ROOM) return send(c, { t: 'full' });
    r.set.add(c); c.room = m.r; send(c, { t: 's', l: [...r.set].filter(x => x !== c && x.p).map(x => [x.id, x.p]) }); lobby();
  } else if (m.t === 'leave') { if (c.room) leave(c); }
  else if (m.t === 'p' && c.room && m.p && typeof m.p === 'object') { c.p = m.p; rooms.get(c.room).dirty.add(c); }
}
setInterval(() => {
  for (const r of rooms.values()) {
    if (!r.dirty.size && !r.gone.length) continue; const l = [...r.dirty].filter(c => c.p && r.set.has(c)).map(c => [c.id, JSON.stringify([c.id, c.p])]), x = r.gone.length ? ',"x":' + JSON.stringify(r.gone) : ''; r.dirty.clear(); r.gone = [];
    for (const c of r.set) { const o = l.filter(q => q[0] !== c.id); if (o.length || x) send(c, '{"t":"s","l":[' + o.map(q => q[1]).join(',') + ']' + x + '}'); } // kendi verisi geri gonderilmez
  }
}, TICK);
setInterval(() => { for (const c of clients.values()) { if (Date.now() - c.seen > 45000) c.sock.destroy(); else if (!c.sock.destroyed) c.sock.write(Buffer.from([0x89, 0])); } }, 15000);

server.on('upgrade', (q, sock) => {
  const key = q.headers['sec-websocket-key']; if (q.url !== '/ws' || !key) return sock.destroy();
  const pmd = /permessage-deflate/.test(q.headers['sec-websocket-extensions'] || '');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + (pmd ? '\r\nSec-WebSocket-Extensions: permessage-deflate; client_no_context_takeover' : '') + '\r\n\r\n');
  sock.setNoDelay(true); const c = { id: crypto.randomBytes(5).toString('hex'), sock, room: null, p: null, win: 0, cnt: 0, seen: Date.now(), q: [], out: [], busy: false, def: null }; if (pmd) { c.def = zlib.createDeflateRaw({ level: 4, memLevel: 8 }); c.def.on('data', d => c.out.push(d)); c.def.on('error', () => sock.destroy()); } clients.set(c.id, c); let rsv = false; let buf = Buffer.alloc(0), parts = [];
  sock.on('data', d => {
    c.seen = Date.now(); buf = buf.length ? Buffer.concat([buf, d]) : d;
    for (;;) {
      if (buf.length < 2) return; const buf0 = buf[0], fin = buf0 & 128, op = buf[0] & 15, masked = buf[1] & 128; let n = buf[1] & 127, o = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) return sock.destroy();
      if (!masked || n > MAX_MSG) return sock.destroy(); if (buf.length < o + 4 + n) return;
      const k = buf.subarray(o, o + 4), p = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= k[i & 3]; buf = buf.subarray(o + 4 + n);
      if (op === 8) return sock.end(); if (op === 9) { sock.write(Buffer.concat([Buffer.from([0x8a, n]), p])); continue; } if (op === 10) continue;
      if (!parts.length) rsv = !!(buf0 & 64); parts.push(p); if (parts.length > 8) return sock.destroy(); if (fin) { let t = Buffer.concat(parts); parts = []; if (rsv) { if (!c.def) return sock.destroy(); try { t = zlib.inflateRawSync(Buffer.concat([t, TAIL]), { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: 32768 }); } catch { return sock.destroy(); } } onMsg(c, t.toString()); }
    }
  });
  const end = () => { if (!clients.delete(c.id)) return; if (c.room) leave(c); lobby(); if (c.def) c.def.close(); };
  sock.on('close', end); sock.on('error', () => sock.destroy()); send(c, { t: 'hi', id: c.id }); lobby();
});
process.on('SIGTERM', () => { for (const c of clients.values()) c.sock.destroy(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 2000); });
server.listen(PORT, '0.0.0.0', () => console.log('Altipatlar hazir: http://localhost:' + PORT));
