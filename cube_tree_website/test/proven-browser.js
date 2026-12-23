// The Algs page says of a case whether its best alg is proven, for this hand and the mirrored one. Needs Chrome: node test/proven-browser.js [screenshot dir]
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..', 'data', 'algs'), J = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
require('./browser-page')(async ({ ev, until, shot, go }) => {
  const names = J('pll/names.json').flat(), cases = J('pll/all.2h.json').c, at = p => cases.findIndex(c => !!c[3] === p);
  for (const p of [true, false]) {
    const i = at(p); if (i < 0) continue;
    await go(`algs.html?${i}#${names[i][0]}`); await until(`document.getElementById('case-panel').dataset.case === '${names[i][0]}'`, 30000);
    const t = await ev("document.getElementById('case-sub').textContent"); assert.strictEqual(/not proven best/.test(t), !p, `${names[i][1]}: ${t}`); assert.match(t, /proven best/);
    assert.strictEqual(await ev("document.querySelector('.case-tile[aria-current] .m-proven').hidden"), !p, 'the mark on the tile'); assert.strictEqual(await ev("!!document.querySelector('#case-sub .proven-mark')"), p);
    const best = Math.min(...cases[i][2].map(a => a[4])), rows = await ev("[...document.querySelectorAll('.alg-move.proven')].map(l=>l.dataset.alg)"); assert.strictEqual(rows.length, p ? 1 : 0); if (p) assert.strictEqual(cases[i][2].find(a => a[0] === rows[0])[4], best, 'the mark is on the proven alg');
    await shot(p ? 'proven' : 'not-proven'); console.log(`${names[i][1]}: ${t}`);
  }
  console.log('proven marks pass');
});
