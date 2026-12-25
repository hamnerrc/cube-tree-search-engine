/**
 * The Train page: a step of a method on a scramble (a later one with the steps before it done), graded against the best solutions (step-search.js).
 * Space shows the answer, then the next problem. The algs are drilled by drill-ui.js.
 */
'use strict';

const TrainPage = (() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const profile = () => (cubeProfiles ? cubeProfiles.active() : null), answers = () => (profile() || {}).answers || {};
  const colors = () => SiteOptions.criteria().colors;     // (the cross colors of Options)
  const method = () => methodById((answers().method || {})[Hand.get()]) || methodById('CFOP');
  const LEVELS = [['any', 'Any'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
  const INSPECT = 15;
  let STEPS = [], DATA = null, MAN = null, client = null, prover = null, log = null, cube = null, player = null;
  let drill = null;       // { kind: 'step' | 'set' | 'algs' | 'ahead', id }
  let now = null;         // the problem on screen
  let ahead = null;       // { key, job }: the next one, being made
  let chain = Promise.resolve(), clock = 0, turn = 0, era = 0;

  // ---- the engine: one search at a time -----------------------------------------------------------------------------------------------
  const mirrored = () => Hand.mirrored(), M = a => (mirrored() ? AlgTools.mirrorAlg(a) : a);
  // the engine's solutions as the solver turns them, ranked with what the way they leave the cube costs the average next step
  function ranked(step, p, n) {
    const guide = lookingGuide(step), end = guide && guide.ending(step), f = end && faceOf(p);
    const withEnd = x => (end ? { ...x, score: x.score + end(applyAlgorithm(f, full(x))) } : x);
    return { topN: end ? 200 : n, withEnd, list: l => Train.distinct(l.map(x => withEnd({ ...x, hold: M(x.hold), moves: M(x.moves) })).sort((a, b) => a.score - b.score)).slice(0, n) };
  }
  // the search, then a look for anything better (rough: without it)
  async function searched({ rough, ...args }, onUpdate) {
    const r = await client.solve(args, onUpdate);
    if (rough || !r || !r.list.length || !DATA.hands[args.hand].proof) return r;
    prover = prover || new StepClient(StepClient.PROOFS);
    const more = await prover.prove({ ...args, quick: true, best: r.list[0].score }).catch(() => null);
    return more ? { ...r, list: StepSearch.join(r.list, more.list) } : r;
  }
  function solve(step, scramble, { topN = 10, ...opts }, onUpdate) {
    const s = STEPS.find(x => x.id === step), holds = Train.holdsFor(s.holds, colors()).map(M), R = ranked(step, { scramble }, topN), back = R.list;
    const mine = era, job = chain.then(() => mine === era && searched({ step, hand: Hand.get(), scramble: M(scramble), holds, topN: R.topN, ...opts }, onUpdate && (l => onUpdate(back(l)))));
    chain = job.catch(() => null);
    return job.then(r => (r ? back(r.list) : []));
  }
  // ---- steps after the first: { node, path, k } on the solver's method, else on the first that has the step
  const guides = new Map();
  function guideOf(id) {
    if (!guides.has(id)) guides.set(id, new MethodGuide(id, { data: DATA, atOnce: true }));
    return guides.get(id);
  }
  // the searched steps of a method after its first; what can also be done as one step in front of its parts
  function afterFirst(f) {
    const l = [...new Set([...f.steps, ...(f.paths || []).flat()].slice(1).filter(n => !n.set).map(n => n.step))];
    for (const o of f.asOne || []) { const at = l.indexOf(o.steps[0]); if (at >= 0) l.splice(at, 0, o.as); }
    return l;
  }
  function laterStep(id) {
    const with_ = f => afterFirst(f).includes(id), f = DATA.flows.find(x => x.id === method().id && with_(x)) || DATA.flows.find(with_);
    if (!f) return null;
    const guide = guideOf(f.id), path = guide.paths.find(p => p.some((n, i) => i && n.step === id)), k = path.findIndex((n, i) => i && n.step === id);
    return { guide, path, k, node: path[k], first: STEPS.find(s => s.id === path[0].step) };
  }
  const stepName = id => (STEPS.find(s => s.id === id) || (DATA.later || []).find(s => s.id === id)).name;
  const laterOf = m => { const f = DATA.flows.find(x => x.id === m.id); return f ? afterFirst(f) : []; };
  function position(id, rand = Math.random) {
    const { path, k, first } = laterStep(id), holds = Train.holdsFor(first.holds, colors());
    return Train.positionLater(path[k - 1].goals, path[k].goals, holds[Math.floor(rand() * holds.length)], rand);
  }
  const problem = step => (STEPS.some(s => s.id === step) ? Scrambles.next().then(scramble => ({ scramble })) : position(step));
  const startOf = p => [p.scramble, p.hold].filter(Boolean).join(' '), faceOf = p => applyAlgorithm(SOLVED_FACELETS, startOf(p));
  // the best solutions of a problem
  function answer(step, p, { topN = 10, ...opts }, onUpdate) {
    if (STEPS.some(s => s.id === step)) return solve(step, p.scramble, { topN, ...opts }, onUpdate);
    const R = ranked(step, p, topN);
    const { guide, path, k } = laterStep(step), { holds, views } = MethodGuide.after(guide.views(path, k - 1, faceOf(p))), back = R.list;
    const mine = era, job = chain.then(() => mine === era && searched({ step, hand: Hand.get(), scramble: M(startOf(p)), holds, views: views.map(v => v.map(M)), nodeCap: 3e6, topN: R.topN, ...opts }, onUpdate && (l => onUpdate(back(l)))));
    chain = job.catch(() => null);
    return job.then(r => (r ? back(r.list) : []));
  }
  // the solver's method from a step on, for what the step's ending costs
  const looking = new Map();
  function lookingGuide(step) {
    const starts = f => f.steps[0].step === step, flow = (STEPS.some(s => s.id === step)
      ? DATA.flows.find(f => f.id === method().id && STEPS.some(s => s.id === step && s.methods.includes(f.id))) || DATA.flows.find(starts)
      : DATA.flows.find(f => f.id === laterStep(step).guide.method)), key = flow && `${flow.id} ${Hand.key()}`;
    if (flow && !looking.has(key)) looking.set(key, new MethodGuide(flow.id, { data: DATA, algs: AlgData, hand: Hand.key(), atOnce: true, leaps: [{ steps: ['cross', 'pair1'], as: 'xcross' }, { steps: ['cross', 'pair1', 'pair2'], as: 'xxcross' }] }));
    return flow ? looking.get(key) : null;
  }
  // another drill: what the last one still had to search is dropped (the running search stops at its next part)
  function drop() { era++; chain = Promise.resolve(); ahead = null; }
  const keyOf = () => [drill.id, Hand.key(), level(), colors().join()].join('|');
  const level = () => log.pref('level') || 'any';
  async function makeStep(step, lv) {
    const n = Train.DRAWS[lv] || 1, list = [];
    if (n === 1) return problem(step);
    for (let i = 0; i < n; i++) { const p = await problem(step), best = (await answer(step, p, { topN: 1, rough: true }))[0]; if (best) list.push({ ...p, seconds: best.seconds }); }
    return Train.pick(lv, list);
  }

  // ---- the cube -------------------------------------------------------------------------------------------------------------------------
  function theCube() {
    if (cube) return cube;
    cube = new PixelCube($('train-cube'), { resolution: 'smooth' });
    cube.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: true, shadow: cssVar('--shadow') || undefined });
    player = new CubePlayer(cube, () => {});
    player.rhythm = () => Rhythm.turns([{ moves: player.tokens.join(' '), found: true }], Hand.key(), Pace.factor(Hand.get()));
    Rhythm.model().catch(() => {});
    const speed = Number((((profile() || {}).prefs) || {}).animSpeed);
    player.speed = speed || 1;
    player.animated = !(speed === 0);
    return cube;
  }
  function show(facelets, alg = '', play = false) {
    theCube();
    player.pause();
    player.setSequence(alg.split(' ').filter(Boolean), [], 0, facelets, { instant: true });
    if (play) setTimeout(() => player.play(), 250);
  }

  // ---- inspection ----------------------------------------------------------------------------------------------------------------------
  const clockOn = () => log.pref('clock') !== false;
  function startClock() {
    Awake.on();
    clearInterval(clock);
    now.t0 = performance.now();
    const tick = () => {
      const s = (performance.now() - now.t0) / 1000, left = Math.ceil(INSPECT - s);
      $('train-clock').textContent = left > 0 ? String(left) : caption('train.over');
      $('train-clock').className = `train-clock${left <= 3 ? ' late' : left <= 7 ? ' soon' : ''}`;
    };
    $('train-clock').hidden = !clockOn();
    if (!$('train-clock').hidden) { tick(); clock = setInterval(tick, 200); }
  }
  function stopClock() { clearInterval(clock); if (now && !now.took) now.took = (performance.now() - now.t0) / 1000; }
  // planned: the solver turns it on their cube
  function startTurn() {
    stopClock();
    now.t1 = performance.now();
    const tick = () => { $('train-clock').textContent = ((performance.now() - now.t1) / 1000).toFixed(1); };
    $('train-clock').className = 'train-clock';
    $('train-clock').hidden = false;
    tick(); clock = setInterval(tick, 100);
    buttons();
  }

  // ---- a problem ---------------------------------------------------------------------------------------------------------------------------
  async function next({ day = '' } = {}) {
    const mine = ++turn;
    clearInterval(clock);
    keep(now);
    $('train-clock').hidden = true;
    $('train-answer').replaceChildren();
    $('train-note').textContent = '';
    const step = drill.id, key = keyOf();
    $('train-own').value = '';
    let p;
    if (day) p = STEPS.some(s => s.id === step) ? { scramble: await Train.dailyLater(step, day), day } : { ...await position(step, Train.seeded(`cubetree ${step} ${day}`)), day };
    else {
      if (!ahead || ahead.key !== key) ahead = { key, job: makeStep(step, level()) };
      if (level() !== 'any') $('train-problem').textContent = caption('train.making');
      const a = ahead;
      ahead = null;
      p = await a.job.catch(() => problem(step));
    }
    if (mine !== turn || !p) return;
    now = { ...p, step, hand: Hand.get(), shown: false, list: null };
    $('train-problem').textContent = p.scramble;
    $('train-kind').textContent = [day ? caption('train.daily.of', { day }) : caption('train.scramble'), p.hold ? caption('train.thenHold', { hold: p.hold }) : ''].filter(Boolean).join('. ');
    show(faceOf(p));
    buttons();
    startClock();
    // the answer is searched while the solver plans, then the next problem is made
    const it = now;
    it.job = answer(step, p, { topN: 16 }, (l) => { it.list = l; if (it.shown) renderBest(it); });
    it.job.then((l) => { it.list = l; it.done = true; if (it.shown) finish(it); }, () => { it.failed = true; if (it.shown) $('train-note').textContent = caption('train.failed'); });
    it.job.then(() => { if (now === it && !ahead) ahead = { key: keyOf(), job: makeStep(step, level()) }; }, () => null);
  }
  async function reveal() {
    if (!now || now.shown) return;
    const it = now;
    it.shown = true;
    if (it.t1) { it.turned = (performance.now() - it.t1) / 1000; clearInterval(clock); $('train-clock').textContent = it.turned.toFixed(2); } else stopClock();
    buttons();
    if (it.list) renderBest(it); else $('train-answer').replaceChildren(el('p', 'train-wait', caption('train.searching')));
    if (it.done) finish(it);
  }
  const pace = h => Pace.factor(h, { method: method().id }), secs = s => `${(s * pace(Hand.get())).toFixed(2)} s`, full = x => [x.hold, x.moves].filter(Boolean).join(' '), count = m => m.split(' ').filter(t => t && !/^[xyz]/.test(t)).length;
  // a solution the solver types
  async function gradeOwn(it, text) {
    if (!text) return null;
    const p = Train.parse(text);
    if (p.bad) return { note: caption('train.notMove', { t: p.bad }) };
    if (!p.moves) return null;
    if (!STEPS.some(s => s.id === it.step)) {
      const moves = [p.hold, p.moves].filter(Boolean).join(' '), { guide, node } = laterStep(it.step), solved = guide.reached(node, applyAlgorithm(faceOf(it), moves));
      return solved ? { ...await client.grade({ step: it.step, hand: it.hand, scramble: M(startOf(it)), moves: M(moves) }), solved, hold: '', moves } : { note: caption('train.unsolved', { step: stepName(it.step) }) };
    }
    const holds = p.hold ? [p.hold] : ['', ...STEPS.find(s => s.id === it.step).holds.filter(Boolean)];
    for (const hold of holds) {
      const r = await client.grade({ step: it.step, hand: it.hand, scramble: M(it.scramble), hold: M(hold), moves: M(p.moves) });
      if (r.solved) return { ...r, hold, moves: p.moves };
    }
    return { note: caption('train.unsolved', { step: stepName(it.step) }) };
  }
  function finish(it) {
    if (it.finished) return;
    it.finished = true;
    if (now === it) renderBest(it);
  }
  // the solution the solver did: one of the list, or typed
  function took(it, x) {
    it.own = x;
    renderBest(it);
    keep(it);
    renderHistory();
  }
  async function typed(it) {
    const text = $('train-own').value.trim(), own = await gradeOwn(it, text).catch(() => ({ note: caption('train.failed') }));
    if (now !== it || !own) return;
    $('train-note').textContent = own.note || '';
    if (own.solved) { $('train-own').blur(); took(it, ranked(it.step, it, 1).withEnd(own)); }
  }
  // one record for each problem that was turned or answered
  function keep(it) {
    if (!it || !it.list || !it.list.length || !(it.turned || it.own)) return;
    const r = { own: it.own ? it.own.seconds : null, moves: it.own ? full(it.own) : '', best: it.list[0].seconds };
    if (it.record) { Object.assign(it.record, r); log.save(); return; }
    it.record = { t: Date.now(), step: it.step, hand: it.hand, scramble: it.hold ? `${it.scramble} (${it.hold})` : it.scramble, ...r, plan: Math.round(it.took * 10) / 10, turn: it.turned ? Math.round(it.turned * 100) / 100 : undefined, day: it.day || undefined };
    log.addStep(it.record);
  }
  const same = (a, b) => !!a && !!b && full(a) === full(b);
  function row(it, x, n) {
    const mine = same(x, it.own), li = el('li', `train-row${mine ? ' own' : ''}`), b = el('button', 'train-play'), m = el('button', `chip train-mine`, caption('train.mine'));
    b.type = m.type = 'button';
    b.append(el('span', 'n', n), el('span', 'alg', `${x.hold ? `(${x.hold}) ` : ''}${x.moves}`), el('span', 'time', secs(x.seconds)), el('span', 'stm', String(count(x.moves))));
    b.title = caption('train.play');
    b.addEventListener('click', () => show(faceOf(now), full(x), true));
    m.title = caption('train.mine.title');
    m.setAttribute('aria-pressed', String(mine));
    m.addEventListener('click', () => took(it, x));
    li.append(b, m);
    return li;
  }
  function renderBest(it) {
    const box = $('train-answer'), l = it.list || [], f = pace(it.hand);
    box.replaceChildren();
    if (it.own && l.length) {
      const lost = (it.own.seconds - l[0].seconds) * f, at = l.findIndex(x => x.score >= it.own.score - 1e-6);
      box.append(el('h3', '', caption(at === 0 ? 'train.own.best' : lost < 0.005 ? 'train.own.awkward' : 'train.own.lost', { t: lost.toFixed(2) })));
      if (!l.slice(0, 10).some(x => same(x, it.own))) box.appendChild(el('ol', 'train-list')).append(row(it, it.own, at < 0 ? '–' : String(at + 1)));
    } else if (it.turned && l.length) box.append(el('h3', '', caption('train.which')));
    const best = l[0], own = it.own || best;
    if (it.turned && best) { const p = box.appendChild(el('p', 'train-took')); p.append(...Pace.words(it.own ? 'train.turned.own' : 'train.turned', { p: it.took.toFixed(1), t: it.turned.toFixed(2), b: (own.seconds * f).toFixed(2) }, it.hand)); }
    if (!l.length) { box.append(el('p', 'train-wait', caption(it.done ? 'train.none' : 'train.searching'))); return; }
    if (!it.turned || !it.done) box.appendChild(el('h3')).append(...Pace.words(it.done ? 'train.best' : 'train.best.sofar', {}, it.hand));
    const ol = box.appendChild(el('ol', 'train-list'));
    l.slice(0, 10).forEach((x, i) => ol.append(row(it, x, String(i + 1))));
  }

  // ---- the page --------------------------------------------------------------------------------------------------------------------------
  function buttons() {
    const shown = !!(now && now.shown), turning = !!(now && now.t1 && !shown);
    $('train-go').textContent = caption(shown || !now ? 'train.next' : turning ? 'train.done' : 'train.start');
    $('train-show').hidden = !now || shown || turning;
    $('train-other').hidden = !shown;
    $('train-other').open = false;
  }
  // plan, turn, look
  function go() { if (!now || now.shown) next(); else if (now.t1) reveal(); else startTurn(); }
  function renderHistory() {
    const box = $('train-history'), body = $('train-history-body');
    body.replaceChildren();
    const l = log.data.steps.filter(r => r.step === drill.id && r.hand === Hand.get()), late = Train.lately(log.data.steps, drill.id, Hand.get());
    box.hidden = !l.length;
    $('train-history-title').textContent = late ? caption('train.history.lost', { n: late.n, t: (late.lost * pace(Hand.get())).toFixed(2) }) : caption('train.history.steps', { n: l.length });
    const ol = body.appendChild(el('ol', 'train-list'));
    for (const r of l.slice(-200).reverse()) {
      const li = el('li', 'train-past');
      li.append(el('span', 'day', Train.dayOf(new Date(r.t))), el('span', 'scr', r.scramble), el('span', 'alg', r.own === null ? '–' : r.moves), el('span', 'time', [r.turn ? caption('train.history.turned', { t: r.turn.toFixed(2) }) : '', r.own === null ? caption('train.history.best', { best: secs(r.best) }) : caption('train.history.of', { own: secs(r.own), best: secs(r.best) })].filter(Boolean).join(', ')));
      ol.append(li);
    }
  }
  function renderMenu() {
    const box = $('train-menu'), m = method();
    box.replaceChildren();
    const group = (title, items, open = false) => {
      if (!items.length) return;
      const g = box.appendChild(el('details', 'menu-group'));
      g.append(el('summary', 'menu-head', title));
      g.toggleAttribute('data-own', open);
      g.open = open || !matchMedia('(min-width: 861px)').matches;
      const ul = g.appendChild(el('ul', 'set-list'));
      for (const [kind, id, name, n] of items) {
        const b = el('button', 'set-item');
        b.type = 'button';
        b.dataset.drill = id ? `${kind}/${id}` : kind;
        b.append(el('span', 'set-name', name), el('span', 'set-count', n || ''));
        if (drill && drill.kind === kind && drill.id === id) { b.setAttribute('aria-current', 'true'); g.open = true; }
        b.addEventListener('click', () => { location.hash = id ? `${kind}/${id}` : kind; });
        ul.appendChild(el('li')).append(b);
      }
    };
    const step = s => ['step', s.id, s.name], set = s => ['set', s.id, s.name, String(s.n)], own = STEPS.filter(s => s.methods.includes(m.id)), sets = m.sets.map(id => AlgData.set(id)).filter(Boolean);
    group(caption('train.menu.sets'), [['algs', '', caption('drill.menu.all')], ...sets.map(set)], true);
    const later = laterOf(m);
    group(caption('train.menu.steps'), [...own.map(step), ...later.map(id => ['step', id, stepName(id)]), ...(later.some(id => /^pair/.test(id)) ? [['ahead', '', caption('ahead.title')]] : [])], true);
    group(caption('train.menu.otherSteps'), STEPS.filter(s => !own.includes(s)).map(step));
    const others = MAN.sets.filter(s => !sets.includes(s));
    for (const menu of new Set(others.map(s => s.menu))) group(menu, others.filter(s => s.menu === menu).map(set));
    // the simple page starts with what belongs to the method
    const rest = [...box.children].filter(g => !g.hasAttribute('data-own'));
    if (!simpleLook(profile()) || !rest.length || rest.some(g => g.querySelector('[aria-current]'))) return;
    const all = el('button', 'link-btn all-sets', caption('train.menu.all'));
    for (const g of rest) g.hidden = true;
    all.type = 'button';
    all.addEventListener('click', () => { for (const g of rest) g.hidden = false; all.remove(); });
    box.append(all);
  }
  function open() {
    const [kind, id] = location.hash.slice(1).split('/');
    const mine = method().sets.filter(x => AlgData.set(x)), set = kind === 'set' && AlgData.set(id);
    drill = kind === 'step' && (STEPS.some(s => s.id === id) || laterStep(id)) ? { kind, id } : set ? { kind, id } : { kind: kind === 'ahead' ? kind : 'algs', id: '' };
    const algs = drill.kind === 'algs' || drill.kind === 'set', follow = drill.kind === 'ahead';
    document.querySelector('.tab[href^="algs.html"]').href = set ? `algs.html#${id}` : 'algs.html';
    $('train-title').textContent = set ? set.name : follow ? caption('ahead.title') : algs ? caption('drill.title') : stepName(drill.id);
    $('drill').hidden = $('drill-scope-box').hidden = !algs;
    $('ahead').hidden = !follow;
    $('train-body').hidden = $('train-level-box').hidden = $('train-clock-box').hidden = $('train-day').hidden = algs || follow;
    drop();
    renderMenu();
    // (what the simple page leaves out stays where it is in use)
    $('train-level-box').classList.toggle('in-use', level() !== 'any');
    $('train-day').classList.toggle('in-use', log.data.steps.some(r => r.day));
    clearInterval(clock);
    if (now) keep(now);
    turn++;
    now = null;
    AheadPage.stop();
    if (follow) { DrillPage.stop(); $('drill-how').hidden = $('train-history').hidden = true; AheadPage.start(log); return; }
    if (algs) { $('train-history').hidden = true; DrillPage.start(set ? [id] : mine); return; }
    DrillPage.stop();
    $('drill-how').hidden = true;
    renderHistory();
    next();
  }
  async function init() {
    log = Train.store(localStorage, profileKey('cubetree.train'));
    try {
      const [d] = await Promise.all([fetch('data/train/steps.json?v=29969614', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), AlgData.manifest().then((m) => { MAN = m; }), Records.here.need('drill')]);
      STEPS = d.steps;
      DATA = d;
    } catch (e) { $('train-note').textContent = caption('train.loadFailed'); return; }
    client = new StepClient();
    document.querySelectorAll('[data-caption]').forEach((x) => { x.textContent = caption(x.dataset.caption); });
    const p = profile(), name = $('profile-name');
    if (p && name) { name.textContent = p.name; document.querySelector('.profile-chip .initial').textContent = p.name[0].toUpperCase(); }
    for (const [v, t] of LEVELS) $('train-level').add(new Option(t, v));
    $('train-level').value = level();
    $('train-inspect').checked = clockOn();
    $('train-level').addEventListener('change', (e) => { log.pref('level', e.target.value); drop(); next(); });
    $('train-inspect').addEventListener('change', (e) => { log.pref('clock', e.target.checked); $('train-clock').hidden = !e.target.checked; if (now && !now.shown && !now.t1) startClock(); });
    $('train-go').addEventListener('click', go);
    $('train-day').addEventListener('click', () => next({ day: Train.dayOf() }));
    $('train-show').addEventListener('click', reveal);
    $('train-cube').addEventListener('click', () => { if (now && !now.shown) go(); });
    $('train-form').addEventListener('submit', (e) => { e.preventDefault(); if (now && now.shown && now.list) typed(now); });
    addEventListener('pagehide', () => keep(now));
    document.addEventListener('keydown', (e) => {
      if (drill.kind !== 'step' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY)$/.test(e.target.tagName) && !(e.target.id === 'train-go') && !(e.target.type === 'checkbox' && e.key !== ' ') && !e.target.classList.contains('train-play')) return;
      if (e.key === ' ') { e.preventDefault(); go(); }
      // (1 to 9: that one was mine)
      const x = /^[1-9]$/.test(e.key) && now && now.shown && now.list && now.list[+e.key - 1];
      if (x) took(now, x);
    });
    // (a button keeps the space bar for itself on release)
    document.addEventListener('keyup', (e) => { if (e.key === ' ' && (e.target.id === 'train-go' || e.target.classList.contains('train-play'))) e.preventDefault(); });
    addEventListener('hashchange', open);
    addEventListener('resize', () => { if (cube) cube.resize(); });
    addEventListener('themechange', () => { cube = null; if (now) show(faceOf(now)); });
    SiteOptions.onChange((what) => { if (what.has('animSpeed')) cube = null; if (what.has('look')) renderMenu(); if (what.has('colors') && drill.kind === 'step') open(); });
    Hand.onChange(open);
    Pace.onChange(() => { if (drill.kind !== 'step') { DrillPage.settle(); open(); return; } if (now && now.shown) renderBest(now); renderHistory(); });
    open();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { get state() { return { drill, now }; } };
})();
