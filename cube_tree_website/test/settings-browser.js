// Setup and Options in headless Chrome: a new visitor's setup, the average switches steps on, changes made by hand
// survive an edit that keeps the level, one profile per device, only one hand, the method's sets first on the algs page.
// Not in the default run (it needs Chrome):  node test/settings-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  const set = (label, v) => ev(`(()=>{const s=document.querySelector('[aria-label="${label}"]');s.value='${v}';if(s.value!=='${v}')throw new Error('${label}: no ${v}');s.dispatchEvent(new Event(s.tagName==='SELECT'?'change':'input',{bubbles:true}));return 1})()`);
  const next = async () => { await ev("document.getElementById('onboard-next').click()"); await sleep(300); await until("location.pathname.endsWith('solver.html') && document.readyState==='complete' && !!window.treeFor"); };
  const options = () => ev("[...document.querySelectorAll('[data-group=advanced] input, #multislot, #pair-planning')].filter(x=>x.checked).map(x=>x.id||x.value).sort()");
  const edit = async (average) => { await go('index.html?profiles'); await until("!!document.querySelector('[aria-label=average]')"); await set('average', average); await next(); return options(); };
  await go('index.html'); await until("!!document.querySelector('[aria-label=average]')");
  assert.ok(await ev("!!document.querySelector('.intro')")); assert.ok(!/style|working on|inspection/i.test(await ev("document.getElementById('screen').innerText")));
  await set('name', 'test'); await set('average', '9'); await set('one-handed average', '17.5'); await shot('setup');
  await set('method oh', 'Roux'); await next();
  assert.deepStrictEqual(await options(), ['pair-planning', 'xcross']); console.log('sub-10: planning, XCross');
  await ev("document.getElementById('multislot').click()"); await sleep(100);
  await go('index.html?profiles'); await until("!!document.querySelector('[aria-label=average]')"); await shot('profile');
  assert.ok(await ev("!document.querySelector('.profile-list')")); await next();
  assert.deepStrictEqual(await options(), ['multislot', 'pair-planning', 'xcross']); console.log('an edit at the same level keeps the multislot switched on by hand');
  assert.deepStrictEqual(await edit('4.7'), ['full_pseudo', 'multislot', 'pair-planning', 'xcross', 'xxcross', 'xxxcross']); console.log('sub-5: everything');
  // the algs page: the method's sets first, for each hand; recognition and execution
  await go('algs.html'); const first = () => ev("[...document.querySelectorAll('#set-tabs .set-list')][0].innerText.replace(/\\s+/g,' ')");
  await until("document.querySelectorAll('.set-item').length > 30"); assert.match(await first(), /^OLL 57\S* PLL 21/);
  await ev("document.querySelector('[data-hand=oh]').click()"); await sleep(500); assert.match(await first(), /^CMLL 42/); console.log('OH with Roux: CMLL first');
  await until("document.querySelectorAll('.case-tile').length > 50"); await ev("document.querySelector('.case-tile').click()"); await until("document.querySelectorAll('.alg-move').length > 3"); await sleep(400); await shot('case');
  assert.ok(await ev("document.querySelector('.alg-move').scrollWidth <= document.querySelector('.alg-move').clientWidth"));
  const [a, b, t] = await ev("(()=>{const t=document.querySelector('.alg-move .time');return [...t.firstChild.textContent.split(' + '), t.lastChild.textContent].map(parseFloat)})()"); assert.ok(Math.abs(a + b - t) < 0.011, `${a} + ${b} = ${t}`);
  // one hand only: no switch, and that hand's algs
  await go('index.html?profiles'); await until("!!document.querySelector('[aria-label=hands]')"); await set('hands', '2h'); await sleep(100);
  assert.ok(await ev("!document.querySelector('[aria-label=\"one-handed average\"]')")); await next();
  assert.ok(await ev("document.querySelector('.hand-switch').hidden && Hand.get() === '2h'")); console.log('two-handed only: no switch');
  console.log('setup and options agree');
});
