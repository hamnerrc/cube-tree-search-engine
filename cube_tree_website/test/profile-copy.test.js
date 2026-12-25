// A profile on two devices: the whole of it in a link, and two copies put together.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'));
const { createProfileStore, memoryStorage } = J('profile.js'), { ProfileCopy: P } = J('profile-copy.js'), { SolveHistory } = J('solve-history.js'), { Drill } = J('drill.js'), { Train } = J('train.js');
const real = Date.now; let now = 1.7e12; Date.now = () => (now += 1000);
const device = () => { const m = memoryStorage(), s = createProfileStore(m); return { m, s, k: b => s.key(b), history: () => SolveHistory.open(m, s.key('cubetree.history')), drill: () => Drill.store(m, s.key('cubetree.drill')), train: () => Train.store(m, s.key('cubetree.train')) }; };
const rep = (id, ok = true, hand = '2h') => ({ now: Date.now(), id, hand, how: 'screen', rec: 0.8, turn: 1.4, ok, alg: 'R', shouldRec: 0.6, shouldTurn: 1.2, should: 1.8, count: 0 });
(async () => {
  const A = device(), a = A.s.create({ name: 'Zoë', onboarded: true, answers: { speed: 11, colours: ['white'] } });
  A.s.setMark(a.id, ['oll/1', 'oll/2'], 'known'); A.s.setMainAlg(a.id, 'oll/1', 'A'); A.s.setOwnAlgs(a.id, 'oll/3', [{ alg: 'mine' }]); A.m.setItem(A.k('cubetree.view'), '{"x":1}');
  A.history().save('R U', "U' R'", '2h'); A.history().save('F', "F'", 'oh'); A.drill().add(rep('oll/1')); A.drill().add(rep('oll/2', false)); A.train().addStep({ t: Date.now(), step: 'cross', hand: '2h', own: 1 });
  // the whole profile through a link, as a new profile elsewhere
  const link = `https://x/index.html${await P.pack(A.s.bundle(a.id))}`, B = device(), b = B.s.restore(await P.unpack(link));
  assert.deepStrictEqual(B.s.algs(b.id), A.s.algs(a.id)); assert.strictEqual(b.uid, a.uid); assert.deepStrictEqual(B.history().list(), A.history().list()); assert.deepStrictEqual(B.drill().data, A.drill().data); assert.deepStrictEqual(B.train().data, A.train().data); assert.strictEqual(B.m.getItem(B.k('cubetree.view')), '{"x":1}');
  assert.deepStrictEqual(P.holds(B.s.bundle(b.id)), { algs: 3, solves: 2, reps: 2, steps: 1 });
  // nothing changed since: nothing to do, either way
  const none = { settings: 0, algs: 0, solves: 0, gone: 0, reps: 0, steps: 0 }, plain = x => { const { saved, ...r } = x; return JSON.parse(JSON.stringify(r)); };
  let m = P.merge(A.s.bundle(a.id), B.s.bundle(b.id)); assert.deepStrictEqual(m.changes, none); assert.deepStrictEqual(plain(m.bundle).data, plain(A.s.bundle(a.id)).data); assert.deepStrictEqual(m.bundle.profile.algs, A.s.bundle(a.id).profile.algs);
  // both go on
  A.s.update(a.id, { answers: { speed: 10 } }); B.s.update(b.id, { answers: { speed: 9 }, prefs: { theme: 'dark' } });            // the later one: 9
  B.s.setMark(b.id, 'oll/1', 'learning'); A.s.setMark(a.id, 'oll/2', ''); B.s.setMark(b.id, 'pll/1', 'known'); A.s.setMainAlg(a.id, 'pll/2', 'P');
  A.history().save('D', "D'", '2h'); B.history().save('L', "L'", '2h'); B.history().save('R U', "U' R' // better", '2h'); A.history().remove('F');
  A.drill().add(rep('oll/1')); B.drill().add(rep('pll/1')); B.drill().add(rep('oll/2')); B.train().addStep({ t: Date.now(), step: 'cross', hand: '2h', own: 2 });
  const before = A.s.bundle(a.id); m = P.merge(before, B.s.bundle(b.id)); assert.deepStrictEqual(m.changes, { settings: 2, algs: 2, solves: 2, gone: 0, reps: 2, steps: 1 });
  const w = P.merge(B.s.bundle(b.id), before); assert.deepStrictEqual(w.changes, { settings: 0, algs: 2, solves: 1, gone: 1, reps: 1, steps: 0 });
  for (const x of [m, w]) {  // the same whichever way round
    const q = x.bundle.profile, algs = q.algs, d = JSON.parse(x.bundle.data['cubetree.drill']), l = JSON.parse(x.bundle.data['cubetree.history']);
    assert.strictEqual(q.answers.speed, 9); assert.strictEqual(q.prefs.theme, 'dark'); assert.deepStrictEqual([algs.learning, algs.known], [{ 'oll/1': true }, { 'pll/1': true }]); assert.deepStrictEqual(algs.main, { 'oll/1': ['A'], 'pll/2': ['P'] }); assert.deepStrictEqual(algs.own, { 'oll/3': [{ alg: 'mine' }] });
    assert.deepStrictEqual(l.map(s => s.scramble), ['L', 'D', 'R U']); assert.ok(l[2].text.includes('better')); assert.strictEqual(d.reps.length, 5); assert.ok(d.reps.every((r, i) => !i || r[0] >= d.reps[i - 1][0]));
    assert.strictEqual(d.stats['2h']['oll/2'].oks.join(), '0,1', 'the memory of the copy it was done on last'); assert.strictEqual(d.stats['2h']['oll/1'].n, 2);
  }
  assert.deepStrictEqual(m.bundle.data['cubetree.history'], w.bundle.data['cubetree.history']);
  // put in place, and merged once more: nothing left to do
  A.s.restore(m.bundle, a.id); assert.strictEqual(A.s.list().length, 1); assert.deepStrictEqual(P.merge(A.s.bundle(a.id), B.s.bundle(b.id)).changes, none); assert.strictEqual(A.history().list().length, 3);
  A.s.restore(before, a.id); assert.deepStrictEqual(plain(A.s.bundle(a.id)), plain(before), 'undone');
  // profiles from before changes were timed: what only one has is kept, own algs of both
  const old = (algs, answers) => ({ v: 1, profile: { name: 'x', answers, prefs: {}, algs }, data: {} });
  m = P.merge(old({ main: { a: ['1'] }, known: { a: true }, own: { a: [{ alg: 'p' }] } }, { speed: 8 }), old({ main: { b: ['2'] }, own: { a: [{ alg: 'q' }] } }, { speed: 7, hands: '2h' })); assert.deepStrictEqual(m.bundle.profile.algs, { main: { a: ['1'], b: ['2'] }, oneHand: {}, known: { a: true }, learning: {}, perAlg: {}, own: { a: [{ alg: 'p' }, { alg: 'q' }] } }); assert.deepStrictEqual(m.bundle.profile.answers, { speed: 8, hands: '2h' });
  // a main alg for one hand comes along, whichever copy has it
  m = P.merge(old({ main: { a: ['1'] }, oneHand: { a: ['3'] } }, {}), old({ main: { a: ['1'] }, oneHand: { b: ['4'] } }, {})); assert.deepStrictEqual(m.bundle.profile.algs.oneHand, { a: ['3'], b: ['4'] });
  // steps out of own solves: of both, the one that is further on
  { const e = (scramble, stage) => ({ scramble, hold: '', hand: '2h', lost: 1, stage, due: stage }), c = own => ({ v: 1, profile: { name: 'x', answers: {}, prefs: {}, algs: {} }, data: { 'cubetree.train': JSON.stringify({ steps: [], prefs: own ? { own } : {} }) } }), of = x => (JSON.parse(x.bundle.data['cubetree.train']).prefs.own || []).map(y => [y.scramble, y.stage]);
    assert.deepStrictEqual(of(P.merge(c([e('R', 0)]), c([e('R', 2), e('U', 1)]))), [['R', 2], ['U', 1]]); assert.deepStrictEqual(of(P.merge(c(null), c(null))), []); }
  // a code from before; not ours, damaged
  const code = Buffer.from(JSON.stringify(old({ known: { z: true } }, { speed: 6 }))).toString('base64'); assert.strictEqual((await P.unpack(code)).profile.answers.speed, 6); assert.ok(createProfileStore(memoryStorage()).importCode(code));
  for (const t of ['', 'hello', link.slice(0, -30), '#profile=', '#profile=1', null, Buffer.from('{"a":1}').toString('base64'), '[]']) assert.strictEqual(await P.unpack(t), null, String(t).slice(0, 30));
  // everything of a deleted profile goes
  A.s.remove(a.id); for (const k of ['history', 'gone', 'drill', 'train', 'view']) assert.strictEqual(A.m.getItem(`cubetree.${k}:${a.id}`), null, k);
  // a full profile: how long the link gets, how long it takes
  Date.now = real; const C = device(), c = C.s.create({ name: 'c', onboarded: true }), D = C.drill(), M = ['R', 'U', "R'", "U'", 'F', 'L2', 'D', "B'"], any = n => Array.from({ length: n }, () => M[Math.floor(Math.random() * 8)]).join(' ');
  C.m.setItem(C.k('cubetree.history'), JSON.stringify(Array.from({ length: 500 }, (_, i) => ({ t: 1.7e12 + i, scramble: any(20), text: Array.from({ length: 8 }, () => `${any(8)} // step`).join('\n'), hand: '2h' })))); C.m.setItem(C.k('cubetree.drill'), JSON.stringify({ ...D.data, reps: Array.from({ length: 5000 }, (_, i) => [1.7e12 + i * 4000, `oll/${i % 57}`, '2h', 'screen', 0.81, 1.42, 1, 'R U R', 0.2, 0.1]) }));
  const t0 = performance.now(), big = await P.pack(C.s.bundle(c.id)), t1 = performance.now(), back = await P.unpack(big); P.merge(back, C.s.bundle(c.id)); console.log(`500 solves and 5,000 drills: ${Math.round(big.length / 1024)} KB (${Math.round(JSON.stringify(C.s.bundle(c.id)).length / 1024)} KB before), packed in ${Math.round(t1 - t0)} ms, read and merged in ${Math.round(performance.now() - t1)} ms`);
  console.log('profile-copy passes');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
