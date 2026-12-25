/**
 * Which suggestions to show: the best of the list, no two of them nearly the same.
 */
'use strict';

const PICKS = 3;
const isRotTok = t => /^[xyz]/.test(t);
const stmOf = alg => String(alg || '').split(/\s+/).filter(t => t && !isRotTok(t)).length;

// Moves of a step in the metric: stm, htm (a slice is two), qtm (a half turn is two as well), etm (rotations count)
function countMoves(alg, metric = 'stm') {
  let n = 0;
  for (const t of String(alg || '').split(/\s+/)) {
    if (!t) continue;
    if (isRotTok(t)) { if (metric === 'etm') n++; } else n += (/^[MES]/.test(t) && metric !== 'stm' && metric !== 'etm' ? 2 : 1) * (metric === 'qtm' && /2/.test(t) ? 2 : 1);
  }
  return n;
}

// Steps of one family differ only in how the same turns are written or in the U and D turns before them. A
// first step's family leaves out every U and D turn, and the way it is held around the cross.
const Y_HOLDS = ['', 'y', 'y2', "y'"];
function pickFamily(r, isRoot = false) {
  let moves = String(r.coreAlg || '');
  // the turns as they fall on the cube, in the hold the step begins in
  try { const c = canonicalizeForEngine('', moves); moves = relabelAlgForRotation(c.moves, inverseRotation(c.rotation)); } catch (e) { /* as written */ }
  let toks = moves.split(/\s+/).filter(Boolean);
  if (isRoot) {
    const rest = toks.filter(t => !/^[UD]/.test(t)).join(' ');
    const seen = Y_HOLDS.map((y) => { try { return y ? relabelAlgForRotation(rest, y) : rest; } catch (e) { return rest; } }).sort()[0];
    return `${(r.corners || []).length}|${seen}`;
  }
  while (toks.length && /^[UDxyz]/.test(toks[0])) toks = toks.slice(1);
  return `${r.targetNodeId}|${toks.join(' ')}`;
}

function searcherPicks(results, ctx = {}, count = PICKS) {
  const list = (results || []).filter(r => Number.isFinite(r.tpp));
  if (!list.length) return [];
  const allowed = id => typeof goalAllowed !== 'function' || goalAllowed(id, ctx.answers);
  const picks = [], families = new Set();
  const add = (r) => {
    const f = pickFamily(r, ctx.isRoot);
    if (families.has(f)) return false;
    families.add(f);
    picks.push({ r, rank: list.indexOf(r) });
    return true;
  };
  add(list[0]);
  for (const r of list) {
    if (picks.length >= count) break;
    if (!(r.multislot && !allowed('multislot'))) add(r);
  }
  return picks.sort((a, b) => a.rank - b.rank);
}

/**
 * The best of every kind of step among the n shown: a longer step always leaves less to do, and with several kinds ticked only the longest would be seen.
 * shown, rows: best first; kind(row). The best stays, and what is proven.
 */
function eachKind(shown, rows, n, kind = m => m.step || m.setId) {
  const out = shown.slice(), seen = new Set();
  for (const m of rows) {
    if (seen.has(kind(m))) continue;
    seen.add(kind(m));
    if (out.some(x => kind(x) === kind(m))) continue;
    if (out.length < n) { out.push(m); continue; }
    let i = out.length - 1;
    while (i > 0 && (out[i].proven || out.filter(x => kind(x) === kind(out[i])).length < 2)) i--;
    if (i > 0) out[i] = m;
  }
  return out.sort((a, b) => rows.indexOf(a) - rows.indexOf(b));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { searcherPicks, eachKind, pickFamily, stmOf, countMoves, PICKS };
}
