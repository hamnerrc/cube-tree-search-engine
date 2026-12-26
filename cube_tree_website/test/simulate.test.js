// Simulate by the clock (CubePlayer._inRhythm): as long as the solve on a fast and on a slow device, the clock from 0 to its time, no stop inside a run, one where the hands stopped.  node test/simulate.test.js
const assert = require('assert'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(js('facelet-cube.js')));
const { Rhythm: R } = require(js('rhythm.js')); let now = 0, queue = [], slow = 16; Object.defineProperty(global, 'performance', { value: { now: () => now }, configurable: true });
global.requestAnimationFrame = f => queue.push(f); global.cancelAnimationFrame = () => {};
const { CubePlayer } = require(js('pixel-cube.js')), text = "x2 y // inspection\nR U M' // cross\ny U2' R...U' // 1st pair\n(U U') R L F // oll 21", at = [[0, 60, 130, 140], [500, 560, 1300], [1360, 1420, 1490, 1540, 1900]];
const toks = text.replace(/\/\/.*$/gm, '').split(/[\s().]+/).filter(Boolean);
async function play(ms, stopAt = Infinity) {
  now = 0; queue = []; slow = ms; const cube = { setFacelets() {}, drawNow() {}, anim: null }, p = new CubePlayer(cube), seen = [], times = []; p.onClock = t => times.push(t); p.setSequence(toks, [], 0, undefined, { instant: true }); p.rhythm = () => R.filmed(text, at);
  let over = false; const end = p.play(true).then(() => { over = true; }); for (let i = 0; i < 5000 && !over; i++) { now += slow; const q = queue; queue = []; q.forEach(f => f(now)); seen.push([now, p.at.length + (p.glide ? p.glide.frac : 0), p.clock]); if (now >= stopAt) { stopAt = Infinity; p.pause(); } for (let j = 0; j < 4; j++) await null; }
  await end; while (queue.length && now < 60000) { now += slow; const q = queue; queue = []; q.forEach(f => f(now)); } return { p, seen, times, took: now, cube };
}
(async () => {
  const l = R.filmed(text, at), lead = 2 * l[0].ms + l[1].rest; assert.ok(l[0].held && l[1].held && l[0].ms >= 500, 'the cube is turned over slowly');
  for (const ms of [4, 16, 120, 400]) { const { p, times, took } = await play(ms); assert.strictEqual(p.pos, toks.length); assert.ok(Math.abs(took - (lead + l[2].ms + 1900)) <= 2 * ms + 1, `${ms} ms a picture: ${took}`); assert.strictEqual(times.find(t => t !== null), 0); assert.strictEqual(times[times.length - 1], 1.9); }
  const { seen } = await play(4), speed = t => { const i = seen.findIndex(s => s[2] !== null && s[2] * 1000 >= t); return (seen[i + 1][1] - seen[i - 1][1]) / 8; };
  assert.ok(speed(1420) > 0.5 / 65 && speed(1490) > 0.5 / 65, 'goes on from turn to turn'); assert.ok(speed(900) === 0 && speed(1700) === 0, 'stands still where the hands did');
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i][1] >= seen[i - 1][1] - 1e-9, 'never backwards');
  const { p, cube } = await play(16, lead + 60); assert.ok(!p.playing && p.pos > 0 && p.pos < toks.length && !p.glide && !cube.anim, 'stopped: the turn is finished');
  console.log('simulate passes');
})().catch((e) => { console.error(e); process.exit(1); });
