/**
 * The problems of the Train page: scrambles (random, of a chosen difficulty, or the day's), which holds a solver's cross colours
 * allow, what a typed solution says, which case comes next, and the history. No page here: train-ui.js has that.
 */
'use strict';

const Train = (() => {
  const HISTORY_MAX = 2000;
  const COLOUR = { white: 'W', yellow: 'Y', green: 'G', blue: 'B', red: 'R', orange: 'O' };
  // the colour at the bottom when the cube is held like this (scrambles start with white on top, green in front)
  const bottomOf = hold => applyAlgorithm(SOLVED_FACELETS, hold)[31];
  // a step's holds that have one of the solver's colours at the bottom; all of them if none does
  function holdsFor(holds, colours) {
    const want = (colours || []).map(c => COLOUR[c]).filter(Boolean), ok = want.length ? holds.filter(h => want.includes(bottomOf(h))) : [];
    return ok.length ? ok : holds;
  }
  // random numbers from a text: the same for everybody
  function seeded(text) {
    let h = 1779033703 ^ text.length;
    for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const scramble = rand => RandomStateScramble.generate(rand).scramble;
  const daily = (step, day = dayOf()) => scramble(seeded(`cubetree ${step} ${day}`));
  // of a few random scrambles, by the seconds of their best solution: the quickest, the middle one, the slowest
  const DRAWS = { any: 1, easy: 3, medium: 3, hard: 3 };
  function pick(level, list) {
    const l = list.slice().sort((a, b) => a.seconds - b.seconds);
    return level === 'easy' ? l[0] : level === 'hard' ? l[l.length - 1] : l[l.length >> 1];
  }
  // a typed solution: turns before the first move are the hold. { hold, moves } or { bad: the token that is no move }
  function parse(text) {
    const toks = AlgTools.clean(text.replace(/\/\/.*$/gm, ' ').replace(/[()[\],]/g, ' ')).filter(Boolean);
    const bad = toks.find(t => !isMoveToken(t));
    if (bad) return { bad };
    let n = 0;
    while (n < toks.length && /^[xyz]/.test(toks[n])) n++;
    return { hold: toks.slice(0, n).join(' '), moves: toks.slice(n).join(' ') };
  }
  // the next case: missed ones come back after a few others, the rest at random, seldom seen ones more often
  function nextCase(ids, stats, recent, rand = Math.random) {
    const fresh = ids.filter(id => !recent.slice(-Math.min(3, ids.length - 1)).includes(id)), pool = fresh.length ? fresh : ids;
    const weight = (id) => { const s = stats[id]; return !s ? 2 : (s.last === 0 ? 6 : 1) + 2 * (s.missed / Math.max(1, s.seen)); };
    let x = rand() * pool.reduce((n, id) => n + weight(id), 0);
    for (const id of pool) { x -= weight(id); if (x < 0) return id; }
    return pool[pool.length - 1];
  }
  function store(storage, key) {
    let d = null;
    try { d = JSON.parse(storage.getItem(key) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = {};
    d = { steps: d.steps || [], cases: d.cases || {}, prefs: d.prefs || {} };
    const save = () => { try { storage.setItem(key, JSON.stringify(d)); } catch (e) { /* full: kept until the page closes */ } };
    return {
      data: d,
      pref(k, v) { if (v === undefined) return d.prefs[k]; d.prefs[k] = v; save(); return v; },
      addStep(r) { d.steps.push(r); if (d.steps.length > HISTORY_MAX) d.steps.splice(0, d.steps.length - HISTORY_MAX); save(); },
      addCase(id, ok) { const s = d.cases[id] || { seen: 0, missed: 0, last: 1 }; s.seen++; if (!ok) s.missed++; s.last = ok ? 1 : 0; d.cases[id] = s; save(); },
    };
  }
  // seconds lost against the best, the last n answers of a step
  function lately(steps, step, hand, n = 10) {
    const l = steps.filter(r => r.step === step && r.hand === hand && r.own !== null).slice(-n);
    return l.length ? { n: l.length, lost: l.reduce((s, r) => s + Math.max(0, r.own - r.best), 0) / l.length } : null;
  }
  return { bottomOf, holdsFor, seeded, dayOf, scramble, daily, DRAWS, pick, parse, nextCase, store, lately };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Train };
