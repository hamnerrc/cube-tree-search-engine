// The averages beside the pros' (js/solves-numbers.js): which pros are shown first, where the most moves go, what is chance.
const assert = require('assert'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f), P = require('../data/train/pros.json');
global.caption = (k, v) => `${k} ${Object.values(v || {}).join(' ')}`.trim(); global.methodById = id => ({ 'CFOP-ZBLL': { name: 'CFOP' }, CFOP: { name: 'CFOP' }, Roux: { name: 'Roux' } })[id];
const { SolvesNumbers: N } = require(js('solves-numbers.js')), l = N.levels(P.CFOP['2h']);
assert.deepStrictEqual(l.map(x => x.under), [null, 5, 6, 7, 8, 10, 99]); assert.strictEqual(l[1].name, 'numbers.under 5'); assert.strictEqual(l[3].name, 'numbers.between 6 7'); assert.strictEqual(l[6].name, 'numbers.over 10');
// a step faster than the solver, never slower than them; the fastest group for the fastest
for (const [s, under] of [[25, 10], [9.2, 8], [6.5, 6], [5.4, 5], [4.6, 5], [0, null]]) assert.strictEqual(l[N.nextLevel(l, s)].under, under, `${s} s`);
assert.strictEqual(N.nextLevel(N.levels(P.ZZ['2h']), 12), 0);
// 1 move a pair more is 4 a solve less the pairs of the cross; a difference that may be chance is not named
const pros = { n: 400, first: [8, 3], with: [0.5, 0.6], pair: [7, 1.4], last: [21, 6] }, own = n => ({ n, first: [8.2, 3, n], with: [0.5, 0.6, n], pair: [8, 1.4, n], last: [22.5, 6, n] });
const m = N.most(own(100), pros); assert.strictEqual(m.key, 'pair'); assert.ok(Math.abs(m.more - 3.5) < 1e-9); assert.strictEqual(N.most({ n: 4, last: [23, 6, 4] }, pros), null);
const g = N.groups([{ hand: '2h', method: 'CFOP-ZBLL' }, { hand: 'oh', method: 'CFOP' }, { hand: '2h', method: 'CFOP' }, { hand: '2h', method: 'Roux' }], x => x.method); assert.deepStrictEqual(g.map(x => [x.key, x.solves.length]), [['CFOP 2h', 2], ['CFOP oh', 1], ['Roux 2h', 1]]);
{ const p = { n: 1000, first: [8, 3], with: [0.8, 0.7], pair: [6.5, 1.4], last: [20, 6] }, x = (first, w) => N.most({ n: 100, first: [first, 3, 100], with: [w, 0.7, 100], pair: [6.5, 1.4, 100], last: [20, 6, 100] }, p); assert.strictEqual(x(11.3, 1.3), null, 'an XCross more often is no loss'); assert.strictEqual(x(11.3, 0.8).key, 'first'); }
assert.deepStrictEqual(N.usual([55, 60, 58, 190].map(moves => ({ moves }))).map(x => x.moves), [55, 60, 58], 'an alg that went wrong is left out');
{ const p = { n: 1000, rotations: [2.9, 1.5] }; assert.ok(N.turned({ rotations: [5.2, 1.5, 12] }, p)); assert.strictEqual(N.turned({ rotations: [3.5, 1.5, 12] }, p), null); }
console.log('the averages pass');
