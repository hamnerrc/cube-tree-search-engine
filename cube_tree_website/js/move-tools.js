/**
 * What a written solution can be turned into (rotated, mirrored, inverted, its comments left out), line by line with the comments kept,
 * and which stickers of a cube are shown when only one part of the solve is of interest.
 */
'use strict';

const MoveTools = (() => {
  const T = typeof AlgTools !== 'undefined' ? { AlgTools, SOLVED_FACELETS, editorLines } : { ...require('./alg-tools.js'), ...require('./facelet-cube.js'), ...require('./solve-editor.js') };
  const A = T.AlgTools, amount = t => (/2/.test(t) ? 2 : /3'$/.test(t) ? 1 : /3$|'$/.test(t) ? 3 : 1), name = (l, n) => l + ['', '', '2', "'"][((n % 4) + 4) % 4];
  // where a turn of the cube takes each face
  const TO = { x: { U: 'B', B: 'D', D: 'F', F: 'U', R: 'R', L: 'L' }, y: { F: 'L', L: 'B', B: 'R', R: 'F', U: 'U', D: 'D' }, z: { U: 'R', R: 'D', D: 'L', L: 'U', F: 'F', B: 'B' } };
  // the slices and the cube itself turn with one of the faces
  const WITH = { M: 'L', E: 'D', S: 'F', x: 'R', y: 'U', z: 'F' }, SLICE = { L: ['M', 1], R: ['M', -1], D: ['E', 1], U: ['E', -1], F: ['S', 1], B: ['S', -1] }, CUBE = { R: ['x', 1], L: ['x', -1], U: ['y', 1], D: ['y', -1], F: ['z', 1], B: ['z', -1] };
  // the same move on a cube turned by r
  function turnMove(t, r) {
    const l = t[0], to = TO[r], n = amount(t);
    if (WITH[l]) { const [s, sign] = ('xyz'.includes(l) ? CUBE : SLICE)[to[WITH[l]]]; return name(s, n * sign); }
    const f = to[l.toUpperCase()];
    return name(l === l.toUpperCase() ? f : f.toLowerCase(), n);
  }
  // front and back swapped
  const mirrorFront = (t) => { const l = t[0], n = amount(t); return 'Sz'.includes(l) ? name(l, n) : name({ F: 'B', B: 'F', f: 'b', b: 'f' }[l] || l, -n); };
  const isTurn = t => /^[xyz]/.test(t);
  // turns of the cube in a row as one or two
  const HOLDS = ['', ...['x', 'y', 'z'].flatMap(a => [a, `${a}2`, `${a}'`])], PAIRS = [...HOLDS, ...HOLDS.slice(1).flatMap(a => HOLDS.slice(1).filter(b => b[0] !== a[0]).map(b => `${a} ${b}`))].map(p => p.split(' ').filter(Boolean));
  const ID = Array.from({ length: 54 }, (_, i) => String.fromCharCode(256 + i)).join('');
  let ends = null;
  function shortTurns(toks) {
    const end = l => [...A.act(ID, l)].join('');
    if (!ends) { ends = new Map(); for (const p of PAIRS) if (!ends.has(end(p))) ends.set(end(p), p); }
    return ends.get(end(toks));
  }
  // the lines of a text as [tokens, comment]; what is no move stays as it is
  const lines = text => T.editorLines(text).map(l => ({ toks: l.tokens.map(t => (t.valid ? A.clean(t.tok)[0] : t.tok)), ok: l.tokens.map(t => t.valid), note: l.comment }));
  const write = list => list.map(({ toks, note }) => [toks.join(' '), note === null ? '' : `// ${note}`].filter(Boolean).join(' ')).join('\n');
  const each = (text, f) => lines(text).map(l => ({ ...l, toks: l.toks.map((t, i) => (l.ok[i] ? f(t) : t)) }));

  /** the cube turned by r (x, y or z) before the first move, and every move as it is done from there */
  function rotate(text, r) {
    const list = each(text, t => turnMove(t, r)), first = list.find(l => l.toks.length);
    if (!first) return text;
    let n = 0; while (n < first.toks.length && isTurn(first.toks[n])) n++;
    first.toks = [...shortTurns([r, ...first.toks.slice(0, n)]), ...first.toks.slice(n)];
    return write(list.filter(l => l.toks.length || l.note !== 'inspection'));
  }
  /** plane 'M': left and right swapped, 'S': front and back */
  const mirror = (text, plane) => write(each(text, plane === 'S' ? mirrorFront : t => A.mirrorAlg(t)));
  function invert(text) {
    const list = lines(text), back = l => ({ ...l, toks: A.inverse(l.toks) });
    while (list.length && !list[list.length - 1].toks.length && list[list.length - 1].note === null) list.pop();
    return write(list.reverse().map(back));
  }
  const bare = text => write(lines(text).map(l => ({ ...l, note: null })).filter(l => l.toks.length));

  // ---- parts of the cube ----
  const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  const S = T.SOLVED_FACELETS, centre = i => S[Math.floor(i / 9) * 9 + 4], coloursOf = p => p.map(i => S[i]), OPPOSITE = { W: 'Y', Y: 'W', R: 'O', O: 'R', G: 'B', B: 'G' };
  const PARTS = ['all', 'cross', 'f2l', 'oll', 'pll', 'coll', 'f2b', 'cmll', 'centres', 'edges'];
  /** the solved cube with only that part in colour (X: grey). down: the colour of the cross or of the bottom of the blocks; side: of the left block */
  function only(part, down = 'W', side = 'O') {
    if (part === 'all' || !PARTS.includes(part)) return S;
    const up = OPPOSITE[down], out = Array(54).fill('X'), show = l => l.forEach((i) => { out[i] = S[i]; });
    for (let i = 4; i < 54; i += 9) show([i]);
    const has = (p, c) => coloursOf(p).includes(c), top = p => has(p, up), ups = p => p.filter(i => S[i] === up);
    for (const p of EDGES) {
      if (part === 'edges' || (part === 'cross' && has(p, down)) || (part === 'f2l' && !top(p)) || (part === 'pll' && top(p))
        || (part === 'f2b' && !top(p) && (has(p, side) || has(p, OPPOSITE[side])))) show(p);
      else if (part === 'oll' || part === 'coll') show(ups(p));
    }
    for (const p of CORNERS) {
      if (((part === 'f2l' || part === 'f2b') && !top(p)) || (['pll', 'coll', 'cmll'].includes(part) && top(p))) show(p);
      else if (part === 'oll') show(ups(p));
    }
    return out.join('');
  }
  // the colours whose cross is in on this cube
  function crossesOf(f) {
    const at = i => f[Math.floor(i / 9) * 9 + 4], n = {};
    for (const p of EDGES) if (p.every(i => f[i] === at(i))) for (const i of p) n[f[i]] = (n[f[i]] || 0) + 1;
    return Object.keys(n).filter(c => n[c] === 4);
  }
  // as it is held: the colours at the bottom and at the left of the front left corner
  const blocksOf = f => ({ down: f[27], side: f[44] });
  return { rotate, mirror, invert, bare, only, crossesOf, blocksOf, PARTS };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { MoveTools };
