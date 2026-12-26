'use strict';
/* ALTIPATLAR - ag katmani. Iki tasiyici, ayni arayuz:
   'room' = claude.ai artifact odasi, 'ws' = kendi sunucun (server.js).
   join(ad, mod, ayar) -> { me, list(): [{id,p}], set(durum), leave() }
   ws odasinda srv=true: can, puan, mac saati sunucudan gelir (m, own, evs). */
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
  pick(mode, cap = MODES[mode].cap) { const c = this.counts(); let best = null, bn = -1; for (let i = 1; i < 30; i++) { const n = c[mode + '-' + i] || 0; if (n < cap && n > bn) { bn = n; best = mode + '-' + i; } } return best; },
  async join(name, mode, opt) {
    if (this.kind === 'ws') {
      let cid = ''; try { cid = localStorage.getItem('alti-kimlik') || ''; if (!cid) localStorage.setItem('alti-kimlik', cid = Math.random().toString(36).slice(2, 14)); } catch {}
      this.peers = new Map(); this.evq = []; this.own = null; this.m = null; this.say({ t: 'join', r: name, g: mode, o: opt, c: cid }); this.in = true;
      return { name, srv: true, get me() { return Net.id; }, get m() { return Net.m; }, get own() { return Net.own; }, evs: () => { const q = this.evq; this.evq = []; return q; }, list: () => [...this.peers].map(([id, p]) => ({ id, p })), set: p => this.ws.bufferedAmount < 60000 && this.say({ t: 'p', p }), chat: o => this.say({ t: 'c', ...o }), setup: (g, o) => this.say({ t: 'opt', g, o }), kick: id => this.say({ t: 'kick', id }), leave: () => { this.in = false; this.peers = new Map(); this.say({ t: 'leave' }); }, ok: () => this.ready };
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
  say(o) { if (this.ws.readyState !== 1) return false; this.ws.send(JSON.stringify(o)); return true; },
  initWS() {
    return new Promise(res => {
      setInterval(() => { if (this.in) this.say({ t: 'ping', n: performance.now() }); }, 2500); const go = () => {
        const w = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
        w.onmessage = e => {
          let m; try { m = JSON.parse(e.data); } catch { return; }
          if (m.t === 'hi') { this.id = m.id; this.kind = 'ws'; this.ready = true; this.status = 'hazir'; res(); this.onchange(); }
          else if (m.t === 's' && this.in) { for (const [id, p] of m.l || []) if (id !== this.id) this.peers.set(id, p); for (const id of m.x || []) this.peers.delete(id); if (m.v) for (const v of m.v) this.evq.push(v); if (m.y) this.own = m.y; if (m.m) { m.m.at = performance.now(); this.m = m.m; } }
          else if (m.t === 'pos' && this.in) this.evq.push([this.id, [0, 'fix', m.li, ...m.p]]);
          else if (m.t === 'c' && this.in && this.onchat) this.onchat(m);
          else if (m.t === 'pong') this.rtt = performance.now() - m.n;
          else if (m.t === 'kicked') { this.in = false; if (this.onkick) this.onkick(m.hile); }
          else if (m.t === 'full') { this.in = false; if (this.onfull) this.onfull(); }
          else if (m.t === 'lobby') { this.lobby = m.rooms; this.n = m.n; this.onchange(); }
        };
        w.onclose = () => { const was = this.in; this.ready = false; this.status = 'baglaniyor'; this.peers = new Map(); this.onchange(); if (was && this.ondrop) this.ondrop(); res(); setTimeout(go, 1500); };
      };
      go();
    });
  }
};
