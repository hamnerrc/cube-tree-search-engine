// Keys for moves: what a press does to the text, and every key a move the site knows.
const assert = require('assert'), path = require('path'), { MovePad: P } = require(path.join(__dirname, '..', 'js', 'move-pad.js'));
const type = (keys, text = '', at = text.length) => { for (const k of keys) { const p = P.press(text, at, at, k === '<' ? 'back' : k === "'" || k === '=' ? { "'": "'", '=': '2' }[k] : P.KEYS[k]); if (p) { text = text.slice(0, p.from) + p.put + text.slice(p.to); at = p.from + p.put.length; } } return text; };
assert.strictEqual(type('ijkf'), "R U R' U' "); assert.strictEqual(type('ii'), 'R2 '); assert.strictEqual(type('kk'), 'R2 '); assert.strictEqual(type('iii'), 'R2 R ');
assert.strictEqual(type('ik'), "R R' "); assert.strictEqual(type('ii<'), 'R '); assert.strictEqual(type('ij<'), 'R '); assert.strictEqual(type('i<<'), ''); assert.strictEqual(P.press('U2 ', 3, 3, 'back', "U'").put, "U' ");
assert.strictEqual(type("i'"), "R' "); assert.strictEqual(type("i''"), 'R '); assert.strictEqual(type('i='), 'R2 '); assert.strictEqual(type('i=='), 'R '); assert.strictEqual(type("i='"), 'R2 ');
// behind a move without a space, on a new line, inside brackets; r is not R
assert.strictEqual(type('j', 'R'), 'R U '); assert.strictEqual(type('i', 'R U\n'), 'R U\nR '); assert.strictEqual(type('i', '(R U'), '(R U R '); assert.strictEqual(type('i', 'r'), 'r R '); assert.strictEqual(type('i', '('), '(R ');
// in the middle; a selection is replaced; nothing to take back leaves the key to the box; a comment is typed
assert.deepStrictEqual(P.press('R U', 2, 2, 'F'), { from: 2, to: 2, put: 'F ' }); assert.deepStrictEqual(P.press('R U F', 2, 3, 'D'), { from: 2, to: 3, put: 'D ' }); assert.strictEqual(P.press('R U F', 2, 3, 'back'), null); assert.strictEqual(P.press('R\n', 2, 2, 'back'), null);
assert.strictEqual(P.press('R U // cros', 11, 11, 'F'), null); assert.ok(P.press('R // cross\n', 11, 11, 'F'));
for (const m of Object.values(P.KEYS)) assert.match(m, /^[URFDLBurdlMESxyz]'?$/); for (const f of "R R' L L' U U' D D' F F' B B' M M' S S' E E' x x' y y' z z' r r' l l' u u' d d'".split(' ')) assert.ok(Object.values(P.KEYS).includes(f), f);
console.log(`keys for moves pass, ${Object.keys(P.KEYS).length} keys`);
