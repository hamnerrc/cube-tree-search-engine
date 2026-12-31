// Solves in a link: they come back as they were, whatever else is in the address is refused.
'use strict';
const assert = require('assert'), path = require('path'), { SolveShare: S } = require(path.join(__dirname, '../js/solve-share.js'));
const one = { t: 1766500000000, scramble: "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", text: "x2 y2 // inspection\nM2 F' D' F' M D' U // first block\nl U' M2 F' U F R' U2 R' // second block\nU2 F R U' R' U R U2 R' U' F' // cmll\nr U M' U2 M' U L' // eo\nx' U' M' U2 M' U M2 U' // ul + ur\nM' U2 M U2 // last edges", hand: '2h', method: 'Roux', title: 'Größte <b>Lösung</b> 🧊', result: 9.87 };
const plain = { t: 0, scramble: 'R U F', text: "F' U' R'", hand: 'oh' };
(async () => {
  const back = async h => { const r = await S.unpack(h); return r && r.solves; };
  assert.deepStrictEqual(await S.unpack(await S.pack([one], ['white', 'red'])), { solves: [one], colours: ['white', 'red'] }); assert.deepStrictEqual(await back(await S.pack([plain, one, plain])), [plain, one, plain]);
  const link = await S.pack([one]); assert.match(link, /^#share=1[\w-]+$/); assert.ok(link.length < 600, `${link.length} characters for one solve`);
  const many = Array.from({ length: 300 }, (_, i) => ({ ...one, t: one.t + i, title: `solve ${i}`, scramble: one.scramble.split(' ').slice(i % 9).join(' ') })); assert.deepStrictEqual(await back(await S.pack(many)), many);
  console.log(`one solve: ${link.length} characters`);
  // where the browser cannot compress
  const C = globalThis.CompressionStream; delete globalThis.CompressionStream; const long = await S.pack([one]); globalThis.CompressionStream = C; assert.match(long, /^#share=0/); assert.deepStrictEqual(await back(long), [one]);
  // a filmed solve keeps its moments; what is no list of moments is left out
  { const f = { ...one, film: { from: 17467, at: [[0, 33, 216], [566]], unsure: 1 } }; assert.deepStrictEqual(await back(await S.pack([f, one])), [f, one]);
    for (const bad of [5, {}, { from: 1 }, { from: 1, at: [] }, { from: -1, at: [[1]] }, { from: 1, at: [['x']] }, { from: 1, at: [[1e12]] }, { from: 1, at: [[]] }]) assert.deepStrictEqual(await back(await S.pack([{ ...one, film: bad }])), [one]); }
  // not ours, cut off, or made up
  for (const h of ['', '#', '#share=', '#share=1', '#share=2abc', `${link.slice(0, 60)}`, '#share=1!!!', '#top', null, '#share=0' + btoa('{"a":1}'), '#share=0' + btoa('[]'), '#share=0' + btoa('["",[1,"x",{}]]'), '#share=0' + btoa('["",7]')]) assert.strictEqual(await S.unpack(h), null, String(h));
  const odd = await back('#share=0' + btoa(JSON.stringify([['x'], [[{}, ['a'], 'xx', { m: 1 }, 'soon', 5, -3], ['R', 'x'.repeat(30000), 'oh', 'M'.repeat(99), 1e20, 'T'.repeat(500), 1e9]]])));
  assert.ok(odd.every(x => typeof x.scramble === 'string' && typeof x.text === 'string' && x.text.length <= 20000 && ['2h', 'oh'].includes(x.hand) && (x.title || '').length <= 100 && x.t === 0 && x.result === undefined));
  // a small link that would unpack to very much
  const bomb = Buffer.from(require('zlib').deflateRawSync(Buffer.alloc(3e7, 0x20))).toString('base64url'); assert.strictEqual(await S.unpack(`#share=1${bomb}`), null);
  // links of other sites
  assert.deepStrictEqual(S.fromLink("https://cubedb.net/?puzzle=3x3&title=My_solve&scramble=R_U_F-&time=9.99&alg=F_U-_%2F%2F_cross%0AR-_%2F%2F_rest"), { t: 0, scramble: "R U F'", text: "F U' // cross\nR' // rest", hand: '2h', title: 'My solve', result: 9.99 });
  assert.deepStrictEqual(S.fromLink('alg.cubing.net/?setup=R_U&alg=U-_R-'), { t: 0, scramble: 'R U', text: "U' R'", hand: '2h' });
  const by = t => S.fromLink(`https://cubedb.net/?scramble=R&alg=R-_%2F%2F_${t}`).method; assert.deepStrictEqual(['cmll', 'First_block', 'EOLine', '2x2x3', 'cross', '1st_pair'].map(by), ['Roux', 'Roux', 'ZZ-OCLL', 'Petrus', undefined, undefined]);
  for (const a of ['https://example.com/?alg=R', 'R U F', 'https://cubedb.net/', '', null]) assert.strictEqual(S.fromLink(a), null, String(a));
  // a reconstruction as text: only when the lines below the scramble solve it, or it is called a scramble
  { const C = require('../js/facelet-cube.js'), solves = (a, b) => { try { const f = C.applyAlgorithm(C.SOLVED_FACELETS, `${a} ${b.replace(/[()]/g, ' ')}`); return [0, 1, 2, 3, 4, 5].every(k => new Set(f.slice(k * 9, k * 9 + 9)).size === 1); } catch (e) { return false; } }, of = t => S.fromText(t, solves);
    assert.deepStrictEqual(of(`${one.scramble}\n\n${one.text}`), { t: 0, scramble: one.scramble, text: one.text, hand: '2h', method: 'Roux' });
    const y = of(`Somebody - 6.41 official\nScramble: ${one.scramble.replace(/'/g, '\u2019')}\r\n${one.text}`); assert.deepStrictEqual([y.scramble, y.text, y.title, y.result], [one.scramble, one.text, 'Somebody - 6.41 official', 6.41]);
    assert.strictEqual(of(`Scramble\n${one.scramble}\nSolution\n${one.text.split('\n')[0]}`).text, one.text.split('\n')[0]);
    for (const t of [one.text, one.scramble, `${one.scramble}\nR U R'`, `${one.scramble}\n${one.scramble}`, 'R U F', '', null]) assert.strictEqual(of(t), null, String(t));
    // with a slip in it, or not finished: told apart by an empty line or its steps; a long alg in a solution without its scramble is no scramble; a time on a line of its own
    const S1 = "R U2 B2 D' B2 F2 D' F2 R2 F2 U2 L2 R' F2 U' B' R2 D U' B", ALG = "R U R' U' R' F R2 U' R' U' R U R' F' U2 R U";
    for (const t of [`${S1}\n\nx2 R U F`, `${S1}\nR U F // cross`, `${S1}\nR U F\nU R U' R'`]) assert.strictEqual((of(t) || {}).scramble, S1, t);
    for (const t of [`x2 R U F\nU R U' R'\n${ALG}\nU2`, `F R // cross\n${ALG}\nU2`, `${S1}\n${S1}\n${S1}`, `${S1}\n\n${S1}`]) assert.strictEqual(of(t), null, t);
    for (const [line, s] of [['9.8', 9.8], ['12.92', 12.92], ['1:02.45', 62.45], ['Time: 12.92', 12.92], ['Somebody 1:02.45', 62.45]]) assert.strictEqual(of(`${line}\n${S1}\n\nx2 R U F`).result, s, line);
    { const S2 = "F2 U2 R2 D' B2 U F2 L2 D R2 U' B' L' D2 F U' R F2 D' L", two = `A 9.10\n${S1}\n\nx2 R U F // cross\nU R U' // 1st pair\n\nB 8.20\n${S2}\nz2 R F // cross`, l = S.several(two, solves); assert.deepStrictEqual(l.map(x => [x.scramble, x.title, x.result, x.text.split('\n').length]), [[S1, 'A 9.10', 9.1, 2], [S2, 'B 8.20', 8.2, 1]]); assert.strictEqual(S.several(`${S1}\n\nx2 R U F`, solves), null); assert.strictEqual(S.several(`${S1}\n${S2}`, solves), null); }
    assert.deepStrictEqual(S.fromLink(`https://alpha.twizzle.net/edit/?setup-alg=R+U+F%27&alg=F+U%27+%2F%2F+cross%0AR%27`), { t: 0, scramble: "R U F'", text: "F U' // cross\nR'", hand: '2h' });
    const z = of(`${S1}\nTime: 12.92\nSolution:\nx2 R U F // cross`); assert.deepStrictEqual([z.text, z.result], ['x2 R U F // cross', 12.92]); }
  console.log('solve-share passes');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
