/**
 * From one angle to all four: each shape of a last layer is learned from one side first, and the next side opens once that one is quick.
 * x: a case { id, set, chance, c: { state }, alg: { pre } }; an item: a case after q quarter turns of the top, with its own times. Positions as in recog-parts.js.
 */
'use strict';

const RecogAngles = (() => {
  const P = typeof RecogParts !== 'undefined' ? RecogParts : require('./recog-parts.js').RecogParts, AUF_N = { '': 0, U: 1, U2: 2, "U'": 3 };
  const SETS = ['zbll', 'zbll-m', '1lll', 'coll', 'ollcp'], NEW = 12, QUICK = 1, RIGHT = 0.9, WORK = [0, 1, 1.4, 1];
  const has = set => SETS.includes(set), view = s => P.full(s).split('|')[0], edgesUp = s => [1, 3, 5, 7].every(i => s[i] === 'U');
  const shapeOf = x => (x.shapeKey = x.shapeKey || `${x.set}|${P.shape(x.c.state)}`);
  /** a case from its sides, once each: [{ q, at, view }] */
  const sides = x => (x.sides = x.sides || P.turns(x.c.state).map((at, q) => ({ q, at, view: view(at) })).filter((s, i, l) => l.findIndex(o => o.view === s.view && P.key(o.at, [...P.CORNERS, ...P.EDGES]) === P.key(s.at, [...P.CORNERS, ...P.EDGES])) === i));
  /** the turn of the top before the alg, from this side */
  const turnFrom = (x, q) => (AUF_N[x.alg.pre || ''] + 4 - q) % 4;
  // T, U, Pi and H are learned from one side by everybody: the right corners in front, the headlights on the left
  function usual(s) { const up = [0, 2, 6, 8].filter(i => s[i] === 'U').join(); return edgesUp(s) && (up === '6,8' || (!up && s[36] === 'U' && s[38] === 'U')); }
  /** the shapes of these cases: [{ key, cases, angles: [view, …] }]. The first angle is the usual one, or the one with the least turning before the algs; the others by that too */
  function shapes(cases) {
    const by = new Map();
    for (const x of cases) if (has(x.set)) { const k = shapeOf(x); if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    return [...by].map(([key, l]) => {
      const work = new Map();
      for (const x of l) for (const s of sides(x)) { const w = work.get(s.view) || { n: 0, sum: 0, usual: usual(s.at) }; w.n += x.chance; w.sum += x.chance * WORK[turnFrom(x, s.q)]; work.set(s.view, w); }
      return { key, cases: l, angles: [...work].sort(([a, p], [b, q]) => q.usual - p.usual || p.sum / p.n - q.sum / q.n || (a < b ? -1 : 1)).map(e => e[0]) };
    });
  }
  const items = (shape, angle) => shape.cases.flatMap(x => { const l = sides(x); return l.filter(s => s.view === angle).map(s => ({ id: `${x.id}@${s.q}`, x, q: s.q, at: s.at, chance: x.chance / l.length })); });
  /** the open angles of a shape: what is kept of them, else the first */
  const open = (shape, kept = {}) => { const l = (kept[shape.key] || []).filter(v => shape.angles.includes(v)); return l.length ? l : shape.angles.slice(0, 1); };
  /** an angle in numbers: { n: answers, seen, of, right: the share right the last time, time: the middle of the cases' times, or null } */
  function state(shape, angle, stats) {
    const l = items(shape, angle), seen = l.map(i => stats[i.id]).filter(s => s && s.n), t = seen.filter(s => s.times.length).map(s => mid(s.times));
    return { n: seen.reduce((a, s) => a + s.n, 0), seen: seen.length, of: l.length, right: seen.length ? seen.filter(s => s.oks[s.oks.length - 1]).length / seen.length : 0, time: t.length ? mid(t) : null };
  }
  const mid = (l) => { const s = l.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const quick = s => s.seen === s.of && s.right >= RIGHT && s.time !== null && s.time <= QUICK;
  /** the angle to open now for this shape, or '' */
  function nextOf(shape, stats, kept) { const o = open(shape, kept); return o.every(v => quick(state(shape, v, stats))) ? shape.angles.find(v => !o.includes(v)) || '' : ''; }
  /** what may be dealt: a new angle by itself for its first answers, mixed with the open ones after that */
  function pool(list, stats, kept) {
    return list.flatMap((shape) => {
      const o = open(shape, kept), last = o[o.length - 1], s = state(shape, last, stats), alone = o.length > 1 && s.n < Math.min(NEW, s.of);
      return (alone ? [last] : o).flatMap(v => items(shape, v));
    });
  }
  return { has, SETS, shapes, shapeOf, sides, items, open, state, quick, nextOf, pool, turnFrom, view, NEW, QUICK, RIGHT };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { RecogAngles };
