'use strict';
/* ALTIPATLAR - sunucu hakemi. Can, olum, puan, takim ve mac saati burada tutulur.
   Tarayici yalniz "surada duruyorum, sunu vurdum" der; hakem hareketi, atis hizini, mermiyi, menzili ve arada duvar olup olmadigini kontrol eder. */
const fs = require('fs'), path = require('path');
const { WEP, WIDS, CLS, TEAM, REGEN, REGEN_WAIT, RESPAWN, MODES, MAPS, MAPK, QUICK, QTEAM, DUEL, Rules, geo } = require('./rules.js');
const RAW = JSON.parse(fs.readFileSync(path.join(__dirname, 'haritalar.json'), 'utf8')), W = {};
for (const id in RAW) { W[id] = geo({ boxes: RAW[id].b.map(b => ({ x0: b[0], y0: b[1], z0: b[2], x1: b[3], y1: b[4], z1: b[5], edge: b[6], f: b[7] === 1 ? 'W' : b[7] === 2 ? 'R' : '' })), sp: RAW[id].s, lad: RAW[id].l }); W[id].index(); }
const num = Rules.num, r2 = v => Math.round(v * 100) / 100, TOL = 700, STAND = 1.78, LOW = 1.26, MAXH = 10;

const STAT = {}, say = (k, e) => { STAT[k] = (STAT[k] || 0) + 1; }; // HAKEM_LOG=1 ile calistirinca sayaclar yazilir
if (process.env.HAKEM_LOG) setInterval(() => console.log('hakem', JSON.stringify(STAT)), 10000).unref();

class Room {
  constructor(name, mode, opt, now) {
    this.name = name; this.priv = name.startsWith('oz-'); this.set = new Set(); this.gone = []; this.ev = []; this.ban = new Set(); this.ents = new Map(); this.orph = new Map(); this.join = 0; this.mT = 0; this.mS = ''; this.now = now;
    const g = this.priv && Rules.has(MODES, mode) ? mode : Rules.has(MODES, name.split('-')[0]) ? name.split('-')[0] : 'ffa'; this.m = Rules.fresh(g, Rules.opt(this.priv ? opt : null)); this.i = this.m.i; this.du = 0; this.half = 0;
  }
  get w() { return W[this.m.mp]; }
  list() { return [...this.ents.values()].filter(e => !e.away); }
  /* --- giris cikis --- */
  add(c) { c.room = this; c.ord = ++this.join; c.away = false; c.vote = -1; c.yS = ''; c.got = false; this.set.add(c); this.mS = ''; }
  del(c) { if (!this.set.delete(c)) return; c.room = null; this.gone.push(c.id); for (const e of [...this.ents.values()]) if (e.c === c) this.rem(e); this.mS = ''; }
  rem(e) { this.ents.delete(e.gid); if (e.bot) { this.orph.set(e.name, { k: e.k, d: e.d, s: e.s, team: e.team, t: this.now }); if (this.orph.size > 12) this.orph.delete(this.orph.keys().next().value); } }
  host() { let h = null; for (const c of this.set) if (!c.away && c.got && (!h || c.ord < h.ord)) h = c; return h; }
  owner() { let h = null; for (const c of this.set) if (!h || c.ord < h.ord) h = c; return h; }
  emit(peer, ev, not) { this.ev.push([peer, ev, not || null]); }

  /* --- oyuncu paketi --- */
  packet(c, p, now) {
    this.now = now; if (p.a) { if (!c.away) { c.away = true; this.gone.push(c.id); for (const e of [...this.ents.values()]) if (e.c === c) { if (e.bot) this.rem(e); else { e.away = true; e.alive = false; e.deadLi = e.li; } } this.mS = ''; } return; }
    if (!Array.isArray(p.e)) return; if (c.away || !c.got) { c.away = false; c.got = true; this.mS = ''; } c.t = num(p.t, 0, 1e13); c.vote = p.v === undefined ? -1 : num(p.v, -1, 2) | 0; c.dirty = true; const host = this.host() === c, seen = new Set(); let bots = 0;
    for (const a of p.e.slice(0, 11)) { if (!Array.isArray(a)) continue; const i = num(a[0], 0, 20) | 0; if (i && (!host || ++bots > 9)) continue; if (seen.has(i)) continue; seen.add(i); let e = this.ents.get(c.id + ':' + i); if (!e) e = this.make(c, i, a); this.upd(e, a, now); }
    for (const e of [...this.ents.values()]) if (e.c === c && e.bot && !seen.has(e.idx)) this.rem(e);
    if (Array.isArray(p.x)) for (const ev of p.x.slice(0, 40)) if (Array.isArray(ev)) { const e = this.ents.get(c.id + ':' + (num(ev[2], 0, 20) | 0)); if (e) this.judge(c, e, ev, now); }
  }
  make(c, i, a) {
    const L = this.list(), n = [0, 0], h = [0, 0]; for (const e of L) { n[e.team]++; if (!e.bot) h[e.team]++; } const team = !i && h[0] !== h[1] ? (h[0] < h[1] ? 0 : 1) : n[0] <= n[1] ? 0 : 1, name = Rules.text(a[16], 16) || 'Yabancı';
    const e = { c, idx: i, gid: c.id + ':' + i, bot: i > 0, name, team, look: num(a[15], 0, 7) | 0, cls: 0, slot: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, h: STAND, fl: 0, li: -1, deadLi: -1, deadAt: -1e9, alive: false, hp: 0, prot: 0, hurt: -1e9, by: '', k: 0, d: 0, s: 0, streak: 0, multi: 0, multiT: 0, nem: null, hist: [], bud: 6, up: 5, air: 0, mt: 0, rt: {}, am: {}, shot: null, dynAt: -1e9, nades: [], blasts: [], bad: 0, away: false };
    const o = i && this.orph.get(name); if (o && this.now - o.t < 8000) { e.k = o.k; e.d = o.d; e.s = o.s; e.team = o.team; this.orph.delete(name); } this.ents.set(e.gid, e); return e;
  }
  upd(e, a, now) {
    e.away = false; const x = num(a[1], -60, 60), y = num(a[2], -5, 60), z = num(a[3], -60, 60), fl = num(a[6], 0, 255) | 0, li = num(a[17], 0, 1e9) | 0; e.look = num(a[15], 0, 7) | 0; if (!e.bot || e.li < 0) e.name = Rules.text(a[16], 16) || e.name;
    if (!(fl & 1)) { if (e.alive && li === e.li) { const B = this.ents.get(e.by); this.die(e, now - e.hurt < 6000 && B ? B : e, 7, 0); } return; }
    if (li !== e.li) { if (li === e.deadLi || !this.canSpawn(e, x, y, z, now)) return; Object.assign(e, { li, alive: true, hp: 100, prot: now + 2000, x, y, z, hist: [], bud: 6, up: 5, air: 0, mt: now, rt: {}, am: {}, shot: null, streak: 0, multi: 0, by: '', hurt: -1e9, bad: 0 }); const f = Rules.forceCls(this.m); e.cls = f >= 0 ? f : num(a[9], 0, 3) | 0; }
    if (!e.alive) return; e.slot = num(a[8], 0, 2) | 0; if (!Rules.canSlot(this.m, e.slot)) e.slot = Rules.firstSlot(this.m); e.yaw = num(a[4], -1e5, 1e5) | 0; e.pitch = num(a[5], -1700, 1700) | 0; e.fl = fl; e.h = fl & 2 ? LOW : STAND; if (e.prot && now > e.prot) e.prot = 0;
    if (this.move(e, x, y, z, now)) { e.x = x; e.y = y; e.z = z; e.bad = Math.max(0, e.bad - .05); } else { e.bad++; if (!e.bot && now - (e.fixT || 0) > 250) { e.fixT = now; e.c.send({ t: 'pos', p: [r2(e.x), r2(e.y), r2(e.z)], li: e.li }); e.bud = Math.max(e.bud, 1); } if (e.bot && e.bad > 30) { Object.assign(e, { x, y, z, bad: 0, bud: 4, air: 0 }); } if (e.bad > 240 && !e.bot) e.c.kick = true; }
    e.hist.push([now, e.x, e.y, e.z, e.h]); while (e.hist.length > 2 && e.hist[0][0] < now - 1000) e.hist.shift();
  }
  canSpawn(e, x, y, z, now) {
    if (now - e.deadAt < (RESPAWN - .45) * 1000) return false; if (this.m.du) { const D = this.m.du; if (D.p === 'w') { if (this.list().length > 1) return false; } else { if (e.gid !== D.a && e.gid !== D.b || D.p === 2) return false; return MAPS[this.m.mp].duel.some(q => Math.hypot(q[0] - x, q[1] - z) < 2.5); } }
    return y < 3 && this.w.sp.some(q => Math.hypot(q[0] - x, q[1] - z) < 2.5);
  }
  /* hiz butcesi, yukselme, havada kalma ve duvar ici */
  move(e, x, y, z, now) {
    const dt = Math.min(1.5, (now - e.mt) / 1000); e.mt = now; e.bud = Math.min(8.5, e.bud + dt * 8.9); e.up = Math.min(5, e.up + dt * 4.2); const d = Math.hypot(x - e.x, z - e.z), dy = y - e.y; if (d > e.bud || dy > e.up) { say(d > e.bud ? 'hizRed' : 'yukseRed'); return false; }
    if (Math.abs(x) > 43.9 || Math.abs(z) > 31.9 || y < -.6) return false; if (this.w.hit(x, y + .25, z, .12, e.h - .5)) { say('duvarRed'); return false; }
    if (this.w.hit(x, y - .45, z, .36, .5) || this.w.lad.some(l => x > l[0] - .4 && x < l[3] + .4 && z > l[2] - .4 && z < l[5] + .4 && y > l[1] - .3 && y < l[4] + 1.2) || dy < -.12) e.air = 0; else if ((e.air += dt) > 1.6) { say('havaRed'); return false; } say('hareket');
    e.bud -= d; if (dy > 0) e.up -= dy; return true;
  }

  /* --- olaylar --- */
  judge(c, e, ev, now) {
    const ty = ev[1], m = this.m, D = m.du; if (ty === 'e') { if (D && D.p === 0) e.early = D.n; return; } if (m.ph || D && D.p !== 1) return;
    if (ty === 's') {
      const wi = num(ev[3], 0, 5) | 0, id = WIDS[wi], w = Rules.w(m, id), slot = wi === 4 ? 1 : wi === 5 ? 2 : 0; e.shot = null; if (D && e.early === D.n && now - this.bell < DUEL.jam * 1000 - 150) return say('erken'); if (!e.alive && now - e.deadAt > 200) return say('atisOlu'); if (!Rules.canSlot(m, slot) || !slot && CLS[e.cls] !== id) return say('atisSilah');
      const R = e.rt[wi] || (e.rt[wi] = { n: 3, t: now, last: -1e9 }); R.n = Math.min(D ? 1.7 : 3, R.n + (now - R.t) / 1000 / (w.rate * .88)); R.t = now; if (R.n < 1) return say('atisHiz'); R.n--;
      if (w.mag) { let a = e.am[wi] ?? w.mag; const gap = (now - R.last) / 1000; a = w.single ? Math.min(w.mag, a + Math.floor(gap / (w.reload * .8))) : gap > w.reload * .8 ? w.mag : a; if (a < 1) return say('atisMermi'); e.am[wi] = a - 1; } R.last = now;
      const end = [num(ev[4], -200, 200), num(ev[5], -200, 200), num(ev[6], -200, 200)]; e.prot = 0; e.shot = { wi, t: now, end, n: 0, k: 0, left: ((w.pellets || 1) * w.dmg * (w.head || 1) * 1.02 + (w.back || 0)) * (w.body ? 1 + w.body + w.body * w.body : 1), hit: new Set() }; say('atis'); this.emit(c.id, [0, 's', e.idx, wi, ...end.map(r2), num(ev[7], 0, 1) | 0], c);
    } else if (ty === 'h') this.hit(c, e, ev, now);
    else if (ty === 'g') {
      if (!e.alive || !Rules.canDyn(m) || now - e.dynAt < WEP.dyn.cool * 930) return; const p = [3, 4, 5].map(i => num(ev[i], -60, 60)), v = [6, 7, 8].map(i => num(ev[i], -40, 40)); if (Math.hypot(p[0] - e.x, p[1] - e.y - 1.4, p[2] - e.z) > 3 || Math.hypot(...v) > 24) return;
      e.dynAt = now; e.prot = 0; e.nades.push({ t: now, p }); this.emit(c.id, [0, 'g', e.idx, ...p, ...v], c);
    } else if (ty === 'b') { const n = e.nades[0], p = [3, 4, 5].map(i => num(ev[i], -60, 60)); if (!n || now - n.t < 1700) return; e.nades.shift(); if (now - n.t > 6000 || Math.hypot(p[0] - n.p[0], p[2] - n.p[2]) > 42) return; e.blasts.push({ t: now, p, hit: new Set() }); if (e.blasts.length > 3) e.blasts.shift(); this.emit(c.id, [0, 'b', e.idx, ...p], c); }
  }
  hit(c, e, ev, now) {
    const T = this.ents.get(ev[3]), wi = num(ev[6], 0, 7) | 0; if (!T || !T.alive) return say('vurusOluHedef'); let fl = 0, dmg = num(ev[4], 0, 250), head = ev[5] ? 1 : 0; const K = [num(ev[7], -9, 9), num(ev[8], -1, 9), num(ev[9], -9, 9)];
    if (wi === 7) { if (T !== e) return; } else if (T.prot || T !== e && MODES[this.m.g].team && T.team === e.team || this.m.du && ![this.m.du.a, this.m.du.b].includes(T.gid)) return;
    else if (wi === 6) {
      const B = e.blasts.find(b => now - b.t < 500 && !b.hit.has(T.gid)); if (!B) return say('patlamaYok'); let ok = 0; for (const h of this.past(T, now)) { const d = Math.max(0, Math.hypot(h[1] - B.p[0], h[2] + h[4] * .5 - B.p[1], h[3] - B.p[2]) - 1.2); if (d < WEP.dyn.radius && (d < 1 || this.los([B.p[0], B.p[1] + .25, B.p[2]], h, 0) === 0)) ok = Math.max(ok, Rules.blastDmg(d, T === e)); }
      if (!ok) return say('patlamaRed'); say('patlama'); B.hit.add(T.gid); dmg = Math.min(dmg, ok); head = 0;
    } else {
      const S = e.shot, w = Rules.w(this.m, WIDS[wi]); if (!S || S.wi !== wi || now - S.t > 400 || S.hit.has(T.gid) || T === e) return say('vurusAtissiz'); const r = this.ray(e, T, S, w, now); if (!r) return say('vurusRed'); S.hit.add(T.gid); say('vurus'); if (head && !r.head) { head = 0; say('kafaRed'); }
      let cap = wi === 5 ? w.back : Rules.hitDmg(w, w.pellets ? 1 : head, Math.max(0, r.d - 1.5)) * (w.pellets || 1); if (r.k) { cap *= Math.pow(w.pen, r.k); fl = 16; say('tahta'); } if (S.n && w.body) { cap *= Math.pow(w.body, S.n); say('ikinciKisi'); } if (S.n > 2 && w.body) return; S.n++; cap = Math.min(cap, S.left); dmg = Math.min(dmg, Math.ceil(cap)); S.left -= dmg; for (let i = 0; i < 3; i++) K[i] = Math.max(-2.6, Math.min(2.6, K[i]));
    }
    if (dmg <= 0) return; T.hp -= dmg; T.hurt = now; T.by = e.gid; if (wi === 6) { T.bud += 9; T.up += 6; } T.air = 0; if (wi !== 7) this.emit(c.id, [0, 'h', e.idx, T.gid, Math.round(dmg), head, wi, ...K.map(r2)], c); if (T.hp <= 0) { if (e.shot && wi < 5 && ++e.shot.k > 1) fl |= 8; this.die(T, e, wi, head, fl); }
  }
  past(T, now) { const l = T.hist.filter(h => h[0] > now - TOL); return l.length ? l : [[now, T.x, T.y, T.z, T.h]]; }
  /* goz ile hedef arasindaki en az ince duvar sayisi (n: en cok kac), gorunmuyorsa -1 */
  los(o, h, n) { let b = -1; for (const k of [.92, .6, .25]) { const y = h[2] + h[4] * k, dx = h[1] - o[0], dz = h[3] - o[2], l = Math.hypot(dx, dz) || 1; for (const s of [0, .22, -.22]) { const q = this.w.thru(o, [h[1] - dz / l * s, y, h[3] + dx / l * s], n); if (q === 0) return 0; if (q > 0 && (b < 0 || q < b)) b = q; } } return b; }
  /* atis isini hedefin son 0,7 saniyedeki yerlerinden birine yeterince yakin mi, arada duvar var mi */
  ray(e, T, S, w, now) {
    const eyes = e.hist.slice(-4).map(h => [h[1], h[2] + h[4] - .16, h[3]]); if (!eyes.length) eyes.push([e.x, e.y + e.h - .16, e.z]); let best = null;
    for (const h of this.past(T, now).reverse()) for (const o of eyes.reverse()) {
      const d = Math.hypot(h[1] - o[0], h[2] + h[4] * .6 - o[1], h[3] - o[2]); if (w.range) { if (d > w.range + 1.3 || this.los(o, h, 0) < 0) continue; return { d, head: false, k: 0 }; }
      const v = [S.end[0] - o[0], S.end[1] - o[1], S.end[2] - o[2]], l = Math.hypot(...v) || 1, u = v.map(q => q / l), near = (y0, y1, x, z) => { let b = 9; for (let i = 0; i <= 6; i++) { const p = [x - o[0], y0 + (y1 - y0) * i / 6 - o[1], z - o[2]], t = Math.max(0, p[0] * u[0] + p[1] * u[1] + p[2] * u[2]); b = Math.min(b, Math.hypot(p[0] - u[0] * t, p[1] - u[1] * t, p[2] - u[2] * t)); } return b; };
      const a = near(h[2] + .1, h[2] + h[4] - .1, h[1], h[3]); if (a > .27 + .45 + (w.pellets ? .5 + d * .12 : 0) || best && best.k === 0 && best.head) continue; const k = this.los(o, h, w.thru || 1); if (k < 0) continue; const hd = near(h[2] + h[4] - .115, h[2] + h[4] - .115, h[1], h[3]) < .13 + .38 + (w.pellets ? .4 : 0); if (hd && !k) return { d, head: true, k: 0 }; if (!best || k < best.k || k === best.k && hd && !best.head) best = { d, head: hd, k };
    }
    return best;
  }
  die(T, K, wi, head, more = 0) {
    if (!T.alive) return; T.alive = false; T.hp = 0; T.deadAt = this.now; T.deadLi = T.li; T.d++; T.streak = 0; const far = Math.hypot(K.x - T.x, K.z - T.z) > 32 ? 4 : 0, fl = (head ? 1 : 0) | far | more;
    if (K !== T) { K.k++; K.streak++; const l = Rules.points(K, T, wi, fl, this.now / 1000); K.s += l.reduce((q, x) => q + x[1], 0); T.nem = K.gid; if (!K.bot) K.c.priv.push([K.c.id, [0, 'k', K.idx, T.gid, l, K.multi, K.streak]]); }
    this.emit(T.c.id, [0, 'd', T.idx, K.gid, wi, fl]);
  }
  kill0(e) { e.alive = false; e.deadLi = e.li; e.deadAt = -1e9; e.hp = 0; e.nades = []; e.blasts = []; e.shot = null; }

  /* --- oda komutlari --- */
  chat(c, m, now) {
    c.ct = Math.min(5, (c.ct ?? 5) + (now - (c.cl || 0)) / 1400); c.cl = now; if (c.ct < 1) return; c.ct--; const e = this.ents.get(c.id + ':0'); if (!e) return; const q = m.q === undefined ? -1 : num(m.q, -1, QUICK.length - 1) | 0, x = q >= 0 ? QUICK[q] : Rules.text(m.x, 120); if (!x) return;
    const T = MODES[this.m.g].team && (m.k || q >= 0 && QTEAM.has(q)) ? 1 : 0, o = { t: 'c', id: c.id, n: e.name, x, k: T, tm: e.team }; for (const d of this.set) { const f = this.ents.get(d.id + ':0'); if (!T || f && f.team === e.team) d.send(o); }
  }
  setup(c, m) { if (!this.priv || this.owner() !== c) return; const g = Rules.has(MODES, m.g) ? m.g : this.m.g, o = Rules.opt(m.o), mp = o.mp !== 'oyla' ? o.mp : this.m.mp, i = this.m.i % 9e5 + 1; this.m = Rules.fresh(g, o, mp); this.m.i = i; this.mS = ''; }
  kick(c, id) { if (!this.priv || this.owner() !== c) return; for (const d of this.set) if (d.id === id && d !== c) { if (d.cid) this.ban.add(d.cid); d.send({ t: 'kicked' }); this.del(d); } }

  /* --- saat: her adimda bir --- */
  tick(dt, now) {
    this.now = now; const L = this.list(), m = this.m;
    Rules.tick(m, dt, L, { votes: () => [...this.set].filter(c => !c.away).map(c => c.vote), award: (g, p, t) => { const e = this.ents.get(g); if (!e) return; e.s += p; if (!e.bot) e.c.priv.push([e.c.id, [0, 'w', e.idx, p, t]]); }, flip: () => { for (const e of this.ents.values()) { e.team ^= 1; this.kill0(e); } } }, true);
    if (m.i !== this.i) { this.i = m.i; this.du = 0; for (const e of this.ents.values()) { Object.assign(e, { k: 0, d: 0, s: 0, streak: 0, nem: null, dynAt: -1e9 }); this.kill0(e); } this.even(false); }
    if (m.du && m.du.p === 1 && this.dp !== 1) this.bell = now; this.dp = m.du ? m.du.p : ''; if (m.du && m.du.n !== this.du) { this.du = m.du.n; for (const e of this.ents.values()) this.kill0(e); }
    if (!m.ph) { for (const e of L) if (e.alive && e.hp < 100 && now - e.hurt > REGEN_WAIT * 1000) e.hp = Math.min(100, e.hp + REGEN * dt); this.even(true); }
  }
  /* takim dengesi: once botlar, insanlar yalniz mac basinda */
  even(botsOnly) { if (!MODES[this.m.g].team) return; const L = this.list(), n = [0, 0]; for (const e of L) n[e.team]++; if (Math.abs(n[0] - n[1]) < 2) return; const big = n[0] > n[1] ? 0 : 1, e = L.find(q => q.team === big && q.bot) || !botsOnly && L.filter(q => q.team === big).pop(); if (!e) return; e.team ^= 1; if (e.alive) { this.kill0(e); this.emit(e.c.id, [0, 'z', e.idx], null); } }

  /* --- yayin --- */
  flush(now) {
    const st = this.m, hs = this.host(), ow = this.owner(), m = { i: st.i, ph: st.ph, w: st.w, g: st.g, mp: st.mp, o: st.o, v: st.v, wt: st.wt, du: st.du && { n: st.du.n, a: st.du.a, b: st.du.b, p: st.du.p, l: st.du.l, sc: st.du.sc, q: st.du.q }, hs: st.hs && { ...st.hs, pr: Math.round(st.hs.pr * 25) / 25, dt: 0, cd: Math.ceil(st.hs.cd), ...(st.hs.c ? { x: 0, y: 0, z: 0 } : {}) }, h: hs ? hs.id : '', ow: ow ? ow.id : '' }, ms = JSON.stringify(m), sendM = ms !== this.mS || now - this.mT > 1000; if (sendM) { this.mS = ms; this.mT = now; m.r = r2(st.r); }
    const MS = sendM ? ',"m":' + JSON.stringify(m) : '', x = this.gone.length ? ',"x":' + JSON.stringify(this.gone) : '', l = [];
    for (const c of this.set) if (c.dirty && !c.away) { c.dirty = false; const E = []; for (const e of this.ents.values()) if (e.c === c) E.push([e.idx, r2(e.x), r2(e.y), r2(e.z), e.yaw, e.pitch, e.alive ? e.fl & 0xF6 | 1 | (e.prot ? 8 : 0) : 0, Math.ceil(e.hp), e.slot, e.cls, e.k, e.d, e.s, e.streak, e.team, e.look, e.name]); l.push([c, JSON.stringify([c.id, { t: c.t, e: E }])]); }
    const ev = this.ev.map(q => [q[2], JSON.stringify([q[0], q[1]])]); this.ev = []; this.gone = [];
    for (const c of this.set) {
      const y = []; for (const e of this.ents.values()) if (e.c === c) y.push([e.idx, e.alive ? Math.ceil(e.hp) : 0, e.li, e.k, e.d, e.s, e.streak, e.team]); let ys = JSON.stringify(y); if (ys === c.yS) ys = ''; else c.yS = ys; const o = l.filter(q => q[0] !== c).map(q => q[1]), v = ev.filter(q => q[0] !== c).map(q => q[1]); if (c.priv.length) { for (const q of c.priv) v.push(JSON.stringify(q)); c.priv = []; }
      if (o.length || v.length || x || MS || ys) c.send('{"t":"s","l":[' + o.join(',') + ']' + (v.length ? ',"v":[' + v.join(',') + ']' : '') + (ys ? ',"y":' + ys : '') + x + MS + '}');
    }
  }
}
module.exports = { Room, MAX_ROOM: MAXH };
