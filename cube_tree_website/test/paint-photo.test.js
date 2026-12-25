#!/usr/bin/env node
/**
 * Tests for paint-photo.js on made-up photos (paint-scene.js): the cube is found; the colors are right or left open, never wrong, in light of
 * several kinds; two photos from opposite corners give the whole cube; no cube, another cube and an impossible one are told apart.
 * Run: node test/paint-photo.test.js
 */
const assert = require('assert'), path = require('path');
const js = f => require(path.join(__dirname, '..', 'js', f));
const { PaintPhoto: P } = js('paint-photo.js'), { PaintCube: K } = js('paint-cube.js'), { RandomStateScramble: S } = js('random-state-scramble.js'), { scene, opposite } = require('./paint-scene.js');
let failures = 0, seed = 20261224;
const test = (name, fn) => { try { const s = fn(); console.log(`PASS: ${name}${s ? ` (${s})` : ''}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.message}`); } };
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, between = (a, b) => a + (b - a) * rand(), cube = () => S.cubieToFacelets(S.randomCubie(rand));
const shot = (face, stand, more = {}) => scene({ face, stand, size: between(55, 85), turn: [between(-0.2, 0.2), between(-0.2, 0.2), between(-0.2, 0.2)], sides: [between(0.55, 1), between(0.7, 1), between(0.45, 0.8)], seed: 1 + Math.floor(rand() * 1e6), ...more });
const count = (read, cells) => read.cells.reduce((o, c, n) => { if (n % 9 !== 4) o[c.color === 'X' ? 'open' : c.color === cells[n] ? 'right' : 'wrong']++; return o; }, { right: 0, open: 0, wrong: 0 });
const LIGHT = { daylight: {}, 'warm lamp': { light: [1.2, 0.9, 0.48] }, shade: { light: [0.85, 1, 1.2] }, dark: { light: [0.3, 0.3, 0.28], noise: 8 }, glare: { glare: 0.9 }, 'no black lines': { bright: true, stickerless: true }, 'white plastic': { plastic: 'e8e8e8' } };

for (const [name, light] of Object.entries(LIGHT)) test(`${name}: right or open, never wrong; two photos give more than one`, () => {
  const sum = { right: 0, open: 0, wrong: 0 };
  let known = 0;
  for (let k = 0; k < 3; k++) {
    const face = cube(), stand = Math.floor(rand() * 24), a = shot(face, stand, light), one = P.read(a.image, a.points), b = shot(face, opposite(stand), light), two = P.read(b.image, b.points, { likes: one.likes, given: one.given });
    for (const [r, c] of [[one, a.cells], [two, b.cells]]) { const n = count(r, c); for (const x in sum) sum[x] += n[x]; }
    const all = K.read(two.given); assert.strictEqual(all.wrong, null); assert.strictEqual(two.clash, 0);
    for (let i = 0; i < 54; i++) if (all.face[i] !== 'X') { assert.strictEqual(all.face[i], face[i], `sticker ${i}`); known++; }
  }
  assert.strictEqual(sum.wrong, 0, `${sum.wrong} wrong`); assert.ok(sum.right > sum.open, `${sum.right} right, ${sum.open} open`); assert.ok(known > 27 * 3);
  return `${sum.right} right, ${sum.open} open; ${Math.round(known / 1.62)} % of the cubes known after two photos`;
});

test('the cube is found in the picture', () => {
  for (const more of [{}, { size: 50, x: 210, y: 200 }, { light: [1.2, 0.9, 0.48], noise: 6 }]) {
    const a = shot(cube(), Math.floor(rand() * 24), { size: 70, ...more }), f = P.find(a.image);
    assert.ok(f.sure >= 0.6, `sure ${f.sure}`); assert.ok(a.points.every(p => f.points.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 12)), 'the corners');
    const back = count(P.read(a.image, f.points), a.cells); assert.ok(back.right + back.open + back.wrong === 24);
  }
});
test('no cube: said so', () => {
  const w = 480, h = 360, plain = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(180) }, wild = { width: w, height: h, data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : 128 + 90 * Math.sin(i / 97) * Math.cos(i / 40000) + 20 * rand())) };
  for (const image of [plain, wild]) { const f = P.find(image); assert.ok(!f || f.sure < 0.6, `sure ${f && f.sure}`); }
});
test('another cube than before: many stickers clash', () => {
  const a = shot(cube(), 3), b = shot(cube(), 3), one = P.read(a.image, a.points), two = P.read(b.image, b.points, { likes: one.likes, given: one.given });
  assert.ok(two.clash > 2, `${two.clash}`);
});
test('what is said by hand is kept, and middles that no cube has are refused', () => {
  const face = cube(), a = shot(face, 0), at = a.cells, r = P.read(a.image, a.points, {}, { 4: at[4], 13: at[13], 22: at[22] });
  assert.ok(r.which); assert.strictEqual(count(r, at).wrong, 0);
  assert.strictEqual(P.read(a.image, a.points, {}, { 4: at[4], 13: K.OPPOSITE[at[4]] }), null);
});
process.exitCode = failures ? 1 : 0;
