/**
 * The averages of the solver's written solves, beside those of the pros at a chosen speed (data/train/pros.json). Loaded when they are asked for.
 */
'use strict';

const SolvesNumbers = (() => {
  const LEAST = 10, MOST = 1000;
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  // what is shown, in the order of a solve. moves: this many of the solve's moves for one of it; -1: more is better; 0: neither
  const ROWS = [['moves', 1], ['first', 1], ['with', -1], ['pair', 1], ['back', 0], ['last', 1], ['block1', 1], ['block2', 1], ['corners', 1], ['edges', 1], ['rotations', 1], ['slices', 0]];
  let pros = null, turn = 0, level = null;
  const kept = new Map();      // scramble + text -> what SolveStats says
  /** solves in the same method and with the same hand: [{ key, method, hand, solves }], the largest group first */
  function groups(solves, methodOf) {
    const m = new Map();
    for (const x of solves) { const v = methodById(methodOf(x)), method = v ? v.name : methodOf(x), hand = x.hand === 'oh' ? 'oh' : '2h', key = `${method} ${hand}`; (m.get(key) || m.set(key, { key, method, hand, solves: [] }).get(key)).solves.push(x); }
    return [...m.values()].sort((a, b) => b.solves.length - a.solves.length);
  }
  function of(x, method) {
    const key = `${method}|${x.scramble}|${x.text}`;
    if (!kept.has(key)) { let s = null; try { s = SolveStats.of({ scramble: x.scramble, lines: x.text.split('\n').map(l => SolveHistory.moves(l).split(/\s+/).filter(Boolean)), way: method === 'Roux' ? 'blocks' : 'cross' }); } catch (e) { /* no cube comes out of it */ } kept.set(key, s && s.way ? s : null); }
    return kept.get(key);
  }
  /** where the most moves go beside the pros: { key, more: moves a solve }, or null when nothing stands out from chance */
  function most(mine, theirs) {
    let best = null;
    for (const key of ['first', 'pair', 'last', 'block1', 'block2', 'corners', 'edges']) {
      if (!mine[key] || !theirs[key]) continue;
      // (a pair that comes with the cross is a pair less to do after it: the turns it took there are no loss)
      const pairs = key === 'pair' ? 4 - (mine.with ? mine.with[0] : 0) : 1, came = key === 'first' && mine.with && theirs.with && theirs.pair ? (mine.with[0] - theirs.with[0]) * theirs.pair[0] : 0, more = (mine[key][0] - theirs[key][0]) * pairs - came, chance = 2 * Math.hypot(mine[key][1] / Math.sqrt(mine[key][2]), theirs[key][1] / Math.sqrt(theirs.n)) * pairs;
      if (more > Math.max(1, chance) && (!best || more > best.more)) best = { key, more };
    }
    return best;
  }
  // without the solves where an alg went wrong: one of 130 turns says nothing about the others, and hides what they have in common
  function usual(l) { const s = l.map(x => x.moves).sort((a, b) => a - b), m = s[s.length >> 1]; return l.filter(x => !(x.moves > 1.6 * m)); }
  /** clearly more rotations a solve than the pros need */
  const turned = (mine, theirs) => { const a = mine.rotations, b = theirs.rotations; return a && b && a[0] - b[0] > Math.max(1, 2 * Math.hypot(a[1] / Math.sqrt(a[2]), b[1] / Math.sqrt(theirs.n))) ? { n: a[0], of: b[0] } : null; };
  const levels = l => l.map((r, i) => ({ ...r, i, name: r.under === null ? caption('numbers.all') : i === 1 ? caption('numbers.under', { n: r.under }) : r.under >= 99 ? caption('numbers.over', { n: l[i - 1].under }) : caption('numbers.between', { a: l[i - 1].under, b: r.under }) }));
  // the pros one step faster than the solver; without a time all of them
  const nextLevel = (l, seconds) => { if (!seconds) return 0; let at = 0; for (let i = 1; i < l.length; i++) if (l[i].under < 99 && l[i].under <= seconds) at = i; return at || (l.length > 1 ? 1 : 0); };
  const num = (key, v) => (key === 'back' ? `${Math.round(100 * v)}%` : v.toFixed(1));

  /** into box: the averages of these solves; seconds(hand): the solver's average */
  async function draw(box, solves, methodOf, seconds) {
    const mine = ++turn, all = groups(solves, methodOf), g = all.find(x => x.key === draw.group) || all[0];
    if (!pros) { try { pros = await (await fetch('data/train/pros.json?v=29979098')).json(); } catch (e) { pros = {}; } if (mine !== turn) return; }
    if (!g) return;
    const some = g.solves.filter(x => x.text).slice(0, MOST), times = (g.solves.some(x => x.text) ? g.solves.filter(x => x.text) : g.solves).map(x => x.result).filter(x => x > 0), out = [];
    for (let i = 0; i < some.length; i++) { const s = of(some[i], g.method); if (s) out.push(s); if (i % 20 === 19) { await new Promise(r => setTimeout(r)); if (mine !== turn) return; } }
    const l = levels((pros[g.method] || {})[g.hand] || []), key = `${g.key}`, at = level && level.key === key && l[level.at] ? level.at : nextLevel(l, seconds(g.hand)), theirs = l[at], own = SolveStats.mean(usual(out)), odd = out.length - usual(out).length, enough = out.length >= LEAST;
    const head = el('h2', '', caption('numbers.title')), pick = el('div', 'numbers-pick');
    if (all.length > 1) { const s = pick.appendChild(el('select', 'select')); s.id = 'numbers-group'; s.setAttribute('aria-label', caption('numbers.group')); for (const x of all) { const o = s.appendChild(el('option', '', `${x.method} ${x.hand.toUpperCase()} (${x.solves.length})`)); o.value = x.key; o.selected = x === g; } s.addEventListener('change', () => { draw.group = s.value; draw(box, solves, methodOf, seconds); }); } else pick.append(el('span', '', `${g.method} ${g.hand.toUpperCase()}`));
    if (l.length > 1) { const w = pick.appendChild(el('label', '', `${caption('numbers.beside')} `)), s = w.appendChild(el('select', 'select')); s.id = 'numbers-level'; for (const x of l) { const o = s.appendChild(el('option', '', x.name)); o.value = x.i; o.selected = x.i === at; } s.addEventListener('change', () => { level = { key, at: +s.value }; draw(box, solves, methodOf, seconds).then(() => box.querySelector('#numbers-level').focus()); }); }
    const from = el('p', 'facts', enough ? caption('numbers.from', { n: out.length.toLocaleString(), total: some.length.toLocaleString() }) : caption('numbers.few', { n: out.length, least: LEAST }));
    const table = el('table', 'numbers'), top = table.createTHead().insertRow(), body = table.createTBody();
    top.append(el('th', ''), el('th', 'num', enough ? caption('numbers.these') : ''), el('th', 'num', theirs ? caption('numbers.pros') : ''));
    const gap = enough && theirs ? most(own, theirs) : null;
    if (times.length > 1) { const r = body.insertRow(); r.dataset.key = 'time'; top.children[1].textContent = caption('numbers.these'); r.append(el('th', '', caption('numbers.time')), el('td', 'num', `${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2)} s`), el('td', 'num')); }
    for (const [k, more] of ROWS) {
      const a = enough && own[k], b = theirs && theirs[k];
      if (!a && !b) continue;
      const r = body.insertRow(); r.dataset.key = k; if (gap && gap.key === k) r.className = 'most';
      r.append(el('th', '', caption(`numbers.${k}`)), el('td', 'num', a ? num(k, a[0]) : ''), el('td', 'num', b ? num(k, b[0]) : ''));
      if (!more) r.classList.add('either');
    }
    const spun = enough && theirs ? turned(own, theirs) : null, say = gap ? el('p', 'numbers-most', caption('numbers.most', { what: caption(`numbers.${gap.key}`).toLowerCase(), n: gap.more.toFixed(1) })) : spun ? null : enough && theirs ? el('p', 'numbers-most', caption('numbers.even')) : null;
    const spins = spun ? el('p', 'numbers-most', `${caption('numbers.turned', { n: spun.n.toFixed(1), of: spun.of.toFixed(1) })} `) : null; if (spins) { const a = el('a', '', caption('critique.tip', { topic: caption('tips.slots') })); a.href = 'train.html#tip/slots'; spins.append(a); }
    if (odd && enough) from.append(` ${caption(odd === 1 ? 'numbers.odd.one' : 'numbers.odd', { n: odd })}`);
    box.replaceChildren(head, pick, from, ...(say ? [say] : []), ...(spins ? [spins] : []), table, ...(theirs ? [el('p', 'facts', caption('numbers.source', { n: theirs.n.toLocaleString() }))] : [el('p', 'facts', caption('numbers.nopros'))]));
    box.dataset.for = `${g.key} ${out.length}`;
  }
  return { draw, groups, most, usual, turned, levels, nextLevel };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolvesNumbers };
