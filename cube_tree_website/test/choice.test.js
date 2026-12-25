// The ready-made cubes of Pair choice and of XCross next to the cross: every pair of a cube goes in with its moves, and the ways on finish F2L; the scrambles are scrambles, the closest first.
const assert = require('assert'), fs = require('fs'), path = require('path'), J = f => require(path.join(__dirname, '..', 'js', f)), D = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../data/train', f), 'utf8'));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'), J('ahead.js'));
const { Train } = J('train.js'), cubes = D('choice.json'), { near } = D('near.json'), HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"];
const sorted = p => [...p].sort().join(''), inside = (f) => { for (const h of HOLDS) { const p = Ahead.pairs(h ? applyAlgorithm(f, h) : f); if (p) return p.length; } return -1; };
for (const h of ['2h', 'oh']) for (const [start, pairs] of cubes[h]) {
  assert.deepStrictEqual(Ahead.pairs(start), [], 'the cross, and no pair'); assert.deepStrictEqual(pairs.map(p => sorted(p[0])).sort(), ['BL', 'BR', 'FL', 'FR']);
  for (const [pair, moves, s, rest] of pairs) {
    const f = applyAlgorithm(start, moves); assert.deepStrictEqual(Train.pairsIn(start, f).map(sorted), [sorted(pair)], `${start} ${moves}`); assert.ok(s > 0 && rest.every(r => r[1] > 0));
    assert.strictEqual(inside(applyAlgorithm(f, rest.map(r => r[0]).join(' '))), 4, 'all of F2L');
  }
}
near.forEach(([s, more], i) => { assert.ok(s.split(' ').length > 10 && s.split(' ').every(t => /^[URFDLB][2']?$/.test(t))); assert.ok(!i || near[i - 1][1] <= more); });
console.log(`ready-made cubes pass: ${cubes['2h'].length} and ${cubes.oh.length} for Pair choice, ${near.length} scrambles`);
