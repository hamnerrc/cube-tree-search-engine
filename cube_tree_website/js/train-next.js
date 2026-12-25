/**
 * Next, the first page of the Trainer: at most five things to practice, by what they take off an average solve. From the times of the drills
 * (drill.js, train.js), the marks of the algs and the order of what is worth learning (alg-worth.js). One press, or the space bar for the first, starts it.
 */
'use strict';

const TrainNext = (() => {
  const { el } = TrainFrame, T = TrainCases, MOST = 5, TOP = 10, SEEN = 0.005, SLOW = 0.05, STEPS_FROM = 5, FOUND = 15;
  let rows = null, run = 0;
  // the sets of the method, and those with a mark (a set of thousands only when it has one)
  function marked(kind) { const p = T.profile(), l = p ? Object.keys(cubeProfiles.algs(p.id)[kind]) : []; return [...new Set(l.map(id => id.split('/')[0]))].filter(id => AlgData.set(id)); }
  const names = (l, n = 3) => l.slice(0, n).map(x => T.nameOf(x)).join(', ') + (l.length > n ? ', …' : '');

  /** what costs the most among the known algs: { list: the cases, saves }. cost(x): seconds each time it comes */
  function dearest(cases, cost) {
    const l = cases.map(x => ({ x, c: cost(x) })).filter(r => r.c > SLOW).map(r => ({ x: r.x, s: r.x.chance * r.c })).sort((a, b) => b.s - a.s).slice(0, TOP);
    return { list: l.map(r => r.x), saves: l.reduce((n, r) => n + r.s, 0) };
  }
  const start = (drill, choice, which, before = () => null) => () => { before(); T.give({ choice, which }); TrainFrame.go(drill); };
  const pickOf = (l) => { const own = {}; for (const x of l) own[CasePicker.keyOf(x)] = 1; return { sets: {}, own }; };

  // ---- the kinds of rows: { id, name, why, saves: seconds a solve (none: not known), go }
  function known(cases) {
    const st = T.log.stats(Hand.key()), mine = cases.filter(x => x.mark === 'known'), seen = mine.filter(x => st[x.id] && st[x.id].n), out = [];
    const d = dearest(seen, x => Drill.loss(st[x.id], x.should));
    if (d.saves >= SEEN) out.push({ id: 'algs', name: caption(d.list.length === 1 ? 'next.algs.one' : 'next.algs', { n: d.list.length }), why: names(d.list), saves: d.saves, go: start('algs', pickOf(d.list), 'every', () => { T.log.pref('order', 'cost'); }) });
    const look = T.log.stats('look'), few = x => cases.filter(y => y.set === x.set).length >= 4, r = dearest(mine.filter(x => look[x.id] && look[x.id].n && few(x)), x => Drill.loss(look[x.id], x.rec));
    if (r.saves >= SEEN) out.push({ id: 'look', name: caption('next.look'), why: names(r.list), saves: r.saves, go: start('recognition', pickOf(r.list), 'every', () => { T.log.pref('read', 'look'); }) });
    // the part of a set's last layer with the most to gain, of those that are only seen
    const parts = [...new Set(mine.map(x => x.set))].flatMap((set) => {
      const chance = mine.filter(x => x.set === set).reduce((n, x) => n + x.chance, 0), l = Drill.where(T.log.data.reps, Hand.key(), id => id.startsWith(`${set}/`));
      return l.length < 2 ? [] : l.filter(p => ['corners', 'edges', 'auf'].includes(p.part)).map(p => ({ ...p, set, saves: chance * (p.time - p.could) }));
    }).sort((a, b) => b.saves - a.saves);
    if (parts.length && parts[0].saves >= SEEN) { const p = parts[0]; out.push({ id: 'part', name: caption(`next.part.${p.part}`, { set: AlgData.set(p.set).name }), why: caption('where.time', { t: p.time.toFixed(2), could: p.could.toFixed(2) }), saves: p.saves, go: start('recognition', { sets: { [p.set]: 1 }, own: {} }, 'mine', () => { T.log.pref('read', p.part); T.log.pref('how', p.part); }) }); }
    // (what has not been timed says nothing yet)
    if (mine.length && seen.length < mine.length / 2) { const sets = [...new Set(mine.map(x => x.set))]; out.push({ id: 'measure', first: !seen.length, name: caption('next.measure'), why: caption('next.measure.why', { n: mine.length - seen.length, of: mine.length }), go: start('algs', { sets: Object.fromEntries(sets.map(s => [s, 1])), own: {} }, 'mine', () => { T.log.pref('order', 'cost'); }) }); }
    return out;
  }
  function learning(cases) {
    const l = cases.filter(x => x.mark === 'learning');
    if (!l.length) return [];
    const h = Hand.key().slice(0, 2), st = T.log.stats(h), now = Date.now(), daily = DrillLearn.DAILY.includes(T.log.pref('daily')) ? T.log.pref('daily') : DrillLearn.USUAL, isNew = x => !T.log.met(x.id, h, x.alg.alg), p = DrillLearn.plan({ cases: l, isNew, stats: st, daily, now });
    const due = l.filter(x => !isNew(x) && st[x.id] && (st[x.id].back || st[x.id].due <= now)).length, why = [p.today ? caption('next.learning.new', { n: p.today }) : '', due ? caption('next.learning.due', { n: due }) : ''].filter(Boolean).join(', ');
    return why ? [{ id: 'learning', first: true, name: caption('next.learning', { n: l.length }), why, go: start('algs', { sets: Object.fromEntries([...new Set(l.map(x => x.set))].map(s => [s, 1])), own: {} }, 'learning', () => { T.log.pref('order', 'cost'); }) }] : [];
  }
  function steps() {
    const hand = Hand.get(), l = StepsDrill.log.data.steps, out = [];
    for (const step of new Set(l.map(r => r.step))) { const r = Train.lately(l, step, hand); if (r && r.n >= STEPS_FROM && r.lost >= SEEN) out.push({ id: `step-${step}`, name: caption('next.step', { step: StepsDrill.stepName(step) }), why: caption('next.step.why', { n: r.n }), saves: r.lost, go: () => TrainFrame.go(`step/${step}`) }); }
    const own = StepsDrill.own();
    return [...(own.length ? [{ id: 'own', first: true, name: caption('own.of'), why: caption(own.reduce((n, x) => n + x.lost, 0) < 0.05 ? (own.length === 1 ? 'own.picked.one' : 'own.picked') : own.length === 1 ? 'own.due.one' : 'own.due', { n: own.length, t: own.reduce((n, x) => n + x.lost, 0).toFixed(1) }), go: () => TrainFrame.go('own') }] : []), ...out.sort((a, b) => b.saves - a.saves).slice(0, 2)];
  }
  /** the first group in the order of what is worth learning that has a case the solver neither knows nor learns */
  async function worth() {
    const p = T.profile(), man = await AlgData.manifest(), method = p && ((p.answers || {}).method || {})[Hand.get()], m = method && methodById(method);
    if (!m || !man.worth) return [];
    const marks = cubeProfiles.algs(p.id), sets = (p.answers || {}).knownSets || [], ids = new Map(), has = (set, id) => marks.known[id] || marks.learning[id] || (sets.includes(set) && !marks.learning[id]);
    const idsOf = async (set) => { if (!ids.has(set)) ids.set(set, (await AlgData.names(set)).flat().map(c => c[0])); return ids.get(set); }, all = new Set();
    for (const set of ['oll', 'pll', 'coll', 'eoll', 'ocll', 'cpll', 'epll'].filter(s => AlgData.set(s))) if (sets.includes(set) || (await idsOf(set)).every(id => has(set, id))) all.add(set);
    const plan = AlgWorth.planOf(m, s => all.has(s)), slower = Pace.factor(Hand.key(), plan === 'roux' ? { set: 'cmll' } : undefined), data = plan && await AlgData.getJSON(`worth/worth.json?v=${man.worth.worth}`), o = plan && AlgWorth.order(data, Hand.key().slice(0, 2), plan, s => all.has(s), slower);
    if (!o) return [];
    for (const r of AlgWorth.rows(data, o, () => false)) {
      const l = await idsOf(r.set), left = r.cases.filter(n => !has(r.set, l[n]));
      if (!left.length) continue;
      const S = AlgData.set(r.set), name = `${r.kind === r.set ? S.name : r.kind.toUpperCase()} ${r.name}`.trim();
      return [{ id: 'worth', name: caption('next.worth', { name }), why: caption(left.length === 1 ? 'next.worth.one' : 'next.worth.why', { n: left.length }), saves: r.saves * left.length / r.cases.length * slower / o.pace, href: 'algs.html#worth' }];
    }
    return [];
  }
  // XCrosses, until some have been found that hardly take longer than the cross: the most they could save, so it has no place among the seconds of the others
  async function skill() {
    const p = T.profile(), hand = Hand.get(), method = p && ((p.answers || {}).method || {})[hand] || 'CFOP', own = Number(((p || {}).answers || {})[hand === 'oh' ? 'speedOh' : 'speed']) || 0;
    if (own > 12 || StepsDrill.log.data.steps.filter(r => r.near && r.own !== null).length >= FOUND) return [];
    const most = (await Pace.skills(hand, method)).xcross * Pace.factor(hand, { method });
    return most >= SLOW ? [{ id: 'xcross', name: caption('next.xcross'), why: caption('next.xcross.why'), most, go: () => { StepsDrill.log.pref('near', true); TrainFrame.go('step/xcross'); } }] : [];
  }
  /** in order: what is being learned (it has a day) and the first times, then by seconds, then what has no number yet, then what is only known at most */
  const order = l => l.sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0) || (a.most ? 1 : 0) - (b.most ? 1 : 0) || (b.saves || 0) - (a.saves || 0)).slice(0, MOST);

  async function gather() {
    const mine = ++run, sets = [...new Set([...T.mine(), ...marked('known').filter(s => AlgData.set(s).n < 1000), ...marked('learning')])], cases = await T.gather(sets), found = [...known(cases), ...learning(cases), ...steps(), ...await worth().catch(() => []), ...await skill().catch(() => [])];
    if (mine !== run) return false;
    // (nothing known and nothing done yet: the first step, which every method has)
    if (!found.some(r => r.id !== 'worth' && r.id !== 'xcross')) found.push({ id: 'steps', name: caption('next.first'), why: caption('next.first.why'), go: () => TrainFrame.go('steps') });
    rows = order(found);
    return true;
  }

  // ---- on screen
  function lists(box) {
    const ol = box.appendChild(el('ol', 'next-list')), sum = rows.reduce((n, r) => n + (r.saves || 0), 0);
    rows.forEach((r, i) => {
      const li = ol.appendChild(el('li')), b = li.appendChild(el(r.href ? 'a' : 'button', 'next-row')), t = el('span', 'next-name', r.name);
      b.dataset.next = r.id;
      if (r.href) b.href = r.href; else { b.type = 'button'; b.addEventListener('click', r.go); }
      t.append(el('small', '', r.why));
      b.append(el('span', 'next-n', String(i + 1)), t, el('span', 'next-saves', r.saves >= SEEN ? caption('next.saves', { t: r.saves.toFixed(r.saves < 0.0995 ? 3 : 2) }) : r.most ? caption('next.most', { t: r.most.toFixed(1) }) : ''));
    });
    if (sum >= SEEN) { const p = el('p', 'drill-note'); p.append(...Pace.words('next.how', {}, Hand.get())); box.append(p); }
  }
  TrainFrame.add({
    id: 'next',
    at: kind => !kind,
    name: () => caption('next.title'),
    offered: () => true,
    of: () => '',
    intro: () => '',
    settings: () => [],
    lists,
    cant: () => (rows && rows.length ? '' : caption('drill.loading')),
    init: () => {},
    open: () => { rows = null; return gather(); },
    // (the frame's button starts the first row)
    leads: () => { const r = rows[0]; if (r.href) location.href = r.href; else r.go(); },
    start: () => {}, close: () => {}, refresh: gather, tap: () => {}, key: () => false, paint: () => ({}), foot: () => ({}),
  });
  return { order, dearest, get rows() { return rows; } };
})();
