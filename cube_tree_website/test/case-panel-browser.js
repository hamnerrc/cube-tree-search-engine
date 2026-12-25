// What stands under the algs of a case, in headless Chrome: relatives, from each side, looks like; a move of the alg pressed.
//   node test/case-panel-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await go('index.html');
  await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('algs.html#oll/oll-27'); await until("/Sune/.test(document.getElementById('case-title').textContent) && document.querySelector('.case-relatives') !== null", 20000);
  const text = () => ev("document.getElementById('case-more').innerText"); console.log(await text());
  assert.match(await text(), /Mirror|Inverse/); assert.ok(await ev("document.querySelectorAll('.case-part').length === 2 && ![...document.querySelectorAll('.case-part')].some(d=>d.open) && document.getElementById('case-sureness').hidden"));
  // both parts opened: they stay open for the next case
  await ev("(document.querySelectorAll('.case-part > summary').forEach(s=>s.click()),1)"); await until("document.querySelectorAll('.side-row').length > 0 && document.querySelectorAll('.alike-case').length === 3", 20000);
  console.log(await text()); assert.strictEqual(await ev("document.querySelectorAll('.side-row').length"), 4); await ev("(document.getElementById('case-more').scrollIntoView({block:'end'}),1)"); await sleep(200); await shot('case-panel');
  // a relative opens
  const to = await ev("document.querySelector('.case-relatives .link-btn').textContent"); await ev("(document.querySelector('.case-relatives .link-btn').click(),1)"); await until(`document.getElementById('case-title').textContent === ${JSON.stringify(to)}`, 8000); await until("document.querySelectorAll('.side-row').length > 0 && document.querySelectorAll('.alike-case').length === 3", 20000);
  // a move of the chosen alg: the cube stands after it
  await until("document.querySelector('.alg-move.active .mv') !== null"); await sleep(1500); await ev("(document.querySelectorAll('.alg-move.active .mv')[3].click(),1)"); await sleep(1500);
  const at = await ev("(()=>{const a=document.querySelector('.alg-move.active');return [CubePlayer.last?1:0,a.querySelectorAll('.mv').length]})()"); console.log('moves shown', at[1]); assert.ok(at[1] > 5); await shot('case-move');
  // the sureness behind its mark
  await ev("(document.querySelector('.proof').click(),1)"); assert.ok(await ev("!document.getElementById('case-sureness').hidden && document.getElementById('case-rec').textContent.length > 10"));
  // a pair: relatives only
  await go('algs.html#f2l-fr/f2l-4'); await until("document.querySelectorAll('.alg-move').length > 0", 20000); await sleep(500); assert.strictEqual(await ev("document.querySelectorAll('.case-part').length"), 0);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await go('algs.html#pll/ja'); await until("document.querySelectorAll('.side-row').length > 0", 20000); await ev("(document.getElementById('case-more').scrollIntoView({block:'start'}),1)"); await sleep(300); await shot('case-panel-390');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth')); console.log('case panel passes');
});
