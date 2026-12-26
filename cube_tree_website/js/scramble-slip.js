/**
 * A cube that was scrambled wrong: which turn of the scramble went another way, or that the cube was held another way.
 */
'use strict';

const ScrambleSlip = (() => {
  const F = typeof applyAlgorithm === 'function' ? { applyAlgorithm, SOLVED_FACELETS } : require('./facelet-cube.js'), HOME = F.SOLVED_FACELETS, run = (f, moves) => { const m = moves.filter(Boolean); return m.length ? F.applyAlgorithm(f, m.join(' ')) : f; };
  const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => [a, b].filter(Boolean))), home = (f) => { for (const h of HOLDS) { const g = run(f, h); if ([4, 13, 22].every(i => g[i] === HOME[i])) return g; } return f; };
  const TURNS = [...'URFDLB'].flatMap(f => ['', '2', "'"].map(q => f + q));
  /** cube: the one a solve began with, centers as after a scramble. -> null: as the scramble says; { at: the number of the turn, from 1, meant, did ('': left out) }; { held: rotation }; {}: another cube altogether */
  function find(scramble, cube) {
    const m = scramble.split(/\s+/).filter(Boolean), before = [HOME]; for (const t of m) before.push(run(before[before.length - 1], [t]));
    if (before[m.length] === cube) return null;
    // the likely slips first: the same side another way, a turn left out, then any other side
    const tries = (t) => [...TURNS.filter(x => x[0] === t[0] && x !== t), '', ...TURNS.filter(x => x[0] !== t[0])];
    for (const [a, b] of [[0, 3], [3, 99]]) for (let i = 0; i < m.length; i++) for (const did of tries(m[i]).slice(a, b)) if (run(before[i], [did, ...m.slice(i + 1)]) === cube) return { at: i + 1, meant: m[i], did };
    for (const h of HOLDS.slice(1)) if (home(run(HOME, [...h, ...m])) === cube) return { held: h.join(' ') };
    return {};
  }
  return { find };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { ScrambleSlip };
