'use strict';
/* ALTIPATLAR - butun sesler gercek kayittir (sounds.js), menu muzigi muzik/ klasorundeki dosyalardan calar */
const Snd = {
  ctx: null, vol: .7, ear: { x: 0, y: 0, z: 0, yaw: 0 },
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
  rec(k, pos, vol, o = {}) { const c = this.ctx, B = this.buf && this.buf[k]; if (!B) return; let d = 0; if (pos) { const e = this.ear; d = Math.hypot(pos[0] - e.x, pos[1] - e.y, pos[2] - e.z); } const oc = o.near && pos && d > 1.5 && !World.sees([this.ear.x, this.ear.y, this.ear.z], [pos[0], pos[1] + 1, pos[2]]), g = this.bus(pos, oc ? vol * .45 : vol, o.rev || 0, o.fall, o.near); if (!g) return; const s = c.createBufferSource(); s.buffer = B; s.playbackRate.value = (o.rate || 1) * rnd(.97, 1.03); let n = s; if (pos && (d > 6 || oc)) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = oc ? 750 : o.near ? clamp(14000 * Math.pow(.90, d), 1100, 14000) : clamp(19000 - d * 330, 1800, 19000); s.connect(f); n = f; } n.connect(g); s.start(c.currentTime + (o.at || 0) + Math.min(.22, d / 343), o.from || 0, o.len || 9); },
  gun(id, pos, vol) { let d = 0; if (pos) { const e = this.ear; d = Math.hypot(pos[0] - e.x, pos[1] - e.y, pos[2] - e.z); } const k = id === 'twin' ? 'colt' : id, far = smooth(18, 42, d), i = Math.random() < .5 ? 0 : 1; if (far < 1) this.rec(id + i, pos, vol * (1 - far * .7), { rev: .06, fall: .28 }); if (far > 0) this.rec(k + '_f', pos, vol * far * 1.5, { rev: .08, fall: .13 }); if (id === 'win') { this.rec('lever', pos, vol * .55, { at: .16, from: .06, len: .16, rate: 1.15 }); this.rec('lever', pos, vol * .65, { at: .32, from: .59, len: .22, rate: 1.15 }); } else if (id === 'colt' && !pos) this.rec('ham', pos, vol * .50, { at: .14, from: .07 }); },
  setVol(v) { this.vol = v; if (this.el && !this.el.paused && G.state === 'menu') this.el.volume = this.mv(); if (this.out) this.out.gain.value = v * 1.5; },
  bus(pos, vol, rev, fall = 1, near) {
    const c = this.ctx, g = c.createGain(); let v = vol, pan = 0;
    if (pos) { const e = this.ear, dx = pos[0] - e.x, dy = pos[1] - e.y, dz = pos[2] - e.z, d = Math.hypot(dx, dy, dz); v *= near ? d > 30 ? 0 : 1 / (1 + Math.pow(d / near, 2.1)) : 1 / (1 + (d * d * .0045 + d * .05) * fall); if (v < .004) return null; pan = d > .5 ? clamp((dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d, -1, 1) * .8 : 0; }
    g.gain.value = v; const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); if (rev) { const r = c.createGain(); r.gain.value = rev; p.connect(r); r.connect(this.rev); } return g;
  },
  play(name, pos, vol = 1, sf) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const R = { cock: ['cock', .85], shell: ['shell', .9], click: ['click', .7], close: ['close', 1], ham: ['ham', .8], stab: ['stab', 1.2] }[name];
    if (CLS.includes(name) || name === 'colt') return this.gun(name, pos, vol); if (name === 'boom') return this.rec('boom', pos, vol * 1.7, { rev: .1, fall: .12 }); if (name === 'ric') return this.rec(this.many('crack'), pos, vol * 1.3, { rev: .12 });
    const r = (k, v, o) => this.rec(k, pos, vol * v, o); if (R && name !== 'stab') return r(R[0], R[1], { fall: 2 });
    switch (name) {
      case 'hitB': r(this.many('hitB'), 1); return r(this.many('punch'), .85, { fall: .7 });
      case 'hitH': r(this.many('hitH'), 1.1); r(this.many('punch'), .8); return r('tick', .5, { rate: 1.5 });
      case 'step': return r(this.many('step' + (sf || 'S')), { S: .62, W: .8, T: .75 }[sf || 'S'], { near: 3.2, rate: rnd(.92, 1.08) });
      case 'land': r('land', .75, { near: 4 }); return r(this.many('step' + (sf || 'S')), .8, { rate: .85, near: 4 });
      case 'fall': return r(this.many('fall'), 1.05, { fall: .7 });
      case 'rung': return r(this.many('rung'), .55, { near: 3.5 });
      case 'jump': return r('jump', .35, { near: 2.5 });
      case 'knife': return r(this.many('slash'), .6); case 'slash': return r('slash0', .4);
      case 'stab': return r('stab', 1.1); case 'hurt': return r('hurt', .9);
      case 'hit': return r('tick', .75, { rate: 1.25 }); case 'head': r('tick', .7, { rate: 1.3 }); return r('tink', .5, { rate: 1.2 });
      case 'kill': r('punch0', .8, { rate: .8 }); return r('ding', .42); case 'streak': r('ding', .4, { rate: 1.25 }); return r('ding', .4, { rate: 1.5, at: .11 });
      case 'bell': return r('bell', .9, { rev: .35, fall: .3 }); case 'spawn': return r('holster', .5); case 'draw': return r('draw', .6);
      case 'coin': return r('coin', .7); case 'vault': return r('vault', .9, { rev: .1, fall: .3 }); case 'drill': return r('drill', .7, { fall: .6 }); case 'fuse': return r('fuse', .5, { fall: 1.2 }); case 'ui': case 'tick': return r('tick', .5);
    }
  },
  /* menu muzigi: muzik/<ad>.mp3, dongude calar; yalniz menude yuklenir */
  tune: '', el: null,
  playMusic(on) {
    const id = ['kovboy', 'col', 'spagetti'].includes(S.music) ? S.music : S.music === '0' ? '' : 'kovboy', a = this.el; clearInterval(this.fade);
    if (!on || !id) { if (a && !a.paused) this.fade = setInterval(() => { a.volume = Math.max(0, a.volume - .03); if (a.volume <= .01) { clearInterval(this.fade); a.pause(); } }, 40); return; }
    if (!a || this.tune !== id) { if (a) a.pause(); this.el = new Audio('muzik/' + id + '.mp3'); this.el.loop = true; this.tune = id; } this.el.volume = this.mv(); this.el.play().catch(() => {});
  },
  mv() { return clamp(this.vol * .55, 0, 1); }
};
