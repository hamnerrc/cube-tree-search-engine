// Habits over many filmed solves: planted ones are found with what they cost, a solver without them gets none, nor one with only a few solves.
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '..', 'js', f)), { FilmHabits: H } = J('film-habits.js'), { FilmCoach: C } = J('film-coach.js');
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, NAMES = ['cross', '1st pair', '2nd pair', '3rd pair', '4th pair', 'OLL', 'PLL'], MOVES = ['R', 'U', "R'", "U'", 'F', 'R2', "L'", 'U2'], model = toks => toks.map(t => (/^[xyz]/.test(t) ? 0 : 100));
/** n solves of 56 turns, 0.12 s each with a little chance; slow: { move: ms more }; spin: chance of a rotation before a pair, which costs `wait` s; hasty: some pairs fast, then a stop of so many s */
function solves(n, { slow = {}, spin = 0, wait = 0, hasty = 0 } = {}) {
  return Array.from({ length: n }, () => {
    let t = 0, late = 0;
    return { steps: NAMES.map((name, i) => {
      const later = i >= 2 && i <= 4, turned = later && rnd() < spin, fast = hasty && i >= 1 && i <= 4 && rnd() < 0.5, at = []; t += 1000 * (0.05 + 0.1 * rnd() + (turned ? wait : 0) + late); late = fast ? hasty : 0;
      const toks = []; while (toks.length < 8) { const m = MOVES[Math.floor(rnd() * MOVES.length)]; if (!toks.length || toks[toks.length - 1][0] !== m[0]) toks.push(m); } toks.forEach((m, k) => { t += k ? (fast ? 80 : 120) + 30 * (rnd() - 0.5) + (slow[m] || 0) : 0; at.push(t); });
      return { name, toks, held: turned ? ["y'"] : [], at };
    }) };
  });
}
const find = l => H.of(l, C.read(l), model), only = (l, how) => { const x = find(l).filter(h => h.loss >= 0.2); assert.deepStrictEqual(x.map(h => h.how), [how], JSON.stringify(x.map(h => [h.how, h.move, h.loss]))); return x[0]; };
for (let i = 0; i < 20; i++) assert.deepStrictEqual(find(solves(12)).filter(h => h.loss >= 0.2), [], 'nothing planted');
{ const h = only(solves(12, { slow: { F: 100 } }), 'turn'); assert.strictEqual(h.move, 'F'); assert.ok(h.each - h.usual > 0.06 && h.each - h.usual < 0.13 && h.loss > 0.3 && h.loss < 0.9, JSON.stringify(h)); }
// (R is a little slower on everybody's film: no habit of this solver)
for (let i = 0; i < 10; i++) assert.deepStrictEqual(find(solves(24, { slow: { R: 15, "R'": 15, R2: 15 } })).filter(h => h.loss >= 0.2), []);
{ const h = only(solves(15, { slow: { U: 50, "U'": 50, U2: 50 } }), 'turn'); assert.strictEqual(h.move, 'U', 'all of them, not one kind'); assert.ok(h.count > 10); }
{ const h = only(solves(12, { spin: 0.6, wait: 0.3 }), 'held'); assert.ok(h.each > 0.25 && h.each < 0.35 && h.count > 1.2 && h.count < 2.4); }
{ const h = only(solves(12, { hasty: 0.6 }), 'rush'); assert.ok(h.stop > 0.45 && h.stop < 0.7 && h.won > 0.2 && h.won < 0.4); }
assert.deepStrictEqual(find(solves(4, { slow: { F: 200 }, spin: 1, wait: 1 })), []);
// in line with the steps: the dearest first, at most three, the rest kept apart
{ const l = solves(12, { slow: { F: 200 } }), rest = [], p = C.points(C.read(l), () => null, true, find(l), rest); assert.strictEqual(p[0].how, 'turn'); assert.ok(p.length <= 3); }
console.log('film-habits passes');
