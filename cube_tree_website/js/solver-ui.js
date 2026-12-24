/**
 * solver.html: the solution bar (solve-editor.js), the
 * suggestions (suggest.js), the cube and Options.
 */
'use strict';

// Bump whenever crossSolver/ or pseudoCrossSolver/ binaries or workers change:
// the workers forward this query string to solver.js/pseudo.js and to the
// .wasm files, so a browser can never keep running a cached older engine
// (which would silently lack e.g. setNoopMoves).
const ENGINE_VERSION = '20261006b';
const ENGINE_GLUE_VERSION = '2';

// The cache-buster this script was loaded with (solver.html's ?v=...), passed
// on to the post-processing workers so they load the same script versions.
const UI_SCRIPT_QUERY = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src)
  ? new URL(document.currentScript.src).search : '';

(function () {
  let helper = null;
  let pseudoHelper = null;
  let prunedTree = null;
  let criteria = null;
  const sessions = new Map(); // scrambleIndex -> SolveSession
  let activeIndex = 0;
  let searchToken = 0; // bumped on every navigation/click to discard stale async results

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function getCheckedColors() {
    const colors = criteria && criteria.colors;
    return (colors && colors.length) ? colors : ['white'];
  }

  const HARDWARE_THREADS = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2;
  const ENGINE_POOL_SIZE = HARDWARE_THREADS >= 8 ? 2 : 1;

  const TABLE_DB = 'cubetree-engine-tables';
  const knownTables = new Set();
  function tableDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('no IndexedDB')); return; }
      const req = indexedDB.open(TABLE_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('tables');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function loadStoredTables() {
    try {
      const db = await tableDb();
      const prefix = `${ENGINE_VERSION}|`;
      const tables = await new Promise((resolve, reject) => {
        const out = [];
        const store = db.transaction('tables', 'readwrite').objectStore('tables');
        const req = store.openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (!cur) { resolve(out); return; }
          if (String(cur.key).startsWith(prefix)) out.push({ key: String(cur.key).slice(prefix.length), data: cur.value });
          else cur.delete(); // another engine version's tables
          cur.continue();
        };
        req.onerror = () => reject(req.error);
      });
      db.close();
      return tables;
    } catch (err) {
      return [];
    }
  }
  async function storeTables(tables) {
    try {
      const db = await tableDb();
      const tx = db.transaction('tables', 'readwrite');
      for (const t of tables) tx.objectStore('tables').put(t.data, `${ENGINE_VERSION}|${t.key}`);
      await new Promise((resolve) => { tx.oncomplete = tx.onerror = tx.onabort = resolve; });
      db.close();
    } catch (err) { /* storage unavailable or full: tables are rebuilt next time */ }
  }
  const tableSyncs = new Map();
  function syncTablesFrom(h, pool) {
    if (typeof h.tableKeys !== 'function') return;
    if (tableSyncs.get(h)) { tableSyncs.set(h, 'again'); return; }
    tableSyncs.set(h, 'running');
    (async () => {
      do {
        tableSyncs.set(h, 'running');
        const fresh = (await h.tableKeys()).filter(k => !knownTables.has(k));
        if (!fresh.length) continue;
        for (const k of fresh) knownTables.add(k);
        const tables = await h.getTables(fresh);
        if (!tables.length) continue;
        for (const other of pool) if (other !== h) other.putTables(tables);
        storeTables(tables);
      } while (tableSyncs.get(h) === 'again');
    })().catch(err => console.error('Table sharing failed', err))
      .finally(() => tableSyncs.delete(h));
  }

  async function restartEngine(h) {
    if (!h._restarting) {
      h._restarting = (async () => {
        try {
          console.error('Engine worker failed; restarting it');
          h.terminate();
          await h.init();
          const tables = await loadStoredTables();
          if (tables.length && typeof h.putTables === 'function') await h.putTables(tables);
        } catch (err) {
          console.error('Engine worker restart failed', err);
        } finally {
          h._restarting = null;
        }
      })();
    }
    return h._restarting;
  }

  // the older search, which Pseudo F2L uses: its scripts are loaded when it first runs
  let oldScripts = null;
  const addScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src + UI_SCRIPT_QUERY; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
  function loadOldSearch() {
    if (!oldScripts) oldScripts = ['js/pro-steps.js', 'js/cross-optimization.js', 'js/spelling-search.js', 'crossSolver/solver-helper.js', 'pseudoCrossSolver/solver-helper.js'].reduce((p, f) => p.then(() => addScript(f)), Promise.resolve()).catch((e) => { oldScripts = null; throw e; });
    return oldScripts;
  }

  async function ensureHelper() {
    if (!helper) {
      helper = (async () => {
        await loadOldSearch();
        const stored = loadStoredTables();
        const started = Array.from({ length: ENGINE_POOL_SIZE }, async () => {
          const h = new CrossSolverHelper(`crossSolver/worker-persistent.js?v=${ENGINE_VERSION}&glue=${ENGINE_GLUE_VERSION}`);
          await h.init();
          return h;
        });
        const settled = await Promise.allSettled(started);
        const pool = settled.filter(r => r.status === 'fulfilled').map(r => r.value);
        if (!pool.length) throw settled[0].reason;
        const tables = await stored;
        if (tables.length && typeof pool[0].putTables === 'function') {
          for (const t of tables) knownTables.add(t.key);
          await Promise.all(pool.map(h => h.putTables(tables)));
        }
        for (const h of pool) {
          for (const m of ['solveCross', 'solveXcross', 'solveXxcross', 'solveXxxcross', 'solveXxxxcross']) {
            const solve = h[m].bind(h);
            h[m] = (...args) => Promise.resolve()
              .then(() => solve(...args))
              .catch(async (err) => {
                if (err && err.fatal) await restartEngine(h);
                throw err;
              })
              .finally(() => syncTablesFrom(h, pool));
          }
        }
        return pool;
      })();
      helper.catch(() => { helper = null; });
    }
    return helper;
  }

  async function ensurePseudoHelper() {
    const needed = prunedTree && typeof isPseudoState === 'function'
      && prunedTree.nodes.some(n => isPseudoState(n.state));
    if (!needed || typeof PseudoSolverHelper === 'undefined') return null;
    if (!pseudoHelper) {
      try {
        const started = Array.from({ length: ENGINE_POOL_SIZE }, async () => {
          const h = new PseudoSolverHelper(`pseudoCrossSolver/worker3.js?v=${ENGINE_VERSION}`);
          await h.init();
          return h;
        });
        const settled = await Promise.allSettled(started);
        const pool = settled.filter(r => r.status === 'fulfilled').map(r => r.value);
        if (!pool.length) throw settled[0].reason;
        pseudoHelper = pool;
      } catch (err) {
        console.error('Failed to load pseudo solver; pseudo results disabled', err);
        return null;
      }
    }
    return pseudoHelper;
  }

  const POST_POOL_SIZE = Math.max(2, Math.min(12, HARDWARE_THREADS - ENGINE_POOL_SIZE));
  let postPool = null;
  function postProcessor() {
    if (postPool === false) return null;
    if (!postPool) {
      try {
        if (typeof Worker === 'undefined') throw new Error('no Worker');
        const jobs = new Map();
        let nextId = 0;
        const workers = Array.from({ length: POST_POOL_SIZE }, () => {
          const w = new Worker(`js/postprocess-worker.js${UI_SCRIPT_QUERY}`);
          w.pending = new Set();
          w.onmessage = (e) => {
            const { id, candidates, error, stopped, report } = e.data;
            const job = jobs.get(id);
            if (report) { if (job && job.live) job.live.report(report); return; }
            if (stopped && candidates) candidates.stopped = true; // the time budget cut it (postProcessCall)
            if (!job) return;
            jobs.delete(id);
            w.pending.delete(id);
            if (job.seed) w.seeding = false;
            if (job.live) job.live.detach();
            if (error) job.reject(new Error(error)); else job.resolve(candidates);
          };
          w.onerror = (e) => {
            console.error('Post-processing worker failed; using the main thread', e.message || e);
            w.broken = true;
            for (const id of w.pending) { const job = jobs.get(id); jobs.delete(id); if (job) { if (job.live) job.live.detach(); job.reject(new Error('worker failed')); } }
            w.pending.clear();
            w.seeding = false;
          };
          return w;
        });
        const waiting = [];
        const pump = () => {
          if (!workers.some(w => !w.broken)) {
            while (waiting.length) waiting.shift().reject(new Error('no post-processing worker'));
            return;
          }
          for (;;) {
            if (!waiting.length) return;
            // a replaced search's jobs (owner.stale) after everyone else's
            let best = 0;
            const stale = x => !!(x.owner && x.owner.stale);
            for (let i = 1; i < waiting.length; i++) {
              const x = waiting[i];
              const b = waiting[best];
              if (stale(x) !== stale(b)) { if (!stale(x)) best = i; continue; }
              const c = compareSearchRanks(x.rank, b.rank);
              if (c < 0 || (c === 0 && x.cores.length > b.cores.length)) best = i;
            }
            const seed = !!waiting[best].job.seedOnly;
            const w = workers.find(x => !x.broken && x.pending.size < 1)
              || (seed ? workers.find(x => !x.broken && x.pending.size < 2 && !x.seeding) : null);
            if (!w) return;
            const { ctx, job: queued, cores, prepare, live, resolve, reject } = waiting.splice(best, 1)[0];
            const job = prepare ? prepare(queued) : queued;
            const id = nextId++;
            const trace = typeof window !== 'undefined' && Array.isArray(window.CUBETREE_TRACE) ? window.CUBETREE_TRACE : null;
            if (trace) trace.push([performance.now(), 'start', id, job.pairCount, cores.length, job.seedOnly ? 'seed' : '']);
            jobs.set(id, { resolve: trace ? (c) => { trace.push([performance.now(), 'end', id, c ? c.length : 0]); resolve(c); } : resolve, reject, live, seed });
            w.pending.add(id);
            if (seed) w.seeding = true;
            w.postMessage({ id, ctx, job, cores, live: !!live });
            if (live) live.attach((limits) => { if (jobs.has(id)) w.postMessage({ id, limits }); });
          }
        };
        const send = (ctx, job, cores, rank, prepare, owner, live) => new Promise((resolve, reject) => {
          if (!workers.some(w => !w.broken)) { reject(new Error('no post-processing worker')); return; }
          waiting.push({ ctx, job, cores, rank, prepare, resolve, reject, owner, live });
          pump();
        });
        for (const w of workers) {
          const settle = w.onmessage;
          w.onmessage = (e) => { settle(e); pump(); };
          const fail = w.onerror;
          w.onerror = (e) => { fail(e); pump(); };
        }
        const make = (owner) => {
          const f = (ctx, job, cores, rank, prepare, live) => send(ctx, job, cores, rank, prepare, owner, live)
            .catch(() => postProcessCall(ctx, job, cores, { lastYield: performance.now() }));
          f.workers = workers.length; // solver-bridge.js completeChunks
          f.forJob = make;
          return f;
        };
        postPool = make(null);
      } catch (err) {
        console.error('Post-processing workers unavailable; using the main thread', err);
        postPool = false;
        return null;
      }
    }
    return postPool;
  }

  function getOrCreateSession(index) {
    if (!sessions.has(index)) {
      const raw = scrambleController.sequenceList[index];
      const scramble = cleanScramble(raw || '');
      const session = new SolveSession(scramble, prunedTree, getCheckedColors(), (criteria && criteria.advanced) || []);
      const post = postProcessor();
      if (post) session.postProcessor = post;
      session.mirrored = Hand.mirrored();
      session._status = 'pending'; // pending|searching|done|error
      sessions.set(index, session);
    }
    return sessions.get(index);
  }

  // ---- the method of a solve ----
  // Every solve goes by a MethodGuide. Only with pseudo pairs on are CFOP's cross and pairs still solved by the searches below, and
  // its last layer by LastLayer.
  const OWN_LAST_LAYER = ['CFOP', 'CFOP-COLL', 'CFOP-ZBLL', 'CFOP-1LLL', 'ZB', 'CFOP-WV'];
  const plainMethod = id => (!methodById(id) || OWN_LAST_LAYER.includes(id) ? 'CFOP' : id);
  const methodOf = session => plainMethod(session._method || (answers().method || {})[Hand.get()] || 'CFOP');
  // the method a solve goes by, also when it was not chosen for it
  const methodFor = (method, h) => method || (answers().method || {})[h] || 'CFOP';
  let stepData = null, stepClient = null;
  const loadStepData = () => stepData || (stepData = fetch('data/train/steps.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { stepData.data = d; return d; }).catch((e) => { stepData = null; throw e; }));
  // the guide of a solve; null: none needed; { waiting } until its data is here
  function guideOf(session) {
    const oh = hand() === 'oh', plain = methodOf(session), old = !oh && pseudoOn();
    if (plain === 'CFOP' && old) return null;
    const id = plain === 'CFOP' && oh ? [session._method, (answers().method || {}).oh].find(m => OWN_LAST_LAYER.includes(m)) || 'CFOP' : plain;
    const isCfop = methodById(id).name === 'CFOP', cfop = old && isCfop, opts = guideOptions(plain === 'CFOP' && !oh, isCfop);
    const key = [id, Hand.key(), cfop, JSON.stringify(opts), getCheckedColors().join(), Moves.key()].join('|');
    if (session._guide && session._guide.key === key) return session._guide;
    if (!stepData || !stepData.data) {
      if (!stepData) loadStepData().then(() => syncEditor(), () => setStatus(caption('solve.loadFailed'), 'error'));
      return { waiting: true, whole: !cfop };
    }
    let shown = 0;
    session._guide = new MethodGuide(id, {
      data: stepData.data, algs: AlgData, hand: Hand.key(), prefs: LastLayer.PREFS, after: cfop ? 'pair4' : null, search: session._search || stepSearch, known: args => firstLooks.get(lookKey(args)) || null, ...opts,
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
    const on = x => ((criteria && criteria.advanced) || []).includes(x), first = (n, as) => ({ steps: ['cross', 'pair1', 'pair2', 'pair3'].slice(0, n + 1), as, name: StepNames.first(n) });
    const two = n => ({ steps: [`pair${n}`, `pair${n + 1}`], as: `pair${n + 1}`, name: StepNames.pair(n, n + 1) });
    return {
      leaps: !isCfop ? [] : [...(on('xcross') ? [first(1, 'xcross')] : []), ...(on('xxcross') ? [first(2, 'xxcross')] : []), ...(on('xxxcross') ? [first(3, 'pair3')] : []),
        ...(view.multislot ? [1, 2, 3].filter(n => n < 3 || !sets || !lastSlotOn()).map(two) : [])],
      atOnce: !!view.multislot,
      also: sets ? LL_SETS.filter(k => view.llSets.includes(k)).map(k => ({ coll: 'CFOP-COLL', zbll: 'CFOP-ZBLL', '1lll': 'CFOP-1LLL' }[k])) : [],
    };
  }
  // the last-slot sets' algs on a cube with one pair left; null while they load
  function lastSlotRowsOf(cube) {
    if (!lastSlotOn() || !llAvailable()) return [];
    if (!['zbls', 'ols'].every(id => LastLayer.LOADED[id])) { ensureLastLayerData(); return null; }
    const M = TimeModel.model(hand()), n = id => (AlgData.set(id) || {}).n || 0, rows = LastLayer.lastSlotAlgs(cube, LastLayer.LOADED, LS_PER_SET).map((a) => {
      const text = a.toks.join(' '), t = TimeModel.seconds(Hand.mirrored() ? MirrorSearch.alg(text) : text, hand(), true);
      return t === null ? null : { setId: a.setId, label: a.name.toLowerCase(), caseId: a.caseId, toks: a.toks, moves: text, hold: '', seconds: t + M.recognition(n(a.setId)), score: (t + M.recognition(n(a.setId))) * Pace.among(a.setId, hand()), alg: a.alg, main: a.main, lastSlot: true };
    }).filter(Boolean);
    // (per set the solver's own algs of the case, else the best)
    return ['ols', 'zbls'].flatMap((id) => { const l = rows.filter(x => x.setId === id).sort((x, y) => x.score - y.score), own = l.filter(x => x.main); return own.length ? own : l.slice(0, 1); });
  }
  // (ahead: for the scramble that comes next, not for the one shown)
  function stepSearch({ scramble, holds, views, ...args }, onUpdate, ahead = false) {
    const other = Hand.mirrored(), M = a => (other ? AlgTools.mirrorAlg(a) : a), back = l => l.map(x => ({ ...x, hold: M(x.hold), moves: M(x.moves) }));
    if (!stepClient) stepClient = new StepClient();
    if (!ahead) { searching++; early.stop(); }
    return stepClient.solve({ ...args, hand: hand(), scramble: M(scramble), holds: holds.map(M), ...(views ? { views: views.map(v => v.map(M)) } : {}) }, l => onUpdate(back(l)))
      .then(x => x && { ...x, list: back(x.list) })
      .finally(() => { if (!ahead && !--searching) early.soon(); });
  }
  // proofs have an engine of their own: the searches do not wait for them
  let proofClient = null;
  function proveStep(args, onUpdate) {
    if (!args) { if (proofClient) proofClient.stop(); return null; }
    if (!proofClient) proofClient = new StepClient(StepClient.PROOFS);
    return proofClient.prove({ ...args, hand: hand() }, onUpdate);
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
      if (guide && guide.whole && !guide.waiting) guide.suggestions(applyAlgorithm(SOLVED_FACELETS, scramble), scramble);
    };
    return { stop, soon: () => { clearTimeout(timer); timer = setTimeout(look, 700); } };
  })();
  // the typed text is read by a guide: LastLayer's, or the method's
  const inGuide = session => session.isComplete || !!(guideOf(session) || {}).whole;
  const isStage = (stage, what) => !!stage && (typeof stage === 'string' ? stage : stage.state) === what;
  const LAST_LAYER = {
    readSteps: (start, lines) => LastLayer.readSteps(start, lines, LastLayer.LOADED),
    stageOf: f => LastLayer.stageOf(f),
    further: (a, b) => !!b && !!a && LastLayer.STAGE_RANK[b] > LastLayer.STAGE_RANK[a],
    labelOf: (before, a, b) => LastLayer.stepLabel(before, a, b, LastLayer.LOADED),
    next: f => ({ rows: LastLayer.suggestions(f, LastLayer.LOADED, view.llSets), busy: !Object.keys(LastLayer.LOADED).length }),
  };
  function readerOf(session) {
    const g = guideOf(session);
    if (!g) return LAST_LAYER;
    if (g.waiting) return null;
    return {
      whole: g.whole, method: true, readSteps: (start, lines) => g.readSteps(start, lines), stageOf: f => g.stageOf(f), further: MethodGuide.further,
      labelOf: (before, a, b) => g.labelOf(before, a, b),
      next: (f, moves) => g.suggestions(f, moves),
    };
  }
  // what may come next in the active solve
  function nextRows(cube = llRead.cube) {
    const session = sessions.get(activeIndex), reader = readerOf(session);
    if (!reader) return { rows: [], busy: true };
    return reader.next(cube, [session.scramble, ...solutionTokens(session), ...llRead.steps.flatMap(st => st.toks)].join(' '));
  }
  // the typed start of a step that no suggestion has: ways to finish it, searched once the typing rests
  let typedTimer = 0, typedKey = '', typedReady = '';
  function typedNext(next, tokens, partial) {
    const session = sessions.get(activeIndex), g = session && guideOf(session), full = (partial ? tokens.slice(0, -1) : tokens).map(normTok), none = { rows: [], busy: false };
    if (!g || g.waiting || !llRead || llRead.finished || !full.length || full.some(t => !isMoveToken(t)) || (next.rows.length && !next.rows[0].searched) || tokenPrefixMatches(next.rows, full, '').length) return none;
    const key = `${g.key}|${llRead.cube}|${full.join(' ')}`, moves = [session.scramble, ...solutionTokens(session), ...llRead.steps.flatMap(st => st.toks)].join(' ');
    const found = g.typedRows(llRead.cube, moves, full, { search: typedReady === key });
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
    if (llRead && llRead.method && llRead.steps.length && lastSlotOn()) ensureLastLayerData();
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
      }
      session._method = box.value;
      session._guide = null;
      while (session.committedRows.length) session.undo();
      editorSession = null;      // (what the editor still shows is saved above)
      window.onActiveScrambleChanged(activeIndex);
    });
  }

  const $ = id => document.getElementById(id);
  const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const profile = () => (typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null);
  const answers = () => (profile() && profile().answers) || {};
  const prefs = () => ({ ...(typeof PROFILE_DEFAULT_PREFS !== 'undefined' ? PROFILE_DEFAULT_PREFS : {}), ...((profile() && profile().prefs) || {}) });

  function rowsText(session) {
    const out = [];
    let pairs = 0;
    session.committedRows.forEach((row, i) => {
      const node = session.nodeMap.get(row.targetNodeId);
      const after = node ? (node.state.corners || []).length : pairs;
      if (i === 0 && row.rotation) out.push(`${row.rotation} // inspection`);
      out.push(`${row.coreAlg} // ${stepLabel(i === 0, pairs, after, /pseudo/i.test(row.type || ''))}`);
      pairs = after;
    });
    return out.length ? out.join('\n') + '\n' : '';
  }

  // a finished step as it is written: the turns before the first move of a solve are the inspection
  function stepLines(toks, label, first = false) {
    let n = 0;
    while (first && n < toks.length && SE_ROTATION.test(toks[n])) n++;
    return [...(n ? [`${toks.slice(0, n).join(' ')} // inspection`] : []), `${toks.slice(n).join(' ')} // ${label}`];
  }

  // the steps as they are copied: under their own names, with the times that stand in the comments
  const readLines = (r, parsed) => r.steps.flatMap((st, i) => stepLines(st.toks, st.label + VideoTimes.timeIn((parsed[r.base + st.lastLine] || {}).comment), i === 0 && r.whole));
  const rowNotes = read => { const out = []; if (read) read.lines.forEach((l, i) => { if (l.row !== undefined) out[l.row] = VideoTimes.timeIn(read.parsed[i].comment); }); return out; };
  function tailText() {
    if (!reading || !reading.tail.tokens.length) return '';
    if (!llRead) return reading.tail.tokens.join(' ');
    const lines = readLines(llRead, reading.parsed);
    if (llRead.tailTokens.length) lines.push(llRead.tailTokens.join(' '));
    return lines.join('\n');
  }

  function wholeAlg(session) {
    const algs = cancelledSteps(session.committedRows.map(row => row.coreAlg || '')).map(st => st.alg);
    if (llRead) for (const st of llRead.steps) algs.push(st.toks.join(' '));
    return algs.join(' ');
  }
  const solutionCounts = session => countText(wholeAlg(session));
  const countAll = session => ['stm', 'htm', 'qtm', 'etm'].map(m => `${countMoves(wholeAlg(session), m)} ${m.toUpperCase()}`).join(', ');

  // the time of what is written so far: { seconds, turns } of the fastest solver, or null
  function solutionTime(session) {
    if (typeof SolveTime === 'undefined') return null;
    if (!AlgData.sets().length) { AlgData.manifest().then(() => renderPath(session), () => {}); return null; }
    const M = Hand.mirrored() ? MirrorSearch.alg : a => a, bare = (toks, first) => { let n = 0; while (first && n < toks.length && SE_ROTATION.test(toks[n])) n++; return toks.slice(n).join(' '); };
    const steps = cancelledSteps(session.committedRows.map(row => row.coreAlg || '')).map(st => ({ moves: st.alg, label: '' }));
    if (llRead) llRead.steps.forEach((st, i) => steps.push({ moves: bare(st.toks, i === 0 && llRead.whole), label: st.label || '' }));
    try { return SolveTime.of(steps.map(s => ({ ...s, moves: s.moves && M(s.moves) })), AlgData.sets(), hand()); } catch (e) { return null; }
  }
  const isSolved = () => !!llRead && !!llRead.stage && isStage(llRead.stage, 'done');

  const metric = () => (['stm', 'htm', 'etm'].includes(prefs().metric) ? prefs().metric : 'stm');
  const countText = alg => `${countMoves(alg, metric())} ${metric().toUpperCase()}`;
  const hand = () => (typeof Hand !== 'undefined' ? Hand.get() : '2h');
  const stepTimes = new Map();
  // seconds a step takes to turn, for the solver Options names
  function stepTime(alg, isAlg = false) {
    const other = Hand.mirrored(), key = `${hand()}${other ? 'm' : ''}|${isAlg ? 1 : 0}|${alg}`;
    if (!stepTimes.has(key)) {
      if (stepTimes.size > 3000) stepTimes.clear();
      let s = null;
      try { s = TimeModel.seconds(other ? MirrorSearch.alg(alg) : alg, hand(), isAlg); } catch (e) { s = null; }
      stepTimes.set(key, s);
    }
    const s = stepTimes.get(key);
    return s === null ? '' : Pace.text(s, hand());
  }

  function copyText(session, tail = '', read = reading) {
    return solutionText(session, rowNotes(read)) + (tail ? `\n${tail}` : '');
  }

  function renderPath(session) {
    const lines = solutionLines(session);
    const copy = $('copy-btn');
    if (copy) copy.disabled = !lines.length && !tailText();
    const copyAll = $('copy-all-btn');
    if (copyAll) copyAll.disabled = ![...sessions.values()].some(s => s.committedRows.length || (inGuide(s) && s._text));
    const share = $('share-btn');
    if (share) share.disabled = !lines.length && !tailText();
    const count = $('move-count');
    const any = lines.length || (llRead && llRead.steps.length);
    if (count) { count.textContent = any ? solutionCounts(session) : ''; count.title = any ? caption('solve.counts.title', { all: countAll(session) }) : ''; }
    const tps = $('solve-tps'); if (tps) tps.textContent = any && session._result ? caption('solve.tps', { tps: (countMoves(wholeAlg(session), 'stm') / session._result).toFixed(2) }) : '';
    const time = $('solve-time'), t = any ? solutionTime(session) : null;
    if (video) video.sync();
    if (time) { time.textContent = t ? caption(isSolved() ? 'solve.time' : 'solve.time.sofar', { t: Pace.text(t.seconds, hand()) }) : ''; time.classList.toggle('done', isSolved()); time.title = t ? caption('solve.time.title') : ''; }
  }

  function allSolutionsText() {
    return scrambleController.sequenceList.map((raw, idx) => {
      const session = sessions.get(idx);
      if (!session) return cleanScramble(raw || '');
      if (idx === activeIndex) return copyText(session, tailText());
      let ll = '';
      const read = session._text ? readText(session, session._text) : null;
      if (inGuide(session) && read) {
        const r = readLastLayerOf(session, read, session._text);
        if (r) ll = readLines(r, read.parsed).join('\n');
      }
      return copyText(session, ll, read);
    }).join('\n\n');
  }

  function bindSolutionActions() {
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
      if (session) shareSolves(share, 'Share', [{ scramble: session.scramble, text: editor.value.trim(), hand: hand(), method: methodFor(session._method, hand()), title: session._title, result: session._result, t: Date.now() }]);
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
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b && editor.value.trim()) { stopWriting(); replaceText(TOOLS[b.dataset.tool](editor.value)); } });
    document.addEventListener('click', (e) => { if (box.open && !box.contains(e.target)) box.open = false; });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { box.open = false; box.querySelector('summary').focus(); } });
    $('as-alg').addEventListener('change', (e) => { here()._asAlg = e.target.checked; endPreview(); updatePlayer(); renderPlayback(); });
    $('solve-title').addEventListener('input', (e) => { here()._title = e.target.value.trim(); persistSessionState(); });
    $('solve-result').addEventListener('input', (e) => { here()._result = secondsOf(e.target.value); renderPath(here()); persistSessionState(); });
    for (const id of ['solve-title', 'solve-result']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
    // a link to a solve on another site, or a scramble with its solution as text, pasted: that solve
    const solves = (scramble, moves) => { try { return StepGoals.solved(applyAlgorithm(SOLVED_FACELETS, `${scramble} ${AlgTools.clean(moves).filter(Boolean).join(' ')}`)); } catch (err) { return false; } };
    editor.addEventListener('paste', (e) => {
      const pasted = (e.clipboardData || { getData: () => '' }).getData('text'), x = SolveShare.fromLink(pasted) || SolveShare.fromText(pasted, solves);
      if (!x) return;
      e.preventDefault();
      openSolve({ ...x, hand: hand(), scramble: x.scramble || here().scramble });
    });
    bindScrambleText();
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
      openSolve({ scramble: typed, text: editor.value.trim(), hand: hand(), method: (sessions.get(activeIndex) || {})._method });
    };
    text.addEventListener('click', () => { if (String(getSelection()).trim()) return; box.value = text.textContent.trim(); text.hidden = true; box.hidden = false; box.focus(); box.select(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } else if (e.key === 'Escape') close(); });
    box.addEventListener('blur', () => { apply(); if (!box.hidden) close(); });
  }

  // ---- step times from a video (video-times.js) ----
  let video = null;
  const stepWord = l => (/^(auf|ul \+ ur)$/.test(l) ? l.toUpperCase() : SET_PREFIX.test(l) ? caseName(l) : l);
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
    $('video-open').addEventListener('click', () => { $('tools').open = false; file.value = ''; file.click(); });
    file.addEventListener('change', () => { if (file.files[0]) video.open(file.files[0]); });
    document.addEventListener('dragover', (e) => { if (dropped(e)) e.preventDefault(); });
    document.addEventListener('drop', (e) => { if (!dropped(e)) return; e.preventDefault(); if (e.dataTransfer.files[0] && !document.querySelector('dialog[open]')) video.open(e.dataTransfer.files[0]); });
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
      const session = getOrCreateSession(activeIndex);
      if (!inGuide(session)) {
        if (!await until(() => (currentList() && shownFinal) || $('search-status').dataset.state === 'error')) break;
        const top = searcherPicks(currentList(), pickContext(session), 1)[0];
        if (!top) break;
        commitSuggestion(top.r);
      } else {
        if (!guideOf(session)) await ensureLastLayerData();
        if (!await until(() => llRead && (isStage(llRead.stage, 'done') || !nextRows().busy)) || isStage(llRead.stage, 'done')) break;
        const next = nextRows().rows[0];
        if (!next) break;
        commitLastLayer({ toks: next.toks, label: next.label });
      }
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

  function renderUndoButton(session) {
    const btn = $('undo-btn');
    if (btn) btn.disabled = !session.canUndo && !tailText();
  }

  const STATUS_LABELS = { pending: 'queued', searching: 'searching…', done: '', error: 'search failed' };
  const PAGE_TITLE = typeof document !== 'undefined' ? document.title : '';

  function renderScrambleStatus() {
    const el = $('scramble-status');
    const session = sessions.get(activeIndex);
    const status = !session ? 'pending' : inGuide(session) ? 'done' : (session._status || 'pending');
    if (el) {
      el.textContent = STATUS_LABELS[status] || '';
      el.className = 'scramble-status ' + status;
    }
    const prefix = status === 'searching' ? 'searching… · ' : status === 'error' ? 'failed · ' : '';
    document.title = prefix + PAGE_TITLE;
  }

  function renderScrambleStatusIfActive(session) {
    if (sessions.get(activeIndex) === session) renderScrambleStatus();
  }

  const view = {
    multislot: false, freePseudo: false, planning: true,
    llSets: null, // of coll, zbll, 1lll
    lsSets: null, // last-slot sets; with any on, the last two pairs are solved one at a time
  };
  const LS_SET_IDS = ['zbls', 'wv', 'sv', 'vls', 'hls', 'ols'];
  const lastSlotOn = () => !!view.lsSets && LS_SET_IDS.some(k => view.lsSets[k]);
  let shownResults = null; // the current step's list (complete or partial)
  // the scramble and step the list belongs to, so a stale pick can't be committed elsewhere
  let shownOwner = null;
  let shownPartial = false;
  let shownFinal = false; // the list on screen will not change any more (what is still searched is hidden)
  function activeStepKey() {
    const s = sessions.get(activeIndex);
    return s ? `${activeIndex}|${s.rotation}|${s.stepAlgs.join(' | ')}` : null;
  }
  const currentList = () => (shownResults && shownOwner === activeStepKey() ? shownResults : null);

  function loadViewPrefs(crit) {
    let saved = null;
    try { saved = JSON.parse(siteStore().getItem(scopedKey(VIEW_PREFS_KEY)) || 'null'); } catch (err) { saved = null; }
    // nothing saved yet: what the solver's average suggests
    Object.assign(view, saved ? {} : settingsFromAnswers(answers()).view, (crit && crit.legacyView) || {}, saved || {});
    // keys saved by older versions
    delete view.lookaheadDepth;
    delete view.lookaheadBreadth;
    delete view.noR2L2;
    delete view.pageSize;
    delete view.wideMoves;
    delete view.hideUnorthodox;
    delete view.hideAwkwardAlgs;
    view.freePseudo = !!view.freePseudo;
    view.multislot = !!view.multislot;
    view.planning = view.planning !== false;
    // (saved before the sets could be combined: one method)
    view.llSets = LL_SETS.filter(k => (Array.isArray(view.llSets) ? view.llSets.includes(k) : view.llMethod === k));
    delete view.llMethod;
    // the last-slot sets: saved, else the setup answer, else WV and SV (plus ZBLS with ZBLL)
    const a = answers();
    if (!view.lsSets || typeof view.lsSets !== 'object') {
      const fromAnswers = Array.isArray(a.lastSlot) ? a.lastSlot : null;
      const old = view.lastSlot;
      view.lsSets = Object.fromEntries(LS_SET_IDS.map(k => [k, fromAnswers ? fromAnswers.includes(k)
        : old === false ? false : (k === 'wv' || k === 'sv' || (k === 'zbls' && view.llSets.includes('zbll')))]));
    }
    for (const k of LS_SET_IDS) view.lsSets[k] = !!view.lsSets[k];
    delete view.lastSlot;
    syncLastLayerPrefs();
  }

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

  function saveViewPrefs() {
    try { siteStore().setItem(scopedKey(VIEW_PREFS_KEY), JSON.stringify(view)); } catch (err) { /* private mode: not remembered */ }
  }

  const pseudoOn = () => !!(criteria && (criteria.advanced || []).includes('full_pseudo'));

  function syncViewControls() {
    const set = (id, prop, value) => { const el = $(id); if (el) el[prop] = value; };
    const wrap = $('simple-pseudo-wrap');
    if (wrap) wrap.hidden = !pseudoOn();
    const plan = $('pair-planning');
    if (plan) plan.closest('label').hidden = !pseudoOn();
    set('multislot', 'checked', view.multislot);
    set('simple-pseudo', 'checked', !view.freePseudo);
    set('pair-planning', 'checked', view.planning);
    for (const k of LL_SETS) set(`ll-${k}`, 'checked', view.llSets.includes(k));
    for (const k of LS_SET_IDS) set(`ls-${k}`, 'checked', !!(view.lsSets && view.lsSets[k]));
  }

  function bindViewControls() {
    const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
    const research = () => { saveViewPrefs(); syncViewControls(); runSearch(); };
    const refine = () => { saveViewPrefs(); syncViewControls(); runSearch({ keepRows: true }); };
    on('simple-pseudo', 'change', (e) => { view.freePseudo = !e.target.checked; refine(); });
    on('multislot', 'change', (e) => { view.multislot = e.target.checked; refine(); });
    let applyTimer = 0;
    document.querySelectorAll('#colors-group input, [data-group="advanced"] input').forEach(x => x.addEventListener('change', () => { clearTimeout(applyTimer); applyTimer = setTimeout(applyCriteria, 500); }));
    on('pair-planning', 'change', (e) => { view.planning = e.target.checked; research(); });
    const relist = () => { saveViewPrefs(); syncViewControls(); syncLastLayerPrefs(); lastSlotMemo.clear(); renderSuggestions(); renderSearcher(); };
    for (const k of LL_SETS) on(`ll-${k}`, 'change', (e) => {
      view.llSets = LL_SETS.filter(x => (x === k ? e.target.checked : view.llSets.includes(x)));
      if (k === '1lll' && e.target.checked && llAvailable() && !LastLayer.LOADED['1lll'] && !guideOf(getOrCreateSession(activeIndex))) LastLayer.load('1lll').then(() => { renderSuggestions(); renderSearcher(); }).catch(() => null);
      relist();
    });
    for (const k of LS_SET_IDS) {
      on(`ls-${k}`, 'change', (e) => {
        view.lsSets[k] = e.target.checked;
        syncLastLayerPrefs();
        lastSlotMemo.clear();
        if (k === 'ols' && e.target.checked && llAvailable()) LastLayer.loadOlsMore().then(() => { lastSlotMemo.clear(); renderSuggestions(); renderSearcher(); });
        refine();
      });
    }
  }

  // Colours and first steps change the tree itself: a new one, with every scramble's text read again on it
  function applyCriteria() {
    const ticked = sel => Array.from(document.querySelectorAll(sel), x => x.value);
    const colors = ticked('#colors-group input:checked');
    if (!colors.length) { restoreCheckboxState(); return; } // one colour at least
    const next = normalizeCriteria({ ...criteria, colors, advanced: ticked('[data-group="advanced"] input:checked'), version: CRITERIA_VERSION });
    if (sameList(next.colors, criteria.colors) && sameList(next.advanced, criteria.advanced)) return;
    stopWriting();
    if (editorSession && editor) editorSession._text = editor.value;
    const texts = [...sessions].map(([i, s]) => [i, s._text]), kept = [...sessions].map(([i, s]) => [i, { _method: s._method, _title: s._title, _result: s._result, _hand: s._hand }]);
    for (const s of sessions.values()) {
      if (s.resultsCache && s.resultsCache.job) scheduler.setStale(s.resultsCache.job);
      s.resultsCache = null; // stops its search
    }
    criteria = next;
    try { siteStore().setItem(scopedKey(STORAGE_KEY), JSON.stringify(criteria)); } catch (err) { /* not remembered */ }
    prunedTree = window.treeFor(criteria);
    sessions.clear();
    lastSlotMemo.clear();
    editorSession = null;
    for (const [i, x] of kept) if (x._method !== undefined || x._title || x._result || x._hand) Object.assign(getOrCreateSession(i), x);
    for (const [i, text] of texts) if (text) getOrCreateSession(i)._text = text;
    syncViewControls();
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

  function renderActiveResults(results, partial = false) {
    if (Array.isArray(window.CUBETREE_TRACE)) window.CUBETREE_SHOWN = results;
    shownResults = results;
    shownOwner = activeStepKey();
    shownPartial = partial;
    const final = !partial || (results.onlyMultislotPending && !view.multislot);
    shownFinal = final;
    if (results.failedCalls) setStatus(caption('solve.someFailed'), 'error');
    else if (final && !results.length) setStatus(caption('solve.noResults'), 'done');
    else setStatus('', final ? 'done' : 'busy');
    renderSuggestions();
    renderSearcher();
    if (final) maybeContinuationSearch();
  }

  const scheduler = createSearchScheduler();
  const { ACTIVE, BACKGROUND } = SEARCH_PRIORITY;

  let nodeById = null;
  function finishesF2l(r) {
    if (!prunedTree) return false;
    if (!nodeById || nodeById.tree !== prunedTree) { nodeById = new Map(prunedTree.nodes.map(n => [n.id, n])); nodeById.tree = prunedTree; }
    const node = nodeById.get(r.targetNodeId);
    return !!node && (node.state.corners || []).length >= 4;
  }

  function resultFilter() {
    const simple = pseudoOn() && !view.freePseudo;
    const single = !view.multislot;
    const never = Moves.letters() + (Moves.avoidM() ? 'M' : '');
    // with a last-slot set on, the last pair goes in on its own
    const lastTwo = !single && lastSlotOn();
    if (!simple && !single && !lastTwo && !never) return { fn: null, key: '' };
    return {
      fn: r => Moves.allowed(r.coreAlg, never) && !(simple && r.fullPseudoOnly) && !(single && r.multislot)
        && !(lastTwo && r.multislot && (r.corners || []).length > 1 && finishesF2l(r)),
      key: [simple ? 'simple' : '', single ? 'single' : '', lastTwo ? 'lastslot' : '', never && `never${never}`].join(''),
    };
  }

  function searchOptions() {
    const filter = resultFilter();
    return {
      filter: filter.fn,
      filterKey: filter.key,
      multislot: true,
      wideMoves: true,
      planning: view.planning,
    };
  }

  function resultsFor(session, h, ph, priority) {
    const opts = searchOptions();
    const key = [session.currentNodeId, session.scoredPath, opts.filterKey, opts.planning ? '' : 'noplan', session.mirrored ? 'mirrored' : ''].join('|');
    if (!session.resultsCache || session.resultsCache.key !== key) {
      if (session.resultsCache && session.resultsCache.job) scheduler.setStale(session.resultsCache.job);
      session._status = 'searching';
      renderScrambleStatusIfActive(session);
      const cache = { key, live: null };
      session.resultsCache = cache;
      const isShown = () => sessions.get(activeIndex) === session && session.resultsCache === cache;
      const onStatus = () => { if (isShown() && !cache.live) setStatus('', 'busy'); };
      onStatus();
      const onUpdate = (list) => {
        if (session.resultsCache !== cache) return;
        cache.live = list;
        if (isShown()) renderActiveResults(list, true);
      };
      const isCancelled = () => session.resultsCache !== cache;
      const job = submitSearch(session, h, ph, opts, priority, { onUpdate, onStatus, isCancelled });
      const promise = job.promise;
      cache.job = job;
      cache.promise = promise;
      promise.then(() => {
        cache.live = null;
        if (session.resultsCache !== cache) return;
        session._status = 'done';
        renderScrambleStatusIfActive(session);
      }).catch(() => {
        if (session.resultsCache !== cache) return;
        session._status = 'error';
        renderScrambleStatusIfActive(session);
        session.resultsCache = null;
      });
    } else {
      setJobsPriority(session, priority);
      if (session.resultsCache.live && sessions.get(activeIndex) === session) renderActiveResults(session.resultsCache.live, true);
    }
    return session.resultsCache.promise;
  }

  const treeFor = colors => window.treeFor({ ...criteria, colors });
  const searchFor = session => (session.mirrored ? MirrorSearch.search : searchStep);
  function submitSearch(session, h, ph, opts, priority, { onUpdate, onStatus, isCancelled }) {
    let job = null;
    job = scheduler.submit((wrap) => {
      if (session.postProcessor && session.postProcessor.forJob) session.postProcessor = session.postProcessor.forJob(job);
      return searchFor(session)(session, wrap(h), onStatus, wrap(ph), { ...opts, treeFor, onUpdate, isCancelled });
    }, priority);
    trackJob(session, job, priority);
    return job;
  }

  function trackJob(session, job, priority) {
    if (!session._jobs) session._jobs = new Set();
    session._jobs.add(job);
    const done = () => session._jobs.delete(job);
    job.promise.then(done, done);
    setJobsPriority(session, priority);
  }

  function setJobsPriority(session, priority) {
    for (const job of session._jobs || []) scheduler.setPriority(job, priority);
  }

  function setSessionPriority(index, priority) {
    const session = sessions.get(index);
    if (session) setJobsPriority(session, priority);
  }

  function scheduleBackgroundSearches(h, ph) {
    scrambleController.sequenceList.forEach((_, idx) => {
      if (idx === activeIndex) return;
      const session = getOrCreateSession(idx);
      if (inGuide(session) || session.resultsCache) return;
      const promise = resultsFor(session, h, ph, BACKGROUND);
      promise
        .then((results) => {
          if (sessions.get(activeIndex) === session && session.resultsCache && session.resultsCache.promise === promise) renderActiveResults(results);
        })
        .catch(() => {});
    });
  }

  async function runSearch({ keepRows = false } = {}) {
    if (!prunedTree) return;
    const session = getOrCreateSession(activeIndex);
    const myToken = ++searchToken;
    renderPath(session);
    renderUndoButton(session);
    renderScrambleStatus();
    if (inGuide(session)) {
      shownResults = null;
      shownOwner = null;
      setStatus('', 'done');
      renderSuggestions();
      renderSearcher();
      return;
    }
    if (!keepRows || shownOwner !== activeStepKey()) {
      shownResults = null;
      shownOwner = null;
      renderSuggestions();
      renderSearcher();
      setStatus('', 'busy');
    }
    let h;
    try {
      h = await ensureHelper();
    } catch (err) {
      setStatus(caption('solve.loadFailed'), 'error');
      return;
    }
    if (myToken !== searchToken) return;
    const ph = await ensurePseudoHelper();
    if (myToken !== searchToken) return;
    const activePromise = resultsFor(session, h, ph, ACTIVE);
    scheduleBackgroundSearches(h, ph);
    let results;
    try {
      results = await activePromise;
    } catch (err) {
      if (myToken === searchToken) setStatus(caption('solve.searchFailed'), 'error');
      return;
    }
    if (myToken !== searchToken) return;
    renderActiveResults(results);
  }

  let editor = null;
  let editorSession = null; // the session whose text the editor holds
  let reading = null;      // readSolution of the active session's text
  let activeIdx = -1;      // keyboard-selected suggestion (shown as the ghost)
  let suggestions = [];    // [{ kind: 'alg'|'comment', r?, toks?, text }]
  let tailStep = null;     // the typed tail as a finished step ({ label, row }), or null
  let llRead = null;       // after the F2L: the last-layer steps read from the tail (readLastLayer)
  let syncTimer = 0;

  function syncEditor() {
    clearTimeout(syncTimer);
    if (!prunedTree || !editor) return;
    const session = getOrCreateSession(activeIndex);
    if (editorSession !== session) return; // the editor is not showing this session yet
    session._text = editor.value;
    const atNode = session.committedRows.length;
    const list = currentList() || [];
    const read = readText(session, editor.value, list);
    let changed = false;
    while (session.committedRows.length > read.keep) { session.undo(); changed = true; }
    for (const st of read.steps) { session.commit(st.row); changed = true; }
    reading = read;
    llRead = readLastLayer(session);
    if (llRead) { try { markTypedKnown(session); } catch (e) { /* the marking is a convenience */ } }
    if (changed || atNode !== session.committedRows.length) {
      persistSessionState();
      runSearch();
    } else {
      persistSessionState();
    }
    renderSuggestions();
    renderSearcher();
    renderPath(session);
    renderUndoButton(session);
    updatePlayer();
    maybeContinuationSearch();
  }

  const readText = (session, text, list = []) => ((guideOf(session) || {}).whole ? readPlain(text) : readSolution(session, text, list));
  function readLastLayer(session) {
    return reading && editor ? readLastLayerOf(session, reading, editor.value) : null;
  }
  function readLastLayerOf(session, reading, text) {
    if (!inGuide(session) || !reading || !llAvailable()) return null;
    const reader = readerOf(session);
    if (!reader) return null;
    if (!reader.method) ensureLastLayerData();
    let lastF2l = -1;
    reading.lines.forEach((x, li) => { if (x.kind === 'step' || x.kind === 'merged') lastF2l = li; });
    const first = reading.tail.tokens.length ? reading.tail.line : lastF2l + 1;
    const parsed = reading.parsed.slice(first);
    const lineToks = l => l.tokens.filter(t => t.valid).map(t => normTok(t.tok));
    const start = applyAlgorithm(scrambledState(session.scramble), solutionTokens(session).join(' '));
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
    if (reader.whole && r.steps.length) {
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
        if (reader.further(r.stage, next)) {
          const auf = isStage(next, 'auf') ? (reader.next(after, '').rows[0] || {}).toks || [] : [];
          finished = { label: reader.labelOf(r.cube, r.stage, next), stage: auf.length ? 'done' : next, auf };
        }
      } catch (e) { finished = null; }
    }
    return { whole: !!reader.whole, method: !!reader.method, steps: r.steps, base: first, cube: r.cube, stage: r.stage, tailTokens, tailLine, finished };
  }

  const llAvailable = () => typeof LastLayer !== 'undefined' && typeof AlgSets !== 'undefined';
  let llLoading = null, llAsked = '';
  // the sets this solve is read with: all of them, or with a guide (it has its own lists) the last slot's
  function setsWanted() {
    const session = sessions.get(activeIndex);
    if (session && guideOf(session)) return lastSlotOn() ? ['zbls', 'ols'] : [];
    return AlgSets.SETS.map(s => s.id).filter(id => id !== '1lll' || view.llSets.includes('1lll'));
  }
  function ensureLastLayerData() {
    if (!llAvailable()) return llLoading;
    const want = setsWanted(), key = want.join();
    if (llLoading && (llAsked === key || !want.length)) return llLoading;
    llAsked = key;
    llLoading = Promise.all(want.map(id => LastLayer.load(id).catch(() => null)))
      .then(() => (view.lsSets && view.lsSets.ols ? LastLayer.loadOlsMore() : null))
      .then(() => {
        lastSlotMemo.clear();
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

  function scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncEditor, 40);
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderEditor() {
    if (!editor || !reading) return;
    const text = editor.value;
    const shadow = $('editor-shadow');
    const sizer = $('editor-sizer');
    let html = '';
    reading.parsed.forEach((line, li) => {
      const kind = reading.lines[li].kind;
      let pos = line.start;
      html += '<span class="ln">';
      const cls = kind === 'tail' && !tailStep ? 'tok-pending' : 'tok-step';
      for (const t of line.tokens) {
        html += esc(text.slice(pos, t.start));
        html += `<span class="${cls}${t.valid ? '' : ' tok-bad'}">${esc(t.tok)}</span>`;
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

  function layoutGutter() {
    const gutter = $('editor-gutter');
    const shadow = $('editor-shadow');
    if (!gutter || !shadow || !reading) return;
    const pos = player && !previewing ? player.pos : -1, groups = stepGroups();
    // (nothing to mark: nothing to measure)
    if (!groups.length && !(pos > 0 && reading.tail.tokens.length)) { if (gutter.firstChild) gutter.textContent = ''; return; }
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
  }

  const ghostOn = () => prefs().ghost !== false;
  function ghostText() {
    const top = suggestions[activeIdx >= 0 ? activeIdx : 0];
    if (!top || !reading || !ghostOn()) return '';
    const text = editor.value;
    if (top.kind === 'comment') return (/\s$/.test(text) ? '' : ' ') + top.text;
    const { tokens: typed, partial } = typedTail();
    const rest = top.toks.slice(typed.length - (partial ? 1 : 0));
    if (!rest.length) return '';
    if (!typed.length && text && !text.endsWith('\n')) return '\n' + rest.join(' ');
    if (partial) {
      const first = rest[0].slice(partial.length);
      return first + (rest.length > 1 ? ' ' + rest.slice(1).join(' ') : '');
    }
    return (text && !/\s$/.test(text) ? ' ' : '') + rest.join(' ');
  }

  function labelFor(session, r) {
    const before = session.isAtRoot ? 0 : (session.currentNode.state.corners || []).length;
    const node = session.nodeMap.get(r.targetNodeId);
    const after = node ? (node.state.corners || []).length : before + (r.corners || []).length;
    return stepLabel(session.isAtRoot, before, after, /pseudo/i.test(r.type || ''));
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

  const committable = r => !!r && ((currentList() || []).includes(r) || !!(continuation && continuation.list && continuation.list.includes(r))
    || lastSlotRows().includes(r));

  function commitSuggestion(r) {
    const session = getOrCreateSession(activeIndex);
    if (!committable(r)) return;
    (session._followed = session._followed || new Set()).add(rowTokens(r, session.isAtRoot).join(' '));
    const label = labelFor(session, r) + (r.lastSlot ? ` (${r.lastSlot.name})` : '');
    const node = session.nodeMap.get(r.targetNodeId);
    const end = node && (node.state.corners || []).length >= 4 ? '' : '\n'; // the last pair ends the text
    const lines = session.isAtRoot && r.rotation
      ? `${r.rotation} // inspection\n${r.coreAlg} // ${label}${end}`
      : `${r.coreAlg} // ${label}${end}`;
    const before = textBeforeTail();
    setEditorText(before + lines);
    editor.focus();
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
    if (s.kind === 'll') { commitLastLayer(s); return true; }
    commitSuggestion(s.r);
    return true;
  }

  function commitLastLayer(s) {
    const before = textBeforeTail();
    let solved = false;
    try { solved = isStage(readerOf(sessions.get(activeIndex)).stageOf(applyAlgorithm(llRead.cube, s.toks.join(' '))), 'done'); } catch (e) { solved = false; }
    tabbedLL.add(s.toks.join(' '));
    setEditorText(`${before}${stepLines(s.toks, s.label, llRead.whole && !llRead.steps.length).join('\n')}${solved ? '' : '\n'}`);
    editor.focus();
  }

  const lastLineOf = text => text.slice(text.lastIndexOf('\n') + 1);
  function finishedTailCommented() {
    const text = editor.value;
    if (!reading || text.endsWith('\n') || !lastLineOf(text).includes('//')) return false;
    return !!(tailStep || (llRead && llRead.finished));
  }

  function renderSuggestions() {
    const session = sessions.get(activeIndex);
    suggestions = [];
    tailStep = null;
    const text = editor ? editor.value : '';
    const lastLine = reading ? reading.parsed[reading.parsed.length - 1] : null;
    const lastInfo = reading ? reading.lines[reading.parsed.length - 1] : null;
    const commented = !!lastLine && lastLine.commentStart >= 0 && !text.endsWith('\n');
    if (lastLine && !commented && !text.endsWith('\n') && lastInfo && lastInfo.kind === 'step' && lastInfo.label && lastLine.tokens.length) {
      suggestions.push({ kind: 'comment', text: `// ${lastInfo.label}`, final: isLastStepFinal(session) });
    }
    const llTail = session && reading && inGuide(session) && llRead && llRead.stage && !isStage(llRead.stage, 'done') ? typedTail() : null;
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
    if (session && reading && !inGuide(session)) {
      const tail = reading.tail;
      const list = currentList();
      const done = tail.tokens.length && !tail.onNewLine ? stepFromTail(session, tail.tokens, list) : null;
      tailStep = done;
      if (done && !commented) suggestions.push({ kind: 'comment', text: `// ${done.label}`, final: false });
      const pools = commented ? [] : [list, continuationFor(tail), lastSlotRows()].filter(p => p && p.length);
      for (const pool of pools) {
        for (const m of prefixMatches(pool, tail.tokens, tail.partial, session.isAtRoot)) {
          if (suggestions.length >= 5) break;
          if (done && m.toks.length === tail.tokens.length) continue; // that one is typed already
          if (suggestions.some(x => x.kind === 'alg' && x.toks.join(' ') === m.toks.join(' '))) continue;
          suggestions.push({ kind: 'alg', r: m.r, toks: m.toks });
        }
        if (suggestions.some(x => x.kind === 'alg')) break; // the step's own list first
      }
    }
    if (activeIdx >= suggestions.length) activeIdx = -1;
    renderEditor();
  }

  function isLastStepFinal(session) {
    if (!session || !inGuide(session)) return false;
    if (!llRead || !llRead.steps.length) return !llRead || !llRead.whole; // the f2l's last pair
    return isStage(llRead.stage, 'done');
  }

  function lastSlotPicks(session, picks) {
    const rows = lastSlotRows();
    if (!rows.length) return [];
    const leaves = (r) => {
      try {
        const f = replayFacelets(session.scramble, session.rotation, session.scoredPath, r.coreAlg);
        return LastLayer.stageOf(f);
      } catch (e) { return null; }
    };
    // the solver's algs of the case, else the best row
    const ofSet = (setId) => {
      const l = rows.filter(r => r.lastSlot.setId === setId), own = l.find(r => r.lastSlot.main);
      return own ? l.filter(r => r.lastSlot.main && r.lastSlot.caseId === own.lastSlot.caseId) : l.slice(0, 1);
    };
    const ols = ofSet('ols');
    const pickStages = picks.map(p => leaves(p.r));
    if (ols.length && !pickStages.some(st => st === 'oriented' || st === 'auf' || st === 'done')) {
      return ols.map(r => ({ r }));
    }
    const zbls = ofSet('zbls');
    if (zbls.length && view.llSets.includes('zbll') && !pickStages.some(st => st && st !== 'f2l')) {
      return zbls.map(r => ({ r }));
    }
    return [];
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

  const lastSlotMemo = new Map();
  if (typeof Hand !== 'undefined' && llAvailable()) {
    LastLayer.setHand(Hand.key());
    Hand.onChange(() => {
      if (!LastLayer.setHand(Hand.key())) return;
      const had = !!llLoading;
      llLoading = null;
      lastSlotMemo.clear();
      if (had) ensureLastLayerData();
    });
  }
  const LS_PER_SET = 4; // algs per set and case
  function lastSlotRows() {
    const session = sessions.get(activeIndex);
    if (!session || inGuide(session) || session.isAtRoot || !lastSlotOn() || !llAvailable()) return [];
    if ((session.currentNode.state.corners || []).length !== 3) return [];
    const key = `${activeIndex}|${session.scoredPath}|${session.rotation}`;
    if (lastSlotMemo.has(key)) return lastSlotMemo.get(key);
    const sets = ['zbls', 'ols'].filter(id => LastLayer.LOADED[id]);
    if (sets.length < 2) { ensureLastLayerData(); return []; }
    const rows = [];
    const here = replayFacelets(session.scramble, session.rotation, session.scoredPath, '');
    for (const ls of LastLayer.lastSlotAlgs(here, LastLayer.LOADED, LS_PER_SET)) {
      const row = userStepRow(session, ls.toks);
      if (!row) continue;
      row.coreAlg = ls.toks.join(' ');
      row.lastSlot = { setId: ls.setId, name: ls.name, caseId: ls.caseId, alg: ls.alg, main: ls.main, tags: ls.tags };
      rows.push(row);
    }
    rows.sort((a, b) => a.tpp - b.tpp);
    lastSlotMemo.set(key, rows);
    return rows;
  }

  function stepFromTail(session, tokens, list) {
    const cand = (list || []).find((c) => {
      const want = rowTokens(c, session.isAtRoot);
      return want.length === tokens.length && want.every((t, j) => t === normTok(tokens[j]));
    });
    const row = cand || userStepRow(session, tokens);
    if (!row) return null;
    const node = session.nodeMap.get(row.targetNodeId);
    return { label: labelFor(session, row), row, last: !!node && (node.state.corners || []).length >= 4 };
  }

  let continuation = null; // { key, list (null while searching), job }
  let continuationTimer = 0;
  const CONTINUATION_DELAY = 350; // ms after the last keystroke
  const CONTINUATION_ROWS = 400;  // rescored found rests (best first)
  const COLOUR_OF_FACELET = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' };

  const continuationTyped = tail => (tail.partial ? tail.tokens.slice(0, -1) : tail.tokens).map(normTok);
  const continuationKey = typed => `${activeStepKey()}|${typed.join(' ')}`;

  function continuationFor(tail) {
    if (!continuation || !continuation.list) return null;
    return continuation.key === continuationKey(continuationTyped(tail)) ? continuation.list : null;
  }
  const continuationPending = () => !!(continuation && !continuation.list && reading
    && continuation.key === continuationKey(continuationTyped(reading.tail)));

  function maybeContinuationSearch() {
    clearTimeout(continuationTimer);
    const session = sessions.get(activeIndex);
    const list = currentList();
    if (!session || !reading || inGuide(session) || !list || !shownFinal) return;
    const typed = continuationTyped(reading.tail);
    if (!typed.length || typed.some(t => !isMoveToken(t))) return;
    if (prefixMatches(list, typed, '', session.isAtRoot).length) return; // the step's list has it
    if (stepFromTail(session, typed, list)) return; // already a finished step
    const key = continuationKey(typed);
    if (continuation && continuation.key === key) return;
    if (continuation && continuation.job) scheduler.setStale(continuation.job);
    const mine = { key, list: null, job: null };
    continuation = mine; // pending from now on: the suggestions panel says it's searching
    renderSearcher();
    continuationTimer = setTimeout(() => {
      runContinuation(session, typed, mine).catch(() => { if (continuation === mine) { mine.list = []; renderSearcher(); } });
    }, CONTINUATION_DELAY);
  }

  async function runContinuation(session, typed, mine) {
    if (continuation !== mine) return;
    const h = await ensureHelper();
    const ph = await ensurePseudoHelper();
    if (continuation !== mine) return;
    const isRoot = session.isAtRoot;
    let fork;
    let rotToks = [];
    let algToks = typed;
    let wantRotation = -1;
    if (isRoot) {
      let k = 0;
      while (k < typed.length && SE_ROTATION.test(typed[k])) k++;
      rotToks = typed.slice(0, k);
      algToks = typed.slice(k);
      if (!algToks.length) { mine.list = []; return; }
      const frame = canonicalizeForEngine(rotToks.join(' '), algToks.map(AlgTools.short).join(' '));
      const early = frame.moves ? relabelAlgForRotation(frame.moves, inverseRotation(frame.rotation)) : '';
      const scramble = [session.scramble, early].filter(Boolean).join(' ');
      const asTyped = applyAlgorithm(SOLVED_FACELETS, [session.scramble, ...typed].join(' '));
      if (applyAlgorithm(SOLVED_FACELETS, [scramble, frame.rotation].filter(Boolean).join(' ')) !== asTyped) { mine.list = []; return; }
      wantRotation = rotationIndex(frame.rotation || '');
      fork = Object.assign(Object.create(SolveSession.prototype), session, {
        scramble,
        colors: [COLOUR_OF_FACELET[asTyped[31]]].filter(Boolean), // the cross on D, as typed
        stepAlgs: [], committedRows: [], resultsCache: null,
        searchMemo: new Map(), engineMemo: new Map(), // their keys do not hold the scramble
      });
    } else {
      fork = session.fork();
      fork.stepAlgs = [...session.stepAlgs, typed.join(' ')];
    }
    const job = scheduler.submit(wrap => searchFor(fork)(fork, wrap(h), () => {}, wrap(ph), {
      ...searchOptions(), treeFor, isCancelled: () => continuation !== mine,
    }), ACTIVE);
    mine.job = job;
    let results = [];
    try { results = (await job.promise) || []; } catch (err) { results = []; }
    if (continuation !== mine) return;
    const out = [];
    const seen = new Set();
    for (const r of results) {
      if (out.length >= CONTINUATION_ROWS) break;
      if (isRoot && rotationIndex(r.rotation || '') !== wantRotation) continue;
      const rest = String(r.coreAlg || '').split(/\s+/).filter(Boolean);
      if (cancelBoundary(algToks, rest).merged) continue;
      const toks = [...typed, ...rest];
      const k = toks.join(' ');
      if (seen.has(k)) continue;
      seen.add(k);
      let row = null;
      try { row = userStepRow(session, toks); } catch (err) { row = null; }
      if (row) out.push(row);
    }
    out.sort((a, b) => a.tpp - b.tpp);
    mine.list = out;
    renderSuggestions();
    renderSearcher();
  }

  function followLayout() {
    let t = 0;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(layoutGutter, 60); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutGutter);
  }

  function bindEditor() {
    editor = $('solution-input');
    if (!editor) return;
    editor.addEventListener('input', () => { stopWriting(); activeIdx = -1; scheduleSync(); });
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
      if (e.key === 'Escape') { activeIdx = -1; renderEditor(); if (video && video.isOpen()) editor.blur(); }
    });
    for (const ev of ['click', 'keyup', 'focus', 'blur']) editor.addEventListener(ev, () => renderEditor());
    for (const ev of ['click', 'keyup', 'focus', 'select']) editor.addEventListener(ev, followCaret);
    document.addEventListener('selectionchange', () => { if (document.activeElement === editor) followCaret(); });
    editor.addEventListener('focus', () => { manualPlayback = false; });
    editor.addEventListener('input', endPreview);
    editor.addEventListener('blur', () => {
      if (manualPlayback || !player || previewing) return;
      player.seek(restPos(player.length));
    });
  }

  let pixelCube = null;
  let player = null;
  let previewing = false;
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

  function solutionTokens(session) {
    const toks = [];
    session.committedRows.forEach((row, i) => toks.push(...rowTokens(row, i === 0)));
    return toks;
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
    if (!player || previewing || player.playing || !caretInBar()) return;
    const k = Math.min(player.length, caretMoveIndex());
    if (k !== player.pos) player.goTo(k);
  }

  function updatePlayer() {
    if (!player || previewing) return;
    const session = sessions.get(activeIndex);
    if (!session) return;
    const sol = solutionTokens(session);
    const tail = reading ? reading.tail.tokens.filter(t => isMoveToken(t)) : [];
    const tokens = [...sol, ...tail];
    const target = caretInBar() ? Math.min(tokens.length, caretMoveIndex()) : restPos(tokens.length);
    player.setSequence(tokens, [], target, startOf(session, tokens));
  }

  let scrubbing = false, litStep = null;   // a hand is on the slider; the step that is lit in the solution
  function renderPlayback() {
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
    if (play && player) play.textContent = player.playing ? 'Pause' : 'Play';
    const lit = player && !previewing ? (stepGroups().find(x => player.pos > x.from && player.pos <= x.to) || { from: player.pos ? -1 : -2 }).from : null;
    if (!scrubbing || lit !== litStep) layoutGutter();
    litStep = lit;
  }

  function previewCandidate(r, el = null, after = null) {
    if (!player || !pixelCube || matchMedia('(hover: none)').matches) return;
    const session = sessions.get(activeIndex);
    if (!session) return;
    previewing = true;
    previewEl = el;
    player.pause();
    const toks = [...solutionTokens(session), ...(after || rowTokens(r, session.isAtRoot))];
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
    player.speed = p.animSpeed > 0 ? p.animSpeed : 1;
    player.animated = p.animSpeed > 0;
    const stage = $('cube-stage');
    const panel = stage.closest('.cube-panel') || stage;
    panel.addEventListener('pointerdown', () => { manualPlayback = true; });
    const pointers = new Map();
    let pinch = 0;
    const spread = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      stage.setPointerCapture(e.pointerId);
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
      pixelCube.orbit((now.x - last.x) * 0.012, (now.y - last.y) * 0.012);
    });
    const end = (e) => { pointers.delete(e.pointerId); pinch = 0; };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      pixelCube.zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)));
    }, { passive: false });
    stage.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) pixelCube.resetView(); });
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { if (previewing && /^pb-/.test(id)) endPreview(); fn(e); }); };
    on('zoom-in', () => pixelCube.zoomBy(1.2));
    const part = $('stickers-shown');
    part.value = MoveTools.PARTS.includes(view.shown) ? view.shown : 'all';
    part.addEventListener('change', () => { view.shown = part.value; saveViewPrefs(); endPreview(); updatePlayer(); });
    const full = $('full-screen');
    full.hidden = !document.fullscreenEnabled;
    on('full-screen', () => { if (document.fullscreenElement) document.exitFullscreen(); else panel.requestFullscreen().catch(() => null); });
    on('zoom-out', () => pixelCube.zoomBy(1 / 1.2));
    on('pb-start', () => player.seek(0));
    on('pb-end', () => player.seek(player.length));
    on('pb-back', () => player.step(-1));
    on('pb-fwd', () => player.step(1));
    on('pb-play', () => player.play());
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

  function pickContext(session) {
    const a = answers();
    // what is switched on in Options counts as chosen, whatever the average
    const on = view.multislot ? ['multislot'] : [];
    return { answers: { ...a, goals: [...(a.goals || []), ...on] }, isRoot: session.isAtRoot };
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

  const pickHtml = (tokens, label, time, counted, proven = false) => `<span class="alg">${esc(tokens)}${proven ? ` <span class="proven-mark" title="${esc(caption('suggest.proven'))}">◆</span>` : ''}${comment(label)}</span><span class="cnt">${countText(counted)}</span><span class="time">${esc(time)}</span>`;

  // what the next step is, in a sentence, on the simple page
  function showHint(step) {
    const box = $('step-hint'), key = `hint.${step || ''}`;
    if (!box) return;
    const text = step && simpleLook(profile()) && CAPTIONS[key] ? caption(key) : '';
    box.hidden = !text;
    box.textContent = text;
  }

  function renderSearcher() {
    showHint('');
    renderSearcherInner();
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
    const list = currentList();
    const statusBusy = ($('search-status') || {}).dataset ? $('search-status').dataset.state === 'busy' : false;
    setThinking(!session || (!inGuide(session) && (!list || statusBusy)) || continuationPending());
    if (!session) { say.textContent = caption('suggest.thinking'); return; }
    if (inGuide(session) && !llRead) { say.textContent = caption('suggest.thinking'); setThinking(true); return; }
    if (inGuide(session) && llRead && llRead.stage && !isStage(llRead.stage, 'done') && !isStage(llRead.stage, 'auf')) {
      const next = nextRows();
      if (llRead.method && (next.rows.length ? next.rows[0].searched : next.busy || next.failed)) { renderSearchedPicks(next, say, picksEl, title, actions); return; }
      renderLastLayerPicks(session, say, picksEl, title, actions);
      return;
    }
    if (inGuide(session)) {
      const auf = llRead && isStage(llRead.stage, 'auf');
      say.textContent = caption(auf ? 'suggest.ll.auf' : 'suggest.solved');
      if (auf) showHint('auf');
      else if (llRead && llRead.method && llRead.whole && typeof SolveReview !== 'undefined') renderReview(session, say, picksEl, title, actions);
      return;
    }
    let pickList = list;
    if (reading && reading.tail.tokens.length) {
      if (tailStep) {
        say.textContent = caption(tailStep.last ? 'suggest.lastDone' : 'suggest.stepDone', { label: caseName(tailStep.label) });
        return;
      }
      if (!suggestions.some(s => s.kind === 'alg')) {
        say.textContent = caption(continuationPending() || !shownFinal ? 'suggest.following' : 'suggest.offNode');
        return;
      }
      const cont = continuationFor(reading.tail);
      if (cont && list && !prefixMatches(list, reading.tail.tokens, reading.tail.partial, session.isAtRoot).length) pickList = cont;
    }
    if (!pickList || !pickList.length) { say.textContent = caption(list ? 'solve.noResults' : 'suggest.thinking'); return; }
    const stepKey = activeStepKey();
    if (morePicks.key !== stepKey) morePicks = { key: stepKey, n: rowsShown() };
    showHint(session.isAtRoot ? 'cross' : 'pair');
    const every = searcherPicks(pickList, pickContext(session), morePicks.n + 1);
    let picks = every.slice(0, morePicks.n);
    if (reading && reading.tail.tokens.length) {
      picks = picks.filter(p => prefixMatches([p.r], reading.tail.tokens, reading.tail.partial, session.isAtRoot).length);
    }
    picks.push(...lastSlotPicks(session, picks).filter(l => !reading || !reading.tail.tokens.length || prefixMatches([l.r], reading.tail.tokens, reading.tail.partial, false).length));
    say.textContent = !picks.length ? caption('suggest.keepGoing') : picks.length === 1 ? caption('suggest.greetingOne') : '';
    picks.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick';
      const tokens = rowTokens(p.r, session.isAtRoot).join(' ');
      b.innerHTML = pickHtml(tokens, labelFor(session, p.r) + (p.r.lastSlot ? ` (${p.r.lastSlot.name})` : ''), stepTime(p.r.coreAlg, !!p.r.lastSlot), p.r.coreAlg);
      b.addEventListener('click', () => commitSuggestion(p.r));
      b.dataset.preview = `${activeIndex}|${session.committedRows.length}|${tokens}`;
      b.addEventListener('mouseenter', () => previewCandidate(p.r, b));
      b.addEventListener('mouseleave', endPreview);
      const ls = p.r.lastSlot;
      if (ls && ls.caseId && ls.alg && !ls.main) {
        const row = document.createElement('div');
        row.className = 'pick-row';
        const star = document.createElement('button');
        star.type = 'button';
        star.className = 'btn quiet star';
        star.textContent = '★';
        star.title = caption('suggest.ll.makeMain');
        star.setAttribute('aria-label', star.title);
        star.addEventListener('click', () => { setMainAlg(ls.caseId, ls.alg.alg); commitSuggestion(p.r); });
        row.append(b, star);
        picksEl.appendChild(row);
      } else picksEl.appendChild(b);
    });
    if (every.length > morePicks.n && !(reading && reading.tail.tokens.length)) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'btn quiet';
      more.textContent = 'More';
      more.addEventListener('click', () => { morePicks.n += MORE_PICKS; renderSearcher(); });
      actions.appendChild(more);
    }
  }

  // as many as the list keeps room for
  const rowsShown = () => (matchMedia('(min-width: 901px)').matches ? 4 : PICKS);
  let morePicks = { key: null, n: PICKS };
  const MORE_PICKS = 5;
  let llMore = { caseId: null, page: 0 };
  const LL_PAGE = 3;
  // a searched step of another method: like the pairs', without the options that are theirs
  // a finished solve, step by step next to the best the search finds: { key, n: steps looked at, of, found: [{ entry, at }], done, shown }
  let review = null;
  const reviewKey = session => { const g = guideOf(session); return g && !g.waiting && llRead ? `${activeIndex}|${session.scramble}|${g.key}|${llRead.steps.map(st => st.toks.join(' ')).join('/')}` : ''; };
  function startReview(session) {
    const g = guideOf(session), M = Hand.mirrored() ? MirrorSearch.alg : a => a, steps = llRead.steps, mine = review = { key: reviewKey(session), n: 0, of: steps.length, found: [], done: false, shown: rowsShown() };
    SolveReview.run({ guide: g, start: scrambledState(session.scramble), moves: session.scramble, steps, seconds: (m, isAlg) => (m ? TimeModel.seconds(M(m), hand(), isAlg) : 0),
      wait: () => new Promise(done => setTimeout(done, 60)), alive: () => review === mine && reviewKey(sessions.get(activeIndex)) === mine.key,
      onStep: (i, entry) => { mine.n = i + 1; if (entry.best) mine.found.push({ entry, before: steps.slice(0, i).flatMap(st => st.toks) }); mine.found.sort((a, b) => b.entry.lost - a.entry.lost); if (review === mine) renderSearcher(); },
    }).then((r) => { if (r) mine.done = true; else if (review === mine) review = null; renderSearcher(); }, () => { if (review === mine) review = null; renderSearcher(); });
  }
  function renderReview(session, say, picksEl, title, actions) {
    const button = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn quiet'; b.textContent = text; b.addEventListener('click', act); actions.append(b); return b; };
    if (!review || review.key !== reviewKey(session)) {
      review = null;
      if (llRead.steps.length) button('Review', () => { startReview(session); renderSearcher(); }).title = caption('review.title');
      return;
    }
    const { found, done, n, of, shown } = review, method = methodOf(session), pace = e => Pace.factor(hand(), { set: e.best.setId, method });
    title.textContent = 'Review'; setThinking(!done);
    say.textContent = !done ? caption('review.busy', { i: Math.min(of, n + 1), n: of }) : found.length ? caption('review.sum', { t: found.reduce((t, { entry }) => t + entry.lost * pace(entry), 0).toFixed(1) }) : caption('review.none');
    for (const { entry, before } of found.slice(0, shown)) {
      const b = document.createElement('button'), k = pace(entry), toks = [...before, ...entry.best.toks];
      b.type = 'button'; b.className = 'pick reviewed'; b.title = caption('review.row', { mine: entry.toks.join(' ') });
      b.innerHTML = pickHtml(entry.best.toks.join(' '), entry.label, '', entry.best.moves || entry.best.toks.join(' '));
      b.querySelector('.time').textContent = caption('review.times', { mine: (entry.own * k).toFixed(2), best: (entry.best.seconds * k).toFixed(2) });
      b.dataset.preview = `review|${toks.join(' ')}`;
      b.addEventListener('mouseenter', () => previewCandidate(null, b, toks));
      b.addEventListener('mouseleave', endPreview);
      b.addEventListener('click', () => { if (!player) return; previewing = true; previewEl = b; player.setSequence(toks, [], before.length, scrambledState(session.scramble)); renderPlayback(); player.play(); });
      picksEl.append(b);
    }
    if (found.length > shown) button('More', () => { review.shown += MORE_PICKS; renderSearcher(); });
  }
  function renderSearchedPicks({ rows, busy, failed }, say, picksEl, title, actions) {
    setThinking(busy);
    if (rows.length) { title.textContent = caseName(rows[0].label); showHint((rows[0].step || 'pair4').replace(/^eo-pair/, 'pair').replace(/(corner|edge|pair)\d$/, '$1')); }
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
    const shown = eachKind(best, fits, morePicks.n);
    say.textContent = every.length ? '' : caption(from && from.busy ? 'suggest.following' : busy ? 'suggest.thinking' : 'suggest.keepGoing');
    for (const m of shown) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick';
      b.innerHTML = pickHtml(m.toks.join(' '), m.label, Pace.text(m.seconds, hand(), { set: m.setId, method: methodOf(sessions.get(activeIndex) || {}) }), m.moves, m.proven);
      b.dataset.preview = `${stepKey}|${m.toks.join(' ')}`;
      b.addEventListener('click', () => commitLastLayer({ toks: m.toks, label: m.label }));
      b.addEventListener('mouseenter', () => previewCandidate(null, b, [...llRead.steps.flatMap(st => st.toks), ...m.toks]));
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
    if (!llRead.method && !Object.keys(LastLayer.LOADED).length) { say.textContent = caption('suggest.thinking'); ensureLastLayerData(); return; }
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
    const add = (m) => { if (m && picks.length < 4 && !picks.some(p => p.m.alg === m.alg && p.m.setId === m.setId)) picks.push({ m }); };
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
      b.innerHTML = pickHtml(p.m.toks.join(' '), p.m.label, p.m.seconds ? Pace.text(p.m.seconds, hand(), { set: p.m.setId, method: methodOf(session) }) : '', p.m.toks.join(' '));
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
    lastSlotMemo.clear();
  }

  const tabbedLL = new Set(); // alg texts written by tab or a pick
  function markTypedKnown(session) {
    if (!llRead || llRead.method || !cubeProfiles || !profile()) return;
    if (!session._llBaseline) { session._llBaseline = new Set(llRead.steps.map(st => st.toks.join(' '))); return; }
    if (!llRead.steps.length) return;
    let cube = applyAlgorithm(scrambledState(session.scramble), solutionTokens(session).join(' '));
    const ids = [];
    for (const st of llRead.steps) {
      const text = st.toks.join(' ');
      if (!tabbedLL.has(text) && !session._llBaseline.has(text)) {
        for (const f of LastLayer.casesOf(cube, LastLayer.LOADED)) {
          if (!st.label.startsWith(LastLayer.caseLabel(f.setId, LastLayer.LOADED, f.case))) continue;
          // (the mark of a case is that of the algs they starred: another one says nothing about those)
          const id = LastLayer.caseId(f.setId, f.case), mains = [].concat((LastLayer.PREFS.main || {})[id] || []);
          if (!mains.length || mains.some(m => AlgTools.sameTurnsKey(m) === AlgTools.sameTurnsKey(text))) ids.push(id);
        }
      }
      try { cube = applyAlgorithm(cube, text); } catch (e) { return; }
    }
    const known = LastLayer.PREFS.known || {};
    const fresh = ids.filter(id => !known[id]);
    if (!fresh.length) return;
    cubeProfiles.setKnown(profile().id, fresh, true);
    syncLastLayerPrefs();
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
    if (!session.canUndo) return;
    const last = session.committedRows.length - 1;
    const first = reading.lines.findIndex(l => l.row === last);
    if (first < 0) { session.undo(); setEditorText(rowsText(session)); return; }
    let start = reading.parsed[first].start;
    if (last === 0) start = 0;
    setEditorText(editor.value.slice(0, start));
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

  const ANIM_SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 0]; // 0: straight to the end
  function bindSettings() {
    document.querySelectorAll('[data-caption]').forEach((el) => { el.textContent = caption(el.dataset.caption); });
    const dialog = $('settings');
    const btn = $('settings-btn');
    if (!dialog || !btn || typeof dialog.showModal !== 'function') return;
    btn.addEventListener('click', () => { syncLookControls(); dialog.showModal(); });
    const tabs = [...dialog.querySelectorAll('[data-tab]')];
    for (const t of tabs) {
      t.addEventListener('click', () => {
        for (const o of tabs) o.setAttribute('aria-selected', String(o === t));
        dialog.querySelectorAll('[data-page]').forEach((pg) => { pg.hidden = pg.dataset.page !== t.dataset.tab; });
      });
    }
    $('settings-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    const theme = $('theme-select');
    if (theme) theme.addEventListener('change', () => setPref({ theme: theme.value }));
    $('look-select').addEventListener('change', (e) => { setPref({ look: e.target.value }); applyLook(); renderSearcher(); });
    // the solver's own step names
    StepNames.set(prefs().stepNames);
    for (const [k, usual] of Object.entries(StepNames.USUAL)) {
      const i = document.createElement('input');
      i.className = 'input';
      i.placeholder = usual;
      i.maxLength = 30;
      i.setAttribute('aria-label', `name for ${usual}`);
      i.value = (prefs().stepNames || {})[k] || '';
      i.addEventListener('change', () => { setPref({ stepNames: StepNames.set({ ...prefs().stepNames, [k]: i.value }) }); again(); });
      document.querySelector('#step-names .row').append(i);
    }
    for (const [id, key] of [['stickers-select', 'stickers'], ['plastic-select', 'plastic']]) $(id).addEventListener('change', (e) => { setPref({ [key]: e.target.value }); if (pixelCube) pixelCube.refreshLook(); });
    const speed = $('anim-speed');
    if (speed) speed.addEventListener('input', () => { setPref({ animSpeed: ANIM_SPEEDS[Number(speed.value)] }); syncLookControls(); });
    const again = () => { renderEditor(); renderSearcher(); renderPath(getOrCreateSession(activeIndex)); };
    const metricSelect = $('metric-select');
    if (metricSelect) metricSelect.addEventListener('change', () => { setPref({ metric: metricSelect.value }); again(); });
    const ghost = $('ghost-text');
    if (ghost) ghost.addEventListener('change', () => { setPref({ ghost: ghost.checked }); again(); });
    Pace.onChange(again);
    Hand.onChange(() => { const s = sessions.get(activeIndex); if (s && s._hand) { s._hand = hand(); persistSessionState(); } again(); searchForHands(); });
    Moves.onChange(() => { lastSlotMemo.clear(); again(); searchForHands(); });
    bindHands();
    window.addEventListener('themechange', cubeTheme);
    const signOut = $('sign-out');
    if (signOut) signOut.addEventListener('click', () => { cubeProfiles.signOut(); location.href = 'index.html'; });
    if (location.hash === '#settings') {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file: */ }
      setTimeout(() => { syncLookControls(); if (!dialog.open) dialog.showModal(); }, 0);
    }
  }

  // the turning hand or the allowed moves changed: the steps on screen are searched again
  function searchForHands() {
    for (const s of sessions.values()) s.mirrored = Hand.mirrored();
    if (prunedTree) { showMethod(); if (editor && editorSession) syncEditor(); runSearch({ keepRows: true }); }
  }
  const showMethod = () => { $('method-select').value = methodOf(getOrCreateSession(activeIndex)); };
  function bindHands() {
    const saveAnswers = (patch) => { const p = profile(); if (p) cubeProfiles.update(p.id, { answers: patch }); Hand.refresh(); };
    const left = $('left-handed'), oh = $('oh-hand'), avoid = $('avoid-m'), box = $('never-moves');
    left.addEventListener('change', () => saveAnswers({ leftHanded: left.checked }));
    oh.addEventListener('change', () => saveAnswers({ ohHand: oh.value }));
    avoid.addEventListener('change', () => Moves.set({ avoidM: avoid.value === 'avoid' }));
    for (const [id, , name] of Moves.TYPES) {
      const l = box.appendChild(document.createElement('label')), i = l.appendChild(document.createElement('input'));
      l.className = 'check';
      i.type = 'checkbox';
      i.value = id;
      l.append(` ${name}`);
    }
    box.addEventListener('change', () => { Moves.set({ never: [...box.querySelectorAll('input:checked')].map(i => i.value) }); syncHands(); });
    syncHands();
  }
  function syncHands() {
    const a = answers(), never = Moves.never();
    $('left-handed').checked = !!a.leftHanded;
    $('oh-hand').value = a.ohHand === 'right' ? 'right' : 'left';
    $('left-handed-row').hidden = a.hands === 'oh';
    $('oh-hand-row').hidden = a.hands === '2h';
    $('avoid-m').value = Moves.avoidM() ? 'avoid' : 'rank';
    $('avoid-m').disabled = never.includes('M');
    $('never-moves').querySelectorAll('input').forEach((i) => { i.checked = never.includes(i.value); });
  }

  function syncLookControls() {
    const p = prefs();
    const theme = $('theme-select');
    if (theme) theme.value = document.documentElement.dataset.themeChoice;
    const metricSelect = $('metric-select');
    if (metricSelect) metricSelect.value = metric();
    $('look-select').value = ['simple', 'full'].includes(p.look) ? p.look : 'auto';
    $('stickers-select').value = p.stickers === 'blind' ? 'blind' : 'usual';
    $('plastic-select').value = PC_PLASTIC[p.plastic] ? p.plastic : 'black';
    const ghost = $('ghost-text');
    if (ghost) ghost.checked = ghostOn();
    const speed = $('anim-speed');
    const at = ANIM_SPEEDS.indexOf(p.animSpeed === undefined ? 1 : p.animSpeed);
    if (speed) speed.value = String(at < 0 ? ANIM_SPEEDS.indexOf(1) : at);
    const shown = ANIM_SPEEDS[Number(speed ? speed.value : 3)];
    if ($('anim-readout')) $('anim-readout').textContent = shown ? `${shown}×` : 'no animation';
  }

  function setPref(patch) {
    const p = profile();
    if (p) cubeProfiles.update(p.id, { prefs: patch });
    applyLook();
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
      Scrambles.next().then((scr) => {
        addScramble(scr);
        scrambleController.activeIndex = scrambleController.sequenceList.length - 1;
        scrambleController.render();
      });
    });
    bindHistory();
  }
  function addScramble(scr) {
    scrambleController.sequenceList.push(scr);
    if (criteria) {
      criteria.scrambles = scrambleController.sequenceList.slice();
      try { siteStore().setItem(scopedKey(STORAGE_KEY), JSON.stringify(normalizeCriteria({ ...criteria, version: CRITERIA_VERSION }))); } catch (err) { /* not remembered */ }
      const ta = $('scramble-input');
      if (ta) ta.value = criteria.scrambles.join('\n');
    }
  }

  function sameList(a, b) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  }

  // ---- history ----
  const history_ = () => SolveHistory.open(siteStore(), scopedKey(SolveHistory.KEY)), SHOWN = 300;
  function renderHistory() {
    const box = $('history-body'), list = history_().list(), node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const picked = new Set(), all = $('history-all'), share = $('history-share-btn');
    // nothing picked: all of them
    const sync = () => {
      const n = picked.size, left = history_().list().length;
      share.textContent = caption(n ? 'history.share.some' : 'history.share.all', { n: n || left });
      all.checked = n > 0 && n === left; all.indeterminate = n > 0 && n < left; $('history-share').hidden = !left;
    };
    box.replaceChildren();
    if (!list.length) box.append(node('p', 'hint', caption('history.none')));
    for (const x of list.slice(0, SHOWN)) {
      const row = node('article', 'history-solve'), head = node('div', 'history-head'), open = node('button', 'btn tiny', caption('history.open')), del = node('button', 'btn quiet', caption('history.delete')), pick = node('input');
      open.type = del.type = 'button'; pick.type = 'checkbox'; pick.setAttribute('aria-label', caption('history.pick')); pick.title = caption('history.pick');
      pick.addEventListener('change', () => { if (pick.checked) picked.add(x.scramble); else picked.delete(x.scramble); sync(); });
      open.addEventListener('click', () => { $('history').close(); openSolve(x); });
      del.addEventListener('click', () => { history_().remove(x.scramble); picked.delete(x.scramble); row.remove(); sync(); });
      const count = countMoves(SolveHistory.moves(x.text), 'stm');
      head.append(pick, ...(x.title ? [node('b', 'title', x.title)] : []), node('span', 'day', x.t ? new Date(x.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''),
        node('span', 'count', [x.hand === 'oh' ? 'OH' : '', x.result ? `${x.result.toFixed(2)} s` : '', countText(SolveHistory.moves(x.text)), x.result ? caption('solve.tps', { tps: (count / x.result).toFixed(2) }) : ''].filter(Boolean).join(', ')), open, del);
      row.append(head, node('p', 'scr', x.scramble), node('pre', '', x.text));
      box.append(row);
    }
    all.onchange = () => { picked.clear(); if (all.checked) history_().list().forEach(x => picked.add(x.scramble)); box.querySelectorAll('input[type=checkbox]').forEach((c) => { c.checked = all.checked; }); sync(); };
    share.onclick = () => shareSolves(share, share.textContent, history_().list().filter(x => !picked.size || picked.has(x.scramble)).map(x => ({ ...x, method: methodFor(x.method, x.hand) })));
    sync();
  }
  // the solves of a shared link: all of them in the list of scrambles and in the history
  function openShared() {
    const l = window.sharedSolves || [];
    const note = $('shared-note'); note.hidden = false;
    note.querySelector('span').textContent = l.length ? caption(l.length > 1 ? 'share.guest.many' : 'share.guest.one', { n: l.length }) : caption('share.broken');
    note.querySelector('button').hidden = l.length < 2; note.querySelector('button').addEventListener('click', () => $('history-btn').click());
    if (!l.length) return;
    l.forEach((x, i) => Object.assign(getOrCreateSession(i), { _text: x.text, _method: x.method, _title: x.title, _result: x.result, _hand: x.hand }));
    history_().fill(l);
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
    if (at !== activeIndex) session._text = x.text;
    scrambleController.activeIndex = at;
    scrambleController.render();
    if (editor && editor.value.trim() !== x.text) { editor.value = x.text; syncEditor(); }
  }
  function bindHistory() {
    const d = $('history');
    // (another shared link in this tab: only the part after the # changes, which loads nothing by itself)
    window.addEventListener('hashchange', () => { if (SolveShare.is(location.hash)) location.reload(); });
    $('history-btn').addEventListener('click', () => { renderHistory(); d.showModal(); });
    $('history-close').addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  }

  function persistSessionState() {
    try {
      const here = sessions.get(activeIndex);
      // (a written solve has its hand)
      if (here && here._text !== undefined) here._hand = here._text.trim() ? here._hand || hand() : undefined;
      if (here && here._text !== undefined) history_().save(here.scramble, here._text, here._hand || hand(), Date.now(), methodFor(here._method, here._hand || hand()), { title: here._title, result: here._result });
      const sessionsOut = {};
      const texts = {}, methods = {}, titles = {}, results = {}, hands = {};
      for (const [idx, session] of sessions.entries()) {
        if (session.committedRows.length) sessionsOut[idx] = session.committedRows;
        if (session._text) texts[idx] = session._text;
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
        sessions: sessionsOut,
        texts, methods, titles, results, hands,
      }));
    } catch (err) {
      console.error('Failed to persist session state', err);
    }
  }

  // saved progress only loads onto the tree it was made on (same criteria)
  function loadPersistedState(crit) {
    let raw;
    try { raw = siteStore().getItem(scopedKey(SESSION_STATE_KEY)); } catch (err) { return null; }
    if (!raw) return null;
    let saved;
    try { saved = JSON.parse(raw); } catch (err) { return null; }
    if (!crit || !sameList(saved.scrambles, crit.scrambles)
      || !sameList(saved.colors, crit.colors) || !sameList(saved.advanced, crit.advanced)) {
      return null;
    }
    return saved;
  }

  // Replays each scramble's committed rows through the same commit() a click
  // would use; the text comes back as it was typed.
  function rehydrateSessions(saved) {
    const n = scrambleController.sequenceList.length;
    for (const [i, id] of Object.entries(saved.methods || {})) if (+i >= 0 && +i < n) getOrCreateSession(+i)._method = id;
    for (const [i, h] of Object.entries(saved.hands || {})) if (+i >= 0 && +i < n && ['2h', 'oh'].includes(h)) getOrCreateSession(+i)._hand = h;
    for (const [i, t] of Object.entries(saved.titles || {})) if (+i >= 0 && +i < n) getOrCreateSession(+i)._title = String(t);
    for (const [i, t] of Object.entries(saved.results || {})) if (+i >= 0 && +i < n) getOrCreateSession(+i)._result = Number(t) || 0;
    for (const [idxStr, rows] of Object.entries(saved.sessions || {})) {
      const idx = Number(idxStr);
      if (!Number.isInteger(idx) || idx < 0 || idx >= n) continue;
      const session = getOrCreateSession(idx);
      for (const row of rows) session.commit(row);
    }
    for (const [idxStr, text] of Object.entries(saved.texts || {})) {
      const idx = Number(idxStr);
      if (!Number.isInteger(idx) || idx < 0 || idx >= n) continue;
      getOrCreateSession(idx)._text = String(text);
    }
  }

  function clampIndex(idx, length) {
    if (!Number.isInteger(idx) || !length) return 0;
    return Math.max(0, Math.min(idx, length - 1));
  }

  window.onPrunedTreeReady = function (tree, crit) {
    // (a solve with a guide asks for its lists once it is under way)
    setTimeout(() => { const s = sessions.get(activeIndex); if (!s || !guideOf(s)) ensureLastLayerData(); }, 1500);
    prunedTree = tree;
    criteria = crit;
    sessions.clear();
    loadViewPrefs(crit);
    syncViewControls();
    bindViewControls();
    bindSolutionActions();
    bindEditor();
    bindTools();
    bindVideo();
    followLayout();
    bindCube();
    bindSearcher();
    bindSettings();
    bindNewScramble();
    bindMethod();
    const saved = loadPersistedState(crit);
    if (SHARED_VIEW) openShared();
    if (saved) {
      rehydrateSessions(saved);
      scrambleController.activeIndex = clampIndex(saved.activeIndex, scrambleController.sequenceList.length);
    }
    scrambleController.render();
  };

  window.onActiveScrambleChanged = function (index) {
    if (index !== activeIndex) {
      setSessionPriority(activeIndex, BACKGROUND);
    }
    if (editorSession && editor) editorSession._text = editor.value;
    activeIndex = index;
    if (!prunedTree) return;
    const session = getOrCreateSession(index);
    showMethod();
    if (editor) {
      editor.value = session._text !== undefined ? session._text : rowsText(session);
      editorSession = session;
    }
    shownResults = null;
    shownOwner = null;
    reading = null;
    continuation = null;
    // (a solve from the history or a link: with the hand it was done with)
    if (session._hand && session._hand !== hand()) Hand.set(session._hand);
    showMeta();
    syncEditor();
    persistSessionState();
    runSearch();
  };
})();
