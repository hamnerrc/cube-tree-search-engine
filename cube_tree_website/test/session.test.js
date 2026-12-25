// An answer of the alg drill taken out of the session: the repetitions, the memory of every case, mix-ups, rings and the count are what they would be
// had it never been given. Random sessions against the same ones done without it: in localStorage, in the larger store, after a reload, in two tabs.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'));
const { fakeIDB, fakeStorage } = require('./fake-idb.js'), { createProfileStore } = J('profile.js'), { Records: R } = J('records.js'), { Drill } = J('drill.js'), { Train } = (() => { Object.assign(global, J('random-state-scramble.js')); return J('train.js'); })();
const rand = Train.seeded('session'), upto = n => Math.floor(rand() * n), pick = l => l[upto(l.length)], D = 'cubetree.drill', sleep = ms => new Promise(r => setTimeout(r, ms));
const real = Date.now; let clock = 1.7e12; Date.now = () => clock;
const visit = (S, F) => { const tab = {}; tab.small = S.tab((k, v) => tab.r && tab.r.heard(k, v)); tab.r = R.create({ small: tab.small, idb: F && F.idb, Range: F && F.Range, profiles: createProfileStore(tab.small), patience: 1e8 }); return tab; };
const open = (tab) => { global.Records = { here: tab.r }; try { return Drill.store(tab.small, D); } finally { delete global.Records; } };
const quiet = async (F) => { for (let i = 0, was = -1; i < 20; i++) { if (F.steps !== was) i = 0; was = F.steps; await new Promise(r => setImmediate(r)); } };
const plain = x => JSON.parse(JSON.stringify(x)), sorted = x => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x === 0 ? 0 : x);
// (an empty list of mix-ups says the same as none)
const says = (d) => { const { reps, stats, mixed, prefs } = plain(d); return sorted({ reps, stats, mixed: Object.fromEntries(Object.entries(mixed).filter(([, v]) => Object.keys(v).length)), prefs }); };

const id = () => `oll/${upto(7)}`, sec = () => 0.2 + rand() * 2;
function some() {
  clock += 1000 + upto(4000);
  const hand = pick(['2h', '2h', 'oh', 'ohm']), now = clock, k = upto(9);
  if (k < 3) return ['add', { now, id: id(), hand, how: 'screen', rec: sec(), turn: sec(), ok: rand() < 0.8, alg: 'R', shouldRec: 0.4, shouldTurn: 1.1 }];
  if (k === 3) return ['solve', { now, hand, time: 2 + 3 * rand(), bad: pick([-1, -1, 0, 1]), parts: [{ id: id(), alg: 'R', rec: 0.4, turn: 1.1 }, { id: `pll/${upto(4)}`, alg: 'U', rec: 0.5, turn: 1.6 }] }];
  if (k === 4) return ['meet', { now, id: id(), hand, alg: 'R' }];
  if (k < 7) { const c = id(), d = id(); return ['look', { now, id: c, hand, rec: sec(), should: 0.4, pick: rand() < 0.6 || c === d ? '' : d }]; }
  return ['auf', { now, id: `${id()}@${upto(3)}`, hand, alg: pick(['R', 'L']), rec: sec(), ok: rand() < 0.7, said: 'U', cued: rand() < 0.3 }];
}
const changed = (k, r) => (k === 'add' ? { ok: !r.ok } : k === 'solve' ? { bad: r.bad === 0 ? -1 : 0 } : null);
// what it has to be: the same answers in a store of their own, without those that are out
function without(before, log) { const m = fakeStorage().tab(() => null); m.setItem(D, JSON.stringify(before)); const s = Drill.store(m, D); for (const x of log) if (!x.out) s[x.k](x.r); return says(s.data); }

(async () => {
  // n answers in these stores (tabs of one browser), some taken out, brought back or corrected on the way; settle: until every tab has heard
  async function session(stores, before, n, settle = async () => null, check = () => null) {
    const log = []; let outs = 0;
    for (let i = 0; i < n; i++) {
      const s = pick(stores), [k, r] = some(), tried = rand() < 0.05 ? 1 : 0; log.push({ k, r, key: s[k](tried ? { ...r, try: tried } : r), out: !!tried }); await settle();
      for (let more = upto(3); more; more--) {
        const x = pick(log.slice(-12)), t = pick(stores), w = rand();
        if (w < 0.5) { t.takeOut(x.key); x.out = true; outs++; } else if (w < 0.7) { t.bringBack(x.key); x.out = false; } else { const c = changed(x.k, x.r); if (c) { t.amend(x.key, c); Object.assign(x.r, c); } } await settle();
      }
      if (i % 20 === 19 || i === n - 1) { const want = without(before, log); for (const t of stores) { t.fresh(); const { tries, ...prefs } = t.data.prefs; assert.deepStrictEqual(says({ ...t.data, prefs }), want, `after ${i + 1}`); } await check(want); }
    }
    return { log, outs };
  }
  const fill = (n, sit) => { const m = fakeStorage().tab(() => null), s = Drill.store(m, D); for (let i = 0; i < n; i++) { const [k, r] = some(); s[k](r); } clock += sit; return JSON.parse(m.getItem(D) || '{"v":1,"reps":[],"stats":{"2h":{},"oh":{},"look":{},"auf":{}},"mixed":{},"prefs":{}}'); };
  let outs = 0;

  // ---- localStorage: one tab, two tabs, after a reload
  for (let round = 0; round < 40; round++) {
    const before = fill(pick([0, 5, 90]), 2 * 3600e3), S = fakeStorage(), m = [S.tab(() => null), S.tab(() => null)]; m[0].setItem(D, JSON.stringify(before));
    const stores = m.slice(0, 1 + round % 2).map(x => Drill.store(x, D)); const { log, outs: n } = await session(stores, before, 40); outs += n;
    const again = Drill.store(S.tab(() => null), D), { tries, ...prefs } = again.data.prefs; assert.deepStrictEqual(says({ ...again.data, prefs }), without(before, log), 'after a reload');
    // the list is still there, and goes on working
    assert.strictEqual(['screen', 'cube', 'look', 'auf'].reduce((s, how) => s + again.session(how).length, 0), 40); const x = log.find(y => !y.out); if (x) { again.takeOut(x.key); x.out = true; const { tries: t, ...p } = again.data.prefs; assert.deepStrictEqual(says({ ...again.data, prefs: p }), without(before, log), 'taken out after a reload'); }
  }
  // ---- the larger store, with a second tab; and what is kept there, read by a new visit
  for (let round = 0; round < 16; round++) {
    const before = fill(pick([0, 5, 90]), 2 * 3600e3), S = fakeStorage(), F = fakeIDB(); S.tab(() => null).setItem(D, JSON.stringify(before));
    const tabs = Array.from({ length: 1 + round % 2 }, () => visit(S, F)); for (const t of tabs) await t.r.need('drill'); assert.strictEqual(tabs[0].r.how, 'big'); const stores = tabs.map(open);
    const { log, outs: n } = await session(stores, before, 30, () => (tabs.length > 1 ? sleep(1) : null), async (want) => {
      for (const t of tabs) await t.r.settled(); await quiet(F); const c = visit(S, F); await c.r.need('drill'); const s = open(c), { tries, ...prefs } = s.data.prefs; assert.deepStrictEqual(says({ ...s.data, prefs }), want, 'read again'); c.r.close(); });
    outs += n; await quiet(F); const c = visit(S, F); await c.r.need('drill'); const s = open(c); assert.strictEqual(['screen', 'cube', 'look', 'auf'].reduce((q, how) => q + s.session(how).length, 0), 30);
    const x = log.find(y => !y.out); if (x) { s.takeOut(x.key); x.out = true; await sleep(1); for (const t of [s, ...stores]) { const { tries, ...prefs } = t.data.prefs; assert.deepStrictEqual(says({ ...t.data, prefs }), without(before, log), 'in every tab'); } }
    // the page closes before the larger store has it: the next visit does
    const y = log.find(z => !z.out && z.k === 'add'); if (y) { await quiet(F); F.trip(() => 'crash'); s.takeOut(y.key); y.out = true; await quiet(F); F.revive(); const v = visit(S, F); await v.r.need('drill'); const w = open(v), { tries, ...prefs } = w.data.prefs; assert.deepStrictEqual(says({ ...w.data, prefs }), without(before, log), 'the page was closed'); assert.ok(![...S.map.keys()].some(k => k.startsWith('cubetree.new.'))); }
  }
  // solves out of a file: the session is still there, for this tab, another one and the next visit; what was deleted among the solves stays deleted
  for (const before of [fill(0, 0), fill(90, 2 * 3600e3)]) {
    const S = fakeStorage(), F = fakeIDB(); S.tab(() => null).setItem(D, JSON.stringify(before)); const tabs = [visit(S, F), visit(S, F)]; for (const t of tabs) { await t.r.need('drill'); await t.r.need('solves'); } const stores = tabs.map(open), all = async (want, why) => { for (const t of tabs) await t.r.settled(); await sleep(1); await quiet(F); const c = visit(S, F); await c.r.need('drill'); for (const s of [...stores, open(c)]) { const { tries, ...prefs } = s.data.prefs; assert.deepStrictEqual(says({ ...s.data, prefs }), want, why); } return open(c); };
    const { log } = await session(stores, before, 12, () => sleep(1)), solve = (scramble, t) => ({ scramble, text: '', hand: '2h', t, result: 9 });
    assert.strictEqual(await tabs[0].r.add([solve('R', 5), solve('U', 6), solve('R', 7)]), 2); assert.strictEqual((await all(without(before, log), 'after the file')).session('screen').length, stores[0].session('screen').length);
    for (const s of [stores[1], stores[0]]) { const x = log.find(y => !y.out); if (x) { s.takeOut(x.key); x.out = true; await all(without(before, log), 'taken out after the file'); } }
    assert.strictEqual(await tabs[1].r.add([solve('F', 5), solve('U', 6)]), 1); const c = visit(S, F); await c.r.whole(); assert.deepStrictEqual(c.r.solves(c.small, 'cubetree.history').list().map(x => x.scramble), ['U', 'R', 'F']); await all(without(before, log), 'after a second file');
  }
  console.log(`56 random sessions, ${outs} answers taken out: as if they had never been given`);

  // ---- a long sitting: the oldest cannot be taken out any more, the others are right all the same
  {
    const m = fakeStorage().tab(() => null), s = Drill.store(m, D), log = []; for (let i = 0; i < 1000; i++) { const [k, r] = some(); log.push({ k, r, key: s[k](r), out: false }); if (i % 40 === 9) { const x = log[i - upto(9)]; s.takeOut(x.key); x.out = true; } }
    const none = { v: 1, reps: [], stats: {}, mixed: {}, prefs: {} }; assert.deepStrictEqual(says(s.data), without(none, log)); const n = ['screen', 'cube', 'look', 'auf'].reduce((q, how) => q + s.session(how).length, 0); assert.ok(n >= 300 && n <= 400, n); assert.strictEqual(s.takeOut(log[0].key), false);
    const t = real(); for (const x of log.slice(-150)) if (!x.out) { s.takeOut(x.key); x.out = true; } const ms = (real() - t) / 130; assert.deepStrictEqual(says(s.data), without(none, log)); console.log(`1,000 answers in one sitting: ${n} can be taken out, ${ms.toFixed(1)} ms each`);
    // all at once, and back
    const ids = s.session('screen').filter(x => !x.out).map(x => x.id); s.takeOut(...ids); for (const x of log) if (ids.includes(x.key)) x.out = true; assert.deepStrictEqual(says(s.data), without(none, log));
  }
  // ---- after a long pause a new sitting: what was done before stays
  {
    const m = fakeStorage().tab(() => null), s = Drill.store(m, D), a = () => { const x = some(); return ['add', { ...x[1], id: 'oll/1', hand: '2h', how: 'screen', rec: 1, turn: 1, ok: true, alg: 'R', shouldRec: 1, shouldTurn: 1 }]; }; s.add(a()[1]); assert.strictEqual(s.session('screen', '2h').length, 1); clock += 61 * 60e3; const was = says(s.data); s.open(); assert.strictEqual(s.session('screen', '2h').length, 0); assert.deepStrictEqual(says(s.data), was);
    s.add(a()[1]); clock += 61 * 60e3; const id2 = s.add(a()[1]); assert.deepStrictEqual(s.session('screen').map(x => x.id), [id2]); s.takeOut(id2); assert.strictEqual(s.data.reps.length, 2);
  }
  // ---- the first three of a drill never used before do not count, until one is told to
  {
    const m = fakeStorage().tab(() => null), s = Drill.store(m, D), one = () => ({ now: (clock += 3000), id: 'oll/1', hand: '2h', how: 'screen', rec: 1, turn: 1, ok: true, alg: 'R', shouldRec: 1, shouldTurn: 1, try: s.trying('screen') }), n = []; for (let i = 0; i < 5; i++) { n.push(s.trying('screen')); s.add(one()); }
    assert.deepStrictEqual(n, [1, 2, 3, 0, 0]); assert.strictEqual(s.data.reps.length, 2); assert.strictEqual(s.count, 2); assert.strictEqual(s.trying('look'), 1); const l = s.session('screen'); assert.deepStrictEqual(l.map(x => !!x.try), [false, false, true, true, true]); s.bringBack(l[4].id); assert.strictEqual(s.data.reps.length, 3); assert.ok(!s.session('screen')[4].try);
    // (who has used it before has no tries)
    const old = fakeStorage().tab(() => null); old.setItem(D, JSON.stringify({ v: 1, reps: [[1, 'oll/1', '2h', 'screen', 1, 1, 1, 'R', 0, 0]], stats: {}, mixed: {}, prefs: {} })); assert.strictEqual(Drill.store(old, D).trying('screen'), 0); assert.strictEqual(Drill.store(old, D).trying('auf'), 1);
  }
  // ---- steps and look-ahead: the records left are the ones that count, the level is the one the others lead to; in two tabs
  global.Ahead = J('ahead.js').Ahead;
  for (let round = 0; round < 60; round++) {
    const S = fakeStorage(), K = 'cubetree.train', tabs = [S.tab(() => null), S.tab(() => null)].map(m => Train.store(m, K)), steps = [], told = { '2h': [], oh: [] }; let from = { dark: 0, last: [] };
    if (round % 3) { for (let i = 0; i < 9; i++) from = Ahead.next(from, rand() < 0.8); tabs[0].pref('ahead', { '2h': from }); tabs[0].addStep({ t: (clock += 5), step: 'eo', hand: '2h', own: null, best: 1 }); clock += 2 * 3600e3; }
    const old = tabs[0].data.steps.slice(), check = () => { const s = Train.store(S.tab(() => null), K).data; assert.deepStrictEqual(s.steps, [...old, ...steps.filter(x => !x.out).map(x => x.r)]); for (const h of ['2h', 'oh']) assert.deepStrictEqual((s.prefs.ahead || {})[h] || { dark: 0, last: [] }, told[h].filter(x => !x.out).reduce((x, y) => Ahead.next(x, y.ok), h === '2h' ? from : { dark: 0, last: [] })); };
    for (let i = 0; i < 60; i++) {
      const s = pick(tabs), h = pick(['2h', 'oh']), l = told[h], w = rand(); clock += 1000 + upto(9000);
      if (w < 0.25) { const n = rand() < 0.1 ? 1 : 0, r = { t: clock, step: pick(['cross', 'fb']), hand: h, scramble: 'R', own: null, best: 1 }; steps.push({ id: s.addStep({ ...r }, n), r, out: !!n }); } else if (w < 0.5) { const ok = rand() < 0.7, n = rand() < 0.1 ? 1 : 0; l.push({ id: s.ahead.add(h, { t: clock, ok, pair: 'FR' }, n), ok, out: !!n }); }
      else if (w < 0.6 && steps.length) { const x = pick(steps); x.r = { ...x.r, own: 2, moves: 'U' }; s.addStep({ ...x.r }); } else if (w < 0.72 && steps.length) { const x = pick(steps); s.takeOut(x.id); x.out = true; } else if (w < 0.8 && steps.length) { const x = pick(steps); s.bringBack(x.id); x.out = false; }
      else if (w < 0.92 && l.length) { const x = pick(l); s.ahead.takeOut(h, x.id); x.out = true; } else if (l.length) { const x = pick(l); s.ahead.bringBack(h, x.id); x.out = false; }
      check();
    }
    const s = Train.store(S.tab(() => null), K); assert.deepStrictEqual(s.session('2h').map(x => [x.id, !!x.out]), steps.filter(x => x.r.hand === '2h').map(x => [x.id, x.out]).reverse()); assert.deepStrictEqual(s.ahead.session('oh').map(x => [x.id, !!x.out]), told.oh.map(x => [x.id, x.out]).reverse());
    const kept = s.data.steps.length, level = s.ahead.level('2h'); s.open(clock + 3601e3); check(); assert.strictEqual(s.session('2h').filter(x => x.out).length, 0); assert.strictEqual(s.ahead.session('2h').length, 0); assert.strictEqual(s.data.steps.length, kept); assert.deepStrictEqual(s.ahead.level('2h'), level);
  }
  console.log('session passes'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
