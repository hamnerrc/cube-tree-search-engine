// The grips beside a scramble, on every page that shows one; its text stays the scramble. No search.  node test/scramble-tricks-browser.js [screenshot dir]
'use strict';
const assert = require('assert'), { TimeModel } = require('../js/time-model.js'), { AlgTools } = require('../js/alg-tools.js');
const SCRAMBLE = "U2 L' R' B' U F L' U L2 B2 F D F' U L' U2 B' L' B' D2", OTHER = "B' D2 R2 D' L' R2 B R2 U2 F U' R2 D L' U' R' U2 L2 D' L2";
const seen = "(q => { const e = document.querySelector(q); return { text: e.textContent, marks: [...e.querySelectorAll('.grip-mark')].map(m => m.dataset.mark), next: [...e.querySelectorAll('.grip-mark')].map(m => { let n = m.nextSibling; while (n && n.nodeType !== 3) n = n.nextSibling; return n && n.textContent.trim(); }), drawn: [...e.querySelectorAll('.grip-mark')].map(m => getComputedStyle(m, '::before').content.length > 2 && m.offsetWidth > 0), title: (e.querySelector('.grip-mark') || {}).title }; })";
// (what the hand model says, written the same way)
const want = (s, left = false) => { const toks = s.split(' '), l = TimeModel.marks(left ? AlgTools.mirrorAlg(s) : s, true), marks = [], next = []; toks.forEach((t, i) => l[i].forEach((m) => { marks.push(m.glyph + ((m.hand === 'L') !== left ? ' ' : '')); next.push(t); })); return { marks, next }; };
require('./browser-page.js')(async (p) => {
  const option = on => p.ev(`(() => { OptionsDrawer.open('display'); const b = document.getElementById('scramble-tricks'); if (b.checked !== ${on}) b.click(); document.getElementById('settings').close(); return 1; })()`), ready = () => p.until("document.documentElement.dataset.ready === '1'", 20000);
  const check = async (q, name, { left = false, scramble = null } = {}) => { await p.until(`document.querySelector('${q} .grip-mark')`, 8000); const x = await p.ev(`${seen}('${q}')`), s = scramble || x.text.trim(), w = want(s, left); assert.strictEqual(x.text.trim(), s, 'the text is the scramble'); assert.deepStrictEqual(x.marks, w.marks, name); assert.deepStrictEqual(x.next, w.next, name); assert.ok(x.drawn.every(Boolean), 'drawn'); assert.match(x.title, /hand: thumb on [UDF]/); await p.shot(`tricks-${name}`); };
  await p.go('comp.html'); await p.ev(`(() => { const q = cubeProfiles.create({ name: 'Robin', onboarded: true, prefs: { look: 'full' }, answers: { speed: 9, colours: ['white'], method: { '2h': 'CFOP', oh: 'CFOP' } } }); cubeProfiles.signIn(q.id); return 1; })()`);
  // off until it is chosen
  await p.go('comp.html?1'); await p.until("document.querySelectorAll('#comp-from option').length > 0"); await p.ev("document.getElementById('comp-start').click(), 1"); await p.until("CompPage.state.phase === 'ready'", 9000); await p.sleep(300);
  assert.deepStrictEqual((await p.ev(`${seen}('#comp-scramble')`)).marks, []); await option(true); await check('#comp-scramble', 'comp'); await option(false); assert.deepStrictEqual((await p.ev(`${seen}('#comp-scramble')`)).marks, [], 'off again'); await option(true);
  // Solves
  await p.go('solves.html'); await ready(); await p.ev(`Records.here.add([{ t: Date.now(), scramble: ${JSON.stringify(OTHER)}, text: "R U R' U' // cross", result: 9.5, hand: '2h' }]), 1`); await p.sleep(400); await p.go('solves.html'); await ready();
  await p.until("document.querySelector('.solve-row')"); await p.ev("document.querySelector('.solve-row').click(), 1"); await check('#open-scramble', 'solves', { scramble: OTHER });
  // Reconstruct: also what is typed over it, and a copy of it
  await p.ev(`localStorage.setItem(scopedKey(STORAGE_KEY), JSON.stringify(normalizeCriteria({ colors: ['white'], advanced: [], scrambles: [${JSON.stringify(SCRAMBLE)}], version: CRITERIA_VERSION }))), 1`); await p.go('solver.html'); await check('#scramble-display', 'solver', { scramble: SCRAMBLE });
  await p.ev("document.getElementById('scramble-display').click(), 1"); assert.strictEqual(await p.ev("document.getElementById('scramble-one').value"), SCRAMBLE, 'typed over: without the marks');
  await p.ev("document.getElementById('scramble-one').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })), 1"); await p.sleep(200);
  await p.ev("SiteOptions.setAnswer({ leftHanded: true }), 1"); await p.sleep(400); await check('#scramble-display', 'left', { scramble: SCRAMBLE, left: true });
  await p.ev("SiteOptions.setAnswer({ leftHanded: false }), 1");
  await p.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true }); await p.sleep(400); assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth')); await p.shot('tricks-phone');
  console.log('fingertricks of scrambles pass');
});
