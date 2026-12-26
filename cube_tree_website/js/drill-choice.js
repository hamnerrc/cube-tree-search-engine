/**
 * Pair choice, a drill of the Trainer: the cross is done, which pair first? The four are compared by all of F2L: the best solution of that pair and the best way on from
 * there, so a quick pair that leaves a bad last one shows. The cubes are ready-made (research/tools/pair-choice.js).
 */
'use strict';

const ChoiceDrill = (() => {
  const { el } = TrainFrame, log = () => StepsDrill.log, MOST = 200, SITTING = 60 * 60e3, SAME = 0.05;      // (SAME: seconds of the model that make no difference)
  let cubes = null, now = null, order = [], side = 0;      // now: { start, pairs: [{ pair, moves, s, rest: [[moves, s]], all, lost }], phase: 'pick' | 'done', took, t0, ms }
  const hand = () => Hand.get(), pace = () => Pace.factor(hand()), secs = s => `${(s * pace()).toFixed(2)} s`;
  const paintOf = f => [...CaseDiagram.toColours(f)].map(c => ('GOBR'.includes(c) ? 'GOBR'[('GOBR'.indexOf(c) + side) % 4] : c)).join('');
  const words = (p) => { const [a, b] = [...p].map(c => caption(`ahead.colour.${c}`)); return caption('ahead.pair', { a, b }); };
  /** a cube of the file as a question: what every pair costs with the three after it, and how much more than the best */
  function question([start, pairs]) {
    const l = pairs.map(([pair, moves, s, rest]) => ({ pair, moves, s, rest, all: s + rest.reduce((n, r) => n + r[1], 0) })), best = Math.min(...l.map(p => p.all));
    return { start, pairs: l.map(p => ({ ...p, lost: p.all - best })) };
  }
  function deal() {
    const l = cubes[hand()];
    if (!order.length) order = l.map((_, i) => i).sort(() => Math.random() - 0.5);
    side = Math.floor(Math.random() * 4);
    now = { ...question(l[order.pop()]), phase: 'pick', t0: 0 };
    now.pairs.sort(() => Math.random() - 0.5);
    TrainFrame.paint();
    TrainFrame.show(paintOf(now.start), { back: true });
    const mine = now;
    requestAnimationFrame(() => { mine.t0 = performance.now(); });
  }
  function pick(n) {
    const it = now, p = it && it.phase === 'pick' && it.pairs[n];
    if (!p) return;
    Object.assign(it, { phase: 'done', took: p, t: performance.now(), ms: Math.round(performance.now() - it.t0) });
    keep([...answers(), { t: Date.now(), hand: hand(), pair: paintOf(p.pair), ms: it.ms, lost: Math.round(1000 * p.lost) / 1000 }]);
    TrainFrame.lists();
    TrainFrame.paint();
  }
  const tap = () => { if (now && now.phase === 'done' && performance.now() - now.t > 150) deal(); };
  const play = p => TrainFrame.show(paintOf(now.start), { alg: [p.moves, ...p.rest.map(r => r[0])].join(' '), play: true, back: true, found: true });

  // ---- the answers: the newest last, kept beside the choices of the drills
  const answers = () => log().pref('choiceAnswers') || [], keep = (l) => { log().pref('choiceAnswers', l.slice(-MOST)); };
  const mark = (ids, out) => { keep(answers().map(a => (ids.includes(String(a.t)) ? { ...a, out: out ? 1 : undefined } : a))); if (TrainFrame.state === 'stopped') TrainFrame.paint(); else TrainFrame.lists(); };
  const mine = () => answers().filter(a => a.hand === hand());
  const recent = () => { const l = mine(); let k = l.length; while (k && (k === l.length ? Date.now() : l[k].t) - l[k - 1].t < SITTING) k--; return l.slice(k); };
  const session = {
    list: () => recent().map(a => ({ ...a, id: String(a.t), name: words(a.pair), t: 0, bad: a.lost > SAME, text: a.lost > SAME ? caption('session.lost', { t: (a.lost * pace()).toFixed(2) }) : caption('session.best') })).reverse(),
    takeOut: (...ids) => mark(ids, true),
    bringBack: id => mark([id], false),
  };

  function paint() {
    const it = now;
    if (!it) return { phase: 'wait', cube: false, question: caption('drill.loading') };
    if (it.phase === 'pick') {
      const wrap = el('div', 'through'), box = wrap.appendChild(el('div', 'answers places'));
      it.pairs.forEach((p, i) => {
        const b = box.appendChild(el('button', 'btn'));
        b.type = 'button';
        b.setAttribute('aria-label', words(paintOf(p.pair)));
        b.append(el('span', 'n', String(i + 1)), TrainFrame.still(el('canvas'), paintOf(Ahead.only(it.start, p.pair)), true));
        b.addEventListener('click', () => pick(i));
      });
      return { phase: 'pick', question: caption('choice.ask'), hint: '', answer: wrap };
    }
    const t = el('table', 'choice-list'), rows = t.appendChild(el('tbody')), head = rows.appendChild(el('tr'));
    for (const k of ['first', 'this', 'rest', 'last', 'all']) head.append(el('th', '', caption(`choice.${k}`)));
    for (const p of [...it.pairs].sort((a, b) => a.all - b.all)) {
      const tr = rows.appendChild(el('tr', p === it.took ? 'own' : '')), b = el('button', 'link-btn', words(paintOf(p.pair))), last = p.rest[p.rest.length - 1], name = el('td');
      b.type = 'button'; b.title = caption('train.play'); b.addEventListener('click', () => play(p)); name.append(b);
      tr.append(name, el('td', '', secs(p.s)), el('td', '', secs(p.all - p.s)), el('td', '', last ? secs(last[1]) : ''), el('td', 'n', p.lost ? `+${secs(p.lost)}` : secs(p.all)));
    }
    const [best] = [...it.pairs].sort((a, b) => a.all - b.all), quick = it.pairs.reduce((a, b) => (b.s < a.s ? b : a));
    return { phase: 'done', question: it.took.lost > SAME ? caption('choice.lost', { t: secs(it.took.lost) }) : caption(it.took === best ? 'choice.right' : 'choice.asGood'), hint: quick !== best && quick.lost > SAME ? caption('choice.quick', { pair: words(paintOf(quick.pair)) }) : '', answer: t };
  }

  TrainFrame.add({
    id: 'choice', session, paint, tap,
    name: () => caption('choice.title'),
    offered: () => !!StepsDrill.log && StepsDrill.pairs(),
    of: () => '',
    intro: () => caption('choice.intro'),
    settings: () => [],
    lists(box) {
      const l = mine().filter(a => !a.out).slice(-50);
      if (l.length < 5) return;
      const s = box.appendChild(el('section', 'frame-list'));
      s.append(el('h3', '', caption('choice.lately', { n: l.length })), el('p', 'drill-count', caption('choice.lately.is', { t: secs(l.reduce((n, a) => n + a.lost, 0) / l.length), k: l.filter(a => a.lost <= SAME).length })));
    },
    foot: () => ({ go: now && now.phase === 'done' ? caption('train.next') : '' }),
    cant: () => (cubes && !(cubes[hand()] || []).length ? caption('choice.none') : ''),
    init: () => {},
    open: async () => { now = null; if (!cubes) { const r = await fetch('data/train/choice.json?v=29971151', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); cubes = await r.json(); } return true; },
    start: () => { order = []; deal(); },
    close: () => { now = null; },
    refresh: () => { order = []; if (TrainFrame.state === 'running') { if ((cubes[hand()] || []).length) deal(); else TrainFrame.stop(caption('choice.none')); } },
    key: (e) => { if (!/^[1-4]$/.test(e.key) || !now) return false; pick(e.key - 1); return true; },
    steps: true,
  });
  return { question, get state() { return { now, answers: answers() }; } };
})();
