/**
 * The problems of the Train page: scrambles (random, of a chosen difficulty, or the day's), which holds a solver's cross colours
 * allow, what a typed solution says, which case comes next, and the history. No page here: drill-steps.js has that.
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
  // the same, made in the worker
  const dailyLater = (step, day = dayOf()) => Scrambles.to(RandomStateScramble.cubieToFacelets(RandomStateScramble.randomCubie(seeded(`cubetree ${step} ${day}`))));
  // of a few random scrambles, by the seconds of their best solution: the quickest, the middle one, the slowest
  const DRAWS = { any: 1, easy: 3, medium: 3, hard: 3 };
  function pick(level, list) {
    const l = list.slice().sort((a, b) => a.seconds - b.seconds);
    return level === 'easy' ? l[0] : level === 'hard' ? l[l.length - 1] : l[l.length >> 1];
  }
  // ---- a step after the first: the step before it is done, the rest of the cube is random. before, step: StepGoals' goals of the two
  const EDGES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'], CORNERS = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'];
  const inverse = alg => alg.split(' ').filter(Boolean).reverse().map(t => (t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : `${t}'`)).join(' ');
  function shuffled(names, solved, turns, rand) {
    const at = names.map((_, i) => i), free = at.filter(i => !solved.includes(names[i])), to = free.slice(), o = names.map(() => 0);
    for (let i = to.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [to[i], to[j]] = [to[j], to[i]]; }
    let sum = 0;
    free.forEach((p, i) => { at[p] = to[i]; if (i < free.length - 1) sum += o[p] = Math.floor(rand() * turns); else o[p] = (turns - (sum % turns)) % turns; });
    let odd = 0;
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) odd ^= at[j] < at[i] ? 1 : 0;
    return { at, o, odd, free };
  }
  const swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
  const position = (...a) => { const { face, hold } = place(...a); return { scramble: RandomStateScramble.scrambleTo(face), hold }; };
  const positionLater = (...a) => { const { face, hold } = place(...a); return Scrambles.to(face).then(scramble => ({ scramble, hold })); };
  // { face, hold }: the position as a scramble leads to it, and the turn of the cube after it
  function place(before, step, hold = '', rand = Math.random) {
    for (;;) {
      const goal = before[Math.floor(rand() * before.length)], mod = goal.mods[Math.floor(rand() * goal.mods.length)];
      const e = shuffled(EDGES, goal.solve, 2, rand), c = shuffled(CORNERS, goal.solve, 3, rand);
      // (a free x: the middle slice may be turned, the blocks stay where they are; free y and z too: the centres sit any way round, and an odd turn of them takes two pieces more that are swapped)
      const w = StepGoals.whole(mod), any = /[yz]/.test(w), slice = any ? '' : w.replace('x', 'M'), off = x => (any ? centred(x, w) : applyAlgorithm(x, slice));
      if ((e.odd !== c.odd) !== (any && w.split(' ').filter(t => !/2/.test(t)).length % 2 === 1)) { if (e.free.length > 1) swap(e.at, e.free[0], e.free[1]); else if (c.free.length > 1) swap(c.at, c.free[0], c.free[1]); else continue; }
      const f = applyAlgorithm(RandomStateScramble.cubieToFacelets({ cp: c.at, co: c.o, ep: e.at, eo: e.o }), inverse(mod.slice(w.length).trim())), g = off(f);
      // (done where it was put: with the corners' condition another block may be done by chance while this one is not)
      if (!StepGoals.met(goal, g, true).length || !StepGoals.met(goal, g).some(v => !StepGoals.held(v)) || step.some(x => StepGoals.met(x, g, true).length)) continue;
      return faceOf(f, hold, off);
    }
  }
  // a position with white on top and green in front, and the turn of the whole cube after it; hold: how the solver has it
  const centred = (f, turn) => { const t = applyAlgorithm(f, turn); return [...f].map((x, i) => (i % 9 === 4 ? t[i] : x)).join(''); };
  function faceOf(f, hold, off = x => x) {
    const colours = applyAlgorithm(SOLVED_FACELETS, hold), face = [...f].map((x) => { let k = 0; while (SOLVED_FACELETS[9 * k + 4] !== x) k++; return colours[9 * k + 4]; }).join(''), held = off(face);
    for (const r of StepGoals.ROTATIONS) {
      const g = applyAlgorithm(held, r);
      if ([0, 1, 2, 3, 4, 5].some(k => g[9 * k + 4] !== SOLVED_FACELETS[9 * k + 4])) continue;
      return { face: g, hold: StepGoals.rotation(inverse(r)) };
    }
    return null;
  }
  // an answer that is another one with a turn more at its end says nothing new
  function distinct(list) {
    const have = new Map(list.map(x => [`${x.hold}|${x.moves}`, x.score || 0]));
    return list.filter((x) => { const short = have.get(`${x.hold}|${x.moves.split(' ').slice(0, -1).join(' ')}`); return short === undefined || short > (x.score || 0); });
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
  // What was trained: { steps, prefs }. What was taken out of this sitting is kept beside it (`out`) until the sitting is over: a pause of an hour.
  // Look-ahead keeps its level in prefs, and the answers of the sitting with the level before them (`ahead`, for each hand)
  const SITTING = 3600e3, TRIES = 3, idOf = r => [r.t, r.step, r.hand].join('|');
  function store(storage, key) {
    let d = null, text = null;
    const read = (t) => { let x = null; try { x = JSON.parse(t || 'null'); } catch (e) { x = null; } if (!x || typeof x !== 'object') x = {}; return { steps: x.steps || [], prefs: x.prefs || {}, out: x.out || [], ahead: x.ahead || {} }; };
    const item = () => { try { return storage.getItem(key); } catch (e) { return null; } };
    d = read(text = item());
    // (written by another tab meanwhile)
    const fresh = () => { const t = item(); if (t === text || !t) return false; text = t; Object.assign(d, read(t)); return true; };
    const save = () => { try { const { out, ahead, ...x } = d, t = JSON.stringify({ ...x, ...(out.length ? { out } : {}), ...(Object.keys(ahead).length ? { ahead } : {}) }); storage.setItem(key, t); text = t; } catch (e) { if (typeof Records !== 'undefined' && Records.here) Records.here.lost('store.full'); /* kept until the page closes */ } };
    const byTime = (a, b) => a.t - b.t, tried = (k, n) => { if (n) d.prefs.tries = { ...d.prefs.tries, [k]: n }; };
    // the end of a list of { t }, back to the last long pause
    function sitting(l, now) { let i = l.length, t = now; while (i && t - l[i - 1].t <= SITTING) t = l[--i].t; return l.slice(i); }
    const steps = () => { const l = [...d.steps.slice(-500), ...d.out].sort(byTime); return sitting(l, l.length ? l[l.length - 1].t : 0); };
    const tidy = (now) => { const l = steps(); if (d.out.length && (!l.length || now - l[l.length - 1].t > SITTING)) { d.out = []; return true; } const left = d.out.filter(r => l.includes(r)), less = left.length < d.out.length; d.out = left; return less; };
    const level = hand => (d.prefs.ahead || {})[hand] || { dark: 0, last: [] }, setLevel = (hand, x) => { d.prefs.ahead = { ...d.prefs.ahead, [hand]: x }; }, answers = hand => (d.ahead[hand] || { acts: [] }).acts;
    // (hand: '2h', 'oh', and '2h cross', 'oh cross' for the pair followed through a cross)
    const nextOf = (hand, x, ok) => (/cross$/.test(hand) ? Ahead.next(x, ok, Ahead.TOP) : Ahead.next(x, ok));
    const again = (hand) => { const { from, acts } = d.ahead[hand]; setLevel(hand, acts.reduce((x, a) => (a.out ? x : nextOf(hand, x, a.ok)), from)); };
    const change = (hand, ids, x) => { fresh(); const l = answers(hand).filter(a => ids.includes(String(a.t))); if (!l.length) return false; for (const a of l) { delete a.out; delete a.try; Object.assign(a, x); } again(hand); save(); return true; };
    return {
      data: d,
      pref(k, v) { if (v === undefined) return d.prefs[k]; fresh(); d.prefs[k] = v; save(); return v; },
      fresh,
      // which of the first tries the next one is (1 to 3), 0: they are over, or the drill was used before
      trying(k) { const n = (d.prefs.tries || {})[k]; return n === undefined ? ((k === 'ahead' ? Object.keys(d.prefs.ahead || {}).length : d.steps.length) ? 0 : 1) : n < TRIES ? n + 1 : 0; },
      // a step that was turned or answered, also once more when the answer changed: found by its time. try: one of the first, it does not count
      addStep(r, n = 0) {
        fresh(); tidy(r.t);
        const at = l => (r.t ? l.findIndex(x => idOf(x) === idOf(r)) : -1), i = at(d.steps), k = at(d.out);
        if (i >= 0) d.steps[i] = r; else if (k >= 0) d.out[k] = { ...r, ...(d.out[k].try ? { try: 1 } : {}) }; else if (n) { d.out.push({ ...r, try: 1 }); tried('steps', n); } else { d.steps.push(r); if (d.steps.length > HISTORY_MAX) d.steps.splice(0, d.steps.length - HISTORY_MAX); }
        save();
        return idOf(r);
      },
      // ---- this sitting, the newest first: [{ id, ...the record, out, try }]
      session: hand => { const l = steps(); return l.filter(r => r.hand === hand).map(r => ({ ...r, id: idOf(r), out: d.out.includes(r) ? 1 : undefined })).reverse(); },
      takeOut(...ids) { fresh(); const l = d.steps.filter(r => ids.includes(idOf(r))); if (!l.length) return false; d.steps = d.steps.filter(r => !l.includes(r)); d.out.push(...l); d.out.sort(byTime); save(); return true; },
      bringBack(id) { fresh(); const r = d.out.find(x => idOf(x) === id); if (!r) return false; d.out.splice(d.out.indexOf(r), 1); const { try: t, ...x } = r; let i = d.steps.length; while (i && d.steps[i - 1].t > r.t) i--; d.steps.splice(i, 0, x); save(); return true; },
      // a sitting that is long over is not offered any more
      open(now = Date.now()) { fresh(); let less = tidy(now); for (const h of Object.keys(d.ahead)) { const l = answers(h); if (!l.length || now - l[l.length - 1].t > SITTING) { delete d.ahead[h]; less = true; } } if (less) save(); },
      // the level of look-ahead ({ dark, last }), and its answers: { t, ok, pair }
      ahead: {
        level,
        add(hand, a, n = 0) {
          fresh();
          let l = answers(hand); if (!l.length || a.t - l[l.length - 1].t > SITTING) d.ahead[hand] = { from: level(hand), acts: l = [] };
          if (l.length >= 500) { const from = l.splice(0, 100).reduce((x, y) => (y.out ? x : nextOf(hand, x, y.ok)), d.ahead[hand].from); d.ahead[hand].from = from; }
          while (l.length && l[l.length - 1].t >= a.t) a.t++;      // (found by its time)
          l.push(n ? { ...a, out: 1, try: 1 } : a); tried('ahead', n);
          setLevel(hand, n ? level(hand) : nextOf(hand, level(hand), a.ok));
          save();
          return String(a.t);
        },
        session: hand => answers(hand).map(a => ({ ...a, id: String(a.t) })).reverse(),
        takeOut: (hand, ...ids) => change(hand, ids, { out: 1 }),
        bringBack: (hand, id) => change(hand, [id], {}),
      },
    };
  }
  // seconds lost against the best, the last n answers of a step
  function lately(steps, step, hand, n = 10) {
    const l = steps.filter(r => r.step === step && r.hand === hand && r.own !== null).slice(-n);
    return l.length ? { n: l.length, lost: l.reduce((s, r) => s + Math.max(0, r.own - r.best), 0) / l.length } : null;
  }
  // a scramble for a white cross as one for a cross of another color: the same turns, seen from there
  const SEEN = { white: '', yellow: 'x2', green: "x'", blue: 'x', red: 'z', orange: "z'" };
  const scrambleFor = (scramble, colour) => (SEEN[colour] ? relabelAlgForRotation(scramble, SEEN[colour]) : scramble);
  // which pairs a solution puts in, by their colors: [['G', 'R'], ...]; before, after: the cube
  function pairsIn(before, after) {
    const of = (f) => { for (const r of ['', 'x', 'x2', "x'", 'z', "z'"]) { const p = Ahead.pairs(r ? applyAlgorithm(f, r) : f); if (p) return p.map(x => [...x].sort().join('')); } return []; }, had = of(before);
    return of(after).filter(p => !had.includes(p)).map(p => [...p]);
  }
  return { scrambleFor, pairsIn, bottomOf, holdsFor, seeded, dayOf, scramble, daily, position, positionLater, dailyLater, distinct, DRAWS, pick, parse, store, lately };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Train };
