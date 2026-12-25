// The alg drill: how often cases come up (against the known odds), what comes next, what a repetition changes, the record.
const assert = require('assert'), fs = require('fs'), path = require('path'), J = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(J('facelet-cube.js')), require(J('alg-tools.js')));
const { Drill } = require(J('drill.js')), { Train } = (() => { Object.assign(global, require(J('random-state-scramble.js'))); return require(J('train.js')); })();
const D = path.join(__dirname, '..', 'data', 'algs'), R = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const odds = (set) => { const names = R(`${set}/names.json`).flat(), c = R(`${set}/all.2h.json`).c.map(x => Drill.chance(x[1])), sum = c.reduce((a, b) => a + b); return { sum, of: q => c[names.findIndex(n => q.test(n[0]))] / sum, c, names }; };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m}: ${a}, not ${b}`);
const pll = odds('pll'), oll = odds('oll');
// PLL: 1 in 18 for most, H and N 1 in 72, Z and E 1 in 36 (the solved one is no case)
near(pll.sum, 284, 'PLL'); for (const [q, n] of [[/\/h$/, 4], [/\/z$/, 8], [/\/e$/, 8], [/\/na$/, 4], [/\/t$/, 16], [/\/ga$/, 16]]) near(pll.of(q) * 284, n, String(q));
// OLL: 1 in 54, the symmetric ones less; with the solved one 216
near(oll.sum, 215, 'OLL'); for (const [q, n] of [[/oll-20$/, 1], [/oll-21$/, 2], [/oll-1$/, 2], [/oll-55$/, 2], [/oll-57$/, 2], [/oll-27$/, 4]]) near(oll.of(q) * 215, n, String(q));
// ZBLL, the PLLs among them: every last layer with oriented edges but the solved ones (4 turns of it)
assert.strictEqual(odds('zbll').sum, 7776 - 4);
assert.strictEqual(Drill.share('pll', ['oll', 'pll']), 1); assert.strictEqual(Drill.share('zbll', ['oll', 'pll', 'zbll']), 1 / 8); assert.strictEqual(Drill.share('zbll', ['zbls', 'zbll']), 1);

// a repetition: well done comes later and later, slow soon, missed after four others
const T = 1e12, good = (s, now, time = 1) => Drill.after(s, { ok: true, time, should: 1, now, count: 1 });
let s = good(null, T); assert.strictEqual(s.due - T, Drill.GAPS[1]); s = good(s, s.due); assert.strictEqual(s.due - T - Drill.GAPS[1], Drill.GAPS[2]); const early = good(s, T + 1e6); assert.strictEqual(early.level, s.level, 'too early to count');
assert.ok(good(s, s.due, 3).level < s.level); const miss = Drill.after(s, { ok: false, time: 1, should: 1, now: T, count: 10 }); assert.deepStrictEqual([miss.level, miss.back], [0, 14]);
assert.ok(Drill.loss(miss, 1) > Drill.loss(s, 1)); assert.ok(Drill.loss(good(null, T, 2), 1) > Drill.loss(good(null, T, 1.1), 1));

// a session with a solver who is slow at one case and misses another: both come back more, every case comes, none twice in a row
const run = (n, ids, play) => { const cases = ids.map(id => ({ id, chance: 4, should: 1 })), stats = {}, seen = [], rand = Train.seeded('drill'); let now = T; for (let i = 1; i <= n; i++) { const id = Drill.next(cases, stats, { now, count: i, recent: seen, rand }); if (ids.length > 1) assert.notStrictEqual(id, seen[seen.length - 1]); seen.push(id); stats[id] = Drill.after(stats[id], { ...play(id), should: 1, now, count: i }); now += 6000; } return seen; };
const ids = Array.from({ length: 57 }, (_, i) => `c${i}`), seen = run(300, ids, id => (id === 'c5' ? { ok: false, time: 1 } : id === 'c9' ? { ok: true, time: 2.5 } : { ok: true, time: 1 })), n = id => seen.filter(x => x === id).length;
assert.strictEqual(new Set(seen).size, 57, 'every case comes'); const often = ids.filter(x => x !== 'c5' && x !== 'c9').map(n); assert.ok(n('c5') > 20 && n('c5') > 3 * Math.max(...often), `missed ${n('c5')}, others up to ${Math.max(...often)}`);
assert.ok(n('c9') > 1.5 * Math.max(...often), `slow ${n('c9')}`);
{ const at = seen.map((x, i) => (x === 'c5' ? i : -1)).filter(i => i >= 0), gaps = at.slice(1).map((x, i) => x - at[i]); assert.ok(Math.max(...gaps) <= Drill.BACK + 1, `a missed case is back within ${Math.max(...gaps)}`); }
{ const z = run(400, Array.from({ length: 493 }, (_, i) => `z${i}`), id => ({ ok: id !== 'z7', time: 1 })), at = z.map((x, i) => (x === 'z7' ? i : -1)).filter(i => i >= 0); if (at.length > 1) assert.ok(at[1] - at[0] <= 5, 'also in a big set'); }
run(30, ['a', 'b'], () => ({ ok: true, time: 1 })); run(5, ['a'], () => ({ ok: false, time: 1 }));

// on the cube: which steps go together, and for every case of them a position that shows it, that its alg (then the next) solves
global.StepGoals = require(J('method-guide.js')).StepGoals;
assert.deepStrictEqual(Drill.chains(['oll', 'pll']), [['oll', 'pll']]); assert.deepStrictEqual(Drill.chains(['oll']), [['oll']]); assert.deepStrictEqual(Drill.chains(['oll', 'pll', 'coll', 'epll']).map(c => c.join()).sort(), ['coll,epll', 'oll,pll']); assert.deepStrictEqual(Drill.chains(['ocll', 'pll']), [['ocll', 'pll']]); assert.deepStrictEqual(Drill.chains(['zbls']), []);
{
  const rand = Train.seeded('cube'), whole = f => [0, 9, 18, 27, 36, 45].every(k => [...f.slice(k, k + 9)].every(c => c === f[k])), lists = {}, of = (s) => lists[s] = lists[s] || R(`${s}/all.2h.json`).c.map((x, i) => ({ id: R(`${s}/names.json`).flat()[i], state: x[1], alg: x[2] && x[2][0] && x[2][0][0] })).filter(x => x.alg);
  const views = s => ['', 'U', 'U2', "U'"].flatMap(u => [0, 1, 2, 3].map(b => [...AlgTools.recolour(u ? applyAlgorithm(s, u) : s, b)].join(''))), letters = f => [...f].map(c => 'URFDLB'['WRGYOB'.indexOf(c)]).join(''), shown = (g, s, f = letters(g)) => views(s).some(v => [...v].every((c, i) => c === '.' || c === f[i]));
  let made = 0;
  for (const chain of [['oll', 'pll'], ['coll', 'epll'], ['eoll', 'ocll', 'cpll', 'epll'], ['oll'], ['coll'], ['ollcp'], ['cll', 'ell'], ['cll'], ['cmll'], ['2gll'], ['pll'], ['eoll'], ['ocll'], ['cpll'], ['zbll']]) {
    const l = chain.map(of), n = Math.min(120, Math.max(...l.map(x => x.length)));
    for (let i = 0; i < n; i++) {
      const parts = l.map((x, k) => x[(i * (k ? 5 : 1)) % x.length]), s = Drill.solve(chain[chain.length - 1], parts.map(p => p.alg), rand); assert.ok(s, 'a position'); let f = s.face;
      parts.forEach((p, k) => { const seen = StepGoals.ROTATIONS.map(r => applyAlgorithm(f, r)); assert.ok(seen.some(x => shown(x, p.state)), `${chain} step ${k + 1}: shows ${p.id[0]}`); f = applyAlgorithm(f, `${s.pre[k]} ${p.alg} ${s.up[k]}`); });
      assert.ok(whole(applyAlgorithm(f, `${s.end} ${s.rest}`)), `${chain}: solved`); made++;
    }
  }
  console.log(`on the cube: ${made} positions show their cases and are solved by their algs`);
}

// look-alikes: the closest cases, those mixed up before them
{ const v = Drill.views('YYYYYYYYYGGGGGGGGG'.padEnd(54, 'R')); assert.ok(v.length > 4 && v.length <= 16); const l = [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ id: `d${n}`, n })), r = Drill.rivals([...l, { id: 'same', n: 0 }], { d8: 2 }, () => 0).map(x => x.id); assert.deepStrictEqual(r, ['d8', 'd1', 'd2']); }
// the time to reach the button is taken off, the same for every case
assert.strictEqual(Drill.reach([0.4]), 0.3); assert.ok(Math.abs(Drill.reach(Array.from({ length: 40 }, (_, i) => 0.3 + i / 100)) - 0.34) < 0.011); assert.strictEqual(Drill.reach(Array(20).fill(-0.2)), 0); assert.strictEqual(Drill.reach(Array(20).fill(5)), 0.7);
// kept, per hand
const mem = { v: {}, getItem: k => mem.v[k] || null, setItem: (k, v) => { mem.v[k] = v; } }, st = Drill.store(mem, 'k'), rep = { now: T, id: 'oll/oll-1', how: 'screen', rec: 0.5, turn: 1.2, alg: 'R U', shouldRec: 0.2, shouldTurn: 1 };
st.add({ ...rep, hand: '2h', ok: true }); st.add({ ...rep, hand: 'ohm', ok: false }); const again = Drill.store(mem, 'k'); assert.strictEqual(again.count, 2); assert.strictEqual(again.stats('2hm')['oll/oll-1'].level, 1); assert.strictEqual(again.stats('oh')['oll/oll-1'].back, 6); assert.strictEqual(again.data.reps.length, 2);
// met with the alg in view: asked after a few others, neither right nor missed; another alg for the case is new again
again.meet({ now: T, id: 'coll/a', hand: '2hm', alg: 'A' }); { const x = again.stats('2h')['coll/a']; assert.deepStrictEqual([x.n, x.oks.length, x.back], [0, 0, 7]); assert.deepStrictEqual([again.met('coll/a', '2h', 'A'), again.met('coll/a', '2h', 'B'), again.met('coll/a', 'oh', 'A'), again.met('oll/oll-1', '2h', 'R U')], [true, false, false, true]); }
again.add({ ...rep, id: 'coll/a', hand: '2h', alg: 'A', ok: true }); assert.deepStrictEqual(again.stats('2h')['coll/a'].oks, [1]); assert.strictEqual(again.stats('2h')['coll/a'].back, 0);
// the last turn: every sticker named tells the turn that finishes the cube, for every case of the sets that end it; an alg that leaves more has none
{
  const { CaseDiagram } = require(J('case-diagram.js')), U = ['', 'U', 'U2', "U'"]; let n = 0;
  for (const set of ['pll', 'epll', 'zbll', 'ell']) R(`${set}/all.oh.json`).c.forEach((c, i) => { const a = c[2][0]; if (!a) return; const q = i % 4, s = i % 3, f = applyAlgorithm([...CaseDiagram.toColours(c[1])].map(x => ('GOBR'.includes(x) ? 'GOBR'[('GOBR'.indexOf(x) + s) % 4] : x)).join(''), U[q]), t = [U[(a[1] + 4 - q) % 4], a[0]].filter(Boolean).join(' '), r = Drill.lastTurn(f, t); assert.ok(r && r.cues.length, `${set} ${i}`); for (const k of r.cues) assert.strictEqual(U[(k.home - k.to + 4) % 4], r.turn); n++; });
  assert.strictEqual(Drill.lastTurn(CaseDiagram.toColours(R('oll/all.2h.json').c[0][1]), "R U R'"), null); console.log(`last turn: ${n} cases`);
  const L = Drill.store({ getItem: () => null, setItem() {} }, 'x'), r = { id: 'pll/t@0', hand: '2h', alg: 'A', rec: 1, should: 2, ok: true, said: 'U' }; assert.ok(L.ring(r.id, 'A')); L.auf({ ...r, now: T, cued: true }); assert.ok(!L.ring(r.id, 'A') && L.ring(r.id, 'B')); assert.strictEqual(L.data.reps.length, 0); L.auf({ ...r, now: T, ok: false }); assert.ok(L.ring(r.id, 'A')); assert.strictEqual(L.data.reps.length, 1);
}

// on a cube: after a miss only that step is noted, the one before it was right
{ const m = { x: {}, getItem(k) { return this.x[k] ?? null; }, setItem(k, v) { this.x[k] = v; } }, d = Drill.store(m, 'd'), parts = [{ id: 'oll/1', alg: 'R', rec: 0.4, turn: 1 }, { id: 'pll/2', alg: 'U', rec: 0.5, turn: 1.5 }], done = bad => { const n = d.data.reps.length; d.solve({ now: 1.7e12 + n * 1e4, hand: '2h', time: 4, bad, parts }); return d.data.reps.slice(n).map(r => [r[1], r[6]]); };
  assert.deepStrictEqual([done(-1), done(1), done(0)], [[['oll/1', 1], ['pll/2', 1]], [['pll/2', 0]], [['oll/1', 0]]]); }
// where the time goes: the middle of the right answers without the taps, beside the quickest quarter; two sets kept apart; under ten answers nothing is said
{
  const reps = []; for (let i = 0; i < 20; i++) { reps.push([i, `zbll/a${i}@1`, '2h', 'corners', 0.5 + i * 0.05, 0, 1, '', 0, 0], [i, `zbll/a${i}@0`, '2h', 'edges', 0.8, 0, i % 5 ? 1 : 0, '', 0, 0], [i, `pll/b${i}`, '2h', 'corners', 9, 0, 1, '', 0, 0]); if (i < 9) reps.push([i, `zbll/a${i}@0`, '2h', 'auf', 1, 0, 1, '', 0, 0]); }
  const l = Drill.where(reps, '2h', id => id.startsWith('zbll/')); assert.deepStrictEqual(l.map(r => r.part), ['corners', 'edges']); assert.ok(Math.abs(l[0].time - 0.975) < 1e-9 && Math.abs(l[0].could - 0.75) < 1e-9); assert.ok(Math.abs(l[1].missed - 0.2) < 1e-9 && l[1].time === 0.8 && l[1].could === 0.8);
}
console.log(`drill passes: PLL and OLL odds right; in 300 repetitions the missed case came ${n('c5')} times, the slow one ${n('c9')}, others ${Math.min(...often)} to ${Math.max(...often)}`);
