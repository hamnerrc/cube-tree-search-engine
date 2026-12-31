// Which way half turns go, by the time model's hands (js/double-turns.js):  node test/double-turns.test.js
const assert = require('assert'), { DoubleTurns: D } = require('../js/double-turns.js'), F = require('../js/facelet-cube.js');
const is = (alg, want, hand) => assert.strictEqual(D.text(alg, hand), want, `${hand || '2h'}: ${alg}`);
is("R U R' U R U2 R'", "R U R' U R U2' R'"); is("R' U2 R U R' U R", "R' U2' R U R' U R"); is("L' U2 L U L' U L", "L' U2 L U L' U L"); is("R U R' U' R' F R2 U' R' U' R U R' F'", "R U R' U' R' F R2 U' R' U' R U R' F'");
is("x R2 D2 R U R' D2 R U' R", "x R2' D2 R U R' D2 R U' R"); is("R' U2 R U2 R' F R U R' U' R' F' R2", "R' U2' R U2 R' F R U R' U' R' F' R2"); is("R U R' U R U2 R'", "R U R' U R U2 R'", 'oh'); is("R2 U R U R' U' R' U' R' U R'", "R2' U R U R' U' R' U' R' U R'", 'oh');
// the other hand: the mirrored alg, mirrored back
is("L' U' L U' L' U2 L", "L' U' L U' L' U2 L", '2hm'); is("L U2 L' U' L U' L'", "L U2 L' U' L U' L'", '2hm');
for (const a of ["R U2 R2 U' R2 U' R2 U2 R", "M2 U M2 U2 M2 U M2", "r2 U2 l2 D2 F2"]) for (const h of ['2h', 'oh', '2hm', 'ohm']) assert.strictEqual(F.applyAlgorithm(F.SOLVED_FACELETS, D.text(a, h)), F.applyAlgorithm(F.SOLVED_FACELETS, a), 'the same turns');
assert.deepStrictEqual(D.around('', "R U R'", '', '2h'), ['', '']); assert.match(D.around('U2', "R U R' U R U2 R'", 'U', '2h')[0], /^U2'?$/);
// the long turn inside a U perm: in algs with two hands, and in nothing else
is("R' U R' U' R' U' R' U R U R2", "R' U R' U' R3 U' R' U R U R2'"); is("R2 U R U R' U' R' U' R' U R'", "R2' U R U R' U' R3 U' R' U R'"); is("L U' L U L U L U' L' U' L2", "L U' L U L3' U L U' L' U' L2", '2hm'); assert(!/3/.test(D.text("R' U R' U' R' U' R' U R U R2", 'oh')));
is("R U' R U R U R U' R' U' R2", D.of("R U' R U R U R U' R' U' R2".split(' '), '2h').join(' ')); { const u = "R' U R' U' R' U' R' U R U R2".split(' '), was = u.join(' '); assert(!D.of(u, '2h').includes('R3')); D.shown(u, '2h'); assert.strictEqual(u.join(' '), was); assert(!D.of(u, '2h').includes('R3'), 'what is kept stays plain'); }
for (const a of ["R2 U R U R' U' R' U' R' U R'", "R' U' R' U' R' U' R' U R"]) assert.strictEqual(F.applyAlgorithm(F.SOLVED_FACELETS, D.text(a, '2h')), F.applyAlgorithm(F.SOLVED_FACELETS, a), 'the same turns');
assert.deepStrictEqual(D.of(['foo', 'U2'], '2h').length, 2); console.log('half turns pass');
