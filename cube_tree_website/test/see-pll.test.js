// The PLL told before the OLL alg (js/see-pll.js): every listed alg of OLL and OCLL, both hands: three stickers in view are enough, they are right on turned cubes, and two are not enough.
//   node test/see-pll.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'); Object.assign(globalThis, require('../js/facelet-cube.js')); Object.assign(globalThis, require('../js/random-state-scramble.js'));
const { SeePll: P } = require('../js/see-pll.js'), read = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../data/algs', f), 'utf8')); let seed = 9; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const ROT = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim()));
let n = 0; const far = {}, met = {};
for (const set of ['oll', 'ocll']) for (const hand of ['2h', 'oh']) for (const [i, x] of read(`${set}/all.${hand}.json`).c.entries()) for (const [k, a] of x[2].slice(0, 6).entries()) {
  const alg = a[0], c = P.cues(alg); n++; assert.ok(c, `${alg}: no three stickers`);
  far[c.at.join()] = (far[c.at.join()] || 0) + 1;
  for (let j = 0; j < 60; j++) {
    const d = P.deal(alg, rand), end = applyAlgorithm(d.face, alg); met[d.kind] = (met[d.kind] || 0) + 1;
    const mid = [4, 13, 22, 31, 40, 49], home = applyAlgorithm(end, ROT.find(r => mid.every(m => applyAlgorithm(end, r)[m] === SOLVED_FACELETS[m]))); assert.ok([...home.slice(0, 9)].every(y => y === home[4]), 'oriented after it'); assert.strictEqual(P.kindOf(home), d.kind); assert.strictEqual(P.told(d.face, c), d.kind, `${alg}`);
    if (d.kind !== 'swap') assert.deepStrictEqual(P.colors(d.face, c, d.kind), c.at.map(y => d.face[y]));
  }
  // with one of them left out it can't be told
  for (let out = 0; out < 3; out++) { const seen = new Map(); let same = false; for (let j = 0; j < 400 && !same; j++) { const d = P.deal(alg, rand), l = c.at.filter((_, y) => y !== out).map(y => 'GRBO'.indexOf(d.face[y])), key = (l[1] - l[0] + 4) % 4; same = seen.has(key) && seen.get(key) !== d.kind; seen.set(key, d.kind); } assert.ok(same, `${alg}: sticker ${c.at[out]} isn't needed`); }
}
console.log(`${n} algs; stickers: ${Object.entries(far).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}: ${v}`).join('  ')}; ${JSON.stringify(met)}`);
