// The suggestion that feels familiar (js/familiar.js): what counts as familiar, and where it stands among the ones shown.
const assert = require('assert'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(js('facelet-cube.js')), require(js('alg-tools.js')));
const { Familiar: F } = require(js('familiar.js')), t = s => s.split(' ');
assert.strictEqual(F.is(t("R U R'"), '2h'), false, 'without the table nothing is');
F.set(require('../data/train/familiar.json'));
for (const s of ["R U R'", "U R U' R'", "L' U' L", "y U' L' U L", "R U2 R' U' R U R'"]) for (const h of ['2h', 'oh']) if (h === '2h' || !/L/.test(s)) assert.ok(F.is(t(s), h), `${s} ${h}`);
for (const s of ["R E' S2", "B' M2 D S'", "R U R' E S' B2"]) assert.ok(!F.is(t(s), '2h'), s);
// both hands alike, and the turns in front do not count
assert.deepStrictEqual(F.runs(t("R U R'")), F.runs(t("L' U' L"))); assert.deepStrictEqual(F.runs(t("x2 y R U R'")), F.runs(t("R U R'"))); assert.strictEqual(F.is([], '2h'), false);
const odd = n => ({ n, toks: t("R E' S2") }), known = { n: 9, toks: t("R U R'") }, a = odd(1), b = odd(2), c = odd(3);
assert.deepStrictEqual(F.among([a, b, c], [a, b, c, known], '2h'), { rows: [a, b, known], which: known }); assert.deepStrictEqual(F.among([known, a], [known, a], '2h'), { rows: [known, a], which: known }); assert.deepStrictEqual(F.among([a, b], [a, b], '2h'), { rows: [a, b], which: null }); assert.deepStrictEqual(F.among([a], [a, known], '2h').rows, [a, known]);
console.log('familiar steps pass');
