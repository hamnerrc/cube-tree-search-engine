#!/usr/bin/env node
/**
 * last-layer.js: the last layer on the solving screen (README "Algorithm
 * sets"). Stages by replay; lines after the F2L read as steps (a line that
 * moves nothing on merges into the next), labelled by the case they solved;
 * suggestions in the solver's method whose tokens (AUFs included) solve the
 * cube they are offered for, on the lists the page loads (data/algs), both hands.
 */
'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const js = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(js('script.js')));
Object.assign(global, require(js('facelet-cube.js')));
Object.assign(global, require(js('alg-sets.js')));
const { LastLayer: L } = require(js('last-layer.js'));
const A = global.AlgSets;

let failures = 0;
const test = (name, fn) => {
  try { fn(); console.log(`PASS: ${name}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.stack}`); }
};
// a set as last-layer.js loads it, from disk
const DATA = path.join(__dirname, '..', 'data', 'algs');
const readJSON = p => JSON.parse(fs.readFileSync(path.join(DATA, p), 'utf8'));
const MANIFEST = readJSON('manifest.json');
function rawList(id, hand) {
  const S = MANIFEST.sets.find(x => x.id === id), names = readJSON(`${id}/names.json`).flat();
  const c = S.whole ? readJSON(`${id}/all.${hand}.json`).c : S.subs.flatMap(([file]) => readJSON(`${id}/${file}.${hand}.json`).c);
  return c.map((x, i) => ({ id: names[i][0], name: names[i][1], raw: x[2] }));
}
const loadSet = (id, hand = '2h') => L.adopt(id, Object.fromEntries((L.FROM[id] || [id]).map(x => [x, rawList(x, hand)])));

(async () => {
const SETS = {};
for (const x of A.SETS) SETS[x.id] = await loadSet(x.id);
const after = alg => applyAlgorithm(SOLVED_FACELETS, alg);
const SUNE = "R U R' U R U2 R'";
const TPERM = "R U R' U' R' F R2 U' R' U' R U R' F'";

test('stages: done, auf, oriented, epll, eo, f2l, and null with the F2L broken', () => {
  assert.strictEqual(L.stageOf(SOLVED_FACELETS), 'done');
  assert.strictEqual(L.stageOf(after('U')), 'auf');
  assert.strictEqual(L.stageOf(after(TPERM)), 'oriented');
  assert.strictEqual(L.stageOf(after(A.invertAlg(SUNE))), 'eo');
  assert.strictEqual(L.stageOf(after("F R U R' U' F'")), 'f2l');
  assert.strictEqual(L.stageOf(after("M2 U M2 U2 M2 U M2")), 'epll');
  assert.strictEqual(L.stageOf(after("R U2 R' U' R U' R' U2 R U R' U R U2 R'")), 'eo');
  assert.strictEqual(L.stageOf(after('R U')), null);
  assert.strictEqual(L.stageOf(after('R')), 'auf'); // one turn from solved, on the side
  // the cube held turned: the last layer is found where it is
  assert.strictEqual(L.stageOf(after(`${TPERM} x'`)), 'oriented');
  assert.strictEqual(L.stageOf(after('U M')), null);
  // a Ua perm: the corners solved, the edges oriented
  assert.strictEqual(L.stageOf(after("R U' R U R U R U' R' U' R2")), 'epll');
  assert.strictEqual(L.STAGE_RANK.epll, L.STAGE_RANK.oriented);
});

test('a COLL step (edges oriented -> corners solved) is not an OLL one', () => {
  // corners: an anti-sune COLL case with an H perm on top; COLL leaves an EPLL
  const coll = "R U2 R' U' R U' R'";
  const start = after(`M2 U M2 U2 M2 U M2 ${A.invertAlg(coll)}`);
  assert.strictEqual(L.stageOf(start), 'eo');
  const r = L.readSteps(start, [{ tokens: coll.split(' ') }], null);
  assert.strictEqual(r.stage, 'epll');
  assert.strictEqual(r.steps[0].label, 'COLL');
});

test('lines after the F2L read as steps by replay; a line that moves nothing on merges', () => {
  // the cube: an OLL case (F R U R' U' F' undone), then a T perm
  const start = after(`${TPERM} F R U R' U' F'`);
  const r = L.readSteps(start, [
    { tokens: ['U'] },                                        // nothing new: merged
    { tokens: "U' F U R U' R' F'".split(' ') },               // orients (oll: the inverse)
    { tokens: TPERM.split(' ') },                             // solves (pll)
  ], null);
  assert.deepStrictEqual(r.steps.map(s => [s.firstLine, s.lastLine, s.label]), [[0, 1, 'OLL'], [2, 2, 'PLL']]);
  assert.strictEqual(r.stage, 'done');
  assert.deepStrictEqual(r.tail.tokens, []);
});

{
  test('critique: the Sune on the Sune case is my favourite or great; seven Sunes are slower, with an alt', () => {
    const data = { oll: SETS.oll };
    const start = after(A.invertAlg(SUNE));
    const one = L.critique(start, [{ label: 'OLL 27', toks: SUNE.split(' ') }], data);
    assert.ok(['critique.ll.best', 'critique.ll.good'].includes(one[0].key), one[0].key);
    const seven = Array(7).fill(SUNE).join(' ').split(' ');
    assert.strictEqual(L.stageOf(applyAlgorithm(start, seven.join(' '))), 'done');
    const slow = L.critique(start, [{ label: 'OLL 27', toks: seven }], data);
    assert.strictEqual(slow[0].key, 'critique.ll.slower');
    // the alt solves the case from the cube as it stands
    assert.ok(['oriented', 'auf', 'done'].includes(L.stageOf(applyAlgorithm(start, slow[0].alt.vars.alg))));
  });
}
{
  const data = SETS;
  test('labels name the case: "OLL 27", "PLL T"', () => {
    const start = after(`${TPERM} ${A.invertAlg(SUNE)}`);
    const r = L.readSteps(start, [{ tokens: SUNE.split(' ') }, { tokens: TPERM.split(' ') }], data);
    const labels = r.steps.map(s => s.label);
    assert.strictEqual(labels[0], 'OLL 27');
    assert.strictEqual(labels[1], 'PLL T');
  });
  let seed = 7;
  const rand = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  test('every suggestion solves what it says, from the cube as it stands (random cases, AUFs, known sets)', () => {
    for (let n = 0; n < 120; n++) {
      // a random last layer: a random case's state with random AUFs around it
      const setId = ['oll', 'pll', 'coll', 'zbll', '1lll'][rand(5)];
      const d = data[setId].data;
      const kase = d.cases[rand(d.cases.length)];
      const pre = A.AUF[rand(4)], post = A.AUF[rand(4)];
      const cube = applyAlgorithm(after(post), `${applyAlgorithmText(kase.state)} ${pre}`);
      const stage = L.stageOf(cube);
      for (const known of [[], ['coll'], ['zbll'], ['1lll'], ['coll', 'zbll', '1lll']]) {
        const sug = L.suggestions(cube, data, known);
        assert.ok(sug.length > 0, `${setId} ${kase.name}: no suggestion (${stage}, ${known})`);
        const sets = [...new Set(sug.map(s => s.setId))], total = k => { const s = sug.find(x => x.setId === k); return s.seconds + L.restAfter(k, data); };
        assert.ok(sets.every(k => L.setsFor(stage, known).includes(k)));
        for (let i = 1; i < sets.length; i++) assert.ok(total(sets[i - 1]) <= total(sets[i]), 'the quickest to the end first');
        for (const s of sug.slice(0, 4)) {
          const end = L.stageOf(applyAlgorithm(cube, s.toks.join(' ')));
          // an OLL may solve the corners too (epll); a COLL must
          const want = s.setId === 'oll' ? ['oriented', 'epll', 'auf', 'done'] : s.setId === 'coll' ? ['epll', 'auf', 'done'] : ['done', 'auf'];
          assert.ok(want.includes(end), `${s.label} ${s.toks.join(' ')}: ${end}`);
        }
      }
    }
  });
}

test('what comes after an alg: every PLL, or an edge PLL after a COLL', () => {
  const pll = L.restAfter('oll', SETS), epll = L.restAfter('coll', SETS), best = SETS.pll.data.cases.map(c => c.algs[0].cs / 100);
  assert.ok(pll > Math.min(...best) && pll < Math.max(...best), `${pll}`); assert.ok(epll > 0.4 && epll < pll, `${epll} ${pll}`); assert.strictEqual(L.restAfter('zbll', SETS), 0);
  console.log(`  after an OLL ${pll.toFixed(2)} s, after a COLL ${epll.toFixed(2)} s`);
});

{
  const data = { zbls: SETS.zbls, ols: SETS.ols };
  let seed2 = 11;
  const rand2 = n => { seed2 = (seed2 * 1103515245 + 12345) & 0x7fffffff; return seed2 % n; };
  L.setPrefs({ lastSlot: { zbls: true, ols: true, vls: true, hls: true, wv: true, sv: true } });
  test('last-slot algs for every slot (y turns, mirror) solve the pair and reach their goal', () => {
    let checked = 0;
    for (let n = 0; n < 80; n++) {
      const setId = ['zbls', 'ols'][rand2(2)];
      const kase = data[setId].data.cases[rand2(data[setId].data.cases.length)];
      let cube = A.fromCubie(A.toCubie(kase.state));
      if (rand2(2)) cube = A.mirrorLabels(cube);             // a left slot
      const rot = ['', 'y', 'y2', "y'"][rand2(4)];          // and any of the four
      if (rot) cube = A.labelsOf(applyAlgorithm(cube, rot));
      const found = L.lastSlotAlgs(cube, data, 2);
      assert.ok(found.some(f => f.setId === setId), `${setId} ${kase.name} (${rot}) not found`);
      for (const f of found) {
        const end = L.stageOf(applyAlgorithm(cube, f.toks.join(' ')));
        // (an OLS alg may solve the corners too: epll is an oriented layer)
        const want = f.setId === 'ols' ? ['oriented', 'epll', 'auf', 'done'] : ['eo', 'oriented', 'epll', 'auf', 'done'];
        assert.ok(want.includes(end), `${f.name}: ${f.toks.join(' ')} -> ${end}`);
        checked++;
      }
    }
    assert.ok(checked > 80);
  });
}

{
  const ols = SETS.ols.data, data = { ols: SETS.ols, zbls: SETS.zbls };
  test('each last-slot set on its own: wv alone offers wv cases only; zbls off offers no zbls', () => {
    const vlsOnly = ols.cases.find(c => (c.tags || []).includes('vls') && !c.tags.includes('wv'));
    const wv = ols.cases.find(c => (c.tags || []).includes('wv'));
    assert.ok(vlsOnly && wv, 'the data has subset tags');
    L.setPrefs({ lastSlot: { wv: true } });
    assert.ok(L.lastSlotAlgs(A.fromCubie(A.toCubie(wv.state)), data, 2).some(f => f.setId === 'ols'), 'a wv case with wv on');
    assert.ok(!L.lastSlotAlgs(A.fromCubie(A.toCubie(vlsOnly.state)), data, 2).some(f => f.setId === 'ols'), 'a vls case with only wv on');
    assert.ok(!L.lastSlotAlgs(A.fromCubie(A.toCubie(vlsOnly.state)), data, 2).some(f => f.setId === 'zbls'), 'zbls off');
    L.setPrefs({ lastSlot: { vls: true } });
    assert.ok(L.lastSlotAlgs(A.fromCubie(A.toCubie(vlsOnly.state)), data, 2).some(f => f.setId === 'ols'), 'vls on');
    L.setPrefs({ lastSlot: { zbls: true, ols: true, vls: true, hls: true, wv: true, sv: true } });
  });
}

{
  const d = SETS.oll.data, data = { oll: SETS.oll };
  const sune = after(A.invertAlg(SUNE));
  test('the solver\'s main alg comes first (and is the ghost); every alg of a case is offered, in list order', () => {
    const kase = d.cases.find(c => c.name === 'OLL 27');
    const id = L.caseId('oll', kase);
    const last = kase.algs[kase.algs.length - 1].alg;
    L.setPrefs({ main: { [id]: last } });
    const sug = L.suggestions(sune, data);
    assert.strictEqual(L.bodyOf(sug[0].toks), last);
    assert.ok(sug[0].main);
    L.setPrefs({ main: {} });
    for (const c of d.cases) assert.deepStrictEqual(L.orderedAlgs('oll', c).map(a => a.alg), c.algs.map(a => a.alg), c.name);
  });
  test('two algs of one\'s own: both come first, the quicker one from where the cube arrives', () => {
    const kase = d.cases.find(c => c.name === 'OLL 27'), id = L.caseId('oll', kase), other = kase.algs.find(a => a.pre !== kase.algs[0].pre), two = [other.alg, kase.algs[0].alg];
    L.setPrefs({ main: { [id]: two } });
    const firsts = new Set();
    for (const u of ['', 'U', 'U2', "U'"]) {
      const sug = L.suggestions(applyAlgorithm(sune, u || 'U U\''), data);
      assert.deepStrictEqual(sug.slice(0, 2).map(s => s.alg.alg).sort(), two.slice().sort()); assert.ok(sug[0].main && sug[1].main && !sug[2].main);
      firsts.add(sug[0].alg.alg);
    }
    assert.strictEqual(firsts.size, 2); // (as fast as each other, a U turn apart: each is first from its own angle)
    L.setPrefs({ main: {} });
  });
}

// an alg the solver added and made theirs: suggested first, with the U turns that make it solve the cube
{
  const { AlgTools: T } = require(js('alg-tools.js'));
  const two = (a, u) => T.merged([...a.split(' '), u, ...a.split(' ')].filter(Boolean));
  test('an added alg made the main one is suggested first and solves the case, from every U turn', () => {
    for (const [set, found, want] of [['oll', two("R U2 R' U' R U' R'", 'U2'), 'oriented'], ['pll', two("R U' R U R U R U' R' U' R2", ''), 'done']]) {
      const S = MANIFEST.sets.find(x => x.id === set), names = readJSON(`${set}/names.json`).flat(), cases = readJSON(`${set}/all.2h.json`).c;
      const i = cases.findIndex(c => T.fit(S.roles, c[1], found)), id = names[i][0], f = T.fit(S.roles, cases[i][1], found), alg = found.join(' ');
      L.setPrefs({ main: { [id]: alg }, own: { [id]: [{ alg, pre: f.pre, post: f.post, cs: { '2h': 150 }, cost: { '2h': 150 } }] } });
      for (const a of ['', 'U', 'U2', "U'"]) for (const b of ['', 'U', 'U2', "U'"]) {
        const cube = after([a, A.invertAlg(alg), b].filter(Boolean).join(' ')), s = L.suggestions(cube, { [set]: SETS[set] })[0];
        assert.ok(s.main && s.caseId === id, `${set} ${a} ${b}`);
        const end = L.stageOf(applyAlgorithm(cube, s.toks.join(' ')));
        assert.ok(set === 'pll' ? end === want : ['oriented', 'epll', 'auf', 'done'].includes(end), `${set} ${a}/${b}: ${s.toks.join(' ')} -> ${end}`);
      }
    }
    L.setPrefs({ main: {}, own: {} });
  });
}

// every alg of every case, as the page writes it for a cube with U turns before and after the case
{
  const WANT = { oll: ['oriented', 'epll', 'auf', 'done'], coll: ['epll', 'auf', 'done'], pll: ['done'], zbll: ['done'], '1lll': ['done'], ols: ['oriented', 'epll', 'auf', 'done'], zbls: ['eo', 'oriented', 'epll', 'auf', 'done'] };
  const FULL = new Set(['oll', 'coll', 'pll', 'zbll', 'zbls']); // the big ones: their first three algs (FULL=1: all)
  for (const hand of ['2h', 'oh']) {
    for (const { id } of A.SETS) {
      const d = hand === '2h' ? SETS[id] : await loadSet(id, hand);
      let algs = 0;
      const others = [];
      test(`${id} ${hand}: every case is recognised from the cube and its algs, as offered, solve it`, () => {
        d.data.cases.forEach((kase, n) => {
          assert.ok(kase.state, `${kase.name}: no state`);
          // (PLL cases in ZBLL, solved pairs in ZBLS: left to the sets made for them)
          if (!A.SET_BY_ID[id].accepts(A.toCubie(kase.state))) { others.push(kase.name); return; }
          const pre = A.AUF[n % 4], post = A.AUF[(n >> 2) % 4], slot = id === 'ols' || id === 'zbls';
          // (U turns after the case: the last layer's pieces trade places, the case stays)
          let cube = applyAlgorithm(kase.state, pre);
          if (post && !slot) cube = A.fromCubie(A.mul(A.algCubie(post), A.toCubie(cube)));
          const c = A.toCubie(A.labelsOf(cube)), hit = A.recognize(id, d.index, c);
          assert.ok(hit && d.data.cases[hit.i] === kase, `${kase.name}: recognised as ${hit && d.data.cases[hit.i].name}`);
          for (const a of FULL.has(id) || process.env.FULL ? kase.algs : kase.algs.slice(0, 3)) {
            const text = A.algFor(a, hit, id).text, end = L.stageOf(applyAlgorithm(cube, text));
            assert.ok(WANT[id].includes(end), `${kase.name}: ${text} -> ${end}`);
            algs++;
          }
        });
        assert.ok(algs > d.data.cases.length);
      });
      console.log(`      ${d.data.cases.length} cases, ${algs} algs${others.length ? `; ${others.length} left to other sets: ${others.slice(0, 6).join(', ')}` : ''}`);
    }
  }
}

/** The setup that makes a stored case state from a solved cube (inverse of its first alg). */
function applyAlgorithmText(stateLabels) {
  for (const s of A.SETS) {
    const c = SETS[s.id].data.cases.find(x => x.state === stateLabels);
    if (c) {
      const a = c.algs[0];
      return A.invertAlg([A.AUF[a.pre], a.alg, typeof a.post === 'string' ? a.post : A.AUF[a.post]].filter(Boolean).join(' '));
    }
  }
  throw new Error('case not found');
}

if (failures) { console.log(`${failures} test(s) failed`); process.exit(1); }
console.log('All last-layer tests passed.');
})().catch((e) => { console.error(e); process.exit(1); });
