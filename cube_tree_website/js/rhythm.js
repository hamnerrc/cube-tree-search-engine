/**
 * How hands turn: the time of every move of an alg or a whole solve, and the stops between the steps, for a cube that plays
 * like them (CubePlayer.rhythm). From the time model; the sum is the time shown.
 */
'use strict';

const Rhythm = (() => {
  // pages that show no estimated times get the model when a cube is first played
  let loading = null;
  const model = () => (typeof TimeModel !== 'undefined' ? Promise.resolve() : loading || (loading = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'js/time-model.js?v=29970812';
    s.onload = ok;
    s.onerror = () => { loading = null; s.remove(); no(new Error('time model')); };
    document.head.appendChild(s);
  })));

  // a move takes what the alg takes longer with it than without: a regrip shows before the move that needs it. Never nothing, so that the eye can follow.
  const LEAST = 0.03;
  function moves(toks, hand, alg) {
    let before = 0;
    return toks.map((_, k) => {
      const all = TimeModel.seconds(toks.slice(0, k + 1).join(' '), hand, alg), t = all === null ? LEAST : Math.max(LEAST, all - before);
      before = all === null ? before + LEAST : Math.max(before, all);
      return t;
    });
  }
  const scaled = (list, seconds) => { const sum = list.reduce((a, b) => a + b, 0); return list.map(t => (sum ? 1000 * t * seconds / sum : 0)); };
  const split = text => text.split(' ').filter(Boolean);
  // ('2hm', 'ohm': the other hand. The model has the usual one, so it is given the mirrored moves.)
  const usual = (toks, hand) => (hand[2] === 'm' ? split(AlgTools.mirrorAlg(toks.join(' '))) : toks);
  /**
   * Turns that follow each other without a stop: [{ moves, seconds, found }], each the text of some moves and the time they are said to take (none: the
   * model's, times factor); found: not an alg known by heart. [{ wait, ms }] a move, or null without the model.
   */
  function turns(parts, hand, factor = 1) {
    if (typeof TimeModel === 'undefined') return null;
    return parts.flatMap(({ moves: m, seconds, found }) => {
      const toks = usual(split(m || ''), hand);
      if (!toks.length) return [];
      const list = moves(toks, hand.slice(0, 2), !found);
      return scaled(list, seconds || factor * list.reduce((a, b) => a + b, 0)).map(ms => ({ wait: 0, ms }));
    });
  }
  /**
   * A whole solve: steps [{ moves, label }] and sets as SolveTime.of has them; factor: how much slower than the fastest solver.
   * One entry for each move of all steps, or null when a step cannot be timed. What is seen while the step before is turned makes the step itself shorter.
   */
  const ROTATION = /^[xyz]/, TURNED = 150;
  function solve(steps, sets, hand, factor = 1) {
    // (how the cube is held before the first turn belongs to the inspection)
    const held = [], list = steps.map(s => ({ label: s.label, toks: usual(split(s.moves), hand) })), h = hand.slice(0, 2);
    for (const s of list) { while (s.toks.length && ROTATION.test(s.toks[0])) { s.toks.shift(); held.push({ wait: 0, ms: TURNED }); } if (s.toks.length) break; }
    const T = SolveTime.of(list.map(s => ({ label: s.label, moves: s.toks.join(' ') })), sets, h);
    if (!T) return null;
    return held.concat(list.flatMap(({ toks, label }, i) => {
      if (!toks.length) return [];
      const wait = Math.max(0, T.waits[i]), turn = Math.max(0.02 * toks.length, T.turns[i] + Math.min(0, T.waits[i]));
      return scaled(moves(toks, h, !!SolveTime.setOf(label, sets)), turn * factor).map((ms, k) => ({ wait: k ? 0 : 1000 * wait * factor, ms }));
    }));
  }
  const total = list => list.reduce((a, { wait, ms }) => a + wait + ms, 0) / 1000;
  return { model, turns, solve, total };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Rhythm };
