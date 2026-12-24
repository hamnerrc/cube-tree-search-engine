#!/usr/bin/env node
/**
 * suggest.js: the best of the list first, in the list's order, never two that are nearly the same; nothing above
 * the solver's level unless chosen; the look-ahead's best is always among them. And the move counts.
 */
'use strict';
const assert = require('assert');
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
for (const f of ['script.js', 'facelet-cube.js', 'skill-levels.js']) Object.assign(global, require(js(f)));
const { searcherPicks, eachKind, pickFamily, countMoves } = require(js('suggest.js'));
const { Pace } = require(js('pace.js'));

let failures = 0;
const test = (name, fn) => {
  try { fn(); console.log(`PASS: ${name}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.stack}`); }
};
const row = (coreAlg, tpp, extra = {}) => ({ coreAlg, tpp, targetNodeId: 'N5', rotation: '', corners: ['FR'], ...extra });
const algs = p => p.map(x => x.r.coreAlg);

test('the first three of different families, in the order of the list', () => {
  const list = [row("R U R' U' R U R'", 1.00), row("U R U R' U' R U R'", 1.01), row("F R' F' R", 1.04), row("U2 F R' F' R", 1.05), row("L' U L", 1.30), row("L' U' L", 1.31)];
  assert.deepStrictEqual(algs(searcherPicks(list, { answers: { speed: 7 } })), ["R U R' U' R U R'", "F R' F' R", "L' U L"]);
  assert.strictEqual(searcherPicks(list, { answers: { speed: 7 } }, 10).length, 4, 'more: every family once');
  assert.strictEqual(searcherPicks(list, {}, 1).length, 1);
});

test('one step written in other ways is one family', () => {
  const same = [["R U R'", "y F U F'"], ["r U r'", "L x U x' L'"], ["U R U' R'", "R U' R'"]];
  for (const [a, b] of same) assert.strictEqual(pickFamily(row(a, 1)), pickFamily(row(b, 1)), `${a} = ${b}`);
  assert.notStrictEqual(pickFamily(row("R U R'", 1)), pickFamily(row("R U' R'", 1)));
  assert.notStrictEqual(pickFamily(row("R U R'", 1)), pickFamily(row("R U R'", 1, { targetNodeId: 'N6' })));
  // first steps: a D turn or a y moved about is the same step
  const root = (a, rotation) => pickFamily(row(a, 1, { rotation, corners: [] }), true);
  assert.strictEqual(root("U' R' F R' D L D", 'z2 y'), root("D' R' F R' D L D2", 'z2'));
  assert.strictEqual(root("U' R' F R' D L D", 'z2 y'), root("U' R' F R' D L U D", 'z2 y'));
  assert.strictEqual(root("R F D", ''), root("F L D", 'y'));
  assert.notStrictEqual(root("R F D", ''), root("R F' D", ''));
});

test('no multislot pick above the level unless chosen; the best of the list always', () => {
  const list = [row("R U R'", 1.0), row("R U2 R' U' R U R'", 1.01, { multislot: true, corners: ['FR', 'BR'] }), row("L' U' L", 1.02)];
  assert.deepStrictEqual(algs(searcherPicks(list, { answers: { speed: 9 } })), ["R U R'", "L' U' L"]);
  assert.strictEqual(searcherPicks(list, { answers: { speed: 9, goals: ['multislot'] } }).length, 3);
});

test('empty and non-finite lists give no picks', () => {
  assert.deepStrictEqual(searcherPicks([], {}), []);
  assert.deepStrictEqual(searcherPicks([row('R', Infinity)], {}), []);
});

test('move counts: STM, HTM (a slice is two), ETM (rotations count)', () => {
  assert.deepStrictEqual(['stm', 'htm', 'etm'].map(m => countMoves("y R U2 M' r x' S2", m)), [5, 7, 7]);
  assert.strictEqual(countMoves(''), 0);
});

test('whose times: the own average, the OH average for OH, a picked speed, the fastest', () => {
  assert.strictEqual(Pace.factorOf('fastest', { speed: 20 }, '2h'), 1);
  assert.ok(Math.abs(Pace.factorOf('own', { speed: 2 * Pace.FASTEST['2h'] }, '2h') - 2) < 1e-9);
  assert.ok(Math.abs(Pace.factorOf('own', { speed: 9.22, speedOh: 23.7 }, 'oh') - 3) < 1e-9);
  assert.ok(Math.abs(Pace.factorOf('own', { speed: 2 * Pace.FASTEST['2h'] }, 'oh') - 2) < 1e-9, 'no OH average: as slow as with two hands');
  assert.strictEqual(Pace.factorOf('own', {}, '2h'), 1);
  // other methods' algs are slower for the same hands; for who solves with one, their average has that in it already
  global.methodById = require('../js/methods.js').methodById; const who = {}; global.cubeProfiles = { active: () => who };
  const f = (method, of, pace = 'own') => { Object.assign(who, { answers: { speed: 9.06, method: { '2h': method } }, prefs: { pace } }); return +Pace.factor('2h', of).toFixed(3); };
  assert.deepStrictEqual([f('CFOP'), f('CFOP', { set: 'pll' }), f('CFOP', { set: 'cmll' }), f('CFOP', { set: 'zbll' }), f('CFOP', { method: 'Roux' })], [2, 2, 2.4, 2.2, 2.4]);
  assert.deepStrictEqual([f('Roux'), f('Roux', { set: 'cmll', method: 'Roux' }), f('Roux', { set: 'pll' }), f('ZB', { method: 'ZB' }), f('Roux', { set: 'cmll' }, 'fastest')], [2, 2, 1.667, 2, 1.2]);
  assert.strictEqual(+Pace.factor('oh', { set: 'eolr' }).toFixed(2), 1.1);
  assert.deepStrictEqual(['zbll', 'pll', 'cmll'].map(s => Pace.among(s, '2hm')).concat(Pace.among('zbll', 'oh')), [1.1, 1, 1, 1]); delete global.cubeProfiles; delete global.methodById;
  assert.ok(Pace.factorOf('10', {}, '2h') > 2);
});

test('every kind of step is among those shown', () => {
  const m = (id, step, proven) => ({ id, step, proven }), ids = l => l.map(x => x.id).join('');
  const rows = [m('a', 'xx'), m('b', 'xx'), m('c', 'xx'), m('d', 'x'), m('e', 'x'), m('f', 'cross')];
  assert.strictEqual(ids(eachKind(rows.slice(0, 4), rows, 4)), 'abdf');
  assert.strictEqual(ids(eachKind(rows.slice(0, 3), rows, 3)), 'adf');
  assert.strictEqual(ids(eachKind(rows.slice(0, 3), rows, 5)), 'abcdf', 'room left: nothing goes');
  assert.strictEqual(ids(eachKind(rows.slice(0, 2), rows, 2)), 'ad', 'more kinds than rows: the best ones');
  const sure = [m('a', 'x'), m('b', 'x'), m('c', 'x', true), m('d', 'cross')];
  assert.strictEqual(ids(eachKind(sure.slice(0, 3), sure, 3)), 'acd', 'what is proven stays');
  assert.strictEqual(ids(eachKind(rows.slice(0, 2), rows.slice(0, 3), 4)), 'ab', 'one kind: as it was');
});

if (failures) { console.error(`\n${failures} test(s) failed.`); process.exit(1); }
console.log('All suggest tests passed.');
