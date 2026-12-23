// Look-ahead practice in headless Chrome: a pair turned at the solver's speed, the last turns dark, the place picked by key and by tap, the solve goes on,
// a miss shows both places; the level kept per hand; the menu; a phone.   node test/ahead-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`), phase = () => ev("document.getElementById('ahead-field').dataset.phase"), S = x => ev(`AheadPage.state.${x}`), hid = q => ev(`document.querySelector(${JSON.stringify(q)}).offsetParent === null`);
  const key = k => ev(`(()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}));return 1})()`), right = () => ev("AheadPage.state.now.four.findIndex(c=>c.right)");
  // (a step's engine that never answers: nothing is searched here)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.Worker=function(){return {postMessage(){},terminate(){},addEventListener(){},removeEventListener(){}}}" });
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,speedOh:20,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1'); await until("document.querySelector('[data-drill=ahead]')"); await ev("document.querySelector('[data-drill=ahead]').click()"); await until("/^No cube/.test(document.getElementById('ahead-hint').innerText)");
  assert.strictEqual(await text('#train-title'), 'Look-ahead'); assert.ok(await hid('#drill-field') && await hid('#train-body') && await hid('#train-level-box')); assert.match(await text('#ahead-lists'), /Every turn is shown/); await shot('ahead-start');
  let end = '', i = 0;
  const ask = async () => { assert.strictEqual(await phase(), 'see'); assert.match(await text('#ahead-hint'), /Next is the (green|blue|red|orange) and (green|blue|red|orange) pair/); assert.strictEqual(await text('#ahead-moves'), await S('now.q.moves')); const n = await S('now.i'), start = await S('now.q.start'); if (n) assert.strictEqual(start, end, 'the solve goes on'); end = await ev('applyAlgorithm(AheadPage.state.now.q.start, AheadPage.state.now.q.moves)'); };
  // five right: at the solver's speed, then one turn dark
  await key(' '); await ask(); await shot('ahead-see');
  for (; i < 5; i++) {
    if (i) await ask(); const want = await ev("1000*AheadPage.state.now.q.seconds*Pace.factor('2h')"), t = await ev('performance.now()'), dark = await S('level.dark'); await key(' '); assert.strictEqual(await phase(), 'turn'); assert.strictEqual(await text('#ahead-moves'), '');
    if (dark) await until("document.getElementById('ahead-field').dataset.dark==='1' && getComputedStyle(document.getElementById('ahead-cube')).visibility==='hidden'", 6000);
    await until("document.getElementById('ahead-field').dataset.phase==='pick'", 8000); const took = await ev('performance.now()') - t; assert.ok(took > want * 0.8 && took < want * 1.6 + 400, `${took} ms for ${want}`); await sleep(120); if (!i) await shot('ahead-pick'); assert.strictEqual(await ev("document.querySelectorAll('.ahead-four canvas').length"), 4);
    if (i % 2) await ev(`document.querySelectorAll('.ahead-four .btn')[${await right()}].click()`); else await key(String(await right() + 1));
  }
  assert.deepStrictEqual([await S('done'), await S('missed'), await S('level.dark')], [5, 0, 1]); assert.match(await text('#ahead-lists'), /The last turn is dark/);
  // a miss: both places, shown again, then on
  await ask(); await key(' '); await until("document.getElementById('ahead-field').dataset.phase==='pick'", 8000); await key(String((await right() + 1) % 4 + 1)); assert.strictEqual(await phase(), 'done'); await sleep(150); await shot('ahead-missed'); assert.strictEqual(await ev("document.querySelectorAll('.drill-pair canvas').length"), 2);
  await ev("document.getElementById('ahead-again').click()"); assert.strictEqual(await phase(), 'again'); await until("document.getElementById('ahead-field').dataset.phase==='done'", 8000); await sleep(200); await key(' '); await ask(); assert.strictEqual(await S('missed'), 1);
  // kept, per hand; from here to a step and to the algs and back
  await go('train.html?2#ahead'); await until("AheadPage.state.level && AheadPage.state.level.dark === 1"); await ev("document.querySelector('[data-hand=oh]').click()"); await until("AheadPage.state.level && AheadPage.state.level.dark === 0"); await ev("location.hash='algs'"); await until("DrillPage.state.cases.length === 78 && document.getElementById('ahead').hidden && !document.getElementById('drill').hidden");
  await ev("location.hash='step/cross'"); await until("!document.getElementById('train-body').hidden && document.getElementById('ahead').hidden"); await ev("location.hash='ahead'"); await until("!document.getElementById('ahead').hidden && document.getElementById('train-body').hidden && document.getElementById('drill').hidden");
  // a phone
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await go('train.html?3#ahead'); await until("/^No cube/.test(document.getElementById('ahead-hint').innerText)"); await key(' '); await key(' '); await until("document.getElementById('ahead-field').dataset.phase==='pick'", 12000); await sleep(200); await shot('ahead-phone'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone');
  console.log('look-ahead page passes');
});
