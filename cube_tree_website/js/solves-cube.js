/**
 * The open solve on the cube of the Solves page: played, stepped, and step by step beside the cube.
 */
'use strict';

const SolvesCube = (() => {
  const $ = id => document.getElementById(id), cssVar = n => getComputedStyle($('solve-stage')).getPropertyValue(n).trim();
  let cube = null, player = null, steps = [], shown = null, open = null;
  const theme = () => cube.setTheme({ bg: cssVar('--field'), line: cssVar('--cube-line'), clear: true, floorShadow: true, shadow: cssVar('--shadow') || undefined });
  function build() {
    if (cube) return;
    cube = new PixelCube($('solve-cube'), { resolution: 'smooth' }); theme();
    player = new CubePlayer(cube, paint); player.rhythm = rhythm; player.onClock = s => Rhythm.clock($('solve-clock'), s);
    const speed = Number((((cubeProfiles && cubeProfiles.active()) || {}).prefs || {}).animSpeed); player.speed = speed || 1; player.animated = speed !== 0;
    const on = (id, f) => $(id).addEventListener('click', () => { if (shown) f(); });
    on('solve-start', () => player.seek(0)); on('solve-end', () => player.seek(player.length)); on('solve-prev', () => player.seek(Math.max(0, player.pos - 1))); on('solve-next', () => player.seek(Math.min(player.length, player.pos + 1)));
    on('solve-play', () => player.play(false)); on('solve-real', async () => { if (typeof FilmClip !== 'undefined' && FilmClip.toggle()) return; const x = open; if (typeof Rhythm === 'undefined') await api.before().catch(() => null); if (open === x) player.play(true); });
    $('solve-scrub').addEventListener('input', () => { if (shown) player.seek(+$('solve-scrub').value); });
    $('solve-steps').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) player.seek(+b.dataset.to); });
    new ResizeObserver(() => { if ($('solve-stage').offsetWidth) cube.resize(); }).observe($('solve-stage'));
    addEventListener('themechange', () => { theme(); cube.draw(); });
  }
  // what cancels between two steps is not turned (Options)
  const joins = () => SiteOptions.prefs().cancel !== false, cutOf = () => (joins() ? Cancel.join(steps.map(s => player.tokens.slice(s.from, s.to))) : null);
  // as it was turned in its video; without one, as fast as such a solve is likely to be turned in the time it took
  function rhythm() {
    const x = open, seen = x.film && !x.film.blank ? Rhythm.filmed(x.text, x.film.at, x.film.was) : null; if (seen && seen.length === player.length) return seen;
    const parts = steps.map(s => ({ moves: player.tokens.slice(s.from, s.to).join(' '), label: s.name })), hand = x.hand || '2h';
    const cut = cutOf(); if (cut) parts.forEach((p, i) => { p.moves = cut.steps[i].join(' '); });
    try { const own = Rhythm.solve(parts, AlgData.sets(), hand, 1); let n = 0; const l = own && cut ? player.tokens.map((_, i) => (cut.gone.has(i) ? { wait: 0, ms: 0 } : own[n++])) : own; return l && l.length === player.length ? l.map((m) => { const k = x.result ? x.result / Rhythm.total(l) : Pace.factor(hand); return m.held ? m : { wait: m.wait * k, ms: m.ms * k }; }) : null; } catch (e) { return null; }
  }
  function paint() {
    if (!player) return;
    const n = player.length, at = steps.findIndex(s => player.pos > s.from && player.pos <= s.to);
    $('solve-scrub').max = n; $('solve-scrub').value = player.pos; $('solve-play').textContent = player.playing && !player.real ? 'Pause' : 'Play'; $('solve-real').textContent = player.playing && player.real ? 'Pause' : 'Simulate';
    $('solve-start').disabled = $('solve-prev').disabled = !player.pos; $('solve-end').disabled = $('solve-next').disabled = player.pos >= n;
    [...$('solve-steps').children].forEach((b, i) => { if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    $('solve-step').textContent = at < 0 ? '' : steps[at].name;
  }
  /** a solve of the list, or null */
  function show(x) {
    if (!$('solve-stage').offsetWidth) return;
    const key = x && `${x.scramble}|${x.text}|${joins()}`; if (x && shown === key) return;
    build(); player.pause(); shown = key; open = x; steps = [];
    const moves = l => l.replace(/\/\/.*$/, '').replace(/[()[\],.…]/g, ' ').split(/\s+/).filter(Boolean), all = [];
    for (const l of x ? x.text.split('\n') : []) { const m = moves(l); if (!m.length) continue; const from = all.length; all.push(...m); steps.push({ from, to: all.length, name: (l.split('//')[1] || '').trim() }); }
    $('solve-steps').replaceChildren(...steps.filter(s => s.name).length ? steps.map((s) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.to = s.to; b.title = s.name; b.textContent = s.name.replace(/ \([\d.]+\)$/, '').replace(/ (pair|block)$/, '').replace(/^(?!UL )([A-Z0-9]{2,}) .*/, '$1').slice(0, 14) || '·'; return b; }) : []);
    // (what is no move leaves the cube as it was scrambled)
    try { player.setSequence(all, [], 0, x ? applyAlgorithm(SOLVED_FACELETS, moves(x.scramble).join(' ')) : SOLVED_FACELETS, { instant: true }); player.stateAt(all.length); } catch (e) { steps = []; $('solve-steps').replaceChildren(); player.setSequence([], [], 0, SOLVED_FACELETS, { instant: true }); }
    const cut = steps.length && cutOf(); player.skip = cut ? cut.skip : [];
    $('solve-playback').inert = !all.length; paint();
  }
  /** the open solve before its move k, standing */
  function seek(k) { if (!shown) return; player.pause(); player.seek(Math.max(0, Math.min(player.length, k)), false); }
  // before: gets what tells the time of a turn
  const api = { show, seek, player: () => player, rhythm, before: () => Promise.resolve() };
  return api;
})();
