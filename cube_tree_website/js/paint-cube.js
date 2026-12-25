/**
 * A cube of which only a part of the stickers is known: which piece is where, what the known stickers force, what is wrong with them,
 * a random cube that fits. Stickers as in facelet-cube.js, white on top and green in front; X is one that is not known.
 * All of it comes from one count, exact, of the ways to fill the places: each piece once, twists, flips and swaps as turns allow.
 * With weights in place of yes and no the same count gives the chance of every color (paint-photo.js).
 */
'use strict';

const PaintCube = (() => {
  const SOLVED = 'WWWWWWWWWRRRRRRRRRGGGGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB', COLORS = 'WRGYOB', OPPOSITE = { W: 'Y', Y: 'W', R: 'O', O: 'R', G: 'B', B: 'G' };
  const CENTERS = [4, 13, 22, 31, 40, 49], EMPTY = [...SOLVED].map((c, i) => (i % 9 === 4 ? c : 'X')).join('');
  // the stickers of each place, clockwise for corners
  const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  const colorOf = i => COLORS.indexOf(SOLVED[i]);
  const PLACES = [...CORNERS, ...EDGES], placeOf = Array(54).fill(-1);
  PLACES.forEach((l, p) => l.forEach((i) => { placeOf[i] = p; }));

  // One kind of piece: n places, each piece in one of `ways` turns. Option (piece, way) of a place puts the piece's color k on sticker (k + way) % ways.
  const kind = (list, first) => ({ list, first, n: list.length, ways: list[0].length, home: list.map(l => l.map(colorOf)), full: (1 << list.length) - 1 });
  const KINDS = [kind(CORNERS, 0), kind(EDGES, 8)];
  const ones = (m) => { let n = 0; for (; m; m &= m - 1) n++; return n; }, ONES = Uint8Array.from({ length: 4096 }, (_, m) => ones(m));

  /**
   * w[place * n * ways + piece * ways + way]: how much each option counts. total[q]: all ways to fill the places with the turns adding up to a whole one
   * and the pieces an even (0) or odd (1) number of swaps from home. The places are filled in order; a state is the set of pieces used, the turn so far, the swaps so far.
   */
  function count(K, w) {
    const { n, ways, full } = K, S = ways * 2, rest = new Float64Array((full + 1) * S);
    rest[full * S] = 1;
    for (let m = full - 1; m >= 0; m--) {
      const at = ONES[m] * n * ways;
      for (let p = 0; p < n; p++) {
        if (m >> p & 1) continue;
        const flip = ONES[m >> (p + 1)] & 1, to = (m | 1 << p) * S;
        for (let t = 0; t < ways; t++) {
          const x = w[at + p * ways + t];
          if (!x) continue;
          for (let need = 0; need < ways; need++) for (let q = 0; q < 2; q++) rest[m * S + need * 2 + q] += x * rest[to + ((need - t + ways) % ways) * 2 + (q ^ flip)];
        }
      }
    }
    return { rest, total: [rest[0], rest[1]] };
  }
  // the part of the total that goes through each option, by swaps: [even, odd]
  function shares(K, w, rest) {
    const { n, ways, full } = K, S = ways * 2, so = new Float64Array((full + 1) * S), out = [new Float64Array(w.length), new Float64Array(w.length)];
    so[0] = 1;
    for (let m = 0; m < full; m++) {
      const at = ONES[m] * n * ways;
      for (let p = 0; p < n; p++) {
        if (m >> p & 1) continue;
        const flip = ONES[m >> (p + 1)] & 1, to = (m | 1 << p) * S;
        for (let t = 0; t < ways; t++) {
          const x = w[at + p * ways + t];
          if (!x) continue;
          for (let had = 0; had < ways; had++) {
            for (let s = 0; s < 2; s++) {
              const y = so[m * S + had * 2 + s] * x;
              if (!y) continue;
              const now = (had + t) % ways;
              so[to + now * 2 + (s ^ flip)] += y;
              for (let q = 0; q < 2; q++) out[q][at + p * ways + t] += y * rest[to + ((ways - now) % ways) * 2 + (q ^ s ^ flip)];
            }
          }
        }
      }
    }
    return out;
  }

  // likes[sticker * 6 + color] -> the weights of the options of a kind
  function weights(K, likes) {
    const { n, ways, list, home } = K, w = new Float64Array(n * n * ways);
    for (let at = 0; at < n; at++) for (let p = 0; p < n; p++) for (let t = 0; t < ways; t++) {
      let x = 1;
      for (let k = 0; k < ways && x; k++) x *= likes[list[at][(k + t) % ways] * 6 + home[p][k]];
      w[(at * n + p) * ways + t] = x;
    }
    return w;
  }
  const known = (face) => { const l = new Float64Array(324); for (let i = 0; i < 54; i++) for (let c = 0; c < 6; c++) l[i * 6 + c] = face[i] === 'X' || face[i] === COLORS[c] ? 1 : 0; return l; };

  /** All cubes together, each counted as much as its stickers are likely. */
  const weight = (likes) => { const [a, b] = KINDS.map(K => count(K, weights(K, likes)).total); return a[0] * b[0] + a[1] * b[1]; };
  /** The chance of every color on every sticker, [sticker * 6 + color], among all cubes, each counted as much as its stickers are likely; null: no cube fits. */
  function chances(likes) {
    const w = KINDS.map(K => weights(K, likes)), c = KINDS.map((K, i) => count(K, w[i])), all = [0, 1].reduce((a, q) => a + c[0].total[q] * c[1].total[q], 0);
    if (!(all > 0)) return null;
    const out = new Float64Array(324);
    KINDS.forEach((K, i) => {
      const s = shares(K, w[i], c[i].rest), other = c[1 - i].total, { n, ways, list, home } = K;
      for (let at = 0; at < n; at++) for (let p = 0; p < n; p++) for (let t = 0; t < ways; t++) {
        const o = (at * n + p) * ways + t, x = (s[0][o] * other[0] + s[1][o] * other[1]) / all;
        if (x) for (let k = 0; k < ways; k++) out[list[at][(k + t) % ways] * 6 + home[p][k]] += x;
      }
    });
    CENTERS.forEach((i, f) => { for (let c2 = 0; c2 < 6; c2++) out[i * 6 + c2] = c2 === f ? 1 : 0; });
    return out;
  }

  // ---- what is wrong
  // the pieces that can be in each place, the turn left out
  const piecesAt = (K, w) => K.list.map((_, at) => K.list.flatMap((__, p) => (K.list[0].some((___, t) => w[(at * K.n + p) * K.ways + t]) ? [p] : [])));
  // The fewest places with too few pieces for them, or null
  function crowded(can) {
    const holds = [], enough = (places) => {
      holds.length = 0;
      const put = (at, seen) => can[at].some((p) => { if (seen.has(p)) return false; seen.add(p); if (holds[p] === undefined || put(holds[p], seen)) { holds[p] = at; return true; } return false; });
      return places.every(at => put(at, new Set()));
    };
    let l = can.map((_, at) => at);
    if (enough(l)) return null;
    for (const at of [...l]) { const less = l.filter(x => x !== at); if (!enough(less)) l = less; }
    return l;
  }
  /**
   * null, or what no cube can have: { kind, places: [[stickers], ...] } with
   *   same, opposite (colors: the two), mirrored: a place with stickers no piece has
   *   twice (colors: of the piece); many (color, n, of): too many edges or corners of a color; few (pieces: [colors]): only these fit in the places
   *   twist, flip, swap: every piece is there once, but no turns lead to it
   * last: the sticker changed last; the place it is in is named first.
   */
  function wrong(face, last = -1) {
    const likes = known(face), w = KINDS.map(K => weights(K, likes)), bad = [];
    KINDS.forEach((K, i) => piecesAt(K, w[i]).forEach((l, at) => { if (!l.length) bad.push(K.first + at); }));
    if (bad.length) {
      const place = bad.includes(placeOf[last]) ? placeOf[last] : bad[0], stickers = PLACES[place], seen = stickers.map(i => face[i]).filter(c => c !== 'X');
      const pair = seen.flatMap((a, i) => seen.slice(i + 1).map(b => [a, b])), same = pair.find(([a, b]) => a === b), opposite = pair.find(([a, b]) => OPPOSITE[a] === b);
      return { ...(same ? { kind: 'same', colors: same } : opposite ? { kind: 'opposite', colors: opposite } : { kind: 'mirrored' }), corner: place < 8, places: [stickers] };
    }
    for (let i = 0; i < 2; i++) {
      const K = KINDS[i], can = piecesAt(K, w[i]), l = crowded(can);
      if (!l) continue;
      const places = l.map(at => K.list[at]), fit = [...new Set(l.flatMap(at => can[at]))], colors = p => K.home[p].map(c => COLORS[c]);
      if (fit.length === 1) return { kind: 'twice', colors: colors(fit[0]), corner: !i, places };
      const color = [...COLORS].find(c => fit.length === K.home.filter(h => h.includes(COLORS.indexOf(c))).length && fit.every(p => colors(p).includes(c)));
      return color ? { kind: 'many', color, n: l.length, of: fit.length, corner: !i, places } : { kind: 'few', pieces: fit.map(colors), n: l.length, corner: !i, places };
    }
    const [a, b] = KINDS.map((K, i) => count(K, w[i]).total);
    if (!a[0] && !a[1]) return { kind: 'twist', corner: true, places: [] };
    if (!b[0] && !b[1]) return { kind: 'flip', corner: false, places: [] };
    return a[0] * b[0] + a[1] * b[1] ? null : { kind: 'swap', places: [] };
  }

  /**
   * Everything the page says about the known stickers: { wrong } as above, or { face: with what is forced filled in, forced: [stickers],
   * unknown: how many stickers are left, places: how many places they are on }.
   */
  function read(face, last) {
    const p = chances(known(face));
    if (!p) return { wrong: wrong(face, last), face, forced: [], unknown: 0, places: 0 };
    const out = [...face], forced = [], left = new Set();
    let unknown = 0;
    for (let i = 0; i < 54; i++) {
      if (face[i] !== 'X') continue;
      let c = -1, more = 0;
      for (let k = 0; k < 6; k++) if (p[i * 6 + k] > 0) { more++; c = k; }
      if (more === 1) { out[i] = COLORS[c]; forced.push(i); } else { unknown++; left.add(placeOf[i]); }
    }
    return { wrong: null, face: out.join(''), forced, unknown, places: left.size };
  }

  /** One of the cubes that fit, each as likely as the others; null: none does. */
  function fill(face, random = Math.random) {
    const likes = known(face), w = KINDS.map(K => weights(K, likes)), c = KINDS.map((K, i) => count(K, w[i])), both = [0, 1].map(q => c[0].total[q] * c[1].total[q]);
    if (!(both[0] + both[1] > 0)) return null;
    const swaps = random() * (both[0] + both[1]) < both[0] ? 0 : 1, out = [...SOLVED];
    KINDS.forEach((K, i) => {
      const { n, ways, list, home, full } = K, S = ways * 2, { rest } = c[i];
      for (let m = 0, need = 0, q = swaps; m !== full;) {
        const at = ONES[m];
        let x = random() * rest[m * S + need * 2 + q], pick = null;
        for (let p = 0; p < n && x >= 0; p++) {
          if (m >> p & 1) continue;
          const flip = ONES[m >> (p + 1)] & 1;
          for (let t = 0; t < ways && x >= 0; t++) {
            const y = w[i][(at * n + p) * ways + t] * rest[(m | 1 << p) * S + ((need - t + ways) % ways) * 2 + (q ^ flip)];
            if (y) { pick = [p, t, flip]; x -= y; }
          }
        }
        const [p, t, flip] = pick;
        for (let k = 0; k < ways; k++) out[list[at][(k + t) % ways]] = COLORS[home[p][k]];
        m |= 1 << p; need = (need - t + ways) % ways; q ^= flip;
      }
    });
    return out.join('');
  }

  return { SOLVED, EMPTY, COLORS, OPPOSITE, CENTERS, CORNERS, EDGES, PLACES, placeOf, read, wrong, fill, chances, weight };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { PaintCube };
