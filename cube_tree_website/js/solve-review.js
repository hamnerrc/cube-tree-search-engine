/**
 * A written solve, step by step, next to the best the same search finds from the same cube: where the time went.
 */
'use strict';

const SolveReview = (() => {
  const CLEARLY = 0.05, alike = (a, b) => a.state === b.state && a.at.join() === b.at.join() && (!b.pseudo || !!a.pseudo);   // (a pseudo pair is no answer to a pair: the next step pays for it)
  /**
   * guide: the MethodGuide of the solve; start: the cube after the scramble; moves: the scramble; steps: [{ toks, label }]; cancel: what cancels between two steps is not counted;
   * seconds(moves, isAlg): of the fastest solver; wait(): until the guide may know more; alive(): is the answer still wanted.
   * onStep(i, entry) for each: { label, toks, own, best, lost }: best: the guide's first suggestion that gets as far (a cross for a cross, not an XCross),
   * null when that is not clearly faster; part: it leaves more to do than own did (an OLL for a whole last layer); own, best.seconds: turning, algs with recognition; lost: seconds. When none gets as far (a skip, two pairs at once),
   * what is left to do counts as it is on average; without an average nothing is said. null: no longer wanted.
   */
  async function run({ guide, start, moves, steps, cancel = false, seconds, wait, alive = () => true, onStep = () => {} }) {
    const out = [], same = toks => toks.join(' ').replace(/2'/g, '2');
    // (the cube before each step; the first step last: its search takes longer than all the others together)
    const at = []; { let f = start, sofar = moves; for (const { toks } of steps) { at.push([f, sofar]); f = applyAlgorithm(f, toks.join(' ')); sofar = `${sofar} ${toks.join(' ')}`; } }
    for (const i of steps.map((_, k) => (k + 1) % steps.length)) {
      const { toks, label } = steps[i], [f, sofar] = at[i];
      const stage = guide.stageOf(f), after = applyAlgorithm(f, toks.join(' ')), next = guide.stageOf(after), node = guide.between(stage, next)[0], entry = { label, toks, own: null, best: null, lost: 0 };
      if (node && stage.state !== 'auf') {
        const done = cancel ? steps.slice(0, i) : [];
        let s = guide.suggestions(f, sofar, stage, done);
        while (s.busy) { await wait(); if (!alive()) return null; s = guide.suggestions(f, sofar, stage, done); }
        const bare = seconds(toks.filter((_, k) => k >= turnsFirst(toks, i)).join(' '), !!node.set), t = bare === null ? null : guide.joined({ toks, setId: node.set, score: 0, seconds: bare }).seconds, rows = s.rows.filter(x => x.setId !== 'auf'), stageAfter = x => guide.stageOf(applyAlgorithm(f, x.toks.join(' ')));
        const best = rows.find(x => alike(next, stageAfter(x))) || (guide.averages(stage, next) && rows.find(x => { const there = stageAfter(x); return (!there.pseudo || next.pseudo) && guide.averages(stage, there); }));
        entry.own = t === null ? null : t + (node.set ? (guide.lists[node.set].cases[0] || { rec: 0 }).rec : 0);
        if (best && entry.own !== null && same(best.toks) !== same(toks)) {
          const there = stageAfter(best);
          entry.lost = entry.own - best.seconds + (alike(next, there) ? 0 : guide.left(next)[0] - guide.left(there)[0]);
          if (entry.lost >= CLEARLY) { entry.best = best; entry.part = !alike(next, there); } else entry.lost = 0;
        }
      }
      out[i] = entry; onStep(i, entry);
    }
    return out;
  }
  // how the cube is picked up for the first step costs nothing
  const turnsFirst = (toks, i) => { let n = 0; while (!i && n < toks.length && /^[xyz]/.test(toks[n])) n++; return n; };
  return { run };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveReview };
