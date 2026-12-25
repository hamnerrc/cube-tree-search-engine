// "Costly with one hand" on the Algs page in headless Chrome: under Show with OH on, the list, one press takes an alg for one hand only, back, open a case, a phone.
//   node test/alg-hands-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const click = s => ev(`(document.querySelector(${JSON.stringify(s)}).click(),1)`), rows = "document.querySelectorAll('.onehand-row').length", mains = (id, h) => ev(`cubeProfiles.algs(cubeProfiles.active().id,'${h}').main[${JSON.stringify(id)}]||null`);
  const sign = (sets, more = '') => ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:12,hands:'both',colours:['white'],method:{'2h':'CFOP',oh:'CFOP'},knownSets:${JSON.stringify(sets)}}});cubeProfiles.signIn(p.id);${more}return 1})()`);
  await go('algs.html'); await sign(['oll', 'pll']); await go('algs.html?a'); await until("document.querySelectorAll('.case-tile').length > 5"); assert.ok(await ev("document.getElementById('one-hand').hidden"), 'only with OH on');
  await click('.hand-switch [data-hand=oh]'); await until("!document.getElementById('one-hand').hidden"); await click('#one-hand'); await until(`${rows} > 3`, 20000); await until("location.hash === '#one-hand'");
  const l = await ev("[...document.querySelectorAll('.onehand-row')].map(r=>[r.querySelector('.worth-name').textContent,...[...r.querySelectorAll('.onehand-alg')].map(a=>a.children[0].textContent+': '+a.children[1].textContent.trim()+' '+a.children[2].textContent)])");
  console.log(await ev("document.getElementById('subset-note').textContent")); l.slice(0, 6).forEach(x => console.log('  ', x.join(' | ')));
  assert.ok(l.every(x => parseFloat(x[1].match(/[\d.]+(?= s$)/)[0]) > parseFloat(x[2].match(/[\d.]+(?= s$)/)[0])), 'the best is quicker'); await sleep(500); await shot('onehand');
  // one press takes it, for one hand; again: as before
  const alg = await ev("document.querySelector('.onehand-alg.best').dataset.alg"); await click('.onehand-alg.best'); assert.strictEqual(await ev("document.querySelector('.onehand-alg.best').getAttribute('aria-pressed')"), 'true');
  const id = await ev("Object.keys(cubeProfiles.algs(cubeProfiles.active().id,'oh').oneHand)[0]"); assert.deepStrictEqual(await mains(id, 'oh'), [alg]); assert.strictEqual(await mains(id, '2h'), null);
  await click('.onehand-alg.best'); assert.strictEqual(await mains(id, 'oh'), null); await click('.onehand-alg.best');
  // keys: down to the next one, enter takes it
  await ev("(document.querySelector('.onehand-alg.best').focus(),1)"); for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }); assert.strictEqual(await ev("[...document.querySelectorAll('.onehand-alg.best')].indexOf(document.activeElement)"), 1);
  // the case, and back: what has its own alg by now is gone from the list
  await click('.worth-open'); await until("!document.getElementById('case-panel').hidden && document.querySelectorAll('.case-tile').length > 3"); await ev('(history.back(),1)'); await until(`${rows} > 3`, 20000); assert.strictEqual((await ev("document.querySelector('.onehand-row .worth-name').textContent")), l[1][0]);
  // another set, and two hands: the list is not there
  await click('.set-item[data-set=pll]'); await until("document.querySelectorAll('.case-tile').length > 5"); await ev('(history.back(),1)'); await until(`${rows} > 3`, 20000); await click('.hand-switch [data-hand="2h"]'); await until("document.querySelectorAll('.case-tile').length > 5"); assert.strictEqual(await ev(rows), 0);
  // nothing in use; a phone
  await click('.hand-switch [data-hand=oh]'); await click('.set-item[data-set=pll]'); await click('#one-hand'); await until(`${rows} > 3`, 20000); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await sleep(500); await shot('onehand-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  await sign([]); await go('algs.html?b'); await until("document.querySelectorAll('.case-tile').length > 3"); await click('.hand-switch [data-hand=oh]'); await sleep(500); assert.ok(await ev("document.getElementById('one-hand').hidden"));
  console.log('from two hands to one on the page passes');
});
