// csTimer sessions on their way to the Solves page (js/solves-add.js): which ones count, what a solve becomes, the turns of a smart cube.
const assert = require('assert'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f);
Object.assign(global, require(js('facelet-cube.js')), require(js('cstimer-file.js')), require(js('big-store.js')));
const { SolvesAdd: A } = require(js('solves-add.js')), S1 = "R U R' U' F2 D L2 B U2 R2 D' F L U B2 R' D2 L' F' U", S2 = `${S1} R`;
const turns = "R' U' F L D2 R B2 U' L' F' D R2 U2 B' L2 D' F2 U R U' R'".split(' ').map((m, i) => `${m}@${i * 150}`).join(' ');
const file = JSON.stringify({ session1: [[[0, 9870], S1, 'pb', 1700000000, [turns, '333']], [[2000, 10000], S2, '', 1700000100], [[-1, 8000], `${S1} L`, '', 1700000200], [[0, 9000], '', '', 1700000300]], session2: [[[0, 45000], "Rw U2 Fw", '', 1700000400]], session3: [[[0, 15000], S1, '', 1700000500]],
  properties: { sessionData: JSON.stringify({ 1: { name: 'main', opt: {}, rank: 1 }, 2: { name: 'big', opt: { scrType: '444wca' }, rank: 2 }, 3: { name: 'OH', opt: { scrType: '333oh' }, rank: 3 } }) } });
const x = A.look(file); assert.deepStrictEqual(x.rows.map(r => [r.name, r.hand, r.solves.length, r.all, r.turns]), [['csTimer main', '2h', 3, 4, 1], ['csTimer OH', 'oh', 1, 1, 0]]); assert.strictEqual(x.others, 1);
const l = x.rows[0].solves.map(s => A.solve(s, 'csTimer main', '2h', 'CFOP'));
assert.deepStrictEqual([l[0].result, l[0].title, l[0].t, l[0].scramble, l[0].group], [9.87, 'pb', 1700000000000, S1, 'csTimer main']);
assert.strictEqual(l[1].result, 12); assert.strictEqual(l[2].result, undefined); assert.strictEqual(l[2].title, 'DNF (8.00)'); assert.strictEqual(l[1].text, '');
// turns are kept only where they solve the cube
if (l[0].text) assert.strictEqual(new Set(applyAlgorithm(applyAlgorithm(SOLVED_FACELETS, S1), l[0].text).slice(0, 9)).size, 1);
const solved = S1.split(' ').reverse().map(m => (m.endsWith("'") ? m[0] : m.endsWith('2') ? m : `${m}'`)), good = A.solve({ ...x.rows[0].solves[0], moves: solved.map((m, i) => `${m}@${i * 100}`).join(' ') }, 'g', '2h', ''); assert.strictEqual(good.text, solved.join(' '));
// it stays when what was written goes; one written here does not; back after deleting
const { BigStore: B } = global, w = { text: '', hand: '2h', t: 5 }; assert.ok(B.edit(l[1], w, S2).group); assert.strictEqual(B.edit({ t: 1, scramble: S1, text: 'R', hand: '2h' }, w, S1), null); assert.strictEqual(B.edit(null, w, S1), null); assert.strictEqual(B.edit(null, { ...w, group: 'g', first: 3 }, S1).t, 3);
assert.strictEqual(A.look('nonsense').rows.length, 0); console.log('csTimer solves pass');
