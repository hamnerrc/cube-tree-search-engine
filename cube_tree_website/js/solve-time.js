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
  // Roux's last six edges, all that comes after CMLL: known like algs, turned like any step. EO and UL + UR are one look.
  const SAME_LOOK = /^(ulur|ul \+ ur)$/;
  /**
   * steps: [{ moves, label }] in order, the inspection left out; sets: the alg sets ({ name, n }); hand: '2h' or 'oh'.
   * { seconds, turning, turns: what each of the steps takes to turn, as part of the seconds, waits: what comes before it (below 0: seen while the one before was turned) } or null when a step cannot be timed
   */
  function of(steps, sets, hand = '2h') {
    const M = TimeModel.model(hand), list = [];
    for (const [i, { moves, label }] of steps.entries()) {
      if (!moves.trim()) continue;
      const set = setOf(label, sets), last = list[list.length - 1];
      // (the last turn of the top belongs to the alg before it)
      if (label === 'auf' && last) { last.auf = i; last.alone = last.moves; last.moves += ` ${moves}`; } else list.push({ i, moves, set, known: !!set || list.some(x => x.set && x.set.name === 'CMLL'), look: !SAME_LOOK.test(label) });
    }
    const W = TimeModel.whole(hand); let seconds = 0, turning = 0, before = ''; const turns = steps.map(() => 0), waits = steps.map(() => 0);
    for (const [i, { moves, set, known, look, i: at, auf, alone }] of list.entries()) {
      const t = TimeModel.seconds(moves, hand, !!set);
      if (t === null) return null;
      turning += t;
      const kind = i === 0 ? 'first' : set ? 'alg' : known ? 'edges' : 'found', k = W ? W.factor[kind] : 1, bare = auf === undefined ? t : Math.min(t, TimeModel.seconds(alone, hand, !!set));
      turns[at] = bare * k; if (auf !== undefined) turns[auf] = (t - bare) * k;
      if (!W) waits[at] = i === 0 ? M.PAUSE.first : known ? M.PAUSE.alg + (set ? M.recognition(set.n) : 0) : M.PAUSE.int;
      else {
        const own = set && W.sets[set.name];
        // (a PLL is partly seen during the OLL)
        waits[at] = (kind === 'edges' && !look ? 0 : kind !== 'alg' ? W[kind] : set.name === 'PLL' && (before === 'OLL' || before === 'OCLL') ? W.afterOll : own !== undefined ? own : W.line[0] + W.line[1] * Math.log2(set.n + 1));
      }
      seconds += t * k + waits[at];
      before = set ? set.name : '';
    }
    return list.length ? { seconds, turning, turns, waits } : null;
  }
  return { of, setOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveTime };
