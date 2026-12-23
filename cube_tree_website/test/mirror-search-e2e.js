// js/mirror-search.js with the real engines: what a left-hander's search says is true on the real cube, step by step,
// and a typed step is scored as the search scores it. About a minute; not part of the fast suite.
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), js = f => path.join(root, 'js', f), { fastLimits } = require('./fast-limits.js');
for (const f of ['script.js', 'facelet-cube.js', 'facelet-flags.js', 'cross-optimization.js', 'alg-tools.js', 'solver-bridge.js', 'mirror-search.js']) Object.assign(global, require(js(f)));
const E = require(js('solve-editor.js')), { createEnginePool } = require(path.join(root, 'tools', 'node-engine-pool.js'));
const COLOUR = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' };
(async () => {
  const graph = JSON.parse(fs.readFileSync(path.join(root, 'data', 'f2l_nodes_and_edges.json'), 'utf8')), h = await createEnginePool('cross', 3);
  const adv = ['xcross', 'pro_moves', 'multislotting'], treeFor = colors => pruneGraph(graph, { advanced: adv, colors });
  for (const [scramble, colors] of [["R2 U2 L D' R' F' B' R F' R F2 D2 R2 F D2 B2 D2 L F2 D2", ['white', 'red']], ["F2 U R2 D' L2 U2 R2 B2 D B2 L' U B R' D2 F L2 U' B D'", ['orange']]]) {
    const s = new SolveSession(scramble, treeFor(colors), colors, adv); s.mirrored = true; s.maxSolutions = 100; fastLimits(s);
    for (let step = 0; step < 3; step++) {
      const updates = [], list = await MirrorSearch.search(s, h, null, null, { treeFor, onUpdate: l => updates.push(l.length) });
      assert.ok(list.length > 5, `step ${step}: ${list.length}`);
      let n = 0, off = 0;
      for (const r of list.slice(0, 60)) {
        const rotation = s.isAtRoot ? r.rotation : s.rotation, held = replayFacelets(s.scramble, rotation, s.scoredPath, r.coreAlg), pairs = E.solvedPairsOf(held), node = s.nodeMap.get(r.targetNodeId);
        assert.ok(pairs, `no cross after ${r.rotation} ${r.coreAlg}`); assert.deepStrictEqual(pairs.slice().sort(), node.state.corners.slice().sort(), r.coreAlg);
        assert.strictEqual(COLOUR[held[31]], r.color); assert.ok(colors.includes(r.color));
        const typed = E.userStepRow(s, [...(s.isAtRoot ? r.rotation.split(' ') : []), ...r.coreAlg.split(' ')].filter(Boolean));
        assert.ok(typed && typed.targetNodeId === r.targetNodeId && typed.coreAlg === r.coreAlg); n++; if (Math.abs(typed.tpp - r.tpp) > 1e-6) off++;
      }
      console.log(`PASS: ${colors.join('+')} step ${step + 1}: ${n} of ${list.length} replayed, ${off} typed ones scored otherwise, ${updates.length} updates; best ${list[0].rotation} | ${list[0].coreAlg}`);
      if (step) assert.strictEqual(off, 0);          // (a typed first step's score differs a little on the plain page too)
      s.commit(list[0]);
      if (s.isComplete) break;
    }
  }
  // a cube and its mirror image: the same steps, mirrored, at the same cost
  const scr = "L D2 B2 U' F2 R2 U B2 L2 D2 F R' B2 U L B' D' F2 R U2", a = new SolveSession(scr, treeFor(['red']), ['red'], adv), b = new SolveSession(AlgTools.mirrorAlg(scr), treeFor(['orange']), ['orange'], adv); b.mirrored = true; [a, b].forEach((x) => { x.maxSolutions = 100; fastLimits(x); });
  const la = await searchWithLookahead(a, h, null, null, {}), lb = await MirrorSearch.search(b, h, null, null, { treeFor });
  assert.deepStrictEqual(lb.map(r => [AlgTools.mirrorAlg(r.coreAlg), r.tpp]), la.map(r => [r.coreAlg, r.tpp])); console.log(`PASS: a cube and its mirror image: ${la.length} steps the same`);
  await h.terminate(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
