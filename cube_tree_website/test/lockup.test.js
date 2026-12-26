// A lockup in a filmed alg is written U...R', a regrip or a pause before the alg is not (js/film-solves.js):  node test/lockup.test.js
global.isMoveToken = t => /^[URFDLBurfdlbMESxyz](2'?|')?$/.test(t);
const assert = require('assert'), { lockups } = require('../js/film-solves.js').FilmSolves, { applyAlgorithm: go, SOLVED_FACELETS: H } = require('../js/facelet-cube.js'), { AlgTools } = require('../js/alg-tools.js'), { editorLines } = require('../js/solve-editor.js');
const steps = [{ name: '4th pair', at: [0, 900, 1000] }, { name: 'OLL', at: [2000, 2100, 2200, 3000, 3100, 3200, 3300] }], text = "U R U' // 4th pair\nR U R' U R U2' R' // oll 27";
assert.strictEqual(lockups(text, steps), "U R U' // 4th pair\nR U R'...U R U2' R' // oll 27");
const at = l => [steps[0], { name: 'OLL', at: l }];
assert.strictEqual(lockups(text, at([0, 800, 900, 1000, 1100, 1200, 1300])), text, 'the turn before the alg'); assert.strictEqual(lockups(text, at([0, 100, 200, 600, 700, 800, 900])), text, 'a regrip'); assert.strictEqual(lockups(text, at([0, 100, 200, 300, 400, 500, 1300])), text, 'the last turn');
const l = "R U R'...U R U2' R'"; assert.deepStrictEqual(editorLines(l)[0].tokens.map(t => t.tok), ['R', 'U', "R'", 'U', 'R', "U2'", "R'"]); assert.ok(editorLines(l)[0].tokens.every(t => t.valid && l.slice(t.start, t.end) === t.tok));
assert.strictEqual(go(H, AlgTools.clean(l).join(' ')), go(H, "R U R' U R U2 R'")); console.log('lockups pass');
