/**
 * The PLL after an OLL alg, told before the alg: three stickers in view say whether its corners will be right, two of them swapped, or diagonal.
 * Of the six ways the corners can come out one is right and one is diagonal, so two patterns of colors tell it, and anything else is a swap.
 */
'use strict';

const SeePll = (() => {
  const RING = 'GRBO', VIEW = [18, 6, 0, 20, 8, 9, 2, 11], // (from left to right as the cube is drawn)
    KINDS = ['right', 'swap', 'diagonal'];
  const inverse = alg => alg.split(' ').filter(Boolean).reverse().map(t => (/2/.test(t) ? t.replace("'", '') : t.endsWith("'") ? t.slice(0, -1) : `${t}'`)).join(' ');
  const orders = n => (n ? orders(n - 1).flatMap(p => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])) : [[]]), ORDERS = orders(4), odd = p => p.reduce((n, x, i) => n + p.slice(i + 1).filter(y => y < x).length, 0) % 2;
  // a cube with its last layer oriented: corners and edges in these places (the two orders are both odd or both even)
  const cube = (cp, ep) => RandomStateScramble.cubieToFacelets({ cp: [...cp, 4, 5, 6, 7], co: Array(8).fill(0), ep: [...ep, 4, 5, 6, 7, 8, 9, 10, 11], eo: Array(12).fill(0) });
  function kindOf(f) { const n = [[18, 20], [9, 11], [45, 47], [36, 38]].filter(([a, b]) => f[a] === f[b]).length; return n === 4 ? 'right' : n ? 'swap' : 'diagonal'; }
  // the position from which the alg ends at f, also when it ends with the cube held another way
  const TURNS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim())), middles = f => [4, 13, 22, 31, 40, 49].map(i => f[i]).join('');
  function before(f, alg) { const end = middles(applyAlgorithm(SOLVED_FACELETS, alg)); return applyAlgorithm(f, `${TURNS.find(t => middles(applyAlgorithm(SOLVED_FACELETS, t)) === end)} ${inverse(alg)}`.trim()); }
  /** how the colors of these stickers follow each other: by how far round the cube each is from the first; '' when one has the color of the top */
  function key(f, at) { const n = at.map(i => RING.indexOf(f[i])); return n.includes(-1) ? '' : n.map(x => (x - n[0] + 4) % 4).join(''); }
  const threes = l => l.flatMap((a, i) => l.slice(i + 1).flatMap((b, j) => l.slice(i + j + 2).map(c => [a, b, c])));
  // where a sticker is: to choose three that are close together
  const SPOT = i => { const r = Math.floor(i % 9 / 3) - 1, c = i % 3 - 1; return i < 9 ? [c, 1.5, r] : i < 18 ? [1.5, -r, -c] : [c, -r, 1.5]; }, apart = (a, b) => Math.hypot(...SPOT(a).map((v, d) => v - SPOT(b)[d]));
  const known = new Map();
  /** { at: the three stickers, from left to right; right, diagonal: their patterns }, or null */
  function cues(alg) {
    if (known.has(alg)) return known.get(alg);
    const all = ORDERS.map(cp => { const f = cube(cp, odd(cp) ? [1, 0, 2, 3] : [0, 1, 2, 3]); return { f: before(f, alg), kind: kindOf(f) }; });
    const fits = threes(VIEW).map((at) => {
      const of = Object.fromEntries(KINDS.map(k => [k, new Set(all.filter(x => x.kind === k).map(x => key(x.f, at)))]));
      return !of.right.has('') && of.right.size === 1 && of.diagonal.size === 1 && ![...of.right, ...of.diagonal].some(k => of.swap.has(k)) && [...of.right][0] !== [...of.diagonal][0] ? { at, far: apart(at[0], at[1]) + apart(at[1], at[2]) + apart(at[0], at[2]) } : null;
    }).filter(Boolean).sort((a, b) => a.far - b.far)[0];
    const c = fits ? { at: fits.at, ...Object.fromEntries(['right', 'diagonal'].map(k => [k, key(all.find(x => x.kind === k).f, fits.at)])) } : null;
    known.set(alg, c);
    return c;
  }
  /** a random last layer in front of this alg: { face, kind } */
  function deal(alg, rand = Math.random) {
    const any = l => l[Math.floor(rand() * l.length)], cp = any(ORDERS), f = cube(cp, any(ORDERS.filter(p => odd(p) === odd(cp))));
    return { face: before(f, alg), kind: kindOf(f) };
  }
  /** what these three stickers say */
  const told = (f, c) => { const k = key(f, c.at); return k === c.right ? 'right' : k === c.diagonal ? 'diagonal' : 'swap'; };
  /** the colors the three would have, with the first as it is */
  const colors = (f, c, kind) => [...c[kind]].map(n => RING[(RING.indexOf(f[c.at[0]]) + +n) % 4]);
  return { KINDS, cues, deal, told, colors, kindOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SeePll };
