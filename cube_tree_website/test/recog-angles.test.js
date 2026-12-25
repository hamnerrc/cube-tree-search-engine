// From one angle to all four (js/recog-angles.js) on the listed cases: every side of every case is an item of one angle, the first turn is right by turning the cube, the usual holds, and how angles open.
//   node test/recog-angles.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'); Object.assign(globalThis, require('../js/facelet-cube.js')); const { RecogAngles: R } = require('../js/recog-angles.js'), { RecogParts: P } = require('../js/recog-parts.js');
const dir = path.join(__dirname, '../data/algs'), AUF = ['', 'U', 'U2', "U'"], man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'))).sets, said = [];
const load = (set) => { const names = JSON.parse(fs.readFileSync(path.join(dir, set, 'names.json'))), subs = man.find(s => s.id === set).subs, one = fs.existsSync(path.join(dir, set, 'all.2h.json')) ? JSON.parse(fs.readFileSync(path.join(dir, set, 'all.2h.json'))) : null;
  let from = 0; return names.flatMap((l, k) => { const c = one ? one.c.slice(from, from += l.length) : JSON.parse(fs.readFileSync(path.join(dir, set, `${subs[k][0]}.2h.json`))).c; return l.map(([id], i) => ({ id, set, group: subs[k][1], chance: 1 / 4, c: { state: c[i][1] }, alg: { alg: c[i][2][0][0], pre: AUF[c[i][2][0][1]] } })); }); };
const top = s => [...s.slice(0, 9)].every(c => c === 'U');
for (const set of R.SETS) {
  if (!fs.existsSync(path.join(dir, set, 'names.json'))) continue;
  const cases = load(set), shapes = R.shapes(cases); assert.strictEqual(shapes.reduce((n, s) => n + s.cases.length, 0), cases.length);
  let n = 0; for (const s of shapes) { const l = s.angles.flatMap(v => R.items(s, v)); assert.strictEqual(new Set(l.map(i => i.id)).size, l.length); assert.strictEqual(l.length, s.cases.reduce((a, x) => a + R.sides(x).length, 0)); n += l.length; }
  // the first turn, by the cube: from this side the turn and the alg solve what the set solves
  let tried = 0; for (const x of cases.filter((_, i) => i % Math.ceil(cases.length / 60) === 0)) for (const s of R.sides(x)) { const end = applyAlgorithm(applyAlgorithm(x.c.state, AUF[s.q]), [AUF[R.turnFrom(x, s.q)], x.alg.alg].filter(Boolean).join(' ')), own = applyAlgorithm(x.c.state, [x.alg.pre, x.alg.alg].filter(Boolean).join(' ')); assert.strictEqual(end, own, `${x.id} ${s.q}`); assert.strictEqual(s.at, applyAlgorithm(x.c.state, AUF[s.q])); tried++; }
  said.push(`${set}: ${cases.length} cases, ${shapes.length} shapes, ${n} items, ${tried} turned`);
  if (set === 'zbll') for (const s of shapes) { const g = s.cases[0].group, at = R.items(s, s.angles[0])[0].at, up = i => at[i] === 'U';
    if (g === 'T' || g === 'U') assert.ok(up(6) && up(8), g); if (g === 'U') assert.ok(up(45) && up(47)); if (g === 'Pi' || g === 'H') assert.ok(up(36) && up(38), g); assert.strictEqual(s.angles.length, g === 'H' ? 2 : g === 'PLL' ? 1 : 4, g); }
  if (set === 'coll') {
    // how the angles open: one at first; the next once each case was seen, nine of ten right, within a second; by itself at first, then mixed
    const one = shapes.find(s => s.angles.length === 4), kept = {}, stats = {}, give = (v, t, ok = 1) => { for (const i of R.items(one, v)) stats[i.id] = { n: 2, times: [t], oks: [1, ok] }; };
    assert.deepStrictEqual(R.open(one, kept), [one.angles[0]]); assert.strictEqual(R.nextOf(one, stats, kept), ''); give(one.angles[0], 1.4); assert.strictEqual(R.nextOf(one, stats, kept), '', 'too slow'); give(one.angles[0], 0); assert.strictEqual(R.nextOf(one, stats, kept), one.angles[1], 'quicker than the tap'); give(one.angles[0], 0.8, 0); assert.strictEqual(R.nextOf(one, stats, kept), '', 'missed');
    give(one.angles[0], 0.8); const next = R.nextOf(one, stats, kept); assert.strictEqual(next, one.angles[1]); kept[one.key] = [one.angles[0], next];
    const only = R.pool([one], stats, kept).map(i => i.id).sort(); assert.deepStrictEqual(only, R.items(one, next).map(i => i.id).sort()); give(next, 1.5); assert.strictEqual(R.pool([one], stats, kept).length, only.length + R.items(one, one.angles[0]).length); assert.strictEqual(R.nextOf(one, stats, kept), '');
    kept[one.key] = one.angles.slice(); for (const v of one.angles) give(v, 0.5); assert.strictEqual(R.nextOf(one, stats, kept), '');
  }
}
console.log(`the angles pass\n  ${said.join('\n  ')}`);
