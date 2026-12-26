/**
 * Algs, a drill of the Trainer: the case on screen, known, then the alg on the solver's own cube, done. Or on the solver's cube altogether: a
 * scramble, then the last layer in one go. The next case is the one that costs most, or every alg comes once. The rules are in drill.js.
 */
'use strict';

const AlgsDrill = (() => {
  const { el } = TrainFrame, T = TrainCases;
  const AUF_N = { '': 0, U: 1, U2: 2, "U'": 3 };
  const SOLVED = CaseDiagram.toColours([...'URFDLB'].map(f => f.repeat(9)).join(''));   // held as the cases are, yellow on top
  let now = null;        // { x, auf, face, phase: 'see' | 'do' | 'done' | 'learn', t0, rec, turn, ok }; on the cube { parts: [x], pre, end, scramble, face, phase: 'scramble' | 'do' | 'done', time, bad }
  let recent = [], on = false;
  let mine = SOLVED;     // the solver's cube, if every alg so far was done on it as shown; null: a miss, unknown
  const sec = s => `${s.toFixed(2)} s`, log = () => T.log, hand = () => Hand.key().slice(0, 2);

  // ---- where, and in which order
  const chains = () => Drill.chains(CasePicker.setsOf(T.choice())).filter(c => c.every(s => T.cases.some(x => x.set === s)));
  // (what was stored before there was a menu: how = screen, cube, look or auf)
  const where = () => ((log().pref('where') || (log().pref('how') === 'cube' ? 'cube' : 'screen')) === 'cube' && chains().length ? 'cube' : 'screen');
  const ONCE_FROM = 10, canOnce = () => T.cases.length >= ONCE_FROM, inOnce = () => log().pref('order') === 'once' && canOnce();
  const HOLD = 60 * 60000;   // a round of every alg once can be gone on with for an hour
  function round() {
    const r = log().pref('once');
    const l = log().data.reps, last = l.length ? l[l.length - 1][0] : 0;
    return r && r.hand === hand() && r.how === where() && Date.now() - Math.max(r.t, last) < HOLD ? r : null;
  }
  const taps = () => { const r = log().reach(hand(), where()); return r.rec + r.turn; };
  function left(r = round()) {
    if (!r) return null;
    // (the first tries do not count, but they were done)
    const tried = new Set(log().session(where(), hand()).filter(a => a.try && a.now >= r.t).flatMap(a => (a.parts ? a.parts.map(x => x.id) : [a.case])));
    const o = Drill.once(T.cases, log().data.reps, { since: r.t, hand: hand(), how: where(), off: taps() });
    return { ...o, left: o.left.filter(id => !tried.has(id)), done: o.done + o.left.filter(id => tried.has(id)).length, t: r.t };
  }
  // about how long: as quick as this round until now
  function minutes(o) {
    const n = o.left.length + o.back.length, l = T.cases.filter(x => o.left.includes(x.id) || o.back.includes(x.id)), own = o.done >= 8 ? (log().data.reps[log().data.reps.length - 1][0] - o.t) / 1000 / o.done : 0;
    return Math.max(1, Math.round((own && own < 60 ? own * n : l.reduce((s, x) => s + x.should + (where() === 'cube' ? 9 : 3), 0)) / 60));
  }

  // ---- new ones: some a day, the others wait
  const daily = () => (DrillLearn.DAILY.includes(log().pref('daily')) ? log().pref('daily') : DrillLearn.USUAL);
  const plan = () => DrillLearn.plan({ cases: T.cases, isNew, stats: log().stats(hand()), daily: daily(), now: Date.now() });
  // the chosen ones that are neither known nor being learned
  const unlearned = () => CasePicker.picked(T.all, T.choice(), 'every').filter(x => !x.mark);

  // ---- a question
  // one of these: by the order
  function choose(of) {
    const o = inOnce() && left();
    if (o) { const id = [...o.left, ...o.back].find(q => of.some(x => x.id === q)); if (id) return of.find(x => x.id === id); }
    const wait = plan().waiting, come = of.filter(x => !wait.has(x.id));
    if (come.length) of = come;
    const id = Drill.next(of, log().stats(hand()), { now: Date.now(), count: log().count, recent: recent.filter(q => of.some(x => x.id === q)) });
    return of.find(x => x.id === id);
  }
  function over() {
    const o = inOnce() && left();
    if (!o || o.left.length || o.back.length) return false;
    const l = log().data.reps.filter(r => r[0] >= o.t && r[2] === hand() && r[3] === where()), first = new Map(), off = taps();
    for (const r of l) if (!first.has(r[1])) first.set(r[1], r);
    const bad = [...first.values()].filter(r => !r[6]), good = [...first.values()].filter(r => r[6]), mean = good.reduce((n, r) => n + Math.max(0, r[4] + r[5] - off), 0) / (good.length || 1);
    log().pref('once', null);
    TrainFrame.stop([caption('once.over', { n: o.done, m: Math.max(1, Math.round((Date.now() - o.t) / 60000)) }), good.length ? caption('once.average', { t: sec(mean) }) : '', bad.length ? caption('once.missed', { l: bad.slice(0, 8).map(r => T.named(r[1])).join(', ') + (bad.length > 8 ? ', …' : '') }) : ''].filter(Boolean).join(' '));
    return true;
  }
  let dealing = 0;
  function deal() {
    TrainFrame.time();
    const mineIs = ++dealing;
    if (!T.cases.length) { TrainFrame.stop(); return; }
    if (inOnce()) { if (!round()) log().pref('once', { t: Date.now(), hand: hand(), how: where() }); else if (over()) return; }
    if (where() === 'cube') { dealCube(mineIs); return; }
    const x = choose(T.cases), auf = AlgData.AUF[Math.floor(Math.random() * 4)];
    recent = [...recent, x.id].slice(-6);
    now = { x, auf, face: applyAlgorithm(T.turned(x), auf), phase: 'see', t0: 0, ok: true };
    if (isNew(x)) { now.first = true; teach(now); return; }
    TrainFrame.paint();
    TrainFrame.show(now.face);
    const it = now;
    requestAnimationFrame(() => { it.t0 = performance.now(); });
  }
  async function dealCube(mineIs) {
    now = { parts: [], phase: 'wait' };
    TrainFrame.paint();
    // (a set that needs its edges oriented comes as often as that happens)
    const l = chains(), o = inOnce() && left(), sets = CasePicker.setsOf(T.choice()), wanted = o && new Set([...o.left, ...o.back]);
    const w = l.map(c => (wanted && !T.cases.some(x => c.includes(x.set) && wanted.has(x.id)) ? 0 : Drill.share(c[0], sets) < 1 ? 1 / 8 : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), chain = l[0];
    for (let i = 0; i < l.length; i++) { r -= w[i]; if (r < 0) { chain = l[i]; break; } }
    const parts = chain.map(set => choose(T.cases.filter(x => x.set === set)));
    recent = [...recent, ...parts.map(x => x.id)].slice(-12);
    const s = Drill.solve(chain[chain.length - 1], parts.map(x => x.alg.alg)), scramble = await Scrambles.to(s.face);
    if (mineIs !== dealing || !on) return;
    now = { parts, ...s, scramble, face: applyAlgorithm(SOLVED, scramble), phase: 'scramble', bad: -1 };
    TrainFrame.paint();
  }
  // the solver's turns: the U turn of this position, the alg, the U turn after it
  const preOf = it => AlgData.AUF[(AUF_N[it.x.alg.pre || ''] + 4 - AUF_N[it.auf]) % 4];
  const turnsOf = it => [preOf(it), it.x.alg.alg, it.x.alg.post].filter(Boolean).join(' ');
  // (algs that keep the first two layers: the cube can be followed from case to case)
  const keeps = (f) => { const g = StepGoals.ROTATIONS.map(r => applyAlgorithm(f, r)).find(x => [0, 1, 2, 3, 4, 5].every(k => x[9 * k + 4] === SOLVED[9 * k + 4])); return g && [...Array(9).keys()].every(i => g[27 + i] === g[31]) && [9, 18, 36, 45].every(k => [3, 4, 5, 6, 7, 8].every(i => g[k + i] === g[k + 4])) ? g : null; };
  // the solver's cube after this alg
  function follow(it) { const after = it.ok && it.held ? keeps(applyAlgorithm(it.held, turnsOf(it))) : null; mine = after || (it.ok ? null : SOLVED); }

  // ---- an alg the solver doesn't know yet: with it in view, then from memory
  const isNew = x => x.mark !== 'known' && (x.mark === 'learning' || x.picked) && !log().met(x.id, hand(), x.alg.alg);
  function teach(it) { it.phase = 'learn'; it.t2 = performance.now(); TrainFrame.paint(); TrainFrame.show(it.face); }
  function unknown() {
    const it = now;
    if (!it || it.phase !== 'see' || !it.t0) return;
    it.rec = (performance.now() - it.t0) / 1000;
    it.turn = 0;
    it.ok = false;
    keep(it);
    teach(it);
  }
  // three right in a row: theirs to say that they know it
  const RIGHT = 3;
  function ready(it) { const s = log().stats(hand())[it.x.id], oks = ((s && s.oks) || []).slice(-RIGHT); return it.x.mark !== 'known' && oks.length === RIGHT && !oks.includes(0); }
  function knowNow(it) {
    if (!T.profile()) return;
    cubeProfiles.setMark(T.profile().id, it.x.id, 'known');
    it.x.mark = 'known';
    T.pick();
    TrainFrame.paint();
  }

  // ---- an answer: counted at once; a miss can still be said, and it can be taken out of the session
  function keep(it) {
    if (it.parts) {
      it.off = log().reach(hand(), 'cube').turn;
      it.act = log().solve({ now: Date.now(), hand: hand(), time: it.time, bad: it.bad, parts: it.parts.map(x => ({ id: x.id, alg: x.alg.alg, rec: x.rec, turn: x.turn })), try: log().trying('cube') });
    } else if (it.first) {
      it.act = log().meet({ now: Date.now(), id: it.x.id, hand: hand(), alg: it.x.alg.alg });
      mine = SOLVED;
    } else {
      it.off = log().reach(hand());
      it.act = log().add({ now: Date.now(), id: it.x.id, hand: hand(), how: 'screen', rec: it.rec, turn: it.turn, ok: it.ok, alg: it.x.alg.alg, shouldRec: it.x.rec, shouldTurn: it.x.turn, try: log().trying('screen') });
      it.held = mine;
      follow(it);
    }
    TrainFrame.lists();
  }
  function badAt(i) { now.bad = i; log().amend(now.act, { bad: i }); TrainFrame.lists(); TrainFrame.paint(); }
  function miss() {
    if (now && now.phase === 'see') { unknown(); return; }
    if (!now || now.phase !== 'done') return;
    // (on the cube: the first step, the next one, none)
    if (now.parts) { badAt(now.bad >= now.parts.length - 1 ? -1 : now.bad + 1); return; }
    now.ok = !now.ok;
    log().amend(now.act, { ok: now.ok });
    follow(now);
    TrainFrame.lists();
    TrainFrame.paint();
  }
  function tap() {
    const t = performance.now(), it = now;
    if (!it) { deal(); return; }
    if (it.phase === 'see' || it.phase === 'scramble') {
      if (it.phase === 'see' && !it.t0) return;
      if (it.t0) it.rec = (t - it.t0) / 1000;
      it.t1 = t;
      it.phase = 'do';
      TrainFrame.paint();
      TrainFrame.time(() => ((performance.now() - it.t1) / 1000).toFixed(1));
    } else if (it.phase === 'do') {
      if (t - it.t1 < 150) return;     // a bounce of the first tap
      TrainFrame.time();
      it.turn = it.time = (t - it.t1) / 1000;
      it.phase = 'done';
      it.t2 = t;
      keep(it);
      TrainFrame.paint();
      TrainFrame.show(it.face);
    } else if (it.phase === 'done' || it.phase === 'learn') { if (t - it.t2 < 150) return; if (it.first) keep(it); deal(); }
  }

  // ---- on screen
  const auf = t => el('span', 'auf', t);
  function algButton(parts, press) { const b = el('button', 'drill-alg'); b.type = 'button'; b.title = caption('train.play'); b.append(...parts.map(p => (typeof p === 'string' && /^[A-Za-z]\S* /.test(p) ? DoubleTurns.text(p, Hand.key()) : p))); b.addEventListener('click', press); return b; }
  const link = (x, text) => { const a = el('a', '', text); a.href = T.linkOf(x); a.title = caption('drill.open'); return a; };
  function times(rows, tip) {
    const t = el('dl', 'drill-times');
    t.title = tip;
    for (const [name, is, should] of rows) { const over = is / should; t.append(el('dt', '', caption(name)), el('dd', over <= Drill.NEAR ? 'good' : over > Drill.LATE ? 'slow' : '', sec(is)), el('dd', 'should', caption('drill.should', { t: sec(should) }))); }
    return t;
  }
  const whose = () => { const p = el('p', 'drill-note'); p.append(...Pace.words('drill.should.who', {}, Hand.get())); return p; };
  function paintCube(it) {
    const l = el('div', 'drill-steps'), all = it.parts.reduce((n, x) => n + x.should, 0);
    it.parts.forEach((x, i) => {
      const after = [it.up[i], i === it.parts.length - 1 ? it.end : ''].filter(Boolean).join(' ');
      l.append(link(x, T.nameOf(x)), algButton([...(it.pre[i] ? [auf(`(${it.pre[i]}) `)] : []), x.alg.alg, ...(after ? [auf(` (${after})`)] : [])], () => { const to = it.parts.slice(0, i).map((y, j) => `${it.pre[j]} ${y.alg.alg} ${it.up[j]}`).join(' '); TrainFrame.show(applyAlgorithm(it.face, to), { alg: [it.pre[i], x.alg.alg, after].join(' '), play: true }); }));
    });
    return [l, times([[it.parts.length > 1 ? 'drill.together' : 'drill.time', Math.max(0, it.time - it.off), all]], caption('drill.tap', { t: it.off.toFixed(1) })), whose(), it.rest || it.bad !== -1 ? el('p', 'drill-note', caption('drill.solveFirst')) : ''];
  }
  function paint() {
    const it = now;
    if (!it || it.phase === 'wait') return { phase: 'wait', cube: false, question: caption('drill.loading'), hint: '', answer: '' };
    const o = inOnce() && left(), hint = o ? caption(o.left.length ? 'once.left' : 'once.back', { n: o.left.length || o.back.length }) : '';
    if (it.parts) {
      if (it.phase === 'scramble') return { phase: it.phase, cube: false, long: true, question: ScrambleTricks.write(el('span', 'frame-moves'), it.scramble), hint: caption('drill.hint.scramble'), answer: '' };
      return { phase: it.phase, cube: it.phase === 'done', question: it.phase === 'do' ? caption('drill.ask.solve') : it.parts.map(T.nameOf).join(', '), hint, answer: it.phase === 'done' ? paintCube(it) : '' };
    }
    if (it.phase === 'see') return { phase: 'see', question: caption('drill.ask.alg'), hint, answer: '' };
    if (it.phase === 'do') return { phase: 'do', cube: false, question: caption('drill.ask.do'), hint, answer: '' };
    const { x } = it, a = x.alg, pre = preOf(it), h = el('span', '', T.nameOf(x)), b = algButton([...(pre ? [auf(`(${pre}) `)] : []), a.alg], () => TrainFrame.show(it.face, { alg: turnsOf(it), play: true }));
    const open = link(x, caption('drill.open'));
    open.className = 'frame-link';
    if (it.phase === 'learn') return { phase: 'learn', question: [h, open], hint: caption('drill.hint.learn'), answer: [b, el('p', 'drill-note', caption(it.first ? 'drill.learn.first' : 'drill.learn.again'))] };
    const less = (s, tapped) => Math.max(0, s - tapped);
    return { phase: 'done', question: [h, open], hint, answer: [b, times([['drill.rec', less(it.rec, it.off.rec), x.rec], ['drill.turn', less(it.turn, it.off.turn), x.turn]], caption('drill.tap', { t: `${it.off.rec.toFixed(1)} + ${it.off.turn.toFixed(1)}` })), it.ok ? whose() : el('p', 'drill-note', caption('drill.solve'))] };
  }
  function foot() {
    const it = now;
    if (!it || it.phase === 'wait') return { go: '' };
    if (it.phase === 'see') return { go: caption('drill.go.known'), more: [{ id: 'drill-unknown', text: caption('drill.unknown'), key: 'M', press: unknown }] };
    if (it.phase === 'scramble') return { go: caption('train.start') };
    if (it.phase === 'do') return { go: caption('train.done') };
    if (it.phase === 'learn') return { go: caption('train.next') };
    if (it.parts) return { go: caption('train.next'), more: it.parts.map((x, i) => ({ id: `drill-bad-${i}`, text: it.parts.length > 1 ? caption('drill.missed.step', { step: AlgData.set(x.set).name }) : caption('drill.missed'), key: i ? undefined : 'M', on: it.bad === i, press: () => badAt(it.bad === i ? -1 : i) })) };
    return { go: caption('train.next'), more: [
      { id: 'drill-miss', text: caption('drill.missed'), key: 'M', on: !it.ok, press: miss },
      ...(it.ok && mine ? [{ id: 'drill-check', text: caption('drill.check'), title: caption('drill.check.title'), press: () => TrainFrame.show(mine) }] : []),
      ...(ready(it) ? [{ id: 'drill-known', text: caption('drill.known'), press: () => knowNow(it) }] : []),
    ] };
  }

  // ---- stopped: the settings, and where the time goes
  const WHICH = { mine: 'drill.scope.mine', learning: 'drill.scope.learning', picked: 'drill.scope.picked', every: 'drill.scope.every' };
  async function change(f) { f(); if (await T.load()) TrainFrame.paint(); }
  /** the row of the cases, also for Recognition */
  function casesRow() {
    const c = T.choice(), inIt = CasePicker.setsOf(c), l = [...new Set([...T.mine(), ...inIt])], n = T.cases.length;
    return { id: 'cases', name: caption('cases.title'), note: caption(n === 1 ? 'cases.count.one' : 'cases.count', { n }), options: [
      ...l.map(id => ({ v: id, text: AlgData.set(id).name, title: AlgData.set(id).title, on: inIt.includes(id), press: () => change(() => T.choose(CasePicker.toggleSet(c, id))) })),
      { v: 'choose', text: caption('cases.choose'), key: '/', title: caption('cases.choose.title'), press: () => TrainFrame.pick() }] };
  }
  // marks from here, and back again
  let taken = null;
  async function learn(ids, mark) { cubeProfiles.setMark(T.profile().id, ids, mark); taken = mark ? ids : null; if (await T.load()) TrainFrame.paint(); }
  const whichRow = () => ({ id: 'which', name: caption('cases.which'), options: Object.keys(WHICH).map(w => ({ v: w, text: caption(WHICH[w]), on: T.which() === w, press: () => { T.setWhich(w); T.pick(); TrainFrame.paint(); } })) });
  function settings() {
    const rows = [casesRow(), whichRow()], o = canOnce() && left(), w = where();
    if (chains().length) rows.push({ id: 'where', name: caption('drill.where'), options: ['screen', 'cube'].map(v => ({ v, text: caption(`drill.where.${v}`), title: caption(`drill.where.${v}.title`), on: w === v, press: () => { log().pref('where', v); log().pref('how', v); recent = []; TrainFrame.paint(); } })) });
    if (T.which() === 'learning' && T.profile() && (taken || unlearned().length)) {
      const n = unlearned().length;
      rows.push({ id: 'learn', name: caption(n ? 'learn.not' : 'learn.now'), options: [...(n ? [{ v: 'all', text: caption(n === 1 ? 'learn.one' : 'learn.all', { n }), title: caption('learn.all.title'), press: () => learn(unlearned().map(x => x.id), 'learning') }] : []),
        ...(taken ? [{ v: 'back', text: caption('learn.back'), title: caption('learn.back.title', { n: taken.length }), press: () => learn(taken, '') }] : [])] });
    }
    const p = inOnce() ? { new: 0, met: 0 } : plan();
    if (p.new || (p.met && T.which() === 'learning')) {
      const note = !p.new ? '' : [caption(p.new === 1 ? 'learn.wait.one' : 'learn.wait', { n: p.new }), !p.days ? '' : caption(p.days === 1 ? 'learn.days.one' : 'learn.days', { n: p.days })].filter(Boolean).join(', ');
      rows.push({ id: 'daily', name: caption('learn.daily'), note, options: DrillLearn.DAILY.map(n => ({ v: String(n), text: n ? String(n) : caption('learn.daily.all'), title: n ? caption('learn.daily.title', { n }) : caption('learn.daily.all.title'), on: daily() === n, press: () => { log().pref('daily', n); TrainFrame.paint(); } })) });
    }
    if (canOnce()) {
      const all = o || { left: T.cases.map(x => x.id), back: [], done: 0 }, n = all.left.length + all.back.length, isOn = inOnce();
      rows.push({ id: 'order', name: caption('drill.order'), note: isOn && n ? caption(o && o.done ? 'once.goOn' : 'once.all', { n, m: minutes(all) }) : '', options: [['cost', false], ['once', true]].map(([v, x]) => ({ v, text: caption(`drill.order.${v}`), title: caption(`drill.order.${v}.title`), on: isOn === x, press: () => { log().pref('order', v); TrainFrame.paint(); } })) });
    }
    return rows;
  }
  const row = (ol, x, text, title, name) => { const li = ol.appendChild(el('li')); li.append(link(x, name || T.nameOf(x)), el('span', '', text)); if (title) li.title = title; };
  const section = (box, name) => { const s = box.appendChild(el('section', 'frame-list')); s.append(el('h3', '', name)); return s; };
  /** what costs the most, for these times: also for Recognition */
  function costly(box, stats, shouldOf) {
    const seen = T.cases.filter(x => stats[x.id] && stats[x.id].n), cost = seen.map(x => ({ x, s: Drill.loss(stats[x.id], shouldOf(x)) })).filter(c => c.s > 0.05).sort((a, b) => b.s * b.x.chance - a.s * a.x.chance);
    if (seen.length) box.append(el('p', 'drill-count', caption('drill.seen', { n: seen.length, total: T.cases.length })));
    if (!cost.length) return;
    const total = cost.reduce((n, c) => n + c.s * c.x.chance, 0), s = section(box, caption('drill.costly'));
    if (total >= 0.005) s.append(el('p', 'drill-count', caption('drill.costly.sum', { t: total.toFixed(2) })));
    const ol = s.appendChild(el('ol', 'drill-list'));
    for (const c of cost.slice(0, 6)) row(ol, c.x, stats[c.x.id].oks.includes(0) ? caption('drill.costs.missed', { n: stats[c.x.id].oks.filter(o => !o).length, of: stats[c.x.id].oks.length }) : caption('drill.costs', { t: c.s.toFixed(2) }), caption('drill.costs.title', { t: sec(shouldOf(c.x)), n: Math.round(1 / c.x.chance) }));
  }
  function lists(box) {
    costly(box, log().stats(hand()), x => x.should);
    const learn = T.all.filter(x => x.asked && !x.mark).sort((a, b) => b.chance * b.should - a.chance * a.should);
    if (learn.length) { const ol = section(box, caption('drill.learn')).appendChild(el('ol', 'drill-list')); for (const x of learn.slice(0, 6)) row(ol, x, caption('drill.learn.odds', { n: Math.round(1 / x.chance) })); }
  }
  const cant = () => (T.cases.length ? '' : caption(CasePicker.setsOf(T.choice()).length ? `drill.none.${T.which()}` : 'cases.none'));
  /** the grey line beside the name */
  const of = extra => [[T.sayChoice(), caption(WHICH[T.which()]).toLowerCase()].filter(Boolean).join(', '), extra].filter(Boolean).join(' · ');
  function pick(box) {
    const again = () => CasePicker.paint(box, { choice: T.choice(), which: T.which(), all: T.all, menu: AlgData.sets(), mine: T.mine(),
      change: async (c) => { const sets = l => CasePicker.setsOf(l).join(), more = sets(c) !== sets(T.choice()); T.choose(c); if (more) { if (!await T.load()) return; } else T.pick(); again(); TrainFrame.lists(); },
      draw: T.draw });
    again();
  }

  // ---- this session
  function sessionList() {
    const h = hand(), w = where(), off = log().reach(h, w), less = (s, t) => Math.max(0, s - t);
    return log().session(w, h).map((a) => {
      if (a.k === 'solve') { const t = less(a.time, off.turn); return { ...a, name: a.parts.map(x => T.named(x.id)).join(', '), bad: a.bad >= 0, t, text: a.bad >= 0 ? caption('session.missed') : sec(t) }; }
      const met = a.k === 'meet', t = met ? 0 : less(a.rec, off.rec) + less(a.turn || 0, off.turn);
      return { ...a, name: T.named(a.case), bad: !met && !a.ok, t, text: met ? caption('session.new') : a.ok ? sec(t) : caption('session.missed') };
    });
  }
  /** a case of the session once more, with its alg */
  async function shown(id) {
    const set = id.split('/')[0];
    let x = T.all.find(y => y.id === id);
    if (!x && AlgData.set(set)) { const names = await AlgData.names(set); for (let k = 0; k < names.length && !x; k++) { const i = names[k].findIndex(c => c[0] === id); if (i >= 0) { const c = (await AlgData.subset(set, k, Hand.key()))[i]; if (c.algs.length) x = { id, set, name: names[k][i][1], c, alg: c.algs[0] }; } } }
    if (!x) return;
    const open = link(x, caption('drill.open'));
    open.className = 'frame-link';
    TrainFrame.again({ question: [el('span', '', T.nameOf(x)), open], facelets: T.seen(x), alg: [x.alg.pre, x.alg.alg, x.alg.post].filter(Boolean).join(' ') });
  }
  const session = { list: sessionList, takeOut: (...ids) => { log().takeOut(...ids); after(); }, bringBack: (id) => { log().bringBack(id); after(); }, again: (id) => { const a = sessionList().find(x => x.id === id); if (a) shown(a.case || a.parts[a.parts.length - 1].id); } };
  function after() { if (TrainFrame.state === 'stopped') TrainFrame.paint(); else TrainFrame.lists(); }

  TrainFrame.add({
    id: 'algs', session, settings, lists, cant, paint, foot, tap, pick,
    at: (kind, id) => (kind === 'set' && AlgData.set(id) || !kind) && !Drill.SIGHTS.includes(log().pref('how')),
    name: () => caption('train.menu.sets'),
    offered: () => true,
    of: () => of(caption(`drill.where.${where()}`).toLowerCase()),
    init: () => { if (!log()) T.init(() => { if (TrainFrame.drill && TrainFrame.drill.pick) after(); }); },
    open: (kind, id) => { taken = null; T.only(kind === 'set' ? id : ''); if (!kind || kind === 'algs' || kind === 'set') log().pref('how', log().pref('where') || (log().pref('how') === 'cube' ? 'cube' : 'screen')); now = null; recent = []; return T.load(); },
    start: () => { on = true; now = null; deal(); },
    close: () => { on = false; dealing++; now = null; },
    refresh: async () => { if (!await T.load() || !now) return; const same = x => T.all.find(y => y.id === x.id) || x; if (now.parts) now.parts = now.parts.map(same); else now.x = same(now.x); },
    key: (e) => { if (e.key.toLowerCase() !== 'm') return false; miss(); return true; },
  });
  return { casesRow, whichRow, costly, section, row, cant, of, pick, shown, after, algButton, link, sec, get state() { return { now, mine, round: left(), cases: T.cases, log: log(), turns: !now ? '' : now.parts ? [...now.parts.flatMap((x, i) => [now.pre[i], x.alg.alg, now.up[i]]), now.end, now.rest].filter(Boolean).join(' ') : turnsOf(now) }; } };
})();
