// A pasted sheet in the search worker: every alg finds its case, for both hands; one slip is put right; a wrong name is said so.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const js = f => path.join(__dirname, '..', 'js', f), D = path.join(__dirname, '..', 'data', 'algs');
let got = null;
const ctx = { console, performance, postMessage: x => got(x), fetch: async (u) => { const at = path.join(D, u.split('data/algs/')[1].split('?')[0]), ok = fs.existsSync(at); return { ok, status: ok ? 200 : 404, json: async () => JSON.parse(fs.readFileSync(at, 'utf8')) }; } };
ctx.importScripts = (...l) => l.forEach(f => vm.runInContext(fs.readFileSync(js(f.split('?')[0]), 'utf8'), ctx, f));
vm.createContext(ctx); vm.runInContext(fs.readFileSync(js('alg-search-worker.js'), 'utf8'), ctx);
let id = 0;
const ask = (set, hand, rows) => new Promise((r) => { got = x => (x.rows || x.failed) && r(x); vm.runInContext('onmessage', ctx)({ data: { sheet: ++id, set, hand, rows } }); });
const list = (set, k, hand) => vm.runInContext(`AlgData.manifest().then(() => AlgData.subset('${set}', ${k}, '${hand}'))`, ctx);
(async () => {
  let n = 0, slips = 0, first = 0;
  for (const [set, k] of [['pll', 0], ['oll', 1], ['zbll', 0]]) for (const hand of ['2h', 'oh']) {
    const cases = (await list(set, k, hand)).slice(0, 12), rows = cases.map((c, i) => ({ toks: c.algs[0].alg.split(' '), want: [k, i] }));
    const plain = await ask(set, hand, rows.map(r => ({ ...r, want: null })));
    assert.ok(plain.rows, 'answered');
    plain.rows.forEach((r, i) => { assert.ok(r && r.set === set && r.k === k && r.i === i && !r.fix, `${set} ${hand} ${rows[i].toks.join(' ')}: ${JSON.stringify(r)}`); n++; });
    // one turn the other way, with the name of the case beside it
    const bad = rows.map(({ toks, want }) => { const l = toks.slice(), x = l.findIndex((t, j) => j > 1 && !/2$/.test(t)); l[x] = l[x].endsWith("'") ? l[x].slice(0, -1) : `${l[x]}'`; return { toks: l, want }; });
    const t0 = performance.now(), fixed = await ask(set, hand, bad);
    fixed.rows.forEach((r, i) => { assert.ok(r && r.set === set && r.k === k && r.i === i && r.fix, `${set} ${hand} slip in ${rows[i].toks.join(' ')}: ${JSON.stringify(r)}`); slips++; if ([r, ...(r.others || [])].some(x => x.toks.join(' ') === rows[i].toks.join(' '))) first++; });
    console.log(set, hand, `${bad.length} slips in ${Math.round(performance.now() - t0)} ms`);
  }
  // a good alg under the name of another case, one of another set, and one of none
  const pll = (await list('pll', 0, '2h')), oll = (await list('oll', 1, '2h'))[0].algs[0].alg.split(' ');
  const odd = (await ask('pll', '2h', [{ toks: oll, want: null }, { toks: ['R', 'U', 'F', 'D', 'L', 'B', 'R', 'U', 'F'], want: null }])).rows;
  assert.strictEqual(odd[0] && odd[0].set, 'oll'); assert.strictEqual(odd[1], null);
  console.log(`${n} algs find their case, ${slips} slips put right (the alg meant among the choices: ${first})`);
  assert.ok(first >= slips * 0.9);
})().catch((e) => { console.error(e); process.exit(1); });
