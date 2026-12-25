// From two hands to one (js/alg-hands.js, the lists for each hand in js/profile.js):  node test/alg-hands.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), J = f => path.join(__dirname, '../js', f), { AlgHands } = require(J('alg-hands.js'));
const a = (alg, cost, cs = cost) => ({ alg, cost, cs }), price = (set, alg) => ({ X: { cs: 300, cost: 300 } }[alg] || null);
const c = (id, n, main, two, one) => ({ set: 's', k: 0, i: 0, id, n, main, two, one });
{
  const l = AlgHands.rows([
    c('same', 10, ['A'], [a('A', 100)], [a('A', 120), a('B', 130)]),                                              // the best with both already
    c('gone', 10, ['X'], [a('X', 90), a('B', 100)], [a('B', 150), a('C', 160)]),                                  // not in the list for one hand: timed
    c('rare', 400, ['A'], [a('A', 90)], [a('B', 100), a('A', 300)]),                                              // loses more, but comes up less often
    c('best', 10, [], [a('A', 90), a('B', 95), a('C', 140)], [a('D', 100), a('B', 110), a('A', 160)]),            // no alg of their own: the best one with two hands; B is good with both
    c('near', 10, ['A'], [a('A', 90)], [a('B', 100), a('A', 102)]),                                               // hardly anything to gain
    c('unknown', 10, ['Q'], [a('A', 90)], [a('B', 100)]),                                                         // cannot be timed
  ], price);
  assert.deepStrictEqual(l.map(r => [r.id, r.now.alg, r.best.alg, r.both && r.both.alg, r.loses]), [['gone', 'X', 'B', null, 150], ['best', 'A', 'D', 'B', 60], ['rare', 'A', 'B', null, 200]]);
}
{ // the profile: a star given with one hand counts for one hand
  const kept = new Map(), storage = { getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) }; let hand = '2h';
  const store = new Function('localStorage', 'Hand', 'window', 'module', `${fs.readFileSync(J('profile.js'), 'utf8')}; return cubeProfiles;`)(storage, { get: () => hand }, { addEventListener() {} }, undefined);
  const p = store.create({ name: 't' }), main = h => store.algs(p.id, h).main['s/1'];
  store.setMainAlg(p.id, 's/1', 'A'); assert.deepStrictEqual([main('2h'), main('oh')], [['A'], ['A']], 'for both until one hand has its own');
  hand = 'oh'; store.setMainAlg(p.id, 's/1', 'A', false); store.setMainAlg(p.id, 's/1', 'B'); assert.deepStrictEqual([main('2h'), main('oh'), store.algs(p.id).main['s/1']], [['A'], ['B'], ['B']]);
  hand = '2h'; store.setMainAlg(p.id, 's/1', 'C'); assert.deepStrictEqual([main('2h'), main('oh')], [['A', 'C'], ['B']]); store.setMainAlg(p.id, 's/1', 'C', false);
  hand = 'oh'; store.setMainAlg(p.id, 's/1', 'B', false); assert.strictEqual(main('oh'), undefined, 'none with one hand'); assert.deepStrictEqual(main('2h'), ['A']); store.setMainAlg(p.id, 's/1', 'A'); assert.deepStrictEqual(store.algs(p.id).oneHand, {}, 'the same as with two: nothing of its own');
  const was = store.algs(p.id); store.setMainAlg(p.id, 's/1', 'B'); store.putAlgs(p.id, ['s/1'], was); assert.deepStrictEqual([main('2h'), main('oh')], [['A'], ['A']], 'taken back');
}
console.log('from two hands to one passes');
