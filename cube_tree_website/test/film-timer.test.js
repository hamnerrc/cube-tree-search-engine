// The solves of a film beside a timer's list: by the cube, by the clock, and none where nothing fits.
'use strict';
const assert = require('assert'), { FilmTimer: T } = require('../js/film-timer.js');
const times = [9.1, 8.2, 11.5, 11.2, 9.9], T0 = 1.7e12; let t = 4000; const film = times.map((s, i) => { const begin = t; t += s * 1000 + 25000; return { state: `s${i}`, begin, end: begin + s * 1000 }; });
for (const by of ['begin', 'end']) {
  const list = film.map((x, i) => ({ state: x.state, time: times[i], date: Math.floor((T0 + x[by]) / 1000) * 1000 }));
  assert.deepStrictEqual(T.match(film, list).of, [0, 1, 2, 3, 4]);
  // the third scrambled wrong, the fourth not found in the film
  const wrong = film.map((x, i) => (i === 2 ? { ...x, state: 'other' } : x)).filter((_, i) => i !== 3), r = T.match(wrong, list);
  assert.deepStrictEqual(r.of, [0, 1, 2, -1, 3]); assert.deepStrictEqual(r.same, [true, true, false, false, true]); assert.ok(Math.abs(r.at[3] - film[3].end) < 1500, `${by}: ${r.at[3]} ${film[3].end}`);
  // no cube of the list at all: by the clock and the times
  assert.deepStrictEqual(T.match(film.map(x => ({ ...x, state: `n${x.state}` })), list).of, [0, 1, 2, 3, 4]);
  // another day's list
  assert.deepStrictEqual(T.match(film.slice(0, 2), [{ state: 'q', time: 30, date: T0 }, { state: 'r', time: 31, date: T0 + 9e5 }]).of, [-1, -1]);
}
// a copied list, without a clock: by the order between those that are known; not where the numbers differ or the times do
{ const at = (state, k, time = 10) => ({ state, begin: 60000 * k, end: 60000 * k + 1000 * time }), list = [...'abcde'].map(state => ({ state, time: 10.2 }));
  assert.deepStrictEqual(T.match([at('a', 0), at('?', 1), at('c', 2), at('d', 3), at('!', 4)], list).of, [0, 1, 2, 3, 4]); assert.deepStrictEqual(T.match([at('?', 1), at('a', 0), at('c', 2)], list).of, [1, 0, 2, -1, -1]);
  assert.deepStrictEqual(T.match([at('a', 0), at('?', 1), at('d', 3)], list).of, [0, -1, -1, 2, -1]); assert.deepStrictEqual(T.match([at('a', 0), at('?', 1, 14), at('c', 2)], list).of, [0, -1, 2, -1, -1]); }
assert.deepStrictEqual(T.match([], [{ state: 'q', time: 3, date: T0 }]), { of: [-1], same: [false], at: [null] });
assert.deepStrictEqual(T.match(film, []).of, []);
// a list of years, of which the film has five; with the cubes read, and with none of them: by clock and times, never two by chance
{ const all = Array.from({ length: 4000 }, (_, i) => ({ state: `y${i}`, time: 8 + (i * 7919 % 400) / 100, date: T0 - 9e8 + i * 4e4 })), here = film.map((x, i) => ({ state: x.state, time: times[i], date: T0 + x.begin })), list = [...all.slice(0, 2000), ...here, ...all.slice(2000)];
  assert.deepStrictEqual(T.match(film, list).of.map((v, j) => [v, j]).filter(x => x[0] >= 0), film.map((_, i) => [i, 2000 + i])); const t1 = Date.now(), blind = T.match(film.slice(0, 2).map(x => ({ ...x, state: 'no' })), all); assert.ok(blind.of.every(v => v < 0)); assert.ok(Date.now() - t1 < 1500, `${Date.now() - t1} ms`); }
console.log('film-timer passes');
