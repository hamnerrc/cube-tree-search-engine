// The critique of filmed solves: shown only where there are some, the most time first, a moment opens the solve there.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const FILM = JSON.parse(fs.readFileSync(path.join(__dirname, 'film-solves.json'), 'utf8'));
require('./browser-page.js')(async (p) => {
  await p.go('solves.html'); await p.ev("(() => { const q = cubeProfiles.create({ name: 'Robin', onboarded: true, answers: { speed: 6 } }); cubeProfiles.signIn(q.id); return 1; })()");
  await p.go('solves.html'); await p.until("document.documentElement.dataset.ready === '1'"); assert.ok(await p.ev("document.getElementById('solves-critique').hidden"));
  await p.ev(`Records.here.add(${JSON.stringify(FILM)}), 1`); await p.sleep(400); await p.go('solves.html'); await p.until("document.documentElement.dataset.ready === '1' && document.querySelectorAll('.solve-row').length > 0");
  assert.strictEqual(await p.ev("document.getElementById('solves-critique').hidden"), false); await p.ev("document.getElementById('solves-critique').click(), 1"); await p.until("document.querySelectorAll('.critique li').length > 0");
  const seen = await p.ev("({ facts: [...document.querySelectorAll('#solve-critique .facts')].map(x => x.textContent), rows: [...document.querySelectorAll('.critique li')].map(x => [x.dataset.what, parseFloat(x.querySelector('.num').textContent), x.textContent]), open: document.getElementById('solve-open').hidden })"); console.log(JSON.stringify(seen, null, 1));
  assert.ok(seen.rows.length >= 3 && seen.rows.length <= 5 && seen.open); seen.rows.forEach((r, i) => assert.ok(!i || r[1] <= seen.rows[i - 1][1])); assert.match(seen.facts[0], new RegExp(`^${FILM.length} filmed`));
  for (const [w, h, mobile] of [[1440, 900, false], [390, 800, true]]) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await p.sleep(400); assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth'), `${w}: sideways`); await p.ev("document.querySelector('.critique').scrollIntoView({ block: 'nearest' }), 1"); await p.shot(`critique-${w}`); }
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }); await p.sleep(300);
  // a moment: that solve, its cube standing there
  const at = await p.ev("(() => { const b = document.querySelector('.critique button'); const t = b.textContent; b.click(); return { t, title: document.querySelector('.solve-row[aria-selected] .what').textContent, scrub: +document.getElementById('solve-scrub').value, max: +document.getElementById('solve-scrub').max }; })()"); console.log(at);
  assert.ok(at.t.startsWith(`${at.title},`)); assert.ok(at.scrub > 0 && at.scrub < at.max);
  // averages take its place, and a press on a solve
  await p.ev("document.getElementById('solves-numbers').click(), 1"); await p.until("!document.getElementById('solve-numbers').hidden"); assert.ok(await p.ev("document.getElementById('solve-critique').hidden"));
  await p.ev("document.getElementById('solves-critique').click(), 1"); await p.until("!document.getElementById('solve-critique').hidden && document.getElementById('solve-numbers').hidden");
  await p.ev("document.querySelector('.solve-row').click(), 1"); await p.until("!document.getElementById('solve-open').hidden && document.getElementById('solve-critique').hidden");
  // the end of one is uncertain: said beside its time and where it is open
  assert.deepStrictEqual(await p.ev("[...document.querySelectorAll('.solve-row .result')].map(x => x.textContent.endsWith('?'))"), [false, false, false, false, true, false]);
  await p.ev("document.querySelectorAll('.solve-row')[4].click(), 1"); assert.match(await p.ev("document.getElementById('open-facts').textContent"), /may differ from the film$/);
  // a link with filmed solves opens with their critique
  const link = await p.ev("SolveShare.pack(SolveHistory.open(siteStorage, profileKey(SolveHistory.KEY)).list(), [])"); await p.go('index.html'); await p.go(`solves.html${link}`); await p.until("document.querySelectorAll('.critique li').length >= 3");
  assert.ok(await p.ev("!document.getElementById('shared-note').hidden && document.getElementById('solves-critique').getAttribute('aria-pressed') === 'true'")); await p.shot('critique-shared');
  console.log('critique passes');
});
