/**
 * What a film shows that a written solve doesn't: every turn has its moment. Finds the steps that are out of line for a solver of this speed: the one that costs the most, and at most two more.
 */
'use strict';

const FilmCoach = (() => {
  const sum = l => l.reduce((a, b) => a + b, 0), mean = l => (l.length ? sum(l) / l.length : 0), middle = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
  // a stop in the middle of a step: longer than this, and than three usual turns
  // (a lockup: as film-solves.js writes it)
  const STOP = 0.15, LOCK = 0.55, ORDER = ['cross', 'fb', 'b222', 'b223', 'eo', 'sb', 'pair1', 'pair2', 'pair3', 'pair4', 'f2l', 'cmll', 'oll', 'pll', 'last', 'lse', 'solve'];
  const NAMED = { fb: 'fb', sb: 'sb', cmll: 'cmll', lse: 'lse', '2x2x2': 'b222', '2x2x3': 'b223', eo: 'eo', f2l: 'f2l', solve: 'solve' };
  /** the part of a solve a step belongs to: cross, pair1.. pair4 (by the pair it begins with), oll, pll, last; the steps of Roux and Petrus by their own names */
  function kindOf(name) {
    const n = name.toLowerCase(), p = n.match(/^(\d)(st|nd|rd|th)\b.*pair/);
    return NAMED[n] ? NAMED[n] : p ? `pair${p[1]}` : /cross/.test(n) ? 'cross' : /^oll/.test(n) ? 'oll' : /^pll/.test(n) ? 'pll' : 'last';
  }
  // Seconds without a turn that are usual at an average of t, before and in a step: medians of 43 filmed solves of 11 solvers (github.com/KeplerBoyce/speedcubing-analysis);
  // the last layer in one step is taken as the two looks it replaces, a little less
  // (blocks: as much as pairs for each turn they take; no films have been counted for them)
  const BLOCK = { fb: 0, b222: 0, b223: 0.06, eo: 0.04, sb: 0.13, f2l: 0.12, lse: 0.14, solve: 0.32 };
  const normal = (kind, t) => t * (BLOCK[kind] !== undefined ? BLOCK[kind] : kind === 'cross' ? (t < 12.5 ? 0 : t < 17.5 ? 0.03 : 0.1) : /^pair/.test(kind) ? (t < 17.5 ? 0.05 : 0.08) : kind === 'last' ? 0.1 : 0.06);
  // turns a second between the stops, and rotations before the last layer that are many
  const BANDS = [[10, 9.9], [12.5, 9], [17.5, 7.4], [25, 7.5], [Infinity, 6.2]], SLOW = 0.7, turnsAt = t => BANDS.find(b => t < b[0])[1], many = t => (t < 12.5 ? 5 : 8);
  // the usual part of a solve a step takes, 8 to 25 s (the fastest split a solve another way)
  const SHARE = { cross: 0.115, pair1: 0.13, pair2: 0.13, pair3: 0.13, pair4: 0.13, oll: 0.14, pll: 0.2, last: 0.34, fb: 0.15, sb: 0.34, cmll: 0.145, lse: 0.365, b222: 0.13, b223: 0.16, eo: 0.11, f2l: 0.31, solve: 1 };
  // the part of a step: an xcross holds a pair as well, and two pairs may be one step
  const partOf = (name, kind) => {
    const n = name.toLowerCase(), x = (n.match(/(x*)cross/) || ['', ''])[1].length, l = (n.match(/\d(?=st|nd|rd|th)/g) || []).map(Number);
    return SHARE[kind] + 0.13 * (kind === 'cross' ? x : /^pair/.test(kind) && l.length > 1 ? Math.max(...l) - Math.min(...l) : 0);
  };
  // an average as speedcubers count it: from five solves on without the best and the worst (of 100: five each)
  const average = (l) => { const s = [...l].sort((a, b) => a - b), k = s.length < 5 ? 0 : Math.ceil(s.length / 20); return mean(k ? s.slice(k, -k) : s); };
  /** what the average (one solve: its time) would lose if each solve were `per` seconds shorter */
  const saving = (r, per) => { const l = r.solves.map(x => x.time || x.seconds); return average(l) - average(l.map((t, i) => t - (per[i] || 0))); };
  const least = t => Math.max(0.3, 0.03 * t), also = t => Math.max(0.2, 0.02 * t);

  /**
   * What was turned and then corrected in a step: the same side turned again (U U', U U2), and what stood between two such turns that take each other back (U R R' U').
   * toks with the ms of each turn -> [{ from, to: first and last of these turns, top: only the turn before an alg }]. (a slice counts as two turns)
   */
  const APART = 200;      // ms
  function corrected(toks, at) {
    const stack = [], out = [], write = typeof FilmWrite !== 'undefined' ? FilmWrite : require('./film-write.js').FilmWrite, plain = toks.map(t => write.tokens(t)[0] || ''), real = plain.every(write.known) ? write.turns(plain) : null; let j = 0, held = 0;
    for (const t of toks) {
      if (!turning(t)) { held++; continue; }
      // the side of the cube, not the letter: after a new grip or a wide turn the same side has another one
      // (then only what is taken back whole, with the cube turned or some time between: R l' in one go is how some algs turn the cube)
      const n = /^[MES]/.test(t) ? 2 : 1, own = real && real.slice(j, j + n).sort((a, b) => (a[0] < b[0] ? -1 : 1)), side = own ? own.map(x => x[0]).join() : t[0], q = own ? own[0][1] : /2/.test(t) ? 2 : /'/.test(t) ? 3 : 1; let last = stack[stack.length - 1];
      if (last && last.side === side && j < at.length && (last.by === t[0] || (held !== last.held || at[j] - at[last.to ?? last.first] >= APART) && (last.q + q) % 4 === 0)) {
        const from = last.first; last.q = (last.q + q) % 4; last.to = j; while (out.length && out[out.length - 1].from >= from) out.pop(); out.push({ from, to: j, top: from === 0 && last.top });
        if (!last.q) { stack.pop(); last = stack[stack.length - 1]; }
      } else stack.push({ side, q, first: j, by: t[0], held, top: t[0] === 'U' });
      j += n;
    }
    return out;
  }
  const turning = t => !/^[xyz]/.test(t), LASTS = /^(oll|pll|last|cmll)$/;
  /** solves: [{ steps: [{ name, toks, at: [ms of each turn] }] }] -> { t: the speed, solves: [{ seconds, moves, tps, rotations, steps: [{ name, kind, seconds, moves, still: before it, stops: [{ at, seconds, after }], stood: both }] }] } */
  function read(solves) {
    const out = solves.map((x) => {
      const gaps = [], all = x.steps.flatMap(s => s.at); for (let i = 1; i < all.length; i++) gaps.push((all[i] - all[i - 1]) / 1000);
      const usual = middle(gaps); let last = all[0]; const first = last;
      const steps = x.steps.map((s, i) => {
        const a = s.at[0], b = s.at[s.at.length - 1], look = Math.max(0, a - last) / 1000, stops = [], seconds = (b - last) / 1000;
        const slips = corrected(s.toks, s.at).map(y => ({ ...y, at: s.at[y.from], end: s.at[y.to], seconds: (s.at[y.to] - s.at[y.from]) / 1000 + usual }));
        for (let k = 1; k < s.at.length; k++) { if (slips.some(y => k > y.from && k <= y.to)) continue; const g = (s.at[k] - s.at[k - 1]) / 1000; if (g > Math.max(STOP, 3 * usual)) stops.push({ at: s.at[k - 1], seconds: g - usual, after: k, ...(k >= 3 && k < s.at.length - 1 && g >= Math.max(LOCK, 5 * usual) && LASTS.test(kindOf(s.name)) ? { lock: true } : {}) }); }
        last = b; const still = i ? Math.max(0, look - usual) : 0;
        return { name: s.name, kind: kindOf(s.name), at: a, end: b, seconds, moves: s.toks.filter(t => !/^[xyz]/.test(t)).length, still, stops, slips, stood: still + sum(stops.map(y => y.seconds)) };
      });
      const seconds = (last - first) / 1000, moves = sum(steps.map(s => s.moves)), stood = sum(steps.map(s => s.stood));
      const rotations = sum(x.steps.filter(s => /^(cross|pair)/.test(kindOf(s.name))).map((s, i) => { const from = i ? 0 : s.toks.findIndex(t => !/^[xyz]/.test(t)); return s.toks.slice(from).filter(t => /^[xyz]/.test(t)).length; }));
      return { seconds, time: (x.solve && x.solve.result) || seconds, moves, stood, tps: seconds > stood ? moves / (seconds - stood) : 0, rotations, steps };
    });
    return { t: middle(out.map(x => x.seconds)), solves: out };
  }
  /**
   * r: what read() gave; better(solve, step): a clearly faster way there, { lost: seconds, ... }, or null.
   * [{ kind, kinds: all it is about, how: 'start' | 'stops' | 'way', lock: mostly lockups, loss: seconds off the average, per: off each solve, n: solves it is in, count: stops, moments: [{ solve, step, at, after, better }] }] the main point first;
   * nobody stood still too long: [{ how: 'long', kind, seconds, normal, moments }] (one step took far more than its part), [{ how: 'rotations', n, normal }], [{ how: 'slow', tps, normal }] or []
   * two: held in two hands; the usual turns a second are known for that only. habits: of FilmHabits, they stand in line with the steps
   */
  function points(r, better = () => null, two = true, habits = []) {
    const { t, solves } = r, N = solves.length, by = new Map(), each = (l) => { const per = Array(N).fill(0); for (const [i, s] of l) per[i] += s; return per; };
    solves.forEach((x, solve) => x.steps.forEach((s, step) => {
      const over = Math.max(0, s.stood - normal(s.kind, t)), way = better(solve, step);
      if (!by.has(s.kind)) by.set(s.kind, []); by.get(s.kind).push({ solve, step, s, over, way });
    }));
    // Why time is lost, each cause by itself: stood before the step began ('start'), stopped in the middle of it ('stops'; lock: mostly as a lockup), a slower way ('way').
    // What is usual at this speed is allowed for the look before the step; what is over that and was lost inside counts as stops.
    const inside = x => Math.min(x.over, sum(x.s.stops.map(y => y.seconds))), CAUSE = { start: x => x.over - inside(x), stops: inside, way: x => (x.way ? x.way.lost : 0) };
    const point = (how, kind, l) => {
      const all = l.map(x => ({ ...x, lost: CAUSE[how](x) })), hit = all.filter(x => x.lost > 0.05).sort((a, b) => b.lost - a.lost), locks = sum(hit.map(x => sum(x.s.stops.filter(y => y.lock).map(y => y.seconds)))), per = each(all.map(x => [x.solve, x.lost]));
      return { kind, kinds: [kind], how, per, loss: saving(r, per), n: new Set(hit.map(x => x.solve)).size, count: hit.length, ...(how === 'stops' && locks > 0.5 * sum(hit.map(x => x.lost)) ? { lock: true } : {}), hit,
        moments: hit.slice(0, 3).map(({ solve, step, s, way }) => { const stop = how === 'stops' && [...s.stops].sort((a, b) => b.seconds - a.seconds)[0]; return { solve, step, ...(stop ? { a: stop.at, b: stop.at + 1000 * stop.seconds } : how === 'start' ? { a: s.at - 1000 * s.still, b: s.at } : { a: s.at, b: s.end }), at: stop ? stop.at : s.at, after: stop ? stop.after : 0, better: how === 'way' ? way : null }; }) };
    };
    const slipped = []; let list = [...by].flatMap(([kind, l]) => Object.keys(CAUSE).map(how => point(how, kind, l))).filter(p => p.count);
    // the same in more than one pair, or in both algs of the last layer, is one thing to work on (where it is about as bad)
    for (const how of ['start', 'stops']) for (const same of [/^pair[1-4]$/, /^(oll|pll)$/]) {
      const like = list.filter(p => p.how === how && same.test(p.kind)), worst = Math.max(0, ...like.map(p => p.loss)), l = like.filter(p => p.loss >= Math.max(0.1, worst / 2)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)); if (l.length < 2) continue;
      const hit = l.flatMap(p => p.hit).sort((a, b) => b.lost - a.lost), seen = new Set(), per = l[0].per.map((_, i) => sum(l.map(p => p.per[i]))), moments = l.flatMap(p => p.moments.map((m, i) => [p.hit[i].lost, m])).sort((a, b) => b[0] - a[0]).map(x => x[1]).filter(m => !seen.has(m.solve) && seen.add(m.solve) || N < 2).slice(0, 3);
      list = [...list.filter(p => !l.includes(p)), { kind: l[0].kind, kinds: l.map(p => p.kind), how, per, loss: saving(r, per), n: new Set(hit.map(x => x.solve)).size, count: hit.length, ...(l.every(p => p.lock) ? { lock: true } : {}), hit, moments }];
    }
    for (const [how, is] of [['auf', (y, s) => y.top && LASTS.test(s.kind)], ['back', (y, s) => !(y.top && LASTS.test(s.kind))]]) {
      const l = solves.flatMap((x, solve) => x.steps.flatMap((s, step) => s.slips.filter(y => is(y, s)).map(y => ({ solve, step, a: y.at, b: y.end, at: y.at, after: y.from, to: y.to, seconds: y.seconds })))); if (!l.length) continue;
      const loss = saving(r, each(l.map(y => [y.solve, y.seconds]))); slipped.push({ how, count: l.length, seconds: loss, loss, n: new Set(l.map(y => y.solve)).size, moments: [...l].sort((a, b) => b.seconds - a.seconds).slice(0, 3) });
    }
    const often = N > 1 ? Math.max(2, N / 3) : 1, place = p => (p.kind ? ORDER.indexOf(p.kind) : ORDER.length); list = [...list, ...habits.map(h => (h.per ? { ...h, loss: saving(r, h.per) } : h)), ...slipped].filter(p => p.n >= (p.how === 'auf' || p.how === 'back' ? Math.min(2, N) : often));
    const most = Math.max(0, ...list.map(p => p.loss)), slack = least(t);
    if (most < slack) {
      const tps = mean(solves.map(x => x.tps)), turned = mean(solves.map(x => x.rotations));
      const long = [...by].map(([kind, l]) => ({ kind, how: 'long', seconds: mean(l.map(x => x.s.seconds)), normal: mean(l.map(x => partOf(x.s.name, kind))) * t, t, loss: saving(r, each(l.map(x => [x.solve, x.s.seconds - partOf(x.s.name, kind) * t]))), n: l.length, moments: [...l].sort((a, b) => (b.s.seconds - partOf(b.s.name, kind) * t) - (a.s.seconds - partOf(a.s.name, kind) * t)).slice(0, 3).map(({ solve, step, s, way }) => ({ solve, step, a: s.at, b: s.end, at: s.at, after: 0, better: way })) }))
        .filter(p => t >= 7 && p.n >= often && p.seconds - p.normal >= 0.06 * t).sort((a, b) => (b.seconds - b.normal) - (a.seconds - a.normal));
      return long.length ? long.slice(0, 1) : turned >= many(t) ? [{ how: 'rotations', n: Math.round(turned), normal: t < 12.5 ? 3 : 4 }] : two && tps && tps < SLOW * turnsAt(t) ? [{ how: 'slow', tps, normal: turnsAt(t), t, loss: saving(r, solves.map(x => Math.max(0, x.seconds - x.stood - x.moves / turnsAt(t)))) }]
        // (nothing far out of line over several solves: still the one thing that costs the most)
        : N > 1 ? list.sort((a, b) => b.loss - a.loss).slice(0, 1).filter(p => p.loss >= 0.095) : [];
    }
    // the most first; as much as each other: the earlier step, for what goes wrong there goes on
    const tenth = p => Math.round(p.loss * 10), l = list.sort((a, b) => tenth(b) - tenth(a) || place(a) - place(b));
    return l.filter((p, i) => p.loss >= (i ? also(t) : slack)).slice(0, 3);
  }
  return { read, points, saving, kindOf, normal, corrected };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmCoach };
