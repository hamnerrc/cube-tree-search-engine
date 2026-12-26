/**
 * Alg search off the main thread: which algs start with the typed moves, and
 * which cases the typed alg solves. Answered from the index (data/algs/index:
 * every alg sorted by its text, so what begins alike lies together); without
 * it, from the lists themselves, one set after another.
 */
'use strict';

importScripts('facelet-cube.js?v=29971798', 'alg-data.js?v=29971798', 'alg-tools.js?v=29971798', 'alg-sheet.js?v=29971798');

const LIMIT = 40;
let query = null, sent = '';
const sides = hand => hand.endsWith('m'), base = hand => hand.slice(0, 2);
// the small sets first, then the better placed in their cases, then the faster ones
const big = set => (AlgData.set(set).whole ? 0 : 1);
// a typed alg is named by the sets most people know first
const KNOWN = ['oll', 'pll', 'f2l-fr', 'f2l-fl', 'f2l-br', 'f2l-bl', 'coll', 'cmll', 'zbll', 'zbls'], known = sets => sets.slice().sort((a, b) => (KNOWN.indexOf(a) + 1 || 99) - (KNOWN.indexOf(b) + 1 || 99) || PLACE[a] - PLACE[b]);
const PLACE = {};      // set -> its place among the sets
const better = (x, y) => big(x.set) - big(y.set) || x.rank - y.rank || x.cs - y.cs || PLACE[x.set] - PLACE[y.set] || x.k - y.k || x.i - y.i;

// ---- the turning hand's own side: the case whose mirror image has the alg (mirror.json)
// { set, back: where a case of `set` is found, turned round: Map("set k i" -> [set, k, i, u, b]) }
let ACROSS = null;
async function across() {
  if (ACROSS) return ACROSS;
  const m = await AlgData.manifest(), all = await AlgData.getJSON(`mirror.json?v=${m.mirror}`), back = new Map(), paired = new Set();
  for (const [set, x] of Object.entries(all)) {
    const from = x.set || set;
    paired.add(set);
    (x.pairs || x).forEach((l, k) => l.forEach((p, i) => { if (p) back.set(`${from} ${p[0]} ${p[1]}`, { set, k, i, u: p[2], b: p[3] }); }));
  }
  return (ACROSS = { back, paired });
}

// ---- the index
const file = (m, hand, f) => AlgData.getJSON(`index/${hand}${f}.json?v=${m.index[hand]}`);
const AUF = AlgData.AUF;
// the rows of a typed start: { n: how many there are, rows: the best of them (all, where they are few) }
async function starting(m, hand, start) {
  const I = await file(m, hand, '');
  if (I.tops.includes(start[0])) { const t = (await file(m, hand, `/t${start.charCodeAt(0)}`))[start]; if (t) return { I, n: t[0], rows: t[1] }; }
  // "R U " is R U itself and what goes on after it, "R U" also R U' and R U2
  const whole = start.endsWith(' '), own = whole ? start.slice(0, -1) : start, end = whole ? `${own}!` : `${own}\uffff`;
  // (the last file that begins before it may hold the first of them)
  let k = 0;
  while (k + 1 < I.from.length && I.from[k + 1] < own) k++;
  const need = [];
  for (; k < I.from.length && I.from[k] < end; k++) need.push(file(m, hand, `/${k}`));
  const rows = (await Promise.all(need)).flat().filter(r => r[0] >= own && r[0] < end);
  return { I, n: rows.length, rows };
}
// the pictures of a set: the stickers all of them share, and those that tell them apart
async function pictures(m, I, set) {
  const { at, s } = await AlgData.getJSON(`index/pics/${set}.json?v=${m.index.pics}`), same = I.same[set];
  return { at, s, of: (k, i) => { const p = [...same]; at.forEach((x, j) => { p[x] = s[k][i * at.length + j]; }); return p.join(''); } };
}
const FOUND = {};    // set -> Map(its differing stickers -> [k, i])
// the case of a set that these moves solve: [k, i], or null. A set is only looked at when the moves leave alone what every case of it has in place
async function caseBy(m, I, set, toks) {
  const same = I.same[set], keys = startsOf(set, toks).filter(p => p.every((c, x) => same[x] === '?' || same[x] === c));
  if (!keys.length) return null;
  const P = await pictures(m, I, set), w = P.at.length;
  if (!FOUND[set]) { FOUND[set] = new Map(); P.s.forEach((l, k) => { for (let i = 0; i * w < l.length; i++) FOUND[set].set(l.slice(i * w, (i + 1) * w), [k, i]); }); }
  return keys.map(p => FOUND[set].get(P.at.map(x => p[x]).join(''))).find(Boolean) || null;
}
// the same for either hand (X: across(), for the other hand; cases shown mirrored themselves are asked with the mirrored alg)
async function caseOf(m, I, X, set, toks) {
  if (!X) return caseBy(m, I, set, toks);
  if (X.paired.has(set)) { const hit = await caseBy(m, I, set, toks); if (hit) return hit; }
  const hit = await caseBy(m, I, set, AlgTools.mirrorAlg(toks.join(' ')).split(' '));
  return hit && X.paired.has(set) && X.back.has(`${set} ${hit[0]} ${hit[1]}`) ? null : hit;
}
async function byIndex(q, m) {
  const mirror = sides(q.hand), hand = base(q.hand);
  // (R mirrored begins with L; R' is a whole move, and so is what it becomes)
  const typed = q.partial ? [...q.done, q.partial] : q.done, open = q.partial && q.partial.length === 1;
  const turned = mirror ? AlgTools.mirrorAlg(typed.join(' ')).split(' ') : typed, last = turned[turned.length - 1] || '';
  const start = `${[...turned.slice(0, -1), open ? last[0] : last].join(' ')}${open ? '' : ' '}`;
  const { I, n, rows } = await starting(m, hand, start), X = mirror ? await across() : null;
  let best = rows.map(([alg, s, k, i, rank, cs, pre = 0, post = 0]) => ({ alg, set: I.sets[s], k, i, rank, cs, pre, post })).sort(better).slice(0, LIMIT);
  if (mirror) best = best.map((r) => {
    const to = X.back.get(`${r.set} ${r.k} ${r.i}`);
    const [alg, pre, post] = AlgData.mirrorRow([r.alg, r.pre, r.post, 0, 0, 0], to ? to.u : 0, to ? to.b : 0, AlgData.set(r.set).last);
    return { ...r, ...(to ? { set: to.set, k: to.k, i: to.i } : {}), alg, pre, post, alone: !to };
  });
  const out = await Promise.all(best.map(async (r) => {
    const own = (await pictures(m, I, r.set)).of(r.k, r.i);
    return { set: r.set, k: r.k, i: r.i, alg: r.alg, cs: r.cs, pre: AUF[r.pre], post: typeof r.post === 'string' ? r.post : AUF[r.post], state: r.alone ? AlgTools.mirrorState(own) : own };
  }));
  // which cases it solves: a set is only looked at when the alg leaves alone what every case of it has in place
  const solves = [];
  if (typed.length > 1 && typed.every(isMoveToken)) {
    for (const set of known(I.sets)) {
      if (solves.length === 4) break;
      const hit = await caseOf(m, I, X, set, typed);
      if (hit) solves.push({ set, k: hit[0], i: hit[1] });
    }
  }
  return { id: q.id, total: n, complete: true, rows: out, solves };
}
// the pictures an alg can start from, by the turns of the top before and after it
function startsOf(set, toks) {
  const { act, inverse, solvedView, ends, U_OF } = AlgTools, roles = AlgData.set(set).roles, view = solvedView(roles), back = inverse(toks), out = [];
  for (const [slice, hold] of ends(roles, back)) for (let b = 0; b < 4; b++) { const s = act(act(act(act(view, [U_OF[b]]), slice), hold), back); for (let a = 0; a < 4; a++) out.push(act(s, [U_OF[a]])); }
  return out;
}

// ---- the lists, where there is no index: each set adds to the answer as it arrives
const ROWS = {}, STATES = {}, DONE = {}, LOADING = {};
function byLists() {
  const q = query;
  if (!q) return;
  const { done, partial, hand } = q, n = done.length, out = [];
  for (const r of ROWS[hand] || []) {
    const t = r.toks;
    if (t.length < n + (partial ? 1 : 0)) continue;
    let ok = true;
    for (let j = 0; j < n && ok; j++) ok = t[j] === done[j];
    if (!ok || (partial && !t[n].startsWith(partial))) continue;
    out.push(r);
  }
  out.sort(better);
  // (a last move typed without a space after it may still grow, but it is a move already)
  const typed = partial ? done.concat(partial) : done, solves = [];
  if (typed.length > 1 && typed.every(isMoveToken)) {
    for (const set of known(Object.keys(STATES[hand] || {}))) {
      const { map, turned } = STATES[hand][set];
      const hit = startsOf(set, turned ? AlgTools.mirrorAlg(typed.join(' ')).split(' ') : typed).map(p => map.get(p.join(''))).find(Boolean);
      if (hit) solves.push({ set, k: hit[0], i: hit[1] });
    }
  }
  answer({ id: q.id, total: out.length, complete: DONE[hand] === true, rows: out.slice(0, LIMIT).map(({ set, k, i, alg, cs, pre, post, state }) => ({ set, k, i, alg, cs, pre, post, state })), solves: solves.slice(0, 4) });
}
async function readLists(hand, m) {
  if (LOADING[hand]) return;
  LOADING[hand] = true;
  ROWS[hand] = []; STATES[hand] = {};
  const paired = sides(hand) ? (await across()).paired : null;
  for (const { id: set, subs } of m.sets) {
    let lists;
    try { lists = await Promise.all(subs.map((_, k) => AlgData.subset(set, k, hand))); } catch (e) { continue; }
    // (a set mirrored as a whole is asked with the mirrored alg)
    const turned = !!paired && !paired.has(set), map = new Map();
    lists.forEach((cases, k) => cases.forEach((c, i) => {
      map.set(turned ? AlgTools.mirrorState(c.state) : c.state, [k, i]);
      c.algs.forEach((a, rank) => ROWS[hand].push({ set, k, i, rank, cs: a.cs, alg: a.alg, pre: a.pre, post: a.post, state: c.state, toks: a.alg.split(' ') }));
    }));
    STATES[hand][set] = { map, turned };
    byLists();
  }
  DONE[hand] = true;
  byLists();
}

function answer(res) {
  if (!query || res.id !== query.id) return;
  const same = JSON.stringify([res.id, res.complete, res.rows, res.solves]);
  if (same === sent) return;
  sent = same;
  postMessage(res);
}
// ---- a pasted sheet: { sheet: id, set: the open one, hand, rows: [{ toks, want: [k, i] of the case it is named after, or null }] }
// For each row { set, k, i, toks }, with fix: { at, cut, put } where one slip had to be put right and others: the next likely ones; or null
async function readSheet({ sheet, set, hand, rows }) {
  const m = await AlgData.manifest();
  if (!m.index) { postMessage({ sheet, failed: true }); return; }
  try {
    const I = await file(m, base(hand), ''), X = sides(hand) ? await across() : null, order = [set, ...known(I.sets).filter(s => s !== set)], out = [];
    for (const [n, { toks, want }] of rows.entries()) {
      let got = null;
      const is = hit => hit && want && hit[0] === want[0] && hit[1] === want[1];
      const first = await caseOf(m, I, X, set, toks);
      if (first && (!want || is(first))) got = { set, k: first[0], i: first[1], toks };
      if (!got) {
        // (a slip is only looked for among the cases of the open set: there one says something, while some case of some set is always near)
        const fixes = [], seen = new Set();
        if (want || !first) for (const f of AlgSheet.slips(toks)) {
          if (f.cost > 3 && fixes.length) break;
          const hit = await caseOf(m, I, X, set, f.toks);
          if (!hit || (want && !is(hit))) continue;
          const key = `${hit} ${AlgTools.sameTurnsKey(f.toks.join(' '))}`;
          if (seen.has(key)) continue;
          seen.add(key); fixes.push({ set, k: hit[0], i: hit[1], toks: f.toks, fix: { at: f.at, cut: f.cut, put: f.put } });
          if (fixes.length === 4) break;
        }
        if (fixes.length) got = { ...fixes[0], others: fixes.slice(1) };
        // (named after a case it does not solve, and no slip explains it: what it does solve, said so)
        else if (first) got = { set, k: first[0], i: first[1], toks, not: true };
        else for (const o of order.slice(1)) { const h = await caseOf(m, I, X, o, toks); if (h) { got = { set: o, k: h[0], i: h[1], toks }; break; } }
      }
      out.push(got);
      if (n % 20 === 19) postMessage({ sheet, done: n + 1 });
    }
    postMessage({ sheet, rows: out });
  } catch (e) { postMessage({ sheet, failed: true }); }
}

let lost = false;    // (no index: offline, or a file of it missing)
onmessage = async (e) => {
  if (e.data.sheet) { readSheet(e.data); return; }
  const q = query = e.data, m = await AlgData.manifest();
  m.sets.forEach((s, x) => { PLACE[s.id] = x; });
  if (m.index && !lost) {
    try { answer(await byIndex(q, m)); return; } catch (err) { lost = true; }
  }
  if (query !== q) return;
  byLists();
  readLists(q.hand, m);
};
