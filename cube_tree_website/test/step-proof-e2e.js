// js/step-search.js prove(): is what it calls the best really that? The cross and the four pairs of a few solves, against every solution of at most
// five moves, listed here without the engine: none may score better, and the best must be among them when it is that short. It searches, so not in the default run:
//   bash research/tools/with-slot.sh node ../cube_tree_website/test/step-proof-e2e.js [--scrambles=2] [--limit=60000]
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
Object.assign(global, require(path.join(ROOT, 'js/facelet-cube.js')));
const { AlgTools } = require(path.join(ROOT, 'js/alg-tools.js')); global.AlgTools = AlgTools;
const { StepGoals, MethodGuide } = require(path.join(ROOT, 'js/method-guide.js')), { StepSearch } = require(path.join(ROOT, 'js/step-search.js'));
const createStepsearch = require(path.join(ROOT, 'stepsearch/stepsearch.js'));
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const SCRAMBLES = ["L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2", "D' R2 D R2 B2 D F2 D' L2 F2 R2 U' L F R' B' D' R' D' R' F' U'", "F2 U2 L2 D B2 D' L2 U' F2 U2 R2 B' L' D' F U2 L' B2 U' R2 F'"];

// one sticker of a piece tells where it is and how it is turned; two centres tell how the cube is held
const E = { DR: 32, DF: 28, DL: 30, DB: 34 }, SLOT = { FR: [23, 29], FL: [21, 27], BL: [50, 33], BR: [48, 35] }, CENTRES = [4, 22];
const TOKENS = [...'URFDLBurfdlbMESxyz'].flatMap(x => [x, `${x}'`, `${x}2`]);
// where each sticker goes
const TO = TOKENS.map((t) => { const p = StepGoals.perm(t), to = new Uint8Array(54); for (let i = 0; i < 54; i++) to[p[i]] = i; return to; });
const INV = TOKENS.map(t => TOKENS.indexOf(t.endsWith('2') ? t : t.endsWith("'") ? t[0] : `${t}'`));
const key = s => String.fromCharCode(...s), step = (s, t) => { const to = TO[t], n = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) n[i] = to[s[i]]; return n; };
const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim()));
const follow = (s, alg) => alg.split(' ').filter(Boolean).reduce((x, t) => step(x, TOKENS.indexOf(t)), s);

/** every way of at most five moves from the cube after `turns` (from each hold) to where the wanted stickers are home: [hold, moves] */
function shortOnes(turns, holds, want) {
  const all = [...CENTRES, ...want], solved = Uint8Array.from(all), ends = new Map();
  let level = HOLDS.map(h => [follow(solved, h), []]);
  for (let d = 0; d <= 2; d++) {
    for (const [s, a] of level) { const k = key(s), l = ends.get(k); if (l) l.push(a); else ends.set(k, [a]); }
    if (d < 2) level = level.flatMap(([s, a]) => TOKENS.map((_, t) => [step(s, INV[t]), [t, ...a]]));
  }
  const out = [];
  for (const h of holds) {
    let front = [[follow(solved, `${turns} ${h}`), []]];
    for (let d = 0; d <= 3; d++) {
      // (up to two moves from the end it is met earlier too: only with the ends of two when three are done)
      for (const [s, a] of front) for (const e of ends.get(key(s)) || []) if (d < 1 ? true : e.length === 2) out.push([h, [...a, ...e]]);
      if (d < 3) front = front.flatMap(([s, a]) => TOKENS.map((_, t) => [step(s, t), [...a, t]]).filter((_, t) => !a.length || TOKENS[t][0] !== TOKENS[a[a.length - 1]][0]));
    }
  }
  return out.map(([h, a]) => [h, a.map(t => TOKENS[t]).join(' ')]);
}

(async () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/train/steps.json'), 'utf8')), guide = new MethodGuide('CFOP', { data }), hand = '2h', unit = data.hands[hand].unit;
  const least = async f => fs.readFileSync(path.join(ROOT, 'data/train', f)), engine = await StepSearch.create(data, createStepsearch), prover = await StepSearch.create(data, createStepsearch, { space: true, least });
  let n = 0, proven = 0, better = 0, missed = 0, listed = 0;
  for (const scramble of SCRAMBLES.slice(0, +(opt.scrambles || 2))) {
    let turns = scramble, done = [];
    for (const id of ['cross', 'pair1', 'pair2', 'pair3', 'pair4']) {
      const f = applyAlgorithm(SOLVED_FACELETS, turns), first = id === 'cross', stage = guide.stageOf(f), i = guide.paths.findIndex(p => p.some(x => x.step === id));
      const args = { step: id, hand, scramble: turns, topN: 50, ...(first ? { holds: ['', 'y', 'y2', "y'"] } : MethodGuide.after(guide.views(guide.paths[i], stage.at[i], f))) };
      const r = await engine.solve(args), had = r.list[0].score, t0 = Date.now(), q = await prover.prove({ ...args, best: had, quick: true }), look = Date.now() - t0;
      const best = Math.min(had, ...q.list.map(x => x.score)), t = Date.now(), p = await prover.prove({ ...args, best, limit: +(opt.limit || 60000) }), ms = Date.now() - t;
      const top = Math.min(best, ...p.list.map(x => x.score)), slots = Object.keys(SLOT).filter(s => !done.includes(s)), mine = [...Object.values(E), ...done.flatMap(s => SLOT[s])];
      let short = Infinity, alg = '';
      for (const want of first ? [mine] : slots.map(s => [...mine, ...SLOT[s]])) for (const [h, a] of shortOnes(turns, first ? args.holds : [''], want)) {
        listed++; const s = StepSearch.rate(a, hand, data.hands[hand].rank, StepSearch.firstCost(prover.step(id).first, data.hands[hand])).score; if (s < short) { short = s; alg = `${h} | ${a}`; }
      }
      n++; if (p.sure !== null) { proven++; assert.ok(short >= p.sure - 1e-9, `${id} after ${turns}: ${alg} scores ${short / unit}, "proven" ${p.sure / unit}`); }
      if (p.sure !== null) assert.ok(p.list.some(x => x.score <= best + 1e-9), `${id}: the proof did not come across a solution that scores ${best / unit}`);
      if (best < had - 1e-9) better++; if (top < best - 1e-9) missed++;
      const win = [...r.list, ...q.list, ...p.list].find(x => x.score === top), solves = applyAlgorithm(f, `${win.hold} ${win.moves}`.trim());
      if (win.moves.split(' ').length <= 5) assert.ok(Math.abs(short - top) < 1e-9, `${id}: ${win.moves} is not in the list of short ones (${short / unit}, ${top / unit})`);
      console.log(`${id}: ${(had / unit).toFixed(2)}, ${(best / unit).toFixed(2)} after ${look} ms, ${p.sure === null ? 'not proven' : 'proven'} ${(top / unit).toFixed(2)} in ${ms} ms (${win.hold} | ${win.moves}); of at most five moves ${(short / unit).toFixed(2)} (${alg})`);
      turns = `${turns} ${win.hold} ${win.moves}`.replace(/ +/g, ' ');
      const at = guide.stageOf(solves).at[i]; assert.ok(at > stage.at[i], `${id}: ${win.moves} does not finish its step`);
      done = Object.keys(SLOT).filter((s) => { let x = Uint8Array.from([...CENTRES, ...SLOT[s]]); x = follow(x, turns); return HOLDS.some(h => key(follow(Uint8Array.from([...CENTRES, ...SLOT[s]]), h)) === key(x)); });
    }
  }
  console.log(`${n} steps, ${proven} proven, ${better} bettered by the quick look, ${missed} by the proof only; ${listed} short solutions scored`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
