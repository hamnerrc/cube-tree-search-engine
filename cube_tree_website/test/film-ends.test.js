// A film that begins with the cube being turned: the search of the site (film/film-search.wasm) reads it from the solved cube backwards, a last alg too fast to be seen turn by turn as one piece.
//   node test/film-ends.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), at = f => path.join(__dirname, '../film', f);
const { FilmRead: F } = require('../js/film-read.js'), FilmSearch = require('../film/film-search.js');
const wasm = fs.readFileSync(at('film-search.wasm')), algs = fs.readFileSync(at('algs.bin'));
async function search(input, args) {
  const M = await FilmSearch({ wasmBinary: wasm, noInitialRun: true, noExitRuntime: true, print: () => {}, printErr: () => {} }); M.FS.writeFile('/in', input); M.FS.writeFile('/algs.bin', algs);
  try { M.callMain(['/in', '/out', ...args]); } catch (e) { if (e.name !== 'ExitStatus') throw e; } return JSON.parse(M.FS.readFile('/out', { encoding: 'utf8' }));
}
const parse = t => t.split(' ').map(x => 'URFDLB'.indexOf(x[0]) * 3 + (x[1] === '2' ? 1 : x[1] ? 2 : 0)), back = m => m - m % 3 + 2 - m % 3;
(async () => {
  const pair = parse("L' U' L U F' U F R U R'"), alg = parse("R U R' U' R' F R2 U' R' U' R U R' F'"), all = [...pair, ...alg];      // (a T perm)
  let start = Uint8Array.from(F.SOLVED); for (const m of all.slice().reverse()) start = F.turned(start, back(m));
  // the pair at six turns a second, the alg at fifteen, a tenth of a second between them; 30 pictures a second, three sides in view, nothing of the cube while the alg is turned
  const when = [...pair.map((_, i) => 5 + 5 * i), ...alg.map((_, i) => 58 + 2 * i)], T = when[when.length - 1] + 8, e = { T, w: new Float64Array(T * 6), g: new Float64Array(T * 6), rp: new Float64Array(T * 24), L: new Float64Array(T * 324) };
  let s = start, n = 0;
  for (let k = 0; k < T; k++) {
    while (n < all.length && when[n] <= k) s = F.turned(s, all[n++]);
    for (const f of [0, 1, 2]) {
      e.w[k * 6 + f] = n > pair.length && n < all.length && k % 3 ? 0 : 1; e.g[k * 6 + f] = Math.log(.5) + 8 * Math.log(1 / 6); for (let r = 0; r < 4; r++) e.rp[(k * 6 + f) * 4 + r] = Math.log(.5 * (r ? .01 : .97));
      for (let j = 0; j < 9; j++) if (j !== 4) for (let c = 0; c < 6; c++) e.L[k * 324 + f * 54 + j * 6 + c] = Math.log(s[f * 9 + j] === c ? .8 : .04);
    }
  }
  const input = F.searchInput({ t: Float64Array.from({ length: T }, (_, k) => k * 100 / 3) }, e, [], [], { ...F.DEF, mcost: 2.5 }), r = await search(input, F.ARGS.end), b = r.backs[0];
  assert.deepStrictEqual(b.path.map(x => x[1]), all, F.words(b.path.map(x => x[1]))); assert.deepStrictEqual(b.state, Array.from(start));
  // (what the other searches are asked says nothing of it: they are the ones they were)
  const plain = await search(input, F.ARGS.solve); assert.ok(!('btok' in plain) && plain.backs.length);
  console.log('film-ends passes');
})().catch((x) => { console.error(x); process.exit(1); });
