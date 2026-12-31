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
  let view = { set: 'oll', sub: {}, show: 'all', look: 'cases' };   // look: 'cases' (pictures) or 'review' (each case with its best algs)
  let learnMode = false, worth = false, oneHand = false;      // (worth, oneHand: the list of what to learn next, or of what one hand needs, stands in place of a set)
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
    if (mine.length && !mine.includes(view.set)) view.set = mine.find(x => !/^f2l/.test(x)) || mine[0];
    try { Object.assign(view, JSON.parse(localStorage.getItem(profileKey(VIEW_KEY)) || '{}')); } catch (e) { /* defaults */ }
    if (!AlgData.set(view.set)) view.set = 'oll';
    if (!view.sub || typeof view.sub !== 'object') view.sub = {};
    if (!['all', 'learn', 'learning', 'known', 'mine', 'better'].includes(view.show)) view.show = 'all';
    if (!['review', 'table'].includes(view.look)) view.look = 'cases';
    if (!['time', 'moves'].includes(view.order)) view.order = 'case';
  }
  function saveView() { try { localStorage.setItem(profileKey(VIEW_KEY), JSON.stringify({ set: view.set, sub: view.sub, show: view.show, look: view.look, order: view.order })); } catch (e) { /* blocked */ } }
  function readMarks() {
    const p = profile();
    const a = p ? cubeProfiles.algs(p.id) : { known: {}, learning: {}, perAlg: {}, main: {}, own: {} };
    marks = { ...a, sets: (p && p.answers && p.answers.knownSets) || [] };
  }
  const MARKS = [['known', 'Known'], ['learning', 'Learning'], ['', 'Not known']];
  const markOf = (set, id) => (marks.learning[id] ? 'learning' : marks.known[id] || marks.sets.includes(set) ? 'known' : '');
  const isKnown = (set, id) => markOf(set, id) === 'known';
  function setMark(set, ids, mark) {
    const p = profile();
    if (!p) return;
    if (!mark) spellOut(set);
    cubeProfiles.setMark(p.id, ids, mark);
    readMarks();
  }
  // a set known as a whole, from now on by its cases
  function spellOut(set) {
    const p = profile();
    if (!marks.sets.includes(set)) return;
    cubeProfiles.update(p.id, { answers: { knownSets: marks.sets.filter(s => s !== set) } });
    cubeProfiles.setMark(p.id, NAMES[set].flat().map(c => c[0]).filter(c => !marks.learning[c]), 'known');
    readMarks();
  }
  // the algs the mark of a case stands for: the solver's, else the best
  const inUse = (id, c) => (mainsOf(id).length ? mainsOf(id) : ordered(id, c).slice(0, 1).map(a => a.alg));
  const algMark = (set, id, c, alg) => (marks.perAlg[id] ? marks.perAlg[id][alg] || '' : inUse(id, c).includes(alg) ? markOf(set, id) : '');
  function setAlgMark(set, id, c, alg, mark) {
    const p = profile();
    if (!p) return;
    spellOut(set);
    cubeProfiles.setAlgMark(p.id, id, alg, mark, inUse(id, c));
    readMarks();
  }

  const hand = () => Hand.key();
  const secs = (set, a) => Pace.text(AlgData.seconds(set, a, hand()), hand(), { set });
  // the grip marks before each move; the other hand's are the mirrored alg's, sides swapped
  function gripsOf(alg) {
    if (!pref('fingertricks', false) || Hand.get() !== '2h' || typeof TimeModel === 'undefined') return null;
    const other = Hand.mirrored(), l = TimeModel.marks(other ? AlgTools.mirrorAlg(alg) : alg);
    return l && l.map(ms => ms.map(m => ({ glyph: m.glyph, left: (m.hand === 'L') !== other })));
  }
  // (as on the alg sheets: a right-hand mark touches its move, a left-hand one is followed by a space)
  const gripHtml = ms => (ms || []).map(m => `<span class="grip" title="${esc(caption(m.left ? 'algs.grip.left' : 'algs.grip.right', { face: { '↑': 'U', '↓': 'D' }[m.glyph] || 'F' }))}">${m.glyph}</span>${m.left ? ' ' : ''}`).join('');
  const joined = (toks, from, typed, grips, press) => toks.map((t, k) => { const x = gripHtml(grips && grips[from + k]) + (from + k < typed ? `<b>${esc(t)}</b>` : esc(t)); return press ? `<span class="mv" data-m="${from + k}">${x}</span>` : x; }).join(' ');
  // (half turns the way the hands do them, once the time model is there)
  const wayOf = a => DoubleTurns.shown(a.alg.split(' '), Hand.key()), around = a => (a.pre || a.post ? DoubleTurns.around(a.pre, a.alg, a.post, Hand.key()) : ['', '']);
  const written = a => { const [pre, post] = around(a); return [pre, ...wayOf(a), post].filter(Boolean).join(' '); };
  function algHtml(a, typed = 0, tricks = false) {
    const toks = wayOf(a), [pre, post] = around(a), grips = tricks ? gripsOf(a.alg) : null;
    let at = 0;
    const body = pref('triggers', false)
      ? AlgTools.triggers(toks).map(([g, is]) => { const h = joined(g, at, typed, grips, tricks); at += g.length; return is ? `(${h})` : h; }).join(' ')
      : joined(toks, 0, typed, grips, tricks);
    return `${pre ? `<span class="auf">(${esc(pre)})</span> ` : ''}${body}${post ? ` <span class="auf">(${esc(post)})</span>` : ''}`;
  }
  // a case's algs with the ones the solver added, each where its cost ranks it
  function algsOf(id, c) {
    const own = marks.own[id];
    if (!own) return c.algs;
    const out = c.algs.slice(), h = hand();
    for (const o of own) {
      if (o.cost[h] === undefined || out.some(a => a.alg === o.alg)) continue;
      // (after those that keep as many slots, as the lists have it)
      const open = o.open || 0, x = Hands.own({ alg: o.alg, pre: o.pre, post: o.post, cs: o.cs[h], cost: o.cost[h], open, src: [], stm: AlgData.stm(o.alg), own: true }, h), at = out.findIndex(a => (!!a.open === !!open ? a.cost > x.cost : !!a.open));
      out.splice(at < 0 ? out.length : at, 0, x);
    }
    return out;
  }
  // (proven by the model's times, also where the solver's own are in use)
  const modelCost = a => (a.model === undefined ? a.cost : a.model), provenOf = c => c.algs.reduce((x, y) => (modelCost(y) < modelCost(x) ? y : x));
  // cost of an alg in 1/100 s, as ranked
  const costOf = a => a.cost;
  const SORTS = { rank: null, time: (a, b) => a.cs - b.cs, moves: (a, b) => a.stm - b.stm };
  const sortBy = () => { const v = pref('algSort', 'rank'); return v in SORTS ? v : 'rank'; };
  const mainsOf = id => marks.main[id] || [];
  // the solver's algs first, then as sorted
  function ordered(id, c, sort = 'rank') {
    const main = mainsOf(id), all = Moves.order(algsOf(id, c), costOf), by = SORTS[sort], list = by ? all.slice().sort(by) : all;
    return main.length ? [...list.filter(a => main.includes(a.alg)), ...list.filter(a => !main.includes(a.alg))] : list;
  }
  function sourceText(a) {
    if (a.own) return caption('algs.own.tag');
    if (!DEV) return '';
    const s = AlgData.sources(a);
    if (!s.length) return 'generated';
    return s.length > 1 ? `${s[0]} +${s.length - 1}` : s[0];
  }
  function caseTitle(set, name) {
    const n = AlgData.set(set).name;
    // ("F2L 4, front right")
    if (/^F2L /.test(name)) return `${name}, ${n.replace(/^(F2L|Last two pairs,) /, '')}`;
    return name.toLowerCase().startsWith(n.toLowerCase()) ? name : `${n} ${name}`;
  }

  // set menu
  // the sets of the profile's method, for the hand in use
  function mySets() {
    const p = profile(), m = p && p.answers && p.answers.method && methodById(p.answers.method[Hand.get()]);
    return m ? [...(m.pairs && AlgData.set('f2l-fr') ? ['f2l-fr'] : []), ...m.sets] : [];
  }
  let tabAt = null;
  function renderMenu() {
    const box = $('set-tabs');
    // (Train opens with the same set)
    document.querySelector('.tab[href^="train.html"]').href = `train.html#set/${view.set}`;
    if (!box.children.length) {
      let list = null, menu = null;
      const mine = mySets(), next = worthPlan() && el('button', 'set-item worth-item', caption('worth.title'));
      if (next) { next.type = 'button'; next.addEventListener('click', () => { $('alg-search').value = ''; if (!worth) pushHash('worth'); leavePlace(); oneHand = false; worth = true; showSets(false); updateSearch(); $('set-scroll').scrollTop = 0; }); box.appendChild(next); }
      const order = [...MAN.sets.filter(s => mine.includes(s.id)).sort((a, b) => mine.indexOf(a.id) - mine.indexOf(b.id)).map(s => ({ ...s, menu: 'Chosen method' })), ...MAN.sets.filter(s => !mine.includes(s.id))];
      for (const s of order) {
        if (s.menu !== menu) {
          menu = s.menu;
          const g = box.appendChild(el('details', 'menu-group'));
          g.open = !wide.matches || menu === 'Chosen method' || order.some(x => x.menu === menu && x.id === view.set);
          g.appendChild(el('summary', 'menu-head', menu));
          list = g.appendChild(el('ul', 'set-list'));
        }
        const b = el('button', 'set-item');
        b.type = 'button';
        b.dataset.set = s.id;
        b.title = CAPTIONS[`algs.subset.${s.id}`] ? caption(`algs.subset.${s.id}`) : s.title;
        if (SET_PICTURES[s.id]) { b.appendChild(el('canvas')).setAttribute('aria-hidden', 'true'); }
        { const t = b.appendChild(el('span')); t.append(el('span', 'set-name', s.name), el('span', 'set-count')); }
        b.addEventListener('click', () => { $('alg-search').value = ''; if (worth || oneHand || s.id !== view.set) pushHash(s.id); if (sel) sel.linked = false; leavePlace(); openSet(s.id); if (wide.matches) toPlace(); });
        // (its cases are on their way before the click)
        b.addEventListener('pointerenter', () => { loadNames(s.id).catch(() => null); const S = AlgData.set(s.id); if (S.whole) AlgData.subset(s.id, 0, hand()).catch(() => null); });
        list.appendChild(el('li')).appendChild(b);
      }
      if (simpleLook(profile())) requestAnimationFrame(drawSets);
      // the simple page starts with the sets of the method alone
      if (mine.length && simpleLook(profile()) && mine.includes(view.set)) {
        const rest = [...box.querySelectorAll('.menu-group')].slice(1), all = el('button', 'link-btn all-sets', caption('algs.allSets'));
        for (const x of rest) x.hidden = true;
        all.type = 'button';
        all.addEventListener('click', () => { for (const x of rest) x.hidden = false; all.remove(); });
        box.appendChild(all);
      }
    }
    box.querySelectorAll('.worth-item').forEach((b) => { if (worth) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    box.querySelectorAll('.set-item[data-set]').forEach((b) => {
      const s = AlgData.set(b.dataset.set), n = knownCount(s.id);
      if (b.dataset.set === view.set && !worth && !oneHand) { b.setAttribute('aria-current', 'true'); b.closest('details').open = true; } else b.removeAttribute('aria-current');
      b.querySelector('.set-count').textContent = n ? `${n}/${s.n}` : String(s.n);
    });
    // (on a phone the sets stand in one row, which starts at the one that is open)
    const now = box.querySelector('[aria-current]');
    if (now && tabAt !== (worth ? 'worth' : view.set)) { tabAt = worth ? 'worth' : view.set; const r = now.getBoundingClientRect(), w = box.getBoundingClientRect(); if (r.left < w.left || r.right > w.right) box.scrollLeft += r.left - w.left - (w.width - r.width) / 2; }
  }
  function knownCount(set) {
    if (marks.sets.includes(set)) return AlgData.set(set).n;
    if (!NAMES[set] || !Object.keys(marks.known).length) return 0;
    let n = 0;
    for (const sub of NAMES[set]) for (const c of sub) if (marks.known[c[0]]) n++;
    return n;
  }
  // each set is found again where it was left
  const places = new Map();
  let placeOf = null;
  const placeKey = () => [view.set, currentSubs().length > 1 ? '' : currentSubs()[0], view.show, view.look, view.order].join('|');
  function leavePlace() { if (wide.matches && !worth && !oneHand && !$('alg-search').value) places.set(placeKey(), $('set-scroll').scrollTop); }
  function toPlace() { placeOf = { key: placeKey(), y: places.get(placeKey()) || 0 }; if (!placeOf.y) { placeOf = null; $('set-scroll').scrollTop = 0; } }
  // (once the cases down to there are drawn)
  function atPlace(all) {
    if (!placeOf || placeOf.key !== placeKey()) { placeOf = null; return; }
    const box = $('set-scroll'); if (!all && box.scrollHeight < placeOf.y + box.clientHeight) return;
    box.scrollTop = placeOf.y; placeOf = null;
  }
  // the sets in place of the cases
  function showSets(on) { $('sets-open').setAttribute('aria-pressed', String(on)); document.querySelector('.algs-main').classList.toggle('sets-open', on); if (on) { $('set-scroll').scrollTop = 0; drawSets(); } }
  // (drawn when they are first looked at)
  function drawSets() {
    for (const b of $('set-tabs').querySelectorAll('.set-item[data-set]')) { const c = b.querySelector('canvas'), S = AlgData.set(b.dataset.set); if (!c || c.dataset.drawn) continue; c.dataset.drawn = '1'; const s = SET_PICTURES[S.id]; (S.view === 'cube' ? CaseDiagram.cubeView : CaseDiagram.topView)(c, S.side ? AlgTools.act([...s], [S.side]).join('') : s, {}); }
  }
  function openSet(set) {
    showSets(false);
    view.set = set; worth = oneHand = false;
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
  }, { rootMargin: '200px', scrollMargin: '400px' });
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
    const { side } = AlgData.set(set);
    jobs.set(canvas, () => (kind === 'cube' ? CaseDiagram.cubeView : CaseDiagram.topView)(canvas, side ? AlgTools.act([...state], [side]).join('') : state, colours));
    observer.observe(canvas);
  }
  function resetPictures() { observer.disconnect(); jobs.clear(); drawing = drawing.slice(0, 0); }

  // case tiles
  let paint = null;
  const TILE = (() => {
    const t = el('button', 'case-tile');
    t.type = 'button';
    t.tabIndex = -1;
    t.innerHTML = '<canvas aria-hidden="true"></canvas><span class="case-name"></span><span class="case-time"></span><span class="marks"><i class="m-known" title="known">✓</i><i class="m-learning" title="learning">●</i><i class="m-main" title="your main alg">★</i></span><i class="m-proven" hidden>◆</i>';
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
    const fill = (x) => { time.textContent = timeOf(set, id, x); if (x.proven) { const p = b.lastChild; p.hidden = false; p.title = caption('algs.proven.title'); } picture(canvas, set, x.state); };
    if (c) fill(c); else AlgData.subset(set, k, hand()).then(cs => fill(cs[i]), () => null);
    return b;
  }
  const timeOf = (set, id, c) => { const a = marks.main[id] || Moves.any() ? ordered(id, c)[0] : c.top; return a ? secs(set, a) : ''; };
  // ---- the review: every case with its best algs, one press to make one of them mine
  const REVIEW = 5;
  // the different algs of a case, best first, each with its alternate executions
  const ranked = (id, c) => byTurns(Moves.order(algsOf(id, c), costOf));
  // where the solver's best placed pick ranks among them (1: the best), 0 without one
  const myRank = (id, c) => { const main = mainsOf(id); return main.length ? ranked(id, c).findIndex(g => g.some(a => main.includes(a.alg))) + 1 : 0; };
  // an alg becomes the solver's: instead of the one before, or (also) beside it; theirs already: not any more
  function pickAlg(set, id, c, alg, also = false) {
    const p = profile(), main = mainsOf(id), had = main.includes(alg);
    if (!p) return;
    if (main.length && !had) {
      spellOut(set);
      // (another way to hold the same turns is known as well as the first)
      const key = AlgTools.sameTurnsKey(alg), like = algMark(set, id, c, alg) ? null : algsOf(id, c).find(a => algMark(set, id, c, a.alg) && AlgTools.sameTurnsKey(a.alg) === key);
      if (like) setAlgMark(set, id, c, alg, algMark(set, id, c, like.alg));
    }
    if (!also && !had) for (const m of main) cubeProfiles.setMainAlg(p.id, id, m, false);
    cubeProfiles.setMainAlg(p.id, id, alg, !had);
    readMarks();
  }
  function reviewRow(x) {
    const { set, k, i, c } = x, [id, name] = NAMES[set][k][i], row = el('div', 'review-row'), S = AlgData.set(set);
    row.dataset.set = set; row.dataset.k = k; row.dataset.i = i;
    row.tabIndex = -1;
    const pic = row.appendChild(el('canvas'));
    pic.setAttribute('aria-hidden', 'true');
    if (S.view === 'cube') row.classList.add('slot');
    picture(pic, set, c.state);
    row.append(el('span', 'case-name', name + (NICKNAMES[id] ? ` · ${NICKNAMES[id]}` : '')), el('div', 'review-algs'));
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', caseTitle(set, name));
    fillReview(row, x);
    return row;
  }
  function fillReview(row, { set, k, i, c }) {
    const id = NAMES[set][k][i][0], main = mainsOf(id), groups = ranked(id, c), box = row.lastChild, proven = c.proven ? provenOf(c) : null;
    const best = groups[0] && AlgData.seconds(set, groups[0][0], hand());
    box.replaceChildren();
    groups.forEach((g, n) => {
      const mine = g.find(a => main.includes(a.alg));
      if ((n >= REVIEW || g[0].open) && !mine) return;
      const a = mine || g[0], b = box.appendChild(el('button', `review-alg${mine ? ' mine' : ''}`)), over = AlgData.seconds(set, a, hand()) - best;
      b.type = 'button';
      b.tabIndex = -1;
      b.dataset.alg = a.alg;
      b.title = caption(mine ? 'algs.main.clear' : main.length ? 'algs.main.swap' : 'algs.main.set');
      b.setAttribute('aria-pressed', String(!!mine));
      b.innerHTML = `<span class="n">${mine ? '★' : ''}${n + 1}</span><span class="alg">${algHtml(a)}${g.includes(proven) ? ` <span class="proven-mark" title="${esc(caption('algs.proven.alg'))}">◆</span>` : ''}</span><span class="time">${secs(set, a)}</span><span class="over">${n && Math.abs(over * Pace.factor(hand())) >= 0.005 ? `${over > 0 ? '+' : '−'}${Math.abs(over * Pace.factor(hand())).toFixed(2)}` : ''}</span>`;
    });
    if (groups.length > REVIEW) box.append(el('span', 'review-more', caption('algs.review.more', { n: groups.length })));
  }
  // ---- the table: every case with the alg to use for it
  function tableRow(x) {
    const { set, k, i, c } = x, [id, name] = NAMES[set][k][i], row = el('button', 'case-row'), pic = row.appendChild(el('canvas'));
    row.type = 'button'; row.tabIndex = -1;
    row.dataset.set = set; row.dataset.k = k; row.dataset.i = i;
    pic.setAttribute('aria-hidden', 'true');
    if (AlgData.set(set).view === 'cube') row.classList.add('slot');
    picture(pic, set, c.state);
    row.append(el('span', 'case-name', name + (NICKNAMES[id] ? ` · ${NICKNAMES[id]}` : '')), el('span', 'alg'), el('span', 'time'), el('span', 'stm'), el('span', 'marks'));
    fillRow(row, x);
    return row;
  }
  function fillRow(row, { set, k, i, c }) {
    const id = NAMES[set][k][i][0], a = ordered(id, c)[0], mark = markOf(set, id), [, , alg, time, moves, signs] = row.children;
    alg.innerHTML = a ? algHtml(a) : ''; time.textContent = a ? secs(set, a) : ''; moves.textContent = a ? a.stm : '';
    paintMark(row, mark);
    signs.innerHTML = `${c.proven ? `<i class="m-proven" title="${esc(caption('algs.proven.title'))}">◆</i>` : ''}${mainsOf(id).length ? '<i class="m-main" title="your alg">★</i>' : ''}${mark ? `<i class="m-${mark}" title="${mark}">${mark === 'known' ? '✓' : '●'}</i>` : ''}`;
  }
  // slowest or longest first: where there is most to gain
  const ORDERS = { time: (id, c) => (ordered(id, c)[0] || { cs: -1 }).cs, moves: (id, c) => (ordered(id, c)[0] || { stm: -1 }).stm };
  const tileOf = t => (t.closest ? t.closest('.case-tile, .review-row, .case-row') : null);
  const place = b => ({ set: b.dataset.set, k: +b.dataset.k, i: +b.dataset.i });
  function paintMark(b, mark) { b.classList.toggle('known', mark === 'known'); b.classList.toggle('in-progress', mark === 'learning'); }
  // a pick made in the list or with a number key, shown wherever the case is
  function choose({ set, k, i }, alg, also) {
    const id = NAMES[set][k][i][0], x = list[at(set, k, i)], c = x && x.c;
    pickAlg(set, id, c || shown.c, alg, also);
    if (c && elOf(x) && x.el.classList.contains('review-row')) fillReview(x.el, x);
    if (c && elOf(x) && x.el.classList.contains('case-row')) fillRow(x.el, x);
    if (shown && shown.id === id && shown.set === set) { shown.alg = alg; renderAlgs(); freshen(); } else renderMenu();
    renderShow();
  }
  let brush = 'known';
  function flip(b, mark) {
    const { set, k, i } = place(b), id = NAMES[set][k][i][0];
    if (markOf(set, id) === mark) return;
    setMark(set, [id], mark);
    if (b.classList.contains('case-row')) fillRow(b, list[at(set, k, i)]); else paintMark(b, mark);
    renderProgress();
    renderMenu();
  }
  // a second tap takes the mark away
  const strokeOn = (b) => { const { set, k, i } = place(b); return markOf(set, NAMES[set][k][i][0]) === brush ? '' : brush; };
  function bindGrid() {
    const grid = $('case-grid');
    grid.addEventListener('click', (e) => {
      const a = e.target.closest('.review-alg'), row = a && tileOf(a);
      if (!row) return;
      e.stopImmediatePropagation();
      const p = place(row);
      select(at(p.set, p.k, p.i), { open: true, alg: a.dataset.alg });
      choose(p, a.dataset.alg, e.shiftKey);
    });
    grid.addEventListener('click', (e) => { const b = tileOf(e.target); if (b && !learnMode) { const p = place(b); select(at(p.set, p.k, p.i), { open: true }); } });
    grid.addEventListener('pointerdown', (e) => { const b = tileOf(e.target); if (!b || !learnMode) return; e.preventDefault(); paint = { mark: strokeOn(b) }; flip(b, paint.mark); });
    grid.addEventListener('pointerover', (e) => {
      const b = tileOf(e.target);
      if (b && learnMode && paint && e.buttons) flip(b, paint.mark);
    });
    document.addEventListener('pointerup', () => { paint = null; });
  }

  // the cases on screen, in order, and the selected one of them: { set, k, i, alg }
  let list = [], sel = null;
  const keyOf = x => `${x.set} ${x.k} ${x.i}`;
  const last = {};       // set -> the case selected in it last
  const wide = matchMedia('(min-width: 761px)');   // the case beside the list; else a sheet under it
  const at = (set, k, i) => list.findIndex(x => x.set === set && x.k === k && x.i === i);
  const elOf = x => (x.el && x.el.isConnected ? x.el : null);
  const isOpen = () => !$('case-panel').hidden;
  function paintSelected(on = sel) {
    const box = $('case-grid').hidden ? $('match-list') : $('case-grid');
    box.querySelectorAll('[aria-current], [tabindex="0"]').forEach((b) => { b.removeAttribute('aria-current'); b.tabIndex = -1; });
    const x = on && list[at(on.set, on.k, on.i)], b = x && elOf(x);
    if (b) { b.setAttribute('aria-current', 'true'); b.tabIndex = 0; }
    return b;
  }
  // case n of the list: marked at once, shown in the panel, in view. open: asked for (its link is in the address, a phone's sheet comes up)
  function select(n, { open = false, focus = open, alg = null } = {}) {
    const x = list[n];
    if (!x) return;
    column = null;
    sel = { set: x.set, k: x.k, i: x.i };
    last[x.set] = sel;
    const b = paintSelected();
    if (b && open) { b.scrollIntoView({ block: 'nearest' }); if (focus) b.focus({ preventScroll: true }); }
    if (open || wide.matches || isOpen()) openCase(x.set, x.k, x.i, alg || x.alg || null, open);
  }
  // after the list has changed: the same case, else the last one of this set, else the first
  function keepSelected() {
    const has = x => x && at(x.set, x.k, x.i) >= 0;
    if (sel && sel.set === view.set && sel.linked) { paintSelected(); return; }
    const want = [sel, last[view.set]].find(has) || list[0];
    if (!want) { closePanel(); return; }
    if (wide.matches || isOpen()) select(at(want.set, want.k, want.i)); else if (list[0].el) list[0].el.tabIndex = 0;
  }
  const here = () => (sel ? at(sel.set, sel.k, sel.i) : -1);
  // the subset before or after the one on screen, where a set is shown a subset at a time
  function besideSub(d) {
    const S = AlgData.set(view.set), ks = currentSubs();
    if ($('alg-search').value || ks.length > 1) return null;
    const l = inOrder(S, S.subs.map((_, i) => i)), k = l[l.indexOf(ks[0]) + d]; return k === undefined ? null : k;
  }
  let turning = false;
  async function turnSub(d) {
    const S = AlgData.set(view.set), k = besideSub(d);
    if (turning || k === null) return;
    turning = true;
    const focus = !inPanel();
    showGroup(k);
    sel = null;
    delete last[S.id];
    await renderSet();
    turning = false;
    if (list.length) select(d > 0 ? 0 : list.length - 1, { open: true, focus });
  }
  function move(d) {
    const n = here(), to = n + d;
    if (n >= 0 && Math.abs(d) === 1 && !list[to] && besideSub(d) !== null) { turnSub(d); return; }
    select(n < 0 ? 0 : Math.max(0, Math.min(list.length - 1, to)), { open: true, focus: !inPanel() });
  }
  // the first case of the group before or after
  function moveGroup(d) {
    const n = here(), first = m => list.findIndex(x => x.head === list[m].head);
    if (n < 0 || list[n].head === undefined) return;
    let m = d > 0 ? list.findIndex((x, i) => i > n && x.head !== list[n].head) : first(n);
    if (d < 0) m = m === n && n ? first(n - 1) : m;
    if (m < 0 || m === n) { if (besideSub(d) !== null) turnSub(d); return; }
    select(m, { open: true, focus: !inPanel() });
  }
  // typing a name goes to its case
  let typedName = '', typedAt = 0;
  function jumpTo(ch) {
    const t = performance.now(), nameOf = x => NAMES[x.set][x.k][x.i][1].toLowerCase();
    typedName = t - typedAt < 900 ? typedName + ch.toLowerCase() : ch.toLowerCase();
    typedAt = t;
    const words = list.map(x => [nameOf(x), ...nameOf(x).split(/[^a-z0-9+-]+/)]);
    let n = words.findIndex(w => w.includes(typedName));
    if (n < 0) n = words.findIndex(w => w.some(y => y.startsWith(typedName)));
    if (n >= 0) select(n, { open: true, focus: !inPanel() });
  }
  const inPanel = () => $('case-panel').contains(document.activeElement) || $('case-controls').contains(document.activeElement);
  // the case above or below: the nearest one of the next row, over group headings too; a short row on the way does not lose the column
  let column = null;
  function moveRow(d) {
    const n = sel ? at(sel.set, sel.k, sel.i) : -1, b = n >= 0 && elOf(list[n]);
    if (!b) { move(d); return; }
    const from = b.getBoundingClientRect(), mid = r => r.left + r.width / 2, want = column === null ? mid(from) : column;
    let best = -1, off = Infinity, top = null;
    for (let m = n + d; list[m] && elOf(list[m]); m += d) {
      const r = list[m].el.getBoundingClientRect();
      if (Math.abs(r.top - from.top) < 4) continue;
      if (top === null) top = r.top; else if (Math.abs(r.top - top) >= 4) break;
      const o = Math.abs(mid(r) - want);
      if (o < off) { off = o; best = m; }
    }
    if (best < 0) return;
    select(best, { open: true, focus: !inPanel() });
    column = want;
  }

  // one set
  const message = (key) => { $('case-grid').innerHTML = `<p class="grid-empty">${esc(caption(key))}</p>`; };
  // the subsets on screen: all of a set, or one of a big set's
  function currentSubs() {
    const S = AlgData.set(view.set);
    const all = S.subs.map((_, i) => i), of = key => S.subs.findIndex(x => x[0] === key), one = S.whole ? of(only[S.id]) : only[S.id] === ALL ? -1 : Math.max(0, of(view.sub[S.id]));
    return one < 0 ? all : [one];
  }
  // the one group to show of a set, k null: all of them. (kept while the page is open: a set of one page is whole again next time)
  const ALL = '*', only = {};
  function showGroup(k) { const S = AlgData.set(view.set), key = k === null ? ALL : S.subs[k][0]; if (S.whole) only[S.id] = key; else if (k === null) only[S.id] = ALL; else { delete only[S.id]; view.sub[S.id] = key; } saveView(); }
  // a case is opened: its group has to be on screen
  function withCase(set, k) { const S = AlgData.set(set), key = S.subs[k][0]; if (S.whole) { if (only[set] !== key) delete only[set]; } else { view.sub[set] = key; } }
  // OLL's groups by the numbers of their cases, as on every sheet
  const inOrder = (S, ks) => (S.id !== 'oll' ? ks : ks.map(k => [k, Math.min(...NAMES.oll[k].map(c => +c[1].match(/\d+/)[0]))]).sort((a, b) => a[1] - b[1]).map(x => x[0]));
  // the groups: one of them alone, or all
  function renderChips(ks) {
    const S = AlgData.set(view.set), box = $('group-chips'), on = currentSubs(), now = on.length > 1 ? null : on[0];
    box.innerHTML = '';
    $('group-menu').hidden = ks.length < 2;
    $('group-now').textContent = now === null ? caption('algs.group.all') : S.subs[now][1];
    if (ks.length < 2) return;
    for (const k of [null, ...ks]) {
      const [, label, , pic] = k === null ? ['', caption('algs.group.all')] : S.subs[k], b = el('button', 'slot-chip', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(k === now));
      if (pic) {
        const canvas = el('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        b.classList.add('pair-chip');
        b.prepend(canvas);
        picture(canvas, S.id, pic);
      }
      b.addEventListener('click', () => { $('group-menu').open = false; showGroup(k); sel = null; renderSet(); });
      box.appendChild(b);
    }
  }
  // what the list may show of a set, each with how many cases it has; what has none is not offered
  let cases = [];
  let chosenIn = '';      // the set in which the cases to show were chosen
  const shows = (what, { set, k, i, c }) => { const id = NAMES[set][k][i][0]; return what === 'all' || (what === 'better' ? myRank(id, c) > 1 : what === 'mine' ? mainsOf(id).length > 0 : markOf(set, id) === (what === 'learn' ? '' : what)); };
  // what the simple page leaves out stays where it is in use (styles.css: the simple page)
  function showInUse() {
    const mark = (on, sel) => document.querySelectorAll(sel).forEach(x => x.classList.toggle('in-use', !!on));
    mark(view.look !== 'cases', '#look-seg');
    mark(!AlgData.set(view.set).whole || currentSubs().length < 2, '#group-menu');
    mark(view.show !== 'all' || Object.keys(marks.known).length || Object.keys(marks.learning).length || marks.sets.length, '#show-menu');
    mark(learnMode || pref('triggers', false) || pref('fingertricks', false), '#more-menu');
    mark(sortBy() !== 'rank', '.alg-heads');
  }
  function renderShow() {
    showInUse();
    $('share-algs').hidden = !mainCases().length; $('one-hand').hidden = !canOneHand(); $('one-hand').textContent = caption('onehand.title');
    document.querySelectorAll('#show-menu [data-show]').forEach((b) => {
      const what = b.dataset.show, is = what === view.show, n = cases.filter(x => shows(what, x)).length;
      b.textContent = `${caption(`algs.show.${what}`)}${what === 'all' ? '' : ` (${n})`}`;
      b.setAttribute('aria-pressed', String(is));
      b.hidden = !n && !is && what !== 'all';
      if (is) $('show-now').textContent = b.textContent;
    });
  }
  function renderProgress() {
    const S = AlgData.set(view.set), n = knownCount(S.id);
    $('progress').textContent = n ? `${caption('algs.progress', { known: n, total: S.n })} ·` : '';
    renderShow();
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
  // the cases under their headings, as pictures, lines or with all their best algs
  function draw(items, mine) {
    const grid = $('case-grid');
    grid.classList.toggle('review', view.look === 'review');
    grid.classList.toggle('table', view.look === 'table');
    grid.innerHTML = '';
    let n0 = 0, head = '', part = null;
    // a slice per frame, so that a big set never holds the page up
    const add = () => {
      if (mine !== turn) return;
      const frag = document.createDocumentFragment();
      for (const until = performance.now() + 7; n0 < items.length && (n0 % 12 || performance.now() < until); n0++) {
        const x = items[n0];
        if (!part || x.head !== head) {
          const group = frag.appendChild(el('section', 'grid-part'));
          if (x.head) group.appendChild(el('h3', 'grid-group', x.head));
          part = group.appendChild(el('div', 'tiles')); head = x.head;
        }
        x.el = part.appendChild(view.look === 'review' ? reviewRow(x) : view.look === 'table' ? tableRow(x) : tile(x.set, x.k, x.i, x.c));
        if (sel && x.k === sel.k && x.i === sel.i && sel.set === x.set) found = x.el;
      }
      grid.appendChild(frag);
      // (the selected case of a big set comes later than the first ones)
      if (found && n0 > 12) { paintSelected(); found.scrollIntoView({ block: 'nearest' }); }
      found = null;
      if (!$('alg-search').value) atPlace(n0 >= items.length);
      if (n0 < items.length) requestAnimationFrame(add);
    };
    let found = null;
    add();
  }
  function renderLook() {
    document.querySelectorAll('#grid-tools [data-look]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.look === view.look)));
    $('learn-mode').hidden = view.look === 'review';
  }
  const worthPlan = () => { const p = profile(), m = p && p.answers && p.answers.method && methodById(p.answers.method[Hand.get()]); return !!(MAN && MAN.worth && m) && AlgWorth.planOf(m, set => marks.sets.includes(set)); };
  async function renderWorth() {
    searchView(); const mine = turn, grid = $('case-grid'); closePanel(); list = [];
    $('match-list').hidden = true; grid.hidden = false; grid.className = 'case-grid'; $('set-name').textContent = caption('worth.title'); renderMenu(); message('algs.loading');
    let data; try { [data] = await Promise.all([AlgData.getJSON(`worth/worth.json?v=${MAN.worth.worth}`), loadAllNames()]); } catch (e) { if (mine === turn) message('algs.loadFailed'); return; }
    if (mine !== turn) return;
    const p = profile(), show = () => AlgWorth.draw({ box: grid, note: $('subset-note'), data, hand: hand(), method: methodById(p.answers.method[Hand.get()]), names: set => NAMES[set], set: id => AlgData.set(id), mark: markOf, nick: name => NICKNAMES[`oll/${name.toLowerCase().replace(' ', '-')}`],
      setMark: (set, ids, mark) => setMark(set, ids, mark), load: (set, k) => AlgData.subset(set, k, hand()), picture: (c, set, state) => picture(c, set, state),
      open: (set, k, i) => { withCase(set, k); view.show = 'all'; pushHash(NAMES[set][k][i][0]); sel = last[set] = { set, k, i, linked: true }; openSet(set); openCase(set, k, i); } });
    show();
  }
  // ---- the algs in use that lose time with one hand, of every set
  const usedSets = (a) => [...new Set([...Object.keys(a.main), ...Object.keys(a.known)].map(id => id.split('/')[0]).concat(marks.sets))].filter(id => AlgData.set(id));
  const canOneHand = () => Hand.get() === 'oh' && !!profile() && usedSets(cubeProfiles.algs(profile().id, '2h')).length > 0;
  async function renderOneHand() {
    searchView(); const mine = turn, grid = $('case-grid'), p = profile(), a = cubeProfiles.algs(p.id, '2h'), m = Hand.mirrored() ? 'm' : ''; closePanel(); list = [];
    $('match-list').hidden = true; grid.hidden = false; grid.className = 'case-grid'; $('set-name').textContent = caption('onehand.title'); renderMenu(); message('algs.loading');
    const cases = [], sets = usedSets(a);
    try {
      await Rhythm.model();
      for (const set of sets) {
        await loadNames(set); const n = NAMES[set].reduce((x, l) => x + l.length, 0), whole = marks.sets.includes(set);
        for (const [k, l] of NAMES[set].entries()) {
          const at = l.map(([id], i) => ({ id, i })).filter(({ id }) => !a.oneHand[id] && (a.main[id] || a.known[id] || whole)); if (!at.length) continue;
          const [two, one] = await Promise.all([AlgData.subset(set, k, `2h${m}`), AlgData.subset(set, k, `oh${m}`)]); if (mine !== turn) return;
          for (const { id, i } of at) if (two[i].raw.length && one[i].raw.length) cases.push({ set, k, i, id, n: n, state: one[i].state, main: a.main[id] || [], two: two[i].algs.filter(x => !x.open), one: one[i].algs.filter(x => !x.open) });
        }
      }
    } catch (e) { if (mine === turn) message('algs.loadFailed'); return; }
    if (mine !== turn) return;
    const models = {}, price = (set, alg, hand) => { const x = models[set] || (models[set] = TimeModel.model(hand).forSet(set.toUpperCase())), t = AlgTools.mirrorAlg, own = (m ? t(alg) : alg).split(' ').map(AlgTools.short).join(' '), M = TimeModel.model(hand).M_ALL; try { const cs = Math.round(100 * M * x.time(own)), cost = Math.round(100 * M * x.score(own)); return Number.isFinite(cs) && Number.isFinite(cost) ? { cs, cost } : null; } catch (e) { return null; } };
    const rows = AlgHands.rows(cases, price);
    AlgHands.draw({ box: grid, note: $('subset-note'), rows, any: cases.length > 0, title: r => caseTitle(r.set, NAMES[r.set][r.k][r.i][1]), secs: (r, x) => secs(r.set, x), html: x => algHtml(x), picture: (c, r) => picture(c, r.set, r.state), used: id => cubeProfiles.algs(p.id, 'oh').main[id] || [],
      take: (r, alg) => { const had = (cubeProfiles.algs(p.id, 'oh').main[r.id] || []); for (const x of had) cubeProfiles.setMainAlg(p.id, r.id, x, false); if (had.includes(alg)) for (const x of r.main) cubeProfiles.setMainAlg(p.id, r.id, x, true); else cubeProfiles.setMainAlg(p.id, r.id, alg, true); readMarks(); },
      open: (r) => { withCase(r.set, r.k); view.show = 'all'; pushHash(r.id); sel = last[r.set] = { set: r.set, k: r.k, i: r.i, linked: true }; openSet(r.set); openCase(r.set, r.k, r.i); } });
  }
  async function renderSet() {
    if (oneHand && canOneHand()) return renderOneHand();
    if (worth && worthPlan()) return renderWorth();
    worth = oneHand = false;
    const mine = ++turn, S = AlgData.set(view.set), h = hand();
    $('match-list').hidden = true;
    $('search-note').textContent = '';
    const grid = $('case-grid');
    grid.hidden = false;
    $('grid-tools').hidden = false;
    resetPictures();
    $('set-name').textContent = S.name;
    $('subset-note').textContent = '';
    renderMenu();
    const ks = currentSubs();
    if (S.whole) $('group-menu').hidden = true; else renderChips(S.subs.map((_, i) => i));
    renderDev();
    $('show-menu').hidden = false;
    renderLook();
    $('table-heads').hidden = view.look !== 'table';
    document.querySelectorAll('#table-heads [data-order]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.order === view.order)));
    if (!ks.every(k => AlgData.loaded(S.id, k, h))) message('algs.loading');
    let lists;
    try { [lists] = await Promise.all([Promise.all(ks.map(k => AlgData.subset(S.id, k, h))), loadNames(S.id)]); } catch (e) { if (mine === turn) message('algs.loadFailed'); return; }
    if (mine !== turn) return;
    const items = [];
    cases = [];
    let sum = 0, n = 0;
    const order = inOrder(S, ks);
    order.forEach(k => lists[ks.indexOf(k)].forEach((c, i) => {
      const best = Moves.any() ? ordered(NAMES[S.id][k][i][0], c)[0] : c.top;
      if (best) { sum += AlgData.seconds(S.id, best, h); n++; }
      cases.push({ set: S.id, k, i, c });
    }));
    // (chosen in another set, and nothing here is like that: all of them)
    if (view.show !== 'all' && chosenIn !== S.id && !cases.some(x => shows(view.show, x))) { view.show = 'all'; saveView(); }
    for (const x of cases) if (shows(view.show, x)) items.push({ ...x, head: [ks.length > 1 ? S.subs[x.k][1] : '', x.c.sub].filter(Boolean).join(' · ') });
    if (n) $('subset-note').replaceChildren(...Pace.words('algs.step', { t: (sum / n * Pace.factor(hand(), { set: S.id })).toFixed(2) }, hand()));
    renderProgress();
    // (sorted, the groups fall away)
    const by = view.look === 'table' && ORDERS[view.order];
    if (by) { const v = new Map(items.map(x => [x, by(NAMES[S.id][x.k][x.i][0], x.c)])); items.sort((a, b) => v.get(b) - v.get(a)); for (const x of items) x.head = ''; }
    list = items;
    if (S.whole) renderChips(inOrder(S, S.subs.map((_, i) => i)));
    if (!items.length) { closePanel(); message(view.show === 'better' ? 'algs.better.none' : view.show === 'mine' ? 'algs.mine.none' : view.show === 'learn' ? 'algs.allKnown' : view.show === 'learning' ? 'algs.noneLearning' : 'algs.noneKnown'); if (view.show !== 'all') { const b = el('button', 'btn', caption('algs.show.all')); b.type = 'button'; b.addEventListener('click', () => { view.show = 'all'; saveView(); renderSet(); }); grid.append(b); } return; }
    draw(items, mine);
    keepSelected();
    performance.mark('algs-set-shown');
  }

  // search: by case name here, by moves in the worker
  let matches = [], active = -1, typedNow = null, worker = null, asked = 0;
  // (by name the tools stay: the cases found are shown as those of a set)
  function searchView(names = false) {
    turn++;
    $('grid-tools').hidden = !names;
    for (const id of ['group-menu', 'show-menu', 'table-heads']) $(id).hidden = true;
    renderLook();
    for (const id of ['group-chips', 'progress', 'subset-note']) $(id).textContent = '';
    $('dev-note').hidden = true;
    $('set-name').textContent = caption('algs.searchTab');
    resetPictures();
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
    searchView(true);
    await loadAllNames().catch(() => null);
    const index = await words();
    if (mine !== asked) return;
    const hits = [], best = {};
    for (const x of index) {
      let exact = 0;
      if (typed.every((w) => { if (x.w.includes(w)) { exact++; return true; } return x.w.some(y => y.startsWith(w)); })) { hits.push({ x, exact }); best[x.set] = Math.max(best[x.set] || 0, exact); }
    }
    // a set that is named first, then the one on screen, then the sets that have it word for word
    const here = x => (typed.includes(AlgData.set(x.set).name.toLowerCase()) ? 2 : 0) + (x.set === view.set ? 1 : 0);
    hits.sort((a, b) => here(b.x) - here(a.x) || best[b.x.set] - best[a.x.set] || a.x.si - b.x.si || b.exact - a.exact || a.x.k - b.x.k || a.x.i - b.x.i);
    const items = hits.slice(0, 60).map(({ x }) => ({ set: x.set, k: x.k, i: x.i, c: AlgData.loaded(x.set, x.k, hand()), head: AlgData.set(x.set).name }));
    // (a picture can wait for its case, a line of algs cannot)
    if (view.look !== 'cases') await Promise.all(items.map(async (x) => { x.c = x.c || (await AlgData.subset(x.set, x.k, hand()).catch(() => [])); if (Array.isArray(x.c)) x.c = x.c[x.i]; }));
    else for (const x of items) if (x.c) x.c = x.c[x.i];
    if (mine !== asked) return;
    $('match-list').hidden = true;
    $('case-grid').hidden = false;
    resetPictures();
    list = view.look === 'cases' ? items : items.filter(x => x.c);
    draw(list, turn);
    $('search-note').textContent = hits.length > 60 ? caption('algs.matches.cases', { shown: 60, total: hits.length }) : '';
    if (!hits.length) message('algs.empty');
    sel = null;
    if (list.length) select(0); else closePanel();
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
  let sheet = null;    // the pasted sheet the worker is reading: { id, got }
  function startWorker() {
    if (!worker) {
      worker = new Worker('js/alg-search-worker.js?v=29978949');
      worker.onmessage = (e) => {
        if (e.data.sheet) { if (sheet && e.data.sheet === sheet.id) sheet.got(e.data); return; }
        if (e.data.id !== asked || !typedNow) return;
        showMatches(e.data);
      };
    }
    return worker;
  }
  function askWorker(typed) {
    startWorker().postMessage({ id: ++asked, ...typed, hand: hand() });
  }
  async function showMatches({ rows, solves, total, complete }) {
    const mine = asked;
    const got = rows.map(r => ({ ...r, c: r, a: r }));
    await Promise.all([...new Set([...rows, ...solves].map(r => r.set))].map(loadNames)).catch(() => null);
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
        b.addEventListener('click', () => openCase(s.set, s.k, s.i, null, true));
        if (x) note.append(' · ');
        note.append(b);
      });
    } else if (complete && !rows.length && typedNow.done.length > 5) note.textContent = caption('algs.note.none');
    else if (total > rows.length) note.textContent = caption('algs.matches', { shown: rows.length, total });
    renderGhost();
  }
  function renderMatches(complete = true) {
    const box = $('match-list');
    box.innerHTML = '';
    list = matches;
    resetPictures();
    matches.forEach((m, x) => {
      const row = el('button', `match-row${x === active ? ' active' : ''}`);
      row.type = 'button';
      const canvas = el('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const text = el('span', 'match-text');
      text.innerHTML = `<span class="case-name">${esc(caseTitle(m.set, NAMES[m.set][m.k][m.i][1]))}</span><span class="alg">${algHtml(m.a, typedNow.done.length)}</span>`;
      row.append(canvas, text, el('span', 'match-time', secs(m.set, m.a)));
      row.addEventListener('click', () => pick(x, true));
      m.el = box.appendChild(row);
      picture(canvas, m.set, m.c.state);
    });
    if (matches.length) pick(Math.max(0, active)); else { closePanel(); box.textContent = caption(complete ? 'algs.noMatch' : 'algs.loading'); }
  }
  const pick = (n, open = false) => { sel = null; select(n, { open }); };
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
        if (m) pick(Math.max(0, active), true); else select(Math.max(0, sel ? at(sel.set, sel.k, sel.i) : 0), { open: true });
      } else if (e.key === 'ArrowDown' && !typedNow) { e.preventDefault(); select(Math.max(0, sel ? at(sel.set, sel.k, sel.i) : 0), { open: true }); } else if (e.key === 'Escape') { input.value = ''; updateSearch(); }
    });
  }
  // (the marks are two-handed)
  function syncTricks() {
    const two = Hand.get() === '2h';
    $('fingertricks-row').hidden = !two;
    $('grip-key').hidden = !two || !pref('fingertricks', false);
    if (two && pref('fingertricks', false) && typeof TimeModel === 'undefined') Rhythm.model().then(() => { if (shown) renderAlgs(); }, () => {});
  }
  function bindTools() {
    const menus = [...document.querySelectorAll('#grid-tools .menu')], shut = (but = null) => { for (const m of menus) if (m !== but) m.open = false; };
    document.addEventListener('pointerdown', (e) => shut(e.target.closest('.menu')));
    for (const m of menus) {
      m.addEventListener('click', (e) => { if (e.target.closest('.menu-body button')) m.open = false; });
      m.addEventListener('keydown', (e) => { if (e.key === 'Escape' && m.open) { e.stopPropagation(); m.open = false; m.firstChild.focus(); } });
    }
    $('one-hand').addEventListener('click', () => { $('show-menu').open = false; pushHash('one-hand'); leavePlace(); worth = false; oneHand = true; showSets(false); updateSearch(); $('set-scroll').scrollTop = 0; });
    document.querySelectorAll('#grid-tools [data-show]').forEach(b => b.addEventListener('click', () => { view.show = b.dataset.show; chosenIn = view.set; saveView(); if (sel) sel.linked = false; renderSet(); }));
    document.querySelectorAll('#table-heads [data-order]').forEach(b => b.addEventListener('click', () => { view.order = b.dataset.order; saveView(); renderSet(); }));
    document.querySelectorAll('#grid-tools [data-look]').forEach(b => b.addEventListener('click', () => { view.look = b.dataset.look; saveView(); if (learnMode) $('learn-mode').click(); updateSearch(); }));
    const learn = $('learn-mode');
    learn.textContent = caption('algs.learn.button');
    learn.addEventListener('click', () => {
      learnMode = !learnMode;
      learn.setAttribute('aria-pressed', String(learnMode));
      document.body.classList.toggle('learning', learnMode);
      $('learn-hint').hidden = !learnMode;
    });
    $('learn-hint').append(markButtons(() => brush, (m) => { brush = m; }), el('span', '', caption('algs.learn.hint')));
    const triggers = $('triggers');
    triggers.checked = pref('triggers', false);
    triggers.addEventListener('change', () => { setPref('triggers', triggers.checked); if (shown) renderAlgs(); if (typedNow) renderMatches(); });
    const tricks = $('fingertricks');
    tricks.checked = pref('fingertricks', false);
    tricks.addEventListener('change', () => { setPref('fingertricks', tricks.checked); syncTricks(); if (shown) renderAlgs(); });
    syncTricks();
    document.querySelectorAll('.alg-heads [data-sort]').forEach(b => b.addEventListener('click', () => { setPref('algSort', b.dataset.sort); if (shown) renderAlgs(); }));
    bindExport();
  }

  // the open case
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
  const TAP = 6;   // a finger that moved less than this did not drag
  const side = () => (shown && (shown.from || AlgData.set(shown.set).side)) || '';
  // a last-layer case from each of its four sides, beside the cube
  const TURNS = ['', 'y', 'y2', "y'"];
  function drawViews() {
    const box = $('case-views'), S = AlgData.set(shown.set);
    if (S.view === 'cube' || S.side) { box.replaceChildren(); return; }
    box.replaceChildren(...TURNS.map((t, k) => { const b = el('button'), c = el('canvas'); b.type = 'button'; b.dataset.from = t; b.title = caption(`algs.view.${k}`); b.setAttribute('aria-label', b.title); if (t === shown.from) b.setAttribute('aria-current', 'true'); CaseDiagram.topView(c, CasePanel.turned(shown.c.state, k).join('')); b.append(c); return b; }));
  }
  function caseCube() {
    if (cube) { cube.setSide(side()); return cube; }
    cube = new PixelCube($('case-cube'), { resolution: 'smooth' });
    cube.setSide(side());
    theme();
    player = new CubePlayer(cube, () => {});
    player.rhythm = () => { const a = shown && algsOf(shown.id, shown.c).find(x => x.alg === shown.alg), f = a && Pace.factor(hand(), { set: shown.set }); return a ? Rhythm.turns([{ moves: a.pre }, { moves: a.alg, seconds: f * a.cs / 100 }, { moves: a.post }], hand(), f) : null; };
    Rhythm.model().catch(() => {});
    player.setArrows(pref('arrow', false));
    speed();
    return cube;
  }
  function theme() { cube.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: true, shadow: cssVar('--shadow') || undefined }); }
  function speed() { const s = Number(pref('animSpeed', 1)); player.speed = s || 1; player.animated = s > 0; }
  // whether the solver knows the alg that is shown, apart from the star
  function renderMark() {
    const { set, id, c, ranks } = shown, alg = shown.alg || inUse(id, c)[0];
    $('case-mark').replaceChildren();
    if (alg && ranks) $('case-mark').append(markButtons(() => algMark(set, id, c, alg), (m) => { setAlgMark(set, id, c, alg, m); shown.alg = alg; renderAlgs(); freshen(); }));
  }
  function showAlg(a, play = false) {
    const other = shown.alg !== a.alg;
    shown.alg = a.alg;
    if (other) renderMark();
    { const main = mainsOf(shown.id).includes(a.alg), r = shown.ranks && shown.ranks.get(a.alg); $('case-alg').innerHTML = algHtml(a); $('case-alg-n').textContent = caption('algs.mark.of', { n: r || '' }); $('case-stage-time').textContent = secs(shown.set, a); $('case-main').setAttribute('aria-pressed', String(main)); $('case-main').title = caption(main ? 'algs.main.clear' : 'algs.main.set'); $('case-compare').disabled = $('alg-list').children.length < 2; }
    caseCube();
    clearTimeout(holdTimer);
    player.pause();
    player.setSequence([a.pre, a.alg, a.post].join(' ').split(' ').filter(Boolean), [], 0, CaseDiagram.toColours(shown.c.state), { instant: true });
    if (play && !player.arrows) holdTimer = setTimeout(() => { if (shown && shown.alg === a.alg && isOpen()) player.play(); }, HOLD_MS);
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
    const main = mainsOf(id), by = SORTS[sort], groups = byTurns(Moves.order(algsOf(id, c), costOf));
    if (by) groups.sort((x, y) => by(x[0], y[0]));
    const mine = g => g.some(a => main.includes(a.alg));
    return main.length ? [...groups.filter(mine), ...groups.filter(g => !mine(g))] : groups;
  }
  // where each alg ranks among a case's different ones
  const ranksOf = (id, c) => new Map(byTurns(algsOf(id, c)).flatMap((g, i) => g.map(a => [a.alg, i + 1])));
  const rankOf = (alg) => { const r = ranksOf(shown.id, shown.c); return { n: r.get(alg) || 0, total: Math.max(0, ...r.values()) }; };
  // the chance of every different alg to be the fastest of the case: Map(alg -> 0..1), or null (one-handed)
  function chancesOf(id, c) {
    const groups = byTurns(algsOf(id, c).filter(a => !a.open)), p = Confidence.chances(groups.map(g => Math.min(...g.map(a => a.cs)) / 100), Hand.get()), of = new Map();
    if (!p) return null;
    groups.forEach((g, i) => g.forEach(a => of.set(a.alg, p[i])));
    of.first = p[0];
    of.n = groups.length;
    return of;
  }
  const percent = p => (p < 0.01 ? '<1' : p > 0.99 ? '>99' : String(Math.round(100 * p)));
  // the record of Train, read again when the page comes back into view
  let trained = null;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) trained = null; });
  Records.here.need('drill').then(() => { trained = null; if (shown) renderAlgs(); });
  // two algs side by side (alg-compare.js): against: the one waiting for its other; two: those shown, for the case they belong to
  let against = '', two = null;
  function pickOther(alg) { against = alg; two = null; renderAlgs(); const r = $('alg-list').querySelector('.alg-move:not(.held)'); if (r) r.focus({ preventScroll: true }); }
  function compareWith(alg) { if (alg === against) return; two = { id: shown.id, hand: hand(), algs: [against, alg] }; against = ''; renderAlgs(); }
  function endCompare() { const back = two ? two.algs[0] : against; against = ''; two = null; renderAlgs(); const r = [...$('alg-list').children].find(x => x.dataset.alg === back); if (r) r.focus({ preventScroll: true }); }
  function renderCompare() {
    const algs = algsOf(shown.id, shown.c), of = two && two.id === shown.id && two.hand === hand() ? two.algs.map(t => algs.find(a => a.alg === t)) : [];
    if (two && (of.length < 2 || of.includes(undefined))) two = null;
    if (against && !algs.some(a => a.alg === against)) against = '';
    $('compare-pick').hidden = !against;
    $('alg-list').hidden = document.querySelector('.alg-heads').hidden = !!two; $('alg-compare').hidden = !two;
    for (const li of $('alg-list').children) li.classList.toggle('held', li.dataset.alg === against);
    if (!two) return;
    const at = shown, draw = () => {
      if (shown !== at || !two) return;
      $('alg-compare').replaceChildren(AlgCompare.view(of, { hand: hand(), secs: a => secs(at.set, a), seconds: a => AlgData.seconds(at.set, a, hand()) * Pace.factor(hand(), { set: at.set }), mains: mainsOf(at.id), back: endCompare,
        race: `train.html#race/${encodeURIComponent(JSON.stringify({ algs: of.map(a => a.alg), name: caseTitle(at.set, NAMES[at.set][at.k][at.i][1]), back: at.id }))}`,
        choose: alg => choose(at, alg, false), other: k => pickOther(two.algs[1 - k]) }));
    };
    Rhythm.model().then(draw, draw);
  }
  function renderAlgs() {
    const { set, id, c } = shown, list = $('alg-list'), main = mainsOf(id);
    list.innerHTML = '';
    document.querySelectorAll('.alg-heads [data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === sortBy())));
    // how it goes in Train, and the way there
    trained = trained || Drill.store(localStorage, profileKey('cubetree.drill'));
    const past = trained.stats(hand())[id];
    $('case-mine').textContent = past && past.times.length ? caption('algs.trained', { t: Drill.middle(past.times).toFixed(2), ok: past.oks.filter(Boolean).length, n: past.oks.length }) : '';
    $('case-train').textContent = caption('algs.practice'); $('case-train').title = caption('algs.train', { set: AlgData.set(set).name });
    $('case-train').href = `train.html#set/${set}`;
    // (proven for the alg by itself: the order also counts how it fits into a solve)
    const proven = c.proven ? provenOf(c) : null;
    const sure = chancesOf(id, c), ranks = ranksOf(id, c);
    $('case-sure').textContent = sure && sure.n > 1 ? caption('algs.sure', { p: percent(sure.first), s: (Confidence.SIGMA[Hand.get()] * Pace.factor(hand(), { set })).toFixed(2) }) : '';
    $('case-sure').title = caption('algs.sure.title');
    const rows = grouped(id, c, sortBy()).flatMap((g) => { const open = shown.open.has(g[0].alg) || g.slice(1).some(a => a.alg === shown.alg || a.own || a === proven || main.includes(a.alg)); return [[g[0], g.length - 1, open], ...(open ? g.slice(1).map(a => [a, -1]) : [])]; });
    shown.ranks = ranks;
    renderMark();
    for (const [a, more, open] of rows) {
      const li = el('li', `alg-move${main.includes(a.alg) ? ' main' : ''}${a === proven ? ' proven' : ''}${more < 0 ? ' sub' : ''}${Moves.allowed(a.alg) ? '' : ' never'}${a.alg === shown.alg ? ' active' : ''}`);
      li.dataset.alg = a.alg;
      li.tabIndex = 0;
      const from = sourceText(a), mark = algMark(set, id, c, a.alg);
      li.innerHTML = `<span class="alg">${algHtml(a, 0, true)}${a === proven ? ` <span class="proven-mark" title="${esc(caption('algs.proven.alg'))}">◆</span>` : ''}${from ? ` <span class="src" title="${DEV ? esc(AlgData.sources(a).join(', ')) : ''}">${esc(from)}</span>` : ''}${a.open ? ` <span class="src" title="${esc(caption('algs.open.title'))}">${esc(caption('algs.open', { slots: AlgData.openSlots(a).join(', ') }))}</span>` : ''}</span><span class="more">${mark ? `<span class="alg-mark ${mark}">${esc(caption(`algs.mark.${mark}`))}</span> ` : ''}</span>`
        + `<span class="time"${sure && sure.has(a.alg) ? ` title="${esc(caption('algs.sure.alg', { p: percent(sure.get(a.alg)) }))}"` : ''}>${secs(set, a)}</span><span class="stm">${a.stm}</span>`;
      if (more > 0) {
        const b = el('button', 'link-btn grips', caption(open ? 'algs.grips.less' : 'algs.grips.short', { n: more }));
        b.type = 'button';
        b.title = caption(open ? 'algs.grips.hide' : more > 1 ? 'algs.grips' : 'algs.grips.one', { n: more });
        b.setAttribute('aria-label', b.title);
        b.setAttribute('aria-expanded', String(open));
        b.addEventListener('click', (e) => { e.stopPropagation(); if (open) shown.open.delete(a.alg); else shown.open.add(a.alg); if (open) shown.alg = a.alg; renderAlgs(); });
        li.children[1].append(b);
      }
      const tools = el('span', 'alg-tools');
      const star = el('button', 'star', '');
      star.dataset.n = more < 0 ? '' : ranks.get(a.alg);
      star.type = 'button';
      star.title = caption(main.includes(a.alg) ? 'algs.main.clear' : main.length ? 'algs.main.swap' : 'algs.main.set');
      star.setAttribute('aria-label', star.title);
      star.setAttribute('aria-pressed', String(main.includes(a.alg)));
      star.addEventListener('click', (e) => {
        e.stopPropagation();
        choose(shown, a.alg, e.shiftKey);
        showAlg(a);
      });
      // a second one of theirs, for another angle or while they decide
      const and = main.length && !main.includes(a.alg) ? el('button', 'btn quiet and', '+') : null;
      if (and) {
        and.type = 'button';
        and.title = caption('algs.main.add');
        and.setAttribute('aria-label', and.title);
        and.addEventListener('click', (e) => { e.stopPropagation(); choose(shown, a.alg, true); showAlg(a); });
      }
      li.prepend(star);
      if (and) tools.append(and);
      if (a.own) {
        const x = el('button', 'btn quiet', '×');
        x.type = 'button';
        x.title = caption('algs.own.remove');
        x.setAttribute('aria-label', x.title);
        x.addEventListener('click', (e) => { e.stopPropagation(); removeOwn(a.alg); });
        tools.append(x);
      }
      li.appendChild(tools);
      li.addEventListener('click', (e) => {
        if (against) { compareWith(a.alg); return; }
        // a move of the alg on the cube: the cube goes there and makes it
        const m = a.alg === shown.alg && !String(getSelection()).trim() && e.target.closest('.mv');
        if (!m) { showAlg(a, true); return; }
        clearTimeout(holdTimer);
        player.seek((a.pre ? 1 : 0) + +m.dataset.m, false);
        player.step(1);
      });
      li.addEventListener('keydown', (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); if (against) compareWith(a.alg); else showAlg(a, true); } });
      list.appendChild(li);
    }
    renderCompare();
    CasePanel.show({ set, k: shown.k, i: shown.i, id, c, hand: hand() });
  }
  // the marks and the time of the open case, on its tile
  function freshen() {
    const x = list[at(shown.set, shown.k, shown.i)], b = x && elOf(x);
    if (b && b.classList.contains('case-tile')) {
      paintMark(b, markOf(shown.set, shown.id));
      b.classList.toggle('has-main', !!marks.main[shown.id]);
      b.querySelector('.case-time').textContent = timeOf(shown.set, shown.id, shown.c);
    } else if (b && b.classList.contains('review-row')) fillReview(b, x);
    else if (b && b.classList.contains('case-row')) fillRow(b, x);
    if (!$('alg-search').value) renderProgress();
    renderMenu();
  }
  // the panel shows one case; asked: its link goes into the address
  let opening = 0;
  async function openCase(set, k, i, alg = null, asked = false) {
    const mine = ++opening;
    let c;
    try { c = (await AlgData.subset(set, k, hand()))[i]; await loadNames(set); } catch (e) { return; }
    const [id, name] = NAMES[set][k][i], S = AlgData.set(set);
    await refreshOwn(id, set);
    if (mine !== opening) return;
    const other = !shown || shown.id !== id || shown.set !== set;
    const from = (shown && shown.from) || '';
    shown = { set, k, i, id, c, alg, open: new Set(), from: other ? '' : from };
    if (other) { $('own-note').textContent = ''; $('own-alg').value = ''; }
    $('case-title').textContent = caseTitle(set, name) + (NICKNAMES[id] ? ` · ${NICKNAMES[id]}` : ''); $('case-stage-name').textContent = caseTitle(set, name);
    const where = [S.subs[k][1], c.sub, S.side ? caption('algs.side', { side: S.name.replace('F2L ', '') }) : ''].filter(Boolean).join(' · ');
    // (how sure the order is: behind the mark)
    const proof = el('button', c.proven ? 'proof proven-mark' : 'proof', `${c.proven ? '◆ ' : ''}${caption(c.proven ? 'algs.proven' : 'algs.notProven')}`), more = $('case-sureness');
    proof.type = 'button';
    proof.title = caption(c.proven ? 'algs.proven.title' : 'algs.notProven.title');
    proof.setAttribute('aria-expanded', String(!more.hidden));
    proof.setAttribute('aria-controls', 'case-sureness');
    proof.addEventListener('click', () => { more.hidden = !more.hidden; proof.setAttribute('aria-expanded', String(!more.hidden)); });
    proof.classList.toggle('after', !!where); $('case-sub').replaceChildren(where, ' ', proof);
    $('case-rec').textContent = caption('algs.rec', { t: (AlgData.rec(set, hand()) * Pace.factor(hand(), { set })).toFixed(2) });
    const n = at(set, k, i);
    $('case-panel').dataset.case = `${set}/${id.split('/')[1]}`;
    $('case-count').textContent = n < 0 ? '' : `${n + 1} / ${list.length}`;
    $('case-prev').disabled = !list.length || n === 0 && besideSub(-1) === null;
    $('case-next').disabled = !list.length || n === list.length - 1 && besideSub(1) === null;
    renderAlgs();
    if (other) $('case-scroll').scrollTop = 0;
    if (other) drawViews();
    if (!isOpen()) {
      $('case-panel').hidden = $('case-controls').hidden = false;
      document.body.classList.add('case-open');
      caseCube().resize();
      const b = paintSelected();
      if (b && asked) b.scrollIntoView({ block: 'nearest' });
    }
    const a = algsOf(id, c).find(x => x.alg === alg) || ordered(id, c)[0];
    if (a) showAlg(a);
    if (asked) setHash(`${set}/${id.split('/')[1]}`);
  }
  function closePanel() {
    opening++;
    clearTimeout(holdTimer);
    if (player) player.pause();
    $('case-panel').hidden = $('case-controls').hidden = true; $('case-views').replaceChildren(); $('case-stage-name').textContent = $('case-stage-time').textContent = '';
    document.body.classList.remove('case-open');
  }
  const replay = () => {
    const a = shown && algsOf(shown.id, shown.c).find(x => x.alg === shown.alg);
    if (!player.playing && player.pos >= player.length && a) showAlg(a, true); else player.play();
  };
  const playAs = (real) => { const p = caseCube(); if (!p) return; if (!player.playing) player.real = real; else if (player.real !== real) { player.play(real); return; } replay(); };
  // with the arrow: one turn, once the hands have made it
  const turnOn = () => { if (player.pos < player.length) player.step(1); else replay(); };
  // up and down in the algs
  function moveAlg(d, focus = true) {
    const rows = [...$('alg-list').children], to = rows[Math.max(0, Math.min(rows.length - 1, rows.findIndex(r => r.dataset.alg === shown.alg) + d))], a = to && algsOf(shown.id, shown.c).find(x => x.alg === to.dataset.alg);
    if (!a) return;
    if (focus) to.focus(); else to.scrollIntoView({ block: 'nearest' });
    showAlg(a);
  }
  function toList() {
    const b = paintSelected();
    if (b) b.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur();
  }
  function bindKeys() {
    document.addEventListener('keydown', (e) => {
      const t = e.target, field = /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && t.type !== 'checkbox';
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (field) { if (e.key === 'Escape' && t.id !== 'alg-search' && inPanel()) toList(); return; }
      const inAlgs = $('alg-list').contains(t), b = tileOf(t), done = () => e.preventDefault();
      if (e.key === '/') { done(); $('alg-search').focus(); $('alg-search').select(); return; }
      if (!list.length) return;
      switch (e.key) {
        case 'ArrowLeft': case 'ArrowRight': { const d = e.key === 'ArrowLeft' ? -1 : 1; done(); if (e.shiftKey) moveGroup(d); else move(d); break; }
        case 'ArrowUp': case 'ArrowDown': { const d = e.key === 'ArrowUp' ? -1 : 1; if (!isOpen() && !b) return; done(); if (inAlgs) moveAlg(d); else moveRow(d); break; }
        case 'Home': done(); select(0, { open: true, focus: !inPanel() }); break;
        case 'End': done(); select(list.length - 1, { open: true, focus: !inPanel() }); break;
        case ',': case '.': if (isOpen() && player) { done(); clearTimeout(holdTimer); player.step(e.key === ',' ? -1 : 1); } break;
        case 'Enter':
          if (b && learnMode) { done(); flip(b, strokeOn(b)); } else if (b && isOpen() && b.hasAttribute('aria-current')) { done(); const r = $('alg-list').querySelector('.active'); if (r) r.focus(); }
          break;
        case ' ':
          if (b && learnMode) { done(); flip(b, strokeOn(b)); } else if (isOpen() && (b || inAlgs || t === document.body)) { done(); clearTimeout(holdTimer); if (player.arrows) turnOn(); else replay(); }
          break;
        case 'Escape': if (!isOpen()) return; done(); if (against || two) { endCompare(); break; } if (wide.matches) toList(); else { closePanel(); toList(); setHash(view.set); } break;
        default:
          if (/^c$/i.test(e.key) && inAlgs && t.dataset.alg && $('alg-list').children.length > 1) { done(); pickOther(t.dataset.alg); break; }
          // a number makes that alg the solver's; letters go to a case by name
          if (/^[1-9]$/.test(e.key) && isOpen() && shown && !learnMode) { const g = ranked(shown.id, shown.c)[e.key - 1]; if (g) { done(); const mine = g.find(a => mainsOf(shown.id).includes(a.alg)); if (!mine) choose(shown, g[0].alg, false); showAlg(mine || g[0]); } } else if (/^[a-z]$/i.test(e.key)) jumpTo(e.key);
      }
    });
  }
  function bindPanel() {
    CasePanel.bind({ open: (set, k, i) => openCase(set, k, i, null, true), title: (set, id, name) => caseTitle(set, name) + (NICKNAMES[id] ? ` · ${NICKNAMES[id]}` : ''), secs: (set, cs) => secs(set, { cs }), mains: mainsOf, pref, setPref });
    $('case-close').addEventListener('click', () => { closePanel(); toList(); setHash(view.set); });
    // (the focus stays on the button, for the next press)
    $('case-prev').addEventListener('click', () => move(-1));
    $('case-next').addEventListener('click', () => move(1));
    wide.addEventListener('change', () => { if (wide.matches && list.length && !isOpen()) keepSelected(); });
    window.addEventListener('resize', () => { if (cube && isOpen()) cube.resize(); });
    // a sideways swipe on the sheet: the next case
    let from = null;
    const panel = $('case-panel');
    panel.addEventListener('touchstart', (e) => { from = e.touches.length === 1 && !e.target.closest('.case-stage, input, select') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    panel.addEventListener('touchend', (e) => { if (!from) return; const x = e.changedTouches[0].clientX - from.x, y = e.changedTouches[0].clientY - from.y; from = null; if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) move(x < 0 ? 1 : -1); }, { passive: true });
    const go = f => () => { clearTimeout(holdTimer); if (player) f(); };
    $('case-reset').addEventListener('click', go(() => player.seek(0, false)));
    $('case-back').addEventListener('click', go(() => player.step(-1)));
    $('case-fwd').addEventListener('click', go(() => player.step(1)));
    $('case-play').addEventListener('click', go(() => playAs(false))); $('case-real').addEventListener('click', go(() => playAs(true)));
    $('alg-prev').addEventListener('click', () => moveAlg(-1, false)); $('alg-next').addEventListener('click', () => moveAlg(1, false));
    $('case-main').addEventListener('click', (e) => { if (!shown) return; const a = algsOf(shown.id, shown.c).find(x => x.alg === shown.alg); choose(shown, shown.alg, e.shiftKey); if (a) showAlg(a); });
    $('case-compare').textContent = caption('algs.compare'); $('case-compare').title = caption('algs.compare.title'); $('case-compare').addEventListener('click', () => { if (shown) pickOther(shown.alg); });
    $('case-copy').addEventListener('click', async () => {
      const b = $('case-copy'), a = shown && algsOf(shown.id, shown.c).find(x => x.alg === shown.alg); if (!a) return;
      try { await navigator.clipboard.writeText(written(a)); b.textContent = 'Copied'; } catch (err) { b.textContent = 'Failed'; }
      setTimeout(() => { b.textContent = 'Copy'; }, 1200);
    });
    $('case-views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !shown) return; shown.from = b.dataset.from; for (const x of $('case-views').children) if (x === b) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); caseCube().resetView(); });
    $('sets-open').addEventListener('click', () => showSets($('sets-open').getAttribute('aria-pressed') !== 'true'));
    $('compare-pick').querySelector('span').textContent = caption('algs.compare.pick'); $('compare-pick').querySelector('button').addEventListener('click', endCompare);
    $('own-form').addEventListener('submit', (e) => { e.preventDefault(); addOwn($('own-alg').value); });
    let drag = null, way = 0;
    const stage = $('case-stage');
    stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; way = 0; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', (e) => { if (!drag || !cube) return; way += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); if (player.arrows && way < TAP) return; cube.orbit((e.clientX - drag.x) * 0.01, (e.clientY - drag.y) * 0.01); drag = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('pointerup', () => { if (drag && player && player.arrows && way < TAP) turnOn(); drag = null; });
    stage.addEventListener('dblclick', () => cube && !player.arrows && cube.resetView());
  }

  // a solver's own alg: checked on the case, then timed and ranked like the others
  const scripts = {};
  const script = src => scripts[src] || (scripts[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; no(new Error(src)); }; document.head.appendChild(s); }));
  // (2: also timed for the other hand)
  const modelId = () => `2 ${MAN.models['2h']} ${MAN.models.oh}`;
  async function scored(set, o) {
    await Rhythm.model();
    const out = { alg: o.alg, pre: o.pre, post: o.post, ...(o.open && { open: o.open }), cs: {}, cost: {}, v: modelId() };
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
    if (AlgData.set(set).menu === 'F2L') return AlgTools.fitPair(AlgData.set(set).roles, state, toks);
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
  // an alg for a case as its list has it, without the U turns before and after: { alg, fit }, or null when it does not solve it
  async function asListed(set, id, c, moves) {
    let toks = moves, f = await fits(set, c.state, toks);
    if (!f) return null;
    const body = algsOf(id, c).some(a => a.alg === toks.join(' ')) ? [] : toks.slice();
    while (body.length > 1 && body[0][0] === 'U') body.shift();
    while (body.length > 1 && body[body.length - 1][0] === 'U') body.pop();
    const g = body.length && body.length < toks.length ? await fits(set, c.state, body) : null;
    if (g) { toks = body; f = g; }
    return { alg: toks.join(' '), fit: f };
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
      const got = await asListed(now.set, now.id, now.c, toks);
      if (!got) { if (now === shown) say('algs.own.wrong'); return; }
      const { alg, fit: f } = got, list = algsOf(now.id, now.c);
      if (!list.some(a => a.alg === alg)) {
        const o = await scored(now.set, { alg, pre: f.pre, post: f.post, open: f.open });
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

  // ---- many algs at once: a pasted sheet, or a link with the main algs of a set
  let sheets = 0;
  const pasteHost = set => ({
    set, setName: AlgData.set(set).name, can: () => !!profile(),
    names: async s => (await loadNames(s)).map(l => l.map(([id, name]) => [id, name, NICKNAMES[id]])),
    title: ({ set: s, k, i }, open) => { const [id, name] = NAMES[s][k][i]; return `${s === open ? name : caseTitle(s, name)}${NICKNAMES[id] ? ` · ${NICKNAMES[id]}` : ''}`; },
    read: (rows, step) => new Promise((ok, no) => {
      sheet = { id: ++sheets, got: (d) => { if (d.done) { step(d.done); return; } sheet = null; if (d.rows) ok(d.rows); else no(new Error('no index')); } };
      startWorker().postMessage({ sheet: sheets, set, hand: hand(), rows });
    }),
    // the case, the alg as its list has it (U turns before and after are not part of it), and the main algs it has now
    async settle({ set: s, k, i, toks }) {
      const c = (await AlgData.subset(s, k, hand()))[i], id = NAMES[s][k][i][0], got = await asListed(s, id, c, toks);
      return got && { ...got, id, c, now: mainsOf(id).slice() };
    },
    async enter({ set: s }, { id, c, alg, fit }, also) {
      if (!algsOf(id, c).some(a => a.alg === alg)) {
        const o = await scored(s, { alg, pre: fit.pre, post: fit.post, open: fit.open }), p = profile();
        if (o.cost[hand()] === undefined) return false;
        cubeProfiles.setOwnAlgs(p.id, id, [...(marks.own[id] || []), o]); readMarks();
      }
      if (!mainsOf(id).includes(alg)) pickAlg(s, id, c, alg, also);
      return true;
    },
    snapshot: (sets) => { new Set(sets).forEach(spellOut); return JSON.parse(JSON.stringify(cubeProfiles.algs(profile().id))); },
    restore: (ids, was) => { cubeProfiles.putAlgs(profile().id, ids, was); readMarks(); },
    changed: () => { const open = isOpen() && shown; renderSet(); if (open) openCase(open.set, open.k, open.i); },
    left: () => { if (/^#algs=/.test(location.hash)) setHash(view.set); },
  });
  const pasteParts = () => Promise.all(['js/alg-sheet.js?v=29978949', 'js/solve-share.js?v=29978949', 'js/alg-paste.js?v=29978949'].map(script));
  async function pasteAlgs(text = '') { try { await pasteParts(); } catch (e) { return; } AlgPaste.open(pasteHost(view.set), text); }
  // a link's algs; false: it holds none for a set there is
  async function openAlgLink() {
    try { await pasteParts(); } catch (e) { return false; }
    const x = await AlgPaste.unpack(location.hash);
    if (!x || !AlgData.set(x.set)) return false;
    if (Hand.get() !== x.hand) Hand.set(x.hand);
    view.set = x.set; updateSearch();
    AlgPaste.openShared(pasteHost(x.set), x).then(() => { if (!profile()) document.getElementById('paste-note').textContent = caption('algs.share.guest'); });
    return true;
  }
  const mainCases = () => (NAMES[view.set] || []).flat().map(c => c[0]).filter(id => mainsOf(id).length);
  async function shareAlgs() {
    const b = $('share-algs'), say = (t) => { const was = caption('algs.share.go'); b.textContent = t; setTimeout(() => { b.textContent = was; }, 2500); };
    try {
      await pasteParts();
      const link = `${location.origin}${location.pathname}${await AlgPaste.pack(view.set, Hand.get(), mainCases().map(id => [id.split('/').pop(), ...mainsOf(id)]))}`;
      let done = caption(link.length > SolveShare.LONG ? 'share.long' : 'share.copied', { n: link.length.toLocaleString() });
      try { await navigator.clipboard.writeText(link); } catch (e) { done = caption('solves.copy.failed'); }
      say(done);
    } catch (e) { say(caption('solves.copy.failed')); }
  }
  function bindPaste() {
    $('paste-open').addEventListener('click', () => { $('more-menu').open = false; pasteAlgs(); });
    $('share-algs').addEventListener('click', shareAlgs);
    $('alg-search').addEventListener('paste', (e) => {
      const text = (e.clipboardData || { getData: () => '' }).getData('text');
      if (text.trim().split('\n').filter(l => /[URFDLBrlM]/.test(l)).length > 1) { e.preventDefault(); pasteAlgs(text); }
    });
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
        await script('js/sheet.js?v=29978949');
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
    const S = AlgData.set(set), h = hand(), f = Pace.factor(h, { set }), r2 = x => Math.round(100 * x) / 100, rec = r2(AlgData.rec(set, h) * f);
    const rows = [['Case', 'Group', 'Alg', 'Time', 'Recognition', 'Execution', 'Moves', 'Mark']];
    await loadNames(set);
    for (let k = 0; k < S.subs.length; k++) {
      (await AlgData.subset(set, k, h)).forEach((c, i) => {
        const [id, name] = NAMES[set][k][i], group = [S.subs.length > 1 ? S.subs[k][1] : '', c.sub].filter(Boolean).join(' · ');
        for (const a of ordered(id, c).slice(0, most)) {
          const ex = r2(a.cs / 100 * f), [pre, post] = around(a), alg = [pre && `(${pre})`, wayOf(a).join(' '), post && `(${post})`].filter(Boolean).join(' ');
          rows.push([name, group, alg, r2(rec + ex), rec, ex, a.stm, mainsOf(id).includes(a.alg) ? 'mine' : markOf(set, id)]);
        }
      });
      if (k % 8 === 7) await new Promise(r => setTimeout(r));
    }
    return { name: S.name, widths: [14, 24, 52, 8, 12, 11, 8, 10], rows };
  }

  // (a held arrow key would write the address more often than browsers allow)
  let hashTimer = 0;
  function pushHash(h) { clearTimeout(hashTimer); try { history.pushState(null, '', `#${h}`); } catch (e) { /* file: */ } }
  function setHash(h) {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => { try { history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search); } catch (e) { /* file: */ } }, 150);
  }
  // #set, or #set/case; old links name a case by the set its id belongs to
  async function openHash() {
    if (location.hash === '#one-hand' && canOneHand()) { clearTimeout(hashTimer); $('alg-search').value = ''; worth = false; oneHand = true; updateSearch(); return true; }
    if (location.hash === '#worth') { clearTimeout(hashTimer); $('alg-search').value = ''; oneHand = false; worth = true; updateSearch(); return true; }
    if (/^#algs=/.test(location.hash)) { if (!await openAlgLink()) { setHash(view.set); updateSearch(); $('search-note').textContent = caption('algs.share.bad'); } return true; }
    const m = /^#([a-z0-9-]+)(?:\/(.+))?$/.exec(location.hash || '');
    if (!m || !AlgData.set(m[1])) return false;
    clearTimeout(hashTimer);
    $('alg-search').value = '';
    if (!m[2]) { if (sel) sel.linked = false; if (!wide.matches) closePanel(); openSet(m[1]); return true; }
    const want = decodeURIComponent(m[2]);
    for (const set of [m[1], ...MAN.sets.map(s => s.id)]) {
      await loadNames(set).catch(() => null);
      if (!NAMES[set]) continue;
      for (let k = 0; k < NAMES[set].length; k++) {
        const i = NAMES[set][k].findIndex(([id]) => (set === m[1] ? id.split('/')[1] === want : id === `${m[1]}/${want}`));
        if (i < 0) continue;
        withCase(set, k);
        // (a filter may leave it out of the list: it is shown all the same)
        sel = last[set] = { set, k, i, linked: true };
        openSet(set);
        openCase(set, k, i, null, true);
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
  // the sets of the solver's method are on their way before they are asked for
  function ahead(sets = mySets()) {
    if (!sets.length || (navigator.connection && navigator.connection.saveData)) return;
    const S = AlgData.set(sets[0]);
    Promise.all([loadNames(S.id), ...(S.whole ? S.subs.map((_, k) => AlgData.subset(S.id, k, hand())) : [AlgData.subset(S.id, 0, hand())])]).catch(() => null).then(() => idle(() => ahead(sets.slice(1))));
  }
  async function start() {
    readMarks();
    drawChip();
    bindSearch();
    bindTools();
    bindPanel();
    bindKeys();
    bindGrid();
    bindPaste();
    renderGhost();
    try { MAN = await AlgData.manifest(); } catch (e) { message('algs.loadFailed'); return; }
    loadView();
    if (!await openHash()) updateSearch();
    idle(() => { CaseDiagram.warm(cssVar('--cube-line')); countAll(); ahead(); });
    window.addEventListener('hashchange', openHash);
    const again = () => {
      $('set-tabs').innerHTML = '';
      updateSearch();
      if (isOpen() && shown) openCase(shown.set, shown.k, shown.i, shown.alg);
    };
    Hand.onChange(again); if (!DoubleTurns.ready()) idle(() => Rhythm.model().then(() => { const said = $('search-note').textContent; again(); if (!typedNow) $('search-note').textContent = said; }, () => {}));   // (a word on a broken link stays)
    Moves.onChange(again);
    Hand.onChange(syncTricks);
    Pace.onChange(again);
    window.addEventListener('themechange', () => { colours = null; if (cube) { cube.refreshLook(); theme(); } CaseDiagram.warm(cssVar('--cube-line')); again(); });
    SiteOptions.onChange((what) => { if (what.has('animSpeed') && player) speed(); if (what.has('arrow') && player) player.setArrows(pref('arrow', false)); if (what.has('look')) again(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
