/**
 * The Train page: a step of a method on a scramble (a later one with the steps before it done), graded against the best solutions (step-search.js), and the cases of an
 * alg set. Space shows the answer, then the next problem.
 */
'use strict';

const TrainPage = (() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const profile = () => (cubeProfiles ? cubeProfiles.active() : null), answers = () => (profile() || {}).answers || {};
  const method = () => methodById((answers().method || {})[Hand.get()]) || methodById('CFOP');
  const LEVELS = [['any', 'Any'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
  const POOLS = [['all', 'Every case'], ['learning', 'Learning'], ['known', 'Known'], ['missed', 'Missed before']];
  const INSPECT = 15;
  let STEPS = [], DATA = null, MAN = null, client = null, log = null, cube = null, player = null;
  let drill = null;       // { kind: 'step' | 'set', id }
  let now = null;         // the problem on screen
  let ahead = null;       // { key, job }: the next one, being made
  let chain = Promise.resolve(), clock = 0, turn = 0, era = 0;

  // ---- the engine: one search at a time -----------------------------------------------------------------------------------------------
  const mirrored = () => Hand.mirrored(), M = a => (mirrored() ? AlgTools.mirrorAlg(a) : a);
  function solve(step, scramble, opts, onUpdate) {
    const s = STEPS.find(x => x.id === step), holds = Train.holdsFor(s.holds, answers().colours).map(M), back = l => Train.distinct(l.map(x => ({ ...x, hold: M(x.hold), moves: M(x.moves) })));
    const mine = era, job = chain.then(() => mine === era && client.solve({ step, hand: Hand.get(), scramble: M(scramble), holds, ...opts }, onUpdate && (l => onUpdate(back(l)))));
    chain = job.catch(() => null);
    return job.then(r => (r ? back(r.list) : []));
  }
  // ---- steps after the first: { node, path, k } on the solver's method, else on the first that has the step
  const guides = new Map();
  function guideOf(id) {
    if (!guides.has(id)) guides.set(id, new MethodGuide(id, { data: DATA }));
    return guides.get(id);
  }
  function laterStep(id) {
    const with_ = f => [...f.steps, ...(f.paths || []).flat()].slice(1).some(n => n.step === id && !n.set), f = DATA.flows.find(x => x.id === method().id && with_(x)) || DATA.flows.find(with_);
    if (!f) return null;
    const guide = guideOf(f.id), path = guide.paths.find(p => p.some((n, i) => i && n.step === id)), k = path.findIndex((n, i) => i && n.step === id);
    return { guide, path, k, node: path[k], first: STEPS.find(s => s.id === path[0].step) };
  }
  const stepName = id => (STEPS.find(s => s.id === id) || (DATA.later || []).find(s => s.id === id)).name;
  const laterOf = m => { const f = DATA.flows.find(x => x.id === m.id); return f ? [...new Set([...f.steps, ...(f.paths || []).flat()].slice(1).filter(n => !n.set).map(n => n.step))] : []; };
  function position(id, rand = Math.random) {
    const { path, k, first } = laterStep(id), holds = Train.holdsFor(first.holds, answers().colours);
    return Train.position(path[k - 1].goals, path[k].goals, holds[Math.floor(rand() * holds.length)], rand);
  }
  const problem = step => (STEPS.some(s => s.id === step) ? { scramble: Train.scramble() } : position(step));
  const startOf = p => [p.scramble, p.hold].filter(Boolean).join(' '), faceOf = p => applyAlgorithm(SOLVED_FACELETS, startOf(p));
  // the best solutions of a problem
  function answer(step, p, opts, onUpdate) {
    if (STEPS.some(s => s.id === step)) return solve(step, p.scramble, opts, onUpdate);
    const { guide, path, k } = laterStep(step), { holds, views } = MethodGuide.after(guide.views(path, k - 1, faceOf(p))), back = l => Train.distinct(l.map(x => ({ ...x, hold: M(x.hold), moves: M(x.moves) })));
    const mine = era, job = chain.then(() => mine === era && client.solve({ step, hand: Hand.get(), scramble: M(startOf(p)), holds, views: views.map(v => v.map(M)), nodeCap: 3e6, ...opts }, onUpdate && (l => onUpdate(back(l)))));
    chain = job.catch(() => null);
    return job.then(r => (r ? back(r.list) : []));
  }
  // the quickest next step after a solution: { name, seconds } (nothing: the cube is solved, or the step is not known)
  const looking = new Map();
  function lookingGuide(step) {
    const starts = f => f.steps[0].step === step, flow = (STEPS.some(s => s.id === step)
      ? DATA.flows.find(f => f.id === method().id && STEPS.some(s => s.id === step && s.methods.includes(f.id))) || DATA.flows.find(starts)
      : DATA.flows.find(f => f.id === laterStep(step).guide.method)), key = flow && `${flow.id} ${Hand.key()}`;
    if (flow && !looking.has(key)) looking.set(key, new MethodGuide(flow.id, { data: DATA, algs: AlgData, hand: Hand.key() }));
    return flow ? looking.get(key) : null;
  }
  async function nextStep(it, x) {
    const guide = lookingGuide(it.step), f = applyAlgorithm(faceOf(it), full(x));
    if (!guide) return null;
    const { at, state } = guide.stageOf(f), i = at.indexOf(Math.max(...at)), k = at[i], path = guide.paths[i], node = path[k + 1];
    if (state === 'done' || k < 0 || !node) return null;
    if (node.set) {
      await guide.load();
      const r = guide.algRows(node, path, k, f)[0];
      return r ? { name: r.label, seconds: r.seconds } : null;
    }
    const { holds, views } = MethodGuide.after(guide.views(path, k, f)), mine = era;
    const job = chain.then(() => mine === era && now === it && client.solve({ step: node.step, hand: it.hand, scramble: M(`${startOf(it)} ${full(x)}`), holds, views: views.map(v => v.map(M)), nodeCap: 3e6, topN: 1, margin: 0 }));
    chain = job.catch(() => null);
    const r = await job;
    return r && r.list[0] ? { name: node.name, seconds: r.list[0].seconds } : null;
  }
  async function look(it) {
    it.look = 'busy';
    renderBest(it);
    for (const x of [...(it.own ? [it.own] : []), ...it.list.slice(0, 10)]) {
      const n = await nextStep(it, x).catch(() => null);
      if (now !== it) return;
      x.next = n;
      renderBest(it);
    }
    it.look = 'done';
    renderBest(it);
  }
  // another drill: what the last one still had to search is dropped (the running search stops at its next part)
  function drop() { era++; chain = Promise.resolve(); ahead = null; }
  const keyOf = () => [drill.id, Hand.key(), level(), (answers().colours || []).join()].join('|');
  const level = () => log.pref('level') || 'any';
  async function makeStep(step, lv) {
    const n = Train.DRAWS[lv] || 1, list = [];
    if (n === 1) return problem(step);
    for (let i = 0; i < n; i++) { const p = problem(step), best = (await answer(step, p, { topN: 1, margin: 0 }))[0]; if (best) list.push({ ...p, seconds: best.seconds }); }
    return Train.pick(lv, list);
  }

  // ---- the cube -------------------------------------------------------------------------------------------------------------------------
  function theCube() {
    if (cube) return cube;
    cube = new PixelCube($('train-cube'), { resolution: 'smooth' });
    cube.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: true, shadow: cssVar('--shadow') || undefined });
    player = new CubePlayer(cube, () => {});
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
    clearInterval(clock);
    now.t0 = performance.now();
    const tick = () => {
      const s = (performance.now() - now.t0) / 1000, left = Math.ceil(INSPECT - s);
      $('train-clock').textContent = left > 0 ? String(left) : caption('train.over');
      $('train-clock').className = `train-clock${left <= 3 ? ' late' : left <= 7 ? ' soon' : ''}`;
    };
    $('train-clock').hidden = !clockOn() || drill.kind !== 'step';
    if (!$('train-clock').hidden) { tick(); clock = setInterval(tick, 200); }
  }
  function stopClock() { clearInterval(clock); if (now && !now.took) now.took = (performance.now() - now.t0) / 1000; }

  // ---- a problem ---------------------------------------------------------------------------------------------------------------------------
  async function next({ day = '' } = {}) {
    const mine = ++turn;
    clearInterval(clock);
    $('train-answer').replaceChildren();
    $('train-note').textContent = '';
    if (drill.kind === 'set') return nextCase(mine);
    const step = drill.id, key = keyOf();
    $('train-own').value = '';
    let p;
    if (day) p = STEPS.some(s => s.id === step) ? { scramble: Train.daily(step, day), day } : { ...position(step, Train.seeded(`cubetree ${step} ${day}`)), day };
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
    it.job = answer(step, p, { topN: 16, margin: 1 }, (l) => { it.list = l; if (it.shown) renderBest(it); });
    it.job.then((l) => { it.list = l; it.done = true; if (it.shown) finish(it); }, () => { it.failed = true; if (it.shown) $('train-note').textContent = caption('train.failed'); });
    it.job.then(() => { if (now === it && !ahead) ahead = { key: keyOf(), job: makeStep(step, level()) }; }, () => null);
  }
  async function reveal() {
    if (!now || now.shown) return;
    const it = now;
    it.shown = true;
    stopClock();
    buttons();
    if (drill.kind === 'set') return revealCase(it);
    $('train-own').blur();
    if (it.list) renderBest(it); else $('train-answer').replaceChildren(el('p', 'train-wait', caption('train.searching')));
    if (it.done) finish(it);
  }
  const secs = s => Pace.text(s, Hand.get()), full = x => [x.hold, x.moves].filter(Boolean).join(' '), count = m => m.split(' ').filter(t => t && !/^[xyz]/.test(t)).length;
  // the solver's own solution, graded once
  async function gradeOwn(it) {
    const text = it.text === undefined ? (it.text = $('train-own').value.trim()) : it.text;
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
  async function finish(it) {
    if (it.finished) return;
    it.finished = true;
    const own = await gradeOwn(it).catch(() => ({ note: caption('train.failed') }));
    it.own = own && own.solved ? own : null;
    if (now === it) { renderBest(it); if (own && own.note) $('train-note').textContent = own.note; }
    if (it.list && it.list.length) log.addStep({ t: Date.now(), step: it.step, hand: it.hand, scramble: it.hold ? `${it.scramble} (${it.hold})` : it.scramble, own: it.own ? it.own.seconds : null, moves: it.own ? full(it.own) : '', best: it.list[0].seconds, plan: Math.round(it.took * 10) / 10, day: it.day || undefined });
    if (now === it) renderHistory();
  }
  function row(x, n, mine) {
    const li = el('li', `train-row${mine ? ' own' : ''}`), b = el('button', `train-play${x.next ? ' looked' : ''}`);
    b.type = 'button';
    b.append(el('span', 'n', n), el('span', 'alg', `${x.hold ? `(${x.hold}) ` : ''}${x.moves}`), ...(x.next ? [el('span', 'after', x.next.name)] : []), el('span', 'time', x.next ? `${secs(x.seconds).replace(/ s$/, '')} + ${secs(x.next.seconds)}` : secs(x.seconds)), el('span', 'stm', String(count(x.moves))));
    b.title = caption('train.play');
    b.addEventListener('click', () => show(faceOf(now), full(x), true));
    li.append(b);
    return li;
  }
  function renderBest(it) {
    const box = $('train-answer'), l = it.list || [];
    box.replaceChildren();
    if (it.own) {
      const lost = (it.own.seconds - (l[0] ? l[0].seconds : it.own.seconds)) * Pace.factor(it.hand), at = l.findIndex(x => x.seconds >= it.own.seconds - 1e-6);
      box.append(el('h3', '', caption(lost < 0.005 ? 'train.own.best' : 'train.own.lost', { t: lost.toFixed(2) })));
      const ol = box.appendChild(el('ol', 'train-list'));
      ol.append(row(it.own, at < 0 ? '–' : String(at + 1), true));
    }
    if (!l.length) { box.append(el('p', 'train-wait', caption(it.done ? 'train.none' : 'train.searching'))); return; }
    const ten = l.slice(0, 10), known = it.look === 'done' && ten.some(x => x.next), both = x => x.seconds + (x.next ? x.next.seconds : Infinity);
    if (known) ten.sort((a, b) => both(a) - both(b));
    box.append(el('h3', '', caption(known ? 'train.best.next' : it.done ? 'train.best' : 'train.best.sofar')));
    const ol = box.appendChild(el('ol', 'train-list'));
    ten.forEach((x, i) => ol.append(row(x, String(i + 1), false)));
    if (it.look === 'done' && !known) box.append(el('p', 'train-took', caption('train.look.none')));
    else if (it.done && it.look !== 'done') {
      const b = box.appendChild(el('button', 'train-look', caption(it.look ? 'train.look.busy' : 'train.look')));
      b.type = 'button'; b.disabled = !!it.look;
      b.addEventListener('click', () => look(it));
    }
    if (clockOn() || it.own) box.append(el('p', 'train-took', caption('train.took', { t: it.took.toFixed(1) })));
  }

  // ---- alg sets --------------------------------------------------------------------------------------------------------------------------
  const recent = [];
  async function nextCase(mine) {
    const set = drill.id, names = await AlgData.names(set), marks = profile() ? cubeProfiles.algs(profile().id) : { main: {}, known: {}, learning: {}, own: {} };
    if (mine !== turn) return;
    const which = log.pref('pool') || 'all', where = new Map();
    names.forEach((sub, k) => sub.forEach(([id, name], i) => where.set(id, { k, i, name })));
    const ids = [...where.keys()].filter(id => which === 'all' || (which === 'missed' ? (log.data.cases[id] || {}).last === 0 : marks[which][id]));
    now = null;
    if (!ids.length) { $('train-problem').textContent = ''; $('train-kind').textContent = ''; $('train-note').textContent = caption(`train.pool.none.${which}`); show(SOLVED_FACELETS); buttons(); return; }
    const id = Train.nextCase(ids, log.data.cases, recent), w = where.get(id), c = (await AlgData.subset(set, w.k, Hand.key()))[w.i];
    if (mine !== turn) return;
    recent.push(id);
    // any side in front, any turn of the last layer
    const side = Math.floor(Math.random() * 4), auf = AlgData.AUF[Math.floor(Math.random() * 4)], ring = 'GOBR';
    const colours = [...CaseDiagram.toColours(c.state)].map(x => (ring.includes(x) ? ring[(ring.indexOf(x) + side) % 4] : x)).join('');
    now = { set, id, name: w.name, c, auf, face: applyAlgorithm(colours, auf), mains: marks.main[id] || [], shown: false };
    $('train-problem').textContent = '';
    $('train-kind').textContent = '';
    show(now.face);
    buttons();
    startClock();
  }
  const AUF_N = { '': 0, U: 1, U2: 2, "U'": 3 };
  function revealCase(it) {
    const box = $('train-answer'), list = it.c.algs, chosen = it.mains.map(a => list.find(x => x.alg === a) || (cubeProfiles.algs(profile().id).own[it.id] || []).map(o => ({ ...o, cs: o.cs[Hand.key()] })).find(o => o.alg === a)).filter(Boolean);
    box.replaceChildren(el('h3', '', `${AlgData.set(it.set).name} ${it.name}`));
    const ol = box.appendChild(el('ol', 'train-list'));
    (chosen.length ? chosen : list.slice(0, 3)).forEach((a, i) => {
      const pre = AlgData.AUF[(AUF_N[a.pre] + 4 - AUF_N[it.auf]) % 4], li = el('li', 'train-row'), b = el('button', 'train-play');
      b.type = 'button';
      b.title = caption('train.play');
      b.append(el('span', 'n', chosen.length ? '★' : String(i + 1)), el('span', 'alg', `${pre ? `(${pre}) ` : ''}${a.alg}`), el('span', 'time', secs(AlgData.seconds(it.set, a, Hand.get()))), el('span', 'stm', String(count(a.alg))));
      b.addEventListener('click', () => show(it.face, [pre, a.alg, a.post].filter(Boolean).join(' '), true));
      li.append(b);
      ol.append(li);
    });
    const p = el('p', 'train-took', caption('train.took', { t: it.took.toFixed(1) })), a = el('a', '', caption('train.all'));
    a.href = `algs.html#${it.id}`;
    p.append(' ', a);
    box.append(p);
    it.ok = true;
  }
  function closeCase() { if (drill.kind === 'set' && now && now.shown && !now.kept) { now.kept = true; log.addCase(now.id, now.ok); renderHistory(); } }

  // ---- the page --------------------------------------------------------------------------------------------------------------------------
  function buttons() {
    const set = drill.kind === 'set', shown = !!(now && now.shown);
    $('train-go').textContent = caption(shown || !now ? 'train.next' : set ? 'train.showAlg' : 'train.show');
    $('train-go').disabled = !now && set;
    $('train-miss').hidden = !(set && shown);
    $('train-miss').setAttribute('aria-pressed', String(!!(now && now.ok === false)));
    $('train-own-row').hidden = set;
    $('train-own').disabled = shown;
    $('train-day').hidden = set;
    $('train-level-box').hidden = $('train-clock-box').hidden = set;
    $('train-pool-box').hidden = !set;
  }
  function go() { if (now && !now.shown) reveal(); else { closeCase(); next(); } }
  function renderHistory() {
    const box = $('train-history'), body = $('train-history-body');
    body.replaceChildren();
    if (drill.kind === 'set') {
      const ids = Object.entries(log.data.cases).filter(([id]) => id.startsWith(`${drill.id}/`)), seen = ids.reduce((n, [, s]) => n + s.seen, 0), missed = ids.reduce((n, [, s]) => n + s.missed, 0);
      box.hidden = !seen;
      $('train-history-title').textContent = caption('train.history.cases', { n: seen, missed });
      const worst = ids.filter(([, s]) => s.missed).sort((a, b) => b[1].missed / b[1].seen - a[1].missed / a[1].seen).slice(0, 30), ol = body.appendChild(el('ol', 'train-list'));
      AlgData.names(drill.id).then((N) => { const nm = new Map(N.flat()); for (const [id, s] of worst) { const li = el('li', 'train-past'), a = el('a', '', nm.get(id) || id); a.href = `algs.html#${id}`; li.append(a, el('span', '', caption('train.history.missed', { missed: s.missed, seen: s.seen }))); ol.append(li); } });
      return;
    }
    const l = log.data.steps.filter(r => r.step === drill.id && r.hand === Hand.get()), late = Train.lately(log.data.steps, drill.id, Hand.get());
    box.hidden = !l.length;
    $('train-history-title').textContent = late ? caption('train.history.lost', { n: late.n, t: (late.lost * Pace.factor(Hand.get())).toFixed(2) }) : caption('train.history.steps', { n: l.length });
    const ol = body.appendChild(el('ol', 'train-list'));
    for (const r of l.slice(-200).reverse()) {
      const li = el('li', 'train-past');
      li.append(el('span', 'day', Train.dayOf(new Date(r.t))), el('span', 'scr', r.scramble), el('span', 'alg', r.own === null ? '–' : r.moves), el('span', 'time', r.own === null ? secs(r.best) : caption('train.history.of', { own: secs(r.own), best: secs(r.best) })));
      ol.append(li);
    }
  }
  function renderMenu() {
    const box = $('train-menu'), m = method();
    box.replaceChildren();
    const group = (title, items) => {
      if (!items.length) return;
      box.append(el('h3', 'menu-head', title));
      const ul = box.appendChild(el('ul', 'set-list'));
      for (const [kind, id, name, n] of items) {
        const b = el('button', 'set-item');
        b.type = 'button';
        b.dataset.drill = `${kind}/${id}`;
        b.append(el('span', 'set-name', name), el('span', 'set-count', n || ''));
        if (drill && drill.kind === kind && drill.id === id) b.setAttribute('aria-current', 'true');
        b.addEventListener('click', () => { location.hash = `${kind}/${id}`; });
        ul.appendChild(el('li')).append(b);
      }
    };
    const step = s => ['step', s.id, s.name], set = s => ['set', s.id, s.name, String(s.n)], own = STEPS.filter(s => s.methods.includes(m.id)), sets = m.sets.map(id => AlgData.set(id)).filter(Boolean);
    group(caption('train.menu.steps'), [...own.map(step), ...laterOf(m).map(id => ['step', id, stepName(id)])]);
    group(caption('train.menu.sets'), sets.map(set));
    group(caption('train.menu.otherSteps'), STEPS.filter(s => !own.includes(s)).map(step));
    group(caption('train.menu.otherSets'), MAN.sets.filter(s => !sets.includes(s)).map(set));
  }
  function open() {
    const [kind, id] = location.hash.slice(1).split('/');
    const first = STEPS.find(s => s.methods.includes(method().id)) || STEPS[0];
    drill = kind === 'step' && (STEPS.some(s => s.id === id) || laterStep(id)) ? { kind, id } : kind === 'set' && AlgData.set(id) ? { kind, id } : { kind: 'step', id: first.id };
    $('train-title').textContent = drill.kind === 'set' ? AlgData.set(drill.id).name : stepName(drill.id);
    drop();
    renderMenu();
    renderHistory();
    next();
  }
  async function init() {
    log = Train.store(localStorage, profileKey('cubetree.train'));
    try {
      const [d] = await Promise.all([fetch('data/train/steps.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), AlgData.manifest().then((m) => { MAN = m; })]);
      STEPS = d.steps;
      DATA = d;
    } catch (e) { $('train-note').textContent = caption('train.loadFailed'); return; }
    client = new StepClient();
    const p = profile(), name = $('profile-name');
    if (p && name) { name.textContent = p.name; document.querySelector('.profile-chip .initial').textContent = p.name[0].toUpperCase(); }
    for (const [v, t] of LEVELS) $('train-level').add(new Option(t, v));
    for (const [v, t] of POOLS) $('train-pool').add(new Option(t, v));
    $('train-level').value = level();
    $('train-pool').value = log.pref('pool') || 'all';
    $('train-inspect').checked = clockOn();
    $('train-level').addEventListener('change', (e) => { log.pref('level', e.target.value); drop(); next(); });
    $('train-pool').addEventListener('change', (e) => { log.pref('pool', e.target.value); next(); });
    $('train-inspect').addEventListener('change', (e) => { log.pref('clock', e.target.checked); $('train-clock').hidden = !e.target.checked; if (now && !now.shown) startClock(); });
    $('train-go').addEventListener('click', go);
    $('train-day').addEventListener('click', () => next({ day: Train.dayOf() }));
    $('train-miss').addEventListener('click', () => { if (now && now.shown) { now.ok = !now.ok; buttons(); } });
    $('train-form').addEventListener('submit', (e) => { e.preventDefault(); if (now && !now.shown) reveal(); });
    document.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY)$/.test(e.target.tagName) && !(e.target.id === 'train-go') && !(e.target.type === 'checkbox' && e.key !== ' ') && !e.target.classList.contains('train-play')) return;
      if (e.key === ' ') { e.preventDefault(); go(); } else if (e.key.toLowerCase() === 'm' && drill.kind === 'set' && now && now.shown) $('train-miss').click();
    });
    // (a button keeps the space bar for itself on release)
    document.addEventListener('keyup', (e) => { if (e.key === ' ' && (e.target.id === 'train-go' || e.target.classList.contains('train-play'))) e.preventDefault(); });
    addEventListener('hashchange', open);
    addEventListener('resize', () => { if (cube) cube.resize(); });
    addEventListener('themechange', () => { cube = null; if (now) show(drill.kind === 'set' ? now.face : faceOf(now)); });
    Hand.onChange(open);
    Pace.onChange(() => { if (now && now.shown) { if (drill.kind === 'set') revealCase(now); else renderBest(now); } renderHistory(); });
    open();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { get state() { return { drill, now }; } };
})();
