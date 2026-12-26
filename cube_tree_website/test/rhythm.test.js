// The cube that plays like hands (js/rhythm.js, CubePlayer.rhythm): the moves add up to the time shown, and playing takes as long.
const assert = require('assert'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(js('facelet-cube.js')), require(js('script.js')), require(js('time-model.js')), require(js('solve-time.js')), require(js('alg-tools.js')));
const { Rhythm } = require(js('rhythm.js')), near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a.toFixed(3)}, not ${b.toFixed(3)}`);
const T = "R U R' U' R' F R2 U' R' U' R U R' F'".split(' '), A = "R' F R' B2 R F' R' B2 R2".split(' ');
for (const hand of ['2h', 'oh']) for (const a of [T, A]) { const l = Rhythm.turns([{ moves: a.join(' '), seconds: 1.5 }], hand); assert.strictEqual(l.length, a.length); near(Rhythm.total(l), 1.5, 1e-9, 'an alg'); assert.ok(l.every(x => x.ms > 0)); }
const l = Rhythm.turns([{ moves: 'U' }, { moves: A.join(' '), seconds: 1 }, { moves: '' }], '2h', 2).slice(1); assert.ok(l[3].ms > 2 * l[4].ms, 'B2 takes its regrip');
const sets = [{ name: 'OLL', n: 57 }, { name: 'PLL', n: 21 }], steps = [['', 'inspection'], ["D' R F2 D", 'cross'], ["U R U' R'", '1st pair'], ["y' R U R' U' R U R'", '2nd pair'], ["R U R' U R U2 R'", 'oll 27'], [T.join(' '), 'pll t'], ['U', 'auf']].map(([moves, label]) => ({ moves, label }));
for (const hand of ['2h', 'oh']) for (const f of [1, 2.6]) {
  const r = Rhythm.solve(steps, sets, hand, f), whole = SolveTime.of(steps, sets, hand);
  assert.strictEqual(r.length, steps.reduce((n, s) => n + s.moves.split(' ').filter(Boolean).length, 0));
  near(Rhythm.total(r), whole.seconds * f, 0.03 * f * whole.seconds, `a ${hand} solve`);
  near(whole.turns.concat(whole.waits).reduce((a, b) => a + b, 0), whole.seconds, 1e-9, 'its parts');
}
// the other hand: the mirrored moves in the same times; the cube turned in the hands first
const other = steps.map(s => ({ ...s, moves: AlgTools.mirrorAlg(s.moves) }));
assert.deepStrictEqual(Rhythm.solve(other, sets, '2hm', 2), Rhythm.solve(steps, sets, '2h', 2));
const held = Rhythm.solve([{ moves: 'x2 y', label: '' }, ...steps.slice(1)], sets, '2h', 2);
assert.deepStrictEqual(held.slice(2), Rhythm.solve(steps, sets, '2h', 2)); assert.ok(held[0].ms > 0 && held[1].ms > 0);
// played by a cube that is only counted
global.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 16); global.cancelAnimationFrame = clearTimeout;
const { CubePlayer } = require(js('pixel-cube.js'));
(async () => {
  const p = new CubePlayer({ setFacelets() {}, drawNow() {}, anim: null });
  p.setSequence(T, [], 0, undefined, { instant: true });
  const beat = Rhythm.turns([{ moves: T.join(' '), seconds: 1.2 }], '2h'); beat[5].wait = 300; beat[0].wait = 900; p.rhythm = () => beat;
  // (the clock runs before the first turn too)
  const t = performance.now(); await p.play(true); const took = (performance.now() - t) / 1000;
  assert.strictEqual(p.pos, T.length); near(took, 2.4, 0.15, 'played');
  p.speed = 2; await p.seek(0, false); const u = performance.now(); await p.play(true); near((performance.now() - u) / 1000, 1.2, 0.12, 'twice as fast');
  console.log(`rhythm passes: 2.40 s played in ${took.toFixed(2)} s`);
})().catch((e) => { console.error(e); process.exit(1); });
