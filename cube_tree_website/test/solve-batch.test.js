// The best solutions of many scrambles (js/solve-batch.js): the steps one after the other to the end, stopping, what is written, scrambles out of a text, names of the groups; and what counts as computed.
const assert = require('assert');
global.SolveHistory = require('../js/solve-history.js').SolveHistory; Object.assign(global, require('../js/facelet-cube.js'));
const { SolveBatch: B } = require('../js/solve-batch.js');
(async () => {
  // a guide that knows the way: three steps, the second one searched for a while
  const WAY = [["x2", "R", "U"], ["F'"], ["U2"]], cubes = [], start = applyAlgorithm(SOLVED_FACELETS, 'R'); let f = start, busy = 2, waited = 0;
  for (const w of WAY) { cubes.push(f); f = applyAlgorithm(f, w.join(' ')); } cubes.push(f);
  const guide = { stageOf: x => ({ state: cubes.indexOf(x) === 3 ? 'done' : '', k: cubes.indexOf(x) }), suggestions: (x, moves, stage) => { assert.ok(stage.k >= 0); assert.strictEqual(applyAlgorithm(SOLVED_FACELETS, moves), x); if (stage.k === 1 && busy-- > 0) return { rows: [{ toks: ['B'], label: 'not yet' }], busy: true }; return { rows: [{ toks: WAY[stage.k], label: `step ${stage.k}` }, { toks: ['D'], label: 'worse' }], busy: false }; } };
  const wait = async () => { waited++; }, r = await B.solve({ guide, start, moves: 'R', wait });
  assert.deepStrictEqual(r.map(s => s.toks), WAY); assert.strictEqual(waited, 2);
  assert.strictEqual(B.written(r), "x2 // inspection\nR U // step 0\nF' // step 1\nU2 // step 2");
  busy = 9; assert.strictEqual(await B.solve({ guide, start, moves: 'R', wait, alive: () => false }), null);
  assert.strictEqual(await B.solve({ guide: { ...guide, suggestions: () => ({ rows: [], busy: false }) }, start, moves: 'R', wait }), null, 'no way on');
  assert.strictEqual(await B.solve({ guide: { stageOf: () => ({ state: '' }), suggestions: () => ({ rows: [{ toks: ['U'], label: '' }], busy: false }) }, start, moves: 'R', wait }), null, 'never the end');
  assert.deepStrictEqual(B.scrambles("1. R U R' U' F2\n\nhello there my friend\n2) R U R’ U’ F2 \nL2 D B2 Rw' U // mine\nR U"), ["R U R' U' F2", "L2 D B2 Rw' U"]);
  const n = B.nameOf({ method: 'CFOP', hand: 'oh', colors: 'any color', extras: ['XCross', ''] }); assert.strictEqual(n, 'Best CFOP OH, any color, XCross');
  assert.ok(SolveHistory.computed({ group: n })); assert.ok(!SolveHistory.computed({ group: 'csTimer 3x3' })); assert.ok(!SolveHistory.computed({}));
  console.log('best solutions of a list pass');
})();
