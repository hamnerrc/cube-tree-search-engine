// "Cube in hand" on Reconstruct in headless Chrome: colors by press and by key, what follows filled in, an impossible cube refused, grey pieces at
// random, the scramble that comes out of it, focus and Escape, phone and desktop. The step engine is a stand-in that finds nothing.
// Not in the default run (it needs Chrome):  node test/paint-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js')), S = C.SOLVED_FACELETS;
const ONE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", HAND = "R U2 F' L D2 B U' R2 F D L' B2", FACE = C.applyAlgorithm(S, HAND);
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; })()`;
const ORDER = [2, 1, 5, 4, 0, 3].flatMap(f => [0, 1, 2, 3, 5, 6, 7, 8].map(k => f * 9 + k));
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  const q = s => `document.querySelector(${JSON.stringify(s)})`, click = s => ev(`(${q(s)}.click(),1)`), text = s => ev(`${q(s)}.textContent`);
  const CODES = { Escape: 27, Backspace: 8, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Tab: 9 };
  const key = async (k, more = {}) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, windowsVirtualKeyCode: CODES[k] || k.toUpperCase().charCodeAt(0), ...more }); };
  const face = () => ev("[...document.querySelectorAll('#paint .sticker')].sort((a,b)=>a.dataset.sticker-b.dataset.sticker).map(b=>b.dataset.color).join('')"), chosen = () => ev("+document.querySelector('#paint .sticker[aria-pressed=true]').dataset.sticker");
  const screen = async (width, height, mobile, dark) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile }); await ev(`(document.documentElement.dataset.theme=${JSON.stringify(dark ? 'dark' : 'light')},1)`); await sleep(120); };
  const fits = async (what) => {
    const r = await ev(`(()=>{const d=${q('#paint')},b=d.getBoundingClientRect(),x=[...d.querySelectorAll('*')].filter(e=>e.getClientRects().length&&(e.getBoundingClientRect().right>b.right+0.5||e.getBoundingClientRect().left<b.left-0.5)).map(e=>e.id||e.className);
      const s=d.querySelector('.paint-body');return {page:document.documentElement.scrollWidth<=innerWidth,inside:b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight,x,down:s.scrollHeight-s.clientHeight,cell:d.querySelector('.sticker')?.getBoundingClientRect().width}})()`);
    console.log(what, JSON.stringify(r)); assert.ok(r.page && r.inside && !r.x.length, what); return r;
  };
  const start = async (look) => {
    await go('index.html');
    await ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:${look === 'simple' ? 45 : 9.22},colours:['white']}});cubeProfiles.signIn(p.id);
      localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white','yellow'],advanced:[],scrambles:[${JSON.stringify(ONE)}],version:CRITERIA_VERSION})));return 1})()`);
    await go('solver.html'); await until(`${q('#scramble-display')}.textContent === ${JSON.stringify(ONE)} && ${q('#suggest-note')}.textContent.length > 0`, 60000);
  };
  const write = async (l, n) => { await ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(l)};e.dispatchEvent(new Event('input',{bubbles:true}));e.blur();return 1})()`); await until(`${q('#scrub')}.max === '${n}' && ${q('#scrub')}.value === '${n}'`); };
  await start('simple');
  assert.ok(await ev(`${q('#paint-btn')}.getClientRects().length > 0`), 'on the simple page too'); assert.strictEqual(await ev('typeof PaintCubeUI'), 'undefined');
  // a phone: empty, then colored by pressing
  await screen(390, 760, true); await shot('paint-page-390');
  await click('#paint-btn'); await until("!!document.querySelector('#paint[open]')");
  assert.strictEqual(await face(), [...S].map((c, i) => (i % 9 === 4 ? c : 'X')).join('')); assert.strictEqual(await chosen(), 18); assert.ok(await ev(`${q('#paint-use')}.disabled && ${q('#paint-clear')}.hidden && !${q('#paint-shown')}.hidden`));
  assert.strictEqual((await fits('empty, 390')).down, 0); await shot('paint-empty-390');
  const tap = async (sel) => { const [x, y] = await ev(`(()=>{const r=${q(sel)}.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`); await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(30); };
  let presses = 0; const colorsAt = () => ev(`Math.round(${q('#paint-colors')}.getBoundingClientRect().top)`), top = await colorsAt();
  for (const i of ORDER.slice(0, 20)) { if (await chosen() !== i) continue; await tap(`#paint-colors [data-color="${FACE[i]}"]`); presses++; assert.strictEqual(await colorsAt(), top, 'the colors stay under the finger'); }
  await until(`${q('#paint-say')}.textContent.includes('not known')`); assert.match(await text('#paint-hold'), /blue in front and white on top/i); await fits('20 stickers, 390'); await shot('paint-some-390');
  assert.match(await text('#paint-use'), /^Go on, \d+ pieces at random$/); assert.match(await text('#paint-random'), /at random/);
  // on with the keys: every sticker, until all are known; those that are forced are passed over
  for (let n = 0; n < 48 && (await face()).includes('X'); n++) { await key(FACE[await chosen()].toLowerCase()); presses++; }
  assert.strictEqual(await face(), FACE); assert.ok(presses < 46, `${presses} presses`); console.log(`${presses} presses for a whole cube`); const dots = await ev("document.querySelectorAll('#paint .forced').length"); assert.strictEqual(dots, 48 - presses);
  assert.match(await text('#paint-say'), new RegExp(`^Every sticker is known. ${dots} are worked out`)); assert.strictEqual(await text('#paint-use'), 'Use this cube'); await fits('full, 390'); await shot('paint-full-390');
  // Escape: closed, back at the button, and all of it is there when it is opened again
  await key('Escape'); await until("!document.querySelector('#paint[open]')"); assert.strictEqual(await ev('document.activeElement.id'), 'paint-btn');
  await click('#paint-btn'); assert.strictEqual(await face(), FACE);
  await click('#paint-use'); await until("!document.querySelector('#paint[open]')", 60000); const scr = await text('#scramble-display'); assert.strictEqual(C.applyAlgorithm(S, scr), FACE); assert.strictEqual(await text('#scramble-pos'), '2/2'); await sleep(300); await shot('paint-used-390');
  await write('R U // cross', 2);
  // the same cube once more: the same scramble, and what was written stays
  await click('#paint-btn'); await click('#paint-use'); await until("!document.querySelector('#paint[open]')", 60000); assert.deepStrictEqual([await text('#scramble-pos'), await ev("document.getElementById('solution-input').value.trim()")], ['2/2', 'R U // cross']);

  // a computer, the whole page: the cube on the page as the start (it is two moves on)
  await start('full'); await write("x2 R U'", 3);
  await screen(1280, 800, false); await shot('paint-page-1280'); await click('#paint-btn'); await until("!!document.querySelector('#paint[open]')"); assert.strictEqual((await fits('empty, 1280')).down, 0); await shot('paint-empty-1280');
  await click('#paint-shown'); const now = await face(); assert.strictEqual(now, C.applyAlgorithm(S, `${ONE} x2 R U' x2`)); assert.strictEqual(await text('#paint-say'), 'Every sticker is known.');
  // arrows go over the centers and stay on the cube; a corrected sticker stays chosen; undo, by key and by button
  await click('[data-sticker="21"]'); await key('ArrowRight'); assert.strictEqual(await chosen(), 23); await key('ArrowRight'); assert.strictEqual(await chosen(), 12); await key('ArrowUp'); await key('ArrowUp'); assert.strictEqual(await chosen(), 9);
  await click('[data-sticker="19"]'); await key('ArrowUp'); assert.strictEqual(await chosen(), 7); await key('ArrowDown'); assert.strictEqual(await chosen(), 19);
  const other = [...'WYGBRO'].find(c => c !== now[19] && c !== now[7] && !['WY', 'YW', 'GB', 'BG', 'RO', 'OR'].includes(c + now[7]));
  await key(other); assert.strictEqual(await chosen(), 19); assert.match(await text('#paint-say'), /edge is there twice/); assert.strictEqual(await ev("document.querySelectorAll('#paint .wrong').length"), 4); assert.ok(await ev(`${q('#paint-use')}.disabled`)); await shot('paint-twice-1280');
  await key(now[7]); assert.match(await text('#paint-say'), /The edge between the white and green sides shows \w+ twice/); await key('z', { modifiers: 4 }); await click('#paint-undo'); assert.strictEqual(await face(), now);
  // a twisted corner
  for (const [i, j] of [[8, 9], [9, 20], [20, 8]]) { await click(`[data-sticker="${i}"]`); await key(now[j]); } assert.match(await text('#paint-say'), /corner is twisted/); await fits('twisted, 1280'); await screen(1280, 800, false, true); await shot('paint-twisted-1280-dark');
  await click('#paint-clear'); assert.ok(!/[^X]/.test((await face()).replace(/(.{4}).(.{4})/g, '$1$2'))); assert.strictEqual(await chosen(), 18);
  // a last pair and the last layer grey: filled in at random, the rest as entered, and the name says so
  for (const i of [27, 28, 29, 30, 32, 33, 34, 35, 24, 25, 26, 21, 23]) { await click(`[data-sticker="${i}"]`); await key(S[i]); }
  const part = await face(); assert.ok(part.includes('X')); const n = Number((await text('#paint-use')).match(/\d+/)[0]); await shot('paint-random-1280-dark'); await click('#paint-use'); await until("!document.querySelector('#paint[open]')", 60000);
  const got = C.applyAlgorithm(S, await text('#scramble-display')); assert.ok([...part].every((c, i) => c === 'X' || c === got[i])); assert.strictEqual(await ev("document.getElementById('solve-title').value"), `Cube in hand, ${n} pieces at random`); await sleep(300); await shot('paint-used-1280');
  for (const [w, h] of [[768, 1024], [1024, 768], [1440, 900], [390, 600], [360, 640]]) { await screen(w, h, w < 800); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), `page ${w}`); await click('#paint-btn'); await fits(`${w} x ${h}`); await shot(`paint-${w}x${h}`); await key('Escape'); }
  console.log('the cube in hand becomes a scramble');
});
