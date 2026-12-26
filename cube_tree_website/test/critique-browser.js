// The critique of filmed solves: shown only where there are some, the most time first, a moment opens the solve there.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const FILM = JSON.parse(fs.readFileSync(path.join(__dirname, 'film-solves.json'), 'utf8'));
require('./browser-page.js')(async (p) => {
  await p.go('solves.html'); await p.ev("(() => { const q = cubeProfiles.create({ name: 'Robin', onboarded: true, answers: { speed: 6 } }); cubeProfiles.signIn(q.id); return 1; })()");
  await p.go('solves.html'); await p.until("document.documentElement.dataset.ready === '1'"); assert.ok(await p.ev("document.getElementById('solves-critique').hidden"));
  await p.ev(`Records.here.add(${JSON.stringify(FILM)}), 1`); await p.sleep(400); await p.go('solves.html'); await p.until("document.documentElement.dataset.ready === '1' && document.querySelectorAll('.solve-row').length > 0");
  assert.strictEqual(await p.ev("document.getElementById('solves-critique').hidden"), false); await p.ev("document.getElementById('solves-critique').click(), 1"); await p.until("document.querySelectorAll('.critique li').length > 0");
  const seen = await p.ev("({ rows: [...document.querySelectorAll('.critique li')].map(x => x.textContent), solves: document.querySelectorAll('.critique-solve').length, words: document.getElementById('solve-critique').textContent.split(/\\s+/).length, open: document.getElementById('solve-open').hidden })"); console.log(JSON.stringify(seen, null, 1));
  assert.ok(seen.rows.length >= 1 && seen.rows.length <= 3 && seen.open && seen.solves === FILM.length); assert.match(seen.rows[0], /^(You would save \d\.\d+ s off your average (if you|with a faster) |They would save )/); assert.ok(seen.rows.every(x => /with a faster/.test(x) || (x.match(/\d\.\d/g) || []).length <= 1), 'one number each'); assert.ok(seen.words < 90, `${seen.words} words`);
  for (const [w, h, mobile] of [[1440, 900, false], [390, 800, true]]) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await p.sleep(400); assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth'), `${w}: sideways`); await p.ev("document.querySelector('.critique').scrollIntoView({ block: 'nearest' }), 1"); await p.shot(`critique-${w}`); }
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }); await p.sleep(300);
  // a moment: that solve, its cube standing there
  const at = await p.ev("(() => { const b = document.querySelector('.critique button'); const t = b.textContent; b.click(); return { t, title: document.querySelector('.solve-row[aria-selected] .what').textContent, scrub: +document.getElementById('solve-scrub').value, max: +document.getElementById('solve-scrub').max }; })()"); console.log(at);
  assert.strictEqual(parseInt(at.t.split(' ')[1], 10), parseInt(at.title.split(' ')[1], 10)); assert.ok(at.scrub > 0 && at.scrub < at.max);
  // averages take its place, and a press on a solve
  await p.ev("document.getElementById('solves-numbers').click(), 1"); await p.until("!document.getElementById('solve-numbers').hidden"); assert.ok(await p.ev("document.getElementById('solve-critique').hidden"));
  await p.ev("document.getElementById('solves-critique').click(), 1"); await p.until("!document.getElementById('solve-critique').hidden && document.getElementById('solve-numbers').hidden");
  await p.ev("document.querySelector('.solve-row').click(), 1"); await p.until("!document.getElementById('solve-open').hidden && document.getElementById('solve-critique').hidden");
  // the end of one is uncertain: said beside its time and where it is open
  assert.deepStrictEqual(await p.ev("[...document.querySelectorAll('.solve-row .result')].map(x => x.textContent.endsWith('?'))"), [false, false, false, false, true, false]);
  await p.ev("document.querySelectorAll('.solve-row')[4].click(), 1"); assert.match(await p.ev("document.getElementById('open-facts').textContent"), /may differ from the film$/);
  // one solve: the faster turns come by themselves, each step on request
  await p.go('solves.html'); await p.until("document.documentElement.dataset.ready === '1' && document.querySelectorAll('.solve-row').length > 0"); await p.ev("document.querySelectorAll('.solve-row input')[0].click(), 1"); await p.ev("document.getElementById('solves-critique').click(), 1"); await p.until("document.querySelector('.critique-steps') && document.querySelector('.critique-busy')");
  await p.until("!document.querySelector('.critique-busy')", 100000); await p.ev("document.querySelector('.critique-steps summary').click(), 1"); console.log(await p.ev("document.getElementById('solve-critique').innerText.replace(/\\s+/g, ' ')")); assert.ok(await p.ev("document.querySelectorAll('.critique-steps tbody tr').length >= 5")); // (the last layer by its case)
  await p.until("/(OLL \\d|PLL [A-Z])/.test([...document.querySelectorAll('.critique-steps tbody button')].map(x => x.textContent).join('|'))", 20000); console.log(await p.ev("[...document.querySelectorAll('.critique-steps tbody button')].map(x => x.textContent).join(' | ')")); await p.shot('critique-one');
  // all solves together: each much better solution by itself, with what was done
  await p.go('solves.html'); await p.until("document.documentElement.dataset.ready === '1' && document.querySelectorAll('.solve-row').length > 0"); await p.ev("document.getElementById('solves-critique').click(), 1"); await p.until("document.querySelector('.critique-busy')"); await p.until("!document.querySelector('.critique-busy')", 110000);
  const much = await p.ev("[...document.querySelectorAll('.critique-better li')].map(x => x.innerText.replace(/\\s+/g, ' '))"); console.log(much.join('\n')); assert.ok(much.length <= 5 && much.every(x => /Solve \d.*\d\.\d s faster.*Done: .*Better: /.test(x))); if (much.length) assert.match(await p.ev("document.querySelector('.critique-head + p').textContent"), /^With these, your average would be \d\.\d+ s faster\.$/); assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth')); await p.shot('critique-better');
  // a link with filmed solves opens with their critique
  const link = await p.ev("SolveShare.pack(SolveHistory.open(siteStorage, profileKey(SolveHistory.KEY)).list(), [])"); await p.go('index.html'); await p.go(`solves.html${link}`); await p.until("document.querySelectorAll('.critique-solve').length > 0");
  assert.ok(await p.ev("!document.getElementById('shared-note').hidden && document.getElementById('solves-critique').getAttribute('aria-pressed') === 'true'")); await p.shot('critique-shared');
  console.log('critique passes');
});
