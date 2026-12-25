#!/usr/bin/env node
/**
 * pixel-cube.js geometry vs facelet-cube.js (magiccube-verified): for every
 * move token (faces, primes, halves, wide, slices, rotations), turning the
 * stickers' 3D positions gives exactly MOVE_TABLE's permutation; 500 random
 * algs replayed through the geometry equal applyAlgorithm. The renderer
 * never decides the cube state, but its animations must turn the stickers
 * the state says.
 */
'use strict';
const assert = require('assert');
const path = require('path');
const { MOVE_TABLE, applyAlgorithm, SOLVED_FACELETS } = require(path.join(__dirname, '..', 'js', 'facelet-cube.js'));
const { PixelCube, rotateVec, geometryPerm, moveGeometry, PC_STICKERS, playbackTokens, CubePlayer } = require(path.join(__dirname, '..', 'js', 'pixel-cube.js'));

let failures = 0;
const test = (name, fn) => {
  try { fn(); console.log(`PASS: ${name}`); } catch (e) { failures++; console.log(`FAIL: ${name}\n  ${e.stack}`); }
};

const BASES = 'U D R L F B M E S x y z u d r l f b'.split(' ');
const TOKENS = BASES.flatMap(b => [b, `${b}'`, `${b}2`]);

test('54 stickers on distinct positions, 9 per face, centres fixed', () => {
  assert.strictEqual(PC_STICKERS.length, 54);
  assert.strictEqual(new Set(PC_STICKERS.map(s => s.pos.join(','))).size, 54);
  for (let f = 0; f < 6; f++) assert.deepStrictEqual(PC_STICKERS[f * 9 + 4].cubie, PC_STICKERS[f * 9 + 4].n);
});

test('every token: geometry permutation === MOVE_TABLE', () => {
  for (const t of TOKENS) {
    assert.ok(MOVE_TABLE[t], `MOVE_TABLE has ${t}`);
    assert.deepStrictEqual(geometryPerm(t), MOVE_TABLE[t], t);
  }
});

test('500 random algs: geometry replay === applyAlgorithm', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  for (let n = 0; n < 500; n++) {
    const alg = Array.from({ length: 1 + Math.floor(rnd() * 25) }, () => TOKENS[Math.floor(rnd() * TOKENS.length)]);
    let state = SOLVED_FACELETS;
    for (const t of alg) {
      const perm = geometryPerm(t);
      state = perm.map(j => state[j]).join('');
    }
    assert.strictEqual(state, applyAlgorithm(SOLVED_FACELETS, alg.join(' ')), alg.join(' '));
  }
});

test('half turns are two quarters; primes negate', () => {
  for (const b of BASES) {
    const q = moveGeometry(b).quarters;
    assert.strictEqual(moveGeometry(`${b}'`).quarters, -q, b);
    assert.strictEqual(Math.abs(moveGeometry(`${b}2`).quarters), 2, b);
  }
  assert.strictEqual(moveGeometry('Q'), null);
  assert.strictEqual(moveGeometry(''), null);
});

test('playbackTokens drops comments and non-moves', () => {
  assert.deepStrictEqual(playbackTokens("z2 y // inspection\nD' L D2 // cross\n\nR U R' foo"), ['z2', 'y', "D'", 'L', 'D2', 'R', 'U', "R'"]);
});

test('CubePlayer glides: every frame shows a real path; retargets mid-turn settle exactly', () => {
  // a fake clock and animation frames drive the glides
  Object.assign(global, require(path.join(__dirname, '..', 'js', 'facelet-cube.js')));
  let now = 0;
  const queue = [];
  global.performance = { now: () => now };
  global.requestAnimationFrame = (f) => { queue.push(f); return queue.length; };
  global.cancelAnimationFrame = () => {};
  const cube = { anim: null, f: null, setFacelets(f) { this.f = f; }, drawNow() {} };
  const player = new CubePlayer(cube);
  let frames = 0;
  const run = (ms) => {
    const end = now + ms;
    while (now < end) {
      now += 16;
      queue.splice(0).forEach(f => f(now));
      frames++;
      assert.strictEqual(player.atState, applyAlgorithm(SOLVED_FACELETS, player.at.join(' ')), 'the state shown is its move path');
      assert.strictEqual(cube.f, player.atState);
    }
  };
  const seqs = ["R U R2 F D' L B2 U2", "R U F' r U2 M' y x2", "L D R U2 F B' R2 x y"].map(t => t.split(' '));
  let seed = 7;
  const rand = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let i = 0; i < 400; i++) {
    const seq = seqs[i % 3];
    const k = rand(seq.length + 1);
    if (rand(2)) player.setSequence(seq, [], k, SOLVED_FACELETS); else player.goTo(k);
    run(rand(90));
  }
  player.setSequence(seqs[0], [], 5, SOLVED_FACELETS);
  run(800);
  assert.strictEqual(cube.f, applyAlgorithm(SOLVED_FACELETS, seqs[0].slice(0, 5).join(' ')));
  assert.strictEqual(cube.anim, null);
  // a jump of eight moves takes about half a second, not eight turns
  player.goTo(0);
  run(600);
  player.goTo(8);
  const t0 = now;
  run(2000);
  assert.ok(frames > 100);
  assert.strictEqual(cube.f, applyAlgorithm(SOLVED_FACELETS, seqs[0].join(' ')));
  assert.ok(now - t0 >= 500);
  // a hand on the slider: at once, part of a turn too; let go, it goes on to the nearest whole move
  player.scrub(3.75);
  assert.strictEqual(cube.f, applyAlgorithm(SOLVED_FACELETS, 'R U R2')); assert.strictEqual(player.pos, 4);
  assert.ok(Math.abs(cube.anim.angle - moveGeometry('F').quarters * Math.PI / 2 * 0.75) < 1e-9);
  player.goTo(player.pos); run(16); assert.ok(Math.abs(cube.anim.angle) >= Math.PI / 2 * 0.75 - 1e-9, 'on from where the hand left it');
  run(300); assert.strictEqual(cube.f, applyAlgorithm(SOLVED_FACELETS, "R U R2 F")); assert.strictEqual(cube.anim, null);
  player.scrub(3.25); player.goTo(player.pos); run(300); assert.strictEqual(player.pos, 3); assert.strictEqual(cube.f, applyAlgorithm(SOLVED_FACELETS, 'R U R2')); assert.strictEqual(cube.anim, null);
  player.scrub(99); assert.strictEqual(player.pos, 8); player.scrub(-1); assert.strictEqual(player.pos, 0); assert.strictEqual(cube.anim, null);
});

test('the arrow of a move lies on its layer, on sides in view, and points where the stickers go', () => {
  const none = new Set();
  for (const [yaw, pitch] of [[PixelCube.DEFAULT_YAW, PixelCube.DEFAULT_PITCH], [0.7, 0.5], [2.4, -0.4], [0, 0], [-0.62, 1.3]]) {
    const cube = Object.assign(Object.create(PixelCube.prototype), { yaw, pitch }), away = cube._viewDirWorld();
    for (const t of [...'URFDLBurfdlbMESxyz'].flatMap(f => [f, `${f}'`, `${f}2`])) {
      const g = moveGeometry(t), path = cube.arrowPath(t);
      if (!path) { none.add(t); continue; }
      const mid = g.layers.reduce((a, b) => a + b, 0) / g.layers.length;
      path.forEach((p, i) => {
        const arc = Math.abs(p[g.axis]) === 1.54;
        assert.ok(arc ? g.layers.includes(Math.sign(p[g.axis])) : Math.abs(p[g.axis] - mid) < 1e-9, `${t} leaves its layer`);
        if (!i) return;
        const q = path[i - 1], way = p.map((v, d) => v - q[d]), l = Math.hypot(...way), c = p.map((v, d) => (v + q[d]) / 2), on = rotateVec(c, g.axis, 0.01 * Math.sign(g.quarters)).map((v, d) => v - c[d]);
        if (l > 0.1) assert.ok(way.reduce((s, v, d) => s + v * on[d], 0) > 0, `${t} points the wrong way`);
        const face = c.map((v, d) => (d !== g.axis && Math.abs(v) > 1.53 ? Math.sign(v) : 0));
        if (arc) { face.fill(0); face[g.axis] = Math.sign(p[g.axis]); }
        if (l > 0.1) assert.ok(face.reduce((s, v, d) => s + v * away[d], 0) < 0, `${t} on a side out of view`);
      });
    }
  }
  // (from straight ahead the far layer and the one between cannot be seen)
  assert.deepStrictEqual([...none].sort(), ["B", "B'", 'B2', 'S', "S'", 'S2', 'b', "b'", 'b2']);
});

if (failures) { console.error(`\n${failures} test(s) failed.`); process.exit(1); }
console.log('All pixel-cube tests passed.');
