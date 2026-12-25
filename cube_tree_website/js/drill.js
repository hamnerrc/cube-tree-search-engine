/**
 * The alg drill's rules: how often a case comes up, what it costs the solver against the time its alg should take, which case
 * comes next, and the record of every repetition. No page here: train-frame.js, drill-algs.js and drill-recog.js have that.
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
  const LATE = 1.8;        // much too slow: more than this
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

  // ---- what one answer changes. s: { reps, stats, mixed, prefs: { count } }, changed in place; each gives the repetitions it adds:
  // [time of day, case, hand, how, recognition, turning, right, alg, how far each was over what it should take]
  const rows = (reps, how, hand) => reps.filter(r => r[3] === how && r[6] && (!hand || r[2] === hand));
  // of the tap after recognition and the one after turning (on the cube the steps of a solve share its two taps)
  function taps(reps, hand, how = 'screen') {
    const l = rows(reps, how, hand).slice(-60);
    if (how === 'cube') { const sum = {}; for (const r of l) sum[r[0]] = (sum[r[0]] || 0) + r[8] + r[9]; return { rec: 0, turn: reach(Object.values(sum)) }; }
    return { rec: reach(l.map(r => r[8])), turn: reach(l.map(r => r[9])) };
  }
  const lookTap = reps => reach(rows(reps, 'look').map(r => r[8]).slice(-60));
  // what a last turn should take this solver: the middle of their own right answers
  const lastTurnPace = (reps, how = 'auf') => { const l = rows(reps, how).map(r => r[4]).slice(-40); return l.length < 10 ? AUF_START : middle(l); };
  const two = x => +x.toFixed(2), counted = s => (s.prefs.count = (s.prefs.count || 0) + 1);
  function done(s, r) {
    const st = s.stats[r.hand];
    st[r.id] = { ...after(st[r.id], { ok: r.ok, time: r.time, should: r.shouldRec + r.shouldTurn, now: r.now, count: counted(s) }), alg: r.alg };
    return [r.now, r.id, r.hand, r.how, two(r.rec), two(r.turn), r.ok ? 1 : 0, r.alg, two(r.rec - r.shouldRec), two(r.turn - r.shouldTurn)];
  }
  const ANSWERS = {
    // a case on screen, done with its alg
    add(s, r) { const off = taps(s.reps, r.hand); return [done(s, { ...r, time: r.time !== undefined ? r.time : Math.max(0, r.rec - off.rec) + Math.max(0, r.turn - off.turn) })]; },
    // a last layer on the solver's cube: { time, bad: the step that was missed or -1, parts: [{ id, alg, rec, turn: what it should take }] }. The time without the taps, shared out over the steps as they should take it
    solve(s, r) {
      const all = r.parts.reduce((n, x) => n + x.rec + x.turn, 0), off = taps(s.reps, r.hand, 'cube').turn, k = r.time / all;
      // (after a miss only that step says something: the one before it was right, but how long it took nobody knows, and another case than planned came after it)
      return r.parts.filter((x, i) => r.bad < 0 || i === r.bad).map(x => done(s, { now: r.now, hand: r.hand, how: 'cube', id: x.id, alg: x.alg, ok: r.bad < 0, rec: k * x.rec, turn: k * x.turn, shouldRec: x.rec, shouldTurn: x.turn, time: Math.max(0, r.time - off) * (x.rec + x.turn) / all }));
    },
    // an alg met with it in view: back from memory after a few others. Nothing was asked, so nothing is right or missed
    meet(s, r) { s.stats[r.hand][r.id] = { n: 0, level: 0, due: r.now, back: counted(s) + BACK, times: [], oks: [], alg: r.alg, met: r.now }; return []; },
    // a case told by its picture; pick: the one it was taken for, when that was wrong. The two come back together
    look(s, { now, id, hand, rec, should, pick }) {
      const st = s.stats.look, off = lookTap(s.reps), count = counted(s);
      st[id] = after(st[id], { ok: !pick, time: Math.max(0, rec - off), should, now, count });
      if (pick) {
        for (const [a, b] of [[id, pick], [pick, id]]) (s.mixed[a] = s.mixed[a] || {})[b] = (s.mixed[a][b] || 0) + 1;
        st[pick] = { ...(st[pick] || { n: 0, level: 0, due: now, times: [], oks: [] }), back: count + BACK + 1 };
      } else for (const b of Object.keys(s.mixed[id] || {})) if (--s.mixed[id][b] <= 0) delete s.mixed[id][b];
      return [[now, id, hand, 'look', two(rec), 0, pick ? 0 : 1, pick || '', two(rec - should), 0]];
    },
    // a part of a case from one angle; said: the case it was taken for
    part(s, { now, id, hand, how, rec, ok, said }) {
      const st = s.stats[how] = s.stats[how] || {}, should = lastTurnPace(s.reps, how), count = counted(s);
      st[id] = after(st[id], { ok, time: rec, should, now, count });
      return [[now, id, hand, how, two(rec), 0, ok ? 1 : 0, said || '', two(rec - should), 0]];
    },
    // the last turn of a case from one angle: said with the sticker marked (cued: nothing measured), or without
    auf(s, { now, id, hand, alg, rec, ok, said, cued }) {
      const st = s.stats.auf, should = lastTurnPace(s.reps), count = counted(s);
      if (cued) { st[id] = { ...(st[id] || { n: 0, level: 0, times: [], oks: [] }), due: now, back: count + BACK, ring: ok ? 0 : 1, alg }; return []; }
      st[id] = { ...after(st[id], { ok, time: rec, should, now, count }), ring: ok ? 0 : 1, alg };
      return [[now, id, hand, 'auf', two(rec), 0, ok ? 1 : 0, said, two(rec - should), 0]];
    },
  };
  // what is only looked at has a memory of its own, not one for each hand
  const SIGHTS = ['look', 'auf', 'corners', 'edges', 'pll', 'angle'];
  const howOf = a => (a.k === 'add' || a.k === 'part' ? a.how : a.k === 'solve' ? 'cube' : a.k === 'meet' ? 'screen' : a.k);
  // the parts of the memory an answer may change
  const partsOf = a => [['prefs', 'count'], ...(a.k === 'solve' ? a.parts.map(x => [`stats:${a.hand}`, x.id]) : a.k === 'look' ? [a.id, ...(a.pick ? [a.pick] : [])].flatMap(id => [['stats:look', id], ['mixed', id]]) : [[a.k === 'auf' ? 'stats:auf' : a.k === 'part' ? `stats:${a.how}` : `stats:${a.hand}`, a.id]])];
  const idsOf = a => (a.k === 'solve' ? a.parts.map(x => x.id) : [a.id]);

  // Kept by records.js where there is a larger store: each repetition then goes there by itself, `data` has the last ones.
  // Every answer of this sitting is also kept as it was given (`acts`), with what the memory held before the first that changed it (`was`): one that is
  // taken out is left out when all of them are counted again from there. A pause of SITTING ends it: what was done before stays.
  const SITTING = 60 * MINUTE, MOST = 400, TRIES = 3;
  function store(storage, key) {
    const { swap, row } = typeof BigStore !== 'undefined' ? BigStore : require('./big-store.js').BigStore, { actsText, actsOf } = typeof Records !== 'undefined' && Records.create ? Records : require('./records.js').Records;
    const here = typeof Records !== 'undefined' ? Records.here : null, large = here && here.drill(storage, key), copy = x => (x === undefined ? null : JSON.parse(JSON.stringify(x))), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    let d = null, own = {}, text = null, sitting = null, last = 0;
    const actsKey = key.replace('.drill', '.acts'), item = (k = key) => { try { return storage.getItem(k); } catch (e) { return null; } };
    const read = (t) => { let x = null; try { x = JSON.parse(t || 'null'); } catch (e) { x = null; } x = { v: 1, reps: (x && x.reps) || [], stats: { '2h': {}, oh: {}, look: {}, auf: {}, ...(x && x.stats) }, mixed: (x && x.mixed) || {}, prefs: (x && x.prefs) || {} }; own = actsOf(sitting = item(actsKey), x); return x; };
    if (large) d = large.data; else { text = item(); d = read(text); }
    // (written by another tab meanwhile)
    const fresh = () => { if (large) return false; const t = item(), a = item(actsKey); if (!t || (t === text && a === sitting)) return false; text = t; Object.assign(d, read(t)); return true; };
    const acts = () => (large ? large.acts : own);
    // what changed: the new repetitions, and [part, id] of the memory
    const save = (reps, parts, id = undefined, cut = undefined) => { if (large) { large.write(reps, parts, id, cut); return; } try { if (Object.keys(own).length || sitting) { try { const a = actsText(own, d); storage.setItem(actsKey, a); sitting = a; } catch (e) { /* they count, and cannot be taken out after a reload */ } } const t = JSON.stringify(d); storage.setItem(key, t); text = t; } catch (e) { if (here) here.lost('store.full'); /* kept until the page closes */ } };
    const nextKey = () => (large ? large.key() : [last = Math.max(Date.now(), last + 1), Math.random().toString(36).slice(2, 8)]);
    // [id, answer], the oldest first; an id is the key of its repetitions in the larger store
    const all = () => Object.entries(acts()).sort(([a], [b]) => parseInt(a, 10) - parseInt(b, 10) || (a < b ? -1 : 1)), keyOf = (id) => { const i = id.indexOf('|'); return [Number(id.slice(0, i)), id.slice(i + 1)]; };
    const partOf = (s, part) => (part.startsWith('stats:') ? (s.stats[part.slice(6)] = s.stats[part.slice(6)] || {}) : s[part]), name = p => p.join(' '), split = (n) => { const i = n.indexOf(' '); return [n.slice(0, i), n.slice(i + 1)]; };
    const put = (s, [part, id], v) => { const of = partOf(s, part); if (v === null || v === undefined) delete of[id]; else of[id] = v; };
    const before = (s, a, known) => { const was = {}; for (const p of partsOf(a)) if (!known.has(name(p)) && !(name(p) in was)) was[name(p)] = copy(partOf(s, p[0])[p[1]]); return was; };
    const touched = list => new Set(list.flatMap(([, a]) => Object.keys(a.was)));
    // the same answers counted again, without the ones that are out. each(state, i): before the one at i. The repetitions of each
    function again(list, each = () => null) {
      const mine = new Set(list.flatMap(([, a]) => idsOf(a).map(id => [a.now, id, a.hand, howOf(a)].join('|')))), since = Math.min(...list.map(([, a]) => a.now)), n = {};
      const s = { reps: [], stats: {}, mixed: {}, prefs: {} };
      // (the taps are measured on the last sixty)
      for (let i = d.reps.length - 1; i >= 0; i--) { const r = d.reps[i], k = r[2] + r[3]; if (r[6] && (n[k] || 0) < 60 && !(r[0] >= since && mine.has(row(r)))) { n[k] = (n[k] || 0) + 1; s.reps.push(r); } }
      s.reps.reverse();
      for (const h of Object.keys(d.stats)) s.stats[h] = {};
      for (const [, a] of list) for (const [p, v] of Object.entries(a.was)) if (v !== null) put(s, split(p), copy(v));
      const out = list.map(([, a], i) => { each(s, i); if (a.out) return []; const l = ANSWERS[a.k](s, a); s.reps.push(...l); return l; });
      return { s, out };
    }
    // after an answer of this sitting has changed: everything as if it had always been so
    function recount(changed) {
      const list = all(), { s, out } = again(list), parts = changed.map(id => ['acts', id]), cut = [];
      for (const p of touched(list)) { const [part, id] = split(p), v = partOf(s, part)[id], now = partOf(d, part)[id]; if (!same(copy(v), copy(now))) { put(d, [part, id], v); parts.push([part, id]); } }
      const have = new Map(d.reps.slice(-REPS_MAX).map(r => [row(r), r]));
      list.forEach(([id, a], i) => {
        const was = idsOf(a).map(x => have.get([a.now, x, a.hand, howOf(a)].join('|'))).filter(Boolean);
        if (!same(was, out[i])) { swap(d.reps, was, out[i]); cut.push([keyOf(id), out[i], was]); }
      });
      save([], parts, undefined, cut);
    }
    // one answer. try: it is one of the first of its drill, and does not count
    function answer(k, r) {
      fresh();
      const { try: tried, ...x } = r, a = { k, ...x, hand: r.hand.slice(0, 2) }, key = nextKey(), id = key.join('|'), parts = [];
      let list = all();
      const drop = (l) => { for (const [i] of l) { delete acts()[i]; parts.push(['acts', i]); } };
      if (list.length && a.now - list[list.length - 1][1].now > SITTING) { drop(list); list = []; }
      if (list.length >= MOST) {
        // (the oldest stay as they are: the ones after them start from there)
        const n = MOST / 4, rest = list.slice(n), known = new Set();
        again(list, (s, i) => { if (i === n) for (const [j, y] of rest) { y.was = before(s, y, known); for (const p of Object.keys(y.was)) known.add(p); parts.push(['acts', j]); } });
        drop(list.slice(0, n)); list = rest;
      }
      a.was = before(d, a, touched(list));
      if (tried) { a.out = 1; a.try = 1; d.prefs.tries = { ...d.prefs.tries, [howOf(a)]: tried }; parts.push(['prefs', 'tries']); }
      acts()[id] = a; parts.push(['acts', id]);
      const reps = a.out ? [] : ANSWERS[k](d, a);
      d.reps.push(...reps); if (d.reps.length > REPS_MAX) d.reps.splice(0, d.reps.length - REPS_MAX);
      if (!a.out) parts.push(...partsOf(a));
      save(reps, parts, key);
      return id;
    }
    const change = (id, x) => { fresh(); const a = acts()[id]; if (!a) return false; Object.assign(a, x); for (const k of Object.keys(x)) if (a[k] === undefined) delete a[k]; recount([id]); return true; };
    return {
      data: d,
      pref(k, v) { if (v === undefined) return d.prefs[k]; fresh(); d.prefs[k] = v; save([], [['prefs', k]]); return v; },
      stats: hand => d.stats[SIGHTS.includes(hand) ? hand : hand.slice(0, 2)] || {},
      // the cases a case was taken for: { id: times }
      mixed: id => d.mixed[id] || {},
      reach: (hand, how = 'screen') => taps(d.reps, hand.slice(0, 2), how),
      // r: { now, id, hand, how, rec, turn, ok, alg, shouldRec, shouldTurn, time: with the taps taken off, if the page did that }, and `try`. Each gives the id of the answer
      add: r => answer('add', r),
      solve: r => answer('solve', r),
      meet: r => answer('meet', r),
      look: r => answer('look', r),
      auf: r => answer('auf', r),
      // one part of a case, how: 'corners' or 'edges'
      part: r => answer('part', r),
      // whether this alg is new to the solver for the case (the case may have been done with another one)
      met(id, hand, alg) { const s = d.stats[hand.slice(0, 2)][id]; return !!s && (!s.alg || s.alg === alg); },
      // whether the sticker is to be marked: new, another alg than before, or missed the last time
      ring(id, alg) { const s = d.stats.auf[id]; return !s || s.alg !== alg || !!s.ring; },
      aufPace: () => lastTurnPace(d.reps),
      partPace: how => lastTurnPace(d.reps, how),
      aufKnown: () => rows(d.reps, 'auf').length >= 10,
      lookReach: () => lookTap(d.reps),
      get count() { return d.prefs.count || 0; },
      // ---- this sitting: [{ id, ...the answer, out: it is out, try: as one of the first }], the newest first
      session: (how, hand) => { fresh(); return all().filter(([, a]) => howOf(a) === how && (!hand || a.hand === hand.slice(0, 2))).map(([id, a]) => ({ ...a, id, case: a.id })).reverse(); },
      takeOut: (...ids) => { fresh(); const l = ids.filter(id => acts()[id] && !acts()[id].out); for (const id of l) acts()[id].out = 1; if (l.length) recount(l); return l.length > 0; },
      bringBack: id => change(id, { out: undefined, try: undefined }),
      // the answer was another one than first said
      amend: (id, x) => change(id, x),
      // which of the first tries the next answer is (1 to 3), 0: they are over, or the drill was used before
      trying(how) { const n = (d.prefs.tries || {})[how]; return n === undefined ? (d.reps.some(r => r[3] === how) ? 0 : 1) : n < TRIES ? n + 1 : 0; },
      // a sitting that is long over is not offered any more
      open(now = Date.now()) { fresh(); const l = all(); if (!l.length || now - l[l.length - 1][1].now <= SITTING) return; for (const [id] of l) delete acts()[id]; save([], l.map(([id]) => ['acts', id])); },
      fresh,
    };
  }
  /**
   * Where the time of a last layer goes: [{ part, n, time, could, missed }], the one with the most to gain first. The middle of the last right answers, the taps taken off, beside
   * what it could take: turning at the solver's pace for the alg, and for what is only seen the quickest quarter of their own answers. of(id): whether a case counts
   */
  const PARTS = ['case', 'corners', 'edges', 'angle', 'alg', 'auf', 'pll'], ENOUGH = 10;
  function where(reps, hand, of) {
    const h = hand.slice(0, 2), l = reps.filter(r => of(r[1].split('@')[0])), off = taps(reps, h), look = lookTap(reps), at = (s, q) => s[Math.min(s.length - 1, Math.floor(s.length * q))], out = [];
    for (const part of PARTS) {
      // (a case is seen in the drill of the algs, or in the one of cases that look alike: the one with more answers)
      const asked = l.filter(r => r[3] === 'look'), done = l.filter(r => r[3] === 'screen' && r[2] === h), seen = part === 'case' && asked.length >= done.length, all = (part === 'case' ? (seen ? asked : done) : part === 'alg' ? done : l.filter(r => r[3] === part)).slice(-60);
      const right = all.filter(r => r[6]), times = right.map(r => Math.max(0, part === 'alg' ? r[5] - off.turn : r[4] - (part === 'case' ? (seen ? look : off.rec) : 0))).sort((a, b) => a - b);
      if (right.length < ENOUGH) continue;
      const time = middle(times), could = part === 'alg' ? middle(right.map(r => r[5] - r[9])) : at(times, 0.25);
      out.push({ part, n: all.length, time, could: Math.min(time, could), missed: (all.length - right.length) / all.length });
    }
    return out.sort((a, b) => (b.time - b.could) - (a.time - a.could));
  }
  /**
   * Every alg once: { left: ids, the one not done for the longest first, back: missed or slow ones to do again, done, total }. Read off the
   * repetitions since the start, so one that is taken out is asked again. off: what the taps themselves take
   */
  function once(cases, reps, { since, hand, how, off = 0 }) {
    const of = new Map(cases.map(x => [x.id, x])), before = new Map(), run = new Map(), mix = id => { let h = since % 65521; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 65521; return h; };
    for (const r of reps) {
      if (!of.has(r[1]) || r[2] !== hand) continue;
      if (r[0] < since) before.set(r[1], Math.max(r[0], before.get(r[1]) || 0)); else if (r[3] === how) { if (!run.has(r[1])) run.set(r[1], []); run.get(r[1]).push(r); }
    }
    const left = cases.filter(x => !run.has(x.id)).map(x => x.id).sort((a, b) => (before.get(a) || 0) - (before.get(b) || 0) || mix(a) - mix(b));
    // missed: until it is right; slow: once more
    const again = (l, x) => { const r = l[l.length - 1]; return !r[6] || (l.length === 1 && r[4] + r[5] - off > LATE * x.should); };
    const back = [...run].filter(([id, l]) => again(l, of.get(id))).sort((a, b) => a[1][a[1].length - 1][0] - b[1][b[1].length - 1][0]).map(([id]) => id);
    return { left, back, done: run.size, total: cases.length };
  }
  return { once, LATE, chance, share, chains, solve, views, nearest, rivals, SEEN, lastTurn, loss, after, next, reach, store, middle, GAPS, BACK, NEAR, TRIES, SIGHTS, where };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Drill };
