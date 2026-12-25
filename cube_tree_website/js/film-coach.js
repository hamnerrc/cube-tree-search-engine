/**
 * What a film shows that a written solve doesn't: every turn has its moment. Where the time went beyond what the solver's own pace explains, over all solves of the film.
 */
'use strict';

const FilmCoach = (() => {
  const sum = l => l.reduce((a, b) => a + b, 0), mean = l => (l.length ? sum(l) / l.length : 0), middle = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
  // a stop in the middle of a step: longer than this, and than three usual turns
  const STOP = 0.15, LEAST = 0.03;
  /** the part of a solve a step belongs to: cross, pair1.. pair4 (by the pair it begins with), oll, pll, last */
  function kindOf(name) {
    const n = name.toLowerCase(), p = n.match(/^(\d)(st|nd|rd|th)\b.*pair/);
    return p ? `pair${p[1]}` : /cross/.test(n) ? 'cross' : /^oll/.test(n) ? 'oll' : /^pll/.test(n) ? 'pll' : 'last';
  }
  /**
   * solves: [{ steps: [{ name, toks, at: [ms of each turn] }], begun }]; expect(steps): SolveTime.of for them ({ waits, turns }: seconds of the fastest solver).
   * { pace: this solver's time for one second of the fastest, all steps after the cross, solves: [{ seconds, looked, turned, moves, tps, steps: [{ name, kind, look, turn, moves, still: standing still before it, stops: [{ at, seconds, after }] }] }],
   *   parts: [{ kind, n, look, turn }] the averages, found: [{ what: 'look' (still before the step) | 'stop' (inside it) | 'turn' (slower than the other steps), kind, seconds (a solve), n, moments: [{ solve, step, at, seconds }] }] the largest first }
   */
  function of(solves, expect) {
    const out = [], ratio = [0, 0];
    for (const x of solves) {
      const E = expect(x.steps), gaps = [], all = x.steps.flatMap(s => s.at); for (let i = 1; i < all.length; i++) gaps.push((all[i] - all[i - 1]) / 1000);
      const usual = middle(gaps); let last = x.begun === undefined ? all[0] : x.begun; const first = last;
      const steps = x.steps.map((s, i) => {
        const a = s.at[0], b = s.at[s.at.length - 1], look = Math.max(0, a - last) / 1000, turn = Math.max(0, b - Math.max(a, last)) / 1000, stops = [];
        for (let k = 1; k < s.at.length; k++) { const g = (s.at[k] - s.at[k - 1]) / 1000; if (g > Math.max(STOP, 3 * usual)) stops.push({ at: s.at[k - 1], seconds: g - usual, after: k }); }
        last = b;
        const wait = E ? Math.max(0, E.waits[i]) : 0, want = E ? Math.max(0.02 * s.at.length, E.turns[i] + Math.min(0, E.waits[i])) : 0;
        if (E && i) { ratio[0] += look + turn; ratio[1] += wait + want; }
        return { name: s.name, kind: kindOf(s.name), look, turn, moves: s.toks.filter(t => !/^[xyz]/.test(t)).length, stops, still: i ? Math.max(0, look - usual) : 0, want: want + (i ? wait : 0) };
      });
      const seconds = (last - first) / 1000, looked = sum(steps.map(s => s.look)), moves = sum(steps.map(s => s.moves));
      out.push({ seconds, looked, turned: seconds - looked, moves, tps: seconds ? moves / seconds : 0, steps });
    }
    const pace = ratio[1] ? ratio[0] / ratio[1] : 0;
    const kinds = [...new Set(out.flatMap(x => x.steps.map(s => s.kind)))], parts = [], found = [], N = out.length;
    for (const kind of kinds) {
      const l = out.flatMap((x, solve) => x.steps.map((s, step) => ({ ...s, solve, step })).filter(s => s.kind === kind));
      parts.push({ kind, n: l.length, look: mean(l.map(s => s.look)), turn: mean(l.map(s => s.turn)), moves: mean(l.map(s => s.moves)) });
      const add = (what, list) => { const n = list.filter(s => s.more > 0); if (n.length) found.push({ what, kind, seconds: sum(list.map(s => s.more)) / N, n: n.length, moments: n.sort((a, b) => b.more - a.more).slice(0, 3).map(s => ({ solve: s.solve, step: s.step, at: solves[s.solve].steps[s.step].at[0], seconds: s.more })) }); };
      if (kind === 'cross') continue;
      add('look', l.map(s => ({ ...s, more: s.still })));
      // turned slower than the rest of the same solver's steps, stops and looks apart; said only where it stands out from what differs between solves anyway
      const slow = l.map(s => ({ ...s, more: s.look + s.turn - s.still - sum(s.stops.map(y => y.seconds)) - pace * s.want })), m = mean(slow.map(s => s.more));
      if (slow.length > 2 && m > LEAST && m > 2 * Math.sqrt(sum(slow.map(s => (s.more - m) ** 2)) / (slow.length - 1) / slow.length)) add('turn', slow);
    }
    const stops = out.flatMap((x, solve) => x.steps.flatMap((s, step) => s.stops.map(y => ({ solve, step, kind: s.kind, ...y }))));
    for (const kind of kinds) { const l = stops.filter(s => s.kind === kind); if (l.length) found.push({ what: 'stop', kind, seconds: sum(l.map(s => s.seconds)) / N, n: l.length, moments: l.sort((a, b) => b.seconds - a.seconds).slice(0, 3).map(({ solve, step, at, seconds, after }) => ({ solve, step, at, seconds, after })) }); }
    return { pace, solves: out, parts, found: found.sort((a, b) => b.seconds - a.seconds) };
  }
  return { of, kindOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmCoach };
