// A searched step is ranked with what its ending costs the average next step; nothing is left out for its ending.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'));
global.StepSearch = J('step-search.js').StepSearch;
const { MethodGuide, StepGoals } = J('method-guide.js'), data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/train/steps.json'), 'utf8'));
const hold = Object.fromEntries(StepGoals.ROTATIONS.map(r => [r, r.startsWith('x') || r.startsWith('z') ? 0.2 : 0]));
// R2 U2 finishes the cross at the bottom, and only that one; an x after it leaves it at the side
const scramble = "R U R' U' L' U2 L U B' U B U2 R2", list = [{ hold: '', moves: 'R2 U2 x', cost: 1, score: 0.30, seconds: 0.30 }, { hold: '', moves: 'R2 U2', cost: 2, score: 0.35, seconds: 0.35 }, { hold: '', moves: 'R2 U2 y', cost: 3, score: 0.45, seconds: 0.45 }];
const run = async (flow, hand) => {
  let asked = null;
  const g = new MethodGuide('CFOP', { data: { ...data, flow }, hand, holds: () => [''], search: async (a) => { asked = a; return { list }; } });
  const path0 = g.paths[0], f = applyAlgorithm(SOLVED_FACELETS, scramble), e = g.searchRows(path0[0], path0, -1, f, scramble);
  while (!e.done) await new Promise(r => setTimeout(r, 5));
  return { rows: e.rows, asked };
};
(async () => {
  const table = { '2h': { 'cross>pair1': { hold } }, oh: { 'cross>pair1': { hold } } };
  const plain = await run(undefined, '2h'), flow = await run(table, '2h');
  assert.deepStrictEqual(plain.rows.map(x => x.moves), ['R2 U2 x', 'R2 U2', 'R2 U2 y']);
  assert.deepStrictEqual(flow.rows.map(x => x.moves), ['R2 U2', 'R2 U2 y', 'R2 U2 x']);
  assert.strictEqual(flow.rows.length, list.length);
  assert.deepStrictEqual(flow.rows.map(x => x.seconds), [0.35, 0.45, 0.30]);
  assert.ok(flow.asked.topN > plain.asked.topN);
  // a faster one stays first when it is faster with its ending counted
  list[0].score = list[0].seconds = 0.10;
  assert.strictEqual((await run(table, '2h')).rows[0].moves, 'R2 U2 x');
  console.log('flow passes');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
