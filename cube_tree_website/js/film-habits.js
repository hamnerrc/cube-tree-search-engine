/**
 * What comes back over many filmed solves of one solver and costs time every time: a kind of turn that is always slow, rotations between the pairs, fast pairs that end in a stop.
 * Everything is held against the same solver's other turns and pairs, not against somebody faster.
 */
'use strict';

const FilmHabits = (() => {
  const LEAST = 5, sum = l => l.reduce((a, b) => a + b, 0), mean = l => (l.length ? sum(l) / l.length : 0), turning = t => !/^[xyz]/.test(t);
  const sure = (l) => { const m = mean(l), sd = Math.sqrt(mean(l.map(x => (x - m) ** 2))); return l.length > 2 && sd ? m / (sd / Math.sqrt(l.length)) : 0; };
  // every turn that follows another within a step without a stop: how long it took, and how long the model gives it (ms), a rotation before it included
  function turns(solves, read, model) {
    const out = [];
    solves.forEach((x, solve) => x.steps.forEach((s, step) => {
      const T = model(s.toks); if (!T) return;
      const stops = new Set(read.solves[solve].steps[step].stops.map(y => y.after)); let j = -1, more = 0, turned = false;
      s.toks.forEach((t, k) => {
        if (!turning(t)) { more += T[k]; turned = true; return; }
        const n = /^[MES]/.test(t) ? 2 : 1, was = j; j += n;
        if (was >= 0 && j < s.at.length && !stops.has(j) && !stops.has(j - n + 1)) out.push({ t, ms: s.at[j] - s.at[was], should: T[k] + more, turned, solve, step, at: s.at[was], after: was + 1 });
        more = 0; turned = false;
      });
    }));
    return out;
  }
  const NAMES = t => [t[0], t.replace(/2'$/, '2')];
  // (EVERYBODY: by so many seconds a kind of turn differs from a solver's own pace on anybody's film, R most of all; only what goes beyond it is this solver's)
  const EVERYBODY = 0.015;
  // the kind of turn that loses the most: { how: 'turn', move, loss: seconds a solve, each, usual: seconds of one, count: a solve }
  function slowTurn(all, N) {
    const plain = all.filter(x => !x.turned), pace = sum(plain.map(x => x.ms)) / sum(plain.map(x => x.should)), by = new Map(); let best = null;
    for (const x of plain) for (const k of new Set(NAMES(x.t))) (by.get(k) || by.set(k, []).get(k)).push(x);
    for (const [move, l] of by) {
      const over = l.map(x => (x.ms - pace * x.should) / 1000 - EVERYBODY), loss = sum(over) / N, per = Array(N).fill(0); l.forEach((x, i) => { per[x.solve] += over[i]; });
      if (l.length >= Math.max(10, N) && sure(over) >= 4 && (!best || loss > best.loss)) best = { how: 'turn', move, loss, per, each: mean(l.map(x => x.ms)) / 1000, usual: pace * mean(l.map(x => x.should)) / 1000, count: l.length / N, n: new Set(l.map(x => x.solve)).size, moments: [...l].sort((a, b) => (b.ms - pace * b.should) - (a.ms - pace * a.should)).slice(0, 3) };
    }
    return best;
  }
  // rotations before and in the 2nd to 4th pair: { how: 'held', count: a solve, each: seconds longer than without one }
  function held(solves, read) {
    const at = [], none = [], hits = [];
    solves.forEach((x, solve) => x.steps.forEach((s, step) => {
      const y = read.solves[solve].steps[step]; if (!/^pair[234]$/.test(y.kind)) return;
      const first = s.toks.findIndex(turning), n = s.held.length + first;
      (n ? at : none).push(y.still); if (n) hits.push({ solve, step, at: s.at[0], after: 0, still: y.still });
    }));
    const each = mean(at) - mean(none), N = solves.length, per = Array(N).fill(0); for (const x of hits) per[x.solve] += each;
    return at.length >= Math.max(5, N) && none.length >= 5 && each > 0 ? { how: 'held', count: at.length / N, each, loss: each * at.length / N, per, n: new Set(hits.map(x => x.solve)).size, moments: hits.sort((a, b) => b.still - a.still).slice(0, 3) } : null;
  }
  // pairs turned faster than the solver's usual are followed by stops that eat up what they won: { how: 'rush', won, stop: seconds, loss, per }
  function rush(solves, read) {
    const l = [];
    read.solves.forEach((x, solve) => x.steps.forEach((s, step) => { const next = x.steps[step + 1]; if (/^pair/.test(s.kind) && next && s.moves >= 4) l.push({ solve, step: step + 1, turn: (s.seconds - s.stood) / s.moves, still: next.still, at: solves[solve].steps[step + 1].at[0], after: 0 }); }));
    if (l.length < 20) return null;
    l.sort((a, b) => a.turn - b.turn); const k = l.length >> 1, fast = l.slice(0, k), slow = l.slice(-k), won = 8 * (mean(slow.map(x => x.turn)) - mean(fast.map(x => x.turn))), stop = mean(fast.map(x => x.still)) - mean(slow.map(x => x.still)), noise = Math.sqrt(mean(l.map(x => (x.still - mean(l.map(y => y.still))) ** 2)) * 2 / k);
    return stop > 2 * noise && stop > 0.7 * won ? { how: 'rush', won, stop, loss: stop * k / solves.length, per: solves.map((_, i) => stop * fast.filter(x => x.solve === i).length), n: new Set(fast.map(x => x.solve)).size, moments: [...fast].sort((a, b) => b.still - a.still).slice(0, 3) } : null;
  }
  /** solves: of Critique.read; read: what FilmCoach.read made of them; model(moves): the ms of each, or null. The habits, the dearest first */
  function of(solves, read, model) { return solves.length < LEAST ? [] : [slowTurn(turns(solves, read, model), solves.length), held(solves, read), rush(solves, read)].filter(Boolean).sort((a, b) => b.loss - a.loss); }
  return { of, turns };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmHabits };
