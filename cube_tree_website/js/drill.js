/**
 * The alg drill's rules: how often a case comes up, what it costs the solver against the time its alg should take, which case
 * comes next, and the record of every repetition. No page here: drill-ui.js has that.
 */
'use strict';

const Drill = (() => {
  const REPS_MAX = 8000, LAST = 5;
  const MINUTE = 60e3, DAY = 24 * 60 * MINUTE;
  // when a case that went well comes back, by how often in a row it did
  const GAPS = [0, 10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY];
  const SLOW = 2 * MINUTE; // right but slow: soon again
  const BACK = 4;          // a missed one: after this many others
  const NEAR = 1.25;       // "went well": within this of the time it should take
  // the tap itself: seeing and pressing takes about this long before a solver's own is known (ten repetitions)
  const TAP = 0.3, TAP_MAX = 0.7;
  const AUF_START = 2;     // a last turn, before ten were read

  // How often a case comes up, against the others of its set: the ways the last layer can lie before and after it that look different
  const CHANCE = new Map();
  function chance(state) {
    if (CHANCE.has(state)) return CHANCE.get(state);
    const seen = new Set();
    let s = state;
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) seen.add(AlgTools.recolour(s, b).join(''));
      s = applyAlgorithm(s, 'U');
    }
    CHANCE.set(state, seen.size);
    return seen.size;
  }
  // The part of solves in which a set comes up at all, among the sets of one method: with OLL and PLL known too, sets that need
  // every last-layer edge oriented wait for that (1 in 8)
  function share(set, sets) {
    return sets.includes('oll') && ['coll', 'zbll', 'epll', '2gll'].includes(set) ? 1 / 8 : 1;
  }

  // ---- on the solver's cube: steps that follow each other in one solve, from a scramble
  const CHAINS = ['eoll ocll cpll epll', 'eoll ocll pll', 'eoll coll epll', 'eoll zbll', 'oll pll', 'coll epll', 'ollcp epll', 'cll ell', '2gll', '1lll', 'cmll'].flatMap((c) => { const l = c.split(' '); return l.map((_, i) => l.slice(i)).flatMap(x => x.map((_, n) => x.slice(0, n + 1))); });
  // the chains of these sets, none that is part of another
  function chains(sets) {
    const l = [...new Set(CHAINS.filter(c => c.every(s => sets.includes(s))).map(c => c.join(' ')))];
    return l.filter(c => !l.some(d => d !== c && ` ${d} `.includes(` ${c} `))).map(c => c.split(' '));
  }
  const T = "R U R' U' R' F R2 U' R' U' R U R' F'", J = "R U R' F' R U R' U' R' F R2 U' R'", UB = "R2 U R U R' U' R' U' R' U R'", SUNE = "R U R' U R U2 R'", FLIP = "R U R' U' M' U R U' r'";
  // what is left after the last step of a chain, any of its positions: turns that keep everything else
  const REST = { oll: [T, J], ocll: [T, J], eoll: [T, J, SUNE], cpll: [UB], coll: [UB], ollcp: [UB], cll: [UB, FLIP], cmll: ['M', "M'", 'M2'] };
  const AUF = ['', 'U', 'U2', "U'"];
  const line = l => l.filter(Boolean).join(' ');
  // the turn of the whole cube that puts the last layer back on top after an alg that ends with it elsewhere (seen by a bottom corner: M turns move the centres)
  const upright = alg => ['', 'x', "x'", 'x2', 'z', "z'"].find(r => applyAlgorithm(SOLVED_FACELETS, line([alg, r]))[29] === SOLVED_FACELETS[29]);
  // One solve through these algs, in order: { pre: the U turn before each, up: the turn back after each, end: the one after the last, rest, face: the position it starts from
  // (white on top, green in front), all of it from a solved cube }
  function solve(set, algs, rand = Math.random) {
    const any = l => l[Math.floor(rand() * l.length)], pre = algs.map(() => any(AUF)), up = algs.map(upright), left = REST[set], end = left ? '' : any(AUF);
    const rest = left ? line([...Array(12)].flatMap(() => [any(AUF), any(left)])) : '';
    // (M turns take the centres along: the one that starts with the centres in line with the blocks)
    for (const mid of set === 'cmll' ? ['', 'M', 'M2', "M'"] : ['']) {
      const whole = AlgTools.inverse(AlgTools.clean(line([...algs.flatMap((a, i) => [pre[i], a, up[i]]), end, mid, rest]))).join(' ');
      for (const r of StepGoals.ROTATIONS) {
        const f = applyAlgorithm(applyAlgorithm(SOLVED_FACELETS, r), whole);
        if ([0, 1, 2, 3, 4, 5].every(k => f[9 * k + 4] === SOLVED_FACELETS[9 * k + 4]) && f[29] === f[31] && f[15] === f[13]) return { pre, up, end, rest: line([mid, rest]), face: f };
      }
    }
    return null;
  }

  // ---- look-alikes: what a solver sees of a case is the top, the front and the right side
  const SEEN = [...Array(27).keys()], RING = 'GOBR';
  const turned = (colours, side) => [...colours].map(c => (RING.includes(c) ? RING[(RING.indexOf(c) + side) % 4] : c)).join('');
  // every way a case can lie: any turn of the last layer, any side in front
  function views(colours) {
    const out = new Set();
    for (const u of AUF) { const f = u ? applyAlgorithm(colours, u) : colours; for (let s = 0; s < 4; s++) out.add(turned(f, s)); }
    return [...out];
  }
  // how another case comes closest to this picture: { n: stickers in view that differ, view }
  function nearest(face, others) {
    let best = null;
    for (const v of others) { let n = 0; for (const i of SEEN) if (v[i] !== face[i]) n++; if (!best || n < best.n) best = { n, view: v }; }
    return best;
  }
  // three to tell it from: those it was mixed up with first, then of the closest. list: [{ id, n }], none that looks the same
  function rivals(list, mixed = {}, rand = Math.random) {
    const l = list.filter(x => x.n > 0).sort((a, b) => a.n - b.n), first = l.filter(x => mixed[x.id]).sort((a, b) => mixed[b.id] - mixed[a.id]).slice(0, 2), rest = l.filter(x => !first.includes(x)).slice(0, 5);
    while (first.length < 3 && rest.length) first.push(rest.splice(Math.floor(rand() * rest.length), 1)[0]);
    return first;
  }

  // ---- the last turn (AUF): an alg always takes a side sticker of the last layer to the same side, so that sticker's colour says which turn is left.
  // The sides in the order a U turn takes them: front, left, back, right
  const SIDES = [[18, 19, 20], [36, 37, 38], [45, 46, 47], [9, 10, 11]], LABELS = [...Array(54).keys()].map(i => String.fromCharCode(256 + i)).join('');
  const sideOf = i => SIDES.findIndex(s => s.includes(i));
  // face: the position as it is held; turns: the U turn before the alg and the alg. Null when a last turn does not finish the cube, else { turn, cues }:
  // cues: [{ at: the sticker, now, to: the side it is on and the one it ends on, home: the side of its colour }] in view, the easiest to read first
  function lastTurn(face, turns) {
    const up = StepGoals.ROTATIONS.find((r) => { const f = applyAlgorithm(LABELS, line([turns, r])); return [0, 1, 2, 3, 4, 5].every(k => f[9 * k + 4] === LABELS[9 * k + 4]); });
    if (up === undefined) return null;
    const end = applyAlgorithm(face, line([turns, up])), n = AUF.findIndex((u) => { const f = u ? applyAlgorithm(end, u) : end; return [...f].every((c, i) => c === f[9 * Math.floor(i / 9) + 4]); });
    if (n < 0) return null;
    const went = applyAlgorithm(LABELS, line([turns, up])), cues = [];
    for (const at of [...SIDES[0], ...SIDES[3]]) {
      const i = went.indexOf(LABELS[at]), now = sideOf(at), to = sideOf(i), home = SIDES.findIndex(s => face[s[1] + 3] === face[at]);
      if (to < 0 || home < 0) continue;       // (it ends on top)
      cues.push({ at, now, to, home, rank: (i === at ? 0 : to === now ? 10 : (to - now + 4) % 4 === 2 ? 20 : 30) + (now ? 4 : 0) + (SIDES[now][1] === at ? 0 : at === 11 ? 3 : 1) });     // (11: the corner furthest away)
    }
    return { turn: AUF[n], cues: cues.sort((a, b) => a.rank - b.rank) };
  }

  const middle = l => { const s = l.slice().sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
  // seconds a case costs over what it should take (should: recognition + turning at the solver's pace)
  function loss(stat, should) {
    if (!stat || !stat.n) return should / 2;    // not measured yet: worth a look
    const missed = stat.oks.filter(x => !x).length / stat.oks.length;
    return (stat.times.length ? Math.max(0, middle(stat.times) - should) : 0) + missed * 2 * should;
  }
  // after a repetition: { ok, time, should, now, count } (count: repetitions so far, this one included)
  function after(stat, { ok, time, should, now, count }) {
    const s = stat ? { ...stat, times: stat.times.slice(), oks: stat.oks.slice() } : { n: 0, level: 0, due: 0, back: 0, times: [], oks: [] };
    s.n++;
    s.oks = [...s.oks, ok ? 1 : 0].slice(-8);
    if (!ok) return { ...s, level: 0, due: now, back: count + BACK };
    s.back = 0;
    s.times = [...s.times, Math.round(time * 100) / 100].slice(-LAST);
    // (coming early proves nothing about keeping it)
    const well = time <= should * NEAR;
    if (now >= s.due) s.level = well ? Math.min(s.level + 1, GAPS.length - 1) : Math.max(1, s.level - 1);
    s.due = now + (well || s.level > 1 ? GAPS[s.level] : SLOW);
    return s;
  }
  // The next case of cases: [{ id, chance, should }]. Missed ones first when their turn has come, then the due ones, by what they cost in a solve
  // (drawn, not in order: cases mixed up are kept better); with nothing due, the one that is due soonest.
  function next(cases, stats, { now, count, recent = [], rand = Math.random }) {
    const keep = recent.slice(-Math.min(3, cases.length - 1)), pool = cases.length > 1 ? cases.filter(c => !keep.includes(c.id)) : cases;
    const back = pool.filter(c => stats[c.id] && stats[c.id].back && stats[c.id].back <= count).sort((a, b) => stats[a.id].back - stats[b.id].back);
    if (back.length) return back[0].id;
    const due = pool.filter(c => !stats[c.id] || (!stats[c.id].back && stats[c.id].due <= now));
    if (!due.length) return pool.slice().sort((a, b) => (stats[a.id].back || 1e9) - (stats[b.id].back || 1e9) || stats[a.id].due - stats[b.id].due)[0].id;
    const worth = c => c.chance * (loss(stats[c.id], c.should) + 0.02);
    let x = rand() * due.reduce((n, c) => n + worth(c), 0);
    for (const c of due) { x -= worth(c); if (x < 0) return c.id; }
    return due[due.length - 1].id;
  }
  // What a tap costs this solver: the time by which even their quickest tenth is over what recognition, or turning, should take
  function reach(over) {
    const l = over.slice(-60).sort((a, b) => a - b);
    return l.length < 10 ? TAP : Math.min(TAP_MAX, Math.max(0, l[Math.floor(l.length / 10)]));
  }

  // (kept by records.js where there is a larger store: each repetition then goes there by itself, `data` has the last ones)
  // one record a repetition: [time of day, case, hand, how, recognition, turning, right, alg, how far each was over what it should take]; per hand and case what the next choice needs
  function store(storage, key) {
    const here = typeof Records !== 'undefined' ? Records.here : null, large = here && here.drill(storage, key);
    let d = null;
    try { d = large ? large.data : JSON.parse(storage.getItem(key) || 'null'); } catch (e) { d = null; }
    if (!large) d = { v: 1, reps: (d && d.reps) || [], stats: { '2h': {}, oh: {}, look: {}, auf: {}, ...(d && d.stats) }, mixed: (d && d.mixed) || {}, prefs: (d && d.prefs) || {} };
    // what changed: the new repetitions, and [part, id] of the memory
    const save = (reps, ...parts) => { if (large) { large.write(reps, parts); return; } try { storage.setItem(key, JSON.stringify(d)); } catch (e) { if (here) here.lost('store.full'); /* kept until the page closes */ } };
    const push = (r) => { d.reps.push(r); if (d.reps.length > REPS_MAX) d.reps.splice(0, d.reps.length - REPS_MAX); return [r]; }, COUNT = ['prefs', 'count'];
    return {
      data: d,
      pref(k, v) { if (v === undefined) return d.prefs[k]; d.prefs[k] = v; save([], ['prefs', k]); return v; },
      stats: hand => d.stats[hand === 'look' || hand === 'auf' ? hand : hand.slice(0, 2)],
      // the cases a case was taken for: { id: times }
      mixed: id => d.mixed[id] || {},
      // of the tap after recognition and the one after turning
      reach(hand, how = 'screen') {
        const l = d.reps.filter(r => r[2] === hand.slice(0, 2) && r[3] === how && r[6]).slice(-60);
        // (on the cube the steps of a solve share its two taps)
        if (how === 'cube') { const sum = {}; for (const r of l) sum[r[0]] = (sum[r[0]] || 0) + r[8] + r[9]; return { rec: 0, turn: reach(Object.values(sum)) }; }
        return { rec: reach(l.map(r => r[8])), turn: reach(l.map(r => r[9])) }; },
      // r: { now, id, hand, how, rec, turn, ok, alg, shouldRec, shouldTurn, time: with the taps taken off, if the page did that }
      add(r) {
        const hand = r.hand.slice(0, 2), off = this.reach(hand);
        const reps = push([r.now, r.id, hand, r.how, +r.rec.toFixed(2), +r.turn.toFixed(2), r.ok ? 1 : 0, r.alg, +(r.rec - r.shouldRec).toFixed(2), +(r.turn - r.shouldTurn).toFixed(2)]);
        d.prefs.count = (d.prefs.count || 0) + 1;
        d.stats[hand][r.id] = after(d.stats[hand][r.id], { ok: r.ok, time: r.time !== undefined ? r.time : Math.max(0, r.rec - off.rec) + Math.max(0, r.turn - off.turn), should: r.shouldRec + r.shouldTurn, now: r.now, count: d.prefs.count });
        d.stats[hand][r.id].alg = r.alg;
        save(reps, [`stats:${hand}`, r.id], COUNT);
      },
      // an alg met with it in view: back from memory after a few others. Nothing was asked, so nothing is right or missed
      meet({ now, id, hand, alg }) {
        const count = d.prefs.count = (d.prefs.count || 0) + 1;
        d.stats[hand.slice(0, 2)][id] = { n: 0, level: 0, due: now, back: count + BACK, times: [], oks: [], alg };
        save([], [`stats:${hand.slice(0, 2)}`, id], COUNT);
      },
      // whether this alg is new to the solver for the case (the case may have been done with another one)
      met(id, hand, alg) { const s = d.stats[hand.slice(0, 2)][id]; return !!s && (!s.alg || s.alg === alg); },
      // a case told by its picture; pick: the one it was taken for, when that was wrong. The two come back together
      look({ now, id, hand, rec, should, pick }) {
        const l = d.reps.filter(r => r[3] === 'look' && r[6]).map(r => r[8]).slice(-60), ok = !pick;
        const reps = push([now, id, hand.slice(0, 2), 'look', +rec.toFixed(2), 0, ok ? 1 : 0, pick || '', +(rec - should).toFixed(2), 0]);
        const count = d.prefs.count = (d.prefs.count || 0) + 1, s = d.stats.look;
        s[id] = after(s[id], { ok, time: Math.max(0, rec - reach(l)), should, now, count });
        if (pick) {
          for (const [a, b] of [[id, pick], [pick, id]]) (d.mixed[a] = d.mixed[a] || {})[b] = (d.mixed[a][b] || 0) + 1;
          s[pick] = { ...(s[pick] || { n: 0, level: 0, due: now, times: [], oks: [] }), back: count + BACK + 1 };
        } else for (const b of Object.keys(d.mixed[id] || {})) if (--d.mixed[id][b] <= 0) delete d.mixed[id][b];
        save(reps, ['stats:look', id], ['mixed', id], ...(pick ? [['stats:look', pick], ['mixed', pick]] : []), COUNT);
      },
      // the last turn of a case from one angle: said with the sticker marked (cued: nothing measured), or without
      auf({ now, id, hand, alg, rec, should, ok, said, cued }) {
        const s = d.stats.auf, count = d.prefs.count = (d.prefs.count || 0) + 1;
        let reps = [];
        if (cued) s[id] = { ...(s[id] || { n: 0, level: 0, times: [], oks: [] }), due: now, back: count + BACK, ring: ok ? 0 : 1, alg };
        else {
          reps = push([now, id, hand.slice(0, 2), 'auf', +rec.toFixed(2), 0, ok ? 1 : 0, said, +(rec - should).toFixed(2), 0]);
          s[id] = { ...after(s[id], { ok, time: rec, should, now, count }), ring: ok ? 0 : 1, alg };
        }
        save(reps, ['stats:auf', id], COUNT);
      },
      // whether the sticker is to be marked: new, another alg than before, or missed the last time
      ring(id, alg) { const s = d.stats.auf[id]; return !s || s.alg !== alg || !!s.ring; },
      // what a last turn should take this solver: the middle of their own right answers
      aufPace: () => { const l = d.reps.filter(r => r[3] === 'auf' && r[6]).map(r => r[4]).slice(-40); return l.length < 10 ? AUF_START : middle(l); },
      aufKnown: () => d.reps.filter(r => r[3] === 'auf' && r[6]).length >= 10,
      lookReach: () => reach(d.reps.filter(r => r[3] === 'look' && r[6]).map(r => r[8]).slice(-60)),
      get count() { return d.prefs.count || 0; },
    };
  }
  return { chance, share, chains, solve, views, nearest, rivals, SEEN, lastTurn, loss, after, next, reach, store, middle, GAPS, BACK, NEAR };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Drill };
