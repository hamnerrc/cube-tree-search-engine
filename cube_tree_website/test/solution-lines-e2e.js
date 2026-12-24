#!/usr/bin/env node
/**
 * The written solution against the real WASM engines (about a minute; not part of the fast suite): whole solves found by the searches (the best
 * result at each step, several cross colours, wide moves, a multislot, a pseudo step) are packed into a shared link, read back out of it,
 * and the moves applied to the scramble must solve the cross and all four pairs (replayed on the facelets).
 *
 * Usage: node test/solution-lines-e2e.js
 */
'use strict';
const { fastLimits } = require('./fast-limits.js');
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..');
const jsRoot = path.join(root, 'js');
for (const f of ['script.js', 'facelet-cube.js', 'facelet-flags.js', 'cross-optimization.js']) Object.assign(global, require(path.join(jsRoot, f)));
const { SolveSession, searchStep, solutionLines } = require(path.join(jsRoot, 'solver-bridge.js'));
const { SolveShare } = require(path.join(jsRoot, 'solve-share.js'));
const { createEnginePool } = require(path.join(root, 'tools', 'node-engine-pool.js'));

let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log(`PASS: ${name}`); } catch (err) { failures++; console.error(`FAIL: ${name}\n  ${err.stack}`); }
}

/** Commits pick(results) step by step until cross + F2L is solved. */
async function solve(scramble, advanced, colors, opts, pick, h, ph) {
  const tree = JSON.parse(fs.readFileSync(path.join(root, 'data', 'f2l_nodes_and_edges.json'), 'utf8'));
  const s = new SolveSession(scramble, pruneGraph(tree, { advanced: [...advanced, 'multislotting'], colors }), colors, advanced);
  s.maxSolutions = 100;
  fastLimits(s);
  for (let step = 0; !s.isComplete; step++) {
    assert.ok(step < 8, 'solve did not finish');
    const list = await searchStep(s, h, null, ph, opts);
    assert.ok(list.length, `no results at step ${step + 1}`);
    s.commit(pick(list, step));
  }
  return s;
}

async function checkRoundTrip(s) {
  const [{ scramble, text }] = (await SolveShare.unpack(await SolveShare.pack([{ scramble: s.scramble, text: solutionLines(s).join('\n') }]))).solves;
  assert.strictEqual(scramble, s.scramble);
  const lines = text.split('\n'), moves = lines.map(l => l.split('//')[0].trim()).filter(Boolean).join(' '), flags = solvedFlags(applyAlgorithm(SOLVED_FACELETS, `${scramble} ${moves}`));
  assert.ok(flags.cross && flags.BL && flags.BR && flags.FL && flags.FR, `not solved by ${text}`);
  return { lines };
}

(async () => {
  const h = await createEnginePool('cross', 3);
  const ph = await createEnginePool('pseudo', 2);
  const pro = ['xcross', 'xxcross', 'pro_moves', 'cross_opt'];

  await test('best result at every step, four cross colours: the shared solve solves cross + F2L', async () => {
    const s = await solve("R2 D' F2 D L2 B2 U R2 D2 R2 B2 L2 U' R2 B' D' R U B' U R D'", pro,
      ['white', 'yellow', 'green', 'blue'], {}, list => list[0], h, null);
    const { lines } = await checkRoundTrip(s);
    console.log('   ', lines.join(' | '));
  });

  await test('a rotated inspection, a wide first step and a multislot: the shared solve solves cross + F2L', async () => {
    const pickWide = (list, step) => (step === 0
      ? list.find(r => r.rotation && /[rl]/.test(r.coreAlg) && r.type === 'XCross') || list[0]
      : list.find(r => r.type === 'Multislot') || list[0]);
    const s = await solve("U R L' F' R2 B U2 R F L2 D' B2 R2 F2 R2 U F2 R2 L2 F2 U", pro,
      ['white', 'yellow', 'red', 'orange'], { multislot: true }, pickWide, h, null);
    const { lines } = await checkRoundTrip(s);
    assert.ok(/inspection/.test(lines[0]), 'expected an inspection rotation');
    assert.ok(lines.some(l => /pairs$/.test(l)), 'expected a multislot line');
    console.log('   ', lines.join(' | '));
  });

  await test('a pseudo step and its repair: the shared solve solves cross + F2L', async () => {
    const pickPseudo = (list, step) => (step === 0 ? list.find(r => /pseudo/i.test(r.type)) || list[0] : list[0]);
    const s = await solve("L2 D' R F R B2 D L R2 F L2 F R2 L2 B L2 U2 R2 B L2 R", ['xcross', 'full_pseudo', 'pro_moves', 'cross_opt'],
      ['white'], {}, pickPseudo, h, ph);
    const { lines } = await checkRoundTrip(s);
    assert.ok(lines.some(l => /pseudo/.test(l)), 'expected a pseudo step');
    console.log('   ', lines.join(' | '));
  });

  h.terminate();
  ph.terminate();
  if (failures) { console.error(`\n${failures} test(s) failed.`); process.exit(1); }
  console.log('\nAll solution-lines e2e tests passed.');
})().catch((err) => { console.error(err); process.exit(1); });
