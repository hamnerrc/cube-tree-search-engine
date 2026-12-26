// A video on the Solves page: the real reader says when there is no cube in it or when it is no video, and can be stopped; what it reads becomes solves with their critique.
//   node test/film-browser.js [screenshot dir]
const assert = require('assert'), fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const give = async (file) => { const { root } = (await send('DOM.getDocument')).result, { nodeId } = (await send('DOM.querySelector', { nodeId: root.nodeId, selector: '#film-file' })).result; await send('DOM.setFileInputFiles', { nodeId, files: [file] }); };
  const said = () => ev("document.querySelector('#film-line span').textContent"), over = (ms) => until("!document.getElementById('film-line').hidden && document.getElementById('film-stop').hidden", ms);
  await go('solves.html'); await ev("(() => { const q = cubeProfiles.create({ name: 'Robin', onboarded: true, answers: { speed: 9 } }); cubeProfiles.signIn(q.id); return 1; })()"); await go('solves.html'); await until("document.documentElement.dataset.ready === '1'");
  assert.ok(await ev("!document.getElementById('film-add').hidden"));
  await give(at('film.test.js')); await over(20000); assert.match(await said(), /no MP4 or MOV/);
  await give(at('film-clips/plain.mp4')); await over(100000); assert.match(await said(), /No cube is clear enough/, await ev("document.documentElement.dataset.film || ''")); assert.ok(await ev("document.getElementById('solve-critique').hidden"));
  // stopped: the line goes away, another video can be given
  await give(at('film-clips/plain.mp4')); await until("!document.getElementById('film-stop').hidden"); await ev("(document.getElementById('film-stop').click(),1)"); assert.ok(await ev("document.getElementById('film-line').hidden && !document.getElementById('film-add').disabled"));
  // three solves read and one not, as the reader hands them over
  const list = JSON.parse(fs.readFileSync(at('film-readings.json'), 'utf8'));
  await ev(`(() => { const list = ${JSON.stringify(list)}; window.Worker = class { postMessage() { setTimeout(() => { this.onmessage({ data: { stage: 'solve', i: 2, of: 4, left: 200 } }); }, 50); window.finish = () => this.onmessage({ data: { stage: 'done', list, spent: {} } }); } terminate() {} }; return 1; })()`);
  await give(at('film-clips/plain.mp4')); await until("/2 of 4/.test(document.querySelector('#film-line span').textContent)", 8000); await shot('film-reading'); await ev('(finish(),1)'); await over(20000); await sleep(600);
  console.log(await said()); assert.strictEqual(await said(), '3 solves read. Not read: the solve that ends at 3:30.');
  const kept = JSON.parse(await ev("JSON.stringify(SolveHistory.open(siteStorage, profileKey(SolveHistory.KEY)).list().map(x => [x.group, x.title, x.result, !!x.film]))")); assert.strictEqual(kept.length, 3); assert.ok(kept.every(x => x[0] === 'plain' && x[3] && x[2] > 3 && x[2] < 20), JSON.stringify(kept));
  // whose they are and with how many hands: in no average before it is said; somebody else's never
  const chips = () => ev("JSON.stringify([...document.querySelectorAll('#film-ask .chip')].map(b => [b.dataset.v, b.getAttribute('aria-pressed') === 'true']))"), chip = v => ev(`(document.querySelector('#film-ask .chip[data-v="${v}"]').click(), 1)`), groups = () => ev("JSON.stringify([...document.querySelectorAll('#solves-group option')].map(o => o.textContent))"), counted = () => ev("SolveHistory.open(siteStorage, profileKey(SolveHistory.KEY)).list().filter(SolveHistory.own).length");
  assert.strictEqual(await chips(), '[["",false],["other",false],["2h",false],["oh",false]]'); assert.strictEqual(await counted(), 0); assert.match(await ev("document.getElementById('film-ask').textContent"), /count in the averages/); await shot('film-ask');
  await chip(''); assert.strictEqual(await counted(), 0); await chip('oh'); assert.strictEqual(await counted(), 3); assert.strictEqual(await chips(), '[["",true],["other",false],["2h",false],["oh",true]]'); assert.ok(await ev("SolveHistory.open(siteStorage, profileKey(SolveHistory.KEY)).list().every(x => x.film && x.film.at.length && !x.film.hands && x.hand === 'oh')"));
  await chip('other'); assert.strictEqual(await counted(), 0); assert.match(await groups(), /Own solves/); await chip(''); await chip('2h'); assert.strictEqual(await counted(), 3); assert.match(await groups(), /All solves/);
  await until("!document.getElementById('solve-critique').hidden && document.getElementById('solve-critique').textContent.length > 40", 8000); await shot('film-solves');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await sleep(400); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth')); await shot('film-solves-phone');
  console.log('film page passes');
});
