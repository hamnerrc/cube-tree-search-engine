/**
 * Bad edges: the ones that can't be solved without a quarter turn of the front or the back. Told by two stickers. The key sticker is the one on the
 * top or the bottom, in the middle layer the one on the front or the back:
 *   it has a color of the left or right: bad; it has one of the front or back and the other sticker one of the top or bottom: bad; else fine.
 */
'use strict';

const BadEdges = (() => {
  // the two stickers of each place, the key one first, as random-state-scramble.js has them: UR UF UL UB DR DF DL DB FR FL BL BR
  const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  // which places a kind asks about; the rest is solved. slot: the last pair beside them
  const KINDS = { all: { edges: [...EDGES.keys()], corners: [0, 1, 2, 3, 4, 5, 6, 7] }, blocks: { edges: [0, 1, 2, 3, 5, 7], corners: [] }, pair: { edges: [0, 1, 2, 3, 8], corners: [0, 1, 2, 3, 4] } };
  const AXIS = { W: 'top', Y: 'top', G: 'front', B: 'front', R: 'side', O: 'side' }, placeOf = i => EDGES.findIndex(e => e.includes(i));
  /** { bad, why: 'side' | 'top' | '', sticker: which of its two says so } */
  function look(face, place) {
    const [key, other] = EDGES[place], a = AXIS[face[key]], b = AXIS[face[other]];
    return a === 'side' ? { bad: true, why: 'side', sticker: key } : a === 'front' && b === 'top' ? { bad: true, why: 'top', sticker: other } : { bad: false, why: '', sticker: key };
  }
  const bad = (face, kind = 'all') => KINDS[kind].edges.filter(p => look(face, p).bad);
  // a random order of some places and random twists, that add up
  function mixed(n, places, ways, rand) {
    const at = Array.from({ length: n }, (_, i) => i), o = Array(n).fill(0), l = places.slice(); let odd = false, sum = 0;
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); if (j !== i) { [at[l[i]], at[l[j]]] = [at[l[j]], at[l[i]]]; odd = !odd; } }
    l.forEach((p, i) => { o[p] = i === l.length - 1 ? (ways - sum % ways) % ways : Math.floor(rand() * ways); sum += o[p]; });
    return { at, o, odd };
  }
  /** a cube with bad edges among those asked about */
  function deal(kind, rand = Math.random) {
    const { edges, corners } = KINDS[kind];
    for (;;) {
      const e = mixed(12, edges, 2, rand), c = mixed(8, corners, 3, rand);
      if (e.odd !== c.odd || !e.o.some(Boolean)) continue;
      return RandomStateScramble.cubieToFacelets({ cp: c.at, co: c.o, ep: e.at, eo: e.o });
    }
  }
  /** what was picked against what there is: { missed, wrong } places */
  function check(face, kind, picked) { const b = bad(face, kind); return { missed: b.filter(p => !picked.includes(p)), wrong: picked.filter(p => !b.includes(p)) }; }
  return { EDGES, KINDS, placeOf, look, bad, deal, check };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { BadEdges };
