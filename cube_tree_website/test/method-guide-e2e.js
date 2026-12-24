// js/method-guide.js: whole solves with every method, step by step, always taking the first suggestion; every suggestion is
// replayed and has to finish its step, and the solve has to end solved. The steps are searched, so not in the default run:
//   bash research/tools/with-slot.sh node ../cube_tree_website/test/method-guide-e2e.js [--methods=Roux,Petrus] [--hands=2h] [--scrambles=1] [--cap=2e6]
//   --proof=3000: also has the best of every searched step proven, up to so many ms a step (two hands)
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
Object.assign(global, require(path.join(ROOT, 'js/facelet-cube.js')));
const { AlgTools } = require(path.join(ROOT, 'js/alg-tools.js')); global.AlgTools = AlgTools;
global.StepSearch = require(path.join(ROOT, 'js/step-search.js')).StepSearch;
global.fetch = async url => { const text = fs.readFileSync(path.join(ROOT, String(url).replace('../', '').replace(/\?.*/, '')), 'utf8'); return { ok: true, json: async () => JSON.parse(text) }; };
const AlgData = new Function('AlgTools', `${fs.readFileSync(path.join(ROOT, 'js/alg-data.js'), 'utf8')}; return AlgData;`)(AlgTools);
const { StepGoals, MethodGuide } = require(path.join(ROOT, 'js/method-guide.js')), StepSearch = global.StepSearch;
const createStepsearch = require(path.join(ROOT, 'stepsearch/stepsearch.js'));
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const SCRAMBLES = ["L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2", "D' R2 D R2 B2 D F2 D' L2 F2 R2 U' L F R' B' D' R' D' R' F' U'"];

(async () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8')), engine = await StepSearch.create(data, createStepsearch);
  const prover = opt.proof ? await StepSearch.create(data, createStepsearch, { space: true, least: async f => fs.readFileSync(path.join(ROOT, 'data/train', f)) }) : null, proofs = {};
  const only = opt.methods && opt.methods.split(','), took = {};
  let bad = 0, n = 0;
  for (const hand of (opt.hands || '2h').split(',')) for (const { id } of data.flows.filter(f => !only || only.includes(f.id))) for (const scramble of SCRAMBLES.slice(0, +(opt.scrambles || 1))) {
    let last = null;
    const search = (args) => { const t = Date.now(); return engine.solve({ hand, nodeCap: +(opt.cap || 2e6), ...args }).then((r) => { const s = took[args.step] = took[args.step] || []; s.push([Date.now() - t, r.list.length, r.capped]); last = Date.now(); return r; }); };
    const g = new MethodGuide(id, { data, algs: AlgData, hand, search, prove: prover && data.hands[hand].proof ? prove : null, holds: s => data.steps.find(x => x.id === s).holds.filter(h => /^(x2( |$)|y|$)/.test(h)) });
    async function prove(args, onUpdate) {
      if (!args) return null;
      const t = Date.now(), r = await prover.prove({ hand, ...args, ...(args.quick ? {} : { limit: +opt.proof }) }, { onUpdate });
      if (args.quick) return r;
      const p = proofs[args.step] = proofs[args.step] || { n: 0, proven: 0, better: 0, ms: 0 };
      p.n++; p.ms += Date.now() - t; if (r.sure !== null) p.proven++; if (r.list.some(x => x.score < args.best - 1e-9)) p.better++;
      if (r.sure !== null && !r.list.some(x => x.score <= args.best + 1e-9)) { bad++; console.log('FAIL', hand, id, args.step, 'the proof did not come across the best'); }
      return r;
    }
    await g.load();
    const lines = [], start = applyAlgorithm(SOLVED_FACELETS, scramble);
    let ok = true, total = 0;
    for (let k = 0; k < 18; k++) {
      const read = g.readSteps(start, lines.map(l => ({ tokens: l })));
      assert.ok(!read.tail.tokens.length, `${id}: a suggestion that finishes no step: ${lines[lines.length - 1]}`);
      if (read.stage.state === 'done') break;
      const moves = [scramble, ...lines.flat()].join(' ');
      let s = g.suggestions(read.cube, moves);
      while (s.busy) { await new Promise(r => setTimeout(r)); s = g.suggestions(read.cube, moves); }
      while (g.checking) { await new Promise(r => setTimeout(r)); s = g.suggestions(read.cube, moves); }
      if (!s.rows.length || s.failed) { ok = false; console.log('FAIL', hand, id, 'no suggestion after', lines.map(l => l.join(' ')), read.stage); break; }
      const wrong = s.rows.filter(r => !MethodGuide.further(read.stage, g.stageOf(applyAlgorithm(read.cube, r.toks.join(' ')))));
      if (wrong.length) { ok = false; console.log('FAIL', hand, id, 'does not finish its step:', wrong.slice(0, 3).map(r => [r.label, r.toks.join(' ')])); }
      lines.push(s.rows[0].toks); total += s.rows[0].seconds || 0;
    }
    const end = g.readSteps(start, lines.map(l => ({ tokens: l })));
    if (end.stage.state !== 'done') { ok = false; console.log('FAIL', hand, id, 'not solved', end.stage); }
    n++; if (!ok) bad++;
    console.log(`${hand} ${id}: ${end.steps.map(s => `${s.toks.join(' ')} // ${s.label}`).join('\n    ')}\n    ${total.toFixed(2)} s`);
  }
  for (const [s, l] of Object.entries(took)) console.log(`${s}: ${l.map(([ms, m, c]) => `${ms} ms ${m}${c ? ' capped' : ''}`).join(', ')}`);
  for (const [s, p] of Object.entries(proofs)) console.log(`${s}: ${p.proven} of ${p.n} proven, better in ${p.better}, ${(p.ms / p.n).toFixed(0)} ms`);
  console.log(`${n} solves, ${bad} wrong; ${(engine.module.HEAPU8.length / 1048576).toFixed(0)} MB`);
  process.exit(n && !bad ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
