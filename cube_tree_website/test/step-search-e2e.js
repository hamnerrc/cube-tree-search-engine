// js/step-search.js in Node: the best first steps of every method, 2H and OH, each solution replayed on the
// site's own cube and checked against goals written out here (not the engine's); costs in order; the user's
// solution graded. Prints times. It searches, so not in the default run:
//   bash research/tools/with-slot.sh node ../cube_tree_website/test/step-search-e2e.js [--scrambles=1] [--steps=cross,fb] [--hands=2h] [--cap=2e6]
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'js/facelet-cube.js'));
const { StepSearch } = require(path.join(ROOT, 'js/step-search.js'));
const createStepsearch = require(path.join(ROOT, 'stepsearch/stepsearch.js'));
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));

// stickers of each piece (URFDLB, nine each), the first one the sticker that shows orientation
const E = { UR: [5, 10], UF: [7, 19], UL: [3, 37], UB: [1, 46], DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52], FR: [23, 12], FL: [21, 41], BL: [50, 39], BR: [48, 14] };
const K = { UFR: [8, 20, 9], UFL: [6, 18, 38], UBL: [0, 47, 36], UBR: [2, 45, 11], DFR: [29, 26, 15], DFL: [27, 24, 44], DBL: [33, 53, 42], DBR: [35, 51, 17] };
const P = { ...E, ...K };
const ROT = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim()));
const turn = (f, alg) => (alg ? C.applyAlgorithm(f, alg) : f);
// the stickers as faces: each colour by the centre that has it
const faces = f => { const name = {}; 'URFDLB'.split('').forEach((c, i) => { name[f[9 * i + 4]] = c; }); return [...f].map(c => name[c]).join(''); };
const home = (f, p) => P[p].every(i => f[i] === 'URFDLB'[Math.floor(i / 9)]);
const has = (...ps) => f => ps.every(p => home(f, p));
const goodEdge = (f, [a, b]) => ('UD'.includes(f[a]) || ('FB'.includes(f[a]) && !'UD'.includes(f[b])));
const eo = f => Object.values(E).every(x => goodEdge(f, x));
const cornersOf = f => Object.values(K).map(k => k.map(i => f[i]).sort().join('')).join();
const RU = new Set([cornersOf(C.SOLVED_FACELETS === faces(C.SOLVED_FACELETS) ? C.SOLVED_FACELETS : faces(C.SOLVED_FACELETS))]);
for (const q = [C.SOLVED_FACELETS]; q.length;) { const f = q.pop(); for (const m of ['R', 'U']) { const g = turn(f, m), k = cornersOf(faces(g)); if (!RU.has(k)) { RU.add(k); q.push(g); } } }
assert.strictEqual(RU.size, 120, 'corner permutations of R and U');
const cross = has('DR', 'DF', 'DL', 'DB'), slots = [['FR', 'DFR'], ['FL', 'DFL'], ['BL', 'DBL'], ['BR', 'DBR']];
const nSlots = f => slots.filter(s => has(...s)(f)).length;
const block = has('DL', 'FL', 'BL', 'DFL', 'DBL'), base = has('DL', 'DF', 'DB', 'DFL', 'DBL');
const GOAL = {
  cross, xcross: f => cross(f) && nSlots(f) >= 1, xxcross: f => cross(f) && nSlots(f) >= 2, fb: block,
  eocross: f => cross(f) && eo(f), eoline: f => has('DF', 'DB')(f) && eo(f), 222: has('DL', 'DB', 'BL', 'DBL'),
  223: has('DL', 'DF', 'DB', 'FL', 'BL', 'DFL', 'DBL'), cpline: f => has('DL', 'DFL', 'DBL')(f) && RU.has(cornersOf(f)),
  eopair: f => has('DL', 'DBL')(f) && eo(f), 'fb-mehta': f => ['', 'D', 'D2', "D'"].some(d => base(faces(turn(f, d)))),
};
// the same cube with its centres another way round
const centred = (f, r) => { const t = turn(f, r); return [...f].map((x, i) => (i % 9 === 4 ? t[i] : x)).join(''); };
// done, held any way round (the first block: with any turn of the middle slice; the CP-line: the centres anywhere)
const done = (id, f) => (id === 'cpline' ? ROT.some(c => ROT.some(r => GOAL[id](faces(turn(centred(f, c), r))))) : (id === 'fb' ? ['', 'M', 'M2', "M'"] : ['']).some(m => ROT.some(r => GOAL[id](faces(turn(turn(f, r), m))))));

const SCRAMBLES = ["L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2", "D' R2 D R2 B2 D F2 D' L2 F2 R2 U' L F R' B' D' R' D' R' F' U'"];
(async () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8'));
  for (const id of Object.keys(GOAL)) assert.ok(!done(id, turn(C.SOLVED_FACELETS, SCRAMBLES[0])) && done(id, turn(C.SOLVED_FACELETS, 'x U')) === done(id, turn(C.SOLVED_FACELETS, 'U')), `${id}: the check itself`);
  assert.deepStrictEqual(Object.keys(GOAL).sort(), data.steps.map(s => s.id).sort());
  const engine = await StepSearch.create(data, createStepsearch), only = opt.steps && opt.steps.split(',');
  let bad = 0, n = 0;
  for (const hand of (opt.hands || '2h,oh').split(',')) for (const s of data.steps.filter(x => !only || only.includes(x.id))) for (const scramble of SCRAMBLES.slice(0, +(opt.scrambles || 1))) {
    const t0 = Date.now(); let first = 0, ups = 0;
    // (white or yellow at the bottom: the eight ways to hold it that every method has)
    const r = await engine.solve({ step: s.id, hand, scramble, holds: s.holds.filter(h => /^(x2( |$)|y|$)/.test(h)), nodeCap: +(opt.cap || 2e6) }, { onUpdate: () => { first = first || Date.now() - t0; ups++; } });
    const total = Date.now() - t0;
    const wrong = r.list.filter(x => !done(s.id, turn(C.SOLVED_FACELETS, `${scramble} ${x.hold} ${x.moves}`.replace(/ +/g, ' ').trim())));
    const sorted = r.list.every((x, i) => !i || r.list[i - 1].score <= x.score + 1e-9);
    const b = r.list[0], g = b && engine.grade({ step: s.id, hand, scramble, hold: b.hold, moves: b.moves });
    const nope = engine.grade({ step: s.id, hand, scramble, hold: '', moves: 'R U' });
    const ok = r.list.length > 0 && !wrong.length && sorted && g.solved && Math.abs(g.cost - b.cost) < 1e-3 && !nope.solved;
    n++; if (!ok) { bad++; console.log('FAIL', hand, s.id, { found: r.list.length, wrong: wrong.slice(0, 2), sorted, grade: g, nope }); }
    console.log(`${hand} ${s.id}: first ${first} ms, all ${total} ms, ${ups} updates, ${(r.nodes / 1e6).toFixed(1)} M nodes${r.capped ? ' (stopped at the limit)' : ''}; best ${b ? `${b.hold} | ${b.moves} (${b.seconds.toFixed(2)} s)` : 'none'}`);
  }
  // Roux after the CMLL with the middle slice a quarter turn off, where EO needs nine moves of U and M: found, and soon
  if (!only || only.includes('eo')) {
    Object.assign(global, C); global.AlgTools = require(path.join(ROOT, 'js/alg-tools.js')).AlgTools; const { MethodGuide } = require(path.join(ROOT, 'js/method-guide.js')), g = new MethodGuide('Roux', { data, hand: '2h' });
    for (const scramble of ["D B2 R' L' B' F R F L R F' L R' D2 R2 F2 B L R' U2 D R D2 R2 L' B2 L2 B2 U B D2 L B U' F D' U2 B U B y D R r D r' U x' R U' R' U R' F R2 R2 U' R' U F' M' F' R' x U R' U' R U' R' U2 R", "D F2 B2 U B' U L' F' R2 U2 F D F R2 U B' L R2 B' D U L2 B2 D' U F' B U' R D2 F B U2 F' R2 U2 L' D U B' y D R' D2 l D' U' R U2 R2 U' R2 U2 R' D M D' M D' M D x R U R' U' R' F R F'"]) {
      const f = turn(C.SOLVED_FACELETS, scramble), at = g.stageOf(f).at[0], t0 = Date.now(), r = await engine.solve({ step: 'eo', hand: '2h', scramble, topN: 200, nodeCap: 2e6, ...MethodGuide.after(g.views(g.paths[0], at, f)) });
      const wrong = r.list.filter(x => { const st = g.stageOf(turn(f, `${x.hold} ${x.moves}`.trim())); return st.state !== 'done' && st.at[0] <= at; });
      n++; if (g.paths[0][at + 1].step !== 'eo' || !r.list.length || wrong.length) { bad++; console.log('FAIL Roux EO', at, r.list.length, wrong.slice(0, 2)); } else console.log(`Roux EO with the slice off: ${r.list.length} ways in ${Date.now() - t0} ms, best ${r.list[0].moves}`);
    }
  }
  // a long step of ZBRoux that only the second, more trusting of the straight looks gets through
  if (!only && !(opt.hands && !opt.hands.includes('2h'))) {
    Object.assign(global, C); global.AlgTools = require(path.join(ROOT, 'js/alg-tools.js')).AlgTools; const { MethodGuide } = require(path.join(ROOT, 'js/method-guide.js')), g = new MethodGuide('ZBRoux', { data, hand: '2h' });
    const scramble = "B D' L R B F R2 D' L F2 B2 U2 D' L' U L' B' R' D' R2 F2 L U R2 L2 B L' U' B' L2 U D' R2 U R' D2 B' U B2 F' x2 y2 U M2 D' F' R U x' M' U R' U R' U r' U R U' R' U' R", f = turn(C.SOLVED_FACELETS, scramble), p = g.paths[0], k = p.findIndex(x => x.step === 'eostripe') - 1;
    const t0 = Date.now(), r = await engine.solve({ step: 'eostripe', hand: '2h', scramble, ...MethodGuide.after(g.views(p, k, f)), nodeCap: 2e6 }); n++;
    if (!r.list.length || !r.list.every(x => g.reached(p[k + 1], turn(f, x.moves)))) { bad++; console.log('FAIL a long eostripe', r.list.slice(0, 2)); }
    console.log(`a long eostripe: ${r.list.length} found in ${Date.now() - t0} ms`);
  }
  console.log(`${n} searches, ${bad} wrong; ${(engine.module.HEAPU8.length / 1048576).toFixed(0)} MB`);
  process.exit(n && !bad ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
