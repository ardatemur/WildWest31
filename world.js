'use strict';
const { T, RX, RY, RZ } = M4;
/* ALTIPATLAR - harita araclari, Tozluk kasabasi, yol bulma. Diger haritalar: maps.js, carpisma: rules.js */

const HX = 44, HZ = 32;            // haritanin yari boyutlari (metre)
const World = geo({ id: '', boxes: [], ladders: [], spawns: [], grid: new Map(), blades: null, lamps: [] });

const PAL = {
  sand: '#c6a07a', wood: '#7c624a', dark: '#5a4636', pale: '#97805f', rock: '#a9674a', rock2: '#9b5a40', roof: '#6a5445',
  teal: '#5a7672', cream: '#d3c5a8', ox: '#7b4438', mustard: '#a3834f', white: '#d8d1c2', blue: '#5b7186', iron: '#4a4a4c', brass: '#a98344', hay: '#9c8253', green: '#64764a', stone: '#a89a88'
};
const PAINTED = new Set(['teal', 'cream', 'ox', 'mustard', 'white', 'blue'].map(k => PAL[k]));
/* surekli 3B gurultu: kaya ve ucurumlar icin */
function noise3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), h = (a, b, c) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1440662683); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 2147483648 - 1; }; let r = 0; for (let i = 0; i < 8; i++) { const a = i & 1, b = i >> 1 & 1, c = i >> 2; r += h(X + a, Y + b, Z + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); } return r; }
const fbm3 = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); a *= .5; x = x * 2.03 + 5; y = y * 2.03 + 3; z = z * 2.03 + 7; } return s; };
/* puruzsuz normalli parametrik yuzey; fn(i,j)->[x,y,z] */
MB.prototype.grid = function (fn, nu, nv, col, mat, uv, wrap, flip) {
  if (typeof col === 'string') col = rgb(col); const p = [], g = (i, j) => p[j * (nu + 1) + i]; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { let q = fn(i / nu, j / nv); if (this.m) q = M4.pt(this.m, ...q); p.push(q); }
  const nr = (i, j) => { const a = g(wrap && i === 0 ? nu - 1 : Math.max(i - 1, 0), j), b = g(wrap && i === nu ? 1 : Math.min(i + 1, nu), j), c = g(i, Math.max(j - 1, 0)), d = g(i, Math.min(j + 1, nv)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = (Math.hypot(...n) || 1) * (flip ? -1 : 1); return n.map(x => x / l); };
  const P = (i, j) => { const q = g(i, j), n = nr(i, j), t = uv ? uv(i / nu, j / nv, q) : [q[0], q[2]]; this.v.push(...q, ...n, ...col, t[0], t[1], mat); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = flip ? [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; for (const [a, b] of o) P(i + a, j + b); } return this;
};

/* harita gorunumu: gunes yonu, rengi, gok tonu, kaya ve toprak rengi */
const LOOKM = {
  kasaba: { sun: [.56, .50, .50], sc: [5.0, 3.78, 2.78], sk: [1, 1, 1], rock: '#a9674a', rock2: '#9b5a40', soil: [.405, .268, .165], cy: 1 },
  istasyon: { sun: [-.42, .74, .52], sc: [4.7, 3.95, 3.15], sk: [.95, 1.0, 1.07], rock: '#b08a66', rock2: '#9f7a58', soil: [.43, .315, .205], cy: .72 },
  maden: { sun: [.70, .36, -.46], sc: [5.5, 3.45, 2.05], sk: [1.08, .93, .86], rock: '#8c4c39', rock2: '#7c4231', soil: [.40, .215, .125], cy: 1.2 }
};
const SURF = m => m === MAT.ROCK || m === MAT.BRICK || m === MAT.METAL ? 'T' : m === MAT.HAY || m === MAT.SAND ? 'S' : 'W'; // ayak sesi zemini
World.under = (x, y, z) => { let top = 0, f = 'S'; World.near(x, z, .2, b => { if (!b.edge && b.y1 > top && b.y1 < y + .25 && x + .2 > b.x0 && x - .2 < b.x1 && z + .2 > b.z0 && z - .2 < b.z1) { top = b.y1; f = b.f === 'R' ? 'W' : b.f || 'W'; } return false; }); return top > y - .5 ? f : 'S'; };

function buildWorld(R, id = 'kasaba') {
  for (const m of R.statics) R.drop(m); R.statics = []; if (World.blades) R.drop(World.blades); Object.assign(World, { id, boxes: [], ladders: [], spawns: [], blades: null, lamps: [], view: null, grid: new Map() });
  const mb = new MB(), ran = seeded(1881), LK = LOOKM[id], P = { ...PAL, rock: LK.rock, rock2: LK.rock2 }, A = MAT; R.mood(LK);
  const col = (x0, y0, z0, x1, y1, z1, o) => { World.boxes.push({ x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), ...o }); };
  const mm = (c, m) => m === undefined ? A.FLAT : PAINTED.has(c) ? (m === A.PLANK ? A.PAINT : m === A.VPLANK ? A.VPAINT : m) : m;
  const rockBox = (x0, y0, z0, x1, y1, z1, c) => { // yuvarlatilmis, gurultuyle asinmis kaya
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2, r = Math.min(.55, hx * .5, hy * .6, hz * .5), am = Math.min(.42, r * .75);
    const f = p => { const q = [clamp(p[0], -hx + r, hx - r), clamp(p[1], -hy + r, hy - r), clamp(p[2], -hz + r, hz - r)], d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(...d) || 1, x = cx + q[0] + d[0] / l * r, y = cy + q[1] + d[1] / l * r, z = cz + q[2] + d[2] / l * r; const n = fbm3(x * .75, y * .75, z * .75) * am * 1.5 - am * .12, st = (noise3(x * .15, y * 2.3, z * .15)) * am * .35; return [x + d[0] / l * (n + st), y0 < .3 && y < .15 ? y0 - .1 : y + (y > y1 - .2 ? Math.min(0, n * .35) : 0), z + d[2] / l * (n + st)]; };
    const gn = (a) => clamp(Math.round(a / .34), 5, 40), F = (o, u, v, nu, nv) => mb.grid((s, t) => f([o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t]), nu, nv, c, A.ROCK), X = 2 * hx, Y = 2 * hy, Z = 2 * hz, nx = gn(X), ny = gn(Y), nz = gn(Z);
    F([-hx, -hy, hz], [X, 0, 0], [0, Y, 0], nx, ny); F([hx, -hy, -hz], [-X, 0, 0], [0, Y, 0], nx, ny); F([hx, -hy, hz], [0, 0, -Z], [0, Y, 0], nz, ny); F([-hx, -hy, -hz], [0, 0, Z], [0, Y, 0], nz, ny); F([-hx, hy, hz], [X, 0, 0], [0, 0, -Z], nx, nz); if (y0 > .5) F([-hx, -hy, -hz], [X, 0, 0], [0, 0, Z], nx, nz);
  };
  const D = (x0, y0, z0, x1, y1, z1, c, m, o) => { const a = Math.min(x0, x1), b = Math.max(x0, x1), e = Math.min(z0, z1), f = Math.max(z0, z1); if (m === A.ROCK && b - a > .95 && f - e > .9) return rockBox(a, y0, e, b, y1, f, c); mb.box(a, y0, e, b, y1, f, c, mm(c, m), o); };
  const S = (x0, y0, z0, x1, y1, z1, c, m, o) => { D(x0, y0, z0, x1, y1, z1, c, m, o); col(x0, y0, z0, x1, y1, z1, { f: SURF(m) }); };

  /* delikli duvar: ax 'x' ise z=f sabit, a ekseni x boyunca; delik [a0,a1,y0,y1] */
  function wall(ax, f, a0, a1, y0, y1, th, holes, c, m, trim) {
    const put = (a, b, p, q) => { if (b - a > .01 && q - p > .01) ax === 'x' ? S(a, p, f - th / 2, b, q, f + th / 2, c, m) : S(f - th / 2, p, a, f + th / 2, q, b, c, m); };
    let at = a0;
    for (const [h0, h1, p, q] of holes.slice().sort((i, j) => i[0] - j[0])) {
      put(at, h0, y0, y1); put(h0, h1, y0, p); put(h0, h1, q, y1); at = h1;
      if (trim) { // kapi/pencere pervazi
        const T = (a, b, r, s) => ax === 'x' ? D(a, r, f - th / 2 - .05, b, s, f + th / 2 + .05, trim, A.PLANK) : D(f - th / 2 - .05, r, a, f + th / 2 + .05, s, b, trim, A.PLANK);
        T(h0 - .14, h0 + .02, p, q + .14); T(h1 - .02, h1 + .14, p, q + .14); T(h0, h1, q, q + .14); if (p > y0 + .1) T(h0 - .14, h1 + .14, p - .12, p + .01);
      }
    }
    put(at, a1, y0, y1);
  }
  const sgc = document.createElement('canvas'), sg = sgc.getContext('2d'); sgc.width = 2048; sgc.height = 2048; sg.fillStyle = '#5a4636'; sg.fillRect(0, 0, 2048, 2048); let sgy = 0;
  function sign(str, cx, cy, z, dir, w, c, back) { // elle boyanmis tabela
    const H = 1.3 * Math.min(1, w / 3.2), pw = 1000, ph = 190, y = sgy % 10 * 204, x = sgy >= 10 ? 1024 : 0; sgy++; const bg = back || '#d3c5a8'; sg.save(); sg.translate(x, y); sg.beginPath(); sg.rect(0, 0, pw, ph); sg.clip(); sg.fillStyle = bg; sg.fillRect(0, 0, pw, ph);
    for (let i = 0; i < 3; i++) { sg.fillStyle = 'rgba(0,0,0,.42)'; sg.fillRect(0, i * ph / 3, pw, 3); for (let k = 0; k < 90; k++) { sg.fillStyle = `rgba(${ran() > .5 ? '255,235,200' : '20,10,5'},${ran() * .07})`; sg.fillRect(ran() * pw, i * ph / 3 + ran() * ph / 3, 60 + ran() * 300, 1 + ran() * 2); } }
    sg.strokeStyle = c; sg.lineWidth = 6; sg.strokeRect(16, 15, pw - 32, ph - 30); sg.lineWidth = 2; sg.strokeRect(27, 26, pw - 54, ph - 52); sg.font = '400 112px "Alfa Slab One","Rockwell","Roboto Slab",Georgia,serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; const tw = sg.measureText(str).width, k = Math.min(1.25, (pw - 130) / tw); sg.translate(pw / 2, ph / 2 + 8); sg.scale(k, 1); sg.fillStyle = 'rgba(0,0,0,.45)'; sg.fillText(str, 5, 5); sg.fillStyle = c; sg.fillText(str, 0, 0); sg.restore();
    sg.save(); sg.translate(x, y); sg.globalAlpha = .8; for (let k = 0; k < 520; k++) { sg.fillStyle = ran() > .4 ? '#6b5442' : bg; const q = ran() * ran() * 9; sg.fillRect(ran() * pw, ran() * ph, q * 2.4, q * .7); } sg.restore();
    const h = H / 2, W = w / 2 + .15; D(cx - W - .06, cy - h - .06, z - .05, cx + W + .06, cy + h + .06, z + .05 - dir * .01, P.dark, A.PLANK); const zf = z + dir * .056, wh = [1, 1, 1], u0 = x / 2048, u1 = (x + pw) / 2048, v0 = (y + ph) / 2048, v1 = y / 2048;
    if (dir > 0) mb.quad([cx - W, cy - h, zf], [cx + W, cy - h, zf], [cx + W, cy + h, zf], [cx - W, cy + h, zf], wh, A.SIGN, u0, v0, u1, v1); else mb.quad([cx + W, cy - h, zf], [cx - W, cy - h, zf], [cx - W, cy + h, zf], [cx + W, cy + h, zf], wh, A.SIGN, u0, v0, u1, v1);
  }
  const crate = (x, z, s = 1.1, y = 0, c = P.pale) => { const h = s / 2, t = .035, w = s * .13; S(x - h + t, y, z - h + t, x + h - t, y + s - .02, z + h - t, c, A.PLANK); for (const i of [-1, 1]) { for (const j of [-1, 1]) D(x + i * (h - w / 2) - w / 2, y, z + j * (h - w / 2) - w / 2, x + i * (h - w / 2) + w / 2, y + s, z + j * (h - w / 2) + w / 2, P.wood, A.VPLANK); for (const q of [y, y + s - w]) { D(x - h + w, q, z + i * (h - t / 2) - t / 2, x + h - w, q + w, z + i * (h - t / 2) + t / 2, P.wood, A.PLANK); D(x + i * (h - t / 2) - t / 2, q, z - h + w, x + i * (h - t / 2) + t / 2, q + w, z + h - w, P.wood, A.PLANK); } const L = (s - 2 * w) * .69; mb.at(M4.chain(T(x, y + s / 2, z + i * (h - t * .6)), RZ(.785)), b => b.box(-L, -w * .4, -t * .4, L, w * .4, t * .4, P.wood, A.PLANK)); mb.at(M4.chain(T(x + i * (h - t * .6), y + s / 2, z), RX(.785)), b => b.box(-t * .4, -w * .4, -L, t * .4, w * .4, L, P.wood, A.PLANK)); } };
  const barrel = (x, z, y = 0) => { const r = t => .315 + .10 * Math.sin(Math.PI * clamp(t, 0, 1)), a = ran() * 6; mb.grid((u, v) => { const q = a + u * TAU, k = r(v) * (1 - .012 * Math.pow(Math.abs(Math.sin(q * 9)), 12)); return [x + Math.cos(q) * k, y + v * 1.06, z - Math.sin(q) * k]; }, 36, 9, P.wood, A.VPLANK, (u, v) => [u * 2.4, v * 1.06], true); mb.cyl(x, y + 1.0, z, .30, .30, .03, 'y', 18, P.dark, A.PLANK); for (const h of [.05, .27, .73, .95]) { const k = r(h) + .006; mb.grid((u, v) => [x + Math.cos(u * TAU) * k, y + h * 1.06 + (v - .5) * .055, z - Math.sin(u * TAU) * k], 24, 1, P.iron, A.METAL, (u, v) => [u * 2.4, v * .06], true); } col(x - .36, y, z - .36, x + .36, y + 1.06, z + .36); };
  const bale = (x, z, y = 0, r = 0, s = 1.1) => { const a = r ? .75 : 1, b = r ? 1 : .75; S(x - a, y, z - b, x + a, y + s, z + b, P.hay, A.HAY); for (const i of [-.45, .45]) r ? D(x - a - .015, y - .01, z + i - .04, x + a + .015, y + s + .015, z + i + .04, P.ox) : D(x + i - .04, y - .01, z - b - .015, x + i + .04, y + s + .015, z + b + .015, P.ox); };
  const cactus = (x, z, h) => { const arm = (pts, r) => { const n = pts.length - 1, at = t => { const k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k, s = f * f * (3 - 2 * f) * .5 + f * .5; return pts[k].map((q, i) => lerp(q, pts[k + 1][i], s)); }; mb.grid((u, v) => { const c = at(v), d = at(Math.min(1, v + .03)), e = at(Math.max(0, v - .03)); let t = [d[0] - e[0], d[1] - e[1], d[2] - e[2]]; const l = Math.hypot(...t) || 1; t = t.map(q => q / l); const n1 = Math.abs(t[1]) > .9 ? [1, 0, 0] : [-t[1], t[0], 0], l1 = Math.hypot(...n1), a = n1.map(q => q / l1), b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]], w = u * TAU, k = r * (1 + .11 * Math.cos(w * 12)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (v - .86) / .14), 2))) * (.9 + .1 * Math.sin(v * 3)) + .001; return [c[0] + (a[0] * Math.cos(w) + b[0] * Math.sin(w)) * k, c[1] + (a[1] * Math.cos(w) + b[1] * Math.sin(w)) * k, c[2] + (a[2] * Math.cos(w) + b[2] * Math.sin(w)) * k]; }, 36, 10, P.green, A.PLANT, (u, v) => [u * 3, v * h], true, true); }; arm([[x, -.1, z], [x + .02, h * .5, z], [x, h, z]], .24); arm([[x + .1, h * .42, z], [x + .5, h * .44, z + .03], [x + .6, h * .60, z + .04], [x + .6, h * .86, z + .04]], .145); arm([[x - .1, h * .3, z], [x - .46, h * .33, z], [x - .54, h * .46, z - .02], [x - .54, h * .66, z - .02]], .13); col(x - .25, 0, z - .25, x + .25, h, z + .25); };
  const wheel = (x, y, z, r, ax = 'z') => { const M = ax === 'z' ? T(x, y, z) : M4.mul(T(x, y, z), RY(Math.PI / 2)); mb.at(M, b => { const ring = (r0, r1, w, c, m) => { for (const [f, g, fl] of [[(u, v) => [Math.cos(u * TAU) * r1, Math.sin(u * TAU) * r1, (v - .5) * w], 0, 0], [(u, v) => [Math.cos(u * TAU) * r0, Math.sin(u * TAU) * r0, (v - .5) * w], 0, 1], [(u, v) => { const q = lerp(r0, r1, v); return [Math.cos(u * TAU) * q, Math.sin(u * TAU) * q, w / 2]; }, 0, 1], [(u, v) => { const q = lerp(r0, r1, v); return [Math.cos(u * TAU) * q, Math.sin(u * TAU) * q, -w / 2]; }, 0, 0]]) b.grid(f, 32, 1, c, m, (u, v) => [u * TAU * r1, v * .1], true, !!fl); }; ring(r * .88, r * .985, .062, P.wood, A.PLANK); ring(r * .985, r, .066, P.iron, A.METAL); for (let i = 0; i < 12; i++) b.at(RZ(i / 12 * TAU), q => q.box(-.021, .06, -.018, .021, r * .9, .018, P.wood, A.VPLANK, { t: .8 })); b.cyl(0, 0, 0, .085, .085, .2, 'z', 14, P.dark, A.PLANK); b.cyl(0, 0, 0, .045, .045, .27, 'z', 12, P.iron, A.METAL); }); };
  const ladder = (x, z, nx, nz, y0, y1) => { // duvara dayali merdiven; (nx,nz) duvardan disari
    const px = -nz, pz = nx, B = (a, b, h0, h1, d) => { const X = [x + px * a + nx * .10, x + px * b + nx * (.10 + d)], Z = [z + pz * a + nz * .10, z + pz * b + nz * (.10 + d)]; D(X[0], h0, Z[0], X[1], h1, Z[1], P.wood, A.VPLANK); }; B(-.27, -.21, y0, y1 + .9, .07); B(.21, .27, y0, y1 + .9, .07); for (let y = y0 + .3; y < y1 + .6; y += .32) B(-.21, .21, y, y + .04, .04);
    World.ladders.push({ x0: x + Math.min(px * -.4, px * .4, nx * .75, 0) - (nx ? 0 : 0), x1: x + Math.max(px * -.4, px * .4, nx * .75, 0), z0: z + Math.min(pz * -.4, pz * .4, nz * .75, 0), z1: z + Math.max(pz * -.4, pz * .4, nz * .75, 0), y0, y1, nx, nz });
  };
  const lamp = (x, y, z) => { mb.cyl(x, y + .13, z, .062, .05, .17, 'y', 10, '#ffb45e', A.GLOW); mb.cyl(x, y + .02, z, .085, .07, .06, 'y', 12, P.iron, A.METAL); mb.cyl(x, y + .25, z, .055, .085, .05, 'y', 12, P.iron, A.METAL); mb.cyl(x, y + .30, z, .02, .05, .06, 'y', 8, P.iron, A.METAL); for (const s of [-1, 1]) D(x + s * .085 - .005, y + .03, z - .005, x + s * .085 + .005, y + .28, z + .005, P.iron, A.METAL); World.lamps.push([x, y + .13, z]); };
  const table = (x, z, y) => { mb.cyl(x, y + .74, z, .62, .62, .045, 'y', 28, P.dark, A.PLANK); mb.cyl(x, y + .38, z, .055, .05, .7, 'y', 12, P.dark, A.GWOOD); for (let i = 0; i < 3; i++) mb.at(M4.chain(T(x, y + .1, z), RY(i * TAU / 3), RX(.32)), b => b.box(-.03, -.03, 0, .03, .03, .36, P.dark, A.GWOOD)); col(x - .52, y, z - .52, x + .52, y + .77, z + .52); mb.grid((u, v) => { const r = v < .55 ? .037 : v < .75 ? lerp(.037, .013, (v - .55) / .2) : .013; return [x + .2 + Math.cos(u * TAU) * r, y + .765 + v * .27, z - .1 - Math.sin(u * TAU) * r]; }, 14, 20, '#38422a', A.EYE === undefined ? 0 : A.FLAT, null, true); for (const [a, b] of [[-.22, .15], [.05, .3]]) mb.cyl(x + a, y + .8, z + b, .028, .033, .08, 'y', 12, '#8d8a7e', A.FLAT);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + x, X = x + Math.cos(a) * .95, Z = z + Math.sin(a) * .95; mb.at(M4.chain(T(X, y, Z), RY(-a - 1.57)), b => { b.box(-.2, .43, -.2, .2, .47, .2, P.dark, A.PLANK); for (const p of [-1, 1]) for (const q of [-1, 1]) b.box(p * .17 - .018, 0, q * .17 - .018, p * .17 + .018, q > 0 ? .43 : .95, q * .17 + .018, P.dark, A.GWOOD); for (const h of [.62, .78, .9]) b.box(-.17, h, -.18, .17, h + .06, -.16, P.dark, A.GWOOD); }); } };
  const steps = (x, z0, z1, dir, y0, y1, n, run, c) => { const h = (y1 - y0) / n; for (let i = 0; i < n; i++) { const a = x + dir * i * run; S(a, i < 1 ? y0 : y0 + (i - 1) * h, z0, a + dir * (i === n - 1 ? run : run * 1.02), y0 + (i + 1) * h, z1, c, A.PLANK); } };
  const gable = (x0, x1, z0, z1, y, n, c) => { const H = n * .5, cx = (x0 + x1) / 2, m = n * 2, w = (x1 - x0) / 2 / (m + .5), sc = P.roof; for (let i = 0; i < m; i++) col(x0 + i * w, y + i * .25, z0, x1 - i * w, y + (i + 1) * .25, z1); const L = Math.hypot(cx - x0, H), cc = rgb(sc), q = (a, b, e, d) => mb.quad(a, b, e, d, cc, A.SHINGLE, a[2], 0, b[2], L);
    for (const [s, X] of [[-1, x0], [1, x1]]) { const e = s * .28, yo = .28 * H / (cx - x0); if (s < 0) { q([X + e, y - yo, z0 - .3], [X + e, y - yo, z1 + .3], [cx, y + H, z1 + .3], [cx, y + H, z0 - .3]); mb.quad([X + e, y - yo - .1, z1 + .3], [X + e, y - yo - .1, z0 - .3], [cx, y + H - .1, z0 - .3], [cx, y + H - .1, z1 + .3], rgb(P.wood), A.PLANK, 0, 0, z1 - z0, L); } else { q([X + e, y - yo, z1 + .3], [X + e, y - yo, z0 - .3], [cx, y + H, z0 - .3], [cx, y + H, z1 + .3]); mb.quad([X + e, y - yo - .1, z0 - .3], [X + e, y - yo - .1, z1 + .3], [cx, y + H - .1, z1 + .3], [cx, y + H - .1, z0 - .3], rgb(P.wood), A.PLANK, 0, 0, z1 - z0, L); } for (const z of [z0 - .3, z1 + .3]) { const ln = Math.hypot(cx - X - e, H + yo); mb.at(M4.chain(T(X + e, y - yo - .06, z), RZ(s < 0 ? Math.atan2(H + yo, cx - X - e) : Math.PI - Math.atan2(H + yo, X + e - cx))), b => b.box(0, -.08, -.03, ln, .08, .03, P.white, A.PAINT)); } }
    for (const [z, f] of [[z0 + .05, 1], [z1 - .05, 0]]) { const a = [x0 + .1, y, z], b = [x1 - .1, y, z], t = [cx, y + H - .05, z], k = rgb(c); const V = (p, d) => mb.v.push(...p, 0, 0, d, ...k, p[0], p[1], PAINTED.has(c) ? A.PAINT : A.PLANK); if (f) { V(b, -1); V(a, -1); V(t, -1); } else { V(a, 1); V(b, 1); V(t, 1); } } mb.box(cx - .09, y + H - .04, z0 - .3, cx + .09, y + H + .07, z1 + .3, P.dark, A.PLANK); };
  const rail = (ax, f, a0, a1, y, c) => { const B = (a, b, p, q, w) => ax === 'x' ? D(a, p, f - w, b, q, f + w, c, A.PLANK) : D(f - w, p, a, f + w, q, b, c, A.PLANK); B(a0, a1, y + .82, y + .92, .06); B(a0, a1, y + .4, y + .46, .03); for (let i = 0, n = Math.max(1, Math.round((a1 - a0) / 1.1)); i <= n; i++) { const a = lerp(a0 + .05, a1 - .05, i / n); B(a - .045, a + .045, y, y + .84, .045); } ax === 'x' ? col(a0, y, f - .06, a1, y + .92, f + .06, { f: 'R' }) : col(f - .06, y, a0, f + .06, y + .92, a1, { f: 'R' }); };

  col(-HX - 5, -3, -HZ - 5, HX + 5, 0, HZ + 5);
  for (const [a, b, c, d] of [[-HX - 5, -HZ, -HX, HZ], [HX, -HZ, HX + 5, HZ], [-HX - 5, -HZ - 5, HX + 5, -HZ], [-HX - 5, HZ, HX + 5, HZ + 5]]) col(a, -1, b, c, 60, d, { edge: 1 });

  /* --- kanyon duvarlari: tek parca, tabakali kaya --- */
  { const X = HX + .9, Z = HZ + .9, r = 9, sx = X - r, sz = Z - r, seg = [[2 * sx], [Math.PI / 2 * r], [2 * sz], [Math.PI / 2 * r], [2 * sx], [Math.PI / 2 * r], [2 * sz], [Math.PI / 2 * r]].map(q => q[0]), tot = seg.reduce((p, q) => p + q);
    const path = t => { let d = t * tot, i = 0; while (i < 7 && d > seg[i]) d -= seg[i++]; const f = d / seg[i], c = [[-sx + d, -Z, 0, -1], null, [X, -sz + d, 1, 0], null, [sx - d, Z, 0, 1], null, [-X, sz - d, -1, 0]][i]; if (c) return c; const k = (i - 1) / 2, a = -Math.PI / 2 + k * Math.PI / 2 + f * Math.PI / 2, ox = [sx, sx, -sx, -sx][k], oz = [-sz, sz, sz, -sz][k]; return [ox + Math.cos(a) * r, oz + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; };
    const N = 330, V = 40; mb.grid((u, v) => { const [x, z, nx, nz] = path((u % 1)), H = (11.5 + 5.5 * fbm3(x * .045 + 9, 1, z * .045) + 2.4 * noise3(x * .16, 5, z * .16)) * LK.cy, w = Math.min(1, v / .84), y = -.4 + w * (H + .4), rim = Math.max(0, (v - .84) / .16); const bu = (fbm3(x * .085, y * .025, z * .085, 4) + .35) * 4.2, le = Math.floor(y / 2.3 + noise3(x * .07, 2, z * .07) * 1.3), ter = Math.max(0, le) * .62 + (noise3(le * 7.7, x * .2, z * .2)) * .5, rf = fbm3(x * .55, y * .34, z * .55, 4) * 1.15, fl = Math.abs(noise3(x * .42 + 3, y * .05, z * .42)) * -1.0; const d = Math.max(-.35, .5 + bu * (.35 + w * .65) + ter + rf + fl * w) + rim * 16; return [x + nx * d, y + (rim > 0 ? noise3(x * .3, rim * 5, z * .3) * .8 * (1 - rim) - rim * 1.5 : 0), z + nz * d]; }, N, V, P.rock, A.ROCK, null, true, false); }

  /* --- iki katli bina: salon (s=-1) ve otel (s=1); d = sokaktan derinlik --- */
  function twoStorey(x0, x1, s, name, c1, c2, trim, signBg, signCol) {
    const z = d => s * d, F = .3, U = 4.25, T = 7.6, W = (d0, d1, a, b, y0, y1, c, m) => S(a, y0, z(d0), b, y1, z(d1), c, m), cx = (x0 + x1) / 2;
    W(4.5, 19, x0, x1, 0, F, P.pale, A.PLANK);
    wall('x', z(7), x0, x1, F, 4, .3, [[cx - 1.1, cx + 1.1, F, 2.95], [x0 + 1.6, x0 + 4.1, 1.15, 2.8], [x1 - 4.1, x1 - 1.6, 1.15, 2.8]], c1, A.PLANK, trim);
    wall('x', z(19), x0, x1, F, 4, .3, [[x0 + 1.6, x0 + 3.4, F, 2.95]], c1, A.PLANK, trim);
    const zs = [z(7), z(19)].sort((a, b) => a - b), mid = z(12.5);
    wall('z', x0 + .15, zs[0], zs[1], F, 4, .3, [[mid - 1.3, mid + 1.3, 1.15, 2.8]], c1, A.PLANK, trim);
    wall('z', x1 - .15, zs[0], zs[1], F, 4, .3, [[mid - 1, mid + 1, F, 2.95]], c1, A.PLANK, trim);
    const hx = x1 - 7.6; // merdiven boslugu
    W(4.5, 16.8, x0, x1, 4, U, P.pale, A.PLANK); W(16.8, 19, x0, hx, 4, U, P.pale, A.PLANK);
    steps(x1 - .35, z(17), z(18.8), -1, F, U, 12, .6, P.wood);
    rail('x', z(16.8), hx + .9, x1 - .3, U, P.dark);
    wall('x', z(7), x0, x1, U, T, .3, [[cx - 1.1, cx + 1.1, U, 6.7], [x0 + 1.7, x0 + 3.7, 5.1, 6.6], [x1 - 3.7, x1 - 1.7, 5.1, 6.6]], c2, A.PLANK, trim);
    wall('x', z(19), x0, x1, U, T, .3, [[x0 + 1.8, x0 + 3.8, 5.1, 6.6]], c2, A.PLANK, trim);
    for (const x of [x0 + .15, x1 - .15]) wall('z', x, zs[0], zs[1], U, T, .3, [[mid - 1, mid + 1, 5.05, 6.6]], c2, A.PLANK, trim);
    W(7, 19, x0 - .2, x1 + .2, T, T + .3, P.roof, A.SHINGLE);
    W(6.8, 7.15, x0 - .2, x1 + .2, T + .3, T + 1.9, c2, A.PLANK); W(6.8, 7.15, cx - 4.6, cx + 4.6, T + 1.9, T + 2.7, c2, A.PLANK); D(x0 - .3, T + 1.8, z(6.7), x1 + .3, T + 2, z(7.25), trim, A.PLANK); D(cx - 4.8, T + 2.65, z(6.7), cx + 4.8, T + 2.85, z(7.25), trim, A.PLANK);
    sign(name, cx, T + 1.25, z(6.74), -s, 7.6, signCol, signBg);
    for (const x of [x0 + .2, x0 + 4.4, x1 - 4.4, x1 - .2]) { D(x - .1, F, z(4.6), x + .1, 4, z(4.8), trim, A.VPLANK); col(x - .1, F, z(4.6), x + .1, 4, z(4.8)); D(x - .45, 3.75, z(4.62), x + .45, 3.9, z(4.78), trim); }
    rail('x', z(4.6), x0 + .1, cx - .95, U, trim); rail('x', z(4.6), cx + .95, x1 - .1, U, trim);
    lamp(cx - 1.6, 2.4, z(6.7)); lamp(cx + 1.6, 2.4, z(6.7));
    for (const x of [cx - 3, cx + 3]) { D(x - .03, 3.2, z(11) - .03, x + .03, 4, z(11) + .03, P.iron); D(x - .8, 3.1, z(11) - .06, x + .8, 3.2, z(11) + .06, P.dark); for (const k of [-.7, 0, .7]) D(x + k - .07, 3.2, z(11) - .07, x + k + .07, 3.38, z(11) + .07, '#ffc766', A.GLOW); }
    return { z, F, U, T, cx, W };
  }
  const kit = { mb, ran, P, A, col, D, S, wall, sign, crate, barrel, bale, cactus, wheel, ladder, lamp, table, steps, gable, rail, twoStorey, R };
  const map = id === 'kasaba' ? kasaba() : BUILD[id](kit);
  function kasaba() {
    { // SALOON
      const b = twoStorey(-15, 1, -1, 'SALOON', P.ox, P.mustard, P.white, P.dark, '#ffd27a');
      S(-14.2, .3, -15.5, -13.1, 1.4, -8.5, P.dark, A.PLANK); D(-14.3, 1.4, -15.6, -12.95, 1.5, -8.4, P.wood, A.PLANK);
      D(-14.84, 1.9, -15, -14.6, 2, -8.6, P.wood); for (let i = 0; i < 22; i++) { const q = -14.8 + i * .28; if (q > -11.4 || q < -14) mb.cyl(-14.7, 2.16, q, .06, .05, .32, 'y', 6, [P.green, P.brass, P.ox, P.teal][i % 4]); }
      table(-9.6, -10.4, .3); table(-4, -9.6, .3); table(-3.5, -13.2, .3); table(-9, -14.2, .3);
      S(-.55, .3, -12, .3 + .4, 1.75, -9.6 + .2, P.dark, A.PLANK); D(-.75, 1.1, -11.8, -.5, 1.18, -9.6, P.white); // piyano
      S(-14.2, 4.25, -10, -11.4, 4.95, -8, P.cream, A.FLAT); S(-1.5, 4.25, -11, .4, 5.4, -9.6, P.wood, A.PLANK); S(-9.4, 4.25, -13, -9.1, 6.4, -8.6, P.mustard, A.PLANK);
    }
    { // OTEL
      twoStorey(-15, 1, 1, 'OTEL', P.teal, P.cream, P.dark, P.ox, '#ffe7b0');
      S(-13.6, .3, 9, -9.6, 1.4, 10, P.dark, A.PLANK); table(-3.4, 10, .3); table(-3.6, 13.4, .3); table(-11, 14, .3);
      D(-6, .302, 9, -1.6, .33, 15.5, P.ox, A.FLAT);
      S(-6.9, 4.25, 8.4, -6.6, 6.4, 13, P.cream, A.PLANK); for (const x of [-13.8, -4]) S(x, 4.25, 13.4, x + 2.4, 4.95, 16, P.white, A.FLAT);
    }
    { // sokak ustu asma kopru
      S(-7.9, 4.02, -4.5, -6.1, 4.22, 4.5, P.pale, A.VPLANK); for (const x of [-7.9, -6.1]) { D(x - .04, 5.0, -4.5, x + .04, 5.08, 4.5, P.dark); for (let z = -4.4; z < 4.6; z += 1.1) D(x - .04, 4.2, z - .04, x + .04, 5, z + .04, P.dark); }
      for (let i = -6; i <= 6; i++) mb.at(M4.chain(M4.T(-6.02, 3.98, i * .68), M4.RY(Math.PI / 2)), b => b.box(-.26, -.5, -.01, .26, 0, .01, [P.ox, P.mustard, P.white][(i + 6) % 3], A.FLAT));
    }
    { // BANKA
      const w = [P.cream, A.BRICK]; S(5.5, 0, -19, 17.5, .3, -5.6, P.stone, A.BRICK);
      wall('x', -7.2, 5.5, 17.5, .3, 5, .5, [[10.4, 12.6, .3, 3.1], [6.9, 8.6, 1.3, 2.9], [14.4, 16.1, 1.3, 2.9]], ...w, P.stone);
      wall('x', -18.8, 5.5, 17.5, .3, 5, .5, [[12.6, 15.4, .3, 3]], ...w); wall('z', 5.75, -18.6, -7.4, .3, 5, .5, [[-14, -12, .3, 3]], ...w, P.stone); wall('z', 17.25, -18.6, -7.4, .3, 5, .5, [[-11.6, -9.8, 1.3, 2.9]], ...w, P.stone);
      S(5.3, 5, -19.2, 17.7, 5.3, -7, P.stone, A.BRICK); for (const [a, b, c, d] of [[5.3, -7.3, 17.7, -7], [5.3, -19.2, 17.7, -18.9], [5.3, -19.2, 5.6, -7], [17.4, -19.2, 17.7, -7]]) S(a, 5.3, b, c, 6, d, P.cream, A.BRICK);
      S(8, 6, -7.35, 15, 7.3, -6.95, P.cream, A.BRICK); sign('BANKA', 11.5, 6.65, -6.92, 1, 5.6, '#7a2418');
      for (const x of [6.4, 9.6, 13.4, 16.6]) { mb.cyl(x, 2.6, -6.2, .28, .24, 4.6, 'y', 10, P.white); col(x - .22, .3, -6.42, x + .22, 4.9, -5.98); } S(5.4, 4.7, -7, 17.6, 5, -5.7, P.cream, A.BRICK);
      S(6.2, .3, -11.6, 9.6, 1.45, -10.9, P.dark, A.PLANK); S(13.2, .3, -11.6, 16.9, 1.45, -10.9, P.dark, A.PLANK);
      S(6.1, .3, -15.2, 6.4 + 4.2, 3.4, -14.8, P.iron, A.METAL); mb.cyl(9.1, 1.8, -14.68, 1.15, 1.15, .22, 'z', 16, '#6d7076', A.METAL); mb.cyl(9.1, 1.8, -14.52, .4, .4, .12, 'z', 8, P.brass, A.METAL);
      for (const [x, z, y] of [[7, -17.6, .3], [7.9, -17.6, .3], [7.4, -17.5, .72], [15.9, -17.4, .3]]) { D(x - .42, y, z - .3, x + .42, y + .42, z + .3, P.brass, A.METAL); col(x - .42, y, z - .3, x + .42, y + .42, z + .3); }
      for (let i = 0; i < 12; i++) { const s = .2 + ran() * .45; D(12 + ran() * 4, 0, -21 + ran() * 2.2, 12 + ran() * 4 + s, s * .7, -21 + ran() * 2 + s + .3, P.cream, A.BRICK); }
    }
    { // KILISE + CAN KULESI
      const w = [P.white, A.PLANK]; S(-35, 0, -22, -25, .3, -7.5, P.stone, A.BRICK);
      wall('x', -11.4, -35, -25, .3, 5, .3, [[-31.2, -28.8, .3, 3.2]], ...w); wall('x', -21.8, -35, -25, .3, 5, .3, [[-28.6, -26.8, .3, 2.9]], ...w, P.blue);
      for (const x of [-34.85, -25.15]) wall('z', x, -21.8, -11.4, .3, 5, .3, [[-20, -18.8, 1.2, 3.4], [-16, -14, x > -30 ? .3 : 1.2, 3.2]], ...w, P.blue);
      gable(-35.3, -24.7, -22, -11.2, 5, 7, P.white);
      for (const z of [-15, -17, -19]) for (const x of [-33, -28.8]) { S(x, .3, z - .25, x + 2.6, .78, z + .25, P.wood, A.PLANK); S(x, .78, z - .3, x + 2.6, 1.3, z - .2, P.wood, A.PLANK); }
      wall('x', -8, -32, -28, .3, 9, .3, [[-31, -29, .3, 3]], ...w, P.blue); for (const x of [-31.85, -28.15]) wall('z', x, -11.4, -8, .3, 9, .3, [[-10.4, -9, 5.6, 7.4]], ...w, P.blue); wall('x', -11.25, -32, -28, 5, 9, .3, [], ...w);
      S(-32.3, 8.8, -11.7, -30.2, 9.05, -7.6, P.pale, A.PLANK); S(-30.2, 8.8, -8.3, -27.7, 9.05, -7.6, P.pale, A.PLANK); S(-30.2, 8.8, -11.7, -27.7, 9.05, -11.1, P.pale, A.PLANK);
      for (const x of [-32.1, -27.9]) for (const z of [-11.5, -7.8]) S(x - .18, 9.05, z - .18, x + .18, 12, z + .18, P.white, A.VPLANK);
      rail('x', -7.75, -31.9, -28.1, 9.05, P.white); rail('z', -32.15, -11.4, -7.9, 9.05, P.white); rail('z', -27.85, -11.4, -7.9, 9.05, P.white);
      D(-32.6, 12, -12, -27.4, 12.3, -7.3, P.blue, A.SHINGLE); D(-32.3, 12.3, -11.7, -27.7, 16.5, -7.6, P.blue, A.SHINGLE, { t: .06 }); D(-30.06, 16.3, -9.72, -29.94, 18, -9.58, P.brass, A.METAL); D(-30.45, 17.2, -9.72, -29.55, 17.34, -9.58, P.brass, A.METAL); col(-32.3, 12, -11.7, -27.7, 13.5, -7.6);
      mb.cyl(-30, 11.2, -9.6, .62, .28, .9, 'y', 10, P.brass, A.METAL); D(-32, 11.7, -9.7, -28, 11.85, -9.5, P.dark);
      ladder(-28.32, -8.95, -1, 0, .3, 9.05);
      for (let i = 0; i < 9; i++) { const x = -41.5 + (i % 3) * 2, z = -21 + (i / 3 | 0) * 3.2; S(x - .4, 0, z - .1, x + .4, .95, z + .1, P.stone, A.ROCK); D(x - .28, .95, z - .1, x + .28, 1.12, z + .1, P.stone, A.ROCK); }
    }
    { // SERIF
      const w = [P.blue, A.VPLANK]; S(-32, 0, 5, -21, .3, 15.4, P.pale, A.PLANK);
      wall('x', 7.2, -32, -21, .3, 4, .3, [[-27.4, -25.6, .3, 2.9], [-31, -29, 1.15, 2.7], [-24, -22, 1.15, 2.7]], ...w, P.white); wall('x', 15.2, -32, -21, .3, 4, .3, [[-24.2, -22.4, .3, 2.9]], ...w, P.white);
      wall('z', -31.85, 7.2, 15.2, .3, 4, .3, [[8.6, 10.6, 1.15, 2.7]], ...w, P.white); wall('z', -21.15, 7.2, 15.2, .3, 4, .3, [[9.4, 11.4, 1.15, 2.7]], ...w, P.white);
      S(-32.3, 4, 4.9, -20.7, 4.3, 15.5, P.roof, A.SHINGLE); S(-32.3, 4.3, 4.9, -20.7, 5.5, 5.15, P.blue, A.VPLANK); D(-32.4, 5.45, 4.8, -20.6, 5.65, 5.25, P.white, A.PLANK); sign('ŞERİF', -26.5, 4.95, 4.84, -1, 6, '#ffe9b8', P.dark);
      for (const x of [-31.8, -28.2, -24.8, -21.2]) { D(x - .1, .3, 5.2, x + .1, 4, 5.4, P.white, A.VPLANK); col(x - .1, .3, 5.2, x + .1, 4, 5.4); }
      steps(-22, 15.6, 17, -1, 0, 4.3, 12, .62, P.wood); S(-32.3, 4, 15.5, -29.4, 4.3, 17, P.wood, A.PLANK);
      for (let x = -31.6; x < -27.4; x += .3) D(x, .3, 11.95, x + .06, 4, 12.01, P.iron, A.METAL); col(-31.7, .3, 11.92, -28.8, 4, 12.05); S(-31.6, .3, 14.2, -29.2, .85, 15, P.wood, A.PLANK); S(-25.6, .3, 10.4, -23.2, 1.2, 11.5, P.dark, A.PLANK);
    }
    { // AHIR
      const w = [P.ox, A.VPLANK]; wall('x', 8, 5, 19, 0, 6, .3, [[9.5, 14.5, 0, 4.2], [6, 8, 4, 5.4]], ...w, P.white); wall('x', 20, 5, 19, 0, 6, .3, [[9.5, 14.5, 0, 4.2], [6, 8, 4, 5.4]], ...w, P.white);
      wall('z', 5.15, 8, 20, 0, 6, .3, [[12.6, 15.4, 0, 3]], ...w, P.white); wall('z', 18.85, 8, 20, 0, 6, .3, [[13, 15, 1.1, 2.7]], ...w, P.white);
      gable(4.6, 19.4, 7.6, 20.4, 6, 8, P.ox); sign('AHIR', 12, 5.1, 7.8, -1, 3.6, P.white);
      S(5.3, 3.2, 8.2, 9.2, 3.45, 19.8, P.pale, A.PLANK); for (const z of [11, 17]) S(9, 0, z - .12, 9.24, 3.2, z + .12, P.dark, A.VPLANK);
      bale(6.4, 9.3); bale(6.4, 18.8, 0, 1, 1.15); bale(10.4, 18.7, 0, 0, 1.15); bale(10.3, 18.9, 1.15, 0, 1.1); bale(12.3, 18.8, 0, 0, 1.1); bale(6.5, 18.9, 3.45); bale(17.6, 9.4, 0, 1); bale(17.6, 11.2, 0, 1);
      S(16.2, 0, 16, 18.7, 1.2, 16.15, P.dark, A.PLANK); S(16.2, 0, 12.3, 18.7, 1.2, 12.45, P.dark, A.PLANK);
    }
    { // DEMIRCI
      S(25, 3.5, 6.6, 34, 3.8, 14.6, P.roof, A.SHINGLE); S(25, 0, 14, 34, 3.5, 14.3, P.wood, A.VPLANK); S(33.7, 0, 10, 34, 3.5, 14, P.wood, A.VPLANK); for (const x of [25.2, 29.4, 33.8]) S(x - .13, 0, 6.8, x + .13, 3.5, 7.06, P.dark, A.VPLANK); S(25.07, 0, 13.7, 25.33, 3.5, 14, P.dark, A.VPLANK);
      S(30.4, 0, 12, 33, 1.1, 13.9, P.stone, A.BRICK); D(30.8, 1.1, 12.3, 32.6, 1.16, 13.6, '#ff6a1e', A.GLOW); S(31, 2.3, 12.6, 32.4, 5.6, 13.9, P.stone, A.BRICK);
      S(27.6, 0, 10.4, 28.2, .55, 11, P.dark, A.VPLANK); D(27.3, .75, 10.5, 28.6, .98, 10.9, P.iron, A.METAL); D(27.7, .55, 10.55, 28.1, .75, 10.85, P.iron, A.METAL); col(27.3, .55, 10.5, 28.6, .98, 10.9); sign('DEMİRCİ', 29.5, 3.95 + .3, 6.7, -1, 5, '#ffd27a', P.dark); crate(26.3, 13, 1); barrel(33, 8);
    }
    { // SU KULESI
      const cx = 27, cz = -13; for (const i of [-1, 1]) for (const j of [-1, 1]) S(cx + i * 2.4 - .16, 0, cz + j * 2.4 - .16, cx + i * 2.4 + .16, 5.6, cz + j * 2.4 + .16, P.dark, A.VPLANK);
      for (const j of [-1, 1]) for (const s of [-1, 1]) mb.at(M4.chain(M4.T(cx, 2.8, cz + j * 2.4), M4.RZ(s * .85)), b => b.box(-3.3, -.06, -.05, 3.3, .06, .05, P.dark));
      S(cx - 3.6, 5.6, cz - 3.6, cx + 3.6, 5.85, cz + 3.6, P.pale, A.PLANK); mb.cyl(cx, 7.75, cz, 2.3, 2.15, 3.8, 'y', 14, P.wood, A.VPLANK); for (const y of [6.3, 7.7, 9.1]) mb.cyl(cx, y, cz, 2.34, 2.32, .12, 'y', 14, P.iron); mb.cyl(cx, 10.35, cz, 2.6, 0, 1.4, 'y', 14, P.roof, A.SHINGLE); col(cx - 1.95, 5.85, cz - 1.95, cx + 1.95, 10.1, cz + 1.95);
      for (const s of [-1, 1]) { rail('x', cz + s * 3.5, cx - 3.5, cx + 3.5, 5.85, P.dark); } rail('z', cx + 3.5, cz - 3.4, cz + 3.4, 5.85, P.dark);
      crate(26, -13, 1.2); crate(27.6, -12.4, 1.2); crate(26.8, -13, 1, 1.2);
    }
    { // TREN
      const z = -26.6; for (const s of [-.75, .75]) D(-HX, .06, z + s - .05, HX, .18, z + s + .05, P.iron, A.METAL); for (let x = -43.5; x < 44; x += 1.15) D(x, 0, z - 1.25, x + .4, .07, z + 1.25, P.dark, A.PLANK);
      const W = (x0, x1) => { S(x0, .75, z - 1.5, x1, 1.05, z + 1.5, P.dark, A.PLANK); for (const x of [x0 + 1.2, x0 + 2.4, x1 - 2.4, x1 - 1.2]) for (const s of [-.8, .8]) mb.cyl(x, .48, z + s, .42, .42, .14, 'z', 10, P.iron, A.METAL); D(x0 - .8, .72, z - .12, x0, .92, z + .12, P.iron); };
      W(-24, -11); for (const s of [-1, 1]) wall('x', z + s * 1.42, -24, -11, 1.05, 3.7, .16, [[-22.4, -20.8, 1.9, 3], [-18.4, -16.6, 1.05, 3.2], [-14.2, -12.6, 1.9, 3]], P.teal, A.PLANK, P.brass); for (const x of [-23.92, -11.08]) wall('z', x, z - 1.4, z + 1.4, 1.05, 3.7, .16, [[z - .5, z + .5, 1.05, 3.1]], P.teal, A.PLANK); S(-24.3, 3.7, z - 1.75, -10.7, 3.95, z + 1.75, P.dark, A.SHINGLE);
      W(-9.6, 3); crate(-7.8, z - .3, 1.3, 1.05); crate(-6.3, z + .4, 1, 1.05); crate(-1, z, 1.3, 1.05); barrel(1.2, z + .6, 1.05); barrel(1.9, z - .4, 1.05);
      W(4.6, 16); for (const s of [-1, 1]) wall('x', z + s * 1.42, 4.6, 16, 1.05, 3.9, .16, [[8.8, 11.8, 1.05, 3.4]], P.ox, A.VPLANK, P.dark); for (const x of [4.68, 15.92]) S(x - .08, 1.05, z - 1.4, x + .08, 3.9, z + 1.4, P.ox, A.VPLANK); S(4.3, 3.9, z - 1.75, 16.3, 4.15, z + 1.75, P.dark, A.PLANK);
      // lokomotif
      S(18, .7, z - 1.2, 30, 1.1, z + 1.2, P.iron, A.METAL); mb.cyl(25.6, 2.1, z, 1.05, 1.05, 7.4, 'x', 16, '#2d3a40', A.METAL); col(21.9, 1.1, z - .95, 29.3, 3.1, z + .95); for (const x of [22.6, 24.8, 27]) mb.cyl(x, 2.1, z, 1.09, 1.09, .14, 'x', 16, P.brass, A.METAL); mb.cyl(28.4, 3.8, z, .26, .5, 1.6, 'y', 12, '#2d3a40', A.METAL); col(28.1, 3, z - .3, 28.7, 4.6, z + .3); mb.cyl(25.2, 3.35, z, .4, .36, .7, 'y', 10, P.brass, A.METAL); mb.cyl(29.5, 2.1, z, .5, .5, .4, 'x', 10, P.brass, A.METAL);
      S(18.2, 1.1, z - 1.3, 21.8, 1.9, z + 1.3, P.ox, A.METAL); for (const x of [18.3, 21.7]) for (const s of [-1.2, 1.2]) S(x - .1, 1.9, z + s - .1, x + .1, 3.6, z + s + .1, P.ox); S(17.9, 3.6, z - 1.55, 22.1, 3.85, z + 1.55, P.ox, A.METAL);
      for (const s of [-1.25, 1.25]) for (const x of [20.4, 23, 25.6]) wheel(x, .85, z + s, .8); for (const s of [-1, 1]) mb.at(M4.chain(M4.T(30.4, .55, z + s * .55), M4.RY(s * .7)), b => b.cb(0, 0, 0, 1.5, .8, .12, P.ox, A.METAL));
    }
    { // MADEN / kayalik
      const r = [P.rock, A.ROCK]; S(-24, 0, 24.4, -12.5, 6.8, 26.8, ...r, { t: .97 }); S(-10, 0, 24.4, 3, 6.4, 26.8, ...r, { t: .97 }); S(-12.5, 3.1, 24.4, -10, 6.6, 26.8, ...r); S(-24, 0, 29.6, 3, 8, 32, ...r); S(-24, 3.1, 26.8, 3, 6.6, 29.6, ...r);
      S(-20, 6.6, 27.4, -8, 8.6, 31, P.rock2, A.ROCK, { t: .93 });
      for (const x of [-23.6, -18, -12.7, -9.8, -4, 2.6]) { for (const z of [26.95, 29.45]) D(x - .13, 0, z - .13, x + .13, 3.1, z + .13, P.dark, A.VPLANK); D(x - .15, 2.85, 26.9, x + .15, 3.1, 29.5, P.dark, A.PLANK); lamp(x + .3, 2.4, 29.3); }
      for (const z of [27.7, 28.6]) D(-24, 0, z - .04, 3, .1, z + .04, P.iron, A.METAL); S(-7.4, .3, 27.5, -5.6, 1.3, 28.8, P.iron, A.METAL); D(-7.3, 1.3, 27.6, -5.7, 1.45, 28.7, P.brass, A.ROCK);
      S(-12.8, 0, 24.1, -12.5, 3.3, 24.4, P.dark, A.VPLANK); S(-10, 0, 24.1, -9.7, 3.3, 24.4, P.dark, A.VPLANK); D(-13, 3.2, 24, -9.5, 3.5, 24.4, P.dark, A.PLANK); sign('MADEN', -11.25, 4.15, 24.3, -1, 3, '#ffd27a', P.dark);
      S(3, 0, 28.6, 5.2, 2.2, 32, ...r); S(5.2, 0, 29.4, 7, 1.1, 32, ...r); S(3, 2.2, 30, 4.4, 4.4, 32, ...r); S(-26, 0, 29, -24, 2, 32, ...r); S(-28, 0, 30, -26, 1, 32, ...r);
    }
    { // AGIL + yel degirmeni
      for (const [ax, f, a, b] of [['x', 23.4, 8, 13], ['x', 23.4, 15.6, 24], ['z', 8, 23.4, 28], ['z', 24, 23.4, 26.4]]) rail(ax, f, a, b, 0, P.pale);
      bale(12, 28.6); bale(14.1, 28.8, 0, 0, 1.1); bale(13, 28.7, 1.1); bale(20.4, 26, 0, 1); S(16, 0, 29.6, 19.2, .7, 30.6, P.wood, A.PLANK); D(16.15, .6, 29.75, 19.05, .66, 30.45, P.teal, A.METAL);
      const cx = 38, cz = -20; for (const i of [-1, 1]) for (const j of [-1, 1]) mb.at(M4.chain(M4.T(cx + i * 1.3, 0, cz + j * 1.3), M4.RZ(i * .1), M4.RX(-j * .1)), b => b.box(-.1, 0, -.1, .1, 10.2, .1, P.dark, A.VPLANK)); for (const y of [2.5, 5, 7.5]) { const w = 1.3 - y * .1; for (const j of [-1, 1]) { D(cx - w, y, cz + j * w - .05, cx + w, y + .12, cz + j * w + .05, P.dark); D(cx + j * w - .05, y, cz - w, cx + j * w + .05, y + .12, cz + w, P.dark); } }
      S(cx - 1.5, 0, cz - 1.5, cx + 1.5, 1.2, cz + 1.5, P.stone, A.BRICK); D(cx - .4, 10, cz - .4, cx + .4, 10.7, cz + .9, P.iron, A.METAL); World.bladeAt = [cx, 10.35, cz + 1];
      const bl = new MB(); bl.cyl(0, 0, 0, .25, .25, .3, 'z', 8, P.iron, A.METAL); for (let i = 0; i < 12; i++) bl.at(M4.chain(M4.RZ(i / 12 * TAU), M4.RY(.45)), b => b.box(-.12, .4, -.02, .42, 2.5, .02, i % 3 ? P.white : P.ox, A.PLANK)); World.blades = R.mesh(bl);
    }
    { // kasaba kapisi + bati duvari
      for (const z of [-4.6, 4.6]) S(-43.2, 0, z - .3, -42.6, 6, z + .3, P.dark, A.VPLANK); D(-43.3, 5.4, -5.6, -42.5, 6, 5.6, P.wood, A.PLANK); mb.at(M4.chain(M4.T(-42.9, 6.9, 0), M4.RY(Math.PI / 2)), () => sign('TOZLUK', 0, 0, .1, 1, 5.4, '#ffe0a0', P.dark));
      S(-HX - 1, 0, -5.4, -HX + .2, 4.2, 5.4, P.wood, A.VPLANK); cactus(-39, 24, 3); cactus(-35, 28, 2.3); cactus(40.5, 20, 3.2); cactus(37, 28.5, 2.4); cactus(34, -7.2, 2.2); cactus(-39.6, 7, 2.6);
      for (const [x, z, w, d, h] of [[39, 9, 4, 4, 2.3], [41, 13, 4, 5, 3.8], [36.4, 22, 4.4, 4, 1.2], [38.6, 24.2, 4, 3.6, 2.6], [31, 28, 4, 3.4, 1.3], [-37, 16, 4, 4.6, 1.3], [-39.6, 18.6, 4.4, 4, 2.7], [-33, 24, 4.6, 3, 1.25], [37, -28.8, 5, 3, 1.3], [-36, -28.8, 4, 3, 1.4]]) S(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, ran() > .5 ? P.rock : P.rock2, A.ROCK, { t: .93 });
    }
    { // sokak
      const coach = (x, z) => { S(x - 1.7, .9, z - .85, x + 1.5, 2.6, z + .85, P.ox, A.PLANK); D(x - 1.9, 2.6, z - .95, x + 1.7, 2.75, z + .95, P.dark); D(x - .5, 1.55, z - .88, x + .5, 2.3, z + .88, P.dark); D(x - 1.72, 1.2, z - .87, x + 1.52, 1.32, z + .87, P.brass, A.METAL); S(x + 1.5, .8, z - .8, x + 2.6, 1.5, z + .8, P.wood, A.PLANK); for (const s of [-1, 1]) { wheel(x - 1.1, .75, z + s * 1, .7); wheel(x + 1.9, .6, z + s * 1, .55); } crate(x - .9, z, .8, 2.75); };
      coach(10, 1.2); coach(-34, -1.5);
      const wag = (x, z) => { S(x - 1.8, .7, z - .8, x + 1.8, 1.25, z + .8, P.pale, A.PLANK); for (const s of [-1, 1]) { wheel(x - 1.1, .62, z + s * .95, .6); wheel(x + 1.1, .62, z + s * .95, .6); } D(x - 1.5, 1.25, z - .7, x - .4, 1.7, z + .7, P.hay, A.HAY); };
      wag(22, -1.5); wag(-20, 1);
      mb.cyl(-.6, .5, 0, 1.3, 1.25, 1, 'y', 12, P.stone, A.BRICK); mb.cyl(-.6, 1.01, 0, 1, 1, .02, 'y', 12, '#2a5f66', A.METAL); col(-1.75, 0, -1.15, .55, 1, 1.15); for (const s of [-1, 1]) { D(-.7, 1, s * 1.1 - .08, -.5, 2.7, s * 1.1 + .08, P.dark); } D(-1.7, 2.7, -1.5, .5, 2.85, 1.5, P.roof, A.SHINGLE); col(-1.7, 2.7, -1.5, .5, 2.85, 1.5);
      for (const [x, z, s, y] of [[3.6, -3.7, 1.1], [4.5, -4.5, 1.2], [3.7, -4.7, 1, 1.1], [16, 3.8, 1.2], [17.2, 4.2, 1], [-18, -4.4, 1.2], [-18.9, -5.4, 1.1], [-18.4, -5, 1, 1.2], [29.5, -3.6, 1.2], [30.8, -3.4, 1.1], [30.1, -3.5, 1, 1.2], [20, 9.8, 1.2], [21.2, 10.4, 1.1], [-37.6, 4.6, 1.2], [-17.9, 20.4, 1.2], [-16.8, 21.6, 1.1], [3, 21.6, 1.2], [19, -21.8, 1.2], [-3.4, -21.6, 1.2], [-20.6, -21, 1.2], [-4.6, -22, 1.1], [33.4, 17.6, 1.2], [34.6, 18, 1.1]]) crate(x, z, s, y || 0);
      for (const [x, z] of [[4.2, 5.2], [-16.4, 5.4], [-15.8, -5.6], [18.6, -6], [19.4, -5.6], [23.6, 8], [-33.2, 7.4], [-20, 14], [1.9, -7.8], [2.6, 18.4], [-23.6, -9.4], [-23, -10.2], [35.2, -12], [20.4, -18]]) barrel(x, z);
      for (const [x, z] of [[-11, 3.6], [-3, -3.7], [-26.5, 3.7]]) { S(x - 1.2, 0, z - .35, x + 1.2, .62, z + .35, P.wood, A.PLANK); D(x - 1.08, .56, z - .24, x + 1.08, .6, z + .24, '#2f7f86', A.METAL); }
      bale(24.4, 20.4); bale(26, 21.8, 0, 1); bale(-29, 20.4); bale(-27.2, 20.6, 0, 1, 1.6);
      ladder(-15.24, -17.1, -1, 0, 0, 7.9); ladder(17.72, -16.6, 1, 0, 0, 6); ladder(23.38, -13, -1, 0, 0, 5.85); ladder(-15.24, 9.1, -1, 0, 0, 7.9); ladder(34.02, 12.2, 1, 0, 0, 3.8);
    }
    return { road: (x, z) => 1 - smooth(4, 7.5, Math.abs(z)), open: (x, z) => Math.abs(z) < 5.2 && Math.abs(x) < 42 || Math.abs(z + 26.6) < 1.8, view: { cam: [-16.2, 1.52, -3.35], look: [-11, -3.0, -2.5], doll: [-13.7, 0, -2.62, 1.62] },
      spawns: [[-40, 0], [-37.5, -7], [-23, -4], [-38, 12], [-26, 20], [-19.5, 7], [-19, -16], [-5, 22], [-11, -22], [3.5, 9], [4, -10], [24, 3], [36, 3], [23, 16], [30, 19], [20, 28], [22.5, -7], [33, -16], [33, -23], [-21, 21.8], [12, -23], [-29, -24.4], [12, 5.4], [-36, 21]] };
  }

  /* --- zemin: binalarin dibinde koyulasan ince orgu --- */
  const low = World.boxes.filter(b => b.y0 < .5 && b.y1 > .28 && !b.edge && b.x1 - b.x0 < 60), sc = LK.soil;
  const gx = 2 * HX + 12, gz = 2 * HZ + 12, tone = [];
  for (let j = 0; j <= gz; j++) for (let i = 0; i <= gx; i++) {
    const x = i - gx / 2, z = j - gz / 2; let d = 9; for (const b of low) { const q = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)); if (q < d) d = q; }
    const st = map.road(x, z); tone.push((.60 + .40 * smooth(0, 1.7, d)) * (1 + st * .13));
  }
  for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
    const x = i - gx / 2, z = j - gz / 2, t = (a, b) => tone[(j + b) * (gx + 1) + i + a], V = (a, b) => { const k = t(a, b); mb.v.push(x + a, 0, z + b, 0, 1, 0, sc[0] * k, sc[1] * k, sc[2] * k, x + a, z + b, A.SAND); };
    V(0, 1); V(1, 1); V(1, 0); V(0, 1); V(1, 0); V(0, 0);
  }
  R.statics.push(R.mesh(mb)); R.sg = R.tex2D(sgc);
  World.index();
  { const vg = new MB(), leaf = (x, y, z, a, l, w, up, c) => { const dx = Math.cos(a), dz = Math.sin(a), h = Math.sin(up), r = Math.cos(up), p = [x + dx * l * r * .5, y + l * h * .62, z + dz * l * r * .5], q = [x + dx * l * r, y + l * h, z + dz * l * r], nx = -dz * w, nz = dx * w, n = [dx * -.3, .9, dz * -.3], P2 = (v, t) => vg.v.push(...v, ...n, ...c, t, 0, A.PLANT); const a0 = [x - nx, y, z - nz], b0 = [x + nx, y, z + nz], a1 = [p[0] - nx * .8, p[1], p[2] - nz * .8], b1 = [p[0] + nx * .8, p[1], p[2] + nz * .8]; P2(a0, 0); P2(b0, 0); P2(b1, .5); P2(a0, 0); P2(b1, .5); P2(a1, .5); P2(a1, .5); P2(b1, .5); P2(q, 1); };
    const clear = (x, z, r) => World.free(x, .05, z, r, .6), sage = ['#8b8f6c', '#7d8260', '#9a9870', '#a08d5e'].map(rgb), dry = ['#b39a62', '#a68a52', '#c2a873'].map(rgb); let n = 0, g = 0;
    for (let t = 0; t < 4000 && n < 120; t++) { const x = (ran() * 2 - 1) * (HX - .4), z = (ran() * 2 - 1) * (HZ - .4); if (map.open(x, z) || !clear(x, z, .5) || fbm3(x * .08, 3, z * .08) < -.02) continue; n++; const s = .28 + ran() * .42; for (let i = 0; i < 46; i++) { const a = ran() * TAU, u = .35 + ran() * 1.1, r = ran() * s * .35; leaf(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, a + ran() - .5, s * (.6 + ran() * .8), .013 + ran() * .014, u, sage[ran() * 4 | 0].map(q => q * (.6 + ran() * .6))); } }
    for (let t = 0; t < 9000 && g < 520; t++) { const x = (ran() * 2 - 1) * (HX - .3), z = (ran() * 2 - 1) * (HZ - .3); if (map.open(x, z) || !clear(x, z, .12)) continue; const near = !clear(x, z, .9); if (!near && ran() > .35) continue; g++; for (let i = 0; i < 11; i++) { const a = ran() * TAU; leaf(x + (ran() - .5) * .12, 0, z + (ran() - .5) * .12, a, .12 + ran() * .26, .005 + ran() * .005, .8 + ran() * .7, dry[ran() * 3 | 0].map(q => q * (.7 + ran() * .5))); } }
    const m = R.mesh(vg); m.two = true; R.statics.push(m);
  }

  World.spawnN = map.spawns.length; for (const [x, z] of map.spawns) if (World.free(x, .02, z, .5, 1.8)) World.spawns.push([x, z]); World.view = map.view;
}

/* ---- botlar icin yuruyus agi: 1 m izgara, cok katli ---- */
const Nav = {
  cells: new Map(), nodes: [],
  build() {
    this.cells = new Map(); this.nodes = [];
    for (let i = -HX + 1; i < HX; i++) for (let j = -HZ + 1; j < HZ; j++) {
      const ys = new Set([0]); World.near(i, j, .3, b => { if (b.y1 > 0 && b.y1 < 9.3 && i + .3 > b.x0 && i - .3 < b.x1 && j + .3 > b.z0 && j - .3 < b.z1) ys.add(b.y1); return false; });
      const l = []; for (const y of ys) if (World.free(i, y + .02, j, .1, 1.75) && World.free(i, y + .47, j, .33, 1.3) && (y === 0 || World.hit(i, y - .1, j, .15, .08))) { const n = { x: i, y, z: j, id: this.nodes.length, e: null }; this.nodes.push(n); l.push(n); }
      if (l.length) this.cells.set(i * 1000 + j, l);
    }
    // spawn'dan ulasilabilen dugumleri isaretle
    const q = [this.at(...[World.spawns[0][0], 0, World.spawns[0][1]])]; q[0].ok = true; for (let k = 0; k < q.length; k++) for (const [m] of this.edges(q[k])) if (!m.ok) { m.ok = true; q.push(m); }
    this.good = this.nodes.filter(n => n.ok);
  },
  edges(n) {
    if (n.e) return n.e; n.e = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) for (const m of this.cells.get((n.x + i) * 1000 + n.z + j) || []) {
      const d = m.y - n.y; if (d > 1.12 || d < -4.2) continue; const top = Math.max(n.y, m.y), st = Math.abs(d) < .7, y = top + (st ? .47 : .1), hh = st ? 1.2 : 1.6;
      if (i && j && (!World.free(n.x + i, y, n.z, .3, hh) || !World.free(n.x, y, n.z + j, .3, hh))) continue;
      if (!World.free(n.x + i / 2, y, n.z + j / 2, .3, hh)) continue; if (d > .7 && !World.free(n.x, y, n.z, .3, 1.6)) continue; if (d < -.7 && !World.free(m.x, m.y + .1, m.z, .3, 1.3 - d)) continue; // asagi atlarken arada doseme olmasin
      n.e.push([m, Math.hypot(i, j) + (d > .7 ? 1.5 : d < -1 ? .8 : 0)]);
    }
    return n.e;
  },
  at(x, y, z) { let best = null, bd = 1e9; for (let r = 0; r < 4 && bd > 1.6; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const n of this.cells.get((Math.round(x) + i) * 1000 + Math.round(z) + j) || []) { if (r && Math.max(Math.abs(n.x - Math.round(x)), Math.abs(n.z - Math.round(z))) < r) continue; const d = Math.hypot(n.x - x, (n.y - y) * 2, n.z - z) + (n.ok ? 0 : 3); if (d < bd) { bd = d; best = n; } } return best; },
  path(a, b) {
    if (!a || !b || a === b) return null; const g = new Map([[a.id, 0]]), from = new Map(), heap = [[0, a]], H = n => Math.hypot(n.x - b.x, (n.y - b.y), n.z - b.z); let it = 0;
    const push = v => { let i = heap.push(v) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
    const pop = () => { const r = heap[0], v = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; } return r; };
    while (heap.length && it++ < 6000) {
      const [, n] = pop(); if (n === b) { const p = [n]; let c = n; while (from.has(c.id)) p.push(c = from.get(c.id)); return p.reverse(); } if (n.done === g) continue; n.done = g;
      for (const [m, w] of this.edges(n)) { const c = g.get(n.id) + w; if (c < (g.get(m.id) ?? 1e9)) { g.set(m.id, c); from.set(m.id, n); push([c + H(m), m]); } }
    }
    return null;
  }
};

