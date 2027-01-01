'use strict';
/**
 * Every solve of a film, read without its scramble: from what the net says about each picture (sticker colors, faces in
 * view, turning, orientation) to the cube before the first turn, the turns with their times, and how the cube was held.
 * The search itself is a WebAssembly program; the caller runs it (hooks.search), so this file has no dependencies and
 * runs in a worker and in node.
 *
 * Readings: { t: Float64Array(n) ms, present: Float32Array(n*6), st: Float32Array(n*6*9*7), turn: Float32Array(n),
 *             ori: Float32Array(n*9), thumb: Float32Array(n*24*24) }, sorted by time, at any density.
 */
const FilmRead = (() => {
  const FACES = 'URFDLB', MOVES = [...FACES].flatMap(f => [f, f + '2', f + "'"]);
  const WIDTH = { t: 1, present: 6, st: 378, turn: 1, ori: 9, thumb: 576 }, KEYS = Object.keys(WIDTH);
  // the four ways a side can be turned in the picture
  const ROT = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 3, 0, 7, 4, 1, 8, 5, 2], [8, 7, 6, 5, 4, 3, 2, 1, 0], [2, 5, 8, 1, 4, 7, 0, 3, 6]];
  const TWIN = [3, 4, 2, 0, 1, 5];   // white read as yellow and red as orange are the usual mistakes in bad light
  const DEF = { tau: 100, floor: .02, garb: .5, mcost: 6, pres: .5, conf: .6, turn: .5, order: .97, half: 0, cal: null, fast: 0 };
  // the turns: a picture with a layer on its way still tells about the others, and in dim light nearly all pictures of a fast solve are such
  const TURNS = { conf: .5, turn: 1.1 };
  const DEG = 180 / Math.PI;

  // --- the cube: facelets U R F D L B, nine each, row by row from outside; built from the geometry
  const NORMAL = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
  const RIGHT = [[1, 0, 0], [0, 0, -1], [1, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  const DOWN = [[0, 0, 1], [0, -1, 0], [0, -1, 0], [0, 0, -1], [0, -1, 0], [0, -1, 0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const POS = [];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    POS.push([NORMAL[f].map((v, x) => v + (j - 1) * RIGHT[f][x] + (i - 1) * DOWN[f][x]), NORMAL[f]]);
  }
  const place = (c, n) => c.concat(n).map(v => v | 0).join();
  /** P[m][i]: where the sticker now at i was before turn m. */
  const P = (() => {
    const at = new Map(POS.map(([c, n], i) => [place(c, n), i])), all = [];
    for (let f = 0; f < 6; f++) {
      const axis = NORMAL[f], q = Uint8Array.from({ length: 54 }, (_, i) => i);
      const spin = v => { const c = cross(axis, v), d = dot(axis, v); return v.map((_, x) => axis[x] * d - c[x]); };   // clockwise quarter
      POS.forEach(([c, n], i) => { if (dot(c, axis) >= 1) q[at.get(place(spin(c), spin(n)))] = i; });
      all.push(q, q.map(x => q[x]), q.map(x => q[q[x]]));
    }
    return all;
  })();
  const SOLVED = Uint8Array.from({ length: 54 }, (_, i) => i / 9 | 0);
  const turned = (s, m) => { const p = P[m], r = new Uint8Array(54); for (let i = 0; i < 54; i++) r[i] = s[p[i]]; return r; };
  const inverse = m => m - m % 3 + 2 - m % 3;
  const words = mv => mv.map(m => MOVES[m]).join(' ');
  /** Edges and corners as facelets, clockwise from outside, first the sticker that counts for the twist. */
  const [EP, CP] = (() => {
    const by = new Map(), E = [], C = [];
    POS.forEach(([c], i) => { const k = c.join(); if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
    for (const v of by.values()) {
      if (v.length === 2) E.push(v);
      if (v.length === 3) { const n = v.map(i => POS[i][1]); C.push(dot(cross(n[0], n[1]), n[2]) < 0 ? v : [v[0], v[2], v[1]]); }
    }
    const front = l => {
      let k = l.findIndex(x => (x / 9 | 0) % 3 === 0);
      if (k < 0) k = l.findIndex(x => (x / 9 | 0) % 3 === 2);
      return l.slice(k).concat(l.slice(0, k));
    };
    return [E.map(front), C.map(front)];
  })();

  // --- readings
  /** First place in t[0..n) with a value >= v (or > v). */
  function lower(t, v, after = false) {
    let a = 0, b = t.length;
    while (a < b) { const m = (a + b) >> 1; if (after ? t[m] <= v : t[m] < v) a = m + 1; else b = m; }
    return a;
  }
  /** The pictures i..j-1, without copying. */
  function slice(o, i, j) { const r = {}; for (const k of KEYS) r[k] = o[k].subarray(i * WIDTH[k], j * WIDTH[k]); return r; }
  /** The pictures between two moments, both included. */
  function frames(o, a, b) { const i = lower(o.t, a); return slice(o, i, Math.max(i, lower(o.t, b, true))); }
  function join(list) {
    const r = {};
    for (const k of KEYS) {
      r[k] = new list[0][k].constructor(list.reduce((s, o) => s + o[k].length, 0)); let at = 0;
      for (const o of list) { r[k].set(o[k], at); at += o[k].length; }
    }
    return r;
  }
  /** Pictures in which an orientation was read. */
  function held(o) {
    return Uint8Array.from(o.t, (_, k) => {
      let s = 0; for (let i = 0; i < 9; i++) s += Math.abs(o.ori[k * 9 + i]);
      return Number.isFinite(o.turn[k]) && s > 0 ? 1 : 0;
    });
  }
  function median(v) { const s = Float64Array.from(v).sort(), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN; }
  function argmax(v, from = 0, n = v.length - from) { let b = 0; for (let i = 1; i < n; i++) if (v[from + i] > v[from + b]) b = i; return b; }

  /** Share of the stickers in view that have the color of their side's center; NaN with too few in view. */
  function solvedness(o, least = 9, seen = null) {
    const T = o.t.length, st = o.st, u = new Float64Array(T);
    for (let k = 0; k < T; k++) {
      let n = 0, ok = 0;
      for (let f = 0; f < 6; f++) {
        if (!(o.present[k * 6 + f] >= .5)) continue;
        for (let i = 0; i < 9; i++) {
          const at = k * 378 + f * 63 + i * 7;
          if (i === 4 || !(st[at + 6] <= .5)) continue;
          const c = argmax(st, at, 6); n++; ok += c === f ? 1 : c === TWIN[f] ? .9 : 0;
        }
      }
      u[k] = n >= least ? ok / n : NaN; if (seen) seen[k] = n;
    }
    return u;
  }

  /** How often each color is read as which, from the pictures in which the cube is solved: cal[read*6 + true]. */
  function colors(o, u) {
    const C = new Float64Array(36).fill(.5), T = o.t.length, st = o.st, good = new Uint8Array(T);
    for (let i = 0; i < 6; i++) { C[i * 7] += 30; C[TWIN[i] * 6 + i] += 3; }
    for (let k = 0; k < T; k++) good[k] = u[k] >= .88 ? 1 : 0;
    for (let k = 0; k < T; k++) {
      if (!good[k]) continue;
      let near = 0; for (let j = Math.max(0, k - 2); j <= Math.min(T - 1, k + 2); j++) near += good[j];
      if (near < 4) continue;
      const w = Math.min(1, (k ? o.t[k] - o.t[k - 1] : 60) / 100);
      for (let f = 0; f < 6; f++) {
        if (!(o.present[k * 6 + f] >= .8)) continue;
        for (let i = 0; i < 9; i++) {
          const at = k * 378 + f * 63 + i * 7;
          if (i === 4 || !(st[at + 6] <= .5)) continue;
          const seen = Math.max(1 - st[at + 6], 1e-6);
          for (let c = 0; c < 6; c++) C[c * 6 + f] += w * st[at + c] / seen;
        }
      }
    }
    for (let f = 0; f < 6; f++) { let s = 0; for (let c = 0; c < 6; c++) s += C[c * 6 + f]; for (let c = 0; c < 6; c++) C[c * 6 + f] /= s; }
    return C;
  }

  /** When the cube is solved for good after not having been. */
  const SOON = 6000, ALG = 1500;
  function ends(o, few = 6, many = 9) {
    const t = o.t, seen = new Uint8Array(t.length), u = solvedness(o, few, seen), r = []; let since = -1, before = -1e9, good = 0;
    for (let k = 0; k < t.length; k++) {
      if (Number.isNaN(u[k])) continue;
      if (u[k] < .88) { if (u[k] < .8) { before = t[k]; since = -1; } continue; }
      if (since < 0) { since = k; good = 0; }
      if (seen[k] >= many) good++;
      // solved for a moment with two sides in view, or for longer with only one
      // (or for as long as the film goes on: many stop it at once)
      const at = t[since], long = t[k] - at, last = t[t.length - 1] - t[k] < 100;
      if (!(((long >= 350 && good >= 2) || long >= 900 || (last && good >= 2)) && at - before < 1500 && at !== r[r.length - 1])) continue;
      let n = 0, open = 0;
      for (let j = lower(t, at - 3000, true); t[j] < at - 100; j++) if (!Number.isNaN(u[j])) { n++; if (u[j] < .88) open++; }
      // (single sides look solved all through the last layer)
      if (!(n > 5 && open / n > .55)) continue;
      const was = r[r.length - 1]; if (was === undefined || at - was > SOON) { r.push(at); continue; }
      // solved again soon after: the first time it was only nearly solved, if calm pictures of two sides said so and it was turned on at once
      let sum = 0, calm = 0, on = 0, off = 0, more = 0, j = lower(t, was); for (; t[j] < at && !(u[j] < .8); j++) if (seen[j] >= 2 * many - 2 && o.turn[j] < .3) { calm++; sum += u[j]; }
      for (; t[j] < at; j++) if (u[j] < .8) { on = on || t[j]; off = t[j]; more++; }
      // (however solved it looked: whoever turns it on at once, for longer than a few turns are played and taken back, had an alg to go; nobody scrambles and solves it in that time)
      const alg = off - on >= ALG;
      // (few such pictures, or not so clear: then all that show enough of it are told against those from now on)
      const mean = (a, b) => { let n = 0, m = 0; for (let j = lower(t, a); j < t.length && t[j] < b && !(u[j] < .8); j++) if (seen[j] >= many) { n++; m += u[j]; } return n ? m / n : 0; }, then = mean(was, at);
      if (((calm > 1 && (sum / calm < .95 || sum / calm > .98) ? sum / calm < .95 : then < .97 && mean(at, t[k] + 1) > then + .025) || alg) && more >= 5 && on - was < 1500) r[r.length - 1] = at;
    }
    return r;
  }

  /**
   * What each picture says about each side: { T, w [T,6] weight, g [T,6] log-likelihood of a misreading,
   * rp [T,6,4] of each rotation, L [T,6,9,6] of each color }.
   */
  // White centers carry the maker's logo and are taken for another color: how often a side read as each color, with no white one beside it, is the white one.
  const LOGO = [0, .1, .1, .1, .1, .1], NONE = -1e9;
  /** The same for one film, from cubes that are known: list of [readings, cube]. */
  function logos(list, p) {
    const n = new Float64Array(6).fill(9), white = new Float64Array(6).fill(1);
    for (const [o, z] of list) {
      const e = emission(o, p); for (let k = 0; k < e.T; k++) {
        if (e.w[k * 6] > 0) continue;
        for (let f = 1; f < 6; f++) {
          if (!(e.w[k * 6 + f] > 0)) continue; const at = k * 324 + f * 54, fit = (g) => { let b = -1e9; for (const rot of ROT) { let x = 0; for (let i = 0; i < 9; i++) if (i !== 4) x += e.L[at + i * 6 + z[g * 9 + rot[i]]]; b = Math.max(b, x); } return b; }, own = fit(f), other = fit(0);
          if (Math.abs(own - other) > 5) { n[f]++; if (other > own) white[f]++; }
        }
      }
    }
    // (it comes in runs, one view long: where it happens at all, it is no surprise in any one picture)
    return Array.from(white, (v, f) => { const s = v / n[f]; return !f ? 0 : n[f] < 30 ? LOGO[f] : s > .04 ? Math.min(.9, Math.max(.4, s)) : s; });
  }
  function emission(o, p) {
    const T = o.t.length, { t, st, present, turn, thumb } = o, { floor, cal } = p;
    const w = new Float64Array(T * 6), g = new Float64Array(T * 6), rp = new Float64Array(T * 24), L = new Float64Array(T * 324), logo = new Float32Array(T * 6).fill(NONE), price = p.logo || LOGO;
    const dt = new Float64Array(T), motion = new Float64Array(T), q = new Float64Array(6), ok = new Uint8Array(6);
    for (let k = 1; k < T; k++) {
      dt[k] = t[k] - t[k - 1]; let s = 0;
      for (let i = k * 576, e = i + 576; i < e; i++) s += Math.abs(thumb[i] - thumb[i - 576]);
      motion[k] = s / 576 * (1000 / 30) / Math.max(dt[k], 1);
    }
    if (T) dt[0] = T > 1 ? median(dt.subarray(1)) : NaN;
    const keep = Math.log(1 - p.garb), wrong = Math.log(p.garb), sixth = Math.log(1 / 6), straight = Math.log(p.order), aside = Math.log((1 - p.order) / 3);
    for (let k = 0; k < T; k++) {
      const calm = motion[k] <= .02, usable = Number.isFinite(turn[k]) && !(turn[k] > p.turn && !calm); let sides = 0;
      for (let f = 0; f < 6; f++) {
        let n = 0, conf = 0;
        for (let i = 0; i < 9; i++) {
          const at = k * 378 + f * 63 + i * 7, to = k * 324 + f * 54 + i * 6, hid = st[at + 6];
          if (i === 4 || !(hid <= .5)) continue;
          const seen = Math.max(1 - hid, 1e-6); let s = 0, top = 0;
          for (let c = 0; c < 6; c++) s += st[at + c] / seen;
          s = Math.max(s, 1e-6) * seen;
          for (let c = 0; c < 6; c++) q[c] = st[at + c] / s;
          for (let d = 0; d < 6; d++) {
            let v = q[d];
            if (cal) { v = 0; for (let c = 0; c < 6; c++) v += q[c] * cal[c * 6 + d]; }   // P(read | true)
            v = floor + (1 - 6 * floor) * v; if (v > top) top = v;
            L[to + d] = Math.log(v);
          }
          n++; conf += top;
        }
        ok[f] = usable && n > 0 && present[k * 6 + f] >= p.pres && conf / n >= p.conf ? 1 : 0; sides += ok[f];
        g[k * 6 + f] = wrong + n * sixth;
      }
      let tau = p.tau;
      if (p.fast) {   // while the picture changes every picture says something new
        let near = 0; for (let j = -2; j <= 2; j++) near = Math.max(near, motion[((k + j) % T + T) % T]);
        tau += (p.fast - p.tau) * Math.min(1, Math.max(0, (near - .015) / .03));
      }
      // (no white side read: one of these may be it; then the way the others stand is told wrong too)
      let odd = 0; if (!ok[0]) for (let f = 1; f < 6; f++) if (ok[f]) odd = Math.max(odd, price[f]);
      for (let f = 0; f < 6; f++) {
        if (ok[f]) w[k * 6 + f] = Math.min(1, dt[k] / tau);
        const mine = odd && f ? price[f] : 0; if (mine && ok[f]) logo[k * 6 + f] = keep + Math.log(mine / 4);
        for (let r = 0; r < 4; r++) rp[k * 24 + f * 4 + r] = keep + Math.log(1 - mine) + (sides > 1 ? odd ? Math.log((1 - odd) * Math.exp(r ? aside : straight) + odd / 4) : r ? aside : straight : 0);
      }
    }
    return { T, w, g, rp, L, logo };
  }
  /** The evidence of the first T pictures. */
  const cutEmission = (e, T) => ({ T, w: e.w.subarray(0, T * 6), g: e.g.subarray(0, T * 6), rp: e.rp.subarray(0, T * 24), L: e.L.subarray(0, T * 324), logo: e.logo && e.logo.subarray(0, T * 6) });
  const logaddexp = (a, b) => a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b));

  /** How well each cube of `states` explains each picture: [T, states]. */
  function scoreStates(e, states) {
    const { T, w, g, rp, L, logo } = e, S = states.length, out = new Float32Array(T * S);
    for (let k = 0; k < T; k++) for (let f = 0; f < 6; f++) {
      const wt = w[k * 6 + f]; if (!(wt > 0)) continue;
      const at = k * 324 + f * 54;
      for (let s = 0; s < S; s++) {
        const c = states[s]; let best = -1e9;
        for (let r = 0; r < 4; r++) {
          const rot = ROT[r]; let x = rp[k * 24 + f * 4 + r];
          for (let i = 0; i < 9; i++) x += L[at + i * 6 + c[f * 9 + rot[i]]];
          if (x > best) best = x;
          if (!logo || logo[k * 6 + f] === NONE) continue;
          x = logo[k * 6 + f]; for (let i = 0; i < 9; i++) if (i !== 4) x += L[at + i * 6 + c[rot[i]]];
          if (x > best) best = x;
        }
        out[k * S + s] += wt * logaddexp(best, g[k * 6 + f]);
      }
    }
    return out;
  }
  /** What any coloring at all could reach, per picture. */
  function bestPossible(e) {
    const { T, w, g, rp, L } = e, out = new Float64Array(T);
    for (let k = 0; k < T; k++) for (let f = 0; f < 6; f++) {
      const wt = w[k * 6 + f]; if (!(wt > 0)) continue;
      let x = -Infinity;
      for (let r = 0; r < 4; r++) x = Math.max(x, rp[k * 24 + f * 4 + r]);
      for (let i = 0, at = k * 324 + f * 54; i < 9; i++, at += 6) x += L[at + argmax(L, at, 6)];
      out[k] += wt * logaddexp(x, g[k * 6 + f]);
    }
    return out;
  }
  const sum = v => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i]; return s; };

  // --- the cube before the first turn, from the pictures of the inspection
  /** Evidence per facelet and color, summed over the pictures: { A [54,6], n [6] }. */
  function collect(e) {
    const A = new Float64Array(324), n = new Float64Array(6);
    for (let k = 0; k < e.T; k++) for (let f = 0; f < 6; f++) {
      const wt = e.w[k * 6 + f]; if (!(wt > 0)) continue;
      n[f] += wt;
      for (let i = 0, a = f * 54, b = k * 324 + a; i < 54; i++) A[a + i] += wt * e.L[b + i];
    }
    return { A, n };
  }
  /** The color with the most evidence for each facelet; the centers are known. */
  function likeliest(A) { return Uint8Array.from({ length: 54 }, (_, i) => i % 9 === 4 ? i / 9 | 0 : argmax(A, i * 6, 6)); }

  /** The k-th largest of v[0..n) (k from 0); reorders v. */
  function select(v, n, k) {
    let a = 0, b = n - 1;
    while (a < b) {
      const x = v[(a + b) >> 1]; let i = a, j = b;
      while (i <= j) {
        while (v[i] > x) i++;
        while (v[j] < x) j--;
        if (i <= j) { const y = v[i]; v[i++] = v[j]; v[j--] = y; }
      }
      if (k <= j) b = j; else if (k >= i) a = i; else break;
    }
    return v[k];
  }
  /** The best placements of all edges or all corners: a beam over the places, the clearest first. */
  function placements(A, pieces, k, beam) {
    const n = pieces.length, m = pieces[0].length, W = n * m, S = new Float64Array(n * W), lead = [];
    for (let a = 0; a < n; a++) {
      let x = -Infinity, y = -Infinity;
      for (let b = 0; b < n; b++) for (let t = 0; t < m; t++) {
        let s = 0; for (let i = 0; i < m; i++) s += A[pieces[a][(i + t) % m] * 6 + (pieces[b][i] / 9 | 0)];
        S[a * W + b * m + t] = s; if (s > x) { y = x; x = s; } else if (s > y) y = s;
      }
      lead.push(x - y);
    }
    const order = lead.map((_, a) => a).sort((a, b) => lead[b] - lead[a]);
    const q = new Float64Array(beam * W), from = new Int32Array(beam * W), scratch = new Float64Array(beam * W);
    let N = 1, sc = new Float64Array(1), mask = new Int32Array(1), ori = new Uint8Array(1), at = new Uint8Array(n);
    for (const a of order) {
      let c = 0;
      for (let s = 0; s < N; s++) for (let b = 0; b < n; b++) {
        if (mask[s] >> b & 1) continue;
        for (let x = b * m; x < b * m + m; x++) { q[c] = sc[s] + S[a * W + x]; from[c++] = s * W + x; }
      }
      // (only the set matters here; the order comes at the end)
      let M = c;
      if (c > beam) {
        scratch.set(q.subarray(0, c)); const cut = select(scratch, c, beam - 1); let above = 0;
        for (let i = 0; i < c; i++) if (q[i] > cut) above++;
        let ties = beam - above; M = 0;
        for (let i = 0; i < c; i++) if (q[i] > cut || (q[i] === cut && ties-- > 0)) { q[M] = q[i]; from[M++] = from[i]; }
      }
      const sc2 = q.slice(0, M), mask2 = new Int32Array(M), ori2 = new Uint8Array(M), at2 = new Uint8Array(M * n);
      for (let i = 0; i < M; i++) {
        const x = from[i] % W, s = (from[i] - x) / W;
        mask2[i] = mask[s] | 1 << (x / m | 0); ori2[i] = (ori[s] + x) % m;
        for (let y = 0; y < n; y++) at2[i * n + y] = at[s * n + y];
        at2[i * n + a] = x;
      }
      N = M; sc = sc2; mask = mask2; ori = ori2; at = at2;
    }
    const idx = []; for (let i = 0; i < N; i++) if (ori[i] === 0) idx.push(i);
    idx.sort((a, b) => sc[b] - sc[a]); if (idx.length > k) idx.length = k;
    return idx.map(i => {
      const x = at.subarray(i * n, i * n + n); let par = 0;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if ((x[a] / m | 0) > (x[b] / m | 0)) par ^= 1;
      return { score: sc[i], at: x, par };
    });
  }
  /** The likeliest whole cubes, best first; what was never in view is filled in by what can be on a cube. -> { Z: [Uint8Array(54)], z0: Float64Array } */
  function cubes(A, k = 3000, beam = 20000) {
    const cs = placements(A, CP, 2000, beam), es = placements(A, EP, 4000, beam); let base = 0, out = [];
    for (let f = 0; f < 6; f++) base += A[(9 * f + 4) * 6 + f];
    for (let par = 0; par < 2; par++) {   // edges and corners have the same parity
      const c = cs.filter(x => x.par === par), e = es.filter(x => x.par === par); if (!c.length || !e.length) continue;
      // the best sums of two sorted lists, from a heap
      const heap = [], seen = new Set();
      const add = (i, j) => {
        if (i >= c.length || j >= e.length || seen.has(i * 65536 + j)) return;
        seen.add(i * 65536 + j); const x = [c[i].score + e[j].score, i, j]; let y = heap.push(x) - 1;
        while (y) { const up = (y - 1) >> 1; if (heap[up][0] >= x[0]) break; heap[y] = heap[up]; y = up; }
        heap[y] = x;
      };
      const pop = () => {
        const top = heap[0], x = heap.pop(), n = heap.length; if (!n) return top;
        let y = 0;
        for (;;) { let z = 2 * y + 1; if (z >= n) break; if (z + 1 < n && heap[z + 1][0] > heap[z][0]) z++; if (heap[z][0] <= x[0]) break; heap[y] = heap[z]; y = z; }
        heap[y] = x; return top;
      };
      add(0, 0);
      for (let n = 0; heap.length && n < k; n++) { const [v, i, j] = pop(); out.push([v, c[i].at, e[j].at]); add(i + 1, j); add(i, j + 1); }
    }
    out.sort((a, b) => b[0] - a[0]); if (out.length > k) out.length = k;
    const Z = out.map(([, c, e]) => {
      const z = new Uint8Array(54); for (let f = 0; f < 6; f++) z[9 * f + 4] = f;
      for (const [G, x] of [[CP, c], [EP, e]]) {
        const m = G[0].length;
        for (let a = 0; a < G.length; a++) { const t = x[a] % m, b = (x[a] - t) / m; for (let q = 0; q < m; q++) z[G[a][(q + t) % m]] = G[b][q] / 9 | 0; }
      }
      return z;
    });
    return { Z, z0: Float64Array.from(out, x => x[0] + base) };
  }

  /** What the known stickers (6: not known) say about the others: each piece is on the cube once. -> { s, fine } */
  function deduce(known) {
    const s = Uint8Array.from(known);
    for (;;) {
      let change = false;
      for (const G of [EP, CP]) {
        const n = G[0].length, all = G.map((_, i) => i);
        const opt = G.map(p => {
          const l = [];
          for (let b = 0; b < G.length; b++) for (let t = 0; t < n; t++) {
            let ok = true; for (let i = 0; i < n && ok; i++) { const c = s[p[(i + t) % n]]; ok = c === 6 || c === (G[b][i] / 9 | 0); }
            if (ok) l.push([b, t]);
          }
          return l;
        });
        for (let again = 0; again < 3; again++) {
          for (const a of all) {
            if (!opt[a].length) continue;
            const b0 = opt[a][0][0]; if (opt[a].some(x => x[0] !== b0)) continue;
            for (const c of all) if (c !== a) opt[c] = opt[c].filter(x => x[0] !== b0);
          }
          for (const b of all) {
            const w = all.filter(a => opt[a].some(x => x[0] === b));
            if (w.length === 1) opt[w[0]] = opt[w[0]].filter(x => x[0] === b);
          }
        }
        if (opt.some(l => !l.length)) return { s, fine: false };
        for (const a of all) for (let q = 0; q < n; q++) {
          const c = new Set(opt[a].map(([b, t]) => G[b][(q - t + n) % n] / 9 | 0));
          if (c.size === 1 && s[G[a][q]] === 6) { s[G[a][q]] = [...c][0]; change = true; }
        }
      }
      if (!change) return { s, fine: true };
    }
  }

  /** The cube of the inspection: the last stretch in which one cube fits all pictures. -> { fit, from, to } or null */
  function still(o, u, E, prev, p) {
    let best = null; const first = Math.max(E - 17000, prev);
    for (let i = 0; first + i * 500 < E - 3500; i++) {
      const a = first + i * 500, x = lower(o.t, a), y = lower(o.t, a + 2500, true), n = y - x;
      if (n < 15) continue;
      let read = 0, done = 0; for (let k = x; k < y; k++) if (!Number.isNaN(u[k])) { read++; if (u[k] >= .88) done++; }
      if (read && done / read > .3) continue;      // the solved cube before it is scrambled
      const e = emission(slice(o, x, y), p); let used = 0;
      for (let k = 0; k < n; k++) for (let f = 0; f < 6; f++) if (e.w[k * 6 + f] > 0) { used++; break; }
      if (used / n < .5) continue;
      const fit = (sum(scoreStates(e, [likeliest(collect(e).A)])) - sum(bestPossible(e))) / n;   // 0: every picture agrees with one cube
      if (!best || fit > best.fit - .05) best = { fit: Math.max(fit, best ? best.fit : -9), from: a, to: a + 2500 };
    }
    return best;
  }
  /** The inspection before the end E: when the cube is still, and the evidence for its stickers. -> { a, c, A, n } or null */
  /**
   * Whether each picture shows the cube the evidence A is about: 1 yes, -1 no, 0 nothing to compare. A sticker A knows nothing about has no say:
   * a side that comes into view for the first time is no other cube.
   */
  function agrees(e, A) {
    const z = likeliest(A), known = new Uint8Array(54), say = new Int8Array(e.T);
    for (let i = 0; i < 54; i++) { let top = -Infinity, next = -Infinity; for (let c = 0; c < 6; c++) { const v = A[i * 6 + c]; if (v > top) { next = top; top = v; } else if (v > next) next = v; } known[i] = top - next > 2 ? 1 : 0; }
    for (let k = 0; k < e.T; k++) {
      let off = 0, w = 0, seen = 0;
      for (let f = 0; f < 6; f++) {
        const wt = e.w[k * 6 + f]; if (!(wt > 0)) continue; w = Math.max(w, wt);
        const at = k * 324 + f * 54, none = e.g[k * 6 + f]; let best = -1e9, most = -1e9, count = 0;
        for (let r = 0; r < 4; r++) {
          const rot = ROT[r]; let x = e.rp[k * 24 + f * 4 + r], y = x, n = 0;
          for (let i = 0; i < 9; i++) {
            const to = f * 9 + rot[i]; let m = -Infinity; for (let c = 0; c < 6; c++) m = Math.max(m, e.L[at + i * 6 + c]);
            y += m; if (known[to] && i !== 4) { x += e.L[at + i * 6 + z[to]]; n++; } else x += m;
          }
          if (x > best) { best = x; count = n; } most = Math.max(most, y);
          if (!e.logo || e.logo[k * 6 + f] === NONE) continue;
          x = e.logo[k * 6 + f]; n = 0; for (let i = 0; i < 9; i++) if (i !== 4) { const to = rot[i]; if (known[to]) { x += e.L[at + i * 6 + z[to]]; n++; } else { let m = -Infinity; for (let c = 0; c < 6; c++) m = Math.max(m, e.L[at + i * 6 + c]); x += m; } }
          if (x > best) { best = x; count = n; }
        }
        seen += count; off += wt * (logaddexp(best, none) - logaddexp(most, none));
      }
      say[k] = seen < 3 ? 0 : off > -4 * w ? 1 : -1;
    }
    return say;
  }
  // (the turning has begun once the pictures disagree for this long, taken together: later ones, half behind the fingers, may agree again by chance)
  const LOST = 1000;
  function inspection(o, u, E, prev, p, least = prev) {
    const b = still(o, u, E, least, p); if (!b) return null;
    let { from, to } = b, { A, n } = collect(emission(frames(o, from, to), p)), a = 0, c = 0;
    // further pictures of the same cube, before and after: where they begin to disagree the turning begins
    for (let again = 0; again < 3; again++) {
      const near = frames(o, Math.max(from - 9000, prev), E), t = near.t, T = t.length, e = emission(near, p);
      const say = agrees(e, A), lost = LOST * (T - 1) / (t[T - 1] - t[0]);
      const mid = Math.min(T - 1, lower(t, from + 1200)); let run = 0, most = -Infinity;
      for (let k = mid; k < T && most - run < lost; k++) if ((run += say[k]) > most) { most = run; c = k; }
      run = 0; most = -Infinity;
      for (let k = mid; k >= 0; k--) if ((run += say[k]) > most) { most = run; a = k; }
      ({ A, n } = collect(emission(slice(near, a, c + 1), p)));
      a = t[a]; c = t[c]; from = Math.max(a, c - 4000);
    }
    return { a, c, A, n, fit: b.fit };
  }

  // the eight stickers of each side's cross: its own four and their neighbors
  const CROSS = [0, 1, 2, 3, 4, 5].map(f => [].concat(...EP.filter(e => e.some(i => (i / 9 | 0) === f))));
  const STILL = -1.6;      // how far the pictures of a cube that stands still may be from agreeing on it, each
  const BLURRED = -3;
  const PAUSED = 12000;    // how long before a pause in the first turns the inspection may have ended
  // and those of each block of 2x2x2 and 1x2x3: the pieces of a corner, or of two corners side by side, with every edge beside them that lies on a side they share
  const sidesOf = c => c.map(i => i / 9 | 0), BLOCKS = (() => {
    const on = (e, f) => sidesOf(e).every(x => f.includes(x)), r = CP.map(c => [c, ...EP.filter(e => on(e, sidesOf(c)))]);
    for (const a of CP) for (const b of CP) { const both = sidesOf(a).filter(x => sidesOf(b).includes(x)); if (a[0] < b[0] && both.length === 2) for (const f of both) r.push([a, b, ...EP.filter(e => sidesOf(e).includes(f) && (on(e, sidesOf(a)) || on(e, sidesOf(b))))]); }
    return r.map(l => [].concat(...l));
  })();
  // (A: what was seen of the cube, if it is only guessed from that: pieces nobody saw come out solved, so a block counts only when all but three of its stickers were seen)
  const crossed = (z, A = null) => { const home = c => c.every(i => z[i] === (i / 9 | 0)), seen = i => A[i * 6 + z[i]] - Math.max(...[0, 1, 2, 3, 4, 5].map(c => (c === z[i] ? -Infinity : A[i * 6 + c]))) > 2; return CROSS.some(home) || BLOCKS.some(c => home(c) && (!A || c.filter(seen).length >= c.length - 3)); };
  /**
   * Where the reading of a solve begins. Usually the inspection. A cube with a cross or a block done is a pause in the middle of the solve: then the longest earlier moment without one,
   * or the first moment the cube is in view (the film may begin with the first turn). past: only what ends before it (what came after is known to be no beginning). -> { a, c, A, n, open: the cube was hardly seen before the turns } or null
   */
  function beginning(o, u, E, prev, p, past = null) {
    const T = o.t.length; let from = 0; if (prev > 0) { from = lower(o.t, prev); while (from < T && !(u[from] < .8)) from++; }
    const least = from < T ? o.t[from] : E, b = past === null ? inspection(o, u, E, prev, p) : null, good = x => x && x.fit > STILL && !crossed(cubes(x.A, 1, 2000).Z[0], x.A), unseen = x => x.n.reduce((k, v) => k + (v < 5), 0);
    if (good(b)) {
      // (the first fast turns show so little that nothing in them disagrees: the cube just before them, seen from more sides, is the one)
      const x = unseen(b) > 1 && b.a - 2500 > least ? inspection(o, u, b.a + 3500, Math.max(prev, b.a - 13500), p, Math.max(least, b.a - 13500)) : null;
      if (x && x.a < b.a && b.a - x.c < 2000 && unseen(x) < unseen(b) && good(x)) return x;
      // (a pause in the first turns, seen from few sides: the cube stood longer before it, and is seen more clearly there)
      for (let to = b.a; unseen(b) > 1 && to - 2500 > least && b.a - to < PAUSED;) {
        const y = inspection(o, u, to + 3500, Math.max(prev, to - 13500), p, Math.max(least, to - 13500)); if (!y) break;
        if (y.c <= b.a && y.fit > b.fit && y.c - y.a > 1.3 * (b.c - b.a) && unseen(y) <= unseen(b) && good(y)) return y;
        to = Math.min(to - 1000, y.a);
      }
      return b;
    }
    let limit = past !== null ? past : b ? b.a : E, best = null, faint = null;
    while (limit - 2500 > least && limit > E - 180000) {
      const x = inspection(o, u, limit + 3500, Math.max(prev, limit - 13500), p, Math.max(least, limit - 13500)); if (!x) { limit -= 13500; continue; }
      const open = x.fit > BLURRED && !crossed(cubes(x.A, 1, 2000).Z[0], x.A); if (open && x.fit > STILL && (!best || x.c - x.a > best.c - best.a)) best = x;
      if (open && x.c - x.a >= 2500 && (!faint || x.c - x.a > faint.c - faint.a)) faint = x;
      limit = Math.min(limit - 1000, x.a);
    }
    if (best && best.c - best.a >= 3000) return best;
    // (seen less clearly than usual, but long enough: likelier than turns nobody saw begin)
    if (b && b.fit > BLURRED && b.c - b.a >= 2500 && !crossed(cubes(b.A, 1, 2000).Z[0], b.A)) return b;
    if (faint || past !== null) return faint;
    // from the first second the cube is in view, not further back than a slow solve takes
    let k = lower(o.t, Math.max(least, E - 90000)); const seen = i => { for (let f = 0; f < 6; f++) if (o.present[i * 6 + f] >= .5) return true; return false; };
    while (k < T && o.t[k] < E && !seen(k)) k++;
    if (!(o.t[k] < E - 1500)) return best;
    const { A, n } = collect(emission(frames(o, o.t[k], o.t[k] + 900), { ...p, ...TURNS })); return { a: o.t[k], c: o.t[k] + 150, A, n, open: true };
  }
  // most turns within a quarter of a second: more than anyone does means that something was joined by force
  const RUSH = 8, rush = (r, t) => { const at = r.best.map(([k]) => t[k]).filter(x => x !== undefined); const most = w => Math.max(0, ...at.map(x => at.filter(y => y >= x && y < x + w).length)); return Math.max(most(250), most(500) - 5); };      // (the fastest make 12 in half a second)
  /** Whether the pictures before the first turn show another cube than the one the turns begin with: then the turns before were missed, and the start made up. */
  function madeUp(r, e, t) {
    const A = new Float64Array(324); for (let i = 0; i < 54; i++) A[i * 6 + r.state[i]] = 10;
    const say = agrees(e, A), first = t[r.best[0][0]] - 30; let yes = 0, no = 0, from = first;
    for (let k = 0; k < e.T && t[k] < first; k++) if (say[k] > 0) yes++; else if (say[k] < 0) { if (!no++) from = t[k]; }
    return no >= 5 && no > 5.7 * yes && first - from >= 1000;      // (shorter: the first turn on its way, blurred)
  }
  /** The cubes the turns read back from the end would begin with, and what the pictures along them say about it; scored by the first pictures as all the others. */
  function behind(e, A, r) {
    const all = new Map(), add = (z) => { const k = z.join(''); if (!all.has(k)) { let s = 0; for (let i = 0; i < 54; i++) s += A[i * 6 + z[i]]; all.set(k, [s, z]); } };
    for (const b of r.backs) add(SOLVED.constructor.from(b.state)); for (const b of r.backs.slice(0, 2)) for (const z of retrace(e, A, b.path).Z.slice(0, 150)) add(z);
    const l = [...all.values()].sort((x, y) => y[0] - x[0]).slice(0, 400); return { Z: l.map(x => x[1]), z0: l.map(x => x[0]) };
  }

  // --- the turns
  /** The input of the search. lm: { pc, hand } costs of turns after each other, named as seen from the hands. */
  // Pictures of the solved cube after the last one: the search has to find the turn that was missing when the timer was stopped.
  function thenSolved(o, e, p, n = 8) {
    const T = e.T, last = o.t[T - 1], keep = Math.log(1 - p.garb), t = new Float64Array(T + n); t.set(o.t); for (let k = 0; k < n; k++) t[T + k] = last + 33 * (k + 1);
    const more = (l, w, v) => { const r = new Float64Array((T + n) * w); r.set(l); for (let k = T * w; k < r.length; k++) r[k] = v(k - T * w); return r; }, true_ = Math.log(1 - 5 * p.floor), other = Math.log(p.floor);
    return [{ ...o, t }, { T: T + n, w: more(e.w, 6, () => 1), g: more(e.g, 6, () => Math.log(p.garb) + 8 * Math.log(1 / 6)), rp: more(e.rp, 24, i => keep + (i % 4 ? Math.log((1 - p.order) / 3) : Math.log(p.order))), logo: Float32Array.from({ length: (T + n) * 6 }, (_, i) => (i < T * 6 && e.logo ? e.logo[i] : NONE)), L: more(e.L, 324, i => (i % 54 / 6 | 0) === 4 ? 0 : (i % 324 / 54 | 0) === i % 6 ? true_ : other) }];
  }

  function searchInput(o, e, Z, z0, p, back = 1, lm = null) {
    const T = e.T, mc = new Float32Array(T * 18), B = new Float32Array(T * 360);
    for (let i = 0; i < mc.length; i++) mc[i] = p.mcost + (i % 3 === 1 ? p.half : 0);
    for (let k = 0; k < T; k++) for (let f = 0; f < 6; f++) {
      const to = (k * 6 + f) * 60, at = k * 6 + f; B[to] = e.w[at]; B[to + 1] = e.g[at];
      for (let r = 0; r < 4; r++) B[to + 2 + r] = e.rp[at * 4 + r];
      B.set(e.L.subarray(at * 54, at * 54 + 54), to + 6);
    }
    const parts = [Int32Array.of(T, lm ? 1 : 0, back, Z.length), ...P, ...Z, Float32Array.from(z0), SOLVED, Float32Array.from(o.t), mc,
      lm ? lm.hand : Uint8Array.from({ length: T * 18 }, (_, i) => i % 18), lm ? lm.pc : new Float32Array(19 * 19 * 18), B, ...(e.logo ? [e.logo.slice()] : [])];
    const all = new Uint8Array(parts.reduce((s, x) => s + x.byteLength, 0)); let at = 0;
    for (const x of parts) { all.set(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), at); at += x.byteLength; }
    return all;
  }
  // what follows the input and output files on the search's command line: beam, delta, and for whole last layers the file of algs and their costs
  const ARGS = { open: ['8000', '60'], reveal: ['6000', '40'], quick: ['3000', '60', '/algs.bin', '2', '8', '10', '6'], solve: ['8000', '60', '/algs.bin', '2', '8', '10', '6'], habits: ['12000', '70', '/algs.bin', '2', '8', '10', '6'],
    last: ['32000', '22', '/algs.bin', '2', '8', '10', '6'],      // (many cubes at once, but only while they are close: where the turning is hidden for a moment)
    end: ['8000', '60', '/algs.bin', '2', '8', '10', '6', '50', '1'] };      // (end: from the solved cube backwards, its last algs as pieces)

  /**
   * The stickers never in view before the start: the first turns with these left open; what they bring into view goes
   * back to its place. -> the evidence with it.
   */
  async function reveal(q, e, A, p, search, say = () => {}) {
    const t = q.t, A0 = A; A = A.slice();
    for (const ms of [900, 1300, 1800, 2400, 3200]) {
      const s = likeliest(A);
      for (let i = 0; i < 54; i++) { if (i % 9 === 4) continue; const v = A.slice(i * 6, i * 6 + 6).sort(); if (!(v[5] - v[4] > 3)) s[i] = 6; }
      const d = deduce(s), open = d.s.reduce((x, c) => x + (c === 6), 0), known = d.fine ? d.s : s, { z0 } = cubes(A, 400);
      if (open === 0 || !(z0[1] - z0[0] >= -6)) break;
      const T = lower(t, t[0] + 150 + ms), r = await search(searchInput(slice(q, 0, T), cutEmission(e, T), [known], [0], p, 0), ARGS.reveal);
      say({ stage: 'open', open, turns: words(r.free.map(x => x[1])) });
      A = A0.slice(); let at = Uint8Array.from({ length: 54 }, (_, i) => i), i = 0;
      for (let k = 0; k < T; k++) {
        while (i < r.free.length && r.free[i][0] <= k) at = turned(at, r.free[i++][1]);
        if (t[k] > t[T - 1] - 150) break;
        for (let f = 0; f < 6; f++) {
          const w = e.w[k * 6 + f]; if (!(w > 0)) continue;
          let n = 0, good = 0;
          for (let j = 0; j < 9; j++) {
            const c = known[at[f * 9 + j]], y = k * 324 + f * 54 + j * 6;
            if (c === 6 || !(Math.min(...e.L.subarray(y, y + 6)) < 0)) continue;
            n++; if (argmax(e.L, y, 6) === c) good++;
          }
          if (n >= 2 && !(good / n > .7)) continue;
          for (let j = 0; j < 9; j++) for (let c = 0; c < 6; c++) A[at[f * 9 + j] * 6 + c] += w * e.L[k * 324 + f * 54 + j * 6 + c];
        }
      }
    }
    return A;
  }

  /**
   * The turns are read, but the cube they began from cannot be right, or they would end solved: every picture along them, brought back to the start, says once more what
   * that cube was. What stands against a clear majority of its side is left out: there the picture is misread, or the turns are wrong already. path: [[picture, turn]]. -> { Z, z0 }
   */
  function retrace(e, A0, path) {
    const last = path.length ? path[path.length - 1][0] : 0, from = []; let at = Uint8Array.from({ length: 54 }, (_, i) => i), i = 0, z = null, out = null;
    for (let k = 0; k <= last && k < e.T; k++) { while (i < path.length && path[i][0] <= k) at = turned(at, path[i++][1]); from.push(at); }
    for (let round = 0; round < 4; round++) {
      const A = A0.slice();
      for (let k = 0; k < from.length; k++) for (let f = 0; f < 6; f++) {
        const w = e.w[k * 6 + f]; if (!(w > 0)) continue;
        if (z) {
          let n = 0, good = 0;
          for (let j = 0; j < 9; j++) { const y = k * 324 + f * 54 + j * 6; if (!(Math.min(...e.L.subarray(y, y + 6)) < 0)) continue; n++; if (argmax(e.L, y, 6) === z[from[k][f * 9 + j]]) good++; }
          if (!(good / n > .6)) continue;
        }
        for (let j = 0; j < 9; j++) for (let c = 0; c < 6; c++) A[from[k][f * 9 + j] * 6 + c] += w * e.L[k * 324 + f * 54 + j * 6 + c];
      }
      out = cubes(A, 400); const same = z && out.Z[0].every((v, j) => v === z[j]); z = out.Z[0]; if (same) break;
    }
    return out;
  }

  /** Turns merged per face, the order of opposite faces fixed, nothing left where turns cancel. -> { turns, at } */
  function canon(mv, t = null) {
    let q = mv.map((m, i) => [m / 3 | 0, m % 3 + 1, t ? t[i] : 0]);
    for (;;) {
      const r = [];
      for (let i = 0; i < q.length;) {
        let j = i; while (j < q.length && q[j][0] % 3 === q[i][0] % 3) j++;
        for (const f of [q[i][0] % 3, q[i][0] % 3 + 3]) {
          let n = 0, last = -Infinity; for (let k = i; k < j; k++) if (q[k][0] === f) { n += q[k][1]; last = Math.max(last, q[k][2]); }
          if (n % 4) r.push([f, n % 4, last]);
        }
        i = j;
      }
      if (r.length === q.length) return { turns: r.map(([f, n]) => f * 3 + n - 1), at: r.map(x => x[2]) };
      q = r;
    }
  }
  /**
   * The same with what was really done: a side turned, seen standing, and turned again stays two turns (a second guess at the turn before an alg, a move taken back). Only two
   * quarters soon after each other are a half turn, and what stood for less than a moment was a blur. What cancels before the first turn is no turn. -> { turns, at, first }
   * (first: when the first quarter of a half turn was made and which way, where the cube stood for a moment before the second)
   */
  const HALF = 400, BLUR = 200, FLICK = 50;      // ms (FLICK: for a turn put in by slips() or astray())
  function made(mv, t, seen = []) {
    let q = mv.map((m, i) => [m / 3 | 0, m % 3 + 1, t[i], undefined, !!seen[i]]);
    for (;;) {
      const r = [];
      for (let i = 0; i < q.length;) {
        let j = i; while (j < q.length && q[j][0] % 3 === q[i][0] % 3) j++;
        const run = [];
        for (const f of [q[i][0] % 3, q[i][0] % 3 + 3]) {
          const l = [];
          for (const x of q.slice(i, j)) {
            if (x[0] !== f) continue; const p = l[l.length - 1], gap = p && x[2] - p[2];
            if (p && (!r.length || gap <= (p[1] === x[1] && x[1] !== 2 ? HALF : x[4] ? FLICK : BLUR))) { p[3] = p[1] === x[1] && x[1] !== 2 && gap >= BLUR ? [p[2], x[1]] : undefined; p[1] = (p[1] + x[1]) % 4; p[2] = x[2]; if (!p[1]) l.pop(); } else l.push(x.slice());
          }
          run.push(l);
        }
        // (two sides across from each other: their order is one of notation, unless the cube stood in between)
        const both = run.flat(); r.push(...(run.some(l => l.length > 1) || (both.length > 1 && both[0][2] - both[1][2] >= BLUR) ? both.sort((a, b) => a[2] - b[2]) : both)); i = j;
      }
      if (r.length === q.length) { const l = lasting(r); return { turns: l.map(([f, n]) => f * 3 + n - 1), at: l.map(x => x[2]), first: l.map(x => x[3]) }; }
      q = r;
    }
  }
  // Turns that take each other back as a whole are none before the first that lasts (the cube is looked at and tilted), nor later where they come faster than hands turn.
  const HANDS = 80;      // ms a turn
  function lasting(l) {
    const home = Uint8Array.from({ length: 54 }, (_, j) => j);
    for (let i = 0; i < l.length; i++) {
      let z = home, end = 0;
      for (let j = i; j < l.length; j++) { z = turned(z, l[j][0] * 3 + l[j][1] - 1); if (j > i && z.every((v, k) => v === k) && (!i || (j - i >= 3 && l[j][2] - l[i][2] < HANDS * (j - i)))) end = j + 1; }
      if (end) { l = [...l.slice(0, i), ...l.slice(end)]; i--; }
    }
    return l;
  }
  /** Turn by turn, or with the last layer as whole algs: what explains the pictures better goes into r.best. */
  function found(r) {
    if (r.best && !r.best.length) delete r.best;      // (solved from the first picture on: nothing to read)
    const a = r.algs || []; if (!a.length || (r.best && !(a[0].total > r.total))) return r;
    const whole = x => x.path.concat(x.tail.map(m => [-1, m])), list = x => x.map(y => y[1]), p = a[0].path;
    r.by = 'alg'; r.best = whole(a[0]); r.total = a[0].total; r.doubt = r.doubt || []; r.meet = p.length ? p[p.length - 1][0] : 0;
    delete r.alt; delete r.alt_total;
    const mine = words(canon(list(r.best)).turns), b = a.slice(1).find(x => words(canon(list(whole(x))).turns) !== mine);
    if (b) { r.alt = whole(b); r.alt_total = b.total; }
    r.state = Array.from(list(r.best).reduceRight((s, m) => turned(s, inverse(m)), SOLVED));
    return r;
  }
  /** The best times for known turns: X from scoreStates over the cubes after each turn. -> { total, at } (picture of each turn) */
  function forced(X, S, cost) {
    const T = X.length / S, bt = new Uint8Array(T * S), C = new Float64Array(S).fill(-1e18), at = new Int32Array(S - 1); C[0] = X[0];
    for (let k = 1; k < T; k++) for (let s = S - 1; s >= 0; s--) {
      const up = (s ? C[s - 1] : -1e18) - cost;
      if (up > C[s]) { bt[k * S + s] = 1; C[s] = up; }
      C[s] += X[k * S + s];
    }
    for (let k = T - 1, s = S - 1; k > 0; k--) if (bt[k * S + s]) at[--s] = k;
    return { total: C[S - 1], at };
  }
  /** The turns against all pictures once more, for their times. */
  function retime(r, e) {
    const mv = r.best.map(x => x[1]), states = [Uint8Array.from(r.state)]; for (const m of mv) states.push(turned(states[states.length - 1], m));
    const S = states.length, X = scoreStates(e, states), { at } = forced(X, S, 2); let got = 0;
    for (let k = 0, s = 0; k < e.T; k++) { while (s < at.length && at[s] <= k) s++; got += X[k * S + s]; }
    r.best = mv.map((m, i) => [at[i], m]); r.fit = [got, sum(bestPossible(e))];
    return r;
  }

  // Two sides across from each other make the same cube in either order: the pictures between the turns before and after tell which was first.
  function swapped(r, e) {
    for (let i = 0; i + 1 < r.best.length; i++) {
      const [a, b] = [r.best[i][1], r.best[i + 1][1]]; if ((a / 3 | 0) === (b / 3 | 0) || (a / 3 | 0) % 3 !== (b / 3 | 0) % 3) continue;
      let s = Uint8Array.from(r.state); for (const [, m] of r.best.slice(0, i)) s = turned(s, m);
      const from = i ? r.best[i - 1][0] : 0, to = i + 2 < r.best.length ? r.best[i + 2][0] : e.T, end = turned(turned(s, a), b); if (to - from < 3) continue;
      const X = scoreStates(part(e, from, to), [s, turned(s, a), end, turned(s, b)]), T = to - from, way = (j) => { const Y = new Float32Array(T * 3); for (let k = 0; k < T; k++) { Y[3 * k] = X[4 * k]; Y[3 * k + 1] = X[4 * k + j]; Y[3 * k + 2] = X[4 * k + 2]; } return forced(Y, 3, 0); };
      const now = way(1), other = way(3); if (other.total - now.total > SWAP) { r.best[i] = [from + other.at[0], b]; r.best[i + 1] = [from + other.at[1], a]; }
    }
  }
  const SWAP = 8, part = (e, a, z) => ({ ...e, T: z - a, w: e.w.subarray(a * 6, z * 6), g: e.g.subarray(a * 6, z * 6), rp: e.rp.subarray(a * 24, z * 24), L: e.L.subarray(a * 324, z * 324), ...(e.logo ? { logo: e.logo.subarray(a * 6, z * 6) } : {}) });
  /**
   * What the turns leave out, as they were found by how solves go: a turn made and taken back, or made in two goes. Every picture between two turns is held against the cube
   * as it should stand and as it would stand one turn further. Taken in where the pictures say so for a moment and by more than such turns cost in the search. Changes r.best
   */
  function slips(r, e, t, cost) {
    swapped(r, e);
    const cut = (a, z) => part(e, a, z);
    for (let round = 0; round < 8; round++) {
      const mv = r.best.map(x => x[1]), at = r.best.map(x => x[0]), n = mv.length, main = [Uint8Array.from(r.state)]; for (const m of mv) main.push(turned(main[main.length - 1], m));
      let top = null;
      for (let i = 1; i < n; i++) {
        const a = at[i - 1], b = at[i], z = i + 1 < n ? at[i + 1] : e.T; if (t[Math.min(z, t.length - 1)] - t[a] < BLUR) continue;
        const states = [main[i], main[i + 1]]; for (let m = 0; m < 18; m++) states.push(turned(main[i], m));
        const X = scoreStates(cut(a, z), states), N = states.length;
        for (let m = 0; m < 18; m++) {
          const same = (mv[i] / 3 | 0) === (m / 3 | 0) && mv[i] !== m, end = (same ? z : b) - a, need = same ? cost + 2 : 2 * cost + (m % 3 === 1 ? cost : 0); let run = 0, from = 0;
          for (let k = 0; k < end; k++) {
            if (run <= 0) { run = 0; from = k; } run += X[k * N + 2 + m] - X[k * N + (k + a >= b ? 1 : 0)];
            const on = same && k + a + 1 >= b; if (run - need > (top ? top.more : 0) && t[Math.min(k + a + 1, t.length - 1)] - t[from + a] >= BLUR) top = { more: run - need, i, m, from: from + a, to: k + a + 1, on };
          }
        }
      }
      if (!top) return r;
      const { i, m, from, to, on, more } = top, seen = !on || more >= AWAY ? [true] : [];      // (a turn taken back stood for BLUR; how one turn was split takes more)
      if (on) r.best.splice(i, 1, [from, m, ...seen], [to, m - m % 3 + (mv[i] % 3 - m % 3 + 4) % 4 - 1, ...seen]); else r.best.splice(i, 0, [from, m, ...seen], [to, inverse(m), ...seen]);
    }
    return r;
  }
  /**
   * What hands really did where the pictures speak against the way found: a wrong turn put right, a turn begun and taken back, two goes at a half turn. Around every two
   * turns all cubes at most two turns away are looked at, and the best way through them is taken if it explains the pictures by AWAY better, its own cubes stand for SHOWN
   * at least and it is more than a half turn with a pause in it. Changes r.best; a turn taken in this way has a third entry (for made())
   */
  const AWAY = 21, SHOWN = 130, HERE = Uint8Array.from({ length: 54 }, (_, j) => j), nets = new Map();
  // the cubes at most two turns from the way s, s a, s a b, as places to take their stickers from, and which turn leads where
  function net(a, b) {
    const name = a * 20 + b; if (nets.has(name)) return nets.get(name);
    const key = s => String.fromCharCode(...s), id = new Map(), all = [], add = (s) => { const q = key(s); if (!id.has(q)) { id.set(q, all.length); all.push(s); } return id.get(q); };
    const own = [add(HERE)]; for (const m of b < 0 ? [a] : [a, b]) own.push(add(turned(all[own[own.length - 1]], m)));
    for (let far = 0, i = 0; far < 2; far++) for (const n = all.length; i < n; i++) for (let m = 0; m < 18; m++) add(turned(all[i], m));
    const to = new Int16Array(all.length * 18).fill(-1); all.forEach((s, i) => { for (let m = 0; m < 18; m++) { const q = id.get(key(turned(s, m))); if (q !== undefined) to[i * 18 + m] = q; } });
    const x = { all, own, to }; nets.set(name, x); return x;
  }
  // -> { total, way: [[picture, turn, cube]] } from the first of the cubes to `end`
  function through(X, { all, to }, end, cost) {
    const n = all.length, T = X.length / n, back = []; let C = new Float64Array(n).fill(-1e18); C[0] = X[0];
    for (let k = 1; k < T; k++) {
      for (let two = 0; two < 2; two++) {
        const D = C.slice(), from = new Int32Array(n).fill(-1);
        for (let s = 0; s < n; s++) { const v = C[s] - cost; if (v < -1e17) continue; for (let m = 0; m < 18; m++) { const q = to[s * 18 + m]; if (q >= 0 && v > D[q]) { D[q] = v; from[q] = s * 18 + m; } } }
        C = D; back.push(from);
      }
      for (let s = 0; s < n; s++) C[s] += X[k * n + s];
    }
    const way = []; for (let z = back.length - 1, s = end; z >= 0; z--) if (back[z][s] >= 0) { const w = back[z][s]; way.push([1 + (z >> 1), w % 18, s]); s = w / 18 | 0; }
    return { total: C[end], way: way.reverse() };
  }
  const paused = l => l.reduce((r, m) => { if (m % 3 !== 1 && r[r.length - 1] === m) r[r.length - 1] = m - m % 3 + 1; else r.push(m); return r; }, []).join();
  function astray(r, e, t, cost) {
    const time = k => t[Math.min(k, t.length - 1)];
    let s = Uint8Array.from(r.state), i = 1; if (r.best.length < 3) return r; s = turned(s, r.best[0][1]); const most = bestPossible(e);
    while (i < r.best.length) {
      const l = r.best.slice(i, i + 2), from = r.best[i - 1][0], z = i + l.length < r.best.length ? r.best[i + l.length][0] : e.T, old = l.map(x => x[1]);
      if (z - from > 3 && time(z) - time(from) >= SHOWN) {
        const cut = part(e, from, z), own = [s]; for (const m of old) own.push(turned(own[own.length - 1], m));
        const now = forced(scoreStates(cut, own), own.length, cost).total; let room = -now; for (let k = from; k < z; k++) room += most[k];
        if (room < AWAY) { s = own[1]; i++; continue; }      // (no cube at all explains these pictures that much better)
        const g = net(old[0], old.length > 1 ? old[1] : -1), { total, way } = through(scoreStates(cut, g.all.map(p => Uint8Array.from(p, j => s[j]))), g, g.own[old.length], cost);
        if (total - now >= AWAY && paused(way.map(x => x[1])) !== paused(old)) {
          let shown = 0; way.forEach(([k, , q], j) => { if (!g.own.includes(q) && j + 1 < way.length) shown += time(from + way[j + 1][0]) - time(from + k); });
          if (shown >= SHOWN) r.best.splice(i, l.length, ...way.map(([k, m]) => [from + k, m, true]));
        }
      }
      s = turned(s, r.best[i][1]); i++;
    }
    return r;
  }

  // --- how the cube is held, from the net's orientation
  // the 24 turns of a whole cube, taking cube directions (white +y, red +x, green +z) to the hands' directions
  const HOLD = [];
  for (const pm of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (let sg = 0; sg < 8; sg++) {
    const M = new Float64Array(9); pm.forEach((b, a) => { M[b * 3 + a] = sg >> (2 - a) & 1 ? -1 : 1; });
    if (dot(cross(M.subarray(0, 3), M.subarray(3, 6)), M.subarray(6, 9)) > 0) HOLD.push(M);
  }
  const HOLDCOL = Uint8Array.from(HOLD.flatMap(M => [0, 1, 2].map(i => i * 3 + [0, 1, 2].findIndex(j => M[i * 3 + j])))), HOLDSIGN = Float64Array.from(HOLDCOL, (x, i) => HOLD[i / 3 | 0][x]);
  /** HANDF[h][c]: where the hands have color c in hold h. */
  const HANDF = HOLD.map(M => NORMAL.map(v => { const x = [0, 1, 2].map(i => M[i * 3] * v[0] + M[i * 3 + 1] * v[1] + M[i * 3 + 2] * v[2]); return NORMAL.findIndex(n => dot(n, x) > .5); }));
  const trace = (h, C) => HOLDSIGN[h * 3] * C[HOLDCOL[h * 3]] + HOLDSIGN[h * 3 + 1] * C[HOLDCOL[h * 3 + 1]] + HOLDSIGN[h * 3 + 2] * C[HOLDCOL[h * 3 + 2]];
  const angle = tr => Math.acos(Math.min(1, Math.max(-1, (tr - 1) / 2))) * DEG;
  /** out = K'R, for the matrix at R[at..]. */
  function relative(K, R, at, out) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = K[i] * R[at + j] + K[3 + i] * R[at + 3 + j] + K[6 + i] * R[at + 6 + j];
    return out;
  }
  function nearest(C) { let b = 0, v = -Infinity; for (let h = 0; h < 24; h++) { const x = trace(h, C); if (x > v) { v = x; b = h; } } return [b, v]; }
  /** The value of nearest() alone, faster: of the four ways to choose the signs in each of the six orders the best one keeps all three positive or gives up the smallest. */
  function closest(a, b, c, d, e, f, g, h, i) {
    const one = (x, y, z, even) => {
      const s = (x < 0) !== (y < 0) !== (z < 0); if (x < 0) x = -x; if (y < 0) y = -y; if (z < 0) z = -z;
      return s === even ? x + y + z - 2 * (x < y ? x < z ? x : z : y < z ? y : z) : x + y + z;
    };
    return Math.max(one(a, e, i, true), one(b, f, g, true), one(c, d, h, true), one(a, f, h, false), one(b, d, i, false), one(c, e, g, false));
  }
  /** S += w * R H', for the matrix at R[at..] and hold h. */
  function addAligned(S, w, R, at, h) {
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) S[i * 3 + k] += w * HOLDSIGN[h * 3 + k] * R[at + i * 3 + HOLDCOL[h * 3 + k] - k * 3];
  }
  function fromQuaternion(a, b, c, d) {
    return [1 - 2 * (c * c + d * d), 2 * (b * c - a * d), 2 * (b * d + a * c), 2 * (b * c + a * d), 1 - 2 * (b * b + d * d), 2 * (c * d - a * b), 2 * (b * d - a * c), 2 * (c * d + a * b), 1 - 2 * (b * b + c * c)];
  }
  /** The rotation nearest to a matrix: the first eigenvector of its 4x4 quaternion form. */
  function proj(M) {
    const N = [[M[0] + M[4] + M[8], M[7] - M[5], M[2] - M[6], M[3] - M[1]], [0, M[0] - M[4] - M[8], M[1] + M[3], M[2] + M[6]], [0, 0, M[4] - M[0] - M[8], M[5] + M[7]], [0, 0, 0, M[8] - M[0] - M[4]]];
    const V = [0, 1, 2, 3].map(i => [0, 1, 2, 3].map(j => { if (j < i) N[i][j] = N[j][i]; return i === j ? 1 : 0; }));
    for (let sweep = 0; sweep < 30; sweep++) {
      let off = 0;
      for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) {
        if (Math.abs(N[p][q]) < 1e-300) continue;
        off += N[p][q] ** 2;
        const th = (N[q][q] - N[p][p]) / (2 * N[p][q]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.hypot(th, 1)), c = 1 / Math.hypot(t, 1), s = t * c;
        for (let k = 0; k < 4; k++) { const x = N[k][p], y = N[k][q]; N[k][p] = c * x - s * y; N[k][q] = s * x + c * y; }
        for (let k = 0; k < 4; k++) { const x = N[p][k], y = N[q][k]; N[p][k] = c * x - s * y; N[q][k] = s * x + c * y; }
        for (let k = 0; k < 4; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
      }
      if (off < 1e-24 * (1 + N[0][0] ** 2 + N[1][1] ** 2 + N[2][2] ** 2 + N[3][3] ** 2)) break;
    }
    const b = argmax([0, 1, 2, 3].map(i => N[i][i])), q = V.map(r => r[b]), l = Math.hypot(...q);
    return Float64Array.from(fromQuaternion(...q.map(x => x / l)));
  }

  /**
   * Where the camera stands to the hands: the one turn for which the cube is most often held straight (known up to the
   * 24 turns of a cube). -> [{ mean, median, K }], best first
   */
  function camera(ori, ok, tries = 6000) {
    let pick = []; ok.forEach((x, k) => { if (x) pick.push(k * 9); });
    const step = Math.max(1, Math.floor(pick.length / 500)); pick = pick.filter((_, i) => i % step === 0); if (!pick.length) return [];
    let seed = 1;
    const random = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
    const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const C = new Float64Array(9), score = [], R = Float64Array.from(pick.flatMap(at => Array.from(ori.subarray(at, at + 9))));
    const off = K => pick.map(at => angle(nearest(relative(K, ori, at, C))[1])), mean = v => v.reduce((s, x) => s + Math.min(x, 40), 0) / v.length;
    for (let i = 0; i < tries; i++) {
      const q = [normal(), normal(), normal(), normal()], l = Math.hypot(...q), K = Float64Array.from(fromQuaternion(...q.map(x => x / l))); let s = 0;
      const [a, b, c, d, e, f, g, h, m] = K;
      for (let j = 0; j < R.length; j += 9) {
        const r = R[j], t = R[j + 1], u = R[j + 2], v = R[j + 3], w = R[j + 4], x = R[j + 5], y = R[j + 6], z = R[j + 7], o = R[j + 8];
        s += Math.min(40, angle(closest(a * r + d * v + g * y, a * t + d * w + g * z, a * u + d * x + g * o, b * r + e * v + h * y, b * t + e * w + h * z, b * u + e * x + h * o, c * r + f * v + m * y, c * t + f * w + m * z, c * u + f * x + m * o)));
      }
      score.push([s, K]);
    }
    score.sort((a, b) => a[0] - b[0]);
    return score.slice(0, 40).map(([, K]) => {
      for (let i = 0; i < 15; i++) {
        const S = new Float64Array(9);
        for (const at of pick) { const [h, v] = nearest(relative(K, ori, at, C)); addAligned(S, Math.max(0, 1 - (angle(v) / 40) ** 2), ori, at, h); }
        K = proj(S);
      }
      const v = off(K); return { mean: mean(v), median: median(v), K };
    }).sort((a, b) => a.mean - b.mean);
  }

  // --- the habits: turn costs from how turns follow each other, named as seen from the hands. Only for a solve that is not found without.
  /** The hold in each picture, and the camera, starting from camera K. -> { h, K, value, fit } */
  function holds(o, K, ok) {
    const T = o.t.length, R = o.ori, sig = 20, change = 14, tau = 100, C = new Float64Array(9), clear = 1 + 2 * Math.cos(40 / DEG);
    for (let i = 0; i < 30; i++) {
      const S = new Float64Array(9);
      for (let k = 0; k < T; k++) if (ok[k]) { const [h, v] = nearest(relative(K, R, k * 9, C)); if (v > clear) addAligned(S, 1, R, k * 9, h); }
      const K2 = proj(S); if (K2.every((x, j) => Math.abs(x - K[j]) < 1e-4)) break;
      K = K2;
    }
    const V = new Float64Array(24), bp = new Uint8Array(T * 24), h = new Uint8Array(T), near = [];
    for (let k = 0; k < T; k++) {
      relative(K, R, k * 9, C); const wt = ok[k] ? Math.min(1, (k ? o.t[k] - o.t[k - 1] : 8) / tau) : 0, j = argmax(V), sw = V[j] - change; let min = Infinity;
      for (let x = 0; x < 24; x++) {
        const a = angle(trace(x, C)); if (a < min) min = a;
        if (k) { const stay = V[x] >= sw; bp[k * 24 + x] = stay ? x : j; if (!stay) V[x] = sw; }
        V[x] -= Math.min(a * a / (2 * sig * sig), 6) * wt;
      }
      if (ok[k]) near.push(min);
    }
    if (T) h[T - 1] = argmax(V);
    for (let k = T - 1; k > 0; k--) h[k - 1] = bp[k * 24 + h[k]];
    return { h, K, value: Math.max(...V), fit: median(near) };
  }
  /** The usual place of a camera: in front, so many degrees above. */
  function nominal(pitch) {
    const a = pitch / DEG, b = Math.PI, c = Math.cos, s = Math.sin;
    return Float64Array.of(c(b), 0, s(b), s(a) * s(b), c(a), -s(a) * c(b), -c(a) * s(b), s(a), c(a) * c(b));
  }
  /** [T,18]: turn m of the colors, as seen from the hands. */
  function handmap(h) { const r = new Uint8Array(h.length * 18); h.forEach((x, k) => { for (let m = 0; m < 18; m++) r[k * 18 + m] = HANDF[x][m / 3 | 0] * 3 + m % 3; }); return r; }
  /** table [19,19,18]: the chance of a turn after the two before it. -> { pc, hand, hold, K, fit } */
  function habits(o, table) {
    const ok = held(o), pc = new Float32Array(table.length); let best = null;
    for (const pitch of [0, 30, 60]) { const x = holds(o, nominal(pitch), ok); if (!best || x.value > best.value) best = x; }
    for (let i = 0; i < pc.length; i++) pc[i] = -Math.log(table[i]);
    for (let a = 0; a < 19; a++) for (let m = 0; m < 18; m++) if (m % 3 !== 1) { const i = (a * 19 + m) * 18 + m; pc[i] = Math.min(pc[i], 4); }   // a half turn made as two quarters
    return { pc, hand: handmap(best.h), hold: best.h, K: best.K, fit: best.fit };
  }

  // --- the result
  const even = v => { const r = Math.round(v); return Math.abs(v % 1) === .5 && r % 2 ? r - 1 : r; };   // halves to the even number
  const digits = (v, n) => +v.toFixed(n);
  /**
   * One solve for the report. d: { name, E, c, Z, r, t }. joined: false if no turns lead from the pictures of the start to
   * those of the end. first: the place of its start among the likeliest cubes of the inspection; margin: how much worse
   * the second reading is; back: stickers in which the start differs from the one read from the end alone.
   */
  // The last turn is in no picture: from the one before it on, the cube looks like it did without that turn.
  function unturned(r, e, least = 3) {
    const mv = r.best.map(x => x[1]), n = mv.length; if (n < 3) return false;
    const prev = mv.slice(0, -1).reduce(turned, Uint8Array.from(r.state)), X = scoreStates(e, [prev, turned(prev, mv[n - 1])]); let d = 0; for (let k = r.best[n - 2][0]; k < e.T; k++) d += X[2 * k] - X[2 * k + 1];
    return d > least;
  }

  // The cube that lies there at the end is one turn of the layer turned last from solved (+2). -> that turn (what was really done is the last turn and it), or -1
  const LEFT = 20, SEEN = 5, LIES = 400;      // (SEEN: solved after the last turn, as after a half turn with a pause in it; LIES: ms)
  function oneOff(r, e, t) {
    const n = r.best.length; if (n < 3) return -1; const side = r.best[n - 1][1] - r.best[n - 1][1] % 3, end = Uint8Array.from(SOLVED); let g = n - 1; while (g > 1 && (r.best[g - 1][1] / 3 | 0) === side / 3) g--;
    // (from the first turn of that layer on, or, where it is never seen done, the last pictures)
    const from = Math.max(r.best[g - 1][0], Math.min(r.best[g][0], lower(t, t[t.length - 1] - LIES))), X = scoreStates(part(e, from, e.T), [end, ...[0, 1, 2].map(q => turned(end, side + q))]);
    let best = -1, most = LEFT; for (let q = 0; q < 3; q++) { let d = 0, after = 0; for (let k = 0; k < e.T - from; k++) { const x = X[4 * k + 1 + q] - X[4 * k]; d += x; if (k + from >= r.best[n - 1][0]) after += x; } if (d > most && after > -SEEN) { most = d; best = side + q; } }
    return best;
  }

  // (a scrambled cube has no cross on it and takes more turns than FEW, and every one of them is in the film)
  const FEW = 12, real = (r, t) => r.best.length > FEW && !crossed(r.state) && r.best.every(([k]) => t[k] !== undefined);
  // a solve ends where the cube is solved: what comes after, up to the next time, is no part of it
  function halfway(r) {
    let s = Uint8Array.from(r.state); const mv = r.best;
    for (let i = 0; i < mv.length - 1; i++) { s = turned(s, mv[i][1]); if (i >= 15 && s.every((v, j) => v === SOLVED[j])) { r.best = mv.slice(0, i + 1); return; } }
  }
  // What is left to tell of a solve whose turns cannot be read: when it was turned, by how sure each picture shows a layer on its way.
  // -> { from, to: ms, still: [[ms, ms]] longer than PAUSE }, or null where the cube is out of view too much
  const TURNS_NOW = .7, PAUSE = 250, HELD = 20;      // HELD: by how much the likeliest scrambled cube has to lead where no turns speak for it
  function outline(q, E) {
    const T = q.t.length, on = k => q.turn[k] >= TURNS_NOW; let a = 0, b = T - 1; while (a < T - 2 && !(on(a) && (on(a + 1) || on(a + 2)))) a++; while (b > a && !(q.t[b] <= E && on(b) && (on(b - 1) || on(b - 2)))) b--;
    if (b - a < 20) return null; let seen = 0; const still = []; let from = null;
    for (let k = a; k <= b; k++) { if (!Number.isNaN(q.turn[k])) seen++; if (on(k)) { if (from !== null && q.t[k - 1] - from >= PAUSE) still.push([from, q.t[k - 1]]); from = null; } else if (from === null) from = q.t[k]; }
    return seen >= .7 * (b - a + 1) ? { from: q.t[a], to: q.t[b], still } : null;
  }
  /**
   * Turns of the scrambling read as the first of the solve: a long standstill (against what comes after it) before any cross or block is made, and a whole solve behind it.
   * -> how many turns stand before the last such standstill, 0: none
   */
  const LATE = 1500, WHOLE = 25, CROSSES = 12;      // (nobody turns more than that for a cross and has none)
  function tooEarly({ start, turns, at }) {
    let z = Uint8Array.from(start, c => FACES.indexOf(c)), n = 0;
    for (let i = 0; i < turns.length - WHOLE; i++) {
      const gap = i ? at[i] - at[i - 1] : 0; if (gap >= LATE && gap >= (i < CROSSES ? .6 : .3) * (at[at.length - 1] - at[i])) n = i;
      z = turned(z, turns[i][0] * 3 + turns[i][1] - 1); if (crossed(z)) break;
    }
    return n;
  }
  function without(x, n) {
    let z = Uint8Array.from(x.start, c => FACES.indexOf(c)); for (const [f, q] of x.turns.slice(0, n)) z = turned(z, f * 3 + q - 1);
    return { ...x, start: Array.from(z, v => FACES[v]).join(''), turns: x.turns.slice(n), at: x.at.slice(n), doubt: (x.doubt || []).filter(([t]) => t >= x.at[n]), first: 0 };
  }
  /**
   * Turns of the scrambling that are read as one burst at the end of the inspection: its pictures show the cube after them, not the one before (o: the pictures of the inspection).
   * -> how many turns the cube stood there after, 0: none
   */
  const TOLD = 40;
  /** Turns after the cube was solved are play, not the solve: but only where the pictures show it solved then too, as a reading that is wrong somewhere may pass a solved cube as well. path: [picture, turn] from the cube `state` on; o: the readings. -> the path up to where it was solved, as it was where nothing worth half a second follows */
  const PLAY = 500, INVIEW = 12, isSolved = z => z.every((v, i) => v === (i / 9 | 0));
  function played(state, path, o) {
    const n = path.length, seen = new Uint8Array(o.t.length), u = solvedness(o, 6, seen); let z = Uint8Array.from(state);
    for (let i = 0; i < n - 1; i++) {
      z = turned(z, path[i][1]); if (!isSolved(z) || o.t[path[n - 1][0]] - o.t[path[i][0]] < PLAY) continue;
      // (of the first five clear pictures four)
      let clear = 0, yes = 0; for (let k = path[i][0] + 1; k <= path[i + 1][0] && clear < 5; k++) if (seen[k] >= INVIEW) { clear++; if (u[k] >= .95) yes++; }
      if (yes >= 4) return path.slice(0, i + 1);
    }
    return path;
  }
  // Fewer turns than this are hardly a whole solve (1 in 120 of 4,189 solves of the fastest): likelier a pause in the middle was taken for the inspection.
  const SHORTEST = 34;
  /** Whether the pictures between the last turn read and the end E of the solve show a cube that is not solved yet: then turns are missing there. */
  function cutShort(last, E, q) {
    const u = solvedness(q); let no = 0, yes = 0; for (let k = 0; k < q.t.length; k++) if (q.t[k] > last + 150 && q.t[k] < E - 50) { if (u[k] < .8) no++; else if (u[k] >= .8) yes++; }
    return no >= 5 && no >= 2 * yes;
  }
  function leftOver({ start, turns }, o, p) {
    const S = [Uint8Array.from(start, c => FACES.indexOf(c))]; for (const [f, q] of turns.slice(0, CROSSES)) S.push(turned(S[S.length - 1], f * 3 + q - 1));
    // (the first part of it may still show the scrambling)
    const T = o.t.length, l = T ? frames(o, o.t[0] + .4 * (o.t[T - 1] - o.t[0]), Infinity) : o, e = emission(l, p), n = S.length, X = scoreStates(e, S), sums = S.map((_, j) => { let v = 0; for (let k = 0; k < e.T; k++) v += X[k * n + j]; return v; }), best = sums.indexOf(Math.max(...sums));
    return sums[best] - sums[0] >= TOLD ? best : 0;
  }
  // a half turn whose first quarter ended a step, the cube standing there until the second began the next: two turns
  function parted(x, first) {
    const S = typeof FilmSolve !== 'undefined' ? FilmSolve : require('./film-solve.js').FilmSolve;
    for (let i = x.turns.length - 1; i > 0; i--) {
      if (first[i] === undefined || x.turns[i][1] !== 2) continue;
      const [at, n] = first[i], quarter = [x.turns[i][0], n], l = [...x.turns.slice(0, i), quarter, quarter, ...x.turns.slice(i + 1)], s = S.steps(x.start, l);
      if (s && s.out.some(o => o.to === i + 1)) { x.turns = l; x.at.splice(i, 0, even(at)); }
    }
  }
  function describe({ name, E, c, Z, r, t }) {
    const x = { name, solved: E, still: c, joined: !!r.best }; if (!r.best) return x;
    let { turns, at, first } = made(r.best.map(y => y[1]), r.best.map(y => t[Math.min(y[0], t.length - 1)]), r.best.map(y => y[2])), back = r.backs && r.backs[0] ? r.backs[0].state : r.state;
    x.start = Array.from(r.state, v => FACES[v]).join(''); x.turns = turns.map(m => [m / 3 | 0, m % 3 + 1]); x.at = at.map(even).sort((a, b) => a - b);      // (two sides across from each other turn together: their order is one of notation)
    parted(x, first);
    x.first = Math.max(0, Z.findIndex(z => z.every((v, i) => v === r.state[i])));
    x.margin = digits(r.alt_total === undefined ? 60 : r.total - r.alt_total, 1);
    x.back = r.state.reduce((n, v, i) => n + (v !== back[i]), 0);
    x.doubt = r.doubt.map((v, k) => [even(t[k]), v]);
    return x;
  }
  // the last turn as it was made, and the one that was missing after it
  function offBy(x, m, t) {
    const n = x.turns.length, [side, q] = x.turns[n - 1]; if ((m / 3 | 0) !== side) return;
    const did = (q + m % 3 + 1) % 4; if (did) { x.turns.splice(n - 1, 1, [side, did], [side, 3 - m % 3]); x.at.push(t); }
    x.plus2 = x.off = true;
  }
  /** Adds to each solve that is joined how well each of the 24 holds fits before each turn, with one place of the camera for the whole film. pics[i]: the pictures of list[i]. */
  function addHolds(list, pics) {
    const use = list.map((x, i) => i).filter(i => list[i].joined); if (!use.length) return list;
    const all = join(use.map(i => ({ t: pics[i].t, present: pics[i].present.subarray(0, 0), st: pics[i].st.subarray(0, 0), turn: pics[i].turn, ori: pics[i].ori, thumb: pics[i].thumb.subarray(0, 0) })));
    const cam = camera(all.ori, held(all))[0], names = HANDF.map(f => [0, 1, 2, 3, 4, 5].map(p => f.indexOf(p)).join('')), C = new Float64Array(9);
    for (const i of use) {
      const x = list[i], q = pics[i], ok = held(q), T = q.t.length, e = new Float64Array(T * 24), edge = [q.t[0], ...x.at];
      x.holds = names;
      if (cam) for (let k = 0; k < T; k++) { if (!ok[k]) continue; relative(cam.K, q.ori, k * 9, C); for (let h = 0; h < 24; h++) e[k * 24 + h] = Math.min(angle(trace(h, C)) ** 2 / (2 * 22 * 22), 4); }
      x.fit = x.at.map((_, j) => {
        const s = new Float64Array(24); let n = 0;
        for (let k = lower(q.t, edge[j] - 20); k < T && q.t[k] <= edge[j + 1] + 20; k++) if (ok[k]) { n++; for (let h = 0; h < 24; h++) s[h] += e[k * 24 + h]; }
        return Array.from(s, v => n ? digits(v / n * Math.min(1, n / 4), 2) : 0);
      });
    }
    return list;
  }

  /**
   * All solves of a film. coarse: readings of every 4th picture. hooks:
   *   more(from, to): resolves to the readings of all pictures between two moments
   *   search(input, args): runs the search on the bytes and resolves to its parsed output; args follow the two file names
   *     ('/algs.bin' among them stands for the file of last-layer algs)
   *   closer(from, to): the same pictures read anew with the cube followed more closely, optional
   *   say(progress): { stage: 'ends' | 'still' | 'open' | 'read' | 'none' | 'hard' (those left were not found the usual way), .. }, optional
   *   timed: what a timer kept of the solves: [{ state: the scrambled cube (54 numbers), time: seconds without the penalty, plus2, dnf, date: ms }], looked at anew for every solve; optional
   *   stopped: a promise; when it is kept the solves read by then are the answer, optional
   *   habits: Float32Array(19*19*18), optional: how turns follow each other, for a solve that is not found without
   */
  // a solve without its end is taken when its start is clearly another than the next likely one, and the pictures agree with the turns about as well as they can
  // (OPEN: of 36 clips cut out of known solves those up to 3.2 had 0 to 5 of 42 turns wrong, but for one, those from 3.6 mostly about half of them)
  const LEAD = 6, SHORT = 2, OPEN = 3.3, CLEAR = 4;
  // What a turn costs where nothing is known of the cube before it: at 6 the first turns of a clip were left out sooner than read (23 clips of the ends of solves: 263 turns of 836 wrong at 6, 188 at 4, 109 at 2.5, 137 at 1.5).
  // (FIT: of those with every turn right none fitted worse than 2.3; those with half of them wrong came at 2.5 to 3.8)
  const FREE = 2.5, FIT = 2.4;
  // The cubes a timer's list names, among those the pictures suggest: each is worth HINT more than what is seen of it, for there are only a few of them.
  const HINT = 25;
  function likely(Z, z0, A, known) {
    if (!known.length) return { Z, z0 };
    const worth = (z) => { let s = 0; for (let i = 0; i < 54; i++) s += A[i * 6 + z[i]]; return s; }, same = (a, b) => a.every((v, i) => v === b[i]), off = z0[0] - worth(Z[0]), l = Z.map((z, i) => [z0[i] + (known.some(k => same(k, z)) ? HINT : 0), z]);
    for (const k of known) if (!Z.some(z => same(z, k))) l.push([worth(k) + off + HINT, k]);
    l.sort((a, b) => b[0] - a[0]); l.length = Math.min(l.length, Math.max(1, Z.length)); return { Z: l.map(x => x[1]), z0: l.map(x => x[0]) };
  }
  /** The film begins with a solved cube: the turns are counted from there. */
  function begunSolved(o, u) {
    const k = u.findIndex(v => !Number.isNaN(v)); if (k < 0) return null;
    let j = k, last = k, n = 0; while (j < u.length && !(u[j] < .88)) { if (u[j] >= .88) { last = j; n++; } j++; }
    if (n < 5 || o.t[last] - o.t[k] < 300) return null;
    const A = new Float64Array(324); for (let i = 0; i < 54; i++) A[i * 6 + SOLVED[i]] = 10;
    return { a: o.t[k], c: o.t[last], A, n: new Float64Array(6).fill(1) };
  }
  // (with more pictures an end is told a moment earlier or later: the same one)
  const SHIFT = 400;
  /** the stretches [from, to] of a thin first look where a solve is not sure (done: as solves() keeps it), or may have been missed */
  function unclear(coarse, done) {
    const t = coarse.t, El = ends(coarse), sure = El.map(E => { const d = done.get(E); return d && d.r ? d.r.x : null; }), gaps = El.map((E, k) => (sure[k] && k ? sure[k].at[0] - El[k - 1] : NaN)), known = gaps.filter(g => g > 0).sort((a, b) => a - b), usual = known.length ? known[known.length >> 1] : 0, out = [];
    let from = t[0]; const need = (a, b) => { const l = out[out.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else if (b > a) out.push([a, b]); };
    El.forEach((E, k) => { if (!sure[k]) need(from, E + 1500); else if (sure[k].at[0] - from > Math.max(15000, 1.6 * usual)) need(from, sure[k].at[0] - 500); from = E + 1500; });
    // (after the last end, a solve that is not over or was not noticed)
    if (t[t.length - 1] - from > 4000) need(from, t[t.length - 1]);
    return out;
  }
  async function solves(coarse, { more, closer = null, search, say = () => {}, habits: table = null, crew = 1, still = 0, timed = [], stopped = new Promise(() => {}), done = new Map(), upto = Infinity }) {
    const u = solvedness(coarse), El = ends(coarse), p = { ...DEF, cal: colors(coarse, u), fast: 40 }, list = [], pics = [];
    // (the cubes of a solve's beginning are asked for twice, mostly from the same pictures)
    const cubesAt = [], cubesOf = (k, A) => { const was = cubesAt[k]; if (was && was.A.every((v, i) => v === A[i])) return was.c; const c = cubes(A); cubesAt[k] = { A, c }; return c; };
    // (done: the solves worked out while the film was still being looked at, by their end; they hold as long as the whole film has the same ends. With upto only those that end before it are worked out, and the sure ones kept there)
    const early = upto < Infinity, before = k => (k ? El[k - 1] : -1e9), had = k => { const d = done.get(El[k]) || [...done].filter(([E]) => Math.abs(E - El[k]) < SHIFT).map(x => x[1]).find(x => x.r); return d && d.r && (d.before === before(k) || d.r.x.at[0] > before(k) + SHIFT) ? d.r : null; }, todo = El.map((E, k) => E <= upto && !(early ? done.has(E) : had(k)));
    if (early && !todo.some(Boolean)) return null;
    if (todo.some(Boolean)) {
      const scrambled = (E, k) => { const b = beginning(coarse, u, E, before(k), p), c = b && cubesOf(k, b.A); return c && c.z0[1] - c.z0[0] < -8 ? [frames(coarse, b.a, b.c), c.Z[0]] : null; }, marks = done.marks = done.marks || new Map();
      p.logo = logos(El.map((E, k) => { if (!early && !(had(k) && marks.has(E))) return scrambled(E, k); if (E > upto) return null; if (!marks.has(E)) marks.set(E, scrambled(E, k)); return marks.get(E); }).filter(Boolean), p);
    }
    say({ stage: 'ends', ends: El });
    // the pictures are read solve by solve; what they mean is worked out beside that, `crew` solves at a time
    const going = new Set(), found_ = []; let broke = null, over = false; const until = x => Promise.race([x, stopped]); stopped.then(() => { over = true; });
    if (!early) El.forEach((E, k) => { if (!todo[k]) { found_[k] = had(k); say({ stage: 'read', solve: k, joined: true, early: true }); } });
    // the surest beginnings first; what a narrow search leaves open waits for the others (a stop then costs little), or for the whole film
    const lead = El.map((E, k) => { const c = todo[k] && cubesAt[k] && cubesAt[k].c; return c && c.z0.length > 1 ? c.z0[1] - c.z0[0] : 0; }), later = [];
    const run = async (work) => { const one = work().finally(() => going.delete(one)); going.add(one); while (going.size >= crew && !over) await until(Promise.race(going)); };
    for (const k of El.map((_, i) => i).filter(i => todo[i]).sort((x, y) => lead[x] - lead[y] || x - y)) {
      if (broke || over) break;
      const E = El[k]; let b = beginning(coarse, u, E, before(k), p); if (early) done.set(E, { before: before(k), r: null }); if (!b) { say({ stage: 'none', solve: k }); found_[k] = { x: { name: k, solved: E, joined: false }, pic: null }; continue; }
      // (seen standing only for a moment: with every picture of it. still: how many it takes)
      { const end = b.open ? b.a + 900 : b.c; if (lower(coarse.t, end, true) - lower(coarse.t, b.a) < still) { const q0 = await until(more(b.a - 1, end + 1)); if (over) break; const d = collect(emission(frames(q0, b.a, end), b.open ? { ...p, ...TURNS } : p)); b = { ...b, A: d.A, n: d.n }; } }
      const first = cubesOf(k, b.A), z = first.z0; say({ stage: 'still', solve: k, from: b.a, to: b.c, sides: Array.from(b.n), next: z[1] - z[0] });
      const q = await until(more(b.c - 150, E + 400)); if (over) break;
      const keep = (r) => { if (r.later) { if (!early) later.push(() => again(r).then(y => begun(y, k, E, q)).then(keep, fail)); return; } found_[k] = r; if (early && r.x.joined && r.x.margin >= (still ? 2 * LEAD : LEAD)) done.get(E).r = r;      // (from a thin look only what is well ahead: the others are read in full)
      }, fail = (x) => { broke = broke || x; };
      // (the same pictures read anew with a crop that keeps up with a quick cube; if that tells no more, the wide search)
      const again = async (r) => { const near = closer && await until(closer(b.c - 150, E + 400)); if (over) return r; const s = near && await solveOne(k, E, b, first, near, p); return s && s.x && s.x.joined ? s : r.later(); };
      await run(() => solveOne(k, E, b, first, q, p).then(r => begun(r, k, E, q)).then(keep, fail));
    }
    await until(Promise.all(going)); for (const work of later) if (!broke && !over) { say({ stage: 'hard' }); await run(work); }
    await until(Promise.all(going)); if (broke) throw broke;      // (stopped: with the solves read by then)
    if (early) return null;
    if (!over) await byTimer();
    for (const r of [...found_]) if (r) { list.push(r.x); pics.push(r.pic); }
    // no solve ends in it: what is turned in it all the same
    if (!El.length) { const r = await unfinished(); if (r) { list.push(r.x); pics.push(r.pic); } }
    return addHolds(list, pics);

    // the turns before a long standstill were not of the solve: it begins with the cube as it was seen there
    async function begun(r, k, E, q) {
      // (the turns lead back to a cube that is half solved: the solve began before the place it was read from)
      if (r.half !== undefined && !over) {
        const b = beginning(coarse, u, E, before(k), p, r.half); if (!b) return r;
        say({ stage: 'again', solve: k }); const q2 = await until(more(b.c - 150, E + 400)); if (over) return r;
        let s = await solveOne(k, E, b, cubes(b.A), q2, p); if (s.later && !over) s = await s.later();
        return s.x && (s.x.joined || s.x.outline) ? s : r;
      }
      if (r.x && r.x.joined && !over) {
        const b = beginning(coarse, u, E, before(k), p), m = b && !b.open && r.x.turns.length > WHOLE ? leftOver(r.x, frames(coarse, b.a, b.c), { ...p, ...TURNS }) : 0; if (m) r = { ...r, x: without(r.x, m) };
      }
      const n = r.x && r.x.joined ? tooEarly(r.x) : 0; if (!n || over) return r;
      const from = r.x.at[n - 1] + 100, to = r.x.at[n] - 30, less = without(r.x, n), { A, n: seen } = collect(emission(frames(q, from, to), { ...p, ...TURNS }));
      const first = cubes(A), b = { a: from, c: to, A, n: seen, open: first.z0.length < 2 || first.z0[1] - first.z0[0] > -6 };
      say({ stage: 'again', solve: k });
      const fine = y => y.x && y.x.joined && !tooEarly(y.x) && y.x.at[0] >= from; let s = await solveOne(k, E, b, first, frames(q, to - 300, E + 400), p); if (s.later && !over) s = await s.later();
      return fine(s) ? s : { ...r, x: { ...less, margin: 0 } };
    }

    // Solves of the timer that are not among those read: its dates say where in the film they ended, its scrambles what they began with.
    async function byTimer() {
      if (!timed.length) return;
      const of = found_.filter(r => r && r.x.joined), m = (typeof FilmTimer !== 'undefined' ? FilmTimer : require('./film-timer.js').FilmTimer).match(of.map(r => ({ state: r.x.start, begin: r.x.at[0], end: r.x.at[r.x.at.length - 1] })), timed.map(y => ({ ...y, state: [...y.state].map(c => FACES[c]).join('') })));
      const pairs = timed.map((y, i) => [y, of[m.of[i]], m.at[i]]), last = coarse.t[coarse.t.length - 1];
      const off = (x, y) => Math.abs((x.at[x.at.length - (x.plus2 ? 2 : 1)] - x.at[0]) / 1000 - y.time);
      for (const [y, r] of pairs) if (r) lateTurn(r.x, y);
      for (const [y, r, E] of pairs) {
        if (E === null || !y.time || y.dnf || over || (r && off(r.x, y) < 1)) continue;      // (much shorter than the timer says: taken for solved too early)
        const from = E - 1000 * y.time - 2500, to = E + 1500; if (E < 0 || E > last + 1500) continue;
        // (where another solve was read for sure, this one is not)
        const there = of.filter(r => r.x.joined && r.x.at[0] < E - 500 && r.x.at[r.x.at.length - 1] > from + 2500), k = r ? found_.indexOf(r) : found_.findIndex(r => r && !r.x.joined && Math.abs(r.x.solved - E) < 4000);
        if (there.some(z => z !== r && pairs.some(p => p[1] === z))) continue;
        const got = await until(oneTimed(y, Math.max(0, from), Math.min(last, to), E, y.plus2).then(g => g || y.plus2 || over ? g : oneTimed(y, Math.max(0, from), Math.min(last, to), E, true))); if (over || !got || (r && off(got.x, y) > off(r.x, y))) continue;
        if (k >= 0) found_[k] = got; else found_.push(got);
        for (const z of there) if (found_.includes(z)) found_.splice(found_.indexOf(z), 1);
      }
      found_.sort((a, b) => (a ? a.x.solved : 0) - (b ? b.x.solved : 0));
    }
    // plus2: it was not solved when the timer was stopped. Few mark that, so it is tried where nothing else fits
    async function oneTimed(y, from, to, E, plus2) {
      const q = await more(from, to); if (q.t.length < 20) return null;
      const P2 = { ...p, ...TURNS }, seen = emission(q, P2), [o, e] = plus2 ? thenSolved(q, seen, P2) : [q, seen], r = found(await search(searchInput(o, e, [y.state], [0], P2), ARGS.solve));
      if (!r.best) return null;
      r.state = Array.from(y.state); retime(r, e); if ((r.fit[1] - r.fit[0]) / Math.max(1, sum(e.w)) > SHORT + 1) return null;
      const x = describe({ name: found_.length, E, c: from, Z: [y.state], r, t: o.t }); if (plus2 || unturned(r, e)) x.plus2 = true; else { lateTurn(x, y); if (unturned(r, e, -3)) x.margin = 0; }      // (not seen solved)
      return { x, pic: q };
    }
    // the last turn made after the timer was stopped: by its time the solve ended before it
    // (where the timer's list says nothing of it, only if the time says so clearly)
    function lateTurn(x, { time, plus2 }) { const n = x.at.length, whole = (x.at[n - 1] - x.at[0]) / 1000, less = (x.at[n - 2] - x.at[0]) / 1000; if (n > 2 && time && whole - less > 0.25 && Math.abs(less - time) < Math.abs(whole - time) && (plus2 || (whole - time > 0.5 && time - less < 1))) x.plus2 = true; }

    async function unfinished() {
      const t = coarse.t, E = t[t.length - 1], b = begunSolved(coarse, u) || beginning(coarse, u, E, -1e9, p); if (!b || E - b.c < 1000) return null;
      say({ stage: 'ends', ends: [E] });
      const { Z, z0 } = cubes(b.A), q = await more(b.c - 150, E), P2 = { ...p, ...TURNS }, e = emission(q, P2), free = (await search(searchInput(q, e, Z.slice(0, 400), z0.slice(0, 400).map(v => v - z0[0]), P2, 0), ARGS.open)).free || [];
      const { turns, at: when } = made(free.map(x => x[1]), free.map(x => q.t[x[0]])), at = when.map(v => lower(q.t, v)); if (turns.length < 4) return null;
      // which start the turns belong to is not told: the one that explains the pictures along them best
      const mv = turns.map((m, i) => [at[i], m]).sort((x, y) => x[0] - y[0]), tried = Z.slice(0, 20).map((z, i) => { const S = [z]; for (const [, m] of mv) S.push(turned(S[S.length - 1], m)); return { z, total: z0[i] - z0[0] + forced(scoreStates(e, S), S.length, 2).total }; }).sort((x, y) => y.total - x.total);
      const r = { best: mv, state: tried[0].z, total: tried[0].total, alt_total: tried[1] ? tried[1].total : undefined, doubt: [] }; retime(r, e);
      const x = { ...describe({ name: 0, E, c: b.c, Z, r, t: q.t }), open: true, short: (r.fit[1] - r.fit[0]) / Math.max(1, sum(e.w)) };
      say({ stage: 'read', solve: 0, joined: true, turns: words(mv.map(y => y[1])), by: 'open', pictures: r.fit });
      if (x.margin < LEAD || x.short > OPEN) { x.joined = false; return { x, pic: null }; }
      if (x.short > SHORT) x.margin = LEAD;      // (a few turns may be wrong: not sure)
      return { x, pic: join([frames(coarse, b.c - 1500, q.t.length ? q.t[0] - 1e-6 : E), q]) };
    }

    async function solveOne(k, E, b, first, q, p) {
      p = { ...p, ...TURNS }; let { Z, z0 } = first; const e = emission(q, p);
      if (z0[1] - z0[0] > -6) ({ Z, z0 } = cubes(await reveal(q, e, b.A, p, search, x => say({ solve: k, ...x }))));
      Z = Z.slice(0, 400); z0 = z0.slice(0, 400);
      ({ Z, z0 } = likely(Z, z0, b.A, timed.map(x => x.state)));
      const held = !crossed(Z[0], b.A) && !b.open ? Z[0] : null, sure = z0[1] - z0[0] < -HELD;      // (the scrambled cube, whatever becomes of the turns)
      const Z1 = Z, z1 = z0, top = z0[0], lead = z0.map(v => v - top), doubtful = r => b.open || rush(r, q.t) > RUSH, look = async (Z, z, args) => found(await search(searchInput(q, e, Z, z, p), args));
      // A search from the likeliest beginnings; what does not join tells better ones, from its turns read forwards and backwards. -> { r, kept: joined and not doubtful }
      const round = async (args) => {
        Z = Z1; z0 = z1; let r = await look(Z1, lead, args);
        if (args !== ARGS.solve && r.best && (doubtful(r) || r.total - (r.alt_total === undefined ? -Infinity : r.alt_total) < CLEAR)) r = await look(Z1, lead, args = ARGS.solve);
        for (let again = 0; again < 3 && !r.best && r.free && r.free.length; again++) {
          const was = Z[0], next = retrace(e, b.A, r.free); if (again && next.Z[0].every((v, j) => v === was[j])) break;
          Z = next.Z.slice(0, 400); z0 = next.z0.slice(0, 400); say({ stage: 'again', solve: k });
          r = await look(Z, z0.map(v => v - z0[0]), args);
        }
        const from = z0[0]; let kept = r.best && !doubtful(r) ? r : null;
        for (let again = 0; again < 3 && !kept && r.backs && r.backs.length; again++) {
          const next = behind(e, b.A, r), was = r; say({ stage: 'again', solve: k });
          r = await look(next.Z, next.z0.map(v => v - from), args); Z = next.Z;
          if (r.best && rush(r, q.t) <= RUSH) { kept = r; break; }
          if (!r.best && was.best) r = was;
        }
        return { r, kept, Z, z0, wide: args === ARGS.solve };
      };
      // (most solves are found by a search a third as wide; one that leaves a doubt is looked for in full, and so is one that is not found by it)
      const had = await round(ARGS.quick);
      return had.kept || had.wide ? finish(had) : { later: async () => { const full = await round(ARGS.solve); return finish(full.r.best || !had.r.best ? full : had); } };
      // The film begins with the cube being turned: read from the solved cube backwards. -> r or null
      async function fromEnd() {
        const P2 = { ...p, mcost: FREE }, near = frames(q, -Infinity, E + 50), { backs: l = [] } = await search(searchInput(near, emission(near, P2), [], [], P2), ARGS.end);      // (what is seen while the cube is put down misleads) if (!l.length || !l[0].path.length) return null;
        return { best: l[0].path, state: l[0].state, total: l[0].total, alt_total: l[0].total - Math.min(LEAD - 1, l[1] ? l[0].total - l[1].total : LEAD), doubt: [], by: 'end' };      // (never sure)
      }
      function along(r) { const S = [Uint8Array.from(r.state)]; for (const [, m] of r.best) S.push(turned(S[S.length - 1], m)); return forced(scoreStates(e, S), S.length, FREE).total; };
      async function finish(got) {
        let r = got.r; const kept = got.kept; ({ Z, z0 } = got);
        if (b.open) {
          const fits = (y) => { retime(y, e); return (y.fit[1] - y.fit[0]) / Math.max(1, sum(e.w)) <= FIT; };
          if (r.best) { const good = fits(r) && !madeUp(r, e, q.t); if (good) halfway(r); if (!good || !real(r, q.t)) r.best = null; }
          // (joined with a cube of the beginning far ahead of any other: right, 23 whole solves from their first turn; what led by less was half wrong as often as not)
          if (!(kept && r.best && (r.alt_total === undefined || r.total - r.alt_total >= 4 * LEAD))) {
            const y = await fromEnd(); if (y && fits(y) && (!r.best || along(y) > along(r))) return ended(y);
            if (r.best) r.alt_total = Math.max(r.alt_total === undefined ? -Infinity : r.alt_total, r.total - LEAD + 1);      // (never sure)
          }
        }
        if (kept) r = kept; else if (r.best) r.alt_total = r.total;      // (joined by force: not sure at all)
        // (a certain beginning, and nothing found: a last try. Never sure: what it leaves out was not looked at)
        if (!r.best && held && sure) { const y = await look(Z1.slice(0, 1), [0], ARGS.last); if (y.best && !doubtful(y)) { r = y; r.alt_total = Math.max(r.alt_total === undefined ? -Infinity : r.alt_total, r.total - LEAD + 1); } }
        if (!r.best && table && !b.open) r = found(await search(searchInput(q, e, Z, lead, p, 1, habits(q, table)), ARGS.habits));
        if (r.best) retime(r, e);
        const invented = r.best && madeUp(r, e, q.t); if (invented) r.best = null;      // (by the times as they are in the film)
        if (r.best) halfway(r);
        const half = !!r.best && crossed(r.state); if (r.best && !real(r, q.t)) r.best = null;
        if (r.best && cutShort(q.t[r.best[r.best.length - 1][0]], E, q)) r.alt_total = Math.max(r.alt_total === undefined ? -Infinity : r.alt_total, r.total - LEAD + 1);      // (never sure)
        if (r.best && kept) astray(slips(r, e, q.t, p.mcost), e, q.t, p.mcost);
        if (r.best) r.best = played(r.state, r.best, q);
        const x = describe({ name: k, E, c: b.c, Z, r, t: q.t }); if (x.joined && x.turns.length < SHORTEST) x.margin = Math.min(x.margin, LEAD - 1);      // (never sure)
        const off = r.best && kept && x.margin >= LEAD ? oneOff(r, e, q.t) : -1;
        if (off >= 0) offBy(x, off, even(q.t[q.t.length - 1]));
        if (!x.joined && held && !invented) { const o = outline(q, E); if (o) { x.outline = o; x[sure ? 'start' : 'guess'] = Array.from(held, v => FACES[v]).join(''); } }
        return half ? { ...told(x, r), half: b.a } : told(x, r);
      }
      function ended(r) { r.best = played(r.state, r.best, q); if (isSolved(r.state) || r.best.length < 6) return told({ name: k, solved: E, still: b.c, joined: false }, { ...r, best: null }); halfway(r); return told({ ...describe({ name: k, E, c: b.c, Z, r, t: q.t }), short: (r.fit[1] - r.fit[0]) / Math.max(1, sum(e.w)) }, r); }
      function told(x, r) {
        const pic = x.joined ? join([frames(coarse, b.c - 1500, Math.min(E + 400, q.t.length ? q.t[0] - 1e-6 : Infinity)), q]) : null;
        say({ stage: 'read', solve: k, joined: x.joined, turns: x.joined ? words(x.turns.map(([f, n]) => f * 3 + n - 1)) : '', by: r.by || 'turns', pictures: r.fit });
        return { x, pic };
      }
    }
  }

  return {
    solves, unclear, FACES, MOVES, DEF, ARGS, P, SOLVED, EP, CP, HOLD, HANDF, frames, slice, join, solvedness, colors, ends, emission, outline, logos, cutEmission, scoreStates, bestPossible,
    collect, cubes, deduce, still, agrees, inspection, beginning, crossed, rush, madeUp, tooEarly, leftOver, cutShort, played, without, behind, likely, searchInput, reveal, retrace, canon, made, slips, astray, oneOff, offBy, found, forced, retime, unturned, proj, camera, nearest, closest, holds, nominal, handmap, habits, held, describe, addHolds, turned, words,
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmRead };
