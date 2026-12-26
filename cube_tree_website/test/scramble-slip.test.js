// A cube scrambled wrong: the turn that went another way is named, a cube held another way too; another cube is only another cube.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '..', 'js', f)), { ScrambleSlip: S } = J('scramble-slip.js'), { applyAlgorithm: A, SOLVED_FACELETS: H } = J('facelet-cube.js');
const s = "D' L' F R2 U2 B D L B2 R' U2 R' F2 B2 D2 L2 R U F2 D", m = s.split(' '), cube = l => A(H, l.filter(Boolean).join(' ')), t0 = Date.now();
assert.strictEqual(S.find(s, cube(m)), null);
assert.deepStrictEqual(S.find(s, cube(m.with(2, "F'"))), { at: 3, meant: 'F', did: "F'" }); assert.deepStrictEqual(S.find(s, cube(m.with(3, 'R'))), { at: 4, meant: 'R2', did: 'R' });
assert.deepStrictEqual(S.find(s, cube(m.with(6, ''))), { at: 7, meant: 'D', did: '' }); assert.deepStrictEqual(S.find(s, cube(m.with(10, 'D2'))), { at: 11, meant: 'U2', did: 'D2' });
// held with yellow on top, the centers back as they were
{ const r = S.find(s, A(A(H, `z2 ${s}`), 'z2')); assert.ok(r.held, JSON.stringify(r)); }
assert.deepStrictEqual(S.find(s, cube(['R', 'U', 'F'])), {}); assert.ok(Date.now() - t0 < 3000, 'quick');
console.log('scramble-slip passes');
