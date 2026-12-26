/**
 * How hands turn: the time of every move of an alg or a whole solve, and the stops between the steps, for a cube that plays
 * like them (CubePlayer.rhythm). From the time model; the sum is the time shown.
 */
'use strict';

const Rhythm = (() => {
  // pages that show no estimated times get the model when a cube is first played
  let loading = null;
  const model = () => (typeof TimeModel !== 'undefined' ? Promise.resolve() : loading || (loading = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'js/time-model.js?v=29972036';
    s.onload = ok;
    s.onerror = () => { loading = null; s.remove(); no(new Error('time model')); };
    document.head.appendChild(s);
  })));

  // a move takes what the alg takes longer with it than without: a regrip shows before the move that needs it. Never nothing, so that the eye can follow.
  const LEAST = 0.03;
  function moves(toks, hand, alg) {
    let before = 0;
    return toks.map((_, k) => {
      const all = TimeModel.seconds(toks.slice(0, k + 1).join(' '), hand, alg), t = all === null ? LEAST : Math.max(LEAST, all - before);
      before = all === null ? before + LEAST : Math.max(before, all);
      return t;
    });
  }
  const scaled = (list, seconds) => { const sum = list.reduce((a, b) => a + b, 0); return list.map(t => (sum ? 1000 * t * seconds / sum : 0)); };
  const split = text => text.split(' ').filter(Boolean);
  // ('2hm', 'ohm': the other hand. The model has the usual one, so it is given the mirrored moves.)
  const usual = (toks, hand) => (hand[2] === 'm' ? split(AlgTools.mirrorAlg(toks.join(' '))) : toks);
  /**
   * Turns that follow each other without a stop: [{ moves, seconds, found }], each the text of some moves and the time they are said to take (none: the
   * model's, times factor); found: not an alg known by heart. [{ wait, ms }] a move, or null without the model.
   */
  function turns(parts, hand, factor = 1) {
    if (typeof TimeModel === 'undefined') return null;
    return parts.flatMap(({ moves: m, seconds, found }) => {
      const toks = usual(split(m || ''), hand);
      if (!toks.length) return [];
      const list = moves(toks, hand.slice(0, 2), !found);
      return scaled(list, seconds || factor * list.reduce((a, b) => a + b, 0)).map(ms => ({ wait: 0, ms }));
    });
  }
  /**
   * A whole solve: steps [{ moves, label }] and sets as SolveTime.of has them; factor: how much slower than the fastest solver.
   * One entry for each move of all steps, or null when a step cannot be timed. What is seen while the step before is turned makes the step itself shorter.
   */
  const ROTATION = /^[xyz]/, TURNED = 150;
  function solve(steps, sets, hand, factor = 1) {
    // (how the cube is held before the first turn belongs to the inspection)
    const held = [], list = steps.map(s => ({ label: s.label, toks: usual(split(s.moves), hand) })), h = hand.slice(0, 2);
    for (const s of list) { while (s.toks.length && ROTATION.test(s.toks[0])) { s.toks.shift(); held.push({ wait: 0, ms: TURNED }); } if (s.toks.length) break; }
    const T = SolveTime.of(list.map(s => ({ label: s.label, moves: s.toks.join(' ') })), sets, h);
    if (!T) return null;
    return held.concat(list.flatMap(({ toks, label }, i) => {
      if (!toks.length) return [];
      const wait = Math.max(0, T.waits[i]), turn = Math.max(0.02 * toks.length, T.turns[i] + Math.min(0, T.waits[i]));
      return scaled(moves(toks, h, !!SolveTime.setOf(label, sets)), turn * factor).map((ms, k) => ({ wait: k ? 0 : 1000 * wait * factor, ms }));
    }));
  }
  const written = text => String(text).split('\n').map(l => l.replace(/\/\/.*$/, '').split(/[\s()[\],.…]+/).filter(Boolean)), sideTurns = t => (/^[MES]/.test(t) ? 2 : 1);
  /**
   * When each turn of a filmed solve was made, for its text as it stands now: at: film.at, the ms of every turn of each line of the text it came with (a slice counts as two), was: that text, if it was changed since.
   * What still stands there keeps its moment; what was changed gets the moments of what stood in its place. -> [[ms]] for each line with turns
   */
  function times(text, at, was = text) {
    const T = (at || []).flat(); if (!T.length) return null;
    const units = lines => lines.flatMap(l => l.filter(t => !ROTATION.test(t)).flatMap(t => Array(sideTurns(t)).fill(t.replace(/2'$/, '2')))), lines = written(text), now = units(lines); let old = units(written(was)); if (old.length !== T.length) old = [];
    const n = now.length, m = old.length, best = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), out = new Array(n);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) best[i][j] = now[i] === old[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
    // (another solution altogether: the video says nothing of it)
    if (Math.min(n, m) > 9 && best[0][0] < 0.5 * Math.min(n, m)) return null;
    // (new turns a to b in the place of the old ones c to d)
    const fill = (a, b, c, d) => { const k = b - a, had = T.slice(c, d), lo = c ? T[c - 1] : null, hi = d < T.length ? T[d] : null; for (let i = 0; i < k; i++) out[a + i] = had.length === k ? had[i] : had.length > 1 && k > 1 ? had[0] + (had[had.length - 1] - had[0]) * i / (k - 1) : had.length ? had[0] : lo === null ? hi - TURN * (k - i) : hi === null ? lo + TURN * (i + 1) : lo + (hi - lo) * (i + 1) / (k + 1); };
    let i = 0, j = 0, a = 0, c = 0; if (!m) fill(0, n, 0, T.length);
    else { while (i < n && j < m) { if (now[i] === old[j] && best[i][j] === best[i + 1][j + 1] + 1) { fill(a, i, c, j); out[i] = T[j]; a = ++i; c = ++j; } else if (best[i + 1][j] >= best[i][j + 1]) i++; else j++; } fill(a, n, c, m); }
    let k = 0; return lines.map(l => l.reduce((x, t) => x + (ROTATION.test(t) ? 0 : sideTurns(t)), 0)).filter(Boolean).map(x => out.slice(k, k += x));
  }
  /** A filmed solve as it was turned: one entry for each move of the text; null without moments. */
  const TURN = 130;
  function filmed(text, at, was) {
    const rows = times(text, at, was), out = []; if (!rows) return null; const all = rows.flat(); let k = 0, last = null, held = 0;
    for (const t of written(text).flat()) {
      if (ROTATION.test(t)) { held++; continue; }
      k += sideTurns(t); const gap = last === null ? null : Math.max(0, all[k - 1] - last), ms = gap === null ? TURN : Math.min(gap, TURN), spun = held, spin = gap === null ? TURN : (gap - ms) / Math.max(1, held);
      // (the cube is turned over in the time before the turn)
      for (; held; held--) out.push(gap === null ? { wait: 0, ms: TURN } : { wait: Math.max(0, spin - TURN), ms: Math.min(spin, TURN) });
      out.push({ wait: gap === null || spun ? 0 : gap - ms, ms }); last = all[k - 1];
    }
    for (; held; held--) out.push({ wait: 0, ms: TURN });
    out.whole = true;      // (what was taken back was turned all the same)
    return out;
  }
  const total = list => list.reduce((a, { wait, ms }) => a + wait + ms, 0) / 1000;
  return { model, turns, solve, times, filmed, total };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Rhythm };
