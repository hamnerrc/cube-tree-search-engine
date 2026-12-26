/**
 * Look-ahead, a drill of the Trainer: a pair of a real solve is turned at the solver's speed, dark for its last turns; then: where is the next pair?
 * The solve goes on from there. Through the cross: where will a pair be after it, told before anything turns. The rules are in ahead.js.
 */
'use strict';

const AheadDrill = (() => {
  const { el } = TrainFrame, log = () => StepsDrill.log.ahead;
  let solves = null, crosses = null, now = null, order = [], run = 0, side = 0, said = '';     // now: { of, i, q, phase: 'see' | 'turn' | 'pick' | 'done' | 'again', four, pick }
  const cross = () => StepsDrill.log.pref('through') === 'cross', HAND = () => Hand.get() + (cross() ? ' cross' : ''), level = () => log().level(HAND());
  // any side in front
  const paintOf = f => [...CaseDiagram.toColours(f)].map(c => ('GOBR'.includes(c) ? 'GOBR'[('GOBR'.indexOf(c) + side) % 4] : c)).join('');
  const wordsOf = (l) => { const [a, b] = [...l].map(c => caption(`ahead.colour.${c}`)); return { a, b }; }, pairName = p => wordsOf(paintOf(p));

  function dealCross() {
    const l = Ahead.crossesAt(crosses, level().dark), had = now && now.q.start; let q = null;
    for (let n = 0; n < 200 && !q; n++) { const x = l[Math.floor(Math.random() * l.length)]; if (x[0] !== had) q = Ahead.crossQuestion(x, level().dark); }
    side = Math.floor(Math.random() * 4);
    now = { cross: true, phase: 'pick', q, four: Ahead.places(q.start, q.moves, q.pair, Math.random, q.part) };
    TrainFrame.paint();
    TrainFrame.show(paintOf(q.start), { alg: q.moves, back: true });
  }
  function deal() {
    run++;
    if (cross()) { dealCross(); return; }
    if (!now || now.i + 1 >= now.of.length) {
      if (!order.length) order = solves.map((_, i) => i).sort(() => Math.random() - 0.5);
      side = Math.floor(Math.random() * 4);
      now = { of: Ahead.questions(solves[order.pop()]), i: -1 };
    }
    now = { of: now.of, i: now.i + 1, phase: 'see' };
    now.q = now.of[now.i];
    TrainFrame.paint();
    TrainFrame.show(paintOf(now.q.start), { alg: now.q.moves, back: true });
  }
  // at the solver's speed; dark: the number of last turns not shown
  async function turn(dark) {
    const mine = ++run, it = now, n = it.q.moves.split(' ').length, ms = Math.max(60, 1000 * it.q.seconds * Pace.factor(Hand.get()) / n);
    // (what the solver sees of their own: no hidden faces)
    TrainFrame.show(paintOf(it.q.start), { alg: it.q.moves });
    for (let k = 0; k < n && mine === run; k++) {
      if (k === n - dark) { it.dark = true; TrainFrame.paint(); }
      if (k >= n - dark) await new Promise(r => setTimeout(r, ms)); else await TrainFrame.goTo(k + 1, ms);
    }
    it.dark = false;
    return mine === run;
  }
  async function tap() {
    const it = now;
    if (!it) { deal(); return; }
    if (it.phase === 'see') {
      it.phase = 'turn';
      TrainFrame.paint();
      if (!await turn(Math.min(level().dark, it.q.moves.split(' ').length))) return;
      it.four = Ahead.places(it.q.start, it.q.moves, it.q.pair);
      it.phase = 'pick';
      TrainFrame.paint();
    } else if (it.phase === 'done' && performance.now() - it.t > 150) { said = ''; deal(); }
  }
  function pick(n) {
    const it = now, c = it && it.phase === 'pick' && it.four[n];
    if (!c) return;
    const was = level().dark;
    log().add(HAND(), { t: Date.now(), ok: !!c.right, pair: paintOf(it.q.pair), ...(it.q.part ? { part: it.q.part } : {}) }, StepsDrill.log.trying('ahead'));
    const to = level().dark;
    said = [c.right ? caption('ahead.right') : '', to > was ? caption(it.cross ? 'ahead.cross.harder' : 'ahead.harder') : to < was ? caption(it.cross ? 'ahead.cross.easier' : 'ahead.easier') : ''].filter(Boolean).join(' ');
    TrainFrame.lists();
    if (c.right) { deal(); return; }
    it.pick = c;
    it.phase = 'done';
    it.t = performance.now();
    TrainFrame.paint();
  }
  async function again() {
    const it = now;
    it.phase = 'again';
    TrainFrame.paint();
    if (await turn(0)) { it.phase = 'done'; it.t = performance.now(); TrainFrame.paint(); }
  }

  const file = async (f) => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return r.json(); };
  async function get() { if (cross()) crosses = crosses || (await file('data/train/crosses.json?v=29970883')).crosses; else solves = solves || (await file('data/train/ahead.json?v=29970883')).solves; }

  const picture = face => TrainFrame.still(el('canvas'), paintOf(face), true);
  function paint() {
    const it = now;
    if (!it) return { phase: 'wait', cube: false, question: caption('drill.loading') };
    const pair = pairName(it.q.pair), part = it.q.part ? `.${it.q.part}` : '', hint = it.cross ? '' : level().dark ? caption(level().dark > 1 ? 'ahead.level' : 'ahead.level.one', { n: level().dark }) : '';
    if (it.phase === 'see') return { phase: 'see', question: caption('ahead.hint.see', pair), hint: said, answer: el('p', 'frame-moves', it.q.moves) };
    if (it.phase === 'turn' || it.phase === 'again') return { phase: it.phase, cube: !it.dark, question: caption(`ahead.hint.turn${part}`, pair), hint: it.phase === 'turn' ? hint : '', answer: '' };
    if (it.phase === 'pick') {
      const box = el('div', 'answers places');
      it.four.forEach((c, i) => {
        const b = box.appendChild(el('button', 'btn'));
        b.type = 'button';
        b.setAttribute('aria-label', caption('ahead.place', { n: i + 1 }));
        b.append(el('span', 'n', String(i + 1)), picture(c.face));
        b.addEventListener('click', () => pick(i));
      });
      // (the cross is not turned: the cube stands as it is, its turns beside it)
      if (it.cross) { const l = el('div', 'through'); l.append(el('p', 'frame-moves', it.q.moves), box); return { phase: 'pick', question: caption(`ahead.cross.ask${part}`, pair), hint: said, answer: l }; }
      return { phase: 'pick', cube: false, question: caption('ahead.hint.pick', pair), hint: '', answer: box };
    }
    const box = el('div', 'pair');
    for (const [face, t] of [[it.four.find(c => c.right).face, 'ahead.was'], [it.pick.face, 'drill.look.took']]) { const g = box.appendChild(el('figure')); g.append(picture(face), el('figcaption', '', caption(t))); }
    return { phase: 'done', cube: false, question: caption(`ahead.missed${part}`, pair), hint: said, answer: it.cross ? [el('p', 'frame-moves', it.q.moves), box] : box };
  }
  const foot = () => ({ go: !now ? '' : now.phase === 'see' ? caption('ahead.go') : now.phase === 'done' ? caption('train.next') : '', more: now && now.phase === 'done' ? [{ id: 'ahead-again', text: caption('ahead.again'), press: again }] : [] });

  const after = () => { if (TrainFrame.state === 'stopped') TrainFrame.paint(); else TrainFrame.lists(); };
  const session = {
    list: () => log().session(HAND()).map(a => ({ ...a, name: caption(a.part ? `ahead.${a.part}` : 'ahead.pair', wordsOf(a.pair)), t: 0, bad: !a.ok, text: caption(a.ok ? 'session.right' : 'session.missed') })),
    takeOut: (...ids) => { log().takeOut(HAND(), ...ids); after(); },
    bringBack: (id) => { log().bringBack(HAND(), id); after(); },
  };

  TrainFrame.add({
    id: 'ahead', session, paint, foot, tap,
    name: () => caption('ahead.title'),
    offered: () => StepsDrill.pairs(),
    of: () => { const n = level().dark; if (cross()) return caption(`ahead.cross.level.${Math.min(n, Ahead.TOP)}`).toLowerCase(); return caption(n ? n > 1 ? 'ahead.level' : 'ahead.level.one' : 'ahead.level.none', { n }).toLowerCase(); },
    intro: () => { if (cross()) return [caption('ahead.cross.intro'), ' ', caption('ahead.cross.how')]; const p = el('span'); p.append(...Pace.words('ahead.intro', {}, Hand.get())); return [p, ' ', caption('ahead.level.how')]; },
    settings: () => [{ id: 'through', name: caption('ahead.through'), options: ['', 'cross'].map(v => ({ v, text: caption(`ahead.through.${v || 'pair'}`), title: caption(`ahead.through.${v || 'pair'}.title`), on: cross() === (v === 'cross'), press: () => { StepsDrill.log.pref('through', v); TrainSession.open(session); get().then(TrainFrame.paint, () => null); } })) }],
    lists: () => {},
    cant: () => '',
    init: () => {},
    open: async () => {
      now = null;
      said = '';
      await get();
      return true;
    },
    start: () => { now = null; said = ''; deal(); },
    close: () => { run++; now = null; },
    refresh: () => {},
    key: (e) => { if (!/^[1-4]$/.test(e.key) || !now) return false; pick(e.key - 1); return true; },
    steps: true,
  });
  return { get state() { return { now, level: StepsDrill.log ? level() : null }; } };
})();
