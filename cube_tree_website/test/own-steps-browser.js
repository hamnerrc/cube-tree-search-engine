// Steps out of own solves, in headless Chrome: a step practiced from the menu of its line on Reconstruct, first in Next on the Trainer, asked, answered, gone for some days; another kind of scramble.
//   node test/own-steps-browser.js [screenshot dir]        (searches are a stand-in with one answer; a solution is timed by the page's own engine)
const assert = require('assert'), C = require('../js/facelet-cube.js');
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", LINES = ["x2 y' // inspection", "R' U F' L D2 F' // cross", "U S' L' S // 1st pair", "y R U R' L' U' L // 2nd pair", "U' R U R2 U' R // 3rd pair", "R U2 R' U2 R U' R' // 4th pair", "U' F R U R' U F' U2 F' r U r' // oll 18", "U2 R' U R' U' R' U' R' U R U R2 // pll u+"];
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); this.w = new Real(url, o); this.w.onmessage = e => this.onmessage(e); }
  postMessage(m) { if (m.type === 'grade') this.w.postMessage(m); else setTimeout(() => this.onmessage({ data: { id: m.id, done: true, result: { capped: false, nodes: 0, sure: 0, list: [{ hold: '', moves: "R U R'", score: 0.1, seconds: 0.1 }] } } }), 30); } terminate() { this.w.terminate(); } }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, send }) => {
  const text = q => ev(`(document.querySelector(${JSON.stringify(q)})||{}).textContent`), click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), before = n => `${SCRAMBLE} ${LINES.slice(0, n).map(l => l.split(' //')[0]).join(' ')}`;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html'); await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('train.html#own'); await until("TrainFrame.state === 'stopped' && TrainFrame.drill.id === 'steps'", 20000); assert.match(await text('#frame-more'), /^No steps yet/); assert.ok(await ev("document.getElementById('frame-go').disabled"));
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.trim().split(' ').length > 9");
  await ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(LINES.join('\n'))};e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await until("document.querySelectorAll('.line-secs').length === 7", 8000);
  await click('.line-no[data-i="2"]'); await until("!!document.querySelector('.line-practice')", 30000); await click('.line-practice'); assert.strictEqual(await text('.line-practice'), 'In the Trainer'); await shot('own-menu');
  await go('train.html'); await until("!!document.querySelector('[data-next]')", 20000); assert.strictEqual(await ev("document.querySelector('[data-next]').dataset.next"), 'own'); assert.match(await text('[data-next=own]'), /1 step is due/); await shot('own-next'); await click('[data-next=own]');
  await until("TrainFrame.state !== 'stopped' || location.hash === '#own'"); await until("TrainFrame.drill.id === 'steps'"); if (await ev("TrainFrame.state === 'stopped'")) { await shot('own-start'); await click('#frame-go'); }
  await until('StepsDrill.state.now && StepsDrill.state.now.t0', 20000); const p = await ev('[StepsDrill.state.now.scramble, StepsDrill.state.now.hold||"", StepsDrill.state.step]'); assert.strictEqual(C.applyAlgorithm(C.SOLVED_FACELETS, p.slice(0, 2).join(' ')), C.applyAlgorithm(C.SOLVED_FACELETS, before(3)));
  assert.strictEqual(p[2], 'pair2'); assert.match(await text('#frame-hint'), /^From a solve: 2nd pair/i); await click('#train-show'); await until("!!document.querySelector('.asked')"); assert.match(await text('#frame-answer'), /In the solve/); await shot('own-shown');
  await until("!!document.querySelector('.train-mine')"); await click('.train-list:not(.asked) .train-mine'); const e = await ev("StepsDrill.log.pref('own')"); assert.strictEqual(e.length, 1); assert.strictEqual(e[0].stage, 1); assert.ok(e[0].due > Date.now() + 5 * 864e5);
  // nothing else is due: it ends
  await click('#frame-go'); await until("TrainFrame.state === 'stopped'"); assert.match(await text('#frame-more'), /^Nothing is due\. The next step comes back on \w+ \d+\.$/); await shot('own-done');
  await ev("([...document.querySelectorAll('#frame-setup button')].find(b=>b.textContent==='Random').click(),1)"); assert.strictEqual(await ev('location.hash'), '#step/pair2'); assert.ok(!await ev("document.getElementById('frame-go').disabled"));
  await go('train.html'); await until("!!document.querySelector('[data-next]')", 20000); assert.ok(await ev("!document.querySelector('[data-next=own]')"));
  console.log('steps out of own solves pass');
});
