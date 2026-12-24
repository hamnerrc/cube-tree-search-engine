// The first half of a good solution of a step is typed: the rest that is offered finishes the step, begins with what was typed, and is no worse than the solution it came from.
// Every method, every searched step, real searches.   node test/typed-e2e.js [--hand=2h] [--methods=Roux,ZZ-ZBLL] [--part=0/2]
const assert = require('assert'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), J = f => require(path.join(ROOT, 'js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'), J('random-state-scramble.js'), J('time-model.js'), J('step-search.js'));
const { StepGoals, MethodGuide } = J('method-guide.js'); Object.assign(global, { StepGoals, MethodGuide }); const { Train } = J('train.js');
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('='))), hand = opt.hand || '2h', [part, of] = (opt.part || '0/1').split('/').map(Number), only = opt.methods && opt.methods.split(',');
const wait = async (ask) => { let r = ask(); while (r.busy) { await new Promise(x => setTimeout(x)); r = ask(); } return r; };
(async () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8')), engine = await StepSearch.create(data, require(path.join(ROOT, 'stepsearch/stepsearch.js'))), seen = new Set();
  let n = 0, bad = 0, i = -1; const fail = (...a) => { bad++; console.log('FAIL', ...a); };
  for (const { id } of data.flows.filter(f => !only || only.includes(f.id))) {
    const make = () => new MethodGuide(id, { data, hand, search: args => engine.solve({ hand, nodeCap: 1e6, ...args }), holds: s => data.steps.find(x => x.id === s).holds.filter(h => /^(x2( |$)|y|$)/.test(h)) }), path0 = make().paths[0];
    for (const [k, node] of path0.entries()) {
      const before = k ? path0[k - 1] : null, key = `${before ? before.step : ''}>${node.step}`; if (node.set || (before && before.set) || seen.has(key)) continue; seen.add(key); if (++i % of !== part) continue;
      const rand = Train.seeded(`typed ${key}`), q = before ? Train.position(before.goals, node.goals, '', rand) : { scramble: Train.scramble ? Train.daily('typed', key) : '', hold: '' }, moves = `${q.scramble} ${q.hold}`.trim(), f = applyAlgorithm(SOLVED_FACELETS, moves), g = make();
      const rows = (await wait(() => g.suggestions(f, moves))).rows.filter(r => r.searched && r.step === node.step && r.toks.filter(t => !/^[xyz]/.test(t)).length > 3 && (before || !/^[xyz]/.test(r.moves))), row = rows.find(r => /[MESa-w]/.test(r.toks.join('').slice(0, 6))) || rows[0];
      if (!row) { console.log(`${id} ${key}: nothing long enough`); continue; }
      const turns = row.toks.findIndex(t => !/^[xyz]/.test(t)), typed = row.toks.slice(0, turns + Math.floor((row.toks.length - turns) / 2)), t0 = Date.now(), T = await wait(() => g.typedRows(f, moves, typed)); n++;
      const mine = T.rows.filter(r => r.step === node.step), stage = g.stageOf(f), wrong = T.rows.filter(r => r.toks.slice(0, typed.length).join(' ') !== typed.join(' ') || !MethodGuide.further(stage, g.stageOf(applyAlgorithm(f, r.toks.join(' ')))));
      if (wrong.length) fail(id, key, 'does not finish the step', wrong[0].toks.join(' '));
      if (!mine.length) fail(id, key, 'nothing for', typed.join(' '), 'of', row.toks.join(' ')); else if (mine[0].score > row.score + 1e-6) fail(id, key, 'worse than what was typed from', mine[0].toks.join(' '), mine[0].score, row.toks.join(' '), row.score);
      else console.log(`${id} ${key}: ${typed.join(' ')} | ${mine[0].toks.slice(typed.length).join(' ')}   ${mine.length} ways, ${Date.now() - t0} ms${mine[0].score < row.score - 1e-6 ? ', better' : ''}`);
    }
  }
  console.log(`${n} steps, ${bad} wrong`); process.exit(n && !bad ? 0 : 1);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
