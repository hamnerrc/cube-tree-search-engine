/**
 * Does a step feel familiar: only runs of three moves that fast solvers turn in their own crosses and pairs (data/train/familiar.json). Used when it is switched on in Options.
 */
'use strict';

const Familiar = (() => {
  let seen = null, loading = null;
  // the turns in front are how the cube is held; a run and its mirror image are the same thing done with the other hand
  const body = (l) => { let i = 0; while (i < l.length && /^[xyz]/.test(l[i])) i++; return l.slice(i); };
  const either = (g) => { const m = AlgTools.clean(AlgTools.mirrorAlg(g)).join(' '); return m < g ? m : g; };
  const runs = (toks) => { const l = body(toks).map(t => t.replace("2'", '2')); return l.slice(2).map((_, i) => either(l.slice(i, i + 3).join(' '))); };
  /** the table; done() once it is there */
  function load(done = () => null) {
    if (seen) return true;
    loading = loading || fetch('data/train/familiar.json?v=29971877').then(r => r.json()).then((d) => { seen = Object.fromEntries(Object.entries(d).map(([h, s]) => [h, new Set(s.split('|'))])); }, () => { loading = null; });
    loading.then(() => seen && done());
    return false;
  }
  const set = (d) => { seen = Object.fromEntries(Object.entries(d).map(([h, s]) => [h, new Set(s.split('|'))])); };
  /** toks: the moves of a step. False while the table is not there */
  const is = (toks, hand) => !!seen && !!toks.length && runs(toks).every(k => seen[hand === 'oh' ? 'oh' : '2h'].has(k));
  /** the rows shown, with the best familiar one of all rows among them (in the last place when it would not be shown): { rows, which } */
  function among(shown, all, hand) {
    const which = all.find(m => is(m.toks, hand)) || null;
    return !which || shown.includes(which) || !shown.length ? { rows: shown, which } : { rows: [...shown.slice(0, Math.max(1, shown.length - 1)), which], which };
  }
  return { runs, load, set, is, among };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Familiar };
