/**
 * Which solve of a film is which of a timer's list: first by the cube it began with; the others by the clock and the time, for a cube may have been scrambled wrong.
 */
'use strict';

const FilmTimer = (() => {
  const CLOCK = 5000, TIME = 1.5, median = l => [...l].sort((a, b) => a - b)[l.length >> 1];
  // the timer writes down when a solve began or when it ended; its own time is what it stopped at
  const ANCHORS = [(x) => x.end, (x) => x.begin];
  /**
   * solves: [{ state, begin, end }] (ms of the film); timed: [{ state, time (s, without the penalty), date (ms) }].
   * -> { of: for each of timed the number of its solve or -1, same: whether it began with that cube, at: for each the ms of the film where it should have ended, null if nothing says so }
   */
  function match(solves, timed) { const m = byClock(solves, timed); inOrder(solves, timed, m.of); return m; }
  // A copied list has no clock, but an order: between two solves that are known (or before the first, after the last) as many solves as times belong together
  function inOrder(solves, timed, of) {
    const row = solves.map((x, i) => i).sort((a, b) => solves[a].begin - solves[b].begin), place = of.map(i => row.indexOf(i)), known = of.map((i, j) => j).filter(j => of[j] >= 0); if (!known.length) return;
    for (const [a, b] of [-1, ...known].map((j, k) => [j, k < known.length ? known[k] : timed.length])) {
      const from = a < 0 ? -1 : place[a], to = b < timed.length ? place[b] : solves.length, n = b - a - 1; if (!n || to - from - 1 !== n) continue;
      const pairs = Array.from({ length: n }, (_, k) => [a + 1 + k, row[from + 1 + k]]); if (pairs.every(([j, i]) => !timed[j].date && !of.includes(i) && close(solves[i], timed[j]))) for (const [j, i] of pairs) of[j] = i;
    }
  }
  const close = (x, y) => y.time && Math.abs((x.end - x.begin) / 1000 - y.time) < TIME;
  function byClock(solves, timed) {
    const of = timed.map(y => solves.findIndex(x => x.state === y.state)), same = of.map(i => i >= 0);
    // (in a long list two times fit somewhere by chance)
    const least = timed.length > 20 ? Math.max(3, Math.ceil(0.6 * solves.length)) : 2; let best = null;
    for (const anchor of ANCHORS) {
      const sure = timed.map((y, j) => (same[j] && y.date ? y.date - anchor(solves[of[j]]) : null)).filter(v => v !== null);
      if (sure.length) { const zero = median(sure), off = sure.reduce((n, v) => n + Math.abs(v - zero), 0) / sure.length; if (!best || off < best.off) best = { zero, off, anchor }; continue; }
      // no cube of the list: the shift of the clock at which most times fit, two at least
      const shifts = []; for (const y of timed) if (y.date) for (const x of solves) if (close(x, y)) shifts.push([y.date - anchor(x), Math.abs((x.end - x.begin) / 1000 - y.time)]);
      shifts.sort((a, b) => a[0] - b[0]);
      for (let k = 0, a = 0, b = 0, sum = 0; k < shifts.length; k++) {
        const zero = shifts[k][0]; while (b < shifts.length && shifts[b][0] < zero + CLOCK / 2) sum += shifts[b++][1]; while (shifts[a][0] <= zero - CLOCK / 2) sum -= shifts[a++][1];
        const n = b - a, off = 100 - n + sum / n / TIME; if (n >= least && (!best || off < best.off)) best = { zero, off, anchor };
      }
    }
    if (!best) {
      // one solve and one time
      if (solves.length === 1 && timed.length === 1 && of[0] < 0 && close(solves[0], timed[0])) of[0] = 0;
      return { of, same, at: timed.map(() => null) };
    }
    const at = timed.map(y => (y.date ? y.date - best.zero + (best.anchor === ANCHORS[1] ? 1000 * (y.time || 0) : 0) : null)), free = [];
    timed.forEach((y, j) => { if (of[j] < 0 && at[j] !== null) solves.forEach((x, i) => { if (!of.includes(i) && close(x, y) && Math.abs(x.end - at[j]) < CLOCK) free.push([Math.abs(x.end - at[j]), j, i]); }); });
    for (const [, j, i] of free.sort((a, b) => a[0] - b[0])) if (of[j] < 0 && !of.includes(i)) of[j] = i;
    return { of, same, at };
  }
  return { match };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmTimer };
