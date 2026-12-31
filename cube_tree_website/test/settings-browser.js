// Setup and Options in headless Chrome: a new visitor's setup, the average switches steps on, changes made by hand
// survive an edit that keeps the level, one profile per device, only one hand, the method's sets first on the algs page.
// Not in the default run (it needs Chrome):  node test/settings-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  const set = (label, v) => ev(`(()=>{const s=document.querySelector('[aria-label="${label}"]');s.value='${v}';if(s.value!=='${v}')throw new Error('${label}: no ${v}');s.dispatchEvent(new Event(s.tagName==='SELECT'?'change':'input',{bubbles:true}));return 1})()`);
  const next = async () => { await ev("document.getElementById('onboard-next').click()"); await sleep(300); await until("location.pathname.endsWith('solver.html') && document.readyState==='complete'"); };
  const options = () => ev("(OptionsDrawer.open(),document.getElementById('settings').close(),1) && [...document.querySelectorAll('[data-group=advanced] input, #multislot, #pair-planning')].filter(x=>x.checked).map(x=>x.id||x.value).sort()");
  const edit = async (average) => { await go('index.html?profiles'); await until("!!document.querySelector('[aria-label=average]')"); await set('average', average); await next(); return options(); };
  await go('index.html'); await until("!!document.getElementById('welcome-start')"); await shot('welcome'); assert.strictEqual(await ev("document.querySelectorAll('.welcome-list li').length"), 4);
  await ev("document.getElementById('welcome-start').click()"); await until("!!document.querySelector('[aria-label=average]')");
  assert.ok(!/style|working on|inspection/i.test(await ev("document.getElementById('screen').innerText")));
  // a new profile is two-handed until one-handed is chosen
  assert.ok(await ev("document.querySelector('[aria-label=hands]').value === '2h' && !document.querySelector('[aria-label=\"one-handed average\"]')")); await shot('setup-2h'); await set('hands', 'both'); await sleep(100);
  await set('name', 'test'); await set('average', '9'); await set('one-handed average', '17.5'); await shot('setup');
  await set('method oh', 'Roux'); await next();
  assert.deepStrictEqual(await options(), ['xcross']); console.log('sub-10: XCross');
  await ev("document.getElementById('multislot').click()"); await sleep(100);
  await go('index.html?profiles'); await until("!!document.querySelector('[aria-label=average]')"); await shot('profile');
  assert.ok(await ev("!document.querySelector('.profile-list')")); await next();
  assert.deepStrictEqual(await options(), ['multislot', 'xcross']); console.log('an edit at the same level keeps the multislot switched on by hand');
  assert.deepStrictEqual(await edit('4.7'), ['full_pseudo', 'multislot', 'xcross', 'xxcross', 'xxxcross']); console.log('sub-5: everything');
  // stickers and plastic: the cube changes at once, and on the other pages
  const pixels = () => ev("(()=>{const c=document.getElementById('cube-canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n={};for(let i=0;i<d.length;i+=16){const k=(d[i]<<16)|(d[i+1]<<8)|d[i+2];n[k]=(n[k]||0)+1}return Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,14).map(x=>+x[0])})()");
  const pick = (id, v) => ev(`(()=>{const s=document.getElementById('${id}');s.value='${v}';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`), usual = await pixels();
  for (const [id, v] of [['stickers-select', 'blind'], ['plastic-select', 'white'], ['plastic-select', 'stickerless']]) { await pick(id, v); await sleep(200); await shot(`look-${v}`); }
  assert.ok((await pixels()).filter(c => !usual.includes(c)).length >= 4, 'the stickers did not change'); await go('algs.html#pll/pll-t'); await until("document.querySelectorAll('.case-tile').length > 15"); await sleep(400); await shot('look-algs');
  assert.strictEqual(await ev('cubeLook().key'), 'stickerless-blind'); await ev("document.getElementById('info-btn').click()"); assert.match(await ev("document.querySelector('.info-body').innerText"), /^Shortcuts\s+←/); await shot('help'); await ev("document.querySelector('.info-dialog .close-btn').click()"); await ev("(()=>{cubeProfiles.update(cubeProfiles.active().id,{prefs:{stickers:'usual',plastic:'black'}});return 1})()"); console.log('colour-blind stickers, white and stickerless cubes');
  // the algs page: the method's sets first, for each hand; recognition and execution
  await go('algs.html#oll'); const first = () => ev("[...document.querySelectorAll('#set-tabs .set-list')][0].innerText.replace(/\\s+/g,' ')");
  await until("document.querySelectorAll('.set-item').length > 30"); assert.match(await first(), /^F2L front right ?41 ?OLL ?57\S* ?PLL ?21/);
  await ev("document.querySelector('[data-hand=oh]').click()"); await sleep(500); assert.match(await first(), /^CMLL ?42/); console.log('OH with Roux: CMLL first');
  await until("document.querySelectorAll('.case-tile').length > 50"); await ev("document.querySelector('.case-tile').click()"); await until("document.querySelectorAll('.alg-move').length > 3"); await sleep(400); await shot('case');
  assert.ok(await ev("document.querySelector('.alg-move').scrollWidth <= document.querySelector('.alg-move').clientWidth"));
  const [rec, t] = await ev("[document.getElementById('case-rec').textContent.match(/[\\d.]+/)[0],document.querySelector('.alg-move .time').textContent].map(parseFloat)"); assert.ok(rec > 0.05 && rec < t, `${rec} of ${t}`);
  // one hand only: no switch, and that hand's algs
  await go('index.html?profiles'); await until("!!document.querySelector('[aria-label=hands]')"); await set('hands', '2h'); await sleep(100);
  assert.ok(await ev("!document.querySelector('[aria-label=\"one-handed average\"]')")); await next();
  assert.ok(await ev("document.querySelector('.hand-switch').hidden && Hand.get() === '2h'")); console.log('two-handed only: no switch');
  console.log('setup and options agree');
});
