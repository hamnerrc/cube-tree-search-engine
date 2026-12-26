/**
 * What stands under the algs of the open case: its relatives (the mirror, the inverse), the cases that look most alike, and what to do from each side.
 * Relatives come from data/algs/relatives (research/tools/relatives.js); the rest is worked out here, once its part is opened.
 */
'use strict';

const CasePanel = (() => {
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const files = new Map();
  /** the relations of a set's subset, or null: { m, i, b, far, '2h': ..., oh: ... } */
  function related(set, k) {
    const v = relatives[set]; if (!v) return Promise.resolve(null);
    const S = AlgData.set(set), url = `data/algs/relatives/${S.whole ? set : `${set}/${S.subs[k][0]}`}.json?v=${v}`;
    if (!files.has(url)) files.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { files.delete(url); return null; }));
    return files.get(url);
  }
  let relatives = {};
  // two algs that belong together, in one number (relatives.js packs them)
  const unpack = n => (n ? { own: (n - 1) % 64, other: Math.floor((n - 1) / 64) % 64, to: Math.floor((n - 1) / 4096) } : null);
  const before = (S, k) => S.subs.slice(0, k).reduce((n, s) => n + s[2], 0);
  // the case a number stands for: of the set, or of the sets after it
  function placed(set, n, far = []) {
    for (const id of [set, ...far]) { const S = AlgData.set(id); if (n < S.n) { let k = 0; while (n >= S.subs[k][2]) { n -= S.subs[k][2]; k++; } return { set: id, k, i: n }; } n -= S.n; }
    return null;
  }
  /** [{ ways: of 'm', 'i', 'b', self, set, k, i, own }]: the mirror, the inverse and the inverse of the mirror, each case once; own: the alg of this case it is seen by, when only the algs say so */
  function relativesOf(R, set, k, i, hand) {
    if (!R) return [];
    const S = AlgData.set(set), here = before(S, k) + i, at = S.whole ? here : i, h = R[hand.slice(0, 2)] || {}, out = [];
    for (const way of ['m', 'i', 'b']) {
      const by = !hand.endsWith('m') && h[way] ? unpack(h[way][at]) : null, sure = R[way] && R[way][at] >= 0, n = sure ? R[way][at] : by ? by.to : -1;
      if (n < 0) continue;
      const to = placed(set, n, R.far);
      const same = to && out.find(x => x.set === to.set && x.k === to.k && x.i === to.i);
      if (same) same.ways.push(way); else if (to) out.push({ ways: [way], self: n === here, ...to, own: sure ? -1 : by.own });
    }
    return out;
  }

  /** the cases that differ least from this one in what a solver sees, nearest first: [{ i, n: stickers that differ, view: as it lies then }] */
  function alike(states, i, most = 3) {
    const of = s => CaseDiagram.toColours(s), face = of(states[i]);
    return states.map((s, j) => (j === i ? null : { i: j, ...Drill.nearest(face, Drill.views(of(s))) })).filter(x => x && x.n > 0).sort((a, b) => a.n - b.n || a.i - b.i).slice(0, most).map(x => ({ ...x, view: labels(x.view) }));
  }
  const FACE_OF = Object.fromEntries(Object.entries(CaseDiagram.COLOUR_OF_FACE).map(([f, c]) => [c, f])), labels = colours => [...colours].map(c => FACE_OF[c] || '.').join('');

  /** the case from the four sides, each with what is quickest from there: [{ side, state, alg, pre, post, cs }]; a case that looks the same from two sides has them once */
  function sides(roles, state, algs, lead) {
    const out = [], seen = new Set();
    for (let s = 0; s < 4; s++) {
      const from = turned(state, s), key = from.join('');
      if (seen.has(key)) continue;
      seen.add(key);
      let best = null;
      for (const a of algs) { const f = AlgTools.fit(roles, key, a.alg.split(' ')); if (f) { const cs = a.cs + 100 * lead(f.pre, a.alg); if (!best || cs < best.cs) best = { alg: a.alg, pre: f.pre, post: f.post, cs }; } }
      if (best) out.push({ side: s, state: key, ...best });
    }
    return out;
  }
  // the picture with the last layer s quarter turns further and its colours named anew: what is seen when the case lies that way
  const turned = (state, s) => (s ? AlgTools.recolour(AlgTools.act([...state], [AlgTools.U_OF[s]]), s) : [...state]);

  // ---- on the page
  let host = null, shown = '', turn = 0;
  const box = () => document.getElementById('case-more');
  /** page: { open(set, k, i), title(set, id, name), secs(set, cs), mains(id), pref(key, none), setPref(key, value) } */
  function bind(page) { host = page; AlgData.manifest().then((m) => { relatives = m.relatives || {}; }, () => null); }
  const opened = () => host.pref('caseOpen', []);
  function part(name, fill) {
    const d = el('details', 'case-part'), b = d.appendChild(el('summary', '', caption(`algs.${name}`))), into = d.appendChild(el('div', `case-${name}`));
    let done = false; const now = () => { if (!done && d.open) { done = true; fill(into); } };
    b.addEventListener('click', () => setTimeout(() => { const l = opened().filter(x => x !== name); host.setPref('caseOpen', d.open ? [...l, name] : l); now(); }, 0));
    d.open = opened().includes(name); now();
    return d;
  }
  const picture = (state, cube, S) => { const c = el('canvas'); (cube ? CaseDiagram.cubeView : CaseDiagram.topView)(c, S.side ? AlgTools.act([...state], [S.side]).join('') : state, { line: getComputedStyle(document.documentElement).getPropertyValue('--cube-line').trim() }); return c; };
  /** x: { set, k, i, id, c, hand } */
  async function show(x) {
    const key = [x.set, x.id, x.hand, ...host.mains(x.id)].join('|');
    if (shown === key) return;
    shown = key;
    const mine = ++turn, into = box(), S = AlgData.set(x.set);
    const [R, cases, names] = await Promise.all([AlgData.manifest().then((m) => { relatives = m.relatives || {}; return related(x.set, x.k); }), AlgData.subset(x.set, x.k, x.hand), AlgData.names(x.set)]).catch(() => [null, null, null]);
    if (mine !== turn || !names) return;
    const line = el('p', 'case-relatives'), found = relativesOf(R, x.set, x.k, x.i, x.hand), far = await Promise.all(found.map(r => AlgData.names(r.set).catch(() => null)));
    if (mine !== turn) return;
    found.forEach((r, n) => {
      if (!far[n]) return;
      const [id, name] = far[n][r.k][r.i], a = r.own >= 0 && x.c.raw[r.own];
      const p = line.appendChild(el('span', '', `${r.ways.map((w, j) => (j ? caption(`algs.relative.${w}`).toLowerCase() : caption(`algs.relative.${w}`))).join(', ')}: `));
      if (r.self) { p.append(caption('algs.relative.self')); return; }
      const b = p.appendChild(el('button', 'link-btn', host.title(r.set, id, name)));
      b.type = 'button';
      if (a) b.title = caption(`algs.relative.${r.ways[0]}.by`, { alg: a[0] });
      b.addEventListener('click', () => host.open(r.set, r.k, r.i));
    });
    const parts = [];
    if (found.length) parts.push(line);
    if (S.view !== 'cube') {
      parts.push(part('sides', (d) => { Rhythm.model().catch(() => null).then(() => { if (mine === turn) fillSides(d, x, S); }); }));
      if (cases.length > 1) parts.push(part('alike', d => fillAlike(d, x, S, cases, names)));
    }
    into.replaceChildren(...parts);
  }
  function fillSides(d, x, S) {
    const main = host.mains(x.id), hand = x.hand.slice(0, 2), lead = (pre, alg) => (pre && typeof TimeModel !== 'undefined' ? Math.max(0, TimeModel.seconds(`${pre} ${alg}`, hand, true) - TimeModel.seconds(alg, hand, true)) : 0);
    const mine = x.c.algs.filter(a => main.includes(a.alg)), rows = sides(S.roles, x.c.state, mine.length ? mine : x.c.algs.slice(0, 40), lead);
    for (const r of rows) {
      const row = d.appendChild(el('div', 'side-row')), alg = el('span', 'alg');
      const [pre, post] = DoubleTurns.around(r.pre, r.alg, r.post, x.hand); if (pre) alg.append(el('span', 'auf', `(${pre}) `));
      alg.append(DoubleTurns.text(r.alg, x.hand)); if (post) alg.append(el('span', 'auf', ` (${post})`));
      row.append(picture(r.state, false, S), alg, el('span', 'time', host.secs(x.set, r.cs)));
    }
    d.append(el('p', 'dim', caption(mine.length ? 'algs.sides.main' : 'algs.sides.all')));
  }
  function fillAlike(d, x, S, cases, names) {
    for (const a of alike(cases.map(c => c.state), x.i)) {
      const b = d.appendChild(el('button', 'alike-case')); b.type = 'button';
      b.append(picture(a.view, false, S), el('span', '', host.title(x.set, names[x.k][a.i][0], names[x.k][a.i][1])));
      b.title = caption(a.n === 1 ? 'algs.alike.one' : 'algs.alike.n', { n: a.n });
      b.addEventListener('click', () => host.open(x.set, x.k, a.i));
    }
  }
  return { bind, show, relativesOf, placed, unpack, alike, sides, turned };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { CasePanel };
