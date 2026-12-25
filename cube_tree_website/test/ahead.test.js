// Look-ahead practice: every question of the data can be asked and answered: the pair to follow is not in yet, the place said to be right is where a
// replay on a cube with numbered stickers puts it, the other three are other places, the levels go up and down.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
Object.assign(global, require('../js/facelet-cube.js'));
const { Ahead } = require('../js/ahead.js'), { solves } = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/train/ahead.json'), 'utf8'));
assert.ok(solves.length >= 300);
const IDS = String.fromCharCode(...Array.from({ length: 54 }, (_, i) => 256 + i));
let n = 0, moved = 0;
for (const s of solves) {
  for (const c of 'URFDLB') assert.strictEqual([...s[0]].filter(x => x === c).length, 9);
  for (const q of Ahead.questions(s)) {
    n++;
    assert.match(q.pair, /^[RFLB]{2}$/); assert.ok(q.seconds > 0 && q.seconds < 3);
    const before = Ahead.pairs(q.start), end = applyAlgorithm(q.start, q.moves); assert.ok(before && !before.includes(q.pair) && !Ahead.pairs(end).includes(q.pair)); assert.strictEqual(Ahead.pairs(end).length, before.length + 1);
    // the same stickers, followed one by one
    const from = Ahead.stickers(q.start, q.pair), to = [...applyAlgorithm(IDS, q.moves)].map(c => c.charCodeAt(0) - 256), at = from.map(i => to.indexOf(i)); assert.deepStrictEqual(at.slice().sort(), Ahead.stickers(end, q.pair).sort());
    const four = Ahead.places(q.start, q.moves, q.pair), right = four.filter(x => x.right); assert.strictEqual(right.length, 1); assert.strictEqual(four.length, 4); assert.strictEqual(new Set(four.map(x => x.face)).size, 4);
    at.forEach((i, k) => assert.strictEqual(right[0].face[i], q.start[from[k]]));
    if (String(at) !== String(from)) moved++;
  }
}
let s = null; for (let i = 0; i < 4; i++) s = Ahead.next(s, true); assert.deepStrictEqual(s, { dark: 1, last: [] }); for (let i = 0; i < 3; i++) s = Ahead.next(s, false); assert.deepStrictEqual(s, { dark: 0, last: [] });
s = { dark: 2, last: [] }; for (const ok of [1, 0, 1, 0, 1, 1]) s = Ahead.next(s, ok); assert.strictEqual(s.dark, 2); s = Ahead.next(s, 1); assert.strictEqual(s.dark, 3);
console.log(`look-ahead passes: ${solves.length} solves, ${n} questions, the pair moves in ${moved}`);
// through a cross: every level has enough of them; the piece that is asked for moves, and the place said to be right is where it goes
{
  const { crosses } = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/train/crosses.json'), 'utf8')), asked = [];
  for (let level = 0; level <= Ahead.TOP; level++) {
    const l = Ahead.crossesAt(crosses, level); let k = 0; assert.ok(l.length >= 75, `level ${level}: ${l.length}`);
    for (const c of l) for (const r of [0, 0.3, 0.6, 0.99]) {
      const q = Ahead.crossQuestion(c, level, () => r); if (!q) continue; k++;
      assert.strictEqual(Ahead.pairs(q.start), null, 'not solved yet'); assert.deepStrictEqual(Ahead.pairs(applyAlgorithm(q.start, q.moves)), [], 'solved, no pair in'); assert.strictEqual(!!q.part, level === 0);
      const from = Ahead.stickers(q.start, q.pair, 'D', q.part), to = [...applyAlgorithm(IDS, q.moves)].map(x => x.charCodeAt(0) - 256), at = from.map(i => to.indexOf(i)), four = Ahead.places(q.start, q.moves, q.pair, Math.random, q.part), right = four.filter(x => x.right);
      assert.strictEqual(from.length, { edge: 2, corner: 3 }[q.part] || 5); assert.notStrictEqual(String(at), String(from)); assert.strictEqual(right.length, 1); assert.strictEqual(new Set(four.map(x => x.face)).size, 4); at.forEach((i, j) => assert.strictEqual(right[0].face[i], q.start[from[j]]));
    }
    asked.push(k);
  }
  let x = null; for (let i = 0; i < 40; i++) x = Ahead.next(x, true, Ahead.TOP); assert.strictEqual(x.dark, Ahead.TOP);
  console.log(`through the cross: ${crosses.length} crosses, ${asked.join(', ')} questions by level`);
}
