#!/usr/bin/env node
/**
 * ll-search.js -- drives tools/llsearch/llsearch.cpp, the search that ranks
 * while it searches (docs/score_search_plan.md): every token at once, cut by
 * AlgSets.llScore itself, the case's best algs first.
 *
 *   node tools/ll-search.js build                        compile into <work>/llsearch
 *   node tools/ll-search.js score <set> <index>          C++ score == llScore on the case's algs (+ random)
 *   node tools/ll-search.js fuzz <set> [n]               every prefix floor <= the exact score
 *   node tools/ll-search.js case <set> <index> [topN] [maxDepth]   search one case
 *
 * <work> is $LLGEN_WORK (default ./llgen-work): binary, cost tables, LM files.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
Object.assign(global, require(path.join(ROOT, 'js', 'facelet-cube.js')));
Object.assign(global, require(path.join(ROOT, 'js', 'script.js')));
const { AlgSets } = require(path.join(ROOT, 'js', 'alg-sets.js'));
const LLB = require('./ll-build.js');
const { humanCubie, frames } = require('./ll-gen.js');

const WORK = path.resolve(process.env.LLGEN_WORK || path.join(ROOT, 'llgen-work'));
const BIN = process.env.LLSEARCH_BIN || path.join(WORK, 'llsearch');

const TOKENS = [];
for (const f of 'URFDLBurfdlbMESxyz') for (const s of ['', "'", '2']) TOKENS.push(f + s);
const AXIS = { R: 0, L: 0, r: 0, l: 0, M: 0, x: 0, U: 1, D: 1, u: 1, d: 1, E: 1, y: 1, F: 2, B: 2, f: 2, b: 2, S: 2, z: 2 };
const cub = c => [...c.cp, ...c.co, ...c.ep, ...c.eo].join(' ');
const CENTRES = [4, 13, 22, 31, 40, 49];
const centres = f => CENTRES.map(i => f[i]).join('');
const MCC_ORDER = ['wristMult', 'pushMult', 'ringMult', 'destabilize', 'addRegrip', 'double', 'sesliceMult', 'overWorkMult', 'moveblock', 'rotation'];

function header() {
  const F = frames();
  let s = '';
  TOKENS.forEach((t, i) => {
    s += `TOKEN ${i} ${t} ${AXIS[t[0]]} ${/^U/.test(t) ? 1 : 0} ${cub(humanCubie(applyAlgorithm(SOLVED_FACELETS, t)))}\n`;
  });
  F.list.forEach((r, i) => {
    const f = applyAlgorithm(SOLVED_FACELETS, r || '');
    s += `FRAME ${i} ${f[4] === SOLVED_FACELETS[4] ? 1 : 0} ${cub(humanCubie(f))}\n`;
  });
  F.list.forEach((r, fi) => TOKENS.forEach((t, ti) => {
    s += `NF ${fi} ${ti} ${F.index.get(centres(applyAlgorithm(SOLVED_FACELETS, `${r} ${t}`.trim())))}\n`;
  }));
  s += `TABLES ${path.join(WORK, 'stables')}\n`;
  return s;
}

/** stepPenalty's per-token part (js/script.js), with the set's constants. */
function tokenPenalty(t, P) {
  const c = t[0];
  if (c === 'D') return P.D;
  if (c === 'F') return P.F;
  if (c === 'B') return P.B;
  if (c === 'r' || c === 'l') return P.wideRL;
  if (c === 'u' || c === 'd' || c === 'f' || c === 'b') return P.wideUDFB;
  if (c === 'M' || c === 'E' || c === 'S') return P.wideOther;
  return 0;
}
function paramsLine(setId) {
  const P = AlgSets.llParams(setId);
  if (P.pen.rotMidY) throw new Error('rotMidY != 0: not modelled');
  if (P.pen.natural) throw new Error('pen.natural != 0: not modelled');
  const goal = AlgSets.SET_BY_ID[setId].goal;
  return `PARAMS ${setId} ${goal} ${MCC_ORDER.map(k => P.mcc[k]).join(' ')} ${P.left} ${P.lead} ${P.move} ${P.natural} ${TOKENS.map(t => tokenPenalty(t, P.pen)).join(' ')}\n`;
}

// ---- naturalness models -----------------------------------------------------------
const VOCAB = [...'UDFBRLudfbrlMESxyz'].flatMap(f => [f, `${f}'`, `${f}2`]).concat('</s>');
const V = VOCAB.length;
function lmTable(model) {
  const inc = model.incremental;
  if (!inc || inc.START !== V) throw new Error('naturalness model: unexpected layout');
  const out = new Float64Array((V + 1) * (V + 1) * V);
  for (let a = 0; a <= V; a++) for (let b = 0; b <= V; b++) for (let w = 0; w < V; w++) out[(a * (V + 1) + b) * V + w] = inc.trigramBits(a, b, w);
  return out;
}
function leastBits(table) {
  const m = new Float64Array(V).fill(Infinity);
  for (let a = 0; a <= V; a++) for (let b = 0; b <= V; b++) for (let w = 0; w < V; w++) m[w] = Math.min(m[w], table[(a * (V + 1) + b) * V + w]);
  return m;
}
/** A case's model (ll-build's: leave-case-out, the set's pro), written once. */
function lmFile(setId, c) {
  const dir = path.join(WORK, 'lm', setId);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${c.index}.bin`);
  if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.from(lmTable(LLB.llModel(c.dbKey || '', setId, c.index)).buffer));
  return file;
}
/**
 * The least bits per token the cost tables assume: the least over every
 * case's own model (leave-case-out can make a token likelier than in the
 * whole-corpus model), rounded down; each case checks it on load.
 */
function floorBits(setId) {
  const file = path.join(WORK, 'lm', `${setId}.floor.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const m = new Float64Array(V).fill(Infinity);
  const cases = LLB.namedCases(setId);
  const t0 = Date.now();
  for (const c of cases) {
    const table = new Float64Array(fs.readFileSync(lmFile(setId, c)).buffer.slice(0));
    const least = leastBits(table);
    for (let w = 0; w < V; w++) m[w] = Math.min(m[w], least[w]);
  }
  console.error(`${setId}: least bits over ${cases.length} case models (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  const down = x => Math.floor(x * 1000) / 1000;
  const per = TOKENS.map(t => down(m[VOCAB.indexOf(t)]));
  per.push(down(m[V - 1]));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(per));
  return per;
}
/** The named case (ll-build) of enumerateCases index `index`. */
function caseAt(setId, index) {
  const c = LLB.namedCases(setId).find(x => x.index === index);
  if (!c) throw new Error(`${setId}: no case ${index}`);
  return c;
}

// ---- running --------------------------------------------------------------------------
function run(input, onLine) {
  return new Promise((resolve, reject) => {
    const child = spawn(BIN, [], { stdio: ['pipe', 'pipe', 'inherit'] });
    let buf = '';
    child.stdout.on('data', (d) => {
      buf += d;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, nl)); buf = buf.slice(nl + 1); }
    });
    child.on('error', reject);
    child.on('close', (code, signal) => (code || signal ? reject(new Error(`llsearch exited ${code === null ? signal : code}`)) : resolve()));
    child.stdin.write(input);
    child.stdin.end();
  });
}
/** The set's floor model: every trigram entry's least over the case models. */
function floorLmFile(setId) {
  const file = path.join(WORK, 'lm', `${setId}.floor.bin`);
  if (fs.existsSync(file)) return file;
  let m = null;
  for (const c of LLB.namedCases(setId)) {
    const t = new Float64Array(fs.readFileSync(lmFile(setId, c)).buffer.slice(0));
    if (!m) m = t; else for (let i = 0; i < t.length; i++) if (t[i] < m[i]) m[i] = t[i];
  }
  fs.writeFileSync(file, Buffer.from(m.buffer));
  return file;
}
const SUFFIX_C = Number(process.env.LLSEARCH_SUF || 40);
// how far past the case's best the list goes: the community favourite's gap
// to the best, ~95th percentile per set (data/ll as built 2026-11-29)
const MARGIN = { oll: 24, pll: 24 };
const marginOf = setId => Number(process.env.LLSEARCH_MARGIN || MARGIN[setId] || 16);
function prelude(setId, c) {
  return header() + paramsLine(setId) + `FLOORBITS ${floorBits(setId).join(' ')}\n` + `LM ${lmFile(setId, c)}\n` + `FLOORLM ${floorLmFile(setId)}\n`;
}

function randomAlg(rnd) {
  const n = 3 + Math.floor(rnd() * 14);
  const out = [];
  while (out.length < n) {
    const t = TOKENS[Math.floor(rnd() * TOKENS.length)];
    if (out.length && out[out.length - 1][0] === t[0]) continue;
    out.push(t);
  }
  if (rnd() < 0.3) { const r = ['x', "x'", 'z', "z'", 'x2'][Math.floor(rnd() * 5)]; out[0] = r; if (/^[xyz]/.test(out[1])) out[1] = 'R'; out[out.length - 1] = r.endsWith('2') ? r : r.endsWith("'") ? r[0] : `${r}'`; }
  return out.join(' ');
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

async function scoreCheck(setId, index) {
  const c = caseAt(setId, index);
  const model = LLB.llModel(c.dbKey || '', setId, c.index);
  const r = rng(7);
  const bodies = [...new Set([...c.db.map(a => a.body), ...Array.from({ length: 2000 }, () => randomAlg(r))])]
    .filter(b => b.split(' ').every(t => TOKENS.includes(t)));
  let input = prelude(setId, c);
  for (const b of bodies) input += `SCORE ${b}\n`;
  const got = [];
  await run(input, l => { if (l.startsWith('SCORE ')) got.push(Number(l.slice(6))); });
  let same = 0, nan = 0;
  const bad = [];
  bodies.forEach((b, i) => {
    const js = AlgSets.llScore(b, model, setId);
    if (Number.isNaN(js) && Number.isNaN(got[i])) { nan++; return; }
    if (js === got[i]) same++;
    else bad.push([b, js, got[i]]);
  });
  console.log(`${setId} ${index}: ${same}/${bodies.length} bit-equal (${nan} both NaN), ${bad.length} differ`);
  for (const x of bad.slice(0, 10)) console.log('  ', x);
  return bad.length === 0;
}

/** The three floor checks on every community alg of a set (its db algs, each with its own case model). */
async function checkDb(setId) {
  let input = '';
  let first = true;
  for (const c of LLB.namedCases(setId)) {
    if (!c.db.length) continue;
    input += (first ? prelude(setId, c) : `LM ${lmFile(setId, c)}\n`);
    first = false;
    for (const a of c.db) input += `CHECKALG ${a.body}\n`;
  }
  input += 'CHECKALG\n';
  await run(input, l => { if (l.startsWith('CHECKALG')) console.log(setId, l); });
}

async function fuzz(setId, n = 200000) {
  const c = LLB.namedCases(setId)[0];
  await run(prelude(setId, c) + `FUZZ ${n} 12345\n`, l => console.log(l));
}

async function oneCase(setId, index, topN = 20, maxDepth = 24) {
  const cases = AlgSets.enumerateCases(setId);
  const c = caseAt(setId, index);
  const starts = AlgSets.uPowers().map(u => AlgSets.mul(cases[index].rep, u));
  const ysym = ['pll', 'oll', 'coll', 'zbll', '1lll'].includes(setId) ? 'YSYM 1\n' : '';
  const extra = ysym + `MARGIN ${marginOf(setId)}\n` + (process.env.LLSEARCH_TIME ? `TIMELIMIT ${process.env.LLSEARCH_TIME}\n` : '') + `THREADS ${process.env.LLSEARCH_THREADS || 4}\n` + (process.env.LLSEARCH_CHECKINC ? 'CHECKINC 1\n' : '') + (process.env.LLSEARCH_DUP ? 'DUPSTAT 1\n' : '') + (process.env.LLSEARCH_NODECAP ? `NODECAP ${process.env.LLSEARCH_NODECAP}\n` : '');
  const input = prelude(setId, c) + `SUFFIX ${suffixOf(setId)}\nFULL ${process.env.LLSEARCH_FULL ?? 0}\n` + extra + `CASE ${setId}:${index} ${topN} 0 ${maxDepth} 4\n${starts.map(cub).join('\n')}\n`;
  const t0 = Date.now();
  const PRE = ['', 'U', 'U2', "U'"];
  await run(input, (l) => {
    if (l.startsWith('S ')) { const [, sc, st, ...alg] = l.split(' '); console.log(`  ${Number(sc).toFixed(2).padStart(7)}  ${PRE[st].padEnd(3)} ${alg.join(' ')}`); }
    else console.log(l);
  });
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s in all; community: ${c.db.map(a => `${a.body} (${AlgSets.llScore(a.body, LLB.llModel(c.dbKey || '', setId, c.index), setId).toFixed(2)})`).slice(0, 4).join(', ')}`);
}

async function trace(setId, index, alg) {
  const cases = AlgSets.enumerateCases(setId);
  const c = caseAt(setId, index);
  const starts = AlgSets.uPowers().map(u => AlgSets.mul(cases[index].rep, u));
  await run(prelude(setId, c) + `SUFFIX ${SUFFIX_C}\nTRACESTARTS 4\n${starts.map(cub).join('\n')}\nTRACE ${alg}\n`, l => console.log(l));
}

// the ending budget per set (tables built once per set, cached)
// (the sets that finish the cube have the deepest algs, ~80: a bigger budget,
// built once per set, ~30 min, pays back many times per case)
const SUFFIX_BY_SET = { pll: 50, zbll: 50, '1lll': 50 };
const suffixOf = setId => Number(process.env.LLSEARCH_SUF || SUFFIX_BY_SET[setId] || SUFFIX_C);
const PRE = ['', 'U', 'U2', "U'"];

/**
 * Searches every case of a set not searched yet, writing
 * <work>/search/<set>/<i>.json: { best, complete, stopped, nodes, ms, algs: [[pre, alg, score]] }.
 * 1LLL's oriented-edge cases are ZBLL's and PLL's (ll-build takes those lists).
 */
/**
 * Seeds: per case index, the least exact score (the case's own model) of the
 * algs the built database already lists -- a cutoff sure to hold an alg.
 */
function seeds(setId) {
  const out = new Map();
  const files = [`data/ll/${setId}.json`].concat(setId === 'ols' ? ['data/ll/ols-more.json'] : []);
  const byKey = new Map();
  AlgSets.enumerateCases(setId).forEach((c, i) => c.members.forEach((v, k) => byKey.set(k, i)));
  const named = new Map(LLB.namedCases(setId).map(c => [c.index, c]));
  for (const f of files) {
    const file = path.join(ROOT, f);
    if (!fs.existsSync(file)) continue;
    for (const c of JSON.parse(fs.readFileSync(file, 'utf8')).cases || []) {
      let i;
      try { i = byKey.get(AlgSets.caseKeyOf(setId, AlgSets.toCubie(c.state))); } catch (e) { continue; }
      if (i === undefined || !named.has(i)) continue;
      const model = LLB.llModel(named.get(i).dbKey || '', setId, i);
      for (const a of c.algs || []) {
        const body = a.alg;
        if (!body || !body.split(' ').every(t => TOKENS.includes(t))) continue;
        const sc = AlgSets.llScore(body, model, setId);
        if (Number.isFinite(sc) && !(sc >= (out.get(i) ?? Infinity))) out.set(i, sc);
      }
    }
  }
  return out;
}

/**
 * Second pass: the cases a time limit stopped (or only the listed ones:
 * `rerun <set> 3,17`), again (a longer limit via LLSEARCH_TIME), seeded with
 * the best they found; the old and new lists merge.
 */
async function rerun(setId, only = null) {
  const dir = path.join(WORK, 'search', setId);
  if (!fs.existsSync(dir)) return;
  const old = new Map();
  // an interrupted rerun left <i>.prev.json files: resume exactly that rerun
  // (cases with a new <i>.json are done; the rest are searched), nothing else
  for (const f of fs.readdirSync(dir)) {
    const m = /^(\d+)\.prev\.json$/.exec(f);
    if (m) old.set(+m[1], JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  }
  if (old.size) console.log(`${setId}: resuming an interrupted rerun (${old.size} cases)`);
  else {
    for (const f of fs.readdirSync(dir)) {
      const m = /^(\d+)\.json$/.exec(f);
      if (!m) continue;
      const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      if (r.stopped && (!only || only.includes(+m[1]))) old.set(+m[1], r);
    }
    if (!old.size) { console.log(`${setId}: no stopped cases`); return; }
    for (const i of old.keys()) fs.renameSync(path.join(dir, `${i}.json`), path.join(dir, `${i}.prev.json`));
  }
  await runSet(setId, 0, Infinity, [...old.keys()], new Map([...old].filter(([, r]) => r.best > 0).map(([i, r]) => [i, r.best])));
  for (const [i, prev] of old) {
    const file = path.join(dir, `${i}.json`);
    if (!fs.existsSync(file)) { fs.renameSync(path.join(dir, `${i}.prev.json`), file); continue; }
    const cur = JSON.parse(fs.readFileSync(file, 'utf8'));
    const seen = new Set(cur.algs.map(a => a[1]));
    for (const a of prev.algs) if (!seen.has(a[1])) cur.algs.push(a);
    cur.algs.sort((a, b) => a[2] - b[2]);
    cur.algs = cur.algs.slice(0, 20);
    if (cur.algs.length && !(cur.best > 0 && cur.best <= cur.algs[0][2])) cur.best = cur.algs[0][2];
    if (cur.stopped) cur.complete = Math.max(cur.complete, prev.complete);
    fs.writeFileSync(file, JSON.stringify(cur));
    fs.unlinkSync(path.join(dir, `${i}.prev.json`));
  }
}

async function runSet(setId, from = 0, to = Infinity, only = null, extraSeeds = null) {
  const cases = AlgSets.enumerateCases(setId);
  const named = new Map(LLB.namedCases(setId).map(c => [c.index, c]));
  const dir = path.join(WORK, 'search', setId);
  fs.mkdirSync(dir, { recursive: true });
  const todo = [];
  for (let i = from; i < Math.min(to, cases.length); i++) {
    if (only && !only.includes(i)) continue;
    if (setId === '1lll' && AlgSets.llEO(cases[i].rep)) continue;
    if (!fs.existsSync(path.join(dir, `${i}.json`))) todo.push(i);
  }
  if (!todo.length) { console.log(`${setId}: nothing to search`); return; }
  floorLmFile(setId);
  const ysym = ['pll', 'oll', 'coll', 'zbll', '1lll'].includes(setId) ? 'YSYM 1\n' : '';
  let input = prelude(setId, named.get(todo[0])) + `SUFFIX ${suffixOf(setId)}\nFULL ${process.env.LLSEARCH_FULL ?? 0}\n` + ysym + `MARGIN ${marginOf(setId)}\n`
    + `TIMELIMIT ${Number(process.env.LLSEARCH_TIME || 300)}\nTHREADS ${process.env.LLSEARCH_THREADS || 4}\n`;
  const seed = process.env.LLSEARCH_NOSEED ? new Map() : seeds(setId);
  if (extraSeeds) for (const [i, v] of extraSeeds) if (!(v >= (seed.get(i) ?? Infinity))) seed.set(i, v);
  console.log(`${setId}: ${todo.length} cases to search, ${[...seed.keys()].filter(i => todo.includes(i)).length} seeded from the database`);
  for (const i of todo) {
    const starts = AlgSets.uPowers().map(u => AlgSets.mul(cases[i].rep, u));
    const sd = seed.has(i) ? (seed.get(i) + 1e-6).toFixed(6) : 0;
    input += `LM ${lmFile(setId, named.get(i))}\nCASE ${i} 20 ${sd} 30 4\n${starts.map(cub).join('\n')}\n`;
  }
  const t0 = Date.now();
  let cur = null, done = 0, stopped = 0, badTotal = 0;
  await run(input, (l) => {
    if (l.startsWith('CASE ')) {
      const [, id, n, best, complete, nodes, ms, , st] = l.split(' ');
      cur = { i: +id, best: +best, complete: +complete, nodes: +nodes, ms: +ms, stopped: st === '1', algs: [] };
    } else if (l.startsWith('S ') && cur) {
      const [, sc, pre, ...alg] = l.split(' ');
      cur.algs.push([PRE[+pre], alg.join(' '), +sc]);
    } else if (l.startsWith('END ') && cur) {
      // every alg is replayed on the site's cube (ll-build does it again); one
      // that fails is a search bug: dropped, and said loudly
      const st = named.get(cur.i).state;
      const bad = cur.algs.filter(a => LLB.preAufFor(setId, st, a[1]) < 0);
      if (bad.length) {
        badTotal += bad.length;
        console.log(`  REPLAY FAILED ${setId} ${cur.i}: ${bad.length} algs, e.g. ${bad[0][0]} ${bad[0][1]}`);
        cur.algs = cur.algs.filter(a => !bad.includes(a));
      }
      fs.writeFileSync(path.join(dir, `${cur.i}.json`), JSON.stringify(cur));
      done++; if (cur.stopped) stopped++;
      console.log(`${setId} ${cur.i}: ${cur.algs.length} algs, best ${cur.best.toFixed(2)}, complete to ${cur.complete.toFixed(2)}${cur.stopped ? ' (time limit)' : ''}, ${(cur.ms / 1000).toFixed(1)} s  [${done}/${todo.length}, ${((Date.now() - t0) / 60000).toFixed(1)} min]`);
      cur = null;
    }
  });
  console.log(`${setId}: ${done} cases in ${((Date.now() - t0) / 60000).toFixed(1)} min, ${stopped} stopped by the time limit${badTotal ? `, ${badTotal} ALGS FAILED THE REPLAY` : ''}`);
}

if (require.main === module) {
  const [cmd, a, b, c, d] = process.argv.slice(2);
  const fail = (e) => { console.error(e.stack || e); process.exit(1); };
  if (cmd === 'build') {
    fs.mkdirSync(WORK, { recursive: true });
    execFileSync('c++', ['-O3', '-march=native', '-std=c++17', '-ffp-contract=off', '-o', BIN, path.join(__dirname, 'llsearch', 'llsearch.cpp')], { stdio: 'inherit' });
    console.log('built', BIN);
  } else if (cmd === 'score') scoreCheck(a, +b).then(ok => process.exit(ok ? 0 : 1), fail);
  else if (cmd === 'fuzz') fuzz(a, b ? +b : undefined).catch(fail);
  else if (cmd === 'checkdb') checkDb(a).catch(fail);
  else if (cmd === 'rerun') rerun(a, b ? b.split(',').map(Number) : null).catch(fail);
  else if (cmd === 'run') runSet(a, b ? +b : 0, c ? +c : Infinity).catch(fail);
  else if (cmd === 'trace') trace(a, +b, c).catch(fail);
  else if (cmd === 'case') oneCase(a, +b, c ? +c : 20, d ? +d : 24).catch(fail);
  else console.log('usage: node tools/ll-search.js build | score <set> <index> | fuzz <set> [n] | case <set> <index> [topN] [maxDepth]');
}

module.exports = { TOKENS, header, paramsLine, lmFile, floorBits, run };
