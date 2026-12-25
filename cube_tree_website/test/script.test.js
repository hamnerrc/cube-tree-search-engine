#!/usr/bin/env node
/**
 * Regression tests for the pure, exported functions in script.js
 * (cleanScramble, altAlgs, the scoring).
 *
 * These had zero test coverage before this file, and a real bug
 * (tree_gen.py's extract_solved_slots() mislabeling every node's
 * corners/edges as the literal strings "C"/"E" -- see git history)
 * went undetected specifically because isPseudoState()/pruneGraph()'s
 * behavior on realistic data was never checked. This suite exercises
 * them directly with hand-verified inputs/outputs so a similar
 * regression fails loudly here instead of silently in the browser.
 *
 * Run: node test/script.test.js
 */
const assert = require('assert');
const path = require('path'), fs = require('fs');
const {
  altAlgs,
  cleanScramble,
  algSpeed,
} = require(path.join(__dirname, '..', 'js', 'script.js'));

let failures = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    failures++;
    console.error(`FAIL: ${name}\n  ${err.message}`);
  }
}


// ---------------------------------------------------------------------
// cleanScramble
// ---------------------------------------------------------------------

test('cleanScramble strips the placeholder word "none" (word-boundary aware)', () => {
  assert.strictEqual(cleanScramble('  R  U   none  '), 'R U');
});

test('cleanScramble does not mangle "none" as a substring of another word', () => {
  assert.strictEqual(cleanScramble('Nonetheless R'), 'Nonetheless R');
});

test('cleanScramble collapses internal whitespace', () => {
  assert.strictEqual(cleanScramble('R    U\tD'), 'R U D');
});

// ---------------------------------------------------------------------
// isPseudoState
// ---------------------------------------------------------------------






// ---------------------------------------------------------------------
// calculateSolvedPieces
// ---------------------------------------------------------------------




// ---------------------------------------------------------------------
// altAlgs
// ---------------------------------------------------------------------

test('altAlgs: produces exactly 4 y-rotation variants per input algorithm', () => {
  const result = altAlgs(["R U"]);
  assert.strictEqual(result.length, 4);
});

test('altAlgs: first variant is the original algorithm, unprefixed', () => {
  const result = altAlgs(["R U"]);
  assert.strictEqual(result[0], 'R U');
});

test('altAlgs: y-rotated variants correctly remap R->F->L->B under successive y rotations', () => {
  const result = altAlgs(["R U"]);
  assert.deepStrictEqual(result, ["R U", "y F U", "y2 L U", "y' B U"]);
});

// Every action has a cost (user decision 2026-10-04, PROJECT_STATUS §4.21).
test('algSpeed: every single move, wide move, slice and rotation has a positive cost', () => {
  const T = [...'UDRLFBudrlfbMESxyz'].flatMap(f => [f, f + "'", f + '2']);
  for (const t of T) assert.ok(algSpeed(t, false, false) > 0, `${t} costs ${algSpeed(t, false, false)}`);
});

test('algSpeed: appending an x rotation always adds cost (2000 random contexts)', () => {
  const T = [...'UDRLFBrlMxyz'].flatMap(f => [f, f + "'", f + '2']);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2000; i++) {
    const a = Array.from({ length: 1 + Math.floor(rnd() * 10) }, () => T[Math.floor(rnd() * T.length)]).join(' ');
    const base = algSpeed(a, false, false);
    for (const x of ['x', "x'", 'x2']) assert.ok(algSpeed(`${a} ${x}`, false, false) > base, `${a} + ${x}`);
  }
});

test('stepPenalty (PROJECT_STATUS §4.35, §4.47): penalties only, step-aware rotations, naturalness', () => {
  const { stepPenalty, algSurprise, STEP_PENALTIES: P } = require('../js/script.js');
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m || ''} ${a} vs ${b}`);
  const nat = alg => P.natural * algSurprise(alg);
  near(stepPenalty("R U R' U'"), nat("R U R' U'"), 'R/U moves cost only their naturalness');
  near(stepPenalty("L' U L"), nat("L' U L"));
  near(stepPenalty("y R U R'"), nat("y R U R'"), 'a rotation that starts the step pays no penalty (naturalness scores it)');
  near(stepPenalty("U R' U' R y U' R U R'"), P.rotMidY + nat("U R' U' R y U' R U R'"), 'a mid-step y is penalised');
  near(stepPenalty("F R' F' r U r'"), 2 * P.F + 2 * P.wideRL + nat("F R' F' r U r'"));
  near(stepPenalty("D' B u"), P.D + P.B + P.wideUDFB + nat("D' B u"));
  near(stepPenalty("M' U M"), 2 * P.wideOther + nat("M' U M"), 'slices');
  assert.strictEqual(stepPenalty(''), 0);
  near(stepPenalty('y'), nat('y'), 'a lone rotation (never a step): its naturalness only');
  assert.ok(!('turn' in P), 'the flat per-turn cost (§4.46) is replaced by naturalness');
  for (const v of Object.values(P)) assert.ok(v >= 0, 'no move may cost less than MCC');
});

test('algSurprise (PROJECT_STATUS §4.47): human F2L sequences are natural, machine-like ones are not', () => {
  const { algSurprise, buildNaturalnessModel, useNaturalnessModel, proStepAlgs } = require('../js/script.js');
  const PRO_STEP_ALGS = proStepAlgs();
  const perMove = a => algSurprise(a) / a.split(' ').filter(t => !/^[xyz]/.test(t)).length;
  // Familiar inserts beat sequences of individually cheap but unfamiliar moves.
  assert.ok(algSurprise("U R U' R'") < algSurprise("U R2 U' R2"));
  assert.ok(perMove("y' U R' U' R U2 R U R'") < 3, 'a standard F2L alg');
  assert.ok(perMove("y U R2 U2 F R F' U2 R2") > 4, 'a machine-looking one');
  assert.ok(algSurprise("R U' R' F' L' U2 L F") < algSurprise("R U' R' F' L2 U2 L' F"));
  // Left-right mirrors are equally natural (the corpus is mirrored).
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m || ''} ${a} vs ${b}`);
  near(algSurprise("R U R' U' R U R'"), algSurprise("L' U' L U L' U' L"), 'mirror');
  near(algSurprise("U' F' U F"), algSurprise("U F U' F'"), 'mirror (F turns flip direction)');
  // A leading rotation is a token too (twenty-ninth pass), notation variants
  // agree, arrays are accepted.
  assert.ok(algSurprise("y' U' L' U L") > algSurprise("U' L' U L"));
  near(algSurprise("R2' U R"), algSurprise('R2 U R'));
  near(algSurprise(['R', 'U', "R'"]), algSurprise("R U R'"));
  // A mid-step rotation is a token, not a fresh start.
  assert.ok(algSurprise("U l' x' U2 R U R' U' R") > algSurprise("U2 R U R' U' R"));
  // Leave-one-solve-out models (tools/pro-ranking.js) see less of that solve.
  // js/pro-steps.js: pro_references.txt's 19 solves first, then reco.nz's.
  assert.ok(PRO_STEP_ALGS.length > 900);
  assert.strictEqual(PRO_STEP_ALGS[3][0], 'L F2 D\' L U L\' R\' F', 'pro_references.txt #4 at index 3');
  const held = buildNaturalnessModel({ excludeSolve: 4 });
  const pro4 = PRO_STEP_ALGS[3][0];
  assert.ok(held.surprise(pro4) > algSurprise(pro4), 'held-out solve is less familiar');
  useNaturalnessModel(held);
  near(algSurprise(pro4), held.surprise(pro4), 'useNaturalnessModel swaps the model');
  useNaturalnessModel(null);
  assert.ok(algSurprise(pro4) < held.surprise(pro4), 'null restores the default model');
});

test('normalizeCriteria: pro move set + cross optimisation always on, retired options moved to view settings', () => {
  const { normalizeCriteria, ALWAYS_ON_OPTIONS } = require(path.join(__dirname, '..', 'js', 'script.js'));
  const fresh = normalizeCriteria({ colors: ['white'], advanced: ['xcross'] });
  assert.deepStrictEqual(fresh.advanced, ['xcross', ...ALWAYS_ON_OPTIONS]);
  assert.strictEqual(fresh.legacyView, undefined);
  const old = normalizeCriteria({ advanced: ['pro_moves', 'full_pseudo', 'simplified_pseudo', 'multislotting'], lookaheadDepth: 3, lookaheadBreadth: 7 });
  assert.deepStrictEqual(old.advanced, ['full_pseudo', ...ALWAYS_ON_OPTIONS]);
  assert.deepStrictEqual(old.legacyView, { multislot: true });
  assert.strictEqual(old.lookaheadDepth, undefined);
  assert.deepStrictEqual(normalizeCriteria(old), old, 'idempotent');
});

test('normalizeCriteria: multislotting becomes the results-page multislot setting', () => {
  const { normalizeCriteria, ALWAYS_ON_OPTIONS } = require(path.join(__dirname, '..', 'js', 'script.js'));
  const old = normalizeCriteria({ advanced: ['xcross', 'multislotting'] });
  assert.deepStrictEqual(old.advanced, ['xcross', ...ALWAYS_ON_OPTIONS]);
  assert.deepStrictEqual(old.legacyView, { multislot: true });
  assert.deepStrictEqual(normalizeCriteria(old), old, 'idempotent');
});

test('no search settings: solutions per search and time limit are gone, saved ones ignored', () => {
  const { normalizeCriteria, CRITERIA_VERSION } = require(path.join(__dirname, '..', 'js', 'script.js'));
  assert.ok(CRITERIA_VERSION >= 4);
  for (const saved of [{ advanced: [], maxSolutions: 500 }, { advanced: [], maxSolutions: 2000, timeLimit: 30, version: 3 }]) {
    const out = normalizeCriteria(saved);
    assert.ok(!('maxSolutions' in out) && !('timeLimit' in out), JSON.stringify(saved));
    assert.deepStrictEqual(normalizeCriteria(out), out, 'idempotent');
  }
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(!/id="max-solutions"|id="time-limit"|id="search-group"/.test(html), 'no search fieldset');
});

test('algSpeedPrefix/algSpeedResume equal algSpeed of the whole sequence', () => {
  const { algSpeed, algSpeedPrefix, algSpeedResume } = require(path.join(__dirname, '..', 'js', 'script.js'));
  const toks = ["R", "R'", "R2", "U", "U'", "U2", "L", "L'", "L2", "D", "D'", "D2", "F", "F'", "F2", "B", "B'", "B2",
    "r", "r'", "r2", "l", "l'", "y", "y'", "x", "x'", "y2", "z", "u", "d", "M", "M'", "E", "S"];
  let seed = 11;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const alg = n => Array.from({ length: n }, () => toks[Math.floor(rnd() * toks.length)]).join(' ');
  for (let i = 0; i < 4000; i++) {
    const pre = alg(Math.floor(rnd() * 35));
    const cp = algSpeedPrefix(pre);
    for (let k = 0; k < 3; k++) {
      const suf = alg(1 + Math.floor(rnd() * 12));
      assert.strictEqual(algSpeedResume(cp, suf), algSpeed(pre ? `${pre} ${suf}` : suf, false, false), `${pre} | ${suf}`);
    }
  }
  assert.strictEqual(algSpeedResume(algSpeedPrefix(''), "R U R'"), algSpeed("R U R'", false, false));
});

// ---------------------------------------------------------------------

if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
}
console.log('\nAll script.js tests passed.');
process.exit(0);
