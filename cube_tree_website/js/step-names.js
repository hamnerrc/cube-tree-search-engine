/**
 * What the steps of a solve are called in a written solution. A solver can use their own names: # is the number of the pair,
 * #th the same as a word (1st, 2nd).
 */
'use strict';

const StepNames = (() => {
  const USUAL = { cross: 'cross', xcross: 'xcross', xxcross: 'xxcross', xxxcross: 'xxxcross', pair: '#th pair' };
  let own = {};
  const ordinal = n => ['1st', '2nd', '3rd', '4th'][n - 1] || `${n}th`;
  const template = k => own[k] || USUAL[k];
  // the first step, with n pairs in it
  const first = n => (n <= 3 ? template(['cross', 'xcross', 'xxcross', 'xxxcross'][n]) : `cross + ${n} pairs`);
  // pairs from..to, solved in one step
  function pair(from, to = from) {
    const t = template('pair'), num = f => (from === to ? f(from) : `${f(from)}/${f(to)}`);
    const s = t.replace(/#th/g, num(ordinal)).replace(/#/g, num(String));
    return from !== to && t === USUAL.pair ? `${s}s` : s;
  }
  function set(names) {
    own = {};
    for (const k of Object.keys(USUAL)) { const v = String((names && names[k]) || '').replace(/[\n/]/g, ' ').trim().slice(0, 30); if (v && v !== USUAL[k]) own[k] = v; }
    return { ...own };
  }
  return { USUAL, first, pair, set };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { StepNames };
