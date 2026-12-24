// CFOP on the Solve page in headless Chrome with a stand-in for the step engine, which gives a real solve's own steps: each step picked, one
// ending with the cross at the side, one typed, the names, the options that change the steps, the last layer. Nothing is searched.
// Not in the default run (it needs Chrome):  node test/solve-cfop-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js'));
const SCRAMBLE = "L' F R F' B U L2 D' R U2 R' B2 L2 F2 R' B2 L D2 F2 L2 F'";
const HOLD = 'x2 y2', FIRST = "R F' r2 D R U' D", PAIRS = ["R U' R'", "L' U' L2 U L'", "U L' U' L R' U' R", "L' U2 L U' L F' L' F"];
// what the engine would find: by the moves so far
const FOUND = { [SCRAMBLE]: { cross: [[HOLD, FIRST], [HOLD, `${FIRST} U`]], xcross: [[HOLD, `${FIRST} ${PAIRS[0]}`]] } };
const REST = `R U2 R' ${PAIRS[0]}`; FOUND[`${SCRAMBLE} ${HOLD} ${FIRST} U2`] = { pair1: [['', REST]] };
{ let at = `${SCRAMBLE} ${HOLD} ${FIRST}`; PAIRS.forEach((p, i) => { const a = i === 2 ? `${p} x` : p; FOUND[at] = { [`pair${i + 1}`]: [['', i === 3 ? `x' ${p}` : a]] }; at += ` ${a}`; }); }
const STAND_IN = `(() => { const found = ${JSON.stringify(FOUND)}, Real = Worker; window.asked = [];
  window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
    postMessage({ id, args }) { window.asked.push(args); const l = ((found[args.scramble.trim().replace(/\\s+/g, ' ')] || {})[args.step] || []);
      setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: l.map(([hold, moves], i) => ({ hold, moves, score: 1 + i / 5, seconds: TimeModel.seconds(moves, args.hand), cost: 1, add: 1, goal: 0 })) } } }), 30); }
    terminate() {} }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.22,colours:['white']}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.trim().split(' ').length > 9");   // (it may take two lines: they are there before anything is measured)
  const picks = () => ev("[...document.querySelectorAll('#picks .pick')].map(b=>b.querySelector('.alg').firstChild.textContent.trim())"), text = () => ev("document.getElementById('solution-input').value");
  const pick = (a, ms = 5000) => until(`[...document.querySelectorAll('#picks .pick')].some(b=>b.querySelector('.alg').firstChild.textContent.trim()===${JSON.stringify(a)})`, ms)
    .then(() => ev(`[...document.querySelectorAll('#picks .pick')].find(b=>b.querySelector('.alg').firstChild.textContent.trim()===${JSON.stringify(a)}).click()`)).then(() => sleep(150));
  const type = t => ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(t)};e.setSelectionRange(e.value.length,e.value.length);e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  // (the solution stays where it is, whatever the suggestions do)
  const top = () => ev("Math.round(document.querySelector('.solution-panel').getBoundingClientRect().top + scrollY)"), top0 = await top(), still = async (what) => { const t = await top(); assert.ok(Math.abs(t - top0) <= 1, `${what}: the solution moved from ${top0} to ${t}`); };
  await until("document.querySelectorAll('#picks .pick').length > 0", 6000); await shot('cfop-first'); await still('suggestions in');
  assert.ok((await ev('window.asked')).every(a => a.margin === undefined && a.hand === '2h')); assert.ok(!(await ev("window.asked.map(a=>a.step)")).includes('xcross'));
  // Options' XCross: asked for, and offered beside the cross
  await ev("(()=>{const b=document.querySelector('#advanced-group input[value=xcross], input[name=advanced][value=xcross], input[value=xcross]');b.click();return 1})()"); await sleep(900);
  await until("window.asked.some(a=>a.step==='xcross')", 5000); await until("document.querySelectorAll('#picks .pick').length > 0"); await sleep(400);
  assert.ok((await picks()).includes(`${HOLD} ${FIRST} ${PAIRS[0]}`), JSON.stringify(await picks()));
  await pick(`${HOLD} ${FIRST}`); assert.match(await text(), /\/\/ cross/);
  // typed: a start that no suggestion has is finished from there
  const cross = await text(); await type(`${cross.replace(/\n?$/, '\n')}U2 `); await until("/Searching from your moves/.test(document.getElementById('suggest-note').textContent)", 3000); await still('searching');
  await until("window.asked.some(a=>/ U2$/.test(a.scramble))", 5000); await until("document.querySelectorAll('#picks .pick').length === 1", 5000); await shot('cfop-typed-off');
  assert.deepStrictEqual(await picks(), [`U2 ${REST}`]); await type(cross); await sleep(200);
  await pick(PAIRS[0]); await pick(PAIRS[1]);
  // typed: the rest is offered, and the step is named once it is done
  await until(`[...document.querySelectorAll('#picks .pick')].length > 0`);
  const before = await text(); await type(`${before.replace(/\n?$/, '\n')}U L' U'`); await sleep(400); await shot('cfop-typed');
  assert.deepStrictEqual(await picks(), [`${PAIRS[2]} x`]);
  await type(`${before.replace(/\n?$/, '\n')}${PAIRS[2]} x\n`); await sleep(400);
  await until(`[...document.querySelectorAll('#picks .pick')].some(b=>b.textContent.includes("x' L' U2"))`); await shot('cfop-last-pair');
  console.log('picks for the last pair:', await picks());
  await pick(`x' ${PAIRS[3]}`);
  await until("/oll/i.test(document.getElementById('suggest-title').textContent + document.getElementById('picks').textContent)", 6000); await shot('cfop-oll');
  await ev("document.getElementById('solve-btn').click()"); await until("document.getElementById('solve-btn').textContent === 'Best solution'", 30000); await sleep(300);
  const all = await text(); console.log(all); await shot('cfop-solved');
  for (const w of [/\/\/ cross/, /\/\/ 1st pair/, /\/\/ 2nd pair/, /\/\/ 4th pair/, /\/\/ oll/i, /\/\/ pll/i]) assert.match(all, w);
  assert.strictEqual(await ev("document.querySelectorAll('#editor-gutter .step-no').length"), 7); // (the typed pair is named beside its line)
  const end = C.applyAlgorithm(C.SOLVED_FACELETS, `${SCRAMBLE} ${all.split('\n').map(l => l.split('//')[0].trim()).filter(Boolean).join(' ')}`);
  assert.ok([0, 1, 2, 3, 4, 5].every(f => new Set(end.slice(f * 9, f * 9 + 9)).size === 1), 'solved');
  // the review: nothing to say about steps done the best way; a pair with needless turns has a faster one, and its moves play on the cube
  const review = async () => { await until("[...document.querySelectorAll('#suggest-actions button')].some(b => b.textContent === 'Review')", 5000); await ev("([...document.querySelectorAll('#suggest-actions button')].find(b => b.textContent === 'Review').click(),1)"); await until("document.getElementById('suggest-title').textContent === 'Review' && !/^Step /.test(document.getElementById('suggest-note').textContent)", 20000); return ev("[document.getElementById('suggest-note').textContent, ...[...document.querySelectorAll('#picks .pick')].map(b => b.textContent)]"); };
  const fine = await review(); console.log('review:', fine); assert.ok(!fine.some(x => /1st pair/.test(x)), JSON.stringify(fine));
  assert.ok(all.includes(PAIRS[1])); await type(all.replace(PAIRS[1], `U U' U U' U U' ${PAIRS[1]}`)); await sleep(600);
  const found = await review(); console.log('review:', found); await shot('cfop-review');
  assert.match(found[0], /^\d\.\d s to gain/); assert.ok(found.slice(1).some(x => x.includes(PAIRS[1]) && /2nd pair/.test(x) && /\d → \d/.test(x)), JSON.stringify(found));
  await ev("(document.querySelector('#picks .pick').click(),1)"); await sleep(1200); assert.match(await ev("document.getElementById('cube-step').textContent"), /preview/i);
  assert.ok(await ev("(()=>{const p=document.querySelector('.picks').getBoundingClientRect();return [...document.querySelectorAll('.pick .time')].every(t=>t.getBoundingClientRect().right<=p.right+1&&t.scrollWidth<=t.clientWidth+1)})()"), 'the times fit');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(500); await ev("(document.getElementById('suggestions').scrollIntoView(),1)"); await shot('cfop-review-phone');
  assert.ok(await ev("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.pick .time')].every(t => t.getBoundingClientRect().right <= innerWidth)"), 'fits a phone');
  console.log('CFOP on the Solve page works');
});
