/**
 * A last layer read in two parts, as it is done: where the corners go, then the edges. Which stickers settle a part, the fewest there are, for each view of the
 * three sides in front (data/train/cues.json, research/tools/recognition-cues.js), and what is told apart by them. A position: 54 letters, the face each sticker belongs to.
 */
'use strict';

const RecogParts = (() => {
  const RING = 'FLBR', CORNERS = [8, 9, 20, 6, 18, 38, 0, 36, 47, 2, 45, 11], EDGES = [5, 10, 7, 19, 3, 37, 1, 46], IN_VIEW = [0, 1, 2, 3, 5, 6, 7, 8, 18, 19, 20, 9, 10, 11];
  // colors against each other only: each by how far round it is from the first that is not the last layer's
  function key(s, at) { let base = -1, k = ''; for (const i of at) { const n = RING.indexOf(s[i]); if (n < 0) { k += s[i]; continue; } if (base < 0) base = n; k += (n - base + 4) % 4; } return k; }
  const where = (s, at) => at.map(i => (s[i] === 'U' ? 'U' : '.')).join(''), turns = s => [0, 1, 2, 3].reduce((l, n) => (n ? [...l, turnTop(l[n - 1])] : [s]), []);
  // the top a quarter further
  const FROM = [6, 3, 0, 7, 4, 1, 8, 5, 2], SIDES = [[18, 9], [19, 10], [20, 11], [9, 45], [10, 46], [11, 47], [45, 36], [46, 37], [47, 38], [36, 18], [37, 19], [38, 20]];
  function turnTop(s) { const o = [...s]; FROM.forEach((f, i) => { o[i] = s[f]; }); for (const [to, from] of SIDES) o[to] = s[from]; return o.join(''); }
  const low = (s, f) => turns(s).map(f).sort()[0];
  // [seen in two looks: the corners are asked, the edges are asked; the corners are the whole case (its own name)]
  const SETS = { zbll: [1, 1], 'zbll-m': [1, 1], '1lll': [1, 1], pll: [1, 1], 'pll-m': [1, 1], '2gll': [0, 1], ell: [0, 1], coll: [1, 0, 1], cll: [1, 0, 1], cmll: [1, 0, 1], ncll: [1, 0, 1], cdrll: [1, 0, 1], ollcp: [1, 0, 1] };
  const has = (set, part) => !!SETS[set] && !!SETS[set][part === 'corners' ? 0 : 1], whole = set => !!SETS[set] && !!SETS[set][2];

  const view = s => where(s, CORNERS), full = s => `${where(s, CORNERS)}${where(s, EDGES)}|${key(s, CORNERS)}`;
  /** the corner case, whichever way the top is turned; the group its edges are told apart in; the shape */
  const cornerCase = s => low(s, x => `${view(x)}|${key(x, CORNERS)}`), group = s => low(s, full), shape = s => low(s, x => `${view(x)}${where(x, EDGES)}`), cornerShape = s => low(s, view);
  /** the edges as they are seen from here: against the corner in front */
  const edgePattern = s => { const at = [20, 9, 8].filter(i => s[i] !== 'U').slice(0, 1); return `${view(s)}${where(s, EDGES)}|${s[8] === 'U' ? 0 : s[20] === 'U' ? 1 : 2}|${key(s, [...at, 19, 10])}`; };
  /** corners that all have the last layer's color on top: which way they are off, from here */
  function placed(s) { const side = [[18, 20], [9, 11], [45, 47], [36, 38]].map(([a, b]) => s[a] === s[b]), n = side.filter(Boolean).length; return n === 4 ? 'none' : n === 0 ? 'diagonal' : ['front', 'right', 'back', 'left'][side.indexOf(true)]; }

  /** the stickers that settle a part from this view, and with them the last layer's color, which is the shape. cues: cues.json */
  const cues = (data, s, part) => (part === 'corners' ? data.corners[view(s)] : data.edges[full(s)]);
  function shown(data, s, part) { const l = cues(data, s, part); return l && new Set([...l, ...(part === 'corners' ? CORNERS : [...CORNERS, ...EDGES]).filter(i => s[i] === 'U' && IN_VIEW.includes(i))]); }
  /** a face with only these stickers in color */
  const only = (face, set) => [...face].map((c, i) => (set.has(i) ? c : '_')).join('');
  return { key, turns, turnTop, has, whole, SETS, view, full, cornerCase, group, shape, cornerShape, edgePattern, placed, cues, shown, only, CORNERS, EDGES, IN_VIEW };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { RecogParts };
