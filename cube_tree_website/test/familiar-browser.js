// A familiar suggestion on Reconstruct in headless Chrome, with a stand-in for the step engine: off at first, switched on in Options, one marked among those shown.
//   node test/familiar-browser.js [screenshot dir]
const assert = require('assert');
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", CROSS = "x2 y' // inspection\nR' U F' L D2 F' // cross\n";
const ODD = ["R E' S2 R'", "S' E R2 E", "R S' E2 R'", "E2 S R E'", "S E' R' S2", "M E S' R", "E S2 M' R", "S M2 E' R", "E2 M S' R'", "M2 E R S", "S2 M E R"], KNOWN = "R U R' U' R U R'";
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { const list = ${JSON.stringify([...ODD, KNOWN])}.map((moves, i) => ({ hold: '', moves, score: 1 + i / 10, seconds: 1 + i / 10 })); setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list } } }), 30); } terminate() {} }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.trim().split(' ').length > 9");
  await ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(CROSS)};e.setSelectionRange(e.value.length,e.value.length);e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  const picks = () => ev("[...document.querySelectorAll('.pick')].map(b=>[b.querySelector('.alg').firstChild.textContent.trim(),!!b.querySelector('.familiar')])");
  const asked = () => ev("performance.getEntriesByType('resource').some(e=>/familiar\\.json/.test(e.name))");
  await until("document.querySelectorAll('.pick').length > 2");
  const before = await picks(); console.log(before.map(p => p[0]).join(' | '));
  assert.ok(before.every(p => !p[1]) && !before.some(p => p[0] === KNOWN), 'off: the order as it is'); assert.ok(!(await asked()), 'off: the table is not loaded');
  // (what Options does)
  await ev("(document.getElementById('settings-btn').click(),document.querySelector('[data-tab=steps]').click(),1)"); await until("document.getElementById('familiar') !== null", 5000);
  assert.strictEqual(await ev("document.getElementById('familiar').checked"), false); await shot('familiar-option');
  await ev("(document.getElementById('familiar').click(),document.getElementById('settings-close').click(),1)");
  await until("document.querySelectorAll('.pick .familiar').length === 1", 8000);
  const after = await picks(); console.log(after.map(p => p.join(' ')).join(' | ')); await shot('familiar-on');
  assert.deepStrictEqual(after.slice(0, -1), before.slice(0, -1), 'the others stay as they are'); assert.deepStrictEqual(after[after.length - 1], [KNOWN, true]); assert.strictEqual(after.length, before.length);
  assert.ok(await ev("(l=>Math.max(...l)-Math.min(...l))([...document.querySelectorAll('.pick')].map(b=>b.getBoundingClientRect().height)) < 3"), 'in one line');
  await ev("(SiteOptions.setPref({familiar:false}),1)"); await until("!document.querySelector('.pick .familiar')", 5000); assert.deepStrictEqual(await picks(), before);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await ev("(SiteOptions.setPref({familiar:true}),1)"); await until("!!document.querySelector('.pick .familiar')", 5000); await sleep(300);
  await ev("(document.querySelector('.familiar').scrollIntoView({block:'center'}),1)"); await shot('familiar-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  console.log('the familiar suggestion passes');
});
