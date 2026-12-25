/**
 * Bad edges, a drill of the Trainer: every edge that is turned the wrong way is tapped, against the clock. What was missed is ringed, with the reason.
 * The rule is in bad-edges.js.
 */
'use strict';

const EdgesDrill = (() => {
  const { el } = TrainFrame, T = TrainCases, B = BadEdges, log = () => StepsDrill.log, MOST = 200, SITTING = 60 * 60e3, FACES = ['top', 'right', 'front', 'bottom', 'left', 'back'], KINDS = ['all', 'blocks', 'pair'];
  let now = null, last = '', said = '';     // now: { face, kind, paint: the solver's colors, picked: places, phase: 'see' | 'done', t0, ms, wrong, missed }
  const method = () => { const p = T.profile(); return ((p && p.answers && p.answers.method) || {})[Hand.get()] || 'CFOP'; };
  const steps = () => StepsDrill.stepsOf(), zbls = () => { const p = T.profile(); return !!p && ((p.answers || {}).knownSets || []).includes('zbls'); };
  // which edges: those of the method, until another choice
  const usual = () => (/^(Roux|ZBRoux|Nautilus-L5E)/.test(method()) ? 'blocks' : steps().some(s => /eo/.test(s)) ? 'all' : 'pair');
  const kind = () => (KINDS.includes(log().pref('edges')) ? log().pref('edges') : usual());

  function deal() {
    const holds = Train.holdsFor(['', 'x', 'x2', "x'", 'z', "z'"], SiteOptions.criteria().colors), hold = holds[Math.floor(Math.random() * holds.length)], shown = applyAlgorithm(SOLVED_FACELETS, `${hold} ${['', 'y', 'y2', "y'"][Math.floor(Math.random() * 4)]}`.trim());
    const paint = Object.fromEntries([0, 1, 2, 3, 4, 5].map(k => [SOLVED_FACELETS[9 * k + 4], shown[9 * k + 4]]));
    let face; do face = B.deal(kind()); while (face === last);
    last = face;
    now = { face, kind: kind(), paint, picked: [], phase: 'see', t0: 0 };
    TrainFrame.paint();
    TrainFrame.show([...face].map(c => paint[c]).join(''), { back: true });
    const mine = now;
    requestAnimationFrame(() => { mine.t0 = performance.now(); });
  }
  const rings = l => l.flatMap(p => B.EDGES[p]);
  function touch(i) {
    const it = now, p = it && it.phase === 'see' && i >= 0 ? B.placeOf(i) : -1;
    if (p < 0 || !B.KINDS[it.kind].edges.includes(p)) return;
    it.picked = it.picked.includes(p) ? it.picked.filter(x => x !== p) : [...it.picked, p];
    TrainFrame.ring(rings(it.picked));
    TrainFrame.paint();
  }
  function tap() {
    const it = now;
    if (!it) return;
    if (it.phase === 'done') { if (performance.now() - it.t > 150) deal(); return; }
    // (nothing tapped yet: there is always one)
    if (!it.picked.length) return;
    it.ms = Math.round(performance.now() - it.t0);
    Object.assign(it, B.check(it.face, it.kind, it.picked), { phase: 'done', t: performance.now() });
    it.ok = !it.missed.length && !it.wrong.length;
    add({ t: Date.now(), hand: Hand.get(), kind: it.kind, ms: it.ms, n: it.picked.length, off: it.missed.length + it.wrong.length });
    TrainFrame.lists();
    if (it.ok) { said = caption('edges.right', { t: (it.ms / 1000).toFixed(2) }); deal(); return; }
    said = '';
    TrainFrame.ring(rings([...it.missed, ...it.wrong]));
    TrainFrame.paint();
  }

  // ---- the answers: the newest last, kept beside the choices of the drills
  const answers = () => log().pref('edgeAnswers') || [], keep = (l) => { log().pref('edgeAnswers', l.slice(-MOST)); };
  const add = a => keep([...answers(), a]), mark = (ids, out) => { keep(answers().map(a => (ids.includes(String(a.t)) ? { ...a, out: out ? 1 : undefined } : a))); if (TrainFrame.state === 'stopped') TrainFrame.paint(); else TrainFrame.lists(); };
  const recent = () => { const l = answers().filter(a => a.hand === Hand.get()); let k = l.length; while (k && (k === l.length ? Date.now() : l[k].t) - l[k - 1].t < SITTING) k--; return l.slice(k); };
  const session = {
    list: () => recent().map(a => ({ ...a, id: String(a.t), name: caption('edges.of', { n: B.KINDS[a.kind].edges.length }), t: a.ms / 1000, bad: a.off > 0, text: a.off ? caption('edges.off', { n: a.off }) : `${(a.ms / 1000).toFixed(2)} s` })).reverse(),
    takeOut: (...ids) => mark(ids, true),
    bringBack: id => mark([id], false),
  };

  // ---- the words
  const color = (it, i) => caption(`paint.color.${it.paint[it.face[i]]}`);
  function reason(it, p) {
    const { bad, why, sticker } = B.look(it.face, p), [a, b] = B.EDGES[p], piece = { a: color(it, a), b: color(it, b) };
    return bad ? caption(`edges.why.${why}`, { ...piece, color: color(it, sticker), face: caption(`edges.face.${FACES[Math.floor(sticker / 9)]}`) }) : caption('edges.why.fine', piece);
  }
  function paint() {
    const it = now;
    if (!it) return { phase: 'wait', cube: false, question: caption('drill.loading') };
    if (it.phase === 'see') return { phase: 'see', question: caption('edges.hint'), hint: it.picked.length || !said ? caption(it.picked.length === 1 ? 'edges.picked.one' : 'edges.picked', { n: it.picked.length }) : said, answer: '' };
    const box = el('ul', 'edges-why');
    for (const p of [...it.missed, ...it.wrong]) box.append(el('li', '', reason(it, p)));
    return { phase: 'done', question: caption(it.missed.length && it.wrong.length ? 'edges.both' : it.missed.length ? 'edges.missed' : 'edges.wrong', { n: it.missed.length, m: it.wrong.length }), hint: '', answer: box };
  }

  TrainFrame.add({
    id: 'edges', session, paint, tap, touch,
    name: () => caption('edges.title'),
    offered: () => !!StepsDrill.log && (steps().some(s => /eo/.test(s)) || zbls() || (methodById(method()) || { sets: [] }).sets.includes('zbls') || answers().length > 0),
    of: () => caption(`edges.kind.${kind()}`),
    intro: () => { const l = el('ul', 'edges-rule'); for (const k of ['edges.rule.where', 'edges.rule.side', 'edges.rule.top']) l.append(el('li', '', caption(k))); return [el('p', '', caption('edges.intro')), l]; },
    settings: () => [{ id: 'edges', name: caption('edges.which'), options: KINDS.map(k => ({ v: k, text: caption(`edges.kind.${k}`), on: k === kind(), press: () => { log().pref('edges', k); TrainFrame.paint(); } })) }],
    lists: () => {},
    foot: () => ({ go: !now ? '' : now.phase === 'see' ? caption('edges.done') : caption('train.next') }),
    cant: () => '',
    init: () => {},
    open: () => { now = null; return true; },
    start: () => { said = ''; deal(); },
    close: () => { now = null; },
    refresh: () => {},
    key: () => false,
  });
  return { get state() { return { now, kind: kind(), answers: answers() }; } };
})();
