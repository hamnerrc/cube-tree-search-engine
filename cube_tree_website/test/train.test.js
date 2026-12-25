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
const mem = { v: {}, getItem: k => mem.v[k] || null, setItem: (k, v) => { mem.v[k] = v; } }, s = Train.store(mem, 'k');
s.addStep({ step: 'cross', hand: '2h', own: 1.5, best: 1.2 }); s.addStep({ step: 'cross', hand: '2h', own: null, best: 1 });
const t = Train.store(mem, 'k').data; assert.ok(Math.abs(Train.lately(t.steps, 'cross', '2h').lost - 0.3) < 1e-9); assert.strictEqual(Train.lately(t.steps, 'fb', '2h'), null);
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
// YruRU as its author solves it (devagio.github.io/YruRU, example solves): the centres are off after the line, once the slice after the block; every step is seen as done where it is written
// (F2L may end with the last layer on the right)
{ const goals = new MethodGuide('YruRU', { data: D, hand: '2h', atOnce: true }).paths[0];
  for (const l of [
    ["L F' L2 R2 B D2 F' R2 B' L2 F2 D2 U' F D B' D2 L' B L R' y'", "U' f' U' F", "r' R u r' R' u", "R U' r U R2 U' r R U' r2", "U R' U R2 U' R U R U' R'"],
    ["L2 U2 L2 U2 R2 B' L2 U2 R2 U2 B F R' B' D F2 U2 R2 B F R' y' x", "f U2 S'", "u' R r' u' R U' R u2 U' r", "r2 U' R' U' r' U r' U' r2"],
    ["z2 U' F B2 D' R F' L' F B U' L2 U F2 R2 D' R2 F2 L2 B2 R2 U2 z2 z2 x'", "S2 U' F' U' F", "u U' r2 R u r", "U' r U R' U r R2 U' r2", "R' U' R' U R' U R2 U R U2 R"],
    ["z2 L' B U2 D' R' U2 F U' B2 D' B2 L2 U L2 U R2 U F2 B' D L z2 z' y'", "r u' f U f", "u2 r' R' U' r' u2", "r' U2 r' U r' U' r U r2", "R U R2 U R' U R' U' R2 U R2 U'"]]) {
    let f = applyAlgorithm(SOLVED_FACELETS, l[0]);
    l.slice(1).forEach((a, k) => { assert.ok(!goals[k].goals.some(g => StepGoals.met(g, f, true).length), `${goals[k].step} before ${a}`); f = applyAlgorithm(f, a); const v = goals[k].goals.flatMap(g => StepGoals.met(g, f)); assert.ok(v.length && (k > 2 || v.some(x => !StepGoals.held(x))), `${goals[k].step} after ${a}`); });
  }
  const sat = new Set();
  for (let i = 0; i < 60; i++) { const q = Train.position(goals[0].goals, goals[1].goals, ['', 'x2 y', 'z'][i % 3], Train.seeded(`line${i}`)), f = applyAlgorithm(SOLVED_FACELETS, `${q.scramble} ${q.hold}`), v = goals[0].goals.flatMap(g => StepGoals.met(g, f)); assert.ok(v.some(x => !StepGoals.held(x)), 'the line is where the solver holds it'); sat.add(f[40] === f[43]); }
  assert.strictEqual(sat.size, 2, 'the left centre is home at times and at times not'); }
// after a Roux block the middle slice may be turned, but the blocks are where the solver holds them, with the bottom colour asked for; and what the ending costs does not depend on the slice
{ const g = new MethodGuide('Roux', { data: D, hand: '2h', atOnce: true }), p = g.paths[0], slices = new Set();
  for (const k of [1, 2, 3, 4]) for (let i = 0; i < 24; i++) {
    const hold = ['', 'x2 y', "y'"][i % 3], q = Train.position(p[k - 1].goals, p[k].goals, hold, Train.seeded(`slice${k}${i}`)), f = applyAlgorithm(SOLVED_FACELETS, `${q.scramble} ${q.hold}`.trim()), v = p[k - 1].goals.flatMap(x => StepGoals.met(x, f));
    slices.add((v[0][1].match(/^x\S*/) || [''])[0]); assert.ok(v.map(StepGoals.held).includes(''), `${p[k - 1].step}: held as ${v.map(StepGoals.held)}`); assert.strictEqual(f[30], applyAlgorithm(SOLVED_FACELETS, hold)[30], 'the block has the colour at the bottom');
    const cost = m => g.flowCost(p[k - 1], p[k], m ? applyAlgorithm(f, m) : f); if (k < 4) for (const m of ['M', 'M2', "M'"]) assert.strictEqual(cost(m), cost(''), `${p[k - 1].step} with ${m}`);
  }
  assert.strictEqual(slices.size, 4); }
assert.deepStrictEqual(Train.distinct([{ hold: '', moves: 'R U' }, { hold: '', moves: "R U R'" }, { hold: 'y', moves: 'R' }, { hold: '', moves: 'F U' }]).map(x => x.moves), ['R U', 'R', 'F U']);
// a scramble of a white cross for the other colors: the same turns solve it, held so that that color is at the bottom
{
  Object.assign(global, require(J('ahead.js')));
  const undo = a => a.split(' ').reverse().map(t => (t.endsWith('2') ? t : t.endsWith("'") ? t[0] : `${t}'`)).join(' '), M = "R U F' D2 L", white = relabelAlgForRotation(undo(M), 'x2');
  for (const [c, k] of [['white', 'W'], ['yellow', 'Y'], ['green', 'G'], ['blue', 'B'], ['red', 'R'], ['orange', 'O']]) {
    const f = applyAlgorithm(SOLVED_FACELETS, Train.scrambleFor(white, c)), done = cross.filter((h) => { const g = applyAlgorithm(f, `${h} ${M}`); return [0, 1, 2, 3, 4, 5].every(i => [...g.slice(9 * i, 9 * i + 9)].every(x => x === g[9 * i + 4])); });
    assert.strictEqual(done.length, 1, c); assert.strictEqual(Train.bottomOf(done[0]), k);
  }
  const f = applyAlgorithm(SOLVED_FACELETS, "R U R'"), g = applyAlgorithm(SOLVED_FACELETS, "R U R' x");
  assert.deepStrictEqual(Train.pairsIn(f, applyAlgorithm(f, "R U' R'")).map(p => p.join('')), ['GR']); assert.strictEqual(Train.pairsIn(applyAlgorithm(g, "U"), g).length, 3);
}
console.log('train passes');
