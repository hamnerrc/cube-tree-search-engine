/**
 * A solve read from a film: its steps, found from the cube itself, written as cubers write them, each with the time it took.
 */
'use strict';

const FilmSolve = (() => {
  const lib = typeof module !== 'undefined' && module.exports, F = lib ? require('./facelet-cube.js') : { applyAlgorithm, SOLVED_FACELETS }, W = lib ? require('./film-write.js').FilmWrite : FilmWrite;
  const SIDES = 'URFDLB', END = ['', '2', "'"], CENTER = [4, 13, 22, 31, 40, 49];
  // the pieces by their stickers: 12 edges, 8 corners; each belongs to the sides its stickers are on
  const PIECES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14], [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const side = x => Math.floor(x / 9), HOME = F.SOLVED_FACELETS;
  const inPlace = (f, p) => p.every(x => f[x] === HOME[x]);
  // where a cross on side d stands: { cross, pairs (of 4), oriented, solved }
  const PARTS = [0, 1, 2, 3, 4, 5].map((d) => {
    const of = p => p.map(side), up = (d + 3) % 6, cross = PIECES.filter(p => p.length === 2 && of(p).includes(d)), corners = PIECES.filter(p => p.length === 3 && of(p).includes(d));
    return { cross, up, pairs: corners.map(c => { const s = of(c).filter(x => x !== d); return [c, PIECES.find(e => e.length === 2 && s.every(x => of(e).includes(x)))]; }) };
  });
  const look = (f, d) => { const P = PARTS[d], cross = P.cross.every(p => inPlace(f, p)); return { cross, pairs: cross ? P.pairs.filter(x => x.every(p => inPlace(f, p))).length : 0, up: [0, 1, 2, 3, 4, 5, 6, 7, 8].every(k => f[9 * P.up + k] === HOME[9 * P.up]), done: f === HOME }; };
  // A step may end inside a turn: its last one and the first of the next step are one (R' and R2: R), or two sides across from each other turn at once (r' and then R').
  // The place behind such a turn when some turn there would have ended the step before turn i, else 0
  function merged(at, turns, d, i, good) {
    const with_ = (s, not) => s !== PARTS[d].up && [1, 2, 3].some(q => q !== not && good(look(F.applyAlgorithm(at[i], SIDES[s] + END[q - 1]), d))), next = turns[i + 1];
    if (with_(turns[i][0], turns[i][1])) return i + 1;
    return next && (next[0] + 3) % 6 === turns[i][0] && with_(next[0], 0) ? i + 2 : 0;
  }
  // the first place from which a step is done: seen, or, where that leaves out at least LONG turns, inside a turn
  const LONG = 5;
  function ended(at, turns, d, from, seen, good) { for (let i = from; i + LONG < seen; i++) { const k = merged(at, turns, d, i, good); if (k) return k; } return seen; }
  const ordinal = (a, b) => { const w = n => ['1st', '2nd', '3rd', '4th'][n - 1]; return a === b ? `${w(a)} pair` : `${[...Array(b - a + 1).keys()].map(i => w(a + i)).join('/')} pairs`; };
  /** start: the 54 stickers, each named by the side its color belongs to; turns: [[side, quarters]]: [{ name, from, to }] (turns from..to-1), by a cross; null when the turns do not solve the cube or no cross is made on the way */
  function steps(start, turns) {
    const at = [[...start].map(c => HOME[9 * SIDES.indexOf(c)]).join('')]; for (const [s, n] of turns) at.push(F.applyAlgorithm(at[at.length - 1], SIDES[s] + END[n - 1]));
    if (at[at.length - 1] !== HOME) return null;
    let best = null; const n = turns.length;
    for (let d = 0; d < 6; d++) {
      const l = at.map(f => look(f, d)), full = l.findIndex(x => x.pairs === 4); if (full <= 0) continue;
      // the cross is made where it first stands with as many pairs as it keeps: an algorithm takes it apart for a moment
      const out = [], first = l.findIndex(x => x.cross); let have = l[first].pairs, from = first;
      out.push({ name: ['cross', 'xcross', 'xxcross', 'xxxcross', 'xxxxcross'][have], from: 0, to: first });
      const last = ended(at, turns, d, Math.max(first + 1, l.findIndex(x => x.cross && x.pairs === 3)), full, x => x.pairs === 4);
      for (let i = first + 1; i <= last; i++) if (l[i].cross && l[i].pairs > have) { out.push({ name: ordinal(have + 1, l[i].pairs), from, to: i }); have = l[i].pairs; from = i; }
      if (have < 4) { out.push({ name: ordinal(have + 1, 4), from, to: last }); from = last; }
      const top = x => x.up && x.pairs === 4, seen = l.findIndex((x, i) => i >= last && top(x)), both = last < full && [last - 2, last - 1].some(i => i >= 0 && merged(at, turns, d, i, top) === last), oll = both ? last : last < n ? ended(at, turns, d, last + 1, seen, top) : seen;
      if (oll > last && oll < n) { out.push({ name: 'OLL', from: last, to: oll }); from = oll; }
      if (from < n) out.push({ name: oll === n && oll > last ? 'last layer' : 'PLL', from, to: n });
      // (only the top left to turn: no step of its own)
      const end = out[out.length - 1];
      if (out.length > 1 && turns.slice(end.from, end.to).every(x => x[0] === PARTS[d].up)) { out.pop(); out[out.length - 1].to = n; }
      if (!best || full + first < best.full + best.first) best = { full, first, out, d };
    }
    return best;
  }
  /** the same as far as it goes when the turns end before the cube is solved; null: no cross in it */
  function sofar(start, turns) {
    const at = [[...start].map(c => HOME[9 * SIDES.indexOf(c)]).join('')]; for (const [s, n] of turns) at.push(F.applyAlgorithm(at[at.length - 1], SIDES[s] + END[n - 1]));
    let best = null; const n = turns.length; if (at[0] === HOME) return null;
    for (let d = 0; d < 6; d++) {
      const l = at.map(f => look(f, d)), first = l.findIndex(x => x.cross); if (first <= 0) continue;
      const out = [{ name: ['cross', 'xcross', 'xxcross', 'xxxcross', 'xxxxcross'][l[first].pairs], from: 0, to: first }]; let have = l[first].pairs, from = first;
      for (let i = first + 1; i <= n; i++) if (l[i].cross && l[i].pairs > have) { out.push({ name: ordinal(have + 1, l[i].pairs), from, to: i }); have = l[i].pairs; from = i; }
      const oll = have === 4 ? l.findIndex((x, i) => i > from && x.up && x.pairs === 4) : -1; if (oll > 0) { out.push({ name: 'OLL', from, to: oll }); from = oll; }
      if (from < n) out.push({ name: have < 4 ? ordinal(have + 1, have + 1) : oll > 0 ? 'PLL' : 'OLL', from, to: n });
      if (!best || have > best.have || (have === best.have && first < best.first)) best = { have, first, out, d };
    }
    return best;
  }
  /**
   * x: { start, turns, at (ms of each), holds, fit (cost of each hold before each turn) }. -> { text, seconds, steps: [{ name, toks, look, turn }], turns }.
   * begun: when the solve began (ms), if a clock says so; else with its first turn.
   */
  function write(x, model, { spin = 0, begun = x.at[0], weight = 1 } = {}) {
    // (no cross on the way: another method, written as one step)
    const p = (x.open ? sofar : steps)(x.start, x.turns) || { out: [{ name: 'solve', from: 0, to: x.turns.length }], other: true };
    // (+2: the turn that was missing when the timer was stopped is no part of the solve)
    if (x.plus2) { const l = p.out[p.out.length - 1]; if (l.to - l.from > 1) l.to--; else p.out.pop(); p.out.push({ name: '+2', from: x.turns.length - 1, to: x.turns.length }); }
    const ids = new Map(W.HOLDS.map((h, i) => [h.join(''), i])), R = W.HOLDS[spin], to = x.holds.map(h => ids.get(R.map(k => h[k]).join('')));
    const fit = x.fit.map(l => { const r = []; l.forEach((v, h) => { r[to[h]] = v; }); return r; });
    const w = W.write(x.turns, { model, at: x.at, seen: (i, h) => weight * fit[i][h] }), out = []; let last = begun;
    for (const s of p.out) {
      // (a slice across the border of two steps stays with the first)
      const a = out.length ? out[out.length - 1].k : 0; let k = a; while (k < w.toks.length && (w.from[k] === null ? w.from.slice(k).find(z => z !== null) : w.from[k]) < s.to) k++;
      const first = x.at[s.from], end = x.at[s.to - 1];
      out.push({ name: s.name, toks: w.toks.slice(a, k), look: Math.max(0, first - last) / 1000, turn: (end - Math.max(first, last)) / 1000, seconds: (end - last) / 1000, at: x.at.slice(s.from, s.to), k }); if (s.name !== '+2') last = end;
    }
    // (turns of the cube before the first layer turns belong to the inspection)
    let h = w.hold; while (out.length && out[0].toks.length && /^[xyz]/.test(out[0].toks[0])) h = W.after(h, out[0].toks.shift());
    const lead = W.rotation(h);
    return { cost: w.cost, ...(p.other ? {} : { way: 'CFOP' }), hold: w.hold, lead, steps: out, seconds: (last - begun) / 1000, text: [...(lead ? [`${lead} // inspection`] : []), ...out.map(s => `${s.toks.join(' ')} // ${s.name} (${s.seconds.toFixed(2)})`)].join('\n') };
  }
  return { steps, sofar, write };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmSolve };
