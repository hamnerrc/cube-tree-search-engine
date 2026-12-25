// What the numbers of a solve are read from (js/solve-stats.js): solves made backwards from a solved cube, so every part is known.
const assert = require('assert'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(js('facelet-cube.js')));
const { SolveStats: S } = require(js('solve-stats.js')), inverse = a => a.split(' ').filter(Boolean).reverse().map(t => (t.endsWith("'") ? t.slice(0, -1) : t.endsWith('2') ? t : `${t}'`)).join(' ');
const solve = (lines, more = {}) => S.of({ scramble: inverse(lines.join(' ')), lines: lines.map(l => l.split(' ').filter(Boolean)), ...more });
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, not ${b}`);
// a cross of three moves, four pairs (two of them behind), the last layer
const oll = "R U R' U R U2 R'", pll = "R U R' U' R' F R2 U' R' U' R U R' F'";
let r = solve(['x2', "F D' R2", "U R U' R'", "L' U' L", "U2 L U L'", "y R U2 R' U'", oll, pll]);
assert.strictEqual(r.way, 'cross'); near(r.first, 3, 'cross'); near(r.with, 0, 'pairs with it'); near(r.pair, (4 + 3 + 4 + 4) / 4, 'moves a pair'); near(r.last, 7 + 14, 'last layer'); near(r.rotations, 1, 'rotations'); near(r.moves, 3 + 15 + 21, 'moves');
near(r.back, 1 / 4, 'pairs behind (the last one is in front after its rotation)');
// two pairs that come with the cross (the one behind on the right is never taken out), the cross open between two lines
r = solve(["F D' R2 U R U' R'", "L' U' L U", "y2 R U R' U' R U", "R'", oll]);
near(r.with, 2, 'xxcross'); near(r.first, 7, 'its moves'); near(r.pair, (4 + 6 + 1) / 2, 'the pair written in two lines');
// two blocks, corners, edges
const blocks = ["D R F' B2", "U R U' R' M' U R", "R U R' U' R' F R F'", "M' U2 M U2 M2 U"];
r = solve(blocks, { way: 'blocks' });
assert.strictEqual(r && r.way, 'blocks'); near(r.block1 + r.block2 + r.corners + r.edges, r.moves, 'the parts add up'); near(r.edges, 6, 'last edges'); near(r.slices, 4, 'slices');
// not solved at the end
assert.strictEqual(S.of({ scramble: 'R U F', lines: [["F'", "U'"]] }), null);
// the averages
const m = S.mean([{ moves: 40, back: 0.5 }, { moves: 60 }]); assert.deepStrictEqual(m, { n: 2, moves: [50, 10, 2], back: [0.5, 0, 1] });
// the file of the fast solvers has the same keys and only numbers
const P = require('../data/train/pros.json');
for (const [method, hands] of Object.entries(P)) for (const rows of Object.values(hands)) { assert.strictEqual(rows[0].under, null); for (const g of rows) { assert.ok(g.n >= 20); for (const [k, v] of Object.entries(g)) if (k !== 'n' && k !== 'under') assert.ok(v.length === 2 && v.every(Number.isFinite), `${method} ${k}`); } }
console.log('solve-stats passes');
