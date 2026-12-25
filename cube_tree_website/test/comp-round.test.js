// The rules of a round (js/comp-round.js), against the averages and places of every final in data/finals.json; each scramble is one.
//   node test/comp-round.test.js
const assert = require('assert'), path = require('path'), { CompRound: C } = require('../js/comp-round.js'), { finals, notice } = require('../data/finals.json');
assert.deepStrictEqual([14999, 15000, 15001, 17000, 17001].map(C.late), [0, 0, 2, 2, 'DNF']); assert.deepStrictEqual([C.timed(9999.9, 0), C.timed(10009, 2), C.timed(5000, 'DNF')], [999, 1200, null]);
assert.strictEqual(C.average([1000, 1100, 1200, 1300, null]), 1200); assert.strictEqual(C.average([1000, null, 1200, 1300, null]), null); assert.strictEqual(C.average([1000, 1100]), undefined); assert.deepStrictEqual(C.bounds([1000, 1100, 1200, 1300]), [1100, 1200]);
assert.deepStrictEqual([C.show(999), C.show(6005), C.show(null), C.show(undefined)], ['9.99', '1:00.05', 'DNF', '']);
let n = 0; for (const f of finals) {
  assert.ok(C.received({ s: f.scrambles }), f.id); const l = f.people.map(p => ({ name: p[0], was: p[2], given: p[3], times: p.slice(4).map(t => (t > 0 ? t : null)) }));
  for (const x of l) { x.average = C.average(x.times); x.best = C.best(x.times); if (x.times.length === 5 && x.given > 0) { assert.strictEqual(x.average, x.given, `${f.id} ${x.name}`); n++; } }
  for (const x of C.places(l.filter(y => y.given > 0))) assert.strictEqual(x.place, x.was, `${f.id} ${x.name} ${x.was}`);
}
assert.match(notice, /World Cube Association/); assert.strictEqual(C.received({ s: ['R U', 'x', 'R', 'R', 'R'] }), null); assert.strictEqual(C.received({ s: Array(5).fill('R U'), t: [1, 2, 3, 4, '5'] }).times, null);
console.log(`${finals.length} finals: ${n} averages and all places as at the competition`);
