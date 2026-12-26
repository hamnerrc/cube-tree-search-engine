/**
 * The Trainer (train.html): one frame for every drill. Stopped: its settings, and where the time goes. Running: the question on top, the cube in the
 * middle, the answers below; one button at the foot, the space bar does the same. A drill adds itself and says only what is its own:
 *   TrainFrame.add({ id, name(), offered(), open(address, id): what to load before the settings, of(): the grey line, settings(): rows, lists(box),
 *     cant(): why it cannot start, start(), tap(), key(e), foot(): { go, more }, paint(): { question, hint, answer, cube }, close(), session, refresh() })
 */
'use strict';

const TrainFrame = (() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const drills = [];
  let drill = null, state = 'stopped' /* 'running' | 'again': one of the session once more */, picking = false, said = '', turn = 0, ready = false;

  // ---- the cube, one for all drills -----------------------------------------------------------------------------------------------------
  let cube = null, player = null, shown = null, clock = 0;
  function dress(c, back = false) {
    c.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: false, shadow: cssVar('--shadow') || undefined });
    c.setBackFaces(back);
    c.zoom = back ? 1.1 : 1.35;
    return c;
  }
  function theCube() {
    if (cube) return cube;
    cube = new PixelCube($('frame-cube'), { resolution: 'smooth' });
    player = new CubePlayer(cube, () => {});
    player.rhythm = () => Rhythm.turns([{ moves: player.tokens.join(' '), found: !!(shown && shown[1].found) }], Hand.key(), Pace.factor(Hand.get()));
    player.real = true;
    Rhythm.model().catch(() => {});
    const speed = Number((((cubeProfiles && cubeProfiles.active()) || {}).prefs || {}).animSpeed);
    player.speed = speed || 1;
    player.animated = speed !== 0;
    return cube;
  }
  /** of: { alg, play, marks: stickers with a ring, back: with the hidden faces } */
  function show(facelets, of = {}) {
    shown = [facelets, of];
    dress(theCube(), !!of.back);
    cube.resize();
    cube.setMarks(of.marks || []);
    player.pause();
    player.setSequence((of.alg || '').split(' ').filter(Boolean), [], 0, facelets, { instant: true });
    if (of.play) player.play();
  }
  // a picture that stands still, on a canvas of its own
  function still(canvas, facelets, back = false) { requestAnimationFrame(() => { if (!canvas.isConnected) return; const c = canvas.cube || (canvas.cube = dress(new PixelCube(canvas, { resolution: 'smooth' }), back)); c.resize(); c.setFacelets(facelets); }); return canvas; }

  /** other rings on the cube that is shown */
  const ring = (marks) => { shown[1].marks = marks; cube.setMarks(marks); };
  /** the clock: tick() gives its text, or [text, class]; without tick: gone. ms 0: it stands */
  function time(tick = null, ms = 100) {
    clearInterval(clock);
    const c = $('frame-clock'), draw = () => { const t = [tick()].flat(); c.textContent = t[0]; c.className = `frame-clock ${t[1] || ''}`; };
    c.hidden = !tick;
    if (!tick) return;
    draw();
    if (ms) clock = setInterval(draw, ms);
  }

  // ---- one frame ------------------------------------------------------------------------------------------------------------------------
  const nodes = x => [x].flat().filter(y => y !== undefined && y !== null && y !== '');
  function chip(o) {
    const b = el('button', 'chip', o.text);
    b.type = 'button';
    b.dataset.v = o.v;
    if (o.on !== undefined) b.setAttribute('aria-pressed', String(!!o.on));
    if (o.title) b.title = o.title;
    if (o.count !== undefined) b.append(el('span', 'chip-count', String(o.count)));
    if (o.key) b.append(' ', el('kbd', '', o.key));
    b.addEventListener('click', () => o.press());
    return b;
  }
  function paintSettings() {
    const box = $('frame-settings'), was = document.activeElement, held = box.contains(was) && was.dataset.v !== undefined ? [was.closest('.setting').dataset.setting, was.dataset.v] : null;
    box.replaceChildren();
    for (const r of drill.settings()) {
      const row = box.appendChild(el('div', 'setting')), seg = el('div', 'seg');
      row.dataset.setting = r.id;
      if (r.extra) row.dataset.extra = '1';
      const l = el('div', 'setting-choices');
      l.append(seg);
      row.append(el('span', 'setting-name', r.name), l);
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', r.name);
      seg.append(...r.options.map(chip));
      if (r.note) l.append(el('span', 'setting-note', r.note));
    }
    const b = held && box.querySelector(`[data-setting="${held[0]}"] [data-v="${CSS.escape(held[1])}"]`);
    if (b) b.focus({ preventScroll: true });
  }
  /** what is beside the cube when it stands still: the lists of the drill and this session */
  function lists() {
    if (!drill || !ready) return;
    TrainSession.refresh();
    if (state !== 'stopped') return;
    const box = $('frame-lists');
    box.replaceChildren();
    drill.lists(box);
  }
  function paint() {
    if (!drill) return;
    const f = $('frame'), running = state !== 'stopped';
    f.dataset.state = state;
    f.dataset.drill = drill.id;
    f.dataset.picking = picking ? '1' : '';
    $('train-title').textContent = drill.name();
    $('frame-of').textContent = ready ? drill.of() : '';
    $('frame-stop').hidden = !running;
    $('frame-setup').hidden = running;
    $('case-picker').hidden = !picking;
    $('frame-field').hidden = !running;
    const go = $('frame-go'), more = $('frame-more'), cant = ready ? drill.cant() : caption('drill.loading');
    if (!running) {
      go.firstChild.textContent = caption(picking ? 'cases.done' : 'frame.start');
      go.disabled = !!cant && !picking;
      go.style.visibility = '';
      more.replaceChildren(...(cant ? [el('span', 'frame-dim', cant)] : []));
      if (!ready) return;
      $('frame-said').textContent = said;
      $('frame-said').hidden = !said;
      $('frame-intro').replaceChildren(...nodes(drill.intro ? drill.intro() : ''));
      if (!picking) { paintSettings(); lists(); }
      return;
    }
    const p = state === 'again' ? lookOf() : drill.paint(), foot = state === 'again' ? { go: caption('frame.goOn') } : drill.foot(), q = $('frame-question');
    f.dataset.phase = p.phase || '';
    f.dataset.cube = p.cube === false ? '' : '1';
    if (q.textContent !== nodes(p.question).map(x => x.textContent || x).join('') || !q.childNodes.length) q.replaceChildren(...nodes(p.question));
    q.dataset.long = p.long ? '1' : '';
    $('frame-hint').replaceChildren(...nodes(p.hint));
    if (p.answer !== 'as it is') $('frame-answer').replaceChildren(...nodes(p.answer));
    go.disabled = false;
    go.style.visibility = foot.go ? '' : 'hidden';
    if (foot.go) go.firstChild.textContent = foot.go;
    more.replaceChildren(...(foot.more || []).map((o) => { const b = chip({ v: o.id, ...o }); b.className = 'btn'; b.id = o.id; return b; }));
  }

  // ---- start, stop ------------------------------------------------------------------------------------------------------------------------
  async function start() {
    if (!drill || !ready || drill.cant()) return;
    if (drill.leads) { drill.leads(); return; }
    state = 'running';
    said = '';
    picking = false;
    $('session').dataset.open = '';
    Awake.on();
    paint();
    drill.start();
  }
  /** to the settings. text: what to say there */
  function stop(text = '') {
    if (state === 'stopped') return;
    state = 'stopped';
    said = text;
    Awake.off();
    time();
    if (player) player.pause();
    drill.close();
    paint();
    $('frame-setup').scrollTop = 0;
  }
  function press() { if (picking) pick(false); else if (state === 'running') drill.tap(); else start(); }
  /** one of the session once more: { question, facelets, alg, answer } */
  let look = null;
  function again(x) {
    if (!x) return;
    if (state === 'running') { drill.close(); time(); }
    look = x;
    state = 'again';
    picking = false;
    $('session').dataset.open = '';
    paint();
    play(false);
  }
  const play = (on = true) => show(look.facelets, { alg: look.alg, play: on, back: look.back });
  function lookOf() {
    const b = look.alg ? el('button', 'drill-alg', look.alg) : '';
    if (b) { b.type = 'button'; b.title = caption('train.play'); b.addEventListener('click', () => play()); }
    return { phase: 'again', question: look.question, long: look.long, answer: [b, look.answer] };
  }

  // ---- the cases, in place of the settings ------------------------------------------------------------------------------------------------
  function pick(on = true) {
    if (!drill || !ready || !drill.pick) return;
    if (on && state !== 'stopped') stop();
    picking = on;
    paint();
    if (on) { drill.pick($('case-picker')); $('case-picker').scrollTop = 0; }
    $('frame-go').focus({ preventScroll: true });
  }

  // ---- the drills, by their address: #algs, #recognition, #steps, #ahead; also #set/oll and #step/cross ------------------------------------
  function menu() {
    const l = drills.filter(d => d.offered() || d === drill), box = $('train-menu-list');
    box.replaceChildren(...l.map((d) => {
      const li = el('li'), b = li.appendChild(el('button', 'set-item'));
      b.type = 'button';
      b.dataset.drill = d.id;
      b.append(el('span', 'set-name', d.name()));
      if (d === drill) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => { $('train-menu').dataset.open = ''; $('train-menu-open').setAttribute('aria-expanded', 'false'); if (location.hash === `#${d.id}`) { if (d === drill && state !== 'stopped') stop(); } else location.hash = d.id; });
      return li;
    }));
    $('train-menu-open').textContent = `${drill.name()} ▾`;
  }
  /** a drill by its address, started at once */
  let going = false;
  function go(to) { going = true; if (location.hash === `#${to}`) open(); else location.hash = to; }
  async function open() {
    const now = going;
    going = false;
    const [kind, id = ''] = location.hash.slice(1).split('/'), was = drill, mine = ++turn;
    if (was) { if (state !== 'stopped') { state = 'stopped'; Awake.off(); time(); was.close(); } if (player) player.pause(); }
    drill = drills.find(d => d.at && d.at(kind, id)) || drills.find(d => d.id === kind) || drills[0];
    picking = ready = false;
    said = '';
    TrainSession.open(null);
    document.querySelector('.tab[href^="algs.html"]').href = kind === 'set' && AlgData.set(id) ? `algs.html#${id}` : 'algs.html';
    menu();
    if (was !== drill) for (const id of ['frame-settings', 'frame-lists', 'frame-intro']) $(id).replaceChildren();
    paint();
    let fine = false;
    try { fine = await drill.open(kind, id); } catch (e) { if (mine === turn) $('frame-more').replaceChildren(el('span', 'frame-dim', caption('train.loadFailed'))); return; }
    if (mine !== turn || fine === false) return;
    ready = true;
    TrainSession.open(drill.session);
    paint();
    if (now) start();
  }
  /** another speed or other colors: the same question goes on */
  async function refresh() {
    const mine = turn;
    if (!drill || !ready) return;
    await drill.refresh();
    if (mine !== turn) return;
    paint();
    TrainSession.refresh();
  }

  async function init() {
    document.querySelectorAll('[data-caption]').forEach((x) => { x.textContent = caption(x.dataset.caption); });
    const p = cubeProfiles && cubeProfiles.active(), name = $('profile-name');
    if (p && name) { name.textContent = p.name; document.querySelector('.profile-chip .initial').textContent = p.name[0].toUpperCase(); }
    $('frame-more').replaceChildren(el('span', 'frame-dim', caption('drill.loading')));
    try { await Promise.all([AlgData.manifest(), Records.here.need('drill')]); for (const d of drills) await d.init(); } catch (e) { $('frame-more').replaceChildren(el('span', 'frame-dim', caption('train.loadFailed'))); return; }
    const field = $('frame-field'), go = $('frame-go');
    // (on the press, not on the release: that is when the solver is done)
    const down = (e) => {
      // (a drill in which the cube is touched goes on by its button)
      if (state === 'running' && drill.touch && e.currentTarget === field) { if (!e.button && !e.target.closest('a, button')) { e.preventDefault(); drill.touch(cube.stickerAt(e.clientX, e.clientY)); } return; }
      if (e.button || (e.currentTarget === field && e.target.closest('a, button, input, summary'))) return; e.preventDefault(); if (state === 'running' || e.currentTarget === go) press();
    };
    field.addEventListener('pointerdown', down);
    go.addEventListener('pointerdown', down);
    go.addEventListener('click', (e) => { if (!e.detail) press(); });
    $('frame-stop').addEventListener('click', () => stop());
    $('train-menu-open').addEventListener('click', () => { const o = $('train-menu').dataset.open !== '1'; $('train-menu').dataset.open = o ? '1' : ''; $('train-menu-open').setAttribute('aria-expanded', String(o)); });
    let eaten = false;
    document.addEventListener('keydown', (e) => {
      if (e.repeat && e.key === ' ' && eaten) { e.preventDefault(); return; }
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { if (picking) pick(false); else if ($('session').dataset.open === '1') { $('session').dataset.open = ''; TrainSession.refresh(); } else stop(); return; }
      if (e.key === ' ') {
        // (while stopped a button keeps the space bar)
        if (!ready || (state === 'stopped' && /^(BUTTON|A|SUMMARY)$/.test(e.target.tagName) && e.target !== go)) return;
        e.preventDefault(); eaten = true; press(); return;
      }
      if (e.key === '/') { e.preventDefault(); pick(!picking); return; }
      if (e.key === '?') { $('info-btn').click(); return; }
      if (state === 'running' && drill.key(e)) e.preventDefault();
    });
    // (a button keeps the space bar for itself on release)
    document.addEventListener('keyup', (e) => { if (e.key === ' ' && eaten) { eaten = false; e.preventDefault(); } });
    addEventListener('hashchange', open);
    new ResizeObserver(() => { if (cube && state !== 'stopped') cube.resize(); }).observe($('frame-cube').parentNode);
    addEventListener('themechange', () => { cube = null; if (state !== 'stopped' && shown) { if (state === 'running') paint(); show(...shown); } });
    SiteOptions.onChange((what) => { if (what.has('animSpeed')) cube = null; if (what.has('look')) { menu(); paint(); } if (what.has('colors') && drill && drill.recolor) open(); });
    Hand.onChange(open);
    Pace.onChange(refresh);
    addEventListener('pagehide', () => { if (drill && state === 'running' && drill.keep) drill.keep(); });
    await open();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { add: (d) => { drills.push(d); }, el, paint, lists, go, ring, start, stop, pick, again, show, still, time, refresh, goTo: (k, ms) => player.goTo(k, { ms: ms * player.speed }), back: on => dress(theCube(), on), get drill() { return drill; }, get state() { return ready ? state : 'loading'; } };
})();
