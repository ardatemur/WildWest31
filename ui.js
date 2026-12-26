'use strict';
/* ALTIPATLAR - menu, HUD ve girdi */
const $ = i => document.getElementById(i);
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };
const INFO = { twin: ['Yakın-orta mesafe', 'İki elde 12 mermi'], win: ['Her mesafe', 'Kollu tüfek, 12 fişek'], sharps: ['Uzak mesafe', 'Tek kurşun, dürbünlü'], coach: ['Dip dibe', 'İki namlu, saçma'] };

const icons = {};
function icon(id, flat) { // silah modelini yandan 2B cizer
  const key = id + (flat || ''); let src = icons[key];
  if (!src) {
    src = document.createElement('canvas'); src.width = 60; src.height = 60;
    if (GUN[id]) {
      const g = GUN[id], tr = [], add = (k, dx, dy, dz) => { const m = MODELS[k]; mdl(k); const D = new DataView(m.raw.buffer), P = i => { const o = i * 16; return [D.getUint16(o, true) / 65535 * m.o[3] + m.o[0] + dx, D.getUint16(o + 2, true) / 65535 * m.o[3] + m.o[1] + dy, D.getUint16(o + 4, true) / 65535 * m.o[3] + m.o[2] + dz, D.getInt8(o + 6) / 127, D.getInt8(o + 7) / 127, m.raw[o + 11]]; }; for (let i = 0; i < m.nt; i++) { const q = [0, 1, 2].map(j => P(D.getUint16(m.nv * 16 + (i * 3 + j) * 2, true))); if (q[0][3] + q[1][3] + q[2][3] > -.1) tr.push(q); } };
      add(g.m, 0, 0, 0); if (g.drum) add('tambur', ...g.drum); if (g.lever) add(g.lever, 0, 0, 0); if (id === 'twin') { add(g.m, -.2, .05, -.33); add('tambur', g.drum[0] - .2, g.drum[1] + .05, g.drum[2] - .33); }
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const t of tr) for (const p of t) { a = Math.min(a, -p[2]); b = Math.max(b, -p[2]); c = Math.min(c, -p[1]); d = Math.max(d, -p[1]); } tr.sort((p, q) => p[0][0] + p[1][0] + p[2][0] - q[0][0] - q[1][0] - q[2][0]); const H = 150, k = (H - 8) / (d - c); src.width = Math.ceil((b - a) * k + 8); src.height = H; const x = src.getContext('2d'); x.lineWidth = .8;
      for (const t of tr) { const s = t[0][5] * 3, l = .35 + .95 * Math.max(0, (t[0][4] + t[1][4] + t[2][4]) / 3) + .35 * Math.max(0, (t[0][3] + t[1][3] + t[2][3]) / 3); x.fillStyle = x.strokeStyle = flat || `rgb(${[0, 1, 2].map(i => Math.min(255, Math.pow(g.p[s + i] * l * 1.5, 1 / 2.2) * 255) | 0)})`; x.beginPath(); t.forEach((p, i) => x[i ? 'lineTo' : 'moveTo']((-p[2] - a) * k + 4, (-p[1] - c) * k + 4)); x.closePath(); x.fill(); x.stroke(); }
    }
    icons[key] = src;
  }
  const o = document.createElement('canvas'); o.width = src.width; o.height = src.height; o.getContext('2d').drawImage(src, 0, 0); o.setAttribute('aria-hidden', 'true'); return o;
}

const UI = {
  tags: new Map(), dmgs: [], dirs: [], timers: {}, hudT: 0,
  screen(n) { $('menu').hidden = n !== 'menu'; $('hud').hidden = n !== 'game'; $('wait').hidden = n !== 'join'; $('pause').hidden = true; if (n === 'menu') { unlock(); this.stat(); $('board').hidden = true; $('dead').hidden = true; } this.clear(); Snd.playMusic(n === 'menu' && +S.music); if (n === 'game' && !In.locked) this.pause(true); },
  clear() { for (const t of this.tags.values()) t.remove(); this.tags.clear(); $('feed').textContent = ''; $('pop').textContent = ''; for (const d of this.dmgs) d.e.remove(); this.dmgs = []; },
  pause(on) { if (G.state !== 'play') return; $('pause').hidden = !on; if (on) { In.k = {}; In.l = In.r = 0; const r = G.room && G.room.name; $('room').textContent = (G.fps ? 'Şu an saniyede ' + Math.round(G.fps) + ' kare. ' : '') + (!r ? 'Botlarla oyun, ' + MODES[G.mode].n : r.startsWith('oz-') ? 'Özel oda kodu: ' + r.slice(3) + ', ' + MODES[G.mode].n : 'Online oda: ' + MODES[G.mode].n + ' ' + r.split('-')[1]); $('inv2').hidden = !(r && r.startsWith('oz-')); $('go2').focus(); } },
  toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(this.timers.t); this.timers.t = setTimeout(() => e.hidden = true, 4200); },
  stat() {
    const e = $('stat'); e.textContent = ''; const go = $('go');
    if (Net.kind && Net.ready) { const n = Net.total(), c = Net.counts(), pl = Object.values(c).reduce((a, b) => a + b, 0); e.append(el('b', n > 1 ? n + ' kişi çevrimiçi' : 'Şu an bir tek sen varsın'), document.createTextNode(pl ? ', ' + pl + ' kişi maçta' : '. Boş yerleri botlar doldurur')); go.disabled = false; }
    else e.textContent = Net.status === 'yok' ? 'Bu görünümde online bağlantı yok. Botlarla oynayabilirsin.' : 'Kasabaya bağlanılıyor…';
  },
  ann(t, s, d = 2) { const e = $('ann'); e.textContent = t; if (s) e.append(el('small', s)); e.getAnimations().forEach(a => a.cancel()); e.animate([{ opacity: 0, transform: 'translateX(-50%) scale(1.5)' }, { opacity: 1, transform: 'translateX(-50%)', offset: .1 }, { opacity: 1, transform: 'translateX(-50%)', offset: .8 }, { opacity: 0, transform: 'translateX(-50%)' }], d * 1000); },
  round() { $('board').hidden = true; this.ann(MODES[G.mode].n, G.mode === 'tdm' ? 'Tarafın: ' + TEAM[G.me ? G.me.team : 0] + '. İlk ' + MODES.tdm.goal + ' puan kazanır' : 'İlk ' + MODES.ffa.goal + ' puan kazanır', 2.6); },
  end() { this.board(true); Snd.play('bell', null, .7); $('dead').hidden = true; },
  note(t) { const d = el('div', t); $('feed').append(d); setTimeout(() => d.remove(), 5000); },
  nm(e) { return el('span', e.name, G.mode === 'tdm' ? 'n' + e.team : ''); },
  feed(K, v, w, head) { const d = el('div', undefined, K === G.me || v === G.me ? 'me' : ''); if (K && K !== v) d.append(this.nm(K)); if (w === 'fall') d.append(el('span', 'düştü')); else d.append(icon(w, '#fff0cf')); if (head) d.append(el('b', 'kafadan')); d.append(this.nm(v)); const f = $('feed'); f.append(d); while (f.children.length > 6) f.firstChild.remove(); setTimeout(() => d.remove(), 5500); },
  hit(head, t, dmg, p) {
    Snd.play(head ? 'head' : 'hit'); const h = $('hm'); h.setAttribute('stroke', head ? '#ffc93c' : '#fff'); h.getAnimations().forEach(a => a.cancel()); const z = (head ? 1.7 : 1.15) + clamp(dmg / 120, 0, .5); h.animate([{ opacity: 1, transform: `scale(${z})` }, { opacity: 1, transform: 'scale(.95)', offset: .35 }, { opacity: 0, transform: 'scale(.85)' }], head ? 380 : 290);
  },
  hurt(a) { const e = el('div', undefined, 'dir'); $('dirs').append(e); this.dirs.push({ e, a, t: 0 }); $('hurt').animate([{ opacity: .55 }, { opacity: 0 }], 420); },
  killed(v, l, multi, streak) {
    { const h = $('hm'); h.setAttribute('stroke', '#ef4b2d'); h.getAnimations().forEach(a => a.cancel()); h.animate([{ opacity: 1, transform: 'scale(2.1) rotate(0deg)' }, { opacity: 1, transform: 'scale(1.15)', offset: .3 }, { opacity: 0, transform: 'scale(1)' }], 520); }
    const p = $('pop'); p.textContent = ''; p.append(el('b', '+' + l.reduce((a, x) => a + x[1], 0))); const d = el('div', 'Vurdun: ' + v.name); p.append(d); for (const [n, s] of l.slice(1)) p.append(el('div', n + ' +' + s)); p.getAnimations().forEach(a => a.cancel()); p.animate([{ opacity: 0, transform: 'translate(-50%,14px)' }, { opacity: 1, transform: 'translate(-50%,0)', offset: .08 }, { opacity: 1, transform: 'translate(-50%,0)', offset: .75 }, { opacity: 0, transform: 'translate(-50%,-10px)' }], { duration: 1900, fill: 'forwards' });
    if (multi > 1) this.ann(['', '', 'İkili vuruş', 'Üçlü vuruş', 'Dörtlü vuruş'][multi] || 'Katliam', '', 1.4); else if (streak % 5 === 0) this.ann(streak + ' seri', 'Kimse durduramıyor', 1.6);
  },
  dead(K, w, head) { const d = $('dead'); d.hidden = K === null && !w; if (d.hidden) return; d.textContent = ''; if (K) { d.append(el('span', head ? 'Seni kafadan vurdu' : 'Seni vurdu'), el('b', K.name), el('span', WEP[w].n + ', canı ' + Math.ceil(K.hp))); } else if (w === 'fall') d.append(el('b', 'Yüksekten düştün'), el('span', 'Merdiveni kullan')); else d.append(el('b', 'Kendi dinamitin'), el('span', 'Biraz uzağa at')); },
  board(on, ph) {
    const b = $('board'); b.hidden = !on; if (!on) return; b.textContent = ''; const t = scores(); b.append(el('h2', G.m.ph ? G.m.w || 'Maç bitti' : MODES[G.mode].n), el('p', G.m.ph ? 'Yeni maç ' + Math.ceil(G.m.r) + ' saniye sonra' : G.mode === 'tdm' ? TEAM[0] + ' ' + t[0] + ', ' + TEAM[1] + ' ' + t[1] : 'Hedef ' + MODES[G.mode].goal + ' puan'));
    const T = el('table'), h = el('tr'); for (const x of ['Oyuncu', 'Puan', 'Vuruş', 'Ölüm']) h.append(el('th', x)); const H = el('thead'), B = el('tbody'); H.append(h); for (const e of ranked().slice(0, 12)) { const r = el('tr', undefined, (G.mode === 'tdm' ? 't' + e.team : '') + (e === G.me ? ' me' : '')); for (const x of [e.name + (e.bot ? ' (bot)' : ''), e.s, e.k, e.d]) r.append(el('td', x)); B.append(r); } T.append(H, B); b.append(T);
  },
  drum(n, m, id) { // mermi gostergesi: donen tambur ya da fisek dizisi
    const s = $('cyl'); let h = ''; if (id === 'win') { for (let i = 0; i < 12; i++) { const x = (i % 6 - 2.5) * 16, y = i < 6 ? -26 : 26, f = i < n; h += `<path d="M${x - 5.5} ${y + 20}V${y - 8}Q${x} ${y - 28} ${x + 5.5} ${y - 8}V${y + 20}Z" fill="${f ? '#e2a93f' : '#0e2a2e'}"/>`; } } else if (m === 6 || m === 12) { const k = m === 12 ? 12 : 6, R0 = k === 12 ? 35 : 29, r = k === 12 ? 7.4 : 11.5; h += `<circle r="49" fill="#0e2a2e"/><circle r="47" fill="none" stroke="#fff0cf" stroke-width="3"/>`; for (let i = 0; i < k; i++) { const a = i / k * TAU - Math.PI / 2, x = Math.cos(a) * R0, y = Math.sin(a) * R0, f = i < n; h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${f ? '#e2a93f' : '#07191c'}"/>` + (f ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r * .42}" fill="#8a5a18"/>` : ''); } h += `<circle r="6" fill="#fff0cf"/>`; }
    else for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * 34; h += `<path d="M${x - 12} 40V-22Q${x} -52 ${x + 12} -22V40Z" fill="${i < n ? m === 1 ? '#e2a93f' : '#c93a22' : '#0e2a2e'}"/><rect x="${x - 14}" y="28" width="28" height="14" fill="${i < n ? '#e2a93f' : '#1c4448'}"/>`; } s.innerHTML = h;
  },
  tick(dt) {
    if (G.state !== 'play' || !G.me) return; const me = G.me, id = wid(me), w = WEP[id], W = innerWidth, H = innerHeight, set = (e, k, v) => { if (e[k] !== v) e[k] = v; };
    const sc = $('scope'), so = w.scope && V.ads > .82 && me.alive; sc.style.opacity = so ? 1 : 0; const cr = $('cross'); cr.style.opacity = me.alive && !me.lad && !so ? me.sprint ? .25 : 1 : 0; for (let i = 1; i < 5; i++) cr.children[i].style.visibility = V.ads > .5 ? 'hidden' : ''; this.gap = damp(this.gap || 8, spreadOf(me) / Math.tan(G.cam.fov / 2) * H / 2 + 3 + me.kick * 6, 14, dt); const gap = this.gap, L = 8; me.kick = Math.max(0, me.kick - dt * 7);
    const q = cr.children; q[1].style.cssText = `left:-1px;top:${-gap - L}px;width:2px;height:${L}px`; q[2].style.cssText = `left:-1px;top:${gap}px;width:2px;height:${L}px`; q[3].style.cssText = `top:-1px;left:${-gap - L}px;height:2px;width:${L}px`; q[4].style.cssText = `top:-1px;left:${gap}px;height:2px;width:${L}px`;
    this.dirs = this.dirs.filter(d => { d.t += dt; if (d.t > 1.1) { d.e.remove(); return false; } d.e.style.transform = `rotate(${-angDiff(In.yaw, d.a)}rad)`; d.e.style.opacity = 1 - d.t / 1.1; return true; });
    this.dmgs = this.dmgs.filter(d => { d.t += dt; const p = R.project(d.p[0], d.p[1] + d.t * .9, d.p[2]); if (d.t > .75) { d.e.remove(); return false; } d.e.style.transform = p ? `translate(${p[0] * W}px,${p[1] * H}px) translate(-50%,-50%)` : 'translate(-999px,0)'; d.e.style.opacity = 1 - d.t; return true; });
    this.tagT = (this.tagT || 0) - dt; const chk = this.tagT <= 0; if (chk) this.tagT = .12; const c = G.cam; // isimler: yalniz gorunenler
    for (const e of G.ents.values()) { if (e === me) continue; const mate = G.mode === 'tdm' && e.team === me.team, d = Math.hypot(e.rx - c.x, e.rz - c.z); if (chk) e.vis = e.alive && (mate || d < 26 && Math.abs(angDiff(In.yaw, Math.atan2(c.x - e.rx, c.z - e.rz))) < .10 && World.sees([c.x, c.y, c.z], [e.rx, e.ry + e.h * .85, e.rz])); let t = this.tags.get(e.gid); const p = e.vis && e.alive && R.project(e.rx, e.ry + e.h + .5, e.rz); if (!p) { if (t) t.style.opacity = 0; continue; } if (!t) { t = el('div', undefined, 'tag'); t.append(el('span'), el('i')); t.lastChild.append(el('u')); $('tags').append(t); this.tags.set(e.gid, t); } t.style.opacity = so && !mate ? .0 : 1; t.style.color = G.mode === 'tdm' ? mate ? '#8fd4ff' : '#ff9c84' : '#fff0cf'; if (G.mode === 'tdm' && me.team === 1) t.style.color = mate ? '#8fd4ff' : '#ff9c84'; set(t.firstChild, 'textContent', e.name); t.lastChild.firstChild.style.width = e.hp + '%'; t.style.transform = `translate(${p[0] * W}px,${p[1] * H}px) translate(-50%,-100%) scale(${clamp(1.15 - d / 70, .6, 1)})`; }
    if (chk) for (const [k, t] of this.tags) if (!G.ents.has(k)) { t.remove(); this.tags.delete(k); }
    this.hudT -= dt; if (this.hudT > 0) return; this.hudT = .06; { const l = $('lob'), on = priv() && G.ents.size < 2; if (l.hidden === on) { l.hidden = !on; l.textContent = ''; if (on) l.append(el('b', 'Oda kodu: ' + G.room.name.slice(3)), el('span', 'Arkadaşların bekleniyor. Davet etmek için Esc')); } }
    const hp = $('hp'); set(hp.children[1], 'textContent', String(Math.ceil(me.hp))); hp.children[2].firstChild.style.width = me.hp + '%'; hp.children[2].firstChild.style.background = me.hp < 35 ? '#ef4b2d' : '#ffc93c'; $('dy').querySelector('u').style.width = (1 - me.dyn / WEP.dyn.cool) * 100 + '%';
    $('spd').style.opacity = me.st < .98 ? 1 : 0; $('spd').querySelector('u').style.width = me.st * 100 + '%';
    const n = me.ammo[me.slot], g = $('gun').firstElementChild; set(g.children[0], 'textContent', w.mag ? String(n) : '∞'); set(g.children[2], 'textContent', me.rel > 0 ? 'Dolduruluyor' : w.n); const dk = id + n; if (dk !== this.dk) { this.dk = dk; w.mag ? this.drum(n, w.mag, id) : ($('cyl').innerHTML = ''); } const dr = $('cyl'); dr.style.transition = 'transform .12s'; dr.style.transform = w.mag >= 6 && id !== 'win' ? `rotate(${(me.shots || 0) * 360 / w.mag}deg)` : '';
    const sl = $('slots'), sk = me.slot + CLS[me.cls]; if (sk !== this.sk) { this.sk = sk; sl.textContent = ''; [WEP[CLS[me.cls]].n, 'Altıpatlar', 'Bıçak'].forEach((x, i) => sl.append(el('span', i + 1 + ' ' + x, i === me.slot ? 'on' : ''))); }
    const r = G.m.ph ? 0 : G.m.r, tm = (r / 60 | 0) + ':' + String(r % 60 | 0).padStart(2, '0'), rk = ranked(), tp = $('top'), t = scores(), key = G.mode + tm + t + me.s + rk[0].gid; if (key !== this.tk) { this.tk = key; tp.textContent = ''; const cell = (a, b, c) => { const e = el('div', a, c); e.append(el('small', b)); return e; }; if (G.mode === 'tdm') tp.append(cell(t[0], TEAM[0], 't0'), cell(tm, 'kalan süre'), cell(t[1], TEAM[1], 't1')); else tp.append(cell(rk.indexOf(me) + 1 + '.', 'sıran'), cell(tm, 'kalan süre'), cell(me.s, 'puanın')); const l = $('lead'); l.textContent = ''; rk.slice(0, 5).forEach((e, i) => { const x = el('li', undefined, e === me ? 'me' : ''); x.append(el('b', i + 1), this.nm(e), el('b', e.s)); if (e === me) x.children[1].className = ''; l.append(x); }); }
    if (G.m.ph || In.k.Tab) this.board(true); else if (!$('board').hidden) $('board').hidden = true;
  }
};

/* ---- fare kilidi ve girdi ---- */
const cv = $('gl');
async function lock() { Snd.start(); try { const p = cv.requestPointerLock({ unadjustedMovement: true }); if (p) await p; } catch (e) { if (e && e.name === 'NotSupportedError') { try { await cv.requestPointerLock(); return; } catch {} } if (G.state === 'play') { UI.pause(true); UI.toast('Fare henüz kilitlenemedi, bir saniye sonra tekrar tıkla.'); } } }
function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => { In.locked = document.pointerLockElement === cv; if (In.locked) { $('pause').hidden = true; if (G.state === 'menu') unlock(); } else if (G.state === 'play') UI.pause(true); });
document.addEventListener('mousemove', e => { if (!In.locked || G.state !== 'play') return; const x = e.movementX, y = e.movementY; if (Math.abs(x) > 500 || Math.abs(y) > 500) return; const k = .0022 * S.sens / (G.me && G.me.ads ? G.zoom || 1 : 1); In.yaw -= x * k; In.pitch = clamp(In.pitch - y * k, -1.54, 1.54); In.dx = (In.dx || 0) + x; In.dy = (In.dy || 0) + y; });
document.addEventListener('mousedown', e => { if (!In.locked) return; e.preventDefault(); if (e.button === 0) { In.l = 1; In.lUp = 0; } else if (e.button === 2) In.r = 1; });
document.addEventListener('mouseup', e => { if (e.button === 0) { if (In.l === 1) In.lUp = .16; else In.l = 0; } else if (e.button === 2) In.r = 0; });
document.addEventListener('contextmenu', e => { if (G.state !== 'menu') e.preventDefault(); });
document.addEventListener('wheel', e => { if (In.locked && G.me) swap(G.me, (G.me.slot + (e.deltaY > 0 ? 1 : 2)) % 3); }, { passive: true });
cv.addEventListener('click', () => { if (G.state === 'play' && !In.locked) lock(); });
addEventListener('keydown', e => {
  if (G.state !== 'play' || !In.locked) return; if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || ((e.ctrlKey || e.metaKey) && 'KeyS KeyD KeyR KeyF KeyG'.includes(e.code))) e.preventDefault(); if (e.repeat) return; In.k[e.code] = 1; const m = G.me;
  if (e.code === 'Space') In.jumpBuf = .13; else if (!m) return; else if (e.code === 'Digit1') swap(m, 0); else if (e.code === 'Digit2') swap(m, 1); else if (e.code === 'Digit3') swap(m, 2); else if (e.code === 'KeyQ') swap(m, m.last === undefined || m.last === m.slot ? (m.slot + 1) % 3 : m.last); else if (e.code === 'KeyG' || e.code === 'KeyF') throwDyn(m);
});
addEventListener('keyup', e => { In.k[e.code] = 0; }); addEventListener('blur', () => { In.k = {}; In.l = In.r = 0; });

/* ---- menu baglantilari ---- */
function drawCards() { for (const id of ['cards', 'cards2']) { const c = $(id); c.textContent = ''; CLS.forEach((k, i) => { const b = el('button'); b.setAttribute('aria-pressed', S.cls === i); b.append(icon(k), el('b', WEP[k].n), el('kbd', INFO[k][0]), el('span', INFO[k][1])); b.onclick = () => { S.cls = i; save(); drawCards(); Snd.start(); Snd.play('cock'); }; c.append(b); }); } }
function drawModes() { for (const b of $('modes').children) { b.setAttribute('aria-pressed', S.mode === b.dataset.m); b.onclick = () => { S.mode = b.dataset.m; save(); drawModes(); }; } }
const clean = s => String(s).toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => 'cgiosu'['çğıöşü'.indexOf(c)]).replace(/[^a-z0-9]/g, '').slice(0, 12);
async function online(room) { // baglanti hazir degilse bekler; sessizce bot oyununa gecmez
  lock(); const tk = G.tk = {}; if (!(Net.kind && Net.ready)) { G.state = 'join'; UI.screen('join'); $('wait').textContent = 'Sunucuya bağlanılıyor…'; const ok = await Net.wait(75000); $('wait').textContent = 'Kasabaya giriliyor…'; if (G.tk !== tk) return; if (!ok) { G.state = 'menu'; UI.screen('menu'); UI.toast(Net.status === 'yok' ? (window.claude ? 'Online için Claude hesabınla giriş yapmış ve bu sayfaya davet edilmiş olman gerekiyor. Şimdilik botlarla oynayabilirsin.' : 'Bu sayfada online bağlantı yok. Botlarla oynayabilirsin.') : 'Sunucuya ulaşılamadı. İnternetini kontrol edip tekrar dene.'); return; } }
  play(S.mode, room || Net.pick(S.mode));
}
function openPriv() { $('prvd').hidden = false; $('code').value = $('code').value || Math.random().toString(36).slice(2, 6); $('code').focus(); $('code').select(); }
$('go').onclick = () => online(); $('bots').onclick = () => { lock(); play(S.mode, null); }; $('priv').onclick = openPriv; $('prvx').onclick = () => $('prvd').hidden = true;
$('prvg').onclick = () => { const c = clean($('code').value); if (!c) return UI.toast('Koda en az bir harf veya rakam yaz.'); $('prvd').hidden = true; if (window.ALTI_WS) try { history.replaceState(null, '', '#oda-' + c); } catch {} online('oz-' + c); }; $('code').onkeydown = e => { if (e.key === 'Enter') $('prvg').click(); };
$('opt').onclick = $('opt2').onclick = () => { $('setd').hidden = false; $('setx').focus(); }; $('setx').onclick = () => { $('setd').hidden = true; }; $('go2').onclick = lock; $('quit').onclick = () => leave(); $('inv2').onclick = async () => { const c = G.room ? G.room.name.slice(3) : '', t = window.ALTI_WS ? location.origin + '/#oda-' + c : c; try { await navigator.clipboard.writeText(t); UI.toast(window.ALTI_WS ? 'Davet bağlantısı kopyalandı. Arkadaşın açınca kod hazır gelir.' : 'Oda kodu kopyalandı.'); } catch { UI.toast((window.ALTI_WS ? 'Bağlantı: ' : 'Oda kodu: ') + t); } };
addEventListener('keydown', e => { if (e.key === 'Escape') { $('setd').hidden = true; $('prvd').hidden = true; } });
if (window.ALTI_WS) { $('cpy').hidden = false; $('cpy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); UI.toast('Bağlantı kopyalandı, arkadaşına gönder.'); } catch { UI.toast('Adres çubuğundaki bağlantıyı gönderebilirsin.'); } }; }
if (!S.nick) S.nick = 'Yabancı' + (10 + rnd(90) | 0); $('nick').value = S.nick; $('nick').oninput = e => { S.nick = e.target.value.trim(); save(); };
for (const [k, f] of [['sens', v => (+v).toFixed(2)], ['fov', v => v + '°'], ['vol', v => '%' + Math.round(v * 100)], ['cross'], ['bot'], ['gfx'], ['music']]) { const e = $('s-' + k), o = e.nextElementSibling; e.value = S[k]; const ap = () => { S[k] = e.type === 'range' ? +e.value : e.value; o.textContent = f ? f(e.value) : ''; if (k === 'vol') Snd.setVol(S.vol); if (k === 'cross') $('cross').style.setProperty('--cc', S.cross); }; ap(); e.oninput = () => { ap(); save(); if (k === 'gfx' && R) setGfx(); if (k === 'music') Snd.playMusic(+S.music && G.state === 'menu'); }; }
addEventListener('pointerdown', () => { Snd.start(); if (G.state === 'menu' && +S.music) Snd.playMusic(true); }); Net.onchange = () => { if (G.state === 'menu') UI.stat(); }; const hm = /^#oda-([a-z0-9]{1,12})$/.exec(location.hash); if (hm) { $('code').value = hm[1]; openPriv(); }

(async () => {
  try { await Promise.race([document.fonts.load('400 40px "Alfa Slab One"', 'SALOONŞİ'), new Promise(r => setTimeout(r, 1500))]); } catch {}
  try { boot(); drawCards(); drawModes(); UI.stat(); } catch (e) { console.error(e); $('stat').textContent = 'Oyun açılamadı: tarayıcında WebGL 2 kapalı görünüyor. Donanım hızlandırmayı açıp yeniden dene.'; $('go').disabled = $('bots').disabled = true; return; }
  Net.init();
})();
