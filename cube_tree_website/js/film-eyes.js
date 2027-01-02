/**
 * What a picture of a cube shows, by two small models (cubevision, Apache License 2.0): where the cube is, then the colors of its stickers, the sides in view, how it is held.
 */
'use strict';

const FilmEyes = (() => {
  const RUN = 8 /* pictures the reader takes in one run: known beforehand, a sixth faster on the graphics chip */, SEE = 320, READ = 224, SURE = 0.5, THUMB = 24, SAME = 0.6 /* the place of another cube */, STANDS = 0.75, STILLS = 0.93, HAND = 192, WIDE = 3, GROWN = 1.6 /* times its usual size: no cube, an arm or a box */, NEARER = 1.5e6 /* as long as this (microseconds): it came nearer */;
  let ort = null, finder = null, reader = null, hands = null, small = null, large = null, palm = null, on = '', full = false;
  const canvas = n => new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: false, alpha: false });      // (drawn by the graphics chip, where the picture is: four times as fast)
  /** runtime: onnxruntime-web; where: address of the models */
  async function open(runtime, where, said = () => {}, palms = '') {
    ort = runtime; small = canvas(SEE); large = canvas(READ); palm = canvas(HAND);
    const get = async (name, k) => { const r = await fetch(`${where}${name}?v=7`); if (!r.ok) throw new Error(name); const all = +r.headers.get('content-length') || 0, parts = [], s = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await s.read(); if (done) break; parts.push(value); n += value.length; said(k, n, all); } const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
    // (without the one for palms everything else works)
    const [a, b, c] = await Promise.all([get('cube-detector.fp16.onnx', 0), get('cube-reader.fp16.onnx', 1), palms ? get(palms, 2).catch(() => null) : null]);
    let gpu = false; try { const x = typeof navigator !== 'undefined' && navigator.gpu && await navigator.gpu.requestAdapter(); gpu = !!x && x.features.has('shader-f16'); } catch (e) { /* none */ }
    for (const ep of [...(gpu ? ['webgpu'] : []), 'wasm']) { try { finder = await ort.InferenceSession.create(a, { executionProviders: [ep] }); reader = await ort.InferenceSession.create(b, { executionProviders: [ep], ...(ep === 'webgpu' ? { freeDimensionOverrides: { batch: RUN } } : {}) }); full = ep === 'webgpu'; on = ep; if (c) try { hands = await ort.InferenceSession.create(c, { executionProviders: [ep] }); } catch (e) { hands = null; } return ep; } catch (e) { finder = reader = null; if (ep === 'wasm') throw e; } }
    return '';
  }
  // the pixels of a canvas as the models want them: three layers, 0 to 1
  function layers(c, n, out, from = 0) { const p = c.getImageData(0, 0, n, n).data, N = n * n; for (let i = 0; i < N; i++) { out[from + i] = p[4 * i] / 255; out[from + N + i] = p[4 * i + 1] / 255; out[from + 2 * N + i] = p[4 * i + 2] / 255; } return p; }
  // one run at a time: the runtime can not do two at once; the next pictures are made ready meanwhile
  let busy = Promise.resolve();
  const inTurn = (f) => { const r = busy.then(f); busy = r.catch(() => {}); return r; };
  const run = (s, x, dims, name = 'image') => inTurn(async () => { const r = await s.run({ [name]: new ort.Tensor('float32', x, dims) }), out = {}; for (const k of Object.keys(r)) out[k] = r[k].getData ? await r[k].getData() : r[k].data; return out; });

  /** A film: pictures come in with add(), in order; each(k, t, reading) is told of what was read. The picture as it is shown: quarter turns to the right already done. */
  class Film {
    constructor(width, height, turned = 0) { this.turned = turned; [this.w, this.h] = turned % 2 ? [height, width] : [width, height]; this.now = null; this.missed = 0; this.tries = 0; this.rest = []; this.others = []; this.last = null; this.calm = 0; this.round = 0; this.empty = new Map(); this.stands = new Map(); this.taken = 0; this.stir = 0; this.beside = null; this.sizes = []; this.grown = null; this.spot = null; this.stay = 0; }
    mark(b) { if (!this.other(b)) { this.others.push(b); this.sizes = []; this.grown = null; } this.rest = this.rest.filter(p => over(p.box, b) < SAME); }
    whole() { const L = Math.max(this.w, this.h); return [(this.w - L) / 2, (this.h - L) / 2, L]; }
    // part (x, y, side) of the shown picture onto a canvas of n points
    put(c, n, f, x, y, side, back) {
      const k = n / side; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = back; c.fillRect(0, 0, n, n); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.setTransform(k, 0, 0, k, -x * k, -y * k);
      if (this.turned === 1) c.transform(0, 1, -1, 0, this.w, 0); else if (this.turned === 2) c.transform(-1, 0, 0, -1, this.w, this.h); else if (this.turned === 3) c.transform(0, -1, 1, 0, 0, this.h);
      c.drawImage(f, 0, 0, this.turned % 2 ? this.h : this.w, this.turned % 2 ? this.w : this.h);
    }
    cover(c, k, x, y, l) { c.setTransform(k, 0, 0, k, -x * k, -y * k); c.fillStyle = '#808080'; for (const b of l) c.fillRect(b[0] - .06 * b[2], b[1] - .06 * b[3], 1.12 * b[2], 1.12 * b[3]); }
    async look(f, ...at) { return (await this.looks([f], ...at))[0]; }
    // the same part of some pictures, all in one run
    async looks(l, x = (this.w - Math.max(this.w, this.h)) / 2, y = (this.h - Math.max(this.w, this.h)) / 2, side = Math.max(this.w, this.h), bare = null) {
      const N = 3 * SEE * SEE, v = new Float32Array(l.length * N); l.forEach((f, i) => { this.put(small, SEE, f, x, y, side, '#808080'); if (bare) this.cover(small, SEE / side, x, y, bare); layers(small, SEE, v, i * N); });
      const r = await run(finder, v, [l.length, 3, SEE, SEE]);
      const out = l.map((_, i) => { const b = r.box.slice(4 * i, 4 * i + 4), s = r.score[i], box = [x + b[0] * side, y + b[1] * side, (b[2] - b[0]) * side, (b[3] - b[1]) * side]; return { box: s >= SURE && box[2] > 0 && box[3] > 0 ? box : null, score: s }; });
      // (one that only stands there: looked at again without it)
      if (!bare) for (let i = 0; i < l.length; i++) if (this.other(out[i].box)) { const z = (await this.looks([l[i]], x, y, side, this.others))[0]; out[i] = this.other(z.box) ? { box: null, score: 0 } : z; }
      return out;
    }
    /** whether this is the place of a cube that is not the one being solved */
    other(b) { return !!b && this.others.some(o => over(o, b) >= SAME); }
    // A cube held still for a moment, or one that stands beside it all the time? As soon as the cube is seen elsewhere, its last places of rest are looked at: a cube that is still there is another one.
    // (one that is gone later was not: its place counts again)
    async rests(f) {
      const b = this.now, there = async (p) => { const L = Math.max(p[2], p[3]) * 4, z = (await this.looks([f], p[0] + p[2] / 2 - L / 2, p[1] + p[3] / 2 - L / 2, L, b && apart(p, b) ? [b] : []))[0]; return !!z.box && over(z.box, p) >= STANDS; };
      if (b && !this.missed) for (const p of this.rest.filter(p => apart(p.box, b))) {
        if (await there(p.box)) { if (++p.seen >= 3) this.mark(p.box); } else if (++p.gone >= 2) this.rest.splice(this.rest.indexOf(p), 1);
      }
      // (and the other way round: the one followed does not move, and beside it one is moved)
      if (b && !this.missed && this.stay >= 24) {
        const [z] = await this.looks([f], ...this.whole(), [b, ...this.others]), at = z.box && apart(z.box, b) ? z.box : null;
        const went = at && this.beside && over(this.beside, at) < STANDS; this.stir = at ? this.stir + went : 0; if (!at || !this.beside || went) this.beside = at;
        if (this.stir >= 3) { this.mark(b); this.now = this.beside = this.last = this.spot = null; this.stir = this.calm = this.stay = 0; }
      } else { this.stir = 0; this.beside = null; }
      if (++this.round % 4 === 0) {
        const l = this.others.filter(p => (this.stands.get(p) || 0) < 5), p = l[this.round / 4 % l.length];      // (seen there often enough, it stays one: an arm may be before it)
        if (p) { if (await there(p)) { this.stands.set(p, (this.stands.get(p) || 0) + 1); this.empty.set(p, 0); } else { const n = (this.empty.get(p) || 0) + 1; this.empty.set(p, n); if (n >= 4) this.others.splice(this.others.indexOf(p), 1); } }
      }
    }
    // a cube far away is too small in the whole picture: then its parts are looked at, some with every picture
    async parts(f) {
      const L = Math.max(this.w, this.h) / 2.4, nx = Math.max(1, Math.ceil(this.w / L * 1.25)), ny = Math.max(1, Math.ceil(this.h / L * 1.25)), of = (n, all) => (n < 2 ? (all - L) / 2 : 0), step = (n, all) => (n < 2 ? 0 : (all - L) / (n - 1)); let best = null;
      for (let i = 0; i < 3; i++) { const p = this.tries++ % (nx * ny), z = await this.look(f, of(nx, this.w) + p % nx * step(nx, this.w), of(ny, this.h) + Math.floor(p / nx) * step(ny, this.h), L); if (z.box && (!best || z.score > best.score)) best = z; }
      return best;
    }
    // around a place: four times as wide as the cube there
    async around(f, b) { return (await this.near([f], b))[0]; }
    near(l, b) { const L = Math.max(b[2], b[3]) * 4; return this.looks(l, b[0] + b[2] / 2 - L / 2, b[1] + b[3] / 2 - L / 2, L); }
    // the box if it can be the cube's: a cube does not grow from one picture to the next
    fit(b) { const l = this.sizes; return b && !(l.length >= 30 && Math.max(b[2], b[3]) > GROWN * [...l].sort((x, y) => x - y)[l.length >> 1]) ? b : null; }
    async find(f) {
      const all = []; let b = await this.seek(f, (x) => { if (x) all.push(x); return this.fit(x); });
      if (b) this.grown = null;
      else if (all.length && this.grown === null) this.grown = f.timestamp;
      else if (all.length && f.timestamp - this.grown >= NEARER) { this.sizes = []; this.grown = null; b = all[all.length - 1]; }
      return b;
    }
    async seek(f, fit) {
      const less = 0.25 * Math.max(this.w, this.h);
      // (where it was a moment ago it mostly still is: one look, not two)
      if (this.now && !this.missed && Math.max(this.now[2], this.now[3]) < less) { const z = fit((await this.around(f, this.now)).box); if (z) return z; }
      const whole = fit((await this.look(f)).box), near = whole || this.now;
      if (near && Math.max(near[2], near[3]) < less) { const z = fit((await this.around(f, near)).box); if (z) return z; }
      if (whole || this.now) return whole;
      const p = await this.parts(f); if (!p) return null;
      return fit((await this.around(f, p.box)).box);
    }
    /** where the cube is in this picture, smoothed */
    async track(f) { const b = this.settle(await this.find(f)); if (++this.taken % 8 === 0) await this.rests(f); return b; }
    /** the same for some pictures shortly after each other: where the cube was just now, all in one run; one by one where it is not there */
    async follow(l) {
      const small = this.now && Math.max(this.now[2], this.now[3]) < 0.25 * Math.max(this.w, this.h), seen = this.now && !this.missed ? small ? await this.near(l, this.now) : await this.looks(l) : [], out = [];
      for (let i = 0; i < l.length; i++) out.push(seen[i] && this.fit(seen[i].box) ? this.settle(seen[i].box) : await this.track(l[i]));
      if (l.length) await this.rests(l[l.length - 1]);
      return out;
    }
    settle(b) {
      // (at rest: ten pictures in a row at the same place)
      if (b && this.last && over(this.last, b) >= STILLS) { if (++this.calm === 10 && this.rest.length < 8 && !this.rest.some(p => over(p.box, b) >= STANDS) && !this.other(b)) this.rest.push({ box: b, seen: 0, gone: 0 }); } else this.calm = 0;
      // (at the same place for a while: the box of a cube half in the picture is never quite still)
      if (b) { if (this.spot && over(this.spot, b) >= STANDS) this.stay++; else { this.spot = b; this.stay = 0; } }
      this.last = b;
      if (!b) { if (++this.missed > 8) this.now = null; } else { this.missed = 0; this.sizes.push(Math.max(b[2], b[3])); if (this.sizes.length > 150) this.sizes.shift(); this.now = this.now && over(this.now, b) >= 0.3 ? this.now.map((p, i) => p + (b[i] - p) * 0.6) : b; }
      return this.now;
    }
    /** the sides of the cube a palm is at (FilmHands.sides), null: not looked for */
    async palms(f, box) {
      if (!hands) return null;
      const w = Math.max(box[2], box[3]), side = w * WIDE; this.put(palm, HAND, f, box[0] + box[2] / 2 - side / 2, box[1] + box[3] / 2 - side / 2, side, '#000');
      const p = palm.getImageData(0, 0, HAND, HAND).data, v = new Float32Array(3 * HAND * HAND); for (let i = 0, k = 0; i < p.length; i += 4) { v[k++] = p[i] / 255; v[k++] = p[i + 1] / 255; v[k++] = p[i + 2] / 255; }
      const [a, b] = Object.values(await run(hands, v, [1, HAND, HAND, 3], hands.inputNames[0])).sort((x, y) => y.length - x.length);
      return FilmHands.sides(FilmHands.palms(a, b, WIDE), box[2] / w, box[3] / w);
    }
    /** the picture whose cube stands in this box, as readAll wants it; the film's picture is no longer needed then */
    ready(f, box) {
      const side = Math.max(box[2], box[3]) * 1.5; this.put(large, READ, f, box[0] + box[2] / 2 - side / 2, box[1] + box[3] / 2 - side / 2, side, '#000');
      const v = new Float32Array(3 * READ * READ), p = layers(large, READ, v), thumb = new Float32Array(THUMB * THUMB), cell = 9;
      for (let y = 0; y < 216; y++) for (let x = 0; x < 216; x++) { const i = 4 * ((y + 4) * READ + x + 4); thumb[Math.floor(y / cell) * THUMB + Math.floor(x / cell)] += (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / (255 * cell * cell); }
      return { v, thumb };
    }
    async read(f, box) { return (await readAll([this.ready(f, box)]))[0]; }
  }
  /** the readings of some pictures, all in one run */
  async function readAll(list) {
    if (list.length > RUN) return [...await readAll(list.slice(0, RUN)), ...await readAll(list.slice(RUN))];
    const N = 3 * READ * READ, n = full ? RUN : list.length; let v = list[0].v; if (n > 1) { v = new Float32Array(n * N); list.forEach((x, i) => v.set(x.v, i * N)); }
    const r = await run(reader, v, [n, 3, READ, READ]), part = (a, i) => a.slice(i * a.length / n, (i + 1) * a.length / n);
    return list.map((x, i) => ({ present: part(r.present, i), st: part(r.stickers, i), turn: r.turning[i], ori: part(r.orientation, i), thumb: x.thumb }));
  }
  // no part of one near the other
  const apart = (a, b) => { const m = 0.2 * Math.max(a[2], a[3]); return a[0] > b[0] + b[2] + m || b[0] > a[0] + a[2] + m || a[1] > b[1] + b[3] + m || b[1] > a[1] + a[3] + m; };
  const over = (a, b) => { const x = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])), y = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])); return x * y / (a[2] * a[3] + b[2] * b[3] - x * y || 1); };
  return { open, Film, readAll, get on() { return on; } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmEyes };
