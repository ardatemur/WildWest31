'use strict';
/* ALTIPATLAR - ortak kurallar: hem tarayici hem sunucu (server.js / hakem.js) bu dosyayi kullanir.
   Silah degerleri, modlar, mac akisi, oylama, duello, soygun, carpisma. Dengeyi buradan degistir. */

/* hip/aim: sacilma (radyan), kick: tepme, zoom: nisan yaklastirmasi */
const WEP = {
  twin:   { n: 'Çift Altıpatlar', mag: 12, dmg: 33, head: 2.2, rate: .16, hip: .024, aim: .010, reload: 2.2, kick: .030, zoom: 1.12, w: 1 },
  win:    { n: 'Winchester 1873', mag: 12, dmg: 58, head: 2.2, rate: .55, hip: .018, aim: 0, reload: .36, single: 1, kick: .036, zoom: 1.4, w: .97 },
  sharps: { n: 'Sharps 1874', mag: 1, dmg: 118, head: 2, rate: .4, hip: .050, aim: 0, reload: 1.65, kick: .085, zoom: 4.2, scope: 1, w: .92 },
  coach:  { n: 'Çifte', mag: 2, dmg: 14, head: 1.3, pellets: 10, rate: .28, hip: .052, aim: .042, reload: 1.7, kick: .075, zoom: 1.12, fall: 21, w: .97 },
  colt:   { n: 'Altıpatlar', mag: 6, dmg: 47, head: 2.6, rate: .29, hip: .016, aim: 0, reload: .34, single: 1, kick: .046, zoom: 1.25, w: 1.02 },
  knife:  { n: 'Bowie bıçağı', mag: 0, dmg: 62, back: 120, rate: .50, range: 2.3, w: 1.06 },
  dyn:    { n: 'Dinamit', dmg: 135, radius: 6.5, fuse: 2.2, cool: 14 }
};
const WIDS = ['twin', 'win', 'sharps', 'coach', 'colt', 'knife', 'dyn'], CLS = ['twin', 'win', 'sharps', 'coach'];
const TEAM = ['Kanun', 'Haydutlar'], MATCH = 420, BREAK = 14, REGEN = 9, REGEN_WAIT = 7, RESPAWN = 2.6;
/* goal: bitis hedefi, fill: herkese acik odada botla tamamlanan sayi, cap: herkese acik odanin kisi siniri */
const MODES = {
  ffa:    { n: 'Deathmatch', s: 'Herkes tek başına', goal: 3000, u: 'puan', fill: 6, cap: 8, team: 0, time: 420 },
  tdm:    { n: 'Takım Savaşı', s: 'Kanun, Haydutlara karşı', goal: 6000, u: 'puan', fill: 8, cap: 8, team: 1, time: 420 },
  soygun: { n: 'Banka Soygunu', s: 'Kasayı aç, altını kaçır', goal: 3, u: 'soygun', fill: 8, cap: 8, team: 1, time: 480 },
  duello: { n: 'Öğlen Düellosu', s: 'Bire bir, çan çalınca çek', goal: 5, u: 'raunt', fill: 2, cap: 2, team: 0, time: 600 }
};
/* safe: kasa, out: kacis yeri, duel: iki dovuscunun yeri [x, z, bakis] */
const MAPS = {
  kasaba:   { n: 'Tozluk', s: 'Kasaba sokakları ve çatılar', safe: [9.1, .3, -13.1], out: [-38.5, 0, .5], duel: [[-13.5, -2.3, -Math.PI / 2], [4.6, -2.3, Math.PI / 2]] },
  istasyon: { n: 'Kartal İstasyonu', s: 'Tren, peron ve depolar', safe: [-14.5, 1.05, -2], out: [37, 0, 24], duel: [[-9.5, -9.6, -Math.PI / 2], [9, -9.6, Math.PI / 2]] },
  maden:    { n: 'Kızıl Maden', s: 'Kanyon, tünel ve köprüler', safe: [-32.6, .3, 15], out: [38.5, 0, -6], duel: [[-10, 9.8, -Math.PI / 2], [8.5, 9.8, Math.PI / 2]] }
};
const MAPK = Object.keys(MAPS);
const WSET = { hepsi: 'Hepsi', colt: 'Sadece altıpatlar', twin: 'Sadece çift altıpatlar', win: 'Sadece Winchester', sharps: 'Sadece Sharps', coach: 'Sadece çifte', knife: 'Sadece bıçak' };
const QUICK = ['Güzel atış!', 'Buraya gelin!', 'Yardım edin!', 'Dikkat, arkanda!', 'Altın bende, koruyun!', 'Teşekkürler', 'Özür dilerim', 'İyi oyundu'];
const QTEAM = new Set([1, 2, 3, 4]); // bu hazir mesajlar takim modlarinda yalniz takima gider

const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); // '__proto__' gibi adlar gecmesin
const Rules = {
  has,
  num: (v, a = -1e4, b = 1e4) => typeof v === 'number' && isFinite(v) ? v < a ? a : v > b ? b : v : 0,
  /* oda ayarlari: disaridan gelen her sey burada temizlenir */
  opt(o, mode) {
    o = o && typeof o === 'object' ? o : {}; const n = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? Math.round(v < a ? a : v > b ? b : v) : d;
    return { mp: has(MAPS, o.mp) ? o.mp : 'oyla', sn: n(o.sn, 0, 1200, 0), g: n(o.g, 0, 20000, 0), w: has(WSET, o.w) ? o.w : 'hepsi', b: n(o.b, 0, 9, 0), dy: o.dy === 0 || o.dy === false ? 0 : 1 };
  },
  goal: m => m.o.g || MODES[m.g].goal,
  time: m => m.o.sn || MODES[m.g].time,
  /* silah kisiti: yuva 0 ana silah, 1 altipatlar, 2 bicak */
  canSlot(m, s) { const w = m.o.w; if (m.g === 'duello' && w === 'hepsi') return s === 1; return w === 'hepsi' || s === 2 || (w === 'colt' ? s === 1 : w === 'knife' ? false : s === 0); },
  firstSlot(m) { return this.canSlot(m, 0) ? 0 : this.canSlot(m, 1) ? 1 : 2; },
  forceCls(m) { return CLS.indexOf(m.o.w); },
  canDyn: m => m.o.dy && m.g !== 'duello' && m.o.w === 'hepsi',
  /* host kac bot koymali */
  bots(m, hum, pub) { if (m.g === 'duello') return hum < 2 && (pub || m.o.b) ? 1 : 0; return pub ? Math.max(0, MODES[m.g].fill - hum) : Math.min(m.o.b, 10 - hum); },
  fresh(g, o, mp) { const m = { i: 1 + (Math.random() * 9e5 | 0), r: 0, ph: 0, w: '', g, mp: mp || (has(MAPS, o.mp) ? o.mp : MAPK[Math.random() * MAPK.length | 0]), o, v: [0, 0, 0], du: null, hs: null, wt: 0 }; this.setup(m); return m; },
  setup(m) {
    m.r = this.time(m); m.ph = 0; m.w = ''; m.v = [0, 0, 0]; m.wt = 0; m.hs = m.g === 'soygun' ? { h: 0, p: 0, pr: 0, c: '', x: 0, y: 0, z: 0, dt: 0, cd: 4, sc: [0, 0] } : null;
    m.du = m.g === 'duello' ? { n: 0, a: '', b: '', p: 'w', t: 0, l: '', sc: {}, q: [] } : null;
  },
  next(m) { // yeni mac: oylanan ya da sabit harita
    if (m.o.mp === 'oyla') { const hi = Math.max(...m.v), c = hi > 0 ? MAPK.filter((_, i) => m.v[i] === hi) : MAPK.filter(k => k !== m.mp); m.mp = c[Math.random() * c.length | 0]; } else m.mp = m.o.mp;
    m.i = m.i % 9e5 + 1; this.setup(m);
  },
  scores(ents) { const t = [0, 0]; for (const e of ents) t[e.team] += e.s; return t; },
  rank(m, ents) { const w = m.du ? m.du.sc : null; return [...ents].sort((a, b) => (w ? (w[b.gid] || 0) - (w[a.gid] || 0) : 0) || b.s - a.s || b.k - a.k || a.d - b.d); },
  end(m, w) { m.ph = 1; m.r = BREAK; m.w = w; },
  /* Oldurme puani: [etiket, puan] listesi. K.multi, multiT, nem alanlarini gunceller (now: saniye) */
  points(K, v, wi, fl, now) {
    K.multi = now - K.multiT < 4.5 ? K.multi + 1 : 1; K.multiT = now; const l = [['VURDUN', 100]]; if (fl & 1) l.push(['Kafadan', 50]); if (fl & 4) l.push(['Uzun menzil', 25]); if (wi === 5) l.push(['Bıçak', 50]);
    if (K.multi > 1) l.push([['', '', 'İkili', 'Üçlü', 'Dörtlü'][K.multi] || 'Katliam', 25 * Math.min(K.multi, 5)]); if (v.gid === K.nem) { l.push(['İntikam', 25]); K.nem = null; } return l;
  },
  /* Hasar: tek atisin bir hedefe verebilecegi (menzil dususuyle) */
  hitDmg(w, head, dist) { return w.dmg * (head ? w.head : 1) * (w.fall ? Math.max(.12, Math.min(1, 1.25 - dist / w.fall)) : 1); },
  blastDmg(d, self) { const W = WEP.dyn, f = 1 - d / W.radius; return f <= 0 ? 0 : W.dmg * Math.pow(f, .8) * (self ? .8 : 1); },

  /* Mac saati ve mod kurallari. ents: [{gid, name, bot, team, alive, x, y, z, s, k, d, hp}]
     api: { award(gid, puan, etiket), flip(), votes() -> [harita sirasi, ...] }. clock: sureyi de ilerlet */
  tick(m, dt, ents, api, clock) {
    if (clock) m.r = Math.max(0, m.r - dt);
    if (m.ph) { const v = [0, 0, 0]; for (const q of api.votes()) if (q >= 0 && q < 3) v[q]++; m.v = v; if (m.r <= 0) this.next(m); return; }
    m.wt = ents.length < 2 ? 1 : 0; if (m.wt) m.r = this.time(m);
    if (m.du) return this.duel(m, dt, ents); if (m.hs) return this.heist(m, dt, ents, api);
    const g = this.goal(m); if (m.g === 'tdm') { const t = this.scores(ents); if (Math.max(...t) >= g || m.r <= 0) this.end(m, t[0] === t[1] ? 'Berabere' : TEAM[t[0] > t[1] ? 0 : 1] + ' kazandı'); }
    else { const a = this.rank(m, ents)[0]; if (a && a.s >= g || m.r <= 0) this.end(m, (a ? a.name : '?') + ' kazandı'); }
  },
  /* duello: p 'w' es bekle, 0 hazir ol, 1 atis serbest, 2 raunt bitti */
  duel(m, dt, ents) {
    const D = m.du, by = new Map(ents.map(e => [e.gid, e])); D.q = D.q.filter(g => by.has(g)); for (const e of ents) if (!D.q.includes(e.gid)) D.q.push(e.gid); for (const g in D.sc) if (!by.has(g)) delete D.sc[g];
    const A = by.get(D.a), B = by.get(D.b), pair = () => { if (D.q.length < 2) { D.p = 'w'; D.a = D.b = ''; return; } D.a = D.q[0]; D.b = D.q[1]; D.n++; D.p = 0; D.l = ''; D.t = 3 + Math.random() * 3.5; D.w8 = 0; };
    if (D.p === 'w') { if (D.q.length > 1) pair(); return; } if (!A || !B) return pair(); D.t -= dt;
    if (D.p === 0) { if (D.t <= 0) { if (A.alive && B.alive) { D.p = 1; D.t = 30; } else if ((D.w8 += dt) > 4) pair(); else D.t = .5; } }
    else if (D.p === 1) {
      const a = A.alive, b = B.alive; if (a && b && D.t > 0) return; const W = a && !b ? A : b && !a ? B : a && b && Math.abs(A.hp - B.hp) > 1 ? A.hp > B.hp ? A : B : null, L = W === A ? B : A;
      D.p = 2; D.t = 3.2; D.l = W ? W.gid : '-'; if (W) { D.sc[W.gid] = (D.sc[W.gid] || 0) + 1; D.q = [W.gid, ...D.q.filter(g => g !== W.gid && g !== L.gid), L.gid]; if (D.sc[W.gid] >= this.goal(m)) return this.end(m, W.name + ' düelloyu kazandı'); } else if (D.q.length > 2) D.q = [...D.q.slice(2), D.q[0], D.q[1]];
    } else if (D.t <= 0) { if (m.r <= 0) { const w = this.rank(m, ents)[0]; return this.end(m, (w ? w.name : '?') + ' düelloyu kazandı'); } pair(); }
  },
  /* soygun: takim 1 her zaman soyguncu; yarida taraflar degisir. sc[ekip], ekip = takim ^ yari. p 0 kasa kapali, 1 altin disarida */
  heist(m, dt, ents, api) {
    const H = m.hs, M = MAPS[m.mp], near = (e, p, r) => e.alive && Math.hypot(e.x - p[0], e.z - p[2]) < r && Math.abs(e.y - p[1]) < 1.9, g = this.goal(m), rob = 1 ^ H.h, reset = cd => { H.p = 0; H.pr = 0; H.c = ''; H.cd = cd; };
    const win = () => { const [a, b] = H.sc, s = a > b ? 0 : 1; this.end(m, a === b ? 'Berabere, ' + a + '-' + b : TEAM[s ^ H.h] + ' kazandı, ' + Math.max(a, b) + '-' + Math.min(a, b)); };
    if (m.wt) return; if (H.h === 0 && (m.r <= this.time(m) / 2 || H.sc[rob] >= g)) { m.r = Math.min(m.r, this.time(m) / 2); reset(5); H.h = 1; api.flip(); return; } if (m.r <= 0) return win();
    if (H.p === 0) {
      if (H.cd > 0) { H.cd = Math.max(0, H.cd - dt); return; } let r = 0, l = 0, who = null; for (const e of ents) if (near(e, M.safe, 2.5)) { if (e.team) { r++; who = who || e; } else l++; }
      if (r && !l) H.pr = Math.min(1, H.pr + dt / 9 * (1 + .4 * (Math.min(r, 3) - 1))); else if (!r) H.pr = Math.max(0, H.pr - dt / 30);
      if (H.pr >= 1) { H.p = 1; H.c = ''; [H.x, H.y, H.z] = M.safe; H.dt = 25; api.award(who.gid, 150, 'Kasa açıldı'); } return;
    }
    if (H.c) {
      const e = ents.find(q => q.gid === H.c); if (!e || !e.alive || !e.team) { H.c = ''; H.dt = 20; return; } H.x = Math.round(e.x * 100) / 100; H.y = Math.round(e.y * 100) / 100; H.z = Math.round(e.z * 100) / 100;
      if (near(e, M.out, 2.8)) { H.sc[rob]++; api.award(e.gid, 500, 'Altın kaçırıldı'); for (const q of ents) if (q.team && q !== e) api.award(q.gid, 100, 'Soygun başarılı'); reset(6); if (H.h && (H.sc[rob] >= g || H.sc[rob] > H.sc[rob ^ 1])) win(); } return;
    }
    H.dt -= dt; const p = [H.x, H.y, H.z], a = ents.find(e => e.team && near(e, p, 1.4)); if (a) { H.c = a.gid; return; } const b = ents.find(e => !e.team && near(e, p, 1.4)); if (b) { api.award(b.gid, 150, 'Altın kurtarıldı'); return reset(5); } if (H.dt <= 0) reset(5);
  },
  /* oyun disi metin temizligi */
  text: (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
};

/* ---- kutu dunyasi: carpisma ve isin. W = { boxes, grid } ---- */
function geo(W) {
  W.index = () => { W.grid = new Map(); for (const b of W.boxes) for (let i = Math.floor(b.x0 / 4); i <= Math.floor(b.x1 / 4); i++) for (let j = Math.floor(b.z0 / 4); j <= Math.floor(b.z1 / 4); j++) { const k = i * 1000 + j; let a = W.grid.get(k); if (!a) W.grid.set(k, a = []); a.push(b); } };
  W.near = (x, z, r, fn) => { const a = Math.floor((x - r) / 4), b = Math.floor((x + r) / 4), c = Math.floor((z - r) / 4), d = Math.floor((z + r) / 4); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const g = W.grid.get(i * 1000 + j); if (g) for (let k = 0; k < g.length; k++) if (fn(g[k])) return g[k]; } return null; };
  W.hit = (x, y, z, r, h) => W.near(x, z, r, b => x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y + h > b.y0 && y < b.y1);
  W.free = (x, y, z, r, h) => !W.hit(x, y, z, r, h);
  W.ray = (ox, oy, oz, dx, dy, dz, max) => {
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let best = max, bb = null;
    for (const b of W.boxes) {
      let a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, t0 = a < c ? a : c, t1 = a < c ? c : a;
      a = (b.y0 - oy) * iy; c = (b.y1 - oy) * iy; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      a = (b.z0 - oz) * iz; c = (b.z1 - oz) * iz; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c;
      if (t0 > t1 || t1 < 0 || t0 >= best || t0 < 0) continue; best = t0; bb = b;
    }
    if (!bb) return { t: max, box: null, n: [0, 1, 0] };
    const x = ox + dx * best, y = oy + dy * best, z = oz + dz * best, e = .004; let n = [0, 1, 0];
    if (Math.abs(x - bb.x0) < e) n = [-1, 0, 0]; else if (Math.abs(x - bb.x1) < e) n = [1, 0, 0]; else if (Math.abs(z - bb.z0) < e) n = [0, 0, -1]; else if (Math.abs(z - bb.z1) < e) n = [0, 0, 1]; else if (Math.abs(y - bb.y0) < e) n = [0, -1, 0];
    return { t: best, box: bb, n };
  };
  W.sees = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz) || 1; return W.ray(a[0], a[1], a[2], dx / d, dy / d, dz / d, d).t >= d - .01; };
  return W;
}
if (typeof module !== 'undefined') module.exports = { WEP, WIDS, CLS, TEAM, MATCH, BREAK, REGEN, REGEN_WAIT, RESPAWN, MODES, MAPS, MAPK, WSET, QUICK, QTEAM, Rules, geo };
