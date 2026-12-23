// A beginner in headless Chrome: setup with a slow average, the simple Solve page with a line about every step, a whole solve
// layer by layer, the short set menu, and the switch back to the full page.
// Not in the default run (it needs Chrome and searches):  node test/beginner-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js'));
const SCRAMBLE = "L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2";
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  const set = (sel, v) => ev(`(()=>{const s=document.querySelector(${JSON.stringify(sel)});s.value=${JSON.stringify(v)};s.dispatchEvent(new Event('change',{bubbles:true}));return s.value})()`);
  await go('index.html?start'); await sleep(300);
  await until("!document.getElementById('onboard-nav').hidden", 5000);
  await ev("(()=>{const i=document.querySelector('#screen input[type=text],#screen input:not([type])');i.value='new';i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()");
  assert.strictEqual(await ev("document.querySelector('[aria-label=\"method 2h\"]').value"), 'CFOP');
  await set('[aria-label="average"]', '60'); assert.strictEqual(await ev("document.querySelector('[aria-label=\"method 2h\"]').value"), 'Layer by layer'); await shot('beginner-setup');
  await set('[aria-label="average"]', '11'); assert.strictEqual(await ev("document.querySelector('[aria-label=\"method 2h\"]').value"), 'CFOP');
  await set('[aria-label="average"]', '60');
  await ev("(document.getElementById('onboard-next').click(),1)"); await sleep(1500);
  await until("location.pathname.endsWith('solver.html') && document.readyState === 'complete'", 10000);
  assert.strictEqual(await ev("document.documentElement.dataset.look"), 'simple'); assert.strictEqual(await ev("document.getElementById('method-select').value"), 'LBL');
  await ev(`localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})))`);
  await go('solver.html');
  const picks = "document.querySelectorAll('#picks .pick').length > 0", val = "document.getElementById('solution-input').value", hint = "document.getElementById('step-hint').textContent";
  await until(picks, 90000); assert.ok(/four edges/.test(await ev(hint))); await shot('beginner-cross');
  assert.strictEqual(await ev("getComputedStyle(document.querySelector('#picks .pick .cnt')).visibility"), 'hidden');
  const hints = new Set(), t = Date.now();
  for (let k = 0; k < 18; k++) {
    await until(`${picks} || /Solved|AUF/.test(document.getElementById('suggest-note').textContent)`, 90000);
    if (!(await ev(picks))) { hints.add(await ev(hint)); await ev("(document.getElementById('solve-btn').click(),1)"); await sleep(1500); hints.delete(''); break; }
    hints.add(await ev(hint)); if (k === 3) await shot('beginner-corner');
    const before = await ev(val); await ev("(document.querySelector('#picks .pick').click(),1)"); await until(`${val} !== ${JSON.stringify(before)}`, 5000); await sleep(250);
  }
  const text = await ev(val); console.log(`${((Date.now() - t) / 1000).toFixed(0)} s\n${text}`); console.log([...hints]); await shot('beginner-solved');
  const f = C.applyAlgorithm(C.SOLVED_FACELETS, `${SCRAMBLE} ${text.replace(/\/\/.*/g, '').replace(/\s+/g, ' ')}`.trim());
  assert.ok([0, 1, 2, 3, 4, 5].every(k => new Set(f.slice(9 * k, 9 * k + 9)).size === 1), 'not solved');
  assert.ok(/ corner/.test(text) && /edge/.test(text) && !hints.has(''), 'every step has its line');
  // the full page by choice
  await ev("(document.getElementById('settings-btn').click(),1)"); await shot('beginner-options'); await set('#look-select', 'full'); assert.strictEqual(await ev("document.documentElement.dataset.look"), 'full'); assert.ok(await ev("document.getElementById('step-hint').hidden"));
  await set('#look-select', 'auto'); assert.strictEqual(await ev("document.documentElement.dataset.look"), 'simple');
  // Algs: the method's sets first
  await go('algs.html'); await until("document.querySelectorAll('.case-grid canvas').length > 0", 15000);
  const menu = () => ev("[...document.querySelectorAll('.set-item')].filter(b=>b.offsetParent).map(b=>b.dataset.set)"); console.log(await menu()); await shot('beginner-algs');
  assert.deepStrictEqual(await menu(), ['eoll', 'ocll', 'cpll', 'epll']);
  await ev("(document.querySelector('.all-sets').click(),1)"); assert.ok((await menu()).length > 15);
  console.log('a beginner gets through');
});
