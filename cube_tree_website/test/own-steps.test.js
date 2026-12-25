// Steps out of own solves (js/own-steps.js): kept once, due after some days, later and later while they go well, from the start again when not, learned at the end; two copies as one.
const assert = require('assert'); const { OwnSteps: O } = require('../js/own-steps.js');
const log = () => { const p = {}; return { pref: (k, v) => (v === undefined ? p[k] : (p[k] = v)) }; }, D = O.DAY, x = (scramble, lost, hand = '2h') => ({ scramble, hold: 'y', hand, method: 'CFOP', label: '1st pair', moves: "R U R'", lost });
const L = log(); assert.ok(O.add(L, x('R', 0.5), { now: 0 })); assert.ok(!O.add(L, x('R', 0.5), { now: 5 }), 'once'); O.add(L, x('U', 0.9), { now: 0 }); O.add(L, x('F', 0.7, 'oh left'), { now: 0 });
assert.deepStrictEqual(O.due(L, '2h', D), []); assert.deepStrictEqual(O.due(L, '2h', 2 * D).map(e => e.scramble), ['U', 'R']); assert.deepStrictEqual(O.due(L, 'oh', 2 * D).map(e => e.scramble), ['F']);
// practiced by hand: at once, also when it was there
O.add(L, x('R', 0), { now: 9, soon: true }); assert.deepStrictEqual(O.due(L, '2h', 9).map(e => [e.scramble, e.lost]), [['R', 0.5]]);
// well four times over: 2, 6, 16, 40 days, then out; not well: from the start; not said: the same once more
let t = 2 * D; const u = () => O.of(L, '2h').find(e => e.scramble === 'U'), gaps = [];
O.answered(L, u(), null, t); assert.strictEqual(u().stage, 0); assert.strictEqual(u().due, t + 2 * D);
O.answered(L, u(), 0.02, t); O.answered(L, u(), 0.5, t); assert.strictEqual(u().stage, 0);
while (u()) { t = u().due; O.answered(L, u(), 0, t); if (u()) gaps.push((u().due - t) / D); } assert.deepStrictEqual(gaps, [6, 16, 40]);
// an answer that is changed counts once: always from the entry as it was asked
const was = O.of(L, '2h')[0]; O.answered(L, was, 0, 0); O.answered(L, was, 0, 0); assert.strictEqual(O.of(L, '2h')[0].stage, 1); O.answered(L, was, 1, 0); assert.strictEqual(O.of(L, '2h')[0].stage, 0);
const a = [{ ...x('R', 0.5), stage: 0, due: 5 }], b = [{ ...x('R', 0.5), stage: 2, due: 50 }, { ...x('D', 0.9), stage: 0, due: 1 }]; assert.deepStrictEqual(O.merge(a, b).map(e => [e.scramble, e.stage]), [['D', 0], ['R', 2]]); assert.deepStrictEqual(O.merge(undefined, a), a);
for (let i = 0; i < 150; i++) O.add(L, x(`R${i}`, i / 100 + 1)); assert.strictEqual(L.pref('own').length, 100); assert.strictEqual(L.pref('own')[0].lost, 2.49);
console.log('own steps pass');
