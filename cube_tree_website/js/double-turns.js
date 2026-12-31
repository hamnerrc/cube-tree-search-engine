/**
 * Which way a half turn goes: U2 or U2', R2 or R2', by the finger or the wrist that does it in the time model. (In the algs of 3,000 solves written down by others R2 and L2
 * go that way in 95 of 100, U2 in 72; D2, F2 and B2 stay as they are, there the model is no better than that.) Only how moves are shown and copied;
 * everything that looks an alg up knows them as U2 and R2. Needs time-model.js (Rhythm.model() brings it).
 * In an alg, two hands, the middle turn of R' U' R' U' R' is written R3: pros write it so in 108 of 142 U perms, and next to never elsewhere.
 */
'use strict';

const DoubleTurns = (() => {
  const HALF = /^[URLrl]2$/, had = new Map(), lib = typeof module !== 'undefined' && module.exports, model = h => (lib ? require('./time-model.js').TimeModel : TimeModel).model(h);
  const ready = () => lib || typeof TimeModel !== 'undefined', other = t => (t.endsWith("'") ? t.slice(0, -1) : `${t}'`);
  // two hands: an index finger pulls (the right one U2, the left one U2'), a ring finger pushes under the cube (the left one D2, the right one D2'); a wrist turns up (R2) or down (R2')
  function two(toks, whole) {
    const r = model('2h').trace(toks.join(' '), !whole); if (!r) return null;
    return r.tokens.map(({ t, auf, fingers, lw, rw }) => {
      if (auf || !HALF.test(t)) return t;
      if (/[Rr]/.test(t)) return rw < 0 ? `${t}'` : t;
      if (/[Ll]/.test(t)) return lw > 0 ? `${t}'` : t;
      const f = (fingers || []).find(x => x.where === 'uflick' || x.where === 'dflick'); if (!f) return t;
      return (f.where === 'uflick') === (f.hand === 'L') ? `${t}'` : t;
    });
  }
  // one hand: only R2 can go two ways, from the thumb's side up or back; the cheapest way through the alg says which
  function one(toks) {
    const l = model('oh').ohSpec(toks).split(' ').map(Number), [regrip, rep, start, , n] = l, NF = 6, inf = Infinity; let at = 5;
    let v = new Array(18).fill(inf), back = []; v[6] = 0; v[0] = start; v[12] = start;
    for (let i = 0; i < n; i++) {
      const T = []; for (let c = l[at++]; c > 0; c--, at += 4) T.push(l.slice(at, at + 4)); if (!T.length) return null;
      const m = Math.min(...v), from = v.indexOf(m), w = v.slice(), src = v.map((_, s) => s); for (let g = 0; g < 3; g++) if (m + regrip < w[g * NF]) { w[g * NF] = m + regrip; src[g * NF] = from; }
      const out = new Array(18).fill(inf), b = [];
      for (let s = 0; s < 18; s++) if (w[s] < inf) for (const [f, a, z, c] of T) { if (a !== (s / NF | 0) - 1) continue; const d = (z + 1) * NF + f, x = w[s] + c + (f && s % NF === f ? rep : 0); if (x < out[d]) { out[d] = x; b[d] = [src[s], f]; } }
      v = out; back.push(b);
    }
    let s = v.indexOf(Math.min(...v)); const f = []; for (let i = n - 1; i >= 0; i--) { const b = back[i][s]; if (!b) return null; f[i] = b[1]; s = b[0]; }
    return toks.map((t, i) => (/^[Rr]2$/.test(t) && f[i] === 4 ? `${t}'` : t));
  }
  const MIRROR = { R: 'L', L: 'R', r: 'l', l: 'r' }, mirrored = t => { const c = MIRROR[t[0]] || t[0], e = t.slice(1); return t[0] === 'M' || t[0] === 'x' || e === '2' ? c + e : c + (e.startsWith('3') ? '3' : '') + (e.endsWith("'") ? '' : "'"); };
  /** toks: an alg or a step; hand: '2h', 'oh', or with m the other hand; whole: turns of the top before and after count too. -> the same moves, each half turn the way it goes */
  function of(toks, hand = '2h', whole = false) {
    if (!ready() || !toks.some(t => HALF.test(t))) return toks;
    const key = `${hand}${whole ? '+' : ''} ${toks.join(' ')}`; if (had.has(key)) return had.get(key);
    const left = /m$/.test(hand); let r = null;
    try { const t = left ? toks.map(mirrored) : toks; r = /^oh/.test(hand) ? one(t) : two(t, whole); } catch (e) { r = null; }
    r = r && r.length === toks.length ? toks.map((t, i) => (HALF.test(t) && r[i].endsWith("'") !== left ? `${t}'` : t)) : toks;
    if (left && /^oh/.test(hand)) r = r.map((t, i) => (/^[Ll]/.test(t) ? t : toks[i]));
    if (had.size > 20000) had.clear(); had.set(key, r); return r;
  }
  const RUN = "R' U' R' U' R'".split(' ');
  /** an alg as it is shown: its half turns the way they go, and the long turn of that run (not for steps and films: a typed R3 is timed as a move of its own) */
  function shown(toks, hand = '2h') {
    if (/^oh/.test(hand)) return of(toks, hand);
    const left = /m$/.test(hand), run = left ? RUN.map(mirrored) : RUN; let l = toks;
    for (let i = 0; i + run.length <= toks.length; i++) if (run.every((t, k) => l[i + k] === t)) { if (l === toks) l = toks.slice(); l[i + 2] = left ? "L3'" : 'R3'; }
    return of(l, hand);   // (the long turn first: it can change which way the half turns go)
  }
  const text = (alg, hand) => shown(alg.split(' ').filter(Boolean), hand).join(' ');
  /** the turns of the top around an alg, as they are turned with it: [before, after] */
  function around(pre, alg, post, hand) { const l = of([pre, ...alg.split(' '), post].filter(Boolean), hand, true); return [pre ? l[0] : '', post ? l[l.length - 1] : '']; }
  return { of, shown, text, around, ready };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { DoubleTurns };
