'use strict';
/* ALTIPATLAR - ragdoll: verlet noktalari + mesafe baglari; vurulan yonde savrulur, kasabaya carpar */
/* noktalar: 0/1 kalca S/D, 2/3 omuz S/D, 4 bas, 5/6 dirsek-bilek S, 7/8 dirsek-bilek D, 9/10 diz-ayak S, 11/12 diz-ayak D */
const RP = [[0, mir(J.hp, -1)], [0, J.hp], [2, mir(J.sh, -1)], [2, J.sh], [3, [0, 1.70, .005]], [7, mir(J.el, -1)], [7, mir(J.wr, -1)], [5, J.el], [5, J.wr], [12, mir(J.kn, -1)], [12, mir(J.an, -1)], [9, J.kn], [9, J.an]];
const RR = [.115, .115, .11, .11, .115, .055, .05, .055, .05, .07, .065, .07, .065], RW = [1, 1, 1, 1, 1.3, 1.8, 2.4, 1.8, 2.4, 1.4, 1.9, 1.4, 1.9]; // yaricap, ters kutle
const rest = (a, b) => seg(RP[a][1], RP[b][1]);
const RC = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [2, 4], [3, 4], [2, 5], [5, 6], [3, 7], [7, 8], [0, 9], [9, 10], [1, 11], [11, 12]].map(([a, b]) => [a, b, rest(a, b), 0]);
/* en az mesafeler: vucut kendi icine katlanmasin */
const RM = [[4, 0, .60], [4, 1, .60], [2, 6, .20], [3, 8, .20], [0, 10, .42], [1, 12, .42], [9, 11, .15], [10, 12, .14], [2, 9, .42], [3, 11, .42], [2, 11, .42], [3, 9, .42], [5, 0, .16], [7, 1, .16], [6, 8, .10], [4, 6, .16], [4, 8, .16], [4, 9, .40], [4, 11, .40]];
const handBind = [-1, 1].map(s => { const el = mir(J.el, s), wr = mir(J.wr, s); return M4.mul(T(...wr), turn([0, -1, 0], [0, 0, -1], V3.s(wr, el), [0, 0, -1])); });

function makeCorpse(e, hit) { // e: varlik, hit: {k:[x,y,z] itis, head, wi}
  const q = poseEnt(e, .0001), p = RP.map(([b, v]) => M4.pt(M4.mul(q.Bm, e.B.subarray(b * 16, b * 16 + 16)), ...v)), H = 1 / 90, id = WIDS[hit.wi], d = Math.hypot(...hit.k) || 1, u = hit.k.map(x => x / d), pw = { coach: 6.2, sharps: 5.6, win: 4.2, colt: 3.5, twin: 3.0, knife: 2.2, dyn: 7 }[id] || .6;
  const c = { look: lookOf(e), p, o: null, B: bonesOf(), t: 0, calm: 0, acc: 0, thud: 0 }; const tw = rnd(-1, 1);
  c.o = p.map((v, i) => {
    let k = .55; if (id === 'dyn') k = rnd(.8, 1.2); else if (hit.head) k = i === 4 ? 1.7 : i === 2 || i === 3 ? .85 : i < 2 ? .25 : i < 9 ? .5 : .05; else k = i === 2 ? .95 + tw * .45 : i === 3 ? .95 - tw * .45 : i === 4 ? .55 : i < 2 ? .62 : i < 9 ? .45 : .12;
    const vx = (e.vx || 0) * .8 + u[0] * pw * k + rnd(-.25, .25), vy = Math.min(e.vy || 0, 2) * .6 + (id === 'dyn' ? Math.max(u[1], .5) * pw * k : u[1] * pw * k * .4 + .5) + rnd(-.1, .1), vz = (e.vz || 0) * .8 + u[2] * pw * k + rnd(-.25, .25); return [v[0] - vx * H, v[1] - vy * H, v[2] - vz * H];
  });
  G.corpses.push(c); if (G.corpses.length > 9) G.corpses.shift(); return c;
}
function corpseStep(c, H) {
  const { p, o } = c; let mv = 0;
  for (let i = 0; i < 13; i++) { const a = p[i], b = o[i], vx = (a[0] - b[0]) * .994, vy = (a[1] - b[1]) * .994, vz = (a[2] - b[2]) * .994; o[i] = [a[0], a[1], a[2]]; const L = .32, l = Math.hypot(vx, vy, vz), k = l > L ? L / l : 1; a[0] += vx * k; a[1] += vy * k - 11.5 * H * H; a[2] += vz * k; mv += l; }
  for (let it = 0; it < 7; it++) {
    for (const [a, b, r] of RC) { const A = p[a], B = p[b], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l = Math.hypot(dx, dy, dz) || 1e-6, w = RW[a] + RW[b], k = (l - r) / l / w; A[0] += dx * k * RW[a]; A[1] += dy * k * RW[a]; A[2] += dz * k * RW[a]; B[0] -= dx * k * RW[b]; B[1] -= dy * k * RW[b]; B[2] -= dz * k * RW[b]; }
    for (const [a, b, r] of RM) { const A = p[a], B = p[b], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l = Math.hypot(dx, dy, dz) || 1e-6; if (l >= r) continue; const k = (l - r) / l / 2 * .6; A[0] += dx * k; A[1] += dy * k; A[2] += dz * k; B[0] -= dx * k; B[1] -= dy * k; B[2] -= dz * k; }
    // dizler one, dirsekler arkaya bukulur
    const rt = V3.s(p[3], p[2]), up = V3.s(V3.l(p[2], p[3], .5), V3.l(p[0], p[1], .5)), fw = V3.n(V3.x(up, rt));
    for (const [h, k, a, s] of [[0, 9, 10, 1], [1, 11, 12, 1], [2, 5, 6, -1], [3, 7, 8, -1]]) { const m = V3.l(p[h], p[a], .5), d = V3.d(V3.s(p[k], m), fw) * s; if (d < .015) { const q = (.015 - d) * .22 * s; for (let j = 0; j < 3; j++) { p[k][j] += fw[j] * q; p[h][j] -= fw[j] * q * .3; p[a][j] -= fw[j] * q * .3; } } }
    if (it % 2 === 0) for (let i = 0; i < 13; i++) { const a = p[i], r = RR[i]; World.near(a[0], a[2], r, b => {
      const cx = clamp(a[0], b.x0, b.x1), cy = clamp(a[1], b.y0, b.y1), cz = clamp(a[2], b.z0, b.z1); let dx = a[0] - cx, dy = a[1] - cy, dz = a[2] - cz, l = Math.hypot(dx, dy, dz); if (l >= r) return false; let n;
      if (l > 1e-5) { n = [dx / l, dy / l, dz / l]; l = r - l; } else { const q = [[a[0] - b.x0, -1, 0, 0], [b.x1 - a[0], 1, 0, 0], [b.y1 - a[1], 0, 1, 0], [a[2] - b.z0, 0, 0, -1], [b.z1 - a[2], 0, 0, 1]].sort((x, y) => x[0] - y[0])[0]; n = [q[1], q[2], q[3]]; l = q[0] + r; }
      const im = -((a[0] - o[i][0]) * n[0] + (a[1] - o[i][1]) * n[1] + (a[2] - o[i][2]) * n[2]) / H; if (im > 2.2 && i < 5 && c.thud < 2 && c.t - (c.lt || -1) > .25) { c.thud++; c.lt = c.t; Snd.play('fall', a, clamp(im / 5, .4, 1)); if (n[1] > .6) dust(a[0], a[1] - r + .05, a[2], 5, 1); }
      for (let j = 0; j < 3; j++) a[j] += n[j] * l; const v = [a[0] - o[i][0], a[1] - o[i][1], a[2] - o[i][2]], vn = V3.d(v, n), f = i < 5 ? .32 : .22; for (let j = 0; j < 3; j++) o[i][j] += (v[j] - n[j] * vn) * f + (vn > 0 ? n[j] * vn * .9 : 0); return false; }); }
  }
  return mv / 13 / H;
}
function drawCorpses(dt) {
  G.corpses = G.corpses.filter(c => {
    c.t += dt; if (c.t > 14) return false; if (c.calm < .5) { c.acc = Math.min(c.acc + dt, .08); while (c.acc > 1 / 90) { c.acc -= 1 / 90; const s = corpseStep(c, 1 / 90); c.calm = c.t > .7 && s < .22 ? c.calm + 1 / 90 : 0; if (c.t > 7) c.calm = 1; } }
    const p = c.p, B = c.B, y0 = -smooth(12.5, 14, c.t) * .45, frame = (r, u) => { const z = V3.n(V3.x(r, u)), y = V3.n(u), x = V3.x(y, z), o = new Float32Array(16); o.set([...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1]); return o; };
    const hm = V3.l(p[0], p[1], .5), sm = V3.l(p[2], p[3], .5), up = V3.s(sm, hm), rh = V3.s(p[1], p[0]), rs = V3.s(p[3], p[2]), Rp = frame(rh, up), Rc = frame(rs, up), Rs = frame(V3.a(V3.n(rh), V3.n(rs)), up); put(B, 0, at(hm, Rp, [0, .925, .004])); put(B, 1, at(V3.l(hm, sm, .42), Rs, [0, 1.135, .007])); const Mc = at(sm, Rc, [0, 1.425, .012]); put(B, 2, Mc);
    const nk = M4.pt(Mc, 0, 1.53, .01), hu = V3.a(V3.n(V3.s(p[4], nk)), V3.k(V3.n(up), .5)); put(B, 3, at(nk, frame(rs, hu), [0, 1.53, .01])); const fc = [-Rc[8], -Rc[9], -Rc[10]], bp = [Rp[8], Rp[9], Rp[10]], pa = { pal: LOOKS[c.look].pal }, L = LOOKS[c.look], far = Math.hypot(p[0][0] - G.cam.x, p[0][2] - G.cam.z) > 13, D = T(0, y0, 0);
    for (const [s, S, E, W, b1, b2] of [[-1, 2, 5, 6, 6, 7], [1, 3, 7, 8, 4, 5]]) { const sh = mir(J.sh, s), el = mir(J.el, s), wr = mir(J.wr, s), m = V3.l(p[S], p[W], .5), rf = V3.a(V3.k(V3.s(m, p[E]), 6), V3.k(fc, .35)), M2 = at(p[E], turn(V3.s(wr, el), [0, 0, -1], V3.s(p[W], p[E]), rf), el); put(B, b1, at(p[S], turn(V3.s(el, sh), [0, 0, -1], V3.s(p[E], p[S]), rf), sh)); put(B, b2, M2); const Hm = M4.chain(D, M2, handBind[s > 0 ? 1 : 0]); R.draw(mdl('elF'), s > 0 ? Hm : M4.mul(Hm, M4.S(-1, 1, 1)), { ...pa, flip: s < 0 }); }
    for (const [s, S, K, A, b1, b2, b3] of [[-1, 0, 9, 10, 11, 12, 13], [1, 1, 11, 12, 8, 9, 10]]) { const hp = mir(J.hp, s), kn = mir(J.kn, s), an = mir(J.an, s), m = V3.l(p[S], p[A], .5), rf = V3.a(V3.k(V3.s(m, p[K]), 6), V3.k(bp, .35)), R2 = turn(V3.s(an, kn), [0, 0, 1], V3.s(p[A], p[K]), rf); put(B, b1, at(p[S], turn(V3.s(kn, hp), [0, 0, 1], V3.s(p[K], p[S]), rf), hp)); put(B, b2, at(p[K], R2, kn)); put(B, b3, at(p[A], M4.mul(R2, RX(-.45)), an)); }
    R.draw(mdl(['kanun', 'haydut', 'cowboy'][L.body] + (far ? '_lod' : '')), D, { ...pa, bones: B, noHat: 1 }); return true;
  });
}
