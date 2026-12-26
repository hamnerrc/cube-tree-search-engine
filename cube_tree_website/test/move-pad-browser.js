// Keys for moves in headless Chrome: off at first, on in Options, on every box for moves, back to letters, the browser's undo, the pad on a touch screen.
//   node test/move-pad-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const CODE = { ';': 186, '/': 191, Backspace: 8, Enter: 13 };
  const hit = async (k, modifiers = 0) => { const base = { key: k, windowsVirtualKeyCode: CODE[k] || k.toUpperCase().charCodeAt(0), modifiers }, text = k.length === 1 && modifiers !== 4 ? k : k === 'Enter' ? '\r' : ''; await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text && { text }) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }); };
  const type = async (s) => { for (const k of s) await hit(k); }, value = id => ev(`document.getElementById('${id}').value`), focus = id => ev(`(document.getElementById('${id}').focus(),1)`), sw = after => `document.querySelector('${after} + .move-pad .pad-switch')`;
  await go('index.html');
  await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  await go('algs.html#pll/ja'); await until("document.querySelectorAll('.alg-move').length > 1", 20000); await ev("(document.querySelector('.own-add').open=true,1)");
  await focus('own-alg'); await type('ij'); assert.strictEqual(await value('own-alg'), 'ij'); assert.ok(await ev("document.querySelector('.move-pad').hidden")); await ev("(document.getElementById('own-alg').value='',1)");
  // on, in Options
  await ev("(document.getElementById('settings-btn').click(),document.getElementById('tab-hands').click(),document.getElementById('move-pad').click(),document.getElementById('pad-keys').open=true,1)"); await sleep(200); await ev("(document.getElementById('pad-keys').scrollIntoView({block:'end'}),1)"); await shot('pad-options'); await ev("(document.getElementById('settings-close').click(),1)");
  await focus('own-alg'); await type('ijkf'); assert.strictEqual(await value('own-alg'), "R U R' U' "); await type('ff'); assert.strictEqual(await value('own-alg'), "R U R' U2 U' "); await hit('Backspace'); await hit('Backspace'); assert.strictEqual(await value('own-alg'), "R U R' U' ");
  // with shift it is a letter; the switch; one press back
  await hit('F', 8); assert.strictEqual(await value('own-alg'), "R U R' U' F"); await hit('Backspace'); assert.strictEqual(await value('own-alg'), "R U R' U' "); await ev(`(${sw('#own-form')}.click(),1)`); await type('x'); assert.strictEqual(await value('own-alg'), "R U R' U' x"); await ev(`(${sw('#own-form')}.click(),1)`); await type('d'); assert.strictEqual(await value('own-alg'), "R U R' U' x L "); await shot('pad-algs');
  // Reconstruct: lines, a comment, undo
  await go('solver.html'); await until("document.getElementById('solution-input') && !document.getElementById('editor').nextElementSibling.hidden", 15000); await sleep(500); await focus('solution-input');
  await type(';yij'); await hit('Enter'); await type('kk'); assert.strictEqual(await value('solution-input'), 'y x // inspection\nR U \nR2 '); await ev("document.execCommand('undo')"); assert.notStrictEqual(await value('solution-input'), 'y x // inspection\nR U \nR2 ');
  await ev("(e=>{e.value='R U // ';e.dispatchEvent(new Event('input',{bubbles:true}));e.setSelectionRange(7,7);return 1})(document.getElementById('solution-input'))"); await type('cross'); assert.strictEqual(await value('solution-input'), 'R U // cross'); await shot('pad-solve');
  // a touch screen: no keyboard, the pad
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'none' }] });
  await go('solver.html'); await until("document.querySelectorAll('.pad-keys .btn').length > 20", 15000).catch(async (e) => { if (await ev("matchMedia('(hover: none)').matches")) throw e; }); await until("document.getElementById('solution-input').value.trim() === 'R U // cross'", 15000);   // (the solve from before is back)
  await ev("(e=>{e.value='';e.dispatchEvent(new Event('input',{bubbles:true}));return 1})(document.getElementById('solution-input'))"); const tap = t => ev(`([...document.querySelectorAll('#editor + .move-pad .pad-keys .btn')].find(b=>b.textContent===${JSON.stringify(t)}).click(),1)`);
  for (const t of ['R', '′', 'U', '2', 'r', '↵', 'F', 'D', '⌫']) await tap(t); assert.strictEqual(await value('solution-input'), "R' U2 r \nF "); assert.strictEqual(await ev("document.getElementById('solution-input').inputMode"), 'none');
  await ev("(document.getElementById('editor').scrollIntoView(),1)"); await sleep(200); await shot('pad-phone'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth')); console.log('keys for moves pass');
});
