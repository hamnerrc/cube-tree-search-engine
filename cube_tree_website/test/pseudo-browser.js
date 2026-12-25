// Pseudo F2L on the Reconstruct page in headless Chrome: the older search comes with its scripts only when it is on, finds the first step and a
// pair, and "Simple pseudo only" is on until it is switched off. Real searches; not in the default run:  node test/pseudo-browser.js [screenshot dir]
const assert = require('assert');
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", OLD = ['pro-steps.js', 'cross-optimization.js', 'spelling-search.js', 'crossSolver/solver-helper.js', 'pseudoCrossSolver/solver-helper.js'];
require('./browser-page')(async ({ ev, until, shot, go }) => {
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.22,colours:['white']}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html');
  const picks = () => ev("[...document.querySelectorAll('#picks .pick')].map(b=>b.querySelector('.alg').firstChild.textContent.trim())"), loaded = () => ev(`performance.getEntriesByType('resource').map(r=>r.name).filter(n=>${JSON.stringify(OLD)}.some(o=>n.includes('/'+o))).length`);
  const done = "document.getElementById('search-status').dataset.state === 'done' && document.querySelectorAll('#picks .pick').length > 1", press = q => ev(`document.querySelector('${q}').click()`);
  const pairs = "/pair/.test(document.getElementById('picks').textContent) && document.querySelectorAll('#picks .pick').length > 1";   // (the search for them goes on for minutes after the first ones are shown)
  await until(done, 90000); assert.strictEqual(await loaded(), 0, 'the older search is not loaded'); assert.strictEqual(await ev("typeof SpellingSearch"), 'undefined');
  const first = await picks();
  await press('#settings-btn'); await press('[data-tab=steps]'); assert.ok(await ev("document.getElementById('simple-pseudo-wrap').hidden")); await press('input[value=full_pseudo]');
  await until("!document.getElementById('simple-pseudo-wrap').hidden"); assert.ok(await ev("document.getElementById('simple-pseudo').checked"), 'simple pseudo is on by itself');
  await shot('pseudo-options'); await ev("document.getElementById('settings').close()");
  await until("typeof PseudoSolverHelper !== 'undefined'", 20000); assert.strictEqual(await loaded(), OLD.length);
  console.log(`the older search: first step after ${await until(done, 120000)} ms`, (await picks())[0], '| the newer one:', first[0]);
  await press('#picks .pick'); console.log(`a pair after ${await until(pairs, 120000)} ms`, (await picks()).slice(0, 3)); await shot('pseudo-pair');
  const simple = await picks(); await press('#simple-pseudo'); await until(pairs, 120000); const all = await picks();
  assert.ok(await ev("!document.getElementById('simple-pseudo').checked")); console.log('every pseudo pair:', all.slice(0, 3)); assert.ok(simple.length && all.length);
  await go('solver.html'); await ev("(OptionsDrawer.open(),document.getElementById('settings').close(),1)"); assert.ok(await ev("!document.getElementById('simple-pseudo').checked"), 'the choice is kept');
  console.log('pseudo passes');
});
