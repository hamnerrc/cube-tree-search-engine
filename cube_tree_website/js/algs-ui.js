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
  let marks = { known: {}, main: {}, sets: [] };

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
    try { Object.assign(view, JSON.parse(localStorage.getItem(profileKey(VIEW_KEY)) || '{}')); } catch (e) { /* defaults */ }
    if (!AlgData.set(view.set)) view.set = 'oll';
    if (!view.sub || typeof view.sub !== 'object') view.sub = {};
    if (!['all', 'learn', 'known'].includes(view.show)) view.show = 'all';
  }
  function saveView() { try { localStorage.setItem(profileKey(VIEW_KEY), JSON.stringify({ set: view.set, sub: view.sub, show: view.show })); } catch (e) { /* blocked */ } }
  function readMarks() {
    const p = profile();
    const a = p ? cubeProfiles.algs(p.id) : { known: {}, main: {} };
    marks = { ...a, sets: (p && p.answers && p.answers.knownSets) || [] };
  }
  const isKnown = (set, id) => !!marks.known[id] || marks.sets.includes(set);
  function setKnown(set, ids, on) {
    const p = profile();
    if (!p) return;
    if (!on && marks.sets.includes(set)) {
      cubeProfiles.update(p.id, { answers: { knownSets: marks.sets.filter(s => s !== set) } });
      cubeProfiles.setKnown(p.id, NAMES[set].flat().map(c => c[0]), true);
    }
    cubeProfiles.setKnown(p.id, ids, on);
    readMarks();
  }

  const hand = () => Hand.get();
  const secs = (set, a) => Pace.text(AlgData.seconds(set, a, hand()), hand());
  // recognition + execution
  const split = (set, a) => { const rec = AlgData.set(set).rec[hand()], f = Pace.factor(hand()); return `${(rec * f).toFixed(2)} + ${(a.cs / 100 * f).toFixed(2)}`; };
  function algHtml(a, typed = 0) {
    const body = a.alg.split(' ').map((t, k) => (k < typed ? `<b>${esc(t)}</b>` : esc(t))).join(' ');
    return `${a.pre ? `<span class="auf">(${a.pre})</span> ` : ''}${body}${a.post ? ` <span class="auf">(${esc(a.post)})</span>` : ''}`;
  }
  // the solver's own alg first, then by rank
  function ordered(id, c) {
    const main = marks.main[id];
    const k = main ? c.algs.findIndex(a => a.alg === main) : -1;
    return k > 0 ? [c.algs[k], ...c.algs.slice(0, k), ...c.algs.slice(k + 1)] : c.algs;
  }
  function sourceText(a) {
    if (!DEV) return '';
    const s = AlgData.sources(a);
    if (!s.length) return 'generated';
    return s.length > 1 ? `${s[0]} +${s.length - 1}` : s[0];
  }
  const caseTitle = (set, name) => { const n = AlgData.set(set).name; return name.toLowerCase().startsWith(n.toLowerCase()) ? name : `${n} ${name}`; };

  // set menu
  // the sets of the profile's method, for the hand in use
  function mySets() {
    const p = profile(), m = p && p.answers && p.answers.method && methodById(p.answers.method[hand()]);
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
    t.innerHTML = '<canvas aria-hidden="true"></canvas><span class="case-name"></span><span class="case-time"></span><span class="marks"><i class="m-known" title="known">✓</i><i class="m-main" title="your main alg">★</i></span>';
    return t;
  })();
  function tile(set, k, i, c, withSet = false) {
    const [id, name] = NAMES[set][k][i];
    const S = AlgData.set(set);
    const b = TILE.cloneNode(true), known = isKnown(set, id), [canvas, label, time] = b.children;
    if (S.view === 'cube') b.classList.add('slot');
    if (known) b.classList.add('known');
    if (marks.main[id]) b.classList.add('has-main');
    b.dataset.set = set;
    b.dataset.k = k;
    b.dataset.i = i;
    label.textContent = withSet ? caseTitle(set, name) : name;
    if (NICKNAMES[id]) label.after(el('span', 'case-nick', NICKNAMES[id]));
    b.setAttribute('aria-label', `${label.textContent}${known ? ', known' : ''}`);
    const fill = (x) => { const a = marks.main[id] ? ordered(id, x)[0] : x.top; time.textContent = a ? secs(set, a) : ''; picture(canvas, set, x.state); };
    if (c) fill(c); else AlgData.subset(set, k, hand()).then(cs => fill(cs[i]), () => null);
    return b;
  }
  const tileOf = t => (t.closest ? t.closest('.case-tile') : null);
  const place = b => ({ set: b.dataset.set, k: +b.dataset.k, i: +b.dataset.i });
  function flip(b, on) {
    const { set, k, i } = place(b), id = NAMES[set][k][i][0];
    if (isKnown(set, id) === on) return;
    setKnown(set, [id], on);
    b.classList.toggle('known', on);
    renderProgress();
    renderMenu();
  }
  const knownTile = (b) => { const { set, k, i } = place(b); return isKnown(set, NAMES[set][k][i][0]); };
  function bindGrid() {
    const grid = $('case-grid');
    grid.addEventListener('click', (e) => { const b = tileOf(e.target); if (b && !learnMode) { const p = place(b); openCase(p.set, p.k, p.i); } });
    grid.addEventListener('pointerdown', (e) => { const b = tileOf(e.target); if (!b || !learnMode) return; e.preventDefault(); paint = { on: !knownTile(b) }; flip(b, paint.on); });
    grid.addEventListener('pointerover', (e) => {
      const b = tileOf(e.target);
      if (!b) { hideCard(); return; }
      if (learnMode) { if (paint && e.buttons) flip(b, paint.on); } else if (e.pointerType === 'mouse') showCard(b);
    });
    grid.addEventListener('pointerleave', hideCard);
    grid.addEventListener('focusin', (e) => { const b = tileOf(e.target); if (b && !learnMode && b.matches(':focus-visible')) showCard(b); });
    grid.addEventListener('focusout', hideCard);
    grid.addEventListener('keydown', (e) => { const b = tileOf(e.target); if (b && learnMode && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(b, !knownTile(b)); } });
    document.addEventListener('pointerup', () => { paint = null; });
  }

  function showCard(anchor) {
    const card = $('case-card');
    const { set, k, i } = place(anchor), cs = AlgData.loaded(set, k, hand());
    if (!cs || !cs[i].algs.length) { card.hidden = true; return; }
    const [id, name] = NAMES[set][k][i], a = ordered(id, cs[i])[0], n = cs[i].algs.length - 1;
    card.innerHTML = `<div class="card-head"><span>${esc(caseTitle(set, name))}</span>${marks.main[id] === a.alg ? `<span class="card-tag">${esc(caption('algs.main'))}</span>` : ''}</div>`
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
      if (c.top) { sum += AlgData.seconds(S.id, c.top, h); n++; }
      const known = isKnown(S.id, NAMES[S.id][k][i][0]);
      if (view.show === 'learn' ? !known : view.show === 'known' ? known : true) items.push({ k, i, c, head: [ks.length > 1 ? S.subs[k][1] : '', c.sub].filter(Boolean).join(' · ') });
    }));
    if (n) $('subset-note').textContent = caption('algs.step', { t: (sum / n * Pace.factor(hand())).toFixed(2) });
    grid.innerHTML = '';
    if (!items.length) { message(view.show === 'learn' ? 'algs.allKnown' : 'algs.noneKnown'); return; }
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
      worker = new Worker('js/alg-search-worker.js?v=29966651');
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
  function bindTools() {
    document.querySelectorAll('#grid-tools [data-show]').forEach(b => b.addEventListener('click', () => { view.show = b.dataset.show; saveView(); renderSet(); }));
    const learn = $('learn-mode');
    learn.textContent = caption('algs.learn.button');
    learn.addEventListener('click', () => {
      learnMode = !learnMode;
      learn.setAttribute('aria-pressed', String(learnMode));
      document.body.classList.toggle('learning', learnMode);
      $('learn-hint').hidden = !learnMode;
      $('learn-hint').textContent = caption('algs.learn.hint');
      hideCard();
    });
  }

  // case dialog
  let cube = null, player = null, shown = null, holdTimer = 0;
  const HOLD_MS = 700;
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
  function renderAlgs() {
    const { set, id, c } = shown, list = $('alg-list'), main = marks.main[id];
    list.innerHTML = '';
    const kb = $('case-known'), known = isKnown(set, id);
    kb.setAttribute('aria-pressed', String(known));
    kb.textContent = caption(known ? 'algs.known.yes' : 'algs.known.no');
    for (const a of ordered(id, c)) {
      const li = el('li', `alg-move${a.alg === main ? ' main' : ''}`);
      li.dataset.alg = a.alg;
      li.tabIndex = 0;
      li.innerHTML = `<span class="alg">${algHtml(a)}</span><span class="src" title="${DEV ? esc(AlgData.sources(a).join(', ')) : ''}">${esc(a.alg === main ? caption('algs.main') : sourceText(a))}</span>`
        + `<span class="time" title="${caption('algs.time.title')}"><small>${split(set, a)}</small>${secs(set, a)}</span><span class="stm">${a.stm}</span>`;
      const tools = el('span', 'alg-tools');
      const star = el('button', 'btn quiet star', '★');
      star.type = 'button';
      star.title = caption(a.alg === main ? 'algs.main.clear' : 'algs.main.set');
      star.setAttribute('aria-label', star.title);
      star.setAttribute('aria-pressed', String(a.alg === main));
      star.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = profile();
        if (!p) return;
        cubeProfiles.setMainAlg(p.id, id, a.alg === main ? null : a.alg);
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
    shown = { set, k, i, id, c, alg };
    hideCard();
    $('case-title').textContent = caseTitle(set, name) + (NICKNAMES[id] ? ` · ${NICKNAMES[id]}` : '');
    $('case-sub').textContent = [S.subs[k][1], c.sub].filter(Boolean).join(' · ');
    renderAlgs();
    const dlg = $('case-dialog');
    if (!dlg.open) dlg.showModal();
    caseCube().resize();
    if (c.algs.length) showAlg(c.algs.find(a => a.alg === alg) || ordered(id, c)[0]);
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
      document.querySelectorAll('#case-grid .case-tile').forEach((b) => { const { set, k, i } = place(b), id = NAMES[set][k][i][0]; b.classList.toggle('known', isKnown(set, id)); b.classList.toggle('has-main', !!marks.main[id]); });
      if (!$('alg-search').value) renderProgress();
      renderMenu();
    });
    const go = f => () => { clearTimeout(holdTimer); if (player) f(); };
    $('case-reset').addEventListener('click', go(() => player.seek(0, false)));
    $('case-back').addEventListener('click', go(() => player.step(-1)));
    $('case-fwd').addEventListener('click', go(() => player.step(1)));
    $('case-play').addEventListener('click', go(() => {
      const a = shown && shown.c.algs.find(x => x.alg === shown.alg);
      if (!player.playing && player.pos >= player.length && a) showAlg(a, true); else player.play();
    }));
    $('case-known').addEventListener('click', () => { if (shown) { setKnown(shown.set, [shown.id], !isKnown(shown.set, shown.id)); renderAlgs(); } });
    let drag = null;
    const stage = $('case-stage');
    stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', (e) => { if (!drag || !cube) return; cube.orbit((e.clientX - drag.x) * 0.01, (e.clientY - drag.y) * 0.01); drag = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('pointerup', () => { drag = null; });
    stage.addEventListener('dblclick', () => cube && cube.resetView());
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
    Pace.onChange(again);
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== $('alg-search') && !$('case-dialog').open) { e.preventDefault(); $('alg-search').focus(); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
