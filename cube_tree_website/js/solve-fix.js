/**
 * A written solve that does not end solved: the one or two moves that make it right (a turn the wrong way, one left out, one too many, two swapped),
 * in the scramble or in the solution. A cube has so many positions that a change which solves it is the mistake, or turns that come to the same.
 */
'use strict';

const SolveFix = (() => {
  const TOKENS = [...'URFDLBurfdlbMESxyz'].flatMap(f => [f, `${f}'`, `${f}2`]), ALL = [...Array(54).keys()];
  // a turn, or many, as places: what is at x afterwards was at p[x]
  const then = (p, q) => q.map(x => p[x]);
  let T = null;
  const table = () => {
    if (T) return T;
    const turn = new Map(TOKENS.map(t => [t, AlgTools.act(ALL, [t])])), rotations = [], seen = new Set();
    for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) rotations.push(AlgTools.act(ALL, [a, b].filter(Boolean)));
    // (tokens that come to the same turn count once)
    const list = TOKENS.filter((t) => { const k = turn.get(t).join(); if (seen.has(k)) return false; seen.add(k); return true; });
    return (T = { turn, rotations, list });
  };
  const back = (p) => { const q = Array(54); p.forEach((x, i) => { q[x] = i; }); return q; };
  const key = (p) => { let h = 7; for (const x of p) h = (Math.imul(h, 31) + x) | 0; return h; };
  // how likely a slip is: the way of a turn, its width, a move left out or twice, two swapped, another face
  const slip = (from, to) => (from[0] === to[0] ? 1 : from[0].toLowerCase() === to[0].toLowerCase() ? 1.5 : from.slice(1) === to.slice(1) ? 2.5 : 3);
  const OUT = 2, IN = 2, SWAP = 1.6, SECOND = 4;
  // every single change of the moves: at a place k, `cut` moves replaced by one turn or none
  function* changes(toks) {
    const { list, turn } = table();
    for (let k = 0; k <= toks.length; k++) {
      for (const t of list) yield { k, cut: 0, to: t, p: turn.get(t), cost: IN };
      if (k === toks.length) break;
      yield { k, cut: 1, to: null, p: ALL, cost: OUT };
      for (const t of list) if (t !== toks[k]) yield { k, cut: 1, to: t, p: turn.get(t), cost: slip(toks[k], t) };
    }
  }
  /**
   * moves: the scramble's and the solution's in one list. { solved: true }, or { solved: false, fixes: [{ cost, changes: [{ at, cut, put }] }] }, the likeliest first:
   * at the place `at`, `cut` moves go and the moves `put` come. two: also look for two mistakes when there is no single one (about half a second for 80 moves).
   */
  function find(moves, { two = true, most = 5 } = {}) {
    const { turn, rotations } = table(), n = moves.length, fixes = [];
    if (!moves.every(t => turn.has(t))) return { solved: false, fixes };
    const till = [ALL]; for (const t of moves) till.push(then(till[till.length - 1], turn.get(t)));
    const rest = Array(n + 1); rest[n] = ALL; for (let k = n - 1; k >= 0; k--) rest[k] = then(turn.get(moves[k]), rest[k + 1]);
    const done = new Set(rotations.map(key)), over = p => done.has(key(p)) && rotations.some(r => r.every((x, i) => x === p[i]));
    if (over(till[n])) return { solved: true, fixes };
    // what the moves from place j on need before them to end solved, by its key
    const wanted = rest.map(q => { const b = back(q); return new Set(rotations.map(r => key(then(r, b)))); });
    const add = (cost, list) => fixes.push({ cost, changes: list });
    for (const c of changes(moves)) if (wanted[c.k + c.cut].has(key(then(till[c.k], c.p)))) add(c.cost, [{ at: c.k, cut: c.cut, put: c.to ? [c.to] : [] }]);
    for (let k = 0; k + 1 < n; k++) if (moves[k] !== moves[k + 1] && wanted[k + 2].has(key(then(then(till[k], turn.get(moves[k + 1])), turn.get(moves[k]))))) add(SWAP, [{ at: k, cut: 2, put: [moves[k + 1], moves[k]] }]);
    if (!fixes.length && two) {
      // the second change ends in a wanted position: all of those by their key, then every first change carried on to them
      const ends = Array.from({ length: n + 1 }, () => new Map());
      for (const c of changes(moves)) { const b = then(c.p, rest[c.k + c.cut]), inv = back(b); for (const r of rotations) { const h = key(then(r, inv)), was = ends[c.k].get(h); if (!was || was.cost > c.cost) ends[c.k].set(h, c); } }
      for (const c of changes(moves)) {
        let p = then(till[c.k], c.p);
        for (let j = c.k + c.cut; j <= n; j++) {
          const d = ends[j].get(key(p));
          // (one after the other at one place is one longer slip: left out)
          if (d && (j > c.k + c.cut || c.cut) && (j > c.k)) add(SECOND + c.cost + d.cost, [{ at: c.k, cut: c.cut, put: c.to ? [c.to] : [] }, { at: d.k, cut: d.cut, put: d.to ? [d.to] : [] }]);
          if (j < n) p = then(p, turn.get(moves[j]));
        }
      }
    }
    // the same moves come out of several changes (R R: either one goes), and turns of parallel layers may stand in any order
    const seen = new Set(), text = f => AlgTools.sameTurnsKey(apply(moves, f).join(' '));
    fixes.sort((a, b) => a.cost - b.cost);
    return { solved: false, fixes: fixes.filter((f) => { if (seen.size >= 200) return false; const t = text(f); if (seen.has(t)) return false; seen.add(t); return over(apply(moves, f).reduce((p, x) => then(p, turn.get(x)), ALL)); }).slice(0, most) };
  }
  function apply(moves, { changes: list }) {
    const out = moves.slice();
    for (const { at, cut, put } of list.slice().sort((a, b) => b.at - a.at)) out.splice(at, cut, ...put);
    return out;
  }
  return { find, apply };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveFix };
