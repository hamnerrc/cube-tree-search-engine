// Solves out of a film: the tables of video files, and what the reader found written as solves that work on the cube.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const { FilmVideo } = require('../js/film-video.js'), { FilmSolves } = require('../js/film-solves.js'), { FilmRead } = require('../js/film-read.js'), { applyAlgorithm, SOLVED_FACELETS } = require('../js/facelet-cube.js');
const file = (f) => { const b = fs.readFileSync(at(f)); return { size: b.length, slice: (x, y) => ({ arrayBuffer: async () => { const p = b.subarray(x, y); return p.buffer.slice(p.byteOffset, p.byteOffset + p.length); } }) }; };
(async () => {
  for (const [name, turned] of [['plain', 0], ['parts', 0], ['upright', 1]]) {
    const v = await FilmVideo.open(file(`film-clips/${name}.mp4`)), t = v.samples.map(s => s.t).sort((a, b) => a - b);
    assert.match(v.codec, /^avc1\.[0-9a-f]{6}$/, name); assert.deepStrictEqual([v.width, v.height, v.turned, t.length], [96, 64, turned, 40], name); assert.ok(v.samples[0].key && v.samples.filter(s => s.key).length >= 3 && v.samples.filter(s => s.key).length < 10);
    t.forEach((x, i) => assert.ok(Math.abs(x - i * 1e6 / 30) < 1000, `${name}: picture ${i} at ${x}`)); const size = fs.statSync(at(`film-clips/${name}.mp4`)).size; assert.ok(v.samples.every(s => s.size > 0 && s.at > 0 && s.at + s.size <= size));
  }
  for (const f of ['film.test.js', 'film-readings.json']) assert.strictEqual(await FilmVideo.open(file(f)), null, f);
  // the solves
  const model = JSON.parse(fs.readFileSync(at('../data/film-write.json'), 'utf8')), list = JSON.parse(fs.readFileSync(at('film-readings.json'), 'utf8')), { solves, unread } = FilmSolves.of(list, { model, group: 'Film', date: 1000 });
  assert.deepStrictEqual(unread, [210000]); assert.deepStrictEqual(solves.map(s => s.title), ['Film 1', 'Film 2', 'Film 3']); assert.deepStrictEqual(solves.map(s => !!s.film.unsure), [false, true, true]);
  for (const s of solves) {
    const lines = s.text.split('\n'), end = applyAlgorithm(applyAlgorithm(SOLVED_FACELETS, s.scramble), lines.map(l => l.replace(/\/\/.*/, '')).join(' ').replace(/\s+/g, ' ').trim());
    assert.ok([0, 1, 2, 3, 4, 5].every(k => new Set(end.slice(9 * k, 9 * k + 9)).size === 1), s.title); assert.strictEqual(s.method, 'CFOP'); assert.strictEqual(lines.filter(l => !/inspection/.test(l)).length, s.film.at.length);
    const t = s.film.at.flat(); assert.ok(t.every((x, i) => !i || x >= t[i - 1]), 'in order'); assert.ok(Math.abs(t[t.length - 1] / 1000 - s.result) < 0.02); assert.strictEqual(s.t, 1000 + s.film.from);
  }
  // a cube read wrong is found again by the turns: pictures of all sides along a solve, the start first taken for another cube
  const { P, SOLVED } = FilmRead, turned = (f, m) => f.map((_, i) => f[P[m][i]]), path_ = [0, 5, 9, 13, 2, 16, 7, 4, 10, 1, 14, 8].map((m, i) => [2 + 3 * i, m]), T = 40; let f = Array.from(SOLVED); for (const m of [3, 7, 12, 1, 17, 9, 4]) f = turned(f, m);
  const start = f, e = { T, w: new Float64Array(6 * T).fill(1), L: new Float64Array(324 * T) }; let i = 0;
  for (let k = 0; k < T; k++) { while (i < path_.length && path_[i][0] <= k) f = turned(f, path_[i++][1]); for (let x = 0; x < 54; x++) for (let c = 0; c < 6; c++) e.L[k * 324 + x * 6 + c] = c === f[x] ? -0.1 : -3; }
  let other = start; for (const m of [3, 0, 5, 2]) other = turned(other, m);
  const A = new Float64Array(324); for (let x = 0; x < 54; x++) for (let c = 0; c < 6; c++) A[x * 6 + c] = c === other[x] ? 0 : -5;
  assert.notDeepStrictEqual(Array.from(FilmRead.cubes(A, 5).Z[0]), start); assert.deepStrictEqual(Array.from(FilmRead.retrace(e, A, path_).Z[0]), start);
  console.log('film passes');
})().catch((x) => { console.error(x); process.exit(1); });
