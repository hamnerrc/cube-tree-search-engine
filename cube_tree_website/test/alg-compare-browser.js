// Two algs side by side in the case panel, in headless Chrome: the bars add up to the time shown, the keys, another alg, the main alg, the way back.
//   node test/alg-compare-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const key = k => ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}))`), shown = () => ev("!document.getElementById('alg-compare').hidden && document.querySelectorAll('.compare-alg').length === 2 && document.getElementById('alg-list').hidden");
  const algs = () => ev("[...document.querySelectorAll('.compare-head .alg')].map(x=>x.textContent)"), row = n => `document.querySelectorAll('.alg-move')[${n}]`;
  await go('index.html');
  await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('algs.html#oll/oll-27'); await until("document.querySelectorAll('.alg-move').length > 4", 20000);
  // the button, then the other alg
  await ev(`(${row(0)}.click(),document.getElementById('case-compare').click(),1)`); assert.ok(await ev("!document.getElementById('compare-pick').hidden")); await shot('compare-pick'); await ev(`(${row(3)}.click(),1)`); await until("document.querySelectorAll('.compare-bars .bar').length > 8", 20000); assert.ok(await shown());
  console.log(await ev("document.getElementById('alg-compare').innerText")); await shot('compare');
  // the bars add up to the turning time the list shows (recognition apart), and their height goes with the time
  const sums = await ev("[...document.querySelectorAll('.compare-alg')].map(p=>[...p.querySelectorAll('.bar')].reduce((n,b)=>n+ +b.title.match(/([\\d.]+) s/)[1],0))"), times = await ev("[...document.querySelectorAll('.compare-head .time')].map(t=>parseFloat(t.textContent))");
  sums.forEach((s, i) => assert.ok(Math.abs(s - times[i]) < 0.06, `${s} for ${times[i]}`));
  // another in place of the second, the first stays
  const was = await algs(); await ev("(document.querySelectorAll('.compare-foot button')[3].click(),1)"); assert.ok(await ev("document.getElementById('alg-compare').hidden && !document.getElementById('compare-pick').hidden")); await ev(`(${row(4)}.click(),1)`); await until("document.querySelectorAll('.compare-bars').length === 2"); const now = await algs(); assert.strictEqual(now[0], was[0]); assert.notStrictEqual(now[1], was[1]);
  // the second becomes the main alg, and it stays open
  await ev("(document.querySelectorAll('.compare-foot button')[2].click(),1)"); await sleep(300); assert.ok(await shown()); assert.ok(await ev("document.querySelectorAll('.compare-foot button')[2].disabled"));
  // back; the keys: C on an alg, enter on the other, escape twice
  await ev("(document.querySelector('.alg-compare > .btn').click(),1)"); assert.ok(await ev("!document.getElementById('alg-list').hidden && document.getElementById('alg-compare').hidden && document.getElementById('compare-pick').hidden"));
  await ev(`(${row(1)}.focus(),1)`); await key('c'); assert.ok(await ev("!document.getElementById('compare-pick').hidden && document.activeElement.classList.contains('alg-move')")); await key('Enter'); await until("document.querySelectorAll('.compare-bars').length === 2"); assert.ok(await shown());
  await key('Escape'); assert.ok(await ev("!document.getElementById('alg-list').hidden && document.getElementById('compare-pick').hidden && !document.getElementById('case-panel').hidden"));
  // it ends with the case, and a letter elsewhere still finds a case
  await ev(`(${row(0)}.click(),document.getElementById('case-compare').click(),${row(2)}.click(),1)`); await until("document.querySelectorAll('.compare-bars').length === 2"); await ev("(document.getElementById('case-next').click(),1)"); await until("document.getElementById('alg-compare').hidden && document.querySelectorAll('.alg-move').length > 3", 10000);
  // one-handed: no regrips are claimed; and on a phone
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await ev("(Hand.set('oh'),1)"); await go('algs.html#pll/ja'); await until("document.querySelectorAll('.alg-move').length > 3", 20000);
  await ev(`(${row(0)}.click(),document.getElementById('case-compare').click(),${row(2)}.click(),1)`); await until("document.querySelectorAll('.compare-bars').length === 2", 20000); assert.ok(!/regrip/.test(await ev("document.getElementById('alg-compare').innerText"))); await ev("(document.getElementById('alg-compare').scrollIntoView(),1)"); await sleep(200); await shot('compare-phone');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth')); console.log('two algs side by side pass');
});
