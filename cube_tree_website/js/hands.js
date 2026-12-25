/**
 * What the solver's own hands take for some kinds of moves, next to the time model's hands: from short triggers against the clock (drill-hands.js). The time
 * and the order of algs follow it, where the difference is clear. The mark of a proven alg stays about the model. No page here.
 */
'use strict';

const Hands = (() => {
  // seconds the model gives a turn inside a trigger; half: U2 and R2, others twice their quarter turn
  const COST = {
    '2h': { turn: 0.0495, half: 0.102, L: 0.062, F: 0.035, B: 0.098, D: 0.067, M: 0.101, wide: 0.056, rot: 0.169 },
    oh: { turn: 0.0865, half: 0.11, L: 0.18, F: 0.164, B: 0.287, D: 0.186, M: 0.192, wide: 0.141, rot: 0.132 },
  };
  // the share of the turning that each kind has in the best OLL and PLL algs: a solver's average has it in it already (test/hands.test.js counts it)
  const TYPICAL = { '2h': { L: 0.011, F: 0.081, B: 0.005, D: 0.029, M: 0.032, wide: 0.076, rot: 0.008 }, oh: { L: 0.008, F: 0.096, B: 0, D: 0.009, M: 0.055, wide: 0.089, rot: 0.048 } };
  // [what it measures, the trigger, times in a row]. The first two are the same moves: what is left over is the way from the key to the cube
  const LONG = 6, SHORT = 2, GOES = 3;
  const TRIGGERS = {
    '2h': [['turn', "R U R' U'", LONG], ['tap', "R U R' U'", SHORT], ['F', "R' F R F'", LONG], ['L', "L' U' L U", LONG], ['D', "R' D' R D", LONG], ['M', "M' U2 M U2", LONG], ['wide', "r U r' U'", LONG], ['B', "R B' R' B", LONG], ['rot', "R U R' U' y", LONG]],
    oh: [['turn', "R U R' U'", LONG], ['tap', "R U R' U'", SHORT], ['F', "R' F R F'", LONG], ['D', "R' D' R D", LONG], ['wide', "r U r' U'", LONG], ['B', "R B' R' B", LONG], ['rot', "R U R' U' y", LONG]],
  };
  const KINDS = ['L', 'F', 'B', 'D', 'M', 'wide', 'rot'], ACROSS = { L: 'R', R: 'L', l: 'r', r: 'l' };
  const kindOf = (t, m) => { const c = (m && ACROSS[t[0]]) || t[0]; return /[xyz]/.test(c) ? 'rot' : /[MES]/.test(c) ? 'M' : /[a-z]/.test(c) ? 'wide' : 'LFBD'.includes(c) ? c : 'turn'; };
  const costOf = (t, k, C) => (/2/.test(t) ? (k === 'turn' ? C.half : 2 * C[k]) : C[k]);
  // { kind: seconds } of some moves
  function parts(moves, hand) {
    const C = COST[hand.slice(0, 2)], out = {};
    for (const t of moves.split(' ').filter(Boolean)) { const k = kindOf(t, hand[2] === 'm'); out[k] = (out[k] || 0) + costOf(t, k, C); }
    return out;
  }
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0), middle = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };

  // ---- from the times: goes [{ x: what it measures, s: seconds, out }]
  const timesOf = (goes, x) => goes.filter(g => g.x === x && !g.out).map(g => g.s);
  /** the trigger that comes next: each once, then each again; null when there are enough */
  function next(goes, hand) {
    const l = TRIGGERS[hand.slice(0, 2)].map(t => [t, timesOf(goes, t[0]).length]).filter(x => x[1] < GOES);
    return l.length ? l.reduce((a, b) => (b[1] < a[1] ? b : a))[0] : null;
  }
  // before there is a time: how far apart two solvers are for one kind of move, about; a guess
  const APART = 0.3, LEAST = 0.6, MOST = 2.5;
  /** { pace: against the model's hands, tap, k: { kind: how much longer than these hands' other moves; only where it is clear }, seen: { kind: [k, its error] } } or null */
  function fit(goes, hand) {
    const h = hand.slice(0, 2), T = TRIGGERS[h], C = COST[h], all = T.map(t => timesOf(goes, t[0]));
    if (all.some(l => l.length < 2)) return null;
    const mid = Object.fromEntries(T.map((t, i) => [t[0], middle(all[i])])), round = sum(parts(T[0][1], h));
    // how far apart the goes at one trigger are, over all of them, so that one that went wrong doesn't count much; at least 2%
    const spread = Math.max(0.02, 1.5 * middle(all.flatMap((l, i) => l.map(x => Math.abs(x / mid[T[i][0]] - 1)).filter(x => x > 0).concat(0).slice(0, l.length - 1))));
    const base = (turn, short) => { const tap = Math.min(0.8 * short, Math.max(0, (LONG * short - SHORT * turn) / (LONG - SHORT))); return { tap, pace: (turn - tap) / (LONG * round) }; }, { tap, pace } = base(mid.turn, mid.tap), k = {}, seen = {};
    if (!(pace > 0)) return null;
    for (const [x, moves, n] of T.slice(2)) {
      const p = parts(moves, h), own = n * p[x], rest = n * sum(p) - own, of = (long, short, t) => { const b = base(long, short); return ((t - b.tap) / b.pace - rest) / own; }, at = [mid.turn, mid.tap, mid[x]], v = of(...at);
      // how far off each of the three middle times may be (of three goes: 0.67 of their spread), and what that does to the outcome
      const off = Math.hypot(...at.map((t, i) => of(...at.map((y, j) => (i === j ? y * (1 + 1.16 * spread / Math.sqrt(timesOf(goes, T[i < 2 ? i : T.findIndex(z => z[0] === x)][0]).length)) : y))) - v));
      seen[x] = [v, off];
      if (Math.abs(v - 1) > 2.2 * off) k[x] = Math.min(MOST, Math.max(LEAST, 1 + (v - 1) * APART ** 2 / (APART ** 2 + off ** 2)));
    }
    return { pace, tap, k, seen };
  }

  // ---- in use: prefs.measured { '2h': { k, at, off }, oh: … } of the profile, read again when Options says so
  let read = null;
  const prefs = () => { if (!read) { const p = typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null; read = ((p && p.prefs) || {}).measured || {}; } return read; };
  const of = hand => prefs()[hand.slice(0, 2)] || null;
  const used = (hand) => { const x = of(hand); return x && !x.off && Object.keys(x.k || {}).length ? x.k : null; };
  /** another one: algs have to be put in order again */
  const version = hand => (used(hand) ? of(hand).at : 0);
  /** what an alg takes with these hands, next to the model's time for it */
  function factor(moves, hand, k = used(hand)) {
    if (!k) return 1;
    const p = parts(moves, hand), all = sum(p), typical = TYPICAL[hand.slice(0, 2)];
    if (!all) return 1;
    return (1 + KINDS.reduce((s, x) => s + ((k[x] || 1) - 1) * (p[x] || 0) / all, 0)) / (1 + KINDS.reduce((s, x) => s + ((k[x] || 1) - 1) * (typical[x] || 0), 0));
  }
  /** an alg { alg, cs, cost } with the times of these hands; model: its cost without them */
  function own(a, hand, k = used(hand)) { if (!k) return a; const cs = a.cs * factor(a.alg, hand, k); return { ...a, cs, cost: a.cost + cs - a.cs, model: a.cost }; }
  /** a case's algs, the best first for these hands; those that need a slot open stay behind */
  function order(algs, hand) { const k = used(hand); return k ? algs.map(a => own(a, hand, k)).sort((a, b) => !!a.open - !!b.open || a.cost - b.cost) : algs; }
  const set = (hand, x) => { const h = hand.slice(0, 2); SiteOptions.setPref({ measured: { ...prefs(), [h]: x } }); };
  return { version, refresh: () => { read = null; }, TRIGGERS, GOES, KINDS, COST, TYPICAL, parts, next, fit, of, used, set, factor, own, order, middle, timesOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Hands };
