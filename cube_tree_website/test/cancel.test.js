/** Moves that cancel between two steps: the cube is the same without them, and nothing within a step is touched. Usage: node test/cancel.test.js */
'use strict';
const assert = require('assert'), { Cancel } = require('../js/cancel.js'), { applyAlgorithm, SOLVED_FACELETS } = require('../js/facelet-cube.js');
const sp = s => s.split(' ').filter(Boolean), cube = l => applyAlgorithm(SOLVED_FACELETS, l.flat().join(' ')), j = (...l) => Cancel.join(l.map(sp)), is = (r, ...want) => assert.deepStrictEqual(r.steps.map(x => x.join(' ')), want);
const count = l => l.flat().filter(t => !/^[xyz]/.test(t)).length;
// the 4th pair into an OLL, and a cross into a pair
is(j("y R U2 R2 U' R2 U' R'", "R U R' U' F' U2 F U R U R'"), "y R U2 R2 U' R", "U' F' U2 F U R U R'");
is(j("F R' D R D2 R'", "R U' R'"), "F R' D R D2", "U' R'");
assert.strictEqual(j("R U R'", "R U' R'").saved, 6); is(j("R U R'", "R U' R'"), '', '');
// parallel layers, turns of the cube in between, wide moves and slices
is(j('R L', "R'"), 'L', ''); is(j("U R'", "y F U'"), '', 'y'); is(j("U R'", "y F U"), 'U2', 'y'); is(j("R'", 'x R2'), 'R', 'x'); is(j('r U', "U' r'"), '', ''); is(j('R y', "y' R"), 'R2', '');
// never within a step
is(j("R R'", 'U'), "R R'", 'U'); is(j("U R' R", 'R'), "U R' R2", '');
// any two or three steps lead to the same cube, never with more moves, and nothing is left that could cancel
let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n, M = [...'URFDLBurfdlbMESxyz'], few = [...'RUFy'];
let some = 0;
for (let i = 0; i < 6000; i++) {
  const from = i % 2 ? M : few, steps = Array.from({ length: 2 + rnd(2) }, () => { const l = []; for (let k = 1 + rnd(4); k; k--) { let x; do x = from[rnd(from.length)]; while (l.length && l[l.length - 1][0] === x); l.push(x + ['', '2', "'"][rnd(3)]); } return l; });
  const r = Cancel.join(steps);
  assert.strictEqual(cube(r.steps), cube(steps), `${steps.map(s => s.join(' ')).join(' | ')} -> ${r.steps.map(s => s.join(' ')).join(' | ')}`);
  assert.strictEqual(count(steps) - count(r.steps), r.saved);
  if (r.saved) some++;
  // what is skipped does nothing
  const all = steps.flat(); for (const [a, b] of r.skip) assert.strictEqual(cube(all.slice(0, a)), cube(all.slice(0, b)));
  const b = Cancel.behind(steps.slice(0, -1), steps[steps.length - 1]), was = Cancel.join(steps.slice(0, -1));
  if (b) { assert.strictEqual(cube([...b.now, b.toks]), cube(steps)); assert.strictEqual(count(b.was) + count([steps[steps.length - 1]]) - count([...b.now, b.toks]), b.saved); } else assert.strictEqual(r.saved, was.saved);
}
assert(some > 1000);
assert.strictEqual(Cancel.text("x2 // inspection\nR U R' // pair\nR U2 R' // oll"), "x2 R U' R'"); assert.strictEqual(Cancel.text("R U R' // pair\nR U2 R'", false), "R U R' R U2 R'");
// written out again with what falls away marked
{ const T = "x2 y // inspection\nF R' D R D2 R' // xcross\nR U' (R' U') R // pairs\ny R U2 R2 // 4th\nR U R'... // x", p = Cancel.pieces(T); assert.strictEqual(p.map(x => x.text).join(''), T); assert.deepStrictEqual(p.filter(x => x.gone || x.now).map(x => [x.text, x.now || '']), [["R'", ''], ['R', ''], ['R2', "R'"], ['R', '']]); assert.ok(!Cancel.pieces(T, false).some(x => x.gone || x.now)); }
console.log(`cancel: ok (${some} of 6000 random solves had something to cancel)`);
