// What belongs to a release (tools/release.js), and the lists a solver's choice needs (js/offline-keep.js):  node test/release.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { release, PAGES } = require('../tools/release.js'), { OfflineKeep } = require('../js/offline-keep.js'), { methodById, METHOD_LIST } = require('../js/methods.js');
const ROOT = path.join(__dirname, '..'), r = release(ROOT), of = p => r.pages[p].map(i => r.files[i][0]);

for (const p of PAGES) {
  const html = fs.readFileSync(path.join(ROOT, p), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="([^":]+\.(?:js|css)[^"]*)"/g)) { assert.ok(/\?v=\d+$/.test(m[1]), `${p}: ${m[1]} has no version`); assert.ok(of(p).includes(m[1]), `${p}: ${m[1]}`); }
}
// what a script or a worker loads later has a version, so that it comes from the release of its page
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(x => x.endsWith('.js'))) {
  const text = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  for (const m of text.matchAll(/(?:fetch|importScripts|new Worker)\(([^)]*)\)/g)) for (const a of m[1].matchAll(/'([^']+\.(?:js|json|bin|wasm))(\?[^']*)?'/g)) assert.ok(a[2] || (f === 'offline-keep.js' && a[1] === 'release.json'), `js/${f}: ${a[1]} is loaded without a version`);
}
for (const a of ['js/step-worker.js?v=', 'js/step-search.js?v=', 'stepsearch/stepsearch.js?v=', 'stepsearch/stepsearch.wasm?v=', 'data/train/steps.json?v=', 'data/train/least-2h.bin?v=', 'data/algs/manifest.json?v=']) assert.ok(of('solver.html').some(x => x.startsWith(a)), `solver.html: ${a}`);
const late = r.late.map(i => r.files[i][0]);
for (const a of ['js/pro-steps.js?v=', 'js/spelling-search.js?v=', 'js/postprocess-worker.js?v=', ...['worker-persistent.js', 'solver.js', 'solver.wasm'].map(f => `crossSolver/${f}?v=`), ...['worker3.js', 'pseudo.js', 'pseudo.wasm'].map(f => `pseudoCrossSolver/${f}?v=`)]) assert.ok(late.some(x => x.startsWith(a)), `late: ${a}`);
for (const p of PAGES) assert.ok(!of(p).some(a => late.includes(a)), `${p}: nothing late`);
assert.ok(of('algs.html').some(a => a.startsWith('js/alg-search-worker.js?v=')) && of('train.html').some(a => a.startsWith('data/train/ahead.json?v=')));
assert.ok(!of('index.html').some(a => /f2l_nodes|\.wasm/.test(a)), 'the first page stays small');

// a choice: each hand's method, what is known, the last pair of CFOP
const by = (a) => OfflineKeep.choice({ answers: a }, methodById), size = c => OfflineKeep.wanted(r.lists, c).reduce((n, a) => n + r.lists[a][1], 0);
assert.deepStrictEqual(by({ hands: '2h', method: { '2h': 'Roux', oh: 'CFOP' } }), { sets: ['cmll'], hands: ['2h'] });
assert.deepStrictEqual(by({ hands: 'both', method: { '2h': 'Roux', oh: 'ZZ-ZBLL' }, knownSets: ['pll'] }), { sets: ['cmll', 'pll', 'zbll'], hands: ['2h', 'oh'] });
assert.deepStrictEqual(by({ hands: '2h', method: { '2h': 'CFOP' }, lastSlot: [] }).sets, ['oll', 'pll']);
assert.ok(by({ hands: '2h', lastSlot: ['ols'] }).sets.includes('ols') && !by({ hands: '2h', lastSlot: ['wv'] }).sets.includes('ols'));
for (const m of METHOD_LIST) { const c = by({ hands: 'oh', method: { oh: m.id }, lastSlot: [] }); for (const s of c.sets) assert.ok(OfflineKeep.wanted(r.lists, c).some(a => a.startsWith(`${s}/`) && a.includes('.oh.json')), `${m.id}: ${s}`); }
assert.ok(size(by({ hands: '2h', lastSlot: [] })) < 200, 'OLL and PLL are small');
console.log(`release: ${r.files.length} files and ${Object.keys(r.lists).length} lists, every script with a version; CFOP for two hands ${Math.round(size(by({ hands: '2h' })))} KB of lists`);
