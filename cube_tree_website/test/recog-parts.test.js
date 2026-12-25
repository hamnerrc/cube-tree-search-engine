// The stickers a part of a last layer is read by (js/recog-parts.js): with them no two answers look alike, without any one of them two do.
//   node test/recog-parts.test.js        (every case of every set, from every angle)
const assert = require('assert'), fs = require('fs'), path = require('path'), at = f => path.join(__dirname, '..', f), read = f => JSON.parse(fs.readFileSync(at(f), 'utf8'));
const { RecogParts: P } = require('../js/recog-parts.js'), { applyAlgorithm } = require('../js/facelet-cube.js'), D = read('data/train/cues.json'), man = read('data/algs/manifest.json');
const states = (S) => (S.whole ? ['all'] : S.subs.map(x => x[0])).flatMap(f => read(`data/algs/${S.id}/${f}.2h.json`).c.map(c => c[1]));
{ const s = applyAlgorithm(states(man.sets.find(x => x.id === 'zbll'))[3], ''); assert.strictEqual(P.turnTop(s), applyAlgorithm(s, 'U')); assert.strictEqual(P.turns(s)[3], applyAlgorithm(s, "U'")); }
// looks: what the eye has (the last layer's color where it is shown, the cues against each other) -> the answers it could be
function check(id, part, list, view, answer) {
  const by = new Map(); for (const s of list) { const v = view(s); (by.get(v) || by.set(v, []).get(v)).push(s); }
  let needed = 0, most = 0;
  for (const [v, l] of by) {
    const names = new Set(l.map(answer)), cues = P.cues(D, l[0], part), clash = (at) => { const m = new Map(); return l.some((s) => { const k = P.key(s, at), a = answer(s); if (!m.has(k)) m.set(k, a); return m.get(k) !== a; }); };
    assert.ok(cues && cues.length === 3 && cues.every(i => P.IN_VIEW.includes(i) && l[0][i] !== 'U'), `${id} ${v}`); for (const s of l) assert.deepStrictEqual(P.cues(D, s, part), cues);
    assert.ok(!clash(cues), `${id} ${part}: two answers look alike, ${v}`); most = Math.max(most, names.size);
    if (names.size > (part === 'corners' ? 5 : 10)) { needed++; for (const i of cues) assert.ok(clash(cues.filter(x => x !== i)), `${id} ${part}: sticker ${i} is not needed, ${v}`); }
  }
  return [by.size, most, needed];
}
for (const [id] of Object.entries(P.SETS)) {
  const S = man.sets.find(x => x.id === id); if (!S) continue;
  const all = [...new Set(states(S).flatMap(s => P.turns(s)))];
  if (P.has(id, 'corners')) { const [n, m, k] = check(id, 'corners', all, P.view, s => P.key(s, P.CORNERS)); console.log(`${id} corners: ${n} views, ${m} answers at most, every sticker needed in ${k}`); assert.ok(m <= 6); if (id === 'zbll') assert.ok(k > 20); }
  if (P.has(id, 'edges')) { const [n, m, k] = check(id, 'edges', all, P.full, s => P.key(s, [...P.CORNERS, ...P.EDGES])); console.log(`${id} edges: ${n} views, ${m} answers at most, every sticker needed in ${k}`); assert.ok(m <= 12); }
  // what is hidden stays hidden: only stickers of the last layer in view, and of those with a side's color just the three
  for (const s of all.slice(0, 400)) for (const part of ['corners', 'edges']) if (P.has(id, part)) { const l = [...P.shown(D, s, part)]; assert.ok(l.every(i => P.IN_VIEW.includes(i))); assert.strictEqual(l.filter(i => s[i] !== 'U').length, 3); assert.strictEqual([...P.only(s, new Set(l))].filter(c => c !== '_').length, l.length); }
}
// corners that are only out of place are named by where the pair of like colors is
{ const pll = Object.fromEntries(read('data/algs/pll/names.json').flat().map(([, n], i) => [n, states(man.sets.find(x => x.id === 'pll'))[i]])), of = n => new Set(P.turns(pll[n]).map(P.placed)); for (const n of ['H', 'Z', 'U+', 'U-']) assert.deepStrictEqual([...of(n)], ['none'], n); for (const n of ['Y', 'V', 'Na', 'Nb', 'E']) assert.deepStrictEqual([...of(n)], ['diagonal'], n); for (const n of ['T', 'J', 'F', 'Ga', 'A+', 'Ra']) assert.strictEqual(of(n).size, 4, n); }
console.log('the parts are read by no more and no less than it takes');
