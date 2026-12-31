'use strict';
/* ALTIPATLAR - oyun mantigi: hareket, silahlar, botlar, mac, esitleme, sahne */

/* ---- hareket ve bot ayarlari; silah, mod ve mac kurallari rules.js icinde ---- */
const MOVE = { stand: 1.78, low: 1.26, rad: .33, step: .46, grav: 19, jump: 6.3, jog: 5.4, run: 7.9, crouch: 2.7, climb: 3.3 };
const SKILL = { kolay: { err: .070, react: .85, turn: 3, hold: 1.0 }, orta: { err: .038, react: .46, turn: 6, hold: .45 }, zor: { err: .018, react: .26, turn: 10, hold: .18 } };
const BOTN = ['Tozlu Rıza', 'Çolak Bill', 'Kaktüs Cem', 'Deli Hank', 'Mahmuz Ali', 'Paslı Joe', 'Kör Nişancı', 'Bıyıklı Ned', 'Barut Selim', 'Sakin Wyatt', 'Dinamit Dudu', 'Uzun Mori', 'Çakıl Kate', 'Viski Osman'];

const G = { state: 'menu', mode: 'ffa', ents: new Map(), me: null, peer: 'ben', host: true, room: null, m: Rules.fresh('ffa', Rules.opt({ mp: 'kasaba' })), last: {}, vote: -1, muted: new Set(), now: 0, acc: 0, seq: 0, out: [], seen: new Map(), orphans: [], parts: [], tracers: [], decals: [], hats: [], drops: [], corpses: [], nades: [], shake: 0, cam: { x: 0, y: 3, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 1 } };
const Set0 = { nick: '', cls: 0, sens: 1, fov: 84, vol: .7, music: 'kovboy', cross: '#ffffff', bot: 'orta', gfx: 'orta', mode: 'ffa', ob: { g: 'ffa', b: 7 }, op: { g: 'ffa' } };
let S; try { S = Object.assign({}, Set0, JSON.parse(localStorage.getItem('altipatlar2') || '{}')); } catch { S = { ...Set0 }; }
if (!CLS[S.cls]) S.cls = 0; if (!MODES[S.mode]) S.mode = 'ffa'; if (!SKILL[S.bot]) S.bot = 'orta';
const save = () => { try { localStorage.setItem('altipatlar2', JSON.stringify(S)); } catch {} };
const In = { k: {}, yaw: 0, pitch: 0, l: 0, r: 0, jumpBuf: 0, locked: false };
let R;

/* ---- varliklar ---- */
function mkEnt(peer, idx, o) {
  const e = { peer, idx, gid: peer + ':' + idx, own: false, bot: idx > 0, name: '?', team: 0, look: 0, cls: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, h: MOVE.stand, yaw: 0, pitch: 0, hp: 100, alive: false, prot: 0, k: 0, d: 0, s: 0, streak: 0, multi: 0, multiT: 0, slot: 0, ammo: [0, 6, 0], cd: 0, rel: 0, sw: 0, ads: false, dyn: 0, hurtT: 9, respawn: 0, ground: false, coy: 0, st: 1, landT: 0, lad: null, eyeOff: 0, phase: 0, stepD: 0, kick: 0, flash: 0, deadT: 0, buf: [], low: false, ...o };
  G.ents.set(e.gid, e); return e;
}
const wid = e => e.slot === 0 ? CLS[e.cls] : e.slot === 1 ? 'colt' : 'knife';
const eyeH = e => e.h - .16;
const teams = () => MODES[G.mode].team, srv = () => !!(G.room && G.room.srv); // srv: can ve puan sunucuda
const foes = (a, b) => a !== b && (!teams() || a.team !== b.team), gold = e => !!G.m.hs && G.m.hs.c === e.gid;
const dirOf = (y, p) => [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];
const lookOf = e => teams() ? 8 + e.team : e.look % 8;

function spawn(e) {
  const D = G.m.du, H = G.m.hs, du = D && D.p !== 'w' ? MAPS[World.id].duel[e.gid === D.b ? 1 : 0] : null; let x, z, sp = World.spawns;
  if (H) { const M = MAPS[World.id], q = e.team ? M.out : M.safe, o = e.team ? M.safe : M.out, k = ([a, b]) => Math.hypot(a - q[0], b - q[2]) - Math.hypot(a - o[0], b - o[2]); sp = [...sp].sort((a, b) => k(a) - k(b)).slice(0, Math.ceil(sp.length * .4)); }
  if (du) [x, z] = du; else { const list = sp.map(([x, z]) => {
    let d = 60, f = 0; for (const o of G.ents.values()) if (o.alive && o !== e) { const q = Math.hypot(o.x - x, o.z - z); if (foes(e, o)) d = Math.min(d, q); else f = Math.max(f, 20 - q); }
    return [Math.min(d, 34) + f * .35 + rnd(9), x, z];
  }).sort((a, b) => b[0] - a[0]); [, x, z] = list[0]; }
  const fc = Rules.forceCls(G.m); if (fc >= 0) e.cls = fc;
  Object.assign(e, { x, y: .02, z, px: x, py: .02, pz: z, rx: x, ry: .02, rz: z, vx: 0, vy: 0, vz: 0, h: MOVE.stand, hp: 100, alive: true, prot: 2, cd: .25, rel: 0, sw: .4, slot: Rules.firstSlot(G.m), st: 1, landT: 0, lad: null, sprint: false, streak: 0, multi: 0, deadT: 0, hurtT: 9, ads: false, low: false, dyn: Math.min(e.dyn, 2), li: (e.li || 0) + 1, deny: 0, heat: 0, jam: 0, last: undefined });
  e.ammo = [WEP[CLS[e.cls]].mag, 6, 0]; e.yaw = du ? du[2] : Math.atan2(x, z); e.pitch = 0; e.path = null; e.tgt = null; e.seenT = 0;
  if (e === G.me) { In.yaw = e.yaw; In.pitch = 0; G.killer = null; Snd.play('spawn'); UI.dead(null); }
}

/* ---- hareket: agirlikli, nefesli; 120 Hz sabit adim ---- */
function tryMove(e, dx, dz) {
  if (!dx && !dz) return; const nx = e.x + dx, nz = e.z + dz, b = World.hit(nx, e.y, nz, MOVE.rad, e.h); if (!b) { e.x = nx; e.z = nz; return; }
  const up = b.y1 - e.y, max = e.ground || e.coy > 0 && e.vy <= 0 ? MOVE.step : e.vy < 3 ? .42 : 0;
  if (up > 0 && up <= max && World.free(nx, b.y1 + .001, nz, MOVE.rad, e.h) && World.free(e.x, b.y1 + .001, e.z, MOVE.rad, e.h)) { e.eyeOff -= up; e.x = nx; e.z = nz; e.y = b.y1 + .001; if (e.vy < 0) e.vy = 0; if (up > .28 && !e.ground) { e.vx *= .5; e.vz *= .5; } return; }
  if (dx) e.vx = 0; else e.vz = 0;
}
function onLadder(e, wx, wz, wl) {
  for (const l of World.ladders) if (e.x > l.x0 - .12 && e.x < l.x1 + .12 && e.z > l.z0 - .12 && e.z < l.z1 + .12 && e.y > l.y0 - .1 && e.y < l.y1 + .04) { const to = -(wx * l.nx + wz * l.nz); if (e.ground && !(wl && to > .4)) continue; if (e.y > l.y1 - .25 && !(wl && to > .2) && !e.lad) continue; return [l, wl ? to : 0]; }
  return null;
}
function stepBody(e, i, dt) {
  e.px = e.x; e.py = e.y; e.pz = e.z; e.coy -= dt; e.landT -= dt; e.stag = (e.stag || 0) - dt;
  const wl = Math.hypot(i.x, i.z), wx = wl ? i.x / wl : 0, wz = wl ? i.z / wl : 0, w = WEP[wid(e)];
  if (i.low) { if (e.h > MOVE.low) e.h = MOVE.low; } else if (e.h < MOVE.stand && World.free(e.x, e.y + .01, e.z, MOVE.rad, MOVE.stand)) e.h = MOVE.stand; e.low = e.h < 1.5;
  const L = onLadder(e, wx, wz, wl); e.lad = L ? L[0] : null;
  if (L) {
    const [l, to] = L, dir = to > .25 ? (e.pitch < -.75 ? -1 : 1) : to < -.25 ? -1 : 0, tx = -l.nz * wx + l.nx * wz, k = 1 - Math.exp(-12 * dt); e.sprint = false; e.vy = dir * MOVE.climb; const lx = l.nx > 0 ? l.x0 : l.nx < 0 ? l.x1 : e.x, lz = l.nz > 0 ? l.z0 : l.nz < 0 ? l.z1 : e.z, q = clamp((.45 - ((e.x - lx) * l.nx + (e.z - lz) * l.nz)) * 7, -1.5, 1.5); /* basamaktan sabit uzaklik */ e.vx = lerp(e.vx, l.nx * q - l.nz * tx * 1.1, k); e.vz = lerp(e.vz, l.nz * q + l.nx * tx * 1.1, k);
    if (dir > 0 && e.y > l.y1 - .05) { e.vx = -l.nx * 2.2; e.vz = -l.nz * 2.2; e.vy = 2.8; } if (i.press) { e.vx = l.nx * 2.6; e.vz = l.nz * 2.6; e.vy = 1.5; e.lad = null; i.jumped = true; }
    e.climbD = (e.climbD || 0) + Math.abs(e.vy) * dt; if (e.climbD > .6) { e.climbD = 0; bodyFx(e, 'rung'); }
  } else {
    const fwd = -(wx * Math.sin(e.yaw) + wz * Math.cos(e.yaw)); e.sprint = !!(i.run && wl && fwd > .55 && !e.low && e.ground && !e.ads && e.rel <= 0 && e.st > (e.sprint ? .02 : .22) && (e.sinceShot ?? 9) > .35);
    e.st = clamp(e.st + (e.sprint ? -dt / 12 : dt / (wl ? 5 : 3)), 0, 1); let spd = (e.sprint ? MOVE.run : e.low ? MOVE.crouch : MOVE.jog) * w.w * (e.ads ? .68 : 1) * (e.rel > 0 ? .9 : 1) * (e.stag > 0 ? .62 : 1) * (gold(e) ? .86 : duel() ? DUEL.walk : 1) * (fwd < -.3 ? .78 : Math.abs(fwd) < .4 ? .9 : 1); if (e.landT > 0) spd *= .75;
    if (e.ground) { const k = 1 - Math.exp(-(wl ? 14 : 16) * dt); e.vx = lerp(e.vx, wx * spd, k); e.vz = lerp(e.vz, wz * spd, k); }
    else if (wl) { const c = spd * .9 - (e.vx * wx + e.vz * wz); if (c > 0) { const q = Math.min(11 * dt, c); e.vx += wx * q; e.vz += wz * q; } }
    if (i.press && (e.ground || e.coy > 0) && e.landT <= 0 && e.st > .08 && !e.low) { e.vy = MOVE.jump; e.ground = false; e.coy = 0; e.st = Math.max(0, e.st - .08); i.jumped = true; bodyFx(e, 'jump'); }
    e.vy = Math.max(-32, e.vy - MOVE.grav * dt);
  }
  const was = e.ground; tryMove(e, e.vx * dt, 0); tryMove(e, 0, e.vz * dt); const ny = e.y + e.vy * dt, b = World.hit(e.x, ny, e.z, MOVE.rad, e.h), over = q => e.x + MOVE.rad > q.x0 && e.x - MOVE.rad < q.x1 && e.z + MOVE.rad > q.z0 && e.z - MOVE.rad < q.z1;
  if (b) {
    if (e.vy <= 0) {
      let top = b.y1; if (top - e.y < .4) { World.near(e.x, e.z, MOVE.rad, q => { if (over(q) && q.y1 > top && q.y1 <= e.y + .02) top = q.y1; return false; }); e.y = top + .0005; } const v = -e.vy; e.vy = 0; e.ground = true; e.coy = .1;
      if (!was && v > 3.6) { e.eyeOff -= Math.min(.42, v * .034); e.landT = clamp(v * .022, .06, .32); e.vx *= .78; e.vz *= .78; bodyFx(e, 'land'); if (v > 13 && !G.m.ph) { const q = Math.round((v - 13) * 9); if (srv()) emit('h', e.idx, e.gid, q, 0, 7, 0, 0, 0); else applyHit(e, e, q, false, 7, 0, 0, 0); } }
    } else e.vy = 0;
  } else if (was && e.vy <= 0 && World.hit(e.x, e.y - MOVE.step, e.z, MOVE.rad, .3)) {
    let top = -9; World.near(e.x, e.z, MOVE.rad, q => { if (over(q) && q.y1 <= e.y + .001 && q.y1 > top) top = q.y1; return false; }); if (top > e.y - MOVE.step) { e.eyeOff += e.y - top; e.y = top + .0005; e.vy = 0; e.coy = .1; } else e.ground = false;
  } else { e.y = ny; e.ground = false; }
  if (e.y < -2) { e.y = .1; e.vy = 0; } e.x = clamp(e.x, -HX + .4, HX - .4); e.z = clamp(e.z, -HZ + .4, HZ - .4);
}
function bodyFx(e, n) { const p = e === G.me ? null : [e.x, e.y, e.z]; Snd.play(n, p, e === G.me ? .8 : .7, n === 'land' ? World.under(e.x, e.y, e.z) : null); if (n === 'land') dust(e.x, e.y + .08, e.z, 5, 1); }

/* ---- efektler ---- */
function part(x, y, z, vx, vy, vz, life, s, c, o = {}) { if (G.parts.length < 620) G.parts.push({ x, y, z, vx, vy, vz, t: 0, life, s, c, g: 9, a: 1, ...o }); }
function dust(x, y, z, n, v, c = [.52, .39, .27]) { for (let i = 0; i < n; i++) part(x + rnd(-.2, .2), y + rnd(.1), z + rnd(-.2, .2), rnd(-v, v), rnd(.1, v * .5), rnd(-v, v), rnd(.6, 1.4), -rnd(.4, .9), c, { g: -.15, a: .20, drag: 2.6, grow: 2 }); }
function impact(p, n, c = [.20, .13, .08]) { for (let i = 0; i < 7; i++) part(p[0], p[1], p[2], n[0] * rnd(1, 4) + rnd(-1.3, 1.3), n[1] * rnd(1, 4) + rnd(0, 2), n[2] * rnd(1, 4) + rnd(-1.3, 1.3), rnd(.3, .6), rnd(.012, .035), c); for (let i = 0; i < 3; i++) part(p[0], p[1], p[2], n[0] * rnd(.5, 2) + rnd(-.3, .3), n[1] * rnd(.5, 2) + .2, n[2] * rnd(.5, 2) + rnd(-.3, .3), rnd(.5, 1), -rnd(.18, .34), [.56, .45, .34], { g: -.1, a: .30, grow: 2.6, drag: 3 }); }
/* kara barut dumani */
function smoke(m, d, n, k) { for (let i = 0; i < n; i++) { const f = rnd(1, 6) * k; part(m[0], m[1], m[2], d[0] * f + rnd(-.5, .5), d[1] * f + rnd(-.1, .6), d[2] * f + rnd(-.5, .5), rnd(.8, 2.1), -rnd(.12, .30) * k, [.66, .63, .60], { g: -.22, a: .20, grow: 4.5, drag: 3.4 }); } }
function flashFx(m, d, k) { part(m[0] + d[0] * .08, m[1] + d[1] * .08, m[2] + d[2] * .08, 0, 0, 0, .055, -.55 * k, [2.2, 1.3, .5], { g: 0, a: -1 }); part(m[0], m[1], m[2], 0, 0, 0, .04, -.24 * k, [4, 3, 1.8], { g: 0, a: -1 }); for (let i = 0; i < 5; i++) part(m[0], m[1], m[2], d[0] * rnd(6, 14) + rnd(-2, 2), d[1] * rnd(6, 14) + rnd(-1, 2), d[2] * rnd(6, 14) + rnd(-2, 2), rnd(.04, .10), -rnd(.018, .035), [3, 1.8, .7], { g: 4, a: -1 }); }
function decal(p, n, s = .022, c) { const u = Math.abs(n[1]) > .5 ? [s, 0, 0] : [n[2] * s, 0, -n[0] * s], v = Math.abs(n[1]) > .5 ? [0, 0, s] : [0, s, 0]; G.decals.push({ p: p.map((q, i) => q + n[i] * .012), u, v, c }); if (G.decals.length > 110) G.decals.shift(); }
function blast(x, y, z) {
  Snd.play('boom', [x, y, z], 1); for (let i = 0; i < 16; i++) part(x + rnd(-.4, .4), y + rnd(.5), z + rnd(-.4, .4), rnd(-6, 6), rnd(0, 7), rnd(-6, 6), rnd(.12, .32), -rnd(.9, 2.2), i % 3 ? [2.4, 1, .3] : [4, 2.6, 1.2], { g: 0, drag: 6, a: -.8 });
  for (let i = 0; i < 34; i++) part(x + rnd(-.8, .8), y + rnd(1), z + rnd(-.8, .8), rnd(-4, 4), rnd(.6, 5), rnd(-4, 4), rnd(1.2, 3.2), -rnd(1, 2.4), i % 2 ? [.30, .24, .19] : [.46, .36, .27], { g: -.4, a: .34, drag: 2.2, grow: 1.8 }); for (let i = 0; i < 30; i++) part(x, y + .2, z, rnd(-10, 10), rnd(3, 13), rnd(-10, 10), rnd(.6, 1.5), rnd(.02, .07), [.16, .10, .06]);
  const c = G.cam, d = Math.hypot(c.x - x, c.y - y, c.z - z); G.shake = Math.max(G.shake, clamp(1.4 - d / 24, 0, 1)); if (World.hit(x, y - .4, z, .2, .5)) decal([x, y < .6 ? 0 : y - .1, z], [0, 1, 0], .8);
}
function tracer(a, b, own) { G.tracers.push({ a, b, t: 0, own }); }

/* ---- ates ---- */
function rayEnt(t, o, d) { // en yakin mesafe, kafa mi
  const x = t.own && t !== G.me ? t.x : t.rx, y = t.own && t !== G.me ? t.y : t.ry, z = t.own && t !== G.me ? t.z : t.rz, ox = o[0] - x, oy = o[1] - y, oz = o[2] - z; let r = null;
  { const cy = t.h - .115, b = ox * d[0] + (oy - cy) * d[1] + oz * d[2], c = ox * ox + (oy - cy) ** 2 + oz * oz - .0169, q = b * b - c; if (q > 0) { const s = -b - Math.sqrt(q); if (s > 0) r = { t: s, head: true }; } }
  const a = d[0] * d[0] + d[2] * d[2], b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - .27 * .27, q = b * b - a * c;
  if (q > 0 && a > 1e-6) { const s = (-b - Math.sqrt(q)) / a, y1 = oy + d[1] * s; if (s > 0 && y1 > 0 && y1 < t.h - .26 && (!r || s < r.t)) r = { t: s, head: false }; }
  return r;
}
function startReload(e) { const id = wid(e), w = WEP[id]; if (!w.mag || e.rel > 0 || e.ammo[e.slot] >= w.mag) return; e.rel = w.reload * (w.single ? 1.5 : 1); e.relMax = e.rel; e.ads = false; if (e === G.me) Snd.play('cock'); }
function tickWep(e, dt) {
  e.heat = Math.max(0, (e.heat || 0) - dt / DUEL.cool); e.jam = Math.max(0, (e.jam || 0) - dt); e.cd -= dt; e.sw -= dt; e.sinceShot = (e.sinceShot ?? 9) + dt; e.dyn = Math.max(0, e.dyn - dt); if (e.rel > 0 && (e.rel -= dt) <= 0) { const w = WEP[wid(e)]; if (w.single) { e.ammo[e.slot]++; if (e === G.me) Snd.play('shell'); if (e.ammo[e.slot] < w.mag) { e.rel = w.reload; e.relMax = w.reload; } else if (e === G.me) Snd.play('close'); } else { e.ammo[e.slot] = w.mag; if (e === G.me) Snd.play('close'); } }
}
function swap(e, s) { if (e.slot === s || !e.alive || !Rules.canSlot(G.m, s)) return; e.last = e.slot; e.slot = s; e.rel = 0; e.sw = .32; e.cd = Math.min(e.cd, .1); e.ads = false; if (e === G.me) Snd.play(s === 2 ? 'slash' : 'draw', null, .7); }
const wep = id => Rules.w(G.m, id), duel = () => !!G.m.du && G.m.du.p !== 'w';
function tryFire(e, alt) {
  const id = wid(e), w = wep(id); if (!e.alive || e.cd > 0 || e.sw > 0 || e.lad || G.m.ph || G.m.du && (G.m.du.p !== 1 || e.jam > 0)) return false;
  if (w.mag && e.ammo[e.slot] <= 0) { startReload(e); if (e === G.me && !e.dry) { Snd.play('click'); e.dry = 1; } return false; }
  if (e.rel > 0) { if (w.single) e.rel = 0; else return false; } e.dry = 0; e.prot = 0;
  e.cd = w.rate; e.sinceShot = 0; e.sprint = false; if (w.mag) e.ammo[e.slot]--; e.kick = 1; e.flash = 1; e.shots = (e.shots || 0) + 1;
  const o = e === G.me && G.camEye ? G.camEye : [e.x, e.y + eyeH(e), e.z], fd = dirOf(e.yaw, e.pitch), hits = new Map(); let end = null, kind = 0;
  if (id === 'knife') {
    let best = null, bd = w.range; for (const t of G.ents.values()) if (t.alive && foes(e, t) && t.prot <= 0) { const dx = t.rx - o[0], dy = t.ry + t.h * .6 - o[1], dz = t.rz - o[2], d = Math.hypot(dx, dy, dz); if (d < bd && (dx * fd[0] + dy * fd[1] + dz * fd[2]) / d > .72 && World.sees(o, [t.rx, t.ry + t.h * .6, t.rz])) { bd = d; best = t; } }
    if (best) { const back = Math.cos(angDiff(best.yaw, e.yaw)) > .5; hits.set(best, { dmg: back ? w.back : w.dmg, head: false }); } end = o.map((v, i) => v + fd[i] * 1.5);
  } else {
    const sp = spreadOf(e), n = w.pellets || 1;
    for (let k = 0; k < n; k++) {
      const a = rnd(TAU), q = Math.sqrt(Math.random()) * sp, d = sp ? dirOf(e.yaw + Math.cos(a) * q / Math.max(.3, Math.cos(e.pitch)), e.pitch + Math.sin(a) * q) : fd, wr = World.bullet(o, d, 130, w.thru || 1), P = t => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], L = [];
      for (const t of G.ents.values()) if (t.alive && foes(e, t) && t.prot <= 0) { const r = rayEnt(t, o, d); if (r && r.t < wr.t) L.push([r.t, t, r.head]); } L.sort((p, q) => p[0] - q[0]); if (L.length > (w.body ? 3 : 1)) L.length = w.body ? 3 : 1;
      const stop = L.length && (!w.body || L.length > 2) ? L[L.length - 1][0] : wr.t, p = P(stop); if (!end || L.length) { end = p; kind = stop < wr.t ? 1 : 0; }
      L.forEach(([bt, tg, hd], i) => { const nw = wr.w.filter(q => q.t < bt).length, h = hits.get(tg) || { dmg: 0, head: false, n: 0 }; h.dmg += Rules.hitDmg(w, hd, bt) * Math.pow(w.pen, nw) * (i ? Math.pow(w.body, i) : 1); h.head = h.head || (hd && (!w.pellets || bt < 7)); h.dist = bt; h.p = P(bt); h.k = nw; hits.set(tg, h); });
      if (n === 1 || k < 7) for (const q of wr.w) if (q.t < stop) { const a = P(q.t), b = P(q.out), m = q.n.map(v => -v); decal(a, q.n); decal(b, m); if (n === 1 || k % 3 === 0) { impact(a, q.n); impact(b, m); } } // tahtanin iki yuzunde delik
      if (stop >= wr.t && wr.box && !wr.box.edge) { if (n === 1 || k < 7) { decal(p, wr.n); if (n === 1 || k % 3 === 0) impact(p, wr.n); } }
      if (n > 1 && k < 6 && e === G.me) tracer(muzzle(e), p, 1);
    }
    if (e === G.me && !w.pellets) tracer(muzzle(e), end, 1);
  }
  if (e === G.me) { Snd.play(id, null, 1); const kk = w.kick * (e.low ? .75 : 1) * (e.ads ? .85 : 1); if (kk) { G.punch = (G.punch || 0) + kk; G.punchX = rnd(-.35, .35) * kk; In.pitch = clamp(In.pitch + kk * .32, -1.54, 1.54); In.yaw += rnd(-.12, .12) * kk; } G.shake = Math.max(G.shake, w.pellets || w.scope ? .34 : .14); if (id === 'win') G.lever = .52; if (id !== 'knife') { const m = muzzle(e), bg = w.pellets || w.scope; smoke(m, fd, bg ? 9 : 5, bg ? 1.2 : .8); flashFx(m, fd, bg ? 1.1 : .7); } }
  if (G.m.du) e.heat = 1; e.col = { n: 0, k: new Map([...hits].map(([t, h]) => [t.gid, h.k || 0])) }; const wi = WIDS.indexOf(id); emit('s', e.idx, wi, r2(end[0]), r2(end[1]), r2(end[2]), kind);
  for (const [t, h] of hits) { const dm = Math.round(h.dmg), k = w.pellets ? 2.2 : .9; if (e === G.me) UI.hit(h.head, t, dm, h.p); emit('h', e.idx, t.gid, dm, h.head ? 1 : 0, wi, r2(fd[0] * k), r2(Math.max(0, fd[1] * k)), r2(fd[2] * k)); }
  if (w.mag && e.ammo[e.slot] <= 0) e.autoRel = .5; return true;
}
const r2 = v => Math.round(v * 100) / 100;
function spreadOf(e) { const w = WEP[wid(e)]; if (!w.mag) return 0; const v = Math.hypot(e.vx, e.vz), b = (e.ads ? w.aim : w.hip) + (duel() ? Math.max(0, e.heat || 0) * DUEL.heat + v * DUEL.move : 0); return b + (e.bot ? 0 : (e.ads ? .0022 : .0052) * Math.min(v, 6)) + (e.ground ? 0 : .035); }
function muzzle(e) {
  if (e === G.me && R.camM) { const id = wid(e), g = GUN[id], q = e.ads ? g.ads : g.hip, sd = id === 'twin' && e.shots % 2 ? -1 : 1; return M4.pt(R.camM, q[0] * sd * 1.25, (q[1] + g.mz[1]) * 1.25, (q[2] + g.mz[2]) * 1.05); }
  const d = dirOf(e.yaw, e.pitch); return e.muz || [e.rx + d[0] * .9 + Math.cos(e.yaw) * .1, e.ry + e.h * .8 + d[1] * .9, e.rz + d[2] * .9 - Math.sin(e.yaw) * .1];
}
function throwDyn(e) {
  if (!e.alive || e.dyn > 0 || G.m.ph || !Rules.canDyn(G.m)) return; e.dyn = WEP.dyn.cool; e.prot = 0; e.throwT = .3; const d = dirOf(e.yaw, e.pitch + .13), o = [e.x + d[0] * .5, e.y + eyeH(e) - .1, e.z + d[2] * .5];
  emit('g', e.idx, r2(o[0]), r2(o[1]), r2(o[2]), r2(d[0] * 13 + e.vx * .6), r2(d[1] * 13 + 1), r2(d[2] * 13 + e.vz * .6));
}
function explode(n) {
  const e = G.ents.get(n.gid); emit('b', n.idx, r2(n.x), r2(n.y), r2(n.z)); if (!e) return; const W = WEP.dyn, wi = 6;
  for (const t of [...G.ents.values()]) if (t.alive && (t === e || foes(e, t)) && t.prot <= 0) {
    const dx = t.rx - n.x, dy = t.ry + t.h * .5 - n.y, dz = t.rz - n.z, d = Math.hypot(dx, dy, dz); if (d > W.radius || !World.sees([n.x, n.y + .15, n.z], [t.rx, t.ry + t.h * .7, t.rz])) continue;
    const f = 1 - d / W.radius, dm = Math.round(Rules.blastDmg(d, t === e)), k = 6 * (.35 + f), l = d || 1; if (t !== e && e === G.me) UI.hit(false, t, dm, [t.rx, t.ry + t.h, t.rz]); emit('h', e.idx, t.gid, dm, 0, wi, r2(dx / l * k), r2(Math.max(dy / l, .55) * k * .95), r2(dz / l * k));
  }
}

/* ---- olaylar: yerelde calisir, cevrimici ise herkese yayilir ---- */
const num = Rules.num;
function emit(...ev) { ev = [++G.seq, ...ev]; if (G.room) G.out.push({ t: G.now, ev }); handle(G.peer, ev, true); }
function handle(peer, ev, mine) {
  const [, ty, a, b, c, d, f, g, h, k] = ev, e = G.ents.get(peer + ':' + num(a, 0, 20));
  if (ty === 'c') { if (!mine) UI.chat({ id: peer, n: e ? e.name : '?', x: Rules.text(b, 120), k: c ? 1 : 0, tm: e ? e.team : 0 }); return; } // sohbet (artifact odasi)
  if (ty === 'q') { const t = G.ents.get(b); if (t && t.own) award(t, num(c, 0, 1000), Rules.text(d, 40)); return; }
  if (ty === 's') {
    if (!e || e === G.me) return; e.kick = 1; e.flash = 1; e.prot = 0; const id = WIDS[num(b, 0, 6) | 0] || 'colt', p = [num(c), num(d), num(f)], m = muzzle(e); Snd.play(id, m, 1); if (id === 'knife') return; tracer(m, p, 0);
    const dd = dirOf(e.yaw, e.pitch), bg = id === 'coach' || id === 'sharps'; smoke(m, dd, bg ? 9 : 5, bg ? 1.2 : .8); flashFx(m, dd, bg ? 1.2 : .8); e.levT = .5;
    if (!mine && !g) impact(p, [0, .3, 0]); const C = G.cam, dx = p[0] - m[0], dy = p[1] - m[1], dz = p[2] - m[2], l = Math.hypot(dx, dy, dz) || 1, q = clamp(((C.x - m[0]) * dx + (C.y - m[1]) * dy + (C.z - m[2]) * dz) / l, 0, l), n = [m[0] + dx / l * q, m[1] + dy / l * q, m[2] + dz / l * q]; if (Math.hypot(n[0] - C.x, n[1] - C.y, n[2] - C.z) < 1.8 && q > 3) Snd.play('ric', n, 1);
  } else if (ty === 'h') {
    const t = typeof b === 'string' && G.ents.get(b); if (!t) return; const K = [num(g, -25, 25), num(h, -5, 25), num(k, -25, 25)]; t.lastK = { k: K, head: !!d, wi: num(f, 0, 7) | 0 }; if (e && e !== t) hitFx(t, e, K, !!d, num(c, 0, 200), t.lastK.wi);
    if (t.own && e) applyHit(t, e, num(c, 0, 200), !!d, num(f, 0, 7) | 0, num(g, -25, 25), num(h, -5, 25), num(k, -25, 25));
  } else if (ty === 'd') {
    if (!e) return; if (e.own && srv()) die(e); const K = typeof b === 'string' && G.ents.get(b), wi = num(c, 0, 7) | 0, fl = num(d, 0, 31) | 0; if (!e.own) { e.alive = false; e.deadT = .001; } onDeath(e, K, wi, fl);
  } else if (ty === 'g') { if (e) { G.nades.push({ gid: e.gid, idx: e.idx, own: e.own, x: num(b), y: num(c), z: num(d), vx: num(f, -40, 40), vy: num(g, -40, 40), vz: num(h, -40, 40), t: WEP.dyn.fuse, r: 0 }); e.throwT = .3; Snd.play('fuse', [num(b), num(c), num(d)], 1); } }
  else if (srv() && peer === G.peer) { // yalniz sunucudan bana gelenler
    if (ty === 'k') { const v = G.ents.get(b); if (e && v && Array.isArray(c)) killPop(e, v, c, num(d, 0, 99), num(f, 0, 999)); }
    else if (ty === 'w') { if (e) award(e, num(b, 0, 1000), Rules.text(c, 40)); }
    else if (ty === 'z') { if (e) { e.alive = false; e.respawn = .3; } }
    else if (ty === 'fix') { const m = G.me; if (m && m.alive && m.li === a) Object.assign(m, { x: num(b), y: num(c), z: num(d), px: num(b), py: num(c), pz: num(d), vx: 0, vz: 0, vy: 0 }); }
  }
  if (ty === 'b') { G.nades = G.nades.filter(n => n.gid !== peer + ':' + a || (n.own && n.t > 0)); blast(num(b), num(c), num(d)); }
}
/* isabet: kan bulutu, damla, arkaya sicrama, govde sarsintisi, tok darbe sesi */
function hitFx(t, by, k, head, dmg, wi) {
  const l = Math.hypot(...k) || 1, u = k.map(x => x / l), y = t.ry + (head ? t.h - .12 : t.h * .70), p = [t.rx - u[0] * .12, y, t.rz - u[2] * .12], big = clamp(dmg / 60, .5, 1.6), n = Math.round(9 * big);
  if (t !== G.me) {
    for (let i = 0; i < n; i++) part(p[0], p[1] + rnd(-.05, .05), p[2], u[0] * rnd(.4, 3.4) + rnd(-.8, .8), rnd(-.3, 1.5), u[2] * rnd(.4, 3.4) + rnd(-.8, .8), rnd(.20, .45), -rnd(.05, .13) * big, [.13, .009, .008], { g: 2.5, a: .36, grow: 1.9, drag: 3 }); for (let i = 0; i < n; i++) part(p[0], p[1], p[2], u[0] * rnd(1, 6) + rnd(-1.3, 1.3), rnd(.2, 2.8), u[2] * rnd(1, 6) + rnd(-1.3, 1.3), rnd(.4, .9), rnd(.010, .026), [.13, .007, .006]);
    for (let i = 0; i < 3; i++) part(p[0], p[1], p[2], rnd(-.6, .6), rnd(.1, .7), rnd(-.6, .6), rnd(.4, .8), -rnd(.16, .30), [.46, .37, .28], { g: -.1, a: .26, grow: 2.2, drag: 3 });
    const w = World.ray(t.rx, y, t.rz, u[0], u[1] - .28, u[2], 3.2); if (w.box && !w.box.edge) decal([t.rx + u[0] * w.t, y + (u[1] - .28) * w.t, t.rz + u[2] * w.t], w.n, rnd(.07, .15) * big, [.10, .008, .006]);
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), fw = -(u[0] * s + u[2] * c), rt = u[0] * c - u[2] * s, f = t.fl || (t.fl = [0, 0, 0, 0]), q = (head ? 16 : 12) * big; f[2] -= fw * q; f[3] -= rt * q; f[3] += rnd(-1.5, 1.5) * big;
  }
  t.hitF = 1; t.stag = Math.max(t.stag || 0, .16 + .12 * big); Snd.play(head ? 'hitH' : wi === 5 ? 'stab' : 'hitB', t === G.me || by === G.me ? null : p, (by === G.me ? .95 : 1.1) * clamp(.7 + big * .3, .7, 1.2));
}
function applyHit(t, by, dmg, head, wi, kx, ky, kz) {
  if (!t.alive || t.prot > 0 || G.m.ph || (by !== t && !foes(by, t))) return; t.vx = t.vx * .7 + kx; t.vz = t.vz * .7 + kz; if (ky > 1.5) { t.vy += ky; t.ground = false; t.coy = 0; } t.hp -= dmg; t.hurtT = 0; t.lastBy = by.gid;
  if (t === G.me && by !== t) { Snd.play('hurt'); G.shake = Math.max(G.shake, .28); UI.hurt(Math.atan2(-(by.rx - t.x), -(by.rz - t.z)), dmg); }
  if (srv()) { t.hp = Math.max(1, t.hp); return; } // olume sunucu karar verir
  if (t.hp > 0) return; die(t); t.d++; const far = Math.hypot(by.rx - t.x, by.rz - t.z) > 32; emit('d', t.idx, by.gid, wi, (head ? 1 : 0) | (far ? 4 : 0));
}
function die(t) { t.hp = 0; t.alive = false; t.streak = 0; t.respawn = RESPAWN; t.deadT = .001; t.rel = 0; }
function onDeath(v, K, wi, fl) {
  UI.feed(K, v, WIDS[wi] || 'fall', fl & 1); 
  { const h = v.lastK || { k: [0, 0, 0], head: false, wi: 7 }; v.lastK = null; if (wi === 7) h.wi = 7, h.k = [0, -.5, 0]; v.gunK = h.k; makeCorpse(v, h); }
  G.hats.push({ look: lookOf(v), x: v.rx, y: v.ry + v.h, z: v.rz, vx: rnd(-2, 2) + (v.vx || 0) * .4, vy: fl & 1 ? 4.2 : 1.8, vz: rnd(-2, 2) + (v.vz || 0) * .4, r: 0, w: rnd(2, 6), t: 0, yaw: v.yaw }); if (v.gunM) G.drops.push({ id: v.gunId, m: v.gunM, x: v.gunM[12], y: v.gunM[13], z: v.gunM[14], vy: .5, t: 0 });
  if (K && K.own && K !== v && !srv()) {
    if (K.col && wi < 5 && K.col.k.has(v.gid)) { if (K.col.k.get(v.gid)) fl |= 16; if (++K.col.n > 1) fl |= 8; } K.k++; K.streak++; const l = Rules.points(K, v, wi, fl, G.now); K.s += l.reduce((q, x) => q + x[1], 0); killPop(K, v, l, K.multi, K.streak);
  }
  if (v.own && K && K !== v) v.nem = K.gid; if (v === G.me) { G.killer = K && K !== v ? K.gid : null; UI.dead(K && K !== v ? K : null, WIDS[wi] || 'fall', fl & 1); }
}

function killPop(K, v, l, multi, streak) { if (K !== G.me) return; G.kfov = 1; G.shake = Math.max(G.shake, .22); UI.killed(v, l, multi, streak); Snd.play('kill'); if (multi > 1 || streak % 5 === 0) Snd.play('streak'); }
/* soygun odulleri */
function award(e, p, t) { if (!srv()) e.s += p; if (e === G.me) { UI.bonus(p, t); Snd.play('coin'); } }

/* ---- botlar ---- */
function addBot(o = {}) {
  let i = 1; while (G.ents.has(G.peer + ':' + i)) i++; const used = new Set([...G.ents.values()].map(e => e.name)), free = BOTN.filter(n => !used.has(n));
  const n = [0, 0]; for (const e of G.ents.values()) n[e.team]++; const e = mkEnt(G.peer, i, { own: true, bot: true, name: free[rnd(free.length) | 0] || 'Yabancı ' + i, team: n[0] <= n[1] ? 0 : 1, look: rnd(8) | 0, cls: rnd(4) | 0, ...o }); e.respawn = rnd(.1, 1.2); e.I = { x: 0, z: 0 }; e.ex = e.ey = 0; e.q = rnd(.8, 1.25); return e;
}
/* soygunda botun gitmek istedigi yer: [konum, bekleme yaricapi] */
function botGoal(b) {
  const H = G.m.hs, M = MAPS[World.id]; if (!H) return null; if (gold(b)) return [M.out, 1]; const c = H.c && G.ents.get(H.c), p = c ? [c.rx, c.ry, c.rz] : [H.x, H.y, H.z];
  if (b.team) return H.p ? c ? b.idx % 2 ? [p, 4] : [M.out, 6] : [p, .6] : b.idx % 4 ? [M.safe, 1.9] : null; return H.p ? [p, c ? 3 : .6] : b.idx % 3 ? [M.safe, 7] : null;
}
function botTick(b, dt) {
  const K = SKILL[S.bot], I = b.I; b.think = (b.think || 0) - dt; I.press = false; const eye = [b.x, b.y + eyeH(b), b.z];
  if (b.think <= 0) {
    b.think = rnd(.09, .16); let best = null, bs = 1e9;
    for (const t of G.ents.values()) if (t.alive && foes(b, t) && t.prot <= 0) { const d = Math.hypot(t.rx - b.x, t.ry - b.y, t.rz - b.z); if (d > 58) continue; const a = Math.abs(angDiff(b.yaw, Math.atan2(b.x - t.rx, b.z - t.rz))); if (a > 1.35 && d > 7 && t !== b.tgt && !(b.hurtT < 1.4 && t.gid === b.lastBy)) continue; if (d * (t === b.tgt ? .6 : 1) >= bs) continue; if (!World.sees(eye, [t.rx, t.ry + t.h * .8, t.rz]) && !World.sees(eye, [t.rx, t.ry + t.h * .45, t.rz])) continue; best = t; bs = d * (t === b.tgt ? .6 : 1); }
    if (best !== b.tgt) b.seenT = 0; b.tgt = best; if (best) { b.mem = [best.rx, best.ry, best.rz]; }
    b.ex = lerp(b.ex, rnd(-1, 1), .4); b.ey = lerp(b.ey, rnd(-1, 1), .4);
  }
  let t = b.tgt && b.tgt.alive ? b.tgt : null; const id = wid(b), w = WEP[id], fz = G.m.du && G.m.du.p === 0; if (t && gold(b) && Math.hypot(t.rx - b.x, t.rz - b.z) > 7) t = null; let wy = b.yaw, wp = 0; I.low = false; I.run = false;
  if (t) {
    b.seenT = fz ? 0 : (b.seenT || 0) + dt; const dx = t.rx - eye[0], dz = t.rz - eye[2], dh = Math.hypot(dx, dz), dy = t.ry + t.h * (b.q > 1.05 ? .84 : .62) - eye[1], er = K.err * b.q * (1.7 - Math.min(1, b.seenT * .7)) * (1 + Math.min(.8, Math.hypot(t.vx || 0, t.vz || 0) / 7)); wy = Math.atan2(-dx, -dz) + b.ex * er; wp = Math.atan2(dy, dh) + b.ey * er * .7;
    const off = Math.max(Math.abs(angDiff(b.yaw, wy)), Math.abs(b.pitch - wp)); if (b.seenT > K.react * b.q && off < .07 + .3 / Math.max(dh, 2) && b.trig <= 0 && (id !== 'knife' || dh < 2.2)) { b.ads = dh > 9 && !!w.zoom; if (tryFire(b)) b.trig = rnd(K.hold) * (id === 'twin' ? .5 : 1); } b.trig = (b.trig || 0) - dt;
    if (b.dyn <= 0 && dh > 9 && dh < 18 && Math.random() < dt * .10) { const y = b.pitch; b.pitch = wp + dh * .022; throwDyn(b); b.pitch = y; }
    b.sT = (b.sT || 0) - dt; if (b.sT <= 0) { b.sT = rnd(.7, 1.9); b.sd = Math.random() < .5 ? -1 : 1; b.stay = Math.random() < .45; b.duck = Math.random() < .28; }
    const want = { coach: 5, twin: 12, win: 20, sharps: 27, knife: .8 }[id] || 10, f = clamp((dh - want) / 6, -1, 1), cs = Math.cos(b.yaw), sn = Math.sin(b.yaw); I.x = cs * b.sd - sn * f; I.z = -sn * b.sd - cs * f; if (b.stay && Math.abs(f) < .9 && id !== 'knife') I.x = I.z = 0; if (id === 'knife') { I.x = -sn; I.z = -cs; I.run = true; } I.low = b.duck && dh > 8; b.path = null;
  } else {
    b.ads = false; if (w.mag && b.ammo[b.slot] < w.mag * .6) startReload(b); const go = botGoal(b), gd = go ? Math.hypot(go[0][0] - b.x, go[0][2] - b.z) + Math.abs(go[0][1] - b.y) : 0; b.gT = (b.gT || 0) - dt; if (go && b.gT <= 0) { b.gT = rnd(1.6, 2.8); b.path = null; b.wait = 0; } if (go && gd < go[1]) { b.path = null; b.wait = .2; wy = b.yaw + Math.sin(G.now * .9 + b.idx) * .8; }
    if (!b.path || b.pi >= b.path.length) { b.wait = (b.wait || 0) - dt; if (b.wait <= 0 && !G.pathBusy) { G.pathBusy = true; b.wait = .3; let to = go ? Nav.at(...go[0]) : null; if (to) b.mem = null; if (!to && b.mem) { to = Nav.at(...b.mem); b.mem = null; } if (!to || !to.ok) { const es = [...G.ents.values()].filter(e => e.alive && foes(b, e)), q = es.length && Math.random() < .55 ? es[rnd(es.length) | 0] : null; to = q ? Nav.at(q.rx, q.ry, q.rz) : null; if (!to || !to.ok) to = Nav.good[rnd(Nav.good.length) | 0]; } b.path = Nav.path(Nav.at(b.x, b.y, b.z), to); b.pi = 1; b.stT = 0; } }
    I.x = I.z = 0; if (b.path && b.pi < b.path.length) {
      let n = b.path[b.pi], d = Math.hypot(n.x - b.x, n.z - b.z); if (d < .5 && Math.abs(n.y - b.y) < 1.3) { b.pi++; b.stT = 0; n = b.path[b.pi] || n; d = Math.hypot(n.x - b.x, n.z - b.z); } I.x = (n.x - b.x) / (d || 1); I.z = (n.z - b.z) / (d || 1); const la = b.path[Math.min(b.pi + 3, b.path.length - 1)]; wy = Math.atan2(b.x - la.x, b.z - la.z); wp = 0;
      b.stT += dt; if (n.y - b.y > .72 && d < 1.15 || b.stT > .9) I.press = Math.random() < dt * 9; if (b.stT > 2.2 || n.y - b.y > 1.7 && !b.lad) { b.path = null; b.wait = 0; } I.run = !!(b.path && b.path.length - b.pi > 7 && (b.st > .3 || b.sprint));
    }
  }
  const mt = K.turn * dt; b.yaw += clamp(angDiff(b.yaw, wy) * Math.min(1, dt * 14), -mt, mt); b.pitch += clamp((wp - b.pitch) * Math.min(1, dt * 14), -mt, mt);
}

/* ---- mac / sunucu gorevi (host) ---- */
const all = () => [...G.ents.values()], scores = () => Rules.scores(G.ents.values()), ranked = () => Rules.rank(G.m, G.ents.values());
const isHost = () => G.host, isOwner = () => !!G.room && (srv() ? G.m.ow === G.peer : G.host);
/* yeni mac: haritayi kur, kendi varliklarini sifirla */
function newMatch() {
  G.mode = G.m.g; G.vote = -1; UI.clear(); loadMap(G.m.mp); G.nades = []; for (const e of G.ents.values()) if (e.own) Object.assign(e, { k: 0, d: 0, s: 0, streak: 0, nem: null, alive: false, respawn: srv() ? .35 : e === G.me ? .05 : rnd(.05, .8), dyn: 0 }); if (!srv() && G.me) G.me.team = freeTeam(G.me);
  if (G.state === 'play') { UI.round(); Snd.play('bell', null, .5); }
}
/* mac durumundaki degisikliklere tepki: kaynak ister sunucu, ister host, ister botlu oyun olsun */
function react() {
  const m = G.m, L = G.last, D = m.du, H = m.hs; if (m.i !== L.i) { G.last = { i: m.i, ph: 0, n: 0, p: '', h: 0, hp: 0, hc: '', sc: H ? H.sc.join() : '' }; newMatch(); return; }
  if (m.ph && !L.ph) UI.end(); L.ph = m.ph; const me = G.me;
  if (D) {
    if (D.n !== L.n) { L.n = D.n; if (me) { me.early = false; me.w0 = 0; } for (const e of G.ents.values()) if (e.own) { if (e.gid === D.a || e.gid === D.b) { e.dyn = 0; spawn(e); } else { e.alive = false; e.respawn = 1e9; } } G.killer = null; UI.dead(null); }
    if (D.p !== L.p) { L.p = D.p; const nm = g => { const e = G.ents.get(g); return e ? e.name : '?'; }; if (D.p === 0) { UI.ann(nm(D.a) + ' - ' + nm(D.b), 'Bekle, çan çalınca çek. Erken basanın silahı tutukluk yapar', 2.8); } else if (D.p === 1) { Snd.play('bell', null, 1.3); if (me && me.early) { me.jam = DUEL.jam; UI.ann('Tutukluk!', 'Çandan önce tetiğe bastın', 1.1); } else { UI.ann('Çek!', '', 1); Snd.play('draw'); } } else if (D.p === 2 && !m.ph) UI.ann(D.l === '-' ? 'Berabere' : nm(D.l) + ' kazandı', '', 2.2); }
  }
  if (H) {
    if (H.h !== L.h) { L.h = H.h; for (const e of G.ents.values()) if (e.own) { if (!srv()) e.team ^= 1; e.alive = false; e.respawn = srv() ? .4 : .1; e.path = null; } UI.clear(); if (me) setTimeout(() => G.state === 'play' && UI.ann('Taraflar değişti', 'Şimdi ' + (me.team ? 'soyguncusun: kasayı aç, altını kaçır' : 'kanunsun: kasayı koru'), 3), 500); Snd.play('bell', null, .8); }
    const M = MAPS[World.id]; if (H.p !== L.hp) { if (H.p) { Snd.play('vault', M.safe, 1.6); if (me) UI.ann('Kasa açıldı', me.team ? 'Altını al, kaçış noktasına götür' : 'Altını kaptırma', 2.2); } L.hp = H.p; if (!H.p && L.sc === H.sc.join() && me) UI.note('Altın kasaya geri döndü'); }
    if (H.c !== L.hc) { L.hc = H.c; const e = H.c && G.ents.get(H.c); if (e) { Snd.play('coin', e === me ? null : [e.rx, e.ry, e.rz], 1); UI.note('Altın ' + (e === me ? 'sende' : e.name + ' adlı haydutta')); if (e === me) UI.ann('Altın sende', 'Kaçış noktasına koş', 2); } else if (H.p) UI.note('Altın yerde'); }
    if (L.sc !== H.sc.join()) { L.sc = H.sc.join(); Snd.play('streak'); if (me && !m.ph) UI.ann('Altın kaçırıldı', 'Bizim ekip ' + H.sc[me.team ^ H.h] + ', rakip ' + H.sc[1 ^ me.team ^ H.h], 2.6); }
    if (!H.p && H.pr > (G.pr0 || 0) && (G.drT = (G.drT || 0) - 1 / 60) <= 0) { G.drT = .55; Snd.play('drill', M.safe, .8); for (let i = 0; i < 6; i++) part(M.safe[0] + rnd(-.3, .3), M.safe[1] + rnd(.6, 1.2), M.safe[2] + rnd(-.3, .3), rnd(-2, 2), rnd(1, 3), rnd(-2, 2), rnd(.2, .5), -.03, [3, 1.8, .6], { a: -1 }); } if (H.pr !== G.pr1) { G.pr0 = G.pr1; G.pr1 = H.pr; }
  }
}
const API = { votes: () => [G.vote, ...[...G.seen.values()].map(s => s.v)], award(g, p, t) { const e = G.ents.get(g); if (e && e.own) award(e, p, t); else if (e) emit('q', 0, g, p, t); }, flip() {} };
function hostTick(dt) {
  if (!srv()) Rules.tick(G.m, dt, all(), API, false); const E = all(), hum = E.filter(e => !e.bot), bots = E.filter(e => e.bot && e.own), want = G.room ? Rules.bots(G.m, hum.length, !priv()) : Math.min(G.m.g === 'duello' ? 1 : G.m.o.b, 9);
  if (bots.length < want) { const o = G.orphans.shift(); addBot(o); } else if (bots.length > want) { const n = [0, 0]; for (const e of E) n[e.team]++; const big = n[0] > n[1] ? 0 : 1; const b = bots.find(e => e.team === big) || bots[0]; G.ents.delete(b.gid); }
  if (teams() && !srv()) { const n = [0, 0]; for (const e of G.ents.values()) n[e.team]++; if (Math.abs(n[0] - n[1]) > 1) { const b = E.find(e => e.bot && e.own && e.team === (n[0] > n[1] ? 0 : 1)); if (b) { b.team ^= 1; b.alive = false; b.respawn = 1; } } }
}

/* duelloda candan once tetige basan cezalanir */
function duelEarly(me, dt) {
  me.w0 = (me.w0 || 0) + dt; if (In.l !== 1) return; In.l = 2; if (me.w0 < .7 || me.early || !me.alive) return; me.early = true; emit('e', me.idx); Snd.play('click'); UI.ann('Erken davrandın', 'Çan çalınca silahın bir an tutukluk yapacak', 1.6);
}

/* ---- cevrimici esitleme ---- */
function pack() {
  const E = []; for (const e of G.ents.values()) if (e.own) E.push([e.idx, r2(e.x), r2(e.y), r2(e.z), Math.round(e.yaw % TAU * 1000), Math.round(e.pitch * 1000), (e.alive ? 1 : 0) | (e.low ? 2 : 0) | (e.ground ? 4 : 0) | (e.prot > 0 ? 8 : 0) | (e.sprint ? 16 : 0) | (e.rel > 0 ? 32 : 0) | (e.ads ? 64 : 0), Math.round(e.hp), e.slot, e.cls, e.k, e.d, e.s, e.streak, e.team, e.look, e.name, e.li || 0]);
  if (srv()) { const x = G.out.map(o => o.ev); return { t: Math.round(performance.now()), e: E, x, v: G.vote }; }
  G.out = G.out.filter(o => G.now - o.t < 1.6).slice(-46); let x = G.out.map(o => o.ev); const p = { t: Math.round(performance.now()), j: G.join, h: G.host ? 1 : 0, e: E, x, v: G.vote, m: G.host ? { ...G.m, r: r2(G.m.r) } : null }; while (x.length > 4 && JSON.stringify(p).length > 3500) p.x = x = x.slice(3); return p;
}
function pull() {
  const list = G.room.list(), ids = new Set(), hosts = []; let low = [G.join, G.peer];
  for (const { id, p } of list) {
    if (!p || !Array.isArray(p.e)) continue; if (p.a) continue; ids.add(id); let s = G.seen.get(id); if (!s) G.seen.set(id, s = { last: null, seq: -1, off: Infinity });
    const j = num(p.j, 0, 1e14); if (p.h) hosts.push([j, id, p.m]); if (j < low[0] || j === low[0] && id < low[1]) low = [j, id]; s.h = !!p.h; s.v = p.v === undefined ? -1 : num(p.v, -1, 2) | 0; if (s.last === p) continue; s.last = p;
    const now = performance.now(), off = now - num(p.t, 0, 1e13); s.off = off < s.off ? off : s.off + Math.min(.6, (off - s.off) * .02); const at = num(p.t, 0, 1e13) + s.off, have = new Set();
    for (const a of p.e.slice(0, 12)) {
      if (!Array.isArray(a)) continue; const idx = num(a[0], 0, 20) | 0; let e = G.ents.get(id + ':' + idx); const fresh = !e; if (fresh) { e = mkEnt(id, idx, {}); if (!idx && G.state === 'play') UI.note(String(a[16] || '?').slice(0, 16) + ' kasabaya geldi'); } have.add(idx); const fl = num(a[6], 0, 255) | 0, x = num(a[1], -60, 60), y = num(a[2], -5, 60), z = num(a[3], -60, 60), was = e.alive;
      e.alive = !!(fl & 1); if (e.alive && !was) { e.buf = []; e.deadT = 0; } e.low = !!(fl & 2); e.h = e.low ? MOVE.low : MOVE.stand; e.ground = !!(fl & 4); e.prot = fl & 8 ? 1 : 0; e.sprint = !!(fl & 16); e.relR = !!(fl & 32); e.ads = !!(fl & 64);
      e.hp = num(a[7], 0, 100); e.slot = num(a[8], 0, 2) | 0; e.cls = num(a[9], 0, 3) | 0; e.k = num(a[10], 0, 999); e.d = num(a[11], 0, 999); e.s = num(a[12], 0, 1e5); e.streak = num(a[13], 0, 999); e.team = num(a[14], 0, 1) | 0; e.look = num(a[15], 0, 7) | 0; e.name = String(a[16] || '?').slice(0, 16);
      const L = e.buf[e.buf.length - 1]; e.buf.push({ t: at, x, y, z, yaw: num(a[4]) / 1000, pitch: num(a[5]) / 1000 }); if (e.buf.length > 24) e.buf.shift(); if (L && at > L.t) { const q = 1000 / (at - L.t); e.vx = clamp((x - L.x) * q, -12, 12); e.vz = clamp((z - L.z) * q, -12, 12); e.vy = clamp((y - L.y) * q, -40, 30); } if (fresh || !L) { e.rx = x; e.ry = y; e.rz = z; }
    }
    for (const e of [...G.ents.values()]) if (e.peer === id && !have.has(e.idx)) G.ents.delete(e.gid);
    if (!srv() && Array.isArray(p.x)) { const f = s.seq < 0; let m = s.seq; for (const ev of p.x) { if (!Array.isArray(ev)) continue; const n = num(ev[0], 0, 1e12); if (n > s.seq) { if (n > m) m = n; if (!f) try { handle(id, ev, false); } catch {} } } s.seq = Math.max(m, 0); }
  }
  for (const [id] of G.seen) if (!ids.has(id)) { G.seen.delete(id); for (const e of [...G.ents.values()]) if (e.peer === id) { if (e.bot) G.orphans.push({ name: e.name, team: e.team, look: e.look, cls: e.cls, k: e.k, d: e.d, s: e.s }); else UI.note(e.name + ' kasabadan ayrıldı'); G.ents.delete(e.gid); } }
  if (srv()) return pullSrv();
  hosts.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)); const H = hosts[0];
  if (H) { G.hostGone = 0; if (G.host && (H[0] < G.join || H[0] === G.join && H[1] < G.peer)) { G.host = false; for (const e of all()) if (e.own && e.bot) G.ents.delete(e.gid); } if (!G.host && H[2]) setM(H[2]); if (!G.host && H[2] && Array.isArray(H[2].ban) && H[2].ban.includes(G.peer)) Net.onkick(); }
  else if (!G.host) { G.hostGone = (G.hostGone || 0) + 1 / 60; if (G.hostGone > 1.3 && low[1] === G.peer) { G.host = true; G.orphans = G.orphans.slice(-12); } }
}
/* agdan gelen mac durumu: tipleri dogrulanir */
function setM(m) {
  if (!m || !Rules.has(MODES, m.g) || !Rules.has(MAPS, m.mp)) return false; const n = Rules.num, id = v => typeof v === 'string' ? v.slice(0, 40) : '', r = Math.max(0, n(m.r, 0, 1300) - (m.at ? (performance.now() - m.at) / 1000 : 0)), M = { i: n(m.i, 0, 1e7), ph: n(m.ph, 0, 1), w: Rules.text(m.w, 60), g: m.g, mp: m.mp, o: Rules.opt(m.o), v: [0, 1, 2].map(i => n(m.v && m.v[i], 0, 20)), wt: m.wt ? 1 : 0, h: id(m.h), ow: id(m.ow), du: null, hs: null };
  if (m.du) M.du = { n: n(m.du.n), a: id(m.du.a), b: id(m.du.b), p: m.du.p === 'w' ? 'w' : n(m.du.p, 0, 2), l: id(m.du.l), t: n(m.du.t), sc: {}, q: Array.isArray(m.du.q) ? m.du.q.slice(0, 12).map(id) : [] }; if (M.du && m.du.sc) for (const k of Object.keys(m.du.sc).slice(0, 12)) M.du.sc[k] = n(m.du.sc[k], 0, 99);
  if (m.hs) M.hs = { h: n(m.hs.h, 0, 1), p: n(m.hs.p, 0, 1), pr: n(m.hs.pr, 0, 1), c: id(m.hs.c), x: n(m.hs.x, -60, 60), y: n(m.hs.y, -5, 60), z: n(m.hs.z, -60, 60), dt: n(m.hs.dt), cd: n(m.hs.cd), sc: [0, 1].map(i => n(m.hs.sc && m.hs.sc[i], 0, 99)) };
  if (!M.du !== (M.g !== 'duello') || !M.hs !== (M.g !== 'soygun')) return false; M.r = M.i === G.m.i && M.ph === G.m.ph && Math.abs(G.m.r - r) < .7 ? G.m.r : r; G.m = M; return true;
}
function pullSrv() {
  const r = G.room; if (r.m && r.m !== G.mRaw) { G.mRaw = r.m; setM(r.m); const h = G.m.h === G.peer; if (G.host && !h) for (const e of all()) if (e.own && e.bot) G.ents.delete(e.gid); G.host = h; }
  for (const [id, ev] of r.evs()) if (Array.isArray(ev)) try { handle(id, ev, false); } catch (e) { console.warn(e); }
  if (r.own) for (const [i, hp, li, k, d, s, st, tm] of r.own) { const e = G.ents.get(G.peer + ':' + i); if (!e) continue; e.yl = [li, hp]; if (r.own !== G.ownRaw) { if (e.alive && li === e.li && hp > 0) e.hp = hp; e.k = k; e.d = d; e.s = s; e.streak = st; if (e.team !== tm) { e.team = tm; e.path = null; } } } G.ownRaw = r.own;
}
function interp(e) {
  const t = performance.now() - 105, B = e.buf; if (!B.length) return; let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1];
  if (b && t >= a.t) { const k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1); if (Math.hypot(b.x - a.x, b.z - a.z) > 6) { e.rx = b.x; e.ry = b.y; e.rz = b.z; } else { e.rx = lerp(a.x, b.x, k); e.ry = lerp(a.y, b.y, k); e.rz = lerp(a.z, b.z, k); } e.yaw = a.yaw + angDiff(a.yaw, b.yaw) * k; e.pitch = lerp(a.pitch, b.pitch, k); }
  else { const q = clamp((t - a.t) / 1000, 0, .12); e.rx = a.x + e.vx * q; e.ry = a.y; e.rz = a.z + e.vz * q; e.yaw = a.yaw; e.pitch = a.pitch; } e.x = e.rx; e.y = e.ry; e.z = e.rz;
}

/* ---- baslat / cik ---- */
const priv = () => !!(G.room && G.room.name.startsWith('oz-'));
async function play(mode, roomName, opt) {
  leave(true); G.state = 'join'; G.ents.clear(); G.seen.clear(); Object.assign(G, { orphans: [], out: [], parts: [], nades: [], hats: [], drops: [], corpses: [], decals: [], tracers: [], last: {}, vote: -1, mRaw: null, ownRaw: null, me: null, muted: new Set(), ban: null, hostGone: 0, killer: null }); G.host = !roomName; G.peer = 'ben'; G.join = Date.now(); const tk = G.tk = {}, nap = t => new Promise(q => setTimeout(q, t)), O = Rules.opt(opt); UI.screen('join');
  if (roomName) {
    let r; try { r = await Net.join(roomName, mode, O); } catch { if (G.tk === tk) { G.state = 'menu'; UI.screen('menu'); UI.toast('Odaya bağlanılamadı. Birkaç saniye sonra yeniden dene ya da botlarla oyna.'); } return; }
    if (G.tk !== tk) { r.leave(); return; } for (let i = 0; i < 40 && !r.me; i++) await nap(80); if (G.tk !== tk) { r.leave(); return; } G.room = r; G.peer = r.me || 'p' + (Math.random() * 1e9 | 0); const t0 = performance.now();
    if (r.srv) { while (!r.m && performance.now() - t0 < 8000) { await nap(40); if (G.tk !== tk) return; } if (!r.m) { leave(); UI.toast('Oda yanıt vermedi. Tekrar dene.'); return; } G.m.i = 0; pull(); }
    else { G.m = Rules.fresh(mode, O); while (performance.now() - t0 < 1500) { await nap(60); if (G.tk !== tk) return; pull(); if (G.seen.size && !G.host && [...G.seen.values()].some(s => s.h) && performance.now() - t0 > 500) break; } G.hostGone = 9; }
  } else G.m = Rules.fresh(mode, O);
  G.mode = G.m.g; $('wait').textContent = MAPS[G.m.mp].n + ' yolunda…'; await nap(40); if (G.tk !== tk) return; loadMap(G.m.mp); $('wait').textContent = 'Kasabaya giriliyor…';
  const sp = World.spawns[0]; G.me = mkEnt(G.peer, 0, { own: true, bot: false, name: (S.nick || 'Yabancı').slice(0, 14), team: freeTeam(), look: rnd(8) | 0, cls: S.cls, x: sp[0], z: sp[1], rx: sp[0], rz: sp[1], respawn: .05 }); G.I = { x: 0, z: 0 }; G.state = 'play'; UI.screen('game'); G.last = { i: -1 };
}
/* insanlari taraflara esit dagit */
function freeTeam(self) { const n = [0, 0], h = [0, 0]; for (const e of G.ents.values()) if (e !== self) { n[e.team]++; if (!e.bot) h[e.team]++; } return h[0] !== h[1] ? (h[0] < h[1] ? 0 : 1) : n[0] <= n[1] ? 0 : 1; }
function leave(silent) { if (G.room) { G.room.leave(); G.room = null; } G.tk = null; if (!silent) { G.state = 'menu'; G.me = null; G.ents.clear(); G.nades = []; UI.screen('menu'); } }

/* ---- oyun dongusu ---- */
let fpsN = 0, fpsT = 0, sendT = 0, hostT = 0;
function update(dt) {
  G.now += dt; G.pathBusy = false; const me = G.me; if (G.state !== 'play') return; if (G.room) pull(); if (!G.me) return; G.m.r = Math.max(0, G.m.r - dt); react();
  if (G.host && (hostT += dt) >= .1) { hostTick(Math.min(hostT, .5)); hostT = 0; } const D = G.m.du;
  if (me) {
    const k = In.k, f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), c = Math.cos(In.yaw), n = Math.sin(In.yaw), I = G.I; me.yaw = In.yaw + (G.punchX || 0) + (G.swY || 0); me.pitch = clamp(In.pitch + (G.swP || 0) + (G.punch || 0) * .55, -1.55, 1.55); I.x = c * s - n * f; I.z = -n * s - c * f; I.low = !!k.KeyC; I.run = !!(k.ShiftLeft || k.ShiftRight); I.press = In.jumpBuf > 0; In.jumpBuf -= dt; if (duel()) { I.run = I.press = false; if (D.p === 0) { I.x = I.z = 0; I.low = false; me.sw = Math.max(me.sw, .22); duelEarly(me, dt); } }
    if (me.alive) {
      const id = wid(me), w = WEP[id]; me.ads = !!(w.zoom && In.r && me.sw <= 0 && !me.lad && me.rel <= 0); if (In.l && In.l === 1) { if (tryFire(me)) In.l = 2; else if (me.cd <= 0 && me.sw <= 0) In.l = 2; } if (In.lUp) { In.lUp -= dt; if (In.l === 2 || In.lUp <= 0) In.l = In.lUp = 0; } if (k.KeyR && me.rel <= 0) startReload(me);
    }
  }
  for (const e of G.ents.values()) {
    if (!e.own) { if (e.alive) interp(e); e.cd = 0; continue; } if (e.prot > 0) e.prot -= dt; e.hurtT += dt;
    if (e.alive) { tickWep(e, dt); if (e.autoRel > 0 && (e.autoRel -= dt) <= 0 && e.ammo[e.slot] <= 0) startReload(e); if (e.hurtT > 7 && e.hp < 100) e.hp = Math.min(100, e.hp + 9 * dt); if (e.bot) { if (G.m.ph) { e.I.x = e.I.z = 0; e.I.press = false; } else { botTick(e, dt); if (duel()) e.I.run = e.I.press = false; if (D && D.p === 0) { e.I.x = e.I.z = 0; e.I.press = false; } } }
      if (srv() && e.yl && G.ownRaw) { e.deny = e.yl[0] === e.li && e.yl[1] > 0 ? 0 : (e.deny || 0) + dt; if (e.deny > 1.6 + (Net.rtt || 0) / 700) { e.alive = false; e.respawn = .1; e.deny = 0; } } } // sunucu bu dogusu kabul etmedi: yeniden dog
    else if (!G.m.ph && !(D && D.p !== 'w') && (e.respawn -= dt) <= 0) { if (e === me) e.cls = S.cls; else if (Math.random() < .3) e.cls = rnd(4) | 0; spawn(e); }
  }
  G.acc = Math.min(G.acc + dt, .1); const H = 1 / 120; while (G.acc >= H) { G.acc -= H; for (const e of G.ents.values()) if (e.own && e.alive) { const I = e === me ? G.I : e.I; stepBody(e, I, H); if (I.jumped) { I.jumped = false; I.press = false; if (e === me) In.jumpBuf = 0; } } }
  const a = G.acc / H; for (const e of G.ents.values()) if (e.own) { e.rx = lerp(e.px, e.x, a); e.ry = lerp(e.py, e.y, a); e.rz = lerp(e.pz, e.z, a); if (Math.abs(e.y - e.py) > .2 && e.ground) e.ry = e.y; }
  for (const n of G.nades) { // dinamit fizigi
    n.t -= dt; n.r += dt * 9; let q = Math.ceil(dt / .012); const d = dt / q; while (q--) { n.vy -= 21 * d; for (const x of ['x', 'y', 'z']) { const v = 'v' + x, o = n[x]; n[x] += n[v] * d; if (World.hit(n.x, n.y - .08, n.z, .08, .16)) { n[x] = o; n[v] *= -.42; if (x === 'y') { n.vx *= .82; n.vz *= .82; } } } } if (Math.random() < dt * 40) part(n.x, n.y + .2, n.z, rnd(-1, 1), rnd(1, 2), rnd(-1, 1), .25, .05, [1, .85, .3]); if (n.t <= 0 && n.own) { n.dead = 1; explode(n); } else if (n.t < -1.5) n.dead = 1;
  }
  G.nades = G.nades.filter(n => !n.dead); if (G.room) { sendT -= dt; if (sendT <= 0) { sendT = .042; if (G.room.set(pack()) && srv()) G.out = []; } }
}

/* ---- cizim ---- */
function drawGun(id, M, add, far, fn, flip, lev = 0, drum = 0) {
  const g = GUN[id], o = { pal: g.p, add, flip }; fn.call(R, mdl(far && MODELS[g.m + '_lod'] ? g.m + '_lod' : g.m), M, o); if (g.drum) fn.call(R, mdl('tambur'), M4.chain(M, T(...g.drum), RZ(drum)), o); if (g.lever) fn.call(R, mdl(g.lever), lev ? M4.chain(M, T(0, .024, -.055), RX(-lev), T(0, -.024, .055)) : M, o);
}
const ST = {};
function drawEnt(e, dt) {
  if (!e.alive) return;
  const L = LOOKS[lookOf(e)], d = Math.hypot(e.rx - G.cam.x, e.rz - G.cam.z), body = ['kanun', 'haydut', 'cowboy'][L.body], id = wid(e), fs = Math.sin(e.yaw), fc = Math.cos(e.yaw), sp = Math.hypot(e.vx, e.vz), far = d > 13; e.levT = Math.max(0, (e.levT || 0) - dt); e.t = (e.t || e.idx * 2) + dt;
  if (sp > .15) e.phase += dt * TAU * sp / (.62 + sp * .33); e.kick = Math.max(0, e.kick - dt * 5.5); e.hitF = Math.max(0, (e.hitF || 0) - dt * 9); e.lowA = damp(e.lowA || 0, e.low ? 1 : 0, 9, dt); e.airA = damp(e.airA || 0, e.ground || e.lad ? 0 : 1, 9, dt); e.runA = damp(e.runA || 0, e.sprint ? 1 : 0, 9, dt); e.relA = damp(e.relA || 0, e.rel > 0 || e.relR ? 1 : 0, 9, dt); e.aimA = damp(e.aimA || 0, e.ads ? 1 : 0, 9, dt); e.throwT = Math.max(0, (e.throwT || 0) - dt);
  e.vfx = damp(e.vfx || 0, -(e.vx * fs + e.vz * fc), 10, dt); e.vsx = damp(e.vsx || 0, e.vx * fc - e.vz * fs, 10, dt); if (e.alive && e.ground && sp > 1.2 && (e.stepD += sp * dt) > .31 + sp * .165) { e.stepD = 0; Snd.play('step', [e.rx, e.ry, e.rz], e.low ? .35 : e.sprint ? 1.5 : 1, World.under(e.rx, e.ry, e.rz)); }
  const { B, Bm, P } = poseEnt(e, dt), add = e.hitF > 0 ? [.40, .07, .04, e.hitF * .20] : e.prot > 0 ? [.35, .26, .12, .22 + .12 * Math.sin(G.now * 9)] : null, pal = L.pal, hR = far ? 'elR_lod' : 'elR', hL = far ? 'elL_lod' : 'elL', GM = M4.mul(Bm, P.G);
  R.draw(mdl(far ? body + '_lod' : body), Bm, { pal, add, bones: B });
  if (!e.lad) { drawGun(id, GM, add, far, R.draw, 0, id === 'win' && e.levT > 0 ? Math.sin(clamp(e.levT / .5, 0, 1) * Math.PI) * .75 : 0, 0); if (P.GL) drawGun(id, M4.mul(Bm, P.GL), add, far, R.draw, 1); e.gunM = GM; e.gunId = id; e.muz = M4.pt(GM, ...GUN[id].mz); R.draw(mdl(hR), M4.mul(Bm, P.HR), { pal, add }); } else R.draw(mdl('elF'), M4.mul(Bm, P.fr), { pal, add });
  if (P.HL) R.draw(mdl(P.GL ? hR : hL), M4.mul(Bm, P.HL), { pal, add, flip: !!P.GL }); else R.draw(mdl('elF'), M4.chain(Bm, P.fl, M4.S(-1, 1, 1)), { pal, add, flip: 1 });
}
function poseEnt(e, dt) {
  const f = e.fl || (e.fl = [0, 0, 0, 0]); for (let i = 0; i < 2; i++) { f[i + 2] += (-f[i] * 190 - f[i + 2] * 17) * Math.min(dt, .03); f[i] = clamp(f[i] + f[i + 2] * Math.min(dt, .03), -.75, .75); } // vurulma sarsintisi: yay
  const B = e.B || (e.B = bonesOf()), P = poseChar({ t: e.t || 0, spd: Math.hypot(e.vfx || 0, e.vsx || 0), mf: e.vfx || 0, ms: e.vsx || 0, phase: e.phase, lowA: e.lowA || 0, airA: e.airA || 0, runA: e.runA || 0, relA: e.relA || 0, aimA: e.aimA || 0, pitch: e.pitch, kick: e.kick, wep: wid(e), throwT: e.throwT || 0, climb: e.lad ? 1 : 0, hx: f[0], hz: f[1] }, B); return { B, P, Bm: M4.mul(T(e.rx, e.ry, e.rz), RY(e.yaw)) };
}
/* birinci sahis: silah, kollar */
const V = { bob: 0, ads: 0, rel: 0, sx: 0, sy: 0, kick: 0, drum: 0, run: 0 };
function drawView(e, dt, cam) {
  const id = wid(e), g = GUN[id], w = WEP[id], sp = Math.hypot(e.vx, e.vz), L = LOOKS[lookOf(e)], hp = { pal: L.body === 1 ? (L.pf || (L.pf = (() => { const p = new Float32Array(L.pal); p.set(L.pal.subarray(6, 9), 3); return p; })())) : L.pal }; V.ads = damp(V.ads, e.ads ? 1 : 0, 18, dt); V.bob += dt * (e.ground ? 2.2 + sp * 1.18 : .5) * (sp > .3 ? 1 : 0); if (w.scope && V.ads > .93) { e.flash = 0; V.kick = 0; return; }
  V.sx = damp(V.sx, clamp(In.dx || 0, -60, 60) * .0011, 9, dt); V.sy = damp(V.sy, clamp(In.dy || 0, -60, 60) * .0011, 9, dt); In.dx = In.dy = 0; if (e.flash === 1) { V.kick = 1; V.k1 = V.k1 || 0; if (id === 'twin' && e.shots % 2) V.k2 = 1; else V.k1 = 1; V.dt = (V.dt || 0) + TAU / 6; } V.kick = damp(V.kick, 0, 8, dt); V.k1 = damp(V.k1 || 0, 0, 8, dt); V.k2 = damp(V.k2 || 0, 0, 8, dt); V.drum = damp(V.drum, V.dt || 0, 14, dt); V.run = damp(V.run, e.sprint ? 1 : 0, 7, dt); V.lad = damp(V.lad || 0, e.lad ? 1 : 0, 8, dt);
  const r = e.rel > 0 ? 1 - e.rel / e.relMax : 0, rl = e.rel > 0 ? w.single ? 1 : smooth(0, .16, r) * (1 - smooth(.84, 1, r)) : 0; V.rel = damp(V.rel, rl, 10, dt); V.air = damp(V.air || 0, e.ground ? 0 : clamp(-e.vy * .008, -.05, .05), 8, dt); V.land = damp(V.land || 0, e.landT > 0 ? 1 : 0, 10, dt); const sw = clamp(e.sw / .32, 0, 1), a = V.ads * V.ads * (3 - 2 * V.ads), free = 1 - a * .9, mv = Math.min(sp / 4, 1.3) * (e.ground ? 1 : .2) * free, bx = Math.sin(V.bob) * .010 * mv, by = -Math.abs(Math.cos(V.bob)) * .012 * mv, idle = free * .0028 + a * .0007, t = G.now, run = V.run, long = !!g.hl;
  const C = M4.chain(T(cam.x, cam.y, cam.z), RY(cam.yaw), RX(cam.pitch), RZ(cam.roll)), wob = w.single ? Math.sin(r * Math.PI * 2) * .02 * V.rel : 0;
  const one = (s, k, dr) => {
    const p = V3.l(g.hip, g.ads, a), x = p[0] + bx + Math.sin(t * 1.1) * idle - V.sx * .35 + run * (long ? -.02 : .02), y = p[1] + by + Math.sin(t * 1.7) * idle + V.sy * .3 + V.air - sw * .30 - V.lad * .4 - V.land * .035 - run * (long ? .035 : .05) - V.rel * (long ? .02 : -.02) + k * .006, z = p[2] + k * (long ? .060 : .028) + run * .06;
    let M = M4.chain(C, T(x * s, y, z), RY((-V.sx * 1.1 * s + (1 - a) * .02 * (1 - run) + run * (long ? .85 : .18) + V.rel * (long ? .32 : .28)) * (s > 0 ? 1 : -1)), RX(k * (long ? .075 : .27) + V.sy * .9 - sw * .9 + run * (long ? -.10 : .42) + V.rel * (long ? .26 : .50) + wob), RZ((Math.sin(V.bob) * .010 * mv + V.rel * (long ? -.42 : .38) + run * (long ? .22 : 0)) * s)); if (id === 'knife') M = M4.chain(M, T(-k * .10, k * .03, -k * .22), RY(k * .5 + .16), RX(.42 - k * .75), RZ(-.35 - k * .5)); if (s < 0) M = M4.chain(M, M4.S(-1, 1, 1));
    const f = s < 0, sg = GUN[id]; const lv = sg.lever ? (id === 'win' ? Math.sin(clamp((G.lever = Math.max(0, (G.lever || 0) - dt)) / .42, 0, 1) * Math.PI) * .85 : V.rel * .8) : 0; drawGun(id, M, null, false, R.drawView, f, lv, dr); const HM = M4.mul(M, g.hr); R.drawView(mdl('elR'), HM, { ...hp, flip: f }); R.drawView(mdl('kolR'), HM, { ...hp, flip: f });
    if (long) { const q = V.rel > .2 ? V3.l(g.hl, [-.012, .012 + wob, -.075], smooth(.2, .8, V.rel)) : g.hl, HL = M4.mul(M, T(...q)); R.drawView(mdl('elL'), HL, hp); R.drawView(mdl('kolL'), HL, hp); }
    else if (id === 'colt' && V.rel > .05) { const HL = M4.chain(M, T(-.012, .03 - (1 - V.rel) * .3 + wob * 1.5, -.03), RZ(-.5), RY(.2)); R.drawView(mdl('elL'), HL, hp); R.drawView(mdl('kolL'), HL, hp); }
  };
  if (id === 'twin') { one(1, V.k1, V.drum); one(-1, V.k2, V.drum); } else one(1, V.kick, V.drum);
  if (e.throwT > 0) { e.throwT -= dt; const k = 1 - e.throwT / .3, HM = M4.chain(C, T(-.22, -.22 + Math.sin(k * 3) * .16, -.36 - k * .16), RX(.9 - k * 1.3), M4.S(-1, 1, 1)); R.drawView(mdl('elR'), HM, { ...hp, flip: 1 }); R.drawView(mdl('kolR'), HM, { ...hp, flip: 1 }); }
  e.flash = 0;
}
function drawScene(dt) {
  const cam = G.cam, me = G.me, ey = [cam.x, cam.y, cam.z]; if (World.blades) R.draw(World.blades, M4.chain(T(...World.bladeAt), RZ(G.now * .55)));
  for (const e of G.ents.values()) if (e !== me) drawEnt(e, dt); else e.deadT += dt; drawCorpses(dt); drawHeist();
  for (const n of G.nades) { R.draw(mdl('dyn'), M4.chain(T(n.x, n.y, n.z), RY(n.r * .6), RX(n.r)), { pal: GUN.dyn.p }); R.point(n.x, n.y + .12, n.z, -.10, [3, 1.8, .6], -.9 * rnd(.5, 1)); }
  G.hats = G.hats.filter(h => { h.t += dt; const ny = h.y + h.vy * dt; if (World.hit(h.x, ny, h.z, .1, .03)) { if (h.vy < 0) { h.w = 0; h.r = damp(h.r, Math.round(h.r / Math.PI) * Math.PI, 12, dt); } h.vy = 0; h.vx *= .85; h.vz *= .85; } else { h.y = ny; h.vy -= 9 * dt; h.vy *= 1 - dt * .8; } h.x += h.vx * dt; h.z += h.vz * dt; h.r += h.w * dt; const L = LOOKS[h.look]; R.draw(mdl('sapka' + L.body), M4.chain(T(h.x, h.y + .03, h.z), RY(h.yaw), RX(h.r), T(0, -1.74, 0)), { pal: L.pal }); return h.t < 9; });
  G.drops = G.drops.filter(h => { h.t += dt; const ny = h.y - h.vy * dt; if (World.hit(h.x, ny, h.z, .04, .03)) { h.f = 1; } else { h.y = ny; h.vy += 14 * dt; } h.k = damp(h.k || 0, h.f ? 1 : .3, 9, dt); const yaw = Math.atan2(h.m[8], h.m[10]), F = M4.chain(T(h.x, h.y + .02, h.z), RY(yaw), RZ(1.5)), A = rotOnly(h.m); drawGun(h.id, blendM(A, [h.x, h.y, h.z], rotOnly(F), [h.x, h.y + .03, h.z], h.k), null, true, R.draw); return h.t < 9; });
  G.parts = G.parts.filter(p => { if ((p.t += dt) > p.life) return false; const k = p.t / p.life; p.vy -= p.g * dt; if (p.drag) { const q = Math.exp(-p.drag * dt); p.vx *= q; p.vy *= q; p.vz *= q; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .02 && p.vy < 0 && p.s > 0) { p.y = .02; p.vy *= -.3; p.vx *= .6; p.vz *= .6; } R.point(p.x, p.y, p.z, p.s * (p.grow ? 1 + p.grow * Math.sqrt(k) : 1), p.c, p.a * (p.s < 0 ? (1 - k) * Math.min(1, p.t * 30 + (p.a < 0 ? 1 : 0)) : k > .7 ? (1 - k) / .3 : 1)); return true; });
  for (let i = 0; i < 34; i++) { const s = i * 37.7, t = G.now * .25 + s; const dx = Math.sin(s * 1.7 + t * .3) * 8, dz = ((s * 1.3 + G.now * .7) % 18) - 9; R.point(cam.x + dx, .3 + (s * .37 + Math.sin(t) * .5) % 4, cam.z + dz, -.018, [.9, .72, .5], .28 * smooth(1.5, 3.5, Math.hypot(dx, dz))); }
  for (const d of G.decals) R.quadAt(d.p, d.u, d.v, d.c || [.006, .004, .003], .85);
  G.tracers = G.tracers.filter(q => { q.t += dt; const L = .07; if (q.t > L) return false; const k = q.t / L, v = q.b.map((x, i) => x - q.a[i]), s = k * .7, o = q.a.map((x, i) => x + v[i] * s), n = q.a.map((x, i) => x + v[i] * Math.min(1, s + .3)); R.line(o, n, q.own ? .004 : .007, [1, .80, .5], .38 * (1 - k), ey); return true; });
}
/* altin cuvali, kacis noktasi halkasi */
let SACK = null;
function drawHeist() {
  const H = G.m.hs; if (!H || G.state !== 'play') return; const M = MAPS[World.id], O = M.out;
  if (!SACK) { const b = new MB(), c = '#b08d55'; b.grid((u, v) => { const r = .24 * Math.sin(Math.PI * Math.pow(v, .72)) * (1 + .05 * Math.sin(u * TAU * 7) * v) + .012, a = u * TAU; return [Math.cos(a) * r, v * .46, -Math.sin(a) * r]; }, 28, 14, c, MAT.CLOTH, (u, v) => [u * 1.5, v], true); b.cyl(0, .43, 0, .055, .055, .045, 'y', 14, '#5a4030', MAT.LEATHER); b.cyl(0, .50, 0, .05, .10, .10, 'y', 14, c, MAT.CLOTH); for (let i = 0; i < 5; i++) b.at(M4.chain(T(Math.cos(i * 1.3) * .2, .05, Math.sin(i * 1.3) * .2 + .16), RY(i)), q => q.box(-.09, -.04, -.045, .09, .03, .045, '#d9a441', MAT.METAL, { t: .8 })); SACK = R.mesh(b); }
  if (H.p) { const e = H.c && G.ents.get(H.c); if (!e) { R.draw(SACK, T(H.x, H.y, H.z), {}); if (Math.random() < .3) part(H.x + rnd(-.3, .3), H.y + rnd(.1, .7), H.z + rnd(-.3, .3), 0, .4, 0, .7, -.05, [2.2, 1.5, .4], { g: 0, a: .8 }); } else if (e !== G.me) R.draw(SACK, M4.chain(T(e.rx + Math.sin(e.yaw) * .28, e.ry + e.h * .52, e.rz + Math.cos(e.yaw) * .28), RY(e.yaw)), {}); }
  if (H.p || G.me && G.me.team) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + G.now * .25; R.point(O[0] + Math.cos(a) * 2.6, O[1] + .12 + .08 * Math.sin(G.now * 3 + i), O[2] + Math.sin(a) * 2.6, -.11, [2.4, 1.5, .35], H.p ? .9 : .4); }
}
function camera(dt) {
  const c = G.cam, me = G.me, as = innerWidth / innerHeight, hf = v => 2 * Math.atan(Math.tan(v * Math.PI / 360) / (16 / 9)); G.shake = Math.max(0, G.shake - dt * 2.6);
  if (G.state === 'play' && me) {
    if (me.alive) {
      const sp = Math.hypot(me.vx, me.vz), w = WEP[wid(me)]; me.eyeOff = damp(me.eyeOff, 0, 9, dt); G.eh = damp(G.eh || 1.62, eyeH(me), 9, dt); G.punch = damp(G.punch || 0, 0, 6, dt); G.punchX = damp(G.punchX || 0, 0, 6, dt);
      const mv = me.ground ? Math.min(1.4, sp / 4) * (me.ads ? .35 : 1) : 0, bob = -Math.abs(Math.cos(V.bob)) * .030 * mv, sb = Math.sin(V.bob) * .016 * mv; c.x = me.rx + Math.cos(In.yaw) * sb; c.y = me.ry + G.eh + me.eyeOff + bob; c.z = me.rz - Math.sin(In.yaw) * sb; G.camEye = [c.x, c.y, c.z]; c.yaw = In.yaw; const br = me.ads ? (1 - (me.low ? .5 : 0)) * (w.scope ? .0016 : .0008) * (1.6 - me.st) : 0; c.pitch = clamp(In.pitch + Math.sin(G.now * 1.3) * br, -1.55, 1.55); c.yaw += Math.sin(G.now * .9) * br; const side = me.vx * Math.cos(In.yaw) - me.vz * Math.sin(In.yaw); c.roll = damp(c.roll, -side * .0022 + Math.sin(V.bob) * .0022 * mv, 8, dt); G.swP = c.pitch - In.pitch; G.swY = c.yaw - In.yaw;
      const z = me.ads ? 2 * Math.atan(Math.tan(hf(S.fov) / 2) / w.zoom) : hf(S.fov + (me.sprint ? 4 : 0)); G.kfov = damp(G.kfov || 0, 0, 7, dt); c.fov = damp(c.fov, z * (1 - G.kfov * .055), me.ads ? 19 : 12, dt); G.zoom = Math.tan(hf(S.fov) / 2) / Math.tan(c.fov / 2);
      if (me.ground && sp > 1 && (me.stepD += sp * dt) > .31 + sp * .165) { me.stepD = 0; Snd.play('step', null, me.low ? .2 : me.sprint ? .85 : .5, World.under(me.rx, me.ry, me.rz)); }
    } else if (G.m.du && G.m.du.p !== 'w' && G.me.gid !== G.m.du.a && G.me.gid !== G.m.du.b) { // duello seyircisi
      const D = MAPS[World.id].duel, a = G.ents.get(G.m.du.a), b = G.ents.get(G.m.du.b), mx = a && b ? (a.rx + b.rx) / 2 : (D[0][0] + D[1][0]) / 2, mz = a && b ? (a.rz + b.rz) / 2 : D[0][1], my = a && b ? (a.ry + b.ry) / 2 : 0, an = G.now * .05 + 1.57; let r = 12; const o = [mx, my + 1.4, mz], dx = Math.cos(an), dz = Math.sin(an) * .8, l = Math.hypot(dx, .32, dz), w = World.ray(...o, dx / l, .32 / l, dz / l, r); r = Math.max(2.5, w.t - .5); c.x = damp(c.x, mx + dx / l * r, 2.5, dt); c.y = damp(c.y, o[1] + .32 / l * r, 2.5, dt); c.z = damp(c.z, mz + dz / l * r, 2.5, dt); const tx = mx - c.x, ty = my + 1 - c.y, tz = mz - c.z; c.yaw = Math.atan2(-tx, -tz); c.pitch = Math.atan2(ty, Math.hypot(tx, tz)); c.roll = 0; c.fov = damp(c.fov, hf(80), 3, dt); G.camEye = null;
    } else { const K = G.killer && G.ents.get(G.killer), up = me.ry + 1.5 + clamp(me.deadT, 0, 1) * .5; c.y = damp(c.y, up, 3, dt); const bx = c.x + Math.sin(c.yaw) * dt * 1.2, bz = c.z + Math.cos(c.yaw) * dt * 1.2; if (me.deadT < 1.2 && World.free(bx, c.y - .2, bz, .2, .4)) { c.x = bx; c.z = bz; } if (K) { const dx = K.rx - c.x, dy = K.ry + 1.2 - c.y, dz = K.rz - c.z; c.yaw += angDiff(c.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 3.5); c.pitch = damp(c.pitch, Math.atan2(dy, Math.hypot(dx, dz)), 3.5, dt); } c.roll = damp(c.roll, 0, 4, dt); c.fov = damp(c.fov, hf(K ? 62 : 80), 3, dt); G.camEye = null; }
    const s = G.shake * G.shake; c.pitch += (me.alive ? G.punch * .55 : 0) + s * rnd(-.02, .02); c.yaw += (me.alive ? G.punchX : 0) + s * rnd(-.02, .02);
  } else { // menu: ana caddede bekleyen kovboy
    const w = as > 1.25, t = G.now * .16, q = World.view, [lx, l1, l2] = q.look, lz = w ? l1 : l2; c.x = q.cam[0] + Math.sin(t) * .12; c.y = q.cam[1] + Math.sin(t * 1.3) * .03; c.z = q.cam[2]; c.yaw = Math.atan2(-(lx - c.x), -(lz - c.z)) + (w ? .1 : 0); c.pitch = w ? .015 : 0; c.roll = 0; c.fov = w ? .80 : 1.0;
  }
  Snd.ear = { x: c.x, y: c.y, z: c.z, yaw: c.yaw };
}
const Doll = { gid: '', idx: 0, x: -13.7, y: 0, z: -2.62, rx: -13.7, ry: 0, rz: -2.62, vx: 0, vz: 0, yaw: 1.62, pitch: -.02, alive: true, ground: true, phase: 0, kick: 0, h: 1.78, slot: 0, cls: 0, team: 0, look: 0, rel: 0, stepD: 0, prot: 0 };
let lastT = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (t - lastT) / 1000 || .016); lastT = t; if (document.hidden) return; tickAll(dt);
}
function tickAll(dt) {
  update(dt); camera(dt); drawScene(dt); if (G.state === 'play' && G.me && G.me.alive) drawView(G.me, dt, G.cam); if (G.state === 'menu' || G.state === 'join') { Doll.cls = S.cls; Doll.rx = Doll.x; drawEnt(Doll, dt, true); }
  R.render(G.cam, G.now); UI.tick(dt); fpsN++; fpsT += dt; if (fpsT > 1.5) { const f = fpsN / fpsT; G.fps = f; fpsN = fpsT = 0; if (S.gfx !== 'yuksek' && G.state === 'play') { if (f < 50 && R.scale <= .56) { if (f < 42 && R.shSize > 1024) R.setShadow(1024); } else if (f < 50) R.scale = Math.max(.55, R.scale - (f < 35 ? .2 : .1)); else if (f > 58 && R.scale < (S.gfx === 'dusuk' ? .72 : 1)) R.scale = Math.min(1, R.scale + .05); } }
}
function setGfx() { R.scale = S.gfx === 'dusuk' ? .72 : 1; R.setShadow(S.gfx === 'dusuk' ? 1024 : S.gfx === 'yuksek' ? 4096 : 2048); const t = S.gfx === 'dusuk' ? 512 : 1024; if (R.ts !== t) { R.ts = t; R.textures(t); } }
/* haritayi kur: ag, carpisma, bot yollari, isik hacmi. Zaten yukluyse bir sey yapmaz */
function loadMap(id) {
  if (!MAPS[id]) id = 'kasaba'; if (World.id === id) return; G.decals = []; G.parts = []; G.corpses = []; G.hats = []; G.drops = []; G.nades = []; G.tracers = []; buildWorld(R, id); Nav.build(); volume(id); const d = World.view.doll; Object.assign(Doll, { x: d[0], y: d[1], z: d[2], rx: d[0], ry: d[1], rz: d[2], yaw: d[3] });
}
const VOLC = {};
async function volume(id) { // gokyuzu gorunurluk hacmi (vol.js), deflate sikistirmali
  R.setVol(new Uint8Array([200]), 1, 1, 1); if (!VOL[id]) return;
  try { if (!VOLC[id]) { const s = atob(VOL[id]), d = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i); VOLC[id] = new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } if (World.id === id) R.setVol(VOLC[id], VOL.x, VOL.y, VOL.z); } catch (e) { console.warn('hacim', e); }
}
function boot() {
  R = new Renderer(document.getElementById('gl')); setGfx(); loadMap('kasaba');
  document.addEventListener('visibilitychange', () => { // gizli sekme: odadan cekil, donunce geri gel
    if (!G.room || G.state !== 'play') return; if (document.hidden) { G.host = false; for (const e of [...G.ents.values()]) if (e.own && e.bot) G.ents.delete(e.gid); G.me.alive = false; G.me.respawn = .4; G.room.set({ e: [], x: [], h: 0, m: null, a: 1 }); } else { G.hostGone = 0; G.out = []; G.room.set({ a: null }); } });
  Net.onfull = () => { leave(); UI.toast('Bu oda dolu (en çok 10 kişi). Başka bir kod dene.'); };
  Net.onkick = h => { if (G.room) { leave(); UI.toast(h ? 'Sunucu hareketlerini doğrulayamadı ve bağlantını kesti.' : 'Oda sahibi seni odadan çıkardı.'); } }; Net.onchat = m => UI.chat(m);
  Net.ondrop = () => { if (G.room) { leave(); UI.toast('Bağlantı koptu, menüye döndün.'); } }; lastT = performance.now(); requestAnimationFrame(frame);
}
