/**
 * Below a written solve that does not end solved: a line that finds the wrong move, one press, and the ways to put it right (js/solve-fix.js, in a worker).
 */
'use strict';

const FixLine = (() => {
  // the names steps have that end a solve
  const LAST = /(^|[^a-z])(e?pll|zbll|1lll|ell|l5ep?|l6ep?|lse|6cp|4c|4b|ep|auf|last layer|solved)([^a-z]|$)/i, WHOLE = 50, QUIET = 1200;
  const plain = t => t.replace(/3'$/, '').replace(/3$/, "'").replace(/2'$/, '2');
  const moved = t => !/^[xyz]/.test(t);
  /** the moves of a scramble and a text in one list, each with its place in the text; null when a word is not a move. lines: editorLines(text) */
  function read(scramble, lines) {
    const list = scramble.split(' ').filter(Boolean).map(tok => ({ tok: plain(tok) }));
    for (const [n, l] of lines.entries()) for (const t of l.tokens) { if (!t.valid) return null; list.push({ tok: plain(t.tok), start: t.start, end: t.end, line: n }); }
    return list;
  }
  /** written to the end, as far as can be told, and still not solved */
  function wrong(scramble, lines) {
    const list = read(scramble, lines), written = lines.filter(l => l.tokens.length);
    if (!list || !written.length) return null;
    const turns = list.filter(x => x.line !== undefined && moved(x.tok)).length;
    if (!written.slice(-2).some(l => l.comment && LAST.test(l.comment)) && turns < WHOLE) return null;
    const end = applyAlgorithm(SOLVED_FACELETS, list.map(x => x.tok).join(' '));
    return [0, 1, 2, 3, 4, 5].every(f => [...end.slice(9 * f, 9 * f + 9)].every(c => c === end[9 * f])) ? null : list;
  }
  /** the scramble and the text with a fix in them */
  function mend(scramble, text, list, fix) {
    const own = list.filter(x => x.line === undefined).length, first = [], rest = [];
    for (const c of fix.changes) (c.at < own || (c.at === own && !c.cut && own === list.length) ? first : rest).push(c);
    const to = scramble.split(' ').filter(Boolean);
    for (const { at, cut, put } of first.sort((a, b) => b.at - a.at)) to.splice(at, cut, ...put);
    for (const { at, cut, put } of rest.sort((a, b) => b.at - a.at)) {
      const a = list[at], z = cut ? list[at + cut - 1] : null, new_ = put.join(' ');
      if (cut && z.line === a.line) text = put.length ? text.slice(0, a.start) + new_ + text.slice(z.end) : text.slice(0, a.start) + text.slice(z.end).replace(/^ +(?=\S)/, m => (/(^|[\n( ])$/.test(text.slice(0, a.start)) ? '' : m));
      // (two swapped over the end of a line)
      else if (cut) text = `${text.slice(0, a.start)}${put[0]}${text.slice(a.end, z.start)}${put[1]}${text.slice(z.end)}`;
      else if (a) text = `${text.slice(0, a.start)}${new_} ${text.slice(a.start)}`;
      else { const l = list[list.length - 1]; text = `${text.slice(0, l.end)} ${new_}${text.slice(l.end)}`; }
    }
    return { scramble: to.join(' '), text };
  }

  // ---- the line on the page
  let box = null, host = null, now = null, timer = 0, worker = null, asked = 0;
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  function clear() { clearTimeout(timer); now = null; asked++; if (box) { box.hidden = true; box.replaceChildren(); } }
  /** page: { box, use({ scramble, text }), name(a step's label) } */
  function bind(page) { host = page; box = page.box; }
  /** the solve on the page: { scramble, text, lines }, or null */
  function sync(solve) {
    if (!box) return;
    const key = solve ? `${solve.scramble}|${solve.text}` : '';
    if (now && now.key === key) return;
    clear();
    const list = solve ? wrong(solve.scramble, solve.lines) : null;
    if (!list) return;
    now = { key, list, ...solve };
    // (whoever is still typing is left alone)
    timer = setTimeout(offer, QUIET);
  }
  function offer() {
    const find = el('button', 'btn', caption('fix.find'));
    find.type = 'button';
    find.addEventListener('click', look);
    box.replaceChildren(el('span', '', caption('fix.line')), find, other());
    box.hidden = false;
  }
  // a solve pasted without its scramble: the cube that its moves solve
  function other() {
    const b = el('button', 'btn', caption('fix.other')); b.type = 'button'; b.title = caption('fix.other.title');
    b.addEventListener('click', () => { const say = el('span', '', caption('fix.other.busy')); say.setAttribute('role', 'status'); const { list, text } = now, own = list.filter(x => x.line !== undefined).map(x => x.tok); box.replaceChildren(say); host.fromMoves(own, text).catch(() => { say.textContent = caption('fix.failed'); }); });
    return b;
  }
  function look() {
    const mine = ++asked, say = el('span', '', caption('fix.busy'));
    say.setAttribute('role', 'status');
    box.replaceChildren(say);
    if (!worker) worker = new Worker('js/solve-fix-worker.js?v=29981193');
    worker.onmessage = ({ data }) => { if (data.id === asked && now) show(data.fixes); };
    worker.onerror = () => { worker = null; if (mine === asked) say.textContent = caption('fix.failed'); };
    worker.postMessage({ id: mine, moves: now.list.map(x => x.tok) });
  }
  // the line of a change with what goes and what comes
  function lineOf(fix, own) {
    const out = [], at = new Map();
    const place = (c) => { const x = now.list[c.at] || now.list[now.list.length - 1]; return x.line === undefined ? -1 : x.line; };
    for (const c of fix.changes) at.set(place(c), (at.get(place(c)) || []).concat(c));
    for (const [n, list] of [...at].sort((a, b) => a[0] - b[0])) {
      const p = el('span', 'fix-moves'), from = n < 0 ? 0 : now.list.findIndex(x => x.line === n), toks = now.list.filter(x => (n < 0 ? x.line === undefined : x.line === n)), note = n < 0 ? '' : now.lines[n].comment;
      p.append(el('span', 'fix-where', n < 0 ? caption('fix.scramble') : host.name(note) || caption('fix.at', { n: n + 1 })));
      const alg = p.appendChild(el('span', 'alg'));
      for (let k = 0; k <= toks.length; k++) {
        const c = list.find(x => x.at === from + k);
        if (c) { if (c.cut) alg.append(el('del', '', now.list.slice(c.at, c.at + c.cut).map(x => x.tok).join(' ')), ' '); if (c.put.length) alg.append(el('ins', '', c.put.join(' ')), ' '); k += Math.max(0, c.cut - 1); if (c.cut) continue; }
        if (k < toks.length) alg.append(`${toks[k].tok} `);
      }
      out.push(p);
    }
    return out;
  }
  function show(fixes) {
    if (!fixes.length) { box.replaceChildren(el('span', '', caption('fix.none')), other()); return; }
    box.replaceChildren(el('span', 'fix-head', caption(fixes.length > 1 ? 'fix.some' : 'fix.one')));
    for (const f of fixes) {
      const b = el('button', 'fix');
      b.type = 'button';
      b.title = caption('fix.use');
      b.append(...lineOf(f));
      b.addEventListener('click', () => { const to = mend(now.scramble, now.text, now.list, f); clear(); host.use(to); });
      box.append(b);
    }
    box.querySelector('.fix').focus({ preventScroll: true });
  }
  return { read, wrong, mend, bind, sync };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FixLine };
