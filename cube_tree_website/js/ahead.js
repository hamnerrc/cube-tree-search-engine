/**
 * Look-ahead practice, the rules: which pairs a cube has, where the next one goes while this one is turned, and three places to tell that from.
 * Through a cross: one piece or both of a pair, followed from before the first turn. No page here: drill-ahead.js has that. Cubes are 54 letters, each the face its colour belongs to when the solve starts (U R F D L B).
 */
'use strict';

const Ahead = (() => {
  const E = { UR: [5, 10], UF: [7, 19], UL: [3, 37], UB: [1, 46], DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52], FR: [23, 12], FL: [21, 41], BL: [50, 39], BR: [48, 14] };
  const K = { UFR: [8, 20, 9], UFL: [6, 18, 38], UBL: [0, 47, 36], UBR: [2, 45, 11], DFR: [29, 26, 15], DFL: [27, 24, 44], DBL: [33, 53, 42], DBR: [35, 51, 17] };
  const CROSS = ['DR', 'DF', 'DL', 'DB'], SLOTS = [['FR', 'DFR'], ['FL', 'DFL'], ['BL', 'DBL'], ['BR', 'DBR']], SIDES = 'RFLB';
  const RECENT = 5, UP = 4, DOWN = 2;
  const centre = (f, i) => f[9 * Math.floor(i / 9) + 4], home = (f, l) => l.every(i => f[i] === centre(f, i)), sort = l => [...l].sort((a, b) => SIDES.indexOf(a) - SIDES.indexOf(b)).join('');
  // the pairs that are in, by their two colours; null without a cross at the bottom
  function pairs(f) {
    if (!CROSS.every(e => home(f, E[e]))) return null;
    return SLOTS.filter(([e, k]) => home(f, E[e]) && home(f, K[k])).map(([e]) => sort(E[e].map(i => f[i])));
  }
  // the five stickers of a pair, or those of its edge or corner
  function stickers(f, pair, down = 'D', part = '') {
    const is = (l, want) => l.map(i => f[i]).sort().join('') === [...want].sort().join('');
    return [...(part === 'corner' ? [] : Object.values(E).find(l => is(l, pair))), ...(part === 'edge' ? [] : Object.values(K).find(l => is(l, pair + down)))];
  }
  // the pair, the cross and the centres; the rest without colour
  function only(f, pair, down = 'D', part = '') {
    const keep = new Set([4, 13, 22, 31, 40, 49, ...stickers(f, pair, down, part), ...CROSS.flatMap(e => (home(f, E[e]) ? E[e] : []))]);
    return [...f].map((c, i) => (keep.has(i) ? c : 'X')).join('');
  }
  const swap = (f, from, to) => { const s = [...f]; from.forEach((x, i) => { s[to[i]] = f[x]; }); return s.join(''); };
  // Where the pair is at the end, and three places where it could be thought to be: before the last turns, a turn of the top further, the edge or the corner
  // the other way round. [{ face, right }]
  function places(start, moves, pair, rand = Math.random, part = '') {
    const toks = moves.split(' '), end = applyAlgorithm(start, moves), right = only(end, pair, 'D', part), at = stickers(end, pair, 'D', part), seen = new Set([right]), near = [];
    const add = (f, w) => { const g = only(f, pair, 'D', part); if (!seen.has(g)) { seen.add(g); near.push({ face: g, w: w + rand() }); } };
    const edge = part === 'corner' ? [] : at.slice(0, 2), corner = part === 'edge' ? [] : at.slice(-3), top = l => l.some(i => i < 9);
    for (let n = 1; n <= 4 && n < toks.length; n++) { const f = applyAlgorithm(start, toks.slice(0, -n).join(' ')); if (centresOf(f) === centresOf(end)) add(f, n / 2); }
    if (top(edge) || top(corner)) for (const u of ['U', "U'", 'U2']) add(applyAlgorithm(end, u), 1);
    if (edge.length) add(swap(end, edge, [edge[1], edge[0]]), 1);
    if (corner.length) { add(swap(end, corner, [corner[1], corner[2], corner[0]]), 1); add(swap(end, corner, [corner[2], corner[0], corner[1]]), 1.5); }
    const four = [{ face: right, right: true }, ...near.sort((a, b) => a.w - b.w).slice(0, 3).map(x => ({ face: x.face, right: false }))];
    for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
    return four;
  }
  const centresOf = f => [4, 13, 22, 31, 40, 49].map(i => f[i]).join('');
  // One solve as questions: [faces, moves of each pair, seconds of each] -> [{ start, moves, seconds, pair (the one to follow) }]
  function questions([faces, moves, seconds]) {
    const out = [];
    let f = faces;
    for (let i = 0; i + 1 < moves.length; i++) {
      const after = applyAlgorithm(f, moves[i]), then = applyAlgorithm(after, moves[i + 1]), had = pairs(after), now = pairs(then);
      out.push({ start: f, moves: moves[i], seconds: seconds[i], pair: now.find(p => !had.includes(p)) });
      f = after;
    }
    return out;
  }
  // Through a cross, by level: one piece through a short one, then the whole pair, then longer ones. least, most: the moves of the cross
  const CROSSES = [{ least: 1, most: 4, parts: ['edge', 'corner'] }, { least: 3, most: 4, parts: [''] }, { least: 5, most: 5, parts: [''] }, { least: 6, most: 6, parts: [''] }, { least: 7, most: 99, parts: [''] }];
  const turnsOf = moves => moves.split(' ').filter(t => !/^[xyz]/.test(t)).length;
  const crossesAt = (list, level) => { const l = CROSSES[Math.min(level, CROSSES.length - 1)]; return list.filter(x => turnsOf(x[1]) >= l.least && turnsOf(x[1]) <= l.most); };
  // [faces, moves] of a cross as a question: a pair, or a piece of one, that the cross moves; null when it moves none that can be asked for
  function crossQuestion([start, moves], level, rand = Math.random) {
    const parts = CROSSES[Math.min(level, CROSSES.length - 1)].parts, all = ['RF', 'FL', 'LB', 'RB'].flatMap(pair => parts.map(part => ({ start, moves, pair, part, seconds: turnsOf(moves) * 0.3 })));
    const end = applyAlgorithm(start, moves), at = (f, q) => stickers(f, q.pair, 'D', q.part).join(), l = all.filter(q => at(start, q) !== at(end, q) && places(start, moves, q.pair, () => 0.5, q.part).length === 4);
    return l.length ? l[Math.floor(rand() * l.length)] : null;
  }
  // How many of the last turns are dark (through a cross: the level, at most `most`): one more after four of five right, one less after two or fewer. state: { dark, last: [1, 0, ...] }
  function next(state, ok, most = Infinity) {
    const last = [...((state && state.last) || []), ok ? 1 : 0].slice(-RECENT), dark = (state && state.dark) || 0, n = last.reduce((a, b) => a + b, 0);
    if (n >= UP && last.length >= UP) return { dark: Math.min(most, dark + 1), last: [] };
    if (last.length - n >= RECENT - DOWN) return { dark: Math.max(0, dark - 1), last: [] };
    return { dark, last };
  }
  return { pairs, stickers, only, places, questions, crossesAt, crossQuestion, turnsOf, TOP: CROSSES.length - 1, next, SIDES };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Ahead };
