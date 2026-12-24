// js/step-search.js prove() without the engine: a proof that runs out of time, or leaves a part out, says so; the wide look comes first and joins the list.
const assert = require('assert'), path = require('path');
global.TimeModel = require(path.join(__dirname, '../js/time-model.js')).TimeModel;
const { StepSearch } = require(path.join(__dirname, '../js/step-search.js'));
/** answers: (guide, limit, part) => { sols: ['0|R U'], left, wait } of a step in four parts */
function engine(answers) {
  const e = Object.create(StepSearch.prototype), log = []; let guide = '';
  Object.assign(e, { data: { hands: { '2h': { unit: 1, rank: 'time' } } }, step: () => ({ id: 's', holds: [''], goals: [{ turns: [''] }] }), setHand() {}, exact: async () => true, ready: () => 's', goal() {}, start: () => '', log,
    send(l) {
      if (l.startsWith('GUIDE')) { guide = l; return []; }
      const w = l.split(' '), a = answers(guide, +w[3], +w[4]) || {}, end = Date.now() + (a.wait || 0); while (Date.now() < end);
      log.push(guide); return [...(a.sols || []).map(m => `SOL 1 0 ${m}`), `END 0 1 1 ${+w[4] + 1} 4 ${a.left || 0}`];
    } });
  return e;
}
(async () => {
  const args = { step: 's', scramble: '', best: 9 }, score = m => StepSearch.rate(m, '2h', 'time').score;
  let r = await engine((g, l, k) => (k === 2 ? { sols: ['R U R\'', 'R U'] } : {})).prove(args); assert.strictEqual(r.sure, score('R U')); assert.deepStrictEqual(r.list.map(x => x.moves), ['R U', "R U R'"]);
  r = await engine(() => ({ wait: 6 })).prove({ ...args, limit: 10 }); assert.strictEqual(r.sure, null, 'out of time is no proof');
  r = await engine((g, l, k) => ({ left: k === 1 ? 1 : 0 })).prove(args); assert.strictEqual(r.sure, null, 'a part left out is no proof');
  r = await engine((g, l, k) => ({ left: k === 3 ? 1 : 0 })).prove(args); assert.strictEqual(r.sure, null, 'not in the last part either');
  assert.strictEqual(await engine(() => ({})).prove(args, { isCancelled: () => true }), null);
  const best = score('R U'), wide = score("R U R' U'") + 1e-6, limits = new Set(), e = engine((g, l, k) => { limits.add(`${g} ${l > best + 1e-3 ? 'wide' : 'best'}`); return k === 0 && l > best + 1e-3 ? { sols: ["R U R' U'"] } : {}; });
  r = await e.prove({ ...args, best, wide, quick: true });
  assert.strictEqual(r.sure, null, 'a look proves nothing'); assert.deepStrictEqual(r.list.map(x => x.moves), ["R U R' U'"], 'worse by itself, listed'); assert.deepStrictEqual([...limits], ['GUIDE 2 2 wide', 'GUIDE 1.4 2 best']); assert.strictEqual(e.log.length, 8);
  console.log('step-prove passes');
})().catch((e) => { console.error(e); process.exit(1); });
