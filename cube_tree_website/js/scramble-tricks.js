/**
 * A scramble on the page, with the grips to turn it with if Options say so: where a thumb goes before a move, as CubeRoot writes them.
 * The marks are drawn by the stylesheet: the text of the element, and what is copied from it, stays the scramble.
 */
'use strict';

const ScrambleTricks = (() => {
  const chosen = () => typeof SiteOptions !== 'undefined' && SiteOptions.prefs().scrambleTricks === true, WHERE = { '↑': 'U', '↓': 'D' };
  let loading = null;
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });
  // the hand model, for a page that has not got it (one promise for all who ask)
  const model = () => (typeof TimeModel !== 'undefined' ? Promise.resolve() : loading || (typeof Rhythm !== 'undefined' ? Rhythm.model() : loading = script('js/time-model.js?v=29972562').catch((e) => { loading = null; throw e; })));
  // (a scramble is turned with both hands, also by who solves with one; a left-hander's marks are those of the mirrored one)
  function marks(text) {
    const left = !!SiteOptions.answers().leftHanded, l = TimeModel.marks(left ? AlgTools.mirrorAlg(text) : text, true);
    return l && l.map(ms => ms.map(m => ({ glyph: m.glyph, left: (m.hand === 'L') !== left })));
  }
  function draw(el) {
    const text = el.textContent; if (!chosen() || !text.trim()) { if (el.firstElementChild) el.textContent = text; return; }
    if (typeof TimeModel === 'undefined') { model().then(() => { if (el.isConnected && el.dataset.scramble !== undefined) draw(el); }, () => {}); return; }
    // (a turn of the whole cube after it, in brackets, is no part of it)
    const [, moves, rest] = text.match(/^([^(]*)(.*)$/s), toks = moves.trim().split(/\s+/), l = marks(toks.join(' ')); if (!l) return;
    const out = []; toks.forEach((t, i) => {
      if (i) out.push(' ');
      for (const m of l[i]) { const g = document.createElement('i'); g.className = 'grip-mark'; g.dataset.mark = m.glyph + (m.left ? ' ' : ''); g.title = caption(m.left ? 'algs.grip.left' : 'algs.grip.right', { face: WHERE[m.glyph] || 'F' }); out.push(g); }
      out.push(t);
    });
    el.replaceChildren(...out, ...(rest ? [' ', rest] : []));
  }
  /** writes the scramble into the element; gives the element back */
  function write(el, text) { el.dataset.scramble = ''; el.textContent = text; draw(el); return el; }
  if (typeof SiteOptions !== 'undefined') SiteOptions.onChange((what) => { if (what.has('scrambleTricks') || what.has('leftHanded')) document.querySelectorAll('[data-scramble]').forEach(draw); });
  return { write, model };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { ScrambleTricks };
