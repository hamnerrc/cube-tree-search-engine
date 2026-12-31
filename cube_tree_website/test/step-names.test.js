// Comments that name a step follow the moves (js/step-names.js):  node test/step-names.test.js
const assert = require('assert'); Object.assign(globalThis, require('../js/facelet-cube.js')); if (typeof isMoveToken === 'undefined') Object.assign(globalThis, require('../js/alg-tools.js'));
const { StepNames: S } = require('../js/step-names.js'), { editorLines } = require('../js/solve-editor.js'), known = { sets: ['OLL', 'PLL', 'ZBLL'], names: ['second block'] };
for (const y of ['cross', 'xcross', '1st pair', '3rd/4th pairs', '2nd pair + 3rd pair', 'OLL', 'oll 45', 'PLL Jb', 'last layer (4.25)', 'inspection', 'Second block', '2nd pair (pseudo)']) assert.ok(S.isName(y, known), y);
for (const n of ['', 'OLL lockup here', 'nice insert', 'cross, bad start', 'pair I should have seen']) assert.ok(!S.isName(n, known), n);
const go = (text, labels, o = {}) => { let t = text; for (const c of S.renew(text, editorLines(text), labels, { known, ...o })) t = t.slice(0, c.from) + c.put + t.slice(c.to); return t; };
assert.strictEqual(go("R U // cross\nF B // 1st pair\nL // 2nd pair", ['xcross', '2nd pair', '3rd pair']), 'R U // xcross\nF B // 2nd pair\nL // 3rd pair');
assert.strictEqual(go("R U // cross, messy\nF // OLL (1.20)", ['xcross', 'pll jb']), 'R U // cross, messy\nF // pll jb (1.20)', 'own words stay, times stay');
assert.strictEqual(go("R U\nF // last layer", ['oll 45', 'pll jb']), 'R U // oll 45\nF // pll jb', 'a line cut in two');
assert.strictEqual(go("R U // OLL\nF // PLL", [null, 'zbll u 4']), 'R U // OLL\nF // zbll u 4'); assert.strictEqual(go("R U // OLL\nF // PLL", [null, 'zbll u 4'], { whole: true }), 'R U\nF // zbll u 4', 'two lines made one step');
assert.strictEqual(go("R U // OLL", ['oll 45']), 'R U // oll 45'); assert.strictEqual(go("R U // oll 45", ['OLL 45']), 'R U // oll 45', 'only another name is written');
assert.strictEqual(go("R U // cross", ['xcross'], { caret: 9 }), 'R U // cross', 'not while it is typed in'); assert.strictEqual(go("R U // cross", ['xcross'], { caret: 2 }), 'R U // xcross'); assert.strictEqual(go("R U", ['cross'], { caret: 3 }), 'R U');
assert.strictEqual(go("R // cross\nU // 1st pair\nF // 2nd pair\nB // PLL", ['cross', null, '1st pair', 'oll 45']), "R // cross\nU // 1st pair\nF // 2nd pair\nB // oll 45", 'a slip in the first pair makes no first pair of the second');
console.log('names of steps pass');
