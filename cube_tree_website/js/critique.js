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
    const at = x.film.was && typeof Rhythm !== 'undefined' ? Rhythm.times(x.text, x.film.at, x.film.was) : x.film.at;
    if (!at || lines.length !== at.length) return null;
    const last = lastName(x, lines); if (last) lines[lines.length - 1].name = last;
    // (the turn missing when the timer was stopped)
    return { solve: x, steps: lines.map((s, i) => ({ ...s, at: at[i].map(t => x.film.from + t) })).filter(s => s.name !== '+2') };
  }
  // A last layer done in one alg is no OLL: its name by the cube it was made on (ZBLL: the edges were the right way up; PLL: all of it was)
  function lastName(x, lines) {
    const l = lines[lines.length - 1]; if (!l || !/^oll\b/i.test(l.name)) return null;
    const { applyAlgorithm: turn, SOLVED_FACELETS: home } = cube(), one = (c, f, l) => l.every(i => c[9 * f + i] === c[9 * f + 4]), ALL = [0, 1, 2, 3, 5, 6, 7, 8], was = turn(turn(home, x.scramble), lines.slice(0, -1).flatMap(s => [...s.held, ...s.toks]).concat(l.held).join(' ')), end = turn(was, l.toks.join(' '));
    if (![0, 1, 2, 3, 4, 5].every(f => one(end, f, ALL))) return null;
    const down = [0, 1, 2, 3, 4, 5].find(f => one(was, f, ALL) && [1, 3, 5, 7].every(i => was[9 * ((f + 3) % 6) + i] === was[9 * ((f + 3) % 6) + 4])); if (down === undefined) return 'last layer';
    return [0, 1, 2, 3, 4, 5].some(f => one(was, f, ALL) && one(was, (f + 3) % 6, ALL)) ? 'PLL' : 'ZBLL';
  }
  const cube = () => (typeof applyAlgorithm === 'function' ? { applyAlgorithm, SOLVED_FACELETS } : require('./facelet-cube.js'));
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

  const step = kind => caption(`critique.of.${kind}`), num = s => s.toFixed(1), ALG = /^(oll|pll|last|cmll)$/, MUCH = 0.4;      // (seconds a better solution saves to be brought up by itself)
  // the parts as they stand in a sentence: the 2nd and 3rd pairs
  function parts(p) {
    const kinds = p.kinds || [p.kind], pairs = kinds.filter(k => /^pair/.test(k)), and = l => (l.length < 2 ? l.join('') : caption('critique.and', { a: l.slice(0, -1).join(caption('critique.comma')), b: l[l.length - 1] }));
    if (pairs.length === 4) return caption('critique.the.pairs.all');
    return pairs.length > 1 ? caption('critique.the.pairs', { list: and(pairs.map(k => caption(`critique.nth.${k.slice(4)}`))) }) : and(kinds.map(k => caption(`critique.the.${k}`)));
  }
  // what goes wrong, as one word for its sentences: a lockup and a stop are two things, and so are an alg and a pair
  const cause = p => (p.how === 'stops' && p.lock ? 'lock' : p.how);
  /** "You would save 1.2 s off your average if you didn't pause before the 2nd pair." of: one solve, own solves or somebody else's */
  const saved = t => (t < 0.095 ? t.toFixed(2) : num(t));
  function title(p, one, other) {
    const c = cause(p), who = other ? '.other' : '', way = c === 'way' && ALG.test(p.kind) ? 'algs' : c, few = one && c === 'way' ? '.one' : '', x = { t: saved(p.loss || 0), at: p.t >= 10 ? Math.round(p.t) : num(p.t || 0) };
    if (c === 'rotations') return caption(`critique.rotations${who}`);
    if (c === 'long') return caption(`critique.save.long${one ? '.one' : ''}${who}`, { ...x, step: parts(p).replace(/^the /, '') });
    return caption(`critique.save${one ? '.one' : ''}${who}`, { ...x, what: caption(`critique.if.${way}${few}${c === 'turn' ? who : ''}`, { ...x, step: p.kind ? parts(p) : '', move: p.move || '' }) });
  }
  // what to do about it
  const advice = p => { const c = cause(p); return caption(`critique.do.${c === 'start' ? (ALG.test(p.kind) ? 'case' : p.kind === 'pair1' && !(p.kinds || [])[1] ? 'first' : 'next') : c === 'stops' ? (ALG.test(p.kind) ? 'alg' : p.kind === 'cross' ? 'cross' : 'pair') : c === 'way' || c === 'long' ? (ALG.test(p.kind) ? 'algs' : p.kind === 'cross' ? 'cross' : c) : c}`); };
  // the turns that were corrected, as they are written: U U'
  function fixedAs(step, { after, to }) { let j = 0; const out = []; for (const t of step.toks) { if (!turning(t)) { if (j > after && j <= to) out.push(t); continue; } if (j >= after && j <= to) out.push(t); j += /^[MES]/.test(t) ? 2 : 1; } return out.join(' '); }
  const less = w => [w.turns > 0 ? caption(w.turns === 1 ? 'critique.turns.one' : 'critique.turns', { n: w.turns }) : '', w.rotations > 0 ? caption(w.rotations === 1 ? 'critique.turned.one' : 'critique.turned', { n: w.rotations }) : ''].filter(Boolean).join(', ');
  function faster(w) { const p = el('p', 'critique-way'); p.append(el('span', 'facts', caption('critique.faster')), ' ', el('b', '', w.toks.join(' '))); const l = less(w); if (l) p.append(' ', el('span', 'facts', `(${l})`)); return p; }
  // where the general advice for it stands in the Trainer
  const tipOf = p => (p.how === 'auf' ? 'recognition' : p.how === 'back' ? 'lookahead' : /^(slow|rush)$/.test(p.how) ? 'slow' : p.how === 'rotations' ? 'slots' : p.how === 'held' ? 'edges' : p.how === 'turn' ? 'algs' : /^(fb|sb|lse|b222|b223|eo|f2l|solve)$/.test(p.kind) ? 'lookahead' : p.how === 'way' ? (p.kind === 'cross' ? 'crosses' : /^pair/.test(p.kind) ? 'choice' : 'algs') : p.kind === 'cross' ? 'crosses' : p.kind === 'pair1' && !(p.kinds || [])[1] ? 'first' : /^pair/.test(p.kind) ? 'lookahead' : p.how === 'start' ? 'recognition' : 'algs');
  function press(text, act, cls = 'btn tiny') { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', act); return b; }

  /**
   * into box. go(solve, move): shows a solve at a move; better(solve, step): way() of it, caseOf(solve, step): the name of its last-layer case, as far as they are known; busy: more may come
   */
  function draw(box, solves, { go, better = () => null, caseOf = () => '', busy = false, of = '', model = () => null }) {
    const list = solves.map(read).filter(Boolean);
    if (!list.length) { box.replaceChildren(el('p', 'facts', caption('critique.none'))); return; }
    const r = FilmCoach.read(list), one = list.length === 1, two = list.every(x => x.solve.hand !== 'oh'), other = list.every(x => x.solve.who === 'other'), points = FilmCoach.points(r, better, two, one || typeof FilmHabits === 'undefined' ? [] : FilmHabits.of(list, r, model)), out = [], at = r.t >= 10 ? Math.round(r.t) : num(r.t), open = (box.querySelector('.critique-steps') || {}).open;
    const ol = el('ol', 'critique');
    // the moment in the video; on the cube where there is no video to have
    const see = (button, li, m) => { const { solve, steps } = list[m.solve], s = r.solves[m.solve].steps[m.step], cube = () => go(solve, place(steps[m.step], m.after)); if (typeof FilmClip === 'undefined' || !solve.film.bytes) { cube(); return; } FilmClip.show(button, li, { size: solve.film.bytes, a: m.a === undefined ? s.at - 1000 * s.still : m.a, b: m.b === undefined ? s.end : m.b, cube, also: !one && m.better ? faster(m.better) : null }); };
    points.forEach((p, i) => {
      const li = ol.appendChild(el('li', i ? '' : 'first')), top = li.appendChild(el('p', 'critique-top')); li.dataset.what = `${p.how} ${p.kind || ''}`.trim(); top.append(el('b', '', title(p, one, other)));
      const seen = top.appendChild(el('span', 'critique-at'));
      for (const m of p.moments || []) seen.appendChild(press(one ? clock(m.at) : [caption('critique.solve', { n: m.solve + 1 }), caseOf(m.solve, m.step)].filter(Boolean).join(', '), (e) => see(e.currentTarget, li, m))).dataset.moment = [p.how, m.solve, m.step, m.after].join(' ');
      if (/^(auf|back)$/.test(p.how) && one) li.append(el('p', 'facts', p.moments.map(m => fixedAs(list[m.solve].steps[m.step], m)).join('; ')));
      const w = one && p.moments && p.moments[0].better; if (w) li.append(faster(w));
      const long = p.how === 'long' ? `${caption(one ? 'critique.long.one' : 'critique.long', { a: num(p.seconds), b: num(p.normal), at })} ` : '', todo = li.appendChild(el('p', 'facts', w && p.how === 'way' ? '' : `${long}${advice(p)} `)), a = todo.appendChild(el('a', '', caption('critique.tip', { topic: caption(`tips.${tipOf(p)}`) }))); a.href = `train.html#tip/${tipOf(p)}`;
    });
    out.push(points.length ? ol : el('p', 'critique-fine', caption('critique.nothing', { at })));
    // the steps with a much better solution, the most first: what was done, what would have been better
    const much = list.flatMap((x, solve) => x.steps.map((s, k) => ({ solve, step: k, how: 'better', after: 0, better: better(solve, k) }))).filter(m => m.better && m.better.lost >= MUCH && !(one && points.some(p => p.how === 'way' && p.moments.some(y => y.step === m.step)))).sort((a, b) => b.better.lost - a.better.lost).slice(0, one ? 4 : 5);
    if (much.length) {
      const ul = el('ul', 'critique-better'), per = Array(list.length).fill(0); for (const m of much) per[m.solve] += m.better.lost;
      for (const m of much) {
        const x = list[m.solve], s = x.steps[m.step], li = ul.appendChild(el('li')), top = li.appendChild(el('p', 'critique-top')), name = [one ? '' : caption('critique.solve', { n: m.solve + 1 }), caseOf(m.solve, m.step) || s.name || step(r.solves[m.solve].steps[m.step].kind)].filter(Boolean).join(', ');
        const b = press(name, e => see(e.currentTarget, li, { ...m, better: null })); b.dataset.moment = `better ${m.solve} ${m.step}`; top.append(b, el('span', 'facts', [caption('critique.better.by', { t: num(m.better.lost) }), less(m.better)].filter(Boolean).join(', ')));
        const was = li.appendChild(el('p', 'critique-way')); was.append(el('span', 'facts', caption('critique.better.was')), ` ${s.toks.join(' ')}`);
        const now = li.appendChild(el('p', 'critique-way')); now.append(el('span', 'facts', caption('critique.better.now')), ' ', el('b', '', m.better.toks.join(' ')));
      }
      out.push(el('h3', 'critique-head', caption('critique.better')), ...(one ? [] : [el('p', 'facts', caption(`critique.better.all${other ? '.other' : ''}`, { t: saved(FilmCoach.saving(r, per)) }))]), ul);
    }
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
        const found = FilmCoach.points({ t: r.t, solves: [x] }, (_, k) => better(i, k), two).filter(p => !/^(auf|back)$/.test(p.how)).slice(0, 2), fixed = x.steps.flatMap((s, k) => s.slips.map(y => ({ step: k, after: y.from, to: y.to, seconds: y.seconds }))).sort((a, b) => b.seconds - a.seconds), words = [...fixed.slice(0, 1).map(y => caption('critique.corrected.row', { moves: fixedAs(list[i].steps[y.step], y) })), ...found.map(p => caption(`critique.row.${p.how === 'way' && ALG.test(p.kind) ? 'algs' : cause(p)}`, { step: p.kind ? parts(p) : '' }))].slice(0, 2).join(caption('critique.comma')), m = fixed[0] || found[0] && found[0].moments && found[0].moments[0];
        const b = press('', () => go(list[i].solve, m ? place(list[i].steps[m.step], m.after) : 0), 'critique-solve'); b.append(el('span', '', String(i + 1)), el('b', 'num', (list[i].solve.result || x.seconds).toFixed(2)), el('span', 'facts', words)); ul.appendChild(el('li')).append(b);
      });
      out.push(ul);
    }
    box.replaceChildren(...out); if (typeof FilmClip !== 'undefined') FilmClip.redrawn(k => [...box.querySelectorAll('[data-moment]')].find(b => b.dataset.moment === k));
  }
  return { has, draw, read, way, outer, place };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Critique };
