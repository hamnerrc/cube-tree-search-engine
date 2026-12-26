/**
 * The browser's larger store (IndexedDB) for what grows with the years: solves and drill repetitions, for each profile (its id, '' without one).
 *   solves   [profile, scramble] -> { p, o, s }: the solve s, o its place in the list (the newest has the highest)
 *   blocks   [profile, n] -> up to 500 repetitions in order, the older ones
 *   reps     [profile, time, one of a kind] -> the repetitions of one drill, written one at a time; now and then the oldest become a block
 *   parts    [profile, part, id] -> [part, id, value, when]: the memory of a case ('stats:2h', ...), 'mixed', 'prefs', the solves deleted ('gone'), 'meta',
 *            'acts': the drills of this sitting, that can be taken out again (drill.js); the id is the key of their repetitions
 * Whatever is done here is one transaction: all of it or nothing. Who uses it, and what is read at once from memory: records.js.
 */
'use strict';

const BigStore = (() => {
  const NAME = 'cubetree-records', STORES = ['solves', 'blocks', 'reps', 'parts'], BLOCK = 500, SINGLES = 1000, SETTLED = 10 * 60e3;
  const when = s => (s && (s.m || s.t)) || 0;
  const plain = x => JSON.parse(JSON.stringify(x));

  /** what writing does to a saved solve: the solve as it is then, the same one when nothing changed, null when there is none (left) */
  // the moments of a video belong to the moves it came with: these are kept once others are written
  const only = text => text.replace(/\/\/.*$/gm, '').replace(/[().…]+/g, ' ').split('\n').map(l => l.trim().replace(/\s+/g, ' ')).filter(Boolean).join('\n');
  const filmedAs = ({ film, text }, now) => (film && film.at && film.at.length && !film.was && text && only(text) !== only(now) ? { film: { ...film, was: text } } : {});
  function edit(was, { text, hand, t, method = '', title = '', result = 0, first = 0, group = '', other, film, who }, scramble) {
    const clean = text.trim(), as = { ...(method ? { method } : {}), title: title || undefined, result: result || undefined };
    // (the second way: '' takes it away, left out it stays as it is)
    const way = other === undefined ? (was || {}).other : other.trim() || undefined; if (way || (was && was.other)) as.other = way;
    // (a solve that came with only its scramble and time stays when what was written for it goes)
    if (!clean && !(was ? was.group : group)) return null;
    // (first: brought back, with the time it had)
    if (!was) return { t: first || t, scramble, text: clean, hand, ...as, ...(group ? { group } : {}), ...(film ? { film } : {}), ...(who ? { who } : {}), ...(first ? { m: t } : {}) };
    return was.text === clean && was.hand === hand && was.title === as.title && was.result === as.result && was.other === as.other && (who === undefined || (was.who || '') === who) && (film === undefined || film === was.film) ? was : { ...was, text: clean, hand, ...as, ...(film !== undefined ? { film } : filmedAs(was, clean)), ...(who === undefined ? {} : { who: who || undefined }), m: t };
  }

  function open(idb, Range) {
    const of = (p, ...k) => Range.bound([p, ...k], [p, ...k, []]);      // (a list sorts after every number and text)
    const got = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    let db = null;
    const connect = () => new Promise((ok, no) => {
      const r = idb.open(NAME, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('solves').createIndex('order', ['p', 'o']);
        for (const s of ['blocks', 'reps', 'parts']) d.createObjectStore(s);
      };
      r.onsuccess = () => { db = r.result; db.onversionchange = () => { db.close(); db = null; }; db.onclose = () => { db = null; }; ok(db); };
      r.onerror = () => no(r.error);
    });
    // f({ solves, ... }) in one transaction; its promise is kept once everything is written
    function run(d, mode, f) {
      const t = d.transaction(STORES, mode); let out, bad = null;
      return new Promise((ok, no) => {
        t.oncomplete = () => ok(out);
        t.onabort = () => no(bad || t.error || new Error('aborted'));
        Promise.resolve(f(Object.fromEntries(STORES.map(s => [s, t.objectStore(s)])))).then((x) => { out = x; if (t.commit) { try { t.commit(); } catch (e) { /* by itself */ } } }, (e) => { bad = e; try { t.abort(); } catch (err) { no(e); } });
      });
    }
    // (a connection the browser has closed is opened again)
    const work = (mode, f) => { if (db) { try { return run(db, mode, f); } catch (e) { db = null; } } return connect().then(d => run(d, mode, f)); };

    const last = async (store, range) => { const c = await got(store.openKeyCursor(range, 'prev')); return c ? c.key : null; };
    const partsOf = (rows) => { const out = {}; for (const [part, id, v] of rows) (out[part] = out[part] || {})[id] = v; return out; };
    const put = (S, p, part, id, v, t = 0) => (v === undefined || v === null ? S.parts.delete([p, part, id]) : S.parts.put([part, id, v, t], [p, part, id]));
    // (all of them: read by scramble and sorted here, much quicker than through the index)
    const inOrder = async (S, p) => (await got(S.solves.getAll(of(p)))).sort((a, b) => a.o - b.o);
    // everything of a profile: { list: solves, newest first, gone, drill: { v, reps, stats, mixed, prefs }, meta }
    async function all(S, p) {
      const [solves, blocks, reps, rows] = await Promise.all([inOrder(S, p), got(S.blocks.getAll(of(p))), got(S.reps.getAll(of(p))), got(S.parts.getAll(of(p)))]);
      return { list: solves.map(x => x.s).reverse(), ...shape(partsOf(rows), [...blocks, ...reps].flat()) };
    }
    function shape(parts, reps) {
      const stats = { '2h': {}, oh: {}, look: {}, auf: {} }; for (const k of Object.keys(parts)) if (k.startsWith('stats:')) stats[k.slice(6)] = parts[k];
      return { gone: parts.gone || {}, meta: (parts.meta || {}).taken || null, drill: { v: 1, reps, stats, mixed: parts.mixed || {}, prefs: parts.prefs || {} } };
    }
    const fillSolves = (S, p, list) => list.forEach((s, i) => S.solves.put({ p, o: list.length - i, s: plain(s) }, [p, s.scramble]));
    // in place of everything of a profile; meta: where it came from
    function fill(S, p, { list = [], gone = {}, drill = {} }, meta) {
      for (const s of STORES) S[s].delete(of(p));
      const d = drill || {}, reps = d.reps || [];
      fillSolves(S, p, list);
      for (let i = 0; i < reps.length; i += BLOCK) S.blocks.put(reps.slice(i, i + BLOCK), [p, i / BLOCK]);
      for (const [h, l] of Object.entries(d.stats || {})) for (const [id, v] of Object.entries(l || {})) put(S, p, `stats:${h}`, id, v);
      for (const part of ['mixed', 'prefs']) for (const [id, v] of Object.entries(d[part] || {})) put(S, p, part, id, v);
      for (const [s, t] of Object.entries(gone)) put(S, p, 'gone', s, t);
      put(S, p, 'meta', 'taken', meta);
    }
    // One thing written. again: found left over from a visit that ended early, so it may be there already
    async function apply(S, { p, k, o, ...x }, again) {
      if (k === 'solve') {
        const key = [p, x.scramble], was = await got(S.solves.get(key));
        if (again && was && when(was.s) > x.t) return was;
        if (again && (((await got(S.parts.get([p, 'gone', x.scramble]))) || [])[2] || 0) > x.t) return { s: null };
        const s = edit(was && was.s, x, x.scramble);
        if (was && s === was.s) return was;
        if (!s) { if (was) { S.solves.delete(key); put(S, p, 'gone', x.scramble, x.t); } return { s: null }; }
        const now = { p, o: was ? was.o : o, s: plain(s) };
        S.solves.put(now, key);
        return now;
      }
      if (k === 'gone') {
        const was = await got(S.solves.get([p, x.scramble]));
        if (!(again && was && when(was.s) > x.t)) S.solves.delete([p, x.scramble]);
        put(S, p, 'gone', x.scramble, x.t);
        return { s: null };
      }
      // (taken out, or changed, since)
      const since = async key => again && (((await got(S.parts.get([p, 'acts', key.join('|')]))) || [])[3] || 0) > x.key[0];
      if (x.rows.length && !await since(x.key)) S.reps.put(x.rows, [p, ...x.key]);
      for (const [key, rows] of x.cut || []) if (!await since(key)) { if (rows.length) S.reps.put(rows, [p, ...key]); else S.reps.delete([p, ...key]); }
      for (const [part, id, v] of x.parts) {
        // (counted in every tab)
        const was = part === 'prefs' && id === 'count' && !x.cut ? await got(S.parts.get([p, part, id])) : null;
        if (again && ((await got(S.parts.get([p, part, id]))) || [])[3] > x.key[0] && !was) continue;
        put(S, p, part, id, was ? Math.max(was[2], v) : v, x.key[0]);
      }
      return null;
    }
    // the n solves in the list from the newest on
    async function newest(S, p, n) {
      const order = S.solves.index('order');
      const from = n < Infinity && await new Promise((ok, no) => { const r = order.openKeyCursor(of(p), 'prev'); let gone = false; r.onsuccess = () => { if (gone || !r.result) ok(r.result && r.result.key); else { gone = true; r.result.advance(n - 1); } }; r.onerror = () => no(r.error); });
      if (!from) return { rows: await inOrder(S, p), whole: true };
      return { rows: await got(order.getAll(Range.bound(from, [p, []]))), whole: false };
    }

    return {
      ready: () => (db ? Promise.resolve() : connect().then(() => null)),
      meta: p => work('readonly', async S => ((await got(S.parts.get([p, 'meta', 'taken']))) || [])[2] || null),
      read: p => work('readonly', S => all(S, p)),
      apply: (ops, again = false) => work('readwrite', async (S) => { const out = []; for (const op of ops) out.push(await apply(S, op, again)); return out; }),     // (in order: they may be about the same solve)
      // in place of what is there; unless(meta): leave it when that says so. True when it was done
      replace: (p, data, meta, unless = null) => work('readwrite', async (S) => { if (unless && unless(((await got(S.parts.get([p, 'meta', 'taken']))) || [])[2] || null)) return false; fill(S, p, data, meta); return true; }),
      // f({ list, gone }) -> the same in its place, or null; the drills stay as they are
      changeSolves: (p, f) => work('readwrite', async (S) => {
        const [rows, gone] = await Promise.all([inOrder(S, p), got(S.parts.getAll(of(p, 'gone')))]), to = f({ list: rows.map(x => x.s).reverse(), gone: partsOf(gone).gone || {} });
        if (!to) return false;
        S.solves.delete(of(p)); S.parts.delete(of(p, 'gone')); fillSolves(S, p, to.list); for (const [s, t] of Object.entries(to.gone)) put(S, p, 'gone', s, t);
        return true;
      }),
      // f(everything of a profile) -> { data, meta } in its place, or null
      change: (p, f) => work('readwrite', async (S) => { const to = f(await all(S, p)); if (to) fill(S, p, to.data, to.meta); return !!to; }),
      settle: (p, f) => work('readwrite', async (S) => { const to = f(((await got(S.parts.get([p, 'meta', 'taken']))) || [])[2] || null); if (to) put(S, p, 'meta', 'taken', to); return !!to; }),
      drop: p => work('readwrite', async (S) => { for (const s of STORES) S[s].delete(of(p)); }),
      // for the Solve page: the newest n solves, whether that is all of them, and the ones deleted
      solves: (p, n) => work('readonly', async (S) => { const [l, rows] = await Promise.all([newest(S, p, n), got(S.parts.getAll(of(p, 'gone')))]); return { ...l, gone: partsOf(rows).gone || {} }; }),
      // for Train: the last n repetitions and all the memory
      drill: (p, n) => work('readonly', async (S) => {
        const [end, reps, rows] = await Promise.all([last(S.blocks, of(p)), got(S.reps.getAll(of(p))), got(S.parts.getAll(of(p)))]), late = reps.flat(), need = 2 * Math.ceil((n - late.length) / BLOCK);     // (some are not full)
        const blocks = end && need > 0 ? await got(S.blocks.getAll(Range.bound([p, Math.max(0, end[1] + 1 - need)], [p, []]))) : [];
        const parts = partsOf(rows);
        return { ...shape(parts, [...blocks.flat(), ...late].slice(-n)), acts: parts.acts || {}, singles: reps.length };
      }),
      // single repetitions into blocks (not the ones of the last minutes: another tab may still be writing them; nor what can still be taken out)
      tidy: (p, now) => work('readwrite', async (S) => {
        const acts = (await got(S.parts.getAll(of(p, 'acts')))).map(r => parseInt(r[1], 10)), range = Range.bound([p], [p, Math.min(now - SETTLED, ...acts)]), keys = await got(S.reps.getAllKeys(range)), rows = await got(S.reps.getAll(range)), end = await last(S.blocks, of(p));
        for (let i = 0; i < rows.length; i += BLOCK) S.blocks.put(rows.slice(i, i + BLOCK).flat(), [p, (end ? end[1] + 1 : 0) + i / BLOCK]);
        for (const k of keys) S.reps.delete(k);
        return rows.length;
      }),
      close() { if (db) db.close(); db = null; },
    };
  }
  const row = r => r.slice(0, 4).join('|');
  /** in a list of repetitions: `rows` in place of `was` (either may be empty), else where their time puts them */
  function swap(reps, was, rows) {
    let at = -1;
    for (const r of was) { const k = row(r); let i = reps.length - 1; while (i >= 0 && row(reps[i]) !== k) i--; if (i >= 0) { reps.splice(i, 1); at = at < 0 ? i : Math.min(at, i); } }
    if (at < 0 && rows.length) { at = reps.length; while (at && reps[at - 1][0] > rows[0][0]) at--; }
    if (rows.length) reps.splice(at, 0, ...rows);
  }
  return { NAME, SINGLES, open, edit, when, plain, swap, row };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { BigStore };
