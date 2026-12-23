// The Train page in headless Chrome: a first step graded, the day's problem, an alg set, the space bar, the history.
// Not in the default run (it needs Chrome):  node test/train-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`);
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : `Key${k.toUpperCase()}`, text: type === 'keyDown' ? k : undefined }); };
  await go('train.html'); await until("/^[URFDLB]/.test(document.getElementById('train-problem').textContent)");   // (no profile)
  await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white','yellow'],method:{'2h':'CFOP',oh:'Roux'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1'); await until("/^[URFDLB]/.test(document.getElementById('train-problem').textContent)");
  assert.strictEqual(await text('#train-title'), 'Cross'); assert.match(await text('#train-menu'), /My steps\s+Cross[\s\S]*1st pair[\s\S]*4th pair[\s\S]*My algs\s+OLL/i);
  assert.ok(+(await text('#train-clock')) <= 15); await shot('train-problem');
  await key(' '); await until("document.querySelectorAll('.train-row').length === 10 && /Fastest solutions/.test(document.getElementById('train-answer').innerText)", 60000);
  const first = await text('#train-problem'), best = await ev('TrainPage.state.now.list.map(x=>({hold:x.hold,moves:x.moves,seconds:x.seconds}))');
  assert.ok(best.every((x, i) => !i || best[i - 1].seconds <= x.seconds)); assert.ok(best.every(x => ['', 'y', 'y2', "y'", 'x2', 'x2 y', 'x2 y2', "x2 y'"].includes(x.hold)), 'only the solver\'s colours');
  await click('.train-play'); await sleep(300); await shot('train-best');
  console.log(`first step: ${first} | ${best[0].hold} | ${best[0].moves}`);
  // the day's problem, answered with its third best, typed without the hold
  await click('#train-day'); await until("/Problem of the day/.test(document.getElementById('train-kind').textContent)"); const day = await text('#train-problem');
  assert.strictEqual(day, await ev("Train.daily('cross')")); await until('TrainPage.state.now.done', 60000);
  await ev("(()=>{document.getElementById('train-own').value=TrainPage.state.now.list[2].moves;document.getElementById('train-form').requestSubmit();return 1})()");
  await until("document.querySelector('.train-row.own') && document.getElementById('train-history').hidden === false", 60000); assert.match(await text('#train-answer'), /^Yours is/); console.log(`${(await text('#train-answer')).split('\n')[0]}; ${await text('#train-history-title')}`); await shot('train-own');
  await key(' '); await until("!/Problem of the day/.test(document.getElementById('train-kind').textContent) && !TrainPage.state.now.shown"); assert.notStrictEqual(await text('#train-problem'), day);
  // a wrong one
  await ev("(()=>{document.getElementById('train-own').value='R U';document.getElementById('train-form').requestSubmit();return 1})()"); await until("/finish the Cross/.test(document.getElementById('train-note').textContent)", 60000);
  // hard
  await ev("(()=>{const s=document.getElementById('train-level');s.value='hard';s.dispatchEvent(new Event('change'));return 1})()"); await until("/^[URFDLB]/.test(document.getElementById('train-problem').textContent) && !TrainPage.state.now.shown", 90000);
  await ev("(()=>{const s=document.getElementById('train-level');s.value='any';s.dispatchEvent(new Event('change'));return 1})()");
  // later steps: the pairs before it are in, every answer does the step, one's own is graded; the day's is the same twice
  for (const [id, name] of [['pair2', '2nd pair'], ['pair4', '4th pair'], ['sb', 'Second block'], ['ulur', 'UL + UR'], ['eo-pair3', '3rd pair']]) {
    await ev(`location.hash='step/${id}'`); await until(`document.getElementById('train-title').textContent === '${name}' && TrainPage.state.now && TrainPage.state.now.step === '${id}' && /^[URFDLB]/.test(document.getElementById('train-problem').textContent)`);
    if (id === 'pair2') await shot('train-pair');
    const t = Date.now(); await until('TrainPage.state.now.list && TrainPage.state.now.list.length', 90000); const shownAfter = Date.now() - t; await until('TrainPage.state.now.done', 120000);
    await ev("(()=>{document.getElementById('train-own').value=TrainPage.state.now.list[1].moves;document.getElementById('train-form').requestSubmit();return 1})()");
    await until("document.querySelector('.train-row.own')", 60000); assert.match(await text('#train-answer'), /^Yours is/);
    console.log(`${name}: ${await text('#train-kind')} | ${(await ev('TrainPage.state.now.list[0]')).moves} | first answer after ${shownAfter} ms, all after ${Date.now() - t} ms`);
  }
  // the next step: a time for it after each solution, in the order of both together
  for (const [id, next] of [['cross', '1st pair'], ['xcross', '2nd pair'], ['pair3', '4th pair'], ['pair4', 'oll ']]) {
    await ev(`location.hash='step/${id}'`); await until(`TrainPage.state.now && TrainPage.state.now.step === '${id}' && /^[URFDLB]/.test(document.getElementById('train-problem').textContent)`);
    if (!await ev('TrainPage.state.now.shown')) await click('#train-go');
    await until("document.querySelector('.train-look')", 120000); const t = Date.now(); await click('.train-look'); await until("TrainPage.state.now.look === 'done'", 180000);
    const l = await ev("TrainPage.state.now.list.slice(0,10).map(x=>[x.seconds,x.next&&x.next.name,x.next&&x.next.seconds])"), shown = await ev("[...document.querySelectorAll('.train-row:not(.own) .time')].map(e=>e.textContent)");
    const sums = shown.filter(x => x.includes('+')).map(x => x.split('+').reduce((a, b) => a + parseFloat(b), 0));
    assert.ok(sums.length >= 5, shown.join()); assert.ok(sums.every((x, i) => !i || sums[i - 1] <= x + 0.021), sums.join()); assert.ok(l.some(x => x[1] && x[1].startsWith(next)), JSON.stringify(l));
    assert.ok(!l.some(x => /oll oll/.test(x[1])), JSON.stringify(l)); if (id !== 'pair3') await shot(`train-look-${id}`);
    console.log(`${id}, next: ${l.map(x => (x[1] ? `${x[1]} ${x[2].toFixed(2)}` : '-')).join(', ')} | ${Date.now() - t} ms`);
  }
  await shot('train-later'); await click('#train-day'); await until("/Problem of the day/.test(document.getElementById('train-kind').textContent)"); { const a = await text('#train-problem'); await click('#train-day'); await sleep(300); assert.strictEqual(await text('#train-problem'), a); }
  // algs: every answer shown solves the case shown
  await ev("location.hash='set/pll'"); await until("TrainPage.state.now && TrainPage.state.now.set === 'pll'"); assert.ok(await ev("document.getElementById('train-own-row').hidden"));
  for (let i = 0; i < 12; i++) {
    const id = await ev('TrainPage.state.now.id'); await key(' '); await until("document.querySelectorAll('.train-row').length > 0");
    const ok = await ev("[...document.querySelectorAll('.train-row .alg')].every(e=>{const s=applyAlgorithm(TrainPage.state.now.face,e.textContent.replace(/[()]/g,''));const f=[0,9,18,27,36,45].map(k=>s.slice(k,k+9));return [...'URFDLB'].flatMap(x=>[0,1,2,3].map(n=>Array(n).fill(x).join(' '))).some(m=>{const t=applyAlgorithm(s,m);return [0,9,18,27,36,45].every(k=>new Set(t.slice(k,k+9)).size===1)})})"); assert.ok(ok, `${id}: an alg shown does not solve it`);
    if (i === 1) { await key('m'); assert.strictEqual(await ev("document.getElementById('train-miss').getAttribute('aria-pressed')"), 'true'); await shot('train-alg'); }
    await key(' '); await until(`TrainPage.state.now && TrainPage.state.now.id !== '${id}' && !TrainPage.state.now.shown`);
  }
  assert.match(await text('#train-history-title'), /12 cases shown, 1 missed/); console.log(await text('#train-history-title'));
  // one-handed: Roux's first block
  await ev("location.hash=''"); await click('[data-hand=oh]'); await until("document.getElementById('train-title').textContent === 'First block'"); await until('TrainPage.state.now && TrainPage.state.now.done', 90000);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(300); await click('#train-go'); await sleep(300); await shot('train-phone');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone');
  await ev("location.hash='step/cross'"); await click('[data-hand="2h"]'); await until("TrainPage.state.now && TrainPage.state.now.step === 'cross'"); if (!await ev('TrainPage.state.now.shown')) await click('#train-go');
  await until("document.querySelector('.train-look')", 120000); await click('.train-look'); await until("TrainPage.state.now.look === 'done'", 180000); await sleep(200); await shot('train-look-phone');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone (next step)');
  console.log('train page passes');
});
