// Sharing solves and the tools for a written solution, in headless Chrome: a link to one solve, to picked ones, to all; the link opened with a
// profile of one's own (which stays as it was) and without any; a damaged link; title, result, the tools, the stickers in colour, a scramble
// typed over, a pasted CubeDB link. The step engine is a stand-in that finds nothing.
// Not in the default run (it needs Chrome):  node test/share-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js')), S = C.SOLVED_FACELETS;
const ONE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", ROUX = "x2 y2 // inspection\nM2 F' D' F' M D' U // first block\nl U' M2 F' U F R' U2 R' // second block\nU2 F R U' R' U R U2 R' U' F' // cmll\nr U M' U2 M' U L' // eo\nx' U' M' U2 M' U M2 U' // ul + ur\nM' U2 M U2 // last edges";
const TWO = "R U F'", SHORT = "F U' // first\nR' // rest", STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; if (navigator.clipboard) navigator.clipboard.writeText = async (t) => { window.copied = t; }; })()`;
const flat = t => t.split('\n').map(l => l.split('//')[0].trim()).filter(Boolean).join(' '), solved = f => [0, 1, 2, 3, 4, 5].every(i => new Set(f.slice(i * 9, i * 9 + 9)).size === 1);
require('./browser-page')(async ({ ev, until, shot, go, sleep, send, base }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  const q = s => `document.querySelector(${JSON.stringify(s)})`, click = s => ev(`${q(s)}.click()`), text = () => ev("document.getElementById('solution-input').value");
  const type = (id, t) => ev(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.focus();e.value=${JSON.stringify(t)};e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  const unpack = l => ev(`SolveShare.unpack(${JSON.stringify(l.slice(l.indexOf('#')))})`), saved = () => ev("JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== 'cubetree-scrambles').sort())");
  const copied = async (sel) => { await ev('window.copied = null'); await click(sel); await until('window.copied', 3000); return ev('window.copied'); };
  const open = async (url) => { await send('Page.navigate', { url: 'about:blank' }); await sleep(150); await send('Page.navigate', { url }); await sleep(300); await until("document.readyState === 'complete' && document.getElementById('scramble-pos') && document.getElementById('solution-input') && !document.getElementById('scramble-display').textContent.includes('loading')", 15000); await sleep(700); };
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.22,colours:['white']}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white','yellow'],advanced:[],scrambles:[${JSON.stringify(ONE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await sleep(500);
  assert.ok(await ev(`${q('#shared-note')}.hidden`));
  // one solve with a title and a result
  await type('solution-input', ROUX); await type('solve-title', 'Roux 9.87'); await type('solve-result', '9,87'); await sleep(300);
  assert.strictEqual(await ev(`${q('#solve-tps')}.textContent`), `${(flat(ROUX).split(' ').filter(t => !/^[xyz]/.test(t)).length / 9.87).toFixed(2)} TPS`);
  assert.match(await ev(`${q('#move-count')}.title`), /\d+ STM, \d+ HTM, \d+ QTM, \d+ ETM/); await shot('share-solve');
  let link = await copied('#share-btn'); assert.ok(link.startsWith(`${base}solver.html#share=1`), link); assert.ok(link.length < 500);
  let got = await unpack(link); assert.deepStrictEqual(got.colours, ['white', 'yellow']); assert.deepStrictEqual({ ...got.solves[0], t: 0 }, { t: 0, scramble: ONE, text: ROUX, hand: '2h', method: 'CFOP', title: 'Roux 9.87', result: 9.87 }); assert.ok(!/test/.test(JSON.stringify(got)));
  // the scramble typed over: a solve of its own, and the first one stays in the list
  const scramble = async (t) => { await click('#scramble-display'); await ev(`(()=>{const e=document.getElementById('scramble-one');e.value=${JSON.stringify(t)};e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return 1})()`); await sleep(400); };
  await scramble('R U banana'); assert.match(await ev(`${q('#scramble-status')}.textContent`), /banana/); assert.ok(!(await ev(`${q('#scramble-one')}.hidden`)));
  await ev(`(()=>{const e=document.getElementById('scramble-one');e.value="(R U) F’";e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return 1})()`); await sleep(400);
  assert.strictEqual(await ev(`${q('#scramble-display')}.textContent`), TWO); assert.strictEqual(await ev(`${q('#scramble-pos')}.textContent`), '2/2'); assert.strictEqual(await ev(`${q('#solve-title')}.value`), '');
  await type('solution-input', SHORT); await sleep(200); await click('.hand-switch [data-hand="oh"], .hand-switch button:last-child'); await sleep(300);
  // (each solve keeps its hand)
  await click('#scramble-prev'); await sleep(300); assert.strictEqual(await ev('Hand.get()'), '2h'); await click('#scramble-next'); await sleep(300); assert.strictEqual(await ev('Hand.get()'), 'oh');
  // the Solves page: one of them, all of them
  await go('solves.html'); await until("document.documentElement.dataset.ready === '1'", 15000); const rows = () => ev("document.querySelectorAll('.solve-row').length");
  assert.strictEqual(await rows(), 2); assert.strictEqual(await ev(`${q('#solves-share')}.textContent`), 'Share all 2'); await shot('share-solves');
  got = await unpack(await copied('#solves-share')); assert.deepStrictEqual(got.solves.map(x => x.scramble).sort(), [ONE, TWO].sort()); const all = await ev('window.copied'); await sleep(1700);
  await ev("[...document.querySelectorAll('.solve-row')].find(r=>/Roux/.test(r.textContent)).querySelector('input').click()"); assert.strictEqual(await ev(`${q('#solves-share')}.textContent`), 'Share 1');
  assert.deepStrictEqual((await unpack(await copied('#solves-share'))).solves.map(x => x.scramble), [ONE]); await sleep(1700);
  await click('#solves-all'); assert.strictEqual(await ev(`${q('#solves-share')}.textContent`), 'Share 2');
  // the link opened by someone with a profile: the solves, and nothing of the profile is touched whatever is done there
  await sleep(300); const mine = await saved(); await open(all);
  assert.strictEqual(await ev(`${q('#shared-note')}.innerText.split('.')[0]`), '2 shared solves'); assert.ok(await ev(`${q('#profile-chip')}.hidden`)); assert.strictEqual(await ev(`${q('#scramble-pos')}.textContent`), '1/2'); await shot('shared-view');
  const seen = {}; for (let i = 0; i < 2; i++) { seen[await ev(`${q('#scramble-display')}.textContent`)] = [await text(), await ev('Hand.get()'), await ev(`${q('#solve-title')}.value`), await ev(`${q('#solve-result')}.value`)]; await click('#scramble-next'); await sleep(500); }
  assert.deepStrictEqual(seen[ONE], [ROUX, '2h', 'Roux 9.87', '9.87']); assert.deepStrictEqual([seen[TWO][0].trim(), ...seen[TWO].slice(1)], [SHORT, 'oh', '', '']);
  await click('#scramble-prev'); await sleep(400); assert.strictEqual(await ev('Hand.get()'), seen[await ev(`${q('#scramble-display')}.textContent`)][1]);
  const view = await ev('location.href'); assert.strictEqual(await ev(`${q('#shared-note .all')}.getAttribute('href')`), `solves.html${view.slice(view.indexOf('#'))}`);
  await send('Page.navigate', { url: 'about:blank' }); await sleep(150); await send('Page.navigate', { url: view.replace('solver.html', 'solves.html') }); await sleep(300); await until("document.documentElement.dataset.ready === '1'", 15000);
  assert.strictEqual(await rows(), 2); assert.ok(await ev(`${q('#open-delete')}.hidden`)); await open(view);
  await type('solution-input', 'R U R'); await click('#new-scramble-btn'); await sleep(400); await ev("(()=>{OptionsDrawer.open();document.getElementById('settings').close();const s=document.querySelector('#theme-select');s.value='dark';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()"); await sleep(400);
  assert.strictEqual(await saved(), mine);
  // back to one's own
  await ev(`${q('#shared-note a:not(.all)')}.click()`); await sleep(1200); await until("document.readyState === 'complete'"); assert.strictEqual(await ev('location.hash'), ''); assert.ok(await ev(`${q('#shared-note')}.hidden`)); assert.strictEqual(await ev(`${q('#scramble-pos')}.textContent.split('/')[1]`), '2');
  // someone without a profile; a damaged link; another link in the same tab
  await ev('localStorage.clear()'); await open(link); assert.strictEqual(await ev('location.pathname'), '/solver.html'); assert.strictEqual(await text(), ROUX); assert.strictEqual(await ev(`${q('#shared-note')}.innerText.split('.')[0]`), 'A shared solve');
  assert.ok(!(await ev('Object.keys(localStorage).join()')).includes('profile'), await ev('Object.keys(localStorage).join()'));
  await ev(`(location.hash = ${JSON.stringify(all.slice(all.indexOf('#')))}, 1)`); await sleep(1500); assert.strictEqual(await ev(`${q('#scramble-pos')}.textContent`), '1/2');
  await open(link.slice(0, -40)); assert.match(await ev(`${q('#shared-note')}.innerText`), /cut off/);
  // the tools: the cube they lead to, and the browser's undo
  await open(link); const end = t => C.applyAlgorithm(S, `${ONE} ${flat(t)}`), tool = async (t) => { await click(`[data-tool="${t}"]`); await sleep(150); return text(); };
  assert.match(await ev(`${q('#cube-step')}.textContent`), /^last edges/i);
  assert.ok(solved(end(ROUX))); for (const r of ['x', 'y', 'z']) assert.ok(solved(end(await tool(r))), r); assert.match(await text(), /\/\/ first block/); await ev("document.execCommand('undo')"); await ev("document.execCommand('undo')"); await ev("document.execCommand('undo')"); assert.strictEqual(await text(), ROUX);
  const m = await tool('M'); assert.notStrictEqual(m, ROUX); assert.strictEqual(await tool('M'), ROUX); await tool('S'); assert.strictEqual(await tool('S'), ROUX);
  assert.strictEqual(C.applyAlgorithm(C.applyAlgorithm(S, flat(ROUX)), flat(await tool('invert'))), S); await tool('invert'); assert.ok(!(await tool('bare')).includes('//')); await type('solution-input', ROUX);
  // played as an alg it ends solved from wherever it starts; parts of the stickers
  const shown = () => ev('window.shownFacelets()'); await ev("(()=>{const was=CubePlayer.prototype.setSequence;CubePlayer.prototype.setSequence=function(...a){window.onCube=this;return was.apply(this,a);};window.shownFacelets=()=>onCube.stateAt(onCube.pos);return 1})()");
  await click('#as-alg'); await sleep(200); assert.ok(solved(await shown())); await click('#as-alg'); await sleep(200);
  const part = v => ev(`(()=>{const s=document.getElementById('stickers-shown');s.value='${v}';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`), lit = f => [...f].filter(c => c !== 'X').length;
  for (const [v, n] of [['f2b', 30], ['cross', 14], ['cmll', 18], ['centres', 6], ['all', 54]]) { await part(v); await sleep(250); assert.strictEqual(lit(await shown()), n, v); if (v === 'f2b') await shot('share-blocks'); }
  // a CubeDB link pasted into the solution
  await ev(`(()=>{const d=new DataTransfer();d.setData('text/plain','https://cubedb.net/?puzzle=3x3&scramble=R_U_F-_D&alg=R_%2F%2F_fb%0AF_%2F%2F_cmll');document.getElementById('solution-input').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));return 1})()`); await sleep(500); assert.strictEqual(await ev(`${q('#method-select')}.value`), 'Roux');
  await ev(`(()=>{const d=new DataTransfer();d.setData('text/plain','https://cubedb.net/?puzzle=3x3&title=Pasted&scramble=R_U_F-&time=3.2&alg=F_U-_%2F%2F_a%0AR-');document.getElementById('solution-input').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));return 1})()`); await sleep(500);
  assert.strictEqual(await text(), "F U' // a\nR'"); assert.strictEqual(await ev(`${q('#solve-title')}.value`), 'Pasted'); assert.strictEqual(await ev(`${q('#scramble-display')}.textContent`), TWO);
  // the same as text: scramble, solution, and the line above them as the title
  await ev(`(()=>{const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(`Somebody 6.41\nScramble: ${ONE}\n${ROUX}`)});document.getElementById('solution-input').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));return 1})()`); await sleep(700);
  assert.deepStrictEqual([await ev(`${q('#scramble-display')}.textContent`), (await text()).trim(), await ev(`${q('#solve-title')}.value`), await ev(`${q('#solve-result')}.value`), await ev(`${q('#method-select')}.value`)], [ONE, ROUX.trim(), 'Somebody 6.41', '6.41', 'Roux']);
  // on a phone: nothing wider than the screen
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true }); await sleep(400); await ev("document.getElementById('tools').open = true"); await shot('share-phone');
  await ev(`${q('#tools')}.scrollIntoView({block:'center'})`); await sleep(200); await shot('share-phone-tools'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'sideways');
  console.log('sharing works');
});
