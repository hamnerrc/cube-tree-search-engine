// The order to learn groups of algs in (js/alg-worth.js): which one fits a method and what is known, and what is left of it.
const assert = require('assert'), fs = require('fs'), path = require('path'), at = f => path.join(__dirname, '..', f), read = f => JSON.parse(fs.readFileSync(at(`data/algs/${f}`), 'utf8'));
const { AlgWorth: W } = require('../js/alg-worth.js'), { METHOD_LIST } = require('../js/methods.js'), D = read('worth/worth.json'), man = read('manifest.json'), size = id => man.sets.find(s => s.id === id).n;
const none = () => false, by = l => s => l.includes(s), method = id => METHOD_LIST.find(m => m.id === id);
assert.strictEqual(crypto(at('data/algs/worth/worth.json')), man.worth.worth);
function crypto(f) { return require('crypto').createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 8); }
// a method has an order or none, and that order is there for both hands
const plans = Object.fromEntries(METHOD_LIST.map(m => [m.id, W.planOf(m, none)]));
assert.deepStrictEqual([plans.CFOP, plans.ZB, plans['ZZ-ZBLL'], plans.Petrus, plans['2GR'], plans.Roux, plans['Mehta-TDR'], plans.LBL], ['cfop', 'cfop', 'zz', 'zz', 'placed', 'roux', '', '']); assert.strictEqual(W.planOf(method('LBL'), by(['eoll', 'ocll', 'cpll', 'epll'])), 'cfop'); assert.strictEqual(W.planOf(undefined), '');
for (const h of ['2h', 'oh']) for (const p of ['cfop', 'zz', 'placed', 'roux']) for (const k of [[], ['pll'], ['oll', 'pll'], ['oll', 'pll', 'coll'], ['pll', 'coll']]) {
  const o = W.order(D, h, p, by(k)); assert.ok(o && o.order.length % 4 === 0, `${h} ${p} ${k}`);
  const start = { cfop: k.includes('oll') && k.includes('pll') ? (k.includes('coll') ? 'coll' : 'full') : 'two', zz: k.includes('oll') && k.includes('pll') ? (k.includes('coll') ? 'coll' : 'full') : 'two', placed: k.includes('pll') ? 'full' : 'two', roux: 'two' }[p]; { const { pace, ...own } = o; assert.strictEqual(pace, 1); assert.deepStrictEqual(own, D.hands[h][`${p}-${start}`]); }
  const all = W.rows(D, o, none); let last = 0;
  for (const r of all) { assert.ok(r.cases.every(n => n >= 0 && n < size(r.set)) && new Set(r.cases).size === r.cases.length, r.name); assert.deepStrictEqual(r.left, r.cases); assert.ok(r.saves > 0); last += r.saves; }
  assert.ok(Math.abs(last - (o.start - o.end) / 1000) < 0.002, `${h} ${p}: the savings are the whole difference`);
}
// slower solvers have an order of their own, the nearest one; the sets of hundreds of cases save them less than in proportion, one alg for the corners of CMLL still pays
{ const know = by(['oll', 'pll']), at = f => W.order(D, '2h', 'cfop', know, f), saved = f => { const o = at(f); return (o.start - o.end) / 1000; };
  assert.deepStrictEqual([1, 1.2, 1.4, 2.5, 4, 9].map(f => at(f).pace), [1, 1, 1.6, 2.6, 4.4, 4.4]); for (const f of D.paces.slice(1)) assert.ok(saved(f) < 0.8 * f * saved(1), `${f}: ${saved(f)} of ${saved(1)}`);
  for (const h of ['2h', 'oh']) { const s = f => { const o = W.order(D, h, 'roux', none, f); return o.start - o.end; }; assert.ok(s(4.4) > 1.5 * s(1), h); } }
// what is known is left out: whole groups, and the known part of one
const o = W.order(D, '2h', 'cfop', by(['oll', 'pll'])), first = W.rows(D, o, none), [a] = first, half = new Set(a.cases.slice(0, a.cases.length / 2)), rest = W.rows(D, o, (s, n) => s === a.set && half.has(n)), gone = W.rows(D, o, (s, n) => s === a.set && a.cases.includes(n));
assert.strictEqual(rest[0].left.length, a.cases.length - half.size); assert.ok(Math.abs(rest[0].saves - a.saves * rest[0].left.length / a.cases.length) < 1e-12); assert.deepStrictEqual(gone.map(r => r.name), first.slice(1).map(r => r.name)); assert.strictEqual(W.rows(D, o, () => true).length, 0);
// after OLL and PLL last-slot and last-layer groups take turns: not all of the one before any of the other
{ const sets = first.map(r => r.set), z = sets.indexOf('zbls'), l = sets.indexOf('zbll'); assert.ok(sets.lastIndexOf('zbll') > z && sets.lastIndexOf('zbls') > l); }
console.log(`the order to learn: ${first.slice(0, 6).map(r => `${r.set} ${r.name}`).join(', ')} ...`);
