// Look-ahead practice in headless Chrome: a pair turned at the solver's speed, the last turns dark, the place picked by key and by tap, the solve goes on,
// a miss shows both places; the level kept per hand; the menu; a phone.   node test/ahead-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`), phase = () => ev("document.getElementById('frame').dataset.phase"), open = () => until("document.getElementById('train-title').innerText === 'Look-ahead' && TrainFrame.state === 'stopped'"), S = x => ev(`AheadDrill.state.${x}`), hid = q => ev(`document.querySelector(${JSON.stringify(q)}).offsetParent === null`);
  const key = k => ev(`(()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}));return 1})()`), right = () => ev("AheadDrill.state.now.four.findIndex(c=>c.right)");
  // (a step's engine that never answers: nothing is searched here)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.Worker=function(){return {postMessage(){},terminate(){},addEventListener(){},removeEventListener(){}}}" });
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,speedOh:20,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1'); await until("document.querySelector('[data-drill=ahead]')"); await ev("document.querySelector('[data-drill=ahead]').click()"); await open();
  assert.ok(await hid('#frame-field')); assert.match(await text('#frame-intro'), /^No cube/); assert.match(await text('#frame-of'), /every turn is shown/); await shot('ahead-start');
  let end = '', i = 0;
  const ask = async () => { assert.strictEqual(await phase(), 'see'); assert.match(await text('#frame-question'), /Next is the (green|blue|red|orange) and (green|blue|red|orange) pair/); assert.strictEqual(await text('.frame-moves'), await S('now.q.moves')); const n = await S('now.i'), start = await S('now.q.start'); if (n) assert.strictEqual(start, end, 'the solve goes on'); end = await ev('applyAlgorithm(AheadDrill.state.now.q.start, AheadDrill.state.now.q.moves)'); };
  // five right: at the solver's speed, then one turn dark
  await key(' '); await ask(); await shot('ahead-see');
  for (; i < 5; i++) {
    if (i) await ask(); const want = await ev("1000*AheadDrill.state.now.q.seconds*Pace.factor('2h')"), t = await ev('performance.now()'), dark = await S('level.dark'); await key(' '); assert.strictEqual(await phase(), 'turn'); assert.strictEqual(await text('#frame-answer'), '');
    if (dark) await until("document.getElementById('frame').dataset.phase==='turn' && getComputedStyle(document.getElementById('frame-cube')).visibility==='hidden'", 6000);
    await until("document.getElementById('frame').dataset.phase==='pick'", 8000); const took = await ev('performance.now()') - t; assert.ok(took > want * 0.8 && took < want * 1.6 + 400, `${took} ms for ${want}`); await sleep(120); if (!i) await shot('ahead-pick'); assert.strictEqual(await ev("document.querySelectorAll('.answers.places canvas').length"), 4);
    if (i % 2) await ev(`document.querySelectorAll('.answers.places .btn')[${await right()}].click()`); else await key(String(await right() + 1));
    // (the first three are tries, until they are said to count)
    if (i === 2) await ev("(()=>{let b;while((b=document.querySelector('.session-row[data-out=try] .session-back')))b.click();return 1})()");
  }
  assert.deepStrictEqual([await ev('TrainSession.rows.length'), await ev('TrainSession.rows.filter(r=>r.bad).length'), await S('level.dark')], [5, 0, 1]); assert.match(await text('#frame-of'), /the last turn is dark/);
  // a miss: both places, shown again, then on
  await ask(); await key(' '); await until("document.getElementById('frame').dataset.phase==='pick'", 8000); await key(String((await right() + 1) % 4 + 1)); assert.strictEqual(await phase(), 'done'); await sleep(150); await shot('ahead-missed'); assert.strictEqual(await text('#session-sum'), '6 done, 1 missed', 'no times in this drill'); assert.strictEqual(await ev("document.querySelectorAll('.pair canvas').length"), 2);
  await ev("document.getElementById('ahead-again').click()"); assert.strictEqual(await phase(), 'again'); await until("document.getElementById('frame').dataset.phase==='done'", 8000); await sleep(200); await key(' '); await ask(); assert.strictEqual(await ev('TrainSession.rows.filter(r=>r.bad).length'), 1);
  // kept, per hand; from here to a step and to the algs and back
  await go('train.html?2#ahead'); await open(); await until("AheadDrill.state.level && AheadDrill.state.level.dark === 1"); await ev("document.querySelector('[data-hand=oh]').click()"); await until("AheadDrill.state.level && AheadDrill.state.level.dark === 0"); await ev("location.hash='algs'"); await until("AlgsDrill.state.cases.length === 78 && TrainFrame.state === 'stopped' && document.getElementById('train-title').innerText === 'Algs'");
  await ev("location.hash='step/cross'"); await until("document.getElementById('train-title').innerText === 'Steps' && TrainFrame.state === 'stopped'"); await ev("location.hash='ahead'"); await open();
  // a phone
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await go('train.html?3#ahead'); await open(); await key(' '); await key(' '); await until("document.getElementById('frame').dataset.phase==='pick'", 12000); await sleep(200); await shot('ahead-phone'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone');
  console.log('look-ahead page passes');
});
