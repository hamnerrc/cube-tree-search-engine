/**
 * Alg search off the main thread: which algs start with the typed moves, and
 * which cases the typed alg solves. Sets are read one after another, the
 * common ones first, and each adds to the answer as it arrives.
 */
'use strict';

importScripts('facelet-cube.js', 'alg-data.js');

const SKIP = new Set(['ols']); // 7,622 cases: browsed by placement, not searched
const FIRST = ['oll', 'pll', 'coll', 'cmll', 'wv', 'zbll', 'zbls'];
const LIMIT = 40;
const ROWS = {};     // hand -> [{ set, k, i, a, toks }]
const STATES = {};   // set -> Map(picture -> [k, i])
let ORDER = [];
const DONE = {};     // hand -> number of sets read
const LOADING = {};
let query = null, sent = '';

const PERMS = new Map();
function permOf(tok) {
  if (!PERMS.has(tok)) {
    const id = Array.from({ length: 54 }, (_, i) => String.fromCharCode(256 + i)).join('');
    PERMS.set(tok, [...applyAlgorithm(id, tok)].map(c => c.charCodeAt(0) - 256));
  }
  return PERMS.get(tok);
}
const act = (s, toks) => toks.reduce((x, t) => (t ? permOf(t).map(i => x[i]) : x), s);
const inverse = toks => toks.slice().reverse().map(t => (t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : `${t}'`));

const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
// what a set sees of a solved cube: roles P and S whole, O its first sticker, F nothing.
// Turned by the inverse of an alg, it is the picture of the case the alg solves.
const views = new Map();
function solvedView(roles) {
  if (!views.has(roles)) {
    const s = [...'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'];
    CORNERS.concat(EDGES).forEach((f, p) => f.forEach((x, k) => { if (roles[p] === 'F' || (roles[p] === 'O' && k)) s[x] = '.'; }));
    views.set(roles, s);
  }
  return views.get(roles);
}
const U_OF = ['', 'U', 'U2', "U'"];
const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => [a, b].filter(Boolean)));
const centresHome = s => [0, 1, 2, 3, 4, 5].every(f => s[9 * f + 4] === 'URFDLB'[f]);

function solves(toks) {
  const out = [];
  const back = inverse(toks);
  // the hold the alg ends in: undoing the alg from there brings the centres home
  const hold = HOLDS.find(h => centresHome(act(act(solvedView('P'.repeat(20)), h), back)));
  if (!hold) return out;
  for (const set of ORDER) {
    const map = STATES[set];
    if (!map) continue;
    const view = solvedView(AlgData.set(set).roles);
    let hit = null;
    for (let b = 0; b < 4 && !hit; b++) {
      const start = act(act(act(view, [U_OF[b]]), hold), back);
      for (let a = 0; a < 4 && !hit; a++) hit = map.get(act(start, [U_OF[a]]).join('')) || null;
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
    solves: typed.length > 1 && typed.every(isMoveToken) ? solves(typed).slice(0, 4) : [] };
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
    const map = STATES[set] || new Map();
    lists.forEach((cases, k) => cases.forEach((c, i) => {
      if (!STATES[set]) map.set(c.state, [k, i]);
      c.algs.forEach((a, rank) => ROWS[hand].push({ set, k, i, rank, cs: a.cs, alg: a.alg, toks: a.alg.split(' ') }));
    }));
    STATES[set] = map;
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
