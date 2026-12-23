'use strict';
/* ALTIPATLAR - karakterler ve silahlar: paletler, iskelet pozlari, iki kemikli ters kinematik */
const pal = l => new Float32Array(l.flatMap(h => rgb(h)));
/* silah paleti: celik, mavi celik, pirinc, ceviz, kabza, koyu celik, kursun, kagit, ip, cam */
const GP = o => { const p = ['#b4b6b8', '#5c6470', '#a07c4a', '#6e4228', '#5a3522', '#4a4d52', '#8a8a8c', '#8e3426', '#c9b78e', '#1c2a34']; for (const k in o || {}) p[k] = o[k]; while (p.length < 16) p.push('#000000'); return pal(p); };
const LONG = M4.chain(T(-.004, .010, .040), RX(.62)), PIST = M4.T(0, 0, 0); // sag elin kabzadaki yeri
const GUN = {
  colt: { m: 'colt', p: GP({ 4: '#cdbb95' }), mz: [0, .0595, -.262], hr: PIST, drum: [0, .0455, -.0405], ads: [0, -.0800, -.40], hip: [.115, -.135, -.40] },
  twin: { m: 'colt', p: GP({ 0: '#6a717c', 4: '#4a2a1c' }), mz: [0, .0595, -.262], hr: PIST, drum: [0, .0455, -.0405], ads: [.062, -.105, -.40], hip: [.150, -.140, -.41] },
  win: { m: 'win', p: GP(), mz: [0, .070, -.705], hr: LONG, hl: [0, .0545, -.285], lever: 'kol_win', ads: [0, -.0985, -.235], hip: [.112, -.155, -.235] },
  sharps: { m: 'sharps', p: GP(), mz: [0, .064, -.865], hr: LONG, hl: [0, .0545, -.31], lever: 'kol_sharps', ads: [0, -.113, -.20], hip: [.115, -.165, -.24] },
  coach: { m: 'coach', p: GP({ 1: '#6b6257' }), mz: [0, .061, -.575], hr: LONG, hl: [0, .0505, -.235], ads: [0, -.0870, -.25], hip: [.112, -.150, -.255] },
  knife: { m: 'knife', p: GP(), mz: [0, 0, -.3], hr: M4.chain(T(-.002, .030, -.020), RX(.0)), ads: [.1, -.1, -.4], hip: [.135, -.145, -.40] },
  dyn: { m: 'dyn', p: GP(), mz: [0, 0, 0], hr: PIST }
};
/* karakter paleti: ten, gomlek, yelek/palto, pantolon, cizme, kemer, sapka, sapka bandi, fular, sac, pirinc, goz aki, iris, dudak, celik, koyu */
const mkLook = (body, c, iris = '#5b4630', lip = '#8f5a48') => { const p = [...c, '#c49a52', '#d6cfc4', iris, lip, '#9a9da1', '#1b1613']; return { body, pal: pal(p) }; };
const LOOKS = [
  mkLook(0, ['#b98a6a', '#a59b8b', '#3d342c', '#4c4a48', '#4a3222', '#5a3a24', '#4b3627', '#241a14', '#7c2f24', '#3b2a1e']),
  mkLook(1, ['#a87a5c', '#8a8172', '#4f3c2c', '#3a3a3c', '#2e211a', '#3f2a1c', '#2a2320', '#55392a', '#2c3a46', '#1f1814'], '#4a5a50'),
  mkLook(2, ['#c49876', '#7d5a48', '#4a3a2c', '#53657a', '#5a3d28', '#553522', '#b09a74', '#5a3a28', '#a88644', '#6b4a30'], '#50606a'),
  mkLook(0, ['#7a5238', '#c2b69c', '#5f4630', '#5b4c3a', '#3a271b', '#4a2f1e', '#8c7350', '#3a2418', '#3f5a62', '#15100d'], '#30221a', '#5f3a30'),
  mkLook(2, ['#8d6245', '#6b6853', '#4a3a2c', '#3f3d3c', '#2c1f18', '#3a2619', '#2b2623', '#7a6038', '#8a3a28', '#1d1512'], '#33251b', '#6d4334'),
  mkLook(1, ['#bd9070', '#a39880', '#6a5a45', '#54483a', '#4a3425', '#4b301f', '#6b5038', '#2a1c14', '#8f7a50', '#5a3f28'], '#4f6674'),
  mkLook(0, ['#c09272', '#6f7f8c', '#6b4a30', '#3c4452', '#33241b', '#50331f', '#35302d', '#8a6a3a', '#b0a58c', '#8b8378'], '#5a7080'),
  mkLook(2, ['#a57a5a', '#a8915f', '#4a3a2c', '#4a4038', '#4a3020', '#4a2e1c', '#5d4630', '#2a1c14', '#4a4f3c', '#2f2118']),
  mkLook(0, ['#b98a6a', '#46657f', '#22384c', '#6b6355', '#4a3222', '#4a2f1e', '#cbb88f', '#2f5f86', '#3f86ba', '#3b2a1e']), // kanun
  mkLook(1, ['#a87a5c', '#6a2219', '#4a1d17', '#2a2624', '#231914', '#2e1f16', '#1f1a18', '#8a2418', '#b5301f', '#1f1814']) // haydutlar
];
const mdl = k => R.model(MODELS[k]);

/* ---- iskelet ---- */
const V3 = { a: (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]], s: (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], k: (p, k) => [p[0] * k, p[1] * k, p[2] * k], d: (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], x: (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], n: p => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; }, l: (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)] };
const J = { sh: [.180, 1.425, .012], el: [.362, 1.208, .026], wr: [.520, 1.012, .004], hp: [.092, .925, .004], kn: [.112, .500, -.004], an: [.124, .092, .022] };
const mir = (p, s) => [p[0] * s, p[1], p[2]], seg = (a, b) => Math.hypot(...V3.s(a, b));
const LA1 = seg(J.sh, J.el), LA2 = seg(J.el, J.wr), LL1 = seg(J.hp, J.kn), LL2 = seg(J.kn, J.an);
function basis(d, r) { const n = V3.n(V3.x(d, r)), b = V3.x(n, d); return [d, n, b]; }
/* bind yonunu (d0, referans r0) yeni yone ceviren donme */
function turn(d0, r0, d1, r1) { const A = basis(V3.n(d0), r0), B = basis(V3.n(d1), r1), o = new Float32Array(16); o[15] = 1; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] = B[0][r] * A[0][c] + B[1][r] * A[1][c] + B[2][r] * A[2][c]; return o; }
const at = (P, Rm, h) => { const o = new Float32Array(Rm), q = M4.pt(Rm, ...h); o[12] = P[0] - q[0]; o[13] = P[1] - q[1]; o[14] = P[2] - q[2]; return o; };
function ik(S, W, a, b, pole) { let d = V3.s(W, S), l = Math.hypot(...d); const m = (a + b) * .9985; if (l > m) { W = V3.a(S, V3.k(d, m / l)); d = V3.s(W, S); l = m; } if (l < .08) l = .08; const u = V3.k(d, 1 / l), c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1); let p = V3.s(pole, V3.k(u, V3.d(pole, u))); p = V3.n(p); return [V3.a(S, V3.a(V3.k(u, a * c), V3.k(p, a * Math.sqrt(1 - c * c)))), W, p]; }
const bonesOf = () => new Float32Array(14 * 16), put = (B, i, m) => B.set(m, i * 16);
const rotOnly = m => { const o = new Float32Array(m); o[12] = o[13] = o[14] = 0; return o; };
/* e: {spd, mf, ms (ileri/yan hiz), phase, lowA, airA, runA, pitch, aimA, relA, kick, wep, deadA, throwT, climb} -> kemikler + el/silah matrisleri (karakter uzayinda) */
function poseChar(e, B) {
  const lo = e.lowA, air = e.airA, run = e.runA, dead = e.deadA || 0, id = e.wep, g = GUN[id], long = !!g.hl, twin = id === 'twin', sp = e.spd, pt = clamp(e.pitch, -1.2, 1.2) * (1 - dead), ph = e.phase, br = Math.sin(e.t * 1.7) * .005;
  const back = e.mf < -.2, mvA = Math.min(1, sp / 1.2), my = mvA ? Math.atan2(-e.ms, back ? -e.mf : Math.max(e.mf, .001)) * (back ? -1 : 1) : 0, twist = clamp(my, -.9, .9) * .5 * mvA, st = long ? -.42 * (1 - run * .7) : twin ? 0 : -.12;
  const hx = e.hx || 0, hz = e.hz || 0, amp = clamp(sp * .115, 0, .60), bob = Math.abs(Math.sin(ph)) * .032 * Math.min(1, sp / 3); let hy = .955 - lo * .33 - .018 * mvA - amp * .055 + bob - dead * .62 - air * .02; const lean = run * .20 + sp * .012 + lo * .20;
  const Pp = [Math.cos(ph) * .014 * mvA, hy, lo * .05 + dead * .12], Rp = M4.chain(RY(twist + st * .35), RX(-lean * .35 + dead * 1.25), RZ(Math.cos(ph) * .035 * mvA)); const Mp = at(Pp, Rp, [0, .96, 0]); put(B, 0, Mp);
  const Rs = M4.chain(RY(twist * .5 + st * .7 - Math.sin(ph) * .05 * mvA), RX(-lean * .8 + pt * .22 + hx * .35), RZ(hz * .35)), Ms = at(M4.pt(Mp, 0, 1.08, 0), Rs, [0, 1.08, 0]); put(B, 1, Ms);
  const kb = e.kick * (long ? .05 : .025), Rc = M4.chain(RY(st + Math.sin(ph) * .06 * mvA * (.4 + run)), RX(-lean + pt * .46 + kb + hx * .75), RZ(hz * .75)), Mc = at(V3.a(M4.pt(Ms, 0, 1.24, 0), [0, br, 0]), Rc, [0, 1.24, 0]); put(B, 2, Mc);
  const Rh = M4.chain(RY(st * (long ? .12 : .1) * 0 + dead * .5), RX(pt * .8 - run * .04 + hx * 1.25), RZ((long && !run ? -.10 * e.aimA : 0) + hz * .9)); put(B, 3, at(M4.pt(Mc, 0, 1.53, .01), Rh, [0, 1.53, .01]));
  // silahin yeri
  let G; const Ra = RX(pt + e.kick * (long ? .05 : .22) - e.relA * .45 + hx * .55), sway = Math.sin(ph) * .012 * mvA;
  if (long) { const q = M4.pt(Mc, .118, 1.405, -.085), Rg = M4.chain(Ra, RZ(e.relA * .35)), o = V3.s(q, M4.pt(Rg, 0, -.02, .355 - e.kick * .05)), Rc2 = M4.chain(RY(st * .5 + .95), RX(.50), RZ(.15)), c = V3.a(M4.pt(Mc, .135, 1.075, -.215), [0, sway, 0]); G = blendM(Rg, o, Rc2, c, run); }
  else if (id === 'knife') G = blendM(M4.chain(Ra, RX(.35 - e.kick * 1.1)), V3.a(M4.pt(Mc, .20, 1.17, -.33), [0, 0, -e.kick * .28]), RX(.6), M4.pt(Mc, .24, 1.08, -.22), run);
  else G = blendM(Ra, V3.a(M4.pt(Mc, twin ? .13 : .06, 1.45, 0), M4.pt(Ra, 0, -.05, -(twin ? .40 : .47) + e.kick * .05)), M4.chain(RY(.12), RX(1.05)), V3.a(M4.pt(Mc, .235, 1.19, -.23), [0, sway, 0]), run);
  if (dead > .01) G = blendM(rotOnly(G), [G[12], G[13], G[14]], M4.chain(RY(-.9), RX(-.2)), [.62, .35, .15], dead);
  let GL = null; if (twin) { const m = new Float32Array(G); GL = M4.chain(M4.S(-1, 1, 1), G, M4.S(-1, 1, 1)); if (dead > .01) GL = null; }
  // kollar
  const arm = (s, W, pole, hn) => { const S = M4.pt(Mc, ...mir(J.sh, s)), [E, W2, p] = ik(S, W, LA1, LA2, pole), sh = mir(J.sh, s), el = mir(J.el, s), wr = mir(J.wr, s), rf = V3.k(p, -1); const R1 = turn(V3.s(el, sh), [0, 0, -1], V3.s(E, S), rf), R2 = turn(V3.s(wr, el), [0, 0, -1], V3.s(W2, E), rf); put(B, s > 0 ? 4 : 6, at(S, R1, sh)); put(B, s > 0 ? 5 : 7, at(E, R2, el)); return M4.mul(at(W2, R2, wr), M4.mul(T(...wr), turn([0, -1, 0], [0, 0, -1], V3.s(wr, el), [0, 0, -1]))); };
  const HR = M4.mul(G, g.hr); let Wr = M4.pt(HR, .0225, -.056, .118); if (dead > .01) Wr = V3.l(Wr, M4.pt(Mc, .52, 1.30, -.05), dead); if (e.climb) Wr = [.17, 1.55 - Math.sin(e.t * 5) * .16, -.36]; const fr = arm(1, Wr, [.55, -1, .22]);
  let Wl, HL = null, fl = null; if (long) { HL = M4.mul(G, T(...g.hl)); Wl = M4.pt(HL, -.034, -.066, .082); if (e.relA > .3) { HL = null; Wl = V3.l(Wl, M4.pt(G, -.03, -.05, -.02), e.relA); } } else if (GL) { HL = M4.chain(GL, M4.S(-1, 1, 1), g.hr); Wl = M4.pt(GL, ...mir([.0225, -.056, .118], 1).map((v, i) => i ? v : -v * -1)); Wl = M4.pt(M4.mul(M4.S(-1, 1, 1), HR), .0225, -.056, .118); HL = M4.mul(M4.S(-1, 1, 1), HR); }
  else { const sw = Math.sin(ph) * (.10 + run * .16) * mvA; Wl = M4.pt(Mc, -.265 - lo * .02, 1.03 + Math.abs(sw) * .3 + run * .06, -.06 - run * .10 - sw); if (e.throwT > 0) Wl = M4.pt(Mc, -.25, 1.62 - (1 - e.throwT / .3) * .3, .12 - (1 - e.throwT / .3) * .6); if (e.relA > .3) Wl = V3.l(Wl, M4.pt(G, -.05, -.02, .05), e.relA); }
  if (dead > .01) { Wl = V3.l(Wl, M4.pt(Mc, -.50, 1.22, -.08), dead); HL = null; } if (e.climb) { Wl = [-.17, 1.55 + Math.sin(e.t * 5) * .16, -.36]; HL = null; } fl = arm(-1, Wl, [-.55, -1, .12]);
  // bacaklar
  for (const s of [1, -1]) {
    const H = M4.pt(Mp, ...mir(J.hp, s)), c = ((ph / TAU + (s > 0 ? 0 : .5)) % 1 + 1) % 1; let f, up = 0, roll = 0; if (c < .56) { const k = c / .56; f = lerp(amp, -amp, k); roll = k > .72 ? (k - .72) / .28 * -.62 : k < .15 ? (.15 - k) / .15 * .30 : 0; if (k > .72) up = (k - .72) / .28 * .055; } else { const k = (c - .56) / .44, q = k * k * (3 - 2 * k); f = lerp(-amp, amp, q); up = Math.sin(k * Math.PI) * (.055 + amp * .26) + (1 - k) * .055; roll = lerp(-.62, .30, k); }
    const w = Math.min(1, amp / .1), dx = -Math.sin(my) * (back ? -1 : 1), dz = -Math.cos(my) * (back ? -1 : 1); let A = [s * (.112 + lo * .045) + dx * f * w * .85, .092 + up * w, .02 + dz * f * w + (s > 0 ? .10 : -.12) * (long ? 1 : .6) * (1 - w) + lo * (s > 0 ? .20 : -.10) * (1 - w * .7)];
    if (lo > .3 && s > 0) { A[1] += lo * .02; roll = lerp(roll, -.5 * (1 - w), lo); } if (air > .01) A = V3.l(A, [s * .11, hy - .70, s > 0 ? .20 : -.12], air); if (dead > .01) A = V3.l(A, [s * .20, .12, -.62 + (s > 0 ? .12 : 0)], dead);
    const [K, A2, p] = ik(H, A, LL1, LL2, [s * (.10 + lo * .25) + (dead ? s * .3 : 0), dead ? .8 : 0, -1]), hp = mir(J.hp, s), kn = mir(J.kn, s), an = mir(J.an, s), rf = V3.k(p, -1); put(B, s > 0 ? 8 : 11, at(H, turn(V3.s(kn, hp), [0, 0, 1], V3.s(K, H), rf), hp)); put(B, s > 0 ? 9 : 12, at(K, turn(V3.s(an, kn), [0, 0, 1], V3.s(A2, K), rf), kn)); put(B, s > 0 ? 10 : 13, at(A2, M4.chain(RY(twist * .6 - s * .12), RX((roll * w + air * -.5 + (lo > .3 && s > 0 ? roll * (1 - w) : 0)) * (1 - dead) + dead * .9)), an));
  }
  return { G, GL, HR: M4.mul(G, g.hr), HL, fr, fl, long };
}
function blendM(Ra, a, Rb, b, k) { if (k < .002) { const o = rotOnly(Ra); o[12] = a[0]; o[13] = a[1]; o[14] = a[2]; return o; } const o = new Float32Array(16), c = i => [lerp(Ra[i], Rb[i], k), lerp(Ra[i + 1], Rb[i + 1], k), lerp(Ra[i + 2], Rb[i + 2], k)]; const z = V3.n(c(8)), x = V3.n(V3.x(c(4), z)), y = V3.x(z, x), p = V3.l(a, b, k); o.set([...x, 0, ...y, 0, ...z, 0, ...p, 1]); return o; }
