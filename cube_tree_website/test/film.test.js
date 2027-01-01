// Solves out of a film: the tables of video files, and what the reader found written as solves that work on the cube.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const { FilmVideo } = require('../js/film-video.js'), { FilmSolves } = require('../js/film-solves.js'), { FilmRead } = require('../js/film-read.js'), { applyAlgorithm, SOLVED_FACELETS } = require('../js/facelet-cube.js');
const file = (f) => { const b = fs.readFileSync(at(f)); return { size: b.length, slice: (x, y) => ({ arrayBuffer: async () => { const p = b.subarray(x, y); return p.buffer.slice(p.byteOffset, p.byteOffset + p.length); } }) }; };
(async () => {
  for (const [name, turned] of [['plain', 0], ['parts', 0], ['upright', 1]]) {
    const v = await FilmVideo.open(file(`film-clips/${name}.mp4`)), t = v.samples.map(s => s.t).sort((a, b) => a - b);
    assert.match(v.codec, /^avc1\.[0-9a-f]{6}$/, name); assert.deepStrictEqual([v.width, v.height, v.turned, t.length], [96, 64, turned, 40], name); assert.ok(v.samples[0].key && v.samples.filter(s => s.key).length >= 3 && v.samples.filter(s => s.key).length < 10);
    t.forEach((x, i) => assert.ok(Math.abs(x - i * 1e6 / 30) < 1000, `${name}: picture ${i} at ${x}`)); const size = fs.statSync(at(`film-clips/${name}.mp4`)).size; assert.ok(v.samples.every(s => s.size > 0 && s.at > 0 && s.at + s.size <= size));
  }
  for (const f of ['film.test.js', 'film-readings.json']) assert.strictEqual(await FilmVideo.open(file(f)), null, f);
  // the solves
  const model = JSON.parse(fs.readFileSync(at('../data/film-write.json'), 'utf8')), list = JSON.parse(fs.readFileSync(at('film-readings.json'), 'utf8')), { solves, unread } = FilmSolves.of(list, { model, group: 'Film', date: 1000 });
  assert.deepStrictEqual(unread, [210000]); assert.deepStrictEqual(solves.map(s => s.title), ['Film 1', 'Film 2', 'Film 3']); assert.deepStrictEqual(solves.map(s => !!s.film.unsure), [false, true, true]);
  for (const s of solves) {
    const lines = s.text.split('\n'), end = applyAlgorithm(applyAlgorithm(SOLVED_FACELETS, s.scramble), lines.map(l => l.replace(/\/\/.*/, '')).join(' ').replace(/\s+/g, ' ').trim());
    assert.ok([0, 1, 2, 3, 4, 5].every(k => new Set(end.slice(9 * k, 9 * k + 9)).size === 1), s.title); assert.strictEqual(s.method, 'CFOP'); assert.strictEqual(lines.filter(l => !/inspection/.test(l)).length, s.film.at.length);
    const t = s.film.at.flat(); assert.ok(t.every((x, i) => !i || x >= t[i - 1]), 'in order'); assert.ok(Math.abs(t[t.length - 1] / 1000 - s.result) < 0.02); assert.strictEqual(s.t, 1000 + s.film.from);
  }
  // a cube read wrong is found again by the turns: pictures of all sides along a solve, the start first taken for another cube
  const { P, SOLVED } = FilmRead, turned = (f, m) => f.map((_, i) => f[P[m][i]]), path_ = [0, 5, 9, 13, 2, 16, 7, 4, 10, 1, 14, 8].map((m, i) => [2 + 3 * i, m]), T = 40; let f = Array.from(SOLVED); for (const m of [3, 7, 12, 1, 17, 9, 4]) f = turned(f, m);
  const start = f, e = { T, w: new Float64Array(6 * T).fill(1), L: new Float64Array(324 * T) }; let i = 0;
  for (let k = 0; k < T; k++) { while (i < path_.length && path_[i][0] <= k) f = turned(f, path_[i++][1]); for (let x = 0; x < 54; x++) for (let c = 0; c < 6; c++) e.L[k * 324 + x * 6 + c] = c === f[x] ? -0.1 : -3; }
  let other = start; for (const m of [3, 0, 5, 2]) other = turned(other, m);
  const A = new Float64Array(324); for (let x = 0; x < 54; x++) for (let c = 0; c < 6; c++) A[x * 6 + c] = c === other[x] ? 0 : -5;
  assert.notDeepStrictEqual(Array.from(FilmRead.cubes(A, 5).Z[0]), start); assert.deepStrictEqual(Array.from(FilmRead.retrace(e, A, path_).Z[0]), start);
  // where a solve ends: parts [seconds, stickers of 24 not in their place, turning]
  { let seen = null; const film = (parts) => { const l = parts.flatMap(([s, bad, turn]) => Array.from({ length: Math.round(15 * s) }, () => [bad, turn])), n = l.length, o = { t: Float64Array.from(l, (_, i) => i * 1000 / 15), present: new Float32Array(6 * n), st: new Float32Array(378 * n), turn: Float32Array.from(l, x => x[1]) };
      l.forEach(([bad], k) => { let left = bad; for (const f of [0, 1, 2]) { o.present[6 * k + f] = 1; for (let i = 0; i < 9; i++) o.st[k * 378 + f * 63 + i * 7 + (i !== 4 && left-- > 0 ? (f + 1) % 3 : f)] = 1; } }); seen = o; return FilmRead.ends(o).map(t => Math.round(t / 100) / 10); };
    assert.deepStrictEqual(film([[5, 14, .5], [2, 0, .1]]), [5]);
    // the stretches read in full after a thin look: around a solve that is not sure, none where all are
    const [E] = FilmRead.ends(seen), sure = new Map([[E, { r: { x: { at: [1000, E] } } }]]);
    assert.deepStrictEqual(FilmRead.unclear(seen, sure), []); assert.deepStrictEqual(FilmRead.unclear(seen, new Map([[E, { r: null }]])).map(l => l.map(Math.round)), [[0, Math.round(E + 1500)]]);
    assert.deepStrictEqual(film([[5, 14, .5], [.6, 2, .6], [1.4, 14, .5], [2, 0, .1]]), [7]);      // nearly solved for a moment, the hands on it
    assert.deepStrictEqual(film([[5, 14, .5], [.6, 0, .1], [1.4, 14, .5], [2, 0, .1]]), [5]);      // solved, then played with
    assert.deepStrictEqual(film([[5, 14, .5], [.6, 0, .1], [2.5, 14, .5], [2, 0, .1]]), [8.1]);      // looked solved, and a whole alg was still to come
    assert.deepStrictEqual(film([[5, 14, .5], [2.5, 0, .1], [2.5, 14, .5], [2, 0, .1]]), [5]);      // solved and looked at, then played with
  }
  // two sides across from each other: the pictures tell which was turned first
  { const T = 30, e = { T, w: new Float64Array(6 * T).fill(1), g: new Float64Array(6 * T).fill(-50), rp: new Float64Array(24 * T), L: new Float64Array(324 * T) }, a = turned(start, 12), b = turned(a, 3); for (let k = 0; k < T; k++) { const f = k < 10 ? start : k < 20 ? a : b; for (let x = 0; x < 54; x++) for (let c = 0; c < 6; c++) e.L[k * 324 + x * 6 + c] = c === f[x] ? -0.1 : -3; }
    const r = { state: start, best: [[20, 3], [20, 12]] }; FilmRead.slips(r, e, Float64Array.from({ length: T }, (_, i) => 33 * i), 6); assert.deepStrictEqual(r.best, [[10, 12], [20, 3]]); }
  // what hands did where the pictures speak against the way found: a wrong turn put right, two turns taken back; a half turn with a pause stays one, and what fits is left alone
  { const t = Float64Array.from({ length: 60 }, (_, i) => 33 * i), num = x => 'URFDLB'.indexOf(x[0]) * 3 + (x[1] === '2' ? 1 : x[1] ? 2 : 0), told = (did, found) => {
      const T = 60, e = { T, w: new Float64Array(6 * T).fill(1), g: new Float64Array(6 * T).fill(-50), rp: new Float64Array(24 * T), L: new Float64Array(324 * T) }; let c = start, i = 0;
      for (let k = 0; k < T; k++) { while (i < did.length && did[i][1] <= k) c = turned(c, num(did[i++][0])); for (let x = 0; x < 54; x++) for (let q = 0; q < 6; q++) e.L[k * 324 + x * 6 + q] = q === c[x] ? -.1 : -3; }
      const r = FilmRead.astray({ state: start, best: found.map(([m, k]) => [k, num(m)]) }, e, t, 6), m = FilmRead.made(r.best.map(x => x[1]), r.best.map(x => t[x[0]]), r.best.map(x => x[2])); return m.turns.map(x => FilmRead.MOVES[x]).join(' ');
    };
    assert.strictEqual(told([['R', 5], ["U'", 15], ['U2', 20], ['F', 30]], [['R', 5], ['U', 20], ['F', 30]]), "R U' U2 F");
    assert.strictEqual(told([['R', 5], ['L', 15], ["U'", 20], ['U', 26], ["L'", 31], ['F', 40], ['D', 50]], [['R', 5], ['F', 40], ['D', 50]]), "R L U' U L' F D");
    assert.strictEqual(told([['R', 5], ['U', 15], ['U', 21], ['F', 30]], [['R', 5], ['U2', 21], ['F', 30]]), 'R U2 F');
    assert.strictEqual(told([['R', 5], ['U', 15], ['F', 30]], [['R', 5], ['U', 15], ['F', 30]]), 'R U F'); }
  // put down one turn short: a +2, the turn that was made and the one that was missing
  { const T = 40, film = (end) => { const e = { T, w: new Float64Array(6 * T).fill(1), g: new Float64Array(6 * T).fill(-50), rp: new Float64Array(24 * T), L: new Float64Array(324 * T) }; for (let k = 0; k < T; k++) for (let x = 0; x < 54; x++) for (let c = 0; c < 6; c++) e.L[k * 324 + x * 6 + c] = c === end[x] ? -.1 : -3; return e; }, r = { best: [[5, 3], [10, 6], [20, 1]] }, S0 = Uint8Array.from(FilmRead.SOLVED); const t = Float64Array.from({ length: T }, (_, i) => 33 * i);
    assert.strictEqual(FilmRead.oneOff(r, film(S0), t), -1); assert.strictEqual(FilmRead.oneOff(r, film(turned(S0, 3)), t), -1); assert.strictEqual(FilmRead.oneOff(r, film(turned(S0, 2)), t), 2);
    { const e = film(turned(S0, 2)), good = film(S0); e.L.set(good.L.subarray(30 * 324), 30 * 324); assert.strictEqual(FilmRead.oneOff({ best: [[5, 3], [10, 6], [15, 0], [30, 0]] }, e, t), -1); }      // (a half turn with a pause)
    const x = { turns: [[1, 1], [2, 1], [0, 2]], at: [100, 200, 300] }; FilmRead.offBy(x, 2, 900); assert.deepStrictEqual(x, { turns: [[1, 1], [2, 1], [0, 1], [0, 1]], at: [100, 200, 300, 900], plus2: true, off: true });
    const y = { turns: [[1, 1], [0, 1]], at: [100, 200] }; FilmRead.offBy(y, 2, 900); assert.deepStrictEqual(y, { turns: [[1, 1], [0, 1]], at: [100, 200], plus2: true, off: true }); }
  // a film that stops before the end: the turns as far as they go, no time, not in the critique
  { const x = { ...list.find(y => y.joined) }, k = x.turns.length - 9, cut = { ...x, turns: x.turns.slice(0, k), at: x.at.slice(0, k), fit: x.fit.slice(0, k), open: true }, { solves: [p] } = FilmSolves.of([cut], { model, group: 'Part', date: 1000 });
    assert.ok(p && p.film.part && !('result' in p) && p.scramble && /cross \(/.test(p.text) && !/undefined|solve/.test(p.text), p && p.text); assert.strictEqual(p.text.split('\n').filter(l => !/inspection/.test(l)).length, p.film.at.length); assert.strictEqual(FilmSolves.of([{ ...cut, open: false }], { model, group: 'Part' }).solves.length, 0); }
  // a timer's list: its scramble and time for the solve that begins with that cube, also where the pictures left another one a little ahead
  { const x = list.find(y => y.joined), own = { scramble: solves[0].scramble, time: 99, result: 99 }, sec = solves[0].result; assert.strictEqual(FilmSolves.named(own.scramble), x.start);
    const near = FilmSolves.of([x], { model, group: 'T', timed: [{ scramble: 'R', time: 1, result: 1 }, { ...own, time: sec + 0.2, result: sec + 0.2 }] }).solves[0]; assert.strictEqual(near.scramble, own.scramble); assert.strictEqual(near.result, solves[0].result + 0.2); assert.strictEqual(FilmSolves.of([x], { model, group: 'T', timed: [own] }).solves[0].result, solves[0].result, 'another time altogether');
    // a +2 and a DNF of the timer; the last turn of a +2 came after the time and is no part of a step
    const one = (y, l = [x]) => FilmSolves.of(l, { model, group: 'T', timed: [y] }).solves[0], plus = one({ ...own, time: sec, result: sec + 2, plus2: true }, [{ ...x, plus2: true }]); assert.strictEqual(plus.result, sec + 2); assert.strictEqual(plus.title, 'T 1 (+2)');
    assert.ok(/\/\/ \+2 \(/.test(plus.text), plus.text); assert.strictEqual(plus.text.split('\n').filter(l => !/inspection/.test(l)).length, plus.film.at.length); const dnf = one({ ...own, time: sec, result: 0, dnf: true }); assert.ok(!('result' in dnf) && dnf.title === 'T 1 (DNF)');
    // without a timer's list: a last turn long after the others was made with the timer stopped
    { const n = x.at.length, slow = { ...x, at: [...x.at.slice(0, -1), x.at[n - 2] + 1700] }, less = (x.at[n - 2] - x.at[0]) / 1000, p = FilmSolves.of([slow], { model, group: 'T' }).solves[0]; assert.ok(Math.abs(p.result - less - 2) < 0.02, String(p.result)); assert.strictEqual(p.title, 'T 1 (+2)'); assert.strictEqual(p.film.plus2, 2); assert.match(p.text, /\/\/ \+2 \(/);
      assert.ok(!FilmSolves.of([{ ...x, at: [...x.at.slice(0, -1), x.at[n - 2] + 600] }], { model, group: 'T' }).solves[0].film.plus2); }
    // the timer's scramble with another turn than the cube had: told, and the solve keeps the scramble that was on the cube
    const m = own.scramble.split(' '), k = 3, meant = m[k][0] + (m[k][1] === '2' ? '' : '2'), said = m.with(k, meant).join(' '), slip = one({ scramble: said, time: sec, result: sec }); assert.deepStrictEqual(slip.film.slip, { at: k + 1, meant, did: m[k] }); assert.strictEqual(slip.scramble, own.scramble); assert.strictEqual(slip.film.timer, said);
    const B = new Float64Array(324); for (let i = 0; i < 54; i++) for (let c = 0; c < 6; c++) B[i * 6 + c] = c === start[i] ? -0.5 : c === other[i] ? -0.3 : -4; const C = FilmRead.cubes(B, 50), l = FilmRead.likely(C.Z, C.z0, B, [Uint8Array.from(start)]);
    assert.notDeepStrictEqual(Array.from(C.Z[0]), start); assert.deepStrictEqual(Array.from(l.Z[0]), start); assert.ok(l.z0.every((v, i) => !i || v <= l.z0[i - 1])); assert.strictEqual(FilmRead.likely(C.Z, C.z0, B, []).Z, C.Z); }
    // turns that could not be read: the time, the pauses and the scramble stay
  { const { FilmSolves } = require('../js/film-solves.js'), model = JSON.parse(fs.readFileSync(at('../data/film-write.json'), 'utf8')), list = JSON.parse(fs.readFileSync(at('film-readings.json'), 'utf8')), x = list.find(y => y.joined), end = x.at[x.at.length - 1], blank = { name: 0, solved: end, joined: false, start: x.start, outline: { from: x.at[0], to: end, still: [[x.at[0] + 500, x.at[0] + 900]] } };
    const whole = FilmSolves.of([x], { model, group: 'B', date: 0 }).solves[0], { solves: [b], unread } = FilmSolves.of([blank], { model, group: 'B', date: 0 }); assert.deepStrictEqual(unread, []); assert.strictEqual(b.text, ''); assert.strictEqual(FilmSolves.named(b.scramble), FilmSolves.named(whole.scramble)); assert.ok(Math.abs(b.result - whole.result) < 0.02); assert.deepStrictEqual(b.film.still, [[500, 900]]);
    // (no cube known: only a timer tells the scramble)
    assert.strictEqual(FilmSolves.of([{ ...blank, start: undefined }], { model, group: 'B', date: 0 }).unread.length, 1);
    // (only a guess of it: the solve is kept, its scramble is said to be unknown; a timer's list gives it)
    const maybe = { ...blank, start: undefined, guess: x.start }, [g] = FilmSolves.of([maybe], { model, group: 'B', date: 0 }).solves; assert.strictEqual(g.film.lost, 1); assert.ok(!('lost' in b.film)); }
{ // what cancels as a whole before the first turn that lasts is no turn, nor is a burst that cancels faster than hands turn; a turn taken back later is one
    const m = t => t.split(' ').map(x => 'URFDLB'.indexOf(x[0]) * 3 + (x[1] === '2' ? 1 : x[1] ? 2 : 0)), said = (t, at) => { const r = FilmRead.made(m(t), at); return [r.turns.length, r.at[0]]; };
    assert.deepStrictEqual(said("U2 R F F' R' U2 R U F", [0, 70, 800, 830, 2200, 2300, 6000, 6300, 6600]), [3, 6000]);
    assert.deepStrictEqual(said("R U F F' U' B", [0, 300, 900, 1300, 1700, 2000]), [6, 0]); assert.deepStrictEqual(said("R U F F' U' B", [0, 300, 330, 540, 545, 900]), [6, 0]); assert.deepStrictEqual(said("R U F U' U F' U' B", [0, 300, 330, 360, 400, 430, 460, 900]), [2, 0]); }
  { // the end of the scrambling, a long standstill, the solve: only that is the solve. A pause after a few turns, or once a cross stands, belongs to it
    const { applyAlgorithm: A, SOLVED_FACELETS: Z } = require('../js/facelet-cube.js'), parse = t => t.split(' ').map(x => ['URFDLB'.indexOf(x[0]), x[1] === '2' ? 2 : x[1] ? 3 : 1]), SOLVE = "R' F D2 L B' D U R U' R' U F' U' F U' R' U R U R' U' R U2 L U' L' U' L U L' U' L' U L F' L F L' F R U R' U' F'", MORE = "R2 B' L2 D F' U2 B R2 U L' D2 F2 R' B2", inverse = t => t.split(' ').reverse().map(x => (x[1] === '2' ? x : x[1] ? x[0] : `${x}'`)).join(' ');
    const made = (moves, gapAt, gap) => ({ start: [...A(Z, inverse(moves))].map(c => 'URFDLB'[Math.floor(Z.indexOf(c) / 9)]).join(''), turns: parse(moves), at: parse(moves).map((_, i) => i * 120 + (i >= gapAt ? gap : 0)) }), early = x => FilmRead.tooEarly(x), x = made(`${MORE} ${SOLVE}`, 14, 4000);
    assert.strictEqual(early(x), 14); assert.strictEqual(FilmRead.without(x, 14).start, made(SOLVE, 0, 0).start); assert.strictEqual(early(made(SOLVE, 3, 2500)), 0); assert.strictEqual(early(made(SOLVE, 8, 5000)), 0); assert.strictEqual(early(made(SOLVE, 0, 0)), 0); }
  { // turns read at the end of the inspection that its pictures contradict are the scramble's
    const { applyAlgorithm: A, SOLVED_FACELETS: Z } = require('../js/facelet-cube.js'), parse = t => t.split(' ').map(x => ['URFDLB'.indexOf(x[0]), x[1] === '2' ? 2 : x[1] ? 3 : 1]), scramble = "R2 B' L2 D F' U2 B R2 U L' D2 F2", state = moves => [...A(Z, moves)].map(c => Math.floor(Z.indexOf(c) / 9));
    const seen = (z, n = 60) => { const o = { t: Float64Array.from({ length: n }, (_, i) => i * 1000 / 15), present: new Float32Array(6 * n), st: new Float32Array(378 * n), turn: new Float32Array(n), ori: new Float32Array(9 * n), thumb: new Float32Array(6 * n) }; for (let k = 0; k < n; k++) for (const f of k < n / 2 ? [0, 1, 2] : [3, 4, 5]) { o.present[6 * k + f] = 1; for (let i = 0; i < 9; i++) o.st[k * 378 + f * 63 + i * 7 + z[f * 9 + i]] = 1; } return o; };
    const names = 'URFDLB', x = { start: state(scramble).map(v => names[v]).join(''), turns: parse("U R' F D2 L B' D U R U' R' U F'") }, C = new Float64Array(36).fill(.01); for (let i = 0; i < 6; i++) C[i * 7] = .95;
    const p = { ...FilmRead.DEF, cal: C }; assert.strictEqual(FilmRead.leftOver(x, seen(state(scramble)), p), 0); assert.strictEqual(FilmRead.leftOver(x, seen(state(`${scramble} U R' F`)), p), 3); }
  { // the turning begins where the pictures disagree for a second: later ones that agree again by chance do not move it
    const { applyAlgorithm: A, SOLVED_FACELETS: Z } = require('../js/facelet-cube.js'), state = m => [...A(Z, m)].map(c => Math.floor(Z.indexOf(c) / 9)), scramble = "R2 B' L2 D F' U2 B R2 U L' D2 F2", calm = state(scramble), on = state(`${scramble} U R' F D2`), turns = "F R U R' D L' B U2 R F' L D' B2".split(' '), late = turns.map((_, i) => state(`${scramble} ${turns.slice(0, i + 1).join(' ')}`)), C = new Float64Array(36).fill(.01); for (let i = 0; i < 6; i++) C[i * 7] = .95;
    // (one sticker of each picture is off: near enough for a picture, not for a cube that stands still)
    const off = k => calm.map((c, i) => (i === [0, 10, 20, 2, 12, 24][k % 6] ? (c + 1) % 6 : c)), l = Array.from({ length: 330 }, (_, k) => (k < 120 ? calm : k < 140 ? on : k < 215 ? off(k) : late[(k >> 1) % late.length])), n = l.length;
    const o = { t: Float64Array.from(l, (_, i) => i * 1000 / 15), present: new Float32Array(6 * n), st: new Float32Array(378 * n), turn: new Float32Array(n), ori: new Float32Array(9 * n), thumb: new Float32Array(576 * n), box: new Float32Array(4 * n) };
    l.forEach((z, k) => { for (const f of k < 60 ? [3, 4, 5] : [0, 1, 2]) { o.present[6 * k + f] = 1; for (let i = 0; i < 9; i++) o.st[k * 378 + f * 63 + i * 7 + z[f * 9 + i]] = 1; } });
    const b = FilmRead.inspection(o, FilmRead.solvedness(o), o.t[n - 1], -1e9, { ...FilmRead.DEF, cal: C, fast: 40 }); assert.ok(Math.abs(b.c - 8000) < 200, `the turning begins at ${b.c}`); }
  { // a block gives a pause in the middle of a solve away as a cross does; a pause in the first turns seen from one side is not the inspection when a longer, clearer one ends before it
    const { applyAlgorithm: A, SOLVED_FACELETS: Z } = require('../js/facelet-cube.js'), state = m => [...A(Z, m)].map(c => Math.floor(Z.indexOf(c) / 9)), scramble = "R2 B' L2 D F' U2 B R2 U L' D2 F2", C = new Float64Array(36).fill(.01); for (let i = 0; i < 6; i++) C[i * 7] = .95;
    for (const [m, made] of [[scramble, false], ["R U R' U2 M' U2 M U R", true], ["R U2 R' M U' M' R2 U", true], ["R U F' R2 U' F R U2 F2 R'", true], ["R U F' L2 U' B R U2 F2 D'", false]]) assert.strictEqual(FilmRead.crossed(state(m)), made, m);
    const calm = state(scramble), late = "F R U R' D L' B U2 R F' L D' B2".split(' ').map((_, i, l) => state(`${scramble} ${l.slice(0, i + 1).join(' ')}`)), pause = k => late[5].map((c, i) => (k % 4 === 0 && i === k / 4 % 4 ? (c + 1) % 6 : c));
    const film = l => { const n = l.length, o = { t: Float64Array.from(l, (_, i) => i * 1000 / 15), present: new Float32Array(6 * n), st: new Float32Array(378 * n), turn: new Float32Array(n), ori: new Float32Array(9 * n), thumb: new Float32Array(576 * n), box: new Float32Array(4 * n) }; l.forEach(([z, sides], k) => { for (const f of sides) { o.present[6 * k + f] = 1; for (let i = 0; i < 9; i++) o.st[k * 378 + f * 63 + i * 7 + z[f * 9 + i]] = 1; } }); return o; };
    const o = film(Array.from({ length: 390 }, (_, k) => (k < 120 ? [calm, k < 60 ? [3, 4, 5] : [0, 1, 2]] : k < 150 ? [late[(k >> 1) % 5], [0, 1, 2]] : k < 190 ? [pause(k), [0]] : [late[(k >> 1) % late.length], [0, 1, 2]]))), b = FilmRead.beginning(o, FilmRead.solvedness(o), o.t[389], -1e9, { ...FilmRead.DEF, cal: C, fast: 40 });
    assert.ok(Math.abs(b.c - 8000) < 200, `the solve begins at ${b.c}`);
    // (and what is known to lie in the middle of the solve is passed over; nothing before it: none)
    const back = past => FilmRead.beginning(o, FilmRead.solvedness(o), o.t[389], -1e9, { ...FilmRead.DEF, cal: C, fast: 40 }, past), y = back(10000); assert.ok(y && y.c > 7000 && y.c < 8200, `further back it begins at ${y && y.c}`); assert.strictEqual(back(1000), null); }
  { // a last alg left out: the pictures after the last turn show the cube unsolved
    const { applyAlgorithm: A, SOLVED_FACELETS: Z } = require('../js/facelet-cube.js'), state = m => [...A(Z, m)].map(c => Math.floor(Z.indexOf(c) / 9)), open = state("F R U R' U' F' R U R' U R U2 R' L2 D"), done = state(''), film = l => { const n = l.length, o = { t: Float64Array.from({ length: n }, (_, i) => i * 100), present: new Float32Array(6 * n), st: new Float32Array(378 * n), turn: new Float32Array(n), ori: new Float32Array(9 * n), thumb: new Float32Array(6 * n) }; l.forEach((z, k) => { for (const f of [0, 1, 2]) { o.present[6 * k + f] = 1; for (let i = 0; i < 9; i++) o.st[k * 378 + f * 63 + i * 7 + z[f * 9 + i]] = 1; } }); return o; }, many = (z, n) => Array(n).fill(z);
    assert.strictEqual(FilmRead.cutShort(0, 1500, film([...many(open, 14), ...many(done, 6)])), true); assert.strictEqual(FilmRead.cutShort(0, 1500, film([...many(open, 4), ...many(done, 16)])), false); assert.strictEqual(FilmRead.cutShort(1300, 1500, film([...many(open, 14), ...many(done, 6)])), false); }
  { // two cubes in the picture: the one that only stands there is told from the one that is solved, also where that one was put down for a while
    const { FilmEyes } = require('../js/film-eyes.js'), hit = (a, b) => Math.min(a[0] + a[2], b[0] + b[2]) > Math.max(a[0], b[0]) && Math.min(a[1] + a[3], b[1] + b[3]) > Math.max(a[1], b[1]);
    // the finder: of the cubes in the part looked at and not covered the largest first, as the real one gives a single cube
    const scene = (own, beside) => { const f = new FilmEyes.Film(1920, 1080), find = f.looks; f.looks = async function (l, x = 0, y = -420, side = 1920, bare = null) { const out = l.map(t => { const c = [own(t), beside].filter(b => b && hit(b, [x, y, side, side]) && !(bare || []).some(o => hit(o, [b[0] + b[2] / 2, b[1] + b[3] / 2, 1, 1]))); return { box: c.length ? c.sort((a, b) => b[2] - a[2])[0].slice() : null, score: c.length ? 1 : 0 }; }); if (!bare) for (let i = 0; i < l.length; i++) if (this.other(out[i].box)) out[i] = (await this.looks([l[i]], x, y, side, this.others))[0]; return out; }; assert.ok(find); return f; };
    const own = t => (t < 60 ? null : t % 200 < 60 ? [1440, 410, 180, 180] : [1300 + 100 * Math.sin(t / 9), 260 + 50 * Math.cos(t / 7), 180, 180]), stand = [928, 492, 194, 194];
    const two = scene(own, stand); let wrong = 0; for (let t = 0; t < 800; t++) { const b = await two.track(t); if (t > 250 && (!b || b[0] < 1100)) wrong++; } assert.strictEqual(two.others.length, 1); assert.ok(two.other(stand)); assert.strictEqual(wrong, 0);
    const one = scene(own, null); for (let t = 0; t < 800; t++) await one.track(t); assert.strictEqual(one.others.length, 0); }
  { // what is turned after the cube was solved is not of the solve; an overshot last turn is
    const { SOLVED: S, MOVES } = FilmRead, m = t => t.split(' ').map(x => 'URFDLB'.indexOf(x[0]) * 3 + (x[1] === '2' ? 1 : x[1] ? 2 : 0)), alg = m("R U R' U' R' F R2 U' R' U' R U R' F'"), back = [...alg].reverse().map(v => v % 3 === 1 ? v : v - v % 3 + 2 - v % 3), start = back.reduce((z, v) => FilmRead.turned(z, v), Uint8Array.from(S)), path = more => [...alg, ...m(more)].map((v, i) => [i < alg.length ? i : 20 + 3 * i, v]);
    // (readings with two sides in view, all solved or half of the stickers not)
    const view = solved => { const T = 200, o = { t: Float64Array.from({ length: T }, (_, i) => i * 100), present: new Float32Array(6 * T), st: new Float32Array(378 * T) }; for (let k = 0; k < T; k++) for (const f of [0, 1]) { o.present[6 * k + f] = 1; for (let i = 0; i < 9; i++) o.st[k * 378 + f * 63 + i * 7 + (solved || i % 2 === 0 ? f : 2)] = 1; } return o; }, yes = view(true), no = view(false);
    assert.ok(MOVES); assert.strictEqual(FilmRead.played(start, path("R U U' R'"), yes).length, alg.length); assert.strictEqual(FilmRead.played(start, path("R U U' R'"), no).length, alg.length + 4);
    assert.strictEqual(FilmRead.played(start, alg.map((v, i) => [i, v]), yes).length, alg.length); assert.strictEqual(FilmRead.played(start, [...alg.map((v, i) => [i, v]), [15, 0], [16, 2]], yes).length, alg.length + 2); }
  console.log('film passes');
})().catch((x) => { console.error(x); process.exit(1); });
