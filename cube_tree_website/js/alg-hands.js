/**
 * From two hands to one: the algs a solver uses, with what they cost one-handed, those that lose the most time first; one press takes a better one for one hand only.
 * rows() works it out, draw() puts it on the Algs page.
 */
'use strict';

const AlgHands = (() => {
  const FIRST = 20, LEAST = 3;      // rows at first; 1/100 s below which an alg is good enough
  const least = (l, f) => l.reduce((a, b) => (a && f(a) <= f(b) ? a : b), null);
  /**
   * cases: [{ set, k, i, id, n: cases of its set, main: the algs in use with two hands ([]: the best one), two, one: the case's algs for each hand, best first: { alg, cs, cost } }];
   * price(set, alg, hand): { cs, cost } of an alg that is not in the list, or null.
   * [{ ..., now, best, both: the best with either hand, when it is another one, loses: 1/100 s }], the most time a solve first
   */
  function rows(cases, price) {
    const out = [];
    for (const c of cases) {
      const twice = new Map(c.two.map(a => [a.alg, a])), once = new Map(c.one.map(a => [a.alg, a])), of = (alg, m, hand) => { const a = m.get(alg) || price(c.set, alg, hand); return a && { alg, cs: a.cs, cost: a.cost }; };
      const now = least((c.main.length ? c.main : c.two.slice(0, 1).map(a => a.alg)).map(a => of(a, once, 'oh')).filter(Boolean), a => a.cost), best = least(c.one, a => a.cost);
      if (!now || !best || now.cost - best.cost < LEAST || now.cs <= best.cs) continue;
      const sum = least([...c.one.map(a => [a, twice.get(a.alg)]), ...c.two.map(a => [once.get(a.alg), a])].filter(p => p[0] && p[1]), p => p[0].cost + p[1].cost), both = sum && sum[0];
      out.push({ ...c, now, best, both: both && both.alg !== best.alg && both.alg !== now.alg && both.cost < now.cost - LEAST && both.cs > best.cs && both.cs < now.cs ? both : null, loses: now.cs - best.cs });
    }
    // (a case of a small set comes up more often)
    return out.sort((a, b) => (b.now.cost - b.best.cost) / b.n - (a.now.cost - a.best.cost) / a.n);
  }

  const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
  let all = false;
  // of: { box, note, rows, any: algs in use at all, title(row), secs(row, alg), html(alg), used(id): algs for one hand, take(row, alg), open(row), picture(canvas, row) }
  function draw(of) {
    const l = of.rows; of.box.innerHTML = ''; of.note.textContent = l.length ? caption(l.length === 1 ? 'onehand.sum.one' : 'onehand.sum', { n: l.length }) : '';
    if (!l.length) { of.box.append(el('p', 'grid-empty', caption(of.any ? 'onehand.done' : 'onehand.none'))); return; }
    const wrap = of.box.appendChild(el('div', 'worth onehand')), list = wrap.appendChild(el('ol', 'worth-list'));
    for (const r of all ? l : l.slice(0, FIRST)) {
      const row = list.appendChild(el('li', 'onehand-row')), open = row.appendChild(el('button', 'worth-open')), canvas = el('canvas'), algs = row.appendChild(el('div', 'onehand-algs'));
      open.type = 'button'; open.title = caption('onehand.open'); canvas.setAttribute('aria-hidden', 'true'); open.append(canvas, el('span', 'worth-name', of.title(r))); open.addEventListener('click', () => of.open(r)); of.picture(canvas, r);
      const line = (kind, a) => {
        const b = algs.appendChild(el(kind === 'now' ? 'div' : 'button', `onehand-alg ${kind}`)), alg = el('span', 'alg'); alg.innerHTML = of.html(a);
        b.append(el('span', 'kind', caption(`onehand.${kind}`)), alg, el('span', 'num', of.secs(r, a)));
        if (kind === 'now') return;
        b.type = 'button'; b.dataset.alg = a.alg; b.title = caption('onehand.take');
        b.addEventListener('click', () => { of.take(r, a.alg); mark(); });
      };
      line('now', r.now); line('best', r.best); if (r.both) line('both', r.both);
      const mark = () => { const used = of.used(r.id); algs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(used.includes(b.dataset.alg)))); }; mark();
    }
    if (l.length > FIRST) { const b = wrap.appendChild(el('button', 'btn worth-more', all ? caption('worth.less') : caption('onehand.all', { n: l.length }))); b.type = 'button'; b.addEventListener('click', () => { all = !all; draw(of); if (!all) window.scrollTo(0, 0); }); }
    list.addEventListener('keydown', (e) => {
      const d = { ArrowUp: -1, ArrowDown: 1 }[e.key], b = [...list.querySelectorAll('.onehand-alg.best')], at = b.findIndex(x => x.closest('li').contains(e.target)); if (!d || at < 0) return;
      e.preventDefault(); if (b[at + d]) b[at + d].focus();
    });
    const first = list.querySelector('.onehand-alg.best'); if (first && !document.activeElement.matches('input')) first.focus({ preventScroll: true });
  }
  return { rows, draw };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { AlgHands };
