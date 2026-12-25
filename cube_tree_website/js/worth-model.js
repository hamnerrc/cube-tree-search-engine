/**
 * What the last slot and the last layer take on average, for a solver who knows certain algs and does at each point what is fastest for them.
 * The difference between two lots of known algs is what learning saves. Data: data/algs/worth-ll.json, worth-ls.json (research/tools/worth.js, where the
 * model is described); seconds of the fastest solver, which Pace turns into a solver's own. No page here, and no names of cases: cases are numbers.
 */
'use strict';

const WorthModel = (() => {
  // arrays of small numbers as text: one or two characters a number
  const B = 92, FIRST = 35;
  const pack1 = l => String.fromCharCode(...l.map((v) => { if (!(v >= 0 && v < B)) throw new Error(`pack1: ${v}`); return FIRST + v; }));
  const pack2 = l => l.map((v) => { if (!(v >= 0 && v < B * B)) throw new Error(`pack2: ${v}`); return String.fromCharCode(FIRST + Math.floor(v / B), FIRST + v % B); }).join('');
  const read1 = s => Uint8Array.from(s, c => c.charCodeAt(0) - FIRST);
  const read2 = s => { const o = new Uint16Array(s.length / 2); for (let i = 0; i < o.length; i++) o[i] = (s.charCodeAt(2 * i) - FIRST) * B + s.charCodeAt(2 * i + 1) - FIRST; return o; };
  const seconds = s => Float64Array.from(read2(s), v => v / 1000);
  const KINDS = ['oll', 'pll', 'ollcp', 'full', 'cll', 'ell', 'zbls', 'ols'];

  /**
   * ll, ls: the two files (ls may be null: the last layer alone, whatever comes before it at random); hand: '2h' or 'oh';
   * start: 'pair': any last slot, 'eo': one with every edge oriented (ZZ, Petrus ...), 'ap': edges oriented and corners placed (YruRU, 2GR);
   * c: other prices than the hand's own (see ll.hands[hand].c)
   */
  function make(ll, ls, hand, { start = 'pair', c: other = {} } = {}) {
    const H = ll.hands[hand], C = { lead: 0, ...H.c, ...other };   // (lead: the share of last pairs done so that the edges come out good, without an alg for it)
    // ---- the last layer: x a position (as in 1LLL; the 21 PLLs and the solved one last), k its corners with the edges' flips (OLLCP; then corners placed), o its OLL (57: oriented)
    const xw = read1(ll.x.w), xk = read2(ll.x.k), ko = read1(ll.k.o), oe = read1(ll.o.e), nx = xw.length, nk = ko.length, no = oe.length, ORIENTED = no - 1, SKIP = 21, PLL0 = nx - 22;
    const kx = Array.from({ length: nk }, () => []), ok = Array.from({ length: no }, () => []);
    for (let x = 0; x < nx; x++) kx[xk[x]].push(x);
    for (let k = 0; k < nk; k++) ok[ko[k]].push(k);
    const tx = seconds(H.x), tk = seconds(H.k), to = seconds(H.o), tp = seconds(H.p), tp2 = seconds(H.p2), after = read1(H.xp), more = H.xps, tcl = seconds(H.cl), cl = read1(ll.k.cl), ce = read1(H.ce), ells = ll.ell, tel = seconds(H.el);
    const kw = kx.map(l => l.reduce((a, x) => a + xw[x], 0)), ow = ok.map(l => l.reduce((a, k) => a + kw[k], 0));
    const placed = ll.placed;            // the k's with oriented edges whose corners two generators leave in place
    // ---- the last slot: z a pair with the edges' flips (ZBLS, then the pair in place with its edges good), q with the corners' twists as well (VLS, HLS, OLS)
    const zw = ls ? Float64Array.from(ls.z.w, v => v / ls.z.all) : null, zp = ls && read1(ls.z.p), nz = ls ? zw.length : 0, L = ls && ls.hands[hand], tz = ls && seconds(L.z), tpair = ls && seconds(L.p), ze = ls && L.ze;
    const zeo = ls && read1(ls.z.eo), np = ls ? tpair.length : 0, pz = Array.from({ length: np }, () => []);
    for (let z = 0; z < nz; z++) pz[zp[z]].push(z);
    const nq = ls ? ls.q.n : 0, qz = ls && read2(ls.q.z), qw = ls && read1(ls.q.w), tq = ls && seconds(L.q), qo = ls && read1(L.qo), qb = ls && read1(L.qb), zq = Array.from({ length: nz }, () => []), zqw = new Float64Array(nz);
    for (let q = 0; q < nq; q++) { zq[qz[q]].push(q); zqw[qz[q]] += qw[q]; }
    // the first part of a pair's alg, and then an alg for the pair to be inserted: via: the position there (+ 1), its seconds by pair or by position with the edges
    const via = new Uint16Array(nq), vt = ls && seconds(start === 'eo' ? L.ve.z : L.v.t); if (ls && start === 'eo') { const l = read2(L.ve.q); for (let i = 0; i < l.length; i += 2) via[l[i]] = l[i + 1]; } else if (ls) via.set(read2(L.v.q));

    const F = C.factor;
    // what the solver knows: a mark for each case of each kind
    const none = () => ({ oll: new Uint8Array(no), pll: new Uint8Array(22), ollcp: new Uint8Array(nk), full: new Uint8Array(nx), cll: new Uint8Array(42), ell: new Uint8Array(tel.length), zbls: new Uint8Array(nz), ols: new Uint8Array(nq) });
    const copy = K => Object.fromEntries(KINDS.map(n => [n, K[n].slice()]));

    // a permutation left over: by its PLL, or in two looks; seen: it came out of an alg, during which it is partly seen
    function perm(K, p, seen) {
      if (p === SKIP) return F * tp[SKIP];
      return K.pll[p] ? (seen ? C.pll : C.pll0) + F * tp[p] : F * tp2[p] + (ll.p.looks[p] > 1 ? C.cpll : 0) + C.epll - (seen ? 0 : C.pll - C.pll0);
    }
    const permAfter = (K, x) => { const l = more[x]; if (!l) return perm(K, after[x], true); let s = 0; for (const p of l) s += perm(K, p, true); return s / l.length; };
    const ewell = (K, e) => { let s = 0, w = 0; for (const i of ells[e]) { if (!K.ell[i]) return Infinity; s += ll.ellW[i] * (F * tel[i] + C.ell); w += ll.ellW[i]; } return s / w; };

    // What seeing more is worth. The solver looks for the cases that save the most and does as usual in all others: the look costs its bits (the entropy of what is told apart).
    // l: [weight, seconds saved in this case]; all: the weight of every case together. Returns weight x seconds.
    function gain(l, all, price) {
      const u = l.filter(c => c[1] > 1e-9).sort((a, b) => b[1] - a[1]); let best = 0, saved = 0, told = 0, rest = all;
      for (const [w, s] of u) { saved += w * s; told += w * Math.log2(all / w); rest -= w; const v = saved - price * (told + (rest > 1e-9 ? rest * Math.log2(all / rest) : 0)); if (v > best) best = v; }
      return best;
    }
    /**
     * The last layer from each OLL: { by: seconds for each OLL (57: oriented, a PLL is left), pll: seconds of a random PLL after an alg }.
     * from, shapes: an earlier answer of which only these OLLs have changed.
     */
    function lastLayer(K, from, shapes) {
      const by = from ? from.by.slice() : new Float64Array(no), ePLL = from ? from.pll : pllAfter(K), E = [0, 1, 2, 3].map(e => (e ? ewell(K, e) : F * H.ep + C.epll * 11 / 12));
      // shapes with the edges oriented first: the others may go there in two looks
      for (const o of from ? (shapes.some(o => !oe[o]) ? ORDER : shapes) : [ORIENTED, ...ORDER]) by[o] = shape(K, o, by, ePLL, E);
      return { by, pll: ePLL };
    }
    function shape(K, o, by, ePLL, E) {
      const l = ok[o];
      if (o === ORIENTED) { let s = 0; for (const k of l) for (const x of kx[k]) s += xw[x] * perm(K, x - PLL0, false); return s / ow[o]; }
      // the known ways for the whole shape: its OLL, or the edges first and then on
      const two = oe[o] ? C.eoll + F * H.eoll[oe[o]] + H.oe[o].reduce((a, p) => a + (p === ORIENTED ? ePLL : by[p] + C.second), 0) / H.oe[o].length : Infinity;
      const one = K.oll[o] ? C.oll + F * to[o] : Infinity, left = x => one + permAfter(K, x), kone = k => { if (one === Infinity) return one; let s = 0; for (const x of kx[k]) s += xw[x] * left(x); return s / kw[k]; };
      const ones = l.map(kone), all = l.reduce((a, k, i) => a + kw[k] * ones[i], 0) / ow[o], plain = Math.min(all, two), better = [];
      l.forEach((k, i) => {
        // with the corners seen: an alg for them, then for the edges too
        let c = K.ollcp[k] ? C.oll + (oe[o] ? C.big : 0) + F * tk[k] + F * H.ep + C.epll * 11 / 12 : Infinity;
        if (K.cll[cl[k]]) c = Math.min(c, C.cll + F * tcl[cl[k]] + E[ce[k]]);
        const b = Math.min(ones[i], two, c), m = [];
        for (const x of kx[k]) if (K.full[x]) m.push([xw[x], (b === ones[i] ? left(x) : b) - C.oll - C.big - F * tx[x]]);
        const s = (plain === all ? ones[i] : two) - b + (m.length ? gain(m, kw[k], C.look) / kw[k] : 0); if (s > 1e-9) better.push([kw[k], s]);
      });
      return plain - (better.length ? gain(better, ow[o], C.look) / ow[o] : 0);
    }
    const ORDER = [...ll.o.oriented, ...[...Array(no).keys()].filter(o => oe[o])];
    // a random PLL, after an alg that oriented the layer
    const plls = (() => { const w = new Float64Array(22); for (const k of ok[ORIENTED]) for (const x of kx[k]) w[x - PLL0] += xw[x]; const n = w.reduce((a, b) => a + b, 0); return w.map(v => v / n); })();
    const pllAfter = K => plls.reduce((a, w, p) => a + w * perm(K, p, true), 0);

    // the average last layer by its edges: oriented, two flipped side by side, opposite, all four
    const eow = [0, 0, 0, 0]; for (let o = 0; o < no; o++) eow[oe[o]] += ow[o];
    const byEdges = by => { const s = [0, 0, 0, 0]; for (let o = 0; o < no; o++) s[oe[o]] += ow[o] * by[o]; return s.map((v, e) => v / eow[e]); };

    /** Seconds for the last slot and the last layer (each pair by how often it comes); T: lastLayer(K); onlyPair: the part of one pair */
    function lastSlot(K, T, onlyPair) {
      const E = byEdges(T.by), eo = start === 'eo'; let sum = 0;
      for (let p = 0; p < np; p++) {
        if (onlyPair !== undefined && p !== onlyPair) continue;
        const free = p === np - 1, better = []; let a = 0, w = 0;      // (the last one: the pair is in place already)
        for (const z of pz[p]) {
          if (eo && !zeo[z]) continue;
          // the pair alone, then whatever last layer it leaves; or with the edges seen, one alg for both
          const pair = free ? 0 : C.pair + F * (eo ? tz[z] : tpair[p]), v = pair + (eo ? E[0] : (1 - C.lead) * ze[z].reduce((s, n, e) => s + n * E[e], 0) / 4 + C.lead * E[0]), alg = K.zbls[z] ? C.pair + C.slot + C.bigSlot + F * tz[z] : Infinity, b = Math.min(v, alg + E[0]); w += zw[z]; a += zw[z] * v;
          let s = v - b;
          if (known(K, z)) {
            // and with the corners seen, one for all three
            const m = [], after = eo ? qb : qo;
            for (const q of zq[z]) { const x = pair + T.by[after[q]], y = alg + T.by[qb[q]], j = via[q], first = j && K.ols[j - 1] ? vt[eo ? z : p] + tq[j - 1] : Infinity, c = C.pair + C.slot + C.bigSlot + F * Math.min(K.ols[q] ? tq[q] : Infinity, first) + T.pll; m.push([qw[q], (b === v ? x : y) - Math.min(x, y, c)]); }
            s += gain(m, zqw[z], C.look) / zqw[z];
          }
          if (s > 1e-9) better.push([zw[z], s]);
        }
        sum += a - gain(better, w, eo ? 0 : C.edge);
      }
      return sum;
    }
    const known = (K, z) => { for (const q of zq[z]) if (K.ols[q] || (via[q] && K.ols[via[q] - 1])) return true; return false; };
    const share = ls && start === 'eo' ? (() => { let s = 0; for (let z = 0; z < nz; z++) if (zeo[z]) s += zw[z]; return s; })() : 1;
    function total(K, T = lastLayer(K)) {
      if (start === 'ap') { let s = 0, w = 0; for (const [k, v] of placedOnly(K)) { s += kw[k] * v; w += kw[k]; } return s / w; }
      return ls ? lastSlot(K, T) / share : T.by.reduce((a, v, o) => a + (start === 'pair' || !oe[o] ? ow[o] * v : 0), 0) / (start === 'pair' ? ow.reduce((a, b) => a + b, 0) : eow[0]);
    }
    // the last layer of the methods that place the corners before: one case of corners a shape
    function placedOnly(K) {
      return placed.map((k) => {
        const o = ko[k]; if (o === ORIENTED) return [k, kx[k].reduce((s, x) => s + xw[x] * perm(K, x - PLL0, false), 0) / kw[k]];
        const one = C.oll + F * to[o], m = []; let s = 0;
        for (const x of kx[k]) { const v = one + permAfter(K, x); s += xw[x] * v; if (K.full[x]) m.push([xw[x], v - C.oll - C.big - F * tx[x]]); }
        return [k, (s - gain(m, kw[k], C.look)) / kw[k]];
      });
    }
    return { C, H, none, copy, lastLayer, lastSlot, total, perm, permAfter, byEdges, share, pllAfter, gain, n: { x: nx, k: nk, o: no, z: nz, q: nq, p: np }, kx, ok, xk, ko, oe, xw, kw, ow, eow, zw, zp, zeo, pz, zq, qz, qw, zqw, tx, tk, to, tp, tz, tq, tpair, qo, qb, via, vt, ze, cl, ce, placed, start };
  }
  return { make, pack1, pack2, read1, read2, KINDS };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { WorthModel };
