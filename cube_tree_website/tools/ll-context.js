#!/usr/bin/env node
/**
 * ll-context.js -- an alg's score inside a solve (developer, 2026-11-30).
 *
 * An alg is never executed alone: it follows the previous step's alg, then
 * an AUF. Its context score is
 *
 *   sum over the previous step's cases p (weighted by probability) and the
 *   4 AUFs the cube can arrive in, of
 *     llScore(prevAlg(p) + AUF + alg) - llScore(prevAlg(p))
 *
 * so a rotation at the start of an alg is priced as the mid-solve rotation it
 * is (alone, a wrapping z ... z' costs a 1.5 regrip), the hands carry over from
 * the previous alg (algSpeed's grip simulation runs through the junction), the
 * AUF is a real move, and the naturalness model sees the junction.
 *
 * Previous steps: PLL after OLL; OLL, COLL, OLS and ZBLS after an F2L pair
 * (the plain F2L cases of ZBLS: the edges already oriented). ZBLL and 1LLL are
 * ranked alone (see PREV_OF). LL_CONTEXT_PREV=set:prev,... overrides. Each
 * previous case uses its current first alg (data/ll/<prev>.json). A trailing
 * y of the previous alg is dropped (before a last-layer alg a y is an AUF).
 *
 * OLS and ZBLS (always in the front-right slot) follow the third pair (developer,
 * 2026-11-30): 1/3 a pair alg then y, 1/3 then y' (the last slot brought to
 * the front), 1/9 each a pair inserted in front-left, back-left or back-right
 * (the last slot already in front). The other slots' algs are the pair algs
 * mirrored: L-R for front-left, F-B for back-right, both for back-left.
 *
 *   node tools/ll-context.js eval <set> [prev ...]   pro algs' ranks, alone vs in context
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
for (const f of ['script.js', 'facelet-cube.js']) Object.assign(global, require(path.join(ROOT, 'js', f)));
const { AlgSets } = require(path.join(ROOT, 'js', 'alg-sets.js'));

const PRE = ['', 'U', 'U2', "U'"];
// ZBLL (and 1LLL with it) stays alone: in context the pros' ZBLLs ranked a
// little lower (first 39.0% -> 36.0% after F2L, 36.2% after ZBLS; 1,493 steps)
const PREV_OF = { pll: 'oll', oll: 'f2l', coll: 'f2l', ols: 'f2l', zbls: 'f2l' };
if (process.env.LL_CONTEXT_PREV) for (const kv of process.env.LL_CONTEXT_PREV.split(',')) { const [k, v] = kv.split(':'); PREV_OF[k] = v; }

/** Turns on one face in a row merged (R R -> R2, U U' -> nothing). */
function merge(tokens) {
  const amount = t => (t.length === 1 ? 1 : t[1] === '2' ? 2 : 3);
  const out = [];
  for (const t of tokens) {
    const prev = out[out.length - 1];
    if (prev && prev[0] === t[0]) {
      const q = (amount(prev) + amount(t)) % 4;
      out.pop();
      if (q) out.push(t[0] + ['', '', '2', "'"][q]);
    } else out.push(t);
  }
  return out;
}

const y2Tok = new Map();
/** The alg turned half way round (y2 ... y2 conjugate): front-right becomes back-left. */
function y2Alg(toks) {
  if (!y2Tok.size) {
    const all = [...'URFDLBurfdlbMESxyz'].flatMap(f => [f, `${f}'`, `${f}2`]);
    const result = t => applyAlgorithm(SOLVED_FACELETS, t);
    for (const t of all) {
      const u = all.find(v => result(`y2 ${v} y2`) === result(t));
      if (!u) throw new Error(`ll-context: no y2 conjugate for ${t}`);
      y2Tok.set(t, u);
    }
  }
  return toks.map(t => { const u = y2Tok.get(t); if (!u) throw new Error(`ll-context: cannot turn ${t}`); return u; });
}
const lrAlg = toks => AlgSets.mirrorAlg(toks.join(' ')).split(' ').filter(Boolean);
/** OLS's previous step: the third pair (see the header). */
function thirdPair(pairs) {
  const out = [];
  for (const { alg, w } of pairs) {
    out.push({ alg, rot: 'y', w: w / 3 }, { alg, rot: "y'", w: w / 3 });
    out.push({ alg: lrAlg(alg), rot: '', w: w / 9 }); // front-left
    out.push({ alg: y2Alg(lrAlg(alg)), rot: '', w: w / 9 }); // back-right
    out.push({ alg: y2Alg(alg), rot: '', w: w / 9 }); // back-left
  }
  return out;
}

const contextCache = new Map();
/** The previous step's algs with weights: [{ alg, w }] (w sums to 1). */
function contexts(setId, dataDir = path.join(ROOT, 'data', 'll')) {
  const prev = PREV_OF[setId];
  if (!prev) return null;
  if (THIRD_PAIR.has(setId) && prev === 'f2l') {
    if (!contextCache.has('third-pair')) {
      const pairs = previousAlgs('f2l', dataDir);
      contextCache.set('third-pair', pairs && thirdPair(pairs));
    }
    return contextCache.get('third-pair');
  }
  return previousAlgs(prev, dataDir);
}
// the last-slot sets: their alg always goes in front-right, after the third pair
const THIRD_PAIR = new Set(['ols', 'zbls']);
if (process.env.LL_NO_THIRD_PAIR) THIRD_PAIR.clear(); // (for comparisons: the plain pair before)
function previousAlgs(prev, dataDir) {
  if (contextCache.has(prev)) return contextCache.get(prev);
  const file = path.join(dataDir, `${prev === 'f2l' ? 'zbls' : prev}.json`);
  if (!fs.existsSync(file)) return null;
  const from = prev === 'f2l' ? 'zbls' : prev;
  const weightOf = new Map();
  for (const c of AlgSets.enumerateCases(from)) for (const k of c.members.keys()) weightOf.set(k, c.members.size);
  const out = [];
  for (const c of JSON.parse(fs.readFileSync(file, 'utf8')).cases) {
    if (prev === 'f2l' && /flip/.test(c.name)) continue;
    if (!c.algs || !c.algs.length) continue;
    let w = 1;
    try { w = weightOf.get(AlgSets.caseKeyOf(from, AlgSets.toCubie(c.state))) || 1; } catch (e) { /* keep 1 */ }
    const toks = c.algs[0].alg.split(' ').filter(Boolean);
    while (toks.length && /^y/.test(toks[toks.length - 1])) toks.pop();
    out.push({ alg: toks, w });
  }
  const sum = out.reduce((s, x) => s + x.w, 0);
  for (const x of out) x.w /= sum;
  contextCache.set(prev, out);
  return out;
}

/**
 * The context score of `body` for a case: `pres` are the pre-AUFs (0-3) with
 * which body solves the case (several for a symmetric case: the cheapest is
 * taken), `model` the case's naturalness model.
 */
const MCC_ORDER = ['wristMult', 'pushMult', 'ringMult', 'destabilize', 'addRegrip', 'double', 'sesliceMult', 'overWorkMult', 'moveblock', 'rotation'];
// junction: 'concat' -- the hands go straight on from the previous alg;
// 'pause' -- the recognition pause allows a free regrip (and the AUF): the
// alg's speed is the cheaper of going straight on and starting fresh. Either
// way a rotation that opens the alg is a real rotation, not a wrap's regrip.
const MODE = process.env.LL_CONTEXT_MODE || 'pause';
function mccOf(body, setId) {
  const P = AlgSets.llParams(setId);
  return algSpeed(body, false, true, ...MCC_ORDER.map(k => P.mcc[k]));
}
/**
 * llScore of prev + rest in two parts: the speed (algSpeed) and the rest.
 * llScore's rotation rules, read for a solve: a wrap (x ... x') counts only
 * inside the previous alg -- never its first rotation with the current alg's
 * last -- and in the sets that finish the cube the final rotations are free.
 */
const isRot = t => /^[xyz]/.test(t);
const invRot = t => (t.endsWith("'") ? t[0] : t.endsWith('2') ? t : t + "'");
/** A rotation before the alg, joined with the alg's own opening rotation (y y' -> nothing). */
function withRot(rot, b) {
  if (!rot) return b;
  if (b.length && b[0][0] === rot[0]) return [...merge([rot, b[0]]), ...b.slice(1)];
  return [rot, ...b];
}
function parts(prev, auf, rest0, model, setId, rot = '') {
  const P = AlgSets.llParams(setId);
  let p = prev, lead = 0;
  if (p.length > 2 && isRot(p[0]) && !isRot(p[1]) && p[p.length - 1] === invRot(p[0])) { p = p.slice(1, -1); lead = 1; }
  // the AUF joins the previous alg's last U turn; nothing else is merged
  // across the junction (R' then R' is not an R2 across a pause)
  const toks = [...merge([...p, ...(auf ? [auf] : [])]), ...withRot(rot, rest0)];
  if (AlgSets.SET_BY_ID[setId].goal === 0) while (toks.length > 1 && isRot(toks[toks.length - 1])) toks.pop();
  const body = toks.join(' ');
  let left = 0, turns = 0;
  for (const t of toks) {
    if (t[0] === 'L' || t[0] === 'l') left++;
    if (!isRot(t)) turns++;
  }
  let rest = stepPenalty(body, P.pen) + P.left * left + P.lead * lead + P.move * turns;
  if (model) rest += P.natural * model.surprise(body);
  return { mcc: algSpeed(body, false, true, ...MCC_ORDER.map(k => P.mcc[k])), rest };
}

// per case model: each previous alg's own score and speed
const prevCache = new WeakMap();
function prevParts(setId, ctx, model) {
  let m = prevCache.get(model);
  if (!m || m.ctx !== ctx) {
    m = { ctx, list: ctx.map(({ alg }) => { const q = parts(alg, '', [], model, setId); return { alone: q.mcc + q.rest, mcc: q.mcc }; }) };
    prevCache.set(model, m);
  }
  return m.list;
}

function contextScore(setId, body, pres, model, ctx = contexts(setId)) {
  if (!ctx || !ctx.length) return AlgSets.llScore(body, model, setId);
  const b = body.split(' ').filter(Boolean);
  const goal0 = AlgSets.SET_BY_ID[setId].goal === 0;
  // the alg's own speed after each AUF, starting fresh (the pause)
  const freshOwn = new Map();
  const ownMcc = (auf, rot) => {
    const key = `${auf}|${rot}`;
    if (!freshOwn.has(key)) {
      const own = [...(auf ? [auf] : []), ...withRot(rot, b)];
      if (goal0) while (own.length > 1 && /^[xyz]/.test(own[own.length - 1])) own.pop();
      freshOwn.set(key, own.length ? mccOf(own.join(' '), setId) : 0);
    }
    return freshOwn.get(key);
  };
  const pp = prevParts(setId, ctx, model);
  let total = 0;
  for (let c = 0; c < ctx.length; c++) {
    const { alg, w, rot = '' } = ctx[c];
    let sum = 0;
    for (let r = 0; r < 4; r++) {
      let best = Infinity;
      for (const p of pres) {
        const auf = PRE[(p - r + 4) % 4];
        const q = parts(alg, auf, b, model, setId, rot);
        const speed = MODE === 'pause' ? Math.min(q.mcc, pp[c].mcc + ownMcc(auf, rot)) : q.mcc;
        const s = q.rest + speed;
        if (s < best) best = s;
      }
      sum += best;
    }
    total += w * (sum / 4 - pp[c].alone);
  }
  return total;
}

/** Every pre-AUF (0-3) with which body solves the state. */
function allPres(setId, state, body) {
  const out = [];
  for (let k = 0; k < 4; k++) if (AlgSets.solves(setId, state, `${PRE[k]} ${body}`)) out.push(k);
  return out;
}

module.exports = { PREV_OF, contexts, contextScore, allPres, merge };

// ---- eval: do the pros' algs rank higher in context? -------------------------------
if (require.main === module) {
  const [cmd, setId, maxPool] = process.argv.slice(2);
  if (cmd !== 'eval') { console.log('usage: node tools/ll-context.js eval <set> [pool size]'); process.exit(0); }
  const B = require('./ll-build.js');
  const POOL = Number(maxPool || 60);
  const pro = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'll', 'pro_ll.json'), 'utf8')).rows.filter(r => r.set === setId);
  const byKey = new Map();
  AlgSets.enumerateCases(setId).forEach((c, i) => c.members.forEach((v, k) => byKey.set(k, i)));
  const named = new Map(B.namedCases(setId).map(c => [c.index, c]));
  const built = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'll', `${setId}.json`), 'utf8'));
  const idx = AlgSets.indexSet(setId, built);
  const ctx = contexts(setId);
  const pools = new Map();
  let n = 0, top1 = [0, 0], top3 = [0, 0], lr = [0, 0], missing = 0;
  const t0 = Date.now();
  for (const r of pro) {
    const i = byKey.get(r.key);
    if (i === undefined) continue;
    const c = named.get(i);
    if (!pools.has(i)) {
      const model = B.llModel(c.dbKey || '', setId, i);
      const hit = AlgSets.recognize(setId, idx, c.state);
      const bodies = new Set(hit ? built.cases[hit.i].algs.map(a => a.alg) : []);
      for (const a of c.db) bodies.add(a.body);
      const list = [...bodies].map(body => ({ body, iso: AlgSets.llScore(body, model, setId) })).sort((a, b) => a.iso - b.iso).slice(0, POOL);
      pools.set(i, { list, model, done: false });
    }
    const pool = pools.get(i);
    if (!pool.list.some(a => a.body === r.body)) {
      const pres = allPres(setId, c.state, r.body);
      if (!pres.length) { missing++; continue; }
      pool.list.push({ body: r.body, iso: AlgSets.llScore(r.body, pool.model, setId) });
      pool.done = false;
    }
    if (!pool.done) {
      for (const a of pool.list) if (a.ctx === undefined) a.ctx = contextScore(setId, a.body, allPres(setId, c.state, a.body), pool.model, ctx);
      pool.done = true;
    }
    const mine = pool.list.find(a => a.body === r.body);
    ['iso', 'ctx'].forEach((k, j) => {
      let better = 0, ties = 0;
      for (const a of pool.list) { if (a[k] < mine[k] - 1e-9) better++; else if (Math.abs(a[k] - mine[k]) <= 1e-9) ties++; }
      const rank = better + (ties + 1) / 2;
      lr[j] += Math.log2(rank); if (rank < 1.5) top1[j]++; if (rank <= 3) top3[j]++;
    });
    n++;
  }
  const f = (j) => `first ${(100 * top1[j] / n).toFixed(1)}%, top 3 ${(100 * top3[j] / n).toFixed(1)}%, mean log2 rank ${(lr[j] / n).toFixed(3)}`;
  console.log(`${setId}: ${n} pro steps (${missing} not replayable), ${pools.size} cases, previous step ${PREV_OF[setId]} (${ctx ? ctx.length : 0} cases), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  console.log(`  alone:      ${f(0)}`);
  console.log(`  in context: ${f(1)}`);
}
