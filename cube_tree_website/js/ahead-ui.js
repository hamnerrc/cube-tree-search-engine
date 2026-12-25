/**
 * Look-ahead practice on the Train page: a pair of a real solve is turned at the solver's speed, dark for its last turns; then: where is the next
 * pair? The solve goes on from there. The rules are in ahead.js.
 */
'use strict';

const AheadPage = (() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let solves = null, log = null, on = false, cube = null, player = null, stills = null, now = null, order = [], run = 0, side = 0, done = 0, missed = 0, said = '';

  const state = () => (log.pref('ahead') || {})[Hand.get()] || { dark: 0, last: [] };
  const keep = (s) => { log.pref('ahead', { ...log.pref('ahead'), [Hand.get()]: s }); };
  // any side in front
  const paintOf = f => [...CaseDiagram.toColours(f)].map(c => ('GOBR'.includes(c) ? 'GOBR'[('GOBR'.indexOf(c) + side) % 4] : c)).join('');
  const pairName = p => { const [a, b] = [...paintOf(p)].map(c => caption(`ahead.colour.${c}`)); return { a, b }; };
  function dress(c, back) {
    c.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: false, shadow: cssVar('--shadow') || undefined });
    c.setBackFaces(back);
    return c;
  }
  function theCube() {
    if (!cube) { cube = dress(new PixelCube($('ahead-cube'), { resolution: 'smooth' }), true); player = new CubePlayer(cube, () => {}); }
    cube.resize();
    return cube;
  }

  function deal() {
    Awake.on();
    const mine = ++run;
    if (!now || now.i + 1 >= now.of.length) {
      if (!order.length) order = solves.map((_, i) => i).sort(() => Math.random() - 0.5);
      side = Math.floor(Math.random() * 4);
      now = { of: Ahead.questions(solves[order.pop()]), i: -1 };
    }
    now = { of: now.of, i: now.i + 1, phase: 'see' };
    now.q = now.of[now.i];
    paint();
    theCube();
    player.pause();
    player.setSequence(now.q.moves.split(' '), [], 0, paintOf(now.q.start), { instant: true });
    return mine;
  }
  // at the solver's speed; dark: the number of last turns not shown
  async function turn(dark) {
    const mine = ++run, it = now, n = it.q.moves.split(' ').length, ms = Math.max(60, 1000 * it.q.seconds * Pace.factor(Hand.get()) / n);
    player.pause();
    player.setSequence(it.q.moves.split(' '), [], 0, paintOf(it.q.start), { instant: true });
    cube.setBackFaces(false);    // (what the solver sees of their own)
    for (let k = 0; k < n && mine === run; k++) {
      $('ahead-field').dataset.dark = k >= n - dark ? '1' : '';
      if (k >= n - dark) await new Promise(r => setTimeout(r, ms)); else await player.goTo(k + 1, { ms: ms * player.speed });
    }
    $('ahead-field').dataset.dark = '';
    cube.setBackFaces(true);
    return mine === run;
  }
  async function tap() {
    if (!on || !solves) return;
    if (!now) { deal(); return; }
    const it = now;
    if (it.phase === 'see') {
      it.phase = 'turn';
      paint();
      if (!await turn(Math.min(state().dark, it.q.moves.split(' ').length))) return;
      it.four = Ahead.places(it.q.start, it.q.moves, it.q.pair);
      it.phase = 'pick';
      it.t = performance.now();
      paint();
    } else if (it.phase === 'done' && performance.now() - it.t > 150) { said = ''; deal(); }
  }
  function pick(n) {
    const it = now, c = on && it && it.phase === 'pick' && it.four[n];
    if (!c) return;
    const s = state(), to = Ahead.next(s, c.right);
    keep(to);
    done++;
    if (!c.right) missed++;
    said = [c.right ? caption('ahead.right') : '', to.dark > s.dark ? caption('ahead.harder') : to.dark < s.dark ? caption('ahead.easier') : ''].filter(Boolean).join(' ');
    lists();
    if (c.right) { deal(); return; }
    it.pick = c;
    it.phase = 'done';
    it.t = performance.now();
    paint();
  }
  async function again() {
    const it = now;
    it.phase = 'again';
    paint();
    if (await turn(0)) { it.phase = 'done'; it.t = performance.now(); paint(); }
  }

  function still(i, face) {
    stills = stills || [];
    if (!stills[i]) { const k = el('canvas'); k.setAttribute('aria-hidden', 'true'); stills[i] = { k, c: null }; }
    const s = stills[i];
    requestAnimationFrame(() => { if (!s.k.isConnected) return; s.c = s.c || dress(new PixelCube(s.k, { resolution: 'smooth' }), true); s.c.resize(); s.c.setFacelets(paintOf(face)); });
    return s.k;
  }
  function paint() {
    const f = $('ahead-field'), it = now, phase = it ? it.phase : 'start', r = $('ahead-result');
    f.dataset.phase = phase;
    f.dataset.look = '1';
    $('ahead-moves').textContent = phase === 'see' ? it.q.moves : '';
    const text = caption(`ahead.hint.${phase === 'again' ? 'turn' : phase}`, it ? pairName(it.q.pair) : {});
    if (phase === 'start') $('ahead-hint').replaceChildren(...Pace.words('ahead.hint.start', {}, Hand.get()));
    else $('ahead-hint').textContent = phase === 'see' && said ? `${said} ${text}` : text;
    r.hidden = phase !== 'pick' && phase !== 'done';
    r.replaceChildren();
    if (phase === 'pick') {
      const box = r.appendChild(el('div', 'ahead-four'));
      it.four.forEach((c, i) => {
        const b = box.appendChild(el('button', 'btn'));
        b.type = 'button';
        b.setAttribute('aria-label', caption('ahead.place', { n: i + 1 }));
        b.append(el('span', 'n', String(i + 1)), still(i, c.face));
        b.addEventListener('click', () => pick(i));
      });
    } else if (phase === 'done') {
      const box = r.appendChild(el('div', 'drill-pair'));
      for (const [i, face, t] of [[0, it.four.find(c => c.right).face, 'ahead.was'], [1, it.pick.face, 'drill.look.took']]) { const g = box.appendChild(el('figure')); g.append(still(i, face), el('figcaption', '', caption(t))); }
      const b = r.appendChild(el('button', 'btn', caption('ahead.again')));
      b.type = 'button';
      b.id = 'ahead-again';
      b.addEventListener('click', again);
    }
  }
  function lists() {
    const box = $('ahead-lists'), s = state();
    box.replaceChildren();
    if (done) box.append(el('p', 'drill-count', caption(missed ? 'drill.count.missed' : 'drill.count', { n: done, missed })));
    box.append(el('h3', '', caption(s.dark ? s.dark > 1 ? 'ahead.level' : 'ahead.level.one' : 'ahead.level.none', { n: s.dark })), el('p', 'drill-count', caption('ahead.level.how')));
  }

  async function start(store) {
    const mine = ++run;
    if (!log) init();
    log = store;
    on = true;
    now = null;
    said = '';
    $('ahead-field').dataset.phase = 'start';
    $('ahead-result').hidden = true;
    $('ahead-hint').textContent = caption('drill.loading');
    try { solves = solves || (await fetch('data/train/ahead.json?v=29969769', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })).solves; } catch (e) { if (mine === run) $('ahead-hint').textContent = caption('train.loadFailed'); return; }
    if (mine !== run) return;
    paint();
    lists();
  }
  function stop() { Awake.off(); on = false; run++; now = null; if (player) player.pause(); }
  function init() {
    log = true;
    $('ahead-field').addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('a, button')) return; e.preventDefault(); tap(); });
    document.addEventListener('keydown', (e) => {
      if (!on || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); tap(); } else if (/^[1-4]$/.test(e.key)) pick(e.key - 1);
    });
    document.addEventListener('keyup', (e) => { if (on && e.key === ' ' && e.target.tagName === 'BUTTON') e.preventDefault(); });
    addEventListener('resize', () => { if (on && cube) cube.resize(); });
    addEventListener('themechange', () => { cube = null; stills = null; if (on) { now = null; paint(); } });
  }
  return { start, stop, get state() { return { now, done, missed, level: log && log.pref ? state() : null }; } };
})();
