// The Train page in headless Chrome: a first step graded, the day's problem, the space bar, the history. (The algs: drill-browser.js)
// Not in the default run (it needs Chrome):  node test/train-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`);
  // (the settings are there while it is stopped)
  const set = async (row, v) => { await ev('TrainFrame.stop()'); await click(`[data-setting="${row}"] [data-v="${v}"]`); }, begin = async () => { await until("TrainFrame.state === 'stopped'"); await key(' '); };
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : `Key${k.toUpperCase()}`, text: type === 'keyDown' ? k : undefined }); };
  await go('train.html#step/cross'); await begin(); await until("/^[URFDLB]/.test((document.querySelector('.frame-moves')||{}).textContent)");   // (no profile)
  await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white','yellow'],method:{'2h':'CFOP',oh:'Roux'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1#step/cross'); await begin(); await until("/^[URFDLB]/.test((document.querySelector('.frame-moves')||{}).textContent)");
  assert.strictEqual(await text('#frame-of'), 'Cross'); assert.match(await text('#train-menu-list'), /^Next\s+Algs\s+Recognition\s+Steps\s+Look-ahead/);
  assert.ok(+(await text('#frame-clock')) <= 15); await shot('train-problem');
  await click('#train-show'); await until("document.querySelectorAll('.train-row').length === 10 && /Best solutions/.test(document.querySelector('.train-answer').innerText)", 60000);
  const first = await text('.frame-moves'), best = await ev('StepsDrill.state.now.list.map(x=>({hold:x.hold,moves:x.moves,seconds:x.seconds,score:x.score}))');
  assert.ok(best.every((x, i) => !i || best[i - 1].score <= x.score)); assert.ok(best.every(x => ['', 'y', 'y2', "y'", 'x2', 'x2 y', 'x2 y2', "x2 y'"].includes(x.hold)), 'only the solver\'s colours');
  await click('.train-play'); await sleep(300); await shot('train-best');
  console.log(`first step: ${first} | ${best[0].hold} | ${best[0].moves}`);
  // the day's problem, answered with its third best, typed without the hold
  await set('scrambles', 'daily'); await key(' '); await until("/Daily challenge/.test(document.getElementById('frame-hint').textContent)"); const day = await text('.frame-moves');
  assert.strictEqual(day, await ev("Train.daily('cross')")); await until('StepsDrill.state.now.done', 60000);
  await key(' '); await sleep(200); await key(' ');   // (planned, turned)
  await ev("(()=>{document.getElementById('train-own').value=StepsDrill.state.now.list[2].moves;document.getElementById('train-form').requestSubmit();return 1})()");
  await until("document.querySelector('.train-row.own') && TrainSession.rows.length", 60000); assert.match(await text('.train-answer'), /^Yours is/); console.log(`${(await text('.train-answer')).split('\n')[0]}; ${await text('#session-sum')}`); await shot('train-own');
  await key(' '); await until("!/Daily challenge/.test(document.getElementById('frame-hint').textContent) && !StepsDrill.state.now.shown"); assert.notStrictEqual(await text('.frame-moves'), day);
  // a wrong one
  await until('StepsDrill.state.now.done', 60000); await click('#train-show');
  await ev("(()=>{document.getElementById('train-own').value='R U';document.getElementById('train-form').requestSubmit();return 1})()"); await until("/finish the Cross/.test(document.getElementById('train-note').textContent)", 60000);
  // hard
  await set('level', 'hard'); await key(' '); await until("/^[URFDLB]/.test((document.querySelector('.frame-moves')||{}).textContent) && !StepsDrill.state.now.shown", 90000);
  await set('level', 'any');
  // later steps: the pairs before it are in, every answer does the step, one's own is graded; the day's is the same twice
  for (const [id, name] of [['pair2', '2nd pair'], ['pair4', '4th pair'], ['sb', 'Second block'], ['ulur', 'UL + UR'], ['eo-pair3', '3rd pair']]) {
    await ev(`location.hash='step/${id}'`); await until(`document.getElementById('frame-of').textContent === '${name}' && TrainFrame.state === 'stopped'`); await key(' '); await until(`StepsDrill.state.now && StepsDrill.state.now.step === '${id}' && /^[URFDLB]/.test((document.querySelector('.frame-moves')||{}).textContent)`);
    if (id === 'pair2') await shot('train-pair');
    const t = Date.now(); await until('StepsDrill.state.now.list && StepsDrill.state.now.list.length', 90000); const shownAfter = Date.now() - t; await until('StepsDrill.state.now.done', 120000);
    await click('#train-show');
    await ev("(()=>{document.getElementById('train-own').value=(StepsDrill.state.now.list[1]||StepsDrill.state.now.list[0]).moves;document.getElementById('train-form').requestSubmit();return 1})()");
    await until("document.querySelector('.train-row.own')", 60000); assert.match(await text('.train-answer'), /^Yours is/);
    console.log(`${name}: ${await text('#frame-hint')} | ${(await ev('StepsDrill.state.now.list[0]')).moves} | first answer after ${shownAfter} ms, all after ${Date.now() - t} ms`);
  }
  await shot('train-later'); const daily = async () => { await set('scrambles', 'daily'); await key(' '); await until("/Daily challenge/.test(document.getElementById('frame-hint').textContent)"); return text('.frame-moves'); }; { const a = await daily(); assert.strictEqual(await daily(), a); }
  // one-handed: Roux's first block
  await ev("location.hash='step/fb'"); await click('[data-hand=oh]'); await until("/^First block/.test(document.getElementById('frame-of').textContent) && TrainFrame.state === 'stopped'"); await key(' '); await until('StepsDrill.state.now && StepsDrill.state.now.done', 90000);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(300); await click('#train-show'); await sleep(300); await shot('train-phone');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone');
  console.log('train page passes');
});
