#!/usr/bin/env node
/**
 * profile.js: local profiles (README "Profiles"). Create / sign in / sign
 * out / delete, keys scoped per profile, the first profile taking over the
 * settings saved before profiles existed, export/import codes, and a
 * storage that throws (private mode) never breaking the page.
 */
'use strict';
const assert = require('assert');
const path = require('path');
const {
  createProfileStore, memoryStorage, PROFILE_STORE_KEY, PROFILE_DEFAULT_PREFS,
} = require(path.join(__dirname, '..', 'js', 'profile.js'));

let failures = 0;
const test = (name, fn) => {
  try { fn(); console.log(`PASS: ${name}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.stack}`); }
};

test('no profile at first; create signs in with default prefs', () => {
  const store = createProfileStore(memoryStorage());
  assert.strictEqual(store.active(), null);
  assert.deepStrictEqual(store.list(), []);
  const p = store.create({ name: 'rick', searcher: 2, answers: { speed: 14 } });
  assert.strictEqual(store.active().id, p.id);
  assert.strictEqual(p.name, 'rick');
  assert.strictEqual(p.searcher, 2);
  assert.strictEqual(p.onboarded, false);
  assert.deepStrictEqual(p.prefs, PROFILE_DEFAULT_PREFS);
  assert.deepStrictEqual(p.answers, { speed: 14 });
});

test('sign out keeps the profile; sign in picks it again', () => {
  const store = createProfileStore(memoryStorage());
  const a = store.create({ name: 'a' });
  const b = store.create({ name: 'b' });
  assert.strictEqual(store.active().id, b.id);
  store.signOut();
  assert.strictEqual(store.active(), null);
  assert.strictEqual(store.list().length, 2);
  assert.ok(store.signIn(a.id));
  assert.strictEqual(store.active().name, 'a');
  assert.ok(!store.signIn('nope'));
});

test('update merges answers and prefs one level deep', () => {
  const store = createProfileStore(memoryStorage());
  const p = store.create({ answers: { speed: 20, style: 'tps' } });
  const q = store.update(p.id, { onboarded: true, answers: { style: 'efficiency' }, prefs: { theme: 'paper' } });
  assert.strictEqual(q.onboarded, true);
  assert.deepStrictEqual(q.answers, { speed: 20, style: 'efficiency' });
  assert.strictEqual(q.prefs.theme, 'paper');
  assert.strictEqual(q.prefs.pixelRes, PROFILE_DEFAULT_PREFS.pixelRes);
  assert.strictEqual(store.get(p.id).prefs.theme, 'paper');
});

test('keys are scoped to the active profile; unscoped when signed out', () => {
  const store = createProfileStore(memoryStorage());
  assert.strictEqual(store.key('cubetree.view'), 'cubetree.view');
  const p = store.create({});
  assert.strictEqual(store.key('cubetree.view'), `cubetree.view:${p.id}`);
  store.signOut();
  assert.strictEqual(store.key('cubetree.view'), 'cubetree.view');
});

test('the first profile takes over pre-profile settings; later ones start empty', () => {
  const storage = memoryStorage();
  storage.setItem('cubetree.criteria', '{"colors":["yellow"]}');
  storage.setItem('cubetree.view', '{"multislot":true}');
  const store = createProfileStore(storage);
  const a = store.create({});
  assert.strictEqual(storage.getItem(`cubetree.criteria:${a.id}`), '{"colors":["yellow"]}');
  assert.strictEqual(storage.getItem(`cubetree.view:${a.id}`), '{"multislot":true}');
  const b = store.create({});
  assert.strictEqual(storage.getItem(`cubetree.criteria:${b.id}`), null);
});

test('remove deletes the profile and its scoped settings', () => {
  const storage = memoryStorage();
  const store = createProfileStore(storage);
  const p = store.create({});
  storage.setItem(store.key('cubetree.session'), '{}');
  assert.ok(store.remove(p.id));
  assert.strictEqual(store.active(), null);
  assert.strictEqual(store.list().length, 0);
  assert.strictEqual(storage.getItem(`cubetree.session:${p.id}`), null);
});

test('export code round-trips the profile and its settings into a new profile', () => {
  const s1 = memoryStorage();
  const one = createProfileStore(s1);
  const p = one.create({ name: 'Zoë ⑂', searcher: 3, answers: { speed: 11, goals: ['multislot'] }, prefs: { theme: 'violet' } });
  s1.setItem(one.key('cubetree.criteria'), '{"colors":["white","yellow"]}');
  const code = one.exportCode(p.id);
  assert.ok(/^[A-Za-z0-9+/=]+$/.test(code), 'plain base64');
  const s2 = memoryStorage();
  const two = createProfileStore(s2);
  const q = two.importCode(code);
  assert.ok(q && q.id !== undefined);
  assert.strictEqual(q.name, 'Zoë ⑂');
  assert.strictEqual(q.searcher, 3);
  assert.deepStrictEqual(q.answers, { speed: 11, goals: ['multislot'] });
  assert.strictEqual(q.prefs.theme, 'violet');
  assert.strictEqual(two.active().id, q.id);
  assert.strictEqual(s2.getItem(`cubetree.criteria:${q.id}`), '{"colors":["white","yellow"]}');
  assert.strictEqual(two.importCode('not a code!'), null);
  assert.strictEqual(two.importCode(''), null);
});

test('a throwing storage (private mode) never throws out of the store', () => {
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const store = createProfileStore(bad);
  assert.strictEqual(store.active(), null);
  const p = store.create({ name: 'x' });
  assert.ok(p.id);
  store.signOut();
  store.remove(p.id);
  assert.deepStrictEqual(store.list(), []);
});

test('a corrupt saved blob reads as no profiles', () => {
  const storage = memoryStorage();
  storage.setItem(PROFILE_STORE_KEY, '{not json');
  const store = createProfileStore(storage);
  assert.deepStrictEqual(store.list(), []);
  storage.setItem(PROFILE_STORE_KEY, JSON.stringify({ activeId: 'gone', profiles: {} }));
  assert.strictEqual(store.active(), null);
});

test('profiles saved before the rename keep their tree-searcher', () => {
  const storage = memoryStorage();
  storage.setItem(PROFILE_STORE_KEY, JSON.stringify({ version: 1, activeId: 'a', profiles: { a: { id: 'a', name: 'old', avatar: 4, answers: {}, prefs: {} } } }));
  const s = createProfileStore(storage);
  assert.strictEqual(s.active().searcher, 4);
});

test('a profile saved with one alg per case as text is read as a list', () => {
  const storage = memoryStorage();
  storage.setItem(PROFILE_STORE_KEY, JSON.stringify({ version: 1, activeId: 'a', profiles: { a: { id: 'a', name: 'old', answers: {}, prefs: {}, algs: { main: { 'oll/1': 'R U R', 'oll/2': '' } } } } }));
  assert.deepStrictEqual(createProfileStore(storage).algs('a').main, { 'oll/1': ['R U R'] });
});

test('marks: known, learning, neither; own algs; all of it in the profile code', () => {
  const store = createProfileStore(memoryStorage()), p = store.create({ name: 'a' });
  store.setKnown(p.id, ['oll/1', 'oll/2'], true); store.setMark(p.id, 'oll/2', 'learning'); store.setMark(p.id, ['oll/3'], 'learning'); store.setMark(p.id, ['oll/3'], '');
  assert.deepStrictEqual(store.algs(p.id), { main: {}, known: { 'oll/1': true }, learning: { 'oll/2': true }, perAlg: {}, own: {} });
  store.setMainAlg(p.id, 'oll/2', 'R U R'); store.setMainAlg(p.id, 'oll/9', 'R U R'); store.setOwnAlgs(p.id, 'oll/2', [{ alg: 'R U R' }]);
  store.setMainAlg(p.id, 'oll/9', "R' U R"); store.setMainAlg(p.id, 'oll/8', 'x'); store.setMainAlg(p.id, 'oll/8', 'x', false);
  assert.deepStrictEqual(store.algs(p.id).main, { 'oll/2': ['R U R'], 'oll/9': ['R U R', "R' U R"] });
  const a = store.algs(p.id); assert.ok(a.learning['oll/2'] && !a.known['oll/2'] && !a.known['oll/9'], 'a star says nothing about knowing it');
  assert.deepStrictEqual(createProfileStore(memoryStorage()).importCode(store.exportCode(p.id)).algs, a);
  store.setOwnAlgs(p.id, 'oll/2', []); assert.deepStrictEqual(store.algs(p.id).own, {});
});
test('a mark belongs to an alg, the star only says which one is used; the case goes by the starred one', () => {
  const store = createProfileStore(memoryStorage()), p = store.create({ name: 'a' }), c = 'oll/1', of = () => { const a = store.algs(p.id); return [a.known[c] ? 'known' : a.learning[c] ? 'learning' : '', a.perAlg[c] || null]; };
  store.setKnown(p.id, c); store.setMainAlg(p.id, c, 'A'); assert.deepStrictEqual(of(), ['known', null], 'the first star changes nothing');
  store.setMainAlg(p.id, c, 'A', false); store.setMainAlg(p.id, c, 'B'); assert.deepStrictEqual(of(), ['', { A: 'known' }], 'A is still known, B is not');
  store.setAlgMark(p.id, c, 'B', 'learning'); assert.deepStrictEqual(of(), ['learning', { A: 'known', B: 'learning' }]);
  store.setMainAlg(p.id, c, 'A'); assert.strictEqual(of()[0], 'known', 'both starred: one of them is known'); store.setMainAlg(p.id, c, 'A', false); assert.strictEqual(of()[0], 'learning');
  store.setMark(p.id, c, ''); assert.deepStrictEqual(of(), ['', { A: 'known' }]); store.setAlgMark(p.id, c, 'A', ''); assert.deepStrictEqual(of(), ['', null]);
  store.setMainAlg(p.id, c, 'B', false); store.setMark(p.id, c, 'known'); store.setAlgMark(p.id, c, 'C', 'learning', ['A']); assert.deepStrictEqual(of(), ['known', { A: 'known', C: 'learning' }], 'without a star the best alg stands for the case');
  assert.deepStrictEqual(createProfileStore(memoryStorage()).importCode(store.exportCode(p.id)).algs, store.algs(p.id));
});

if (failures) { console.error(`\n${failures} test(s) failed.`); process.exit(1); }
test('keys saved under the old names move to the new ones, per profile', () => {
  const storage = memoryStorage();
  storage.setItem(PROFILE_STORE_KEY, JSON.stringify({ version: 1, activeId: 'p1', profiles: { p1: { id: 'p1', name: 'a' } } }));
  storage.setItem('cubecrit_view_prefs:p1', '{"multislot":true}');
  storage.setItem('cubecrit_search_criteria', '{"colors":["white"]}');
  createProfileStore(storage);
  assert.strictEqual(storage.getItem('cubetree.view:p1'), '{"multislot":true}');
  assert.strictEqual(storage.getItem('cubetree.criteria'), '{"colors":["white"]}');
  assert.strictEqual(storage.getItem('cubecrit_view_prefs:p1'), null);
});

console.log('All profile tests passed.');
