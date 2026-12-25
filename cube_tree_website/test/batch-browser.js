// The best solutions of a list on the Solves page in headless Chrome, with the real step search (only through the slots): pasted scrambles solved to the end, a group of their own, not among one's
// own solves; stopping.   node test/batch-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js'));
const LIST = ["D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", "R2 B2 F2 U' L2 D U F2 U' F2 L2 B2 U R D U2 R' F' L2 R F' D2", "F2 L2 D B2 L2 U2 F2 L2 D R2 F2 R' D2 R B' D' U B' D' L2"], MINE = "B2 U B2 U' F2 D F2 U2 L2 U' L2 U L B2 U' L' B' U2 L' D F2 R";
const solved = f => [0, 1, 2, 3, 4, 5].every(i => new Set(f.slice(i * 9, i * 9 + 9)).size === 1), flat = t => t.split('\n').map(l => l.split('//')[0].trim()).filter(Boolean).join(' ');
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()`);
  await go('solves.html'); await until("document.documentElement.dataset.ready === '1'"); await ev(`(SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY)).save(${JSON.stringify(MINE)},"R U R'",'2h'),1)`);
  await go('solves.html?1'); await until("document.documentElement.dataset.ready === '1'");
  const start = async (many, text) => {
    await ev("(document.getElementById('solves-best').click(),1)"); await until("!!document.querySelector('.batch-dialog[open]')", 20000);
    await ev(`(()=>{const m=document.getElementById('batch-many');m.value=${JSON.stringify(String(many))};m.dispatchEvent(new Event('change'));const l=document.getElementById('batch-list');if(${many}===0){l.value=${JSON.stringify(text || '')};l.dispatchEvent(new Event('input'))}return 1})()`); await shot(`batch-dialog-${many}`);
    await ev("(document.getElementById('batch-go').click(),1)");
  }, words = () => ev("document.querySelector('#batch-line span').textContent"), t0 = Date.now();
  await start(0, [...LIST, MINE].join('\n')); await until("/^Best solutions: 1 of 4/.test(document.querySelector('#batch-line span').textContent)", 300000); console.log(await words(), (Date.now() - t0) / 1000); await shot('batch-first');
  await until("/added/.test(document.querySelector('#batch-line span').textContent)", 600000); const secs = (Date.now() - t0) / 1000; console.log(await words(), secs, 's'); await shot('batch-done');
  assert.match(await words(), /^3 solutions added\. 1 scramble has a solve here already\.$/);
  const all = await ev("SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY)).list().map(x=>[x.scramble,x.text,x.result||0,x.group||''])"), best = all.filter(x => x[3]);
  for (const [s, t, r, g] of best) { console.log(`${r} s, ${g}\n${t}\n`); assert.ok(solved(C.applyAlgorithm(C.SOLVED_FACELETS, `${s} ${flat(t)}`))); assert.ok(r > 5 && r < 15); assert.match(g, /^Best CFOP(, XCross)?$/); }
  assert.strictEqual(all.length, 4); assert.deepStrictEqual(new Set(best.map(x => x[0])), new Set(LIST));
  // its own group; not among all solves
  const rows = () => ev("document.querySelectorAll('.solve-row').length"); assert.strictEqual(await rows(), 3);
  await ev("(()=>{const s=document.getElementById('solves-group');s.value='';s.dispatchEvent(new Event('change'));return 1})()"); assert.strictEqual(await rows(), 1);
  // stopped
  await start(12); await until("/0 of 12/.test(document.querySelector('#batch-line span').textContent)", 60000); await ev("(document.getElementById('batch-stop').click(),1)"); await until("document.getElementById('batch-stop').hidden", 30000); assert.match(await words(), /^0 solutions added/); assert.ok(await ev("!document.getElementById('solves-best').disabled"));
  console.log('best solutions of a list pass');
});
