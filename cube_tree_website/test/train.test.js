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
// steps after the first: the step before is done, the step itself is not, the solver's colour is at the bottom; the same for a day
const { StepGoals, MethodGuide } = require(J('method-guide.js')), D = require('../data/train/steps.json'); global.StepGoals = StepGoals;
let made = 0, slowest = 0; const tried = new Set();
for (const f of D.flows) {
  const g = new MethodGuide(f.id, { data: D });
  for (const p of g.paths) p.forEach((node, k) => {
    if (!k || node.set || tried.has(`${p[k - 1].step}>${node.step}`)) return;
    tried.add(`${p[k - 1].step}>${node.step}`);
    for (let i = 0; i < 4; i++) {
      const rand = Train.seeded(`${node.step}${i}`), hold = ['x2 y', 'z', ''][i % 3], t0 = Date.now(), q = Train.position(p[k - 1].goals, node.goals, hold, rand); slowest = Math.max(slowest, Date.now() - t0);
      const c = applyAlgorithm(SOLVED_FACELETS, `${q.scramble} ${q.hold}`);
      assert.ok(q.scramble.split(' ').every(m => /^[URFDLB][2']?$/.test(m)), q.scramble); assert.ok(p[k - 1].goals.some(x => StepGoals.met(x, c, true).length) && !node.goals.some(x => StepGoals.met(x, c, true).length), node.step);
      if (/pair|corner|edge\d/.test(node.step)) assert.strictEqual(c[31], Train.bottomOf(hold), node.step);
      made++;
    }
  });
}
assert.ok(tried.size > 25, tried.size); console.log(`${made} positions before ${tried.size} later steps, the slowest in ${slowest} ms`);
{ const g = new MethodGuide('CFOP', { data: D }), at = d => Train.position(g.paths[0][1].goals, g.paths[0][2].goals, 'x2', Train.seeded(d)); assert.deepStrictEqual(at('a'), at('a')); assert.notDeepStrictEqual(at('a'), at('b')); }
assert.deepStrictEqual(Train.distinct([{ hold: '', moves: 'R U' }, { hold: '', moves: "R U R'" }, { hold: 'y', moves: 'R' }, { hold: '', moves: 'F U' }]).map(x => x.moves), ['R U', 'R', 'F U']);
console.log('train passes');
