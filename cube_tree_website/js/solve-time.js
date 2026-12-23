/**
 * How long a whole solution should take: turning, recognition and the pauses between the steps, from the time model that is
 * fitted on real solves. Seconds of the fastest solver; Pace makes them the solver's own.
 */
'use strict';

const SolveTime = (() => {
  // the alg set a step's label names ('oll 35', 'pll t'): the longest name that fits; null: a step found while solving
  function setOf(label, sets) {
    let best = null;
    for (const s of sets) { const n = s.name.toLowerCase(); if ((label === n || label.startsWith(`${n} `)) && (!best || n.length > best.name.length)) best = s; }
    return best;
  }
  // the last six edges are known like algs, and turned like any step
  const EDGES = /^(lse|eolrb?|eofbb|eo|ulur|ep)( |$)/;
  /**
   * steps: [{ moves, label }] in order, the inspection left out; sets: the alg sets ({ name, n }); hand: '2h' or 'oh'.
   * { seconds, turning } or null when a step cannot be timed
   */
  function of(steps, sets, hand = '2h') {
    const M = TimeModel.model(hand), list = [];
    for (const [i, { moves, label }] of steps.entries()) {
      if (!moves.trim()) continue;
      const set = setOf(label, sets), last = list[list.length - 1];
      // (the last turn of the top belongs to the alg before it)
      if (label === 'auf' && last) last.moves += ` ${moves}`; else list.push({ moves, set, known: !!set || (i > 0 && EDGES.test(label)) });
    }
    let seconds = 0, turning = 0;
    for (const [i, { moves, set, known }] of list.entries()) {
      const t = TimeModel.seconds(moves, hand, !!set);
      if (t === null) return null;
      turning += t;
      seconds += t + (i === 0 ? M.PAUSE.first : known ? M.PAUSE.alg + (set ? M.recognition(set.n) : 0) : M.PAUSE.int);
    }
    return list.length ? { seconds, turning } : null;
  }
  return { of, setOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveTime };
