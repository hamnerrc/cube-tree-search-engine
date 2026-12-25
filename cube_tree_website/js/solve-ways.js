/**
 * Two ways of one solve side by side: from a step on another way is written while the first stays beside it, with the time each takes. Either can be gone on with; one can go.
 */
'use strict';

const SolveWays = (() => {
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  /** the text up to the line a step begins with: what both ways have */
  const upTo = (text, line) => text.split('\n').slice(0, line).map(l => `${l}\n`).join('');
  // the first line in which they differ
  function parts(a, b) { const x = a.split('\n'), y = b.split('\n'); let n = 0; while (n < x.length && n < y.length && x[n].trim() === y[n].trim()) n++; return n; }

  let box = null, drawn = '', gone = null;
  /** page: { box, change(text, other): puts both into the solve, time(text): { seconds, solved } or null, factor() } */
  let page = null;
  function bind(of) { page = of; box = of.box; }
  /** here: the text in the editor, other: the way beside it ('' none), key: which solve */
  function render(here, other, key) {
    if (!box) return;
    if (gone && (gone.key !== key || other)) gone = null;
    const mine = other && page.time(here), its = other && page.time(other), f = page.factor(), sum = JSON.stringify([key, here && other && parts(here, other), other, its && its.seconds * f, mine && mine.seconds * f, mine && mine.solved, !!gone]);
    if (sum === drawn) return;
    drawn = sum;
    box.hidden = !other && !gone;
    box.parentElement.classList.toggle('two', !!other);
    if (box.hidden) { box.replaceChildren(); return; }
    if (!other) {
      const p = el('p', 'dim', `${caption('ways.gone')} `), b = el('button', 'link-btn', caption('session.back')); b.type = 'button'; b.addEventListener('click', () => { const t = gone.text; gone = null; page.change(null, t); });
      p.append(b); box.replaceChildren(p); return;
    }
    const head = el('div', 'way-head'), d = mine && its && mine.solved && its.solved ? (its.seconds - mine.seconds) * f : null, text = el('pre', 'way-text'), n = parts(here, other), go = el('button', 'btn', caption('ways.go')), x = el('button', 'close-x', '×');
    head.append(el('b', '', caption('ways.other')), el('span', 'time', its ? caption(its.solved ? 'solve.time' : 'solve.time.sofar', { t: `${(its.seconds * f).toFixed(2)} s` }) : ''), x);
    other.split('\n').forEach((l, i) => { const c = l.indexOf('//'), s = text.appendChild(el('span', i < n ? 'same' : '')); s.append(c < 0 ? l : l.slice(0, c), ...(c < 0 ? [] : [el('span', 'tok-comment', l.slice(c))]), '\n'); });
    go.type = x.type = 'button'; go.title = caption('ways.go.title'); x.title = caption('ways.remove'); x.setAttribute('aria-label', caption('ways.remove'));
    go.addEventListener('click', () => page.change(other, here));
    x.addEventListener('click', () => { gone = { key, text: other }; page.change(null, ''); });
    const foot = el('div', 'way-foot'); foot.append(go, el('span', 'dim', d === null ? '' : caption(Math.abs(d) < 0.005 ? 'ways.same' : d < 0 ? 'ways.faster' : 'ways.slower', { t: Math.abs(d).toFixed(2) })));
    box.replaceChildren(head, text, foot);
  }
  return { bind, render, upTo, parts };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveWays };
