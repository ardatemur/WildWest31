'use strict';
/* ALTIPATLAR - ag katmani. Iki tasiyici, ayni arayuz:
   'room' = claude.ai artifact odasi, 'ws' = kendi sunucun (server.js).
   join(ad) -> { me, list(): [{id,p}], set(durum), leave() } */
const Net = {
  kind: null, ready: false, status: 'baglaniyor', lobby: null, onchange: () => {},
  async init() {
    try {
      if (window.ALTI_WS) await this.initWS();
      else if (window.claude && window.claude.use) {
        const r = await window.claude.use('room');
        if (r) { this.kind = 'room'; this.r = r; r.onConnection(c => { this.ready = c; this.status = c ? 'hazir' : 'baglaniyor'; this.onchange(); }, () => { this.ready = false; this.kind = null; this.status = 'yok'; this.onchange(); }); r.onPeers(() => this.onchange(), () => {}); }
        else this.status = 'yok';
      } else this.status = 'yok';
    } catch (e) { this.status = 'yok'; }
    this.onchange();
  },
  /* baglanti hazir olana kadar bekler; true = hazir */
  wait(ms) { return new Promise(res => { const t0 = Date.now(), f = () => { if (this.kind && this.ready) res(true); else if (this.status === 'yok' || Date.now() - t0 > ms) res(false); else setTimeout(f, 120); }; f(); }); },
  /* oda adi -> oyuncu sayisi */
  counts() {
    const c = {}; if (this.kind === 'ws') return this.lobby || c;
    if (this.kind === 'room') for (const p of this.r.peers()) { const n = p.presence && p.presence.r; if (typeof n === 'string' && n) c[n] = (c[n] || 0) + 1; } return c;
  },
  total() { return this.kind === 'ws' ? this.n || 1 : this.kind === 'room' ? this.r.peers().filter(p => p.kind === 'viewer').length : 0; },
  pick(mode, cap = 8) { const c = this.counts(); let best = null, bn = -1; for (let i = 1; i < 30; i++) { const n = c[mode + '-' + i] || 0; if (n < cap && n > bn) { bn = n; best = mode + '-' + i; } } return best; },
  async join(name) {
    if (this.kind === 'ws') {
      this.peers = new Map(); this.ws.send(JSON.stringify({ t: 'join', r: name })); this.in = true;
      return { name, get me() { return Net.id; }, list: () => [...this.peers].map(([id, p]) => ({ id, p })), set: p => { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(JSON.stringify({ t: 'p', p })); }, leave: () => { this.in = false; this.peers = new Map(); if (this.ws.readyState === 1) this.ws.send('{"t":"leave"}'); }, ok: () => this.ready };
    }
    if (this.kind === 'room') {
      const q = await this.r.join(name); this.r.presence({ r: name }).catch(() => {}); let me = null;
      return {
        name, get me() { if (!me) { const s = q.peers().find(p => p.sameTab); if (s) me = s.peer; } return me; },
        list: () => q.peers().filter(p => p.kind === 'viewer' && !p.sameTab && p.presence && p.presence.e).map(p => ({ id: p.peer, p: p.presence })),
        set: p => q.presence(p).catch(() => {}), leave: () => { this.r.presence({ r: null }).catch(() => {}); q.leave().catch(() => {}); }, ok: () => q.connected()
      };
    }
    throw new Error('yok');
  },
  initWS() {
    return new Promise(res => {
      const go = () => {
        const w = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
        w.onmessage = e => {
          let m; try { m = JSON.parse(e.data); } catch { return; }
          if (m.t === 'hi') { this.id = m.id; this.kind = 'ws'; this.ready = true; this.status = 'hazir'; res(); this.onchange(); }
          else if (m.t === 's' && this.in) { for (const [id, p] of m.l || []) if (id !== this.id) this.peers.set(id, p); for (const id of m.x || []) this.peers.delete(id); }
          else if (m.t === 'full') { this.in = false; if (this.onfull) this.onfull(); }
          else if (m.t === 'lobby') { this.lobby = m.rooms; this.n = m.n; this.onchange(); }
        };
        w.onclose = () => { const was = this.in; this.ready = false; this.status = 'baglaniyor'; this.peers = new Map(); this.onchange(); if (was && this.ondrop) this.ondrop(); res(); setTimeout(go, 1500); };
      };
      go();
    });
  }
};
