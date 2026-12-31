'use strict';
/* Haritalardan uretir: haritalar.json (sunucunun isabet kontrolu icin kutular) ve vol.js (golge hacimleri).
   world.js veya maps.js icinde kutu degisince calistir: node araclar/disa-aktar.js   (gcc gerekir) */
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), os = require('os'), cp = require('child_process'), D = path.join(__dirname, '..');
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 1 : k === 'width' ? 100 : any(), apply: () => any(), set: () => true });
const ctx = vm.createContext({ console, document: { createElement: () => ({ getContext: () => any() }) }, window: {}, Math, module: undefined });
for (const f of ['engine.js', 'rules.js', 'world.js', 'maps.js']) vm.runInContext(fs.readFileSync(path.join(D, f), 'utf8'), ctx, { filename: f });
const out = JSON.parse(vm.runInContext(`(() => { const R = { statics: [], drop() {}, mood() {}, mesh: () => ({}), tex2D() {} }, o = {}; for (const id of MAPK) { buildWorld(R, id); const r = v => Math.round(v * 1000) / 1000; o[id] = { b: World.boxes.map(b => [r(b.x0), r(b.y0), r(b.z0), r(b.x1), r(b.y1), r(b.z1), b.edge ? 1 : 0, b.f === 'W' ? 1 : b.f === 'R' ? 2 : 0]), s: World.spawns, l: World.ladders.map(l => [r(l.x0), r(l.y0), r(l.z0), r(l.x1), r(l.y1), r(l.z1)]) }; } return JSON.stringify(o); })()`, ctx));
fs.writeFileSync(path.join(D, 'haritalar.json'), JSON.stringify(out));
const exe = path.join(os.tmpdir(), 'hacim'); cp.execSync(`gcc -O3 -march=native -fopenmp -o ${exe} ${path.join(__dirname, 'hacim.c')} -lm`);
let v = "'use strict';\n/* Haritalarin gokyuzu gorunurluk hacimleri (0,5 m), deflate + base64. araclar/disa-aktar.js uretir */\nconst VOL = { x: 180, y: 30, z: 132";
for (const id in out) { const b = out[id].b.filter(q => !q[6]), i = b.length + '\n' + b.map(q => q.slice(0, 6).join(' ')).join('\n'), h = cp.execSync(exe, { input: i, maxBuffer: 1e8 }).map(q => id === 'maden' ? Math.max(q, 44) : q), d = zlib.deflateSync(h, { level: 9 }); // maden tuneli zifiri olmasin
  v += `,\n  ${id}: '${d.toString('base64')}'`; console.log(id, b.length, 'kutu', out[id].s.length, 'dogus', d.length >> 10, 'KB'); }
fs.writeFileSync(path.join(D, 'vol.js'), v + '\n};\n');
