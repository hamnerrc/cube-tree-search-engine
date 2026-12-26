// One hand or two in a film, by the palms beside the cube; whose a filmed solve is, and that it counts only when both are known.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '..', 'js', f)), { FilmHands: H } = J('film-hands.js'), { SolveHistory } = J('solve-history.js'), { BigStore: B } = J('big-store.js');
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// at the cube: large enough, sure enough, beside it; not a sticker, not a hand on the table, not one on the cube itself
assert.deepStrictEqual(H.sides([[-0.9, 0, 0.6, 0.9], [0.9, 0, 0.1, 0.9], [0.3, 1.5, 0.7, 0.9], [0, 0.1, 0.6, 0.9], [0.9, 0, 0.6, 0.2]]), [180]);
assert.strictEqual(H.tell(many(20, i => (i % 2 ? [180] : [0]))).hand, '2h'); assert.strictEqual(H.tell(many(10, () => [170, 10])).hand, '2h');
assert.strictEqual(H.tell(many(20, i => [175 - i, ...(i === 3 ? [20] : [])])).hand, 'oh'); assert.strictEqual(H.tell(many(20, i => [i % 2 ? 179 : -179])).hand, 'oh', 'across the half turn');
assert.strictEqual(H.tell(many(10, () => [180])).hand, '', 'too few for one hand'); assert.strictEqual(H.tell(many(30, i => (i % 9 ? [180] : [0]))).hand, '', 'in between'); assert.strictEqual(H.tell([]).hand, '');
// the model's places: the first two at the upper left, the last six at the lower right
{ const n = 24 * 24 * 2 + 12 * 12 * 6, boxes = new Float32Array(18 * n), scores = new Float32Array(n).fill(-9); for (const i of [0, 1, n - 1]) { boxes[18 * i + 2] = boxes[18 * i + 3] = 38.4; scores[i] = i ? 3 : 4; } const l = H.palms(boxes, scores, 3); assert.strictEqual(l.length, 2); assert.ok(Math.abs(l[0][0] + 1.4375) < 1e-6 && Math.abs(l[1][1] - 1.375) < 1e-6 && Math.abs(l[0][2] - 0.6) < 1e-6); }
// kept with the solve, through a change of its text too
const film = { from: 0, at: [[0]], hands: '?' }, x = B.edit(null, { text: 'R', hand: '2h', t: 1, group: 'a', film, who: '?' }, "R'"); assert.ok(!SolveHistory.own(x));
const y = B.edit(x, { text: 'R // cross', hand: 'oh', t: 2, film: { from: 0, at: [[0]] }, who: '' }, "R'"); assert.ok(SolveHistory.own(y) && y.group === 'a' && !('who' in JSON.parse(JSON.stringify(y))));
const z = B.edit(y, { text: 'R // cross', hand: 'oh', t: 3, who: 'other' }, "R'"); assert.ok(!SolveHistory.own(z) && z.film); assert.strictEqual(B.edit(z, { text: 'R', hand: 'oh', t: 4 }, "R'").who, 'other'); assert.strictEqual(B.edit(z, { text: 'R // cross', hand: 'oh', t: 5 }, "R'"), z);
console.log('film-hands passes');
