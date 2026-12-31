/**
 * Comp sim (comp.html): five solves as at a competition. Random scrambles, those of a real final (data/finals.json), or the five of a link.
 * The space bar, or a finger: once for the inspection, held and let go to start, once to stop. The rules: js/comp-round.js.
 */
'use strict';

const CompPage = (() => {
  const C = CompRound, $ = id => document.getElementById(id), KEY = 'cubetree.comp', HELD = 300, REST = 600, MARK = '#five=';
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  // phase: 'choose', 'ready' (a scramble is shown), 'inspect', 'held', 'run', 'over'
  let phase = 'choose', round = null, finals = null, since = 0, down = 0, stopped = 0, tick = 0, link = null;
  const profile = () => (cubeProfiles ? cubeProfiles.active() : null), store = () => SolveHistory.open(siteStorage, profileKey(SolveHistory.KEY)), key = () => profileKey(KEY);
  const write = () => { try { if (round) siteStorage.setItem(key(), JSON.stringify(round)); else siteStorage.removeItem(key()); } catch (e) { /* full: the round goes on without it */ } };
  const times = () => round.solves.map(s => C.timed(s.ms, s.penalty)), finalOf = () => (round && round.final && finals ? finals.finals.find(f => f.id === round.final) : null);

  // ---- a round
  function begin(scrambles, more) {
    round = { t: Date.now(), hand: Hand.get(), scrambles, solves: [], ...more };
    phase = 'ready'; stopped = 0; link = null;
    write(); Awake.on(); paint();
  }
  async function start() {
    const v = $('comp-from').value;
    if (v === 'link' && link) { begin(link.scrambles, { link: link.times ? { times: link.times } : {} }); return; }
    if (v !== 'random') { const f = finals && finals.finals.find(x => x.id === v); if (f) begin(f.scrambles, { final: f.id, name: f.name }); return; }
    $('comp-start').disabled = true;
    const l = []; while (l.length < C.SOLVES) l.push(await Scrambles.next());
    $('comp-start').disabled = false;
    begin(l, {});
  }
  function leave() { round = null; phase = 'choose'; Awake.off(); write(); choices(); paint(); }

  // ---- one solve
  function inspect() { phase = 'inspect'; since = performance.now(); clock(); paint(); }
  function run() { const late = C.late(down - since); phase = 'run'; round.late = late; since = performance.now(); paint(); }
  function stop() { const ms = performance.now() - since; done(ms, round.late); }
  function done(ms, penalty) {
    delete round.late;
    stopped = performance.now();
    round.solves.push({ ms: Math.round(ms), penalty, t: Date.now() });
    phase = round.solves.length === C.SOLVES ? 'over' : 'ready';
    if (phase === 'over') Awake.off();
    write(); keep(round, round.solves.length - 1); paint();
  }
  function judge(penalty) {
    const i = round.solves.length - 1, s = round.solves[i];
    if (!s || !s.ms || s.penalty === penalty || !['ready', 'over'].includes(phase)) return;
    s.penalty = penalty; write(); paint(); keep(round, i);
  }
  // into Solves, as a group of its own; one that is there already (the same final again) stays as it is
  let saving = Promise.resolve();
  function keep(r, i) {
    saving = saving.then(async () => {
      const s = r.solves[i], t = C.timed(s.ms, s.penalty), scramble = r.scrambles[i], x = { title: t === null ? `DNF${s.ms ? ` (${C.show(C.timed(s.ms, 0))})` : ''}` : s.penalty === 2 ? `${C.show(t)}+` : '', result: t === null ? 0 : t / 100 };
      const method = ((((profile() || {}).answers || {}).method) || {})[r.hand] || '';
      if (!s.kept) {
        const n = await Records.here.add([{ t: s.t, scramble, text: '', hand: r.hand, ...(method ? { method } : {}), ...(x.title ? { title: x.title } : {}), ...(x.result ? { result: x.result } : {}), group: groupOf(r) }]);
        if (n) { s.kept = 1; if (r === round) write(); }
      } else store().save(scramble, '', r.hand, s.t, method, x);
    }).catch(() => null);
  }
  const groupOf = r => `${caption('comp.title')} ${new Date(r.t).toLocaleString(Lang.locale(), { dateStyle: 'medium', timeStyle: 'short' })}${r.name ? `, ${r.name}` : ''}`.slice(0, 60);

  // ---- the clock
  function clock() {
    cancelAnimationFrame(tick);
    if (phase !== 'inspect' && phase !== 'held') return;
    const ms = performance.now() - since, box = $('comp-time');
    // (17 seconds: the attempt is over)
    if (phase === 'inspect' && C.late(ms) === 'DNF') { done(0, 'DNF'); return; }
    const s = ms > 15000 ? '+2' : String(15 - Math.floor(ms / 1000));
    if (box.textContent !== s) box.textContent = s;
    box.dataset.warn = ms >= 12000 ? '2' : ms >= 8000 ? '1' : '';
    if (phase === 'held') box.dataset.go = performance.now() - down >= HELD ? '1' : '';
    tick = requestAnimationFrame(clock);
  }
  function press() {
    const now = performance.now();
    if (phase === 'run') stop();
    else if (phase === 'ready' && now - stopped > REST) inspect();
    else if (phase === 'inspect') { phase = 'held'; down = now; }
  }
  function release() {
    if (phase !== 'held') return;
    const now = performance.now();
    if (now - down < HELD) { phase = 'inspect'; $('comp-time').dataset.go = ''; return; }
    down = now; run();
  }

  // ---- on screen
  function choices() {
    const s = $('comp-from'), was = s.value, hand = Hand.get(), add = (box, v, t) => { const o = el('option', '', t); o.value = v; box.append(o); };
    s.replaceChildren();
    if (link) add(s, 'link', caption('comp.link'));
    add(s, 'random', caption('comp.random'));
    for (const kind of ['world', 'continent', 'country', 'fast', 'spread']) {
      const l = finals ? finals.finals.filter(f => f.kind === kind && f.event === (hand === 'oh' ? '333oh' : '333')) : [];
      if (!l.length) continue;
      const g = s.appendChild(el('optgroup')); g.label = caption(`comp.finals.${kind}`);
      for (const f of l.sort((a, b) => (a.from < b.from ? 1 : -1))) add(g, f.id, kind === 'spread' || kind === 'fast' ? `${f.name} · ${C.show(f.people[0][3])}` : f.name);
    }
    s.value = [...s.options].some(o => o.value === was) ? was : 'random';
  }
  function paint() {
    const box = $('comp'), n = round ? round.solves.length : 0, last = n ? round.solves[n - 1] : null;
    box.dataset.phase = phase;
    $('comp-from').disabled = phase !== 'choose'; $('comp-start').hidden = phase !== 'choose';
    if (phase === 'choose') { $('comp-table').replaceChildren(); $('comp-bounds').textContent = ''; $('comp-notice').hidden = $('comp-leave').hidden = $('comp-over').hidden = $('comp-judge').hidden = true; return; }
    const resting = phase === 'ready' || phase === 'over';
    $('comp-name').textContent = [round.name || caption(round.link ? 'comp.link' : 'comp.random'), round.hand === 'oh' ? 'OH' : ''].filter(Boolean).join(' · ');
    $('comp-count').textContent = phase === 'over' ? '' : caption('comp.solve', { n: Math.min(n + 1, C.SOLVES), of: C.SOLVES });
    ScrambleTricks.write($('comp-scramble'), phase === 'over' ? '' : round.scrambles[n]);
    $('comp-time').dataset.go = ''; if (!['inspect', 'held'].includes(phase)) $('comp-time').dataset.warn = '';
    if (resting) $('comp-time').textContent = phase === 'over' ? C.show(C.average(times())) : last ? C.show(times()[n - 1]) : '0.00';
    if (phase === 'run') $('comp-time').textContent = caption('comp.running');
    $('comp-what').textContent = phase === 'over' ? caption('comp.average') : '';
    for (const b of $('comp-judge').querySelectorAll('button')) { b.setAttribute('aria-pressed', String(!!last && String(last.penalty) === b.dataset.penalty)); }
    $('comp-judge').hidden = !resting || !last || !last.ms;
    $('comp-judge-of').textContent = n ? caption('comp.judge', { n }) : '';
    $('comp-hint').textContent = phase === 'ready' ? caption(matchMedia('(pointer: coarse)').matches ? 'comp.hint.touch' : 'comp.hint') : phase === 'inspect' ? caption('comp.hint.hold') : '';
    $('comp-over').hidden = phase !== 'over'; $('comp-leave').hidden = !resting || phase === 'over';
    table();
  }
  function table() {
    const l = times(), n = l.length, f = finalOf(), me = { me: true, name: caption('comp.you'), times: l }, others = f ? f.people.map((p, i) => ({ name: p[0] || caption('comp.place', { n: i + 1 }), from: p[1], times: p.slice(4).map(t => (t > 0 ? t : null)) })) : round.link && round.link.times ? [{ name: caption('comp.sender'), times: round.link.times }] : [];
    const all = [me, ...others], over = n === C.SOLVES;
    // (the others' times are there once the same scramble is solved)
    for (const x of all) { x.shown = x.times.slice(0, n); x.average = over ? C.average(x.times) : undefined; x.best = C.best(x.shown); x.mean = x.shown.reduce((s, t) => s + (t === null || t === undefined ? 1e7 : t), 0); }
    const rows = over ? C.places(all) : n ? all.sort((a, b) => a.mean - b.mean) : all;
    const t = $('comp-table'), head = el('tr'); t.replaceChildren();
    head.append(el('th', '', over && others.length ? '#' : ''), el('th', 'who', ''), ...round.scrambles.map((x, i) => el('th', '', String(i + 1))), el('th', '', caption('comp.average')));
    t.append(head);
    for (const x of rows) {
      const r = t.appendChild(el('tr', x.me ? 'me' : '')), s = x.shown.map(y => (y === null ? Infinity : y)), low = over ? s.indexOf(Math.min(...s)) : -1, high = over ? s.lastIndexOf(Math.max(...s)) : -1;
      const who = el('td', 'who', x.name); if (x.from) who.append(el('small', '', ` ${x.from}`));
      r.append(el('td', 'n', over && others.length ? String(x.place) : ''), who, ...round.scrambles.map((y, i) => el('td', '', i < x.shown.length ? (i === low || i === high ? `(${C.show(x.shown[i])})` : C.show(x.shown[i])) : '')), el('td', 'avg', over ? C.show(x.average) : ''));
    }
    const b = C.bounds(l);
    $('comp-bounds').textContent = b ? caption(b[1] === null ? 'comp.bounds.dnf' : 'comp.bounds', { best: C.show(b[0]), worst: C.show(b[1]) }) : '';
    $('comp-notice').hidden = !f; if (f) $('comp-notice').textContent = finals.notice;
    const mine = t.querySelector('.me'); if (mine && others.length) mine.scrollIntoView({ block: 'nearest' });
  }
  async function share() {
    const over = phase === 'over', code = await SolveShare.squeeze({ s: round.scrambles, h: round.hand, ...(over ? { t: times() } : {}) }), b = $('comp-share');
    let ok = true; try { await navigator.clipboard.writeText(`${location.href.split(/[?#]/)[0]}${MARK}${code}`); } catch (e) { ok = false; }
    b.textContent = caption(ok ? 'comp.shared' : 'solves.copy.failed'); setTimeout(() => { b.textContent = caption('comp.share'); }, 2000);
  }
  async function arrived() {
    if (!location.hash.startsWith(MARK)) return;
    try { link = C.received(await SolveShare.open(location.hash.slice(MARK.length), 20000)); } catch (e) { link = null; }
    history.replaceState(null, '', location.pathname + location.search);
    if (!link) { $('comp-said').textContent = caption('comp.link.broken'); return; }
    if (link.hand !== Hand.get()) Hand.set(link.hand);
    // (a round that is under way is not thrown away)
    if (phase === 'over') leave();
    choices(); $('comp-from').value = 'link';
    if (phase !== 'choose') $('comp-said').textContent = caption('comp.link.after');
  }

  async function init() {
    document.querySelectorAll('[data-caption]').forEach((x) => { x.textContent = caption(x.dataset.caption); });
    const p = profile(); if (p) { $('profile-name').textContent = p.name; document.querySelector('.profile-chip .initial').textContent = p.name[0].toUpperCase(); }
    await Records.here.need('solves');
    try { round = JSON.parse(siteStorage.getItem(key())); } catch (e) { round = null; }
    if (round && (!C.received({ s: round.scrambles }) || !Array.isArray(round.solves))) round = null;
    if (round) { phase = round.solves.length >= C.SOLVES ? 'over' : 'ready'; delete round.late; }
    choices(); paint();
    await arrived(); paint();
    fetch('data/finals.json?v=29979098').then(r => r.json()).then((x) => { finals = x; choices(); if (link) $('comp-from').value = 'link'; paint(); }).catch(() => null);
    $('comp-start').addEventListener('click', start);
    // (one line on a phone, a list elsewhere)
    { const narrow = matchMedia('(max-width: 760px), (pointer: coarse)'), size = () => { $('comp-from').size = narrow.matches ? 1 : 20; }; narrow.addEventListener('change', size); size(); }
    $('comp-again').addEventListener('click', leave); $('comp-leave').addEventListener('click', leave); $('comp-share').addEventListener('click', share);
    $('comp-judge').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) judge(b.dataset.penalty === 'DNF' ? 'DNF' : +b.dataset.penalty); });
    Hand.onChange(() => { if (phase === 'choose') choices(); });
    const field = $('comp-field');
    field.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button, a, select')) return; if (phase === 'choose' || phase === 'over') return; e.preventDefault(); press(); });
    for (const x of ['pointerup', 'pointercancel']) window.addEventListener(x, release);
    document.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      // (while it runs any key stops it)
      if (phase === 'run') { e.preventDefault(); if (!e.repeat) stop(); return; }
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !(e.target === $('comp-from') && e.key === ' ' && e.target.size > 1)) return;
      const j = { 1: 0, 2: 2, 3: 'DNF' }[e.key];
      if (j !== undefined && !e.repeat && round) { judge(j); return; }
      if (e.key !== ' ' || phase === 'over' || (phase === 'choose' && e.target.closest('button, a'))) return;
      e.preventDefault(); if (e.repeat) return;
      if (phase === 'choose') start(); else press();
    });
    document.addEventListener('keyup', (e) => { if (e.key === ' ') release(); });
    if (round && phase === 'ready') Awake.on();
    document.documentElement.dataset.ready = '1';
  }
  document.addEventListener('DOMContentLoaded', init);
  return { get state() { return { phase, round, times: round ? times() : [] }; }, saved: () => saving };
})();
