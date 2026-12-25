/**
 * Which cases are drilled: sets, groups of a set, several at once, single cases left out or taken in. A choice is
 *   { sets: { oll: 1, zbll: ['t', 'u'] }, own: { 'zbll:zbll/t-12': 0 } }     (1: every group; own: 0 left out, 1 taken in)
 * and beside it which of them: 'mine' (known), 'learning', 'picked' (with a main alg), 'every'. The rules come first, then the panel.
 */
'use strict';

const CasePicker = (() => {
  // ---- the rules ----------------------------------------------------------------------------------------------------------------------
  const keyOf = x => `${x.set}:${x.id}`, clean = (c) => ({ sets: { ...c.sets }, own: { ...c.own } });
  /** the sets with anything in them */
  const setsOf = c => [...new Set([...Object.keys(c.sets), ...Object.keys(c.own || {}).filter(k => c.own[k]).map(k => k.split(':')[0])])];
  const inGroup = (c, x) => c.sets[x.set] === 1 || (Array.isArray(c.sets[x.set]) && c.sets[x.set].includes(x.group));
  const fits = (x, which) => (which === 'every' ? true : which === 'learning' ? x.mark === 'learning' : which === 'picked' ? x.picked : !!x.mark || !x.asked);
  function lit(c, which, x) { const own = (c.own || {})[keyOf(x)]; return own === undefined ? inGroup(c, x) && fits(x, which) : !!own; }
  /** the cases drilled; one that is in two sets: once */
  function picked(all, c, which) { const seen = new Set(); return all.filter(x => lit(c, which, x) && !seen.has(x.id) && seen.add(x.id)); }
  const without = (own, set, is = () => true) => Object.fromEntries(Object.entries(own).filter(([k]) => !(k.startsWith(`${set}:`) && is(k.slice(set.length + 1)))));
  function toggleSet(c, set) { const n = clean(c), on = setsOf(c).includes(set); n.own = without(n.own, set); if (on) delete n.sets[set]; else n.sets[set] = 1; return n; }
  /** groups: all of the set's; ids: the cases of this one */
  function toggleGroup(c, set, group, groups, ids) {
    const n = clean(c), was = n.sets[set] === 1 ? groups : n.sets[set] || [], now = was.includes(group) ? was.filter(g => g !== group) : groups.filter(g => g === group || was.includes(g));
    n.own = without(n.own, set, id => ids.includes(id));
    if (now.length === groups.length) n.sets[set] = 1; else if (now.length) n.sets[set] = now; else delete n.sets[set];
    return n;
  }
  function toggleCase(c, which, x) {
    const n = clean(c), want = !lit(c, which, x), k = keyOf(x);
    delete n.own[k];
    if (lit(n, which, x) !== want) n.own[k] = want ? 1 : 0;
    return n;
  }
  const same = (a, b) => { const t = c => JSON.stringify([Object.keys(c.sets).sort().map(k => [k, c.sets[k]]), Object.entries(c.own || {}).sort()]); return t(a) === t(b); };
  /** in words, by the sets of the manifest */
  function say(c, setOf) {
    const l = setsOf(c).map(setOf).filter(Boolean).map((S) => { const g = c.sets[S.id]; return Array.isArray(g) ? `${S.name} ${g.length > 3 ? caption('cases.groups', { n: g.length }) : g.map(f => (S.subs.find(s => s[0] === f) || [])[1]).filter(Boolean).join(', ')}` : S.name; });
    return l.length > 3 ? caption('cases.sets', { n: l.length }) : l.length > 1 ? caption('cases.and', { a: l.slice(0, -1).join(', '), b: l[l.length - 1] }) : l[0] || '';
  }

  // ---- the panel, in place of the settings ----------------------------------------------------------------------------------------------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (cls, text, on, press) => { const b = el('button', cls, text); b.type = 'button'; if (on !== null) b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', press); return b; };
  let opened = new Set(), mouse = false;
  /** of: { choice, which, mine: the method's sets, all: the cases of the chosen sets, menu: every set of the manifest, change(choice), draw(canvas, case) } */
  function paint(box, of) {
    const { choice: c, all, menu, mine } = of, on = setsOf(c), held = box.contains(document.activeElement) && document.activeElement.dataset.k, top = box.scrollTop;
    const act = (b, k) => { b.dataset.k = k; b.addEventListener('pointerup', () => { mouse = true; }); return b; }, n = picked(all, c, of.which).length;
    const head = el('div', 'picker-head');
    head.append(el('h3', '', caption('cases.title')), el('span', 'picker-count', caption(n === 1 ? 'cases.count.one' : 'cases.count', { n })));
    const groups = new Map();
    for (const S of menu) { const m = mine.includes(S.id) ? caption('cases.method') : S.menu; if (!groups.has(m)) groups.set(m, []); groups.get(m).push(S); }
    // the sets of the method and what is chosen; the others behind one press
    const rows = el('div', 'picker-sets'), rest = el('details', 'picker-more'), first = caption('cases.method');
    rest.append(el('summary', '', caption('cases.more')));
    rest.firstChild.dataset.k = 'more';
    rest.open = opened.has('more');
    rest.addEventListener('toggle', () => { if (rest.open) opened.add('more'); else opened.delete('more'); });
    for (const m of [first, ...[...groups.keys()].filter(k => k !== first)]) {
      if (!groups.has(m)) continue;
      const r = (m === first || groups.get(m).some(S => on.includes(S.id)) ? rows : rest).appendChild(el('div', 'setting')), seg = el('div', 'seg');
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', m);
      r.append(el('span', 'setting-name', m), seg);
      for (const S of groups.get(m)) { const b = act(button('chip', S.name, on.includes(S.id), () => of.change(toggleSet(c, S.id))), `s:${S.id}`); b.title = S.title || S.name; b.append(el('span', 'chip-count', String(S.n))); seg.append(b); }
    }
    const list = el('div', 'picker-list');
    for (const id of on) {
      const S = menu.find(s => s.id === id), of_ = all.filter(x => x.set === id), many = S && S.subs.length > 1;
      if (!S || !of_.length) continue;
      const s = list.appendChild(el('section', 'picker-set'));
      s.append(el('h4', '', `${S.name}, ${caption('cases.of', { n: of_.filter(x => lit(c, of.which, x)).length, total: of_.length })}`));
      if (many) {
        const seg = s.appendChild(el('div', 'seg picker-groups'));
        for (const [file, label, count] of S.subs) { const g = of_.filter(x => x.group === file), b = act(button('chip', label, inGroup(c, { set: id, group: file }), () => of.change(toggleGroup(c, id, file, S.subs.map(x => x[0]), g.map(x => x.id)))), `g:${id}:${file}`); b.append(el('span', 'chip-count', String(count))); seg.append(b); }
      }
      // single cases: what is lit is drilled
      const d = s.appendChild(el('details', 'picker-cases')), tiles = () => {
        if (d.querySelector('.picker-tiles')) return;
        for (const [file, label] of S.subs) {
          const g = of_.filter(x => x.group === file && (inGroup(c, x) || lit(c, of.which, x)));
          if (!g.length) continue;
          if (many) d.append(el('h5', '', label));
          const t = d.appendChild(el('div', 'picker-tiles'));
          for (const x of g) {
            const is = lit(c, of.which, x), b = act(button('picker-tile', undefined, is, () => of.change(toggleCase(c, of.which, x))), `c:${keyOf(x)}`), k = el('canvas');
            k.setAttribute('aria-hidden', 'true');
            b.append(k, el('span', '', x.name));
            t.append(b);
            of.draw(k, x);
          }
        }
      };
      d.append(el('summary', '', caption('cases.single')));
      d.firstChild.dataset.k = `d:${id}`;
      d.open = opened.has(id);
      if (d.open) tiles();
      d.addEventListener('toggle', () => { if (d.open) { opened.add(id); tiles(); } else opened.delete(id); });
    }
    if (rest.childNodes.length > 1) rows.append(rest);
    if (!on.length) list.append(el('p', 'frame-dim', caption('cases.none')));
    box.replaceChildren(head, rows, list);
    box.scrollTop = top;
    const back = held && !mouse && box.querySelector(`[data-k="${CSS.escape(held)}"]`);
    if (back) back.focus({ preventScroll: true });
    mouse = false;
  }
  return { keyOf, setsOf, inGroup, lit, picked, toggleSet, toggleGroup, toggleCase, same, say, paint };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { CasePicker };
