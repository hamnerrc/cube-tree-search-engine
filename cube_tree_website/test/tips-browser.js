// The Tips of the Trainer: opened by their address, a topic on press, Start leads to its drill; two scrolls at most, on a phone too.
//   node test/tips-browser.js [screenshot dir]
'use strict';
const assert = require('assert');
require('./browser-page.js')(async (p) => {
  await p.go('train.html'); await p.ev("(() => { localStorage.clear(); const q = cubeProfiles.create({ name: 'Robin', onboarded: true, answers: { speed: 10, method: { '2h': 'CFOP' } } }); cubeProfiles.signIn(q.id); return 1; })()");
  await p.go('train.html?1#tip/lookahead'); await p.until("document.querySelectorAll('[data-tip]').length > 0");
  const now = () => p.ev("({ title: document.getElementById('train-title').textContent, of: document.getElementById('frame-of').textContent, text: document.getElementById('frame-intro').innerText, on: document.querySelector('[data-tip][aria-current]').dataset.tip, go: !document.getElementById('frame-go').disabled })");
  let x = await now(); console.log(JSON.stringify(x)); assert.ok(x.title === 'Tips' && x.of === 'Look-ahead' && x.on === 'lookahead' && x.go && /next pair/.test(x.text));
  assert.ok(await p.ev("Object.keys(Tips.TOPICS).every(t => { const c = caption(`tips.${t}.text`); return c && c !== `tips.${t}.text` && c.length < 200; })"));
  await p.shot('tips');
  await p.ev("document.querySelector('[data-tip=practice]').click(), 1"); await p.until("document.querySelector('[data-tip][aria-current]').dataset.tip === 'practice'"); x = await now(); assert.ok(!x.go);
  for (const [w, h, mobile] of [[1440, 900, false], [390, 800, true]]) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await p.sleep(400); assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth'), `${w}: sideways`); await p.shot(`tips-${w}`); }
  await p.ev("document.querySelector('[data-tip=lookahead]').click(), 1"); await p.until("!document.getElementById('frame-go').disabled"); await p.ev("document.getElementById('frame-go').click(), 1"); await p.until("location.hash === '#ahead' && document.getElementById('train-title').textContent === 'Look-ahead'");
  await p.ev("document.querySelector('[data-drill=tips]').click(), 1"); await p.until("document.getElementById('train-title').textContent === 'Tips'");
  console.log('tips pass');
});
