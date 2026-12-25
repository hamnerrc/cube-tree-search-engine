// Learning a group in the Trainer in headless Chrome: taken in with one press and given back, some new cases a day, the others wait, a day later the next ones.
//   node test/drill-learn-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`(document.querySelector(${JSON.stringify(q)})||{innerText:''}).innerText`), S = x => ev(`AlgsDrill.state.${x}`);
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : k, text: type === 'keyDown' && k.length === 1 ? k : undefined }); };
  const phase = () => ev("TrainFrame.state==='running'?document.getElementById('frame').dataset.phase:TrainFrame.state"), stopped = () => until("TrainFrame.state==='stopped'&&!!document.querySelector('[data-setting=which]')"), row = id => ev(`!!document.querySelector('[data-setting="${id}"]')`);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "{const n=Date.now,D=()=>Number(sessionStorage.getItem('later')||0);Date.now=()=>n()+D();}" });
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:12,colours:['white'],knownSets:['oll','pll'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1#set/coll'); await stopped(); assert.ok(!await row('daily'), 'nothing new, no row');
  await click('[data-setting=which] [data-v=learning]'); assert.match(await text('[data-setting=learn]'), /Learn these 42/); await click('[data-setting=learn] [data-v=all]'); await until("AlgsDrill.state.cases.length===42"); assert.match(await text('[data-setting=daily]'), /42 new, 8 more days/); await shot('learn-start');
  await click('[data-setting=learn] [data-v=back]'); await until("AlgsDrill.state.cases.length===0"); assert.ok(!await row('daily')); await click('[data-setting=learn] [data-v=all]'); await until("AlgsDrill.state.cases.length===42");
  await click('[data-setting=daily] [data-v="2"]'); assert.match(await text('[data-setting=daily]'), /20 more days/); await click('[data-setting=daily] [data-v="5"]');
  // a day: five new ones at most, each asked again without the alg
  const day = async (n) => { const met = []; await key(' '); for (let i = 0; i < n; i++) { const p = await phase(), id = await S('now.x.id'); if (p === 'learn') { met.push(id); await sleep(170); await key(' '); continue; } assert.strictEqual(p, 'see'); await until('AlgsDrill.state.now.t0 > 0'); await sleep(40); await key(' '); await sleep(170); await key(' '); assert.strictEqual(await phase(), 'done'); await sleep(170); await key(' '); } await key('Escape'); return met; };
  const one = await day(40); assert.strictEqual(new Set(one).size, one.length); assert.strictEqual(one.length, 5, one.join()); await stopped(); assert.match(await text('[data-setting=daily]'), /37 new, 8 more days/); await shot('learn-day');
  await ev("(sessionStorage.setItem('later', String(864e5)),1)"); await go('train.html?2#set/coll'); await stopped(); const two = await day(30); assert.strictEqual(two.length, 5); assert.ok(two.every(id => !one.includes(id)));
  // no limit; every alg once asks them all
  await go('train.html?3#set/coll'); await stopped(); await click('[data-setting=daily] [data-v="0"]'); assert.match(await text('[data-setting=daily]'), /32 new$/m); await click('[data-setting=order] [data-v=once]'); assert.ok(!await row('daily'));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 760, deviceScaleFactor: 2, mobile: true }); await click('[data-setting=order] [data-v=cost]'); await sleep(100); await shot('learn-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  console.log(`learning a set: day one ${one.length} new, day two ${two.length}`);
});
