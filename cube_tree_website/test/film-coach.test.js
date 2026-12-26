// What the critique says of filmed solves: the step out of line for the speed first, at most two more, nothing where nothing is; the same turns spelled another way are no faster way.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), J = f => require(path.join(__dirname, '..', 'js', f));
const { FilmCoach } = J('film-coach.js'), { Critique } = J('critique.js'), { applyAlgorithm, SOLVED_FACELETS } = J('facelet-cube.js');
const NAMES = ['cross', '1st pair', '2nd pair', '3rd pair', '4th pair', 'OLL', 'PLL'];
// a solve of even turns, 0.1 s each; stops: { step: [seconds before it, seconds in its middle] }
function solve(stops = {}, turn = 100) {
  let t = 0; const steps = NAMES.map((name, i) => { const [before = 0, inside = 0] = stops[i] || [], at = []; t += before * 1000; for (let k = 0; k < 10; k++) { if (k === 5) t += inside * 1000; at.push(t); t += turn; } return { name, toks: "R U R U R U R U R U".split(' '), at }; });
  return { steps };
}
const say = (l, better, two) => FilmCoach.points(FilmCoach.read(l), better, two), kinds = l => l.map(p => `${p.kind || ''} ${p.how}`.trim());
assert.deepStrictEqual(say([solve()]), []);
let p = say([solve({ 2: [1.2] })]); assert.deepStrictEqual(kinds(p), ['pair2 start']); assert.ok(Math.abs(p[0].loss - (1.2 - 0.05 * 8.1)) < 0.03);
assert.deepStrictEqual(kinds(say([solve({ 3: [0, 1.2] })])), ['pair3 stops']);
// the same in several pairs is one point
p = say([solve({ 1: [1.2], 2: [1.35], 4: [1], 5: [0.9] })]); assert.deepStrictEqual(p.map(x => x.kinds), [['pair1', 'pair2', 'pair4']]);
// clearly more: the later one
assert.strictEqual(say([solve({ 1: [0.9], 4: [2.2] })])[0].kind, 'pair4');
// a faster way where nothing stood still, and together with a stop
p = say([solve()], (i, k) => (k === 2 ? { lost: 0.6, toks: ['R'] } : null)); assert.deepStrictEqual(kinds(p), ['pair2 way']); assert.ok(p[0].moments[0].better);
// several solves: only what comes back; the three later pairs are one point
const N = [solve({ 1: [2] }), solve({ 5: [0.8] }), solve({ 5: [0.9] }), solve({ 5: [1] })]; p = say(N); assert.deepStrictEqual(kinds(p), ['oll start']); assert.strictEqual(p[0].n, 3); assert.strictEqual(p[0].moments[0].solve, 3);
assert.deepStrictEqual(kinds(say([1, 2, 3].map(() => solve({ 2: [1.1], 3: [1.1], 4: [1.1] })))), ['pair2 start']); assert.deepStrictEqual(say([1, 2, 3].map(() => solve({ 2: [1.1], 3: [1.1], 4: [1.1] })))[0].kinds, ['pair2', 'pair3', 'pair4']);
// what is lost before a pair, inside it and by a lockup in an alg are told apart
{ const l = say([solve({ 2: [1.3, 1.3] })]); assert.deepStrictEqual(kinds(l).sort(), ['pair2 start', 'pair2 stops']); assert.ok(l.every(x => !x.lock)); assert.ok(say([solve({ 5: [0, 1.4] })])[0].lock); }
// one step far longer than its part, without a stop
const slow = solve(); slow.steps[0].at = slow.steps[0].at.map((t, i) => i * 400); slow.steps.slice(1).forEach((s) => { s.at = s.at.map(t => t + 3000); }); assert.deepStrictEqual(kinds(say([slow])).map(k => k.split(' ')[0]), ['cross']);
// spelled another way
for (const [a, b] of [["U' r U R' U' l L' U R U' R'", "U' r U R' U' r' R U R U' R'"], ["M2 U M U2 M' U M2", "M2 U M U2 M' U M2"], ["y R U R'", "B U B'"], ["f R f'", "F S R S' F'"], ["d R", "U y' R"]]) assert.strictEqual(Critique.outer(a.split(' ')), Critique.outer(b.split(' ')), a);
assert.notStrictEqual(Critique.outer(["R", "U"]), Critique.outer(["U", "R"]));
{ const home = f => { for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) { const g = applyAlgorithm(f, `${a} ${b}`.trim()); if (g[4] === SOLVED_FACELETS[4] && g[22] === SOLVED_FACELETS[22]) return g; } return f; }; let seed = 7; const all = ['R', "r'", 'M', 'E2', "S'", 'u', "l2", 'x', "y'", 'z2', 'F', "d'", 'b', "B2", 'L', 'U', 'd2', "f'"], pick = () => all[(seed = seed * 16807 % 2147483647) % all.length], C = f => home(applyAlgorithm(SOLVED_FACELETS, f));
  for (let i = 0; i < 200; i++) { const t = Array.from({ length: 12 }, pick); assert.strictEqual(C(Critique.outer(t).replace(/([URFDLB])(\d)/g, (_, f, q) => `${f}${['', '', '2', "'"][q]} `).trim().replace(/ +/g, ' ')), C(t.join(' ')), t.join(' ')); } }
// what is said of a faster way: enough time, and fewer turns or rotations
const entry = (own, best, lost, setId) => ({ toks: own.split(' '), lost, best: { toks: best.split(' '), setId } });
assert.strictEqual(Critique.way(entry("R U R' U R U' R'", "R U2 R'", 0.1), 1), null); assert.deepStrictEqual(Critique.way(entry("y R U R' U R U' R'", "L U2 L'", 0.2), 2), { toks: ['L', 'U2', "L'"], lost: 0.4, turns: 4, rotations: 1 });
assert.strictEqual(Critique.way(entry("x2 y R U F R'", "z2 R F R'", 0.5), 1, true), null);
const film = JSON.parse(fs.readFileSync(path.join(__dirname, 'film-solves.json'), 'utf8')).map(Critique.read); assert.ok(film.every(Boolean)); assert.ok(say(film).length <= 3); assert.deepStrictEqual(film[0].steps[0].held, ["y'"]);
// (the steps of other methods are not the last layer)
assert.deepStrictEqual(['FB', 'SB', 'CMLL', 'LSE', '2x2x2', '2x2x3', 'EO', 'F2L', 'EOcross', 'ZBLL', '3rd/4th pairs'].map(FilmCoach.kindOf), ['fb', 'sb', 'cmll', 'lse', 'b222', 'b223', 'eo', 'f2l', 'cross', 'last', 'pair3']);
// corrected turns: a second guess at the turn before an alg, a move taken back with what it was made for, one more turn; a turn made once is none
{ const { corrected } = FilmCoach, on = (t) => { const l = t.split(' '); return corrected(l, l.map((_, i) => 100 * i)); };
  assert.deepStrictEqual(on("U U' R U R'"), [{ from: 0, to: 1, top: true }]); assert.deepStrictEqual(on("U U2 R U R'"), [{ from: 0, to: 1, top: true }]); assert.deepStrictEqual(on("R U U' R' U2"), [{ from: 0, to: 3, top: false }]);
  assert.deepStrictEqual(on("R U R' U R U2 R'"), []); assert.deepStrictEqual(on("M2 U U M2").map(x => [x.from, x.to]), [[2, 3]]); }
{ const s = (toks, gaps) => { let t = 0; return { name: 'OLL', toks: toks.split(' '), at: gaps.map(g => (t += g)) }; }, p = FilmCoach.points(FilmCoach.read([{ steps: [s("U U' R U R' U R U2 R'", [0, 900, 100, 100, 100, 100, 100, 100, 100])] }]));
  assert.deepStrictEqual(p.map(x => [x.how, x.count, x.moments[0].after, x.moments[0].to]), [['auf', 1, 0, 1]]); assert.ok(Math.abs(p[0].loss - 1) < .01, 'the stop before the correction belongs to it'); }
console.log('film-coach passes');
