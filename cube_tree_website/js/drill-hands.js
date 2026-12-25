/**
 * Moves against the clock, two drills of the Trainer that belong to other pages: the solver's hands measured with short triggers (from Options; the rules
 * are in hands.js), and two algs turned by turns (from Compare on Algs).
 */
'use strict';

const HandsDrill = (() => {
  const { el } = TrainFrame, MOVES = /^([URFDLBMESurfdlbxyz](2'?|'|3'?)?)( [URFDLBMESurfdlbxyz](2'?|'|3'?)?)*$/;
  // what is timed: { rows: the goes [{ t, x, s, out }], next(): { x, moves, times } or null when it is enough, name(row), done(): keeps the outcome }
  let task = null, now = null, said = '';

  function deal() {
    const x = task.next();
    if (!x) { task.done(); now = null; TrainFrame.stop(task.end()); return; }
    now = { ...x, phase: 'see', t0: 0 };
    TrainFrame.time();
    TrainFrame.paint();
    TrainFrame.show(SOLVED_FACELETS, { alg: x.moves });
  }
  function tap() {
    const it = now;
    if (!it) return;
    if (it.phase === 'see') { it.phase = 'turn'; it.t0 = performance.now(); TrainFrame.time(() => ((performance.now() - it.t0) / 1000).toFixed(1)); TrainFrame.paint(); return; }
    const s = (performance.now() - it.t0) / 1000;
    if (s < 0.2) return;      // (the key pressed twice)
    task.rows.push({ t: Date.now(), x: it.x, s: Math.round(1000 * s) / 1000 });
    said = `${s.toFixed(2)} s`;
    TrainFrame.lists();
    TrainSession.refresh();
    deal();
  }
  // the last one went wrong: out, and the same once more
  function repeat() { const l = task.rows.filter(r => !r.out); if (l.length) l[l.length - 1].out = 1; said = ''; TrainSession.refresh(); deal(); }
  const mark = (ids, out) => { for (const r of task.rows) if (ids.includes(String(r.t))) r.out = out ? 1 : undefined; if (TrainFrame.state === 'stopped') { if (!task.next()) task.done(); TrainFrame.paint(); } };
  const session = {
    list: () => (task ? task.rows : []).map(r => ({ id: String(r.t), name: task.name(r), text: `${r.s.toFixed(2)} s`, t: 0, bad: false, out: r.out })).reverse(),
    takeOut: (...ids) => mark(ids, true),
    bringBack: id => mark([id], false),
  };
  const paint = () => (!now ? { phase: 'wait', cube: false, question: '' } : { phase: now.phase, long: true, question: el('span', 'frame-moves', now.moves), hint: [caption(now.times > 1 ? 'clock.times' : 'clock.once', { n: now.times }), now.of, now.phase === 'see' ? said : ''].filter(Boolean).join('\u2002·\u2002'), answer: '' });
  const foot = () => (!now ? { go: '' } : now.phase === 'see' ? { go: caption('train.start'), more: said ? [{ id: 'clock-repeat', text: caption('clock.repeat'), press: repeat }] : [] } : { go: caption('train.done') });
  const shared = { session, paint, foot, tap, offered: () => false, cant: () => '', init: () => {}, refresh: () => {}, key: () => false, start: () => { said = ''; if (!task.next()) task.again(); deal(); }, close: () => { now = null; } };

  // ---- these hands
  const h = () => Hand.key().slice(0, 2), mirrored = m => (Hand.key()[2] === 'm' ? AlgTools.mirrorAlg(m) : m);
  let hand = '';
  function measure() {
    hand = h();
    task = {
      rows: [],
      next() { const x = Hands.next(task.rows, hand), l = Hands.TRIGGERS[hand], n = task.rows.filter(r => !r.out).length; return x && { x: x[0], moves: mirrored(x[1]), times: x[2], of: caption('clock.of', { n: n + 1, m: l.length * Hands.GOES }) }; },
      name: (r) => { const t = Hands.TRIGGERS[hand].find(y => y[0] === r.x); return `${mirrored(t[1])} × ${t[2]}`; },
      done() { const f = Hands.fit(task.rows, hand); if (f) Hands.set(hand, { at: Date.now(), k: Object.fromEntries(Object.entries(f.k).map(([k, v]) => [k, Math.round(100 * v) / 100])), seen: Object.fromEntries(Object.entries(f.seen).map(([k, v]) => [k, v.map(z => Math.round(100 * z) / 100)])) }); },
      end: () => caption('hands.end'),
      again() { task.rows = []; },
    };
  }
  const kindName = x => caption(`hands.kind.${Hand.key()[2] === 'm' && x === 'L' ? 'R' : x}`);
  TrainFrame.add({
    ...shared, id: 'hands',
    name: () => caption('hands.title'),
    of: () => caption(h() === 'oh' ? 'hands.oh' : 'hands.2h'),
    intro: () => [el('p', '', caption('hands.intro', { n: Hands.TRIGGERS[h()].length, m: Hands.GOES })), el('p', '', caption('hands.how'))],
    open: () => { measure(); return true; },
    refresh: () => { if (h() !== hand) { if (TrainFrame.state !== 'stopped') TrainFrame.stop(); measure(); TrainSession.refresh(); } },
    settings: () => { const x = Hands.of(h()); return x ? [{ id: 'measured', name: caption('hands.use'), options: [true, false].map(v => ({ v: v ? 'on' : 'off', text: caption(v ? 'hands.on' : 'hands.off'), on: !x.off === v, press: () => { Hands.set(h(), { ...x, off: v ? undefined : 1 }); TrainFrame.paint(); } })) }] : []; },
    lists(box) {
      const x = Hands.of(h());
      if (!x) return;
      const s = box.appendChild(el('section', 'frame-list')), ul = el('ul', 'hands-list');
      s.append(el('h3', '', caption('hands.found', { day: Train.dayOf(new Date(x.at)) })), ul);
      for (const k of Hands.KINDS.filter(y => x.seen && x.seen[y])) { const v = x.k[k], li = ul.appendChild(el('li')); li.append(el('span', '', kindName(k)), el('span', v ? 'n' : 'dim', v ? caption(v > 1 ? 'hands.longer' : 'hands.shorter', { p: Math.round(100 * Math.abs(v - 1)) }) : caption('hands.same'))); }
      s.append(el('p', 'drill-count', caption('hands.note')));
    },
  });

  // ---- two algs by turns
  const EACH = 5;
  let two = null;
  /** the times of two algs: { m: the middle of each, d: how much the first is quicker, sure: more than the times vary } */
  function outcome(a, b) {
    const m = [a, b].map(Hands.middle), v = l => { const x = l.reduce((p, q) => p + q, 0) / l.length; return l.reduce((p, q) => p + (q - x) ** 2, 0) / (l.length - 1) / l.length; }, d = m[1] - m[0];
    return { m, d, sure: Math.abs(d) > 2.3 * Math.sqrt(v(a) + v(b)) };
  }
  const goes = k => task.rows.filter(r => !r.out && r.x === k).map(r => r.s), enough = () => goes(0).length >= EACH && goes(1).length >= EACH;
  function race() {
    let most = EACH;
    task = {
      rows: [],
      // (by turns, the other one first every second time)
      next() { const n = [goes(0).length, goes(1).length]; if (Math.min(...n) >= most) return null; const k = n[0] === n[1] ? n[0] % 2 : n[0] < n[1] ? 0 : 1; return { x: k, moves: two.algs[k], times: 1, of: caption('clock.of', { n: n[0] + n[1] + 1, m: 2 * most }) }; },
      name: r => caption('race.alg', { n: r.x + 1 }),
      done() {},
      end: () => '',
      again() { most += EACH; },
    };
  }
  TrainFrame.add({
    ...shared, id: 'race',
    name: () => caption('race.title'),
    of: () => (two ? two.name : ''),
    intro: () => (two ? caption('race.intro', { n: EACH }) : caption('race.broken')),
    cant: () => (two ? '' : caption('race.broken')),
    open: (kind, id) => {
      two = null;
      try { const x = JSON.parse(decodeURIComponent(id)); if (Array.isArray(x.algs) && x.algs.length === 2 && x.algs.every(a => typeof a === 'string' && a.length < 200 && MOVES.test(a))) two = { algs: x.algs, name: String(x.name || '').slice(0, 40), back: /^[a-z0-9-]+(\/[^#]*)?$/.test(x.back || '') ? `algs.html#${x.back}` : 'algs.html' }; } catch (e) { /* said below */ }
      race();
      return true;
    },
    settings: () => [],
    lists(box) {
      if (!two) return;
      const s = box.appendChild(el('section', 'frame-list wide')), ol = el('ol', 'race-list'), full = enough(), r = full && outcome(goes(0), goes(1));
      s.append(ol);
      two.algs.forEach((a, k) => { const li = ol.appendChild(el('li')); li.append(el('span', 'alg', a), el('span', 'time', full ? `${r.m[k].toFixed(2)} s` : '')); });
      if (full) s.append(el('p', 'race-says', caption(r.sure ? 'race.faster' : 'race.close', { n: r.d > 0 ? 1 : 2, d: Math.abs(r.d).toFixed(2) })), el('p', 'drill-count', caption('race.more', { n: EACH })));
      const back = el('a', 'link-btn', caption('race.back')); back.href = two.back; s.append(back);
    },
  });
  return { outcome, get state() { return { now, rows: task ? task.rows : [], two }; } };
})();
