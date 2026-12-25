// A line of a solve as a question, in headless Chrome: the links that Reconstruct copies for the cross and a pair, opened on the Trainer by someone without a profile: the position, the way it was solved only
// after the answer; an alg is no question; a broken link.
//   node test/ask-browser.js [screenshot dir]        (searches are a stand-in without answers; a solution is timed by the page's own engine)
const assert = require('assert'), C = require('../js/facelet-cube.js');
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
const LINES = ["x2 y' // inspection", "R' U F' L D2 F' // cross", "U S' L' S // 1st pair", "y R U R' L' U' L // 2nd pair", "U' R U R2 U' R // 3rd pair", "R U2 R' U2 R U' R' // 4th pair", "U' F R U R' U F' U2 F' r U r' // oll 18", "U2 R' U R' U' R' U' R' U R U R2 // pll u+"];
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); this.w = new Real(url, o); this.w.onmessage = e => this.onmessage(e); }
  postMessage(m) { if (m.type === 'grade') this.w.postMessage(m); else setTimeout(() => this.onmessage({ data: { id: m.id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 30); } terminate() { this.w.terminate(); } }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, send }) => {
  const text = q => ev(`(document.querySelector(${JSON.stringify(q)})||{}).textContent`), click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), before = n => `${SCRAMBLE} ${LINES.slice(0, n).map(l => l.split(' //')[0]).join(' ')}`;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html'); await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.trim().split(' ').length > 9");
  await ev(`(()=>{navigator.clipboard.writeText=async t=>{window.copied=t};const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(LINES.join('\n'))};e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await until("document.querySelectorAll('.line-secs').length === 7", 8000);
  const menu = async (i) => { await click(`.line-no[data-i="${i}"]`); await until(`!!document.querySelector('.line-pop[data-i="${i}"] .btn')`, 30000); };
  const link = async (i) => { await menu(i); await until("!!document.querySelector('.line-ask')"); await ev('window.copied = null, 1'); if (i === 2) await shot('ask-menu'); await click('.line-ask'); await until('!!window.copied'); return ev('copied'); };
  const first = await link(0), pair = await link(2); console.log(`links of ${first.length} and ${pair.length} letters`); assert.ok(pair.length < 400);
  await menu(5); assert.ok(await ev("!document.querySelector('.line-ask')"), 'an alg is no question');
  // someone else, without a profile
  for (const [l, name, n, way] of [[first, 'Cross', 0, "x2 y' R' U F' L D2 F'"], [pair, '2nd pair', 3, "y R U R' L' U' L"]]) {
    await ev('localStorage.clear()'); await go('algs.html'); await go(`train.html${l.slice(l.indexOf('#'))}`); await until("TrainFrame.state === 'stopped' && TrainFrame.drill.id === 'steps'", 20000);
    assert.strictEqual(await text('#frame-intro'), `A position from a solve: ${name}. Plan it, turn it, then see how it was solved there.`); if (n) await shot('ask-start');
    await click('#frame-go'); await until('StepsDrill.state.now && StepsDrill.state.now.t0'); const p = await ev('[StepsDrill.state.now.scramble, StepsDrill.state.now.hold||""]'); assert.strictEqual(C.applyAlgorithm(C.SOLVED_FACELETS, p.join(' ')), C.applyAlgorithm(C.SOLVED_FACELETS, before(n)));
    assert.ok(!(await text('#frame')).includes(way), 'not told before'); assert.match(await text('#frame-hint'), new RegExp(`^A question: ${name}`)); await click('#train-show'); await until("!!document.querySelector('.asked')"); assert.strictEqual((await text('.asked .alg')).replace(/[()]/g, ''), way); assert.match(await text('.asked .time'), /^\d\.\d\d s$/); if (n) await shot('ask-shown');
    // the next one is a scramble like any other
    await click('#frame-go'); await until("StepsDrill.state.now && StepsDrill.state.now.t0 && !StepsDrill.state.now.asked", 20000);
  }
  await go('algs.html'); await go('train.html#ask/1abc'); await until("TrainFrame.state === 'stopped'"); assert.match(await text('#frame-intro'), /not complete/);
  console.log('a question passes');
});
