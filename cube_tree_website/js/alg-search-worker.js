/**
 * Alg search off the main thread: which algs start with the typed moves, and
 * which cases the typed alg solves. Sets are read one after another, the
 * common ones first, and each adds to the answer as it arrives.
 */
'use strict';

importScripts('facelet-cube.js', 'alg-data.js', 'alg-tools.js');

const SKIP = new Set(['ols']); // 7,622 cases: browsed by placement, not searched
const FIRST = ['oll', 'pll', 'coll', 'cmll', 'wv', 'zbll', 'zbls'];
const LIMIT = 40;
const ROWS = {};     // hand -> [{ set, k, i, a, toks }]
const STATES = {};   // set -> Map(picture -> [k, i])
let ORDER = [];
const DONE = {};     // hand -> number of sets read
const LOADING = {};
let query = null, sent = '';

// (for the other hand the mirrored alg is looked up among the cases' mirror images)
function solves(typed, mirrored) {
  const { act, inverse, solvedView, ends, U_OF } = AlgTools, out = [], toks = mirrored ? AlgTools.mirrorAlg(typed.join(' ')).split(' ') : typed, back = inverse(toks), side = mirrored ? 'm' : '';
  for (const set of ORDER) {
    const map = STATES[set + side];
    if (!map) continue;
    const roles = AlgData.set(set).roles, view = solvedView(roles);
    let hit = null;
    for (const [slice, hold] of ends(roles, back)) {
      for (let b = 0; b < 4 && !hit; b++) {
        const start = act(act(act(act(view, [U_OF[b]]), slice), hold), back);
        for (let a = 0; a < 4 && !hit; a++) hit = map.get(act(start, [U_OF[a]]).join('')) || null;
      }
      if (hit) break;
    }
    if (hit) out.push({ set, k: hit[0], i: hit[1] });
  }
  return out;
}

function answer() {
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
  // each case's better-ranked algs first, then the faster ones
  out.sort((x, y) => x.rank - y.rank || x.cs - y.cs);
  // (a last move typed without a space after it may still grow, but it is a move already)
  const typed = partial ? done.concat(partial) : done;
  const res = { id: q.id, total: out.length, complete: DONE[hand] === true, rows: out.slice(0, LIMIT).map(({ set, k, i, alg }) => ({ set, k, i, alg })),
    solves: typed.length > 1 && typed.every(isMoveToken) ? solves(typed, hand.endsWith('m')).slice(0, 4) : [] };
  const same = JSON.stringify([res.id, res.complete, res.rows, res.solves]);
  if (same === sent) return;
  sent = same;
  postMessage(res);
}

async function read(hand) {
  if (LOADING[hand]) return;
  LOADING[hand] = true;
  const m = await AlgData.manifest();
  ROWS[hand] = [];
  ORDER = m.sets.map(s => s.id).filter(s => !SKIP.has(s)).sort((a, b) => (FIRST.indexOf(a) + 1 || 99) - (FIRST.indexOf(b) + 1 || 99));
  for (const set of ORDER) {
    const S = AlgData.set(set);
    let lists;
    try { lists = await Promise.all(S.subs.map((_, k) => AlgData.subset(set, k, hand))); } catch (e) { continue; }
    const side = hand.endsWith('m') ? 'm' : '', map = STATES[set + side] || new Map();
    lists.forEach((cases, k) => cases.forEach((c, i) => {
      if (!STATES[set + side]) map.set(side ? AlgTools.mirrorState(c.state) : c.state, [k, i]);
      c.algs.forEach((a, rank) => ROWS[hand].push({ set, k, i, rank, cs: a.cs, alg: a.alg, toks: a.alg.split(' ') }));
    }));
    STATES[set + side] = map;
    answer();
  }
  DONE[hand] = true;
  answer();
}

onmessage = (e) => {
  query = e.data;
  read(query.hand);
  answer();
};
