#!/usr/bin/env node
/**
 * Tests for paint-cube.js: cubes of which a part of the stickers is hidden, read back; what is filled in is forced, and nothing that is forced
 * is left out (against every way to put the hidden pieces back, tried one by one); a random cube that fits; every kind of impossible cube, with the
 * right piece named. Run: node test/paint-cube.test.js
 */
const assert = require('assert'), path = require('path');
const js = f => require(path.join(__dirname, '..', 'js', f));
const { PaintCube: P } = js('paint-cube.js'), { RandomStateScramble: S } = js('random-state-scramble.js'), C = js('facelet-cube.js');
let failures = 0, seed = 20261224;
const test = (name, fn) => { try { fn(); console.log(`PASS: ${name}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.message}`); } };
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = l => l[Math.floor(rand() * l.length)];
const cube = () => S.cubieToFacelets(S.randomCubie(rand)), all = [...Array(54).keys()].filter(i => i % 9 !== 4);
const some = (l, k) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k); };
const hide = (f, l) => { const a = [...f]; for (const i of l) a[i] = 'X'; return a.join(''); }, set = (f, i, c) => f.slice(0, i) + c + f.slice(i + 1);
// a cube that turns can reach: read as pieces by other code, swaps and turns added up
const swaps = p => p.reduce((n, a, i) => n + p.slice(i + 1).filter(b => b < a).length, 0) % 2, sum = l => l.reduce((a, b) => a + b, 0);
const reachable = (f) => { const c = S.faceletsToCubie(f); return new Set(c.cp).size === 8 && new Set(c.ep).size === 12 && sum(c.co) % 3 === 0 && sum(c.eo) % 2 === 0 && swaps(c.cp) === swaps(c.ep); };

test('the stickers of the places are those of the cube simulator', () => {
  for (let k = 0; k < 20; k++) { const f = cube(); assert.strictEqual(P.read(f).wrong, null); assert.ok(reachable(f)); }
  assert.strictEqual(new Set(P.PLACES.flat()).size, 48); assert.strictEqual(P.SOLVED, C.SOLVED_FACELETS);
  let f = C.SOLVED_FACELETS; for (let k = 0; k < 40; k++) { f = C.applyAlgorithm(f, pick(['U', 'R', 'F2', "D'", "L'", 'B'])); assert.strictEqual(P.read(f).wrong, null); }
});

test('hidden stickers read back: what is filled in is right, and up to 3 hidden ones always come back', () => {
  for (const k of [1, 2, 3, 5, 8, 12, 18, 24, 30, 36, 42, 47]) for (let n = 0; n < 25; n++) {
    const f = cube(), h = hide(f, some(all, k)), r = P.read(h);
    assert.strictEqual(r.wrong, null); assert.strictEqual(r.unknown + r.forced.length, k);
    for (const i of all) if (r.face[i] !== 'X') assert.strictEqual(r.face[i], f[i], `sticker ${i} of ${h}`);
    if (k < 4) assert.strictEqual(r.face, f);
    // read again: nothing new
    assert.strictEqual(P.read(r.face).unknown, r.unknown); assert.strictEqual(P.read(r.face).forced.length, 0);
  }
});

// every way to put the pieces of the hidden places back
function tries(f, places) {
  const out = [], homes = places.map(p => p.map(i => f[i])), used = new Set(), a = [...f];
  const put = (k) => {
    if (k === places.length) { const g = a.join(''); if (reachable(g)) out.push(g); return; }
    homes.forEach((h, j) => {
      if (used.has(j) || h.length !== places[k].length) return;
      used.add(j);
      for (let t = 0; t < h.length; t++) { h.forEach((c, i) => { a[places[k][(i + t) % h.length]] = c; }); put(k + 1); }
      used.delete(j);
    });
  };
  put(0);
  return out;
}
test('filled in exactly where every cube that fits agrees', () => {
  for (let n = 0; n < 60; n++) {
    const f = cube(), places = [...some(P.CORNERS, 1 + n % 3), ...some(P.EDGES, 1 + n % 4)], shown = some(places.flat(), n % 6), h = hide(f, places.flat().filter(i => !shown.includes(i)));
    const fits = tries(f, places).filter(g => [...h].every((c, i) => c === 'X' || g[i] === c)), r = P.read(h), left = new Set(places.filter(p => p.some(i => new Set(fits.map(g => g[i])).size > 1)));
    assert.ok(fits.includes(f));
    for (const i of places.flat()) { const seen = new Set(fits.map(g => g[i])); assert.strictEqual(r.face[i], seen.size === 1 ? [...seen][0] : 'X', `sticker ${i} of ${h}: ${[...seen]}`); }
    assert.strictEqual(r.places, left.size);
    const p = P.chances(Float64Array.from({ length: 324 }, (_, x) => (h[Math.floor(x / 6)] === 'X' || h[Math.floor(x / 6)] === P.COLORS[x % 6] ? 1 : 0)));
    for (const i of places.flat()) for (let c = 0; c < 6; c++) assert.ok(Math.abs(p[i * 6 + c] - fits.filter(g => g[i] === P.COLORS[c]).length / fits.length) < 1e-9, 'the chance of a color is its share of the cubes that fit');
  }
});

test('a random cube that fits: one that turns reach, with the known stickers, each as likely as the next', () => {
  for (const k of [0, 6, 20, 35, 48]) for (let n = 0; n < 20; n++) {
    const h = hide(cube(), some(all, k)), g = P.fill(h, rand);
    assert.ok(reachable(g)); assert.ok([...h].every((c, i) => c === 'X' || c === g[i])); assert.strictEqual(P.read(g).wrong, null);
  }
  const f = cube(), h = hide(f, [...P.CORNERS[2], ...P.CORNERS[5], ...P.EDGES[1], ...P.EDGES[7]]), seen = new Map(), N = 3000;
  for (let n = 0; n < N; n++) { const g = P.fill(h, rand); seen.set(g, (seen.get(g) || 0) + 1); }
  const ways = tries(f, [P.CORNERS[2], P.CORNERS[5], P.EDGES[1], P.EDGES[7]]).length; assert.strictEqual(seen.size, ways); for (const x of seen.values()) assert.ok(Math.abs(x - N / ways) < 5 * Math.sqrt(N / ways), `${x} of ${N / ways}`);
  // and a scramble leads to it
  for (let n = 0; n < 2; n++) { const g = P.fill(hide(cube(), some(all, 20)), rand); assert.strictEqual(C.applyAlgorithm(C.SOLVED_FACELETS, S.scrambleTo(g)), g); }
});

const at = p => p[0].slice().sort((a, b) => a - b).join();
test('one wrong sticker: its piece is named', () => {
  const kinds = {};
  for (let n = 0; n < 400; n++) {
    const f = cube(), i = pick(all), g = set(f, i, pick([...P.COLORS].filter(c => c !== f[i]))), w = P.read(g, i).wrong, mine = P.PLACES[P.placeOf[i]];
    assert.ok(w && w.places.includes(mine), `${JSON.stringify(w)}, changed ${i}`); kinds[w.kind] = (kinds[w.kind] || 0) + 1;
    if (w.kind === 'twice') { const c = mine.map(j => g[j]).sort().join(); assert.strictEqual(w.places.length, 2); for (const p of w.places) assert.strictEqual(p.map(j => g[j]).sort().join(), c); assert.strictEqual([...w.colors].sort().join(), c); }
    if (w.kind === 'same') assert.strictEqual(mine.filter(j => g[j] === w.colors[0]).length, 2);
    if (w.kind === 'opposite') { assert.strictEqual(P.OPPOSITE[w.colors[0]], w.colors[1]); for (const c of w.colors) assert.ok(mine.some(j => g[j] === c)); }
  }
  assert.ok(kinds.same && kinds.opposite && kinds.twice, JSON.stringify(kinds));
});

test('a corner whose colors run the other way round', () => {
  for (let n = 0; n < 24; n++) { const f = cube(), [a, b, c] = P.CORNERS[n % 8], g = set(set(f, a, f[b]), b, f[a]), w = P.read(g, a).wrong; assert.strictEqual(w.kind, 'mirrored'); assert.strictEqual(at(w.places), [a, b, c].sort((x, y) => x - y).join()); }
});

test('too many pieces of a color, and places for which too few pieces are left', () => {
  let f = P.EMPTY; for (let k = 0; k < 4; k++) f = set(f, P.EDGES[k * 2][k % 2], 'G');
  assert.strictEqual(P.read(f).wrong, null);
  let w = P.read(set(f, P.EDGES[9][1], 'G')).wrong; assert.deepStrictEqual([w.kind, w.color, w.n, w.of, w.corner, w.places.length], ['many', 'G', 5, 4, false, 5]);
  f = P.EMPTY; for (const k of [0, 2, 3, 5, 6]) f = set(f, P.CORNERS[k][k % 3], 'O');
  w = P.read(f).wrong; assert.deepStrictEqual([w.kind, w.color, w.n, w.of, w.corner], ['many', 'O', 5, 4, true]);
  // the white and green corners are two: both used up, and a third place shows the two colors
  const green = P.CORNERS.filter(l => l.every(i => 'WG'.includes(P.SOLVED[i]) || 'RO'.includes(P.SOLVED[i])) && l.some(i => P.SOLVED[i] === 'W') && l.some(i => P.SOLVED[i] === 'G')); assert.strictEqual(green.length, 2);
  f = P.EMPTY; for (const [k, j] of [[0, 0], [4, 1], [6, 2]]) { const t = P.CORNERS[k], home = green[k % 2 ? 1 : 0].map(i => P.SOLVED[i]), w0 = home.indexOf('W'), g0 = home.indexOf('G'); f = set(set(f, t[(w0 + j) % 3], 'W'), t[(g0 + j) % 3], 'G'); }
  w = P.read(f).wrong; assert.ok(w && ['few', 'twice'].includes(w.kind) && w.corner, JSON.stringify(w)); if (w.kind === 'twice') assert.ok(w.places.length > 1);
  // in random cubes with several wrong stickers something is always named, and it has one of them
  for (let n = 0; n < 200; n++) {
    const g0 = cube(), h = hide(g0, some(all, Math.floor(rand() * 40))), l = some(all.filter(i => h[i] !== 'X'), 3); let g = h; for (const i of l) g = set(g, i, pick([...P.COLORS].filter(c => c !== h[i])));
    const r = P.read(g, l[0]); if (r.wrong && r.wrong.places.length) assert.ok(r.wrong.places.some(p => p.some(i => l.includes(i))), JSON.stringify(r.wrong)); if (!r.wrong) assert.ok(P.fill(g, rand));
  }
});

test('a cube with a twisted corner, a flipped edge or two pieces swapped is refused as such', () => {
  for (let n = 0; n < 40; n++) {
    const f = cube(), c = pick(P.CORNERS), e = pick(P.EDGES), [x, y] = some(n % 2 ? P.CORNERS : P.EDGES, 2);
    const twisted = c.reduce((g, i, k) => set(g, c[(k + 1 + n % 2) % 3], f[i]), f), flipped = set(set(f, e[0], f[e[1]]), e[1], f[e[0]]), swapped = x.reduce((g, i, k) => set(set(g, i, f[y[k]]), y[k], f[i]), f);
    assert.strictEqual(P.read(twisted).wrong.kind, 'twist'); assert.strictEqual(P.read(flipped).wrong.kind, 'flip'); assert.strictEqual(P.read(swapped).wrong.kind, 'swap');
    for (const g of [twisted, flipped, swapped]) { assert.ok(!reachable(g)); assert.strictEqual(P.fill(g), null); }
    // with one more piece hidden it is still refused where no turn of that piece helps
    assert.strictEqual(P.read(hide(twisted, pick(P.CORNERS.filter(l => l !== c)))).wrong, null, 'a hidden corner can take the twist');
    assert.strictEqual(P.read(hide(twisted, e)).wrong.kind, 'twist');
  }
});
if (failures) process.exit(1);
console.log('All paint-cube tests passed.');
