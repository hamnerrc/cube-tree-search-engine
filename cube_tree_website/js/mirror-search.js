/**
 * The searches and the timing are a right-hander's. For a solver whose turning hand is the other one the cube is
 * mirrored, searched as it is, and every answer mirrored back: the same exactness, for the left hand.
 */
'use strict';

const MirrorSearch = (() => {
  const swapSlot = s => String(s).replace(/[RL]/g, c => (c === 'R' ? 'L' : 'R'));
  const swapColour = c => ({ red: 'orange', orange: 'red' }[c] || c);
  const alg = text => (text ? AlgTools.mirrorAlg(text) : text || '');
  const rotation = r => (r ? rotationName(alg(r)) : r || '');
  // the node of the mirrored pairs; node ids are the same in every tree cut from the one graph
  const nodeMaps = new WeakMap();
  function nodeOf(session, id) {
    let m = nodeMaps.get(session.tree);
    if (!m) nodeMaps.set(session.tree, (m = new Map()));
    if (!m.has(id)) {
      const n = session.nodeMap.get(id), st = n.state;
      m.set(id, st.cross_solved ? nodeByLabels(session, (st.corners || []).map(swapSlot), (st.edges || []).map(swapSlot)) : id);
    }
    return m.get(id);
  }
  function row(session, r) {
    const out = { ...r, color: swapColour(r.color), rotation: rotation(r.rotation), coreAlg: alg(r.coreAlg), targetNodeId: nodeOf(session, r.targetNodeId) };
    for (const k of ['corners', 'edges']) if (r[k]) out[k] = r[k].map(swapSlot);
    if (r.lookaheadAlgs) out.lookaheadAlgs = r.lookaheadAlgs.map(alg);
    delete out.key;
    return out;
  }
  // the mirrored session keeps its searches as long as the real one does
  const memos = new WeakMap();
  // treeFor(colours): the graph cut for these cross colours
  function shadow(session, treeFor) {
    let m = memos.get(session.searchMemo);
    if (!m) memos.set(session.searchMemo, (m = { searchMemo: new Map(), engineMemo: new Map(), trees: new Map() }));
    const colors = session.colors.map(swapColour), key = colors.slice().sort().join();
    let tree = session.tree;
    if (treeFor && key !== session.colors.slice().sort().join()) { if (!m.trees.has(session.tree)) m.trees.set(session.tree, treeFor(colors)); tree = m.trees.get(session.tree); }
    const s = Object.assign(Object.create(SolveSession.prototype), session, {
      mirrored: false, _costBase: null, resultsCache: null,
      scramble: alg(session.scramble), colors, tree, nodeMap: tree === session.tree ? session.nodeMap : new Map(tree.nodes.map(n => [n.id, n])),
      rotation: rotation(session.rotation), stepAlgs: session.stepAlgs.map(alg), committedRows: session.committedRows.map(r => row(session, r)),
      currentNodeId: nodeOf(session, session.currentNodeId), searchMemo: m.searchMemo, engineMemo: m.engineMemo,
    });
    delete s._rootTargetsByLabels;
    return s;
  }
  function list(session, l) {
    if (!l) return l;
    const out = l.map(r => row(session, r));
    for (const k of Object.keys(l)) if (!/^\d+$/.test(k)) out[k] = l[k];
    if (l.stepResults) Object.defineProperty(out, 'stepResults', { value: l.stepResults, enumerable: false }); // (still mirrored: a later round takes them back)
    return out;
  }
  async function search(session, helper, onStatus, pseudoHelper, options = {}) {
    const treeFor = options.treeFor, s = shadow(session, treeFor);
    return list(session, await searchWithLookahead(s, helper, onStatus, pseudoHelper, { ...options, onUpdate: options.onUpdate ? l => options.onUpdate(list(session, l)) : undefined }));
  }
  return { shadow, row, list, search, alg };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { MirrorSearch };
