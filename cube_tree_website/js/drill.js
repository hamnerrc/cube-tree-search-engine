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

  // How often a case comes up, against the others of its set: the ways the last layer can lie before and after it that look different
  function chance(state) {
    const seen = new Set();
    let s = state;
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) seen.add(AlgTools.recolour(s, b).join(''));
      s = applyAlgorithm(s, 'U');
    }
    return seen.size;
  }
  // The part of solves in which a set comes up at all, among the sets of one method: with OLL and PLL known too, sets that need
  // every last-layer edge oriented wait for that (1 in 8)
  function share(set, sets) {
    return sets.includes('oll') && ['coll', 'zbll', 'epll', '2gll'].includes(set) ? 1 / 8 : 1;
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

  // one record a repetition: [time of day, case, hand, how, recognition, turning, right, alg, how far each was over what it should take]; per hand and case what the next choice needs
  function store(storage, key) {
    let d = null;
    try { d = JSON.parse(storage.getItem(key) || 'null'); } catch (e) { d = null; }
    d = { v: 1, reps: (d && d.reps) || [], stats: (d && d.stats) || { '2h': {}, oh: {} }, prefs: (d && d.prefs) || {} };
    const save = () => { try { storage.setItem(key, JSON.stringify(d)); } catch (e) { /* full: kept until the page closes */ } };
    return {
      data: d,
      pref(k, v) { if (v === undefined) return d.prefs[k]; d.prefs[k] = v; save(); return v; },
      stats: hand => d.stats[hand.slice(0, 2)],
      // of the tap after recognition and the one after turning
      reach(hand) { const l = d.reps.filter(r => r[2] === hand.slice(0, 2) && r[6]).slice(-60); return { rec: reach(l.map(r => r[8])), turn: reach(l.map(r => r[9])) }; },
      // r: { now, id, hand, how, rec, turn, ok, alg, shouldRec, shouldTurn }
      add(r) {
        const hand = r.hand.slice(0, 2), off = this.reach(hand);
        d.reps.push([r.now, r.id, hand, r.how, +r.rec.toFixed(2), +r.turn.toFixed(2), r.ok ? 1 : 0, r.alg, +(r.rec - r.shouldRec).toFixed(2), +(r.turn - r.shouldTurn).toFixed(2)]);
        if (d.reps.length > REPS_MAX) d.reps.splice(0, d.reps.length - REPS_MAX);
        d.prefs.count = (d.prefs.count || 0) + 1;
        d.stats[hand][r.id] = after(d.stats[hand][r.id], { ok: r.ok, time: Math.max(0, r.rec - off.rec) + Math.max(0, r.turn - off.turn), should: r.shouldRec + r.shouldTurn, now: r.now, count: d.prefs.count });
        save();
      },
      get count() { return d.prefs.count || 0; },
    };
  }
  return { chance, share, loss, after, next, reach, store, middle, GAPS, BACK, NEAR };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Drill };
