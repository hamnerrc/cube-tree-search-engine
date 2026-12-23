/**
 * The algs page (algs.html).
 */
'use strict';

(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
  const VIEW_KEY = 'cubetree_algs_view';
  const NICKNAMES = { 'oll/oll-21': 'H', 'oll/oll-22': 'Pi', 'oll/oll-23': 'Headlights', 'oll/oll-24': 'Chameleon', 'oll/oll-25': 'Bowtie', 'oll/oll-26': 'Antisune', 'oll/oll-27': 'Sune' };
  const ALIASES = { 'oll/oll-21': 'h double headlights', 'oll/oll-22': 'pi bruno', 'oll/oll-23': 'headlights u', 'oll/oll-24': 't chameleon', 'oll/oll-25': 'l bowtie', 'oll/oll-26': 'antisune', 'oll/oll-27': 'sune' };

  let MAN = null;
  const NAMES = {};      // set -> per subset the cases' [id, name], once loaded
  const loadNames = async (set) => { if (!NAMES[set]) NAMES[set] = await AlgData.names(set); return NAMES[set]; };
  const loadAllNames = () => Promise.all(MAN.sets.map(s => loadNames(s.id)));
  let view = { set: 'oll', sub: {}, show: 'all' };
  let learnMode = false;
  let marks = { known: {}, learning: {}, main: {}, own: {}, sets: [] };

  // developer mode: algs.html?dev=1 turns it on in this browser, ?dev=0 off
  const DEV = (() => {
    try {
      const q = new URLSearchParams(location.search).get('dev');
      if (q !== null) localStorage.setItem('cubetree.dev', q === '1' ? '1' : '');
      return localStorage.getItem('cubetree.dev') === '1';
    } catch (e) { return false; }
  })();

  const profile = () => (cubeProfiles ? cubeProfiles.active() : null);
  function loadView() {
    // (the first time: a set of the solver's own method)
    const mine = mySets();
    if (mine.length && !mine.includes(view.set)) view.set = mine[0];
    try { Object.assign(view, JSON.parse(localStorage.getItem(profileKey(VIEW_KEY)) || '{}')); } catch (e) { /* defaults */ }
    if (!AlgData.set(view.set)) view.set = 'oll';
    if (!view.sub || typeof view.sub !== 'object') view.sub = {};
    if (!['all', 'learn', 'learning', 'known'].includes(view.show)) view.show = 'all';
  }
  function saveView() { try { localStorage.setItem(profileKey(VIEW_KEY), JSON.stringify({ set: view.set, sub: view.sub, show: view.show })); } catch (e) { /* blocked */ } }
  function readMarks() {
    const p = profile();
    const a = p ? cubeProfiles.algs(p.id) : { known: {}, learning: {}, main: {}, own: {} };
    marks = { ...a, sets: (p && p.answers && p.answers.knownSets) || [] };
  }
  const MARKS = [['known', 'Known'], ['learning', 'Learning'], ['', 'Not known']];
  const markOf = (set, id) => (marks.learning[id] ? 'learning' : marks.known[id] || marks.sets.includes(set) ? 'known' : '');
  const isKnown = (set, id) => markOf(set, id) === 'known';
  function setMark(set, ids, mark) {
    const p = profile();
    if (!p) return;
    if (!mark && marks.sets.includes(set)) {
      cubeProfiles.update(p.id, { answers: { knownSets: marks.sets.filter(s => s !== set) } });
      cubeProfiles.setMark(p.id, NAMES[set].flat().map(c => c[0]).filter(c => !marks.learning[c]), 'known');
    }
    cubeProfiles.setMark(p.id, ids, mark);
    readMarks();
  }

  const hand = () => Hand.key();
  const secs = (set, a) => Pace.text(AlgData.seconds(set, a, hand()), hand());
  // recognition + execution
  const split = (set, a) => { const rec = AlgData.rec(set, hand()), f = Pace.factor(hand()); return `${(rec * f).toFixed(2)} + ${(a.cs / 100 * f).toFixed(2)}`; };
  // the grip marks before each move; the other hand's are the mirrored alg's, sides swapped
  function gripsOf(alg) {
    if (!pref('fingertricks', false) || Hand.get() !== '2h' || typeof TimeModel === 'undefined') return null;
    const other = Hand.mirrored(), l = TimeModel.marks(other ? AlgTools.mirrorAlg(alg) : alg);
    return l && l.map(ms => ms.map(m => ({ glyph: m.glyph, left: (m.hand === 'L') !== other })));
  }
  // (as on the alg sheets: a right-hand mark touches its move, a left-hand one is followed by a space)
  const gripHtml = ms => (ms || []).map(m => `<span class="grip" title="${esc(caption(m.left ? 'algs.grip.left' : 'algs.grip.right', { face: { '↑': 'U', '↓': 'D' }[m.glyph] || 'F' }))}">${m.glyph}</span>${m.left ? ' ' : ''}`).join('');
  const joined = (toks, from, typed, grips) => toks.map((t, k) => gripHtml(grips && grips[from + k]) + (from + k < typed ? `<b>${esc(t)}</b>` : esc(t))).join(' ');
  function algHtml(a, typed = 0, tricks = false) {
    const toks = a.alg.split(' '), grips = tricks ? gripsOf(a.alg) : null;
    let at = 0;
    const body = pref('triggers', false)
      ? AlgTools.triggers(toks).map(([g, is]) => { const h = joined(g, at, typed, grips); at += g.length; return is ? `(${h})` : h; }).join(' ')
      : joined(toks, 0, typed, grips);
    return `${a.pre ? `<span class="auf">(${a.pre})</span> ` : ''}${body}${a.post ? ` <span class="auf">(${esc(a.post)})</span>` : ''}`;
  }
  // a case's algs with the ones the solver added, each where its cost ranks it
  function algsOf(id, c) {
    const own = marks.own[id];
    if (!own) return c.algs;
    const out = c.algs.slice(), h = hand();
    for (const o of own) {
      if (o.cost[h] === undefined || out.some(a => a.alg === o.alg)) continue;
      const at = out.findIndex(a => a.cost > o.cost[h]);
      out.splice(at < 0 ? out.length : at, 0, { alg: o.alg, pre: o.pre, post: o.post, cs: o.cs[h], cost: o.cost[h], src: [], stm: AlgData.stm(o.alg), own: true });
    }
    return out;
  }
  // cost of an alg in 1/100 s, as ranked
  const costOf = a => a.cost;
  const SORTS = { rank: ['Our ranking', null], time: ['Time', (a, b) => a.cs - b.cs], moves: ['Moves', (a, b) => a.stm - b.stm], az: ['A to Z', (a, b) => (a.alg < b.alg ? -1 : 1)] };
  const mainsOf = id => marks.main[id] || [];
  // the solver's algs first, then as sorted
  function ordered(id, c, sort = 'rank') {
    const main = mainsOf(id), all = Moves.order(algsOf(id, c), costOf), by = (SORTS[sort] || SORTS.rank)[1], list = by ? all.slice().sort(by) : all;
    return main.length ? [...list.filter(a => main.includes(a.alg)), ...list.filter(a => !main.includes(a.alg))] : list;
  }
  function sourceText(a) {
    if (a.own) return caption('algs.own.tag');
    if (!DEV) return '';
    const s = AlgData.sources(a);
    if (!s.length) return 'generated';
    return s.length > 1 ? `${s[0]} +${s.length - 1}` : s[0];
  }
  const caseTitle = (set, name) => { const n = AlgData.set(set).name; return name.toLowerCase().startsWith(n.toLowerCase()) ? name : `${n} ${name}`; };

  // set menu
  // the sets of the profile's method, for the hand in use
  function mySets() {
    const p = profile(), m = p && p.answers && p.answers.method && methodById(p.answers.method[Hand.get()]);
    return m ? m.sets : [];
  }
  function renderMenu() {
    const box = $('set-tabs');
    if (!box.children.length) {
      let list = null, menu = null;
      const mine = mySets();
      const order = [...MAN.sets.filter(s => mine.includes(s.id)).sort((a, b) => mine.indexOf(a.id) - mine.indexOf(b.id)).map(s => ({ ...s, menu: 'My method' })), ...MAN.sets.filter(s => !mine.includes(s.id))];
      for (const s of order) {
        if (s.menu !== menu) { menu = s.menu; box.appendChild(el('h3', 'menu-head', menu)); list = box.appendChild(el('ul', 'set-list')); }
        const b = el('button', 'set-item');
        b.type = 'button';
        b.dataset.set = s.id;
        b.title = s.title;
        b.append(el('span', 'set-name', s.name), el('span', 'set-count'));
        b.addEventListener('click', () => { $('alg-search').value = ''; setHash(s.id); openSet(s.id); });
        list.appendChild(el('li')).appendChild(b);
      }
      // the simple page starts with the sets of the method alone
      if (mine.length && simpleLook(profile()) && mine.includes(view.set)) {
        const rest = [...box.children].slice(2), all = el('button', 'link-btn all-sets', caption('algs.allSets'));
        for (const x of rest) x.hidden = true;
        all.type = 'button';
        all.addEventListener('click', () => { for (const x of rest) x.hidden = false; all.remove(); });
        box.appendChild(all);
      }
    }
    box.querySelectorAll('.set-item').forEach((b) => {
      const s = AlgData.set(b.dataset.set), n = knownCount(s.id);
      if (b.dataset.set === view.set) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      b.lastChild.textContent = n ? `${n}/${s.n}` : String(s.n);
    });
  }
  function knownCount(set) {
    if (marks.sets.includes(set)) return AlgData.set(set).n;
    if (!NAMES[set] || !Object.keys(marks.known).length) return 0;
    let n = 0;
    for (const sub of NAMES[set]) for (const c of sub) if (marks.known[c[0]]) n++;
    return n;
  }
  function openSet(set) {
    view.set = set;
    saveView();
    updateSearch();
  }

  // pictures, drawn when they scroll into view
  const jobs = new Map();
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      observer.unobserve(e.target);
      const job = jobs.get(e.target);
      jobs.delete(e.target);
      if (job) queueDraw(job);
    }
  }, { rootMargin: '200px' });
  let drawing = [];
  function queueDraw(job) {
    drawing.push(job);
    if (drawing.length === 1) requestAnimationFrame(drawSome);
  }
  function drawSome() {
    const until = performance.now() + 6;
    while (drawing.length && performance.now() < until) drawing.shift()();
    if (drawing.length) requestAnimationFrame(drawSome);
  }
  let colours = null;
  function picture(canvas, set, state, kind = AlgData.set(set).view) {
    colours = colours || { line: cssVar('--cube-line'), body: cssVar('--field') };
    jobs.set(canvas, () => (kind === 'cube' ? CaseDiagram.cubeView : CaseDiagram.topView)(canvas, state, colours));
    observer.observe(canvas);
  }
  function resetPictures() { observer.disconnect(); jobs.clear(); drawing = drawing.slice(0, 0); }

  // case tiles
  let paint = null;
  const TILE = (() => {
    const t = el('button', 'case-tile');
    t.type = 'button';
    t.innerHTML = '<canvas aria-hidden="true"></canvas><span class="case-name"></span><span class="case-time"></span><span class="marks"><i class="m-known" title="known">✓</i><i class="m-learning" title="learning">●</i><i class="m-main" title="your main alg">★</i></span>';
    return t;
  })();
  function tile(set, k, i, c, withSet = false) {
    const [id, name] = NAMES[set][k][i];
    const S = AlgData.set(set);
    const b = TILE.cloneNode(true), mark = markOf(set, id), [canvas, label, time] = b.children;
    if (S.view === 'cube') b.classList.add('slot');
    paintMark(b, mark);
    if (marks.main[id]) b.classList.add('has-main');
    b.dataset.set = set;
    b.dataset.k = k;
    b.dataset.i = i;
    label.textContent = withSet ? caseTitle(set, name) : name;
    if (NICKNAMES[id]) label.after(el('span', 'case-nick', NICKNAMES[id]));
    b.setAttribute('aria-label', `${label.textContent}${mark ? `, ${mark}` : ''}`);
    const fill = (x) => { const a = marks.main[id] || Moves.any() ? ordered(id, x)[0] : x.top; time.textContent = a ? secs(set, a) : ''; picture(canvas, set, x.state); };
    if (c) fill(c); else AlgData.subset(set, k, hand()).then(cs => fill(cs[i]), () => null);
    return b;
  }
  const tileOf = t => (t.closest ? t.closest('.case-tile') : null);
  const place = b => ({ set: b.dataset.set, k: +b.dataset.k, i: +b.dataset.i });
  function paintMark(b, mark) { b.classList.toggle('known', mark === 'known'); b.classList.toggle('in-progress', mark === 'learning'); }
  let brush = 'known';
  function flip(b, mark) {
    const { set, k, i } = place(b), id = NAMES[set][k][i][0];
    if (markOf(set, id) === mark) return;
    setMark(set, [id], mark);
    paintMark(b, mark);
    renderProgress();
    renderMenu();
  }
  // a second tap takes the mark away
  const strokeOn = (b) => { const { set, k, i } = place(b); return markOf(set, NAMES[set][k][i][0]) === brush ? '' : brush; };
  function bindGrid() {
    const grid = $('case-grid');
    grid.addEventListener('click', (e) => { const b = tileOf(e.target); if (b && !learnMode) { const p = place(b); openCase(p.set, p.k, p.i); } });
    grid.addEventListener('pointerdown', (e) => { const b = tileOf(e.target); if (!b || !learnMode) return; e.preventDefault(); paint = { mark: strokeOn(b) }; flip(b, paint.mark); });
    grid.addEventListener('pointerover', (e) => {
      const b = tileOf(e.target);
      if (!b) { hideCard(); return; }
      if (learnMode) { if (paint && e.buttons) flip(b, paint.mark); } else if (e.pointerType === 'mouse') showCard(b);
    });
    grid.addEventListener('pointerleave', hideCard);
    grid.addEventListener('focusin', (e) => { const b = tileOf(e.target); if (b && !learnMode && b.matches(':focus-visible')) showCard(b); });
    grid.addEventListener('focusout', hideCard);
    grid.addEventListener('keydown', (e) => { const b = tileOf(e.target); if (b && learnMode && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(b, strokeOn(b)); } });
    document.addEventListener('pointerup', () => { paint = null; });
  }

  function showCard(anchor) {
    const card = $('case-card');
    const { set, k, i } = place(anchor), cs = AlgData.loaded(set, k, hand());
    if (!cs || !cs[i].algs.length) { card.hidden = true; return; }
    const [id, name] = NAMES[set][k][i], all = ordered(id, cs[i]), a = all[0], n = all.length - 1;
    card.innerHTML = `<div class="card-head"><span>${esc(caseTitle(set, name))}</span>${mainsOf(id).includes(a.alg) ? `<span class="card-tag">${esc(caption('algs.main'))}</span>` : ''}</div>`
      + `<div class="alg">${algHtml(a)}</div><div class="card-meta"><span>${esc(sourceText(a))}</span><span>${secs(set, a)} · ${a.stm} STM</span></div>`
      + (n ? `<div class="card-more">${esc(caption('algs.card.more', { n }))}</div>` : '');
    card.hidden = false;
    const r = anchor.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 24);
    card.style.width = `${w}px`;
    const h = card.offsetHeight, below = r.bottom + 8 + h < window.innerHeight;
    card.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2))}px`;
    card.style.top = `${below ? r.bottom + 8 : Math.max(8, r.top - h - 8)}px`;
  }
  function hideCard() { $('case-card').hidden = true; }

  // one set
  const message = (key) => { $('case-grid').innerHTML = `<p class="grid-empty">${esc(caption(key))}</p>`; };
  function currentSubs() {
    const S = AlgData.set(view.set), sub = view.sub[S.id];
    const k = S.subs.findIndex(x => x[0] === sub);
    if (k >= 0) return [k];
    return S.whole ? S.subs.map((_, i) => i) : [0];
  }
  function renderChips() {
    const S = AlgData.set(view.set), box = $('group-chips'), now = currentSubs();
    box.innerHTML = '';
    if (S.subs.length < 2) return;
    const add = (value, label, pic) => {
      const b = el('button', 'slot-chip', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(value === '' ? now.length > 1 : now.length === 1 && S.subs[now[0]][0] === value));
      if (pic) {
        const canvas = el('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        b.classList.add('pair-chip');
        b.prepend(canvas);
        picture(canvas, S.id, pic);
      }
      b.addEventListener('click', () => { view.sub[S.id] = value; saveView(); renderSet(); });
      box.appendChild(b);
    };
    if (S.whole) add('', caption('algs.group.all'));
    for (const [file, label, , pic] of S.subs) add(file, label, pic);
  }
  function renderProgress() {
    const S = AlgData.set(view.set), n = knownCount(S.id), full = Math.round(16 * n / S.n);
    $('progress').innerHTML = `<span class="slots" aria-hidden="true">${Array.from({ length: 16 }, (_, k) => `<i class="${k < full ? 'on' : ''}"></i>`).join('')}</span><span class="count">${esc(caption('algs.progress', { known: n, total: S.n }))}</span>`;
  }
  async function renderDev() {
    const box = $('dev-note');
    box.hidden = !DEV;
    if (!DEV) return;
    try {
      const d = (await AlgData.getJSON('dev.json'))[view.set];
      box.textContent = `dev: the generator's alg is best in ${['2h', 'oh'].map(h => `${(100 * d[h].gen / d[h].cases).toFixed(1)}% (${h.toUpperCase()})`).join(', ')} of ${d['2h'].cases} cases`;
    } catch (e) { box.textContent = 'dev: no dev.json here (tools/export-site.js writes it)'; }
  }
  let turn = 0;
  async function renderSet() {
    const mine = ++turn, S = AlgData.set(view.set), h = hand();
    $('match-list').hidden = true;
    $('search-note').textContent = '';
    const grid = $('case-grid');
    grid.hidden = false;
    $('grid-tools').hidden = false;
    hideCard();
    resetPictures();
    $('set-name').textContent = S.name;
    const note = `algs.subset.${S.id}`;
    $('set-title').textContent = CAPTIONS[note] ? caption(note) : `${S.title}.`;
    $('subset-note').textContent = '';
    renderMenu();
    renderChips();
    renderDev();
    document.querySelectorAll('#grid-tools [data-show]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.show === view.show)));
    const ks = currentSubs();
    if (!ks.every(k => AlgData.loaded(S.id, k, h))) message('algs.loading');
    let lists;
    try { [lists] = await Promise.all([Promise.all(ks.map(k => AlgData.subset(S.id, k, h))), loadNames(S.id)]); } catch (e) { if (mine === turn) message('algs.loadFailed'); return; }
    if (mine !== turn) return;
    renderProgress();
    const items = [];
    let sum = 0, n = 0;
    ks.forEach((k, x) => lists[x].forEach((c, i) => {
      const best = Moves.any() ? ordered(NAMES[S.id][k][i][0], c)[0] : c.top;
      if (best) { sum += AlgData.seconds(S.id, best, h); n++; }
      const mark = markOf(S.id, NAMES[S.id][k][i][0]);
      if (view.show === 'all' || mark === (view.show === 'learn' ? '' : view.show)) items.push({ k, i, c, head: [ks.length > 1 ? S.subs[k][1] : '', c.sub].filter(Boolean).join(' · ') });
    }));
    if (n) $('subset-note').textContent = caption('algs.step', { t: (sum / n * Pace.factor(hand())).toFixed(2) });
    grid.innerHTML = '';
    if (!items.length) { message(view.show === 'learn' ? 'algs.allKnown' : view.show === 'learning' ? 'algs.noneLearning' : 'algs.noneKnown'); return; }
    let at = 0, last = '';
    // a slice per frame, so that a big set never holds the page up
    const add = () => {
      if (mine !== turn) return;
      const frag = document.createDocumentFragment();
      for (const until = performance.now() + 7; at < items.length && (at % 12 || performance.now() < until); at++) {
        const x = items[at];
        if (x.head !== last) { frag.appendChild(el('h3', 'grid-group', x.head)); last = x.head; }
        frag.appendChild(tile(S.id, x.k, x.i, x.c));
      }
      grid.appendChild(frag);
      if (at < items.length) requestAnimationFrame(add);
    };
    add();
    performance.mark('algs-set-shown');
  }

  // search: by case name here, by moves in the worker
  let matches = [], active = -1, typedNow = null, worker = null, asked = 0;
  function searchView() {
    turn++;
    $('grid-tools').hidden = true;
    for (const id of ['group-chips', 'progress', 'subset-note', 'set-title']) $(id).textContent = '';
    $('dev-note').hidden = true;
    $('set-name').textContent = caption('algs.searchTab');
    resetPictures();
    hideCard();
  }
  let WORDS = null;
  // the word index of 15,000 cases, built in slices
  async function words() {
    if (WORDS) return WORDS;
    const out = [];
    let until = performance.now() + 10;
    for (const [si, S] of MAN.sets.entries()) {
      for (const [k, sub] of (NAMES[S.id] || []).entries()) {
        sub.forEach(([id, name], i) => out.push({ set: S.id, si, k, i, w: `${S.name} ${name} ${S.subs[k][1]} ${ALIASES[id] || ''} ${S.id === 'pll' ? 'perm' : ''}`.toLowerCase().split(/[^a-z0-9+-]+/).filter(Boolean) }));
        if (performance.now() > until) { await new Promise(r => setTimeout(r)); until = performance.now() + 10; }
      }
    }
    WORDS = out;
    return WORDS;
  }
  async function renderNames(typed) {
    const mine = ++asked;
    searchView();
    await loadAllNames().catch(() => null);
    const index = await words();
    if (mine !== asked) return;
    $('match-list').hidden = true;
    const grid = $('case-grid');
    grid.hidden = false;
    grid.innerHTML = '';
    const hits = [];
    for (const x of index) {
      let exact = 0;
      if (typed.every((w) => { if (x.w.includes(w)) { exact++; return true; } return x.w.some(y => y.startsWith(w)); })) hits.push({ x, exact });
    }
    hits.sort((a, b) => b.exact - a.exact || a.x.si - b.x.si || a.x.k - b.x.k || a.x.i - b.x.i);
    for (const { x } of hits.slice(0, 60)) grid.appendChild(tile(x.set, x.k, x.i, null, true));
    if (!hits.length) message('algs.empty');
  }
  const isPartial = t => Object.keys(MOVE_TABLE_KEYS).some(m => m.startsWith(t));
  const MOVE_TABLE_KEYS = Object.fromEntries([...'URFDLBurfdlbMESxyz'].flatMap(f => [f, `${f}'`, `${f}2`]).map(m => [m, 1]));
  function parseMoves(text) {
    const raw = text.trim();
    if (!raw) return null;
    const toks = raw.replace(/[’`]/g, "'").split(/\s+/).map(t => t.replace(/^([URFDLB])w/, (_, f) => f.toLowerCase()).replace(/2'$/, '2'));
    const partial = /\s$/.test(text) ? '' : toks.pop();
    if (!toks.every(t => MOVE_TABLE_KEYS[t]) || (partial && !isPartial(partial))) return null;
    if (!toks.length && /^[a-z]$/.test(partial) && !/[rludfbmesxyz]/.test(partial)) return null;
    return { done: toks, partial };
  }
  function askWorker(typed) {
    if (!worker) {
      worker = new Worker('js/alg-search-worker.js?v=29967055');
      worker.onmessage = (e) => {
        if (e.data.id !== asked || !typedNow) return;
        showMatches(e.data);
      };
    }
    worker.postMessage({ id: ++asked, ...typed, hand: hand() });
  }
  async function showMatches({ rows, solves, total, complete }) {
    const mine = asked;
    const got = await Promise.all(rows.map(async (r) => {
      await loadNames(r.set);
      const c = (await AlgData.subset(r.set, r.k, hand()))[r.i];
      return { ...r, c, a: c.algs.find(x => x.alg === r.alg) };
    })).catch(() => []);
    await Promise.all(solves.map(s => loadNames(s.set))).catch(() => null);
    if (mine !== asked || !typedNow) return;
    const keep = active >= 0 && matches[active] ? matches[active].alg : null;
    matches = got;
    active = keep ? matches.findIndex(m => m.alg === keep) : -1;
    renderMatches(complete);
    const note = $('search-note');
    note.textContent = '';
    if (solves.length) {
      note.append(`${caption('algs.note.solves')} `);
      solves.forEach((s, x) => {
        const b = el('button', 'link-btn', caseTitle(s.set, NAMES[s.set][s.k][s.i][1]));
        b.type = 'button';
        b.addEventListener('click', () => openCase(s.set, s.k, s.i));
        if (x) note.append(' · ');
        note.append(b);
      });
    } else if (complete && !rows.length && typedNow.done.length > 5) note.textContent = caption('algs.note.none');
    else if (total > rows.length) note.textContent = caption('algs.matches', { shown: rows.length, total });
    renderGhost();
  }
  function renderMatches(complete = true) {
    const list = $('match-list');
    list.innerHTML = '';
    resetPictures();
    matches.forEach((m, x) => {
      const row = el('button', `match-row${x === active ? ' active' : ''}`);
      row.type = 'button';
      const canvas = el('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const text = el('span', 'match-text');
      text.innerHTML = `<span class="case-name">${esc(caseTitle(m.set, NAMES[m.set][m.k][m.i][1]))}</span><span class="alg">${algHtml(m.a, typedNow.done.length)}</span>`;
      row.append(canvas, text, el('span', 'match-time', secs(m.set, m.a)));
      row.addEventListener('click', () => openCase(m.set, m.k, m.i, m.alg));
      list.appendChild(row);
      picture(canvas, m.set, m.c.state);
    });
    if (!matches.length) list.textContent = caption(complete ? 'algs.noMatch' : 'algs.loading');
  }
  function renderGhost() {
    const input = $('alg-search'), text = input.value;
    let ghost = '';
    const m = typedNow && matches[Math.max(0, active)];
    if (m && document.activeElement === input && input.selectionStart === text.length) {
      const toks = m.alg.split(' '), n = typedNow.done.length;
      if (typedNow.done.every((t, x) => toks[x] === t) && (!typedNow.partial || (toks[n] || '').startsWith(typedNow.partial))) {
        const rest = toks.slice(n);
        ghost = typedNow.partial ? rest[0].slice(typedNow.partial.length) + (rest.length > 1 ? ` ${rest.slice(1).join(' ')}` : '') : (text && !/\s$/.test(text) ? ' ' : '') + rest.join(' ');
      }
    }
    $('search-shadow').innerHTML = text || ghost
      ? `<span class="typed">${esc(text)}</span><span class="ghost">${esc(ghost)}</span>${ghost ? '<span class="ghost-key">tab</span>' : ''}`
      : `<span class="ghost">${esc(caption('algs.search.placeholder'))}</span>`;
  }
  function updateSearch() {
    const text = $('alg-search').value;
    typedNow = parseMoves(text);
    active = -1;
    if (typedNow) {
      searchView();
      $('case-grid').hidden = true;
      $('match-list').hidden = false;
      if (!matches.length) $('match-list').textContent = caption('algs.loading');
      askWorker(typedNow);
    } else {
      matches = [];
      asked++;
      $('search-note').textContent = '';
      const w = text.toLowerCase().split(/[^a-z0-9+-]+/).filter(Boolean);
      if (w.length) renderNames(w); else renderSet();
    }
    renderGhost();
  }
  function bindSearch() {
    const input = $('alg-search');
    input.addEventListener('input', updateSearch);
    for (const ev of ['focus', 'blur', 'click', 'keyup', 'select']) input.addEventListener(ev, renderGhost);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey && typedNow && matches.length) {
        e.preventDefault();
        input.value = `${matches[Math.max(0, active)].alg} `;
        input.selectionStart = input.selectionEnd = input.value.length;
        updateSearch();
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && matches.length) {
        e.preventDefault();
        active = e.key === 'ArrowDown' ? (active + 1) % matches.length : (active <= 0 ? matches.length : active) - 1;
        renderMatches();
        renderGhost();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const m = typedNow && matches[Math.max(0, active)];
        if (m) openCase(m.set, m.k, m.i, m.alg);
        else { const b = $('case-grid').querySelector('.case-tile'); if (b) { const p = place(b); openCase(p.set, p.k, p.i); } }
      } else if (e.key === 'Escape') { input.value = ''; updateSearch(); }
    });
  }
  // (the marks are two-handed)
  function syncTricks() {
    const two = Hand.get() === '2h';
    $('fingertricks-row').hidden = !two;
    $('grip-key').hidden = !two || !pref('fingertricks', false);
    if (two && pref('fingertricks', false) && typeof TimeModel === 'undefined') script('js/time-model.js?v=29967055').then(() => { if (shown) renderAlgs(); }, () => {});
  }
  function bindTools() {
    document.querySelectorAll('#grid-tools [data-show]').forEach(b => b.addEventListener('click', () => { view.show = b.dataset.show; saveView(); renderSet(); }));
    const learn = $('learn-mode');
    learn.textContent = caption('algs.learn.button');
    learn.addEventListener('click', () => {
      learnMode = !learnMode;
      learn.setAttribute('aria-pressed', String(learnMode));
      document.body.classList.toggle('learning', learnMode);
      $('learn-hint').hidden = !learnMode;
      hideCard();
    });
    $('learn-hint').append(markButtons(() => brush, (m) => { brush = m; }), el('span', '', caption('algs.learn.hint')));
    const triggers = $('triggers');
    triggers.checked = pref('triggers', false);
    triggers.addEventListener('change', () => { setPref('triggers', triggers.checked); if (shown) renderAlgs(); if (typedNow) renderMatches(); });
    const tricks = $('fingertricks');
    tricks.checked = pref('fingertricks', false);
    tricks.addEventListener('change', () => { setPref('fingertricks', tricks.checked); syncTricks(); if (shown) renderAlgs(); });
    syncTricks();
    const sort = $('alg-sort');
    for (const [v, [name]] of Object.entries(SORTS)) sort.add(new Option(name, v));
    sort.value = SORTS[pref('algSort', 'rank')] ? pref('algSort', 'rank') : 'rank';
    sort.addEventListener('change', () => { setPref('algSort', sort.value); if (shown) renderAlgs(); });
    bindExport();
  }

  // case dialog
  let cube = null, player = null, shown = null, holdTimer = 0;
  const HOLD_MS = 700;
  function setPref(key, value) { const p = profile(); if (p) cubeProfiles.update(p.id, { prefs: { [key]: value } }); }
  // Known | Learning | Not known
  function markButtons(get, set) {
    const box = el('span', 'seg mark-buttons');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'mark');
    const draw = () => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(MARKS[i][0] === get())));
    for (const [m, label] of MARKS) {
      const b = box.appendChild(el('button', 'chip', label));
      b.type = 'button';
      b.dataset.mark = m;
      b.addEventListener('click', () => { set(m); draw(); });
    }
    draw();
    return box;
  }
  function pref(key, fallback) { const p = profile(); return p && p.prefs && p.prefs[key] !== undefined ? p.prefs[key] : fallback; }
  function caseCube() {
    if (cube) return cube;
    cube = new PixelCube($('case-cube'), { resolution: 'smooth' });
    cube.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: true, shadow: cssVar('--shadow') || undefined });
    player = new CubePlayer(cube, () => {});
    player.speed = Number(pref('animSpeed', 1)) || 1;
    player.animated = Number(pref('animSpeed', 1)) > 0;
    return cube;
  }
  function showAlg(a, play = false) {
    shown.alg = a.alg;
    caseCube();
    clearTimeout(holdTimer);
    player.pause();
    player.setSequence([a.pre, a.alg, a.post].join(' ').split(' ').filter(Boolean), [], 0, CaseDiagram.toColours(shown.c.state), { instant: true });
    if (play) holdTimer = setTimeout(() => { if (shown && shown.alg === a.alg && $('case-dialog').open) player.play(); }, HOLD_MS);
    [...$('alg-list').children].forEach(li => li.classList.toggle('active', li.dataset.alg === a.alg));
  }
  // alternate executions of the same turns go under the best ranked of them
  function byTurns(list) {
    const seen = new Map();
    for (const a of list) {
      const key = AlgTools.sameTurnsKey(a.alg);
      if (seen.has(key)) seen.get(key).push(a); else seen.set(key, [a]);
    }
    return [...seen.values()];
  }
  // the solver's algs first, then by the best execution of each, as sorted
  function grouped(id, c, sort) {
    const main = mainsOf(id), by = (SORTS[sort] || SORTS.rank)[1], groups = byTurns(Moves.order(algsOf(id, c), costOf));
    if (by) groups.sort((x, y) => by(x[0], y[0]));
    const mine = g => g.some(a => main.includes(a.alg));
    return main.length ? [...groups.filter(mine), ...groups.filter(g => !mine(g))] : groups;
  }
  // where an alg ranks among a case's different ones
  function rankOf(alg) {
    const groups = byTurns(algsOf(shown.id, shown.c));
    return { n: groups.findIndex(g => g.some(a => a.alg === alg)) + 1, total: groups.length };
  }
  function renderAlgs() {
    const { set, id, c } = shown, list = $('alg-list'), main = mainsOf(id);
    list.innerHTML = '';
    $('case-mark').replaceChildren(markButtons(() => markOf(set, id), m => setMark(set, [id], m)));
    const rows = grouped(id, c, $('alg-sort').value).flatMap((g) => { const open = shown.open.has(g[0].alg) || g.slice(1).some(a => a.alg === shown.alg || a.own || main.includes(a.alg)); return [[g[0], g.length - 1, open], ...(open ? g.slice(1).map(a => [a, -1]) : [])]; });
    for (const [a, more, open] of rows) {
      const li = el('li', `alg-move${main.includes(a.alg) ? ' main' : ''}${more < 0 ? ' sub' : ''}${Moves.allowed(a.alg) ? '' : ' never'}${a.alg === shown.alg ? ' active' : ''}`);
      li.dataset.alg = a.alg;
      li.tabIndex = 0;
      li.innerHTML = `<span class="alg">${algHtml(a, 0, true)}</span><span class="src" title="${DEV ? esc(AlgData.sources(a).join(', ')) : ''}">${esc(main.includes(a.alg) ? caption('algs.main') : sourceText(a))}</span>`
        + `<span class="time" title="${caption('algs.time.title')}"><small>${split(set, a)}</small>${secs(set, a)}</span><span class="stm">${a.stm}</span>`;
      if (more > 0) {
        const b = el('button', 'link-btn grips', caption(open ? 'algs.grips.hide' : more > 1 ? 'algs.grips' : 'algs.grips.one', { n: more }));
        b.type = 'button';
        b.addEventListener('click', (e) => { e.stopPropagation(); if (open) shown.open.delete(a.alg); else shown.open.add(a.alg); if (open) shown.alg = a.alg; renderAlgs(); });
        li.children[1].append(b);
      }
      const tools = el('span', 'alg-tools');
      const star = el('button', 'btn quiet star', '★');
      star.type = 'button';
      star.title = caption(main.includes(a.alg) ? 'algs.main.clear' : main.length ? 'algs.main.add' : 'algs.main.set');
      star.setAttribute('aria-label', star.title);
      star.setAttribute('aria-pressed', String(main.includes(a.alg)));
      star.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = profile();
        if (!p) return;
        cubeProfiles.setMainAlg(p.id, id, a.alg, !main.includes(a.alg));
        readMarks();
        renderAlgs();
        showAlg(a);
        renderMenu();
      });
      const copy = el('button', 'btn quiet copy', 'Copy');
      copy.type = 'button';
      copy.addEventListener('click', async (e) => {
        e.stopPropagation();
        try { await navigator.clipboard.writeText([a.pre, a.alg, a.post].filter(Boolean).join(' ')); copy.textContent = 'Copied'; } catch (err) { copy.textContent = 'Failed'; }
        setTimeout(() => { copy.textContent = 'Copy'; }, 1200);
      });
      tools.append(star, copy);
      if (a.own) {
        const x = el('button', 'btn quiet', '×');
        x.type = 'button';
        x.title = caption('algs.own.remove');
        x.setAttribute('aria-label', x.title);
        x.addEventListener('click', (e) => { e.stopPropagation(); removeOwn(a.alg); });
        tools.append(x);
      }
      li.appendChild(tools);
      li.addEventListener('click', () => showAlg(a, true));
      li.addEventListener('keydown', (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showAlg(a, true); } });
      list.appendChild(li);
    }
  }
  async function openCase(set, k, i, alg = null) {
    let c;
    try { c = (await AlgData.subset(set, k, hand()))[i]; await loadNames(set); } catch (e) { return; }
    const [id, name] = NAMES[set][k][i], S = AlgData.set(set);
    shown = { set, k, i, id, c, alg, open: new Set() };
    $('own-note').textContent = '';
    $('own-alg').value = '';
    await refreshOwn(id, set);
    if (!shown || shown.c !== c) return;
    hideCard();
    $('case-title').textContent = caseTitle(set, name) + (NICKNAMES[id] ? ` · ${NICKNAMES[id]}` : '');
    $('case-sub').textContent = [S.subs[k][1], c.sub, caption(c.proven ? 'algs.proven' : 'algs.notProven')].filter(Boolean).join(' · ');
    $('case-sub').title = caption(c.proven ? 'algs.proven.title' : 'algs.notProven.title');
    renderAlgs();
    const dlg = $('case-dialog');
    if (!dlg.open) dlg.showModal();
    caseCube().resize();
    if (algsOf(id, c).length) showAlg(algsOf(id, c).find(a => a.alg === alg) || ordered(id, c)[0]);
    setHash(`${set}/${id.split('/')[1]}`);
  }
  function bindDialog() {
    const dlg = $('case-dialog');
    $('case-close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => {
      const r = dlg.getBoundingClientRect();
      if (e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dlg.close();
    });
    dlg.addEventListener('close', () => {
      clearTimeout(holdTimer);
      if (player) player.pause();
      setHash(view.set);
      // the marks may have changed under the tiles
      document.querySelectorAll('#case-grid .case-tile').forEach((b) => { const { set, k, i } = place(b), id = NAMES[set][k][i][0]; paintMark(b, markOf(set, id)); b.classList.toggle('has-main', !!marks.main[id]); });
      if (!$('alg-search').value) renderProgress();
      renderMenu();
    });
    const go = f => () => { clearTimeout(holdTimer); if (player) f(); };
    $('case-reset').addEventListener('click', go(() => player.seek(0, false)));
    $('case-back').addEventListener('click', go(() => player.step(-1)));
    $('case-fwd').addEventListener('click', go(() => player.step(1)));
    $('case-play').addEventListener('click', go(() => {
      const a = shown && algsOf(shown.id, shown.c).find(x => x.alg === shown.alg);
      if (!player.playing && player.pos >= player.length && a) showAlg(a, true); else player.play();
    }));
    $('own-form').addEventListener('submit', (e) => { e.preventDefault(); addOwn($('own-alg').value); });
    let drag = null;
    const stage = $('case-stage');
    stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', (e) => { if (!drag || !cube) return; cube.orbit((e.clientX - drag.x) * 0.01, (e.clientY - drag.y) * 0.01); drag = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('pointerup', () => { drag = null; });
    stage.addEventListener('dblclick', () => cube && cube.resetView());
  }

  // a solver's own alg: checked on the case, then timed and ranked like the others
  const scripts = {};
  const script = src => scripts[src] || (scripts[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; no(new Error(src)); }; document.head.appendChild(s); }));
  // (2: also timed for the other hand)
  const modelId = () => `2 ${MAN.models['2h']} ${MAN.models.oh}`;
  async function scored(set, o) {
    await script('js/time-model.js?v=29967055');
    const out = { alg: o.alg, pre: o.pre, post: o.post, cs: {}, cost: {}, v: modelId() };
    for (const h of ['2h', 'oh', '2hm', 'ohm']) {
      const M = TimeModel.model(h.slice(0, 2)), S = M.forSet(set.toUpperCase()), own = h[2] ? AlgTools.mirrorAlg(o.alg) : o.alg;
      // (one-handed, R3 is timed as R')
      const alg = h[0] === 'o' ? own.split(' ').map(AlgTools.short).join(' ') : own;
      const t = Math.round(100 * M.M_ALL * S.time(alg)), c = Math.round(100 * M.M_ALL * S.score(alg));
      if (Number.isFinite(t) && Number.isFinite(c)) { out.cs[h] = t; out.cost[h] = c; }
    }
    return out;
  }
  // timed again when the model has changed
  async function refreshOwn(id, set) {
    const own = marks.own[id], p = profile();
    if (!own || !p || own.every(o => o.v === modelId())) return;
    try { cubeProfiles.setOwnAlgs(p.id, id, await Promise.all(own.map(o => scored(set, o)))); readMarks(); } catch (e) { /* the old times */ }
  }
  const finished = {};
  // (for the other hand: the mirrored alg on the mirrored case)
  async function fits(set, state, toks) {
    if (!Hand.mirrored()) return fitsRight(set, state, toks);
    const f = await fitsRight(set, AlgTools.mirrorState(state), AlgTools.mirrorAlg(toks.join(' ')).split(' '));
    return f && { pre: AlgTools.mirrorAlg(f.pre), post: AlgTools.mirrorAlg(f.post) };
  }
  async function fitsRight(set, state, toks) {
    const S = AlgData.set(set);
    if (set !== 'eolr' && S.menu !== 'Mehta') return AlgTools.fit(S.roles, state, toks);
    if (!finished[set]) {
      const lists = await Promise.all(S.subs.map((_, k) => AlgData.subset(set, k, '2h')));
      finished[set] = AlgTools.finishedStates(lists.flat().flatMap(c => c.algs.map(a => [c.state, a.pre, a.alg, a.post])));
    }
    const f = AlgTools.fitFinished(state, toks, finished[set], S.menu === 'Mehta');
    // (EOLR's last U turn belongs to the step)
    return f && f.post && set === 'eolr' ? null : f;
  }
  async function addOwn(text) {
    const note = $('own-note'), now = shown, p = profile();
    const say = (key, vars) => { note.textContent = caption(key, vars); };
    let toks = AlgTools.clean(text);
    if (!now || !p || !toks.length) return;
    const odd = toks.find(t => !isMoveToken(t));
    if (odd) { say('algs.own.badMove', { move: odd }); return; }
    toks = AlgTools.merged(toks);
    say('algs.loading');
    try {
      let f = await fits(now.set, now.c.state, toks);
      if (!f) { if (now === shown) say('algs.own.wrong'); return; }
      // U turns before and after are not part of the alg
      const body = algsOf(now.id, now.c).some(a => a.alg === toks.join(' ')) ? [] : toks.slice();
      while (body.length > 1 && body[0][0] === 'U') body.shift();
      while (body.length > 1 && body[body.length - 1][0] === 'U') body.pop();
      const g = body.length && body.length < toks.length ? await fits(now.set, now.c.state, body) : null;
      if (g) { toks = body; f = g; }
      const alg = toks.join(' '), list = algsOf(now.id, now.c);
      if (!list.some(a => a.alg === alg)) {
        const o = await scored(now.set, { alg, pre: f.pre, post: f.post });
        if (o.cost[hand()] === undefined) { say('algs.own.noTime'); return; }
        cubeProfiles.setOwnAlgs(p.id, now.id, [...(marks.own[now.id] || []), o]);
        readMarks();
        if (now === shown) say('algs.own.added', rankOf(alg));
      } else if (now === shown) say('algs.own.have', rankOf(alg));
      if (now !== shown) return;
      $('own-alg').value = '';
      shown.alg = alg;
      renderAlgs();
      showAlg(algsOf(now.id, now.c).find(a => a.alg === alg));
      const row = $('alg-list').querySelector('.active');
      if (row) row.scrollIntoView({ block: 'nearest' });
    } catch (e) { if (now === shown) say('algs.loadFailed'); }
  }
  function removeOwn(alg) {
    const p = profile();
    if (!p) return;
    if (mainsOf(shown.id).includes(alg)) cubeProfiles.setMainAlg(p.id, shown.id, alg, false);
    cubeProfiles.setOwnAlgs(p.id, shown.id, marks.own[shown.id].filter(o => o.alg !== alg));
    readMarks();
    $('own-note').textContent = '';
    const first = ordered(shown.id, shown.c)[0];
    shown.alg = first ? first.alg : null;
    renderAlgs();
    if (first) showAlg(first);
  }

  // a spreadsheet of the chosen sets, a tab each
  function bindExport() {
    const dlg = $('export-dialog'), box = $('export-sets'), go = $('export-go'), note = $('export-note');
    const count = () => { const n = box.querySelectorAll('input:checked').length; go.disabled = !n; go.textContent = caption(n === 1 ? 'algs.export.go.one' : 'algs.export.go', { n }); };
    $('export-open').addEventListener('click', () => {
      const mine = new Set([...mySets(), view.set]);
      box.innerHTML = '';
      let menu = null;
      for (const s of MAN.sets) {
        if (s.menu !== menu) { menu = s.menu; box.appendChild(el('h3', 'menu-head', menu)); }
        const l = box.appendChild(el('label', 'check')), i = l.appendChild(el('input'));
        i.type = 'checkbox';
        i.value = s.id;
        i.checked = mine.has(s.id);
        l.append(` ${s.name} `, el('small', '', String(s.n)));
      }
      note.textContent = caption('algs.export.text');
      count();
      dlg.showModal();
    });
    box.addEventListener('change', count);
    $('export-close').addEventListener('click', () => dlg.close());
    go.addEventListener('click', async () => {
      const sets = [...box.querySelectorAll('input:checked')].map(i => i.value), most = Number($('export-count').value);
      go.disabled = true;
      try {
        await script('js/sheet.js?v=29967055');
        const tabs = [];
        for (const [n, set] of sets.entries()) { note.textContent = caption('algs.export.working', { n: n + 1, total: sets.length }); tabs.push(await exportTab(set, most)); }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(await Sheet.xlsx(tabs));
        a.download = `cubetree ${sets.length < 4 ? sets.map(s => AlgData.set(s).name).join(' ') : `${sets.length} sets`} ${Hand.get().toUpperCase()}.xlsx`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        note.textContent = caption('algs.export.done');
      } catch (e) { note.textContent = caption('algs.loadFailed'); }
      count();
    });
  }
  async function exportTab(set, most) {
    const S = AlgData.set(set), h = hand(), f = Pace.factor(h), r2 = x => Math.round(100 * x) / 100, rec = r2(AlgData.rec(set, h) * f);
    const rows = [['Case', 'Group', 'Alg', 'Time', 'Recognition', 'Execution', 'Moves', 'Mark']];
    await loadNames(set);
    for (let k = 0; k < S.subs.length; k++) {
      (await AlgData.subset(set, k, h)).forEach((c, i) => {
        const [id, name] = NAMES[set][k][i], group = [S.subs.length > 1 ? S.subs[k][1] : '', c.sub].filter(Boolean).join(' · ');
        for (const a of ordered(id, c).slice(0, most)) {
          const ex = r2(a.cs / 100 * f), alg = [a.pre && `(${a.pre})`, a.alg, a.post && `(${a.post})`].filter(Boolean).join(' ');
          rows.push([name, group, alg, r2(rec + ex), rec, ex, a.stm, mainsOf(id).includes(a.alg) ? 'mine' : markOf(set, id)]);
        }
      });
      if (k % 8 === 7) await new Promise(r => setTimeout(r));
    }
    return { name: S.name, widths: [14, 24, 52, 8, 12, 11, 8, 10], rows };
  }

  function setHash(h) { try { history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search); } catch (e) { /* file: */ } }
  // #set, or #set/case; old links name a case by the set its id belongs to
  async function openHash() {
    const m = /^#([a-z0-9-]+)(?:\/(.+))?$/.exec(location.hash || '');
    if (!m || !AlgData.set(m[1])) return false;
    if (!m[2]) { if ($('case-dialog').open) $('case-dialog').close(); openSet(m[1]); return true; }
    const want = decodeURIComponent(m[2]);
    for (const set of [m[1], ...MAN.sets.map(s => s.id)]) {
      await loadNames(set).catch(() => null);
      if (!NAMES[set]) continue;
      for (let k = 0; k < NAMES[set].length; k++) {
        const i = NAMES[set][k].findIndex(([id]) => (set === m[1] ? id.split('/')[1] === want : id === `${m[1]}/${want}`));
        if (i < 0) continue;
        if (!AlgData.set(set).whole || view.sub[set]) view.sub[set] = AlgData.set(set).subs[k][0];
        openSet(set);
        openCase(set, k, i);
        return true;
      }
    }
    openSet(m[1]);
    return true;
  }

  function drawChip() {
    const chip = $('profile-chip'), p = profile();
    if (!p) { chip.hidden = true; return; }
    chip.querySelector('.initial').textContent = (p.name || '?')[0].toUpperCase();
    $('profile-name').textContent = p.name;
  }
  // the menu's known counts need every set's case ids: fetched once the page is idle, if anything is marked
  const idle = window.requestIdleCallback || (f => setTimeout(f, 500));
  function countAll(sets = MAN.sets.map(s => s.id)) {
    if (!sets.length || !Object.keys(marks.known).length) { renderMenu(); return; }
    loadNames(sets[0]).catch(() => null).then(() => idle(() => countAll(sets.slice(1))));
  }
  async function start() {
    readMarks();
    drawChip();
    bindSearch();
    bindTools();
    bindDialog();
    bindGrid();
    renderGhost();
    try { MAN = await AlgData.manifest(); } catch (e) { message('algs.loadFailed'); return; }
    loadView();
    if (!await openHash()) updateSearch();
    idle(() => { CaseDiagram.warm(cssVar('--cube-line')); countAll(); });
    window.addEventListener('hashchange', openHash);
    const again = () => {
      $('set-tabs').innerHTML = '';
      updateSearch();
      if ($('case-dialog').open && shown) openCase(shown.set, shown.k, shown.i, shown.alg);
    };
    Hand.onChange(again);
    Moves.onChange(again);
    Hand.onChange(syncTricks);
    Pace.onChange(again);
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== $('alg-search') && !$('case-dialog').open) { e.preventDefault(); $('alg-search').focus(); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
