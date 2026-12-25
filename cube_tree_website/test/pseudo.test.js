// Pseudo pairs without searches: which step a cube with corners and edges of different slots has reached, what is asked for next, the names, both hands.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
Object.assign(global, require(path.join(ROOT, 'js/facelet-cube.js')));
const { AlgTools } = require(path.join(ROOT, 'js/alg-tools.js')); global.AlgTools = AlgTools;
global.StepSearch = require(path.join(ROOT, 'js/step-search.js')).StepSearch;
const { StepNames } = require(path.join(ROOT, 'js/step-names.js')); global.StepNames = StepNames;
const { StepGoals, MethodGuide } = require(path.join(ROOT, 'js/method-guide.js'));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8'));
let seed = 11; const rand = n => { seed = (seed * 48271) % 2147483647; return seed % n; };

// ---- a cube with the cross done, these corners and edges of the slots FR FL BL BR home and no others, the rest at random
const E = { UR: [5, 10], UF: [7, 19], UL: [3, 37], UB: [1, 46], DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52], FR: [23, 12], FL: [21, 41], BL: [50, 39], BR: [48, 14] };
const K = { UFR: [8, 9, 20], UFL: [6, 18, 38], UBL: [0, 36, 47], UBR: [2, 45, 11], DFR: [29, 26, 15], DFL: [27, 44, 24], DBL: [33, 53, 42], DBR: [35, 17, 51] };
const SL = ['FR', 'FL', 'BL', 'BR'];
function cubeWith(corners, edges) {
  for (;;) {
    const f = [...SOLVED_FACELETS]; let odd = 0, whole = true;
    for (const [P, m, home] of [[E, 2, ['DR', 'DF', 'DL', 'DB', ...edges]], [K, 3, corners.map(s => `D${s}`)]]) {
      const free = Object.keys(P).filter(p => !home.includes(p)), to = free.slice(); let sum = 0;
      for (let i = to.length - 1; i > 0; i--) { const j = rand(i + 1); if (i !== j) { [to[i], to[j]] = [to[j], to[i]]; odd ^= 1; } }
      free.forEach((p, i) => {
        const o = i === free.length - 1 ? (m - sum % m) % m : rand(m); sum += o;
        if (p === to[i] && !o && !/^U/.test(p)) whole = false;
        P[p].forEach((x, k) => { f[P[to[i]][(k + o) % m]] = SOLVED_FACELETS[x]; });
      });
    }
    if (!odd && whole) return f.join('');
  }
}
const subs = n => [...Array(16).keys()].map(m => SL.filter((_, i) => m >> i & 1)).filter(l => l.length === n), HOLDS = ['', 'y', 'x2', "z y'"];
const guide = (pseudo, more = {}) => new MethodGuide('CFOP', { data, algs: null, hand: '2h', holds: () => [''], search: async () => ({ list: [], sure: null }), pseudo, ...more });
const leap = (n, as) => ({ steps: ['cross', 'pair1', 'pair2', 'pair3'].slice(0, n + 1), as, name: StepNames.first(n) }), two = n => ({ steps: [`pair${n}`, `pair${n + 1}`], as: `pair${n + 1}`, name: StepNames.pair(n, n + 1) });
const ordinary = (c, e) => c.every(s => e.includes(s)), first = applyAlgorithm(SOLVED_FACELETS, "L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2");

// ---- stages: every state with as many corners as edges, however it is held; without the setting only full pairs count
const off = guide(''), all = guide('all'), simple = guide('simple');
let n = 0;
for (const k of [0, 1, 2, 3]) for (const c of subs(k)) for (const e of subs(k)) {
  const f = applyAlgorithm(cubeWith(c, e), HOLDS[n++ % 4]), full = c.filter(s => e.includes(s)).length;
  assert.deepStrictEqual(off.stageOf(f), { at: [full], state: '' }, `${c} / ${e}: off`);
  for (const g of [all, simple]) assert.deepStrictEqual(g.stageOf(f), { at: [k], state: '', ...(ordinary(c, e) ? {} : { pseudo: true }) }, `${c} / ${e}`);
}
// a corner more than edges is no pair; the last pair is always an ordinary one
assert.deepStrictEqual(all.stageOf(cubeWith(['FR', 'FL'], ['FR'])), { at: [1], state: '' });
assert.deepStrictEqual(all.stageOf(cubeWith(['FR', 'FL'], ['BL'])), { at: [1], state: '', pseudo: true });
assert.deepStrictEqual(all.stageOf(cubeWith(SL, SL)).at[0] >= 4, true);
// ZB's last slot goes with an alg set: three pairs are ordinary ones, and two may lie in no more than three slots
{ const zb = new MethodGuide('ZB', { data, algs: null, hand: '2h', holds: () => [''], search: async () => ({ list: [], sure: null }), pseudo: 'all' });
  const at = (c, e) => { const s = zb.stageOf(cubeWith(c, e)); return [s.at[0], !!s.pseudo]; };
  assert.deepStrictEqual([at(['FR'], ['BL']), at(['FR', 'FL'], ['FR', 'BL']), at(['FR', 'FL'], ['BL', 'BR']), at(['FR', 'FL', 'BL'], ['FR', 'FL', 'BR'])], [[1, true], [2, true], [1, true], [2, false]]); }
// methods without these pairs do not change
for (const id of ['LBL', 'ZZ-OCLL', 'Roux']) assert.strictEqual(new MethodGuide(id, { data, algs: null, hand: '2h', holds: () => [''], pseudo: 'all' }).loose.size, 0, id);

// ---- what is searched next
async function asked(pseudo, f, more = {}) {
  const l = [], g = guide(pseudo, { ...more, search: async (a) => { l.push(a); return { list: [], sure: null }; } });
  g.suggestions(f, 'R'); for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r));
  return l;
}
const names = l => l.map(a => `${a.step}${a.keep ? ` keep ${a.keep}` : ''}${a.within ? ` within ${a.within}` : ''}${a.sides ? ' sides' : ''}`);
(async () => {
  const leaps = [leap(1, 'xcross'), leap(2, 'xxcross'), leap(3, 'pair3')], multi = [1, 2, 3].map(two), one = cubeWith(['FR'], ['FR']), odd = cubeWith(['FR'], ['FL']);
  assert.deepStrictEqual(names(await asked('', first, { leaps })), ['cross', 'xcross', 'xxcross', 'pair3']);
  assert.deepStrictEqual(names(await asked('simple', first, { leaps })), ['cross', 'xcross', 'xxcross', 'pair3', 'xcross-pseudo', 'xcross-pseudo sides'], 'the ordinary ones first');
  assert.ok(!names(await asked('all', first, { leaps, holds: () => Array(24).fill('') })).includes('xcross-pseudo sides'), 'six colors: that would take too long');
  assert.deepStrictEqual(names(await asked('all', first)), ['cross'], 'no XCross, no pseudo XCross');
  assert.deepStrictEqual(names(await asked('all', cubeWith([], []), { leaps })), ['pair1', 'pair1-pseudo']);
  assert.deepStrictEqual(names(await asked('', one)), ['pair2']);
  for (const p of ['simple', 'all']) assert.deepStrictEqual(names(await asked(p, one)), ['pair2', 'pair2-pseudo keep 1']);
  assert.deepStrictEqual(await asked('', one, { leaps: multi }), (await asked('all', one, { leaps: multi })).filter(a => !/pseudo/.test(a.step)), 'an ordinary step after ordinary pairs is asked for as ever');
  assert.deepStrictEqual(names(await asked('all', one, { leaps: multi })), ['pair2', 'pair3', 'pair2-pseudo keep 1'], 'two pairs at once: ordinary ones only');
  assert.deepStrictEqual(names(await asked('simple', odd)), ['pair2 keep 1']);
  assert.deepStrictEqual(names(await asked('all', odd)), ['pair2 keep 1', 'pair2-pseudo keep 1']);
  assert.deepStrictEqual(names(await asked('simple', cubeWith(['FR', 'FL'], ['FR', 'BL']))), ['pair3 keep 2']);
  assert.deepStrictEqual(names(await asked('simple', cubeWith(['FR', 'FL'], ['BL', 'BR']))), ['pair3 keep 2', 'pair3-pseudo keep 2'], 'no one step repairs it');
  for (const p of ['simple', 'all']) assert.deepStrictEqual(names(await asked(p, cubeWith(['FR', 'FL', 'BL'], ['FR', 'BR', 'BL']))), ['pair4 keep 3'], 'the last pair');
  { const l = []; const g = new MethodGuide('ZB', { data, algs: null, hand: '2h', holds: () => [''], pseudo: 'all', search: async (a) => { l.push(a); return { list: [], sure: null }; } });
    g.suggestions(odd, ''); for (let i = 0; i < 9; i++) await new Promise(r => setTimeout(r)); assert.deepStrictEqual(names(l), ['pair2 keep 1', 'pair2-pseudo keep 1 within 3']); }

  // ---- suggestions: one list, ranked by the score; the name is that of the state a step ends in. Typed moves too
  const seen = new Set();
  for (const [hand, M] of [['2h', a => a], ['2hm', AlgTools.mirrorAlg], ['oh', a => a]]) {
    // a pair and a half: back from F2L with one corner and one edge out
    const goal = [cubeWith(['FR', 'BL'], ['FR', 'BL']), cubeWith(['FR', 'FL'], ['FR', 'BL'])], step = "R U' R' U2 F' U F", back = AlgTools.inverse(step.split(' ')).join(' ');
    for (const [i, after] of goal.entries()) {
      const f = applyAlgorithm(after, back), moves = "R' F", found = { hold: '', moves: M(step), score: 1, seconds: 1 };
      const g = guide('all', { hand, search: async a => ({ list: (/pseudo/.test(a.step) || (!i && !a.typed)) && !/^pair[34]/.test(a.step) ? [{ ...found, moves: step, score: /pseudo/.test(a.step) ? 0.9 : 1 }] : [], sure: null }) });
      const stage = g.stageOf(f), k = stage.at[0];
      if (g.stageOf(after).at[0] !== k + 1) continue;
      g.suggestions(f, moves); for (let j = 0; j < 20; j++) await new Promise(r => setTimeout(r));
      const rows = g.suggestions(f, moves).rows, name = `${['1st', '2nd'][k]} pair${i ? ' (pseudo)' : ''}`;
      assert.ok(rows.length && rows.every(r => r.label === name && !!r.pseudo === !!i), `${hand}: ${JSON.stringify(rows.map(r => r.label))}, not ${name}`);
      assert.strictEqual(rows.length, 1, 'the same moves once');
      assert.strictEqual(g.readSteps(f, [{ tokens: step.split(' ') }]).steps[0].label, name, 'typed by hand: the same name');
      assert.ok(guide('', { hand }).readSteps(f, [{ tokens: step.split(' ') }]).steps.every(s => !/pseudo/.test(s.label)), 'off');
      seen.add(`${hand} ${i}`);
    }
  }
  assert.strictEqual(seen.size, 6, [...seen].join());
  // the solver's own names, an XCross, several steps at once, the step that repairs
  const label = (g, a, b) => { const x = g.stageOf(a), y = g.stageOf(b); return MethodGuide.further(x, y) ? g.labelOf(a, x, y) : null; };
  const withLeaps = guide('simple', { leaps: [leap(1, 'xcross'), ...multi] });
  assert.deepStrictEqual([label(withLeaps, first, odd), label(simple, first, odd), label(withLeaps, first, one)], ['xcross (pseudo)', 'cross + 1st pair (pseudo)', 'xcross']);
  assert.deepStrictEqual([label(simple, one, cubeWith(['FR', 'FL'], ['FR', 'BL'])), label(simple, odd, cubeWith(['FR', 'FL'], ['FR', 'FL'])), label(all, odd, cubeWith(['FR', 'FL'], ['FL', 'BL'])), label(simple, one, odd)], ['2nd pair (pseudo)', '2nd pair', '2nd pair (pseudo)', null]);
  assert.strictEqual(label(withLeaps, one, cubeWith(['FR', 'FL', 'BL'], ['FR', 'FL', 'BR'])), '2nd/3rd pairs (pseudo)');
  StepNames.set({ pair: 'F2L #', xcross: 'XC' });
  { const g = guide('simple', { leaps: [{ ...leap(1, 'xcross'), name: StepNames.first(1) }] });
    assert.deepStrictEqual([label(g, first, odd), label(g, one, cubeWith(['FR', 'FL'], ['FR', 'BL']))], ['XC (pseudo)', 'F2L 2 (pseudo)']); }
  StepNames.set({});

  // ---- the goals: each state after n pseudo pairs is met by one goal, from its sides, and an ordinary one by none
  for (const k of [1, 2, 3]) {
    const goals = data.pseudo[k].map(g => ({ ...StepGoals.compile(g.spec), turns: g.turns }));
    for (const c of subs(k)) for (const e of subs(k)) {
      const f = cubeWith(c, e), hits = goals.filter(g => g.turns.some(t => StepGoals.met(g, f).some(([r]) => r === t)));
      assert.strictEqual(hits.length, ordinary(c, e) ? 0 : 1, `${c} / ${e}`);
    }
  }
  assert.deepStrictEqual([1, 2, 3].map(k => data.pseudo[k].reduce((s, g) => s + g.turns.length, 0)), [12, 30, 12]);

  // what follows is scored as after the ordinary step: between the pairs in the slots of the corners and those of the edges
  { const T = { hold: Object.fromEntries(StepGoals.ROTATIONS.map((r, i) => [r, i / 10])) }, g = guide('all'); g.flow = { 'pair1>pair2': T };
    const [, a, b] = g.paths[0], at = s => g.flowCost(a, b, cubeWith([s], [s])), mix = g.flowCost(a, b, cubeWith(['FR'], ['BL']));
    assert.ok(Math.abs(mix - (at('FR') + at('BL')) / 2) < 1e-9 && at('FR') !== at('BL')); }
  console.log(`pseudo: ${n} states, stages, names, simple and all, three hands`);
})().catch((e) => { console.error(e); process.exit(1); });
