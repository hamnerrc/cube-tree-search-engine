// js/solve-review.js with stand-in searches: which steps of a written solve have a clearly faster way, and which do not.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), J = f => require(path.join(ROOT, 'js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'), { StepSearch: J('step-search.js').StepSearch });
global.fetch = async (url) => { const text = fs.readFileSync(path.join(ROOT, String(url).replace('../', '').replace(/\?.*/, '')), 'utf8'); return { ok: true, json: async () => JSON.parse(text) }; };
const AlgData = new Function('AlgTools', `${fs.readFileSync(path.join(ROOT, 'js/alg-data.js'), 'utf8')}; return AlgData;`)(AlgTools), { MethodGuide } = J('method-guide.js'), { SolveReview } = J('solve-review.js');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8')), T = "R U R' U' R' F R2 U' R' U' R U R' F'", SUNE = "R U R' U R U2 R'", inv = a => AlgTools.inverse(a.split(' ')).join(' ');
(async () => {
  // a turn takes a tenth of a second here
  const seconds = m => m.split(' ').filter(Boolean).length / 10, wait = () => new Promise(r => setTimeout(r, 1));
  async function look(lines, found, { alive } = {}) {
    const g = new MethodGuide('CFOP', { data, algs: AlgData, hand: '2h', holds: () => [''], search: async a => ({ list: (found[a.step] || []).map(m => ({ hold: '', moves: m, score: seconds(m), seconds: seconds(m) })) }) });
    await g.load(); for (const l of Object.values(g.lists)) for (const c of l.cases) c.rec = 0;
    const scramble = lines.slice().reverse().map(inv).join(' '), start = applyAlgorithm(SOLVED_FACELETS, scramble), read = g.readSteps(start, lines.map(l => ({ tokens: l.split(' ') })));
    return { steps: read.steps, r: await SolveReview.run({ guide: g, start, moves: scramble, steps: read.steps, seconds, wait, alive }) };
  }
  const pair = (a, b) => applyAlgorithm(SOLVED_FACELETS, a) === applyAlgorithm(SOLVED_FACELETS, b);
  // a pair with needless turns, then OLL and PLL as in the lists
  { const own = "U U' U R U' R'", quick = "U R U' R'"; assert.ok(pair(own, quick));
    const { steps, r } = await look([own, SUNE, T], { pair4: [quick] });
    assert.deepStrictEqual(steps.map(s => s.label.split(' ')[0]), ['4th', 'oll', 'pll']);
    assert.strictEqual(r[0].best.toks.join(' '), quick); assert.ok(Math.abs(r[0].lost - 0.2) < 1e-9, `${r[0].lost}`);
    // the same moves are not a better way, and neither is one that is hardly quicker
    assert.strictEqual((await look([quick, SUNE, T], { pair4: [quick] })).r[0].best, null); }
  // an alg far slower than the list's
  { const slow = `${T} U U' U U' U U' U U' U U' U U'`, { r } = await look(["U R U' R'", slow], { pair4: ["U R U' R'"] }), x = r[r.length - 1];
    assert.ok(x.best && x.best.setId === 'pll' && x.lost > 0.3, JSON.stringify(x)); }
  // no longer wanted: nothing
  assert.strictEqual((await look(["U R U' R'", T], { pair4: ["U' R U R'"] }, { alive: () => false })).r, null);
  console.log('solve-review passes');
})().catch((e) => { console.error(e); process.exit(1); });
