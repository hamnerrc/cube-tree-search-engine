// Rotating, mirroring and inverting a written solution, by replaying the moves; the parts of the cube.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
Object.assign(global, J('facelet-cube.js'));
const { applyAlgorithm, SOLVED_FACELETS: S } = J('facelet-cube.js'), { MoveTools: M } = J('move-tools.js'), { AlgTools } = J('alg-tools.js');
const { editorLines } = J('solve-editor.js');
const moves = t => t.split('\n').map(l => l.split('//')[0]).join(' ').trim(), notes = t => t.split('\n').map(l => l.split('// ')[1] || ''), run = (t, f = S) => applyAlgorithm(f, AlgTools.clean(moves(t)).join(' '));
const TEXT = "x2 y' // inspection\nR U' r2 F2 M // cross\n(U R U' R') f' // 1st pair\n\nS E2 u' x l b2 D3 R3' // rest", ALL = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S', 'r', 'l', 'u', 'd', 'f', 'b', 'x', 'y', 'z'].flatMap(m => [m, `${m}2`, `${m}'`]);
for (const r of ['x', 'y', 'z']) {
  // every move: turned cube first, then the move as seen from there, is the move, then the turn
  for (const m of ALL) assert.strictEqual(applyAlgorithm(S, `${r} ${moves(M.rotate(`R ${m}`, r)).replace(/^\S+ (?=.)/, '')}`), applyAlgorithm(S, `R ${m} ${r}`), `${r}: ${m}`);
  const t = M.rotate(TEXT, r); assert.strictEqual(run(t), applyAlgorithm(run(TEXT), r)); assert.deepStrictEqual(notes(t), notes(TEXT));
  let four = TEXT; for (let i = 0; i < 4; i++) four = M.rotate(four, r); assert.strictEqual(run(four), run(TEXT)); assert.ok(moves(four.split('\n')[0]).split(' ').length <= 2, four);
}
// mirrored: the colours change sides, so the same mirror again gives it back; and it does to the mirrored cube what the text does to the cube
for (const p of ['M', 'S']) { assert.strictEqual(run(M.mirror(M.mirror(TEXT, p), p)), run(TEXT)); assert.deepStrictEqual(notes(M.mirror(TEXT, p)), notes(TEXT)); }
assert.strictEqual(moves(M.mirror("R U R' U'", 'M')), "L' U' L U"); assert.strictEqual(moves(M.mirror("F U' b2 S z M", 'S')), "B' U f2 S z M'");
for (const m of ALL) {  // front and back swapped is left and right swapped on a cube turned by y
  const turned = t => moves(M.rotate(`R ${t}`, 'y')).split(' ').pop();
  assert.strictEqual(applyAlgorithm(S, turned(moves(M.mirror(m, 'M')))), applyAlgorithm(S, moves(M.mirror(turned(m), 'S'))), m);
}
assert.strictEqual(run(M.invert(TEXT), run(TEXT)), S); assert.deepStrictEqual(notes(M.invert(TEXT)), notes(TEXT).reverse());
assert.strictEqual(M.bare(TEXT).includes('//'), false); assert.strictEqual(run(M.bare(TEXT)), run(TEXT)); assert.strictEqual(M.bare(TEXT).split('\n').length, 4);
assert.strictEqual(M.rotate('', 'x'), ''); assert.strictEqual(M.rotate('R what U', 'x'), 'x R what B');
// the parts: how many stickers are in colour, the six centres among them
const shown = (...a) => [...M.only(...a)].filter(c => c !== 'X').length;
assert.deepStrictEqual(M.PARTS.map(p => shown(p)), [54, 6 + 8, 6 + 8 + 8 + 12, 6 + 8, 6 + 8 + 12, 6 + 12 + 4, 6 + 12 + 12, 6 + 12, 6, 6 + 24]);
assert.ok([...M.only('oll', 'W')].every((c, i) => c === 'X' || c === 'Y' || i % 9 === 4)); assert.strictEqual(shown('cross', 'G'), 14);
assert.deepStrictEqual(M.crossesOf(S).sort(), [...'BGORWY']); assert.deepStrictEqual(M.crossesOf(applyAlgorithm(S, "z2 R U R' U R U2 R' F' U' F U' L U L' B U B' U2 F U F' x")), ['W']);
assert.deepStrictEqual(M.crossesOf(applyAlgorithm(S, 'R L F B U D R L')), []); assert.deepStrictEqual(M.blocksOf(applyAlgorithm(S, 'z2')), { down: 'W', side: 'R' });
console.log('move-tools passes');
