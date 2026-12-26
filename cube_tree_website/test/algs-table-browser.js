// The table of the algs page: a line per case with the alg to use, sorted, the keys, a pick and a mark. Needs Chrome: node test/algs-table-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const key = k => ev(`(()=>{(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true,cancelable:true}));return 1})()`), click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`);
  const rows = () => ev("[...document.querySelectorAll('.case-row')].map(r=>({name:r.querySelector('.case-name').textContent,alg:r.querySelector('.alg').textContent.trim(),time:parseFloat(r.querySelector('.time').textContent),moves:+r.querySelector('.stm').textContent,marks:r.querySelector('.marks').textContent}))");
  await go('algs.html'); await ev("cubeProfiles.signIn(cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,method:{'2h':'CFOP',oh:'Roux'}}}).id)&&1");
  await go('algs.html'); await until("document.querySelectorAll('.case-tile').length === 57"); assert.ok(await ev("document.getElementById('table-heads').offsetHeight === 0"));
  await click('[data-look=table]'); await until("document.querySelectorAll('.case-row').length === 57"); await sleep(200); await shot('table');
  let l = await rows(); assert.ok(l.every(r => r.alg && r.time > 0 && r.moves > 3 && r.marks === '◆'), JSON.stringify(l[0])); assert.strictEqual(l[0].name, 'OLL 1');
  // the slowest first; no groups then
  await click('[data-order=time]'); await sleep(200); l = await rows(); assert.ok(l.every((r, i) => !i || l[i - 1].time >= r.time)); assert.strictEqual(await ev("document.querySelectorAll('.grid-group').length"), 0); assert.ok(await ev("!document.getElementById('group-menu').hidden")); await shot('table-time');
  await click('[data-order=moves]'); await sleep(200); l = await rows(); assert.ok(l.every((r, i) => !i || l[i - 1].moves >= r.moves));
  // down is the next line; the open case is that line's
  await click('.case-row'); await key('ArrowDown'); await sleep(80); assert.ok(await ev("document.querySelectorAll('.case-row')[1].hasAttribute('aria-current')")); assert.ok((await ev("document.getElementById('case-title').textContent")).startsWith(l[1].name));
  // another alg picked, the case marked: the line says so
  await ev("document.querySelectorAll('#alg-list .star')[2].click()"); await click('#case-mark [data-mark=known]'); await sleep(80); const now = (await rows())[1];
  assert.strictEqual(now.marks, '◆★✓'); assert.strictEqual(now.alg, await ev("document.querySelector('.alg-move.main .alg').firstChild.parentNode.textContent.replace(/[◆]|\\+\\d+ alt/g,'').trim()"));
  // what Train knows of the case, and the way there
  assert.strictEqual(await ev("document.getElementById('case-mine').textContent"), '');
  await ev("(()=>{const id='oll/oll-28';localStorage.setItem(profileKey('cubetree.drill'),JSON.stringify({v:1,reps:[],stats:{'2h':{[id]:{n:9,level:1,due:0,back:0,times:[1.9,1.5,1.7],oks:[1,1,0,1]}}}}));return 1})()"); await go('algs.html?t#oll/oll-28'); await until("document.getElementById('case-mine').textContent");
  assert.strictEqual(await ev("document.getElementById('case-mine').textContent"), 'In the Trainer: 1.70 s, 3 of the last 4 right.'); assert.ok(await ev("document.getElementById('case-train').href.endsWith('train.html#set/oll')")); await shot('case-trained');
  // a star and knowing an alg are two things: starring marks nothing, each alg keeps its own mark, the case goes by the starred one
  const tag = n => ev(`((document.querySelectorAll('#alg-list .alg-move:not(.sub)')[${n}].querySelector('.alg-mark')||{}).textContent)||''`), pressed = () => ev("document.querySelector('#case-mark [aria-pressed=true]').dataset.mark"), caseIs = () => ev("(()=>{const r=document.querySelector('.case-row[aria-current]');return r.classList.contains('known')?'known':r.classList.contains('in-progress')?'learning':''})()"), starOf = a => ev(`[...document.querySelectorAll('.alg-move')].find(l=>l.dataset.alg===${JSON.stringify(a)}).querySelector('.star').click()`);
  const two = (await ev("[...document.querySelectorAll('#alg-list .alg-move:not(.sub)')].map(l=>l.dataset.alg)")).slice(0, 2);
  await starOf(two[0]); await sleep(40); assert.deepStrictEqual([await pressed(), await caseIs(), await tag(0)], ['', '', ''], 'starred, not known'); await click('#case-mark [data-mark=known]'); await sleep(40); assert.deepStrictEqual([await caseIs(), await tag(0)], ['known', 'known']);
  await starOf(two[1]); await sleep(40); assert.strictEqual(await ev("document.querySelector('.alg-move.main').dataset.alg"), two[1]); assert.deepStrictEqual([await pressed(), await caseIs(), await tag(0), await tag(1)], ['', '', '', 'known'], 'the old one stays known');
  await click('#case-mark [data-mark=learning]'); await sleep(40); assert.deepStrictEqual([await caseIs(), await tag(0), await tag(1)], ['learning', 'learning', 'known']); await shot('alg-marks');
  await ev(`[...document.querySelectorAll('.alg-move')].find(l=>l.dataset.alg===${JSON.stringify(two[0])}).click()`); await sleep(40); assert.strictEqual(await pressed(), 'known', 'the buttons go with the alg shown'); console.log('a star and a mark are two things');
  // kept over a reload; a set on the cube
  await go('algs.html?r#zbls'); await until("document.querySelectorAll('.case-row').length > 100"); await click('[data-order=case]'); await sleep(300); assert.ok(await ev("document.querySelectorAll('.grid-group').length > 5")); await shot('table-zbls');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(300); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone'); await shot('table-phone');
  console.log('algs table passes');
});
