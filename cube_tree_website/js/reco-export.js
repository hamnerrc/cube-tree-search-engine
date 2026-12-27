/*
 * Solves written out for reco.nz, two ways. A message: the solution as a link, where it is in the video, the splits as Recon Viewer takes them (the frame of the
 * start and of the end of each step, one per line), the address of the video, its frame rate, the solver, the competition. A table for a spreadsheet: a row for each
 * solve, a column for each step's time, pause and moves. Nothing is sent anywhere: it is copied.
 */
const RecoExport = (() => {
  const MISSING = 'Stats missing!!', two = n => n.toFixed(2);
  // (alg.cubing.net: _ is a space and - an apostrophe)
  const plain = s => s.replace(/_/g, '&#95;').replace(/-/g, '&#45;').replace(/'/g, '-').replace(/ /g, '_');
  const link = (x, title) => `https://alg.cubing.net/?${[['type', 'reconstruction'], ['title', title], ['setup', x.scramble], ['alg', x.text]].map(([k, v]) => `${k}=${encodeURIComponent(plain(v))}`).join('&')}&view=playback`;
  const clock = (ms) => { const c = Math.round(ms / 10), m = Math.floor(c / 6000); return `${m}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
  /** a filmed solve: { from, to: ms of the video, steps: [{ name, end: ms of the video, time, pause: ms, moves }] }; null: not filmed, or its steps are no longer those of the film */
  function timing(x) {
    const r = x.film && x.film.at && x.film.at.length ? Critique.read(x) : null; if (!r || !r.steps.length) return null;
    const from = r.steps[0].at[0], had = new Map(); let end = from;      // (a step ends with its last turn, as in the comments of the solution)
    const steps = r.steps.map((s, i) => { const was = end, k = (had.get(s.name) || 0) + 1; had.set(s.name, k); end = Math.max(was, s.at[s.at.length - 1]); return { name: s.name ? (k > 1 ? `${s.name} (${k})` : s.name) : `step ${i + 1}`, end, time: end - was, pause: Math.max(0, s.at[0] - was), moves: countMoves(s.toks.join(' '), 'stm') }; });
    return { from, to: end, steps };
  }
  /** the frames of a filmed solve, or null */
  function splits(x, fps) { const t = fps > 0 ? timing(x) : null; return t && [t.from, ...t.steps.map(s => s.end)].map(ms => Math.round(ms * fps / 1000)); }
  const fits = x => !!(x.scramble && x.text && !(x.film && (x.film.part || x.film.blank)));
  const mark = x => (/^(DNF|\+2)/.exec(x.title || '') || [''])[0], timeOf = x => (mark(x) === 'DNF' ? 'DNF' : x.result ? two(x.result) : '');
  // (a turn taken back between two steps counts, as it was made; the seconds of a +2 were no turning)
  const count = x => countMoves(x.text.replace(/\/\/.*/g, ' ').replace(/\.\.\./g, ' '), 'stm'), speed = (x) => { const t = timing(x), s = t ? (t.to - t.from) / 1000 : (x.result || 0) - (mark(x) === '+2' ? 2 : 0); return s > 0 ? two(count(x) / s) : ''; };
  /** the videos the solves are from, in their order: [{ key, fps, solves }]; key 0: not known */
  function videos(list) {
    const out = new Map(); for (const x of list.filter(fits).sort((a, b) => (a.t || 0) - (b.t || 0))) { const f = x.film || {}, key = f.bytes || 0; if (!out.has(key)) out.set(key, { key, fps: 0, solves: [] }); const v = out.get(key); v.fps = v.fps || f.fps || 0; v.solves.push(x); }
    return [...out.values()];
  }
  const facts = (v, { solver, comp }) => [['Solver', solver], ['Competition', comp], ['Video', v.url], ['Video frame rate', v.fps]].filter(f => f[1]);
  /** list: as videos() gives it, with { url, fps } as filled in */
  function text(list, who = {}) {
    let n = 0; const many = list.reduce((k, v) => k + v.solves.length, 0) > 1;
    return list.flatMap((v, i) => [facts(v, i ? {} : who).map(f => f.join(': ')).join('\n'), ...v.solves.map((x) => {
      n++; const t = timing(x), s = splits(x, v.fps), time = `${timeOf(x)}${mark(x) === '+2' ? ' (+2)' : ''}`;
      return [`${many ? `${n}. ` : ''}${time}`.trim(), link(x, [who.solver, time].filter(Boolean).join(' ')), t && `In the video: ${clock(t.from)} to ${clock(t.to)}`, `${count(x)} STM${speed(x) ? `, ${speed(x)} TPS` : ''}`,
        t && t.steps.map(z => `${z.name} ${two(z.time / 1000)}${z.pause >= 100 ? ` (pause ${two(z.pause / 1000)})` : ''}`).join(', '), s ? `Splits (frames):\n${s.join('\n')}` : MISSING].filter(Boolean).join('\n');
    })]).filter(Boolean).join('\n\n');
  }
  // the address of a moment, where the video's site has such
  const moment = (url, ms) => { try { const u = new URL(url); if (!/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) return ''; u.searchParams.set('t', `${Math.floor(ms / 1000)}s`); return u.href; } catch (e) { return ''; } };
  /** rows of cells for a spreadsheet; a cell is what it says, or [what it says, its link] */
  function table(list, who = {}) {
    const rows = []; let n = 0;
    for (const v of list) {
      const all = v.solves.map(timing), where = new Map(); for (const t of all.filter(Boolean)) t.steps.forEach((s, i) => where.set(s.name, [...(where.get(s.name) || []), i / t.steps.length]));
      const mean = l => l.reduce((a, b) => a + b, 0) / l.length, names = [...where.keys()].sort((a, b) => mean(where.get(a)) - mean(where.get(b)));      // (where they come in a solve)
      const first = ['Solve #', 'Time', 'Penalty', 'Started at', 'Ended at', 'Scramble', 'Recon link', 'Moves (STM)', 'TPS', 'Method', 'Hand', 'Moves sure?'], blank = names.slice(1).map(() => ''), three = f => [0, 1, 2].flatMap(k => names.map(m => f(m, k)));
      if (rows.length) rows.push([]);
      for (const f of facts(v, who)) rows.push([f[0], f[0] === 'Video' && /^https?:/.test(f[1]) ? [f[1], f[1]] : String(f[1])]);
      if (names.length) rows.push([...first.map(() => ''), 'Splits', ...blank, 'Pause before the step', ...blank, 'Moves of the step', ...blank]);
      rows.push([...first, ...three(m => m)]);
      v.solves.forEach((x, i) => {
        const t = all[i], of = m => t && t.steps.find(s => s.name === m), at = v.url && t && moment(v.url, t.from); n++;
        rows.push([String(n), timeOf(x), mark(x), t ? (at ? [clock(t.from), at] : clock(t.from)) : '', t ? clock(t.to) : '', x.scramble, [`Solve ${n}`, link(x, [who.solver, timeOf(x), `(solve ${n})`].filter(Boolean).join(' '))], String(count(x)), speed(x), x.method || '', x.hand === 'oh' ? 'OH' : '2H', x.film && x.film.unsure ? 'no' : '',
          ...three((m, k) => { const s = of(m); return !s ? '' : k === 2 ? String(s.moves) : two([s.time, s.pause][k] / 1000); })]);
      });
    }
    return rows;
  }
  const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = rows => `<table>${rows.map(r => `<tr>${r.map(c => `<td>${Array.isArray(c) ? `<a href="${safe(c[1])}">${safe(c[0])}</a>` : safe(c)}</td>`).join('')}</tr>`).join('')}</table>`, tabs = rows => rows.map(r => r.map(c => (Array.isArray(c) ? c[1] : c).replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
  let dlg = null; const kept = { comp: '', url: new Map(), fps: new Map(), solver: null };
  const el = (tag, cls = '', words = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (words) e.textContent = words; return e; };
  function open(solves, { solver = '' } = {}) {
    if (dlg) dlg.remove();
    const list = videos(solves), unsure = list.flatMap(v => v.solves).filter(x => x.film && x.film.unsure).length;
    dlg = document.body.appendChild(el('dialog', 'popup export-dialog reco-dialog')); dlg.setAttribute('aria-labelledby', 'reco-title');
    const head = dlg.appendChild(el('div', 'popup-head')), title = head.appendChild(el('h2', '', caption('reco.title'))), close = head.appendChild(el('button', 'close-x', '×')), body = dlg.appendChild(el('div', 'export-body'));
    title.id = 'reco-title'; close.type = 'button'; close.setAttribute('aria-label', 'close'); close.addEventListener('click', () => dlg.close());
    const row = (word, id, value, set, mode = 'text') => { const l = body.appendChild(el('label', 'batch-row')), i = el('input', 'input'); i.id = id; i.value = value; i.inputMode = mode; i.autocomplete = 'off'; i.spellcheck = false; l.append(el('span', '', word), i); i.addEventListener('input', () => { set(i.value.trim()); look(); }); return i; };
    if (kept.solver === null) kept.solver = solver;
    row(caption('reco.solver'), 'reco-solver', kept.solver, (v) => { kept.solver = v; }); row(caption('reco.comp'), 'reco-comp', kept.comp, (v) => { kept.comp = v; });
    list.forEach((v, i) => {
      const of = list.length > 1 ? ` ${i + 1}` : ''; v.url = kept.url.get(v.key) || ''; v.fps = kept.fps.get(v.key) || v.fps;
      row(caption('reco.video') + of, `reco-url-${i}`, v.url, (u) => { v.url = u; kept.url.set(v.key, u); }, 'url');
      if (v.solves.some(x => x.film)) row(caption('reco.fps') + of, `reco-fps-${i}`, v.fps || '', (r) => { const n = Number(r.replace(',', '.')); v.fps = n > 0 && n < 1000 ? n : 0; kept.fps.set(v.key, v.fps); }, 'decimal').placeholder = caption('reco.fps.ask');
    });
    const out = body.appendChild(el('textarea', 'input')), foot = body.appendChild(el('div', 'export-foot')), said = foot.appendChild(el('span', 'facts', unsure ? caption(unsure === 1 ? 'reco.unsure.one' : 'reco.unsure', { n: unsure }) : '')), ways = foot.appendChild(el('span', 'reco-ways'));
    out.id = 'reco-text'; out.rows = 9; out.readOnly = true; out.setAttribute('aria-label', caption('reco.title')); said.id = 'reco-said';
    function look() { out.value = text(list, kept); }
    const way = (id, word, title, write) => { const b = ways.appendChild(el('button', 'btn', caption(word))); b.type = 'button'; b.id = id; b.title = caption(title); b.addEventListener('click', async () => { let word_ = 'reco.copied'; try { await write(); } catch (e) { word_ = 'solves.copy.failed'; } b.textContent = caption(word_); setTimeout(() => { b.textContent = caption(word); }, 1600); }); };
    way('reco-copy', 'reco.copy', 'reco.copy.title', () => navigator.clipboard.writeText(out.value));
    way('reco-table', 'reco.table', 'reco.table.title', () => { const r = table(list, kept), as = (type, t) => new Blob([t], { type }); return typeof ClipboardItem === 'undefined' ? navigator.clipboard.writeText(tabs(r)) : navigator.clipboard.write([new ClipboardItem({ 'text/html': as('text/html', html(r)), 'text/plain': as('text/plain', tabs(r)) })]); });
    look(); dlg.showModal();
  }
  return { fits, link, timing, splits, videos, text, table, html, tabs, open };
})();
if (typeof module !== 'undefined' && module.exports) { Object.assign(globalThis, require('./critique.js'), { countMoves: require('./suggest.js').countMoves }); module.exports = { RecoExport }; }
