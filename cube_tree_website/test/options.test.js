// What Options keeps and where: the same keys, the same values and the same defaults as before it was a module of its own (js/options.js)
const assert = require('assert'), path = require('path');
const js = f => require(path.join(__dirname, '..', 'js', f));
let failures = 0;
const test = (name, fn) => { try { fn(); console.log(`PASS: ${name}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.stack}`); } };

const kept = new Map(), storage = { getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) };
let who = null;
Object.assign(globalThis, js('skill-levels.js'), {
  localStorage: storage, profileKey: base => `${base}:${who.id}`, PROFILE_DEFAULT_PREFS: js('profile.js').PROFILE_DEFAULT_PREFS,
  cubeProfiles: { active: () => who, update: (id, { prefs, answers }) => { who.prefs = { ...who.prefs, ...prefs }; who.answers = { ...who.answers, ...answers }; return who; } },
});
const { SiteOptions } = js('options.js');
const person = (id, answers = {}) => { who = { id, answers, prefs: {} }; };
const saved = base => JSON.parse(kept.get(`${base}:${who.id}`));

test('nothing kept yet: what the answers of the setup switch on, and nothing is written', () => {
  person('new', { speed: 9, colours: ['white', 'yellow'] });
  assert.deepStrictEqual(SiteOptions.criteria().colors, ['white', 'yellow']);
  assert.ok(SiteOptions.criteria().advanced.includes('xcross'));
  const v = SiteOptions.view();
  assert.strictEqual(v.planning, true); assert.strictEqual(v.freePseudo, false); assert.deepStrictEqual(v.llSets, []);
  assert.deepStrictEqual(Object.keys(v.lsSets).filter(k => v.lsSets[k]), ['wv', 'sv']);
  assert.strictEqual(kept.size, 0);
});

test('a change of the steps leaves the scrambles beside them alone', () => {
  person('b');
  kept.set('cubetree.criteria:b', JSON.stringify({ colors: ['white'], advanced: ['xcross'], scrambles: ["R U F'"], version: 4 }));
  SiteOptions.setCriteria({ colors: ['white', 'red'] });
  assert.deepStrictEqual(saved('cubetree.criteria'), { colors: ['white', 'red'], advanced: ['xcross', 'cross_opt', 'pro_moves'], scrambles: ["R U F'"], version: 4 });
  SiteOptions.setCriteria({ advanced: ['xxcross', 'full_pseudo'] });
  assert.deepStrictEqual(saved('cubetree.criteria').advanced, ['xxcross', 'full_pseudo', 'cross_opt', 'pro_moves']);
  assert.deepStrictEqual(saved('cubetree.criteria').colors, ['white', 'red']);
});

test('the other steps and the sets: what this drawer does not know of stays', () => {
  person('c');
  kept.set('cubetree.view:c', JSON.stringify({ multislot: true, freePseudo: true, planning: false, llSets: ['zbll'], lsSets: { zbls: true, wv: false, sv: false, vls: false, hls: false, ols: false }, shown: 'f2l' }));
  SiteOptions.setView({ freePseudo: false });
  assert.deepStrictEqual(saved('cubetree.view'), { multislot: true, freePseudo: false, planning: false, llSets: ['zbll'], lsSets: { zbls: true, wv: false, sv: false, vls: false, hls: false, ols: false }, shown: 'f2l' });
});

test('kept by older versions', () => {
  person('d');
  kept.set('cubetree.view:d', JSON.stringify({ llMethod: 'zbll', lookaheadDepth: 3 }));
  let v = SiteOptions.view();
  assert.deepStrictEqual(v.llSets, ['zbll']); assert.ok(v.lsSets.zbls && v.lsSets.wv && !v.lsSets.ols); assert.ok(!('llMethod' in v) && !('lookaheadDepth' in v));
  kept.set('cubetree.view:d', JSON.stringify({ lastSlot: false }));
  v = SiteOptions.view();
  assert.ok(SiteOptions.LAST_SLOT.every(k => v.lsSets[k] === false));
  person('e'); kept.set('cubetree.criteria:e', JSON.stringify({ colors: ['blue'], advanced: ['multislotting', 'xcross'], scrambles: [] }));
  assert.strictEqual(SiteOptions.view().multislot, true); assert.deepStrictEqual(SiteOptions.criteria().colors, ['blue']);
});

test('the page is told what changed, once, and only that', () => {
  person('f', { ohHand: 'left' }); SiteOptions.check();
  const told = []; SiteOptions.onChange(what => told.push([...what].sort()));
  SiteOptions.setPref({ pace: '12' }); SiteOptions.setPref({ pace: '12' }); SiteOptions.setAnswer({ ohHand: 'right' }); SiteOptions.setView({ multislot: true });
  assert.deepStrictEqual(told, [['pace'], ['ohHand'], ['multislot']]);
  assert.strictEqual(who.prefs.pace, '12'); assert.strictEqual(who.answers.ohHand, 'right');
  // from another tab: only looked at
  kept.set('cubetree.criteria:f', JSON.stringify({ colors: ['green'], advanced: SiteOptions.criteria().advanced, scrambles: [], version: 4 }));
  SiteOptions.check(); SiteOptions.check();
  assert.deepStrictEqual(told.slice(3), [['colors']]);
});

test('whose times, in words', () => {
  const said = {}; for (const k of ['pace.own', 'pace.average', 'pace.fastest']) said[k] = js('captions.js').CAPTIONS[k];
  globalThis.caption = (k, v = {}) => said[k].replace('{s}', v.s);
  const { Pace } = js('pace.js');
  person('g', { speed: 14 }); assert.strictEqual(Pace.who('2h'), said['pace.own']);
  who.prefs.pace = '12'; assert.strictEqual(Pace.who('2h'), 'at a 12 s average');
  who.prefs.pace = 'fastest'; assert.strictEqual(Pace.who('oh'), said['pace.fastest']);
  person('h'); assert.strictEqual(Pace.who('2h'), said['pace.fastest'], 'no average known: the fastest solver’s times');
});
if (failures) process.exit(1);
