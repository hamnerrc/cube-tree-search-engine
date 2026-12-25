// "Find the wrong move" on Reconstruct in headless Chrome, with a stand-in for the step engine that finds nothing.
//   node test/fix-browser.js [screenshot dir]
const assert = require('assert');
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
const TEXT = "x2 y' // inspection\nR' U F' L D2 F' // cross\nU S' L' S // 1st pair\ny R U R' L' U' L // 2nd pair\nU' R U R2 U' R // 3rd pair\nR U2 R' U2 R U' R' // 4th pair\nU' F R U R' U F' U2 F' r U r' // oll 18\nU2 R' U R' U' R' U' R' U R U R2 // pll u+";
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 30); } terminate() {} }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.trim().split(' ').length > 9");
  const type = t => ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(t)};e.setSelectionRange(e.value.length,e.value.length);e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  const text = () => ev("document.getElementById('solution-input').value"), line = () => ev("(b=>b.hidden?'':b.innerText.replace(/\\s+/g,' ').trim())(document.getElementById('fix-line'))"), scramble = () => ev("document.getElementById('scramble-display').textContent.trim().replace(/\\s+/g,' ')");
  const find = async () => { await until("!document.getElementById('fix-line').hidden", 6000); await ev("(document.querySelector('#fix-line .btn').click(),1)"); await until("document.querySelectorAll('#fix-line .fix').length > 0 || /No change/.test(document.getElementById('fix-line').innerText)", 60000); return ev("[...document.querySelectorAll('#fix-line .fix')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())"); };
  await type(TEXT); await sleep(1800); assert.strictEqual(await line(), '', 'nothing about a right solve');
  await type(TEXT.split('\n').slice(0, 5).join('\n')); await sleep(1800); assert.strictEqual(await line(), '', 'nor about one that is being written');
  // a turn the wrong way in the third pair
  await type(TEXT.replace("U' R U R2 U' R //", "U' R U' R2 U' R //")); await sleep(300); assert.strictEqual(await line(), '', 'not at once'); await until("!document.getElementById('fix-line').hidden", 6000); await shot('fix-offer');
  const one = await find(); console.log(one); assert.match(one[0], /^3rd pair U' R U' U R2 U' R$/); await shot('fix-one');
  await ev("(document.querySelector('#fix-line .fix').click(),1)"); await sleep(300); assert.strictEqual((await text()).trim(), TEXT); assert.strictEqual(await line(), '');
  await until("/Estimated time/.test(document.getElementById('solve-time').textContent)", 5000);
  // two mistakes, at a phone's width
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true });
  await type(TEXT.replace("U S' L' S", "U S' L S").replace("U2 F' r U", "U F' r U")); const two = await find(); console.log(two); assert.ok(two.length); await ev("document.getElementById('fix-line').scrollIntoView({block:'center'})"); await shot('fix-two-390');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'nothing sideways');
  await ev("(document.querySelector('#fix-line .fix').click(),1)"); await sleep(300); assert.strictEqual((await text()).trim(), TEXT);
  // a step missing: said so
  await type(TEXT.replace("y R U R' L' U' L // 2nd pair\n", '')); assert.deepStrictEqual(await find(), []); assert.match(await line(), /No change of one or two/);
  // the mistake in the scramble: the right one joins the list, with the solve
  await send('Emulation.clearDeviceMetricsOverride');
  const bad = SCRAMBLE.replace("L' D R'", "L D R'"); await go('index.html'); await ev(`(()=>{localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(bad)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.trim().split(' ').length > 9"); await type(TEXT); const three = await find(); console.log(three); assert.match(three[0], /^Scramble D2/); await shot('fix-scramble');
  await ev("(document.querySelector('#fix-line .fix').click(),1)"); await sleep(600); assert.strictEqual(await scramble(), SCRAMBLE); assert.strictEqual((await text()).trim(), TEXT); assert.strictEqual(await line(), '');
  console.log('find the wrong move passes');
});
