/**
 * What a written solve shows by itself: the few things that cost the most, in plain words, the most first. It has no moments (film-coach.js reads those), so a pause is only
 * told from the time that was entered: what is left of it when the moves have had theirs.
 */
'use strict';

const SolveCoach = (() => {
  const turning = t => !/^[xyz]/.test(t), count = l => l.filter(turning).length, ALG = /^(oll|pll|last|cmll)$/, sum = l => l.reduce((a, b) => a + b, 0);
  /**
   * How much slower than the fastest solver the times of this solve are shown. pace: the solver's own, 0 when their average is not known; model: seconds of the whole solve for the
   * fastest solver; result: the time entered, or 0. A solve faster than usual was turned faster; one slower than usual was turned as always and stood still for the rest.
   */
  const factor = (pace, model, result) => (!(result > 0) || !(model > 0) ? pace || 1 : pace ? Math.min(pace, result / model) : result / model);
  // turns that take back the one just before, or go too far around: how many moves too many. (D D is a D2 made with two flicks: nothing wrong with it)
  function again(toks) {
    const q = t => (/2/.test(t) ? 2 : 1) * (/'/.test(t) ? -1 : 1), found = []; let i = 0;
    while (i < toks.length) {
      const side = toks[i].replace(/[2']/g, ''); let k = i + 1, all = q(toks[i]), way = Math.abs(all); while (k < toks.length && toks[k].replace(/[2']/g, '') === side) { all += q(toks[k]); way += Math.abs(q(toks[k++])); }
      if (k - i > 1 && (way > 2 || way > Math.abs(all))) found.push({ moves: toks.slice(i, k), over: k - i - (all % 4 ? 1 : 0) }); i = k;
    }
    return found;
  }
  // rotations in the cross and the pairs, without how the cube was picked up
  const rotations = steps => sum(steps.filter(s => !ALG.test(s.kind)).map((s, i) => { const from = i ? 0 : Math.max(0, s.toks.findIndex(turning)); return s.toks.slice(from).filter(t => !turning(t)).length; }));
  // (faster than CALM a turn taken back is a new grip or a flick too many, and slowing down is no advice)
  const many = t => (t < 12.5 ? 5 : 8), WRONG = 25, CALM = 7;
  /** what is better about it: { turns: fewer, rotations: fewer } */
  function less(entry, first) { const from = l => (first ? l.slice(Math.max(0, l.findIndex(turning))) : l), a = from(entry.toks), b = from(entry.best.toks); return { turns: count(a) - count(b), rotations: a.length - count(a) - (b.length - count(b)) }; }
  /** how many turns at the beginning of a step take back the last ones of the step before: neither has to be made */
  function cancels(before, toks) { const inv = t => (/2/.test(t) ? t.replace(/'/g, '') : /'/.test(t) ? t.replace("'", '') : `${t}'`), plain = t => (/2/.test(t) ? t.replace(/'/g, '') : t); let n = 0; while (n < before.length && n < toks.length && turning(toks[n]) && plain(before[before.length - 1 - n]) === inv(toks[n])) n++; return n; }
  /**
   * steps: [{ toks, label, kind }] (kind as FilmCoach.kindOf names it); entries: SolveReview's, one a step as far as it is done; seconds(entry): what of `lost` this solver loses;
   * t: the time of the solve or the solver's average; estimate: what these moves usually take them, result: what they took, 0: not known.
   * [{ how: 'wrong' | 'way' | 'rest' | 'rotations' | 'again', step, loss, ... }] three at most, the most first
   */
  function points({ steps, entries, seconds, t, estimate = 0, result = 0 }) {
    const least = Math.max(0.3, 0.03 * t), also = Math.max(0.2, 0.02 * t), list = [];
    entries.forEach((e, step) => {
      if (!e || !e.best) return; const s = steps[step], w = less(e, !step), loss = seconds(e), wrong = ALG.test(s.kind) && count(e.toks) >= WRONG && count(e.toks) >= 2 * count(e.best.toks);
      list.push({ how: wrong ? 'wrong' : 'way', cancels: step ? cancels(steps[step - 1].toks, e.best.toks) : 0, step, kind: s.kind, loss, turns: w.turns, rotations: w.rotations, n: count(e.toks), of: count(e.best.toks) });
    });
    // (the dearest of its kind speaks for the others: they stand in the list below)
    const way = list.filter(p => p.how === 'way').sort((a, b) => b.loss - a.loss).slice(0, 1), out = [...list.filter(p => p.how === 'wrong'), ...way];
    if (result && estimate && result - estimate >= Math.max(0.5, 0.05 * result)) out.push({ how: 'rest', loss: result - estimate, estimate, result });
    const told = out.filter(p => p.loss >= also).sort((a, b) => b.loss - a.loss); if (told.length && told[0].loss < least) told.length = 0;
    const turned = rotations(steps); if (turned >= many(t)) told.push({ how: 'rotations', n: turned, loss: 0 });
    const twice = t < CALM ? [] : steps.flatMap((s, step) => again(s.toks).map(x => ({ ...x, step }))); if (twice.length) told.push({ how: 'again', loss: 0, n: sum(twice.map(x => x.over)), step: twice[0].step, moves: twice.slice(0, 3).map(x => x.moves.join(' ')) });
    return told.slice(0, 3);
  }
  // where the general advice for it stands in the Trainer
  const tipOf = p => ({ wrong: 'algs', rest: 'lookahead', rotations: 'slots', again: 'lookahead' }[p.how] || (p.kind === 'cross' ? 'crosses' : ALG.test(p.kind) ? 'algs' : p.rotations > 0 ? 'slots' : 'choice'));
  return { factor, again, rotations, less, cancels, points, tipOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveCoach };
