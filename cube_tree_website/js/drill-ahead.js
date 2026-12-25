/**
 * Look-ahead, a drill of the Trainer: a pair of a real solve is turned at the solver's speed, dark for its last turns; then: where is the next pair?
 * The solve goes on from there. The rules are in ahead.js.
 */
'use strict';

const AheadDrill = (() => {
  const { el } = TrainFrame, log = () => StepsDrill.log.ahead;
  let solves = null, now = null, order = [], run = 0, side = 0, said = '';     // now: { of, i, q, phase: 'see' | 'turn' | 'pick' | 'done' | 'again', four, pick }
  const level = () => log().level(Hand.get());
  // any side in front
  const paintOf = f => [...CaseDiagram.toColours(f)].map(c => ('GOBR'.includes(c) ? 'GOBR'[('GOBR'.indexOf(c) + side) % 4] : c)).join('');
  const wordsOf = (l) => { const [a, b] = [...l].map(c => caption(`ahead.colour.${c}`)); return { a, b }; }, pairName = p => wordsOf(paintOf(p));

  function deal() {
    run++;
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
    log().add(Hand.get(), { t: Date.now(), ok: !!c.right, pair: paintOf(it.q.pair) }, StepsDrill.log.trying('ahead'));
    const to = level().dark;
    said = [c.right ? caption('ahead.right') : '', to > was ? caption('ahead.harder') : to < was ? caption('ahead.easier') : ''].filter(Boolean).join(' ');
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

  const picture = face => TrainFrame.still(el('canvas'), paintOf(face), true);
  function paint() {
    const it = now;
    if (!it) return { phase: 'wait', cube: false, question: caption('drill.loading') };
    const pair = pairName(it.q.pair), hint = level().dark ? caption(level().dark > 1 ? 'ahead.level' : 'ahead.level.one', { n: level().dark }) : '';
    if (it.phase === 'see') return { phase: 'see', question: caption('ahead.hint.see', pair), hint: said, answer: el('p', 'frame-moves', it.q.moves) };
    if (it.phase === 'turn' || it.phase === 'again') return { phase: it.phase, cube: !it.dark, question: caption('ahead.hint.turn', pair), hint: it.phase === 'turn' ? hint : '', answer: '' };
    if (it.phase === 'pick') {
      const box = el('div', 'answers places');
      it.four.forEach((c, i) => {
        const b = box.appendChild(el('button', 'btn'));
        b.type = 'button';
        b.setAttribute('aria-label', caption('ahead.place', { n: i + 1 }));
        b.append(el('span', 'n', String(i + 1)), picture(c.face));
        b.addEventListener('click', () => pick(i));
      });
      return { phase: 'pick', cube: false, question: caption('ahead.hint.pick', pair), hint: '', answer: box };
    }
    const box = el('div', 'pair');
    for (const [face, t] of [[it.four.find(c => c.right).face, 'ahead.was'], [it.pick.face, 'drill.look.took']]) { const g = box.appendChild(el('figure')); g.append(picture(face), el('figcaption', '', caption(t))); }
    return { phase: 'done', cube: false, question: caption('ahead.missed', pair), hint: said, answer: box };
  }
  const foot = () => ({ go: !now ? '' : now.phase === 'see' ? caption('ahead.go') : now.phase === 'done' ? caption('train.next') : '', more: now && now.phase === 'done' ? [{ id: 'ahead-again', text: caption('ahead.again'), press: again }] : [] });

  const after = () => { if (TrainFrame.state === 'stopped') TrainFrame.paint(); else TrainFrame.lists(); };
  const session = {
    list: () => log().session(Hand.get()).map(a => ({ ...a, name: caption('ahead.pair', wordsOf(a.pair)), t: 0, bad: !a.ok, text: caption(a.ok ? 'session.right' : 'session.missed') })),
    takeOut: (...ids) => { log().takeOut(Hand.get(), ...ids); after(); },
    bringBack: (id) => { log().bringBack(Hand.get(), id); after(); },
  };

  TrainFrame.add({
    id: 'ahead', session, paint, foot, tap,
    name: () => caption('ahead.title'),
    offered: () => StepsDrill.pairs(),
    of: () => { const n = level().dark; return caption(n ? n > 1 ? 'ahead.level' : 'ahead.level.one' : 'ahead.level.none', { n }).toLowerCase(); },
    intro: () => { const p = el('span'); p.append(...Pace.words('ahead.intro', {}, Hand.get())); return [p, ' ', caption('ahead.level.how')]; },
    settings: () => [],
    lists: () => {},
    cant: () => '',
    init: () => {},
    open: async () => {
      now = null;
      said = '';
      if (!solves) { const r = await fetch('data/train/ahead.json?v=29969846', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); solves = (await r.json()).solves; }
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
