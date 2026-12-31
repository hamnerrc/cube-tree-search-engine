/**
 * Reads a film of solves away from the page: the pictures, what they show, and the turns that explain them. Everything happens on this device.
 * in: { file }; { timed }: what a timer kept of these solves (film-read.js), at any moment; { enough }: no more solves, only those read; { write }: after 'done', the solves as FilmSolves.of writes them with these choices;
 * out: { stage: 'load' | 'look' | 'solve' | 'done' | 'written' | 'failed', ... }
 */
'use strict';
importScripts('../film/ort-1.31.1/ort.webgpu.min.js?v=29979288', 'film-video.js?v=29979288', 'film-hands.js?v=29979288', 'film-eyes.js?v=29979288', 'film-timer.js?v=29979288', 'film-read.js?v=29979288', 'facelet-cube.js?v=29979288', 'random-state-scramble.js?v=29979288', 'scramble-slip.js?v=29979288', 'film-write.js?v=29979288', 'film-solve.js?v=29979288', 'film-solves.js?v=29979288', 'time-model.js?v=29979288', 'double-turns.js?v=29979288');

const SIZE = 29e6;      // of the three models; what the server says is what it sends packed
const COARSE = 15, HALF = 2 /* the first look reads every so many of them, the others where a solve is not sure */, STILL = 12 /* pictures of the cube before a solve, at least */, FINE = 30, LOOKS = 3, HELD = 12 /* pictures at a time */, HANDS = 5 /* in every so many of these it looks for palms, where a solve is */, TOGETHER = 8 /* pictures read in one run */, START = Date.now(), EVERY = 10000, BEHIND = 8000 /* ms of film: how often it is looked whether a solve is over, and for how long it has to be */;      // pictures a second of the first look
const say = (stage, x = {}) => postMessage({ stage, ...x });
let enough = () => {}, over = false; const stopped = new Promise((ok) => { enough = () => { over = true; ok(); }; });
// searches beside this one, each in a worker of its own
const CREW = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)), idle = [], queue = [];
function next() {
  if (!queue.length || !idle.length) return;
  const w = idle.pop(), { input, args, ok, no } = queue.shift(), free = () => { idle.push(w); next(); };
  w.onmessage = ({ data }) => { free(); if (data.failed) no(new Error(data.failed)); else ok(data.answer); }; w.onerror = (e) => { free(); no(new Error(e.message)); };
  w.postMessage({ input, args });
}
const search = (input, args) => new Promise((ok, no) => { queue.push({ input, args, ok, no }); next(); });
// Pictures on their way to the reader: add() makes one ready and lets go of it; the reading comes into its entry { t, r } while the next ones are made ready.
function reading(film) {
  let list = [], going = Promise.resolve();
  const send = () => { const l = list; if (!l.length) return going; list = []; return going = going.then(() => FilmEyes.readAll(l.map(x => x.ready))).then((r) => { l.forEach((x, i) => { x.to.r = r[i]; }); }); };
  return { async add(to, f, box) { list.push({ to, ready: film.ready(f, box) }); if (list.length >= TOGETHER) { await going; send(); } }, async all() { await send(); } };
}
// Whether the cube is too small in the film for most solves (84 pixels: three of nine were read; from 180 on most are)
const TINY = 110; function tiny(boxes) { const l = boxes.filter(b => b[1] && !b[2]).map(b => Math.max(b[1][2], b[1][3])).sort((a, b) => a - b); return l.length >= 60 && l[l.length >> 1] < TINY; }
// readings one after the other, as film-read.js takes them
function gathered(list) {
  const n = list.length, F = k => new Float32Array(n * k), o = { t: new Float64Array(n), present: F(6), st: F(378), turn: F(1), ori: F(9), thumb: F(576) };
  list.sort((a, b) => a.t - b.t).forEach((x, i) => { o.t[i] = x.t; if (!x.r || x.off) { o.turn[i] = NaN; return; } o.present.set(x.r.present, 6 * i); o.st.set(x.r.st, 378 * i); o.turn[i] = x.r.turn; o.ori.set(x.r.ori, 9 * i); o.thumb.set(x.r.thumb, 576 * i); });
  return o;
}
let timed = [];      // of a timer: may come while the film is read
const fromTimer = (l) => { timed.length = 0; timed.push(...l.map(x => ({ ...x, state: Uint8Array.from(x.state, c => FilmRead.FACES.indexOf(c)) }))); };
async function read(file) {
  const v = await FilmVideo.open(file); if (!v || !v.samples.length) { say('failed', { why: 'file' }); return; }
  if (!await FilmVideo.can(v)) { say('failed', { why: 'codec', codec: v.codec }); return; }
  const own = f => new URL(`../film/ort-1.31.1/${f}?v=1`, location.href).href; ort.env.wasm.wasmPaths = { mjs: own('ort-wasm-simd-threaded.asyncify.js'), wasm: own('ort-wasm-simd-threaded.asyncify.wasm') }; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, (navigator.hardwareConcurrency || 4) - 1) : 1; ort.env.logLevel = 'error';
  const got = [0, 0, 0], all = [1, 1, 1]; let last = -1;
  const on = await FilmEyes.open(ort, '../film/cubevision-7/', (k, n, of) => { got[k] = n; all[k] = of || n; const p = Math.min(99, Math.round(100 * (got[0] + got[1] + got[2]) / SIZE)); if (p !== last) say('load', { p: last = p }); }, '../palm-1/palm-detector.onnx');
  for (let k = 0; k < CREW; k++) idle.push(new Worker('film-turns.js?v=29979288'));
  const film = new FilmEyes.Film(v.width, v.height, v.turned), times = v.samples.map(s => s.t).sort((a, b) => a - b), rate = (times.length - 1) / Math.max(1e-6, (times[times.length - 1] - times[0]) / 1e6), step = Math.max(1, Math.round(rate / COARSE)), chosen = new Set(times.filter((_, i) => i % step === 0)), boxes = [], coarse = [], end = times[times.length - 1] / 1000; fps = Math.round(rate * 100) / 100;
  // where the cube stands at a moment, between two looks
  const between = (l, ms) => { let i = l.findIndex(b => b[0] >= ms); if (i < 0) i = l.length - 1; const at = b => (b[2] ? null : b[1]), t1 = l[i][0], b1 = at(l[i]), t0 = l[Math.max(0, i - 1)][0], b0 = at(l[Math.max(0, i - 1)]); if (!b0 || !b1) return b0 || b1; const k = t1 > t0 ? Math.min(1, Math.max(0, (ms - t0) / (t1 - t0))) : 1; return b0.map((p, j) => p + (b1[j] - p) * k); };
  const boxAt = ms => between(boxes, ms);
  // Other cubes in the picture are known as such only after a while: the pictures that show one are left out from then on, those before too.
  let others = ''; const leave = () => { const now = film.others.map(o => o.map(Math.round).join()).join(' '); if (now === others) return; others = now; for (const b of boxes) b[2] = film.other(b[1]); for (const x of coarse) x.off = film.other(x.box); };
  let begun = Date.now(); const spent = { load: begun - START, look: 0, more: 0, search: 0 }, known = new Map();
  // every picture between two moments
  // (thirty of them a second say as much as sixty; what stays unclear then is read closer, every one)
  const each = Math.max(1, Math.round(step * COARSE / FINE)), fine = each === 1 ? null : new Set(times.filter((t, i) => i % each === 0 || chosen.has(t)));
  const more = async (from, to) => { const t0 = Date.now(), out = [], fresh = [], r = reading(film); await FilmVideo.pictures(file, v, Math.max(0, from * 1000), to * 1000, async (f, t) => { if (fine && !fine.has(t)) return false; const ms = t / 1000; if (known.has(ms)) { const x = known.get(ms); out.push(x); if (x.hands) { x.hands = false; looks.push(film.palms(f, boxAt(ms)).then((p) => { if (p && p.length) palms.push({ t: ms, p }); }, () => {})); } return; } const box = boxAt(ms), x = { t: ms, r: null }; out.push(x); fresh.push(x); if (box) await r.add(x, f, box); }); await r.all(); fresh.forEach(x => known.set(x.t, x)); spent.more += Date.now() - t0; return gathered(out); };
  // the same pictures read anew, the cube looked for in every second one: a crop that keeps up with a cube picked up quickly
  const closer = async (from, to) => {
    const t0 = Date.now(), own = new FilmEyes.Film(v.width, v.height, v.turned), r = reading(own), out = [], held = []; let was = null; own.now = boxAt(from); own.others = film.others.slice();
    const group = async () => {
      if (!held.length) return;
      try {
        const l = held.filter((_, i) => i % 2 || i === held.length - 1), found = await own.follow(l), at = l.map((f, i) => [f.timestamp / 1000, found[i]]); if (was) at.unshift(was); was = at[at.length - 1];
        for (const f of held) { const ms = f.timestamp / 1000, x = { t: ms, r: null }, box = between(at, ms); out.push(x); if (box) await r.add(x, f, box); }
      } finally { held.forEach(f => f.close()); held.length = 0; }
    };
    await FilmVideo.pictures(file, v, Math.max(0, from * 1000), to * 1000, async (f) => { held.push(f); if (held.length === HELD) await group(); return true; });
    await group(); await r.all(); spent.more += Date.now() - t0; return gathered(out);
  };
  const timing = async (input, args) => { const t0 = Date.now(), r = await search(input, args); spent.search += Date.now() - t0; return r; };
  // solves that are over are worked out while the film goes on; what is not sure then waits for the whole of it
  const early = new Map(), sure = () => [...early.values()].filter(x => x.r).length; let ahead = null, asked = 0;
  // the pictures of a solve that is sure are not needed again (those of the others are: they are not read twice)
  function forget() {
    const l = [...early.values()].filter(x => x.r && !x.r.told).map(x => x.r); l.forEach((r) => { r.told = true; }); if (!l.length) return;
    const own = new Set(coarse); for (const [ms, x] of known) if (!own.has(x) && l.some(r => ms >= r.x.at[0] - 2000 && ms <= r.x.solved + 1000)) known.delete(ms);
  }
  function onward(ms) { if (ahead || over || ms - asked < EVERY) return; asked = ms; ahead = FilmRead.solves(gathered(coarse.slice()), { more, still: STILL, crew: CREW, stopped, timed, search: timing, done: early, upto: ms - BEHIND }).catch(() => {}).then(() => { ahead = null; forget(); few(); }).catch(x => console.warn(x)); }
  // the sure ones so far, for the page to show: not more often than writing them out is worth
  let shown = 0, next_ = 0;
  function few() {
    const l = [...early.values()].filter(x => x.r).map(x => x.r), t0 = Date.now(); if (over || l.length <= shown || t0 < next_) return; shown = l.length; next_ = Infinity;
    found = FilmRead.addHolds(l.map(r => ({ ...r.x, palms: palms.filter(y => y.t >= r.x.at[0] && y.t <= r.x.at[r.x.at.length - 1]).map(y => y.p) })), l.map(r => r.pic));
    const own = Date.now() - t0; wrote = (ms) => { next_ = Date.now() + Math.max(15000, 20 * (own + ms)); }; say('some');
  }
  // the cube is looked for in every third picture; in those before it stands in between
  let nth = 0; const reader = reading(film), held = [], palms = [], looks = [];      // palms: the sides of the cube they are at, in the pictures that show any
  async function group() {
    if (!held.length) return;
    try {
      const l = held.filter((_, i) => i % LOOKS === LOOKS - 1 || i === held.length - 1); (await film.follow(l)).forEach((box, i) => { boxes.push([l[i].timestamp / 1000, box]); }); leave();
      for (const f of held) { const ms = f.timestamp / 1000, b = boxAt(ms), x = { t: ms, r: null }; if (nth++ % HALF) continue; coarse.push(x); known.set(ms, x); x.box = b; if (!b) continue; await reader.add(x, f, b); x.hands = coarse.length * HALF % HANDS < HALF; }
      const ms = held[held.length - 1].timestamp / 1000; say('look', { at: ms, of: end, left: (Date.now() - begun) * (end - ms) / Math.max(1, ms) / 1000, read: sure(), small: tiny(boxes) }); onward(ms);
    } finally { held.forEach(f => f.close()); held.length = 0; }
  }
  await FilmVideo.pictures(file, v, 0, Infinity, async (f, t) => {
    if (!chosen.has(t)) return false;
    held.push(f); if (held.length < (boxes.length ? HELD : 1)) return true;
    await group(); return true;
  }, () => !over);
  await group(); await reader.all(); spent.look = Date.now() - begun; begun = Date.now(); shown = Infinity;
  if (ahead) { say('solve', { i: sure() + 1, of: Math.max(FilmRead.ends(gathered(coarse)).length, sure() + 1) }); await ahead; }
  if (coarse.filter(x => x.r).length < 20) { say('failed', { why: 'none' }); return; }
  spent.inlook = sure();
  // every solve is tried with these pictures; where one is not sure, or may have been missed, those left out are read too
  if (!over) {
    const t2 = Date.now(), n0 = early.size; let all = 0, k = 0;
    await FilmRead.solves(gathered(coarse.slice()), { more, still: STILL, crew: CREW + 1, stopped, timed, search: timing, done: early, upto: 1e12, say: (x) => { if (x.stage === 'ends') all = x.ends.length; else if (x.stage === 'read' || x.stage === 'none') { k++; say('solve', { i: Math.min(all, n0 + k + 1), of: all, left: (Date.now() - t2) / k * Math.max(0, all - n0 - k) / 1000 }); } } });
    forget(); spent.first = Date.now() - t2; const again = reading(film), first = new Set(coarse), n1 = coarse.length;
    for (const [a, b] of FilmRead.unclear(gathered(coarse), early)) {
      if (over) break;
      await FilmVideo.pictures(file, v, Math.max(0, a * 1000), b * 1000, async (f, t) => { if (!chosen.has(t)) return false; const ms = t / 1000, had = known.get(ms); if (had) { if (!first.has(had)) { first.add(had); coarse.push(had); } return false; } const x = { t: ms, r: null }, box = boxAt(ms); known.set(ms, x); coarse.push(x); if (box) await again.add(x, f, box); return false; }, () => !over);
    }
    await again.all(); spent.again = Date.now() - t2 - spent.first; spent.added = coarse.length - n1;
  }
  spent.early = sure(); const since = Date.now(), told = new Set(), good = new Set(); let of = 0, fresh = 0, hard = false;
  const heard = (x) => {
    if (x.stage === 'ends') of = x.ends.length; else if (x.stage === 'hard') hard = true;
    else if (x.stage === 'read' || x.stage === 'none') { told.add(x.solve); if (x.joined) good.add(x.solve); if (!x.early) fresh = Math.max(1, told.size - spent.early); } else return;
    const left = of - told.size; if (of) say('solve', { i: Math.min(of, told.size + 1), of, ...(hard ? { read: good.size, hard: left } : fresh ? { left: (Date.now() - since) / fresh * left / 1000 } : {}) });
  };
  const list = await FilmRead.solves(gathered(coarse), {
    more, closer, crew: CREW + 1, stopped, timed, search: timing, done: early, say: heard,
  });
  await Promise.all(looks);
  for (const x of list) if (x.joined) x.palms = palms.filter(y => y.t >= x.at[0] && y.t <= x.at[x.at.length - 1]).map(y => y.p);
  spent.solves = Date.now() - begun; found = list; say('done', { part: list.every(x => x.open), spent, on, pictures: times.length, read: coarse.length });
}
// the solves written out: seconds of work for a long film
let found = [], wrote = () => {}, model = null, fps = 0;
async function write(how) { const part = how.some, l = found; model = model || await Promise.all([fetch('../data/film-write.json?v=29979288').then(r => r.json()), fetch('../data/film-algs.txt?v=62').then(r => (r.ok ? r.text() : ''))]).then(([m, algs]) => FilmWrite.learn(m, algs)); if (part && l !== found) return; const t0 = Date.now(); say('written', { ...FilmSolves.of(l, { ...how, model, fps }), some: part }); wrote(Date.now() - t0); }
const broken = x => say('failed', { why: 'error', text: String((x && x.stack) || x).slice(0, 600) });
onmessage = (e) => { if (e.data.write) { write(e.data.write).catch(e.data.write.some ? x => console.warn(x) : broken); return; } if (e.data.enough) { enough(); return; } if (e.data.timed) fromTimer(e.data.timed); if (e.data.file) read(e.data.file).catch(broken); };
