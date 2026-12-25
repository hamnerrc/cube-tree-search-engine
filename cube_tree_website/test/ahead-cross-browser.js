// Look-ahead through the cross in headless Chrome: the setting, the question with the cube standing still, right and missed, the cross played after a miss, its own level, a phone.
//   node test/ahead-cross-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`), phase = () => ev("document.getElementById('frame').dataset.phase"), S = x => ev(`AheadDrill.state.${x}`), key = k => ev(`(()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}));return 1})()`), right = () => S('now.four.findIndex(c=>c.right)');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.Worker=function(){return {postMessage(){},terminate(){},addEventListener(){},removeEventListener(){}}}" });
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,speedOh:20,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  const stopped = "document.getElementById('train-title').innerText === 'Look-ahead' && TrainFrame.state === 'stopped'";
  await go('train.html?1#ahead'); await until(stopped); const press = t => ev(`([...document.querySelectorAll('#frame button')].find(b=>b.textContent.trim()===${JSON.stringify(t)}).click(),1)`);
  await press('The cross'); await until("/one piece/.test(document.getElementById('frame-of').innerText)"); assert.match(await text('#frame-intro'), /not turned yet/); await shot('through-start');
  await key(' '); await until("document.getElementById('frame').dataset.phase==='pick'"); assert.match(await text('#frame-question'), /^After this cross, where will the (green|blue|red|orange) and (green|blue|red|orange) (edge|corner) be\?$/); assert.strictEqual(await text('.frame-moves'), await S('now.q.moves')); await sleep(300); await shot('through-ask');
  assert.ok(await ev("getComputedStyle(document.getElementById('frame-cube')).visibility==='visible' && document.getElementById('frame-cube').getBoundingClientRect().height>100"), 'the cube is there'); assert.strictEqual(await ev("document.querySelectorAll('.places .btn').length"), 4);
  for (let i = 0; i < 7; i++) { if (i % 2) await ev(`document.querySelectorAll('.answers.places .btn')[${await right()}].click()`); else await key(String(await right() + 1)); assert.strictEqual(await phase(), 'pick'); }
  assert.strictEqual(await S('level.dark'), 1, 'three tries, then four right'); assert.match(await text('#frame-question'), /pair be\?$/); assert.strictEqual(await ev("StepsDrill.log.ahead.level('2h').dark"), 0, 'the other kind keeps its own level');
  await key(String((await right() + 1) % 4 + 1)); assert.strictEqual(await phase(), 'done'); await sleep(200); await shot('through-missed'); assert.strictEqual(await text('.frame-moves'), await S('now.q.moves')); await ev("document.getElementById('ahead-again').click()"); assert.strictEqual(await phase(), 'again');
  await until("document.getElementById('frame').dataset.phase==='done'", 12000); await sleep(200); await key(' '); await until("document.getElementById('frame').dataset.phase==='pick'");
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await sleep(500); await shot('through-390'); assert.ok(await ev("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.places .btn')].every(b=>b.getBoundingClientRect().bottom<=innerHeight)"), 'all of it in view');
  // back to a pair
  await send('Emulation.clearDeviceMetricsOverride'); await go('train.html?2#ahead'); await until(stopped); assert.match(await text('#frame-of'), /a pair, up to four/); await press('A pair'); await until("/every turn/.test(document.getElementById('frame-of').innerText)"); await key(' '); await until("document.getElementById('frame').dataset.phase==='see'");
  console.log('look-ahead through the cross passes');
});
