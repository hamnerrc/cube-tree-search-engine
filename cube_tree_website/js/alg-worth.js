/**
 * Worth learning: groups of algs of all sets in the order that takes the most off the average for each alg learned (data/algs/worth/worth.json, research/tools/worth.js).
 * plan() and rows() say which order fits and what is left of it; draw() puts them on the Algs page.
 */
'use strict';

const AlgWorth = (() => {
  const LOOKS = ['eoll', 'ocll', 'cpll', 'epll'], FIRST = 10;
  /** which way of ending a solve a method has: any last pair, one with the edges oriented, the corners placed before, Roux; '' for the others */
  function planOf(method, known = () => false) {
    if (!method) return '';
    if (method.id === 'LBL') return LOOKS.every(known) ? 'cfop' : '';
    if (method.pairs) return 'cfop';
    if (/^(ZZ|Petrus$|LEOR$|APB$|Nautilus-LSLL$)/.test(method.id)) return 'zz';
    if (/^(YruRU|2GR)$/.test(method.id)) return 'placed';
    return /^Roux/.test(method.id) ? 'roux' : '';
  }
  /** the order to go by: from two looks, from all of OLL and PLL, or with COLL as well. known(set): every case of it */
  function order(data, hand, plan, known, slower = 1) {
    // (looking slows down more than turning, so there is an order for solvers of several speeds: the nearest)
    const pace = (data.paces || [1]).reduce((a, b) => (Math.abs(Math.log(b / slower)) < Math.abs(Math.log(a / slower)) ? b : a)), as = pace === 1 ? '' : `@${pace}`;
    const of = (data.hands[hand] || {}), has = from => of[`${plan}-${from}${as}`] && { ...of[`${plan}-${from}${as}`], pace };
    return (plan !== 'roux' && known('pll') && (plan === 'placed' || known('oll')) && ((known('coll') && has('coll')) || has('full'))) || has('two') || null;
  }
  const casesOf = runs => { const out = []; for (let i = 0; i < runs.length; i += 2) for (let n = 0; n < runs[i + 1]; n++) out.push(runs[i] + n); return out; };
  /** what is left to learn: [{ set, kind, name, cases, left: cases not known, mirrors, saves: seconds a solve, of a solver as fast as the order is for (o.pace) }] in order. isKnown(set, case number) */
  function rows(data, o, isKnown) {
    const out = [];
    for (let i = 0; i < o.order.length; i += 4) {
      const [g, , mirrors, ms] = o.order.slice(i, i + 4), [set, kind, name, runs] = data.groups[g], cases = casesOf(runs), left = cases.filter(n => !isKnown(set, n));
      if (left.length && ms > 0) out.push({ set, kind, name, cases, left, mirrors, saves: ms / 1000 * left.length / cases.length });
    }
    return out;
  }

  // ---- on the page. of: { box, note, data, hand, method, names(set), set(id), mark(set, id), setMark(set, ids, mark), open(set, k, i), picture(canvas, set, state), load(set, k), nick }
  let all = false;
  const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
  const small = s => (s >= 0.0995 ? s.toFixed(2) : s >= 0.00095 ? s.toFixed(3) : '<0.001');
  function draw(of) {
    const at = (set, n) => { let k = 0; const l = of.names(set); while (n >= l[k].length) n -= l[k++].length; return [k, n, l[k][n][0]]; }, idOf = (set, n) => at(set, n)[2];
    const knows = set => of.names(set).every(sub => sub.every(c => of.mark(set, c[0]) === 'known')), plan = planOf(of.method, knows), slower = Pace.factor(of.hand, plan === 'roux' ? { set: 'cmll' } : undefined), o = plan && order(of.data, of.hand.slice(0, 2), plan, knows, slower);
    of.box.innerHTML = '';
    if (!o) { of.note.textContent = ''; of.box.append(el('p', 'grid-empty', caption('worth.none'))); return 0; }
    const l = rows(of.data, o, (set, n) => of.mark(set, idOf(set, n)) === 'known'), secs = r => r.saves * slower / o.pace;
    if (!l.length) { of.note.textContent = ''; of.box.append(el('p', 'grid-empty', caption(o.order.length ? 'worth.done' : 'worth.slow'))); return 0; }
    of.note.replaceChildren(...Pace.words('worth.sum', { t: small(l.reduce((a, r) => a + secs(r), 0)) }, of.hand));
    const wrap = of.box.appendChild(el('div', 'worth')), head = wrap.appendChild(el('div', 'worth-head')), list = wrap.appendChild(el('ol', 'worth-list'));
    head.append(el('span', '', ''), el('span', '', caption('worth.group')), el('span', 'num', caption('worth.algs')), el('span', 'num', caption('worth.off')), el('span'));
    for (const [n, r] of (all ? l : l.slice(0, FIRST)).entries()) {
      const S = of.set(r.set), [k, i, id] = at(r.set, r.left[0]), row = list.appendChild(el('li', 'worth-row')), open = row.appendChild(el('button', 'worth-open')), canvas = el('canvas'), ids = r.left.map(x => idOf(r.set, x)), learning = ids.filter(x => of.mark(r.set, x) === 'learning').length;
      const sub = r.kind === 'coll' ? of.nick(r.name) || r.name : r.name, set = r.kind === r.set ? S.name : r.kind.toUpperCase();
      open.type = 'button'; open.title = caption('worth.open'); canvas.setAttribute('aria-hidden', 'true');
      const label = el('span', 'worth-name', `${set}${sub ? ` ${sub}` : ''}`), of_ = r.left.length < r.cases.length ? caption('worth.left', { n: r.left.length, of: r.cases.length }) : String(r.left.length);
      if (r.mirrors) label.append(el('small', '', caption(r.mirrors === 1 ? 'worth.mirror' : 'worth.mirrors', { n: r.mirrors })));
      open.append(el('span', 'worth-n', String(n + 1)), canvas, label);
      open.addEventListener('click', () => of.open(r.set, k, i));
      of.load(r.set, k).then(cs => canvas.isConnected && of.picture(canvas, r.set, cs[i].state), () => null);
      const learn = el('button', 'btn worth-learn', caption(learning ? 'worth.learning' : 'worth.learn')); learn.type = 'button'; learn.setAttribute('aria-pressed', String(learning > 0)); learn.setAttribute('aria-label', `${learn.textContent}: ${label.firstChild.textContent}`);
      learn.addEventListener('click', () => { of.setMark(r.set, ids, learning ? '' : 'learning'); draw(of); const b = of.box.querySelectorAll('.worth-learn')[n]; if (b) b.focus({ preventScroll: true }); });
      row.append(el('span', 'num', of_), el('span', 'num', caption('worth.secs', { t: small(secs(r)) })), learn);
    }
    if (l.length > FIRST) { const b = wrap.appendChild(el('button', 'btn worth-more', all ? caption('worth.less') : caption('worth.all', { n: l.length }))); b.type = 'button'; b.addEventListener('click', () => { all = !all; draw(of); if (!all) window.scrollTo(0, 0); }); }
    wrap.append(el('p', 'hint', caption(`worth.how.${plan === 'roux' ? 'roux' : 'usual'}`)));
    // up and down through the buttons of the same kind
    list.addEventListener('keydown', (e) => {
      const d = { ArrowUp: -1, ArrowDown: 1 }[e.key], kind = d && ['.worth-open', '.worth-learn'].find(q => e.target.matches(q)); if (!kind) return;
      const b = [...list.querySelectorAll(kind)], to = b[b.indexOf(e.target) + d]; e.preventDefault(); if (to) to.focus();
    });
    return l.length;
  }
  return { planOf, order, rows, draw };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { AlgWorth };
