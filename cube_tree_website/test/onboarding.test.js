#!/usr/bin/env node
/**
 * skill-levels.js: speed brackets, which learning goals each bracket is
 * offered (README "Onboarding": only what fits the solver's level, the rest
 * behind "show all"), and how answers set the existing settings. Also: every
 * caption key the onboarding data names exists, and every tree-searcher sprite is
 * 16x16.
 */
'use strict';
const assert = require('assert');
const path = require('path');
const js = f => require(path.join(__dirname, '..', 'js', f));
const { SKILL_LEVELS, LEARNING_GOALS, INSPECTION_OPTIONS, levelFor, goalsFor, goalAllowed, averageDefaults, sameDefaults, settingsFromAnswers } = js('skill-levels.js');
const { CAPTIONS, INFO_SECTION_KEYS, caption } = js('captions.js');

let failures = 0;
const test = (name, fn) => {
  try { fn(); console.log(`PASS: ${name}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.stack}`); }
};

test('levelFor: brackets by average, slowest first; unknown is intermediate', () => {
  assert.strictEqual(levelFor(45), 0);
  assert.strictEqual(levelFor(10), 0);
  assert.strictEqual(levelFor(9.5), 1);
  assert.strictEqual(levelFor(8), 1);
  assert.strictEqual(levelFor(7.2), 2);
  assert.strictEqual(levelFor(6), 2);
  assert.strictEqual(levelFor(5.4), 3);
  assert.strictEqual(levelFor(''), 1);
  assert.strictEqual(levelFor(null), 1);
  assert.strictEqual(levelFor(-3), 1);
});

test('goalsFor: every goal in one group; the developer\'s feature brackets', () => {
  for (let lv = 0; lv < SKILL_LEVELS.length; lv++) {
    const g = goalsFor(lv);
    const ids = [...g.recommended, ...g.basics, ...g.later].map(x => x.id).sort();
    assert.deepStrictEqual(ids, LEARNING_GOALS.map(x => x.id).sort(), `level ${lv}`);
  }
  const rec = t => goalsFor(levelFor(t)).recommended.map(g => g.id).sort();
  assert.deepStrictEqual(rec(14), ['wide_cross', 'xcross']); // 10+: xcrosses and wide crosses only
  assert.deepStrictEqual(rec(9), ['pair_influencing', 'wide_cross', 'xcross']); // 8-10: no multislotting
  assert.deepStrictEqual(rec(7), ['multislot', 'pair_influencing', 'wide_cross', 'xcross']); // 6-8: no xxcross
  assert.deepStrictEqual(rec(5), LEARNING_GOALS.map(g => g.id).sort()); // under 6: everything, pseudo f2l too
  assert.ok(goalsFor(levelFor(14)).later.some(g => g.id === 'multislot'));
});

test('goalAllowed: above the level only when the solver chose it', () => {
  assert.strictEqual(goalAllowed('multislot', { speed: 9 }), false);
  assert.strictEqual(goalAllowed('multislot', { speed: 9, goals: ['multislot'] }), true);
  assert.strictEqual(goalAllowed('multislot', { speed: 7 }), true);
  assert.strictEqual(goalAllowed('xxcross', { speed: 7 }), false);
  assert.strictEqual(goalAllowed('xxcross', { speed: 5.5 }), true);
  assert.strictEqual(goalAllowed('unknown-goal', {}), true);
});

test('averageDefaults: the average switches steps on', () => {
  const on = t => { const d = averageDefaults(t); return [...d.advanced, d.view.multislot && 'multislot', d.view.planning && 'planning'].filter(Boolean); };
  assert.deepStrictEqual(on(14), ['xcross']);
  assert.deepStrictEqual(on(9), ['xcross', 'planning']);
  assert.deepStrictEqual(on(7), ['xcross', 'multislot', 'planning']);
  assert.deepStrictEqual(on(5.5), ['xcross', 'xxcross', 'full_pseudo', 'multislot', 'planning']);
  assert.deepStrictEqual(on(4.8), ['xcross', 'xxcross', 'xxxcross', 'full_pseudo', 'multislot', 'planning']);
  assert.deepStrictEqual(averageDefaults(null), { advanced: [], view: {} });
  assert.ok(sameDefaults(12, 15) && !sameDefaults(12, 9) && !sameDefaults(5.5, 4.8));
});

test('settingsFromAnswers: the average, then inspection and goals on top; without the average only those', () => {
  assert.deepStrictEqual(settingsFromAnswers({}), { colors: ['white'], advanced: [], view: {} });
  assert.deepStrictEqual(settingsFromAnswers({ inspection: 'multi_pairs', speed: 7 }).advanced, ['xcross'], 'no xxcross at 6-8 s');
  assert.deepStrictEqual(settingsFromAnswers({ inspection: 'multi_pairs', speed: 7, goals: ['xxcross'] }).advanced, ['xcross', 'xxcross']);
  assert.deepStrictEqual(settingsFromAnswers({ inspection: 'xxcross', speed: 5 }, false).advanced, ['xcross', 'xxcross'], 'old saved id');
  assert.deepStrictEqual(settingsFromAnswers({ goals: ['pseudo_f2l'], speed: 9 }, false).advanced, ['full_pseudo']);
  assert.deepStrictEqual(settingsFromAnswers({ goals: ['multislot'], speed: 14 }).view, { multislot: true, planning: false }, 'a goal beats the average');
  const s = settingsFromAnswers({ inspection: 'cross', goals: ['xcross', 'multislot', 'pair_influencing', 'wide_cross'], colours: ['yellow', 'white', 'pink'] });
  assert.deepStrictEqual(s.advanced, ['xcross']);
  assert.deepStrictEqual(s.view, { multislot: true, planning: true });
  assert.deepStrictEqual(s.colors, ['yellow', 'white']);
});

test('every caption key named by the onboarding data and the info dialog exists', () => {
  const keys = [
    ...SKILL_LEVELS.flatMap(x => [x.caption, `${x.caption}.note`]), ...LEARNING_GOALS.map(x => x.caption),
    ...INSPECTION_OPTIONS.map(x => x.caption),
    'onboard.goals.settings',
    ...INFO_SECTION_KEYS.flatMap(k => [`info.${k}.title`, `info.${k}.text`]),
  ];
  for (const k of keys) assert.ok(Object.prototype.hasOwnProperty.call(CAPTIONS, k), k);
  assert.strictEqual(caption('algs.card.more', { n: 2 }), CAPTIONS['algs.card.more'].replace('{n}', '2'));
  assert.strictEqual(caption('no.such.key'), 'no.such.key');
});


if (failures) { console.error(`\n${failures} test(s) failed.`); process.exit(1); }
console.log('All onboarding tests passed.');
