// The open case stays beside its list: one selection for mouse, keys, links and search. Needs Chrome: node test/algs-keys-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const key = (k, shift = false) => ev(`(()=>{(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},shiftKey:${shift},bubbles:true,cancelable:true}));return 1})()`);
  const now = () => ev("document.getElementById('case-panel').dataset.case"), name = () => ev("document.getElementById('case-title').textContent");
  const one = async () => { const r = await ev("[...document.querySelectorAll('[aria-current].case-tile')].map(b=>`${b.dataset.set} ${b.querySelector('.case-name').textContent}`)"); assert.strictEqual(r.length, 1, `one selected tile, not ${r}`); assert.strictEqual(await ev("document.querySelectorAll('.case-tile[tabindex=\"0\"]').length"), 1); return r[0]; };
  const nth = n => ev(`document.querySelectorAll('.case-tile .case-name')[${n}].textContent`), is = async (n, m) => { await sleep(40); assert.strictEqual(await one(), `${await ev("document.querySelector('[data-set][aria-current].set-item').dataset.set")} ${await nth(n)}`, m); assert.ok((await name()).includes(await nth(n)), m); };
  await go('algs.html'); await ev("cubeProfiles.signIn(cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,method:{'2h':'CFOP',oh:'Roux'}}}).id)&&1");
  await go('algs.html'); await until("document.querySelectorAll('.case-tile').length === 57 && document.getElementById('case-panel').dataset.case");
  await is(0, 'the first case is open'); assert.strictEqual(await ev('location.hash'), ''); await shot('split');

  // nothing moves when a case is picked
  const spot = () => ev("(()=>{const r=document.querySelectorAll('.case-tile')[4].getBoundingClientRect();return [r.left,r.top,r.width]})()"), before = await spot();
  await ev("document.querySelectorAll('.case-tile')[4].click()"); await is(4, 'click'); assert.deepStrictEqual(await spot(), before); assert.ok(!await ev("!!document.querySelector('dialog[open]')"));
  await key('ArrowRight'); await is(5, 'right'); await key('ArrowLeft'); await key('ArrowLeft'); await is(3, 'left');
  await sleep(300); assert.strictEqual(await ev('location.hash.slice(1)'), await now(), 'the link of the case');
  // up and down keep the column
  await ev("document.querySelectorAll('.case-tile')[12].click()"); const x = () => ev("document.querySelector('.case-tile[aria-current]').getBoundingClientRect().left"), x0 = await x(), c0 = await now();
  await key('ArrowDown'); const down = await now(); assert.notStrictEqual(down, c0); await key('ArrowUp'); await sleep(40); assert.ok(Math.abs(await x() - x0) < 120); 
  await key('End'); await is(56, 'end'); assert.ok(await ev("document.getElementById('case-next').disabled")); await key('ArrowRight'); await is(56, 'stops at the end'); await key('Home'); await is(0, 'home');
  await key('ArrowRight', true); const g = await ev("document.querySelector('.case-tile[aria-current]').previousElementSibling.className"); assert.strictEqual(g, 'grid-group', 'the first case of the next group');
  await key('2'); await key('8'); await sleep(40); assert.match(await name(), /28/); console.log('left, right, up, down, home, end, groups, names');

  // the algs of the case: in, up and down, back
  await key('Enter'); assert.ok(await ev("document.getElementById('alg-list').contains(document.activeElement)")); const a0 = await ev("document.activeElement.dataset.alg"); await key('ArrowDown'); const a1 = await ev("document.activeElement.dataset.alg"); assert.notStrictEqual(a1, a0); assert.strictEqual(await ev("document.querySelector('.alg-move.active').dataset.alg"), a1);
  await key('ArrowRight'); await sleep(40); assert.ok(!/28/.test(await name()), 'left and right change the case from the algs too'); await key('Escape'); assert.ok(await ev("document.activeElement.classList.contains('case-tile')"));
  // the marks show on the tile at once
  await ev("document.querySelector('#case-mark [data-mark=known]').click()"); assert.ok(await ev("document.querySelector('.case-tile[aria-current]').classList.contains('known')"));
  // typing is typing
  await ev("document.getElementById('own-alg').focus()"); const c1 = await now(); await key('ArrowRight'); await key('7'); await sleep(40); assert.strictEqual(await now(), c1, 'arrows in a text field are its own'); await key('Escape');

  // a held key
  await key('Home'); const slow = await ev("(async()=>{let worst=0;for(let i=0;i<40;i++){const t=performance.now();(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));if(i)worst=Math.max(worst,performance.now()-t)}return worst})()"); await is(40, 'forty presses'); console.log(`slowest of 40 presses: ${slow.toFixed(0)} ms`);

  // another set and back again; Back
  await ev("document.querySelector('.set-item[data-set=pll]').click()"); await until("document.querySelectorAll('.case-tile').length === 21 && document.getElementById('case-panel').dataset.case.startsWith('pll/')"); await is(0, 'its first case');
  await ev("document.querySelector('.set-item[data-set=oll]').click()"); await until("document.querySelectorAll('.case-tile').length === 57"); await sleep(100); await is(40, 'the case of before');
  await ev('history.back()'); await until("document.querySelectorAll('.case-tile').length === 21"); console.log('sets keep their case, Back goes to the set before');

  // a set in subsets: on into the next one
  await go('algs.html?s#1lll'); await until("document.querySelectorAll('.case-tile').length > 10 && document.getElementById('case-panel').dataset.case.startsWith('1lll/')"); const sub = () => ev("document.querySelector('#group-chips [aria-pressed=true]').textContent"), s0 = await sub();
  await key('End'); await key('ArrowRight'); await until(`document.querySelector('#group-chips [aria-pressed=true]').textContent !== ${JSON.stringify(s0)}`); await sleep(200); await is(0, 'the first case of the next subset');
  await key('ArrowLeft'); await sleep(500); assert.strictEqual(await sub(), s0); assert.ok(await ev("document.querySelector('.case-tile[aria-current]') === [...document.querySelectorAll('.case-tile')].pop()")); console.log('on into the next subset, and back');

  // search: the first hit is open, down goes to the hits, a typed alg shows its case
  const type = t => ev(`(()=>{const i=document.getElementById('alg-search');i.focus();i.value=${JSON.stringify(t)};i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await type('sune'); await until("/une/.test(document.getElementById('case-title').textContent)"); await key('ArrowDown'); assert.ok(await ev("document.activeElement.classList.contains('case-tile')")); await key('ArrowRight'); await sleep(60); await one();
  await type("R U R' U R U2 R'"); await until("document.querySelectorAll('.match-row').length && document.querySelector('.alg-move.active').dataset.alg.startsWith(\"R U R' U R U2 R'\")"); await shot('split-search'); await type(''); console.log('search');

  // a phone: a sheet, the list stays above it
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await go('algs.html?p#oll'); await until("document.querySelectorAll('.case-tile').length === 57"); await sleep(200); assert.ok(await ev("document.getElementById('case-panel').hidden"), 'closed at first');
  await ev("document.querySelectorAll('.case-tile')[20].click()"); await until("!document.getElementById('case-panel').hidden"); await sleep(300); await shot('sheet');
  const seen = () => ev("(()=>{const t=document.querySelector('.case-tile[aria-current]').getBoundingClientRect(),p=document.getElementById('case-panel').getBoundingClientRect();return t.top>=0&&t.bottom<=p.top})()"); assert.ok(await seen(), 'the tile is in view');
  await ev("document.getElementById('case-next').click()"); await sleep(80); await is(21, 'next'); assert.ok(await seen()); assert.ok(await ev('document.documentElement.scrollWidth <= 391')); await ev("document.getElementById('case-close').click()"); assert.ok(await ev("document.getElementById('case-panel').hidden"));
  console.log('algs keys pass');
});
