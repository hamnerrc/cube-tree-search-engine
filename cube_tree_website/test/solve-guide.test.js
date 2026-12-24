// CFOP on the Solve page's route, with a stand-in for the engine that gives a real solve's own steps: each step is read, also when it ends
// with the cross at the side; Options' longer steps and other last-layer sets are offered; nothing is searched.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
Object.assign(global, J('facelet-cube.js'), J('alg-tools.js'), J('step-names.js'), J('step-search.js'), J('time-model.js'));
const { MethodGuide } = J('method-guide.js'), data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/train/steps.json'), 'utf8'));
const SCRAMBLE = "L' F R F' B U L2 D' R U2 R' B2 L2 F2 R' B2 L D2 F2 L2 F'";
const STEPS = [['cross', "z2 R F' r2 D R U' D"], ['1st pair', "R U' R'"], ['2nd pair', "L' U' L2 U L'"], ['3rd pair', "U L' U' L R' U' R"], ['4th pair', "L' U2 L U' L F' L' F"]];
const guide = (o = {}) => new MethodGuide('CFOP', { data, hand: '2h', holds: () => ['z2'], search: async () => ({ list: [] }), ...o });
const names = g => g.paths.map(p => p.map(n => n.step).join('>'));
const read = (g, lines) => g.readSteps(applyAlgorithm(SOLVED_FACELETS, SCRAMBLE), lines.map(l => ({ tokens: l.split(' ') })));
(async () => {
  const plain = guide();
  assert.deepStrictEqual(names(plain), ['cross>pair1>pair2>pair3>pair4>oll>pll']);
  assert.deepStrictEqual(read(plain, STEPS.map(s => s[1])).steps.map(s => s.label), STEPS.map(s => s[0]));
  // the third pair ends with an x: still a third pair, and the solve goes on from there
  const turned = STEPS.map((s, i) => (i === 3 ? `${s[1]} x` : i === 4 ? `x' ${s[1]}` : s[1]));
  assert.deepStrictEqual(read(plain, turned).steps.map(s => s.label), STEPS.map(s => s[0]));
  // longer first steps, two pairs at once
  const two = n => ({ steps: [`pair${n}`, `pair${n + 1}`], as: `pair${n + 1}`, name: StepNames.pair(n, n + 1) });
  const leaps = [{ steps: ['cross', 'pair1'], as: 'xcross', name: StepNames.first(1) }, { steps: ['cross', 'pair1', 'pair2', 'pair3'], as: 'pair3', name: StepNames.first(3) }, two(2)], long = guide({ leaps });
  assert.deepStrictEqual(names(long), ['cross>pair1>pair2>pair3>pair4>oll>pll', 'xcross>pair2>pair3>pair4>oll>pll', 'pair3>pair4>oll>pll', 'cross>pair1>pair3>pair4>oll>pll']);
  assert.deepStrictEqual(read(long, [`${STEPS[0][1]} ${STEPS[1][1]}`, `${STEPS[2][1]} ${STEPS[3][1]}`]).steps.map(s => s.label), ['xcross', '2nd/3rd pairs']);
  assert.deepStrictEqual(read(long, STEPS.map(s => s[1])).steps.map(s => s.label), STEPS.map(s => s[0]));
  assert.deepStrictEqual(read(plain, [`${STEPS[0][1]} ${STEPS[1][1]}`]).steps.map(s => s.label.includes('cross')), [true]);
  // with the cross in, an XCross is no first step any more (it would come with a free turn of the cube): only the first pair is searched, and two pairs at once
  const steps = async (moves) => { const seen = [], y = guide({ leaps, search: async (a) => { seen.push([a.step, a.holds.join()]); return { list: [] }; } }), at = `${SCRAMBLE} ${moves}`.trim(); y.suggestions(applyAlgorithm(SOLVED_FACELETS, at), at); await new Promise(r => setTimeout(r, 40)); return seen.map(x => x.join(':')).sort(); };
  assert.deepStrictEqual(await steps(''), ['cross:z2', 'pair3:z2', 'xcross:z2']); assert.deepStrictEqual(await steps(STEPS[0][1]), ['pair1:']); assert.deepStrictEqual(await steps(`${STEPS[0][1]} ${STEPS[1][1]}`), ['pair2:', 'pair3:']);
  // the last-layer sets of Options as other ways on, each once
  const sets = names(guide({ also: ['CFOP-COLL', 'CFOP-ZBLL'] }));
  assert.ok(sets.some(p => p.endsWith('pair4>coll>epll')) && sets.some(p => p.endsWith('pair4>zbll')) && sets.length === new Set(sets).size && sets.length === 3, sets.join('\n'));
  // the engine is asked with what Options leaves out, and an ending at the side costs, but stays
  let asked = null;
  const list = [{ hold: 'z2', moves: "R F' r2 D R U' D x", cost: 1, score: 0.5, seconds: 0.5 }, { hold: 'z2', moves: "R F' r2 D R U' D", cost: 1, score: 0.6, seconds: 0.6 }];
  const g = guide({ never: 'M', search: async (a) => { asked = asked || a; return { list }; } }), f = applyAlgorithm(SOLVED_FACELETS, SCRAMBLE);
  g.suggestions(f, SCRAMBLE); await new Promise(r => setTimeout(r, 20));
  const rows = g.suggestions(f, SCRAMBLE).rows;
  assert.strictEqual(asked.never, 'M'); assert.deepStrictEqual(asked.holds, ['z2']); assert.strictEqual(asked.margin, undefined);
  assert.deepStrictEqual(rows.map(r => [r.moves.endsWith('x'), r.seconds]), [[false, 0.6], [true, 0.5]]);
  // what is known of a first step is there at once, and stays until its search is through
  let tell = null, end_ = null; const [quick, better] = [{ hold: 'z2', moves: "R F' r2 D R U' D", cost: 1, score: 0.6, seconds: 0.6 }, { hold: 'z2', moves: "R F' r2 D R U' D y", cost: 1, score: 0.4, seconds: 0.4 }];
  const k = guide({ known: a => (a.step === 'cross' ? { list: [quick], done: false } : null), search: (a, on) => { tell = on; return new Promise((r) => { end_ = r; }); } }), now = () => k.suggestions(f, SCRAMBLE), costs = () => now().rows.map(r => r.seconds);
  assert.deepStrictEqual([costs(), now().busy], [[0.6], true]); tell([better]); assert.deepStrictEqual(costs(), [0.4, 0.6]); end_({ list: [better] }); await new Promise(r => setTimeout(r, 5)); assert.deepStrictEqual([costs(), now().busy], [[0.4], false]);
  const all = guide({ known: () => ({ list: [quick], done: true }), search: () => assert.fail('searched again') }).suggestions(f, SCRAMBLE); assert.deepStrictEqual([all.rows.map(r => r.seconds), all.busy], [[0.6], false]);
  // algs for the last pair: with the cube held otherwise, first turned back
  let cube = null;
  const end = applyAlgorithm(SOLVED_FACELETS, `${SCRAMBLE} ${turned.slice(0, 4).join(' ')}`), x = guide({ extras: (c) => { cube = c; return [{ setId: 'zbls', label: 'zbls', toks: ['y2', "L'", 'U2', 'L', "U'", 'L', "F'", "L'", 'F'], seconds: 1, score: 1 }]; } });
  const got = x.suggestions(end, `${SCRAMBLE} ${turned.slice(0, 4).join(' ')}`).rows.find(r => r.setId === 'zbls');
  assert.strictEqual(got.toks.join(' '), "x' L' U2 L U' L F' L' F", 'one turn back'); assert.notStrictEqual(cube, end);
  assert.ok(plain.reached(plain.paths[0][4], applyAlgorithm(end, got.toks.join(' '))), 'the pair is in');
  // a typed start that no suggestion has: finished from there, the cross where the wide move put it, ranked as one step
  let from = null;
  const t = guide({ search: async (a) => { from = a; return { list: [{ hold: '', moves: "D R U' D", cost: 1, score: 0.1, seconds: 0.1 }, { hold: '', moves: "r' D R U' D", cost: 1, score: 0.1, seconds: 0.1 }] }; } }), typed = "x2 y2 R F' r2".split(' ');
  assert.deepStrictEqual(t.typedRows(f, SCRAMBLE, typed, { search: false }), { rows: [], busy: false }); assert.strictEqual(from, null);
  t.typedRows(f, SCRAMBLE, typed); await new Promise(r => setTimeout(r, 20));
  const T = t.typedRows(f, SCRAMBLE, typed);
  assert.strictEqual(T.busy, false); assert.deepStrictEqual(T.rows.map(r => r.toks.join(' ')), ["x2 y2 R F' r2 D R U' D"]);
  assert.strictEqual(T.rows[0].seconds, TimeModel.seconds("R F' r2 D R U' D", '2h')); assert.strictEqual(from.scramble, `${SCRAMBLE} ${typed.join(' ')}`);
  assert.strictEqual(from.views.length, 1); assert.strictEqual(applyAlgorithm(SOLVED_FACELETS, from.views[0][0])[31], applyAlgorithm(SOLVED_FACELETS, 'x2')[31]);   // (r2 turned the cube over: the colour is at the top now)
  // typed moves go before what is still searched for the step, which begins again after them; and a proof cut short is not waited for
  { const runs = []; let open = null; const w = guide({ search: a => new Promise((r) => { if (open) open(null); open = r; runs.push(a.scramble === SCRAMBLE ? 'step' : 'typed'); }) }), pauseFor = () => new Promise(r => setTimeout(r, 5)), way = { hold: '', moves: "D R U' D", cost: 1, score: 0.1, seconds: 0.1 };
    assert.strictEqual(w.suggestions(f, SCRAMBLE).busy, true); assert.deepStrictEqual(runs, ['step']); w.typedRows(f, SCRAMBLE, typed); assert.deepStrictEqual(runs, ['step', 'typed']); await pauseFor();
    assert.strictEqual(w.suggestions(f, SCRAMBLE).busy, true); assert.deepStrictEqual(runs, ['step', 'typed'], 'the step does not push the typed moves aside');
    { const o = open; open = null; o({ list: [way] }); } await pauseFor(); assert.strictEqual(w.typedRows(f, SCRAMBLE, typed).rows.length, 1); assert.deepStrictEqual(runs, ['step', 'typed', 'step']);
    { const o = open; open = null; o({ list: [quick] }); } await pauseFor(); const s = w.suggestions(f, SCRAMBLE); assert.deepStrictEqual([s.busy, s.rows.length], [false, 1]); assert.strictEqual(runs.length, 3); }
  { let told = 0, asked = 0; const p = guide({ prove: (a) => { if (!a) return null; asked++; return Promise.resolve(asked === 1 ? null : { list: [], sure: 9 }); }, onUpdate: () => { told++; }, search: async () => ({ list: [quick], sure: null }) });
    p.suggestions(f, SCRAMBLE); await new Promise(r => setTimeout(r, 10)); assert.ok(told > 0 && asked === 1); assert.strictEqual(p.suggestions(f, SCRAMBLE).busy, false, 'cut short: shown as it is'); await new Promise(r => setTimeout(r, 10)); assert.ok(asked > 1, 'and taken up again'); }
  console.log('solve-guide passes');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
