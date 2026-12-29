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
  const LONG = 5, LOOK = 5;      // turns of an alg, at least
  function ended(at, turns, d, from, seen, good) { for (let i = from; i + LONG < seen; i++) { const k = merged(at, turns, d, i, good); if (k) return k; } return seen; }
  // all of the top the right way up already, with the four pairs (their last turn and the first of the alg may be one)
  const skipped = (at, turns, d, i) => { const top = f => { const x = look(f, d); return x.up && x.pairs === 4; }; return top(at[i]) || (i > 0 && END.some(q => top(F.applyAlgorithm(at[i], SIDES[turns[i - 1][0]] + q)))); };
  // OLL and PLL whose last and first turn took each other away, so that neither was made: from there one turn of a side, never made, ends the OLL (2 of 3,932 ZBLL algs have such a place)
  const REST = 7;
  function cancelled(at, d, from, n) {
    for (let i = from + LOOK; i <= n - REST; i++) for (let s = 0; s < 6; s++) if (s % 3 !== d % 3) for (const q of END) { const x = look(F.applyAlgorithm(at[i], SIDES[s] + q), d); if (x.up && x.pairs === 4) return i; }
    return 0;
  }
  const ordinal = (a, b) => { const w = n => ['1st', '2nd', '3rd', '4th'][n - 1]; return a === b ? `${w(a)} pair` : `${[...Array(b - a + 1).keys()].map(i => w(a + i)).join('/')} pairs`; };
  const cubes = (start, turns) => { const at = [[...start].map(c => HOME[9 * SIDES.indexOf(c)]).join('')]; for (const [s, n] of turns) at.push(F.applyAlgorithm(at[at.length - 1], SIDES[s] + END[n - 1])); return at; };
  // the last layer after the four pairs on side d stand (from turn `from` on)
  function lastLayer(at, turns, d, from, both = false) {
    const n = turns.length, top = x => x.up && x.pairs === 4, out = [], seen = at.findIndex((f, i) => i >= from && top(look(f, d))), oll = both ? from : from < n ? ended(at, turns, d, from + 1, seen, top) : seen, known = AXES[d].some(a => oriented(at[from], a));
    // (only the top left to turn: no step of its own)
    const whole = oll === n || (oll > from && turns.slice(oll).every(x => x[0] === PARTS[d].up));
    if (oll > from && !whole) { out.push({ name: 'OLL', from, to: oll }); from = oll; }
    const k = whole && oll > from ? cancelled(at, d, from, n) : 0; if (k) { out.push({ name: 'OLL', from, to: k }, { name: 'PLL', from: k, to: n }); return out; }
    if (from < n) out.push({ name: whole && oll > from ? (known ? 'ZBLL' : 'last layer') : 'PLL', from, to: n });
    return out;
  }
  // edges that quarter turns of the two sides of an axis (0: U and D, 1: R and L, 2: F and B) flip: whether all 12 are the right way up
  const EDGES = PIECES.filter(p => p.length === 2), kind = a => new Map(EDGES.flatMap((p) => { const x = p.map(side), k = x.findIndex(s => s % 3 === (a + 1) % 3); return p.map((q, i) => [q, i === (k >= 0 ? k : x.findIndex(s => s % 3 === a)) ? 1 : 0]); })), KIND = [0, 1, 2].map(kind);
  const EDGE_OF = new Map(EDGES.map(p => [p.map(q => HOME[q]).sort().join(''), p])), AXES = [0, 1, 2, 3, 4, 5].map(d => [0, 1, 2].filter(a => a !== d % 3));
  const oriented = (f, a) => EDGES.every((p) => { const home = EDGE_OF.get([f[p[0]], f[p[1]]].sort().join('')), first = HOME[home[0]] === f[p[0]] ? 0 : 1; return KIND[a].get(p[0]) === KIND[a].get(home[first]); });
  const pieceOf = l => PIECES.find(p => p.length === l.length && l.every(s => p.some(q => side(q) === s))), sidesBy = d => [0, 1, 2, 3, 4, 5].filter(s => s % 3 !== d % 3);
  // a block of Roux: on side l, its long side on d
  const BLOCKS = [0, 1, 2, 3, 4, 5].flatMap(l => sidesBy(l).map((d) => { const y = [0, 1, 2, 3, 4, 5].filter(s => s % 3 !== l % 3 && s % 3 !== d % 3); return { l, d, pieces: [pieceOf([l, d]), ...y.map(s => pieceOf([l, s])), ...y.map(s => pieceOf([l, d, s]))] }; }));
  // Two blocks, then the corners, before the bottom is whole. The middle layer may stand turned: then the sides stand turned beside their centers.
  function roux(at, turns, full) {
    const n = turns.length, turnedBy = at.map(f => [0, 1, 2, 3, 4, 5].map(s => [f, ...END.map(e => F.applyAlgorithm(f, SIDES[s] + e))])); let best = null;
    const has = (i, B, k) => B.pieces.every(p => inPlace(turnedBy[i][B.l][k], p)), turn = (i, B) => [0, 1, 2, 3].find(k => has(i, B, k));
    for (const A of BLOCKS) {
      if (A.l > 2) continue; const B = BLOCKS.find(b => b.l === A.l + 3 && b.d === A.d), up = (A.d + 3) % 6, tops = PIECES.filter(p => p.length === 3 && p.some(q => side(q) === up));
      const one = at.map((_, i) => turn(i, A)), two = at.map((_, i) => turn(i, B)), both = i => one[i] !== undefined && two[i] !== undefined && (one[i] + two[i]) % 4 === 0;
      let sb = at.findIndex((_, i) => both(i)); if (sb < 0 || sb >= full) continue;
      const corners = at.findIndex((f, i) => { if (i < sb || !both(i)) return false; let g = turnedBy[i][A.l][one[i]]; if (two[i]) g = F.applyAlgorithm(g, SIDES[B.l] + END[two[i] - 1]); return ['', ...END.map(e => SIDES[up] + e)].some(u => { const h = u ? F.applyAlgorithm(g, u) : g; return tops.every(p => inPlace(h, p)); }); });
      if (corners < 0 || corners >= full) continue;
      // (the last turn of the second block and the first of the corners' algorithm may cancel: then the blocks stand, one of them a turn off)
      if (corners - sb < LONG) { const near = at.findIndex((_, i) => one[i] !== undefined && two[i] !== undefined); if (near >= 0 && corners - near >= LONG) sb = near; }
      // (the first block: from where one of them stands nearly all the time)
      let fb = sb; for (const l of [one, two]) { let good = 0; for (let i = sb; i >= 0; i--) { if (l[i] !== undefined) { good++; if (good >= .7 * (sb - i + 1)) fb = Math.min(fb, i); } } }
      if (!best || corners < best.corners) best = { fb, sb, corners };
    }
    if (!best) return null; const { fb, sb, corners } = best, out = [];
    for (const [name, from, to] of [['FB', 0, fb], ['SB', fb, sb], ['CMLL', sb, corners], ['LSE', corners, n]]) if (to > from) out.push({ name, from, to });
    return { id: 'Roux', out };
  }
  // From where to where the edges stay the right way up until the four pairs stand on side d: { a: axis, eo: the first turn }
  function edgesKept(at, d, full) { let best = null; for (const a of AXES[d]) { let i = full; while (i >= 0 && oriented(at[i], a)) i--; if (i < full && (!best || i + 1 < best.eo)) best = { a, eo: i + 1 }; } return best; }
  /** the method of a solve that is no CFOP, with its steps: { id, out: [{ name, from, to }] }, or null */
  function other(at, turns) {
    const n = turns.length, l = [0, 1, 2, 3, 4, 5].map(d => at.map(f => look(f, d))), fulls = l.map(x => { const i = x.findIndex(y => y.pairs === 4); return i < 0 ? n : i; }), full = Math.min(...fulls), d = fulls.indexOf(full);
    const r = roux(at, turns, full); if (r) return r;
    if (full >= n) return null;
    const e = edgesKept(at, d, full), cross = l[d].findIndex(x => x.cross); if (!e || e.eo >= full) return null;
    // Petrus: a block of 2x2x3 first, then the edges, the bottom not yet whole
    let big = -1; for (const x of sidesBy(d)) { const y = [0, 1, 2, 3, 4, 5].filter(s => s % 3 !== d % 3 && s % 3 !== x % 3), P = [pieceOf([d, x]), ...y.flatMap(s => [pieceOf([d, s]), pieceOf([x, s]), pieceOf([d, x, s])])], i = at.findIndex(f => P.every(p => inPlace(f, p))); if (i >= 0 && (big < 0 || i < big)) big = i; }
    if (big >= 0 && big <= e.eo && cross > e.eo) {
      const small = at.findIndex((f, i) => i <= big && PIECES.some(c => c.length === 3 && [c, ...EDGES.filter(p => p.every(q => c.map(side).includes(side(q))))].every(p => inPlace(f, p)))), out = [];
      for (const [name, from, to] of [['2x2x2', 0, small], ['2x2x3', small, big], ['EO', big, e.eo], ['F2L', e.eo, full]]) if (to > from) out.push({ name, from, to });
      return { id: 'Petrus', out: [...out, ...lastLayer(at, turns, d, full)] };
    }
    // ZZ: the edges with the cross or the line under them, and kept from there on
    const line = at.findIndex((f, i) => i >= e.eo && [e.a, e.a + 3].every(s => inPlace(f, pieceOf([d, s])))), first = l[d].findIndex((x, i) => i >= e.eo && x.cross); if (line < 0) return null;
    if (l[d][first].pairs < 4 && first - line <= 4 && e.eo <= cross + 1) {
      const out = [{ name: ['EOcross', 'EOxcross', 'EOxxcross', 'EOxxxcross'][l[d][first].pairs], from: 0, to: first }]; let have = l[d][first].pairs, from = first;
      for (let i = first + 1; i <= full; i++) if (l[d][i].cross && l[d][i].pairs > have) { out.push({ name: ordinal(have + 1, l[d][i].pairs), from, to: i }); have = l[d][i].pairs; from = i; }
      return { id: 'ZZ', out: [...out, ...lastLayer(at, turns, d, full)] };
    }
    if (cross > line && e.eo <= line && line < .4 * full) return { id: 'ZZ', out: [{ name: 'EOLine', from: 0, to: line }, { name: 'F2L', from: line, to: full }, ...lastLayer(at, turns, d, full)] };
    return null;
  }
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
      if (from < n) out.push({ name: oll === n && oll > last ? (AXES[d].some(a => oriented(at[last], a)) ? 'ZBLL' : 'last layer') : 'PLL', from, to: n });
      // (only the top left to turn: no step of its own)
      const end = out[out.length - 1];
      if (out.length > 1 && turns.slice(end.from, end.to).every(x => x[0] === PARTS[d].up)) { out.pop(); const l = out[out.length - 1]; l.to = n; if (l.name === 'OLL') l.name = skipped(at, turns, d, l.from) ? 'PLL' : AXES[d].some(a => oriented(at[l.from], a)) ? 'ZBLL' : 'last layer'; }
      // two algs: the first turns the edges the right way up, the second does the rest
      const all = out[out.length - 1], gone = /^(ZBLL|last layer)$/.test(all.name) ? cancelled(at, d, all.from, n) : 0;
      if (gone) { all.name = 'OLL'; all.to = gone; out.push({ name: 'PLL', from: gone, to: n }); }
      if (all.name === 'last layer') {
        const flat = i => l[i].pairs === 4 && AXES[d].some(a => oriented(at[i], a)), k = l.findIndex((x, i) => i >= all.from + LOOK && i <= n - LOOK && flat(i));
        if (k > 0) { all.name = 'EO'; all.to = k; out.push({ name: 'ZBLL', from: k, to: n }); }
      }
      if (!best || full + first < best.full + best.first) best = { full, first, out, d };
    }
    // (a cross that stands only after half of the turns, or with all four pairs at once, was not built first: this is another method, or it was read wrong)
    return best && best.first <= n / 2 && best.out[0].name !== 'xxxxcross' ? best : null;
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
  const LAST = /oll|pll|zbll|1lll|coll|cmll|ell|^ll$/i;
  // the method of one solve, if it is another than CFOP: Roux, ZZ or Petrus
  function methodOf(x) { if (x.open) return null; const at = cubes(x.start, x.turns); return at[at.length - 1] === HOME ? other(at, x.turns) : null; }
  // as: the methods it may be, besides CFOP
  function write(x, model, { spin = 0, begun = x.at[0], weight = 1, as = [] } = {}) {
    // (no cross on the way: a method not known here, written as one step)
    const o = as.length ? methodOf(x) : null, p = (o && as.includes(o.id) ? o : null) || (x.open ? sofar : steps)(x.start, x.turns) || { out: [{ name: 'solve', from: 0, to: x.turns.length }], other: true };
    // (+2: the turn that was missing when the timer was stopped is no part of the solve)
    if (x.plus2) { const l = p.out[p.out.length - 1]; if (l.to - l.from > 1) l.to--; else p.out.pop(); p.out.push({ name: '+2', from: x.turns.length - 1, to: x.turns.length }); }
    const ids = new Map(W.HOLDS.map((h, i) => [h.join(''), i])), R = W.HOLDS[spin], to = x.holds.map(h => ids.get(R.map(k => h[k]).join('')));
    const fit = x.fit.map(l => { const r = []; l.forEach((v, h) => { r[to[h]] = v; }); return r; });
    // (algs come with the last layer; before it the same turns are found, not known)
    const last_ = p.out.find(s => LAST.test(s.name)), w = W.write(x.turns, { model, at: x.at, by: last_ ? last_.from : Infinity, seen: (i, h) => weight * fit[i][h] }), out = []; let last = begun;
    for (const s of p.out) {
      // (a slice across the border of two steps stays with the first)
      const a = out.length ? out[out.length - 1].k : 0; let k = a; while (k < w.toks.length && (w.from[k] === null ? w.from.slice(k).find(z => z !== null) : w.from[k]) < s.to) k++;
      const first = x.at[s.from], end = x.at[s.to - 1];
      out.push({ name: s.name, toks: w.toks.slice(a, k), look: Math.max(0, first - last) / 1000, turn: (end - Math.max(first, last)) / 1000, seconds: (end - last) / 1000, at: x.at.slice(s.from, s.to), k }); if (s.name !== '+2') last = end;
    }
    // (turns of the cube before the first layer turns belong to the inspection)
    let h = w.hold; while (out.length && out[0].toks.length && /^[xyz]/.test(out[0].toks[0])) h = W.after(h, out[0].toks.shift());
    const lead = W.rotation(h);
    return { cost: w.cost, ...(p.other ? {} : { way: p.id === 'ZZ' ? 'ZZ-OCLL' : p.id || 'CFOP' }), hold: w.hold, lead, steps: out, seconds: (last - begun) / 1000, text: [...(lead ? [`${lead} // inspection`] : []), ...out.map(s => `${s.toks.join(' ')} // ${s.name} (${s.seconds.toFixed(2)})`)].join('\n') };
  }
  return { steps, methodOf, sofar, write };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmSolve };
