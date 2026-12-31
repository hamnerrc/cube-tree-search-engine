// The lines of a solve on Reconstruct in headless Chrome, with a stand-in for the step engine: seconds, a scramble to a step, the case behind a name.
//   node test/lines-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js'));
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
const LINES = ["x2 y' // inspection", "R' U F' L D2 F' // cross", "U S' L' S // 1st pair", "y R U R' L' U' L // 2nd pair", "U' R U R2 U' R // 3rd pair", "R U2 R' U2 R U' R' // 4th pair", "U' F R U R' U F' U2 F' r U r' // oll 18", "U2 R' U R' U' R' U' R' U R U R2 // pll u+"];
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 30); } terminate() {} }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.trim().split(' ').length > 9");
  const type = t => ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(t)};e.setSelectionRange(e.value.length,e.value.length);e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  const mouse = async (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }), press = async (x, y) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); };
  const mid = sel => ev(`(()=>{const r=${sel}.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
  await type(LINES.join('\n')); await until("/Estimated time/.test(document.getElementById('solve-time').textContent) && document.querySelectorAll('.line-secs').length === 7", 8000);
  const secs = await ev("[...document.querySelectorAll('.line-secs')].map(e=>[+e.textContent,e.title])"), total = await ev("parseFloat(document.getElementById('solve-time').textContent.match(/[\\d.]+/)[0])");
  console.log(secs.map(s => s.join(': ')).join('\n')); assert.ok(secs.every(s => s[0] > 0.1) && secs.reduce((a, s) => a + s[0], 0) < total); assert.match(secs[1][1], /s of turning/);
  // the numbers stand beside their lines, and no text runs into them
  assert.ok(await ev("[...document.querySelectorAll('.editor-shadow .tok-comment, .editor-shadow .tok-step')].every(e=>e.getBoundingClientRect().right <= Math.min(...[...document.querySelectorAll('.line-secs')].map(x=>x.getBoundingClientRect().left)))"));
  // (the first step's stand at the cross, not at the inspection before it)
  assert.ok(await ev("Math.abs(document.querySelector('.line-secs').getBoundingClientRect().top - document.querySelector('.line-no').getBoundingClientRect().top) < 2"));
  // a scramble to the second pair
  await press(...await mid("document.querySelectorAll('.line-no')[2]")); await until("document.querySelector('.line-pop .btn') !== null", 30000); const pop = await ev("document.querySelector('.line-pop').innerText"); console.log(pop); await shot('lines-scramble');
  const to = pop.split('\n').filter(Boolean), hold = (/Then turn the cube (.*)/.exec(pop) || [])[1] || '', before = `${SCRAMBLE} ${LINES.slice(0, 3).map(l => l.split(' //')[0]).join(' ')}`;
  assert.match(to[0], /2nd pair/); assert.strictEqual(C.applyAlgorithm(C.SOLVED_FACELETS, `${to[1]} ${hold}`), C.applyAlgorithm(C.SOLVED_FACELETS, before));
  await ev("(navigator.clipboard.writeText=t=>{window.copied=t;return Promise.resolve()},document.querySelector('.line-pop .btn').click(),1)"); await until('window.copied', 3000); assert.strictEqual(await ev('window.copied'), to[1]);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(150); assert.ok(await ev("!document.querySelector('.line-pop')"));
  assert.strictEqual(await ev("document.getElementById('solution-input').value"), LINES.join('\n'), 'the text is as it was');
  // the case behind a name
  await mouse('mouseMoved', ...await mid("document.querySelectorAll('.editor-shadow .tok-comment')[6]")); await until("document.querySelector('.case-card') !== null", 8000); const card = await ev("document.querySelector('.case-card').innerText"); console.log(card); await shot('lines-case');
  assert.match(card, /^OLL 18\n/); assert.match(card, /(best of|Alg) \d+/i); assert.strictEqual(await ev("document.querySelector('.case-card a').getAttribute('href')"), 'algs.html#oll/oll-18');
  await mouse('mouseMoved', 5, 300); await until("!document.querySelector('.case-card')", 3000);
  await mouse('mouseMoved', ...await mid("document.querySelectorAll('.editor-shadow .tok-comment')[2]")); await sleep(500); assert.ok(await ev("!document.querySelector('.case-card')"), 'a pair has no card');
  // a phone: the seconds too, beside the turns and not over them; nothing sideways. The simple page: without them
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await sleep(400);
  assert.ok(await ev("(l=>l.length===7 && l.every(e=>e.offsetWidth>0 && e.getBoundingClientRect().right<=innerWidth) && [...document.querySelectorAll('.editor-shadow .tok-comment, .editor-shadow .tok-step')].every(e=>e.getBoundingClientRect().right <= Math.min(...l.map(x=>x.getBoundingClientRect().left))))([...document.querySelectorAll('.line-secs')]) && document.documentElement.scrollWidth <= innerWidth"));
  await press(...await mid("(b=>(b.scrollIntoView({block:'center'}),b))(document.querySelectorAll('.line-no')[5])")); await until("document.querySelector('.line-pop .btn') !== null", 30000); await sleep(200); await shot('lines-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  await ev("(SolveLines.close(),SiteOptions.setPref({look:'simple'}),1)"); await sleep(300); assert.strictEqual(await ev("document.querySelectorAll('.line-secs,.line-no').length"), 0);
  console.log('the lines pass');
});
