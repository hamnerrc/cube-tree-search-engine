// A filmed solve played as it was turned (js/rhythm.js filmed):  node test/rhythm-film.test.js
const assert = require('assert'), { Rhythm: R } = require('../js/rhythm.js');
const text = "x2 y // inspection\nR U M' // cross\ny U2' R...U' // 1st pair\n(U U') R // oll 21", at = [[0, 150, 380, 400], [900, 1000, 1500], [1600, 2300, 2400]], l = R.filmed(text, at);
assert.strictEqual(l.length, 12, 'an entry for every move and rotation');
const ends = []; let t = 0; for (const { wait, ms } of l) { assert.ok(wait >= 0 && ms >= 0); t += wait + ms; ends.push(Math.round(t)); }
const zero = ends[2]; assert.deepStrictEqual([2, 3, 4, 6, 7, 8, 9, 10, 11].map(i => ends[i] - zero), [0, 150, 400, 900, 1000, 1500, 1600, 2300, 2400], 'each turn ends when it did');
assert.ok(l[8].wait > 300, 'the lockup stands still');
assert.strictEqual(R.filmed("R U", []), null);
// turns read in the wrong order: no longer than the solve was
{ const l = R.filmed('R U F D', [[0, 300, 200, 400]]); assert.strictEqual(Math.round(1000 * R.total(l)) - l[0].ms, 400); }
for (const x of require('./film-solves.json')) { const a = x.film.at.flat(), l = R.filmed(x.text, x.film.at); assert.ok(Math.abs(1000 * R.total(l) - l.find(e => !e.held).ms - (a[a.length - 1] - a[0])) < 1, `${x.title}: as long as in the film`); }
// changed by hand: what still stands there keeps its moment, a turn put in gets one between its neighbors, another turn in the place of one gets its moment; steps cut another way change nothing
const now = (t) => { const r = []; let x = 0, k = 0; const l = R.filmed(t, at, text), toks = t.replace(/\/\/.*$/gm, '').split(/[\s().]+/).filter(Boolean); l.forEach(({ wait, ms }) => { x += wait + ms; const m = toks[k++]; r.push([m, Math.round(x)]); }); const z = r.find(y => !/^[xyz]/.test(y[0]))[1]; return r.filter(y => !/^[xyz]/.test(y[0])).map(y => [y[0], y[1] - z]); };
assert.deepStrictEqual(now(text).map(x => x[1]), [0, 150, 400, 900, 1000, 1500, 1600, 2300, 2400]);
assert.deepStrictEqual(now(text.replace("R...U'", "R F U'")).map(x => x.join(' ')), ['R 0', 'U 150', "M' 400", "U2' 900", 'R 1000', 'F 1250', "U' 1500", 'U 1600', "U' 2300", 'R 2400']);
assert.deepStrictEqual(now(text.replace("R...U'", "L U'")).map(x => x[1]), [0, 150, 400, 900, 1000, 1500, 1600, 2300, 2400]);
assert.deepStrictEqual(now(text.replace("// cross\ny", 'y')).map(x => x[1]), [0, 150, 400, 900, 1000, 1500, 1600, 2300, 2400]);
assert.deepStrictEqual(now(text.replace("(U U') R", 'R')).map(x => x[1]), [0, 150, 400, 900, 1000, 1500, 2400]);
assert.deepStrictEqual(R.times(text.replace("R...U'", "R F U'"), at, text).map(l => l.length), [4, 4, 3]);
{ const long = "R U R' U' F D L B R2 U2 F' L'", t = [long.split(' ').map((_, i) => i * 200)]; assert.ok(R.filmed(long.replace('F D', 'F2 D'), t, long)); assert.strictEqual(R.filmed("D2 B' M2 r l' x f d2 b u2 S E'", t, long), null); }
// the solve keeps the moves its moments belong to when others are written, once
{ const { BigStore: B } = require('../js/big-store.js'), x = { t: 1, scramble: 'S', text, hand: '2h', film: { from: 5, at } }, e = (y, t) => B.edit(y, { text: t, hand: '2h', t: 2, title: '', result: 0 }, 'S'), a = e(x, `${text} (2.40)`), b = e(a, text.replace("R...U'", "L U'")), c = e(b, 'R'); assert.strictEqual(a.film.was, undefined); assert.strictEqual(b.film.was, a.text); assert.strictEqual(c.film.was, a.text); }
console.log('filmed rhythm passes');
