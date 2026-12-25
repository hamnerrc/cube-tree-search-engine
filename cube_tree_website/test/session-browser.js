// The list of this session in every drill, in headless Chrome: an answer taken out with one press or a key, brought back, all at once; the first tries; after a
// reload and in a second tab. Nothing is searched.   node test/session-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep, tab }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`);
  const KEYS = { ' ': ['Space'], Escape: ['Escape'], Backspace: ['Backspace'], z: ['KeyZ'], m: ['KeyM'] }, key = async (k) => { for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: (KEYS[k] || [`Digit${k}`])[0] }); };
  const phase = () => ev("TrainFrame.state==='running'?document.getElementById('frame').dataset.phase:TrainFrame.state"), ready = n => until(`TrainFrame.state === 'stopped' && AlgsDrill.state.cases.length === ${n}`), set = (row, v) => click(`[data-setting="${row}"] [data-v="${v}"]`), rows = (t = { ev }) => t.ev("TrainSession.rows.map(r=>[r.name,r.text,!!r.out,!!r.try])"), data = (t = { ev }) => t.ev("(()=>{const d=AlgsDrill.state.log.data;return [d.reps.length,d.prefs.count||0,Object.values(d.stats['2h']).filter(s=>s.n).length]})()");
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "{const W=window.Worker;window.Worker=function(u,o){return /step-worker/.test(u)?{postMessage(){},terminate(){},addEventListener(){},removeEventListener(){}}:new W(u,o)}}" });
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1#algs'); await ready(78); assert.deepStrictEqual(await rows(), []); assert.match(await text('#session'), /taken out again/); await shot('session-empty');
  const one = async () => { if (await phase() !== 'see') await key(' '); await until("AlgsDrill.state.now && AlgsDrill.state.now.phase === 'see' && AlgsDrill.state.now.t0"); await key(' '); await sleep(170); await key(' '); assert.strictEqual(await phase(), 'done'); await sleep(170); };
  // three tries that do not count, then two that do
  for (let i = 0; i < 5; i++) await one(); let r = await rows(); assert.deepStrictEqual(r.map(x => x[3]), [false, false, true, true, true]); assert.deepStrictEqual((await data()).slice(0, 2), [2, 2]); assert.match(await text('#session'), /do not count/); await shot('session-tries');
  await click('.session-row[data-out=try] .session-back'); assert.strictEqual((await data())[0], 3); assert.strictEqual((await rows())[2][3], false);
  // missed is said after it was counted: the same answer, not another one
  await key('m'); assert.strictEqual((await rows())[0][1], 'missed'); assert.strictEqual((await data())[0], 3); await key('m'); assert.notStrictEqual((await rows())[0][1], 'missed');
  // out by key, again: the one before; back in the same order
  const was = await data(); await key('Backspace'); await key('Backspace'); assert.deepStrictEqual((await rows()).slice(0, 3).map(x => x[2]), [true, true, false]); assert.strictEqual((await data())[0], 1); await shot('session-out'); await key('z'); assert.deepStrictEqual((await rows()).slice(0, 2).map(x => x[2]), [true, false]); await key('z'); assert.deepStrictEqual(await data(), was);
  // by the list, and all at once
  await click('.session-row .session-out'); assert.strictEqual((await data())[0], 2); await click('#session-all'); assert.deepStrictEqual(await data(), [0, 0, 0]); assert.strictEqual(await ev("document.getElementById('session-all').hidden"), true); await key('z'); assert.strictEqual((await data())[0], 2);
  // after a reload: still there, still works; a second tab sees it and can take out as well
  await go('train.html?2#algs'); await ready(78); assert.strictEqual((await rows()).length, 5); await key('Backspace'); assert.strictEqual((await data())[0], 1);
  const u = await tab(); await u.go('train.html?3#algs'); await u.until("TrainFrame.state === 'stopped' && AlgsDrill.state.cases.length === 78"); assert.deepStrictEqual(await rows(u), await rows()); await u.ev("(()=>{document.querySelector('.session-row:nth-child(1) .session-back').click();return 1})()"); await until('AlgsDrill.state.log.data.reps.length === 2'); await until("document.querySelectorAll('.session-row[data-out]').length === 3"); assert.deepStrictEqual(await rows(u), await rows());
  await send('Page.bringToFront'); await one(); await u.until('TrainSession.rows.length === 6'); assert.deepStrictEqual(await data(u), await data()); await u.ev("(()=>{document.querySelector('.session-out').click();return 1})()"); await until('AlgsDrill.state.log.data.reps.length === 2'); assert.deepStrictEqual(await data(u), await data()); await u.close();
  await ev('Records.here.settled()'); await go('train.html?4#algs'); await ready(78); assert.strictEqual((await data())[0], 2); assert.strictEqual((await rows()).length, 6);

  // look-alikes, the last turn, on a cube: each has its list
  await key('Escape'); await click('[data-drill=recognition]'); await until("document.getElementById('train-title').innerText === 'Recognition' && TrainFrame.state === 'stopped'"); assert.deepStrictEqual(await rows(), []); await key(' ');
  for (let i = 0; i < 4; i++) { await until("RecogDrill.state.now.phase === 'see' && RecogDrill.state.now.t0"); await key(' '); const p = await ev('RecogDrill.state.now.four.findIndex(c=>c.x===RecogDrill.state.now.x)'); await key(String((i === 3 ? (p + 1) % 4 : p) + 1)); await sleep(170); }
  r = await rows(); assert.strictEqual(r.length, 4); assert.match(r[0][1], /^said /); assert.strictEqual(await ev("Object.keys(AlgsDrill.state.log.data.mixed).filter(k=>Object.keys(AlgsDrill.state.log.data.mixed[k]).length).length"), 2); await key('Backspace'); assert.strictEqual(await ev("Object.keys(AlgsDrill.state.log.data.mixed).filter(k=>Object.keys(AlgsDrill.state.log.data.mixed[k]).length).length"), 0, 'the mix-up is gone too');
  await key('Escape'); await set('read', 'auf'); assert.deepStrictEqual(await rows(), []); await key(' '); await until("RecogDrill.state.now && RecogDrill.state.now.t0"); await key('1'); assert.strictEqual((await rows()).length, 1);
  await key('Escape'); await click('[data-drill=algs]'); await until("document.getElementById('train-title').innerText === 'Algs' && TrainFrame.state === 'stopped'"); await set('where', 'cube'); await key(' '); await until("AlgsDrill.state.now && AlgsDrill.state.now.phase === 'scramble'"); for (let i = 0; i < 4; i++) { await key(' '); await sleep(200); await key(' '); await sleep(170); if (i < 3) { await key(' '); await until("AlgsDrill.state.now.phase === 'scramble'"); } } r = await rows(); assert.strictEqual(r.length, 4); assert.match(r[0][0], /OLL .*, PLL /); const n = (await data())[0]; await key('Backspace'); assert.strictEqual((await data())[0], n - 2, 'both steps of the solve'); await shot('session-cube');

  // look-ahead: the level goes back too
  await ev("location.hash='ahead'"); await until("document.getElementById('train-title').innerText === 'Look-ahead' && TrainFrame.state === 'stopped'"); await key(' ');
  for (let i = 0; i < 8; i++) { await key(' '); await until("AheadDrill.state.now.phase === 'pick'", 9000); await key(String(await ev('AheadDrill.state.now.four.findIndex(c=>c.right)') + 1)); }
  assert.strictEqual(await ev('AheadDrill.state.level.dark'), 1); assert.strictEqual((await rows()).length, 8); await key('Backspace'); await key('Backspace'); assert.strictEqual(await ev('AheadDrill.state.level.dark'), 0); await key('z'); await key('z'); assert.strictEqual(await ev('AheadDrill.state.level.dark'), 1);

  // a phone
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await go('train.html?5#algs'); await ready(78); await sleep(200); await click('#session-toggle'); await shot('session-phone'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone');
  console.log('session page passes');
});
