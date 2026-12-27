/**
 * Turns read from a film, written the way cubers write them. A film shows which layer turns (by the color of its center); how the cube was held
 * decides whether that is R, l with a turn of the cube, or F after y. The way that pros' written moves follow each other picks the likeliest.
 */
'use strict';

const FilmWrite = (() => {
  const FACES = 'URFDLB', ROT = { x: 'FUBD', y: 'FLBR', z: 'URDL' };
  // a hold: which side of the cube (by center) is at U R F D L B; the 24 of them, and what each turn of the cube makes of them
  const turned = (h, a, n) => { let q = h; for (let i = 0; i < n; i++) { const r = q.slice(); [...ROT[a]].forEach((f, k) => { r[FACES.indexOf(ROT[a][(k + 1) % 4])] = q[FACES.indexOf(f)]; }); q = r; } return q; };
  const HOLDS = [[0, 1, 2, 3, 4, 5]], ids = new Map([['012345', 0]]);
  for (let i = 0; i < HOLDS.length; i++) for (const a of 'xyz') { const h = turned(HOLDS[i], a, 1), k = h.join(''); if (!ids.has(k)) { ids.set(k, HOLDS.length); HOLDS.push(h); } }
  const go = {}; for (const a of 'xyz') go[a] = [1, 2, 3].map(n => HOLDS.map(h => ids.get(turned(h, a, n).join(''))));
  // written move -> the layers that turn [place, quarters] and the turn of the cube with it
  const WIDE = { r: ['L', 'x', 1], l: ['R', 'x', 3], u: ['D', 'y', 1], d: ['U', 'y', 3], f: ['B', 'z', 1], b: ['F', 'z', 3] };
  const SLICE = { M: [['R', 1], ['L', 3], 'x', 3], E: [['U', 1], ['D', 3], 'y', 3], S: [['B', 1], ['F', 3], 'z', 1] };
  const END = ['', '2', "'"], parsed = new Map();
  const parse = (t) => {
    if (parsed.has(t)) return parsed.get(t);
    const m = /^([URFDLBurfdlbMESxyz])([2']?)$/.exec(t); let r = null;
    if (m) {
      const n = m[2] === '2' ? 2 : m[2] ? 3 : 1, c = m[1];
      if (FACES.includes(c)) r = { turns: [[c, n]] }; else if (WIDE[c]) r = { turns: [[WIDE[c][0], n]], spin: [WIDE[c][1], WIDE[c][2] * n % 4] };
      else if (SLICE[c]) { const s = SLICE[c]; r = { turns: [[s[0][0], s[0][1] * n % 4], [s[1][0], s[1][1] * n % 4]], spin: [s[2], s[3] * n % 4] }; } else r = { turns: [], spin: [c, n] };
    }
    parsed.set(t, r); return r;
  };
  const tokens = text => String(text).replace(/\/\/.*/g, ' ').replace(/[().…]/g, ' ').replace(/2'/g, '2').replace(/([URFDLB])w/g, (_, f) => f.toLowerCase()).split(/\s+/).filter(Boolean);
  const known = t => !!parse(t);
  const spin = (h, s) => (s && s[1] ? go[s[0]][s[1] - 1][h] : h), after = (h, t) => spin(h, parse(t).spin);
  /** the layers written moves turn, by center: [side, quarters] */
  function turns(toks, hold = 0) { const r = []; let h = hold; for (const t of toks) { const p = parse(t); for (const [f, n] of p.turns) r.push([HOLDS[h][FACES.indexOf(f)], n]); h = spin(h, p.spin); } return r; }

  // ---- how often a move follows another ----
  // for each hold: the written moves that turn a layer, and those that turn two at once
  const single = HOLDS.map(() => FACES.split('').map(() => [[], [], []])), double = HOLDS.map(() => new Map());
  const ALL = [...'URFDLBrludfbMESxyz'].flatMap(f => END.map(e => f + e)), NO = ALL.length;
  HOLDS.forEach((H, h) => ALL.forEach((t) => {
    const p = parse(t).turns.map(([f, q]) => [H[FACES.indexOf(f)], q]);
    if (p.length === 1) single[h][p[0][0]][p[0][1] - 1].push(t);
    if (p.length === 2) for (const k of [[0, 1], [1, 0]]) { const key = k.map(j => p[j].join('')).join(','); double[h].set(key, [...double[h].get(key) || [], t]); }
  }));
  function fit(solves) {
    const C = ALL.concat('').map(() => new Array(ALL.length).fill(0)), at = new Map(ALL.map((t, i) => [t, i]));
    for (const s of solves) { let a = NO; for (const t of s) { const b = at.get(t); C[a][b]++; a = b; } }
    const one = ALL.map((_, b) => C.reduce((x, r) => x + r[b], 0) + 0.3), sum = one.reduce((a, b) => a + b, 0);
    // costs in hundredths: -log of the share, few counts leaning on how common the move is anyway
    return C.map(r => { const n = r.reduce((a, b) => a + b, 0); return r.map((x, b) => Math.round(-100 * Math.log((x + 8 * one[b] / sum) / (n + 8)))); });
  }
  /**
   * Algs known by heart, each written in one way: [[moves, cost], ...] -> what write() looks them up in, by the turns they make on the places of the cube.
   * (Two turns of opposite sides are one thing in either order.)
   */
  const facing = (a, b) => (a + 3) % 6 === b, ordered = (l) => { const o = l.slice(); for (let i = 0; i + 1 < o.length; i++) if (facing(o[i][0], o[i + 1][0]) && o[i][0] > o[i + 1][0]) { const x = o[i]; o[i] = o[i + 1]; o[i + 1] = x; i++; } return o; };
  function phrases(algs) {
    const root = {};
    for (const [text, cost] of algs) {
      const toks = tokens(text); if (toks.length < 4 || !toks.every(known)) continue; const l = ordered(turns(toks)); let at = root;
      for (const [f, q] of l) at = at[f * 4 + q] = at[f * 4 + q] || {};
      if (!at.alg || cost < at.alg.cost) at.alg = { toks, cost, n: l.length };
    }
    return root;
  }
  /** the model with the algs of data/film-algs.txt: a line each, what it costs and its moves */
  const learn = (model, text) => { model.known = phrases(text.split('\n').filter(Boolean).map(l => [l.slice(l.indexOf(' ') + 1), Number.parseInt(l, 10)])); return model; };
  const AGAIN = 300;      // the same side once more: written solutions have no such turns, so they say nothing of them
  /**
   * list: [side, quarters] in the order they were turned; at: when (ms), if known; hold: how the cube is held at first (null: any), a list of costs for the 24;
   * by: the first turn an alg known by heart may begin with; seen(i, h): cost of holding the cube like h at turn i, from the pictures. -> { toks, from: the number of the first turn of each (null for a turn of the cube), hold }
   */
  function write(list, { model, hold = null, seen = () => 0, at = null, together = 90, known: algs = model.known || null, by = 0 }) {
    // (how the cube is held at each turn of an alg)
    const holding = (toks, h, i) => { let c = 0; for (const t of toks) { for (const _ of parse(t).turns) c += 100 * seen(i++, h); h = after(h, t); } return c; };
    const sides = algs && ordered(list), PLACE = algs && HOLDS.map((H) => { const o = []; H.forEach((c, k) => { o[c] = k; }); return o; });
    const n = list.length, idx = new Map(ALL.map((t, i) => [t, i])), S = 24 * (NO + 1), best = Array.from({ length: n + 1 }, () => new Map());
    const put = (i, h, last, cost, back) => { const k = h * 100 + last, w = best[i].get(k); if (!w || cost < w.cost) best[i].set(k, { cost, back, h, last }); };
    for (let h = 0; h < 24; h++) if (hold === null || (Array.isArray(hold) ? hold[h] < Infinity : h === hold)) put(0, h, NO, Array.isArray(hold) ? hold[h] : 0, null);
    const SPINS = ALL.filter(t => /^[xyz]/.test(t));
    for (let i = 0; i < n; i++) {
      const here = [...best[i].values()].sort((a, b) => a.cost - b.cost).slice(0, 120), pre = [];
      for (const w of here) { pre.push([w, null, w.h, w.last, w.cost]); if (w.last === NO || !/^[xyz]/.test(ALL[w.last])) for (const t of SPINS) pre.push([w, t, after(w.h, t), idx.get(t), w.cost + model[w.last][idx.get(t)]]); }
      // (a slice is two turns at once)
      const pair = i + 1 < n && (!at || at[i + 1] - at[i] <= together);
      for (const [w, rot, h, last, cost] of pre) {
        if (algs && i >= by) { let t = algs, j = i; while (t && j <= n) { if (t.alg) { const a = t.alg, first = a.toks[0], b = idx.get(a.toks[a.toks.length - 1]); put(j, a.toks.reduce(after, h), b, cost + a.cost + holding(a.toks, h, i), { w, rot, all: a.toks, i }); } if (j === n) break; const [c, q] = sides[j++]; t = t[PLACE[h][c] * 4 + q]; } }
        const say = 100 * seen(i, h), again = i && list[i - 1][0] === list[i][0] && !rot, add = (t, k) => { const b = idx.get(t); put(i + k, after(h, t), b, cost + (again && ALL[last][0] === t[0] ? AGAIN : model[last][b]) + say, { w, rot, t, i }); };
        for (const t of single[h][list[i][0]][list[i][1] - 1]) add(t, 1);
        if (pair) for (const t of double[h].get(`${list[i].join('')},${list[i + 1].join('')}`) || []) add(t, 2);
      }
    }
    let w = [...best[n].values()].sort((a, b) => a.cost - b.cost)[0]; if (!w) return { toks: [], from: [], hold: 0, cost: Infinity };
    const end = w.cost;
    const toks = [], from = []; while (w.back) { if (w.back.all) { let k = w.back.i; const l = w.back.all.map((t) => { const p = parse(t).turns.length, f = p ? k : null; k += p; return f; }); toks.unshift(...w.back.all); from.unshift(...l); } else { toks.unshift(w.back.t); from.unshift(w.back.i); } if (w.back.rot) { toks.unshift(w.back.rot); from.unshift(null); } w = w.back.w; }
    return { toks, from, hold: w.h, cost: end };
  }
  /** the turns of the cube that bring it from hold 0 to this one */
  const rotation = h => ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim())).find(r => r.split(' ').filter(Boolean).reduce(after, 0) === h);
  return { HOLDS, rotation, tokens, known, after, turns, fit, phrases, learn, write };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmWrite };
