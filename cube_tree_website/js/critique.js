/**
 * The critique of filmed solves: the step that is out of line for this speed, at most two more, and the faster turns there. A press on a moment shows the solve there. Loaded when it is asked for.
 */
'use strict';

const Critique = (() => {
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const moves = l => l.replace(/\/\/.*$/, '').split(/[\s().…]+/).filter(Boolean), turning = t => !/^[xyz]/.test(t);
  const clock = ms => `${Math.floor(ms / 60000)}:${(ms / 1000 % 60).toFixed(1).padStart(4, '0')}`;
  /** the steps of a filmed solve as it is written now, or null when it is no longer the one in the film. from: where a step's moves begin in the text; held: how the cube is turned before them, on a line of its own */
  function read(x) {
    if (!has(x)) return null;
    let from = 0, held = []; const lines = [];
    for (const l of x.text.split('\n')) {
      const toks = moves(l), at = from; from += toks.length;
      if (toks.some(turning)) { lines.push({ name: (l.split('//')[1] || '').replace(/\(.*?\)/, '').trim(), toks, from: at, held }); held = []; } else held = [...held, ...toks];
    }
    if (lines.length !== x.film.at.length) return null;
    // (the turn missing when the timer was stopped)
    return { solve: x, steps: lines.map((s, i) => ({ ...s, at: x.film.at[i].map(t => x.film.from + t) })).filter(s => s.name !== '+2') };
  }
  // the move of the text that a moment stands before: `after` of the step's turns are done
  function place(step, after = 0) { const turns = step.toks.map((t, i) => (turning(t) ? i : -1)).filter(i => i >= 0), k = Math.round(after * turns.length / step.at.length); return step.from + (k >= turns.length ? step.toks.length : k ? turns[k - 1] + 1 : 0); }
  const has = x => !!(x.film && x.text && !x.film.part && !x.film.blank);
  const lead = (toks) => { let n = 0; while (n < toks.length && !turning(toks[n])) n++; return n; };
  // the turns of the outer sides, named by the centers: the same for r and for L with the cube turned, which look alike on a film
  const AROUND = { x: 'UBDF', y: 'FLBR', z: 'URDL' }, ACROSS = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' }, WITH = { R: ['x', 1], L: ['x', 3], U: ['y', 1], D: ['y', 3], F: ['z', 1], B: ['z', 3] }, SLICE = { M: 'L', E: 'D', S: 'F' };
  function outer(toks) {
    let o = { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' }; const out = [];
    const spin = (axis, q) => { for (; q > 0; q--) { const c = AROUND[axis], n = { ...o }; for (let i = 0; i < 4; i++) n[c[(i + 1) % 4]] = o[c[i]]; o = n; } };
    const face = (p, q) => { const f = o[p], last = out[out.length - 1]; if (last && (f in last || ACROSS[f] in last)) last[f] = ((last[f] || 0) + q) % 4; else out.push({ [f]: q }); };
    for (const t of toks) {
      const q = /2/.test(t) ? 2 : /'/.test(t) ? 3 : 1, m = t[0];
      if ('xyz'.includes(m)) spin(m, q); else if (SLICE[m]) { const p = SLICE[m]; face(p, 4 - q); face(ACROSS[p], q); spin(WITH[p][0], WITH[p][1] * q % 4); }
      else if (/^([a-z]|.w)/.test(t)) { const p = m.toUpperCase(); face(ACROSS[p], q); spin(WITH[p][0], WITH[p][1] * q % 4); } else face(m, q);
    }
    return out.map(g => Object.keys(g).filter(f => g[f]).sort().map(f => f + g[f]).join('')).filter(Boolean).join(' ');
  }
  /**
   * What a step's entry of SolveReview says to this solver: { toks, lost: seconds at their pace, turns: fewer, rotations: fewer }, or null when it is too little to change for.
   * first: how the cube is picked up is no rotation
   */
  function way(entry, pace, first) {
    if (!entry || !entry.best || outer(entry.toks) === outer(entry.best.toks)) return null;
    const count = (l) => { const t = first ? l.slice(lead(l)) : l, n = t.filter(turning).length; return [n, t.length - n]; }, [a, b] = count(entry.toks), [c, d] = count(entry.best.toks), lost = entry.lost * pace, set = !!entry.best.setId;
    return lost >= (set ? 0.2 : 0.3) && (set || a - c >= 3 || b > d) ? { toks: entry.best.toks, lost, turns: a - c, rotations: b - d } : null;
  }

  const step = kind => caption(`critique.of.${kind}`), num = s => s.toFixed(1);
  function title(p, one) {
    if (p.how === 'slow') return caption('critique.slow', { tps: num(p.tps) });
    if (p.how === 'rotations') return caption('critique.rotations', { n: p.n });
    if (p.how === 'way') return caption('critique.way', { step: step(p.kind) });
    if (p.how === 'auf' || p.how === 'back') return caption(`critique.${p.how}${one ? '.one' : ''}`, { t: num(p.seconds) });
    if (p.how === 'turn') return caption('critique.turn', { move: p.move, t: num(p.loss) });
    if (p.how === 'held') return caption('critique.held', { n: num(p.count), t: num(p.loss) });
    if (p.how === 'rush') return caption('critique.rush', { t: num(p.stop) });
    if (p.how === 'long') return caption('critique.long', { step: step(p.kind), t: num(p.seconds) });
    return caption(p.how === 'start' ? (one ? 'critique.start' : 'critique.start.mean') : !one ? 'critique.stops.mean' : p.count === 1 ? 'critique.stops.one' : 'critique.stops', { step: step(p.kind), n: p.count, t: num(p.seconds) });
  }
  // the turns that were corrected, as they are written: U U'
  function fixedAs(step, { after, to }) { let j = 0; const out = []; for (const t of step.toks) { if (!turning(t)) { if (j > after && j <= to) out.push(t); continue; } if (j >= after && j <= to) out.push(t); j += /^[MES]/.test(t) ? 2 : 1; } return out.join(' '); }
  const less = w => [w.turns > 0 ? caption(w.turns === 1 ? 'critique.turns.one' : 'critique.turns', { n: w.turns }) : '', w.rotations > 0 ? caption(w.rotations === 1 ? 'critique.turned.one' : 'critique.turned', { n: w.rotations }) : ''].filter(Boolean).join(', ');
  function faster(w) { const p = el('p', 'critique-way'); p.append(el('span', 'facts', caption('critique.faster')), ' ', el('b', '', w.toks.join(' '))); const l = less(w); if (l) p.append(' ', el('span', 'facts', `(${l})`)); return p; }
  // where the general advice for it stands in the Trainer
  const tipOf = p => (p.how === 'auf' ? 'recognition' : p.how === 'back' ? 'lookahead' : /^(slow|rush)$/.test(p.how) ? 'slow' : p.how === 'rotations' ? 'slots' : p.how === 'held' ? 'edges' : p.how === 'turn' ? 'algs' : /^(fb|sb|lse|b222|b223|eo|f2l|solve)$/.test(p.kind) ? 'lookahead' : p.how === 'way' ? (p.kind === 'cross' ? 'crosses' : /^pair/.test(p.kind) ? 'choice' : 'algs') : p.kind === 'cross' ? 'crosses' : p.kind === 'pair1' ? 'first' : /^pair/.test(p.kind) ? 'lookahead' : p.how === 'start' ? 'recognition' : 'algs');
  function press(text, act, cls = 'btn tiny') { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', act); return b; }

  /**
   * into box. go(solve, move): shows a solve at a move; better(solve, step): way() of it, caseOf(solve, step): the name of its last-layer case, as far as they are known; busy: more may come
   */
  function draw(box, solves, { go, better = () => null, caseOf = () => '', busy = false, of = '', model = () => null }) {
    const list = solves.map(read).filter(Boolean);
    if (!list.length) { box.replaceChildren(el('p', 'facts', caption('critique.none'))); return; }
    const r = FilmCoach.read(list), one = list.length === 1, two = list.every(x => x.solve.hand !== 'oh'), rest = [], points = FilmCoach.points(r, better, two, one || typeof FilmHabits === 'undefined' ? [] : FilmHabits.of(list, r, model), rest), out = [], at = r.t >= 10 ? Math.round(r.t) : num(r.t), open = (box.querySelector('.critique-steps') || {}).open;
    const ol = el('ol', 'critique');
    points.forEach((p, i) => {
      const li = ol.appendChild(el('li', i ? '' : 'first')), top = li.appendChild(el('p', 'critique-top')); li.dataset.what = `${p.how} ${p.kind || ''}`.trim(); top.append(el('b', '', title(p, one)));
      const seen = top.appendChild(el('span', 'critique-at'));
      for (const m of p.moments || []) seen.append(press(one ? clock(m.at) : [caption('critique.solve', { n: m.solve + 1 }), caseOf(m.solve, m.step)].filter(Boolean).join(', '), () => go(list[m.solve].solve, place(list[m.solve].steps[m.step], m.after))));
      if (!i && p.normal) li.append(el('p', 'facts', [caption(p.how === 'slow' || p.how === 'rotations' ? 'critique.normal.count' : 'critique.normal', { at, t: p.how === 'rotations' ? p.normal : num(p.normal) }), !one && p.n ? caption('critique.in', { n: p.n, of: list.length }) : ''].filter(Boolean).join(' ')));
      if (/^(auf|back)$/.test(p.how)) li.append(el('p', 'facts', one ? p.moments.map(m => fixedAs(list[m.solve].steps[m.step], m)).join('; ') : caption('critique.corrected', { n: p.count, of: list.length })));
      if (p.how === 'turn') li.append(el('p', 'facts', caption('critique.turn.why', { n: num(p.count), a: p.each.toFixed(2), b: p.usual.toFixed(2) })));
      if (p.how === 'held') li.append(el('p', 'facts', caption('critique.held.why', { t: p.each.toFixed(2) })));
      if (p.how === 'rush') li.append(el('p', 'facts', caption('critique.rush.why', { a: num(p.won) })));
      const w = one && p.moments && p.moments[0].better; if (w) li.append(faster(w));
      if (!i) { const a = li.appendChild(el('p', 'facts')).appendChild(el('a', '', caption('critique.tip', { topic: caption(`tips.${tipOf(p)}`) }))); a.href = `train.html#tip/${tipOf(p)}`; }
    });
    out.push(points.length ? ol : el('p', 'critique-fine', caption('critique.nothing', { at })));
    if (rest.length && !one) { const d = el('details', 'critique-rest'), l = el('ul'); d.open = !!(box.querySelector('.critique-rest') || {}).open; l.append(...rest.map(p => el('li', '', `${title(p, one)}`))); d.append(el('summary', '', caption('critique.rest', { n: rest.length })), l); out.push(d); }
    if (of) out.push(el('p', 'facts critique-of', of));
    if (busy) out.push(el('p', 'facts critique-busy', caption('critique.busy')));
    if (one) {
      const d = el('details', 'critique-steps'), t = el('table', 'num'), head = t.createTHead().insertRow(), body = t.createTBody(); d.open = !!open; d.append(el('summary', '', caption('critique.each')), t);
      for (const w of ['critique.col.step', 'critique.col.time', 'critique.col.stopped']) head.append(el('th', '', caption(w)));
      r.solves[0].steps.forEach((s, k) => {
        const row = body.insertRow(), name = row.insertCell(), w = better(0, k); name.append(press(caseOf(0, k) || s.name || step(s.kind), () => go(list[0].solve, place(list[0].steps[k])), 'link'));
        row.insertCell().textContent = s.seconds.toFixed(2); row.insertCell().textContent = s.stood >= 0.05 ? s.stood.toFixed(2) : '';
        if (w) { const c = body.insertRow().insertCell(); c.colSpan = 3; c.append(faster(w)); }
      });
      out.push(d);
    } else {
      const ul = el('ul', 'critique-solves');
      r.solves.forEach((x, i) => {
        const found = FilmCoach.points({ t: r.t, solves: [x] }, (_, k) => better(i, k), two).filter(p => !/^(auf|back)$/.test(p.how)).slice(0, 2), fixed = x.steps.flatMap((s, k) => s.slips.map(y => ({ step: k, after: y.from, to: y.to, seconds: y.seconds }))).sort((a, b) => b.seconds - a.seconds), words = [...fixed.slice(0, 1).map(y => caption('critique.corrected.row', { moves: fixedAs(list[i].steps[y.step], y) })), ...found.map(p => (p.kind ? step(p.kind) : p.how === 'slow' ? caption('critique.slow', { tps: num(p.tps) }) : caption('critique.rotations', { n: p.n })))].join(', '), m = fixed[0] || found[0] && found[0].moments && found[0].moments[0];
        const b = press('', () => go(list[i].solve, m ? place(list[i].steps[m.step], m.after) : 0), 'critique-solve'); b.append(el('span', '', String(i + 1)), el('b', 'num', (list[i].solve.result || x.seconds).toFixed(2)), el('span', 'facts', words)); ul.appendChild(el('li')).append(b);
      });
      out.push(ul);
    }
    box.replaceChildren(...out);
  }
  return { has, draw, read, way, outer, place };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Critique };
