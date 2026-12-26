'use strict';
/* ALTIPATLAR - silah sesleri gercek kayittir (sounds.js); yalniz menu muzigi sentezlenir */
const Snd = {
  ctx: null, vol: .7, ear: { x: 0, y: 0, z: 0, yaw: 0 }, music: null,
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = this.vol * 1.5;
    const cmp = c.createDynamicsCompressor(); cmp.threshold.value = -9; cmp.knee.value = 6; cmp.ratio.value = 9; cmp.attack.value = .004; cmp.release.value = .16; this.out.connect(cmp); cmp.connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const len = c.sampleRate * 1.9 | 0, ir = c.createBuffer(2, len, c.sampleRate); // kanyon yankisi
    for (let k = 0; k < 2; k++) { const v = ir.getChannelData(k); let lp = 0; for (let i = 0; i < len; i++) { const t = i / c.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * .35; let e = Math.exp(-t * 4.2) * .5; for (const q of [.16 + k * .03, .37 - k * .04, .62]) e += t > q ? Math.exp(-(t - q) * 22) * .7 * Math.exp(-q * 2) : 0; v[i] = lp * e; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .55; this.rev.connect(rg); rg.connect(this.out);
    this.load();
    // ortam: gercek ruzgar kaydi ve arada karga; cozulunce baslar
    const go = () => { if (!this.buf.wind) return setTimeout(go, 300); const w = c.createBufferSource(), g = c.createGain(); w.buffer = this.buf.wind; w.loop = true; g.gain.value = 0; g.gain.linearRampToValueAtTime(.10, c.currentTime + 4); w.connect(g); g.connect(this.out); w.start(); }; go();
    setInterval(() => { if (G.state === 'play' && Math.random() < .28) { const a = rnd(TAU), e = this.ear; this.rec('crow' + (Math.random() * 2 | 0), [e.x + Math.cos(a) * 26, e.y + 9, e.z + Math.sin(a) * 26], .7, { rev: .15, fall: .5 }); } }, 11000);
  },
  /* gercek kayitlar: ilk etkilesimde cozulur */
  load() { this.buf = {}; for (const k in SFX) { const s = atob(SFX[k]), d = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i); this.ctx.decodeAudioData(d.buffer).then(b => { this.buf[k] = b; }, () => {}); } },
  many(p) { const l = this.buf ? Object.keys(this.buf).filter(k => k.startsWith(p) && !isNaN(k.slice(p.length))) : []; return l[Math.random() * l.length | 0]; },
  rec(k, pos, vol, o = {}) { const c = this.ctx, B = this.buf && this.buf[k]; if (!B) return; let d = 0; if (pos) { const e = this.ear; d = Math.hypot(pos[0] - e.x, pos[1] - e.y, pos[2] - e.z); } const g = this.bus(pos, vol, o.rev || 0, o.fall); if (!g) return; const s = c.createBufferSource(); s.buffer = B; s.playbackRate.value = (o.rate || 1) * rnd(.97, 1.03); let n = s; if (pos && d > 6) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(19000 - d * 330, 1800, 19000); s.connect(f); n = f; } n.connect(g); s.start(c.currentTime + (o.at || 0) + Math.min(.22, d / 343), o.from || 0, o.len || 9); },
  gun(id, pos, vol) { let d = 0; if (pos) { const e = this.ear; d = Math.hypot(pos[0] - e.x, pos[1] - e.y, pos[2] - e.z); } const k = id === 'twin' ? 'colt' : id, far = smooth(18, 42, d), i = Math.random() < .5 ? 0 : 1; if (far < 1) this.rec(id + i, pos, vol * (1 - far * .7), { rev: .06, fall: .28 }); if (far > 0) this.rec(k + '_f', pos, vol * far * 1.5, { rev: .08, fall: .13 }); if (id === 'win') { this.rec('lever', pos, vol * .55, { at: .16, from: .06, len: .16, rate: 1.15 }); this.rec('lever', pos, vol * .65, { at: .32, from: .59, len: .22, rate: 1.15 }); } else if (id === 'colt' && !pos) this.rec('ham', pos, vol * .50, { at: .14, from: .07 }); },
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v * 1.5; },
  bus(pos, vol, rev, fall = 1) {
    const c = this.ctx, g = c.createGain(); let v = vol, pan = 0;
    if (pos) { const e = this.ear, dx = pos[0] - e.x, dy = pos[1] - e.y, dz = pos[2] - e.z, d = Math.hypot(dx, dy, dz); v *= 1 / (1 + (d * d * .0045 + d * .05) * fall); if (v < .004) return null; pan = d > .5 ? clamp((dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d, -1, 1) * .8 : 0; }
    g.gain.value = v; const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); if (rev) { const r = c.createGain(); r.gain.value = rev; p.connect(r); r.connect(this.rev); } return g;
  },
  play(name, pos, vol = 1, sf) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const R = { cock: ['cock', .85], shell: ['shell', .9], click: ['click', .7], close: ['close', 1], ham: ['ham', .8], stab: ['stab', 1.2] }[name];
    if (CLS.includes(name) || name === 'colt') return this.gun(name, pos, vol); if (name === 'boom') return this.rec('boom', pos, vol * 1.7, { rev: .1, fall: .12 }); if (name === 'ric') return this.rec(this.many('crack'), pos, vol * 1.3, { rev: .12 });
    const r = (k, v, o) => this.rec(k, pos, vol * v, o); if (R && name !== 'stab') return r(R[0], R[1], { fall: 2 });
    switch (name) {
      case 'hitB': r(this.many('hitB'), 1); return r(this.many('punch'), .85, { fall: .7 });
      case 'hitH': r(this.many('hitH'), 1.1); r(this.many('punch'), .8); return r('tick', .5, { rate: 1.5 });
      case 'step': return r(this.many('step' + (sf || 'S')), { S: .62, W: .8, T: .75 }[sf || 'S'], { fall: 1.6, rate: rnd(.92, 1.08) });
      case 'land': r('land', .75); return r(this.many('step' + (sf || 'S')), .8, { rate: .85 });
      case 'fall': return r(this.many('fall'), 1.05, { fall: .7 });
      case 'rung': return r(this.many('rung'), .55, { fall: 1.6 });
      case 'jump': return r('jump', .35);
      case 'knife': return r(this.many('slash'), .6); case 'slash': return r('slash0', .4);
      case 'stab': return r('stab', 1.1); case 'hurt': return r('hurt', .9);
      case 'hit': return r('tick', .75, { rate: 1.25 }); case 'head': r('tick', .7, { rate: 1.3 }); return r('tink', .5, { rate: 1.2 });
      case 'kill': r('punch0', .8, { rate: .8 }); return r('ding', .42); case 'streak': r('ding', .4, { rate: 1.25 }); return r('ding', .4, { rate: 1.5, at: .11 });
      case 'bell': return r('bell', .9, { rev: .35, fall: .3 }); case 'spawn': return r('holster', .5); case 'draw': return r('draw', .6);
      case 'coin': return r('coin', .7); case 'vault': return r('vault', .9, { rev: .1, fall: .3 }); case 'drill': return r('drill', .7, { fall: .6 }); case 'fuse': return r('fuse', .5, { fall: 1.2 }); case 'ui': case 'tick': return r('tick', .5);
    }
  },
  /* menu muzigi: karplus-strong tel, ozgun tema */
  pluck(f, t, v) {
    const c = this.ctx, k = Math.round(f * 2); this.str = this.str || {}; let b = this.str[k];
    if (!b) { const n = Math.round(c.sampleRate / f), L = c.sampleRate * 2.2 | 0; b = this.str[k] = c.createBuffer(1, L, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (i < n * .5 ? 1 : .5); for (let i = n; i < L; i++) d[i] = (d[i - n] + d[i - n + (i > n ? 1 : 0) - (i > n ? 0 : 0)] || 0) * .498; }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(this.mg); s.start(t); s.playbackRate.setValueAtTime(1.012, t); s.playbackRate.linearRampToValueAtTime(1, t + .09);
  },
  playMusic(on) {
    if (!this.ctx) return; if (!on) { if (this.music) { clearInterval(this.music); this.music = null; this.mg.gain.linearRampToValueAtTime(0, this.ctx.currentTime + .5); } return; } if (this.music) return;
    this.mg = this.ctx.createGain(); this.mg.gain.value = .2; this.mg.connect(this.out); const r = this.ctx.createGain(); r.gain.value = .7; this.mg.connect(r); r.connect(this.rev);
    const N = n => 440 * Math.pow(2, (n - 69) / 12), bass = [40, 40, 43, 38, 40, 40, 36, 38], mel = [64, 0, 67, 69, 71, 0, 0, 69, 67, 0, 64, 0, 62, 0, 59, 0, 64, 0, 0, 67, 66, 64, 0, 59, 62, 0, 60, 0, 59, 0, 0, 0]; let i = 0, at = this.ctx.currentTime + .1; const st = .232;
    const tick = () => { while (at < this.ctx.currentTime + .7) { const bar = (i >> 3) % 8, k = i % 8, root = bass[bar]; if (k === 0 || k === 3 || k === 6) this.pluck(N(root), at, .9); if (k % 2) this.pluck(N(root + (k === 5 ? 19 : k === 1 ? 12 : 15)), at, .26); const m = mel[(i >> 1) % 32]; if (!(i & 1) && m && (i >> 6) % 3 !== 2) this.pluck(N(m), at, .75); at += st * (k % 2 ? .82 : 1.18); i++; } };
    tick(); this.music = setInterval(tick, 250);
  }
};
