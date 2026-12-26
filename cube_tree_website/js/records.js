/**
 * Solves and drills, wherever they are kept: the larger store (big-store.js) where the browser has one, else localStorage as before.
 *   The pages read at once, from memory: the newest solves and drills are there once `need` is kept, all solves after `whole`.
 *   Every new one goes on its own: first as one line into localStorage ('cubetree.new.*': there even if the page closes this instant, and other
 *   tabs hear of it), then into the larger store; then the line goes. A line left over is taken in by the next visit.
 *   What localStorage held before is copied once, read back and compared; only then the larger store counts. The old copy stays as it was.
 *   When it changes later (a tab still open with an older version of the site), what is new in it is taken over again.
 */
'use strict';

const Records = (() => {
  const B = typeof BigStore !== 'undefined' ? BigStore : require('./big-store.js').BigStore;
  const HISTORY = 'cubetree.history', GONE = 'cubetree.gone', DRILL = 'cubetree.drill', KEYS = [HISTORY, GONE, DRILL], LINE = 'cubetree.new.', MOVED = 'cubetree.moved', ACTS = 'cubetree.acts';
  const SOLVES = 2000, REPS = 8000, PATIENCE = 3000;
  const at = (key, p) => (p ? `${key}:${p}` : key), parse = (t, none) => { try { return JSON.parse(t) || none; } catch (e) { return none; } }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ---- two copies of the same things put together ----
  /** one solve for each scramble, the one changed last, without the ones deleted since: { list, gone } */
  function mergeSolves(a, goneA, b, goneB) {
    const gone = { ...goneA }; for (const [s, t] of Object.entries(goneB)) gone[s] = Math.max(gone[s] || 0, t);
    const all = new Map(a.map(s => [s.scramble, s])), when = B.when;
    for (const s of b) if (s && s.scramble && (!all.has(s.scramble) || when(s) > when(all.get(s.scramble)))) all.set(s.scramble, s);
    return { list: [...all.values()].filter(s => !(gone[s.scramble] > when(s))).sort((p, q) => (q.t || 0) - (p.t || 0)), gone };
  }
  /** every repetition once; the memory of a case is that of the copy it was done on last: { drill, more: repetitions that are new }. most: kept at most */
  function mergeDrills(dA, dB, most = Infinity) {
    const key = r => r.slice(0, 4).join('|'), have = new Set((dA.reps || []).map(key)), more = (dB.reps || []).filter(r => !have.has(key(r))), reps = [...(dA.reps || []), ...more].sort((p, q) => p[0] - q[0]);
    const last = (d) => { const m = new Map(); for (const r of d.reps || []) m.set(`${['look', 'auf', 'corners', 'edges', 'pll', 'angle'].includes(r[3]) ? r[3] : r[2]}|${r[1]}`, r[0]); return m; }, lA = last(dA), lB = last(dB), stats = {}, nA = (dA.prefs || {}).count || 0, nB = (dB.prefs || {}).count || 0, n = Math.max(nA, nB);
    for (const h of new Set([...Object.keys(dA.stats || {}), ...Object.keys(dB.stats || {})])) {
      const p = (dA.stats || {})[h] || {}, q = (dB.stats || {})[h] || {}; stats[h] = {};
      for (const c of new Set([...Object.keys(p), ...Object.keys(q)])) {
        const take = !p[c] ? 1 : !q[c] ? 0 : (lB.get(`${h}|${c}`) || 0) > (lA.get(`${h}|${c}`) || 0) ? 1 : 0, s = take ? q[c] : p[c];
        stats[h][c] = s.back ? { ...s, back: s.back - (take ? nB : nA) + n } : s;      // (counted in repetitions)
      }
    }
    const mixed = JSON.parse(JSON.stringify(dA.mixed || {})); for (const [c, m] of Object.entries(dB.mixed || {})) for (const [d, k] of Object.entries(m)) (mixed[c] = mixed[c] || {})[d] = Math.max(mixed[c][d] || 0, k);
    return { drill: { ...dA, reps: reps.length > most ? reps.slice(-most) : reps, stats, mixed, prefs: { ...dB.prefs, ...dA.prefs, count: n } }, more: more.length };
  }

  // ---- what localStorage holds of a profile, as data ----
  function read(texts) {
    const l = parse(texts[HISTORY], []), g = parse(texts[GONE], {}), d = parse(texts[DRILL], {}), once = new Map(), o = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    for (const s of Array.isArray(l) ? l : []) if (s && typeof s.scramble === 'string' && s.scramble && !once.has(s.scramble)) once.set(s.scramble, s);
    return { list: [...once.values()], gone: o(g), drill: { v: 1, reps: Array.isArray(d.reps) ? d.reps.filter(Array.isArray) : [], stats: Object.fromEntries(Object.entries(o(d.stats)).map(([k, v]) => [k, o(v)])), mixed: o(d.mixed), prefs: o(d.prefs) } };
  }
  // In localStorage the drills of this sitting (drill.js) stand beside the list, with what tells that they belong to it as it is now
  const listOf = d => [(d.prefs || {}).count || 0, d.reps.length, (d.reps[d.reps.length - 1] || [0])[0]].join();
  const actsText = (acts, d) => JSON.stringify({ of: listOf(d), acts }), actsOf = (text, d) => { const x = parse(text, {}); return x.acts && x.of === listOf(d) ? x.acts : {}; };
  // tells whether a text is the one from before
  function print(texts) {
    let h = 0x811c9dc5, n = 0;
    for (const k of KEYS) { const t = texts[k] || ''; n += t.length; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); h = Math.imul(h ^ 10, 0x01000193); }
    return `${n}.${(h >>> 0).toString(36)}`;
  }
  // (as it comes back: empty lists and the order of the keys say nothing)
  function plainly({ list, gone, drill }) {
    const sorted = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    return [list, sorted(gone), drill.reps, sorted(Object.fromEntries(Object.entries(drill.stats).filter(([, v]) => Object.keys(v).length).map(([k, v]) => [k, sorted(v)]))), sorted(drill.mixed), sorted(drill.prefs)];
  }

  /** small: localStorage; idb, Range: IndexedDB and its ranges; say(key): tells the solver, a caption; profiles: the profile store */
  function create({ small, idb = null, Range = null, say = () => null, profiles = null, now = () => Date.now(), patience = PATIENCE }) {
    const big = idb && Range ? B.open(idb, Range) : null, held = new Map();      // profile -> { map, list, whole, gone, d }
    const uid = Math.random().toString(36).slice(2, 8);
    let how = big ? 'opening' : 'old', opened = null, count = 0, highest = 0, stuck = [];
    const get = k => { try { return small.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { small.setItem(k, v); return true; } catch (e) { return false; } }, unset = (k) => { try { small.removeItem(k); } catch (e) { /* blocked */ } };
    const texts = p => Object.fromEntries(KEYS.map(k => [k, get(at(k, p))])), mem = (p) => { if (!held.has(p)) held.set(p, { map: new Map(), list: null, whole: false, solves: null, drill: null, d: null, acts: {}, gone: {} }); return held.get(p); };
    // (higher than any before it, also within a millisecond)
    const next = () => (highest = Math.max(now(), highest + 1));

    // ---- lines: written one at a time ----
    const keyOf = op => `${LINE}${next().toString(36)}.${uid}${(count++).toString(36)}`;
    const lines = () => { const out = []; try { for (let i = 0; i < small.length; i++) { const k = small.key(i); if (k && k.startsWith(LINE)) out.push(k); } } catch (e) { /* blocked */ } return out.sort(); };
    function write(op) {
      const line = keyOf(op), kept = set(line, JSON.stringify(op));
      show(op);
      stuck.push({ op, line: kept ? line : null });
      flush();
    }
    function flush() {
      if (how === 'opening' || !stuck.length) return Promise.resolve();
      const l = stuck; stuck = [];
      if (how === 'old') { for (const x of l) if (intoOld(x.op)) { if (x.line) unset(x.line); } else if (!x.line) say('store.full'); return Promise.resolve(); }
      return big.apply(l.map(x => x.op)).then((got) => { l.forEach((x, i) => { if (x.line) unset(x.line); learn(x.op, got[i]); }); keepSafe(); }, () => { stuck = [...l, ...stuck]; if (l.some(x => !x.line)) say('store.full'); });
    }
    // what a line changes, in memory; also for one from another tab
    function show(op) {
      const m = held.get(op.p);
      if (!m) return;
      if (op.k === 'solve') {
        const was = m.map.get(op.scramble);
        if (!was && !m.whole) return;             // (known once it is written)
        const s = B.edit(was && was.s, op, op.scramble);
        m.map.set(op.scramble, { s: s && (was && s === was.s ? s : B.plain(s)), o: was && was.s ? was.o : op.o, t: op.t }); m.list = null;
        if (!s && was && was.s) m.gone[op.scramble] = op.t;
      } else if (op.k === 'gone') { m.map.set(op.scramble, { s: null, t: op.t, o: (m.map.get(op.scramble) || {}).o }); m.list = null; m.gone[op.scramble] = op.t; } else if (op.k === 'drill' && m.d) {
        for (const [, rows, was] of op.cut || []) B.swap(m.d.reps, was, rows);
        m.d.reps.push(...op.rows);
        if (m.d.reps.length > REPS) m.d.reps.splice(0, m.d.reps.length - REPS);
        for (const [part, id, v] of op.parts) {
          const of = part === 'acts' ? m.acts : part.startsWith('stats:') ? (m.d.stats[part.slice(6)] = m.d.stats[part.slice(6)] || {}) : m.d[part];
          if (v === undefined || v === null) delete of[id]; else of[id] = part === 'prefs' && id === 'count' && !op.cut ? Math.max(of[id] || 0, v) : v;
        }
        for (const f of drilled) f();
      }
    }
    // (what was read while it was being written is behind)
    function learn(op, row) { const m = op.k === 'solve' && held.get(op.p), x = m && m.map.get(op.scramble); if (m && row && !(x && (x.s ? B.when(x.s) : x.t) > op.t)) { m.map.set(op.scramble, row.s ? row : { s: null, t: op.t }); m.list = null; } }
    // lines a visit left behind
    async function takeLines() {
      const l = lines().map(k => ({ line: k, op: parse(get(k), null) })).filter(x => !stuck.some(y => y.line === x.line)), ok = l.filter(x => x.op && x.op.k);
      for (const x of l) if (!ok.includes(x)) unset(x.line);
      if (!ok.length) return;
      if (how === 'old') { for (const x of ok) if (intoOld(x.op)) unset(x.line); return; }
      for (const p of new Set(ok.map(x => x.op.p))) await takeOver(p);
      await big.apply(ok.map(x => x.op), true).then(() => ok.forEach(x => unset(x.line)), () => { stuck.unshift(...ok); });
    }
    // one line into the old lists: the larger store does not open any more
    function intoOld(op) {
      const t = read(texts(op.p));
      if (op.k === 'drill') {
        const d = t.drill, r = d.reps, acts = actsOf(get(at(ACTS, op.p)), d); for (const [, rows, was] of op.cut || []) B.swap(r, was, rows); r.push(...op.rows.filter(x => !r.some(y => same(x, y))));
        for (const [part, id, v] of op.parts) { const of = part === 'acts' ? acts : part.startsWith('stats:') ? (d.stats[part.slice(6)] = d.stats[part.slice(6)] || {}) : d[part]; if (v === undefined || v === null) delete of[id]; else of[id] = v; }
        d.reps = r.slice(-REPS); set(at(ACTS, op.p), actsText(acts, d));
        return set(at(DRILL, op.p), JSON.stringify(d));
      }
      const i = t.list.findIndex(s => s.scramble === op.scramble), was = t.list[i], s = op.k === 'solve' ? B.edit(was, op, op.scramble) : null;
      if ((was && B.when(was) > op.t) || (t.gone[op.scramble] || 0) > op.t) return true;
      if (was && s) t.list[i] = s; else if (s) t.list.unshift(s); else if (was) t.list.splice(i, 1);
      if (!s && !set(at(GONE, op.p), JSON.stringify({ ...t.gone, [op.scramble]: op.t }))) return false;
      return set(at(HISTORY, op.p), JSON.stringify(t.list));
    }

    // ---- taking over what localStorage holds ----
    const taken = new Set();
    async function takeOver(p) {
      taken.add(p);
      for (let n = 0; n < 3; n++) {
        const t = texts(p), id = print(t), meta = await big.meta(p), had = KEYS.some(k => t[k] !== null);
        if (meta && meta.done && meta.print === id) return;
        const old = read(t), to = { done: now(), print: id };
        if (meta && meta.done) {
          // (changed since, by an older version of the site: what it has more is added, nothing is taken away but what was deleted there)
          await big.change(p, (here) => { const { list, gone } = mergeSolves(here.list, here.gone, old.list, old.gone); return { data: { list, gone, drill: mergeDrills(here.drill, old.drill).drill }, meta: to }; });
        } else {
          if (!await big.replace(p, old, { print: id }, m => m && m.done)) continue;      // (another tab was quicker)
          const back = await big.read(p);
          if (back.meta && back.meta.done) continue;
          if (!same(plainly(back), plainly(old))) throw new Error('not the same');
          if (!await big.settle(p, m => (m && !m.done && m.print === id ? to : null))) continue;
        }
        if (had) set(at(MOVED, p), JSON.stringify({ t: to.done, solves: old.list.length, reps: old.drill.reps.length }));
        return;
      }
    }
    const late = ms => new Promise((_, no) => { setTimeout(() => no(new Error('no answer')), ms); });
    // which store it is, for this visit: 'big' or 'old'
    function start() {
      if (opened) return opened;
      if (how === 'old') return (opened = takeLines().catch(() => null).then(() => how));
      return (opened = (async () => {
        try {
          // (what was moved there is worth a longer wait: the old lists end with the move)
          await Promise.race([big.ready().then(() => takeOver(scope())), late(get(at(MOVED, scope())) === null ? patience : 5 * patience)]);
          how = 'big';
          await takeLines();
          flush();
        } catch (e) { await fallBack(); }
        return how;
      })());
    }
    async function fallBack() {
      how = 'old';
      if (get(at(MOVED, scope())) !== null) say('store.away');
      flush();
      await takeLines();
    }
    const scope = () => (profiles && profiles.active() ? profiles.active().id : '');

    // ---- what the pages read ----
    async function loadSolves(p, m, n = SOLVES) {
      const { rows, whole, gone } = await big.solves(p, n);
      for (const x of rows) if (!m.map.has(x.s.scramble)) m.map.set(x.s.scramble, { s: x.s, o: x.o });
      m.gone = { ...gone, ...m.gone }; m.whole = m.whole || whole; m.list = null;
      if (rows.length) highest = Math.max(highest, rows[rows.length - 1].o);
      if (rows.length) keepSafe();
    }
    async function loadDrill(p, m) {
      const { drill, acts, singles } = await big.drill(p, REPS);
      m.acts = acts;
      if (m.d) { m.d.reps.splice(0, Infinity, ...drill.reps); Object.assign(m.d, { stats: { ...m.d.stats, ...drill.stats }, mixed: drill.mixed, prefs: drill.prefs }); } else m.d = drill;
      if (drill.reps.length) keepSafe();
      if (singles >= B.SINGLES) setTimeout(() => big.tidy(p, now()).catch(() => null), 2000);
    }
    /** what: 'solves', 'drill': they can be read from now on. It never fails: without the larger store they are read as before */
    async function need(what, p = scope()) {
      if (await start() === 'old' || !what) return;
      const m = mem(p);
      try { if (!taken.has(p)) await takeOver(p); await (m[what] = m[what] || (what === 'solves' ? loadSolves(p, m) : loadDrill(p, m))); } catch (e) { m[what] = null; if (!m.whole && !m.d) await fallBack(); }
      for (const x of stuck) if (x.op.p === p && x.op.k !== 'drill') show(x.op);
    }
    // all solves, also the ones from long ago
    async function whole(p = scope()) { await need('solves', p); const m = mem(p); if (how === 'big' && !m.whole) await loadSolves(p, m, Infinity).then(() => { m.whole = true; }, () => null); }

    const scopeOf = (key, base) => (key === base ? '' : key.startsWith(`${base}:`) ? key.slice(base.length + 1) : null);
    /** the solves of a profile as solve-history.js has them, or null: they are in `storage` itself */
    function solves(storage, key) {
      const p = scopeOf(key, HISTORY);
      if (storage !== small || p === null || how === 'old') return null;
      const m = mem(p);
      return {
        list: () => (m.list = m.list || [...m.map.values()].filter(x => x.s).sort((a, b) => b.o - a.o).map(x => x.s)),
        gone: () => ({ ...m.gone }),
        save(scramble, text, hand, t = now(), method = '', { title = '', result = 0, other, film, who } = {}) {
          const was = m.map.get(scramble), op = { p, k: 'solve', scramble, text: text.trim(), hand, t, method, title, result: result || 0, ...(other === undefined ? {} : { other }), ...(film === undefined ? {} : { film }), ...(who === undefined ? {} : { who }), o: next() };
          if (!scramble || ((was || m.whole) && (B.edit((was && was.s) || null, op, scramble) === ((was && was.s) || null)))) return;
          write(op);
        },
        // (later than the solve itself, whose time may lie ahead: a video's file can be younger than its solves)
        remove(scramble) { const was = m.map.get(scramble); write({ p, k: 'gone', scramble, t: Math.max(now(), B.when(was && was.s) + 1) }); },
        // one that was deleted, at the place it had
        restore(x) { const was = m.map.get(x.scramble); if (!was || !was.s) write({ p, k: 'solve', scramble: x.scramble, text: x.text, hand: x.hand, t: Math.max(now(), ((was || {}).t || 0) + 1), first: x.t, method: x.method || '', title: x.title || '', result: x.result || 0, ...(x.group ? { group: x.group } : {}), ...(x.other ? { other: x.other } : {}), ...(x.film ? { film: x.film } : {}), ...(x.who ? { who: x.who } : {}), o: (was || {}).o || next() }); },
      };
    }
    /** many solves at once, out of a file; the ones there already stay as they are. How many are new, or null: no room for them */
    async function add(list, p = scope()) {
      await need('solves', p); await flush();
      if (how !== 'big') return null;
      let n = 0;
      await big.changeSolves(p, (all) => {
        const have = new Set(all.list.map(s => s.scramble)), more = [], gone = { ...all.gone };
        for (const s of list) if (s.scramble && !have.has(s.scramble)) { have.add(s.scramble); delete gone[s.scramble]; more.push(s); }
        n = more.length;
        return n ? { list: [...all.list, ...more].sort((a, b) => (b.t || 0) - (a.t || 0)), gone } : null;
      });
      if (n) { tell(p); await whole(p); }
      return n;
    }
    /** the drills of a profile: { data, acts, key(): one for the next repetitions, write(repetitions, [part, id] of what changed, key, [key, repetitions, the ones before] of changed ones) }, or null */
    function drill(storage, key) {
      const p = scopeOf(key, DRILL), m = p !== null && held.get(p);
      if (storage !== small || how !== 'big' || !m || !m.d) return null;
      const of = part => (part === 'acts' ? m.acts : part.startsWith('stats:') ? m.d.stats[part.slice(6)] : m.d[part]);
      // (it is in the memory already: only written)
      return { data: m.d, get acts() { return m.acts; }, key: () => [next(), uid], write(rows, parts, key = [next(), uid], cut = undefined) {
        const op = { p, k: 'drill', key, rows, parts: parts.map(([part, id]) => [part, id, of(part)[id]]), cut }, line = keyOf(op);
        stuck.push({ op, line: set(line, JSON.stringify(op)) ? line : null });
        flush();
      } };
    }
    // another tab wrote a line, or put something else in place of everything
    function heard(key, value) {
      if (!value || !key || !key.startsWith(LINE)) return;
      const op = parse(value, null);
      if (!op) return;
      if (op.k !== 'all') { show(op); return; }
      const m = held.get(op.p);
      if (!m || how !== 'big') return;
      m.map.clear(); m.list = null; m.whole = false; m.gone = {};
      if (m.solves) m.solves = loadSolves(op.p, m).catch(() => null);
      if (m.drill) m.drill = loadDrill(op.p, m).then(() => { for (const f of drilled) f(); }, () => null);
    }
    function tell(p) { const k = keyOf(), m = held.get(p); if (set(k, JSON.stringify({ p, k: 'all' }))) unset(k); if (m) heard(LINE, JSON.stringify({ p, k: 'all' })); }

    // ---- a profile with everything kept for it (profile.js, profile-copy.js) ----
    async function bundle(id) {
      const b = profiles.bundle(id);
      if (!b || await start() === 'old') return b;
      try {
        await flush();
        await takeOver(id);
        const x = await big.read(id), data = { ...b.data }; for (const k of KEYS) delete data[k];
        if (x.list.length) data[HISTORY] = JSON.stringify(x.list);
        if (Object.keys(x.gone).length) data[GONE] = JSON.stringify(x.gone);
        if (x.drill.reps.length || Object.keys(x.drill.prefs).length || Object.values(x.drill.stats).some(s => Object.keys(s).length)) data[DRILL] = JSON.stringify(x.drill);
        return { ...b, data };
      } catch (e) { say('store.away'); return null; }
    }
    async function restore(b, into = null) {
      if (await start() === 'old') return profiles.restore(b, into);
      const was = into && profiles.bundle(into), p = profiles.restore(b, into, KEYS);
      if (!p) return null;
      try {
        const t = b.data || {};
        await big.replace(p.id, read(Object.fromEntries(KEYS.map(k => [k, typeof t[k] === 'string' ? t[k] : null]))), { done: now(), print: print(texts(p.id)) });
        tell(p.id);
        return p;
      } catch (e) { if (was) profiles.restore(was, into, KEYS); else profiles.remove(p.id); return null; }
    }
    async function remove(id) {
      profiles.remove(id); unset(at(MOVED, id)); unset(at(ACTS, id));
      if (await start() === 'big') await big.drop(id).catch(() => null);
      held.delete(id);
    }

    // asked for once there is something to lose; not where the browser would put a question on the screen for it
    const drilled = [];
    let asked = false;
    function keepSafe() {
      if (asked || typeof navigator === 'undefined' || !navigator.storage || !navigator.storage.persist || /Firefox\//.test(navigator.userAgent)) return;
      asked = true;
      navigator.storage.persisted().then(is => is || navigator.storage.persist()).catch(() => null);
    }
    return { start, need, whole, solves, add, drill, onDrill: f => drilled.push(f), heard, bundle, restore, remove, lost: say, get how() { return how; }, most: () => (how === 'big' ? Infinity : REPS), settled: () => (how === 'big' ? flush() : Promise.resolve()), close: () => big && big.close() };
  }

  // ---- on a page ----
  let here = null;
  if (typeof window !== 'undefined' && typeof cubeProfiles !== 'undefined' && cubeProfiles && typeof document !== 'undefined') {
    const shared = typeof siteStorage === 'undefined' || typeof localStorage === 'undefined' || siteStorage !== localStorage;
    // one sentence under the header, once a visit
    const say = (key) => {
      try { if (sessionStorage.getItem('cubetree.said')) return; sessionStorage.setItem('cubetree.said', '1'); } catch (e) { /* said again on the next page */ }
      const put = () => { const p = document.createElement('p'), text = document.createElement('span'), b = document.createElement('button'); p.className = 'shared-note'; p.id = 'store-note'; p.setAttribute('role', 'status'); text.textContent = caption(key); b.type = 'button'; b.className = 'btn tiny'; b.textContent = caption('store.ok'); b.addEventListener('click', () => p.remove()); p.append(text, ' ', b); document.querySelector('.sheet').before(p); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
    };
    let idb = null; try { idb = shared ? null : window.indexedDB; } catch (e) { /* blocked */ }
    here = create({ small: siteStorage, idb, Range: window.IDBKeyRange, say: shared ? () => null : say, profiles: cubeProfiles });
    if (!shared) { window.addEventListener('storage', (e) => { if (e.storageArea === localStorage) here.heard(e.key, e.newValue); }); here.need({ 'solver.html': 'solves', 'solves.html': 'solves', 'comp.html': 'solves', 'train.html': 'drill' }[window.location.pathname.split('/').pop()]); }
  }
  return { create, mergeSolves, mergeDrills, actsText, actsOf, KEYS, REPS, get here() { return here; } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Records };
