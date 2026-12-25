/**
 * What the drills of algs share (drill-algs.js, drill-recog.js): the chosen cases with their algs and what each should take, the choice as it is
 * stored, and the record of the answers (drill.js).
 */
'use strict';

const TrainCases = (() => {
  const profile = () => (cubeProfiles ? cubeProfiles.active() : null), marksOf = () => (profile() ? cubeProfiles.algs(profile().id) : { known: {}, learning: {}, main: {}, own: {} });
  let log = null, all = [], cases = [], once = null /* a choice that came with the address, until it is changed */, run = 0, loaded = '';
  const mine = () => (methodById(((((profile() || {}).answers || {}).method) || {})[Hand.get()]) || methodById('CFOP')).sets.filter(id => AlgData.set(id));

  // ---- the choice: for each hand, as its method may be another. Never changed: the sets of the method
  const base = () => ({ sets: Object.fromEntries(mine().map(id => [id, 1])), own: {} });
  function choice() {
    if (once) return once.choice;
    const c = (log.pref('cases') || {})[Hand.get()];
    // (sets that are no longer there)
    return c ? { sets: Object.fromEntries(Object.entries(c.sets).filter(([id]) => AlgData.set(id))), own: Object.fromEntries(Object.entries(c.own || {}).filter(([k]) => AlgData.set(k.split(':')[0]))) } : base();
  }
  const WHICH = ['mine', 'learning', 'picked', 'every'];
  const which = () => (once && once.which) || (WHICH.includes(log.pref('scope')) ? log.pref('scope') : 'mine');
  function choose(c) { once = null; log.pref('cases', { ...log.pref('cases'), [Hand.get()]: CasePicker.same(c, base()) ? undefined : c }); }
  function setWhich(w) { if (once) once.which = undefined; log.pref('scope', w); }
  /** a choice for the drill that opens next, until it is changed there */
  let given = null;
  function give(x) { given = x; }
  /** one set by its address (#set/oll); a subset chosen for it in the old menu goes on with it */
  function only(id) {
    if (given) { once = given; given = null; return; }
    const s = log.pref('scope') || '', S = AlgData.set(id), sub = s.startsWith('sub:') && S.subs.some(x => x[0] === s.slice(4)) && S.subs.length > 1 ? s.slice(4) : '';
    once = id && S ? { choice: { sets: { [id]: sub ? [sub] : 1 }, own: {} }, which: sub ? 'every' : undefined } : null;
  }

  // ---- the cases
  // the alg the solver uses: their first own pick, else the best listed
  function algOf(marks, id, c) {
    const h = Hand.key(), main = (marks.main[id] || [])[0], own = main && (marks.own[id] || []).find(o => o.alg === main && o.cs[h] !== undefined);
    return (main && c.algs.find(a => a.alg === main)) || (own ? Hands.own({ ...own, cs: own.cs[h], cost: own.cost[h] }, h) : c.algs[0]);
  }
  async function gather(sets) {
    const h = Hand.key(), marks = marksOf(), known = ((profile() || {}).answers || {}).knownSets || [], out = [];
    for (const set of sets) {
      const S = AlgData.set(set), names = await AlgData.names(set), lists = [];
      for (let k = 0; k < S.subs.length; k++) lists.push(await AlgData.subset(set, k, h));
      const l = [], f = Pace.factor(h, { set }), rec = AlgData.rec(set, h) * f;
      names.forEach((sub, k) => sub.forEach(([id, name], i) => { const c = lists[k][i], alg = c.raw.length ? algOf(marks, id, c) : null; if (alg) l.push({ id, picked: !!(marks.main[id] || []).length, set, name, group: S.subs[k][0], c, alg, rec, turn: alg.cs / 100 * f, mark: marks.learning[id] ? 'learning' : marks.known[id] || known.includes(set) ? 'known' : '' }); }));
      const any = l.some(x => x.mark), sum = l.reduce((n, x) => n + (x.chance = Drill.chance(x.c.state)), 0), part = Drill.share(set, sets);
      for (const x of l) { x.chance *= part / sum; x.should = x.rec + x.turn; x.asked = any; }
      // (what is being learned: a case and its mirror one after the other)
      if (l.some(x => x.mark === 'learning')) {
        const found = await AlgData.pairsOf(set).catch(() => null), pairs = Array.isArray(found) ? found : null;
        names.forEach((sub, k) => sub.forEach(([id], i) => { const to = pairs && pairs[k] && pairs[k][i], x = to && names[to[0]] && l.find(y => y.id === id); if (x) x.pair = (names[to[0]][to[1]] || [])[0]; }));
      }
      out.push(...l);
    }
    return out;
  }
  function pick() { cases = CasePicker.picked(all, choice(), which()); }
  /** the cases of the choice; false when another call came after it */
  async function load() {
    const mineIs = ++run, l = await gather(CasePicker.setsOf(choice()));
    if (mineIs !== run) return false;
    all = l;
    loaded = Hand.key();
    pick();
    return true;
  }

  const nameOf = (x) => { const n = AlgData.set(x.set).name; return x.name.toLowerCase().startsWith(n.toLowerCase()) ? n + x.name.slice(n.length) : `${n} ${x.name}`; };
  // (a case that is not among the chosen ones now: by its address, until the names of its set are here)
  const others = new Map(), asked = new Set();
  function named(id) {
    const x = all.find(y => y.id === id), S = AlgData.set(id.split('/')[0]), name = id.split('/').pop().replace(/-/g, ' ');
    if (x || !S) return x ? nameOf(x) : name;
    if (!asked.has(S.id)) { asked.add(S.id); AlgData.names(S.id).then((l) => { for (const [k, n] of l.flat()) others.set(k, nameOf({ set: S.id, name: n })); told(); }, () => null); }
    return others.get(id) || nameOf({ set: S.id, name: name[0].toUpperCase() + name.slice(1) });
  }
  const linkOf = x => `algs.html#${x.set}/${x.id.split('/')[1]}`;
  // a case's picture, from the side its set is seen from
  const seen = (x) => { const c = CaseDiagram.toColours(x.c.state), { side } = AlgData.set(x.set); return side ? applyAlgorithm(c, side) : c; };
  // its small picture, drawn when it comes into view
  const waiting = new WeakMap(), eye = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { eye.unobserve(e.target); waiting.get(e.target)(); } }, { rootMargin: '200px' });
  function draw(canvas, x) {
    const S = AlgData.set(x.set);
    waiting.set(canvas, () => (S.view === 'cube' ? CaseDiagram.cubeView : CaseDiagram.topView)(canvas, S.side ? AlgTools.act([...x.c.state], [S.side]).join('') : x.c.state, { line: getComputedStyle(document.documentElement).getPropertyValue('--cube-line').trim() }));
    eye.observe(canvas);
  }
  // any side in front
  function turned(x) { const side = Math.floor(Math.random() * 4), ring = 'GOBR'; return [...seen(x)].map(c => (ring.includes(c) ? ring[(ring.indexOf(c) + side) % 4] : c)).join(''); }
  function sayChoice() { const c = choice(); return CasePicker.say(c, AlgData.set); }

  let told = () => null;
  function init(changed) {
    told = changed;
    log = Drill.store(localStorage, profileKey('cubetree.drill'));
    log.open();
    // (another tab: answers given or taken out there)
    Records.here.onDrill(changed);
    addEventListener('storage', (e) => { if (e.key === profileKey('cubetree.drill') && log.fresh()) changed(); });
  }
  return { init, load, gather, give, pick, choice, choose, which, setWhich, only, mine, sayChoice, nameOf, named, linkOf, seen, draw, turned, profile, get log() { return log; }, get all() { return all; }, get cases() { return cases; }, get loaded() { return loaded; } };
})();
