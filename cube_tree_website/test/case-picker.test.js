// Which cases are drilled (case-picker.js) and every alg once (Drill.once): sets, groups, single cases, against a plain list kept by hand.   node test/case-picker.test.js
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
const { caption } = J('captions.js'); global.caption = caption;
const { CasePicker: P } = J('case-picker.js');
const SETS = { oll: { id: 'oll', name: 'OLL', subs: [['cross', 'Cross'], ['dot', 'Dot']] }, pll: { id: 'pll', name: 'PLL', subs: [['all', 'All']] }, zbll: { id: 'zbll', name: 'ZBLL', subs: [['t', 'T'], ['u', 'U'], ['pll', 'PLL'], ['h', 'H'], ['l', 'L']] } };
const all = [];
for (const S of Object.values(SETS)) for (const [g] of S.subs) for (let i = 0; i < 6; i++) all.push({ set: S.id, group: g, id: S.id === 'zbll' && g === 'pll' ? `pll/all-${i}` : `${S.id}/${g}-${i}`, mark: S.id === 'pll' ? '' : i < 3 ? 'known' : i === 3 ? 'learning' : '', picked: i === 5, asked: S.id !== 'pll' });
const ids = (c, w) => P.picked(all, c, w).map(x => x.id), count = (c, w) => ids(c, w).length;

let c = { sets: { oll: 1, pll: 1 }, own: {} };
assert.strictEqual(count(c, 'every'), 18); assert.strictEqual(count(c, 'mine'), 8 + 6, 'a set in which nothing is marked: all of it'); assert.strictEqual(count(c, 'learning'), 2); assert.strictEqual(count(c, 'picked'), 3); assert.strictEqual(P.say(c, id => SETS[id]), 'OLL and PLL');
// one case left out, another taken in from a set that is not chosen; both back again leaves nothing behind
const out = all.find(x => x.id === 'oll/dot-1'), more = all.find(x => x.id === 'zbll/t-5');
let d = P.toggleCase(c, 'mine', out); assert.strictEqual(count(d, 'mine'), 13); assert.ok(!ids(d, 'every').includes(out.id), 'left out, whichever of them are asked');
d = P.toggleCase(d, 'mine', more); assert.ok(ids(d, 'mine').includes(more.id)); assert.deepStrictEqual(P.setsOf(d), ['oll', 'pll', 'zbll']);
d = P.toggleCase(P.toggleCase(d, 'mine', out), 'mine', more); assert.ok(P.same(c, d)); assert.deepStrictEqual(d.own, {});
// groups: some of a set, all of them is the set, none is not chosen; what was left out in a group goes with it
const G = SETS.zbll.subs.map(s => s[0]), of = g => all.filter(x => x.set === 'zbll' && x.group === g).map(x => x.id);
c = { sets: { zbll: ['t'] }, own: {} }; c = P.toggleGroup(c, 'zbll', 'u', G, of('u')); assert.deepStrictEqual(c.sets, { zbll: ['t', 'u'] }); assert.strictEqual(P.say(c, id => SETS[id]), 'ZBLL T, U');
c = P.toggleCase(c, 'every', more); assert.strictEqual(count(c, 'every'), 11); c = P.toggleGroup(c, 'zbll', 't', G, of('t')); assert.deepStrictEqual(c, { sets: { zbll: ['u'] }, own: {} });
for (const g of ['l', 'h', 'pll', 't']) c = P.toggleGroup(c, 'zbll', g, G, of(g)); assert.deepStrictEqual(c.sets, { zbll: 1 }); for (const g of G) c = P.toggleGroup(c, 'zbll', g, G, of(g)); assert.deepStrictEqual(c.sets, {}); assert.strictEqual(count(c, 'every'), 0);
// a case that is in two chosen sets: once
assert.strictEqual(count({ sets: { pll: 1, zbll: 1 }, own: {} }, 'every'), 30); assert.strictEqual(new Set(ids({ sets: { pll: 1, zbll: 1 }, own: {} }, 'every')).size, 30);
// a set off takes what was said about its cases with it
d = P.toggleSet(P.toggleCase({ sets: { oll: 1, pll: 1 }, own: {} }, 'every', out), 'oll'); assert.deepStrictEqual(d, { sets: { pll: 1 }, own: {} }); assert.strictEqual(P.say({ sets: {}, own: {} }, id => SETS[id]), '');
// at random: a case is asked exactly when its own word, else its group and its mark say so; pressing twice changes nothing
for (let k = 0; k < 400; k++) {
  const R = n => Math.floor(Math.random() * n), w = ['mine', 'learning', 'picked', 'every'][R(4)]; let q = { sets: {}, own: {} };
  for (let i = 0; i < 6; i++) { const x = all[R(all.length)], S = SETS[x.set]; q = [() => P.toggleSet(q, x.set), () => P.toggleGroup(q, x.set, x.group, S.subs.map(s => s[0]), all.filter(y => y.set === x.set && y.group === x.group).map(y => y.id)), () => P.toggleCase(q, w, x)][R(3)](); }
  const x = all[R(all.length)], before = P.lit(q, w, x), one = P.toggleCase(q, w, x); assert.strictEqual(P.lit(one, w, x), !before); for (const y of all) if (y !== x) assert.strictEqual(P.lit(one, w, y), P.lit(q, w, y)); assert.strictEqual(P.lit(P.toggleCase(one, w, x), w, x), before);
}

// every alg once: each one time, the one not done for the longest first, missed ones until they are right, slow ones once more; one taken out is asked again
const { Drill } = J('drill.js'), cases = all.filter(x => x.set === 'oll').map(x => ({ ...x, should: 2 })), T = 1e12;
const reps = cases.slice(0, 9).map((x, i) => [T - 1e6 + (i * 7 % 9) * 1000, x.id, '2h', 'screen', 0.5, 1, 1]), o = () => Drill.once(cases, reps, { since: T, hand: '2h', how: 'screen' });
let first = o(); assert.strictEqual(first.left.length, 12); assert.ok(first.left.slice(0, 3).every(id => cases.findIndex(x => x.id === id) >= 9), 'never done: first'); assert.deepStrictEqual(first.left.slice(3), cases.slice(0, 9).map((x, i) => [i * 7 % 9, x.id]).sort((a, b) => a[0] - b[0]).map(x => x[1]));
const asked = []; let t = T, taken = false;
for (let i = 0; i < 60; i++) {
  const n = o(), id = [...n.left, ...n.back][0]; if (!id) break; asked.push(id); const before = asked.filter(x => x === id).length;
  reps.push([t += 1000, id, '2h', 'screen', 0.5, id === cases[4].id && before === 1 ? 9 : 1, id === cases[2].id && before < 3 ? 0 : 1]);
  if (i === 5 && !taken) { taken = true; const [r] = reps.splice(reps.length - 1, 1); assert.ok(o().left.includes(r[1]), 'taken out: still to do'); }
}
const times = id => asked.filter(x => x === id).length; assert.strictEqual(times(cases[2].id), 3, 'missed twice'); assert.strictEqual(times(cases[4].id), 2, 'slow'); assert.strictEqual(asked.length, 12 + 2 + 1 + 1); assert.strictEqual(new Set(asked.slice(0, 13)).size, 12); assert.strictEqual(o().done, 12);
assert.strictEqual(Drill.once(cases, reps, { since: T, hand: 'oh', how: 'screen' }).left.length, 12, 'the other hand is another round');
console.log('case picker passes');
