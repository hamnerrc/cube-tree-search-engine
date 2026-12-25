/**
 * The critique of filmed solves: where the time goes, the most first, each with its moments. A press on a moment shows the solve there. Loaded when it is asked for.
 */
'use strict';

const Critique = (() => {
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const MOST = 5, LEAST = 0.05, moves = l => l.replace(/\/\/.*$/, '').split(/\s+/).filter(Boolean), turning = t => !/^[xyz]/.test(t);
  const clock = ms => `${Math.floor(ms / 60000)}:${(ms / 1000 % 60).toFixed(1).padStart(4, '0')}`;
  /** the steps of a filmed solve as it is written now, or null when it is no longer the one in the film. from: where a step's moves begin in the text */
  function read(x) {
    if (!x.film || !x.text) return null;
    let from = 0; const lines = x.text.split('\n').map(l => { const toks = moves(l), at = from; from += toks.length; return { name: (l.split('//')[1] || '').replace(/\(.*?\)/, '').trim(), toks, from: at }; }).filter(s => s.toks.some(turning));
    if (lines.length !== x.film.at.length) return null;
    return { solve: x, steps: lines.map((s, i) => ({ ...s, at: x.film.at[i].map(t => x.film.from + t) })) };
  }
  // the move of the text that a moment stands before: `after` of the step's turns are done
  function place(step, after = 0) { const turns = step.toks.map((t, i) => (turning(t) ? i : -1)).filter(i => i >= 0), k = Math.round(after * turns.length / step.at.length); return step.from + (k >= turns.length ? step.toks.length : k ? turns[k - 1] + 1 : 0); }
  const has = x => !!(x.film && x.text);
  /** the critique of some solves: FilmCoach's, with what belongs to it; expect: SolveTime.of for steps */
  function of(solves, expect) { const list = solves.map(read).filter(Boolean); return list.length ? { list, ...FilmCoach.of(list.map(x => ({ steps: x.steps })), expect) } : null; }

  /** into box; go(solve, move): shows a solve at a move */
  function draw(box, solves, { expect, go }) {
    const C = of(solves, expect), out = [el('h2', '', caption('critique.title'))];
    if (!C) { box.replaceChildren(...out, el('p', 'facts', caption('critique.none'))); return; }
    const N = C.solves.length, mean = f => C.solves.reduce((a, s) => a + f(s), 0) / N, still = C.found.filter(f => f.what !== 'turn').reduce((a, f) => a + f.seconds, 0);
    out.push(el('p', 'facts', caption(N === 1 ? 'critique.from.one' : 'critique.from', { n: N, t: mean(s => s.seconds).toFixed(2), tps: mean(s => s.tps).toFixed(1) })), el('p', 'facts', caption('critique.still', { t: still.toFixed(2), p: Math.round(100 * still / mean(s => s.seconds)) })));
    const list = el('ol', 'critique');
    for (const f of C.found.filter(f => f.seconds >= LEAST).slice(0, MOST)) {
      const li = list.appendChild(el('li')), top = li.appendChild(el('p', 'critique-top')), at = li.appendChild(el('p', 'critique-at'));
      li.dataset.what = `${f.what} ${f.kind}`;
      top.append(el('b', '', caption(`critique.${f.what}`, { step: caption(`critique.of.${f.kind}`) })), el('span', 'num', caption('critique.seconds', { t: f.seconds.toFixed(2) })));
      li.insertBefore(el('p', 'hint', caption(`critique.${f.what}.${/^pair/.test(f.kind) ? 'pair' : f.kind === 'last' ? 'pll' : f.kind}`)), at);
      for (const m of f.moments) {
        const x = C.list[m.solve], b = at.appendChild(el('button', 'btn tiny', caption('critique.moment', { solve: x.solve.title || m.solve + 1, at: clock(m.at), t: m.seconds.toFixed(2) })));
        b.type = 'button'; b.addEventListener('click', () => go(x.solve, place(x.steps[m.step], m.after)));
      }
    }
    if (!list.children.length) out.push(el('p', 'facts', caption('critique.nothing'))); else out.push(list);
    box.replaceChildren(...out);
  }
  return { has, of, draw, read, place };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Critique };
