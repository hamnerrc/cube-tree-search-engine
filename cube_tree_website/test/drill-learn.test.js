// New cases a day (js/drill-learn.js): the order, the limit, the pause while the last ones are shaky, and a solver who learns 72 cases with it.
//   node test/drill-learn.test.js
const assert = require('assert'), { DrillLearn: L } = require('../js/drill-learn.js'), { Drill } = require('../js/drill.js');
const DAY = 864e5, T0 = new Date(2027, 0, 5, 18, 0, 0).getTime();
{ // groups one after the other, the better one first; a mirror right after its case
  const c = [['a1', 'a', 1], ['b1', 'b', 3], ['a2', 'a', 2], ['b2', 'b', 2.9], ['b3', 'b', 5]].map(([id, group, chance]) => ({ id, set: 's', group, chance, should: 1 })); c[1].pair = 'b2'; c[4].pair = 'b1'; c[3].pair = 'b1';
  assert.deepStrictEqual(L.order(c).map(x => x.id), ['b3', 'b1', 'b2', 'a2', 'a1']); }
const make = n => Array.from({ length: n }, (_, i) => ({ id: `s/${i}`, set: 's', group: `g${Math.floor(i / 12)}`, chance: 1 / 72, should: 1.5 + (i % 5) / 10, mark: 'learning', alg: { alg: 'R' } }));
{ const cases = make(12), isNew = () => true; const p = L.plan({ cases, isNew, stats: {}, daily: 5, now: T0 }); assert.deepStrictEqual([p.new, p.today, p.met, p.days, p.waiting.size], [12, 5, 0, 2, 7]);
  const all = L.plan({ cases, isNew, stats: {}, daily: 0, now: T0 }); assert.deepStrictEqual([all.today, all.days, all.waiting.size], [12, 0, 6], 'without a limit no more than six at once');
  const met = Object.fromEntries(cases.slice(0, 5).map(x => [x.id, { met: T0 - 6e4, oks: [1, 1] }])), q = { cases, isNew: x => !met[x.id], stats: met, daily: 5 };
  assert.strictEqual(L.plan({ ...q, now: T0 }).waiting.size, 7, 'enough for today'); assert.strictEqual(L.plan({ ...q, now: T0 + DAY }).waiting.size, 2, 'the next five tomorrow');
  met['s/0'].oks = [1, 0]; for (const i of [1, 2, 3, 4]) met[`s/${i}`].oks = [0]; assert.strictEqual(L.plan({ ...q, now: T0 + DAY }).waiting.size, 6, 'one more only: five are shaky'); }
{ // twenty minutes a day; a new alg is missed half of the time at first
  const m = {}, st = Drill.store({ getItem: k => m[k] || null, setItem: (k, v) => { m[k] = v; } }, 'k'), cases = make(72), seen = {}, per = []; let r = 7, recent = [], most = 0; const rand = () => (r = r * 16807 % 2147483647) / 2147483647, isNew = x => !st.met(x.id, '2h', 'R');
  for (let d = 0; d < 22; d++) { let now = T0 + d * DAY, n = 0; const end = now + 20 * 6e4;
    while (now < end) {
      const p = L.plan({ cases, isNew, stats: st.stats('2h'), daily: 5, now }), of = cases.filter(x => !p.waiting.has(x.id)), id = Drill.next(of, st.stats('2h'), { now, count: st.count, recent, rand }), x = of.find(y => y.id === id); recent = [...recent, id].slice(-6);
      if (isNew(x)) { st.meet({ now, id, hand: '2h', alg: 'R' }); seen[id] = 0; n++; now += 4e4; } else { const ok = rand() < 1 - 0.5 / (1 + seen[id]); seen[id]++; st.add({ now, id, hand: '2h', how: 'screen', rec: 0.5, turn: ok ? 1 : 1.4, ok, alg: 'R', shouldRec: 0.5, shouldTurn: x.should - 0.5 }); now += 8e3; }
      most = Math.max(most, cases.filter(y => L.shaky(st.stats('2h')[y.id])).length);
    } per.push(n); }
  assert.ok(per.every(n => n <= 5), per.join()); assert.strictEqual(per.reduce((a, b) => a + b), 72, `all of them: ${per.join()}`); const last = per.findLastIndex(n => n); assert.ok(last <= 16, `${last + 1} days`); assert.ok(Math.min(...Object.values(seen)) >= 5);
  console.log(`72 cases, five a day: met in ${last + 1} days (${per.join(' ')}), at most ${most} shaky at once, each asked ${Math.min(...Object.values(seen))} to ${Math.max(...Object.values(seen))} times`); }
console.log('learning a set passes');
