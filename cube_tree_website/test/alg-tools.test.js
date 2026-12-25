// js/alg-tools.js against the cube and against the algs the site ships.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { AlgTools: T } = require('../js/alg-tools.js');
const D = path.join(__dirname, '..', 'data', 'algs'), read = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const MAN = read('manifest.json'), AUF = ['', 'U', 'U2', "U'"];
let ok = 0; const test = (name, f) => { f(); ok++; console.log(`PASS: ${name}`); };
const full = T.solvedView('P'.repeat(20));


// a sample of every set and both hands: [set, case, alg]
const SAMPLE = [];
for (const S of MAN.sets) for (const h of ['2h', 'oh']) {
  const files = S.whole ? ['all'] : S.subs.map(s => s[0]);
  for (const f of files.filter((_, i) => i % Math.ceil(files.length / 4) === 0)) {
    const cs = read(`${S.id}/${f}.${h}.json`).c, step = Math.max(1, Math.floor(cs.length / 12));
    for (let i = 0; i < cs.length; i += step) for (const a of cs[i][2].slice(0, 5)) SAMPLE.push([S, cs[i], a]);
  }
}

test(`the turns of the faces are the alg: ${SAMPLE.length} listed algs, on the cube`, () => {
  for (const [, , a] of SAMPLE) {
    const toks = a[0].split(' '), end = T.act(full, toks), faces = T.act(full, T.faceTurns(toks).map(([f, n]) => T.NAME(f, n)));
    const hold = T.endHold(T.inverse(toks));
    assert.strictEqual(T.act(faces, hold).join(''), end.join(''), a[0]);
  }
});
// the sets with several finished states: those the algs of one half of the cases leave, tried on the other half
const POST = x => (typeof x === 'string' ? x : AUF[x]), OPEN = S => S.id === 'eolr' || S.menu === 'Mehta', FINISHED = {};
for (const S of MAN.sets.filter(OPEN)) {
  const cs = (S.whole ? ['all'] : S.subs.map(s => s[0])).flatMap(f => read(`${S.id}/${f}.2h.json`).c);
  S.half = new Set(cs.filter((_, i) => i % 2).map(c => c[1]));
  FINISHED[S.id] = T.finishedStates(cs.filter((_, i) => i % 2).flatMap(c => c[2].map(a => [c[1], AUF[a[1]], a[0], POST(a[2])])));
}
const fits = (S, state, toks) => (S.menu === 'F2L' ? T.fitPair(S.roles, state, toks) : OPEN(S) ? T.fitFinished(state, toks, FINISHED[S.id], S.menu === 'Mehta') : T.fit(S.roles, state, toks));
test('every listed alg fits its case, with U turns that solve it', () => {
  let same = 0, n = 0; const bad = {};
  for (const [S, c, a] of SAMPLE) {
    if (OPEN(S) && S.half.has(c[1])) continue;
    const toks = a[0].split(' '), f = fits(S, c[1], toks);
    if (!f) { (bad[S.id] = bad[S.id] || []).push(a[0]); continue; }
    const left = T.act([...c[1]], [f.pre, ...toks, ...f.post.split(' ')]);      // (a slot left open is not part of the end)
    assert.strictEqual((f.open ? left.map((x, i) => (f.end[i] === '.' ? '.' : x)) : left).join(''), f.end, `${S.id} ${a[0]}`);
    if (S.menu === 'F2L') assert.strictEqual(f.open, a[5] >> 2, `${S.id} ${a[0]}: the slots it needs open`);
    n++; if (f.pre === AUF[a[1]]) same++;
  }
  console.log(`  ${n} algs; the same first U turn as in the list for ${same}`);
  assert.deepStrictEqual(Object.entries(bad).map(([k, v]) => `${k} ${v.length}: ${v[0]}`), []);
});
test('an alg that lost its last turn, or belongs to another case, is refused', () => {
  const taken = [];                                      // (a last turn that only turned the last layer comes back as the turn after)
  for (const [i, [S, c, a]] of SAMPLE.entries()) {
    if (i % 5 || S.id === 'eolr' || (OPEN(S) && S.last)) continue;
    const toks = a[0].split(' ');
    if (!'UDuxyz'.includes(toks[toks.length - 1][0]) && !(S.id === 'cmll' && /[rlM]/.test(toks[toks.length - 1])) && (fits(S, c[1], toks.slice(0, -1)) || { post: 'U' }).post === '') taken.push(`${S.id} short ${a[0]}`);
    const other = SAMPLE.find(x => x[0] === S && x[1][1] !== c[1]);
    if (fits(S, other[1][1], toks)) taken.push(`${S.id} other ${a[0]}`);
  }
  assert.deepStrictEqual(taken, []);
  assert.strictEqual(T.fit('P'.repeat(20), full.join(''), ['Q']), null);
});
test('same turns in another grip', () => {
  const k = T.sameTurnsKey;
  assert.strictEqual(k("R U R' U'"), k("y' F U F' U'")); assert.strictEqual(k("r U R'"), k("x L U R'")); assert.strictEqual(k("M' U M"), k("R' r U R r'"));
  assert.strictEqual(k("U R U R' U2"), k("R U R'")); assert.strictEqual(k('(R L) U'), k('L R'));
  assert.notStrictEqual(k("R U R' U'"), k("R U' R' U")); assert.notStrictEqual(k("R U R' U R"), k("L' U' L U' L'"));
});
test('turns of one layer in a row are merged', () => {
  const m = a => T.merged(T.clean(a)).join(' ');
  assert.strictEqual(m("R U U R' R U2"), "R"); assert.strictEqual(m("R2 R' (U' U')"), 'R U2'); assert.strictEqual(m("Rw r'"), ''); assert.strictEqual(m("R L R'"), "R L R'");
});
test('R3 is a move of its own for the wrists, R\' for the cube', () => {
  const { TimeModel } = require('../js/time-model.js'), S = TimeModel.model('2h').forSet('PLL'), solved = [...'URFDLB'].flatMap(f => Array(9).fill(f));
  const pro = "R' U R' U' R3 U' R' U R U R2", plain = "R' U R' U' R' U' R' U R U R2", after = a => T.act(solved, a.split(' ')).join('');
  assert.strictEqual(T.merged(T.clean(pro)).join(' '), pro); assert.strictEqual(after(pro), after(plain)); assert.strictEqual(T.sameTurnsKey(pro), T.sameTurnsKey(plain));
  assert.strictEqual(T.clean("U3' D3 R3' L3 Rw3 M3'").join(' '), "U D' R3' L3 r3 M"); assert.strictEqual(T.merged(T.clean('R3 R')).join(' '), '');
  assert.strictEqual(T.mirrorAlg(pro), "L U' L U L3' U L U' L' U' L2"); assert.strictEqual(T.mirrorAlg(T.mirrorAlg(pro)), pro);
  assert.strictEqual(after(T.inverse(pro.split(' ')).join(' ')), after(T.inverse(plain.split(' ')).join(' ')));
  // no regrip on the way, so it ranks above the plain spelling
  const grips = a => TimeModel.marks(a).slice(1).flat().length; assert.strictEqual(grips(pro), 0); assert.ok(grips(plain) > 0); assert.ok(S.score(pro) < S.score(plain));
  assert.ok(S.score(T.mirrorAlg(pro)) < S.score(T.mirrorAlg(plain)), 'the same for the left hand');
});
test('triggers', () => {
  const show = a => T.triggers(a.split(' ')).map(([t, g]) => (g ? `(${t.join(' ')})` : t.join(' '))).join(' ');
  assert.strictEqual(show("F R U R' U' F'"), "F (R U R' U') F'");
  assert.strictEqual(show("R U R' U' R' F R F'"), "(R U R' U') (R' F R F')");
  for (const [, , a] of SAMPLE) assert.strictEqual(T.triggers(a[0].split(' ')).flatMap(g => g[0]).join(' '), a[0]);
});
console.log(`\nAll ${ok} alg-tools tests passed.`);
