// The history of written solves, and the names of steps.
const assert = require('assert'), path = require('path'), J = f => path.join(__dirname, '..', 'js', f);
const { SolveHistory } = require(J('solve-history.js')), { StepNames } = require(J('step-names.js'));
const mem = { v: {}, getItem: k => (k in mem.v ? mem.v[k] : null), setItem: (k, v) => { if (v.length > 4000) throw new Error('full'); mem.v[k] = v; } }, h = SolveHistory.open(mem, 'k');
h.save('R U', '', '2h'); assert.deepStrictEqual(h.list(), []);
h.save('R U', "x // cross\n", '2h', 1); h.save('F D', 'R', 'oh', 2); h.save('R U', "x // cross\nR U R'", '2h', 3);
assert.deepStrictEqual(h.list(), [{ t: 2, scramble: 'F D', text: 'R', hand: 'oh' }, { t: 1, scramble: 'R U', text: "x // cross\nR U R'", hand: '2h', m: 3 }]);
assert.strictEqual(SolveHistory.moves(h.list()[1].text), "x R U R'"); h.save('F D', '', 'oh'); assert.strictEqual(h.list().length, 1); h.remove('R U'); assert.strictEqual(h.list().length, 0); assert.deepStrictEqual(Object.keys(h.gone()).sort(), ['F D', 'R U']);
// deleted and brought back: the same place, the same solve, and an older copy's deletion does not take it away again
{ const g = SolveHistory.open({ v: {}, getItem(k) { return k in this.v ? this.v[k] : null; }, setItem(k, v) { this.v[k] = v; } }, 'k'); g.save('A', 'R', '2h', 1); g.save('B', 'U', 'oh', 2, 'Roux', { title: 'x', result: 9 }); g.save('C', 'F', '2h', 3);
  const was = g.list(), b = was[1]; g.remove('B'); assert.strictEqual(g.list().length, 2); g.restore(b); const now = g.list(), { m, ...rest } = now[1]; assert.deepStrictEqual(rest, b); assert.ok(m > g.gone().B); assert.deepStrictEqual(now.map(x => x.scramble), ['C', 'B', 'A']); g.restore(b); assert.strictEqual(g.list().length, 3); }
for (let i = 0; i < 200; i++) h.save(`R${i}`, 'R U R U', '2h', i);
const l = h.list(); assert.ok(l.length > 20 && l[0].scramble === 'R199', 'a full store keeps the newest'); mem.v.k = '{bad'; assert.deepStrictEqual(h.list(), []);
assert.deepStrictEqual([StepNames.first(0), StepNames.first(2), StepNames.pair(1), StepNames.pair(2, 3)], ['cross', 'xxcross', '1st pair', '2nd/3rd pairs']);
assert.deepStrictEqual(StepNames.set({ cross: 'Cross', pair: 'F2L #', xcross: 'xcross', bad: 'x' }), { cross: 'Cross', pair: 'F2L #' });
assert.deepStrictEqual([StepNames.first(0), StepNames.first(1), StepNames.pair(1), StepNames.pair(2, 3)], ['Cross', 'xcross', 'F2L 1', 'F2L 2/3']); StepNames.set(null); assert.strictEqual(StepNames.pair(4), '4th pair');
console.log('solve history and step names pass');
