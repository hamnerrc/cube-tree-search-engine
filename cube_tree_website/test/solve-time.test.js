// The time of a whole solve: every step costs something, the last six edges as steps of their own, the last turn with the alg before it, one-handed by its own model.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'), J('time-model.js'));
const { SolveTime } = J('solve-time.js'), sets = [{ name: 'OLL', n: 57 }, { name: 'PLL', n: 21 }, { name: 'CMLL', n: 42 }, { name: 'ZBLL', n: 493 }], of = (l, hand) => SolveTime.of(l.map(([moves, label]) => ({ moves, label })), sets, hand);
const F2L = [["R F' r2 D R U' D", 'cross'], ["R U' R'", '1st pair'], ["L' U' L2 U L'", '2nd pair'], ["U L' U' L R' U' R", '3rd pair'], ["L' U2 L U' L F' L' F", '4th pair']];
const cfop = [...F2L, ["R U R' U R U2 R'", 'oll 27'], ["R U R' U' R' F R2 U' R' U' R U R' F'", 'pll t']], roux = [["U' R' F M2 U'", 'first block'], ["R' r D2 r2 D' R r D R", 'second block'], ["R U R' U R U2 R'", 'cmll sune']];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
assert.strictEqual(SolveTime.setOf('oll 27', sets).name, 'OLL'); assert.strictEqual(SolveTime.setOf('1st pair', sets), null);
// each step more takes longer, also the shortest of the last six edges
for (const hand of ['2h', 'oh']) for (const solve of [cfop, [...roux, ["U M' U M'", 'eo'], ["U2", 'ul + ur'], ["M' U2 M U2", 'last edges']]]) {
  let last = 0; for (let n = 1; n <= solve.length; n++) { const t = of(solve.slice(0, n), hand).seconds; assert.ok(t > last, `${hand} ${solve[n - 1]}: ${t} after ${last}`); last = t; }
}
// the parts add up: a factor on the turning, and what the step costs besides
const W = TimeModel.whole('2h'), t = (m, alg) => TimeModel.seconds(m, '2h', alg);
near(of(cfop).seconds, t(F2L[0][0]) * W.factor.first + W.first + F2L.slice(1).reduce((a, [m]) => a + t(m) * W.factor.found + W.found, 0) + t(cfop[5][0], true) * W.factor.alg + W.sets.OLL + t(cfop[6][0], true) * W.factor.alg + W.afterOll);
near(of(cfop).turning, F2L.reduce((a, [m]) => a + t(m), 0) + t(cfop[5][0], true) + t(cfop[6][0], true));
near(of([...roux]).seconds - of(roux.slice(0, 2)).seconds, t(roux[2][0], true) * W.factor.alg + W.line[0] + W.line[1] * Math.log2(43));
// the last six edges: two looks, as pros do them; an EO before the last layer's algs is a step like others
const edges = [["U M' U M'", 'eo'], ["U' M2 U", 'ul + ur'], ["M' U2 M U2", 'last edges']];
near(of([...roux, ...edges]).seconds - of(roux).seconds, edges.reduce((a, [m]) => a + t(m), 0) * W.factor.edges + 2 * W.edges);
near(of([...roux.slice(0, 2), edges[0]]).seconds - of(roux.slice(0, 2)).seconds, t(edges[0][0]) * W.factor.found + W.found);
// the last turn belongs to the alg before it; an empty step costs nothing
near(of([...cfop, ["U'", 'auf']]).seconds, of([...cfop.slice(0, 6), [`${cfop[6][0]} U'`, 'pll t']]).seconds); near(of([...cfop, ['', 'auf']]).seconds, of(cfop).seconds);
// one-handed: the model's own pauses
const M = TimeModel.model('oh'); assert.strictEqual(TimeModel.whole('oh'), null);
near(of([F2L[0], cfop[5]], 'oh').seconds, TimeModel.seconds(F2L[0][0], 'oh') + M.PAUSE.first + TimeModel.seconds(cfop[5][0], 'oh', true) + M.PAUSE.alg + M.recognition(57));
assert.strictEqual(of([]), null);
console.log('solve-time passes');
