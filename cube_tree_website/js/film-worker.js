/**
 * Reads a film of solves away from the page: the pictures, what they show, and the turns that explain them. Everything happens on this device.
 * in: { file }; out: { stage: 'load' | 'look' | 'solve' | 'done' | 'failed', ... }
 */
'use strict';
importScripts('../film/ort-1.31.1/ort.webgpu.min.js?v=29970883', 'film-video.js?v=29970883', 'film-hands.js?v=29970883', 'film-eyes.js?v=29970883', 'film-read.js?v=29970883');

const SIZE = 29e6;      // of the three models; what the server says is what it sends packed
const COARSE = 15, LOOKS = 3, HANDS = 5 /* every so many of these it looks for palms */, START = Date.now();      // pictures a second of the first look
const say = (stage, x = {}) => postMessage({ stage, ...x });
// searches beside this one, each in a worker of its own
const CREW = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)), idle = [], queue = [];
function next() {
  if (!queue.length || !idle.length) return;
  const w = idle.pop(), { input, args, ok, no } = queue.shift(), free = () => { idle.push(w); next(); };
  w.onmessage = ({ data }) => { free(); if (data.failed) no(new Error(data.failed)); else ok(data.answer); }; w.onerror = (e) => { free(); no(new Error(e.message)); };
  w.postMessage({ input, args });
}
const search = (input, args) => new Promise((ok, no) => { queue.push({ input, args, ok, no }); next(); });
// readings one after the other, as film-read.js takes them
function gathered(list) {
  const n = list.length, F = k => new Float32Array(n * k), o = { t: new Float64Array(n), present: F(6), st: F(378), turn: F(1), ori: F(9), thumb: F(576) };
  list.sort((a, b) => a.t - b.t).forEach((x, i) => { o.t[i] = x.t; if (!x.r) { o.turn[i] = NaN; return; } o.present.set(x.r.present, 6 * i); o.st.set(x.r.st, 378 * i); o.turn[i] = x.r.turn; o.ori.set(x.r.ori, 9 * i); o.thumb.set(x.r.thumb, 576 * i); });
  return o;
}
async function read(file) {
  const v = await FilmVideo.open(file); if (!v || !v.samples.length) { say('failed', { why: 'file' }); return; }
  if (!await FilmVideo.can(v)) { say('failed', { why: 'codec', codec: v.codec }); return; }
  const own = f => new URL(`../film/ort-1.31.1/${f}?v=1`, location.href).href; ort.env.wasm.wasmPaths = { mjs: own('ort-wasm-simd-threaded.asyncify.js'), wasm: own('ort-wasm-simd-threaded.asyncify.wasm') }; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, (navigator.hardwareConcurrency || 4) - 1) : 1; ort.env.logLevel = 'error';
  const got = [0, 0, 0], all = [1, 1, 1]; let last = -1;
  const on = await FilmEyes.open(ort, '../film/cubevision-7/', (k, n, of) => { got[k] = n; all[k] = of || n; const p = Math.min(99, Math.round(100 * (got[0] + got[1] + got[2]) / SIZE)); if (p !== last) say('load', { p: last = p }); }, '../palm-1/palm-detector.onnx');
  for (let k = 0; k < CREW; k++) idle.push(new Worker('film-turns.js?v=29970883'));
  const film = new FilmEyes.Film(v.width, v.height, v.turned), times = v.samples.map(s => s.t).sort((a, b) => a - b), rate = (times.length - 1) / Math.max(1e-6, (times[times.length - 1] - times[0]) / 1e6), step = Math.max(1, Math.round(rate / COARSE)), chosen = new Set(times.filter((_, i) => i % step === 0)), boxes = [], coarse = [], end = times[times.length - 1] / 1000;
  // where the cube stands at a moment, between two looks
  const boxAt = (ms) => { let i = boxes.findIndex(b => b[0] >= ms); if (i < 0) i = boxes.length - 1; const [t1, b1] = boxes[i], [t0, b0] = boxes[Math.max(0, i - 1)]; if (!b0 || !b1) return b0 || b1; const k = t1 > t0 ? Math.min(1, Math.max(0, (ms - t0) / (t1 - t0))) : 1; return b0.map((p, j) => p + (b1[j] - p) * k); };
  let begun = Date.now();
  // the cube is looked for in every third picture; in those before it stands in between
  const held = [], palms = [];      // palms: the sides of the cube they are at, in the pictures that show any
  async function group() {
    if (!held.length) return;
    try {
      const box = await film.track(held[held.length - 1]); boxes.push([held[held.length - 1].timestamp / 1000, box]);
      for (const f of held) { const ms = f.timestamp / 1000, b = boxAt(ms); coarse.push({ t: ms, r: b ? await film.read(f, b) : null }); if (b && coarse.length % HANDS === 0) { const p = await film.palms(f, b); if (p && p.length) palms.push({ t: ms, p }); } }
      const ms = coarse[coarse.length - 1].t; say('look', { at: ms, of: end, left: (Date.now() - begun) * (end - ms) / Math.max(1, ms) / 1000 });
    } finally { held.forEach(f => f.close()); held.length = 0; }
  }
  await FilmVideo.pictures(file, v, 0, Infinity, async (f, t) => {
    if (!chosen.has(t)) return false;
    held.push(f); if (held.length < LOOKS && boxes.length) return true;
    await group(); return true;
  });
  await group();
  if (coarse.filter(x => x.r).length < 20) { say('failed', { why: 'none' }); return; }
  const known = new Map(coarse.map(x => [x.t, x]));
  let done = 0, of = 0; const spent = { load: begun - START, look: Date.now() - begun, more: 0, search: 0 }; begun = Date.now();
  const list = await FilmRead.solves(gathered(coarse), {
    more: async (from, to) => { const t0 = Date.now(), out = []; await FilmVideo.pictures(file, v, Math.max(0, from * 1000), to * 1000, async (f, t) => { const ms = t / 1000; if (known.has(ms)) { out.push(known.get(ms)); return; } const box = boxAt(ms); out.push({ t: ms, r: box ? await film.read(f, box) : null }); }); spent.more += Date.now() - t0; spent.solves = Date.now() - begun; return gathered(out); },
    crew: CREW + 1, search: async (input, args) => { const t0 = Date.now(), r = await search(input, args); spent.search += Date.now() - t0; return r; },
    say: (x) => { if (x.stage === 'ends') of = x.ends.length; else if (x.stage === 'read' || x.stage === 'none') done++; if (/^(ends|read|none)$/.test(x.stage) && of) say('solve', { i: Math.min(of, done + 1), of, left: done ? (Date.now() - begun) / done * (of - done) / 1000 : undefined }); },
  });
  for (const x of list) if (x.joined) x.palms = palms.filter(y => y.t >= x.at[0] && y.t <= x.at[x.at.length - 1]).map(y => y.p);
  say('done', { list, spent, on, pictures: times.length, read: coarse.length });
}
onmessage = e => read(e.data.file).catch(x => say('failed', { why: 'error', text: String((x && x.stack) || x).slice(0, 600) }));
