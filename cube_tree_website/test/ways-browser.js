// Two ways side by side on Reconstruct in headless Chrome, with a stand-in for the step engine: begun at a step, the time of each, the two exchanged, kept after a reload, in a link and in
// Solves; removed and brought back; a phone.   node test/ways-browser.js [screenshot dir]
const assert = require('assert');
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
const LINES = ["x2 y' // inspection", "R' U F' L D2 F' // cross", "U S' L' S // 1st pair", "y R U R' L' U' L // 2nd pair", "U' R U R2 U' R // 3rd pair", "R U2 R' U2 R U' R' // 4th pair", "U' F R U R' U F' U2 F' r U r' // oll 18", "U2 R' U R' U' R' U' R' U R U R2 // pll u+"];
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 30); } terminate() {} }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN }); await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  const ready = "document.getElementById('scramble-display').textContent.trim().split(' ').length > 9", text = () => ev("document.getElementById('solution-input').value"), other = () => ev("document.querySelector('#other-way .way-text')?.textContent.trim()||''"), click = q => ev(`(document.querySelector(${JSON.stringify(q)}).click(),1)`);
  const type = t => ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(t)};e.setSelectionRange(e.value.length,e.value.length);e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`), whole = "/Estimated time/.test(document.getElementById('solve-time').textContent)";
  await go('solver.html'); await until(ready); await type(LINES.join('\n')); await until(`${whole} && document.querySelectorAll('.line-no').length === 7`, 20000); assert.ok(await ev("document.getElementById('other-way').hidden"));
  const first = await ev("document.getElementById('solve-time').textContent.match(/[\\d.]+/)[0]");
  // from the 3rd pair on
  await ev("(document.querySelectorAll('.line-no')[3].click(),1)"); await until("!!document.querySelector('.line-way')", 30000); await shot('ways-menu'); await click('.line-way');
  assert.strictEqual(await text(), `${LINES.slice(0, 4).join('\n')}\n`); assert.strictEqual(await other(), LINES.join('\n')); assert.match(await ev("document.querySelector('.way-head').innerText"), new RegExp(first.replace('.', '\\.'))); assert.strictEqual(await ev("document.querySelectorAll('.way-text .same').length"), 4);
  await sleep(200); await shot('ways-begun');
  const mine = [...LINES.slice(0, 4), "U' R U R2 U' R // 3rd pair", "U2 U2 R U2 R' U2 R U' R' // 4th pair", ...LINES.slice(6)].join('\n'); await type(mine); await until(`${whole} && /faster than/.test(document.querySelector('.way-foot').innerText)`, 20000); await shot('ways-both');
  const at = q => ev(`(r=>[r.left,r.top,r.right,r.bottom])(document.getElementById('${q}').getBoundingClientRect())`);
  assert.strictEqual(await ev("[...document.querySelectorAll('#step-strip button')].map(b=>b.textContent).join()"), 'Cross,1st,2nd,3rd,4th,OLL,PLL');
  { const [a, b] = [await at('editor'), await at('other-way')]; assert.ok(b[1] >= a[3] - 2 || b[3] <= a[1] + 2, `under each other: ${a} ${b}`); }
  await ev("document.documentElement.style.setProperty('--w-right','620px'),window.dispatchEvent(new Event('resize'))"); await sleep(400); await shot('ways-wide'); { const [a, b] = [await at('editor'), await at('other-way')]; assert.ok(b[0] >= a[2] - 2, `side by side: ${a} ${b}`); }
  await ev("document.documentElement.style.removeProperty('--w-right'),window.dispatchEvent(new Event('resize'))");
  // (one second way at a time)
  await ev("(document.querySelectorAll('.line-no')[3].click(),1)"); await until("!!document.querySelector('.line-pop .btn')", 30000); assert.ok(await ev("!document.querySelector('.line-way')")); await ev("(document.querySelectorAll('.line-no')[3].click(),1)");
  // exchanged; the page loaded again; in a link; in Solves
  await click('.way-foot .btn'); assert.strictEqual(await text(), LINES.join('\n')); assert.strictEqual(await other(), mine); await until("/slower than/.test(document.querySelector('.way-foot').innerText)");
  await go('solver.html?1'); await until(ready); await until("!document.getElementById('other-way').hidden"); assert.strictEqual(await other(), mine);
  const back = await ev(`(async()=>{const h=SolveHistory.open(siteStore(),scopedKey(SolveHistory.KEY)).list()[0],l=await SolveShare.unpack(await SolveShare.pack([h],['white']));return [h.other,l.solves[0].other]})()`); assert.deepStrictEqual(back, [mine, mine]);
  await go('solves.html'); await until("document.querySelectorAll('[role=row], .solve-row, [aria-selected]').length > 0"); await ev("(document.querySelector('[aria-selected]').click(),1)"); await until("/The other way/.test(document.getElementById('open-text').innerText)"); await shot('ways-solves');
  // removed, back, removed for good
  await go('solver.html?2'); await until(ready); await until("!document.getElementById('other-way').hidden"); await click('.way-head .close-x'); assert.match(await ev("document.getElementById('other-way').innerText"), /^Removed/); await click('#other-way .link-btn'); assert.strictEqual(await other(), mine);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await sleep(400); await ev("document.getElementById('other-way').scrollIntoView({block:'end'})"); await sleep(100); await shot('ways-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  await click('.way-head .close-x'); await go('solver.html?3'); await until(ready); await until(whole, 20000); assert.ok(await ev("document.getElementById('other-way').hidden")); assert.strictEqual(await text(), LINES.join('\n'));
  console.log('two ways side by side pass');
});
