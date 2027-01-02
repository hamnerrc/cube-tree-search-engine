/**
 * What the film reader found, as solves of the site: a scramble that leads to the cube seen, the turns written as cubers write them, the times. Every solve is replayed before it is kept.
 */
'use strict';

const FilmSolves = (() => {
  const lib = typeof module !== 'undefined' && module.exports, SURE = 30;
  const { FilmWrite: W, FilmSolve: S, RandomStateScramble: R, FilmHands: H, FilmTimer: T, ScrambleSlip: P, applyAlgorithm: turn, SOLVED_FACELETS: HOME } = lib ? { ...require('./film-write.js'), ...require('./film-solve.js'), ...require('./random-state-scramble.js'), ...require('./film-hands.js'), ...require('./film-timer.js'), ...require('./scramble-slip.js'), ...require('./facelet-cube.js') } : { FilmWrite, FilmSolve, RandomStateScramble, FilmHands, FilmTimer, ScrambleSlip, applyAlgorithm, SOLVED_FACELETS };
  const solved = f => [0, 1, 2, 3, 4, 5].every(k => new Set(f.slice(9 * k, 9 * k + 9)).size === 1);
  function scrambleTo(cube) {
    if (cube === HOME) return "U U'";      // (from a solved cube: a scramble that does nothing)
    for (let k = 0; k < 6; k++) { const s = R.scrambleTo(cube); if (s && turn(HOME, s) === cube) return s; }
    return null;
  }
  /** the cube after a scramble, as FilmRead names its stickers */
  const named = (scramble) => [...turn(HOME, scramble)].map(c => 'URFDLB'[Math.floor(HOME.indexOf(c) / 9)]).join('');
  // what went wrong with the scramble, and the scramble that was on the cube
  function slipOf(own, cube, sure, others) {
    const s = P.find(own.scramble, cube); if (!s) return {};
    if (s.at) { const m = own.scramble.split(/\s+/), did = [...m.slice(0, s.at - 1), s.did, ...m.slice(s.at)].filter(Boolean).join(' '); return { slip: s, scramble: turn(HOME, did) === cube ? did : null }; }
    // (another cube altogether, or held another way: worth a word where the others were as the timer said)
    return { slip: others && (s.held || sure) ? s : null };
  }
  // half turns as the hands make them: U2 or U2'
  const ways_ = (text, h) => (typeof DoubleTurns === 'undefined' ? text : text.split('\n').map((l) => { const [m, ...c] = l.split(' //'); return [DoubleTurns.of(m.split(' '), h).join(' '), ...c].join(' //'); }).join('\n'));
  // A lockup, written as reconstructors do: R U...R'. Only where it can hardly be anything else: in an alg, three turns or more into it, the cube stands for LOCK ms and for five
  // usual turns, and neither is it turned over then nor the same side turned again. (Shorter stops were regrips as often as not in the 24 solves looked at.)
  const LOCK = 550, ALG = /^(oll|pll|zbll|coll|cmll|last|1lll|ell|epll)/i, ROT = /^[xyz]/;
  function locked(line, step) {
    if (!ALG.test(step.name)) return line;
    const [m, ...c] = line.split(' //'), toks = m.split(' ').filter(Boolean), gaps = step.at.slice(1).map((t, i) => t - step.at[i]), usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]; let k = 0, out = '';
    toks.forEach((t, i) => {
      out += t; if (!ROT.test(t)) k += /^[MES]/.test(t) ? 2 : 1; const next = toks[i + 1]; if (!next) return;
      out += !ROT.test(t) && !ROT.test(next) && next[0] !== t[0] && k >= 3 && i < toks.length - 2 && gaps[k - 1] >= Math.max(LOCK, 5 * usual) ? '...' : ' ';
    });
    return [out, ...c].join(' //');
  }
  const lockups = (text, steps) => { let k = 0; return text.split('\n').map(l => (l.split(' //')[0].split(' ').some(t => t && !ROT.test(t)) && steps[k] ? locked(l, steps[k++]) : l)).join('\n'); };
  // The last turn made long after the others: the timer had been stopped by then. (Of 37 filmed solves one was such a +2, 1.7 s; in the others the last turn came after half a second at most.)
  const isLate = (at) => { const n = at.length, gaps = at.slice(1).map((t, i) => t - at[i]).sort((a, b) => a - b); return n > 20 && at[n - 1] - at[n - 2] >= Math.max(1000, 10 * gaps[gaps.length >> 1]); };
  // How long a solve took that could not be read is a guess, never its time: 10 of 18 were off by more than 1.5 s. More than this between the inspection and the first turn seen: not even a guess.
  const MISSED = 2000;
  /** timed: solves of a timer { scramble, time (without the penalty), plus2, dnf, date, result }: the one that belongs to a solve gives its time, its scramble, and whether that was on the cube.
   *  first: how many solves of the same average came before, from another film.
   *  list: of FilmRead.solves; model: of the way pros write; group: the name of the film; date: of its first picture. -> { solves, unread: [ms: where a solve ended that could not be read] } */
  function of(list, { model, group, date = Date.now(), hand = '2h', who = '', timed = [], first = 0, bytes = 0, fps = 0 }) {
    const L = list.filter(x => x.joined), unread = list.filter(x => !x.joined).map(x => x.solved); let best = null;
    // (one CFOP solve in a few hundred looks like Roux or Petrus, one in 40 like ZZ, for its cross happens to leave all edges the right way up: the whole film decides)
    const ways = L.map(x => (S.methodOf(x) || {}).id), many = { Roux: L.length / 3, Petrus: L.length / 3, ZZ: Math.max(2, L.length / 2) }, as = Object.keys(many).filter(m => ways.filter(w => w === m).length >= many[m]);
    // one direction of the camera for the whole film: the one from which all solves read most like how people turn
    const clear = [...L].sort((a, b) => b.margin - a.margin).slice(0, 5);      // (a few of them tell it)
    for (let spin = 0; spin < 24 && L.length; spin++) { const cost = clear.reduce((n, x) => { const r = S.write(x, model, { spin, as }); return n + (r ? r.cost : 1e6); }, 0); if (!best || cost < best.cost) best = { cost, spin }; }
    // the hand: what a solve shows by itself, else the whole film; else the one given, to be asked for
    const all = H.tell(L.flatMap(x => x.palms || [])).hand, handOf = x => H.tell(x.palms || []).hand || all;
    // (those whose turns could not be read keep their time and pauses, where the scramble is known: by the cube, or by the timer's clock)
    const blanks = list.filter(x => !x.joined && x.outline).map(x => ({ start: x.start || '', at: [x.outline.from, x.outline.to], blank: x }));
    const solves = [], done = [...L.filter(x => !x.open), ...blanks], ends = x => x.at[x.at.length - (x.plus2 ? 2 : 1)], m = T.match(done.map(x => ({ state: x.start, begin: x.at[0], end: ends(x) })), timed.map(y => ({ ...y, state: named(y.scramble) }))), some = m.same.some(Boolean);
    for (const x of L) {
      const j = m.of.indexOf(done.indexOf(x)), own = j < 0 ? null : timed[j], late = !own && !x.open && (!!x.off || (!x.plus2 && isLate(x.at))); if (late) x.plus2 = true;
      const r = S.write(x, model, { spin: best.spin, as }), cube = [...x.start].map(c => HOME[9 * 'URFDLB'.indexOf(c)]).join(''), wrong = own && !m.same[j] ? slipOf(own, cube, x.margin >= SURE, some) : {}, scramble = r && (own && m.same[j] ? own.scramble : wrong.scramble || scrambleTo(cube));
      if (!scramble || !x.open && !solved(turn(cube, `${r.lead} ${r.steps.map(s => s.toks.join(' ')).join(' ')}`.trim()))) { unread.push(x.solved); continue; }
      const known = !x.short && own && (m.same[j] || wrong.scramble);      // (the timer's cube, or one wrong turn of the scramble from it: read right)
      const from = Math.round(r.steps[0].at[0]); r.text = lockups(ways_(r.text, handOf(x) || hand), r.steps);
      solves.push({ t: Math.round(date + from), scramble, text: r.text, hand: handOf(x) || hand, ...(who ? { who } : {}), ...(r.way ? { method: r.way } : {}), title: own && own.dnf ? 'DNF' : late || own && own.plus2 ? '+2' : '', ...(x.open ? {} : own && own.dnf ? {} : { result: own && own.time && Math.abs(own.time - r.seconds) < 3 ? own.result : Math.round(late ? (x.at[x.at.length - 2] - x.at[0]) / 10 + 200 : r.seconds * 100) / 100 }), group, film: { ...(bytes ? { bytes } : {}), ...(fps ? { fps } : {}), from, at: r.steps.map(s => s.at.map(t => Math.max(0, Math.round(t - from)))), ...(handOf(x) ? {} : { hands: '?' }), ...(x.open ? { part: 1 } : {}), ...(wrong.slip ? { slip: wrong.slip } : {}), ...(own ? { timer: own.scramble } : {}), ...(late ? { plus2: 2 } : x.plus2 && own && !own.plus2 ? { plus2: 1 } : {}), ...(x.margin < SURE && !known ? { unsure: 1 } : {}) } });
    }
    for (const x of blanks) {
      const j = m.of.indexOf(done.indexOf(x)), own = j < 0 ? null : timed[j], cube = x.start && [...x.start].map(c => HOME[9 * 'URFDLB'.indexOf(c)]).join(''), known = own && (m.same[j] || !cube) ? own.scramble : cube && scrambleTo(cube), scramble = known || (x.blank.guess && scrambleTo([...x.blank.guess].map(c => HOME[9 * 'URFDLB'.indexOf(c)]).join(''))); if (!scramble) continue;      // (a guess only keeps its place: lost)
      const { from, to, still } = x.blank.outline, late = from - x.blank.still > MISSED, result = own && own.time ? own.result : 0; unread.splice(unread.indexOf(x.blank.solved), 1);
      solves.push({ t: Math.round(date + from), scramble, text: '', hand: all || hand, ...(who ? { who } : {}), title: own && own.dnf ? 'DNF' : own && own.plus2 ? '+2' : '', ...(own && own.dnf || !result ? {} : { result }), group,
        film: { ...(bytes ? { bytes } : {}), ...(fps ? { fps } : {}), from: Math.round(from), at: [], blank: 1, ...(known ? {} : { lost: 1 }), ...(late ? { late: 1 } : {}), long: Math.round(to - from), still: still.map(p => p.map(t => Math.round(t - from))), ...(all ? {} : { hands: '?' }), ...(own ? { timer: own.scramble } : {}), unsure: 1 } });
    }
    solves.sort((a, b) => a.t - b.t);
    solves.forEach((x, i) => { x.title = `${group} ${first + i + 1}${x.title ? ` (${x.title})` : ''}`; });
    return { solves, unread: unread.sort((a, b) => a - b) };
  }
  return { of, named, lockups };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmSolves };
