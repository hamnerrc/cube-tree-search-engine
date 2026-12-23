// Train: holds by cross colour, typed solutions, difficulty, the day's problem, which case comes next, the history.
const assert = require('assert'), path = require('path'), J = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(J('facelet-cube.js')), require(J('alg-tools.js')), require(J('random-state-scramble.js')));
const { Train } = require(J('train.js')), steps = require('../data/train/steps.json').steps;
assert.strictEqual(Train.bottomOf(''), 'Y'); assert.strictEqual(Train.bottomOf('x2'), 'W');
const cross = steps.find(s => s.id === 'cross').holds;
for (const [c, k] of [['white', 'W'], ['green', 'G'], ['red', 'R']]) { const h = Train.holdsFor(cross, [c]); assert.strictEqual(h.length, 4); assert.ok(h.every(x => Train.bottomOf(x) === k)); }
assert.strictEqual(Train.holdsFor(cross, ['white', 'yellow']).length, 8); assert.strictEqual(Train.holdsFor(cross, []).length, 24);
assert.strictEqual(Train.holdsFor(['', 'y'], ['green']).length, 2);   // (a step that has no such hold: all)
assert.deepStrictEqual(Train.parse("x2 y R' (U F) // cross"), { hold: 'x2 y', moves: "R' U F" }); assert.strictEqual(Train.parse('R Q').bad, 'Q');
const l = [{ seconds: 3 }, { seconds: 1 }, { seconds: 2 }]; assert.deepStrictEqual(['easy', 'medium', 'hard'].map(d => Train.pick(d, l).seconds), [1, 2, 3]);
const a = Train.daily('cross', '2026-12-22'); assert.strictEqual(a, Train.daily('cross', '2026-12-22')); assert.notStrictEqual(a, Train.daily('cross', '2026-12-23')); assert.notStrictEqual(a, Train.daily('fb', '2026-12-22'));
assert.ok(a.split(' ').length >= 15 && a.split(' ').every(isMoveToken));
// cases: all come, a missed one more often, none twice in a row
const ids = ['a', 'b', 'c', 'd', 'e', 'f'], stats = { a: { seen: 2, missed: 2, last: 0 } }, n = {}, recent = []; const rand = Train.seeded('x');
for (let i = 0; i < 3000; i++) { const id = Train.nextCase(ids, stats, recent, rand); assert.notStrictEqual(id, recent[recent.length - 1]); recent.push(id); n[id] = (n[id] || 0) + 1; }
assert.strictEqual(Object.keys(n).length, 6); assert.ok(n.a > 1.2 * n.b, JSON.stringify(n)); assert.strictEqual(Train.nextCase(['a'], {}, ['a']), 'a');
const mem = { v: {}, getItem: k => mem.v[k] || null, setItem: (k, v) => { mem.v[k] = v; } }, s = Train.store(mem, 'k');
s.addStep({ step: 'cross', hand: '2h', own: 1.5, best: 1.2 }); s.addStep({ step: 'cross', hand: '2h', own: null, best: 1 }); s.addCase('oll/1', false); s.addCase('oll/1', true);
const t = Train.store(mem, 'k').data; assert.deepStrictEqual(t.cases['oll/1'], { seen: 2, missed: 1, last: 1 }); assert.ok(Math.abs(Train.lately(t.steps, 'cross', '2h').lost - 0.3) < 1e-9); assert.strictEqual(Train.lately(t.steps, 'fb', '2h'), null);
console.log('train passes');
