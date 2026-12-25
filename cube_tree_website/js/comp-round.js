/**
 * A round of five solves by the WCA regulations: the inspection, penalties, the average, the places. Times in hundredths of a second, null: DNF.
 */
'use strict';

const CompRound = (() => {
  const SOLVES = 5, last = t => (t === null || t === undefined ? Infinity : t);
  /** for the time the inspection took, in ms: 0, 2 (seconds more) or 'DNF' */
  const late = ms => (ms > 17000 ? 'DNF' : ms > 15000 ? 2 : 0);
  /** a turned time, cut to hundredths, with its penalty */
  const timed = (ms, penalty) => (penalty === 'DNF' ? null : Math.floor(ms / 10) + (penalty ? 200 : 0));
  /** the best and the worst left out, the mean of the other three; null: DNF, undefined: not five yet */
  function average(l) {
    if (l.length < SOLVES) return undefined;
    const s = l.map(last).sort((a, b) => a - b).slice(1, 4), n = s.reduce((a, b) => a + b, 0);
    return Number.isFinite(n) ? Math.round(n / 3) : null;
  }
  const best = l => { const b = Math.min(...l.map(last)); return Number.isFinite(b) ? b : null; };
  /** after four: the average the fifth can still bring, [at best, at worst] */
  const bounds = l => (l.length === SOLVES - 1 ? [average([...l, 0]), average([...l, null])] : null);
  /** by the average, then the best single: people: [{ average, best, ... }], sorted, each with its place (the same for the same result) */
  function places(people) {
    const by = (a, b) => (last(a.average) === last(b.average) ? 0 : last(a.average) - last(b.average)) || (last(a.best) === last(b.best) ? 0 : last(a.best) - last(b.best)), l = people.slice().sort(by);
    l.forEach((x, i) => { x.place = i && !by(l[i - 1], x) ? l[i - 1].place : i + 1; });
    return l;
  }
  function show(t) {
    if (t === null) return 'DNF';
    if (t === undefined) return '';
    const m = Math.floor(t / 6000), s = (t % 6000) / 100;
    return m ? `${m}:${s.toFixed(2).padStart(5, '0')}` : s.toFixed(2);
  }
  const isScramble = s => typeof s === 'string' && s.length < 200 && /^[URFDLB][2']?( [URFDLB][2']?){0,40}$/.test(s);
  /** what came with a link: { scrambles, times, hand }, or null */
  function received(x) {
    if (!x || !Array.isArray(x.s) || x.s.length !== SOLVES || !x.s.every(isScramble)) return null;
    const ok = t => t === null || (Number.isInteger(t) && t > 0 && t < 360000);
    return { scrambles: x.s, times: Array.isArray(x.t) && x.t.length === SOLVES && x.t.every(ok) ? x.t : null, hand: x.h === 'oh' ? 'oh' : '2h' };
  }
  return { SOLVES, late, timed, average, best, bounds, places, show, received };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { CompRound };
