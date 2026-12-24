// The times of the steps of a filmed solve: which mark is next, what is refused, marks after the solution was changed, looking and turning, the comments.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f)), { VideoTimes: V } = J('video-times.js');
const written = (...l) => l.map((moves, i) => ({ upto: l.slice(0, i + 1).join(' '), turns: moves.split(' ').length })), steps = written("R F' D", "U R U' R'", "L' U L", "F R U R' U' F'");
const mark = (p, i, kind, t) => { const r = V.set(p, i, kind, t); assert.ok(r.p, `${i} ${kind} ${t} refused`); return r.p; }, refused = (p, i, kind, t) => { const r = V.set(p, i, kind, t); return r.refused ? [r.refused, ...r.by] : null; };

// in order: the start, then the end of each step
let p = V.place(V.EMPTY, steps); assert.strictEqual(V.due(p), -1);
p = mark(p, -1, 'end', 10); assert.strictEqual(V.due(p), 0);
for (const [i, t] of [11.02, 12.5, 14, 16.004].entries()) { p = mark(p, i, 'end', t); assert.strictEqual(V.due(p), i + 1); }
assert.strictEqual(V.due(V.place(V.EMPTY, [])), -1);
// not before the one in front of it, not after the next, not on the same frame; a first turn may come at once
assert.deepStrictEqual(refused(p, 1, 'end', 11.02), ['early', 0, 'end', 11.02]); assert.deepStrictEqual(refused(p, 1, 'end', 14), ['late', 2, 'end', 14]); assert.deepStrictEqual(refused(p, -1, 'end', 11.5), ['late', 0, 'end', 11.02]);
assert.deepStrictEqual(refused(p, 0, 'end', 9), ['early', -1, 'end', 10]); assert.deepStrictEqual(refused(p, 2, 'first', 14), ['late', 2, 'end', 14]); assert.deepStrictEqual(refused(p, 2, 'first', 12), ['early', 1, 'end', 12.5]); assert.strictEqual(refused(p, 2, 'first', 12.5), null);
const f = mark(p, 2, 'first', 13); assert.deepStrictEqual(refused(f, 2, 'end', 13), ['early', 2, 'first', 13]); assert.deepStrictEqual(refused(f, 1, 'end', 13.2), ['late', 2, 'first', 13]); assert.strictEqual(refused(f, 1, 'end', 13), null);
assert.strictEqual(p.steps[2].first, null, 'what was there is not changed');

// hundredths that add up; without a model nothing is guessed
const sum = (l, k) => l.reduce((n, r) => n + r[k], 0); let n = V.numbers(p, steps, null);
assert.deepStrictEqual(n.rows.map(r => r.time), [102, 148, 150, 200]); assert.strictEqual(n.total.time, 600); assert.strictEqual(n.total.looked, null); assert.strictEqual(n.rows[0].looked, null); assert.strictEqual(n.total.tps.toFixed(2), '2.67');
const odd = V.numbers({ start: 0, steps: [1.0049, 2.0098, 3.0147, 4.0196].map(end => ({ first: null, end })) }, steps, null); assert.strictEqual(sum(odd.rows, 'time'), odd.total.time);
// at the pace of the solve: the model's whole is the time that was measured; what is left is looking, never less than none
const model = { seconds: 3, turns: [0.5, 0.25, 1, 0.5] }; n = V.numbers(p, steps, model);
assert.deepStrictEqual(n.rows.map(r => [r.turned, r.looked, r.about]), [[100, 2, true], [50, 98, true], [150, 0, true], [100, 100, true]]); assert.deepStrictEqual([n.total.looked, n.total.turned, n.total.about], [200, 400, true]);
// measured where the first turn is marked
n = V.numbers(f, steps, model); assert.deepStrictEqual([n.rows[2].looked, n.rows[2].turned, n.rows[2].about], [50, 100, false]);
let every = f; for (const [i, t] of [[0, 10.1], [1, 11.02], [3, 15]]) every = mark(every, i, 'first', t); assert.strictEqual(V.numbers(every, steps, null).total.about, false); assert.strictEqual(V.numbers(every, steps, null).total.looked, 160);
// on the way: only what is known
const half = { start: 10, steps: [{ first: null, end: 11 }, { first: 11.5, end: null }, { first: null, end: null }, { first: null, end: null }] }; n = V.numbers(half, steps, model);
assert.deepStrictEqual(n.rows.map(r => r && [r.time, r.looked]), [[100, null], [null, 50], null, null]); assert.strictEqual(n.total, null); assert.strictEqual(V.numbers(V.place(V.EMPTY, []), [], null).total, null);

// the solution changes: marks go with their moves
const rec = V.keep(f, steps, []), ends = (r, l) => V.place(r, l).steps.map(s => s.end); assert.deepStrictEqual(ends(rec, steps), [11.02, 12.5, 14, 16.004]); assert.strictEqual(V.place(rec, steps).steps[2].first, 13);
assert.deepStrictEqual(ends(rec, written("R F' D2", "U R U' R'", "L' U L", "F R U R' U' F'")), [11.02, 12.5, 14, 16.004], 'a move corrected');
assert.deepStrictEqual(ends(rec, written("R F' D", "U R", "U' R'", "L' U L", "F R U R' U' F'")), [11.02, null, 12.5, 14, 16.004], 'one step made two'); assert.deepStrictEqual(ends(rec, written("R F' D U R U' R'", "L' U L", "F R U R' U' F'")), [12.5, 14, 16.004], 'two made one');
// while a move is being corrected the steps behind it cannot be read: their marks are kept, also when another mark is set meanwhile
const short = steps.slice(0, 1), again = V.keep(mark(V.place(rec, short), 0, 'end', 11), short, rec.marks); assert.deepStrictEqual(ends(rec, short), [11.02]); assert.deepStrictEqual(ends(again, steps), [11, 12.5, 14, 16.004]);

// the comments
const text = "x2 // inspection\nR F' D // cross\nU R\nU' R' // 1st pair (2nd try) (0.90) good\nL' U L\nF R U R' U' F' //\n", lines = [[1, 'cross', 102], [3, '1st pair', 148], [4, '2nd pair', 1150], [5, 'oll 45', 6005]].map(([line, label, time]) => ({ line, label, time }));
const once = V.comment(text, lines); assert.strictEqual(once, "x2 // inspection\nR F' D // cross (1.02)\nU R\nU' R' // 1st pair (2nd try) (1.48) good\nL' U L // 2nd pair (11.50)\nF R U R' U' F' // oll 45 (60.05)\n");
assert.strictEqual(V.comment(once, lines), once); assert.ok(V.comment(once, lines.map(l => ({ ...l, time: 99 }))).split('(0.99)').length === 5);
assert.strictEqual(V.timeIn('cross (1.02)'), ' (1.02)'); assert.strictEqual(V.timeIn('cross (5)'), ''); assert.strictEqual(V.timeIn(null), '');
assert.strictEqual(V.clock(83.456), '1:23.46'); assert.strictEqual(V.clock(59.999), '1:00.00'); assert.strictEqual(V.clock(0), '0:00.00');

// the time model tells what each step takes to turn: together no more than the whole, the last turn of the top beside its alg
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'), J('time-model.js')); const { SolveTime } = J('solve-time.js'), sets = [{ name: 'PLL', n: 21 }];
for (const hand of ['2h', 'oh']) {
  const of = l => SolveTime.of(l.map(([moves, label]) => ({ moves, label })), sets, hand), solve = [["R F' r2 D R U' D", 'cross'], ['', ''], ["R U' R'", '1st pair'], ["R U R' U' R' F R2 U' R' U' R U R' F'", 'pll t']], a = of(solve), b = of([...solve, ["U'", 'auf']]);
  assert.strictEqual(a.turns.length, 4); assert.strictEqual(a.turns[1], 0); assert.ok(a.turns.every((x, i) => i === 1 || x > 0)); assert.ok(sum(a.turns.map(x => ({ x })), 'x') < a.seconds); assert.ok(Math.abs(b.turns[3] - a.turns[3]) < 1e-9 && b.turns[4] > 0);
}
console.log('video-times passes');
