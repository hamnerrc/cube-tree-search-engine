// what a written solve is told: node test/solve-coach.test.js
const assert = require('assert'), { SolveCoach: C } = require('../js/solve-coach.js'), T = s => s.split(' ');
assert.strictEqual(C.factor(3, 4, 0), 3); assert.strictEqual(C.factor(3, 4, 8), 2, 'faster than usual: turned faster'); assert.strictEqual(C.factor(3, 4, 14), 3, 'slower than usual: it stood still'); assert.strictEqual(C.factor(0, 4, 14), 3.5, 'the average not known: from the time'); assert.strictEqual(C.factor(0, 4, 0), 1);
assert.deepStrictEqual(C.again(T("U2' U2 R U R'")), [{ moves: ["U2'", 'U2'], over: 2 }]); assert.deepStrictEqual(C.again(T("y2' y' U R")), [{ moves: ["y2'", "y'"], over: 1 }]); assert.deepStrictEqual(C.again(T("R U R' U' r R D D L' L' x")), [], 'D D is a D2 with two flicks'); assert.deepStrictEqual(C.again(T("U U'")), [{ moves: ['U', "U'"], over: 2 }]);
const step = (label, kind, s) => ({ label, kind, toks: T(s) }), entry = (toks, best, lost) => ({ toks: T(toks), best: best && { toks: T(best) }, lost }), say = o => C.points({ seconds: e => e.lost, t: 13, ...o }).map(p => p.how);
const steps = [step('cross', 'cross', 'x2 R D F'), step('1st pair', 'pair1', "y U R U' R'"), step('oll 38', 'oll', Array(30).fill("R U").join(' '))];
// nothing faster, but the clock says more than the moves: that is said (12.92 s for moves that take 10.5)
assert.deepStrictEqual(say({ steps: steps.slice(0, 2), entries: [null, null], estimate: 10.5, result: 12.92 }), ['rest']); assert.deepStrictEqual(say({ steps: steps.slice(0, 2), entries: [], estimate: 10.5, result: 10.8 }), []);
// an alg that went wrong is told as that, before a pair that is a little slow; what is small is not told
assert.deepStrictEqual(say({ steps, entries: [null, entry("y U R U' R'", "U L' U' L", 0.6), entry(steps[2].toks.join(' '), "R U R' U R U2 R'", 5)] }), ['wrong', 'way']); assert.deepStrictEqual(say({ steps, entries: [null, entry("y U R U' R'", "U L' U' L", 0.2)] }), []);
const w = C.points({ steps, entries: [null, entry("y U R U' R'", "U L' U' L", 0.6)], seconds: e => e.lost, t: 13 })[0]; assert.deepStrictEqual([w.turns, w.rotations, C.tipOf(w)], [0, 1, 'slots']);
assert.deepStrictEqual(say({ steps: [step('cross', 'cross', 'x2 y R D'), step('1st pair', 'pair1', "y U y' R y U"), step('2nd pair', 'pair2', "y' R y U2' U2")], entries: [], t: 11 }), ['rotations', 'again'], 'how the cube is picked up is no rotation');
assert.deepStrictEqual(say({ steps: [step('cross', 'cross', "R D' D F")], entries: [], t: 11 }), ['again']); assert.deepStrictEqual(say({ steps: [step('cross', 'cross', "R D' D F")], entries: [], t: 4.5 }), [], 'not to a pro');
assert.strictEqual(C.cancels(T("y' R U' R'"), T("R U R' y R' F")), 3); assert.strictEqual(C.cancels(T("R U2'"), T('U2 R')), 1); assert.strictEqual(C.cancels(T("R U R'"), T("U R U'")), 0);
console.log('solve-coach passes');
