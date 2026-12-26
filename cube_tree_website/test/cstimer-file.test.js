// csTimer's files: the whole export old and new, .csv, the list of times, what an event is, damaged and cut files, the turns of smart and virtual cubes. All solves are made up.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), J = f => path.join(__dirname, '../js', f);
const { CsTimerFile: C } = require(J('cstimer-file.js')), F = require(J('facelet-cube.js'));
const A = "D' R2 U L2 U' R2 D B2 D F2 R' F2 U B' U2 L2 D2 R' F", B = "F' R2 U' F2 R2 U' B2 F2 D' R2 U2 R2 D2 R B2 R' F' L F R U2", FOUR = "Uw R' D2 U F' R Uw' Bw' R F Lw D2 Rw U2 L Fw D Rw2 F' Uw L2 B Uw' R2 Fw U' L D2 R B Rw F2 U L' Fw2 D' R U2 B L";
const inverse = s => s.split(' ').reverse().map(t => (t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : `${t}'`)).join(' '), record = (moves, step = 100) => moves.split(' ').map((m, i) => `${m}@${i * step}`).join(' ');
const file = (sessions, sessionData, more = {}) => JSON.stringify({ ...Object.fromEntries(sessions.map((s, i) => [`session${i + 1}`, s])), properties: { sessionData: JSON.stringify(sessionData), ...more } });
const reasons = r => r.skipped.map(s => [s.reason, s.session, s.count]);

// ---- the whole export: order, names, penalties, phases, dates ----
let r = C.read(file([
  [[[0, 12340], A, '', 1650000000], [[2000, 15000], B, 'locked up; "again"\nand 🙂 <b>x</b>', 1650000060], [[-1, 9876], A, '', 1650000120], [[0, 20000, 14500, 9000, 2000], B, '', 1650000180]],
  [], [[[0, 30000], A, '', 1650000240]], [[[0, 45000], FOUR, '', 0]],
], { 1: { name: 'main', opt: {}, rank: 2 }, 2: { name: 2, opt: {}, rank: 1 }, 3: { name: 'one hand', opt: { scrType: '333oh' }, rank: 4 }, 4: { name: 4, opt: { scrType: '444wca' }, rank: 3 } }));
assert.deepStrictEqual(r.sessions.map(s => [s.name, s.type, s.event, s.solves.length]), [['main', '333', '333', 4], ['4', '444wca', '444', 1], ['one hand', '333oh', '333oh', 1]]); assert.deepStrictEqual(r.skipped, []);
const [plain, two, dnf, parts] = r.sessions[0].solves;
assert.deepStrictEqual(plain, { time: 12.34, penalty: 0, phases: null, scramble: A, comment: '', date: 1650000000000, moves: null, cube: null, puzzle: null });
assert.deepStrictEqual([two.time, two.penalty, two.comment], [15, 2, 'locked up; "again"\nand 🙂 <b>x</b>']); assert.deepStrictEqual([dnf.time, dnf.penalty], [9.876, 'DNF']);
assert.deepStrictEqual(parts.phases, [2, 9, 14.5, 20]); assert.strictEqual(r.sessions[1].solves[0].date, null);
// (a byte order mark, indented, the table not packed into a text)
assert.strictEqual(C.read(`\uFEFF${JSON.stringify({ session1: [[[0, 1000], A, '', 1]], properties: { sessionData: { 1: { name: 'n', opt: { scrType: '333oh' } } } } }, null, 1)}`).sessions[0].event, '333oh');
// until 2017: each session a text, no dates, names and types in lists of their own
r = C.read(JSON.stringify({ session1: JSON.stringify([[[0, 21000], A, 'say "hi"'], [[2000, 22000], B, '']]), session2: '[]', session3: JSON.stringify([[[-1, 0], A, '']]), session4: '', properties: { sessionName: '{"1":"first","3":3}', sessionScr: '{"1":"333","3":"333ni"}' } }));
assert.deepStrictEqual(r.sessions.map(s => [s.name, s.event, s.solves.length]), [['first', '333', 2], ['3', '333bf', 1]]); assert.deepStrictEqual([r.sessions[0].solves[0].comment, r.sessions[0].solves[0].date], ['say "hi"', null]); assert.deepStrictEqual(r.skipped, []);
// without properties nobody knows the type
assert.deepStrictEqual(C.read(JSON.stringify({ session2: [[[0, 1000], A, '', 1]] })).sessions.map(s => [s.name, s.type, s.event]), [['2', null, null]]);

// ---- what a session is ----
const like = scramble => [{ scramble }], event = (type, scramble = A) => C.eventOf(type, like(scramble));
assert.deepStrictEqual(['333', '333oh', '333ni', '333fm', 'r3ni', '222so', '777wca', 'mgmp', 'pyrso', 'skbso', 'clkwca', 'sqrs', '444bld'].map(t => event(t)), ['333', '333oh', '333bf', '333fm', '333mbf', '222', '777', 'minx', 'pyram', 'skewb', 'clock', 'sq1', '444bf']);
assert.deepStrictEqual(['pll', 'zbll', 'f2l', 'lsll2', '2gen', 'easyc', 'edges'].map(t => event(t)), Array(7).fill('part')); assert.deepStrictEqual(['ftoso', 'r234w', '888'].map(t => event(t)), Array(3).fill('other'));
assert.deepStrictEqual(['input', 'remoteComp', 'blank', '333custom', undefined, 7, 'a <b>', '__proto__!'].map(t => event(t)), Array(8).fill(null));
// another cube timed in a session that says 3x3; no scramble says nothing against it; a few odd ones do not either
assert.strictEqual(event('333', FOUR), null); assert.strictEqual(event('333', "F R' U R' F U2 F U2 R' U'"), null); assert.strictEqual(event('333', ''), '333'); assert.strictEqual(C.eventOf('333', [...like(A), ...like(B), ...like('R U')]), '333');

// ---- what is no solve is counted, the rest is there ----
r = C.read(file([[[[0, 5000], A, '', 1], 'x', null, [], [['fast', 5000], A, '', 1], [[0], A, '', 1], [[0, null], A, '', 1], [[0, -5], A, '', 1], [['2000', '7000'], null, 5, 'soon', { a: 1 }]]], { 1: { name: 'odd', opt: null } }));
assert.deepStrictEqual(r.sessions[0].solves.map(s => [s.time, s.penalty, s.scramble, s.comment, s.date, s.moves]), [[5, 0, A, '', 1000, null], [7, 2, '', '5', null, null]]); assert.deepStrictEqual(reasons(r), [['no-solve', 'odd', 3], ['no-time', 'odd', 4]]);
for (const x of [undefined, null, 5, {}, '', ' ', 'hello', '{}', '[]', 'null', '12', '{"a":1}', 'a,b\n1,2', '[['.repeat(1e5), '\0\0', '{"properties":{}}']) assert.deepStrictEqual(C.read(x), { sessions: [], skipped: [{ reason: 'not-cstimer', session: null, count: 1 }] });
for (const x of ['{"session1":5}', '{"session1":"x"}', '{"session1":{}}', '{"session1":[[[', '{"session1":', '{"session1":"[[[0,1', '{"session1":"\\', '{"session1":[],"properties":"{"}', `{"session1":${'['.repeat(1e6)}`]) assert.deepStrictEqual(C.read(x).sessions, [], x.slice(0, 40));

// ---- cut off and damaged: every solve before the cut ----
const many = Array.from({ length: 60 }, (_, i) => [[0, 10000 + i], i % 2 ? A : B, i % 7 ? '' : 'a ],[[ "session9":[[ \\ }', 1650000000 + i]), all = file([many.slice(0, 30), many.slice(30)], { 1: { name: 'a', opt: {} }, 2: { name: 'b', opt: {} } });
const ends = [], times = x => x.sessions.flatMap(s => s.solves.map(v => v.time)); { let at = 0; for (const s of many) { at = all.indexOf(JSON.stringify(s), at) + JSON.stringify(s).length; ends.push(at); } }
for (let cut = 0; cut < all.length; cut += 7) { const got = C.read(all.slice(0, cut)); assert.deepStrictEqual(times(got), many.slice(0, ends.filter(e => e <= cut).length).map(s => s[0][1] / 1000), `cut at ${cut}`); assert.ok(got.skipped.length, `cut at ${cut} is not said`); }
r = C.read(all.slice(0, ends[40] + 9)); assert.deepStrictEqual(r.sessions.map(s => [s.name, s.type, s.event, s.solves.length]), [['1', null, null, 30], ['2', null, null, 11]]); assert.deepStrictEqual(reasons(r), [['cut', '2', 1]]);
// one solve spoilt: only that one is lost, and the names are still there
for (const spoil of [s => s.replace('[0,', '[0;'), s => s.replace(',"', ',""'), s => s.replace(']', ''), s => s.slice(5)]) {
  const bad = all.replace(JSON.stringify(many[12]), spoil(JSON.stringify(many[12]))); r = C.read(bad);
  assert.deepStrictEqual(times(r), many.filter((_, i) => i !== 12).map(s => s[0][1] / 1000)); assert.deepStrictEqual(r.sessions.map(s => [s.name, s.event]), [['a', '333'], ['b', '333']]); assert.ok(r.skipped.every(s => s.reason === 'broken'));
}
const old = JSON.stringify({ session1: JSON.stringify(many.slice(0, 30)), session2: JSON.stringify(many.slice(30)) }); r = C.read(old.slice(0, old.length - 700)); assert.strictEqual(r.sessions[0].solves.length, 30); assert.ok(r.sessions[1].solves.length > 15); assert.deepStrictEqual(reasons(r), [['cut', '2', 1]]);

// ---- one session as .csv ----
r = C.read(`No.;Time;Comment;Scramble;Date;P.1;P.2\r\n1;1:12.34;;${A};2022-02-02 20:20:20;1:12.34;\r\n2;14.21+;"a;b ""c""\nd";${B};2022-02-02 20:21:00;8.11;4.10\r\n3;DNF(9.87);"hm" he said;${A};N/A;9.87;\r\n4;soon;;${A};N/A;1;\r\n5;11.1`);
assert.deepStrictEqual(r.sessions.map(s => [s.name, s.type, s.event]), [[null, null, null]]); const rows = r.sessions[0].solves;
assert.deepStrictEqual(rows.map(s => [s.time, s.penalty, s.comment, s.scramble, s.phases]), [[72.34, 0, '', A, null], [12.21, 2, 'a;b "c"\nd', B, [8.11, 12.21]], [9.87, 'DNF', '"hm" he said', A, null]]); assert.deepStrictEqual(reasons(r), [['no-time', null, 1], ['cut', null, 1]]);
assert.deepStrictEqual([rows[0].date, rows[2].date], [new Date(2022, 1, 2, 20, 20, 20).getTime(), null]);
assert.strictEqual(C.read(`No.,Time,Comment,Scramble,Date,P.1\n1,1:00:01.50,,${A},2022-02-02 20:20:20,3601.5\n`).sessions[0].solves[0].time, 3601.5); assert.deepStrictEqual(C.read('No.;Time;Comment;Scramble;Date;P.1'), { sessions: [], skipped: [] });

// ---- the list of times, whatever the language ----
{ // copied from the text under a video: one space between the parts, other quote marks and spaces, words around it, or all in one line
  const l = [`U2 R' F L2 D B U2 R2 D' F L U B2 R' D2`, `D2 L' F' U R2 B2 U' L D2 F2 R U2 B'`], text = `New best!\n0:12 start\n1. my cube\nGenerated By csTimer+ on 2025-01-02\navg of 5: 5.25\n\nTime List:\n1. 4.81   ${l[0]}   \n2. (3.72)   ${l[1]} \n\nMusic: some song\n#cubing`;
  for (const [n, t] of Object.entries({ plain: text, one: text.replace(/ +/g, ' '), hard: text.replace(/ {2,}/g, '\u00a0 ').replace(/'/g, '\u2019'), line: text.replace(/\s+/g, ' ').replace(/ Music.*/, '') })) { const g = C.read(t).sessions.flatMap(s => s.solves); assert.deepStrictEqual(g.map(x => [x.time, x.scramble]), [[4.81, l[0]], [3.72, l[1]]], n); }
  assert.strictEqual(C.read('1. 5 things\n2. 6 more').sessions.flatMap(s => s.solves).filter(x => x.scramble).length, 0); }
r = C.read(`Generated By csTimer on 2022-02-02\nsolves/total: 4/5\n\nsingle\n    best: 9.87\n\nTime List:\n1. (9.87)   ${A}   @2022-02-02 20:20:20 \n2. 14.21+=8.11+4.10[nice [one]]   ${B} \n3. (DNF(12.30))   ${A} \n4. DNF   1) ${A}\n2) ${B} \n5. 13.00`);
assert.deepStrictEqual(r.sessions[0].solves.map(s => [s.time, s.penalty, s.comment, s.scramble, !!s.date]), [[9.87, 0, '', A, true], [12.21, 2, 'nice [one]', B, false], [12.3, 'DNF', '', A, false], [null, 'DNF', '', `1) ${A}\n2) ${B}`, false], [13, 0, '', '', false]]);
assert.deepStrictEqual(r.sessions[0].solves[1].phases, [8.11, 12.21]);

// ---- turns ----
const smart = (scramble, moves, extra = ['333']) => C.read(file([[[[0, 9000], scramble, '', 1, [moves, ...extra]]]], { 1: { name: 1, opt: {} } })).sessions[0].solves[0], solved = (s, t) => { const end = F.applyAlgorithm(F.SOLVED_FACELETS, [s.scramble, t.hold, ...t.turns.map(x => x.move)].filter(Boolean).join(' ')); for (let f = 0; f < 54; f += 9) assert.strictEqual(new Set(end.slice(f, f + 9)).size, 1); };
let s = smart(A, record(inverse(A).replace(/(\w)2/g, '$1 $1'))), t = C.turns(s); assert.strictEqual(s.cube, 'smart'); assert.strictEqual(t.ok, true); assert.strictEqual(t.hold, ''); assert.strictEqual(t.turns.map(x => x.move).join(' '), inverse(A)); solved(s, t);
assert.deepStrictEqual(t.turns.slice(0, 4), [{ move: "F'", time: 0, end: 0 }, { move: 'R', time: 0.1, end: 0.1 }, { move: 'D2', time: 0.2, end: 0.3 }, { move: 'L2', time: 0.4, end: 0.5 }]);
// scrambled in one position, solved in another
for (const hold of ['z2', 'y', "x y'", 'x2']) { s = smart(B, record(F.relabelAlgForRotation(inverse(B), hold))); t = C.turns(s); assert.strictEqual(t.ok, true); assert.strictEqual(F.rotationIndex(t.hold), F.rotationIndex(hold)); solved(s, t); }
assert.strictEqual(C.turns(smart(B, record(F.relabelAlgForRotation(inverse(B), 'z2')))).hold, 'z2');
// a turn lost, another scramble, stopped: said, not guessed
const no = x => { const y = C.turns(x); assert.strictEqual(y.ok, false); return y.reason; };
assert.strictEqual(no(smart(A, record(inverse(A).split(' ').slice(1).join(' ')))), 'not-solved'); assert.strictEqual(no(smart(B, record(inverse(A)))), 'not-solved'); assert.strictEqual(no(smart(A, 'R@0')), 'not-solved');
assert.strictEqual(no(plain), 'no-moves'); assert.strictEqual(no(null), 'no-moves'); assert.strictEqual(no(smart(A, 'R@0', ['222'])), 'not-3x3'); assert.strictEqual(no(smart(A, 'R@0 (0,1)@20')), 'moves'); assert.strictEqual(no(smart(A, 'R@0 constructor@20')), 'moves'); assert.strictEqual(no(smart('', 'R@0')), 'scramble'); assert.strictEqual(no(smart('1) R U', 'R@0')), 'scramble');
// looks the same from several sides: which one it was is not known
assert.strictEqual(no(smart('U2 D2', 'F2@0 B2@100')), 'hold');
// a virtual cube: turns of the whole cube before the first, wide turns and slices
s = smart("R L' U", "x'2@0 y@0 y'@0 U'@0 2-2Rw@300 x'@400", ['333', 3]); assert.strictEqual(s.cube, 'virtual');
for (const [written, plainly] of [['2-2Rw', "M'"], ['2-2Lw', 'M'], ["2-2Uw'", 'E'], ['2-2Dw', 'E'], ['2-2Fw', 'S'], ["2-2Bw'", 'S'], ['2-2Rw2', 'M2'], ["Rw'", "r'"], ['Uw2', 'u2'], ["y'2", 'y2'], ['3Lw', "x'"], ["3Uw'", "y'"], ['3Fw2', 'z2']]) {
  s = smart(A, record(`${written} ${inverse(plainly)} ${inverse(A)}`), ['333', 20]); t = C.turns(s); assert.strictEqual(t.ok, true, written); assert.strictEqual(t.turns[0].move, plainly); assert.strictEqual(s.cube, 'virtual');
}

// ---- in a page or a worker: the scripts one after the other ----
const page = vm.createContext({}); for (const f of ['facelet-cube.js', 'cstimer-file.js']) vm.runInContext(fs.readFileSync(J(f), 'utf8'), page);
page.input = file([[[[0, 9000], A, '', 1, [record(inverse(A)), '333']]]], { 1: { name: 1, opt: {} } }); assert.strictEqual(vm.runInContext('CsTimerFile.turns(CsTimerFile.read(input).sessions[0].solves[0]).ok', page), true);

// ---- 50,000 solves ----
const big = file([Array.from({ length: 50000 }, (_, i) => [[0, 10000 + i % 5000], i % 2 ? A : B, '', 1600000000 + i * 60])], { 1: { name: 1, opt: {} } }); let from = Date.now();
assert.strictEqual(C.read(big).sessions[0].solves.length, 50000); const quick = Date.now() - from; from = Date.now(); assert.strictEqual(C.read(big.slice(0, -100)).sessions[0].solves.length, 50000 - 1 + (big.slice(0, -100).includes(String(1600000000 + 49999 * 60)) ? 1 : 0));
const mended = Date.now() - from; assert.ok(quick < 10000 && mended < 20000, `${quick} ms, cut off ${mended} ms`);
console.log(`All cstimer-file tests passed (50,000 solves: ${quick} ms, cut off: ${mended} ms).`);
