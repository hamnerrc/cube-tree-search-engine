// Measured hands: the costs against the time model, the shares against the lists, known hands found again from noisy times, usual hands left alone, the order of algs.
const assert = require('assert'), fs = require('fs'), path = require('path'), J = f => require(path.join(__dirname, '..', 'js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'));
const { Hands } = J('hands.js'), { TimeModel } = J('time-model.js'), sum = o => Object.values(o).reduce((a, b) => a + b, 0), out = [];
for (const h of ['2h', 'oh']) {
  // a round of each trigger as the model times it
  for (const [x, moves] of Hands.TRIGGERS[h]) { const n = k => TimeModel.seconds(Array(k).fill(moves).join(' '), h, true), t = (n(6) - n(2)) / 4, c = sum(Hands.parts(moves, h)); assert.ok(Math.abs(c / t - 1) < 0.03, `${h} ${x}: ${c.toFixed(3)} for ${t.toFixed(3)}`); }
  // what the average has in it
  const s = {}; let n = 0;
  for (const set of ['oll', 'pll']) for (const c of JSON.parse(fs.readFileSync(path.join(__dirname, `../data/algs/${set}/all.${h}.json`), 'utf8')).c) { if (!c[2][0]) continue; const p = Hands.parts(c[2][0][0], h), t = sum(p); for (const k in p) s[k] = (s[k] || 0) + p[k] / t; n++; }
  for (const k of Hands.KINDS) assert.ok(Math.abs((s[k] || 0) / n - Hands.TYPICAL[h][k]) < 0.02, `${h} ${k}: ${(s[k] || 0) / n}`);
  // hands that are known: times of them, 4% apart from go to go
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand());
  const goes = (k, off) => { const l = []; for (let x; (x = Hands.next(l, h));) { const p = Hands.parts(x[1], h); l.push({ x: x[0], s: (0.45 + 2.2 * x[2] * Object.entries(p).reduce((a, [i, v]) => a + v * (k[i] || 1), 0)) * (1 + off * gauss()) }); } return l; };
  const exact = Hands.fit(goes({ M: 1.5, B: 1.4, D: 0.8 }, 0), h); assert.ok(Math.abs(exact.pace - 2.2) < 1e-6 && Math.abs(exact.tap - 0.45) < 1e-6); if (h === '2h') assert.ok(Math.abs(exact.seen.M[0] - 1.5) < 1e-6);
  let wrong = 0, found = 0, far = 0; const N = 300;
  for (let i = 0; i < N; i++) { const a = Hands.fit(goes({}, 0.04), h), b = Hands.fit(goes({ B: 1.6 }, 0.04), h); wrong += Object.keys(a.k).length; if (b.k.B) { found++; far += Math.abs(b.k.B - 1.6); } }
  out.push(`${h}: usual hands, a kind called different by mistake ${(100 * wrong / N / (Hands.TRIGGERS[h].length - 2)).toFixed(1)}%; back turns 1.6 found ${Math.round(100 * found / N)}%, ${(far / found).toFixed(2)} off`);
  { let n = 0; for (let i = 0; i < N; i++) { const l = goes({ B: 1.6 }, 0.04); l[Math.floor(rand() * l.length)].s *= 1.8; if (Hands.fit(l, h).k.B) n++; } out.push(`with one go gone wrong ${Math.round(100 * n / N)}%`); assert.ok(n / N > 0.7, out[out.length - 1]); }
  assert.ok(wrong / N / (Hands.TRIGGERS[h].length - 2) < 0.08, out[out.length - 1]); assert.ok(found / N > 0.7, out[out.length - 1]);
}
// each once, then each again; one taken out comes again
{ const l = [], T = Hands.TRIGGERS['2h']; for (let i = 0; i < T.length + 1; i++) l.push({ x: Hands.next(l, '2h')[0], s: 1 }); assert.deepStrictEqual(l.map(g => g.x), [...T.map(t => t[0]), T[0][0]]); l[3].out = 1; assert.strictEqual(Hands.next(l, '2h')[0], T[3][0]); }
// the mirrored hand: its right side is the left one's
assert.deepStrictEqual(Hands.parts("R U R'", '2hm'), Hands.parts("L U L'", '2h'));
{ const k = { M: 1.5 }, a = { alg: "M' U2 M U2", cs: 100, cost: 110 }, b = { alg: "R U R' U'", cs: 105, cost: 115 }, x = Hands.own(a, '2h', k), y = Hands.own(b, '2h', k);
  assert.ok(x.cost > y.cost && x.model === 110 && y.cs < 105 && x.cost - x.cs === 10); assert.strictEqual(Hands.own(a, '2h', null), a); assert.strictEqual(Hands.version('2h'), 0); }
console.log(`hands pass; ${out.join('; ')}`);
