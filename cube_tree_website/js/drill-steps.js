/**
 * Steps, a drill of the Trainer: a step of a method on a scramble (a later one with the steps before it done), planned and turned on the solver's
 * cube, then compared with the best solutions (step-search.js).
 */
'use strict';

const StepsDrill = (() => {
  const { el } = TrainFrame;
  const profile = () => (cubeProfiles ? cubeProfiles.active() : null), answers = () => (profile() || {}).answers || {};
  const colors = () => SiteOptions.criteria().colors;     // (the cross colors of Options)
  const method = () => methodById((answers().method || {})[Hand.get()]) || methodById('CFOP');
  const LEVELS = ['any', 'easy', 'medium', 'hard'];
  const INSPECT = 15;
  let STEPS = [], DATA = null, client = null, prover = null, log = null;
  let step = '';          // the one that is trained
  let now = null;         // the problem on screen
  let ahead = null;       // { key, job }: the next one, being made
  let day = '', others = false, note = '', form = null;     // day: the daily one is next
  let chain = Promise.resolve(), turn = 0, era = 0;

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
  // XCross next to the cross: scrambles where it takes hardly more time, the closest ones first, further ones after every five that were found
  let near = null;
  // steps out of one's own solves (own-steps.js), those that are due
  let mineOn = false;
  const nextOwn = () => OwnSteps.due(log, Hand.get())[0] || null;
  const nearOn = () => !mineOn && step === 'xcross' && log.pref('near') === true;
  async function makeNear() {
    if (!near) { const r = await fetch('data/train/near.json?v=29978999', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); near = (await r.json()).near; }
    const found = log.data.steps.filter(r => r.near && r.own !== null).length, third = Math.ceil(near.length / 3), l = near.slice(Math.min(2, Math.floor(found / 5)) * third).slice(0, third), of = colors();
    const [scramble, more] = l[Math.floor(Math.random() * l.length)];
    return { scramble: M(Train.scrambleFor(scramble, of[Math.floor(Math.random() * of.length)] || 'white')), more };
  }
  const keyOf = () => [step, Hand.key(), nearOn() ? 'near' : level(), colors().join()].join('|');
  const level = () => log.pref('level') || 'any';
  async function makeStep(step, lv) {
    const n = Train.DRAWS[lv] || 1, list = [];
    if (n === 1) return problem(step);
    for (let i = 0; i < n; i++) { const p = await problem(step), best = (await answer(step, p, { topN: 1, rough: true }))[0]; if (best) list.push({ ...p, seconds: best.seconds }); }
    return Train.pick(lv, list);
  }

  // ---- hints, one after the other: the pair, the first two turns, all of it
  let hints = 0;
  function hintsOf(it) {
    const x = it.list && it.list[0]; if (!x) return [];
    const f = faceOf(it), pairs = Train.pairsIn(f, applyAlgorithm(f, full(x))).map(p => caption('ahead.pair', { a: caption(`ahead.colour.${p[0]}`), b: caption(`ahead.colour.${p[1]}`) })), l = x.moves.split(' '), n = l.findIndex((_, i) => count(l.slice(0, i + 1).join(' ')) === 2);
    return [...(pairs.length ? [caption('steps.hint.pair', { pair: pairs.join(', ') })] : []), caption('steps.hint.moves', { moves: [x.hold, ...l.slice(0, n + 1)].filter(Boolean).join(' ') })];
  }
  function hint() { const it = now; if (!it || it.shown || it.t1 || !it.list || !it.list.length) return; const l = hintsOf(it); if (hints >= l.length) { reveal(); return; } hints++; TrainFrame.paint(); }
  // ---- a problem ---------------------------------------------------------------------------------------------------------------------------
  const clockOn = () => log.pref('clock') !== false;
  const first = id => STEPS.some(s => s.id === id);
  // the next one, made while there is time
  function prepare() { if (!ahead || ahead.key !== keyOf()) { ahead = { key: keyOf(), job: nearOn() ? makeNear() : makeStep(step, level()) }; ahead.job.catch(() => null); } }
  async function next() {
    const mine = ++turn, on = asked ? '' : day, id = step;
    keep(now);
    note = '';
    let p;
    if (mineOn) { const x = nextOwn(); now = null; TrainFrame.time(); if (!x) { TrainFrame.stop(); return; } TrainFrame.paint(); await question(x); if (mine !== turn) return; if (!asked) { OwnSteps.answered(log, x, null); next(); return; } p = { scramble: x.scramble, hold: x.hold, asked: asked.own, mine: x }; asked = null; } else
    if (asked) { p = { scramble: asked.scramble, hold: asked.hold, asked: asked.own }; asked = null; }
    else if (on) p = first(id) ? { scramble: await Train.dailyLater(id, on), day: on } : { ...await position(id, Train.seeded(`cubetree ${id} ${on}`)), day: on };
    else {
      now = null;
      TrainFrame.time();
      prepare();
      TrainFrame.paint();
      const a = ahead;
      ahead = null;
      p = await a.job.catch(() => problem(id));
    }
    if (mine !== turn || !p) return;
    day = '';
    now = { ...p, step: mineOn ? step : id, hand: Hand.get(), shown: false, list: null };
    form = null; hints = 0;
    TrainFrame.paint();
    TrainFrame.show(faceOf(p), { back: true });
    // inspection
    const it = now;
    it.t0 = performance.now();
    TrainFrame.time(clockOn() ? () => { const left = Math.ceil(INSPECT - (performance.now() - it.t0) / 1000); return [left > 0 ? String(left) : caption('train.over'), left <= 3 ? 'late' : left <= 7 ? 'soon' : '']; } : null, 200);
    // the answer is searched while the solver plans, then the next problem is made
    it.job = answer(it.step, p, { topN: 16 }, (l) => { it.list = l; if (it.shown) repaint(it); });
    it.job.then((l) => { it.list = l; it.done = true; repaint(it); listed(it); }, () => { it.failed = true; if (now === it) { note = caption('train.failed'); repaint(it); } });
    it.job.then(() => { if (now === it && !ahead && !mineOn) prepare(); }, () => null);
  }
  const repaint = (it) => { if (now === it && it.shown) TrainFrame.paint(); };
  function planned() { if (!now.took) now.took = (performance.now() - now.t0) / 1000; }
  // planned: the solver turns it on their cube
  function startTurn() {
    planned();
    now.t1 = performance.now();
    const it = now;
    TrainFrame.paint();
    TrainFrame.time(() => ((performance.now() - it.t1) / 1000).toFixed(1));
  }
  function reveal() {
    if (!now || now.shown) return;
    const it = now;
    it.shown = true;
    if (it.t1) { it.turned = (performance.now() - it.t1) / 1000; TrainFrame.time(() => it.turned.toFixed(2), 0); } else { planned(); TrainFrame.time(); }
    TrainFrame.paint();
    listed(it);
  }
  // in the list at once, also before it is said which one it was
  function listed(it) { if (now === it && it.shown && it.turned) { keep(it); TrainFrame.lists(); } }
  // plan, turn, look
  function tap() { if (!now || now.shown) next(); else if (now.t1) { if (performance.now() - now.t1 > 150) reveal(); } else startTurn(); }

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
    // (a rotation at the beginning is how the cube is held, or the first move of a solution that turns the cube: x' l' D')
    const ways = p.hold ? [[p.hold, p.moves], ['', `${p.hold} ${p.moves}`]] : ['', ...STEPS.find(s => s.id === it.step).holds.filter(Boolean)].map(h => [h, p.moves]);
    for (const [hold, moves] of ways) {
      const r = await client.grade({ step: it.step, hand: it.hand, scramble: M(it.scramble), hold: M(hold), moves: M(moves) }).catch((e) => { if (ways.length > 2) throw e; return {}; });
      if (r.solved) return { ...r, hold, moves };
    }
    return { note: caption('train.unsolved', { step: stepName(it.step) }) };
  }
  // the solution the solver did: one of the list, or typed
  function took(it, x) { it.own = x; keep(it); repaint(it); TrainFrame.lists(); }
  async function typed(it, input) {
    const own = await gradeOwn(it, input.value.trim()).catch(() => ({ note: caption('train.failed') }));
    if (now !== it || !own) return;
    note = own.note || '';
    if (own.solved) { input.blur(); took(it, ranked(it.step, it, 1).withEnd(own)); } else form.lastChild.textContent = note;
  }
  // one record for each problem that was turned or answered
  function keep(it) {
    if (!it || !it.list || !it.list.length || !(it.turned || it.own)) return;
    if (it.mine) OwnSteps.answered(log, it.mine, it.own ? Math.max(0, it.own.seconds - it.list[0].seconds) * pace(it.hand) : null);
    const r = { own: it.own ? it.own.seconds : null, moves: it.own ? full(it.own) : '', best: it.list[0].seconds, ...(it.more !== undefined ? { near: 1 } : {}) };
    if (it.record) { Object.assign(it.record, r); log.addStep(it.record); return; }
    it.record = { t: Date.now(), step: it.step, hand: it.hand, scramble: it.hold ? `${it.scramble} (${it.hold})` : it.scramble, ...r, plan: Math.round(it.took * 10) / 10, turn: it.turned ? Math.round(it.turned * 100) / 100 : undefined, day: it.day || undefined };
    log.addStep(it.record, log.trying('steps'));
  }
  // a solution that is not in the list
  function ownForm(it) {
    if (form) return form;
    form = el('details', 'own-add');
    form.id = 'train-other';
    const f = el('form', 'own-form'), i = el('input', 'input'), b = el('button', 'btn', caption('train.grade')), n = el('p', 'own-note');
    form.append(el('summary', '', caption('train.other')), f, n);
    i.id = 'train-own'; f.id = 'train-form'; n.id = 'train-note';
    Object.assign(i, { type: 'text', spellcheck: false, autocomplete: 'off', placeholder: caption('train.own.place') });
    i.setAttribute('autocapitalize', 'off');
    i.setAttribute('autocorrect', 'off');
    i.setAttribute('aria-label', caption('train.own.place'));
    n.setAttribute('role', 'status');
    b.type = 'submit';
    f.append(i, b);
    f.addEventListener('submit', (e) => { e.preventDefault(); if (now === it && it.shown && it.list) typed(it, i); });
    return form;
  }

  const same = (a, b) => !!a && !!b && full(a) === full(b);
  function row(it, x, n) {
    const mine = same(x, it.own), li = el('li', `train-row${mine ? ' own' : ''}`), b = el('button', 'train-play'), m = el('button', `chip train-mine`, caption('train.mine'));
    b.type = m.type = 'button';
    b.append(el('span', 'n', n), el('span', 'alg', `${x.hold ? `(${x.hold}) ` : ''}${x.moves}`), el('span', 'time', secs(x.seconds)), el('span', 'stm', String(count(x.moves))));
    b.title = caption('train.play');
    b.addEventListener('click', () => TrainFrame.show(faceOf(now), { alg: full(x), play: true, back: true, found: true }));
    m.title = caption('train.mine.title');
    m.setAttribute('aria-pressed', String(mine));
    m.addEventListener('click', () => took(it, x));
    li.append(b, m);
    return li;
  }
  // a question out of a link: { scramble, hold, own: how it was solved }
  let asked = null, broken = false;
  async function question(code) {
    const x = typeof code === 'string' ? await Ask.read(code) : code;
    asked = null; broken = !x;
    if (!x) return;
    if (Hand.get() !== x.hand) Hand.set(x.hand);
    // (the step by its name, else the last one of the method that these moves do)
    const names = [...STEPS, ...(DATA.later || [])].filter(s => s.name.toLowerCase() === x.label.toLowerCase() || s.id === x.label.toLowerCase()).map(s => s.id), f = DATA.flows.find(y => y.id === x.method);
    for (const id of [...new Set([...names, ...(f ? afterFirst(f) : []).reverse(), ...STEPS.map(s => s.id).reverse()])].filter(has)) {
      const own = await gradeOwn({ ...x, step: id }, x.moves).catch(() => null);
      if (own && own.solved) { step = id; asked = { ...x, own }; return; }
    }
    broken = true;
  }
  // the best solutions, and which one it was
  function best(it) {
    const box = el('div', 'train-answer'), l = it.list || [], f = pace(it.hand);
    if (it.own && l.length) {
      const lost = (it.own.seconds - l[0].seconds) * f, at = l.findIndex(x => x.score >= it.own.score - 1e-6);
      box.append(el('h3', '', caption(at === 0 ? 'train.own.best' : lost < 0.005 ? 'train.own.awkward' : 'train.own.lost', { t: lost.toFixed(2) })));
      if (!l.slice(0, 10).some(x => same(x, it.own))) box.appendChild(el('ol', 'train-list')).append(row(it, it.own, at < 0 ? '–' : String(at + 1)));
    } else if (it.turned && l.length) box.append(el('h3', '', caption('train.which')));
    if (it.asked) { box.append(el('h3', '', caption(it.mine ? 'own.way' : 'ask.way'))); box.appendChild(el('ol', 'train-list asked')).append(row(it, it.asked, '')); }
    const top = l[0], own = it.own || top;
    if (it.turned && top) { const p = box.appendChild(el('p', 'train-took')); p.append(...Pace.words(it.own ? 'train.turned.own' : 'train.turned', { p: it.took.toFixed(1), t: it.turned.toFixed(2), b: (own.seconds * f).toFixed(2) }, it.hand)); }
    if (!l.length) { box.append(el('p', 'train-wait', caption(it.done ? 'train.none' : 'train.searching'))); return [box]; }
    if (!it.turned || !it.done) box.appendChild(el('h3')).append(...Pace.words(it.done ? 'train.best' : 'train.best.sofar', {}, it.hand));
    const ol = box.appendChild(el('ol', 'train-list'));
    l.slice(0, 10).forEach((x, i) => ol.append(row(it, x, String(i + 1))));
    return [box];
  }


  // ---- on screen
  function paint() {
    const it = now;
    if (!it) return { phase: 'wait', cube: false, question: caption(level() === 'any' || nearOn() ? 'drill.loading' : 'train.making'), hint: '', answer: '' };
    const kind = [it.mine ? caption('own.is', { step: stepName(it.step) }) : it.asked ? caption('ask.is', { step: stepName(it.step) }) : it.day ? caption('train.daily.of', { day: it.day }) : caption('train.scramble'), it.hold ? caption('train.thenHold', { hold: it.hold }) : ''].filter(Boolean).join('. ');
    return { phase: it.shown ? 'done' : it.t1 ? 'do' : 'see', long: true, question: ScrambleTricks.write(el('span', 'frame-moves'), it.scramble), hint: it.shown ? (it.more === undefined ? '' : it.more * pace(it.hand) < 0.005 ? caption('steps.near.none') : caption('steps.near.more', { t: (it.more * pace(it.hand)).toFixed(2) })) : [kind, ...hintsOf(it).slice(0, hints)].join('\u2002·\u2002'), answer: it.shown ? [...best(it), ownForm(it)] : '' };
  }
  function foot() {
    if (!now) return { go: '' };
    if (now.shown) return { go: caption('train.next') };
    return { go: caption(now.t1 ? 'train.done' : 'train.start'), more: now.t1 ? [] : [{ id: 'train-hint', text: caption('steps.hint'), press: hint }, { id: 'train-show', text: caption('train.show'), press: reveal }] };
  }

  // ---- stopped
  const stepName = id => (STEPS.find(s => s.id === id) || (DATA.later || []).find(s => s.id === id)).name;
  const has = id => first(id) || !!laterStep(id);
  // the steps of the method, in their order
  const own = () => { const m = method(), f = DATA.flows.find(x => x.id === m.id); return [...STEPS.filter(s => s.methods.includes(m.id)).map(s => s.id), ...(f ? afterFirst(f) : [])]; };
  function settings() {
    const mine = own(), rest = [...new Set([...STEPS.map(s => s.id), step])].filter(id => !mine.includes(id)), open = others || !mine.includes(step);
    const set = f => () => { f(); drop(); TrainFrame.paint(); }, to = id => ({ v: id, text: stepName(id), on: !mineOn && step === id, press: () => { if (location.hash !== `#step/${id}`) location.hash = `step/${id}`; } });
    const full = !simpleLook(profile()), rows = [{ id: 'step', name: caption('steps.step'), options: [...mine.map(to), ...(rest.length && !open ? [{ v: 'others', text: caption('steps.others'), press: () => { others = true; TrainFrame.paint(); } }] : [])] }];
    if (open && rest.length) rows.push({ id: 'others', name: caption('train.menu.otherSteps'), options: rest.map(to) });
    // (what the simple page leaves out stays where it is in use)
    // (another kind of scramble: the address says the step again)
    const away = () => { if (mineOn) { mineOn = false; history.replaceState(null, '', `#step/${step}`); } };
    const kept = OwnSteps.of(log, Hand.get()).length;
    if (full || day || mineOn || kept || log.data.steps.some(r => r.day)) rows.push({ id: 'scrambles', name: caption('steps.scrambles'), options: [['random', ''], ['daily', Train.dayOf()]].map(([v, d]) => ({ v, text: caption(`steps.scrambles.${v}`), title: caption(`steps.scrambles.${v}.title`), on: !mineOn && !!day === !!d && !(nearOn() && !d), press: () => { away(); day = d; log.pref('near', false); drop(); TrainFrame.paint(); } })).concat(/^x*cross$/.test(step) && has('xcross') ? [{ v: 'near', text: caption('steps.scrambles.near'), title: caption('steps.scrambles.near.title'), on: nearOn() && !day, press: () => { away(); day = ''; log.pref('near', true); drop(); if (step !== 'xcross') location.hash = 'step/xcross'; else TrainFrame.paint(); } }] : []).concat(mineOn || kept ? [{ v: 'own', text: caption('steps.scrambles.own'), title: caption('steps.scrambles.own.title'), on: mineOn, press: () => { location.hash = 'own'; } }] : []) });
    if (!mineOn && !nearOn() && (full || level() !== 'any')) rows.push({ id: 'level', name: caption('steps.level'), options: LEVELS.map(v => ({ v, text: caption(`steps.level.${v}`), title: caption('steps.level.title'), on: level() === v, press: set(() => log.pref('level', v)) })) });
    rows.push({ id: 'clock', name: caption('steps.clock'), options: [true, false].map(v => ({ v: v ? 'on' : 'off', text: caption(v ? 'steps.clock.on' : 'steps.clock.off'), on: clockOn() === v, press: () => { log.pref('clock', v); TrainFrame.paint(); } })) });
    return rows;
  }
  function lists(box) {
    const l = log.data.steps.filter(r => r.step === step && r.hand === Hand.get()), late = Train.lately(log.data.steps, step, Hand.get());
    if (!l.length) return;
    const s = box.appendChild(el('section', 'frame-list wide')), ol = el('ol', 'train-list');
    s.append(el('h3', '', caption('steps.before')), el('p', 'drill-count', late ? caption('train.history.lost', { n: late.n, t: (late.lost * pace(Hand.get())).toFixed(2) }) : caption('train.history.steps', { n: l.length })), ol);
    for (const r of l.slice(-200).reverse()) {
      const li = el('li', 'train-past');
      li.append(el('span', 'day', Train.dayOf(new Date(r.t))), el('span', 'scr', r.scramble), el('span', 'alg', r.own === null ? '–' : r.moves), el('span', 'time', [r.turn ? caption('train.history.turned', { t: r.turn.toFixed(2) }) : '', r.own === null ? caption('train.history.best', { best: secs(r.best) }) : caption('train.history.of', { own: secs(r.own), best: secs(r.best) })].filter(Boolean).join(', ')));
      ol.append(li);
    }
  }
  const lostOf = (r) => { const lost = r.own === null ? null : Math.max(0, r.own - r.best) * pace(r.hand); return lost === null ? '' : lost < 0.005 ? caption('session.best') : caption('session.lost', { t: lost.toFixed(2) }); };
  const after = () => { if (TrainFrame.state === 'stopped') TrainFrame.paint(); else TrainFrame.lists(); };
  const session = {
    list: () => log.session(Hand.get()).map(r => ({ ...r, name: stepName(r.step), t: r.turn || 0, bad: false, text: [r.turn ? `${r.turn.toFixed(2)} s` : '', lostOf(r)].filter(Boolean).join(', ') })),
    takeOut: (...ids) => { log.takeOut(...ids); after(); },
    bringBack: (id) => { log.bringBack(id); after(); },
    again: (id) => {
      const r = log.session(Hand.get()).find(x => x.id === id), [, scramble, hold = ''] = r.scramble.match(/^([^(]*)(?:\((.*)\))?$/);
      TrainFrame.again({ question: ScrambleTricks.write(el('span', 'frame-moves'), r.scramble), long: true, facelets: faceOf({ scramble: scramble.trim(), hold }), alg: r.moves, back: true, answer: el('p', 'drill-note', [`${stepName(r.step)}:`, [r.turn ? caption('train.history.turned', { t: r.turn.toFixed(2) }) : '', lostOf(r) || caption('train.history.best', { best: secs(r.best) })].filter(Boolean).join(', ')].join(' ')) });
    },
  };

  TrainFrame.add({
    id: 'steps', session, settings, lists, paint, foot, tap, keep: () => keep(now), recolor: true,
    at: kind => kind === 'step' || kind === 'ask' || kind === 'own',
    name: () => caption('train.menu.steps'),
    intro: () => (broken ? caption('ask.broken') : asked ? caption('ask.intro', { step: stepName(step) }) : mineOn ? caption('own.intro') : ''),
    offered: () => true,
    of: () => mineOn ? caption('own.of') : [stepName(step), day ? caption('steps.scrambles.daily').toLowerCase() : nearOn() ? caption('steps.near.of') : level() !== 'any' ? caption(`steps.level.${level()}`).toLowerCase() : ''].filter(Boolean).join(' · '),
    cant: () => { if (!mineOn || nextOwn()) return ''; const l = OwnSteps.of(log, Hand.get()).map(x => x.due); return l.length ? caption('own.later', { day: new Date(Math.min(...l)).toLocaleDateString(Lang.locale(), { month: 'short', day: 'numeric' }) }) : caption('own.none'); },
    init: async () => {
      log = Train.store(localStorage, profileKey('cubetree.train'));
      log.open();
      // (another tab: answers given or taken out there)
      addEventListener('storage', (e) => { if (e.key === profileKey('cubetree.train') && log.fresh() && TrainFrame.drill && TrainFrame.drill.steps) after(); });
      const r = await fetch('data/train/steps.json?v=29978999', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      DATA = await r.json();
      STEPS = DATA.steps;
      client = new StepClient();
    },
    open: (kind, id) => {
      const last = log.pref('step');
      step = kind === 'step' && has(id) ? id : last && has(last) ? last : own()[0] || STEPS[0].id;
      if (kind === 'step' && has(id)) log.pref('step', id);
      now = null; day = ''; others = false; asked = null; broken = false;
      mineOn = kind === 'own';
      drop();
      if (mineOn) return true;
      if (kind === 'ask') return question(id).then(() => true);
      if (level() === 'any') prepare();
      return true;
    },
    start: () => { now = null; next(); },
    close: () => { keep(now); turn++; now = null; },
    refresh: () => {},
    // (1 to 9: that one was mine)
    key: (e) => { if ((e.key === 'h' || e.key === 'H') && now && !now.shown) { hint(); return true; } const x = /^[1-9]$/.test(e.key) && now && now.shown && now.list && now.list[+e.key - 1]; if (!x) return false; took(now, x); return true; },
    steps: true,
  });
  return { stepName, stepsOf: own, get asked() { return asked; }, get log() { return log; }, pairs: () => own().some(id => /^pair/.test(id)), get state() { return { now, step }; }, own: () => OwnSteps.due(log, Hand.get()) };
})();
