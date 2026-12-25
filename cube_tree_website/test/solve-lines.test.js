// What the lines of a solve offer (js/solve-lines.js): the scramble that leads to a step, and the case behind an alg's name.
const assert = require('assert'), fs = require('fs'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f), D = path.join(__dirname, '..', 'data', 'algs');
Object.assign(global, require(js('facelet-cube.js')), require(js('random-state-scramble.js')), require(js('alg-tools.js')), require(js('script.js')), require(js('time-model.js')), require(js('solve-time.js')));
const { SolveLines: L } = require(js('solve-lines.js')), read = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), MAN = read('manifest.json');
// the lists as the page has them
const cases = (S, k, h) => { const l = read(`${S.id}/${S.whole ? 'all' : S.subs[k][0]}.${h}.json`).c, at = S.whole ? S.subs.slice(0, k).reduce((n, x) => n + x[2], 0) : 0; return S.whole ? l.slice(at, at + S.subs[k][2]) : l; };
global.AlgData = { sets: () => MAN.sets, names: async id => read(`${id}/names.json`), subset: async (id, k, h) => cases(MAN.sets.find(s => s.id === id), k, h).map(([sub, state, algs]) => ({ sub, state, algs: algs.map(([alg, pre, post, cs, cost]) => ({ alg, pre, post, cs, cost })) })) };
(async () => {
  const scramble = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
  const steps = [["x2 y' R' U F' L D2 F'", 'cross'], ["U S' L' S", '1st pair'], ["y R U R' L' U' L", '2nd pair'], ["U' R U R2 U' R", '3rd pair'], ["R U2 R' U2 R U' R'", '4th pair'], ["U' F R U R' U F' U2 F' r U r'", 'oll 18'], ["U2 R' U R' U' R' U' R' U R U R2", 'pll u+']];
  const moves = steps.flatMap(s => s[0].split(' ')); let from = 0;
  for (const [m, name] of steps) {
    const { scramble: s, hold } = await L.lead(scramble, moves, from, async f => RandomStateScramble.scrambleTo(f));
    const there = applyAlgorithm(SOLVED_FACELETS, `${s} ${hold}`), want = applyAlgorithm(SOLVED_FACELETS, `${scramble} ${moves.slice(0, Math.max(from, 2)).join(' ')}`);
    assert.strictEqual(there, want, name); assert.ok(!/[xyz]/.test(s), 'the scramble turns only faces');
    from += m.split(' ').length;
  }
  const oll = await L.caseOf('oll 18', steps[5][0].split(' '), '2h'), pll = await L.caseOf('pll u+', steps[6][0].split(' '), '2h');
  assert.strictEqual(oll.id, 'oll/oll-18'); assert.ok(oll.at >= 0, 'the alg is among those listed'); assert.strictEqual(pll.name, 'PLL U+'); assert.ok(pll.at >= 0);
  const c = pll.c; for (const [i, a] of c.algs.slice(0, 5).entries()) assert.strictEqual((await L.caseOf('pll u+', ['U2', ...a.alg.split(' '), "U'"], '2h')).at, i, `alg ${i + 1}`);
  // the first alg in another grip that is not listed: found by its turns
  assert.strictEqual((await L.caseOf('pll u+', "y2 R' U R' U' R3 U' R' U R U R2 U".split(' '), '2h')).at, 0);
  assert.strictEqual((await L.caseOf('pll u+', "R U R' U'".split(' '), '2h')).at, -1); assert.strictEqual(await L.caseOf('2nd pair', ['R'], '2h'), null);
  console.log('solve lines pass');
})().catch((e) => { console.error(e); process.exit(1); });
