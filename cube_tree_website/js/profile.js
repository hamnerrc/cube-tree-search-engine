/**
 * Local profiles ("sign-in" without a server).
 */
'use strict';

const PROFILE_STORE_KEY = 'cubetree.profiles';
const PROFILE_STORE_VERSION = 1;
const LEGACY_PROFILE_KEYS = ['cubetree.criteria', 'cubetree.view', 'cubetree.session'];
// everything kept for a profile beside it; the scrambles open now (session) stay on their device
const EXPORTED_PROFILE_KEYS = ['cubetree.criteria', 'cubetree.view', 'cubetree.hand', 'cubetree_algs_view', 'cubetree.history', 'cubetree.gone', 'cubetree.drill', 'cubetree.train'];
// keys from before the rename, moved over once
const OLD_KEY_NAMES = { 'cubecrit_search_criteria': 'cubetree.criteria', 'cubecrit_view_prefs': 'cubetree.view', 'cubecrit_session_state': 'cubetree.session' };
const PROFILE_DEFAULT_PREFS = { theme: 'light', animSpeed: 1, ghost: true, metric: 'stm', pace: 'own', stickers: 'usual', plastic: 'black' };

function memoryStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

function defaultProfileStorage() {
  try {
    if (typeof localStorage !== 'undefined') {
      const probe = '__cubetree_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch (err) { /* blocked: fall through */ }
  return memoryStorage();
}

// A link with someone's solves (solve-share.js): the page opens with a solver of its own that lives in memory only. Nothing of the profiles kept
// here is read or changed.
const SHARED_VIEW = typeof window !== 'undefined' && typeof location !== 'undefined' && String(location.hash || '').startsWith('#share=');
const siteStorage = SHARED_VIEW ? memoryStorage() : defaultProfileStorage();

function newProfileId() {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function decodeProfileCode(code) {
  const text = String(code || '').trim();
  const json = typeof Buffer !== 'undefined'
    ? Buffer.from(text, 'base64').toString('utf8')
    : decodeURIComponent(escape(atob(text)));
  return JSON.parse(json);
}

function createProfileStore(storage = defaultProfileStorage()) {
  const safeGet = (k) => { try { return storage.getItem(k); } catch (err) { return null; } };
  const safeSet = (k, v) => { try { storage.setItem(k, v); return true; } catch (err) { return false; } };
  const safeRemove = (k) => { try { storage.removeItem(k); } catch (err) { /* ignore */ } };

  function migrateOldKeys() {
    let ids = [];
    try { ids = Object.keys((JSON.parse(safeGet(PROFILE_STORE_KEY) || 'null') || {}).profiles || {}); } catch (err) { ids = []; }
    for (const [oldBase, newBase] of Object.entries(OLD_KEY_NAMES)) {
      for (const suffix of ['', ...ids.map(id => `:${id}`)]) {
        const v = safeGet(oldBase + suffix);
        if (v === null) continue;
        if (safeGet(newBase + suffix) === null) safeSet(newBase + suffix, v);
        safeRemove(oldBase + suffix);
      }
    }
  }
  migrateOldKeys();

  function load() {
    let state = null;
    try { state = JSON.parse(safeGet(PROFILE_STORE_KEY) || 'null'); } catch (err) { state = null; }
    if (!state || typeof state !== 'object' || !state.profiles) state = { version: PROFILE_STORE_VERSION, activeId: null, profiles: {} };
    if (state.activeId && !state.profiles[state.activeId]) state.activeId = null;
    for (const p of Object.values(state.profiles)) {
      if (p && p.searcher === undefined && p.avatar !== undefined) { p.searcher = p.avatar; delete p.avatar; }
    }
    return state;
  }
  function save(state) { safeSet(PROFILE_STORE_KEY, JSON.stringify(state)); }

  // (main: [alg, ...] per case; a profile from before had one alg, as text)
  const mainsOf = m => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [k, (Array.isArray(v) ? v : [v]).filter(x => typeof x === 'string' && x)]).filter(x => x[1].length));
  // (oneHand: the algs of a case where they are others with one hand; empty: none. The rest is the same for both)
  const listsOf = m => Object.fromEntries(Object.entries(m || {}).filter(x => Array.isArray(x[1])).map(([k, v]) => [k, v.filter(x => typeof x === 'string' && x)]));
  const oneHanded = () => typeof Hand !== 'undefined' && Hand.get() === 'oh';
  function inUse(a, oh = oneHanded()) { if (!oh) return a; const main = { ...a.main, ...a.oneHand }; for (const c of Object.keys(main)) if (!main[c].length) delete main[c]; return { ...a, main }; }
  const algsOf = (p) => { const a = (p && p.algs) || {}; return { main: mainsOf(a.main), oneHand: listsOf(a.oneHand), known: { ...a.known }, learning: { ...a.learning }, perAlg: { ...a.perAlg }, own: { ...a.own } }; };
  // Marks belong to algs, apart from which of them the solver uses; a case has the best mark of the algs they use for it. perAlg[case] is there once
  // its algs differ: { alg: mark }. Without it the mark of the case is that of the algs in use.
  const markOfCase = (a, c) => (a.learning[c] ? 'learning' : a.known[c] ? 'known' : '');
  const bestMark = l => (l.includes('known') ? 'known' : l.includes('learning') ? 'learning' : '');
  function markCase(a, c, mark) { delete a.known[c]; delete a.learning[c]; if (mark === 'known' || mark === 'learning') a[mark][c] = true; }
  function spell(a, c, used) { const m = markOfCase(a, c); if (!a.perAlg[c] && m && used.length) a.perAlg[c] = Object.fromEntries(used.map(x => [x, m])); }
  function markAlgs(a, c, algs, mark) {
    const m = { ...a.perAlg[c] };
    for (const x of algs) if (mark === 'known' || mark === 'learning') m[x] = mark; else delete m[x];
    if (Object.keys(m).length) a.perAlg[c] = m; else delete a.perAlg[c];
    return m;
  }
  // (cases: when each was changed last is kept, for two copies of a profile put together: profile-copy.js)
  function editAlgs(id, cases, f) {
    const s = load(), p = s.profiles[id];
    if (!p) return null;
    p.algs = algsOf(p);
    f(p.algs);
    stamp(p, [].concat(cases).map(c => `alg:${c}`));
    save(s);
    return p.algs;
  }

  const scoped = (base, id) => `${base}:${id}`;
  function stamp(p, what) { const now = Date.now(); p.at = { ...p.at }; for (const k of what) p.at[k] = now; }

  let now = { text: undefined, p: null };
  const store = {
    storage,
    load,
    list() {
      return Object.values(load().profiles).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    },
    // (read many times while a page draws: parsed again only when it has changed. To read, not to write)
    active() {
      const text = safeGet(PROFILE_STORE_KEY);
      if (text !== now.text) { const s = load(); now = { text, p: s.activeId ? s.profiles[s.activeId] : null }; }
      return now.p;
    },
    get(id) { return load().profiles[id] || null; },
    create(fields = {}) {
      const s = load();
      const first = !Object.keys(s.profiles).length;
      const id = newProfileId();
      const profile = {
        id,
        uid: id,     // the same on every device it is copied to
        name: String(fields.name || 'cuber').slice(0, 24),
        searcher: fields.searcher || 0,
        createdAt: Date.now(),
        onboarded: !!fields.onboarded,
        answers: { ...(fields.answers || {}) },
        prefs: { ...PROFILE_DEFAULT_PREFS, ...(fields.prefs || {}) },
        algs: algsOf(null),
      };
      s.profiles[id] = profile;
      s.activeId = id;
      save(s);
      if (first) {
        for (const k of LEGACY_PROFILE_KEYS) {
          const v = safeGet(k);
          if (v !== null && safeGet(scoped(k, id)) === null) safeSet(scoped(k, id), v);
        }
      }
      return profile;
    },
    update(id, patch = {}) {
      const s = load();
      const p = s.profiles[id];
      if (!p) return null;
      const next = { ...p, ...patch };
      if (patch.answers) next.answers = { ...p.answers, ...patch.answers };
      if (patch.prefs) next.prefs = { ...p.prefs, ...patch.prefs };
      next.id = id;
      stamp(next, ['answers', 'prefs'].flatMap(k => Object.keys(patch[k] || {}).filter(x => JSON.stringify(patch[k][x]) !== JSON.stringify((p[k] || {})[x])).map(x => `${k}.${x}`)));
      s.profiles[id] = next;
      save(s);
      return next;
    },
    signIn(id) {
      const s = load();
      if (!s.profiles[id]) return false;
      s.activeId = id;
      save(s);
      return true;
    },
    // main: the solver's algs of a case (one, or more for another angle or while undecided); known / learning: the marks of the cases; perAlg: of their algs; own: algs they added
    algs(id, hand) { return inUse(algsOf(load().profiles[id]), hand ? hand === 'oh' : undefined); },
    // on: the alg becomes one of theirs; off: it no longer is. What they know stays as it is
    setMainAlg(id, caseId, alg, on = true) {
      return editAlgs(id, caseId, (a) => {
        const oh = oneHanded(), was = inUse(a, oh).main[caseId] || [];
        spell(a, caseId, was);
        const l = was.filter(x => x !== alg);
        if (on) l.push(alg);
        // (with one hand the two-handed ones stay as they are; the same as those: nothing of its own)
        if (!oh) { if (l.length) a.main[caseId] = l; else delete a.main[caseId]; } else if (l.slice().sort().join() === (a.main[caseId] || []).slice().sort().join()) delete a.oneHand[caseId]; else a.oneHand[caseId] = l;
        if (l.length && a.perAlg[caseId]) markCase(a, caseId, bestMark(l.map(x => a.perAlg[caseId][x])));
      });
    },
    // mark: 'known', 'learning' or '' (neither), for the algs in use
    setMark(id, caseIds, mark) {
      return editAlgs(id, caseIds, (a) => {
        for (const c of [].concat(caseIds)) {
          if (a.perAlg[c]) { const l = inUse(a).main[c]; if (l) markAlgs(a, c, l, mark); else delete a.perAlg[c]; }
          markCase(a, c, mark);
        }
      });
    },
    // for one alg; used: the algs the mark of the case stands for so far
    setAlgMark(id, caseId, alg, mark, used = []) {
      return editAlgs(id, caseId, (a) => {
        const l = inUse(a).main[caseId]; spell(a, caseId, l || used);
        const m = markAlgs(a, caseId, [alg], mark);
        markCase(a, caseId, bestMark((l || Object.keys(m)).map(x => m[x])));
      });
    },
    setKnown(id, caseIds, on = true) { return store.setMark(id, caseIds, on ? 'known' : ''); },
    setOwnAlgs(id, caseId, list) {
      return editAlgs(id, caseId, (a) => { if (list && list.length) a.own[caseId] = list; else delete a.own[caseId]; });
    },
    // these cases as they stood in an earlier answer of algs()
    putAlgs(id, caseIds, was) {
      return editAlgs(id, caseIds, (a) => { for (const c of caseIds) for (const k of ['known', 'learning', 'main', 'oneHand', 'own', 'perAlg']) if (was[k] && was[k][c] !== undefined) a[k][c] = was[k][c]; else if (a[k]) delete a[k][c]; });
    },
    signOut() {
      const s = load();
      s.activeId = null;
      save(s);
    },
    remove(id) {
      const s = load();
      if (!s.profiles[id]) return false;
      delete s.profiles[id];
      if (s.activeId === id) s.activeId = null;
      save(s);
      for (const k of new Set([...LEGACY_PROFILE_KEYS, ...EXPORTED_PROFILE_KEYS])) safeRemove(scoped(k, id));
      return true;
    },
    key(base) {
      const s = load();
      return s.activeId ? scoped(base, s.activeId) : base;
    },
    // a profile with everything kept for it, as one object: { v, saved, profile, data: { key: its text } }
    bundle(id) {
      const p = load().profiles[id], data = {};
      if (!p) return null;
      for (const k of EXPORTED_PROFILE_KEYS) { const v = safeGet(scoped(k, id)); if (v !== null) data[k] = v; }
      const { id: _drop, ...profile } = p;
      return { v: PROFILE_STORE_VERSION, saved: Date.now(), profile: { ...profile, uid: p.uid || id }, data };
    },
    // a bundle as profile id, in place of what is there; without id: as a new profile, signed in. but: keys kept elsewhere (records.js)
    restore(obj, into = null, but = []) {
      if (!obj || !obj.profile || typeof obj.profile !== 'object') return null;
      const s = load(), id = into || newProfileId(), p = obj.profile, old = s.profiles[id];
      if (into && !old) return null;
      s.profiles[id] = {
        id,
        uid: String((old && old.uid) || p.uid || id).slice(0, 40),
        name: String(p.name || 'cuber').slice(0, 24),
        searcher: p.searcher || p.avatar || 0,
        createdAt: (old && old.createdAt) || Date.now(),
        onboarded: !!p.onboarded,
        answers: { ...(p.answers || {}) },
        prefs: { ...PROFILE_DEFAULT_PREFS, ...(p.prefs || {}) },
        algs: algsOf(p),
        at: Object.fromEntries(Object.entries(p.at || {}).filter(([, t]) => Number.isFinite(t))),
      };
      s.activeId = id;
      save(s);
      for (const k of EXPORTED_PROFILE_KEYS) {
        if (but.includes(k)) continue;
        const was = Object.keys(OLD_KEY_NAMES).find(o => OLD_KEY_NAMES[o] === k), v = obj.data && (typeof obj.data[k] === 'string' ? obj.data[k] : obj.data[was]);
        if (typeof v === 'string') { if (!safeSet(scoped(k, id), v)) return null; } else if (into) safeRemove(scoped(k, id));
      }
      return s.profiles[id];
    },
    // the code from before profile-copy.js, still read
    importCode(code) {
      let obj;
      try { obj = decodeProfileCode(code); } catch (err) { return null; }
      return store.restore(obj);
    },
  };
  return store;
}

const cubeProfiles = typeof window !== 'undefined' ? createProfileStore(siteStorage) : null;
if (SHARED_VIEW) cubeProfiles.create({ name: 'guest', onboarded: true });

function profileKey(base) {
  return cubeProfiles ? cubeProfiles.key(base) : base;
}

const PROFILE_THEMES = ['light', 'dark', 'system'];
const DARK_SYSTEM = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
const LEGACY_THEMES = { ink: 'dark', violet: 'dark', paper: 'light', mint: 'light' };

function applyProfileLook(profile) {
  if (typeof document === 'undefined') return;
  let theme = profile && profile.prefs && profile.prefs.theme;
  theme = LEGACY_THEMES[theme] || theme;
  if (!PROFILE_THEMES.includes(theme)) theme = PROFILE_THEMES[0];
  document.documentElement.dataset.look = simpleLook(profile) ? 'simple' : 'full';
  document.documentElement.dataset.themeChoice = theme;
  document.documentElement.dataset.theme = theme === 'system' ? (DARK_SYSTEM && DARK_SYSTEM.matches ? 'dark' : 'light') : theme;
}

// fewer numbers and a line about every step: for whoever averages 30 seconds or more, unless they chose otherwise
const SIMPLE_FROM = 30;
function simpleLook(profile) {
  const choice = profile && profile.prefs && profile.prefs.look, a = (profile && profile.answers) || {};
  if (choice === 'simple' || choice === 'full') return choice === 'simple';
  return Number(a.hands === 'oh' ? a.speedOh : a.speed) >= SIMPLE_FROM;
}

if (cubeProfiles) applyProfileLook(cubeProfiles.active());
if (DARK_SYSTEM && DARK_SYSTEM.addEventListener) DARK_SYSTEM.addEventListener('change', () => { applyProfileLook(cubeProfiles && cubeProfiles.active()); window.dispatchEvent(new Event('themechange')); });

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    createProfileStore, memoryStorage, profileKey, decodeProfileCode,
    simpleLook, SIMPLE_FROM, PROFILE_STORE_KEY, LEGACY_PROFILE_KEYS, PROFILE_DEFAULT_PREFS, PROFILE_THEMES,
  };
}
