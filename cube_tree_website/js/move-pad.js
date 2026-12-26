/**
 * Keys for moves: in a box that takes moves every key is a turn, laid out as on csTimer's virtual cube. On a touch screen a pad of moves stands in for the keyboard.
 * Off unless chosen in Options. A comment (after //) is typed as always, and the switch at the box goes back to letters.
 */
'use strict';

const MovePad = (() => {
  const KEYS = Object.fromEntries(("i:R k:R' w:B o:B' s:D l:D' d:L e:L' j:U f:U' h:F g:F' ;:y a:y' u:r m:r' v:l r:l' t:x y:x n:x' b:x' p:z q:z' .:M' x:M' 5:M 6:M 0:S 1:S' 2:E 9:E' z:d /:d' ,:u c:u'").split(' ').map(p => [p[0], p.slice(2)]));
  const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'];
  const PAD = ['U', 'R', 'F', 'L', 'D', 'B', 'M', 'S', 'E', 'u', 'r', 'f', 'l', 'd', 'b', 'x', 'y', 'z'], LAST = /(^|[\s(])([URFDLBurfdlbMESxyz])(2'?|'?)([ \t]*)$/;
  // what stands before the caret on its line; null inside a comment
  const before = (text, at) => { const line = text.slice(text.lastIndexOf('\n', at - 1) + 1, at); return line.includes('//') ? null : line; };
  /**
   * One press: the part of the text to replace, { from, to, put }, or null when the key is not for moves here.
   * what: a move, "'" or '2' for the move before the caret, 'back'. The same turn twice is a half turn, and back takes one press back (twice: the turn a half turn was made of).
   */
  function press(text, from, to, what, twice = '') {
    const line = before(text, from); if (line === null) return null;
    const m = from === to && line.match(LAST), start = m && from - m[2].length - m[3].length - m[4].length, half = m && m[3][0] === '2';
    if (what === 'back') return m ? { from: start, to: from, put: half ? `${twice || m[2]} ` : '' } : null;
    if (what === "'") return m && !half ? { from: start, to: from, put: `${m[2]}${m[3] ? '' : "'"} ` } : null;
    if (what === '2') return m ? { from: start, to: from, put: `${m[2]}${half ? '' : '2'} ` } : null;
    if (m && !half && m[2] + m[3] === what) return { from: start, to: from, put: `${m[2]}2 ` };
    const room = line && !/[\s(]$/.test(line) ? ' ' : '';
    return { from, to, put: `${room}${what} ` };
  }

  const boxes = new Map(), touch = () => matchMedia('(hover: none)').matches;
  let wanted = false;
  const watched = new WeakMap(), letters = new WeakSet(), active = box => wanted && boxes.has(box) && !letters.has(box);
  let half = null;      // the half turn made last: { box, at: where it starts, of: the turn pressed twice }
  function apply(box, what) {
    const o = watched.get(box) || {}, one = box.selectionStart === box.selectionEnd, plain = one && press(box.value, box.selectionStart, box.selectionEnd, what);
    // (a turn that joins the one before belongs to the same step)
    if (o.before && one) o.before(what, !!plain && plain.from === plain.to);
    const p = press(box.value, box.selectionStart, box.selectionEnd, what, half && half.box === box && box.value.slice(half.at).startsWith(`${half.of[0]}2 `) && half.at + 3 === box.selectionStart ? half.of : '');
    if (!p) return false;
    if (/2 $/.test(p.put) && what.length <= 2 && /[a-z]/i.test(what)) half = { box, at: p.from, of: what }; else if (what === 'back' && half && p.from <= half.at) half = null;
    box.focus({ preventScroll: true }); box.setSelectionRange(p.from, p.to);
    // (through the browser, so that its undo knows it)
    if (!document.execCommand(p.put ? 'insertText' : 'delete', false, p.put)) { box.setRangeText(p.put, p.from, p.to, 'end'); box.dispatchEvent(new Event('input', { bubbles: true })); }
    if (o.after) o.after();
    return true;
  }
  function onKey(e) {
    const box = e.target;
    if (!active(box) || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return;
    const what = e.key === 'Backspace' ? 'back' : KEYS[e.key.toLowerCase()];
    if (what && apply(box, what)) { e.preventDefault(); e.stopPropagation(); }
  }
  const button = (text, label, go) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = text; if (label) { b.title = label; b.setAttribute('aria-label', label); } b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('click', go); return b; };
  function dress(box) {
    const o = boxes.get(box), on = active(box), pad = on && touch();
    o.ui.hidden = !wanted;
    if (pad) box.setAttribute('inputmode', 'none'); else box.removeAttribute('inputmode');
    if (!wanted) { o.ui.replaceChildren(); return; }
    const change = button(caption(on ? 'pad.letters' : 'pad.moves'), caption(on ? 'pad.letters.title' : 'pad.moves.title'), () => { if (on) letters.add(box); else letters.delete(box); dress(box); box.blur(); box.focus(); });
    change.className = 'btn tiny pad-switch'; o.ui.replaceChildren(change);
    if (!pad) return;
    const keys = document.createElement('div'); keys.className = 'pad-keys';
    for (const m of PAD) keys.append(button(m, '', () => apply(box, m)));
    keys.append(button('\u2032', caption('pad.prime'), () => apply(box, "'")), button('2', caption('pad.half'), () => apply(box, '2')));
    if (box.tagName === 'TEXTAREA') keys.append(button('\u21b5', caption('pad.line'), () => { box.focus({ preventScroll: true }); document.execCommand('insertText', false, '\n'); }));
    keys.append(button('\u232b', caption('pad.back'), () => { if (!apply(box, 'back')) { box.focus({ preventScroll: true }); document.execCommand('delete'); } }));
    o.ui.append(keys);
  }
  /** box: an input or textarea for moves; after: what the switch and the pad stand behind; words: it takes names too, so it starts with letters */
  function add(box, after = box, words = false) {
    if (!box || boxes.has(box)) return;
    if (words) letters.add(box);
    const ui = document.createElement('div'); ui.className = 'move-pad'; ui.hidden = true; after.after(ui); boxes.set(box, { ui }); dress(box);
  }
  const prefs = () => (((typeof cubeProfiles !== 'undefined' && cubeProfiles && cubeProfiles.active()) || {}).prefs || {});
  function start(list) {
    for (const [id, after, words] of list) if (document.getElementById(id)) add(document.getElementById(id), document.querySelector(after || `#${id}`), words);
    const now = () => { wanted = prefs().movePad === true; for (const b of boxes.keys()) dress(b); };
    document.addEventListener('keydown', onKey, true); SiteOptions.onChange((what) => { if (what.has('movePad')) now(); }); now();
  }
  // which key is which, for Options
  function chart() {
    const box = document.createElement('div'); box.className = 'pad-chart';
    for (const row of ROWS) { const r = box.appendChild(document.createElement('div')); for (const k of row) { const c = r.appendChild(document.createElement('span')); c.innerHTML = `<kbd>${k.toUpperCase()}</kbd>`; c.append(KEYS[k] || ''); if (!KEYS[k]) c.className = 'none'; } }
    return box;
  }
  // the boxes for moves of every page, and what their switch stands behind
  const BOXES = [['solution-input', '#editor'], ['scramble-one'], ['own-alg', '#own-form'], ['train-own', '#train-form'], ['alg-search', '.bar:has(#alg-search)', true]];
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start(BOXES)); else start(BOXES); }
  /** before(what, fresh): called ahead of a press, fresh: a turn of its own; after(): once it is written */
  const watch = (box, before, after) => { if (box) watched.set(box, { before, after }); };
  return { KEYS, press, add, chart, watch };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { MovePad };
