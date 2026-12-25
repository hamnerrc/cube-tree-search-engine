// A pasted sheet of algs: what is read out of its lines, names, and one slip put right.
const assert = require('assert'), path = require('path'), { AlgSheet: A } = require(path.join(__dirname, '..', 'js', 'alg-sheet.js'));
const read = s => A.read(s).map(x => [x.name, x.toks.join(' ')]);
assert.deepStrictEqual(read("T perm: R U R' U' R' F R2 U' R' U' R U R' F'"), [['T perm', "R U R' U' R' F R2 U' R' U' R U R' F'"]]);
assert.deepStrictEqual(read("F\tR' U' F' R U R' U'\tM2 U M2 U2 M2 U M2"), [['F', "R' U' F' R U R' U'"], ['F', 'M2 U M2 U2 M2 U M2']]);
assert.deepStrictEqual(read("21. (R U R’ U)x2 R U2 R'\n\n  OLL 27 RUR'URU2R' // Sune"), [['21', "R U R' U R U R' U R U2 R'"], ['OLL 27', "R U R' U R U2 R'"]]);
assert.deepStrictEqual(read("Rw U R' U R U2 r' // OLL 6\nR U R' or L' U' L\nx2 (R U) x2 R'2 F"), [['OLL 6', "Rw U R' U R U2 r'"], ['', "R U R'"], ['', "L' U' L"], ['', 'x2 R U x2 R2 F']]);
// words are no moves, and a line that only looks like an alg is not lost
assert.deepStrictEqual(read('My sheet of algs\nBLUR\nFull PLL'), []); assert.deepStrictEqual(read("R U Q' X"), [['', '']]);
assert.strictEqual(A.read(Array(900).fill("R U R'").join('\n')).length, A.MOST);
const PLL = [[['pll/t', 'T'], ['pll/ja', 'Ja'], ['pll/u+', 'U+']]], OLL = [[['oll/oll-2', 'OLL 2']], [['oll/oll-27', 'OLL 27']]];
assert.deepStrictEqual(A.named('T perm', PLL, 'pll'), [0, 0]); assert.deepStrictEqual(A.named('PLL Ja', PLL, 'pll'), [0, 1]); assert.deepStrictEqual(A.named('27', OLL, 'oll'), [1, 0]); assert.deepStrictEqual(A.named('OLL 2', OLL, 'oll'), [0, 0]); assert.strictEqual(A.named('Sune', OLL, 'oll'), null); assert.strictEqual(A.named('', OLL, 'oll'), null);
const all = [...A.slips(['R', 'U', "R'"])].map(x => x.toks.join(' ')); for (const s of ["R U' R'", "U R'", "R U R' U'", "U R R'", "r U R'", "R F R'"]) assert.ok(all.includes(s), s); assert.ok(all.indexOf("R U' R'") < all.indexOf("R F R'"));
console.log('sheets are read');
