/**
 * The three panels of a page: the edges between them slide, and a panel folds into a strip and out again.
 * Kept on this device, for every page on its own. In the head: the widths are there before the page is drawn.
 */
'use strict';

const Panels = (() => {
  const KEY = 'cubetree.panels', NAMES = ['left', 'mid', 'right'], START = { left: 30, mid: 40, right: 30 }, STRIP = 34, LEAST = { left: 190, mid: 300, right: 190 };
  const page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index', root = document.documentElement;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const now = { w: { ...START }, folded: [] };
  { const s = read()[page]; if (s && s.w && NAMES.every(n => s.w[n] > 0)) now.w = { left: +s.w.left, mid: +s.w.mid, right: +s.w.right }; if (s && Array.isArray(s.folded)) now.folded = s.folded.filter(n => NAMES.includes(n)).slice(0, 2); }

  function apply() {
    for (const n of NAMES) root.style.setProperty(`--w-${n}`, now.folded.includes(n) ? `${STRIP}px` : `minmax(0, ${now.w[n].toFixed(2)}fr)`);
    root.dataset.folded = now.folded.join(' ');
    for (const s of document.querySelectorAll('.panel-strip')) s.setAttribute('aria-expanded', String(!now.folded.includes(s.dataset.of)));
    for (const b of document.querySelectorAll('.edge-fold')) { const n = b.dataset.of; b.hidden = now.folded.includes(n); b.disabled = now.folded.length > 1; }
  }
  function keep() { try { const all = read(); all[page] = now; localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* not kept */ } }
  function changed(kept = true) { apply(); if (kept) keep(); window.dispatchEvent(new Event('resize')); }
  function fold(name, on = !now.folded.includes(name)) {
    if (on && (now.folded.includes(name) || now.folded.length > 1)) return;
    now.folded = on ? [...now.folded, name] : now.folded.filter(n => n !== name); changed();
  }
  function reset() { now.w = { ...START }; now.folded = []; changed(); }

  // the edge at x: the two panels beside it share the room they have; pulled far in, one folds
  function slide(a, b, x) {
    const box = n => document.querySelector(`.panel.${n}`).getBoundingClientRect(), from = box(a).left, to = box(b).right, edge = document.querySelector(`.edge[data-edge="${a}"]`).offsetWidth, room = to - from - edge, open = NAMES.filter(n => !now.folded.includes(n));
    const least = n => Math.min(LEAST[n], room / 2 - 10), wa = x - from, wb = room - wa;
    for (const [n, w] of [[a, wa], [b, wb]]) if (w < least(n) * 0.6) { if (!now.folded.includes(n) && now.folded.length < 2) { now.folded.push(n); changed(false); } return; }
    if ([a, b].some(n => now.folded.includes(n))) { now.folded = now.folded.filter(n => n !== a && n !== b); }
    const total = now.w[a] + now.w[b], part = Math.max(least(a), Math.min(room - least(b), wa)) / room;
    if (open.length) { now.w[a] = total * part; now.w[b] = total * (1 - part); }
    changed(false);
  }

  const button = (cls, of, text, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.dataset.of = of; b.textContent = text; b.title = title; b.setAttribute('aria-label', title); return b; };
  function init() {
    const panels = NAMES.map(n => document.querySelector(`.panel.${n}`)); if (panels.some(p => !p)) return;
    const say = (key, name) => (typeof caption === 'function' ? caption(key, { name: typeof Lang === 'undefined' ? name : Lang.word(name) }) : name), name = n => document.querySelector(`.panel.${n}`).dataset.name || '';
    panels.forEach((p, i) => {
      const n = NAMES[i], s = button('panel-strip', n, '', say('panels.open', name(n))); s.append(Object.assign(document.createElement('span'), { textContent: name(n) }));
      s.addEventListener('click', () => fold(n, false)); p.prepend(s);
      if (i === 2) return;
      const [a, b] = [n, NAMES[i + 1]], e = document.createElement('div'); e.className = 'edge'; e.dataset.edge = a; e.tabIndex = 0; e.setAttribute('role', 'separator'); e.setAttribute('aria-orientation', 'vertical'); e.setAttribute('aria-label', say('panels.edge', '')); e.title = say('panels.edge', '');
      e.append(button('edge-fold', a, '‹', say('panels.fold', name(a))), button('edge-fold', b, '›', say('panels.fold', name(b))));
      for (const f of e.children) f.addEventListener('click', (x) => { x.stopPropagation(); fold(f.dataset.of, true); });
      let held = null;
      e.addEventListener('pointerdown', (x) => { if (x.button || x.target.closest('button')) return; x.preventDefault(); held = x.clientX - e.getBoundingClientRect().left; e.setPointerCapture(x.pointerId); root.classList.add('sliding'); });
      e.addEventListener('pointermove', (x) => { if (held !== null) slide(a, b, x.clientX - held); });
      const end = () => { if (held === null) return; held = null; root.classList.remove('sliding'); keep(); };
      e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end); e.addEventListener('dblclick', (x) => { if (!x.target.closest('button')) reset(); });
      e.addEventListener('keydown', (x) => { const d = { ArrowLeft: -24, ArrowRight: 24 }[x.key]; if (!d || x.target !== e) return; x.preventDefault(); x.stopPropagation(); slide(a, b, e.getBoundingClientRect().left + d); keep(); });
      p.after(e);
    });
    apply();
  }
  apply();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { fold, reset, now };
})();
