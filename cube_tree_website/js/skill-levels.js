/**
 * Onboarding data: the speed brackets, the learning goals
 * each bracket should be offered, and how the answers set the solver's existing
 * settings.
 */
'use strict';

// Brackets by average solve time in seconds, slowest first: a time t falls in
// the first bracket with t >= minSeconds. Each has a note (captions.js
// `<caption>.note`) the onboarding shows with it.
const SKILL_LEVELS = [
  { id: 'building', minSeconds: 10, caption: 'level.building' },
  { id: 'intermediate', minSeconds: 8, caption: 'level.intermediate' },
  { id: 'advanced', minSeconds: 6, caption: 'level.advanced' },
  { id: 'professional', minSeconds: 0, caption: 'level.professional' },
];

// The averages setup offers: [the seconds kept, what it says]
const AVERAGE_RANGES = [[4.7, 'Sub-5'], [5.5, 'Sub-6'], [7, 'Sub-8'], [9, 'Sub-10'], [11, 'Sub-12'], [13.5, 'Sub-15'], [17.5, 'Sub-20'], [25, 'Sub-30'], [37, 'Sub-45'], [60, '45 or more']];

const LEARNING_GOALS = [
  { id: 'xcross', from: 0, to: 3, caption: 'goal.xcross', settings: { advanced: ['xcross'] } },
  { id: 'wide_cross', from: 0, to: 3, caption: 'goal.wide_cross', settings: {} },
  { id: 'pair_influencing', from: 1, to: 3, caption: 'goal.pair_influencing', settings: { view: { planning: true } } },
  { id: 'multislot', from: 2, to: 3, caption: 'goal.multislot', settings: { view: { multislot: true } } },
  { id: 'xxcross', from: 3, to: 3, caption: 'goal.xxcross', settings: { advanced: ['xcross', 'xxcross'] } },
  { id: 'pseudo_f2l', from: 3, to: 3, caption: 'goal.pseudo_f2l', settings: { advanced: ['full_pseudo'] } },
];

const INSPECTION_OPTIONS = [
  { id: 'cross', caption: 'inspection.cross', advanced: [] },
  { id: 'cross_pair', caption: 'inspection.cross_pair', advanced: [] },
  { id: 'pair_some_xcross', caption: 'inspection.pair_some_xcross', advanced: ['xcross'], aliases: ['xcross'] },
  { id: 'multi_pairs', caption: 'inspection.multi_pairs', advanced: ['xcross', 'xxcross'], aliases: ['xxcross'] },
];
const inspectionOption = id => INSPECTION_OPTIONS.find(o => o.id === id || (o.aliases || []).includes(id)) || INSPECTION_OPTIONS[0];
const ADVANCED_GOAL = { xcross: 'xcross', xxcross: 'xxcross', full_pseudo: 'pseudo_f2l' };

const CROSS_COLOURS = ['white', 'yellow', 'green', 'blue', 'red', 'orange'];

// what a solver knows for the last layer
const LAST_LAYER_OPTIONS = [
  { id: 'full', caption: 'lastlayer.full' },
  { id: 'coll', caption: 'lastlayer.coll' },
  { id: 'zbll', caption: 'lastlayer.zbll' },
  { id: '1lll', caption: 'lastlayer.1lll' },
];
const LL_SETS = ['coll', 'zbll', '1lll'];
const LAST_SLOT_OPTIONS = [
  { id: 'wv', caption: 'lastslot.wv' },
  { id: 'sv', caption: 'lastslot.sv' },
  { id: 'vls', caption: 'lastslot.vls' },
  { id: 'hls', caption: 'lastslot.hls' },
  { id: 'ols', caption: 'lastslot.ols' },
  { id: 'zbls', caption: 'lastslot.zbls' },
];
// (profiles from before the sets could be combined have one method: twolook, full, coll, zbll or 1lll)
function lastLayerKnown(answers) {
  const a = answers || {};
  if (Array.isArray(a.llKnown)) return LAST_LAYER_OPTIONS.map(o => o.id).filter(x => a.llKnown.includes(x));
  if (!a.lastLayer) return null;
  return a.lastLayer === 'twolook' ? [] : ['full', ...LL_SETS.filter(x => x === a.lastLayer)];
}

function levelFor(seconds) {
  const t = Number(seconds);
  if (!Number.isFinite(t) || t <= 0) return 1;
  const i = SKILL_LEVELS.findIndex(l => t >= l.minSeconds);
  return i < 0 ? SKILL_LEVELS.length - 1 : i;
}

function goalsFor(level) {
  const out = { recommended: [], basics: [], later: [] };
  for (const g of LEARNING_GOALS) {
    if (level >= g.from && level <= g.to) out.recommended.push(g);
    else if (level > g.to) out.basics.push(g);
    else out.later.push(g);
  }
  return out;
}

function goalAllowed(id, answers) {
  const a = answers || {};
  if ((a.goals || []).includes(id)) return true;
  const g = LEARNING_GOALS.find(x => x.id === id);
  if (!g) return true;
  return levelFor(a.speed) >= g.from;
}

// What the average switches on. 4 of 935 professional solves on reco.nz start with an XXXCross: only for the fastest.
const XXXCROSS_UNDER = 5;
function averageDefaults(seconds) {
  const t = Number(seconds);
  if (!Number.isFinite(t) || t <= 0) return { advanced: [], view: {} };
  const has = id => levelFor(t) >= LEARNING_GOALS.find(g => g.id === id).from;
  return {
    advanced: [has('xcross') && 'xcross', has('xxcross') && 'xxcross', t < XXXCROSS_UNDER && 'xxxcross', has('pseudo_f2l') && 'full_pseudo'].filter(Boolean),
    view: { multislot: has('multislot'), planning: has('pair_influencing') },
  };
}
const sameDefaults = (a, b) => JSON.stringify(averageDefaults(a)) === JSON.stringify(averageDefaults(b));

function settingsFromAnswers(answers, fromAverage = true) {
  const a = answers || {};
  const advanced = new Set(inspectionOption(a.inspection).advanced.filter(x => goalAllowed(ADVANCED_GOAL[x], a)));
  const base = fromAverage ? averageDefaults(a.speed) : { advanced: [], view: {} };
  for (const x of base.advanced) advanced.add(x);
  const view = { ...base.view };
  for (const id of a.goals || []) {
    const g = LEARNING_GOALS.find(x => x.id === id);
    if (!g) continue;
    for (const x of g.settings.advanced || []) advanced.add(x);
    Object.assign(view, g.settings.view || {});
  }
  const ll = lastLayerKnown(a);
  if (ll) view.llSets = LL_SETS.filter(x => ll.includes(x));
  if (Array.isArray(a.lastSlot)) view.lsSets = Object.fromEntries(LAST_SLOT_OPTIONS.map(o => [o.id, a.lastSlot.includes(o.id)]));
  const colors = (a.colours || []).filter(c => CROSS_COLOURS.includes(c));
  const order = ['xcross', 'xxcross', 'xxxcross', 'full_pseudo'];
  return {
    colors: colors.length ? colors : ['white'],
    advanced: order.filter(x => advanced.has(x)),
    view,
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SKILL_LEVELS, AVERAGE_RANGES, LEARNING_GOALS, INSPECTION_OPTIONS, CROSS_COLOURS, LAST_LAYER_OPTIONS, LAST_SLOT_OPTIONS, LL_SETS, lastLayerKnown,
    inspectionOption, levelFor, goalsFor, goalAllowed, averageDefaults, sameDefaults, settingsFromAnswers,
  };
}
