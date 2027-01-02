/**
 * The Solves page: every solve written on Reconstruct, newest first. A solve is read beside the list, opened on Reconstruct, shared, or deleted for good once
 * asked. With a shared link the page shows the solves of the link.
 */
'use strict';

(() => {
  const $ = id => document.getElementById(id), el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const PART = 150, wide = matchMedia('(min-width: 761px)');
  const store = () => SolveHistory.open(siteStorage, profileKey(SolveHistory.KEY)), profile = () => (cubeProfiles ? cubeProfiles.active() : null);
  const picked = new Set();
  let list = [], at = -1, drawn = 0, everything = false;
  const shared = SHARED_VIEW, address = x => `solver.html?solve=${encodeURIComponent(x.scramble)}${shared ? location.hash : ''}`;
  const methodOf = x => x.method || (((profile() || {}).answers || {}).method || {})[x.hand] || 'CFOP';
  const metric = () => { const m = ((profile() || {}).prefs || {}).metric; return ['stm', 'htm', 'etm'].includes(m) ? m : 'stm'; }, joins = () => ((profile() || {}).prefs || {}).cancel !== false, movesOf = x => countMoves(Cancel.text(x.text, joins()), metric());
  const day = (t, long) => { const d = new Date(t); return !t ? '' : long ? d.toLocaleString(Lang.locale(), { dateStyle: 'medium', timeStyle: 'short' }) : d.toLocaleDateString(Lang.locale(), d.getFullYear() === new Date().getFullYear() ? { month: 'short', day: 'numeric' } : { dateStyle: 'short' }); };

  // how long a filmed solve whose moves could not be read seems to have been: shown, never counted
  const dnf = x => /\bDNF\b/.test(x.title || ''), guess = x => (x.film && x.film.blank && x.film.long && !x.film.late && !x.result && !dnf(x) ? `~${(x.film.long / 1000).toFixed(1)}` : '');

  // ---- the list ----
  function rowOf(x, i) {
    const row = el('div', 'solve-row'), pick = el('input'), name = methodById(methodOf(x));
    row.dataset.i = i; row.tabIndex = -1; row.setAttribute('role', 'option');
    pick.type = 'checkbox'; pick.tabIndex = -1; pick.checked = picked.has(x.scramble); pick.setAttribute('aria-label', caption('solves.pick')); pick.title = caption('solves.pick');
    row.append(pick, el('span', 'day', day(x.t)), el('span', 'result', x.result ? x.result.toFixed(2) : '–'), el('span', 'count', x.text ? `${movesOf(x)} ${metric().toUpperCase()}` : ''), el('span', 'how', `${name ? name.name : methodOf(x)}${x.hand === 'oh' ? ' OH' : ''}`), el('span', 'what', x.title || x.scramble));
    if (x.film && x.film.unsure) { const r = row.querySelector('.result'); const g = guess(x); if (g) r.textContent = g; else if (x.result || !x.film.blank) r.textContent += '?'; if (!dnf(x)) r.title = caption(!x.film.blank ? 'film.unsure' : x.result ? 'film.blank.time' : g ? 'film.blank.guess' : 'film.blank.untimed'); }
    if (!x.title) row.querySelector('.what').classList.add('scr');
    return row;
  }
  function more() {
    const box = $('solve-list'), to = Math.min(list.length, drawn + PART), part = document.createDocumentFragment();
    for (let i = drawn; i < to; i++) part.append(rowOf(list[i], i));
    drawn = to;
    box.insertBefore(part, $('solve-list-end'));
  }
  function draw(keep = null) {
    const box = $('solve-list');
    box.querySelectorAll('.solve-row').forEach(r => r.remove()); if ($('solve-open').parentElement === box) $('solves-main').append($('solve-open'));
    const every = store().list(), names = [...new Set(every.map(x => x.group).filter(Boolean))];
    if (group && group !== HERE && !names.includes(group)) group = '';
    if (names.length && !group && !shared && !every.some(own)) group = names[0];
    list = every.filter(x => (!group ? shared || own(x) : group === HERE ? !x.group : x.group === group)).sort((a, b) => (b.t || 0) - (a.t || 0));
    groups(names, every); ask();
    for (const s of [...picked]) if (!list.some(x => x.scramble === s)) picked.delete(s);
    drawn = 0; more();
    const i = keep === null ? -1 : list.findIndex(x => x.scramble === keep);
    select(i >= 0 ? i : wide.matches && list.length ? Math.max(0, Math.min(at, list.length - 1)) : -1);
    bar();
  }
  // ---- a film's solves: whose, and with how many hands. Until both are said they count in no average ----
  const own = SolveHistory.own;
  let filmWho = '?', timed = [], timesSaid = '';
  // The times of a timer for the solves of a film: of a csTimer file, else those that are here without their moves
  const TIMES = 300;
  const readable = x => { try { return !!FilmSolves.named(x.scramble); } catch (e) { return false; } };
  const kept = x => { const plus2 = /^\+2\b/.test(x.title || ''), dnf = /^DNF\b/.test(x.title || ''); return { scramble: x.scramble, time: x.result ? Math.round((x.result - (plus2 ? 2 : 0)) * 1000) / 1000 : 0, result: x.result, plus2, dnf, date: x.t }; };
  function tellTimes(l, near) {
    timed = l.filter(readable).sort((a, b) => Math.abs((a.date || 0) - near) - Math.abs((b.date || 0) - near)).slice(0, TIMES);
    film.postMessage({ timed: timed.map(x => ({ state: FilmSolves.named(x.scramble), time: x.time, plus2: x.plus2, dnf: x.dnf, date: x.date })) });
  }
  const adding = () => load('js/cstimer-file.js?v=29981193').then(() => load('js/solves-add.js?v=29981193')).then(() => true, () => false);
  // the times of csTimer: pasted, or a file
  async function askTimes(pick) { if (await adding()) SolvesAdd.ask({ use: text => (film ? addTimes(text) : addSolves(text)), pick }); }
  // text: what a file holds, or was pasted
  async function addTimes(text) {
    if (!film) return; const near = film.near;
    if (!await adding()) return;
    const l = SolvesAdd.look(text).rows.flatMap(r => r.solves).map(x => kept(SolvesAdd.solve(x, '', '2h', ''))).filter(readable); if (!film) return;
    if (l.length) { run.times = l; tellTimes(l, near); } timesSaid = caption(!l.length ? 'film.times.none' : l.length === 1 ? 'film.times.one' : 'film.times.n', { n: l.length.toLocaleString() }); ask();
  }
  // what csTimer's scramble says about the cube seen
  const slipText = ({ at, meant, did, held }) => caption(at ? (did ? 'film.slip.turn' : 'film.slip.out') : held ? 'film.slip.held' : 'film.slip.other', { at, meant, did });
  // the profile's average is far from that of own filmed solves: offered, for the times and the critique's comparisons go by it (the middle of three solves is within 23% of a cuber's level nine times in ten)
  function average(all, rows) {
    const l = all.filter(x => !x.who && x.result).map(x => x.result).sort((a, b) => a - b), hand = all[0].hand, a = (profile() || {}).answers; if (l.length < 3 || !a || !all.every(x => !x.who && x.hand === hand)) return;
    const mid = l.length < 5 ? l : l.slice(Math.ceil(l.length / 20), -Math.ceil(l.length / 20)), t = Math.round(10 * mid.reduce((x, y) => x + y, 0) / mid.length) / 10, key = hand === 'oh' ? 'speedOh' : 'speed', now = Number(a[key]) || 0, far = l.length < 5 ? 0.25 : 0.12;
    if (now && Math.abs(t / now - 1) < far) return;
    const r = el('span', 'ask', caption(now ? 'film.average' : 'film.average.none', { t: t.toFixed(1), now })), b = r.appendChild(el('button', 'btn tiny', caption('film.average.use', { t: t.toFixed(1) }))); b.type = 'button'; b.id = 'film-average'; r.title = caption('film.average.how');
    b.addEventListener('click', () => { SiteOptions.setAnswer({ [key]: t }); ask(); }); rows.push(r);
  }
  function ask() {
    const box = $('film-ask'), l = film || shared ? [] : list.filter(x => x.film && x.group === group), rows = [];
    const row = (name, options) => { const r = el('span', 'ask', name), s = r.appendChild(el('span', 'seg')); s.setAttribute('role', 'group'); s.setAttribute('aria-label', name); for (const [v, text, on, act] of options) { const b = s.appendChild(el('button', 'chip', text)); b.type = 'button'; b.dataset.v = v; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', act); } rows.push(r); };
    const whose = (is, act) => row(caption('film.whose'), [['', caption('film.whose.own'), is(''), () => act('')], ['other', caption('film.whose.other'), is('other'), () => act('other')]]);
    if (film) {
      whose(v => filmWho === v, (v) => { filmWho = v; ask(); });
      const r = el('span', 'ask', caption('film.times')), b = r.appendChild(el('button', 'chip', caption('film.times.add'))); b.type = 'button'; b.id = 'film-times'; b.title = caption('film.times.why'); b.addEventListener('click', () => askTimes(() => $('film-file').click())); if (timesSaid) r.append(el('span', 'facts', timesSaid)); rows.push(r);
    }
    else if (l.length) {
      const some = l.filter(x => picked.has(x.scramble)), all = some.length ? some : l, H = store(), keep = (x, hand, who, film) => H.save(x.scramble, x.text, hand, Date.now(), x.method || '', { title: x.title, result: x.result, who, film }), done = () => draw(at >= 0 && list[at] ? list[at].scramble : null);
      whose(v => all.every(x => (x.who || '') === v), (v) => { for (const x of all) keep(x, x.hand, v); done(); });
      row(caption('film.hands'), ['2h', 'oh'].map(h => [h, h.toUpperCase(), all.every(x => x.hand === h && x.film.hands !== '?'), () => { for (const x of all) { const { hands, ...rest } = x.film; keep(x, h, x.who || '', rest); } done(); }]));
      if (all.some(x => x.who === '?' || x.film.hands === '?')) rows.push(el('span', 'facts', caption('film.ask')));
      else average(all, rows);
    }
    box.hidden = !rows.length; box.replaceChildren(...rows);
  }
  // written here, and one for each session that was added
  const HERE = ' ';
  let group = '';
  function groups(names, every) {
    const s = $('solves-group'), n = new Map(); s.hidden = !names.length;
    if (s.hidden) return;
    for (const x of every) n.set(x.group || HERE, (n.get(x.group || HERE) || 0) + 1);
    const option = ([v, t]) => { const o = el('option', '', v ? `${t} (${n.get(v).toLocaleString()})` : t); o.value = v; o.selected = v === group; return o; }, others = new Set(every.filter(x => x.who === 'other').map(x => x.group)), of = names.filter(x => others.has(x));
    s.replaceChildren(...[['', caption(of.length ? 'solves.group.own' : 'solves.group.all')], ...(n.get(HERE) ? [[HERE, caption('solves.group.here')]] : []), ...names.filter(x => !others.has(x)).map(x => [x, x])].map(option));
    if (of.length) { const g = s.appendChild(el('optgroup')); g.label = caption('film.whose.other'); g.append(...of.map(x => option([x, x]))); }
  }
  // ---- the best solutions of many scrambles
  const SEARCH = ['alg-tools', 'alg-data', 'time-model', 'solve-time', 'random-state-scramble', 'scrambles', 'step-search', 'train', 'method-guide', 'alg-sets', 'last-layer', 'solve-batch'];
  async function best() {
    if (shared) return;
    try { for (const s of SEARCH) await load(`js/${s}.js?v=29981193`); } catch (e) { return; }
    if (SolveBatch.running()) return;
    if (looking) { looking = null; SolveBatch.stop(); }
    const h = Hand.get(), line = $('batch-line'), words = line.querySelector('span');
    SolveBatch.open({ method: (((profile() || {}).answers || {}).method || {})[h] || 'CFOP', start: ({ id, of, next }) => {
      const seen = new Set(store().list().map(x => x.scramble)); let last = '', already = 0;
      $('solves-best').disabled = true; line.hidden = false; $('batch-stop').hidden = false; $('batch-stop').disabled = false; words.textContent = caption('batch.starting');
      SolveBatch.go({ id, of, next, had: (s) => { const x = seen.has(s); if (x) already++; seen.add(s); return x; }, add: x => Records.here.add([x]),
        said: ({ n, of: all, left, group: name }) => {
          words.textContent = caption(left === undefined ? 'batch.now.first' : left >= 90 ? 'batch.now' : 'batch.now.soon', { n, of: all, left: Math.round((left || 0) / 60) });
          if (!n) return;
          const box = $('solve-list'), top = box.scrollTop; if (!last) { group = name; picked.clear(); at = 0; numbers = true; } last = name;
          if (group === name) { draw(at >= 0 && list[at] ? list[at].scramble : null); box.scrollTop = top; }
        },
        ended: (n, tried) => { $('solves-best').disabled = false; $('batch-stop').hidden = true; words.textContent = [caption(n === 1 ? 'batch.done.one' : 'batch.done', { n }), already && caption(already === 1 ? 'batch.had.one' : 'batch.had', { n: already }), tried > n && caption('batch.not', { n: tried - n })].filter(Boolean).join(' '); draw(at >= 0 && list[at] ? list[at].scramble : null); },
      }).catch(() => { words.textContent = caption('solve.loadFailed'); });
    } });
  }
  // ---- solves out of a video
  const minutes = s => Math.max(1, Math.round(s / 60)), isFilm = f => /^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name);
  // run: films given together are one average: { next: files still to read, group, n: solves read, said: what to tell of each, times: of the timer's file }
  let film = null, opening = null, run = null;
  function addFilms(files, times = null) {
    if (!files.length || shared || film || opening) return;
    run = { next: files.slice(1), of: files.length, group: '', n: 0, said: [], times: null }; filmWho = '?'; timesSaid = ''; timed = []; addFilm(files[0], times);
  }
  const nextFilm = () => { if (!run || !run.next.length) return false; addFilm(run.next.shift()); return true; };
  async function addFilm(file, times = null) {
    const me = opening = {}, now = run;
    let small = false;      // the cube in this film
    const line = $('film-line'), words = line.querySelector('span'), stop = $('film-stop'), tell = (key, x) => { words.textContent = `${now.of > 1 ? `${caption('film.which', { i: now.of - now.next.length, n: now.of })} ` : ''}${caption(key, x)}${small && /^film\.(look|solve)/.test(key) ? ` ${caption('film.small')}` : ''}`; }, name = file.name.replace(/\.\w+$/, '').slice(0, 60) || 'Video';
    const end = () => { if (film) film.terminate(); film = opening = null; $('film-add').disabled = false; stop.hidden = true; ask(); if (typeof Awake !== 'undefined') Awake.off(); };
    line.hidden = false; stop.hidden = false; $('film-add').disabled = true; tell('film.load', { p: 0 }); 
    // (while solves are read, a first press keeps those read by then)
    let solving = 0; stop.onclick = () => { if (solving === 1 && film) { solving = 2; now.next.length = 0; film.postMessage({ enough: true }); tell('film.stopping'); return; } now.next.length = 0; end(); if (now.n) showFilm(now.group); line.hidden = true; };
    try {
      for (const s of ['stay-awake', 'random-state-scramble', 'film-hands', 'film-timer', 'scramble-slip', 'film-write', 'film-solve', 'film-solves', 'film-clip']) await load(`js/${s}.js?v=29981193`);
      const hand = Hand.get().slice(0, 2), sofar = new Map(), deleted = new Set(), takeBack = () => { const l = store().list(), there = new Set(l.map(y => y.scramble)); for (const s of sofar.keys()) if (!there.has(s)) deleted.add(s); for (const y of l) if (sofar.get(y.scramble) === y.text) store().remove(y.scramble); sofar.clear(); }; let over = null, group = '', long = 0;
      if (opening !== me) return;      // (stopped while it was still loading)
      film = new Worker('js/film-worker.js?v=29981193'); film.near = file.lastModified || Date.now(); ask();
      film.onerror = (e) => { end(); tell('film.failed.error'); document.documentElement.dataset.film = String(e.message); };
      const heard = async (x) => {
        Awake.on(); if (solving === 2 && x.stage === 'solve') return;
        if (x.stage === 'load') tell('film.load', { p: x.p });
        else if (x.stage === 'look') { long = x.of; small = !!x.small; if (x.read && !solving) solving = 1; if (solving < 2) tell(x.read ? 'film.look.read' : x.at > 5000 ? 'film.look' : 'film.look.first', { n: x.read, p: Math.min(99, Math.round(100 * x.at / x.of)), left: minutes(x.left) }); }
        else if (x.stage === 'solve') { if (x.i > 1) solving = 1; if (x.hard && x.read) { tell(x.hard === 1 ? 'film.solve.hard.one' : 'film.solve.hard', { n: x.read, k: x.hard }); return; } tell(x.left === undefined ? 'film.solve.first' : 'film.solve', { i: x.i, n: x.of, left: minutes(x.left || 0) }); }
        else if (x.stage === 'failed') { end(); if (nextFilm()) return; if (now.n) { showFilm(now.group); return; } tell(`film.failed.${x.why}`); if (x.text) console.warn(x.text); document.documentElement.dataset.film = x.text || x.why; }
        else if (x.stage === 'done' || x.stage === 'some') {
          if (x.stage === 'done') over = x; group = now.group || name; let k = 2; const names = new Set(store().list().map(y => y.group)); while (!now.group && names.has(group)) group = `${name} (${k++})`; now.group = group;
          film.postMessage({ write: { group, hand, who: filmWho, timed: now.times || timed, first: now.n, bytes: FilmClip.keep(file), date: (file.lastModified || Date.now()) - long, some: x.stage === 'some' } });
        } else if (x.stage === 'written' && x.some) {
          // those read so far can be looked at already; when the film is over they give way to the whole of it, except where someone has changed one
          if (over) return; const had = new Set(store().list().map(y => y.scramble)), l = x.solves.filter(y => y.text && !sofar.has(y.scramble) && !had.has(y.scramble) && !had.has(y.film.timer)); if (!l.length) return;
          for (const y of l) sofar.set(y.scramble, y.text); await Records.here.add(l); showSome(now.group);
        } else if (x.stage === 'written') {
          takeBack();
          // (one deleted while the film was read stays deleted)
          const { unread } = x, solves = x.solves.filter(y => !deleted.has(y.scramble)), at = unread.map(ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`).join(', ');
          // times that are here already get their moves; one scrambled wrong gets the scramble that was on the cube
          const had = new Map(store().list().filter(y => !y.film && !y.text).map(y => [y.scramble, y])), H = store(), was = y => had.get(y.film.timer), fresh = solves.filter(y => !was(y)), notes = solves.flatMap((y, i) => [y.film.slip ? slipText(y.film.slip) : '', y.film.plus2 ? caption(y.film.plus2 === 2 ? 'film.plus2.late' : 'film.plus2') : '', y.film.blank ? caption(`film.blank${y.film.lost ? '.lost' : ''}${y.result || dnf(y) ? '' : guess(y) ? '.about' : '.late'}`) : ''].filter(Boolean).map(z => [now.n + i + 1, z])),
            slips = [...new Set(notes.map(z => z[1]))].map(z => `${notes.filter(y => y[1] === z).map(y => y[0]).join(', ')}: ${z}`);
          for (const y of solves) { const w = was(y); if (!w) continue; const same = w.scramble === y.scramble; if (!same) { H.remove(w.scramble); await Records.here.add([{ ...y, title: w.title || '', group: w.group || group, who: y.who === 'other' ? 'other' : '' }]); } else H.save(y.scramble, y.text, y.hand, Date.now(), y.method || w.method || '', { title: w.title || '', result: y.result, film: y.film, who: y.who === 'other' ? 'other' : '' }); }
          await Records.here.add(fresh); now.n += solves.length; now.read = (now.read || 0) + solves.filter(y => y.text).length; now.said.push(...[unread.length && !over.part ? `${now.of > 1 ? `${caption('film.which', { i: now.of - now.next.length, n: now.of })} ` : ''}${caption('film.unread', { at })}` : '', ...slips].filter(Boolean));
          const left = now.next.length, none = !now.n && !now.said.length; if (!left) words.textContent = [none ? caption('film.done.none') : solves.length && solves[0].film.part && now.of === 1 ? caption('film.done.part') : now.read || !now.n ? caption(now.read === 1 ? 'film.done.one' : 'film.done', { n: now.read }) : '', ...now.said].filter(Boolean).join(' ');
          document.documentElement.dataset.film = JSON.stringify({ ...over.spent, on: over.on, pictures: over.pictures, read: over.read });
          end(); if (nextFilm()) return; if (now.n) showFilm(solves.length && !fresh.length && was(solves[0]).group || group);
        }
      };
      film.onmessage = e => heard(e.data).catch((x) => { end(); tell('film.failed.error'); console.warn(x); });
      // (times without their moves, from a timer: a solve of the film may well be one of them)
      tellTimes(store().list().filter(x => !x.film && !x.text && x.scramble).map(kept), film.near); if (now.times) tellTimes(now.times, film.near); film.postMessage({ file }); if (times) await addTimes(await times.text());
    } catch (e) { if (opening === me) { end(); tell('film.failed.error'); } }
  }
  // (what is open stays open)
  function showSome(name) { if (at < 0 && !numbers && !critique) { group = name; at = 0; } draw(at >= 0 && list[at] ? list[at].scramble : null); }
  function showFilm(name) { group = name; picked.clear(); at = 0; critique = true; draw(); }
  // a film and the timer's file may come together
  function addFiles(l) { const times = l.find(f => /\.(txt|csv|json)$/i.test(f.name)), v = l.filter(f => f !== times).sort((a, b) => a.lastModified - b.lastModified); if (v.length && !film) addFilms(v, times); else if (times) addFile(times); }
  async function addFile(file) {
    if (!file || shared) return;
    if (isFilm(file)) { addFilms([file]); return; }
    const text = await file.text(); if (film) addTimes(text); else addSolves(text);
  }
  async function addSolves(text) {
    if (!await adding()) return;
    SolvesAdd.open(text, {
      method: hand => (((profile() || {}).answers || {}).method || {})[hand] || '',
      add: l => Records.here.add(l),
      done: (name, n, of) => { group = name; picked.clear(); at = 0; draw(); $('solves-said').hidden = false; $('solves-said').querySelector('span').textContent = caption(n === 1 ? 'add.done.one' : n < of ? 'add.done.some' : 'add.done', { n: n.toLocaleString(), had: (of - n).toLocaleString() }); },
    });
  }
  const rowAt = (i) => { while (i >= drawn && drawn < list.length) more(); return $('solve-list').querySelector(`.solve-row[data-i="${i}"]`); };

  // ---- what stands above it ----
  function bar() {
    const n = picked.size, all = $('solves-all');
    $('solves-count').textContent = list.length ? caption(list.length === 1 ? 'solves.count.one' : 'solves.count', { n: list.length.toLocaleString() }) : '';
    $('solves-tools').hidden = !list.length; $('solves-none').hidden = !!list.length || !everything; $('solves-main').hidden = !list.length;
    all.checked = n > 0 && n === list.length; all.indeterminate = n > 0 && n < list.length;
    const most = n || list.length;
    $('solves-share').textContent = caption(most > SolveShare.MOST ? 'history.share.most' : n ? 'history.share.some' : 'history.share.all', { n: Math.min(most, SolveShare.MOST) });
    if (numbers) showNumbers();
    showCritique();
    $('solves-reco').hidden = !list.some(x => x.film && x.film.at.length && !x.film.part);
    $('solves-delete').hidden = !n || shared; $('solves-delete').textContent = caption('solves.delete.some', { n });
  }

  // ---- the averages, in place of the open solve ----
  let numbers = false;
  const loading = new Map();      // a script asked for twice is one script, there once it has run
  SolvesCube.before = () => Promise.all([ScrambleTricks.model(), ...['alg-data', 'solve-time', 'rhythm'].map(s => load(`js/${s}.js?v=29981193`))]);
  const load = (src) => {
    if (/time-model/.test(src)) return ScrambleTricks.model();
    if (!loading.has(src)) loading.set(src, new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); loading.delete(src); no(new Error(src)); }; if (document.querySelector(`script[src="${src}"]`)) { ok(); return; } document.head.append(s); }));
    return loading.get(src);
  };
  let critique = false;
  const expect = steps => SolveTime.of(steps.map(s => ({ moves: s.toks.join(' '), label: s.name.toLowerCase() })), [{ name: 'OLL', n: 57 }, { name: 'PLL', n: 21 }]);
  async function showCritique(on = critique) {
    const box = $('solve-critique'), film = list.filter(x => x.film && x.text && !x.film.part && !x.film.blank); critique = on && film.length > 0; if (critique && numbers) showNumbers(false);
    $('solves-critique').hidden = !film.length; $('solves-critique').setAttribute('aria-pressed', String(critique)); box.hidden = !critique; $('solve-open').hidden = critique || numbers || !list[at];
    if (!critique) return;
    try { for (const s of ['time-model', 'rhythm', 'solve-time', 'film-write', 'film-coach', 'film-habits', 'film-clip', 'critique']) await load(`js/${s}.js?v=29981193`); } catch (e) { box.textContent = caption('solve.loadFailed'); return; }
    if (!critique) return;
    // (habits are one solver's, with one method and hand: the most there are of)
    const every = film.filter(x => !picked.size || picked.has(x.scramble)), sort = x => `${x.who || ''}|${x.hand}|${methodOf(x)}`, n = new Map(); for (const x of every) n.set(sort(x), (n.get(sort(x)) || 0) + 1);
    const most = [...n].sort((a, b) => b[1] - a[1])[0], some = every.filter(x => most && sort(x) === most[0]).sort((a, b) => (a.t || 0) - (b.t || 0)), of = n.size > 1 ? caption('critique.only', { n: some.length, of: every.length, what: `${methodOf(some[0])} ${some[0].hand === 'oh' ? 'OH' : '2H'}` }) : '';
    const show = (busy = false) => Critique.draw(box, some, { go: (x, move) => { select(list.findIndex(y => y.scramble === x.scramble)); SolvesCube.seek(move); }, better: (i, k) => (ways.get(keyOf(filmed[i].solve)) || [])[k] || null, caseOf: (i, k) => (cases.get(keyOf(filmed[i].solve)) || [])[k] || '', busy, of, model: toks => paceOf(toks.join(' '), some[0].hand === 'oh' ? 'oh' : '2h') });
    const filmed = some.map(Critique.read).filter(Boolean), todo = filmed.filter(x => !x.solve.film.unsure && !ways.has(keyOf(x.solve)));
    show(todo.length > 0); if (todo.length) lookForWays(todo, some, show); nameCases(filmed, () => { if (critique && shownFor === filmed) show(looking !== null); }); shownFor = filmed;
  }
  // the time model's ms of each move, worked out once
  const paces = new Map(), paceOf = (moves, hand) => { const k = `${hand} ${moves}`; if (!paces.has(k)) { const l = Rhythm.turns([{ moves }], hand); paces.set(k, l && l.map(y => y.ms)); } return paces.get(k); };
  // which cases the last layers were: solve -> [name of each step's case, '' where it is none]
  const cases = new Map(); let shownFor = null;
  async function nameCases(filmed, show) {
    const sets = s => (s.name.match(/^(oll|pll|coll|zbll|cmll)\b/i) || [''])[0].toLowerCase(), todo = filmed.filter(x => !cases.has(keyOf(x.solve)) && x.steps.some(sets)); if (!todo.length) return;
    try {
      for (const s of ['alg-tools', 'alg-data', 'time-model', 'alg-sets', 'last-layer']) await load(`js/${s}.js?v=29981193`);
      const ids = [...new Set(todo.flatMap(x => x.steps.map(sets)).filter(Boolean))]; await Promise.all(ids.map(id => LastLayer.load(id).catch(() => null)));
      for (const x of todo) {
        let cube = applyAlgorithm(SOLVED_FACELETS, x.solve.scramble);
        cases.set(keyOf(x.solve), x.steps.map((s) => { const id = sets(s), was = cube; cube = applyAlgorithm(cube, [...s.held, ...s.toks].join(' ')); const hit = id && LastLayer.casesOf(was, LastLayer.LOADED).find(c => c.setId === id); return hit ? LastLayer.caseLabel(id, LastLayer.LOADED, hit.case) : ''; }));
      }
      show();
    } catch (e) { console.warn(e); }
  }
  // the faster turns for each step, looked for while the critique is open: solve -> [Critique.way of each step]
  const ways = new Map(), keyOf = x => `${x.hand || '2h'}|${x.method || ''}|${x.scramble}|${x.text}`;
  let looking = null;
  async function lookForWays(todo, some, show) {
    const id = some.map(keyOf).join('\n'); if (looking && looking.id === id) { looking.show = show; return; }
    const mine = looking = { id, show }, alive = () => looking === mine && critique;
    try {
      for (const s of [...SEARCH, 'solve-review']) await load(`js/${s}.js?v=29981193`);
      for (const x of todo) {
        if (!alive() || SolveBatch.running()) break;
        const found = [], steps = x.steps.map(s => ({ toks: [...s.held, ...s.toks], label: s.name })), time = expect(x.steps), secs = (x.steps[x.steps.length - 1].at.slice(-1)[0] - x.steps[0].at[0]) / 1000, pace = time ? Math.max(1, secs / time.seconds) : 1;
        const told = await SolveBatch.review({ id: x.solve.method || 'CFOP', hand: x.solve.hand === 'oh' ? 'oh' : '2h', scramble: x.solve.scramble, steps, alive, onStep: (i, entry) => { found[i] = Critique.way(entry, pace, i === 0); } });
        if (!alive()) return;
        ways.set(keyOf(x.solve), told ? found : []); mine.show(x !== todo[todo.length - 1]);
      }
    } catch (e) { console.warn(e); }
    if (looking === mine) { looking = null; if (critique) mine.show(false); }
  }
  async function showNumbers(on = numbers) {
    const box = $('solve-numbers'); numbers = on && list.length > 0; if (numbers && critique) showCritique(false);
    $('solves-numbers').setAttribute('aria-pressed', String(numbers)); box.hidden = !numbers; $('solve-open').hidden = numbers || critique || !list[at];
    if (!numbers) return;
    try { await load('js/solve-stats.js?v=29981193'); await load('js/solves-numbers.js?v=29981193'); } catch (e) { box.textContent = caption('solve.loadFailed'); return; }
    if (numbers) await SolvesNumbers.draw(box, list.filter(x => !picked.size || picked.has(x.scramble)), methodOf, hand => group && list.some(x => x.who === 'other') ? 0 : Number(((profile() || {}).answers || {})[hand === 'oh' ? 'speedOh' : 'speed']) || 0);
  }

  // ---- the open solve ----
  // a filmed solve whose moves could not be read: where it stood still
  function standing({ film: { long, still, lost }, text }) {
    const box = el('div', 'film-still'), bar = box.appendChild(el('div', 'film-still-bar')), s = ms => (ms / 1000).toFixed(1); bar.setAttribute('aria-hidden', 'true');
    for (const [a, b] of still) { const i = bar.appendChild(el('i')); i.style.left = `${100 * a / long}%`; i.style.width = `${100 * (b - a) / long}%`; }
    box.append(el('p', 'facts', caption(!still.length ? 'film.still.none' : still.length === 1 ? 'film.still.one' : 'film.still', { n: still.length, t: s(still.reduce((n, [a, b]) => n + b - a, 0)), at: still.map(([a]) => s(a)).join(', ') })));
    return text ? ['\n\n', box] : [box, el('p', 'facts', caption(lost ? 'film.lost.fill' : 'film.blank.fill'))];
  }
  // one whose scramble is not known either: typed in, it takes its place under it
  function scrambleAsked(x) {
    if (shared) return [caption('film.lost')];
    const form = el('form', 'film-lost'), put = form.appendChild(el('input')), set = form.appendChild(el('button', 'btn', caption('film.lost.set'))), said = el('span', '', caption('film.lost')); put.type = 'text'; put.autocomplete = 'off'; put.spellcheck = false; put.setAttribute('aria-label', caption('film.lost.set')); said.setAttribute('role', 'status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const l = put.value.replace(/[’‘`´]/g, "'").trim().split(/\s+/), scramble = l.join(' '), H = store();
      if (!l.every(m => /^[URFDLB]w?(2'?|')?$/.test(m)) || l.length < 2) { said.textContent = caption('film.lost.bad'); return; }
      if (H.list().some(y => y.scramble === scramble)) { said.textContent = caption('film.lost.here'); return; }
      const { lost, ...film } = x.film; H.remove(x.scramble); await Records.here.add([{ ...x, scramble, film }]); draw(scramble); if (at >= 0) select(at, { focus: true });
    });
    return [said, form];
  }
  // the video of the open solve: beside the cube, or on a narrow page, which has none, below the solve
  let clipOf = '';
  async function video(button) {
    const x = list[at]; if (!x || !x.film) return; try { await load('js/film-clip.js?v=29981193'); if (typeof Rhythm === 'undefined') await SolvesCube.before(); } catch (e) { return; }
    if (list[at] !== x) return; clipOf = x.scramble; const cube = $('solve-stage').offsetWidth > 0;
    FilmClip.solve(button, cube ? { film: x.film, panel: $('solve-stage').closest('.panel'), player: SolvesCube.player(), rhythm: SolvesCube.rhythm } : { film: x.film, under: $('solve-open') });
  }
  // the moves as they were written; those that cancel between two steps struck through, what is turned instead above them
  const marked = text => Cancel.pieces(text, joins()).map((p) => { if (!p.comment && !p.gone && !p.now) return p.text; const e = el('span', p.comment ? 'tok-comment' : p.gone ? 'tok-gone' : '', p.text); if (p.now) e.dataset.now = p.now; return e; });
  SiteOptions.onChange((what) => { if ((what.has('cancel') || what.has('metric')) && list[at]) select(at); });
  function select(i, { focus = false } = {}) {
    at = i;
    const box = $('solve-open'), x = list[i];
    $('solve-list').querySelectorAll('[aria-selected="true"]').forEach((r) => { r.removeAttribute('aria-selected'); r.tabIndex = -1; });
    const lost = x && x.film && x.film.lost; box.hidden = !x || numbers || critique; SolvesCube.show(x && !lost ? x : null);
    if (!x) return;
    const row = rowAt(i); row.setAttribute('aria-selected', 'true'); row.tabIndex = 0;
    if (typeof FilmClip !== 'undefined' && clipOf !== x.scramble) FilmClip.shut(); $('open-video').hidden = !x.film;
    // (beside the list; on a narrow page under its row)
    if (wide.matches) { if (box.parentElement !== $('solves-main')) $('solves-main').append(box); } else row.after(box);
    const moves = movesOf(x);
    $('open-title').textContent = x.title || caption('solves.solve');
    $('open-facts').textContent = [day(x.t, true), x.result ? `${x.result.toFixed(2)} s` : guess(x) ? `${guess(x)} s` : '', x.text ? `${moves} ${metric().toUpperCase()}` : '', x.text && x.result ? caption('solve.tps', { tps: (moves / x.result).toFixed(2) }) : '', x.hand === 'oh' ? 'OH' : '', x.film && x.film.unsure && !x.film.blank ? caption('film.unsure') : '', x.film && x.film.slip ? slipText(x.film.slip) : '', x.film && x.film.plus2 ? caption('film.plus2') : ''].filter(Boolean).join(' · ');
    if (lost) { delete $('open-scramble').dataset.scramble; $('open-scramble').replaceChildren(...scrambleAsked(x)); } else ScrambleTricks.write($('open-scramble'), x.scramble); $('open-go').hidden = !!lost;
    $('open-text').replaceChildren(...marked(x.text));
    if (x.film && x.film.blank) $('open-text').append(...standing(x));
    // (a second way below the first)
    if (x.other) $('open-text').append(el('b', 'way-word', `\n\n${caption('ways.other')}\n`), ...marked(x.other));
    $('open-go').href = address(x);
    $('open-review').hidden = !!lost || !x.text || !!(x.film && x.film.blank) || shared; $('open-review').href = `${address(x)}&review`;
    if (focus) { row.focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }); }
  }

  // ---- deleting: asked first, then for good ----
  function remove(solves) {
    if (!solves.length || shared || !confirm(caption(solves.length === 1 ? 'solves.delete.ask.one' : 'solves.delete.ask', { n: solves.length.toLocaleString() }))) return;
    const H = store(), i = at, gone = new Set(solves.map(x => x.scramble));
    for (const x of solves) { H.remove(x.scramble); picked.delete(x.scramble); }
    forgetOpen(gone);
    at = Math.min(i, list.length - solves.length - 1);
    draw(); if (at >= 0) select(at, { focus: true });
  }
  // what Reconstruct had open of them goes too, or it would write them down again
  function forgetOpen(gone) {
    try {
      const key = scopedKey('cubetree.session'), x = JSON.parse(siteStorage.getItem(key) || 'null'), clean = l => l.replace(/\s+/g, ' ').trim(); if (!x || !x.texts) return;
      (x.scrambles || []).forEach((l, k) => { if (gone.has(clean(String(l)))) for (const part of ['texts', 'others', 'titles', 'results']) if (x[part]) delete x[part][k]; }); siteStorage.setItem(key, JSON.stringify(x));
    } catch (e) { /* none open */ }
  }

  async function share(btn, solves) {
    const word = btn.textContent, colors = ((profile() || {}).answers || {}).colours || [], home = `${location.href.replace(/[^/]*([?#].*)?$/, '')}solver.html`;
    const link = home + await SolveShare.pack(solves.map(x => ({ ...x, method: methodOf(x) })), colors);
    let done = caption(link.length > SolveShare.LONG ? 'share.long' : 'share.copied', { n: link.length.toLocaleString() });
    try { await navigator.clipboard.writeText(link); } catch (e) { done = caption('solves.copy.failed'); }
    btn.textContent = done; setTimeout(() => { btn.textContent = word; bar(); }, 1600);
  }

  function bind() {
    const box = $('solve-list'), solveOf = (e) => { const r = e.target.closest('.solve-row'); return r ? +r.dataset.i : -1; };
    box.addEventListener('click', (e) => {
      const i = solveOf(e); if (i < 0) return;
      if (e.target.type === 'checkbox') { tick(i, e.target.checked); return; }
      if (numbers) showNumbers(false);
      if (critique) showCritique(false);
      select(!wide.matches && i === at ? -1 : i, { focus: wide.matches });
    });
    box.addEventListener('dblclick', (e) => { const i = solveOf(e); if (i >= 0 && e.target.type !== 'checkbox') location.href = address(list[i]); });
    new IntersectionObserver((l) => { if (l.some(x => x.isIntersecting) && drawn < list.length) more(); }, { rootMargin: '600px', scrollMargin: '600px' }).observe($('solve-list-end'));
    $('solves-all').addEventListener('change', (e) => { picked.clear(); if (e.target.checked) list.forEach(x => picked.add(x.scramble)); box.querySelectorAll('input').forEach((c) => { c.checked = e.target.checked; }); bar(); });
    $('solves-group').addEventListener('change', () => { group = $('solves-group').value; picked.clear(); at = 0; draw(); });
    $('solves-add').hidden = shared; $('solves-add').addEventListener('click', () => askTimes(() => $('solves-file').click()));
    // (a list of times pasted anywhere on the page)
    document.addEventListener('paste', async (e) => { const text = (e.clipboardData || { getData: () => '' }).getData('text'); if (shared || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || document.querySelector('dialog[open]') || !/\d\. +\(?(DNF|\d)/.test(text) || !await adding() || !SolvesAdd.look(text).rows.some(r => r.solves.length)) return; if (film) addTimes(text); else addSolves(text); });
    $('solves-file').addEventListener('change', (e) => { addFile(e.target.files[0]); e.target.value = ''; });
    $('film-add').hidden = shared; $('film-add').addEventListener('click', () => $('film-file').click()); $('film-file').addEventListener('change', (e) => { addFiles([...e.target.files]); e.target.value = ''; });
    document.addEventListener('dragover', (e) => { if (!shared && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
    document.addEventListener('drop', (e) => { const l = [...e.dataTransfer.files]; if (l.length && !shared) { e.preventDefault(); addFiles(l); } });
    $('solves-best').hidden = shared; $('solves-best').addEventListener('click', best); $('batch-stop').addEventListener('click', () => { $('batch-stop').disabled = true; SolveBatch.stop(); });
    $('solves-numbers').addEventListener('click', () => showNumbers(!numbers));
    $('solves-critique').addEventListener('click', () => showCritique(!critique));
    $('solves-share').addEventListener('click', () => share($('solves-share'), list.filter(x => !picked.size || picked.has(x.scramble))));
    $('solves-reco').addEventListener('click', async () => { const l = list.filter(x => !picked.size || picked.has(x.scramble)); for (const s of ['critique', 'reco-export']) await load(`js/${s}.js?v=29981193`); RecoExport.open(l, { solver: l.some(x => x.who === 'other') ? '' : (profile() || {}).name || '' }); });
    $('solves-delete').addEventListener('click', () => remove(list.filter(x => picked.has(x.scramble))));
    $('open-video').addEventListener('click', e => video(e.currentTarget)); $('open-share').addEventListener('click', () => share($('open-share'), [list[at]]));
    $('open-delete').addEventListener('click', () => remove([list[at]]));
    $('open-delete').hidden = shared;
    wide.addEventListener('change', () => draw(at >= 0 ? list[at].scramble : null));
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(SELECT|TEXTAREA)$/.test(t.tagName) || (t.tagName === 'INPUT' && t.type !== 'checkbox')) return;
      const go = (i) => { e.preventDefault(); if (list.length) select(Math.max(0, Math.min(list.length - 1, i)), { focus: true }); }, button = /^(BUTTON|A)$/.test(t.tagName);
      if (e.key === 'ArrowDown') go(at + 1); else if (e.key === 'ArrowUp') go(at - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(list.length - 1);
      else if (e.key === 'Enter' && at >= 0 && !button) { e.preventDefault(); location.href = address(list[at]); } else if (e.key === ' ' && at >= 0 && !button) { e.preventDefault(); const c = rowAt(at).querySelector('input'); c.checked = !c.checked; tick(at, c.checked); }
      else if ((e.key === 'Backspace' || e.key === 'Delete') && at >= 0) { e.preventDefault(); remove([list[at]]); } else if (/^a$/i.test(e.key)) { e.preventDefault(); showNumbers(!numbers); } else if (/^c$/i.test(e.key) && !$('solves-critique').hidden) { e.preventDefault(); showCritique(!critique); }
    });
  }
  function tick(i, on) { if (on) picked.add(list[i].scramble); else picked.delete(list[i].scramble); bar(); }

  async function start() {
    const chip = $('profile-chip'), p = profile();
    if (!p || shared) chip.hidden = true; else { chip.querySelector('.initial').textContent = (p.name || '?')[0].toUpperCase(); $('profile-name').textContent = p.name; }
    bind();
    if (shared) {
      const x = await SolveShare.unpack(location.hash), l = x ? x.solves : [];
      store().fill(l);
      critique = l.length > 0 && l.every(x => x.film);
      $('shared-note').hidden = false; $('shared-note').querySelector('span').textContent = l.length ? caption(l.length > 1 ? 'share.guest.many' : 'share.guest.one', { n: l.length }) : caption('share.broken');
      window.addEventListener('hashchange', () => location.reload());
    } else await Records.here.need('solves');
    draw();
    await Records.here.whole();
    everything = true;
    draw(at >= 0 && list[at] ? list[at].scramble : null);
    // (written in another tab since)
    if (!shared) window.addEventListener('storage', () => { clearTimeout(bind.later); bind.later = setTimeout(() => draw(at >= 0 && list[at] ? list[at].scramble : null), 200); });
    document.documentElement.dataset.ready = '1';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
