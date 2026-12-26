// A filmed solve played as it was turned (js/rhythm.js filmed):  node test/rhythm-film.test.js
const assert = require('assert'), { Rhythm: R } = require('../js/rhythm.js');
const text = "x2 y // inspection\nR U M' // cross\ny U2' R...U' // 1st pair\n(U U') R // oll 21", at = [[0, 150, 380, 400], [900, 1000, 1500], [1600, 2300, 2400]], l = R.filmed(text, at);
assert.strictEqual(l.length, 12, 'an entry for every move and rotation');
const ends = []; let t = 0; for (const { wait, ms } of l) { assert.ok(wait >= 0 && ms >= 0); t += wait + ms; ends.push(Math.round(t)); }
const zero = ends[2]; assert.deepStrictEqual([2, 3, 4, 6, 7, 8, 9, 10, 11].map(i => ends[i] - zero), [0, 150, 400, 900, 1000, 1500, 1600, 2300, 2400], 'each turn ends when it did');
assert.ok(l[8].wait > 300, 'the lockup stands still');
assert.strictEqual(R.filmed('R U R', [[0, 100]]), null); assert.strictEqual(R.filmed("R U\nR", [[0, 100]]), null); assert.strictEqual(R.filmed("R U", []), null);
console.log('filmed rhythm passes');
