// The cases to show, chosen in one set, never leave another set empty; chosen in a set that has none like it, there is a way back to all.  node test/algs-show-browser.js [screenshot dir]
'use strict';
const assert = require('assert');
require('./browser-page.js')(async (p) => {
  const cases = () => p.ev("document.querySelectorAll('#case-grid :is(button, .review-row, tr, a)').length");
  await p.go('algs.html'); await p.ev("(() => { const q = cubeProfiles.create({ name: 'Robin', onboarded: true, answers: { speed: 6 } }); cubeProfiles.signIn(q.id); return 1; })()");
  for (const [show, look] of [['all', 'cases'], ['learn', 'cases'], ['learning', 'cases'], ['known', 'table'], ['mine', 'review'], ['better', 'cases']]) {
    await p.ev(`localStorage.setItem(profileKey('cubetree_algs_view'), JSON.stringify({ set: 'oll', sub: {}, show: '${show}', look: '${look}' })), 1`); await p.go('index.html'); await p.go('algs.html#1lll');
    await p.until("document.querySelectorAll('#case-grid :is(button, .review-row, tr, a)').length > 20", 15000).catch(async () => { throw new Error(`${show} ${look}: ${await cases()} cases, ${await p.ev("document.getElementById('case-grid').textContent.slice(0, 200)")}`); });
    const now = await p.ev("document.getElementById('show-now').textContent"); console.log(show, look, await cases(), now); if (!['all', 'learn'].includes(show)) assert.strictEqual(now, 'Every case');
  }
  // one case known here: chosen here it stands alone; without it, the list says so and leads back
  await p.ev("localStorage.setItem(profileKey('cubetree_algs_view'), JSON.stringify({ set: '1lll', sub: {}, show: 'all', look: 'cases' })), 1"); await p.go('index.html'); await p.go('algs.html#1lll'); await p.until("document.querySelectorAll('#case-grid button').length > 20", 15000); await p.sleep(300);
  await p.ev("document.querySelector('#show-menu [data-show=known]').click(), 1"); await p.sleep(500); assert.match(await p.ev("document.getElementById('case-grid').textContent"), /None marked.*Every case/); await p.shot('algs-none');
  await p.ev("document.querySelector('#case-grid > .btn').click(), 1"); await p.until("document.querySelectorAll('#case-grid button').length > 20", 5000);
  // a group stands alone; all of a big set on one list, on request
  await p.ev("(() => { window.t0 = performance.now(); document.querySelector('#group-chips button').click(); return 1; })()"); await p.until("/All groups/.test(document.getElementById('group-now').textContent) && document.querySelectorAll('#case-grid button').length > 3900", 60000);
  console.log('all of 1LLL:', await p.ev("document.querySelectorAll('#case-grid button').length"), 'cases', await p.ev('Math.round(performance.now() - t0)'), 'ms'); await p.sleep(500); await p.shot('algs-all');
  await p.ev("document.querySelectorAll('#group-chips button')[3].click(), 1"); await p.until("document.querySelectorAll('#case-grid button').length < 200", 5000);
  console.log('algs show passes');
});
