// Worth learning on the Algs page in headless Chrome: the first entry of the menu, the order with what each group saves, learned from there, back and forward, a phone.
//   node test/alg-worth-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send, setProfile }) => {
  const sign = (method, sets, look = 'full', speed = 5) => ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'${look}'},answers:{speed:${speed},hands:'both',colours:['white'],method:{'2h':'${method}',oh:'${method}'},knownSets:${JSON.stringify(sets)}}});cubeProfiles.signIn(p.id);return 1})()`);
  const names = () => ev("[...document.querySelectorAll('.worth-name')].map(e=>e.firstChild.textContent)"), click = s => ev(`(document.querySelector(${JSON.stringify(s)}).click(),1)`), note = () => ev("document.getElementById('subset-note').textContent"), ready = "document.querySelectorAll('.worth-row').length > 0";
  await go('algs.html'); await sign('CFOP', ['oll', 'pll']); await go('algs.html'); await until("document.querySelectorAll('.case-tile').length > 5");
  assert.strictEqual(await ev("document.querySelector('#set-tabs button').textContent"), 'Worth learning'); await click('.worth-item'); await until(ready); await until("location.hash === '#worth'", 3000);
  const full = await names(); console.log(full.join(', '), '|', await note()); assert.strictEqual(full.length, 10); assert.ok(full.some(n => /^ZBLS/.test(n)) && full.some(n => /^ZBLL/.test(n)) && !full.some(n => /^(OLL|PLL)/.test(n))); assert.match(await note(), /0\.\d\d s off the average at your speed/);
  assert.strictEqual(await ev("document.querySelectorAll('.set-item[aria-current]').length"), 1); assert.ok(await ev("document.getElementById('grid-tools').hidden && document.getElementById('case-panel').hidden"));
  await until("[...document.querySelectorAll('.worth-open canvas')].every(c=>c.width>0&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0))", 20000); await shot('worth');
  // Learn marks the cases of the group; pressed again it takes that back
  const learning = () => ev("Object.keys(cubeProfiles.algs(cubeProfiles.active().id).learning).length"); await click('.worth-learn'); const n = await learning(); assert.ok(n >= 8, n); assert.strictEqual(await ev("document.querySelector('.worth-learn').textContent"), 'Learning'); assert.ok(await ev("document.activeElement.classList.contains('worth-learn')"));
  await click('.worth-learn'); assert.strictEqual(await learning(), 0); assert.deepStrictEqual(await names(), full);
  // all of them, and keys through them
  await click('.worth-more'); assert.ok((await names()).length > 40); await ev("(document.querySelector('.worth-open').focus(),1)"); for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }); assert.strictEqual(await ev("[...document.querySelectorAll('.worth-open')].indexOf(document.activeElement)"), 1);
  // into a group, and back
  const want = await ev("document.querySelectorAll('.worth-name')[1].firstChild.textContent"); await ev("(document.activeElement.click(),1)"); await until("!document.getElementById('case-panel').hidden && document.querySelectorAll('.case-tile').length > 3"); const set = await ev("document.getElementById('set-name').textContent"); assert.ok(want.startsWith(set), `${want}: ${set}`); await until("location.hash.length > 7 && location.hash !== '#worth'");
  assert.ok((await ev("document.querySelector('.case-tile[aria-current] .case-name').textContent")).startsWith(want.slice(set.length + 1)), want); await ev('(history.back(),1)'); await until(ready); assert.ok(await ev("document.getElementById('case-panel').hidden"));
  // a search in between, then the list again
  await ev("(()=>{const e=document.getElementById('alg-search');e.value='sune';e.dispatchEvent(new Event('input'));return 1})()"); await until("document.querySelectorAll('.case-tile').length > 0"); await ev("(()=>{const e=document.getElementById('alg-search');e.value='';e.dispatchEvent(new Event('input'));return 1})()"); await until(ready);
  // a set known by now is gone from the list; the other hand has its own order
  await click('.hand-switch [data-hand=oh]'); await until(`${ready} && document.querySelector('.worth-name').firstChild.textContent !== ${JSON.stringify(full[0])}`); console.log('OH:', (await names()).slice(0, 8).join(', '));
  // a slower solver with all of OLL and PLL: nothing more pays off with two hands, and that is said
  await click('.hand-switch [data-hand="2h"]'); await sign('CFOP', ['oll', 'pll'], 'full', 12); await go('algs.html?slow#worth'); await until("/^No more sets pay off at this speed/.test((document.querySelector('.grid-empty')||{}).textContent)"); await shot('worth-slow');
  // with two looks known the PLLs come first; Mehta has no order, and no entry
  await sign('CFOP-4LLL', []); await go('algs.html?two#worth'); await until(ready); const two = await names(); console.log('two looks:', two.slice(0, 8).join(', '), '|', await note()); assert.strictEqual(two[0], 'PLL J, T');
  await sign('Roux', []); await go('algs.html?r#worth'); await until(ready); console.log('Roux:', (await names()).join(', '));
  await sign('Mehta-TDR', []); await go('algs.html?m#worth'); await until("document.querySelectorAll('.case-tile').length > 3"); assert.ok(!await ev("!!document.querySelector('.worth-item')"));
  // the simple page and a phone
  await sign('CFOP', ['oll', 'pll'], 'simple'); await go('algs.html?s'); await until("document.querySelectorAll('.case-tile').length > 3"); assert.ok(await ev("[...document.querySelectorAll('.worth-item,.menu-group')].map(e=>e.hidden).slice(0,3).join() === 'false,false,true'"));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await click('.worth-item'); await until(ready); await sleep(600); await shot('worth-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  console.log('worth learning passes');
});
