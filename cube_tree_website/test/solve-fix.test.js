// The wrong move of a solve is found (js/solve-fix.js): mistakes planted in made-up solves of every length.
const assert = require('assert'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(js('facelet-cube.js')), require(js('alg-tools.js')));
const { SolveFix: F } = require(js('solve-fix.js')), T = AlgTools;
let seed = 11; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, pick = l => l[rnd(l.length)];
const some = n => { const out = []; while (out.length < n) { const f = pick([...'RRRUUUFLDBrMxy']); if (!out.length || out[out.length - 1][0] !== f) out.push(f + pick(['', "'", '2'])); } return out; };
const same = (a, b) => T.sameTurnsKey(a.join(' ')) === T.sameTurnsKey(b.join(' '));
const flip = t => pick(['', "'", '2'].map(m => t[0] + m).filter(x => x !== t));
const plant = {
  'turned the wrong way': (m) => { const k = rnd(m.length); m[k] = flip(m[k]); }, 'left out': (m) => { m.splice(rnd(m.length), 1); }, 'one too many': (m) => { m.splice(rnd(m.length), 0, pick(['R', "U'", 'F2'])); },
  'another width': (m) => { const l = m.map((t, i) => (/^[RUFLDB]/.test(t) ? i : -1)).filter(i => i >= 0), k = pick(l); m[k] = m[k][0].toLowerCase() + m[k].slice(1); },
};
const N = +process.env.N || 12;
let first = 0, all = 0;
for (const [name, f] of Object.entries(plant)) {
  for (let i = 0; i < N; i++) {
    const solution = some(30 + rnd(25)), m = [...T.inverse(solution), ...solution];
    assert.ok(F.find(m).solved, 'a right solve is right');
    const bad = m.slice(); f(bad);
    const r = F.find(bad, { two: false });
    if (r.solved) continue;    // (a rotation at the very end)
    const at = r.fixes.findIndex(x => same(F.apply(bad, x), m));
    assert.ok(at >= 0, `${name}: not found in ${bad.join(' ')}`);
    all++; if (!at) first++;
    for (const x of r.fixes) assert.ok(F.find(F.apply(bad, x)).solved, 'every answer solves it');
  }
}
assert.ok(first / all > 0.85, `first: ${first} of ${all}`);
// two mistakes at once, and nothing where a whole step is missing
const solution = "F R D' R2 U R U' R' y L' U2 L U' R U R' U R U2 R' F R U R' U' F'".split(' '), m = [...T.inverse(solution), ...solution], bad = m.slice(); bad[5] = flip(bad[5]); bad[40] = flip(bad[40]);
assert.ok(F.find(bad).fixes.some(x => same(F.apply(bad, x), m)), 'two mistakes');
assert.strictEqual(F.find([...m.slice(0, 30), ...m.slice(38)]).fixes.length, 0);
assert.deepStrictEqual(F.find(['R', 'Q']), { solved: false, fixes: [] });
console.log(`solve-fix passes: ${all} mistakes found, ${first} of them as the first answer`);

// ---- in a written solve (js/fix-line.js): when it is offered, and the change put into the text as it stands
{
  Object.assign(global, require(js('solve-editor.js')));
  const { FixLine: L } = require(js('fix-line.js')), scramble = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
  const text = "x2 y' // inspection\nR' U F' L D2 F' // cross\nU S' L' S // 1st pair\ny (R U R') L' U' L // 2nd pair\nU' R U R2 U' R // 3rd pair\nR U2 R' U2 R U' R' // 4th pair\n\nU' F R U R' U F' U2 F' r U r' // oll 18\nU2 R' U R' U' R' U' R' U R U R2 // pll u+\n";
  const turns = t => T.sameTurnsKey(editorLines(t).flatMap(l => l.tokens.map(x => x.tok)).join(' '));
  const at = (s, t) => L.wrong(s, editorLines(t));
  assert.strictEqual(at(scramble, text), null, 'a right solve');
  const without = (t) => { const bad = at(scramble, t); assert.ok(bad, t); const fixes = F.find(bad.map(x => x.tok)).fixes; assert.ok(fixes.length); return fixes.map(f => L.mend(scramble, t, bad, f)); };
  for (const [from, to] of [["(R U R')", "(R U' R')"], ["L' S // 1st", "L S // 1st"], ["R // 3rd", '// 3rd'], ["R' U F' L", "R' U F' F' L"], ["F' r U r'", "r F' U r'"], ["R2 // pll", '// pll'], ["y (R", "(R"], ["r U r'", "R U R'"]]) {
    const all = without(text.replace(from, to));
    assert.ok(all.some(x => x.scramble === scramble && turns(x.text) === turns(text)), `${from} written as ${to}: ${JSON.stringify(all.map(x => x.text))}`);
    for (const x of all) { assert.strictEqual(at(x.scramble, x.text), null); assert.strictEqual((x.text.match(/\/\//g) || []).length, 8, 'the names stay'); assert.ok(!/  /.test(x.text), JSON.stringify(x.text)); }
  }
  const other = scramble.split(' '); other[3] = flip(other[3]);
  assert.ok(F.find(at(other.join(' '), text).map(x => x.tok)).fixes.map(f => L.mend(other.join(' '), text, at(other.join(' '), text), f)).some(x => x.scramble === scramble && x.text === text), 'a mistake in the scramble');
  // not while it is being written, nor with a word that is no move
  assert.strictEqual(at(scramble, text.split('\n').slice(0, 6).join('\n')), null); assert.strictEqual(at(scramble, text.replace("L' U' L", "L' Q L")), null);
  console.log('a wrong move in a written solve is found and put right');
}
