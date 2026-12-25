// Moves that cancel between two steps: left out of the count and the time, struck through where they are written, skipped when the solve plays; and the way out of the Tools menu.
// The page may search: run it through a slot.
'use strict';
const assert = require('assert');
const SCRAMBLE = "D2 F2 D B2 D R2 F2 R2 B2 U B2 D' L F D' R2 U' L' F2 L R U2", TEXT = "x2 y // inspection\nF R' D R D2 R' // xcross\nR U' R' U' R U R' U' F U' R' F' R // 2nd/3rd pairs\ny R U2 R2 U' R2 U' R' // 4th pair\nR U R' U' F' U2 F U R U R' // oll 36\nU' R2 F R U R U' R' F' R U2 R' U2 R U2 // pll rb";
require('./browser-page.js')(async (p) => {
  await p.go('solver.html');
  await p.ev(`(() => { const q = cubeProfiles.create({ name: 'Robin', onboarded: true, answers: { speed: 12 } }); cubeProfiles.signIn(q.id); return 1; })()`);
  await p.go(`solver.html${await p.ev(`SolveShare.pack([{ scramble: ${JSON.stringify(SCRAMBLE)}, text: ${JSON.stringify(TEXT)}, hand: '2h', method: 'CFOP', t: 1 }], ['white'])`)}`);
  const look = () => p.ev("({ n: document.getElementById('move-count').textContent, title: document.getElementById('move-count').title, time: parseFloat(document.getElementById('solve-time').textContent.match(/[\\d.]+/)), gone: [...document.querySelectorAll('.editor-shadow .tok-gone')].map(x => x.textContent).join(' '), steps: document.querySelectorAll('#step-strip button').length, moves: +document.getElementById('scrub').max })");
  await p.until("/STM/.test(document.getElementById('move-count').textContent) && /\\d/.test(document.getElementById('solve-time').textContent)");
  const on = await look(); console.log(on); await p.shot('cancel-on');
  // the xcross into the pairs (R' R), the last pair into the OLL (U' R' R U, then R2 R')
  const want = await p.ev(`(() => { const l = ${JSON.stringify(TEXT)}.split('\\n').slice(1).map(x => x.replace(/ *\\/\\/.*/, '').split(' ')); return { all: countMoves(l.flat().join(' ')), left: countMoves(Cancel.join(l).steps.flat().join(' ')) }; })()`); console.log(want);
  assert.ok(want.all - want.left >= 6); assert.strictEqual(on.n, `${want.left} STM`); assert.match(on.title, new RegExp(`${want.all - want.left} moves cancel`)); assert.strictEqual(on.steps, 5); assert.match(on.gone, /^R' R /);
  assert.deepStrictEqual(await p.ev("[...document.querySelectorAll('.editor-shadow [data-now]')].map(x => [x.textContent, x.dataset.now])"), [['R2', 'R']]);
  await p.ev("SiteOptions.setPref({ cancel: false }), 1"); await p.until("document.querySelectorAll('.tok-gone').length === 0");
  const off = await look(); console.log(off); assert.strictEqual(off.n, `${want.all} STM`); assert.ok(off.time > on.time + 0.2, `${off.time} ${on.time}`); assert.ok(!/cancel/.test(off.title));
  // the switch in Options
  await p.ev("document.getElementById('settings-btn').click(), document.getElementById('tab-steps').click(), 1"); assert.strictEqual(await p.ev("document.getElementById('cancel').checked"), false);
  await p.ev("document.getElementById('cancel').click(), 1"); await p.until("document.querySelectorAll('.tok-gone').length > 0"); await p.shot('cancel-options'); await p.ev("document.getElementById('settings-close').click(), 1");
  // played: never the cube between R' and R (the 8th move of the text and the 9th)
  await p.ev(`(() => { window.seen = []; const s = document.getElementById('scrub'); document.getElementById('pb-start').click(); window.watch = setInterval(() => { const n = +s.value; if (seen[seen.length - 1] !== n) seen.push(n); }, 5); setTimeout(() => document.getElementById('pb-play').click(), 700); return 1; })()`);
  await p.until("document.getElementById('scrub').value === document.getElementById('scrub').max", 30000); const seen = await p.ev('clearInterval(window.watch), window.seen'); console.log(String(seen));
  assert.ok(!seen.includes(8) && seen.includes(7) && seen.includes(10), String(seen));
  // the Tools menu closes by its own button, on a computer and on a phone
  for (const [w, h, mobile] of [[1440, 900, false], [390, 800, true]]) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    await p.ev("document.querySelector('#tools > summary').click(), 1"); await p.until("document.getElementById('tools').open"); await p.sleep(200);
    const at = await p.ev("(() => { const b = document.getElementById('tools-close'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { w: r.width, h: r.height, top: r.top, hit: e === b }; })()"); console.log(w, at); await p.shot(`tools-${w}`);
    assert.ok(at.hit && at.w >= 34 && at.h >= 30, JSON.stringify(at)); await p.ev("document.getElementById('tools-close').click(), 1"); assert.strictEqual(await p.ev("document.getElementById('tools').open"), false);
  }
  console.log('cancel passes');
});
