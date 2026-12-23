/**
 * What the solver's hands do: moves they never turn, M moves they avoid. Kept in the profile.
 */
'use strict';

const Moves = (() => {
  // [id, the letters, what Options calls them]
  const TYPES = [['M', 'M', 'M'], ['S', 'S', 'S'], ['E', 'E', 'E'], ['B', 'B', 'B'], ['D', 'D', 'D'], ['fb', 'fb', 'f and b'], ['ud', 'ud', 'u and d']];
  // seconds an avoided M move counts for on top, for the fastest solver
  const AVOID_M = 0.1;
  const listeners = [];
  const prefs = () => { const p = typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null; return (p && p.prefs) || {}; };
  const never = () => (Array.isArray(prefs().never) ? prefs().never.filter(id => TYPES.some(t => t[0] === id)) : []);
  const avoidM = () => !!prefs().avoidM && !never().includes('M');
  const letters = () => never().map(id => TYPES.find(t => t[0] === id)[1]).join('');
  const count = (alg, set) => { let n = 0; for (const t of String(alg).split(' ')) if (t && set.includes(t[0])) n++; return n; };
  const any = () => never().length > 0 || avoidM();
  // a step or an alg without the moves the solver never does
  function allowed(alg, l = letters()) { return !l || !count(alg, l); }
  // the best first for these hands: what they never do last, avoided M moves counted dearer
  function order(algs, cost) {
    if (!any()) return algs;
    const l = letters(), m = avoidM() ? 100 * AVOID_M : 0;
    return algs.map((a, i) => ({ a, i, no: allowed(a.alg, l) ? 0 : 1, c: cost(a) + m * count(a.alg, 'M') })).sort((x, y) => x.no - y.no || x.c - y.c || x.i - y.i).map(x => x.a);
  }
  const key = () => `${letters()}${avoidM() ? '+m' : ''}`;
  function set(patch) {
    const p = cubeProfiles && cubeProfiles.active();
    if (p) cubeProfiles.update(p.id, { prefs: patch });
    listeners.forEach(f => f());
  }
  return { TYPES, never, avoidM, any, allowed, order, key, letters, count, set, onChange: f => listeners.push(f) };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Moves };
