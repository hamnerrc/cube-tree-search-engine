// Measured hands and two algs on a cube, in headless Chrome: from Options to the triggers, a go repeated, the outcome, the algs in another order with it and as before without it;
// Compare, Time both, the outcome and back.   node test/measure-hands-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const text = q => ev(`(document.querySelector(${JSON.stringify(q)})||{}).innerText||''`), key = k => ev(`(()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}));return 1})()`), click = q => ev(`(document.querySelector(${JSON.stringify(q)}).click(),1)`), phase = () => ev("document.getElementById('frame').dataset.phase");
  const stopped = "typeof TrainFrame !== 'undefined' && TrainFrame.state === 'stopped' && !document.getElementById('frame-setup').hidden && document.getElementById('frame-of').innerText";
  await go('index.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],method:{'2h':'CFOP'}},prefs:{look:'full'}});cubeProfiles.signIn(p.id);return 1})()");
  const top = "(async()=>{const l=await AlgData.subset('pll',0,'2h');return l.map(c=>[c.algs[0].alg,Math.round(100*c.algs[0].cs)/100,c.top.alg])})()";
  await go('algs.html'); await until("typeof AlgData !== 'undefined' && document.querySelectorAll('.case-tile').length > 1"); const usual = await ev(top);
  await click('#settings-btn'); await until("document.getElementById('settings') && document.getElementById('settings').open"); await click('#tab-hands'); await sleep(200); assert.ok(await ev("document.getElementById('measure-hands').offsetParent !== null && document.getElementById('measured-on').closest('label').hidden")); await shot('hands-options');
  assert.strictEqual(await ev("document.querySelector('#measure-hands a').getAttribute('href')"), 'train.html#hands');
  await go('train.html#hands'); await until(stopped); assert.match(await text('#frame-intro'), /short triggers/); await shot('hands-start');
  await key(' '); await until("document.getElementById('frame').dataset.phase==='see'"); assert.strictEqual(await text('.frame-moves'), "R U R' U'"); assert.match(await text('#frame-hint'), /6 times in a row.*1 of 27/); assert.ok(await ev("!document.getElementById('clock-repeat')")); await shot('hands-see');
  await key(' '); assert.strictEqual(await phase(), 'turn'); await sleep(350); await shot('hands-turn'); await key(' '); assert.strictEqual(await phase(), 'see'); assert.match(await text('#frame-hint'), /2 times in a row.*2 of 27.*0\.\d\d s/);
  await click('#clock-repeat'); assert.match(await text('#frame-hint'), /6 times in a row.*1 of 27/); assert.strictEqual(await ev("document.querySelectorAll('.session-row').length"), 1);
  // (the rest as hands would have it whose M moves take long; the last one by the key)
  await ev("(()=>{const R=HandsDrill.state.rows;let t=1;for(let x;(x=Hands.next(R,'2h'))&&R.filter(r=>!r.out).length<26;){const p=Hands.parts(x[1],'2h');R.push({t:t++,x:x[0],s:0.4+2*x[2]*Object.entries(p).reduce((a,[k,v])=>a+v*(k==='M'?1.7:1),0)*(1+0.01*(t%3))})}return 1})()");
  for (let i = 0; i < 3 && await ev("TrainFrame.state") === 'running'; i++) { await key(' '); await sleep(900); await key(' '); }
  await until("TrainFrame.state === 'stopped'"); assert.match(await text('#frame-said'), /^Measured/); assert.match(await text('.hands-list'), /M moves\s*\d+% longer/); await sleep(200); await shot('hands-done');
  assert.strictEqual(await ev('TrainFrame.state'), 'stopped'); const k = await ev("Hands.used('2h')"); assert.ok(k.M > 1.4 && k.M < 1.9, JSON.stringify(k));
  await go('algs.html?1#pll'); await until("typeof AlgData !== 'undefined' && document.querySelectorAll('.case-tile').length > 1"); const mine = await ev(top); assert.ok(mine.every(x => x[0] === x[2])); assert.ok(mine.some((x, i) => x[1] !== usual[i][1]));
  // off in Options: as before, at once
  await click('#settings-btn'); await until("document.getElementById('settings') && document.getElementById('settings').open"); await click('#tab-hands'); await click('#measured-on'); assert.deepStrictEqual(await ev(top), usual); await click('#settings-close');
  // two algs by turns
  await ev("location.hash='pll/ua'"); await ev("1"); const id = await ev("(async()=>{const n=await AlgData.names('pll');return n[0][0][0]})()"); await ev(`location.hash=${JSON.stringify(id)}`); await until("document.querySelectorAll('#alg-list li').length > 1");
  await ev("(()=>{const r=document.querySelector('#alg-list .alg-move');r.focus();r.dispatchEvent(new KeyboardEvent('keydown',{key:'c',bubbles:true,cancelable:true}));return 1})()"); await until("!document.getElementById('compare-pick').hidden"); await ev("([...document.querySelectorAll('#alg-list .alg-move:not(.held)')][0].click(),1)"); await until("!!document.querySelector('.compare-race')"); const to = await ev("document.querySelector('.compare-race').getAttribute('href')"); await shot('race-compare');
  await go(to); await until(stopped); assert.ok((await text('#frame-of')).length > 1); assert.strictEqual(await ev("document.querySelectorAll('.race-list li').length"), 2); await shot('race-start');
  const algs = await ev('HandsDrill.state.two.algs'), seen = []; await key(' ');
  for (let i = 0; i < 10; i++) { await until("document.getElementById('frame').dataset.phase==='see'"); const m = await text('.frame-moves'); seen.push(algs.indexOf(m)); await key(' '); await sleep(m === algs[0] ? 230 : 420); await key(' '); }
  assert.deepStrictEqual(seen, [0, 1, 1, 0, 0, 1, 1, 0, 0, 1]); await until("TrainFrame.state === 'stopped'"); assert.match(await text('.race-says'), /^Alg 1 is 0\.\d\d s faster/); await shot('race-done'); assert.match(await ev("document.querySelector('.frame-list .link-btn').getAttribute('href')"), /^algs\.html#pll\//);
  await go('train.html?3#race/%7Bbad'); await until("typeof TrainFrame !== 'undefined' && /no two algs/.test(document.getElementById('frame-intro').innerText)"); assert.strictEqual(await ev("document.getElementById('frame-go').disabled"), true);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await go('train.html?4#hands'); await until(stopped); await shot('hands-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  console.log('measured hands and two algs on a cube pass');
});
