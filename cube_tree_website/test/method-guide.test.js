// js/method-guide.js without searches: every alg step of every method. A case is made by undoing one of its algs from the solved
// cube (then turning the last layer at random); the guide has to see that the step before is done, name the case, and offer algs that finish the step.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
Object.assign(global, require(path.join(ROOT, 'js/facelet-cube.js')));
const { AlgTools } = require(path.join(ROOT, 'js/alg-tools.js')); global.AlgTools = AlgTools;
global.StepSearch = require(path.join(ROOT, 'js/step-search.js')).StepSearch;
global.fetch = async (url) => { const text = fs.readFileSync(path.join(ROOT, String(url).replace('../', '').replace(/\?.*/, '')), 'utf8'); return { ok: true, json: async () => JSON.parse(text) }; };
const AlgData = new Function('AlgTools', `${fs.readFileSync(path.join(ROOT, 'js/alg-data.js'), 'utf8')}; return AlgData;`)(AlgTools);
const { StepGoals, MethodGuide } = require(path.join(ROOT, 'js/method-guide.js'));
let seed = 7; const rand = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8')), PER = +(process.argv[2] || 4);

(async () => {
  // a solved cube meets every goal, however it is held; a scrambled one meets none
  const steps = [...data.steps, ...data.later], mixed = applyAlgorithm(SOLVED_FACELETS, "L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2");
  for (const s of steps) {
    const { goals } = MethodGuide.goals(s);
    for (const h of ['', 'x y', "z'"]) assert.ok(goals.some(g => StepGoals.met(g, applyAlgorithm(SOLVED_FACELETS, h), true).length), s.id);
    assert.ok(!goals.some(g => StepGoals.met(g, mixed, true).length), s.id);
  }
  assert.deepStrictEqual([StepGoals.rotation('y y'), StepGoals.rotation("x x'"), StepGoals.rotation('')], ['y2', '', '']);

  // a searched step: a quick check for anything better, then the proof; the best is marked when it is known to be that
  {
    const list = [{ hold: '', moves: 'R U', score: 1, seconds: 1 }, { hold: '', moves: 'F', score: 1.2, seconds: 1.2 }, { hold: '', moves: "R U U'", score: 1.3, seconds: 1.3 }], wait = () => new Promise(r => setTimeout(r, 5));
    const make = (sure, prove) => new MethodGuide('CFOP', { data, algs: AlgData, hand: '2h', holds: () => [''], prove, search: async () => ({ list, sure }) });
    const row = r => [r.moves, r.score, !!r.proven];
    let g = make(1.1, null); g.suggestions(mixed, ''); await wait();
    let s = g.suggestions(mixed, ''); assert.ok(!s.busy); assert.deepStrictEqual(s.rows.map(row), [['R U', 1, true], ['F', 1.2, false]], 'proven by the search itself');
    // (a last U turn that scores a hair better is left out, and its proof goes to the line that stays)
    { const l = [{ hold: '', moves: 'R', score: 0.76, seconds: 0.76 }, { hold: '', moves: 'R U2', score: 0.73, seconds: 0.73 }, { hold: '', moves: 'F', score: 0.8, seconds: 0.8 }], h = new MethodGuide('CFOP', { data, algs: AlgData, hand: '2h', holds: () => [''], prove: null, search: async () => ({ list: l, sure: 0.735 }) });
      h.suggestions(mixed, ''); await wait(); assert.deepStrictEqual(h.suggestions(mixed, '').rows.map(row), [['R', 0.73, true], ['F', 0.8, false]], 'the proof stays'); }
    // (30 that lead better into the next step: the proven one stays in the list)
    { const l = [{ hold: '', moves: 'R', score: 0.5, seconds: 0.5 }, ...[...Array(30).keys()].map(i => ({ hold: '', moves: `F${' R F'.repeat(i)}`, score: 0.51 + i / 1000, seconds: 0.51 }))], h = new MethodGuide('CFOP', { data, algs: AlgData, hand: '2h', holds: () => [''], prove: null, search: async () => ({ list: l, sure: 0.5 }) });
      h.flowCost = (n, next, f) => (f === applyAlgorithm(mixed, 'R') ? 0.3 : 0); h.suggestions(mixed, ''); await wait();
      const r = h.suggestions(mixed, '').rows; assert.strictEqual(r.length, 21); assert.deepStrictEqual(r.filter(x => x.proven).map(x => x.moves), ['R'], 'far down, still there'); }
    g = make(null, null); g.suggestions(mixed, ''); await wait();
    assert.ok(!g.suggestions(mixed, '').rows.some(r => r.proven), 'a limit was met: no mark');
    const asked = [], warmed = []; let answer;
    g = make(null, (args) => { asked.push(args && [args.quick, args.best]); if (!args) { answer(null); return null; } return new Promise((r) => { answer = r; }); }); g.warm = async (l) => { warmed.push(l.length); return warmed.length > 1; };
    g.suggestions(mixed, ''); await wait();
    s = g.suggestions(mixed, ''); assert.ok(s.busy && s.rows.length === 2, 'the list shows while the quick check runs');
    answer({ list: [{ hold: '', moves: 'D', score: 0.9, seconds: 0.9 }, list[0]], sure: null }); await wait();
    s = g.suggestions(mixed, ''); assert.ok(!s.busy); assert.deepStrictEqual(s.rows.map(row), [['D', 0.9, false], ['R U', 1, false], ['F', 1.2, false]]);
    const other = applyAlgorithm(mixed, 'R'); g.suggestions(other, ''); await wait();
    assert.deepStrictEqual(asked, [[true, 1], [false, 0.9], null, [true, 1]], 'another cube: the proof stops');
    answer({ list: [], sure: null }); await wait(); answer({ list: [], sure: 1 }); await wait();
    assert.ok(g.suggestions(other, '').rows[0].proven);
    g.suggestions(mixed, ''); await wait(); answer({ list: [], sure: null }); await wait(); answer({ list: [], sure: 0.9 }); await wait();
    assert.deepStrictEqual(warmed, [5, 5], 'the tables of the steps to come: asked for until they are there');
    s = g.suggestions(mixed, ''); assert.deepStrictEqual(s.rows.map(row)[0], ['D', 0.9, true], 'back again: proven after all'); assert.ok(!s.rows[1].proven);
  }

  let where = '', others = 0, tried = 0, rows = 0, slowest = 0; const seen = new Set();
  for (const hand of ['2h', 'oh', '2hm']) for (const flow of data.flows) {
    const g = new MethodGuide(flow.id, { data, algs: AlgData, hand, search: () => new Promise(() => {}), holds: () => [''] });
    if (g.sets.includes('1lll')) continue;
    await g.load();
    for (const p of g.paths) for (let k = 0; k < p.length; k++) {
      const node = p[k], tag = `${hand} ${node.step} after ${k ? p[k - 1].step : ''}`;
      if (!node.set || seen.has(tag)) continue;
      seen.add(tag);
      const cases = g.lists[node.set].cases;
      for (let i = 0; i < PER; i++) {
        const c = cases[rand(cases.length)], alg = c.raw[rand(c.raw.length)][0];
        const cube = applyAlgorithm(SOLVED_FACELETS, [...AlgTools.inverse(alg.split(' ')), ['U', 'U2', "U'"][rand(3)]].join(' '));
        const stage = g.stageOf(cube), at = stage.at[g.paths.indexOf(p)];
        if (at >= k) continue;                                    // (undoing it left the step done)
        assert.strictEqual(at, k - 1, `${tag}: ${c.id} starts at ${at}`);
        const t = Date.now(), s = g.suggestions(cube, '', stage), mine = s.rows.filter(r => r.setId === node.set);
        if (Date.now() - t > slowest) { slowest = Date.now() - t; where = tag; }
        assert.ok(mine.length, `${tag}: nothing for ${c.id} ${alg}`);
        for (const r of mine) {
          const after = g.stageOf(applyAlgorithm(cube, r.toks.join(' ')));
          assert.ok(MethodGuide.further(stage, after) && after.at[g.paths.indexOf(p)] >= k, `${tag}: ${r.toks.join(' ')}`);
          if (k === p.length - 1) assert.strictEqual(after.state, 'done', `${tag}: ${r.toks.join(' ')}`);
        }
        // (Mehta's sets: with the D layer turned it may be another, quicker case. These cubes are a few moves from solved: now and then another side
        // than the one built on so far comes out as the base, by another case's alg)
        const bases = (goals, f) => new Set(goals.flatMap(x => StepGoals.met(x, f)).map(([r]) => applyAlgorithm(f, r)[31])), built = k ? bases(p[k - 1].goals, cube) : new Set();
        const otherBase = () => ![...bases(node.goals, applyAlgorithm(cube, mine[0].toks.join(' ')))].some(b => built.has(b));
        if (mine[0].caseId !== c.id && !(k && otherBase() && ++others)) assert.ok(MethodGuide.PRES(node).length > 4 && mine[0].seconds <= g.lists[node.set].cases.find(x => x.id === c.id).raw[0][3] / 100 + 0.4, `${tag}: ${mine[0].caseId} for ${c.id}`);
        const read = g.readSteps(cube, [{ tokens: mine[0].toks }]);
        assert.ok(read.steps.length === 1 && !read.tail.tokens.length, tag);
        tried++; rows += mine.length;
      }
    }
  }
  // Roux's second block: a square, then the pair; at once only when asked for, and called by its name either way
  { const make = o => new MethodGuide('Roux', { data, algs: AlgData, hand: '2h', holds: () => [''], search: async () => ({ list: [] }), ...o }), ids = g => g.paths.map(p => p.map(n => n.step).slice(0, 4).join(' '));
    assert.deepStrictEqual(ids(make()), ['fb ss sp cmll']); assert.deepStrictEqual(ids(make({ atOnce: true })), ['fb ss sp cmll', 'fb sb cmll eo']);
    const g = make(), pair = "R U' R' U R U' R'", back = "r U r' U2 R' U R", tok = a => a.split(' ');
    const start = applyAlgorithm(SOLVED_FACELETS, AlgTools.inverse(tok(`${back} ${pair}`)).join(' ')), names = (lines, o) => make(o).readSteps(start, lines.map(l => ({ tokens: tok(l) }))).steps.map(s => s.label);
    const split = names([back, pair]), whole = names([`${back} ${pair}`]);
    assert.ok(split.length === 2 && split[0] === 'second square', split.join()); assert.ok(/^second block/.test(whole[0]) && whole.length === 1, whole.join());
    assert.deepStrictEqual(names([`${back} ${pair}`], { atOnce: true }), whole); }
  // a longer step against a shorter one: what is left to do counts in the unit the steps are ranked in
  { const P = MethodGuide.PAIRS; for (const h of ['2h', 'oh']) assert.deepStrictEqual(Object.keys(P[h].mean), Object.keys(P[h].score));
    const row = score => ({ hold: '', moves: `R${score > 1 ? " U R'" : ''}`, score, seconds: score }), first = async (hand, cross, x, more = []) => { const g = new MethodGuide('CFOP', { data, algs: AlgData, hand, holds: () => [''], leaps: [{ steps: ['cross', 'pair1'], as: 'xcross' }, ...more], search: async a => ({ list: [] }) });
      g.lists = Object.fromEntries(g.sets.map(s => [s, { cases: [], mean: 1, score: 1 }])); g.searchRows = node => ({ rows: [{ step: node.step, toks: ['R'], seconds: 1, score: node.step === 'cross' ? cross : x, searched: true }], done: true }); return g.suggestions(SOLVED_FACELETS.split('').reverse().join(''), '', { at: g.paths.map(() => -1), state: '' }).rows[0].step; };
    assert.strictEqual(await first('2h', 1, 1.8), 'xcross'); assert.strictEqual(await first('2h', 1, 1.9), 'cross');
    { const g = new MethodGuide('CFOP', { data, algs: AlgData, hand: '2h', holds: () => [''], leaps: [{ steps: ['cross', 'pair1'], as: 'xcross' }], search: async () => ({ list: [] }) }); g.lists = Object.fromEntries(g.sets.map(s => [s, { cases: [], mean: 1, score: 1 }]));
      g.searchRows = node => ({ rows: ['R', ...(node.step === 'cross' ? ['F'] : [])].map(m => ({ step: node.step, toks: [m], seconds: 1, score: 1, searched: true })), done: true });
      assert.deepStrictEqual(g.suggestions(SOLVED_FACELETS.split('').reverse().join(''), '', { at: g.paths.map(() => -1), state: '' }).rows.map(r => `${r.step} ${r.toks}`), ['xcross R', 'cross F']); }
    // (two pairs at once leave as much to do as one after the other)
    const two = [{ steps: ['pair1', 'pair2'], as: 'pair2' }]; assert.strictEqual(await first('2h', 1, 1.8, two), 'xcross'); assert.strictEqual(await first('2h', 1, 1.9, two), 'cross');
    assert.strictEqual(await first('oh', 0.5, 0.75), 'xcross'); assert.strictEqual(await first('oh', 0.5, 0.85), 'cross'); }
  // Roux: EO is done when a top or bottom colour is on top of all six last edges with the centres right, whichever side the blocks are at
  { const step = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8')).later.find(s => s.id === 'eo'), goals = step.goals.map(g => StepGoals.compile(g.spec)), pick = l => l[Math.floor(Math.random() * l.length)], ud = c => c === SOLVED_FACELETS[4] || c === SOLVED_FACELETS[31];
    let yes = 0;
    for (let i = 0; i < 6000; i++) {
      const f = applyAlgorithm(SOLVED_FACELETS, Array.from({ length: 14 }, (_, j) => (j % 2 ? pick(['M', "M'", 'M2']) : pick(['U', "U'", 'U2']))).join(' '));
      const good = ud(f[4]) && [5, 7, 3, 1, 28, 34].every(k => ud(f[k])), turn = pick(['', 'y', 'y2', "y'"]);
      assert.strictEqual(goals.some(g => StepGoals.met(g, turn ? applyAlgorithm(f, turn) : f, true).length > 0), good, `EO seen after ${turn}`); yes += good;
    }
    assert.ok(yes > 50, `${yes}`); }
  // the edges of EOLR right among themselves, the top a turn off: no case of the set, and still something to do
  { const g = new MethodGuide('Roux-EOLR', { data, algs: AlgData, hand: '2h', search: () => new Promise(() => {}), holds: () => [''] }); await g.load();
    for (const [m, u] of [["R2 F2 L2 D2 L2 F2 R2 U'", "U'"], ["D2 R2 B2 L2 U2 R2 F2 R2 D' x2", 'U']]) assert.deepStrictEqual(g.suggestions(applyAlgorithm(SOLVED_FACELETS, m), m).rows.map(r => r.toks.join(' ')), [u], m); }
  assert.ok(others <= 10, `${others} of ${tried} by another base`);
  // parallel turns in every order, and never a free turn of the top put last
  for (const [a, want] of [["r R D2", ["r R D2", "R r D2"]], ["F D' R L' D", ["F D' R L' D", "F D' L' R D"]], ['U D', ['U D']], ['D U', ['D U', 'U D']], ['R U M E', ['R U M E']], ['y U y D', ['y U y D']]]) assert.deepStrictEqual(StepSearch.orders(a.split(' ')).map(x => x.join(' ')), want);
  // what goes on behind typed moves is rated in the search's worker: the same rows as when the page rates it
  { global.TimeModel = global.TimeModel || require(path.join(ROOT, 'js/time-model.js')).TimeModel; const scr = "R2 U F2 L2 D' B2 U R2 F2 D L2 B' R U2 F' L D2 B R' U'", f = applyAlgorithm(SOLVED_FACELETS, scr), list = ["R' D F L2 D2 R", "L R D' F2 B U R'", "D U' F R2 L D2", "F' L R' D B2 D", "x' R D' L2 U R"].map((m, i) => ({ hold: '', moves: m, score: i, seconds: 1 }));
    for (const [hand, typed] of [['2h', 'x2 D R'], ['oh', "z2 F U'"], ['2h', "D' L"], ['ohm', "z2 F U'"]]) {
      const M = hand.length > 2 ? AlgTools.mirrorAlg : a => a, turned = l => l.map(x => ({ ...x, hold: M(x.hold), moves: M(x.moves), ...(x.rated ? { rated: { ...x.rated, rest: M(x.rated.rest) } } : {}) }));      // (as js/hand.js asks it)
      const rows = async (worker) => { const g = new MethodGuide('CFOP', { data, algs: AlgData, hand, search: async (args) => ({ list: worker ? turned(StepSearch.prototype.behind.call({ data }, { ...args, rate: { ...args.rate, lead: M(args.rate.lead) }, hand: hand.slice(0, 2) })(turned(list))) : list }), holds: () => [''] }); await g.load(); g.typedRows(f, scr, typed.split(' ')); await new Promise(r => setTimeout(r, 20)); return g.typedRows(f, scr, typed.split(' ')).rows; };
      const [a, b] = [await rows(false), await rows(true)]; assert.ok(a.length >= 3, `${typed}: ${a.length}`); assert.deepStrictEqual(b, a, typed); } }
  console.log(`method-guide: ${seen.size} alg steps, ${tried} cases (${others} by another base), ${rows} algs; slowest ${slowest} ms (${where})`);
})().catch((e) => { console.error(e); process.exit(1); });
