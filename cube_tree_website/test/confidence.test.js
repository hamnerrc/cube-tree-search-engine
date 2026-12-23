// confidence.js against drawing the errors at random.   node test/confidence.test.js
const assert = require('assert'), { Confidence } = require('../js/confidence.js'), S = Confidence.SIGMA['2h'];
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
for (const l of [[0.6], [0.6, 0.6], [0.6, 0.7], [0.6, 0.62, 0.65, 0.9], Array.from({ length: 20 }, (_, i) => 0.5 + i * 0.02)]) {
  const p = Confidence.chances(l), n = 60000, won = l.map(() => 0);
  for (let i = 0; i < n; i++) { let b = 0, least = Infinity; l.forEach((t, k) => { const x = t + S * normal(); if (x < least) { least = x; b = k; } }); won[b]++; }
  assert.ok(Math.abs(p.reduce((a, b) => a + b) - 1) < 0.002, `${p}`); l.forEach((_, k) => assert.ok(Math.abs(p[k] - won[k] / n) < 0.012, `${k} of ${l}: ${p[k]} and ${won[k] / n}`));
}
assert.strictEqual(Confidence.chances([0.6, 0.7], 'oh'), null); assert.ok(Confidence.chances([0.5, 1.5])[0] > 0.9999);
console.log('confidence passes');
