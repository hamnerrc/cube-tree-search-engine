/**
 * What a solver has chosen in Options, for every page: read and written where it is kept, and told to the page when it changes, here or in another
 * tab. The drawer is options-ui.js.
 *   the profile's prefs and answers, cubetree.criteria (cross colors and first steps, beside the scrambles), cubetree.view (the other steps, the sets)
 */
'use strict';

const STORAGE_KEY = 'cubetree.criteria', VIEW_PREFS_KEY = 'cubetree.view';
// always on, without a choice
const ALWAYS_ON_OPTIONS = ['cross_opt', 'pro_moves'];
const RETIRED_OPTIONS = ['simplified_pseudo', 'multislotting'];
const CRITERIA_VERSION = 4;
// where a profile's things are kept: profile.js
const siteStore = () => (typeof siteStorage !== 'undefined' ? siteStorage : localStorage);
const scopedKey = base => (typeof profileKey === 'function' ? profileKey(base) : base);

function normalizeCriteria(criteria) {
  const advanced = (criteria.advanced || []).filter(o => !RETIRED_OPTIONS.includes(o) && !ALWAYS_ON_OPTIONS.includes(o));
  const out = { ...criteria, advanced: [...advanced, ...ALWAYS_ON_OPTIONS] };
  const legacy = {};
  if ((criteria.advanced || []).includes('multislotting')) legacy.multislot = true;
  delete out.maxSolutions;
  delete out.timeLimit;
  delete out.searchConfig;
  delete out.lookaheadDepth;
  delete out.lookaheadBreadth;
  if (Object.keys(legacy).length) out.legacyView = legacy;
  return out;
}
function loadSearchCriteria() {
  const rawState = siteStore().getItem(scopedKey(STORAGE_KEY));
  return rawState ? normalizeCriteria(JSON.parse(rawState)) : null;
}

const SiteOptions = (() => {
  const LAST_SLOT = ['zbls', 'wv', 'sv', 'vls', 'hls', 'ols'], LAST_LAYER = ['coll', 'zbll', '1lll'];
  // what the pages are told about
  const PREFS = ['theme', 'look', 'stickers', 'plastic', 'animSpeed', 'pace', 'metric', 'stepNames', 'ghost', 'arrow', 'scrambleTricks', 'familiar', 'cancel', 'movePad', 'never', 'avoidM', 'measured'];
  const ANSWERS = ['speed', 'speedOh', 'hands', 'method', 'leftHanded', 'ohHand'];
  const VIEW = ['multislot', 'freePseudo', 'llSets', 'lsSets'];

  const profile = () => (typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null);
  const answers = () => (profile() || {}).answers || {};
  const prefs = () => ({ ...(typeof PROFILE_DEFAULT_PREFS !== 'undefined' ? PROFILE_DEFAULT_PREFS : {}), ...((profile() || {}).prefs || {}) });
  // what the answers of the setup switch on, for a profile nothing is saved for yet
  const asked = () => (typeof settingsFromAnswers === 'function' ? settingsFromAnswers(answers()) : { colors: ['white'], advanced: [], view: {} });
  const savedCriteria = () => { try { return loadSearchCriteria(); } catch (e) { return null; } };
  function criteria() {
    const c = savedCriteria(), first = c ? null : normalizeCriteria(asked());
    return { colors: c && c.colors && c.colors.length ? c.colors : c ? ['white'] : first.colors, advanced: (c || first).advanced };
  }

  function view() {
    let saved = null;
    try { saved = JSON.parse(siteStore().getItem(scopedKey(VIEW_PREFS_KEY)) || 'null'); } catch (e) { saved = null; }
    const v = { multislot: false, freePseudo: false, llSets: null, lsSets: null, ...(saved ? {} : asked().view), ...((savedCriteria() || {}).legacyView || {}), ...(saved || {}) };
    // keys saved by older versions
    for (const k of ['lookaheadDepth', 'lookaheadBreadth', 'noR2L2', 'pageSize', 'wideMoves', 'hideUnorthodox', 'hideAwkwardAlgs']) delete v[k];
    v.freePseudo = !!v.freePseudo;
    v.multislot = !!v.multislot;
    // (saved before the sets could be combined: one method)
    v.llSets = LAST_LAYER.filter(k => (Array.isArray(v.llSets) ? v.llSets.includes(k) : v.llMethod === k));
    // the last-slot sets: saved, else the setup answer, else WV and SV (plus ZBLS with ZBLL)
    if (!v.lsSets || typeof v.lsSets !== 'object') {
      const a = answers().lastSlot;
      v.lsSets = Object.fromEntries(LAST_SLOT.map(k => [k, Array.isArray(a) ? a.includes(k) : v.lastSlot === false ? false : (k === 'wv' || k === 'sv' || (k === 'zbls' && v.llSets.includes('zbll')))]));
    }
    v.lsSets = { ...v.lsSets, ...Object.fromEntries(LAST_SLOT.map(k => [k, !!v.lsSets[k]])) };
    delete v.llMethod;
    delete v.lastSlot;
    return v;
  }

  // ---- changes
  const put = (key, value) => { try { siteStore().setItem(scopedKey(key), JSON.stringify(value)); } catch (e) { /* blocked: not remembered */ } };
  function setPref(patch) { const p = profile(); if (p) cubeProfiles.update(p.id, { prefs: patch }); check(); }
  function setAnswer(patch) { const p = profile(); if (p) cubeProfiles.update(p.id, { answers: patch }); check(); }
  // (what stands beside them stays as another page or tab left it)
  function setCriteria(patch) { put(STORAGE_KEY, normalizeCriteria({ ...criteria(), ...savedCriteria(), ...patch, version: CRITERIA_VERSION })); check(); }
  function setView(patch) { put(VIEW_PREFS_KEY, { ...view(), ...patch }); check(); }

  function snapshot() {
    const p = prefs(), a = answers(), c = criteria(), v = view(), out = { profile: (profile() || {}).id };
    for (const k of PREFS) out[k] = p[k];
    for (const k of ANSWERS) out[k] = a[k];
    for (const k of VIEW) out[k] = v[k];
    out.colors = c.colors; out.advanced = c.advanced;
    try { out.hand = siteStore().getItem(scopedKey('cubetree.hand')); } catch (e) { out.hand = null; }
    for (const k of Object.keys(out)) out[k] = JSON.stringify(out[k]);
    return out;
  }
  let last = null;
  const listeners = [];
  /** compares what is kept with what the page knows, and tells the page what is different (a Set of the names above) */
  function check() {
    const now = snapshot(), what = new Set(Object.keys(now).filter(k => last && now[k] !== last[k]));
    last = now;
    if (!what.size) return;
    // another profile: the page starts again with it, but for the one where profiles are chosen
    if (typeof document !== 'undefined' && what.has('profile') && !document.getElementById('onboard')) { location.reload(); return; }
    if (typeof document !== 'undefined') onPage(what);
    listeners.forEach(f => f(what));
  }
  function onPage(what) {
    const root = document.documentElement.dataset, theme = root.theme, look = root.look;
    applyProfileLook(profile());
    if (root.look !== look) what.add('look');
    if (root.theme !== theme || what.has('stickers') || what.has('plastic')) window.dispatchEvent(new Event('themechange'));
    const any = (...l) => l.some(k => what.has(k));
    if (typeof Hand !== 'undefined') { if (what.has('hand')) Hand.reread(); if (any('leftHanded', 'ohHand', 'hands', 'method')) Hand.refresh(); }
    if (typeof Hands !== 'undefined' && what.has('measured')) Hands.refresh();
    if (typeof Moves !== 'undefined' && any('never', 'avoidM', 'measured')) Moves.refresh();
    if (typeof Pace !== 'undefined' && any('pace', 'speed', 'speedOh', 'measured')) Pace.refresh();
  }
  if (typeof document !== 'undefined') {
    last = snapshot();
    const shown = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', shown);
    window.addEventListener('pageshow', (e) => { if (e.persisted) shown(); });
    window.addEventListener('storage', (e) => { if (e.key === null || /^cubetree\.(profiles|criteria|view|hand)/.test(e.key)) shown(); });
  }

  return { LAST_SLOT, LAST_LAYER, profile, answers, prefs, criteria, view, setPref, setAnswer, setCriteria, setView, check, onChange: f => listeners.push(f) };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { STORAGE_KEY, VIEW_PREFS_KEY, ALWAYS_ON_OPTIONS, RETIRED_OPTIONS, CRITERIA_VERSION, siteStore, scopedKey, normalizeCriteria, loadSearchCriteria, SiteOptions };

// The page behind a tab is made ready while the pointer rests on it, where the browser can: the press only shows it.
(() => {
  if (typeof document === 'undefined' || !HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) return;
  const rules = document.createElement('script'); rules.type = 'speculationrules';
  rules.textContent = JSON.stringify({ prerender: [{ where: { selector_matches: '.tabs a:not([aria-current])' }, eagerness: 'moderate' }] }); document.head.append(rules);
})();
