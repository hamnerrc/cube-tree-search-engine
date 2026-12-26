/**
 * What the film reader found, as solves of the site: a scramble that leads to the cube seen, the turns written as cubers write them, the times. Every solve is replayed before it is kept.
 */
'use strict';

const FilmSolves = (() => {
  const lib = typeof module !== 'undefined' && module.exports, SURE = 30;
  const { FilmWrite: W, FilmSolve: S, RandomStateScramble: R, FilmHands: H, applyAlgorithm: turn, SOLVED_FACELETS: HOME } = lib ? { ...require('./film-write.js'), ...require('./film-solve.js'), ...require('./random-state-scramble.js'), ...require('./film-hands.js'), ...require('./facelet-cube.js') } : { FilmWrite, FilmSolve, RandomStateScramble, FilmHands, applyAlgorithm, SOLVED_FACELETS };
  const solved = f => [0, 1, 2, 3, 4, 5].every(k => new Set(f.slice(9 * k, 9 * k + 9)).size === 1);
  function scrambleTo(cube) {
    for (let k = 0; k < 6; k++) { const s = R.scrambleTo(cube); if (s && turn(HOME, s) === cube) return s; }
    return null;
  }
  /** list: of FilmRead.solves; model: of the way pros write; group: the name of the film; date: of its first picture. -> { solves, unread: [ms: where a solve ended that could not be read] } */
  function of(list, { model, group, date = Date.now(), hand = '2h', who = '' }) {
    const L = list.filter(x => x.joined), unread = list.filter(x => !x.joined).map(x => x.solved); let best = null;
    // one direction of the camera for the whole film: the one from which all solves read most like how people turn
    for (let spin = 0; spin < 24 && L.length; spin++) { const cost = L.reduce((n, x) => { const r = S.write(x, model, { spin }); return n + (r ? r.cost : 1e6); }, 0); if (!best || cost < best.cost) best = { cost, spin }; }
    // the hand: what a solve shows by itself, else the whole film; else the one given, to be asked for
    const all = H.tell(L.flatMap(x => x.palms || [])).hand, handOf = x => H.tell(x.palms || []).hand || all;
    const solves = [];
    for (const x of L) {
      const r = S.write(x, model, { spin: best.spin }), cube = [...x.start].map(c => HOME[9 * 'URFDLB'.indexOf(c)]).join(''), scramble = r && scrambleTo(cube);
      if (!scramble || !solved(turn(cube, `${r.lead} ${r.steps.map(s => s.toks.join(' ')).join(' ')}`.trim()))) { unread.push(x.solved); continue; }
      const from = Math.round(r.steps[0].at[0]);
      solves.push({ t: Math.round(date + from), scramble, text: r.text, hand: handOf(x) || hand, ...(who ? { who } : {}), ...(r.way ? { method: r.way } : {}), title: '', result: Math.round(r.seconds * 100) / 100, group, film: { from, at: r.steps.map(s => s.at.map(t => Math.max(0, Math.round(t - from)))), ...(handOf(x) ? {} : { hands: '?' }), ...(x.margin < SURE ? { unsure: 1 } : {}) } });
    }
    solves.forEach((x, i) => { x.title = `${group} ${i + 1}`; });
    return { solves, unread: unread.sort((a, b) => a - b) };
  }
  return { of };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmSolves };
