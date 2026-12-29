// The method of a solve and its steps, told from the turns alone.
'use strict';
const assert = require('assert'), { FilmSolve } = require('../js/film-solve.js'), { FilmWrite } = require('../js/film-write.js'), { applyAlgorithm, SOLVED_FACELETS } = require('../js/facelet-cube.js');
const back = alg => alg.split(/\s+/).reverse().map(t => (t.endsWith("'") ? t.slice(0, -1) : t.endsWith('2') ? t : `${t}'`)).join(' ');
// solves made up from their end: the cube is what the turns taken back leave
const of = (...steps) => { const all = steps.join(' '), cube = applyAlgorithm(SOLVED_FACELETS, back(all)), start = [...cube].map(c => 'URFDLB'[Math.floor(SOLVED_FACELETS.indexOf(c) / 9)]).join(''); return { x: { start, turns: FilmWrite.turns(all.split(' ')) }, ends: steps.map((_, i) => FilmWrite.turns(steps.slice(0, i + 1).join(' ').split(' ')).length) }; };
const names = r => r && r.out.map(s => s.name);
{ const { x, ends } = of("F' L2 D B' L D'", "R2 U' R U M' U2 M R' U R", "R U R' U' R' F R2 U' R' U' R U R' F'", "U M' U2 M U2 M2 U2 M2"), r = FilmSolve.methodOf(x); assert.strictEqual(r.id, 'Roux'); assert.deepStrictEqual(names(r).slice(-2), ['CMLL', 'LSE']); assert.strictEqual(r.out[r.out.length - 1].from, ends[2]); }
{ const { x, ends } = of("F L' D2 B U F2 D' R B", "R U' R' U L U L'", "U2 R' U' R U R' U' R", "U L' U L U' L' U' L", "U R U R' U2 R U' R'", "R U2 R' U' R U R' U' R U' R'"), r = FilmSolve.methodOf(x); assert.strictEqual(r.id, 'ZZ'); assert.match(r.out[0].name, /^EO/); assert.ok(names(r).includes('4th pair')); assert.ok(r.out.some(s => s.to === ends[4])); assert.strictEqual(names(r).pop(), 'ZBLL'); }
{ const { x } = of("R' F D2 L B' D", "U R U' R' U F' U' F", "U' R' U R U R' U' R", "U2 L U' L' U' L U L'", "U' L' U L F' L F L'", "F R U R' U' F'", "R U R' U' R' F R2 U' R' U' R U R' F'"); assert.strictEqual(FilmSolve.methodOf(x), null); assert.strictEqual(FilmSolve.steps(x.start, x.turns).out[0].name, 'cross'); }
// the last layer in one alg is ZBLL, also with the top left to turn; with a PLL after it the first half is OLL
{ const F2L = ["R' F D2 L B' D", "U R U' R' U F' U' F", "U' R' U R U R' U' R", "U2 L U' L' U' L U L'", "U' L' U L F' L F L'"], Z = "R U2 R2 D' R U2 R' D R2 U' R' U2 R U2 R'", last = (...l) => FilmSolve.steps(...(x => [x.start, x.turns])(of(...F2L, ...l).x)).out.slice(4).map(s => s.name);
  console.log(last(Z), last(Z, 'U')); assert.strictEqual(last(Z).at(-1), 'ZBLL'); assert.strictEqual(last(Z, 'U').at(-1), 'ZBLL');
  const A_ = "R2 B2 R F R' B2 R F' R"; assert.strictEqual(last(A_).at(-1), 'PLL'); assert.strictEqual(last(A_, 'U2').at(-1), 'PLL');
  // the last turn of the OLL and the first of the PLL took each other away: still two steps
  assert.deepStrictEqual(last("U2 F' r U R' U' r' F", "U L' U2 R U' L R' U L' U2 R U' L").slice(-2), ['OLL', 'PLL']);
  // edges first, then all the rest in one alg: two steps, also with a turn taken back between them
  const E_ = "F R U R' U' F'"; for (const m of ['', "D' D", 'U']) assert.deepStrictEqual(last(`${E_} ${m} ${Z}`.replace(/ +/g, ' ')).slice(-2), ['EO', 'ZBLL'], m); }
// algs known by heart are written the way they are written, from any hold and with the turn of the top before them; the turns stay what they were; before the last layer nothing is changed
{
  const read = f => require('fs').readFileSync(require('path').join(__dirname, '../data', f), 'utf8'), plain = JSON.parse(read('film-write.json')), model = FilmWrite.learn(JSON.parse(read('film-write.json')), read('film-algs.txt')), key = l => l.map(String).join(' ');
  for (const [alg] of [["U x R' U R' D2 R U' R' D2 R2"], ["U2 R U R' U' R' F R2 U' R' U' R U R' F'"], ["l' U l2 U' l2 U' l2 U l'"]]) {
    const turns = FilmWrite.turns(alg.split(' ')), got = FilmWrite.write(turns, { model, hold: 0 }); assert.strictEqual(got.toks.join(' ').replace(/ x'?$/, ''), alg); assert.strictEqual(key(FilmWrite.turns(got.toks, got.hold)), key(turns));
    let k = 0; got.toks.forEach((t, i) => { const n = FilmWrite.turns([t]).length; assert.strictEqual(got.from[i], n ? k : null); k += n; });
    assert.deepStrictEqual(FilmWrite.write(turns, { model, hold: 0, by: Infinity }).toks, FilmWrite.write(turns, { model: plain, hold: 0 }).toks);
  }
}
// an alg that ends with the turn the next one begins with: two turns where the cube stood in between, one where it did not
{ const { FilmRead: R } = require('../js/film-read.js'), { FilmSolve: S } = require('../js/film-solve.js'), num = m => 'URFDLB'.indexOf(m[0]) * 3 + (m[1] === '2' ? 1 : m[1] === "'" ? 2 : 0), all = "F D R' D2 U R U' R' U' L' U L U B U' B' R U R' U R U2 R' R' U R' U' R' U' R' U R U R2".split(' ').map(num), inverse = m => m - m % 3 + 2 - m % 3;
  const start = all.reduceRight((x, m) => R.turned(x, inverse(m)), Uint8Array.from(R.SOLVED)), second = 23, read = (wait) => { let at = 0; const t = all.map((_, i) => at += i === second ? wait : 100); return R.describe({ name: 0, E: at, c: 0, Z: [start], r: { best: all.map((m, i) => [i, m]), state: start, doubt: [], total: 100, alt_total: 0 }, t }); };
  const names = x => S.steps(x.start, x.turns).out.map(o => o.name + ' ' + (o.to - o.from)).slice(-2);
  assert.deepStrictEqual(names(read(250)), ['OLL 7', 'PLL 11']); assert.strictEqual(read(250).turns.length, all.length); assert.strictEqual(read(250).at.length, all.length); assert.strictEqual(read(100).turns.length, all.length - 1);
  // two sides across from each other: in the order they were turned if the cube stood in between
  const [r, l] = [num('R'), num("L'")]; assert.deepStrictEqual(R.made([l, r], [0, 400]).turns, [l, r]); assert.deepStrictEqual(R.made([l, r], [0, 40]).turns, [r, l]); }
console.log('film-solve passes');
