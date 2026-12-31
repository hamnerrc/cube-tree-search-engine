/**
 * solver.html: the solution bar (solve-editor.js), the
 * suggestions (suggest.js), the cube and Options.
 */
'use strict';

// what this script was loaded with (?v=...): the scripts that come later are asked for the same way
const UI_SCRIPT_QUERY = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src)
  ? new URL(document.currentScript.src).search : '';

(function () {
  let criteria = null;
  const sessions = new Map(); // place in the list of scrambles -> what is known of its solve: { scramble, mirrored, _text, _method, _title, _result, _hand, _guide }
  let activeIndex = 0;

  function getCheckedColors() {
    const colors = criteria && criteria.colors;
    return (colors && colors.length) ? colors : ['white'];
  }

  const addScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src.includes('?') ? src : src + UI_SCRIPT_QUERY; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
  function getOrCreateSession(index) {
    if (!sessions.has(index)) {
      const raw = scrambleController.sequenceList[index];
      sessions.set(index, { scramble: cleanScramble(raw || ''), mirrored: Hand.mirrored() });
    }
    return sessions.get(index);
  }

  // ---- the method of a solve ----
  // Every solve goes by a MethodGuide.
  const OWN_LAST_LAYER = ['CFOP', 'CFOP-COLL', 'CFOP-ZBLL', 'CFOP-1LLL', 'ZB', 'CFOP-WV'];
  const plainMethod = id => (!methodById(id) || OWN_LAST_LAYER.includes(id) ? 'CFOP' : id);
  const methodOf = session => plainMethod(session._method || (answers().method || {})[Hand.get()] || 'CFOP');
  // the method a solve goes by, also when it was not chosen for it
  const methodFor = (method, h) => method || (answers().method || {})[h] || 'CFOP';
  let stepData = null, stepClient = null;
  const loadStepData = () => stepData || (stepData = fetch('data/train/steps.json?v=29979288').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { stepData.data = d; return d; }).catch((e) => { stepData = null; throw e; }));
  // the guide of a solve; { waiting } until its data is here
  function guideOf(session) {
    const oh = hand() === 'oh', plain = methodOf(session);
    const id = plain === 'CFOP' && oh ? [session._method, (answers().method || {}).oh].find(m => OWN_LAST_LAYER.includes(m)) || 'CFOP' : plain;
    const isCfop = methodById(id).name === 'CFOP', opts = guideOptions(plain === 'CFOP' && !oh, isCfop);
    const key = [id, Hand.key(), JSON.stringify(opts), getCheckedColors().join(), Moves.key()].join('|');
    if (session._guide && session._guide.key === key) return session._guide;
    if (!stepData || !stepData.data) {
      if (!stepData) loadStepData().then(() => syncEditor(), () => setStatus(caption('solve.loadFailed'), 'error'));
      return { waiting: true };
    }
    let shown = 0;
    session._guide = new MethodGuide(id, {
      data: stepData.data, algs: AlgData, hand: Hand.key(), prefs: LastLayer.PREFS, search: session._search || stepSearch, known: args => firstLooks.get(lookKey(args)) || null, ...opts,
      never: Moves.letters() + (Moves.avoidM() ? 'M' : ''), extras: plain === 'CFOP' && !oh ? lastSlotRowsOf : null,
      holds: step => Train.holdsFor(stepData.data.steps.find(s => s.id === step).holds, getCheckedColors()),
      prove: session._search || !(stepData.data.hands[hand()] || {}).proof || navigator.deviceMemory < 4 ? null : proveStep,
      warm: session._search ? null : steps => (proofClient ? proofClient.warm({ steps, hand: hand() }) : Promise.resolve(true)),
      onUpdate: (late) => {
        if (shown || sessions.get(activeIndex) !== session) return;
        // (a list somebody is about to click in does not change under the pointer)
        const list = late && $('picks'), at = list && list.matches(':hover');
        if (at) { list.addEventListener('mouseleave', () => session._guide && readAgain(), { once: true }); return; }
        shown = requestAnimationFrame(() => { shown = 0; readAgain(); });
      },
    });
    session._guide.key = key;
    session._guide.load();
    return session._guide;
  }
  // what Options says about the steps: longer first steps, two pairs at once, and the sets that may end the solve
  function guideOptions(sets, isCfop) {
    return MethodGuide.choices({ cfop: isCfop, sets, advanced: (criteria && criteria.advanced) || [], view, lastSlot: lastSlotOn() });
  }
  // the last-slot sets' algs on a cube with one pair left; null while they load
  function lastSlotRowsOf(cube) {
    if (!lastSlotOn() || !llAvailable()) return [];
    if (!['zbls', 'ols'].every(id => LastLayer.LOADED[id])) { ensureLastLayerData(); return null; }
    return LastLayer.lastSlotRows(cube, hand());
  }
  // (ahead: for the scramble that comes next, not for the one shown)
  function stepSearch(question, onUpdate, ahead = false) {
    const { args, back } = Hand.asked(question);
    if (!stepClient) stepClient = new StepClient();
    if (!ahead) { searching++; early.stop(); }
    return stepClient.solve(args, l => onUpdate(back(l)))
      .then(x => x && { ...x, list: back(x.list) })
      .finally(() => { if (!ahead && !--searching) early.soon(); });
  }
  // proofs have an engine of their own: the searches do not wait for them
  let proofClient = null;
  function proveStep(question, onUpdate) {
    if (!question) { if (proofClient) proofClient.stop(); return null; }
    if (!proofClient) proofClient = new StepClient(StepClient.PROOFS);
    const { args, back } = Hand.asked(question);
    return proofClient.prove(args, l => onUpdate(back(l))).then(x => x && { ...x, list: back(x.list) });
  }
  // The scramble New will give: once nothing is searched, its first step is, so that New shows it at once. A search for the solver ends it; what it found is kept.
  let searching = 0;
  const firstLooks = new Map(), lookKey = ({ scramble, ...args }) => JSON.stringify([Hand.key(), applyAlgorithm(SOLVED_FACELETS, scramble), args]);
  const early = (() => {
    let timer = 0, run = null;
    const stop = () => { clearTimeout(timer); if (run) run.on = false; run = null; };
    const look = () => {
      const scramble = Scrambles.peek();
      if (!scramble || searching || document.hidden) return;
      const mine = run = { on: true };
      const guide = guideOf({ _search: async (args) => {
        const key = lookKey(args), had = firstLooks.get(key), keep = (list, done) => { if (list.length || done) firstLooks.set(key, { list, done }); };
        if (had && had.done) return had;
        if (!mine.on) return null;
        if (firstLooks.size > 40) firstLooks.clear();
        const r = await stepSearch(args, l => keep(l, false), true);
        if (r) { keep(r.list, true); firstLooks.get(key).sure = r.sure; }
        return r;
      } });
      if (guide && !guide.waiting) guide.suggestions(applyAlgorithm(SOLVED_FACELETS, scramble), scramble);
    };
    return { stop, soon: () => { clearTimeout(timer); timer = setTimeout(look, 700); } };
  })();
  const isStage = (stage, what) => !!stage && stage.state === what;
  // the guide of a solve once its data is here
  const readerOf = (session) => { const g = guideOf(session); return g.waiting ? null : g; };
  // what may come next in the active solve
  function nextRows(cube = llRead.cube) {
    const session = sessions.get(activeIndex), reader = readerOf(session);
    if (!reader) return { rows: [], busy: true };
    return reader.suggestions(cube, [session.scramble, ...llRead.steps.flatMap(st => st.toks)].join(' '), undefined, joins() ? llRead.steps : []);
  }
  // the typed start of a step that no suggestion has: ways to finish it, searched once the typing rests
  const CONTINUATION_DELAY = 350; // ms after the last keystroke
  let typedTimer = 0, typedKey = '', typedReady = '';
  function typedNext(next, tokens, partial) {
    const session = sessions.get(activeIndex), g = session && guideOf(session), full = (partial ? tokens.slice(0, -1) : tokens).map(normTok), none = { rows: [], busy: false };
    if (!g || g.waiting || !llRead || llRead.finished || !full.length || full.some(t => !isMoveToken(t)) || (next.rows.length && !next.rows[0].searched) || tokenPrefixMatches(next.rows, full, '').length) return none;
    const key = `${g.key}|${llRead.cube}|${full.join(' ')}`, moves = [session.scramble, ...llRead.steps.flatMap(st => st.toks)].join(' ');
    const found = g.typedRows(llRead.cube, moves, full, { search: typedReady === key, done: joins() ? llRead.steps : [] });
    if (!found) return none;
    if (typedReady !== key && !found.rows.length) {
      if (typedKey !== key) { typedKey = key; clearTimeout(typedTimer); typedTimer = setTimeout(() => { if (typedKey === key) { typedReady = key; readAgain(); } }, CONTINUATION_DELAY); }
      return { rows: [], busy: true };
    }
    return found;
  }
  function readAgain() {
    const session = sessions.get(activeIndex);
    if (!session || !reading) return;
    llRead = readLastLayer(session);
    if (llRead && llRead.steps.length && lastSlotOn()) ensureLastLayerData();
    renderSuggestions();
    renderSearcher();
    renderPath(session);
    renderPlayback();
    aimCube();
  }
  function bindMethod() {
    const box = $('method-select');
    for (const m of METHOD_LIST) if (m.id === 'CFOP' || plainMethod(m.id) !== 'CFOP') box.add(new Option(m.id === 'CFOP' ? 'CFOP' : m.variant ? `${m.name}: ${m.variant}` : m.name, m.id));
    box.addEventListener('change', () => {
      const session = getOrCreateSession(activeIndex);
      stopWriting();
      // each method keeps what was written with it on this scramble; variants of one method share it
      const family = id => (methodById(id) || {}).name, from = family(methodOf(session)), to = family(box.value);
      if (editor) session._text = editor.value;
      if (from !== to) {
        session._texts = { ...session._texts, [from]: session._text };
        session._text = session._texts[to] || '';
        session._others = { ...session._others, [from]: session._other || '' }; session._other = session._others[to] || '';
      }
      session._method = box.value;
      session._guide = null;
      editorSession = null;      // (what the editor still shows is saved above)
      window.onActiveScrambleChanged(activeIndex);
    });
  }

  const $ = id => document.getElementById(id);
  const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const profile = () => (typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null);
  const answers = () => (profile() && profile().answers) || {};
  const prefs = () => ({ ...(typeof PROFILE_DEFAULT_PREFS !== 'undefined' ? PROFILE_DEFAULT_PREFS : {}), ...((profile() && profile().prefs) || {}) });

  // (half turns the way the hands do them: U2 or U2')
  const turnedWay = toks => (typeof DoubleTurns !== 'undefined' ? DoubleTurns.of(toks, Hand.key()) : toks);
  // a finished step as it is written: the turns before the first move of a solve are the inspection
  function stepLines(toks, label, first = false) {
    let n = 0;
    while (first && n < toks.length && SE_ROTATION.test(toks[n])) n++;
    return [...(n ? [`${toks.slice(0, n).join(' ')} // inspection`] : []), `${turnedWay(toks.slice(n)).join(' ')} // ${label}`];
  }

  // the steps as they are copied: under their own names, with the times that stand in the comments
  const readLines = (r, parsed) => r.steps.flatMap((st, i) => stepLines(st.toks, st.label + VideoTimes.timeIn((parsed[r.base + st.lastLine] || {}).comment), i === 0));
  function tailText() {
    if (!reading || !reading.tail.tokens.length) return '';
    if (!llRead) return reading.tail.tokens.join(' ');
    const lines = readLines(llRead, reading.parsed);
    if (llRead.tailTokens.length) lines.push(llRead.tailTokens.join(' '));
    return lines.join('\n');
  }

  // moves that cancel between two steps are not turned (Options)
  const joins = () => prefs().cancel !== false && typeof Cancel !== 'undefined';
  const turnedOf = steps => (joins() ? Cancel.join(steps.map(st => st.toks)).steps : steps.map(st => st.toks));
  function wholeAlg() {
    return llRead ? turnedOf(llRead.steps).flat().join(' ') : '';
  }
  const solutionCounts = () => countText(wholeAlg());
  const countAll = () => ['stm', 'htm', 'qtm', 'etm'].map(m => `${countMoves(wholeAlg(), m)} ${m.toUpperCase()}`).join(', ');
  const cancelled = () => (llRead && joins() ? Cancel.join(llRead.steps.map(st => st.toks)).saved : 0);

  // the time of what is written so far: { seconds, turns } of the fastest solver, or null
  function solutionTime(session, llRead_ = llRead) {
    if (typeof SolveTime === 'undefined') return null;
    if (!AlgData.sets().length) { AlgData.manifest().then(() => renderPath(session), () => {}); return null; }
    const M = Hand.mirrored() ? AlgTools.mirrorAlg : a => a, bare = (toks, first) => { let n = 0; while (first && n < toks.length && SE_ROTATION.test(toks[n])) n++; return toks.slice(n).join(' '); };
    const turned = llRead_ ? turnedOf(llRead_.steps) : [], steps = turned.map((toks, i) => ({ moves: bare(toks, i === 0), label: llRead_.steps[i].label || '' }));
    try { return SolveTime.of(steps.map(s => ({ ...s, moves: s.moves && M(s.moves) })), AlgData.sets(), hand()); } catch (e) { return null; }
  }
  // how much slower than the fastest solver this solve was turned: the solver's own pace, or what the time entered for it says (of: { set, method } as Pace.factor has it)
  function slower(session, of) {
    const base = Pace.factor(hand()), t = lineTimes && session && session._result && isSolved() ? lineTimes.seconds : 0;
    return Pace.factor(hand(), of) / base * SolveCoach.factor(Pace.known(hand()) ? base : 0, t, (session && session._result) || 0);
  }
  // the time of a text that is not in the editor: { seconds, solved }, or null
  function timeOf(session, text) { const read = readLastLayerOf(session, readPlain(text), text), t = read && read.steps.length ? solutionTime(session, read) : null; return t && { seconds: t.seconds, solved: !!read.stage && isStage(read.stage, 'done') }; }
  // the way beside the one that is written (solve-ways.js)
  function bindWays() {
    SolveWays.bind({ box: $('other-way'), factor: () => Pace.factor(hand()), time: (text) => { const s = sessions.get(activeIndex); return s ? timeOf(s, text) : null; }, change(text, other) {
      const session = getOrCreateSession(activeIndex); stopWriting(); session._other = other;
      if (text !== null) { editor.value = text; editor.focus(); editor.setSelectionRange(text.length, text.length); }
      syncEditor();
    } });
  }
  function anotherWay(line) { const session = getOrCreateSession(activeIndex), was = editor.value, text = SolveWays.upTo(was, line); if (session._other || !was.slice(text.length).trim()) return; stopWriting(); session._other = was; editor.value = text; editor.focus(); editor.setSelectionRange(text.length, text.length); syncEditor(); }
  const isSolved = () => !!llRead && !!llRead.stage && isStage(llRead.stage, 'done');

  const metric = () => (['stm', 'htm', 'etm'].includes(prefs().metric) ? prefs().metric : 'stm');
  const countText = alg => `${countMoves(alg, metric())} ${metric().toUpperCase()}`;
  const hand = () => (typeof Hand !== 'undefined' ? Hand.get() : '2h');
  const copyText = (session, tail = '') => session.scramble + (tail ? `\n${tail}` : '');

  function renderPath(session) {
    const copy = $('copy-btn');
    if (copy) copy.disabled = !tailText();
    const copyAll = $('copy-all-btn');
    if (copyAll) copyAll.disabled = ![...sessions.values()].some(s => s._text);
    const share = $('share-btn');
    if (share) share.disabled = !tailText();
    const count = $('move-count');
    const any = !!llRead && llRead.steps.length > 0;
    if (count) { count.textContent = any ? solutionCounts() : ''; const n = any ? cancelled() : 0; count.title = any ? caption('solve.counts.title', { all: countAll() }) + (n ? ` ${caption(n === 1 ? 'solve.counts.cancel.one' : 'solve.counts.cancel', { n })}` : '') : ''; }
    const tps = $('solve-tps'); if (tps) tps.textContent = any && session._result ? caption('solve.tps', { tps: (countMoves(wholeAlg(), 'stm') / session._result).toFixed(2) }) : '';
    const time = $('solve-time'), t = any ? solutionTime(session) : null;
    if (t !== lineTimes) { lineTimes = t; layoutGutter(); }
    SolveWays.render(editorSession === session ? editor.value : session._text || '', session._other || '', cleanScramble(session.scramble || ''));
    if (video) video.sync();
    FixLine.sync(reading && editorSession === session && !session._asAlg && !writing ? { scramble: cleanScramble(session.scramble), text: editor.value, lines: reading.parsed } : null);
    if (time) { const past = t && isSolved() && session._result && (!Pace.known(hand()) || session._result < t.seconds * Pace.factor(hand())); time.textContent = t && !past ? caption(isSolved() ? 'solve.time' : 'solve.time.sofar', { t: Pace.text(t.seconds, hand()) }) : ''; time.classList.toggle('done', isSolved()); time.title = t ? caption('solve.time.title') : ''; }
  }

  function allSolutionsText() {
    return scrambleController.sequenceList.map((raw, idx) => {
      const session = sessions.get(idx);
      if (!session) return cleanScramble(raw || '');
      if (idx === activeIndex) return copyText(session, tailText());
      let ll = '';
      const read = session._text ? readPlain(session._text) : null;
      if (read) {
        const r = readLastLayerOf(session, read, session._text);
        if (r) ll = readLines(r, read.parsed).join('\n');
      }
      return copyText(session, ll);
    }).join('\n\n');
  }

  function bindSolutionActions() {
    // (a wrong move in the scramble: the right one joins the list, with the solve)
    FixLine.bind({ box: $('fix-line'), name: caseName, async fromMoves(moves, text) {
      const back = AlgTools.inverse(moves).join(' '), centres = f => [4, 13, 22, 31, 40, 49].map(i => f[i]).join('');
      const face = StepGoals.ROTATIONS.map(r => applyAlgorithm(r ? applyAlgorithm(SOLVED_FACELETS, r) : SOLVED_FACELETS, back)).find(f => centres(f) === centres(SOLVED_FACELETS)), scramble = await Scrambles.to(face), s = sessions.get(activeIndex);
      if (applyAlgorithm(SOLVED_FACELETS, scramble) !== face) throw new Error('not this cube');
      openSolve({ scramble, text, method: s._method, title: s._title, result: s._result, hand: s._hand }); getOrCreateSession(activeIndex)._pasted = true; renderSearcher();
    }, use: ({ scramble, text }) => { const s = sessions.get(activeIndex); if (scramble === cleanScramble(s.scramble)) setEditorText(text); else openSolve({ scramble, text, method: s._method, title: s._title, result: s._result, hand: s._hand }); } });
    const copy = $('copy-btn');
    if (copy) copy.addEventListener('click', () => {
      const session = sessions.get(activeIndex);
      if (session) copyToClipboard(copy, 'Copy', copyText(session, tailText()));
    });
    const copyAll = $('copy-all-btn');
    if (copyAll) copyAll.addEventListener('click', () => copyToClipboard(copyAll, 'Copy all', allSolutionsText()));
    const undo = $('undo-btn');
    if (undo) undo.addEventListener('click', handleUndo);
    const share = $('share-btn');
    if (share) share.addEventListener('click', () => {
      const session = sessions.get(activeIndex);
      if (session) shareSolves(share, 'Share', [{ scramble: session.scramble, text: editor.value.trim(), hand: hand(), method: methodFor(session._method, hand()), title: session._title, result: session._result, t: Date.now(), film: filmOf(session) }]);
    });
    const whole = $('solve-btn');
    if (whole) whole.addEventListener('click', () => { if (writing) stopWriting(); else writeSolve(); });
  }

  // solves: as in the history. The link opens this page with them, for whoever has it.
  async function shareSolves(btn, label, solves) {
    const link = `${location.href.replace(/[?#].*$/, '')}${await SolveShare.pack(solves, getCheckedColors())}`;
    copyToClipboard(btn, label, link, caption(link.length > SolveShare.LONG ? 'share.long' : 'share.copied', { n: link.length.toLocaleString() }));
  }

  // ---- title, result, and what can be done to the moves ----
  function showMeta() {
    const s = sessions.get(activeIndex) || {}, title = $('solve-title'), result = $('solve-result');
    if (title && document.activeElement !== title) title.value = s._title || '';
    if (result && document.activeElement !== result) result.value = s._result ? String(s._result) : '';
    if ($('as-alg')) $('as-alg').checked = !!s._asAlg;
    showInUse();
  }
  // '9.87', '9,87' or '1:02.45' in seconds
  function secondsOf(text) { const m = String(text).trim().replace(',', '.').match(/^(?:(\d{1,2}):)?(\d{1,4}(?:\.\d{0,3})?)$/); return m ? Number(m[1] || 0) * 60 + Number(m[2]) : 0; }
  // (the browser's own undo gets it back)
  function replaceText(text) {
    endPreview(); editor.focus(); editor.select();
    if (!document.execCommand('insertText', false, text) || editor.value !== text) { editor.value = text; syncEditor(); }
  }
  const TOOLS = { x: t => MoveTools.rotate(t, 'x'), y: t => MoveTools.rotate(t, 'y'), z: t => MoveTools.rotate(t, 'z'), M: t => MoveTools.mirror(t, 'M'), S: t => MoveTools.mirror(t, 'S'), invert: MoveTools.invert, bare: MoveTools.bare };
  function bindTools() {
    const box = $('tools'), here = () => getOrCreateSession(activeIndex);
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b && editor.value.trim()) { stopWriting(); turned = true; replaceText(TOOLS[b.dataset.tool](editor.value)); } });
    document.addEventListener('click', (e) => { if (box.open && !box.contains(e.target)) box.open = false; });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { box.open = false; box.querySelector('summary').focus(); } });
    $('tools-close').addEventListener('click', () => { box.open = false; box.querySelector('summary').focus(); });
    $('as-alg').addEventListener('change', (e) => { here()._asAlg = e.target.checked; endPreview(); updatePlayer(); renderPlayback(); });
    $('solve-title').addEventListener('input', (e) => { here()._title = e.target.value.trim(); persistSessionState(); });
    $('solve-result').addEventListener('input', (e) => { here()._result = secondsOf(e.target.value); renderPath(here()); layoutGutter(); if (review) renderSearcher(); persistSessionState(); });
    for (const id of ['solve-title', 'solve-result']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
    // a link to a solve on another site, or a scramble with its solution as text, pasted: that solve
    const solves = (scramble, moves) => { try { return StepGoals.solved(applyAlgorithm(SOLVED_FACELETS, `${scramble} ${AlgTools.clean(moves).filter(Boolean).join(' ')}`)); } catch (err) { return false; } };
    editor.addEventListener('paste', (e) => {
      const pasted = (e.clipboardData || { getData: () => '' }).getData('text'), all = SolveShare.several(pasted, solves);
      // (several at once: each a scramble of the list, the first one is shown)
      if (all) { e.preventDefault(); for (const s of [...all, all[0]]) openSolve({ ...s, hand: hand() }); here()._pasted = true; return; }
      const x = SolveShare.fromLink(pasted) || SolveShare.fromText(pasted, solves);
      if (!x) return;
      e.preventDefault();
      openSolve({ ...x, hand: hand(), scramble: x.scramble || here().scramble });
      here()._pasted = true; cutInSteps(here());
    });
    bindScrambleText();
    bindWays();
    SolveLines.bind({ practice: x => OwnSteps.add(trainLog(), { ...x, lost: 0 }, { soon: true }), another: line => anotherWay(line), alone: () => !(sessions.get(activeIndex) || {})._other, box: $('editor'), input: editor, copy: copyToClipboard, method: () => methodOf(sessions.get(activeIndex) || {}), hand: () => Hand.key(), full: () => document.documentElement.dataset.look !== 'simple', factor: set => slower(sessions.get(activeIndex), set ? { set, method: methodOf(sessions.get(activeIndex) || {}) } : undefined),
      solve: () => ({ scramble: cleanScramble((sessions.get(activeIndex) || {}).scramble || ''), moves: player && !previewing ? player.tokens : reading.parsed.flatMap(l => l.tokens.filter(t => t.valid).map(t => normTok(t.tok))) }) });
  }
  // the scramble itself can be typed over
  function bindScrambleText() {
    const text = $('scramble-display'), box = $('scramble-one'), note = $('scramble-status');
    const close = () => { box.hidden = true; text.hidden = false; note.textContent = ''; };
    const apply = () => {
      if (box.hidden) return;
      const toks = editorLines(box.value.replace(/\/\/.*$/, ''))[0].tokens, odd = toks.find(t => !t.valid), typed = toks.map(t => t.tok).join(' ');
      if (odd) { note.textContent = caption('solve.scramble.odd', { move: odd.tok }); return; }
      close();
      if (!typed || typed === cleanScramble(text.textContent)) return;
      openSolve({ scramble: typed, text: editor.value.trim(), hand: hand(), method: (sessions.get(activeIndex) || {})._method, film: filmOf(sessions.get(activeIndex)) });
    };
    text.addEventListener('click', () => { if (String(getSelection()).trim()) return; box.value = text.textContent.trim(); text.hidden = true; box.hidden = false; box.focus(); box.select(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } else if (e.key === 'Escape') close(); });
    box.addEventListener('blur', () => { apply(); if (!box.hidden) close(); });
  }

  // ---- step times from a video (video-times.js) ----
  let video = null;
  const stepWord = (t) => { const l = t.replace(/ \([\d.]+\)$/, ''); return /^(auf|ul \+ ur)$/.test(l) ? l.toUpperCase() : SET_PREFIX.test(l) ? caseName(l) : l; };
  function filmedSolve() {
    const session = sessions.get(activeIndex), parsed = reading ? reading.parsed : [], toks = parsed.map(l => l.tokens.filter(t => t.valid).map(t => normTok(t.tok))), moves = toks.flat(), t = solutionTime(session);
    const steps = stepGroups().map(g => ({ label: caseName(stepWord(g.label)), name: stepWord(g.label), written: g.label, line: g.last, to: g.to, turns: countMoves(toks.slice(g.first, g.last + 1).flat().join(' '), 'stm'), upto: moves.slice(0, g.to).join(' ') }));
    let from = 0; while (from < moves.length && SE_ROTATION.test(moves[from])) from++;
    return { key: session, steps, from, model: t && t.turns.length === steps.length ? t : null, text: editor.value, solved: isSolved() };
  }
  // where the cube rests: at the end of what is written, or at the end of the step that is to be marked
  const restPos = (n) => { const at = video ? video.at() : null; return at === null ? n : Math.min(at, n); };
  // (only when there is another place to go to: a cube that was turned by hand stays)
  let aimed = -1;
  function aimCube() { const at = player ? restPos(player.length) : -1; if (at !== aimed && player && video && video.isOpen() && !caretInBar() && !previewing) player.goTo(aimed = at); }
  // (the box does not keep the caret: the keys are the video's)
  function writeTimes(text, seconds) {
    const session = sessions.get(activeIndex), was = { text: editor.value, result: session._result };
    stopWriting();
    if (text !== was.text) { replaceText(text); syncEditor(); }
    if (isSolved() && (!session._result || session._result === session._filmed)) session._result = session._filmed = seconds;
    if (text !== was.text) session._timed = { ...was, after: text };
    editor.blur(); showMeta(); renderPath(session); persistSessionState();
  }
  function undoTimes(session) {
    const was = session._timed;
    if (!was || editor.value !== was.after) return false;
    replaceText(was.text); session._timed = null; session._result = was.result;
    syncEditor(); editor.blur(); showMeta(); renderPath(session); persistSessionState();
    return true;
  }
  function bindVideo() {
    const file = $('video-file'), dropped = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    video = VideoTimes.panel({ solve: filmedSolve, write: writeTimes, aim: () => { endPreview(); if (player) player.goTo(aimed = restPos(player.length)); } });
    const unclip = () => { if (typeof FilmClip !== 'undefined') FilmClip.shut(); };
    $('video-open').addEventListener('click', () => { $('tools').open = false; file.value = ''; file.click(); });
    file.addEventListener('change', () => { if (file.files[0]) { unclip(); video.open(file.files[0]); } });
    document.addEventListener('dragover', (e) => { if (dropped(e)) e.preventDefault(); });
    document.addEventListener('drop', (e) => { if (!dropped(e)) return; e.preventDefault(); if (e.dataTransfer.files[0] && !document.querySelector('dialog[open]')) { unclip(); video.open(e.dataTransfer.files[0]); } });
  }

  // The whole solve, one step after the other: the first suggestion of each, once its search is over.
  let writing = null;
  function stopWriting() {
    writing = null;
    const b = $('solve-btn');
    if (b) b.textContent = 'Best solution';
  }
  async function writeSolve() {
    const mine = writing = { index: activeIndex };
    const go = () => writing === mine && activeIndex === mine.index;
    const until = async (ready) => { while (go() && !ready()) await new Promise(r => setTimeout(r, 60)); return go(); };
    $('solve-btn').textContent = 'Stop';
    const before = textBeforeTail();
    if (before !== editor.value && !(before === `${editor.value}\n`)) setEditorText(before);
    for (let i = 0; i < 16 && go(); i++) {
      if (!await until(() => llRead && (isStage(llRead.stage, 'done') || !nextRows().busy)) || isStage(llRead.stage, 'done')) break;
      const next = nextRows().rows[0];
      if (!next) break;
      commitLastLayer({ toks: next.toks, label: next.label });
    }
    if (writing === mine) stopWriting();
  }

  async function copyToClipboard(btn, label, text, done = 'Copied') {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (err) {
      // No clipboard API (http, old browser): the classic textarea fallback.
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
    }
    btn.textContent = ok ? done : 'Copy failed';
    clearTimeout(btn._reset);
    btn._reset = setTimeout(() => { btn.textContent = label; }, 1500);
  }

  function renderUndoButton() {
    const btn = $('undo-btn');
    if (btn) btn.disabled = !tailText();
  }

  // multislot, freePseudo, llSets, and lsSets (with any on, the last two pairs are solved one at a time)
  const view = SiteOptions.view();
  const lastSlotOn = () => SiteOptions.LAST_SLOT.some(k => view.lsSets[k]);

  function syncLastLayerPrefs() {
    if (typeof LastLayer === 'undefined') return;
    const p = profile();
    const algs = p && cubeProfiles ? cubeProfiles.algs(p.id) : { main: {}, known: {}, own: {} };
    LastLayer.setPrefs({
      sets: view.llSets,
      main: algs.main, known: algs.known, own: algs.own, knownSets: answers().knownSets || [],
      lastSlot: { ...(view.lsSets || {}) },
    });
  }

  // changed in Options: here, on another page or in another tab
  function bindOptions() {
    let applyTimer = 0;
    StepNames.set(prefs().stepNames);
    const again = () => { renderEditor(); renderSearcher(); renderPath(getOrCreateSession(activeIndex)); };
    SiteOptions.onChange((what) => {
      const any = (...l) => l.some(k => what.has(k));
      if (any('theme', 'look', 'animSpeed')) applyLook();
      if (any('stickers', 'plastic') && pixelCube) pixelCube.refreshLook();
      if (what.has('familiar')) renderSearcher();
      if (what.has('arrow') && player) { learning = null; player.setArrows(prefs().arrow === true); }
      if (what.has('stepNames')) StepNames.set(prefs().stepNames);
      if (any('metric', 'ghost', 'stepNames', 'look')) again();
      if (what.has('cancel')) { again(); updatePlayer(); }
      if (any('colors', 'advanced')) { clearTimeout(applyTimer); applyTimer = setTimeout(applyCriteria, 500); }
      if (any('multislot', 'freePseudo', 'llSets', 'lsSets')) followView();
    });
    Pace.onChange(again);
    Hand.onChange(() => { const s = sessions.get(activeIndex); if (s && s._hand) { s._hand = hand(); persistSessionState(); } again(); searchForHands(); });
    Moves.onChange(() => { again(); searchForHands(); });
    window.addEventListener('themechange', cubeTheme);
  }
  function followView() {
    const had = view.lsSets.ols;
    Object.assign(view, SiteOptions.view());
    syncLastLayerPrefs();
    if (view.lsSets.ols && !had) LastLayer.loadOlsMore().then(() => { renderSuggestions(); renderSearcher(); });
    renderAll();
  }

  // other colours or first steps: every scramble's text is read again
  function applyCriteria() {
    const next = normalizeCriteria({ ...criteria, ...SiteOptions.criteria(), version: CRITERIA_VERSION });
    if (sameList(next.colors, criteria.colors) && sameList(next.advanced, criteria.advanced)) return;
    stopWriting();
    if (editorSession && editor) editorSession._text = editor.value;
    const texts = [...sessions].map(([i, s]) => [i, s._text]), kept = [...sessions].map(([i, s]) => [i, { _method: s._method, _title: s._title, _result: s._result, _hand: s._hand, _other: s._other }]);
    criteria = next;
    sessions.clear();
    editorSession = null;
    for (const [i, x] of kept) if (x._method !== undefined || x._title || x._result || x._hand || x._other) Object.assign(getOrCreateSession(i), x);
    for (const [i, text] of texts) if (text) getOrCreateSession(i)._text = text;
    window.onActiveScrambleChanged(activeIndex);
  }

  function setStatus(msg, kind = 'busy') {
    const el = $('search-status');
    if (el) {
      el.textContent = msg || '';
      el.dataset.state = kind;
    }
    const searcher = $('suggestions');
    if (searcher) searcher.classList.toggle('thinking', kind === 'busy');
  }

  function renderAll() {
    const session = getOrCreateSession(activeIndex);
    renderPath(session);
    renderUndoButton();
    setStatus('', 'done');
    renderSuggestions();
    renderSearcher();
  }

  let editor = null;
  let editorSession = null; // the session whose text the editor holds
  let reading = null;      // readPlain of the active session's text
  let activeIdx = -1;      // keyboard-selected suggestion (shown as the ghost)
  let suggestions = [];    // [{ kind: 'll' | 'comment', toks?, text }]
  let llRead = null;       // the steps read from the text (readLastLayer)
  let syncTimer = 0;

  function syncEditor() {
    clearTimeout(syncTimer);
    if (!criteria || !editor) return;
    const session = getOrCreateSession(activeIndex);
    if (editorSession !== session) return; // the editor is not showing this session yet
    session._text = editor.value;
    reading = readPlain(editor.value);
    llRead = readLastLayer(session);
    persistSessionState();
    renderAll();
    updatePlayer();
    if (pressed) { pressed = false; nameLast(); }
  }

  // with the keys for moves, a finished step gets its name by itself: ahead of the next turn, the last one at once
  let pressed = false, named = '';
  const putText = (s) => { if (!document.execCommand(s ? 'insertText' : 'delete', false, s)) { editor.setRangeText(s, editor.selectionStart, editor.selectionEnd, 'end'); editor.dispatchEvent(new Event('input', { bubbles: true })); } };
  const caretLast = () => editor.selectionStart === editor.value.length;
  function putName(name, end) { named = `${/\s$/.test(editor.value) ? '' : ' '}${name}${end}`; putText(named); }
  function nameLast() {
    const s = suggestions[0];
    if (document.activeElement === editor && caretLast() && s && s.kind === 'comment' && s.final && s.text.startsWith('//')) putName(s.text, '');
  }
  function nameBefore(what, fresh) {
    if (!caretLast()) return;
    const last = named && editor.value.endsWith(named);
    // one press back takes the name with it; a name at the very end makes room for what comes
    if (last && (what === 'back' || !named.endsWith('\n'))) { editor.setSelectionRange(editor.value.length - named.length, editor.value.length); named = ''; putText(''); }
    if (what === 'back' || (!fresh && !last)) return;
    const joins = MovePad.press(editor.value, editor.value.length, editor.value.length, what);
    if (!joins || joins.from !== joins.to) return;
    const session = sessions.get(activeIndex); if (!session || session._text !== editor.value) syncEditor();
    const s = suggestions[0], text = editor.value.trim(), turns = text.split(/\s+/);
    if (s && s.kind === 'comment' && s.text.startsWith('//')) putName(s.text, '\n');
    else if (text && !editor.value.includes('\n') && turns.every(t => SE_ROTATION.test(t)) && !SE_ROTATION.test(what)) putName('// inspection', '\n');
  }

  function nameLine() {
    if (!caretLast()) return false;
    const session = sessions.get(activeIndex); if (!session || session._text !== editor.value) syncEditor();
    const s = suggestions[0]; if (!s || s.kind !== 'comment' || !s.text.startsWith('//')) return false;
    putName(s.text, '\n'); return true;
  }

  function readLastLayer(session) {
    return reading && editor ? readLastLayerOf(session, reading, editor.value) : null;
  }
  function readLastLayerOf(session, reading, text) {
    if (!reading) return null;
    const reader = readerOf(session);
    if (!reader) return null;
    const first = reading.tail.tokens.length ? reading.tail.line : 0;
    const parsed = reading.parsed.slice(first);
    const lineToks = l => l.tokens.filter(t => t.valid).map(t => normTok(t.tok));
    const start = scrambledState(session.scramble);
    const readLines = n => reader.readSteps(start, parsed.slice(0, n).map(l => ({ tokens: lineToks(l) })));
    let done = text.endsWith('\n') ? parsed.length : Math.max(0, parsed.length - 1);
    let r = readLines(done);
    if (done < parsed.length) {
      const all = readLines(parsed.length);
      if (isStage(all.stage, 'done') && !all.tail.tokens.length) { done = parsed.length; r = all; }
    }
    for (const st of r.steps) {
      for (let li = st.firstLine; li <= st.lastLine; li++) {
        reading.lines[first + li] = { kind: li === st.lastLine ? 'step' : 'merged', label: li === st.lastLine ? st.label : null };
      }
    }
    if (r.steps.length) {
      const { firstLine: a, lastLine: b } = r.steps[0];
      if (a < b && lineToks(parsed[a]).every(t => SE_ROTATION.test(t))) reading.lines[first + a].label = 'inspection';
    }
    const open = done < parsed.length ? lineToks(parsed[done]) : [];
    const tailTokens = [...r.tail.tokens, ...open];
    const tailLine = first + (r.tail.tokens.length ? r.tail.firstLine : done);
    let finished = null;
    if (tailTokens.length && done < parsed.length) {
      try {
        const after = applyAlgorithm(r.cube, tailTokens.join(' '));
        const next = reader.stageOf(after);
        if (MethodGuide.further(r.stage, next)) {
          const auf = isStage(next, 'auf') ? (MethodGuide.finish(after) || '').split(' ').filter(Boolean) : [];
          finished = { label: reader.labelOf(r.cube, r.stage, next), stage: auf.length ? 'done' : next, auf };
        }
      } catch (e) { finished = null; }
    }
    return { steps: r.steps, base: first, cube: r.cube, stage: r.stage, tailTokens, tailLine, finished };
  }

  const llAvailable = () => typeof LastLayer !== 'undefined' && typeof AlgSets !== 'undefined';
  let llLoading = null, llAsked = '';
  function ensureLastLayerData() {
    if (!llAvailable()) return llLoading;
    const want = lastSlotOn() ? ['zbls', 'ols'] : [], key = want.join();
    if (llLoading && (llAsked === key || !want.length)) return llLoading;
    llAsked = key;
    llLoading = Promise.all(want.map(id => LastLayer.load(id).catch(() => null)))
      .then(() => (view.lsSets && view.lsSets.ols ? LastLayer.loadOlsMore() : null))
      .then(() => {
        if (reading) {
          const session = sessions.get(activeIndex);
          if (session) llRead = readLastLayer(session);
        }
        renderSuggestions();
        renderSearcher();
      });
    return llLoading;
  }

  function typedTail() {
    if (llRead) {
      const partial = reading.tail.partial && llRead.tailTokens.length ? reading.tail.partial : '';
      return { tokens: llRead.tailTokens, partial, line: llRead.tailLine };
    }
    return { tokens: reading.tail.tokens, partial: reading.tail.partial, line: reading.tail.line };
  }

  function scheduleSync(e) {
    clearTimeout(syncTimer);
    const undo = !!e && /^history/.test(e.inputType || '');
    syncTimer = setTimeout(() => { syncEditor(); if (!undo && !renewing && !turned) renewNames(); turned = false; }, 40);
  }
  // names of steps in the comments follow a correction
  let renewing = false, turned = false;   // turned: the whole solve by a tool, its names stay and one undo takes it back
  function renewNames() {
    const session = sessions.get(activeIndex), reader = session && readerOf(session); if (!reader || !llRead || !reading || session._text !== editor.value || document.activeElement !== editor || editor.selectionStart !== editor.selectionEnd) return;
    const caret = editor.selectionStart, known = { sets: AlgData.sets().map(s => s.name), names: reader.paths.flat().map(n => n.name) };
    const list = StepNames.renew(editor.value, reading.parsed, reading.lines.map(l => (l.kind === 'step' || l.label === 'inspection' ? l.label : null)), { caret, whole: isSolved(), known }); if (!list.length) return;
    const top = editor.scrollTop; let at = caret; renewing = true;
    for (const c of list) { editor.setSelectionRange(c.from, c.to); putText(c.put); if (at >= c.to && c.from < at) at += c.put.length - (c.to - c.from); }
    editor.setSelectionRange(at, at); editor.scrollTop = top; named = '';
    renewing = false; syncEditor();
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderEditor() {
    if (!editor || !reading) return;
    const text = editor.value;
    const shadow = $('editor-shadow');
    const sizer = $('editor-sizer');
    let html = '', at = 0;
    const cut = cutPlaces();
    reading.parsed.forEach((line, li) => {
      const kind = reading.lines[li].kind;
      let pos = line.start;
      html += '<span class="ln">';
      const cls = kind === 'tail' && !(llRead && llRead.finished) ? 'tok-pending' : 'tok-step';
      for (const t of line.tokens) {
        html += esc(text.slice(pos, t.start));
        html += `<span class="${cls}${t.valid ? '' : ' tok-bad'}${t.valid && cut.gone.has(at) ? ' tok-gone' : ''}"${t.valid && cut.changed.has(at) ? ` data-now="${esc(cut.changed.get(at))}"` : ''}>${esc(t.tok)}</span>`;
        if (t.valid) at++;
        pos = t.end;
      }
      if (line.commentStart >= 0) {
        html += esc(text.slice(pos, line.commentStart));
        html += `<span class="tok-comment">${esc(text.slice(line.commentStart, line.end))}</span>`;
      } else html += esc(text.slice(pos, line.end));
      html += line.start === line.end ? '\u200b</span>' : '</span>';
      if (li < reading.parsed.length - 1) html += '\n';
    });
    const ghost = ghostText();
    if (ghost && document.activeElement === editor && editor.selectionStart === text.length) {
      html += `<span class="ghost">${esc(ghost)}</span><span class="ghost-key">tab</span>`;
    }
    if (!text) html = `<span class="ghost">${esc(caption(ghostOn() ? 'solve.placeholder' : 'solve.placeholderPlain'))}</span>`;
    shadow.innerHTML = html + '\n';
    sizer.textContent = text + (ghost ? ghost + '     ' : '') + '\n';
    layoutGutter();
  }

  // of the moves in the editor, those that cancel between two steps
  function cutPlaces() {
    if (!joins() || !llRead) return { gone: new Set(), changed: new Map(), skip: [] };
    const moves = reading.parsed.flatMap(l => l.tokens.filter(t => t.valid).map(t => normTok(t.tok))), groups = stepGroups(), end = groups.length ? groups[groups.length - 1].to : 0;
    return Cancel.join([...groups.map((g, i) => moves.slice(i ? groups[i - 1].to : 0, g.to)), moves.slice(end)]);
  }
  function stepGroups() {
    const out = [];
    if (!reading) return out;
    const startMove = [];
    let n = 0;
    reading.parsed.forEach((line, li) => { startMove[li] = n; n += line.tokens.filter(t => t.valid).length; });
    startMove.push(n);
    let first = -1;
    reading.lines.forEach((info, li) => {
      const next = reading.lines[li + 1];
      const joins = info.kind === 'step' && info.row !== undefined && next && next.kind === 'step' && next.row === info.row;
      if (info.kind === 'merged' || joins) { if (first < 0) first = li; return; }
      if (info.kind === 'step') {
        const f = first < 0 ? li : first;
        out.push({ first: f, last: li, label: info.label, from: startMove[f], to: startMove[li + 1] });
      }
      first = -1;
    });
    return out;
  }

  // what the solver wrote behind the line with this move
  function noteAt(pos) {
    if (!reading || !pos) return '';
    let n = 0;
    for (const l of reading.parsed) { n += l.tokens.filter(t => t.valid).length; if (pos <= n) return (l.comment || '').trim().slice(0, 40); }
    return '';
  }

  let lineTimes = null;    // SolveTime.of's answer for what is written
  function layoutGutter() {
    const gutter = $('editor-gutter');
    const shadow = $('editor-shadow');
    if (!gutter || !shadow || !reading) return;
    const pos = player && !previewing ? player.pos : -1, groups = stepGroups();
    // (nothing to mark: nothing to measure)
    if (!groups.length && !(pos > 0 && reading.tail.tokens.length)) { if (gutter.firstChild) gutter.textContent = ''; SolveLines.layout([]); return; }
    const lines = shadow.querySelectorAll('.ln');
    const box = gutter.getBoundingClientRect();
    if (!box.height) return;
    const rectsOf = (li) => { const el = lines[li]; return el ? el.getClientRects() : []; };
    let html = '';
    let lit = false;
    groups.forEach((g, i) => {
      const a = rectsOf(g.first);
      const b = rectsOf(g.last);
      if (!a.length || !b.length) return;
      const top = a[0].top - box.top;
      const bottom = b[b.length - 1].bottom - box.top;
      const labelTop = b[0].top - box.top;
      const on = pos > g.from && pos <= g.to;
      if (on) { lit = true; html += `<i class="row-lit" style="top:${top}px;height:${bottom - top}px"></i>`; }
      html += `<b class="step-no${on ? ' on' : ''}" style="top:${labelTop}px">${i + 1}</b>`;
    });
    if (!lit && pos > 0 && reading.tail.tokens.length) {
      const r = rectsOf(reading.tail.line);
      if (r.length) html += `<i class="row-lit tail" style="top:${r[0].top - box.top}px;height:${r[r.length - 1].bottom - r[0].top}px"></i>`;
    }
    gutter.innerHTML = html;
    SolveLines.layout(groups, rectsOf, box, lineTimes && lineTimes.turns.length === groups.length ? lineTimes : null, l => caseName(stepWord(l)));
  }

  const ghostOn = () => prefs().ghost !== false;
  function ghostText() {
    const top = suggestions[activeIdx >= 0 ? activeIdx : 0];
    if (!top || !reading || !ghostOn()) return '';
    const text = editor.value;
    if (top.kind === 'comment') return (/\s$/.test(text) ? '' : ' ') + top.text;
    const { tokens: typed, partial } = typedTail();
    const rest = turnedWay(top.toks).slice(typed.length - (partial ? 1 : 0));
    if (!rest.length) return '';
    if (!typed.length && text && !text.endsWith('\n')) return '\n' + rest.join(' ');
    if (partial) {
      const first = rest[0].slice(partial.length);
      return first + (rest.length > 1 ? ' ' + rest.slice(1).join(' ') : '');
    }
    return (text && !/\s$/.test(text) ? ' ' : '') + rest.join(' ');
  }

  function textBeforeTail() {
    const text = editor.value;
    const tail = reading ? typedTail() : null;
    if (!tail || !tail.tokens.length) {
      return text && !text.endsWith('\n') ? text + '\n' : text;
    }
    const line = reading.parsed[tail.line];
    return text.slice(0, line.start);
  }

  function setEditorText(text) {
    endPreview(); // the cube shows the new text, not a preview
    editor.value = text;
    editor.selectionStart = editor.selectionEnd = text.length;
    activeIdx = -1;
    syncEditor();
  }

  // with the arrow, a step that was pressed is gone through turn by turn: the cube waits before it
  function followTurns(before) {
    if (!player || !player.arrows || caretInBar()) return false;
    endPreview();
    learning = { index: activeIndex, at: playbackTokens(before).length };
    return true;
  }

  function acceptSuggestion() {
    if (!ghostOn()) return false;
    const s = suggestions[activeIdx >= 0 ? activeIdx : 0];
    if (!s) {
      if (finishedTailCommented()) { setEditorText(`${editor.value.replace(/[ \t]+$/, '')}\n`); return true; }
      return false;
    }
    if (s.kind === 'comment') {
      const text = editor.value.replace(/\s+$/, '');
      if (lastLineOf(text).includes('//')) return false; // never a second comment on a line
      setEditorText(`${text} ${s.text}${s.final ? '' : '\n'}`);
      return true;
    }
    commitLastLayer(s);
    return true;
  }

  function commitLastLayer(s) {
    const before = textBeforeTail(), follow = followTurns(before);
    let solved = false;
    try { solved = isStage(readerOf(sessions.get(activeIndex)).stageOf(applyAlgorithm(llRead.cube, s.toks.join(' '))), 'done'); } catch (e) { solved = false; }
    setEditorText(`${before}${stepLines(s.toks, s.label, !llRead.steps.length).join('\n')}${solved ? '' : '\n'}`);
    if (!follow) editor.focus();
  }

  const lastLineOf = text => text.slice(text.lastIndexOf('\n') + 1);
  function finishedTailCommented() {
    const text = editor.value;
    if (!reading || text.endsWith('\n') || !lastLineOf(text).includes('//')) return false;
    return !!(llRead && llRead.finished);
  }

  function renderSuggestions() {
    const session = sessions.get(activeIndex);
    suggestions = [];
    const text = editor ? editor.value : '';
    const lastLine = reading ? reading.parsed[reading.parsed.length - 1] : null;
    const lastInfo = reading ? reading.lines[reading.parsed.length - 1] : null;
    const commented = !!lastLine && lastLine.commentStart >= 0 && !text.endsWith('\n');
    if (lastLine && !commented && !text.endsWith('\n') && lastInfo && lastInfo.kind === 'step' && lastInfo.label && lastLine.tokens.length) {
      suggestions.push({ kind: 'comment', text: `// ${lastInfo.label}`, final: !!llRead && isStage(llRead.stage, 'done') });
    }
    const llTail = session && reading && llRead && llRead.stage && !isStage(llRead.stage, 'done') ? typedTail() : null;
    if (llTail && (!commented || !llTail.tokens.length)) {
      const { tokens, partial } = llTail;
      if (llRead.finished && tokens.length) {
        const f = llRead.finished;
        suggestions.push({ kind: 'comment', text: `${f.auf.length ? `${f.auf.join(' ')} ` : ''}// ${f.label}`, final: isStage(f.stage, 'done') });
      } else {
        const next = nextRows(), fits = tokenPrefixMatches(next.rows, tokens, partial);
        for (const m of fits.length ? fits : tokenPrefixMatches(typedNext(next, tokens, partial).rows, tokens, partial)) {
          if (suggestions.length >= 5) break;
          if (suggestions.some(x => x.toks && x.toks.join(' ') === m.toks.join(' '))) continue;
          suggestions.push({ kind: 'll', toks: m.toks, label: m.label, s: m });
        }
      }
    }
    if (activeIdx >= suggestions.length) activeIdx = -1;
    renderEditor();
  }

  function tokenPrefixMatches(items, typed, partial) {
    typed = typed.map(normTok);
    const done = partial ? typed.slice(0, -1) : typed;
    return items.filter((it) => {
      const t = it.toks;
      if (t.length < done.length + (partial ? 1 : 0)) return false;
      for (let i = 0; i < done.length; i++) if (t[i] !== done[i]) return false;
      return !partial || t[done.length].startsWith(partial);
    });
  }

  if (typeof Hand !== 'undefined' && llAvailable()) {
    LastLayer.setHand(Hand.key());
    const relist = () => {
      if (!LastLayer.setHand(Hand.key())) return;
      const had = !!llLoading;
      llLoading = null;
      if (had) ensureLastLayerData();
    };
    Hand.onChange(relist);
    if (typeof Moves !== 'undefined') Moves.onChange(relist);
  }
  function followLayout() {
    let t = 0;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(layoutGutter, 60); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutGutter);
  }

  function bindEditor() {
    editor = $('solution-input');
    if (!editor) return;
    editor.addEventListener('input', (e) => { stopWriting(); activeIdx = -1; if (!renewing) scheduleSync(e); });
    if (typeof MovePad !== 'undefined') MovePad.watch(editor, nameBefore, () => { pressed = true; });
    editor.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey) {
        if (acceptSuggestion()) e.preventDefault();
        return;
      }
      const atEnd = editor.selectionStart === editor.value.length;
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && suggestions.length > 1 && atEnd && ghostOn()) {
        e.preventDefault();
        const n = suggestions.length;
        activeIdx = e.key === 'ArrowDown' ? (activeIdx + 1) % n : (activeIdx <= 0 ? n - 1 : activeIdx - 1);
        renderEditor();
        return;
      }
      if (e.key === 'Enter' && activeIdx >= 0 && suggestions[activeIdx]) {
        e.preventDefault();
        acceptSuggestion();
        return;
      }
      // a new line after a finished step: its name goes with it
      if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && !e.isComposing && nameLine()) { e.preventDefault(); return; }
      if (e.key === 'Escape') { activeIdx = -1; renderEditor(); if (video && video.isOpen()) editor.blur(); }
    });
    for (const ev of ['click', 'keyup', 'focus', 'blur']) editor.addEventListener(ev, () => renderEditor());
    for (const ev of ['click', 'keyup', 'focus', 'select']) editor.addEventListener(ev, followCaret);
    document.addEventListener('selectionchange', () => { if (document.activeElement === editor) followCaret(); });
    editor.addEventListener('focus', () => { manualPlayback = false; });
    editor.addEventListener('input', () => { learning = null; endPreview(); });
    editor.addEventListener('blur', () => {
      if (manualPlayback || !player || previewing) return;
      player.seek(restPos(player.length));
    });
  }

  let pixelCube = null;
  let player = null;
  let previewing = false;
  let learning = null; // { index, at }: with the arrow, the turn of a picked step the solver has come to
  let previewEl = null; // the button whose preview the cube shows
  let manualPlayback = false; // the playback controls or the cube were used since the bar lost the caret
  const scrambledMemo = new Map();

  function cubeTheme() {
    if (!pixelCube) return;
    pixelCube.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: true, shadow: cssVar('--shadow') || undefined });
  }

  function scrambledState(scramble) {
    if (!scrambledMemo.has(scramble)) scrambledMemo.set(scramble, applyAlgorithm(SOLVED_FACELETS, playbackTokens(scramble).join(' ')));
    return scrambledMemo.get(scramble);
  }

  // Where the playback starts: the scrambled cube, or the cube these moves solve; with only a part of the stickers in colour if one is picked.
  function startOf(session, toks) {
    const part = view.shown || 'all', alg = !!session._asAlg;
    if (part === 'all' && !alg) return scrambledState(session.scramble);
    const before = alg ? AlgTools.inverse(toks.map(t => AlgTools.clean(t)[0])).join(' ') : playbackTokens(session.scramble).join(' '), key = [part, before, part === 'all' ? '' : toks.join(' ')].join('|');
    if (startOf.key !== key) { startOf.key = key; startOf.state = applyAlgorithm(part === 'all' ? SOLVED_FACELETS : MoveTools.only(part, ...partColours(part, before, toks, session)), before); }
    return startOf.state;
  }
  // the colour of the cross (the first one in, of the solver's own if it can be) or of the blocks (as the cube is held once two steps are done)
  function partColours(part, before, toks, session) {
    let f = applyAlgorithm(SOLVED_FACELETS, before); const own = getCheckedColors().map(c => c[0].toUpperCase());
    if (part === 'f2b' || part === 'cmll') {
      const done = session._asAlg ? toks.length : (stepGroups()[1] || { to: toks.length }).to, b = MoveTools.blocksOf(applyAlgorithm(f, toks.slice(0, done).join(' ')));
      return [b.down, b.side];
    }
    if (!session._asAlg) for (const t of toks) { f = applyAlgorithm(f, t); const l = MoveTools.crossesOf(f); if (l.length) return [l.find(c => own.includes(c)) || l[0]]; }
    // (an alg: what is at the bottom)
    return [session._asAlg ? applyAlgorithm(SOLVED_FACELETS, before)[31] : own[0] || 'W'];
  }

  function caretMoveIndex() {
    if (!reading || !editor) return Infinity;
    const caret = editor.selectionEnd;
    let n = 0;
    for (const line of reading.parsed) for (const t of line.tokens) if (t.valid && t.start < caret) n++;
    return n;
  }
  const caretInBar = () => !!editor && document.activeElement === editor;

  function followCaret() {
    if (!player || previewing || learning || player.playing || !caretInBar()) return;
    const k = Math.min(player.length, caretMoveIndex());
    if (k !== player.pos) player.goTo(k);
  }

  function updatePlayer() {
    if (!player || previewing) return;
    const session = sessions.get(activeIndex);
    if (!session) return;
    const tokens = reading ? reading.tail.tokens.filter(t => isMoveToken(t)) : [];
    if (learning && (learning.index !== activeIndex || learning.at >= tokens.length)) learning = null;
    const target = learning ? learning.at : caretInBar() ? Math.min(tokens.length, caretMoveIndex()) : restPos(tokens.length);
    player.setSequence(tokens, [], target, startOf(session, tokens));
    player.skip = session._asAlg ? [] : cutPlaces().skip;
  }

  // the steps beside the cube: one pressed, the cube goes to its end
  let stripKey = null;
  function drawStrip() {
    const box = $('step-strip'); if (!box || !player) return;
    const groups = previewing ? null : stepGroups(), key = groups && groups.map(g => `${g.to} ${g.label}`).join('|');
    if (groups && key !== stripKey) {
      stripKey = key;
      box.replaceChildren(...groups.map((g) => { const b = document.createElement('button'), name = caseName(stepWord(g.label || '')), set = name.match(SET_PREFIX); b.type = 'button'; b.textContent = (set ? set[1] : name.replace(/ (pair|block)$/, '')) || '·'; b.title = name; b.dataset.to = g.to; return b; }));
    }
    const at = groups ? groups.findIndex(g => player.pos > g.from && player.pos <= g.to) : -1;
    [...box.children].forEach((b, i) => { if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }

  let scrubbing = false, litStep = null;   // a hand is on the slider; the step that is lit in the solution
  function renderPlayback() {
    if (learning && !previewing && player) learning.at = player.pos;
    const scrub = $('scrub');
    if (scrub && player) {
      scrub.max = String(player.length);
      if (!scrubbing) scrub.value = String(player.pos);
    }
    const label = $('cube-step');
    if (label && player) {
      const g = previewing ? null : stepGroups().find(x => player.pos > x.from && player.pos <= x.to);
      const name = previewing ? caption('stage.preview') : noteAt(player.pos) || (g ? g.label : player.pos ? caption('stage.typing') : caption((sessions.get(activeIndex) || {})._asAlg ? 'stage.asalg' : 'stage.scrambled'));
      const shown = caseName(name);
      label.innerHTML = player.length || !previewing ? `<b>${esc(shown)}</b>${player.length ? ` <small title="move, rotations included">${player.pos}/${player.length}</small>` : ''}` : '';
    }
    const play = $('pb-play');
    if (play && player) { play.textContent = player.playing && !player.real ? 'Pause' : 'Play'; $('pb-real').textContent = player.playing && player.real ? 'Pause' : 'Simulate'; }
    drawStrip(); clipButton();
    const lit = player && !previewing ? (stepGroups().find(x => player.pos > x.from && player.pos <= x.to) || { from: player.pos ? -1 : -2 }).from : null;
    if (!(scrubbing || (player && player.playing)) || lit !== litStep) layoutGutter();
    litStep = lit;
  }

  // the moves on the cube at the speed of the times shown, with the stops between the steps
  // the moments of a solve from a video, with the moves they belong to: as kept, or as it came here
  function filmOf(session) {
    const x = session && history_().list().find(y => y.film && y.scramble === cleanScramble(session.scramble)), f = x ? { ...x.film, was: x.film.was || x.text } : session && session._film;
    return f && !f.blank && (f.at || []).length ? f : undefined;
  }
  // (a solve from a video has a button for it; another solve closes it)
  let clipFor = null;
  function clipButton() {
    const s = sessions.get(activeIndex), key = s ? `${activeIndex} ${s.scramble}` : ''; if (key === clipFor) return;
    clipFor = key; if (typeof FilmClip !== 'undefined') FilmClip.shut(); $('cube-video').hidden = !s || !filmOf(s);
  }
  function playRhythm() {
    if (typeof Rhythm === 'undefined' || previewing) return null;
    // (a solve from a video, as it was turned there)
    const film = filmOf(sessions.get(activeIndex)), seen = film && Rhythm.filmed(editor.value, film.at, film.was);
    if (seen && seen.length === player.length) return seen;
    const part = (from, to, label) => ({ moves: player.tokens.slice(from, to).join(' '), label }), steps = [];
    let at = 0;
    for (const g of stepGroups()) { if (g.from > at) steps.push(part(at, g.from, '')); steps.push(part(g.from, g.to, g.label || '')); at = Math.max(at, g.to); }
    if (at < player.length) steps.push(part(at, player.length, ''));
    if (!joins()) { try { return Rhythm.solve(steps, AlgData.sets(), Hand.key(), Pace.factor(hand())); } catch (e) { return null; } }
    // (what cancels takes no time of its own)
    const cut = Cancel.join(steps.map(s => s.moves.split(' ').filter(Boolean)));
    try { const list = Rhythm.solve(steps.map((s, i) => ({ ...s, moves: cut.steps[i].join(' ') })), AlgData.sets(), Hand.key(), Pace.factor(hand())); let k = 0; return list && player.tokens.map((_, i) => (cut.gone.has(i) ? { wait: 0, ms: 0 } : list[k++])); } catch (e) { return null; }
  }

  function preview(toks, el) {
    if (!player || !pixelCube || matchMedia('(hover: none)').matches || (learning && player.pos < player.length)) return;
    const session = sessions.get(activeIndex);
    if (!session) return;
    previewing = true;
    previewEl = el;
    player.pause();
    player.setSequence(toks, [], toks.length, scrambledState(session.scramble));
    renderPlayback(); // the box on the cube says it is a preview
  }

  function endPreview() {
    if (!previewing) return;
    previewing = false;
    previewEl = null;
    const note = $('stage-note');
    if (note) note.textContent = '';
    updatePlayer();
  }

  function bindCube() {
    const canvas = $('cube-canvas');
    if (!canvas || typeof PixelCube === 'undefined') return;
    const p = prefs();
    pixelCube = new PixelCube(canvas, { resolution: 'smooth' });
    cubeTheme();
    player = new CubePlayer(pixelCube, renderPlayback);
    player.rhythm = playRhythm; player.onClock = s => { if (typeof Rhythm !== 'undefined') Rhythm.clock($('cube-clock'), s); };
    player.setArrows(p.arrow === true);
    player.speed = p.animSpeed > 0 ? p.animSpeed : 1;
    player.animated = p.animSpeed > 0;
    const stage = $('cube-stage');
    const panel = stage.closest('.cube-panel') || stage;
    panel.addEventListener('pointerdown', () => { manualPlayback = true; });
    const pointers = new Map();
    let pinch = 0, way = 0;
    const TAP = 6, spread = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      stage.setPointerCapture(e.pointerId);
      way = pointers.size === 1 ? 0 : TAP;
      if (pointers.size === 2) pinch = spread();
    });
    stage.addEventListener('pointermove', (e) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      const now = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, now);
      if (pointers.size === 2) {
        const d = spread();
        if (pinch > 0) pixelCube.zoomBy(d / pinch);
        pinch = d;
        return;
      }
      way += Math.abs(now.x - last.x) + Math.abs(now.y - last.y);
      if (player.arrows && way < TAP) return;
      pixelCube.orbit((now.x - last.x) * 0.012, (now.y - last.y) * 0.012);
    });
    const end = (e) => { pointers.delete(e.pointerId); pinch = 0; };
    // with the arrow: a tap once the hands have made the turn
    const turned = () => { if (previewing) endPreview(); if (player.pos >= player.length) return false; player.step(1); return true; };
    stage.addEventListener('pointerup', (e) => { if (pointers.has(e.pointerId) && pointers.size === 1 && player.arrows && way < TAP) turned(); end(e); });
    document.addEventListener('keydown', (e) => { if (e.key === ' ' && player.arrows && !e.defaultPrevented && (e.target === document.body || (e.target.classList && e.target.classList.contains('pick'))) && turned()) e.preventDefault(); });
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      pixelCube.zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)));
    }, { passive: false });
    stage.addEventListener('dblclick', (e) => { if (!e.target.closest('button') && !player.arrows) pixelCube.resetView(); });
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { if (previewing && /^pb-/.test(id)) endPreview(); fn(e); }); };
    on('zoom-in', () => pixelCube.zoomBy(1.2));
    const part = $('stickers-shown');
    part.value = MoveTools.PARTS.includes(view.shown) ? view.shown : 'all';
    part.addEventListener('change', () => { view.shown = part.value; SiteOptions.setView({ shown: view.shown }); showInUse(); endPreview(); updatePlayer(); });
    const full = $('full-screen');
    full.hidden = !document.fullscreenEnabled;
    on('full-screen', () => { if (document.fullscreenElement) document.exitFullscreen(); else panel.requestFullscreen().catch(() => null); });
    on('zoom-out', () => pixelCube.zoomBy(1 / 1.2));
    $('step-strip').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; endPreview(); manualPlayback = true; player.seek(+b.dataset.to); });
    on('pb-start', () => player.seek(0));
    on('pb-end', () => player.seek(player.length));
    on('pb-back', () => player.step(-1));
    on('pb-fwd', () => player.step(1));
    on('pb-play', () => player.play(false));
    on('pb-real', () => { if (typeof FilmClip === 'undefined' || !FilmClip.toggle()) player.play(true); });
    on('cube-video', async (e) => { const b = $('cube-video'), film = filmOf(sessions.get(activeIndex)); if (!film) return; try { if (typeof FilmClip === 'undefined') await addScript('js/film-clip.js'); } catch (x) { return; } endPreview(); manualPlayback = true; FilmClip.solve(b, { film, panel: $('cube-stage').closest('.panel'), player, rhythm: playRhythm }); });
    const scrub = $('scrub');
    if (scrub) {
      // the cube goes with the hand, and on to a whole move when it lets go; keys go a move at a time
      scrub.addEventListener('input', () => { scrubbing = true; player.scrub(+scrub.value || 0); });
      scrub.addEventListener('change', () => { scrubbing = false; player.goTo(player.pos); renderPlayback(); });
      scrub.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5, Home: -Infinity, End: Infinity }[e.key];
        if (d) { e.preventDefault(); player.step(d); }
      });
    }
    let resizeTimer = 0;
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => pixelCube.resize(), 80); });
  }

  function drawProfileChip() {
    const p = profile();
    const chip = $('profile-chip');
    if (chip) {
      if (SHARED_VIEW) { chip.hidden = true; return; }
      chip.querySelector('.initial').textContent = p ? (p.name || '?')[0].toUpperCase() : '';
      const name = $('profile-name');
      if (name) name.textContent = p ? p.name : '';
    }
  }

  function setThinking(on) {
    const searcher = $('suggestions');
    if (searcher) searcher.classList.toggle('thinking', !!on);
  }

  const SET_PREFIX = /^(oll|pll|epll|coll|zbll|1lll|ols|zbls|vls|hls|wv|sv|eoll|ocll|cpll|ollcp|2gll|cll|ell|cmll|eolr|ncll|l5ep?|6co|6cp|apdr|dcal|cdrll|jtle|eo|fb)( |$)/i;
  function caseName(label) {
    const s = String(label || '');
    if (!SET_PREFIX.test(s)) return s.replace(/^./, c => c.toUpperCase());
    return s.replace(SET_PREFIX, (m, set, sp) => set.toUpperCase() + sp).replace(/ ([a-z])/, (m, c) => ' ' + c.toUpperCase());
  }

  const comment = label => (label ? `<span class="kind"> // ${esc(label)}</span>` : '');

  const dimmed = (plain, cut, tokens = turnedWay(plain.split(' ')).join(' ')) => (cut ? tokens.split(' ').map((t, i) => (cut.gone.has(i) ? `<s>${esc(t)}</s>` : esc(cut.changed.get(i) || t))).join(' ') : esc(tokens));
  const pickHtml = (tokens, label, time, counted, proven = false, cut = null) => `<span class="alg"${cut ? ` title="${esc(caption(cut.saved === 1 ? 'suggest.cancel.one' : 'suggest.cancel', { n: cut.saved }))}"` : ''}>${dimmed(tokens, cut)}${proven ? ` <span class="proven-mark" title="${esc(caption('suggest.proven'))}">◆</span>` : ''}${comment(label)}</span><span class="cnt">${countText(counted)}</span><span class="time">${esc(time)}</span>`;

  // what the next step is, in a sentence, on the simple page
  function showHint(step) {
    const box = $('step-hint'), key = `hint.${step || ''}`;
    if (!box) return;
    const text = step && simpleLook(profile()) && CAPTIONS[key] ? caption(key) : '';
    box.hidden = !text;
    box.textContent = text;
  }

  // whose times the suggestions have
  function showWhose() {
    const box = $('suggest-whose'), link = !simpleLook(profile()), s = sessions.get(activeIndex), own = !!s && !!s._result && isSolved() && Math.abs(slower(s) - Pace.factor(hand())) > 1e-6, key = `${own ? 'result' : Pace.who(hand())} ${link}`;
    if (box.dataset.is === key) return;
    box.dataset.is = key;
    box.replaceChildren(...(own ? [caption('suggest.whose.result')] : Pace.words('suggest.whose', {}, hand(), link)));
  }
  function renderSearcher() {
    showHint('');
    showWhose();
    renderSearcherInner();
    // (what every row would say stands once, above them)
    { const kinds = new Set([...document.querySelectorAll('#picks .kind')].map(k => k.textContent.replace(/^\W+/, '').toLowerCase())); $('picks').classList.toggle('one-kind', kinds.size === 1 && $('suggest-title').textContent.toLowerCase().includes([...kinds][0])); }
    if (!previewing || !previewEl) return;
    if (previewEl.isConnected) return;
    const again = previewEl.dataset.preview && [...document.querySelectorAll('#picks [data-preview]')].find(b => b.dataset.preview === previewEl.dataset.preview);
    if (again) previewEl = again;
    else endPreview();
  }
  function renderSearcherInner() {
    const say = $('suggest-note');
    const picksEl = $('picks');
    const actions = $('suggest-actions');
    const title = $('suggest-title');
    if (!say || !picksEl) return;
    const session = sessions.get(activeIndex);
    picksEl.innerHTML = '';
    actions.innerHTML = '';
    title.textContent = caption('suggest.title');
    setThinking(!session || !llRead);
    if (!session || !llRead) { say.textContent = caption('suggest.thinking'); return; }
    if (llRead.stage && !isStage(llRead.stage, 'done') && !isStage(llRead.stage, 'auf')) {
      const next = nextRows();
      if ((next.rows.length ? next.rows[0].searched : next.busy || next.failed)) { renderSearchedPicks(next, say, picksEl, title, actions); return; }
      renderLastLayerPicks(session, say, picksEl, title, actions);
      return;
    }
    const auf = isStage(llRead.stage, 'auf');
    say.textContent = caption(auf ? 'suggest.ll.auf' : 'suggest.solved');
    if (auf) showHint('auf'); else if (typeof SolveReview !== 'undefined') renderReview(session, say, picksEl, title, actions);
  }

  // as many as the list keeps room for
  const rowsShown = () => (matchMedia('(min-width: 761px)').matches ? 10 : PICKS);
  let morePicks = { key: null, n: PICKS };
  const MORE_PICKS = 5;
  let llMore = { caseId: null, page: 0 };
  const LL_PAGE = 3;
  // a searched step of another method: like the pairs', without the options that are theirs
  // a finished solve, step by step next to the best the search finds: { key, n: steps looked at, of, found: [{ entry, at }], done, shown }
  let review = null;
  // what the Trainer keeps (train.js); steps that lost clearly are asked again there
  const trainLog = () => Train.store(siteStore(), scopedKey('cubetree.train'));
  async function keepStep(session, entry, before) {
    const lost = entry.best && !entry.best.setId ? entry.lost * Pace.factor(hand(), { method: methodOf(session) }) : 0, moves = [...before, ...entry.toks];
    if (lost < OwnSteps.LEAST || SHARED_VIEW) return;
    try { OwnSteps.add(trainLog(), { ...await SolveLines.question(cleanScramble(session.scramble), moves, { from: before.length, to: moves.length, label: entry.label }, { hand: Hand.key(), method: methodOf(session) }), lost }, { first: true }); } catch (e) { /* no scramble to it */ }
  }
  // a solve pasted as one line of moves: a line for each step, as soon as the method's goals are there
  async function cutInSteps(session) {
    const text = editor.value.trim(), toks = AlgTools.clean(text).filter(Boolean); if (/\n|\/\//.test(text) || toks.length < 25) return;
    for (let k = 0; k < 100; k++) {
      if (sessions.get(activeIndex) !== session || editor.value.trim() !== text) return;
      const g = guideOf(session);
      if (g && !g.waiting) {
        const lines = [[]]; let f = scrambledState(session.scramble), far = g.stageOf(f);
        toks.forEach((t, i) => { f = applyAlgorithm(f, t); lines[lines.length - 1].push(t); const now = g.stageOf(f); if (now.state !== 'auf' && now.state !== 'done' && !now.pseudo && g.between(far, now).length) { far = now; if (i < toks.length - 1) lines.push([]); } });
        if (lines.length > 1) replaceText(lines.map(l => l.join(' ')).join('\n'));
        return;
      }
      await new Promise(done => setTimeout(done, 100));
    }
  }
  const reviewKey = session => { const g = guideOf(session); return g && !g.waiting && llRead ? `${activeIndex}|${session.scramble}|${g.key}|${llRead.steps.map(st => st.toks.join(' ')).join('/')}` : ''; };
  function startReview(session) {
    const g = guideOf(session), M = Hand.mirrored() ? AlgTools.mirrorAlg : a => a, steps = llRead.steps, mine = review = { key: reviewKey(session), n: 0, of: steps.length, all: [], steps: steps.map(s => ({ toks: s.toks, label: s.label, kind: SolveCoach.kindOf(s.label), set: SolveTime.setOf((s.label || '').toLowerCase(), AlgData.sets()) })), found: [], done: false, shown: rowsShown() };
    SolveReview.run({ guide: g, start: scrambledState(session.scramble), moves: session.scramble, steps, cancel: joins(), seconds: (m, isAlg) => (m ? TimeModel.seconds(M(m), hand(), isAlg) : 0),
      wait: () => new Promise(done => setTimeout(done, 60)), alive: () => review === mine && reviewKey(sessions.get(activeIndex)) === mine.key,
      onStep: (i, entry) => { mine.n++; mine.all[i] = entry; if (entry.best) { const before = steps.slice(0, i).flatMap(st => st.toks); mine.found.push({ entry, before }); keepStep(session, entry, before); } mine.found.sort((a, b) => b.entry.lost - a.entry.lost); if (review === mine) renderSearcher(); },
    }).then((r) => { if (r) { mine.done = true; session._pasted = false; } else if (review === mine) review = null; renderSearcher(); }, () => { if (review === mine) review = null; renderSearcher(); });
  }
  function renderReview(session, say, picksEl, title, actions) {
    const button = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn quiet'; b.textContent = text; b.addEventListener('click', act); actions.append(b); return b; };
    if (!review || review.key !== reviewKey(session)) {
      review = null;
      if (session._pasted && reviewKey(session)) { startReview(session); renderSearcher(); return; }
      if (llRead.steps.length) button('Review', () => { startReview(session); renderSearcher(); }).title = caption('review.title');
      return;
    }
    const { found, done, n, of, shown } = review, method = methodOf(session), pace = e => slower(session, { set: e.best.setId, method });
    title.textContent = 'Review'; setThinking(!done);
    say.textContent = !done ? caption('review.busy', { i: Math.min(of, n + 1), n: of }) : found.length ? caption('review.better') : caption('review.none');
    renderCoach(session, review, pace, picksEl);   // (what needs no search is there at once)
    for (const { entry, before } of found.slice(0, shown)) {
      const b = document.createElement('button'), k = pace(entry), toks = [...before, ...entry.best.toks];
      b.type = 'button'; b.className = 'pick reviewed'; b.title = caption('review.row', { mine: entry.toks.join(' ') });
      const why = entry.part ? caption('review.part') : fewer({ ...SolveCoach.less(entry, !before.length), cancels: SolveCoach.cancels(before, entry.best.toks) });
      b.innerHTML = pickHtml(entry.best.toks.join(' '), entry.label, '', entry.best.moves || entry.best.toks.join(' '));
      if (why) { const w = document.createElement('small'); w.className = 'why'; w.textContent = why; b.querySelector('.alg').append(w); }
      b.querySelector('.time').textContent = caption('critique.better.by', { t: (entry.lost * k).toFixed(1).replace(/^0\.0$/, '0.1') });
      b.dataset.preview = `review|${toks.join(' ')}`;
      b.addEventListener('mouseenter', () => preview(toks, b));
      b.addEventListener('mouseleave', endPreview);
      b.addEventListener('click', () => { if (!player) return; previewing = true; previewEl = b; player.setSequence(toks, [], before.length, scrambledState(session.scramble)); renderPlayback(); player.play(); });
      picksEl.append(b);
    }
    // (what the review kept to be done again: OwnSteps)
    const kept = !SHARED_VIEW && review.done ? review.found.filter(({ entry }) => !entry.best.setId && entry.lost * Pace.factor(hand(), { method: methodOf(session) }) >= OwnSteps.LEAST).length : 0;
    if (kept) { const p = document.createElement('p'), a = document.createElement('a'); p.className = 'facts coach-kept'; a.href = 'train.html#own'; a.textContent = caption(kept === 1 ? 'review.kept.one' : 'review.kept', { n: kept }); p.append(a); picksEl.append(p); }
    if (found.length > shown) button('More', () => { review.shown += MORE_PICKS; renderSearcher(); });
  }
  const fewer = w => [w.cancels > 0 ? caption(w.cancels === 1 ? 'review.cancels.one' : 'review.cancels', { n: w.cancels }) : '', w.turns > 0 ? caption(w.turns === 1 ? 'critique.turns.one' : 'critique.turns', { n: w.turns }) : '', w.rotations > 0 ? caption(w.rotations === 1 ? 'critique.turned.one' : 'critique.turned', { n: w.rotations }) : ''].filter(Boolean).join(', ');
  // above the list: what cost the most, in words, each with its tip
  function renderCoach(session, { all, steps }, pace, box) {
    const result = session._result || 0, known = Pace.known(hand()), estimate = known && lineTimes ? lineTimes.seconds * Pace.factor(hand()) : 0, t = result || (known ? Pace.factor(hand()) * Pace.FASTEST[hand() === 'oh' ? 'oh' : '2h'] : 0) || 12;
    const list = SolveCoach.points({ steps, entries: all, seconds: e => e.lost * pace(e), t, estimate, result });
    if (!result) { const p = document.createElement('p'), b = document.createElement('button'); b.type = 'button'; b.className = 'link-btn'; b.textContent = caption('review.time.go'); b.addEventListener('click', () => $('solve-result').focus()); p.className = 'facts coach-time'; p.append(b, ` ${caption('review.time')}`); box.append(p); }
    if (!list.length) {
      // (fast solvers: that nothing stands out is an answer too)
      if (review.done && review.found.length) { const p = document.createElement('p'); p.className = 'coach-time'; p.textContent = caption('review.small', { t: Math.max(...review.found.map(({ entry }) => entry.lost * pace(entry))).toFixed(1) }); box.append(p); }
      return;
    }
    const ol = document.createElement('ol'); ol.className = 'critique coach';
    for (const [i, p] of list.entries()) {
      const li = ol.appendChild(document.createElement('li')), x = p.kind === 'cross' && p.label && (steps[p.step].label.match(/x+cross/i) || [])[0], step = x ? caption('review.the', { step: x.toLowerCase() }) : p.kind ? caption(`critique.the.${p.kind}`) : p.label ? caption('review.the', { step: caseName(p.label) }) : '', s = p.loss.toFixed(1), top = li.appendChild(document.createElement('b')), more = li.appendChild(document.createElement('p')), tip = SolveCoach.tipOf(p), a = document.createElement('a'); if (!i) li.className = 'first'; li.dataset.what = p.how;
      top.textContent = p.how === 'way' ? caption('critique.save.one', { t: s, what: caption(p.alg ? 'review.if.alg' : 'critique.if.way.one', { step }) }) : caption(`review.${p.how}`, { t: s, step, n: p.n });
      more.className = 'facts'; more.textContent = `${p.how === 'way' ? fewer(p) && `${fewer(p).replace(/^./, c => c.toUpperCase())}.` : p.how === 'rotations' ? caption('critique.do.rotations') : p.how === 'again' ? `${p.moves.join(', ')}. ${caption({ find: 'critique.do.back', alg: 'critique.do.alg', auf: 'critique.do.auf' }[p.where])}` : caption(`review.${p.how}.more`, { a: (p.estimate || 0).toFixed(1), b: (p.result || 0).toFixed(2), n: p.n, of: p.of, moves: (p.moves || []).join(', ') })} `;
      a.href = `train.html#tip/${tip}`; a.textContent = caption('critique.tip', { topic: caption(`tips.${tip}`) }); more.append(a);
      // (the case itself, and where a pause can be seen)
      const best = p.alg && all[p.step] && all[p.step].best, also = best && best.caseId ? [`algs.html#${best.setId}/${encodeURIComponent(String(best.caseId).split('/').pop())}`, caption('review.case', { name: caseName(best.label) })] : p.how === 'rest' ? ['solves.html', caption('review.where')] : null;
      if (also) { const b = document.createElement('a'); b.href = also[0]; b.textContent = also[1]; more.append(' ', b); }
    }
    box.append(ol);
  }
  function renderSearchedPicks({ rows, busy, failed }, say, picksEl, title, actions) {
    setThinking(busy);
    if (rows.length) { title.textContent = caseName(rows[0].label); showHint(rows[0].pseudo ? 'pseudo' : (rows[0].step || 'pair4').replace(/^eo-pair/, 'pair').replace(/(corner|edge|pair)\d$/, '$1')); }
    if (llRead.finished) { say.textContent = caption('suggest.stepDone', { label: caseName(llRead.finished.label) }); return; }
    if (!rows.length) { say.textContent = caption(failed ? 'solve.searchFailed' : busy ? 'suggest.thinking' : 'suggest.none'); return; }
    const { tokens, partial } = typedTail(), stepKey = `${activeIndex}|${llRead.cube}`;
    let fits = tokenPrefixMatches(rows, tokens, partial), from = null;
    if (!fits.length) { from = typedNext({ rows, busy }, tokens, partial); fits = tokenPrefixMatches(from.rows, tokens, partial); if (from.busy) setThinking(true); }
    if (morePicks.key !== stepKey) morePicks = { key: stepKey, n: rowsShown() };
    const every = searcherPicks(fits.map(m => ({ m, tpp: m.score, coreAlg: m.moves, rotation: m.hold, targetNodeId: m.step || m.setId })), { answers: answers() }, morePicks.n + 1);
    // (the one that nothing beats by itself is always among those shown, also when others lead better into the next step)
    const best = every.slice(0, morePicks.n).map(p => p.r.m), sure = fits.find(m => m.proven);
    if (sure && !best.some(m => m.proven)) best.splice(Math.max(1, Math.min(best.length, morePicks.n - 1)), 1, sure);
    let shown = eachKind(best, fits, morePicks.n), known = null;
    // (searched steps only, not algs; the first of those moves is the pick, whatever the order says)
    if (prefs().familiar === true && typeof Familiar !== 'undefined' && rows[0].searched && Familiar.load(() => renderSearcher())) ({ rows: shown, which: known } = Familiar.among(shown, fits, hand()));
    say.textContent = every.length ? '' : caption(from && from.busy ? 'suggest.following' : busy ? 'suggest.thinking' : 'suggest.keepGoing');
    for (const m of shown) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick';
      b.innerHTML = pickHtml(m.toks.join(' '), m.label, Pace.text(m.seconds, hand(), { set: m.setId, method: methodOf(sessions.get(activeIndex) || {}) }), m.moves, m.proven, m.cut);
      if (m === known) { const f = document.createElement('small'); f.className = 'familiar'; f.textContent = caption('suggest.familiar'); f.title = caption('suggest.familiar.title'); b.querySelector('.alg').append(' ', f); }
      b.dataset.preview = `${stepKey}|${m.toks.join(' ')}`;
      b.addEventListener('click', () => commitLastLayer({ toks: m.toks, label: m.label }));
      b.addEventListener('mouseenter', () => preview([...llRead.steps.flatMap(st => st.toks), ...m.toks], b));
      b.addEventListener('mouseleave', endPreview);
      if (m.lastSlot && !m.main) {
        const row = document.createElement('div'), star = document.createElement('button');
        row.className = 'pick-row';
        star.type = 'button'; star.className = 'btn quiet star'; star.textContent = '★'; star.title = caption('suggest.ll.makeMain'); star.setAttribute('aria-label', star.title);
        star.addEventListener('click', () => { setMainAlg(m.caseId, m.alg.alg); commitLastLayer({ toks: m.toks, label: m.label }); });
        row.append(b, star); picksEl.append(row);
      } else picksEl.append(b);
    }
    if (every.length > morePicks.n) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'btn quiet';
      more.textContent = 'More';
      more.addEventListener('click', () => { morePicks.n += MORE_PICKS; renderSearcher(); });
      actions.append(more);
    }
  }
  function renderLastLayerPicks(session, say, picksEl, title, actions) {
    if (llRead.finished) { say.textContent = caption('suggest.ll.stepDone', { label: caseName(llRead.finished.label) }); return; }
    const pool = nextRows().rows;
    const { tokens, partial } = typedTail();
    const fits = tokenPrefixMatches(pool, tokens, partial);
    if (!pool.length) { say.textContent = caption('suggest.ll.unknown'); return; }
    if (!fits.length) { say.textContent = caption('suggest.keepGoing'); return; }
    const firstSet = fits[0].setId;
    showHint(firstSet);
    const own = fits.filter(m => m.setId === firstSet);
    const cid = own[0].caseId;
    if (llMore.caseId !== cid) llMore = { caseId: cid, page: 0 };
    const picks = [];
    const add = (m) => { if (m && picks.length < rowsShown() && !picks.some(p => p.m.alg === m.alg && p.m.setId === m.setId)) picks.push({ m }); };
    const mains = own.filter(m => m.main), main = mains[0];
    const first = [];
    if (main) first.push(...mains);
    else {
      first.push(own[0]);
      const fav = own.find(m => m.alg.fav);
      if (fav && fav !== own[0]) first.push(fav);
      if (first.length < 2 && own[1]) first.push(own[1]);
    }
    const others = own.filter(m => !first.includes(m));
    const pages = 1 + Math.ceil(others.length / LL_PAGE);
    if (llMore.page >= pages) llMore.page = 0;
    if (main && !llMore.page) {
      mains.forEach(m => picks.push({ m }));
    } else if (llMore.page) {
      others.slice((llMore.page - 1) * LL_PAGE, llMore.page * LL_PAGE).forEach(add);
    } else {
      add(own[0]);
      const fav = own.find(m => m.alg.fav);
      if (fav && fav !== own[0]) add(fav);
      const other = fits.find(m => m.setId !== firstSet);
      if (other) add(other);
      // the rest of the room with algs that are other turns
      const turns = m => AlgTools.sameTurnsKey(m.alg.alg), seen = new Set(picks.map(p => turns(p.m)));
      for (const m of own) { if (picks.length >= rowsShown()) break; if (!seen.has(turns(m))) { seen.add(turns(m)); add(m); } }
    }
    title.textContent = caseName(fits[0].label);
    say.textContent = main && !llMore.page ? caption(mains.length > 1 ? 'suggest.ll.yours.more' : 'suggest.ll.yours') : llMore.page ? caption('suggest.ll.others', { label: caseName(fits[0].label) }) : '';
    picks.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'pick-row';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick';
      b.innerHTML = pickHtml(p.m.toks.join(' '), p.m.label, p.m.seconds ? Pace.text(p.m.seconds, hand(), { set: p.m.setId, method: methodOf(session) }) : '', p.m.toks.join(' '), false, p.m.cut);
      b.dataset.alg = p.m.toks.join(' ');
      b.addEventListener('click', () => commitLastLayer({ toks: p.m.toks, label: p.m.label }));
      row.appendChild(b);
      if (!p.m.main) {
        const star = document.createElement('button');
        star.type = 'button';
        star.className = 'btn quiet star';
        star.textContent = '★';
        star.title = caption(main ? 'suggest.ll.addMain' : 'suggest.ll.makeMain');
        star.setAttribute('aria-label', star.title);
        star.addEventListener('click', () => { setMainAlg(p.m.caseId, p.m.alg.alg); commitLastLayer({ toks: p.m.toks, label: p.m.label }); });
        row.appendChild(star);
      }
      picksEl.appendChild(row);
    });
    if (pages > 1) {
      const neither = document.createElement('button');
      neither.type = 'button';
      neither.className = 'btn quiet';
      neither.textContent = caption(main && !llMore.page ? 'suggest.ll.change' : 'suggest.ll.neither');
      neither.addEventListener('click', () => { llMore.page = (llMore.page + 1) % pages; renderSearcher(); });
      actions.appendChild(neither);
    }
    const more = document.createElement('a');
    more.className = 'btn quiet';
    more.href = `algs.html#${cid}`;
    more.target = '_blank';
    more.rel = 'noopener';
    more.textContent = caption('suggest.ll.more');
    actions.appendChild(more);
  }

  function setMainAlg(caseId, alg) {
    const p = profile();
    if (!p || !cubeProfiles) return;
    cubeProfiles.setMainAlg(p.id, caseId, alg);
    syncLastLayerPrefs();
    for (const s of sessions.values()) if (s._guide) s._guide.found.clear();
  }

  function bindSearcher() {
    drawProfileChip();
  }

  async function handleUndo() {
    stopWriting();
    const session = getOrCreateSession(activeIndex);
    if (!editor || !reading || undoTimes(session)) return;
    if (llRead && !llRead.tailTokens.length && llRead.steps.length) {
      const st = llRead.steps[llRead.steps.length - 1];
      setEditorText(editor.value.slice(0, reading.parsed[llRead.base + st.firstLine].start));
      return;
    }
    if (reading.tail.tokens.length) {
      setEditorText(textBeforeTail());
      return;
    }
  }
  window.handleUndoClick = handleUndo;

  function applyLook() {
    const p = prefs();
    applyProfileLook(profile());
    if (pixelCube) {
      cubeTheme();
    }
    if (player) { player.speed = p.animSpeed > 0 ? p.animSpeed : 1; player.animated = p.animSpeed > 0; }
    drawProfileChip();
  }

  // the turning hand or the allowed moves changed: the steps on screen are searched again
  function searchForHands() {
    for (const s of sessions.values()) s.mirrored = Hand.mirrored();
    if (criteria) { showMethod(); if (editor && editorSession) syncEditor(); }
  }
  const showMethod = () => { const m = methodOf(getOrCreateSession(activeIndex)); $('method-select').value = m; showInUse(); };
  // what the simple page leaves out stays where it is in use (styles.css: the simple page)
  function showInUse() {
    const s = sessions.get(activeIndex) || {}, mark = (on, ...ids) => ids.forEach(id => $(id).classList.toggle('in-use', !!on));
    const saved = new Set(history_().list().map(x => x.scramble)), others = scrambleController.sequenceList.map(cleanScramble).filter((x, i) => i !== activeIndex);
    mark(s._title, 'solve-title');
    mark(s._result, 'result-box');
    mark(s._asAlg, 'tools');
    mark(s._method && methodOf(s) !== methodOf({}), 'method-select');
    mark(view.shown && view.shown !== 'all', 'stickers-shown');
    mark(others.some(x => !saved.has(x)), 'scramble-prev', 'scramble-next', 'scramble-pos');
    document.querySelector('.tab[href="solves.html"]').classList.toggle('in-use', [...saved].some(x => x !== s.scramble));
  }

  function bindScrambleList() {
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
    on('scramble-prev', () => scrambleController.navigate(-1));
    on('scramble-next', () => scrambleController.navigate(1));
    on('generate-scrambles', () => populateScrambles());
    on('apply-scrambles', () => persistAndNavigate());
    on('scramble-edit-btn', (e) => {
      const box = $('scramble-edit');
      box.hidden = !box.hidden;
      e.currentTarget.setAttribute('aria-expanded', String(!box.hidden));
      e.currentTarget.setAttribute('aria-pressed', String(!box.hidden));
      if (!box.hidden) $('scramble-input').focus();
    });
  }

  function bindNewScramble() {
    bindScrambleList();
    const btn = $('new-scramble-btn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const was = editor.value;
      Scrambles.next().then((scr) => {
        addScramble(scr);
        // (a solve was pasted or begun meanwhile: it stays on the page)
        if (editor.value.trim() && editor.value !== was) { scrambleController.render(); return; }
        scrambleController.activeIndex = scrambleController.sequenceList.length - 1;
        scrambleController.render();
      });
    });
    let painting = null;
    $('paint-btn').addEventListener('click', (e) => {
      const by = e.currentTarget;
      if (!painting) painting = ['js/paint-cube.js?v=29979288', 'js/paint-photo.js?v=29979288', 'js/paint-photo-ui.js?v=29979288', 'js/paint-cube-ui.js?v=29979288'].reduce((p, f) => p.then(() => addScript(f)), Promise.resolve()).catch((err) => { painting = null; throw err; });
      painting.then(() => PaintCubeUI.open({ by, shown: () => applyAlgorithm(scrambledState(sessions.get(activeIndex).scramble), player.tokens.slice(0, player.pos).join(' ')), use: useCube }));
    });
    bindHistory();
  }
  // the cube in hand as a scramble: the one that is there already keeps what is written with it
  function useCube(scramble, title) {
    const at = scrambleController.sequenceList.findIndex(s => cleanScramble(s) === scramble), was = sessions.get(at) || {}, here = sessions.get(activeIndex) || {};
    openSolve({ scramble, text: at === activeIndex ? editor.value.trim() : was._text || '', hand: hand(), ...(at < 0 && { method: here._method }), ...(title && { title }) });
  }
  function addScramble(scr) {
    scrambleController.sequenceList.push(scr);
    if (criteria) {
      criteria.scrambles = scrambleController.sequenceList.slice();
      try { siteStore().setItem(scopedKey(STORAGE_KEY), JSON.stringify(normalizeCriteria({ ...criteria, ...SiteOptions.criteria(), version: CRITERIA_VERSION }))); } catch (err) { /* not remembered */ }
      const ta = $('scramble-input');
      if (ta) ta.value = criteria.scrambles.join('\n');
    }
  }

  function sameList(a, b) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  }

  // ---- history ----
  const history_ = () => SolveHistory.open(siteStore(), scopedKey(SolveHistory.KEY));
  // the solves of a shared link: all of them in the list of scrambles and in the history
  function openShared() {
    const l = window.sharedSolves || [];
    const note = $('shared-note'); note.hidden = false;
    note.querySelector('span').textContent = l.length ? caption(l.length > 1 ? 'share.guest.many' : 'share.guest.one', { n: l.length }) : caption('share.broken');
    const all = note.querySelector('.all'); all.hidden = l.length < 2; all.href = `solves.html${location.hash}`;
    if (!l.length) return;
    l.forEach((x, i) => Object.assign(getOrCreateSession(i), { _text: x.text, _method: x.method, _title: x.title, _result: x.result, _hand: x.hand, _other: x.other }));
    history_().fill(l);
    if (new URLSearchParams(location.search).has('review')) getOrCreateSession(0)._pasted = true;
  }
  // a solve from the history: its scramble joins the list, with what was written
  function openSolve(x) {
    const list = scrambleController.sequenceList;
    let at = list.findIndex(s => cleanScramble(s) === x.scramble);
    if (at < 0) { addScramble(x.scramble); at = list.length - 1; }
    const session = getOrCreateSession(at);
    if (x.method !== undefined) session._method = x.method;
    if (x.title !== undefined) session._title = x.title;
    if (x.result !== undefined) session._result = x.result;
    if (x.hand) session._hand = x.hand;
    if (x.other !== undefined) session._other = x.other;
    session._film = x.film && { ...x.film, was: x.film.was || x.text };
    if (at !== activeIndex) session._text = x.text;
    scrambleController.activeIndex = at;
    scrambleController.render();
    if (editor && (editor.value.trim() !== x.text || x.other)) { editor.value = x.text; syncEditor(); }
  }
  // a solve asked for in the address (solves.html)
  async function openAsked() {
    const asked = new URLSearchParams(location.search).get('solve'), toReview = new URLSearchParams(location.search).has('review');
    if (!asked) return;
    history.replaceState(null, '', location.pathname + location.hash);
    let x = history_().list().find(s => s.scramble === asked);
    if (!x) { await Records.here.need('solves'); x = history_().list().find(s => s.scramble === asked); }
    if (!x) { await Records.here.whole(); x = history_().list().find(s => s.scramble === asked); }
    if (x) { openSolve(x); if (toReview) { getOrCreateSession(activeIndex)._pasted = true; renderSearcher(); } }
  }
  function bindHistory() {
    // (another shared link in this tab: only the part after the # changes, which loads nothing by itself)
    window.addEventListener('hashchange', () => { if (SolveShare.is(location.hash)) location.reload(); });
    Records.here.need('solves');
  }

  function persistSessionState() {
    try {
      const here = sessions.get(activeIndex);
      // (a written solve has its hand)
      if (here && here._text !== undefined) here._hand = here._text.trim() ? here._hand || hand() : undefined;
      // (deleted among the solves meanwhile, and not written on since: it stays deleted)
      const H = history_(), deleted = here && here._text && here._text === here._kept && H.gone && H.gone()[here.scramble] && !H.list().some(x => x.scramble === here.scramble);
      // (an empty box takes a kept solve away only where its moves were cleared here)
      const nothing = here && !(here._text || '').trim() && !(here._kept || '').trim();
      if (here && here._text !== undefined && !deleted && !nothing) { here._kept = here._text; H.save(here.scramble, here._text, here._hand || hand(), Date.now(), methodFor(here._method, here._hand || hand()), { title: here._title, result: here._result, other: here._other, ...(here._film && !H.list().some(x => x.scramble === here.scramble) ? { film: here._film } : {}) }); }
      const others = {}, texts = {}, methods = {}, titles = {}, results = {}, hands = {};
      for (const [idx, session] of sessions.entries()) {
        if (session._text) texts[idx] = session._text;
        if (session._other) others[idx] = session._other;
        if (session._method) methods[idx] = session._method;
        if (session._title) titles[idx] = session._title;
        if (session._hand) hands[idx] = session._hand;
        if (session._result) results[idx] = session._result;
      }
      siteStore().setItem(scopedKey(SESSION_STATE_KEY), JSON.stringify({
        scrambles: criteria ? criteria.scrambles : [],
        colors: criteria ? criteria.colors : [],
        advanced: criteria ? criteria.advanced : [],
        activeIndex,
        texts, others, methods, titles, results, hands,
      }));
    } catch (err) {
      console.error('Failed to persist session state', err);
    }
  }

  // saved progress belongs to its scrambles
  function loadPersistedState(crit) {
    let raw;
    try { raw = siteStore().getItem(scopedKey(SESSION_STATE_KEY)); } catch (err) { return null; }
    if (!raw) return null;
    let saved;
    try { saved = JSON.parse(raw); } catch (err) { return null; }
    if (!crit || !sameList(saved.scrambles, crit.scrambles)) return null;
    return saved;
  }

  // the text comes back as it was typed
  function rehydrateSessions(saved) {
    const n = scrambleController.sequenceList.length;
    for (const [i, id] of Object.entries(saved.methods || {})) if (+i >= 0 && +i < n) getOrCreateSession(+i)._method = id;
    for (const [i, h] of Object.entries(saved.hands || {})) if (+i >= 0 && +i < n && ['2h', 'oh'].includes(h)) getOrCreateSession(+i)._hand = h;
    for (const [i, t] of Object.entries(saved.titles || {})) if (+i >= 0 && +i < n) getOrCreateSession(+i)._title = String(t);
    for (const [i, t] of Object.entries(saved.results || {})) if (+i >= 0 && +i < n) getOrCreateSession(+i)._result = Number(t) || 0;
    for (const [i, t] of Object.entries(saved.others || {})) if (+i >= 0 && +i < n) getOrCreateSession(+i)._other = String(t);
    for (const [idxStr, text] of Object.entries(saved.texts || {})) {
      const idx = Number(idxStr);
      if (!Number.isInteger(idx) || idx < 0 || idx >= n) continue;
      const session = getOrCreateSession(idx); session._text = session._kept = String(text);
    }
  }

  function clampIndex(idx, length) {
    if (!Number.isInteger(idx) || !length) return 0;
    return Math.max(0, Math.min(idx, length - 1));
  }

  window.onSolveReady = function (crit) {
    criteria = crit;
    sessions.clear();
    Object.assign(view, SiteOptions.view());
    syncLastLayerPrefs();
    bindSolutionActions();
    bindEditor();
    bindTools();
    bindVideo();
    followLayout();
    bindCube();
    bindSearcher();
    bindOptions();
    bindNewScramble();
    bindMethod();
    const saved = loadPersistedState(crit);
    if (SHARED_VIEW) openShared();
    if (saved) {
      rehydrateSessions(saved);
      scrambleController.activeIndex = clampIndex(saved.activeIndex, scrambleController.sequenceList.length);
    }
    scrambleController.render();
    openAsked();
    applyCriteria();     // (changed while the page was loading)
  };

  window.onActiveScrambleChanged = function (index) {
    if (editorSession && editor) editorSession._text = editor.value;
    activeIndex = index;
    if (!criteria) return;
    const session = getOrCreateSession(index);
    showMethod();
    if (editor) {
      editor.value = session._text || '';
      editorSession = session;
    }
    reading = null;
    // (a solve from the history or a link: with the hand it was done with)
    if (session._hand && session._hand !== hand()) Hand.set(session._hand);
    showMeta();
    syncEditor();
    persistSessionState();
  };
})();
