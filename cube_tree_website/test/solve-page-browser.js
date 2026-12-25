// The Solve page in headless Chrome: seconds and move counts of the suggestions, More, a setting that searches
// again at once and keeps the solution, the grey text off, the whole solve written and solving the cube, the link.
// Not in the default run (it needs Chrome):  node test/solve-page-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js'));
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.22,colours:['white']}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html');
  const done = "document.getElementById('search-status').dataset.state === 'done' && document.querySelectorAll('#picks .pick').length > 1";
  console.log(`first step ready after ${await until(done, 60000)} ms`);
  for (const id of ['critique-btn', 'gauge', 'pixel-res', 'back-faces', 'apply-search']) assert.ok(await ev(`!document.getElementById('${id}')`), id);
  const picks = () => ev("[...document.querySelectorAll('#picks .pick')].map(b=>({alg:b.querySelector('.alg').firstChild.textContent.trim(),time:b.querySelector('.time').textContent,count:b.querySelector('.cnt').textContent}))");
  let P = await picks(); console.log(P); await shot('solve');
  assert.strictEqual(P.length, await ev('innerWidth') > 900 ? 4 : 3); assert.ok(P.every(p => /^\d\.\d\d s$/.test(p.time) && /^\d+ STM$/.test(p.count)));
  await ev("[...document.querySelectorAll('#suggest-actions button')].find(b=>b.textContent==='More').click()"); assert.strictEqual((await picks()).length, P.length + 5);
  // whose times
  const set = (sel, v) => ev(`(()=>{const s=document.querySelector('${sel}');s.value='${v}';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`);
  // (the same alg in both: the search may still be finding better ones)
  await ev("(OptionsDrawer.open(),document.getElementById('settings').close(),1)"); P = await picks(); await set('#pace-select', 'fastest'); const fast = await picks(), same = P.map(p => [p, fast.find(f => f.alg === p.alg)]).filter(x => x[1]);
  const K = await ev("cubeProfiles.active().answers.speed / Pace.FASTEST['2h']");
  assert.ok(same.length); for (const [p, f] of same) assert.ok(Math.abs(parseFloat(p.time) - K * parseFloat(f.time)) < 0.018, `${p.time} is not ${K.toFixed(2)} x ${f.time}`);
  await set('#metric-select', 'etm'); assert.ok((await picks()).every(p => /ETM$/.test(p.count)));
  await set('#theme-select', 'system'); assert.strictEqual(await ev('document.documentElement.dataset.theme'), await ev("matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'")); await set('#theme-select', 'light');
  for (const t of ['display', 'steps', 'hands', 'll']) { await ev(`(()=>{const d=document.getElementById('settings');if(!d.open)document.getElementById('settings-btn').click();document.querySelector('[data-tab=${t}]').click();return 1})()`); await sleep(120); await shot(`options-${t}`); }
  // one step in, then a colour more: the solution stays, the search starts again
  await ev("document.getElementById('settings').close()");
  await ev("document.querySelector('#picks .pick').click()"); console.log(`first pair after ${await until(done, 60000)} ms`);
  // (a proof takes a moment, and is given up after a while: seen at one of the first pairs at the latest)
  { let marked = null; const mark = "[...document.querySelectorAll('#picks .pick')].filter(b => b.querySelector('.proven-mark')).length";
    for (let i = 0; marked === null && i < 3; i++) { if (i) { await ev("document.querySelector('#picks .pick').click()"); await until(done, 60000); } const t = Date.now(); while (marked === null && Date.now() - t < 26000) { if (await ev(mark)) marked = Date.now() - t; else await sleep(200); } }
    assert.notStrictEqual(marked, null, 'no step proven'); assert.strictEqual(await ev(mark), 1, 'one best'); console.log(`the best is proven ${marked} ms after the list`); await shot('solve-proven');
  }
  const text = await ev("document.getElementById('solution-input').value");
  await ev("document.querySelector('#colors-group input[value=yellow]').click()"); await sleep(700);
  assert.deepStrictEqual(await ev('loadSearchCriteria().colors'), ['white', 'yellow']);
  await until(done, 60000); assert.strictEqual(await ev("document.getElementById('solution-input').value"), text);
  assert.ok((await picks()).length > 1); assert.strictEqual(await ev('location.pathname.split("/").pop()'), 'solver.html');
  // the grey text
  assert.ok(await ev("document.getElementById('solution-input').focus(), document.querySelectorAll('.editor .ghost').length > 0"));
  await ev("document.getElementById('ghost-text').click()"); assert.ok(await ev("document.querySelectorAll('.editor .ghost').length === 0"));
  await ev("document.getElementById('ghost-text').click()");
  // the whole solve
  await ev("document.getElementById('solve-btn').click()"); assert.strictEqual(await ev("document.getElementById('solve-btn').textContent"), 'Stop');
  const ms = await until("document.getElementById('solve-btn').textContent === 'Best solution'", 150000);
  const solution = await ev("document.getElementById('solution-input').value"); console.log(`the rest of the solve took ${ms} ms\n${solution}`); await shot('solved');
  const moves = solution.split('\n').map(l => l.split('//')[0].trim()).filter(Boolean).join(' ');
  const end = C.applyAlgorithm(C.SOLVED_FACELETS, `${SCRAMBLE} ${moves}`);
  assert.ok([0, 1, 2, 3, 4, 5].every(f => new Set(end.slice(f * 9, f * 9 + 9)).size === 1), 'solved');
  // the link
  await ev("navigator.clipboard.writeText = async (t) => { window.copied = t; }"); await ev("document.getElementById('share-btn').click()"); await until('window.copied', 3000);
  const link = await ev('window.copied'), shared = await ev(`SolveShare.unpack(${JSON.stringify(link.slice(link.indexOf('#')))})`);
  assert.ok(link.includes('solver.html#share=')); assert.strictEqual(shared.solves[0].scramble, SCRAMBLE); assert.strictEqual(shared.solves[0].text, solution.trim());
  // the history: a new scramble with a step under the solver's own names, then the first solve opened again
  await ev("(()=>{const i=document.querySelector('[aria-label=\"name for cross\"]');i.value='Cross!';i.dispatchEvent(new Event('change',{bubbles:true}));return 1})()");
  await ev("document.getElementById('new-scramble-btn').click()"); await sleep(300); assert.strictEqual(await ev("document.getElementById('solution-input').value"), '');
  await until(done, 60000); const kind = await ev("document.querySelector('#picks .pick').click(), document.getElementById('solution-input').value"); assert.match(kind, /\/\/ (Cross!|x+cross)/); await sleep(400);
  await ev("document.getElementById('history-btn').click()"); assert.strictEqual(await ev("document.querySelectorAll('.history-solve').length"), 2); await shot('history');
  await ev("document.querySelectorAll('.history-solve')[1].querySelector('.btn').click()"); await sleep(500);
  assert.strictEqual((await ev("document.getElementById('solution-input').value")).trim(), solution.trim()); assert.strictEqual(await ev("document.getElementById('scramble-pos').textContent"), '1/2');
  await ev("document.getElementById('history-btn').click()"); await ev("document.querySelectorAll('.history-solve')[0].querySelector('.quiet').click()"); assert.strictEqual(await ev("document.querySelectorAll('.history-solve').length"), 1); console.log('history: kept, opened again, deleted');
  console.log('the solve page works');
});
