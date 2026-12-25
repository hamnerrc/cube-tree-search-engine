// The alg search (js/alg-search-worker.js): the index (data/algs/index) answers what the lists themselves say, for both hands and
// the other turning hand, and for a few small files instead of all of them.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const js = f => path.join(__dirname, '..', 'js', f), D = path.join(process.env.ALGS || path.join(__dirname, '..', 'data', 'algs'));
// a worker with or without the index
function start(indexed) {
  const read = new Map();
  let got = null;
  const ctx = { console, performance, postMessage: x => got(x), fetch: async (u) => {
    const f = u.split('data/algs/')[1].split('?')[0], at = path.join(D, f), ok = fs.existsSync(at), text = ok ? fs.readFileSync(at, 'utf8') : '';
    read.set(f, text.length);
    return { ok, status: ok ? 200 : 404, json: async () => { const x = JSON.parse(text); if (f === 'manifest.json' && !indexed) delete x.index; return x; } };
  } };
  ctx.importScripts = (...l) => l.forEach(f => vm.runInContext(fs.readFileSync(js(f.split('?')[0]), 'utf8'), ctx, f));
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(js('alg-search-worker.js'), 'utf8'), ctx, 'alg-search-worker.js');
  let id = 0;
  return { read, ask: (hand, done, partial = '') => new Promise((r) => { got = x => x.complete && x.id === id && r(x); vm.runInContext('onmessage', ctx)({ data: { id: ++id, hand, done, partial } }); }) };
}
// (mirrored, algs that take equally long may stand in another order, and the last of them be others)
function same(a, b, what, ties) {
  if (!ties) return assert.deepStrictEqual(a, b, what);
  assert.deepStrictEqual(a.map(r => r.cs), b.map(r => r.cs), what);
  const last = a.length === 40 ? a[39].cs : -1, sure = l => l.filter(r => r.cs !== last).map(r => JSON.stringify(Object.entries(r).sort())).sort();
  assert.deepStrictEqual(sure(a), sure(b), what);
}
const plain = x => JSON.parse(JSON.stringify(x));
(async () => {
  const M = JSON.parse(fs.readFileSync(path.join(D, 'manifest.json')));
  assert.ok(M.index, 'no index: node research/tools/export-index.js');
  assert.strictEqual(M.index.of, require('crypto').createHash('sha1').update(JSON.stringify(M.sets.map(S => [S.id, S.v['2h'], S.v.oh]))).digest('hex').slice(0, 10), 'the index is older than the lists: node research/tools/export-index.js');
  const quick = start(true), slow = start(false);
  // the first letter costs a few files
  const first = await quick.ask('2h', [], 'R'), size = [...quick.read].filter(([f]) => f !== 'manifest.json').reduce((n, [, l]) => n + l, 0);
  console.log(`"R": ${first.total} algs from ${quick.read.size - 1} files, ${(size / 1e3).toFixed(0)} KB before packing`);
  assert.ok(first.rows.length === 40 && size < 1.5e6);
  // typed starts: of algs of every length, finished and unfinished
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const N = +process.env.N || 40;
  for (const hand of ['2h', 'oh', '2hm', 'ohm']) {
    const some = (await slow.ask(hand, [], 'R')).rows.concat((await slow.ask(hand, [], 'x')).rows, (await slow.ask(hand, ['F'])).rows, (await slow.ask(hand, [], 'L')).rows, (await slow.ask(hand, ['r'])).rows, (await slow.ask(hand, [], 'M')).rows).map(r => r.alg);
    let solved = 0;
    for (let i = 0; i < N; i++) {
      const toks = some[rnd(some.length)].split(' '), n = rnd(3) ? 1 + rnd(toks.length) : toks.length, done = toks.slice(0, n), partial = rnd(2) ? done.pop() : '', p = partial && rnd(2) ? partial[0] : partial;
      if (rnd(4) === 0 && done.length) done[done.length - 1] = "RULFrMUDR'"[rnd(9)];
      const a = plain(await quick.ask(hand, done, p)), b = plain(await slow.ask(hand, done, p));
      const what = `${hand} "${done.join(' ')}${p ? ` ${p}` : ' '}"`;
      assert.strictEqual(a.total, b.total, what); same(a.rows, b.rows, what, hand.endsWith('m')); assert.deepStrictEqual(a.solves, b.solves, what);
      solved += a.solves.length;
    }
    console.log(`PASS: ${hand}: ${N} starts answered as the lists do, ${solved} cases recognized`);
  }
  // a whole alg names its case
  const sune = plain(await quick.ask('2h', "R U R' U R U2".split(' '), "R'")), names = JSON.parse(fs.readFileSync(path.join(D, 'oll', 'names.json'))), hit = sune.solves.find(s => s.set === 'oll');
  assert.strictEqual(names[hit.k][hit.i][1], 'OLL 27'); console.log('PASS: Sune is OLL 27');
})().catch((e) => { console.error('FAIL:', e.message.slice(0, 1500)); process.exit(1); });
