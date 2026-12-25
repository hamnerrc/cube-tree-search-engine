// A stand-in for IndexedDB and localStorage, for the tests: as much of them as big-store.js uses.
//   fakeIDB(): { idb, Range, trip(f), revive(), steps }   f(step, what) is asked before every request and around every commit: 'quota' lets the write fail,
//   'crash' ends the visit there (nothing answers any more, what was not committed is gone); revive(): the next visit
//   fakeStorage(limit): one localStorage; .tab(f): how one tab sees it, f(key, value) hears what the other tabs write
'use strict';
const cmp = (a, b) => {
  const rank = x => (Array.isArray(x) ? 3 : typeof x === 'string' ? 2 : 1);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (!Array.isArray(a)) return a < b ? -1 : a > b ? 1 : 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; }
  return a.length - b.length;
};
const Range = { bound: (lower, upper) => ({ lower, upper }) }, inside = (r, k) => !r || (cmp(k, r.lower) >= 0 && cmp(k, r.upper) <= 0);
function fakeIDB() {
  const dbs = new Map(); let plan = null, dead = false, life = 0; const F = { steps: 0 };
  const step = (what) => { F.steps++; const x = plan && plan(F.steps, what); if (x === 'crash') { dead = true; } return x; };
  class Store {
    constructor() { this.rows = new Map(); this.sorted = null; this.path = null; }
    keys(byIndex) { if (!this.sorted) this.sorted = [...this.rows.values()].sort((a, b) => cmp(a.k, b.k)); return byIndex ? [...this.sorted].sort((a, b) => cmp(byIndex.map(p => a.v[p]), byIndex.map(p => b.v[p])) || cmp(a.k, b.k)).map(x => ({ key: byIndex.map(p => x.v[p]), x })) : this.sorted.map(x => ({ key: x.k, x })); }
  }
  class Tx {
    constructor(db, names, mode) { this.db = db; this.mode = mode; this.queue = []; this.undo = []; this.state = 'waiting'; this.life = life; this.error = null; db.line = db.line.then(() => this.run()); }
    objectStore(name) {
      const tx = this, S = tx.db.stores.get(name), ask = (what, f) => { if (tx.state === 'over') throw new Error('TransactionInactiveError'); const r = { onsuccess: null, onerror: null }; tx.queue.push({ r, f, what }); return r; };
      const write = (what, f) => ask(what, () => { if (tx.mode !== 'readwrite') throw new Error('ReadOnlyError'); return f(); }), change = (id, to) => { tx.undo.push([S, id, S.rows.get(id)]); if (to) S.rows.set(id, to); else S.rows.delete(id); S.sorted = null; };
      const view = path => ({
        getAll: range => ask('read', () => S.keys(path).filter(e => inside(range, e.key)).map(e => structuredClone(e.x.v))), getAllKeys: range => ask('read', () => S.keys(path).filter(e => inside(range, e.key)).map(e => e.x.k)),
        count: range => ask('read', () => S.keys(path).filter(e => inside(range, e.key)).length),
        openKeyCursor(range, way) {
          let l = null, i = 0; const r = ask('read', () => { l = S.keys(path).filter(e => inside(range, e.key)); if (way === 'prev') l.reverse(); return at(); });
          const at = () => (i < l.length ? { key: l[i].key, advance(n) { tx.queue.push({ r, what: 'read', f: () => { i += n; return at(); } }); } } : null);
          return r;
        },
      });
      return {
        ...view(null), index: () => view(S.path), get: k => ask('read', () => { const x = S.rows.get(JSON.stringify(k)); return x && structuredClone(x.v); }),
        put: (v, k) => { const copy = structuredClone(v); return write('put', () => { change(JSON.stringify(k), { k, v: copy }); }); },
        delete: k => write('delete', () => { if (Array.isArray(k)) { if (S.rows.has(JSON.stringify(k))) change(JSON.stringify(k), null); } else for (const e of S.keys(null)) if (inside(k, e.key)) change(JSON.stringify(e.x.k), null); }),
      };
    }
    abort() { if (this.state === 'over') return; for (const [S, id, was] of this.undo.reverse()) { if (was) S.rows.set(id, was); else S.rows.delete(id); S.sorted = null; } this.state = 'over'; if (!dead && this.onabort) setImmediate(() => this.onabort()); }
    async run() {
      if (this.life !== life || dead || this.state === 'over') { if (this.state !== 'over') { this.state = 'over'; } return; }
      this.state = 'active';
      for (;;) {
        if (!this.queue.length) { await new Promise(r => setImmediate(r)); if (!this.queue.length) break; }
        if (this.life !== life) return;
        const { r, f, what } = this.queue.shift(), x = step(what);
        if (dead) { this.abort(); return; }
        if (x === 'quota' && what === 'put') { this.error = Object.assign(new Error('full'), { name: 'QuotaExceededError' }); r.error = this.error; if (r.onerror) r.onerror(); this.abort(); return; }
        try { r.result = f(); } catch (e) { r.error = this.error = e; if (r.onerror) r.onerror(); this.abort(); return; }
        if (r.onsuccess) { r.onsuccess(); await null; await null; await null; }
        if (this.state === 'over') return;
      }
      step('commit'); if (dead) { this.abort(); return; }
      this.state = 'over'; step('committed');       // (written, but the page never hears of it)
      if (!dead && this.oncomplete) this.oncomplete();
      await null;
    }
    commit() { /* by itself */ }
  }
  const idb = {
    open(name) {
      const r = {}, mine = life;
      setImmediate(() => {
        if (dead || mine !== life) return;
        if (F.broken) { r.error = new Error('no'); if (r.onerror) r.onerror(); return; }
        let db = dbs.get(name); const fresh = !db;
        if (fresh) { db = { stores: new Map(), line: Promise.resolve() }; dbs.set(name, db); }
        r.result = { createObjectStore(s) { const S = new Store(); db.stores.set(s, S); return { createIndex(_, path) { S.path = path; } }; }, transaction: (names, mode) => new Tx(db, names, mode), close() {} };
        if (fresh) r.onupgradeneeded();
        r.onsuccess();
      });
      return r;
    },
  };
  return Object.assign(F, { idb, Range, trip(f) { plan = f; F.steps = 0; }, revive() { dead = false; life++; plan = null; F.steps = 0; for (const db of dbs.values()) db.line = Promise.resolve(); }, wipe() { dbs.clear(); }, get dead() { return dead; } });
}
function fakeStorage(limit = Infinity) {
  const map = new Map(), tabs = []; let size = 0;
  const one = (hear) => {
    const s = {
      getItem: k => (map.has(k) ? map.get(k) : null), key: i => [...map.keys()][i] || null, get length() { return map.size; },
      setItem(k, v) { v = String(v); const n = size - (map.has(k) ? map.get(k).length + k.length : 0) + v.length + k.length; if (n > S.limit) throw new Error('QuotaExceededError'); size = n; map.set(k, v); for (const t of tabs) if (t.s !== s && t.hear) t.hear(k, v); },
      removeItem(k) { if (map.has(k)) size -= map.get(k).length + k.length; map.delete(k); },
    };
    tabs.push({ s, hear }); return s;
  };
  const S = { limit, tab: one, map, get size() { return size; }, all: () => Object.fromEntries(map) };
  return S;
}
module.exports = { fakeIDB, fakeStorage };
