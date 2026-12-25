/**
 * What a written solve shows of its solver's habits: moves, rotations, how the pairs go in, how much each part takes.
 * Read off the cube after every line, whatever the lines are called. The pros' averages (data/train/pros.json) are counted with this too.
 */
'use strict';

const SolveStats = (() => {
  // the 24 ways to hold the cube
  const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim()));
  // the pieces by their stickers, the cube held with the part in question below or on the left
  const EDGES = { DF: [28, 25], DR: [32, 16], DB: [34, 52], DL: [30, 43] }, CENTER = { D: 31, F: 22, R: 13, B: 49, L: 40, U: 4 };
  const SLOTS = { FR: [[23, 'F'], [12, 'R'], [29, 'D'], [26, 'F'], [15, 'R']], FL: [[21, 'F'], [41, 'L'], [27, 'D'], [24, 'F'], [44, 'L']], BL: [[50, 'B'], [39, 'L'], [33, 'D'], [53, 'B'], [42, 'L']], BR: [[48, 'B'], [14, 'R'], [35, 'D'], [51, 'B'], [17, 'R']] };
  const turn = (f, h) => (h ? applyAlgorithm(f, h) : f);
  // the hold with a cross below that has the most pairs in: { hold, slots: the pairs in, by their two colors }, null without a cross
  function cross(f) {
    let best = null;
    for (const hold of ['', 'x2', 'x', "x'", 'z', "z'"]) {
      const g = turn(f, hold), c = k => g[CENTER[k]];
      if (!Object.entries(EDGES).every(([e, [a, b]]) => g[a] === c('D') && g[b] === c(e[1]))) continue;
      const slots = Object.entries(SLOTS).filter(([, l]) => l.every(([x, k]) => g[x] === c(k))).map(([s]) => ({ s, id: [...s].map(c).sort().join('') }));
      if (!best || slots.length > best.slots.length) best = { hold, slots };
    }
    return best;
  }
  const oneColor = (g, l) => l.every(x => g[x] === g[l[0]]);
  // Roux: a 1x2x3 block with its side's center on the left; the same on the right as well; and the corners above them
  const LEFT = [[40, 39, 41, 42, 43, 44], [27, 30, 33], [21, 24], [50, 53]], RIGHT = [[13, 12, 14, 15, 16, 17], [29, 32, 35], [23, 26], [48, 51]];
  const blocks = (f) => {
    let n = 0;
    for (const h of HOLDS) {
      const g = turn(f, h);
      if (!LEFT.every(l => oneColor(g, l))) continue;
      const both = RIGHT.every(l => oneColor(g, l)) && g[27] === g[29] && g[21] === g[23] && g[50] === g[48];
      n = Math.max(n, !both ? 1 : ['', 'U', 'U2', "U'"].some((u) => { const t = turn(g, u); return oneColor(t, [0, 2, 6, 8]) && [[36, 38, 40], [9, 11, 13], [18, 20, 21], [45, 47, 48]].every(l => oneColor(t, l)); }) ? 3 : 2);
    }
    return n;
  };
  const solved = f => [0, 1, 2, 3, 4, 5].every(k => oneColor(f, [...Array(9).keys()].map(i => 9 * k + i)));
  const isTurn = t => /^[A-Za-w]/.test(t) && !/^[xyz]/.test(t);
  /**
   * scramble: its moves; lines: the solve's, each a list of moves; way: 'cross' or 'blocks' where the method is known. null: it does not end solved.
   * { moves, rotations (after the first turn), slices } and what fits the way it was solved:
   *   by a cross: { way: 'cross', first: moves of the cross, with: pairs that came with it, pair: moves a pair, back: share of the pairs that went in behind, last: moves of the last layer, lines: how many parts it took }
   *   by two blocks: { way: 'blocks', block1, block2, corners, edges: moves of each part }
   */
  function of({ scramble, lines, way = '' }) {
    let f = turn(SOLVED_FACELETS, scramble), moves = 0, rotations = 0, slices = 0;
    const at = [], seen = [];
    for (const toks of lines) {
      for (const t of toks) { if (isTurn(t)) { moves++; if (/^[MES]/.test(t)) slices++; } else if (moves) rotations++; }
      if (!toks.length) continue;
      f = applyAlgorithm(f, toks.join(' '));
      at.push(moves); seen.push(f);
    }
    if (!seen.length || !solved(f)) return null;
    const out = { moves, rotations, slices };
    // (in a Roux solve a cross comes and goes on a side after the first block; pairs written with turns of the next one open the cross for a line)
    const X = seen.map(cross), start = X.findIndex(Boolean), stays = X.reduce((n, x, i) => (x ? n : i + 1), 0), full = X.findIndex(x => x && x.slots.length === 4);
    const B = seen.map(blocks), one = B.findIndex(b => b >= 1), two = B.findIndex(b => b >= 2), three = B.findIndex(b => b >= 3), pairs = full >= 0 ? full - start : 0;
    if (way !== 'cross' && two >= 0 && (way === 'blocks' || (stays > two && (start < 0 || one < start)))) return { ...out, way: 'blocks', ...(two > one ? { block1: at[one], block2: at[two] - at[one] } : {}), ...(three >= 0 && three < seen.length - 1 ? { corners: at[three] - at[two], edges: moves - at[three] } : {}) };
    if (start < 0 || full < 0 || (pairs < 1 && X[start].slots.length < 4)) return out;
    const has = new Set(X[start].slots.map(s => s.id)); let back = 0, front = 0;
    for (let i = start + 1; i <= full; i++) if (X[i]) for (const s of X[i].slots) if (!has.has(s.id)) { has.add(s.id); if (!X[i].hold) { if (s.s[0] === 'B') back++; else front++; } }
    const later = 4 - X[start].slots.length;
    return { ...out, way: 'cross', first: at[start], with: X[start].slots.length, ...(later ? { pair: (at[full] - at[start]) / later } : {}), ...(back + front ? { back: back / (back + front) } : {}), last: moves - at[full], lines: seen.length };
  }
  // the averages of a list of these: { n, key: [mean, spread (standard deviation), how many had it] }
  function mean(list) {
    const out = { n: list.length };
    for (const key of ['moves', 'rotations', 'slices', 'first', 'with', 'pair', 'back', 'last', 'block1', 'block2', 'corners', 'edges']) {
      const l = list.map(x => x[key]).filter(x => typeof x === 'number');
      if (!l.length) continue;
      const m = l.reduce((a, b) => a + b, 0) / l.length;
      out[key] = [m, Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length), l.length];
    }
    return out;
  }
  return { of, mean };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveStats };
