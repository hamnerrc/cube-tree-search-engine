// The rule for bad edges (js/bad-edges.js) against turned cubes: turns without quarter turns of F and B never make or mend one, each of those changes four.
//   node test/bad-edges.test.js
const assert = require('assert'), { SOLVED_FACELETS, applyAlgorithm } = require('../js/facelet-cube.js');
Object.assign(globalThis, require('../js/random-state-scramble.js')); const { BadEdges: B } = require('../js/bad-edges.js');
let seed = 5; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = l => l[Math.floor(rand() * l.length)];
const KEEP = ['U', "U'", 'U2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'R', "R'", 'R2', 'F2', 'B2'], home = (f, p) => B.EDGES[p].map(i => f[i]).sort().join('');
for (let n = 0; n < 400; n++) {
  let f = SOLVED_FACELETS, flipped = new Set();
  for (let k = 0; k < 30; k++) {
    const m = rand() < 0.25 ? any(['F', "F'", 'B', "B'"]) : any(KEEP), was = f; f = applyAlgorithm(f, m);
    if (!KEEP.includes(m)) for (const p of B.EDGES.keys()) if (B.EDGES[p].every(i => 'FB'.includes(m[0]) && B.EDGES.some(e => e.includes(i)))) { /* the four edges of that face, by what moved */ const h = home(f, p); if (home(was, p) !== h) flipped.has(h) ? flipped.delete(h) : flipped.add(h); }
    assert.deepStrictEqual(B.bad(f).map(p => home(f, p)).sort(), [...flipped].sort(), m);
  }
}
for (const kind of Object.keys(B.KINDS)) {
  const met = new Map(); for (let n = 0; n < 3000; n++) {
    const f = B.deal(kind, rand), c = RandomStateScramble.faceletsToCubie(f), bad = B.bad(f, kind); assert.ok(bad.length && bad.length % 2 === 0); met.set(bad.length, (met.get(bad.length) || 0) + 1);
    assert.deepStrictEqual(bad, c.eo.flatMap((o, p) => (o ? [p] : [])), 'as the solver counts them'); for (const p of B.EDGES.keys()) if (!B.KINDS[kind].edges.includes(p)) assert.deepStrictEqual(B.EDGES[p].map(i => f[i]), B.EDGES[p].map(i => SOLVED_FACELETS[i]));
    if (n < 30) assert.strictEqual(applyAlgorithm(SOLVED_FACELETS, RandomStateScramble.scrambleTo(f)), f, 'can be reached'); assert.deepStrictEqual(B.check(f, kind, bad), { missed: [], wrong: [] });
  }
  console.log(kind, [...met].sort((a, b) => a[0] - b[0]).map(([k, n]) => `${k}: ${(n / 30).toFixed(0)}%`).join(', '));
}
