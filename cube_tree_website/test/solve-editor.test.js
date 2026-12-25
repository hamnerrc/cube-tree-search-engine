// The text of the solution bar cut into lines and moves (js/solve-editor.js):  node test/solve-editor.test.js
const assert = require('assert'); Object.assign(globalThis, require('../js/facelet-cube.js')); if (typeof isMoveToken === 'undefined') Object.assign(globalThis, require('../js/alg-tools.js'));
const { editorLines, readPlain, normTok } = require('../js/solve-editor.js'), toks = t => editorLines(t).map(l => l.tokens.map(x => x.tok).join(' '));
assert.deepStrictEqual(toks("R U R' // pair\n(F2) [d']"), ["R U R'", "F2 d'"]);
assert.deepStrictEqual(toks("RUR'U'"), ["R U R' U'"], 'without spaces'); assert.deepStrictEqual(toks("Rw2 R’ D3"), ["r2 R' D'"], 'other spellings');
{ const l = editorLines('R foo U')[0].tokens; assert.deepStrictEqual(l.map(t => t.valid), [true, false, true]); assert.ok(l.every(t => 'R foo U'.slice(t.start, t.end) === t.tok)); }
{ const l = editorLines('R U // cross 1.20'); assert.strictEqual(l[0].comment, 'cross 1.20'); assert.strictEqual(l[0].commentStart, 4); }
{ const r = readPlain("R U\nF' D"); assert.deepStrictEqual(r.tail, { tokens: ['R', 'U', "F'", 'D'], partial: 'D', line: 0, onNewLine: false }); assert.deepStrictEqual(r.lines.map(l => l.kind), ['tail', 'tail']); }
{ const r = readPlain('R U\n'); assert.strictEqual(r.tail.partial, ''); assert.strictEqual(r.lines[1].kind, 'empty'); } assert.deepStrictEqual(readPlain('').tail, { tokens: [], partial: '', line: 0, onNewLine: true });
assert.strictEqual(normTok("R2'"), 'R2'); assert.strictEqual(normTok("R'"), "R'");
console.log('the solution text passes');
