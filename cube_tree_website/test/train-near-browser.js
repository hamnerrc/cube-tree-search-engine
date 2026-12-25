// XCross next to the cross in headless Chrome with a stand-in for the step engine: the setting, the hints by button and by key, how much more it takes, off again; a phone.
// Nothing is searched.   node test/train-near-browser.js [screenshot dir]
const assert = require('assert');
const STAND_IN = `(() => { const Real = Worker, undo = s => s.trim().split(/\\s+/).reverse().map(t => t.endsWith("'") ? t[0] : t.endsWith('2') ? t : t + "'").join(' ');
  window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
    postMessage({ id, type, args }) { const row = { hold: '', moves: undo(args.scramble) + " R U R'", score: 1.5, seconds: 1.5, cost: 1, goal: 0 };
      const result = type === 'solve' ? { capped: false, nodes: 0, list: [row] } : type === 'prove' ? { list: [], sure: 0, through: true } : { solved: true, score: 1.5, seconds: 1.5 };
      setTimeout(() => this.onmessage({ data: { id, done: true, result } }), 20); }
    terminate() {} };
  const real = fetch; window.fetch = (u, o) => (/near\\.json/.test(u) ? Promise.resolve(new Response(JSON.stringify({ near: [["R U F' D2 L", 0.1], ["L2 F U' R B", 0.1], ["D R' F2 U L'", 0.1]] }))) : real(u, o)); })()`;
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const text = q => ev(`(document.querySelector(${JSON.stringify(q)})||{}).innerText||''`), key = k => ev(`(()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}));return 1})()`), stopped = "typeof TrainFrame !== 'undefined' && TrainFrame.state === 'stopped'";
  const press = t => ev(`([...document.querySelectorAll('#frame button')].find(b=>b.textContent.trim()===${JSON.stringify(t)}).click(),1)`);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],method:{'2h':'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html#step/cross'); await until(stopped); await press('XCross next to the cross');
  await until("StepsDrill.state.step === 'xcross' && /next to the cross/.test(document.getElementById('frame-of').innerText)"); assert.ok(!/Difficulty/.test(await text('#frame'))); await shot('near-start');
  await key(' '); await until("StepsDrill.state.now && StepsDrill.state.now.done"); assert.strictEqual(await ev('StepsDrill.state.now.more'), 0.1);
  await ev("document.getElementById('train-hint').click()"); assert.match(await text('#frame-hint'), /It puts in the .* pair/); assert.ok(!/It starts with/.test(await text('#frame-hint')));
  await key('h'); assert.match(await text('#frame-hint'), /It starts with \S+ \S+/); await shot('near-hints'); await key('h'); assert.strictEqual(await ev('StepsDrill.state.now.shown'), true);
  assert.match(await text('#frame-hint'), /^Only 0\.\d\d s more than the best cross\.$/); await shot('near-shown');
  await key(' '); await until("StepsDrill.state.now && !StepsDrill.state.now.shown && StepsDrill.state.now.done"); assert.ok(!/It puts in/.test(await text('#frame-hint')), 'the hints start over');
  await ev("StepsDrill.state.now.list[0].hold"); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await key('h'); await sleep(300); await shot('near-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  await send('Emulation.clearDeviceMetricsOverride'); await go('train.html?2#step/xcross'); await until(stopped); assert.match(await text('#frame-of'), /next to the cross/, 'kept'); await press('Random'); await until("!/next to/.test(document.getElementById('frame-of').innerText)");
  console.log('XCross next to the cross passes');
});
