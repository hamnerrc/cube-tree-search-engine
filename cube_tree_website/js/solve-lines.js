/**
 * What the lines of a written solve offer beside their moves: the seconds of each step at the right edge, a scramble that leads to a step (the
 * number of its line), and the case behind the name of an alg.
 */
'use strict';

const SolveLines = (() => {
  const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim()));
  /** { scramble, hold }: brings a solved cube to where it stands before the turns from `from` on. to: Scrambles.to */
  async function lead(scramble, moves, from, to = Scrambles.to) {
    let turned = 0; while (turned < moves.length && /^[xyz]/.test(moves[turned])) turned++;
    if (from <= turned) return { scramble, hold: moves.slice(0, turned).join(' ') };
    const f = applyAlgorithm(applyAlgorithm(SOLVED_FACELETS, scramble), moves.slice(0, from).join(' '));
    const home = x => [0, 1, 2, 3, 4, 5].every(k => x[9 * k + 4] === SOLVED_FACELETS[9 * k + 4]), back = ROTATIONS.find(r => home(applyAlgorithm(f, r)));
    return { scramble: await to(applyAlgorithm(f, back)), hold: AlgTools.inverse(back.split(' ').filter(Boolean)).join(' ') };
  }
  /** a step as a question (ask.js): { scramble, hold, hand, method, label, moves }; the first step has the turns of the cube before it in its moves */
  async function question(scramble, moves, { from, to, label }, { hand, method }, lead_ = null) {
    const x = lead_ || await lead(scramble, moves, from), whole = x.scramble === scramble;
    return { ...x, ...(whole ? { hold: '' } : {}), hand, method, label, moves: moves.slice(whole ? 0 : from, to).join(' ') };
  }
  // an alg as it is written, without the turns of the top around it and which side it is held from
  const body = (toks) => { let a = 0, b = toks.length; while (a < b - 1 && /^[Uy]/.test(toks[a])) a++; while (b > a + 1 && /^[Uy]/.test(toks[b - 1])) b--; return toks.slice(a, b).join(' '); };
  /** the case a line's name stands for, and which of its algs the line has: { set, id, name, c, at (-1: none of them) }, or null */
  async function caseOf(label, toks, hand) {
    const S = SolveTime.setOf(label.toLowerCase(), AlgData.sets());
    if (!S) return null;
    const names = await AlgData.names(S.id), want = label.toLowerCase(), full = n => (n.toLowerCase().startsWith(`${S.name.toLowerCase()} `) ? n : `${S.name} ${n}`);
    for (const [k, l] of names.entries()) {
      const i = l.findIndex(x => full(x[1]).toLowerCase() === want);
      if (i < 0) continue;
      const c = (await AlgData.subset(S.id, k, hand))[i], text = body(toks), key = AlgTools.sameTurnsKey(toks.join(' ')), written = c.algs.findIndex(a => body(a.alg.split(' ')) === text);
      // (the same turns in another grip count when it is not listed as it is written)
      return { set: S, id: l[i][0], name: full(l[i][1]), c, at: written >= 0 ? written : c.algs.findIndex(a => AlgTools.sameTurnsKey(a.alg) === key) };
    }
    return null;
  }

  // ---- on the page
  let host = null, tools = null, pop = null, card = null, shownFor = '', html = '', spots = [], timer = 0, asked = 0;
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /** page: { box (the editor), input, solve(): { scramble, moves }, hand(), factor(), full(): the page shows all it has, copy(button, its word, text), alone(): there is no second way yet, another(line): begins one there, practice(question): it comes in the Trainer } */
  function bind(page) {
    host = page;
    tools = host.box.appendChild(el('div', 'line-tools'));
    tools.addEventListener('click', (e) => { const b = e.target.closest('.line-no'); if (b) menu(+b.dataset.i); });
    host.input.addEventListener('mousemove', (e) => { const s = spotAt(e.clientX, e.clientY); if (s) soon(s); else away(); });
    host.input.addEventListener('mouseleave', away);
    host.input.addEventListener('scroll', close, { passive: true });
    host.input.addEventListener('input', () => { close(); hide(); });
    // (a finger: the name is tapped)
    host.input.addEventListener('click', (e) => { const s = spotAt(e.clientX, e.clientY); if (s && matchMedia('(hover: none)').matches) show(s); else hide(); });
    host.input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.altKey) { const n = host.input.value.slice(0, host.input.selectionStart).split('\n').length - 1, i = spots.findIndex(s => n >= s.first && n <= s.last); if (i >= 0 && host.full()) { e.preventDefault(); e.stopImmediatePropagation(); menu(i); } } }, true);
    document.addEventListener('pointerdown', (e) => { if (pop && !pop.contains(e.target) && !e.target.closest('.line-no')) close(); if (card && !card.contains(e.target) && e.target !== host.input) hide(); });
  }
  /** groups: the steps of the text ({ first, last, label, from, to }), rectsOf(line), frame: the box they are measured in, times: SolveTime.of's answer or null */
  function layout(groups, rectsOf, frame, times, nameOf) {
    if (!host) return;
    const f = host.factor(), full = host.full(), moves = groups.length ? host.solve().moves : [];
    let out = '';
    spots = groups.map((g, i) => {
      const r = rectsOf(g.last);
      if (!r.length) return { first: g.first, last: g.last, rects: [] };
      if (full) {
        out += `<button type="button" class="line-no" data-i="${i}" tabindex="-1" style="top:${Math.round(r[0].top - frame.top)}px" title="${esc(caption('lines.to.title'))}" aria-label="${esc(caption('lines.to', { step: nameOf(g.label) }))}"></button>`;
        if (times) { const t = times.turns[i] * f, w = times.waits[i] * f; out += `<span class="line-secs" style="top:${Math.round(r[0].top - frame.top)}px" title="${esc(caption(w > 0.005 ? 'lines.secs.title' : 'lines.secs.seen', { turn: t.toFixed(2), wait: w.toFixed(2) }))}">${t.toFixed(2)}</span>`; }
      }
      return { ...g, name: nameOf(g.label), toks: moves.slice(g.from, g.to), rects: nameRects(g.last) };
    });
    // (made again only when something is different: a press must find its button)
    if (out !== html) { html = out; tools.innerHTML = out; }
  }
  // where the name of a step stands on the screen
  function nameRects(line) { const l = host.box.querySelectorAll('.editor-shadow .ln')[line], c = l && l.querySelector('.tok-comment'); return c ? [c] : []; }
  function spotAt(x, y) { return spots.find(s => s.rects.length && s.label && SolveTime.setOf(s.label.toLowerCase(), AlgData.sets()) && s.rects.some(c => [...c.getClientRects()].some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom))); }

  function close() { if (pop) pop.remove(); pop = null; }
  async function menu(i) {
    const s = spots[i];
    if (!s || !s.toks) return;
    const again = pop && +pop.dataset.i === i;
    close(); hide();
    if (again) return;
    const { scramble, moves } = host.solve(), mine = pop = el('div', 'line-pop');
    pop.dataset.i = i;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', caption('lines.to', { step: s.name }));
    pop.append(el('b', '', caption('lines.to', { step: s.name })), el('p', 'alg', '…'));
    pop.style.top = `${host.box.querySelectorAll('.editor-shadow .ln')[s.last].getBoundingClientRect().bottom - host.box.getBoundingClientRect().top + 4}px`;
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); host.input.focus(); } });
    host.box.append(pop);
    const to = await lead(scramble, moves, s.from);
    if (pop !== mine) return;
    pop.querySelector('.alg').textContent = to.scramble;
    if (to.hold) pop.append(el('p', 'dim', caption('train.thenHold', { hold: to.hold })));
    const copy = el('button', 'btn', 'Copy');
    copy.type = 'button';
    copy.addEventListener('click', () => host.copy(copy, 'Copy', to.scramble));
    const acts = pop.appendChild(el('div', 'line-acts'));
    acts.append(copy);
    // (an alg is no question)
    if (!SolveTime.setOf(s.label.toLowerCase(), AlgData.sets()) && s.toks.length) {
      // (made before the press: some browsers copy only what is there at once; the first step with the turns of the cube before it)
      const x = await question(scramble, moves, s, { hand: host.hand(), method: host.method() }, to), link = `${location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '')}train.html${await Ask.pack(x)}`;
      if (pop !== mine) return;
      const ask = el('button', 'btn line-ask', caption('ask.copy'));
      ask.type = 'button'; ask.title = caption('ask.copy.title');
      ask.addEventListener('click', () => host.copy(ask, caption('ask.copy'), link));
      acts.append(ask);
      const again = el('button', 'btn line-practice', caption('own.practice'));
      again.type = 'button'; again.title = caption('own.practice.title');
      again.addEventListener('click', () => { host.practice(x); again.textContent = caption('own.practice.done'); again.disabled = true; });
      acts.append(again);
    }
    if (host.alone()) {
      const way = el('button', 'btn line-way', caption('ways.start'));
      way.type = 'button'; way.title = caption('ways.start.title');
      way.addEventListener('click', () => { close(); host.another(s.first); });
      acts.append(way);
    }
    copy.focus({ preventScroll: true });
  }

  function soon(s) { clearTimeout(timer); if (card && shownFor === key(s)) return; timer = setTimeout(() => show(s), 220); }
  function away() { clearTimeout(timer); if (card) timer = setTimeout(hide, 260); }
  const key = s => `${s.label}|${s.toks.join(' ')}`;
  function hide() { clearTimeout(timer); asked++; if (card) card.remove(); card = null; shownFor = ''; }
  async function show(s) {
    const mine = ++asked, hand = host.hand();
    let x = null;
    try { [x] = await Promise.all([caseOf(s.label, s.toks, hand), typeof CaseDiagram === 'undefined' ? script('js/case-diagram.js?v=29971206') : null]); } catch (e) { return; }
    if (mine !== asked || !x) return;
    hide();
    shownFor = key(s);
    card = el('div', 'case-card');
    const pic = card.appendChild(el('canvas')), say = card.appendChild(el('div', 'case-card-text')), secs = a => `${(a.cs / 100 * host.factor(x.set.id)).toFixed(2)} s`, best = x.c.algs[0], S = x.set;
    (S.view === 'cube' ? CaseDiagram.cubeView : CaseDiagram.topView)(pic, S.side ? AlgTools.act([...x.c.state], [S.side]).join('') : x.c.state, { line: getComputedStyle(document.documentElement).getPropertyValue('--cube-line').trim() });
    if (S.view === 'cube') pic.className = 'slot';
    say.append(el('b', '', x.name));
    if (x.at >= 0) say.append(el('p', '', caption(x.at ? 'lines.case.rank' : 'lines.case.best', { n: x.at + 1, of: x.c.algs.length, t: secs(x.c.algs[x.at]) })));
    else say.append(el('p', '', caption('lines.case.other', { of: x.c.algs.length })));
    if (x.at !== 0 && best) { const p = el('p', '', caption('lines.case.first', { t: secs(best) })); p.append(el('span', 'alg', best.alg)); say.append(p); }
    const to = say.appendChild(el('a', '', caption('lines.case.open')));
    to.href = `algs.html#${x.id}`;
    card.addEventListener('mouseenter', () => clearTimeout(timer));
    card.addEventListener('mouseleave', away);
    document.body.append(card);
    const r = s.rects[0].getClientRects()[0], w = card.offsetWidth, h = card.offsetHeight;
    card.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8)) + scrollX}px`;
    card.style.top = `${(r.bottom + h + 8 < innerHeight ? r.bottom + 4 : Math.max(8, r.top - h - 4)) + scrollY}px`;
  }
  let loading = null;
  const script = src => loading || (loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { loading = null; no(new Error(src)); }; document.head.append(s); }));
  return { lead, question, caseOf, bind, layout, close };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveLines };
