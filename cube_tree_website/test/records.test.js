// Solves and drills in the larger store: taken over from localStorage, broken off at every step of it, two tabs at once, a full store, none at all;
// profiles copied, merged and replaced as before; 50,000 solves and 200,000 repetitions.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'));
const { fakeIDB, fakeStorage } = require('./fake-idb.js'), reference = require('./merge-reference.js');
const { createProfileStore } = J('profile.js'), { Records: R } = J('records.js'), { ProfileCopy } = J('profile-copy.js'), { SolveHistory } = J('solve-history.js'), { Drill } = J('drill.js');
const H = 'cubetree.history', G = 'cubetree.gone', D = 'cubetree.drill';
let seed = 7; const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, pick = l => l[Math.floor(rand() * l.length)], upto = n => Math.floor(rand() * n);
const M = ['R', 'U', "R'", "U'", 'F', 'L2', 'D', "B'"], moves = n => Array.from({ length: n }, () => pick(M)).join(' '), T0 = 1.7e12, json = JSON.stringify, sleep = ms => new Promise(r => setTimeout(r, ms));
const real = Date.now; let tick = T0 + 1e9; Date.now = () => (tick += 1 + upto(50));
// what a profile has, as localStorage holds it. ids: few, so that two profiles meet
function someSolves(n, pool = null, t = T0) { const seen = new Set(), l = []; for (let i = 0; i < n; i++) { const scramble = pool ? pick(pool) : moves(20); if (seen.has(scramble)) continue; seen.add(scramble); l.push({ t: (t += 1 + upto(1e6)), scramble, text: `${moves(6)} // cross\n${moves(8)}`, hand: pick(['2h', 'oh']), ...(rand() < 0.3 ? { method: 'Roux' } : {}), ...(rand() < 0.3 ? { title: 'é “x”', result: 1 + upto(20) } : {}), ...(rand() < 0.3 ? { m: t + upto(1e8) } : {}) }); } return l.reverse(); }
function someDrill(n, t = T0) {
  const d = { v: 1, reps: [], stats: { '2h': {}, oh: {}, look: {}, auf: {} }, mixed: {}, prefs: { count: n, how: pick(['look', 'screen']), scope: 'mine' } };
  for (let i = 0; i < n; i++) { const id = `oll/${upto(12)}`, h = pick(['2h', 'oh']), how = pick(['screen', 'cube', 'look', 'auf']), of = how === 'look' || how === 'auf' ? how : h; d.reps.push([(t += 1 + upto(1e6)), id, h, how, upto(300) / 100, upto(300) / 100, upto(2), 'R U', 0.1, 0.2]); d.stats[of][id] = { n: 1 + upto(9), level: 1, due: t, back: pick([0, n + 3]), times: [1.2], oks: [1, 0], alg: 'R U' }; }
  if (n > 5) d.mixed['oll/1'] = { 'oll/2': 2, 'oll/3': 1 };
  return d;
}
const visit = (S, F, more = {}) => { const said = [], tab = { said }; tab.small = S.tab((k, v) => tab.r && tab.r.heard(k, v)); tab.profiles = createProfileStore(tab.small); tab.r = R.create({ small: tab.small, idb: F && F.idb, Range: F && F.Range, say: k => said.push(k), profiles: tab.profiles, patience: 1e8, ...more }); return tab; };
const as = (tab, f) => { global.Records = { here: tab.r }; try { return f(); } finally { delete global.Records; } };
const solvesOf = (tab, id = '') => as(tab, () => SolveHistory.open(tab.small, id ? `${H}:${id}` : H)), drillOf = (tab, id = '') => as(tab, () => Drill.store(tab.small, id ? `${D}:${id}` : D));
const rep = (id, x = {}) => ({ now: Date.now(), id, hand: '2h', how: 'screen', rec: 0.8, turn: 1.4, ok: true, alg: 'R', shouldRec: 0.6, shouldTurn: 1.2, ...x });
// until it is broken off, or has nothing left to do
const quiet = async (F) => { for (let i = 0, was = -1; i < 30 && !F.dead; i++) { if (F.steps !== was) i = 0; was = F.steps; await new Promise(r => setImmediate(r)); } };
const sorted = x => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x === 0 ? 0 : x);
const data = b => Object.fromEntries(Object.entries(b.data).map(([k, v]) => [k, sorted(JSON.parse(v))]));

(async () => {
  // ---- taken over, and the old copy left alone
  const old = { [H]: json(someSolves(25)), [G]: json({ 'F D': T0 + 5 }), [D]: json(someDrill(1200)) }, fill = (S, o) => { const t = S.tab(); for (const [k, v] of Object.entries(o)) t.setItem(k, v); };
  const whole = async (tab, want = old) => { await tab.r.need('solves'); await tab.r.need('drill'); assert.strictEqual(tab.r.how, 'big'); assert.deepStrictEqual(solvesOf(tab).list(), JSON.parse(want[H])); assert.deepStrictEqual(solvesOf(tab).gone(), JSON.parse(want[G])); assert.deepStrictEqual(sorted(drillOf(tab).data), sorted(JSON.parse(want[D]))); };
  const kept = (S, o = old) => { for (const [k, v] of Object.entries(o)) assert.strictEqual(S.map.get(k), v, `${k} is as it was`); assert.ok(![...S.map.keys()].some(k => k.startsWith('cubetree.new.')), 'no line left'); };
  let S = fakeStorage(), F = fakeIDB(); fill(S, old); let a = visit(S, F); F.trip(() => null); await a.r.need(''); const steps = F.steps; await whole(a); kept(S); assert.strictEqual(JSON.parse(S.map.get('cubetree.moved')).solves, JSON.parse(old[H]).length); assert.ok(JSON.parse(S.map.get('cubetree.moved')).t > T0);
  F.revive(); await whole(visit(S, F)); console.log(`taken over in ${steps} steps`);

  // ---- broken off at every step, then once more somewhere else: the next visit has everything
  for (let k = 1; k <= steps + 2; k++) {
    S = fakeStorage(); F = fakeIDB(); fill(S, old);
    F.trip(n => (n === k ? 'crash' : null)); visit(S, F).r.start(); await quiet(F);
    F.revive(); const again = 1 + upto(steps); F.trip(n => (n === again ? 'crash' : null)); visit(S, F).r.start(); await quiet(F);
    F.revive(); const c = visit(S, F); await whole(c); kept(S);
  }
  // ---- no room at any of the writes: this visit goes on with the old lists, a later one takes them over
  for (let k = 2; k < steps; k += 3) {
    S = fakeStorage(); F = fakeIDB(); fill(S, old); let hit = false; F.trip((n, what) => { if (n >= k && what === 'put') hit = true; return n >= k ? 'quota' : null; }); const b = visit(S, F); await b.r.need('solves'); assert.strictEqual(b.r.how, hit ? 'old' : 'big');
    if (b.r.how === 'old') { assert.deepStrictEqual(solvesOf(b).list(), JSON.parse(old[H])); solvesOf(b).save('R2 F', 'F R2', '2h'); assert.strictEqual(JSON.parse(S.map.get(H))[0].scramble, 'R2 F'); }
    F.revive(); const c = visit(S, F); await c.r.need('solves'); assert.strictEqual(c.r.how, 'big'); assert.strictEqual(solvesOf(c).list().length, JSON.parse(S.map.get(H)).length);
  }
  console.log('broken off at every step: nothing lost');

  // ---- the same things done in both stores give the same
  S = fakeStorage(); F = fakeIDB(); a = visit(S, F); await a.r.need('solves'); await a.r.need('drill'); const P = fakeStorage().tab(), pool = Array.from({ length: 25 }, () => moves(5));
  const x = [solvesOf(a), SolveHistory.open(P, H)], y = [drillOf(a), Drill.store(P, D)];
  for (let i = 0; i < 900; i++) {
    const t = Date.now(), s = pick(pool), text = pick(['', 'R U // a', "R U' ", 'F']), hand = pick(['2h', 'oh']), more = pick([{}, { title: 'x', result: 9 }]), method = pick(['', 'Roux']), was = Date.now;
    Date.now = () => t; if (rand() < 0.1) x.forEach(h => h.remove(s)); else x.forEach(h => h.save(s, text, hand, t, method, more));
    const id = `pll/${upto(9)}`, id2 = `pll/${10 + upto(9)}`, ok = rand() < 0.7, k = upto(6), r = rand();
    for (const d of y) { if (k < 2) d.add(rep(id, { now: t, ok, rec: r })); else if (k === 2) d.look({ now: t, id, hand, rec: r, should: 0.5, pick: ok ? '' : id2 }); else if (k === 3) d.auf({ now: t, id, hand, alg: 'R', rec: r, should: 0.5, ok, said: 'U', cued: r < 0.3 }); else if (k === 4) d.meet({ now: t, id, hand, alg: 'R' }); else d.pref('scope', `s${i % 3}`); }
    Date.now = was;
    if (i % 90 === 0) await sleep(1);
  }
  const once = async (tab) => { assert.deepStrictEqual(solvesOf(tab).list(), x[1].list()); assert.deepStrictEqual(sorted(solvesOf(tab).gone()), sorted(x[1].gone())); assert.deepStrictEqual(sorted(drillOf(tab).data), sorted(JSON.parse(P.getItem(D)))); };
  await once(a); await a.r.settled(); await quiet(F); F.revive(); let b = visit(S, F); await b.r.need('solves'); await b.r.need('drill'); await once(b); assert.strictEqual(S.map.get(H), undefined); console.log('writing, changing, deleting, drilling: the same as before');

  // ---- two tabs at once, both new here
  S = fakeStorage(); F = fakeIDB(); fill(S, old); a = visit(S, F); b = visit(S, F); await Promise.all([a, b].flatMap(t => [t.r.need('solves'), t.r.need('drill')])); const dr = [drillOf(a), drillOf(b)];
  for (let i = 0; i < 150; i++) { solvesOf(a).save(`A${i}`, 'R', '2h'); solvesOf(b).save(`B${i}`, 'U', 'oh'); dr[0].add(rep('oll/1')); dr[1].add(rep(`oll/${i % 5 + 2}`, { ok: false })); if (i % 9 === 0) await sleep(1); if (i === 80) { solvesOf(a).remove('B10'); solvesOf(b).save('A20', '', '2h'); solvesOf(b).save('A30', 'R // better', '2h'); } }
  await quiet(F); const n = JSON.parse(old[H]).length + 298; assert.strictEqual(solvesOf(a).list().length, n); assert.deepStrictEqual(sorted(solvesOf(a).list()).map(s => s.scramble).sort(), solvesOf(b).list().map(s => s.scramble).sort()); assert.strictEqual(dr[0].count, 1500); assert.strictEqual(dr[1].count, 1500); assert.deepStrictEqual(sorted(dr[0].data.stats), sorted(dr[1].data.stats));
  F.revive(); let c = visit(S, F); await c.r.need('solves'); await c.r.need('drill'); let l = solvesOf(c).list(); assert.strictEqual(l.length, n); assert.ok(!l.some(s => s.scramble === 'B10' || s.scramble === 'A20') && l.find(s => s.scramble === 'A30').text === 'R // better'); assert.strictEqual(drillOf(c).data.reps.length, 1500); assert.strictEqual(drillOf(c).data.stats['2h']['oll/1'].oks.length, 8); kept(S); console.log('two tabs: 300 solves and 300 drills, none overwritten');

  // ---- the page closes the instant something is written; also before the store has opened at all
  for (const early of [false, true]) {
    F.revive(); a = visit(S, F); if (!early) { await a.r.need('solves'); await a.r.need('drill'); } const was = l.length; F.trip(() => 'crash'); solvesOf(a).save(`last ${early}`, 'R', '2h'); if (!early) drillOf(a).add(rep('oll/1')); assert.ok([...S.map.keys()].some(k => k.startsWith('cubetree.new.')));
    await quiet(F); F.revive(); b = visit(S, F); await b.r.need('solves'); await b.r.need('drill'); l = solvesOf(b).list(); assert.strictEqual(l.length, was + 1); assert.strictEqual(l[0].scramble, `last ${early}`); if (!early) assert.strictEqual(drillOf(b).data.reps.length, 1501); await quiet(F); kept(S);
  }
  // (a line that was written already does nothing twice, and does not bring back what was deleted since)
  F.revive(); a = visit(S, F); await a.r.need('solves'); const op = { p: '', k: 'solve', scramble: 'A1', text: 'older', hand: '2h', t: T0, o: 5 }; S.map.set('cubetree.new.a.1', json(op)); S.map.set('cubetree.new.a.2', json({ ...op, scramble: 'B10' })); S.map.set('cubetree.new.a.3', '{broken'); await quiet(F); F.revive(); b = visit(S, F); await b.r.need('solves'); assert.strictEqual(solvesOf(b).list().find(s => s.scramble === 'A1').text, 'R'); assert.ok(!solvesOf(b).list().some(s => s.scramble === 'B10')); kept(S);

  // ---- a tab still open with an older version of the site writes into the old list: added here, nothing taken away, deleted there is deleted
  const before = l.length, h = SolveHistory.open(S.tab(), H), od = Drill.store(S.tab(), D); h.save('from an old tab', 'R', '2h'); const goes = h.list()[7].scramble; h.remove(goes); od.add(rep('zbll/1')); await quiet(F); F.revive(); b = visit(S, F); await b.r.need('solves'); await b.r.need('drill'); l = solvesOf(b).list(); assert.strictEqual(l.length, before); assert.ok(l.some(s => s.scramble === 'from an old tab') && !l.some(s => s.scramble === goes) && l.some(s => s.scramble === 'A3')); assert.strictEqual(drillOf(b).data.reps.length, 1502); assert.strictEqual(drillOf(b).data.stats['2h']['zbll/1'].n, 1);

  // ---- the browser has thrown the larger store away: the old copy is there. It does not open: the same, and it is said
  F.revive(); F.wipe(); b = visit(S, F); await b.r.need('solves'); assert.strictEqual(b.r.how, 'big'); assert.ok(solvesOf(b).list().some(s => s.scramble === 'from an old tab'));
  F.revive(); F.broken = true; b = visit(S, F); await b.r.need('solves'); await b.r.need('drill'); assert.strictEqual(b.r.how, 'old'); assert.deepStrictEqual(b.said, ['store.away']); solvesOf(b).save('meanwhile', 'R', '2h'); F.broken = false; F.revive(); b = visit(S, F); await b.r.need('solves'); assert.strictEqual(solvesOf(b).list()[0].scramble, 'meanwhile');
  F.revive(); F.trip(() => 'crash'); b = visit(S, F, { patience: 30 }); await b.r.need('solves'); assert.strictEqual(b.r.how, 'old'); console.log('an old tab, a lost store, one that does not open or never answers');

  // ---- no room: in the larger store only (the lines stay and are taken in later), in both (it is said)
  S = fakeStorage(); F = fakeIDB(); a = visit(S, F); await a.r.need('solves'); await a.r.need('drill'); F.trip(() => 'quota'); solvesOf(a).save('one', 'R', '2h'); await quiet(F); assert.deepStrictEqual(a.said, []); assert.strictEqual([...S.map.keys()].filter(k => k.startsWith('cubetree.new.')).length, 1); assert.strictEqual(solvesOf(a).list().length, 1);
  S.limit = S.size; solvesOf(a).save('two', 'R', '2h'); drillOf(a).add(rep('oll/1')); await quiet(F); assert.ok(a.said.length && a.said.every(k => k === 'store.full')); assert.strictEqual(solvesOf(a).list().length, 2); F.trip(() => null); solvesOf(a).save('three', 'R', '2h'); await quiet(F); F.revive(); b = visit(S, F); await b.r.need('solves'); await b.r.need('drill'); assert.strictEqual(solvesOf(b).list().length, 3, 'written once there is room again'); assert.strictEqual(drillOf(b).data.reps.length, 1);

  // ---- without IndexedDB: letter for letter what was written before
  S = fakeStorage(); fill(S, old); a = visit(S, null); await a.r.need('solves'); await a.r.need('drill'); assert.strictEqual(a.r.how, 'old'); assert.deepStrictEqual(solvesOf(a).list(), JSON.parse(old[H])); solvesOf(a).save('X', 'R', '2h', 5); assert.strictEqual(S.map.get(H), json([{ t: 5, scramble: 'X', text: 'R', hand: '2h' }, ...JSON.parse(old[H])])); const ds = drillOf(a); ds.pref('how', 'cube'); assert.strictEqual(S.map.get(D), json({ ...JSON.parse(old[D]), prefs: { ...JSON.parse(old[D]).prefs, how: 'cube' } }));
  S.limit = S.size + 50; const last = solvesOf(a); global.Records = { here: a.r }; ds.add(rep('oll/1')); ds.add(rep('oll/1')); last.save('Y', moves(40), '2h'); delete global.Records; assert.ok(a.said.includes('store.full') && a.said.includes('store.oldest'));

  // ---- profiles copied, merged, replaced, undone: as before the larger store, on random ones
  let met = 0;
  for (let i = 0; i < 60; i++) {
    const few = Array.from({ length: 30 }, () => moves(4)), some = () => ({ ...(rand() < 0.9 ? { [H]: json(someSolves(upto(25), few, T0 + upto(1e7))) } : {}), ...(rand() < 0.6 ? { [G]: json(Object.fromEntries(few.slice(0, upto(6)).map(s => [s, T0 + upto(3e7)]))) } : {}), ...(rand() < 0.9 ? { [D]: json(someDrill(upto(60), T0 + upto(1e7))) } : {}), ...(rand() < 0.5 ? { 'cubetree.train': json({ steps: [{ t: T0 + upto(5), step: 'cross', hand: '2h', own: 1 }], prefs: {} }) } : {}) });
    const make = (F1) => { const s = fakeStorage(), t = visit(s, F1); return { s, t, p: t.profiles.create({ name: 'n', onboarded: true, answers: { speed: 9 } }) }; }, one = some(), two = some();
    if (one[D] && two[D] && rand() < 0.5) { const d = JSON.parse(two[D]); d.reps = [...JSON.parse(one[D]).reps.slice(0, 9), ...d.reps].sort((p, q) => p[0] - q[0]); two[D] = json(d); }
    const put = (z, o) => { for (const [k, v] of Object.entries(o)) z.s.tab().setItem(`${k}:${z.p.id}`, v); }, A = [make(null), make(fakeIDB())], C = [make(null), make(fakeIDB())];
    for (const z of A) put(z, one); for (const z of C) put(z, two);
    A[1].p.uid = A[0].p.uid;
    const [oa, na] = [A[0].t.profiles.bundle(A[0].p.id), await A[1].t.r.bundle(A[1].p.id)], [oc, nc] = [C[0].t.profiles.bundle(C[0].p.id), await C[1].t.r.bundle(C[1].p.id)], clean = b => Object.fromEntries(Object.entries(data(b)).filter(([k, v]) => k === D || !(Array.isArray(v) ? !v.length : !Object.keys(v).length)));
    const drillsOnly = (o) => { if (o[D] && !o[D].reps.length && !Object.values(o[D].stats).some(s => Object.keys(s).length)) delete o[D].mixed; return o; };
    assert.deepStrictEqual(drillsOnly(clean(na)), drillsOnly(clean(oa)), 'a copy holds the same');
    const was = Date.now; Date.now = () => T0 + 9e9; const m0 = reference(oa, oc), m1 = ProfileCopy.merge(na, nc, A[1].t.r.most()), link = await ProfileCopy.unpack(await ProfileCopy.pack(m1.bundle)); Date.now = was;
    assert.deepStrictEqual(m1.changes, m0.changes); assert.deepStrictEqual(drillsOnly(clean(m1.bundle)), drillsOnly(clean(m0.bundle))); assert.deepStrictEqual(link, m1.bundle); if (m0.changes.solves || m0.changes.reps) met++;
    // put in place: the same in both; then undone
    for (const [into, from] of [[m0.bundle, m1.bundle], [oc, nc], [oa, na]]) {
      assert.ok(A[0].t.profiles.restore(into, A[0].p.id)); assert.ok(await A[1].t.r.restore(from, A[1].p.id)); const now = await A[1].t.r.bundle(A[1].p.id); assert.deepStrictEqual(drillsOnly(clean(now)), drillsOnly(clean(A[0].t.profiles.bundle(A[0].p.id)))); await A[1].t.r.need('solves'); assert.deepStrictEqual(solvesOf(A[1].t, A[1].p.id).list(), SolveHistory.open(A[0].t.small, `${H}:${A[0].p.id}`).list());
    }
    for (const [k, v] of Object.entries(one)) if (k !== 'cubetree.train') assert.strictEqual(A[1].s.map.get(`${k}:${A[1].p.id}`), v, 'the old copy is as it was');
    // as a second profile, and gone again with everything
    const q = await A[1].t.r.restore(nc); assert.deepStrictEqual(clean(await A[1].t.r.bundle(q.id)), clean(nc)); await A[1].t.r.remove(q.id); assert.ok(![...A[1].s.map.keys()].some(k => k.includes(q.id))); assert.strictEqual(await A[1].t.r.bundle(q.id), null);
  }
  assert.ok(met > 30); console.log('60 random profiles copied, merged, replaced, undone: as before');

  // ---- years of it
  Date.now = real; S = fakeStorage(5e6); F = fakeIDB(); a = visit(S, F); const p = a.profiles.create({ name: 'y', onboarded: true }), years = someSolves(50000), reps = someDrill(200000), stamp = () => performance.now();
  let t = stamp(); assert.ok(await a.r.restore({ profile: { name: 'y' }, data: { [H]: json(years), [D]: json(reps) } }, p.id)); const t1 = stamp() - t; F.revive(); b = visit(S, F); t = stamp(); await b.r.need('solves'); await b.r.need('drill'); const t2 = stamp() - t; assert.strictEqual(solvesOf(b, p.id).list().length, 2000); assert.deepStrictEqual(solvesOf(b, p.id).list(), years.slice(0, 2000)); assert.deepStrictEqual(drillOf(b, p.id).data.reps, reps.reps.slice(-8000));
  // (one from long ago, not read yet: changed, not doubled)
  const long = years[40000]; solvesOf(b, p.id).save(long.scramble, 'R // again', '2h'); solvesOf(b, p.id).save(years[30000].scramble, '', '2h'); solvesOf(b, p.id).save('new one', 'R', '2h'); drillOf(b, p.id).add(rep('oll/1')); await quiet(F); await b.r.whole(); l = solvesOf(b, p.id).list(); assert.strictEqual(l.length, 50000); assert.strictEqual(l[0].scramble, 'new one'); assert.ok(l.find(s => s.scramble === long.scramble).text === 'R // again' && !l.some(s => s.scramble === years[30000].scramble));
  const all = await b.r.bundle(p.id); assert.strictEqual(JSON.parse(all.data[D]).reps.length, 200001); assert.deepStrictEqual(JSON.parse(all.data[D]).reps.slice(0, 200000), reps.reps); assert.ok(S.size < 5000, 'nothing of it in localStorage'); const packed = await ProfileCopy.unpack(await ProfileCopy.pack(all)); assert.strictEqual(JSON.parse(packed.data[H]).length, 50000);
  console.log(`50,000 solves and 200,000 repetitions (${Math.round(json(all).length / 1e6)} MB): put in place in ${Math.round(t1)} ms, the newest read in ${Math.round(t2)} ms (in the stand-in)`);
  console.log('records passes'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
