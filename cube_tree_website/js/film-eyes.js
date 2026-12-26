/**
 * What a picture of a cube shows, by two small models (cubevision, Apache License 2.0): where the cube is, then the colors of its stickers, the sides in view, how it is held.
 */
'use strict';

const FilmEyes = (() => {
  const SEE = 320, READ = 224, SURE = 0.5, THUMB = 24, HAND = 192, WIDE = 3;
  let ort = null, finder = null, reader = null, hands = null, small = null, large = null, palm = null, on = '';
  const canvas = n => new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true, alpha: false });
  /** runtime: onnxruntime-web; where: address of the models */
  async function open(runtime, where, said = () => {}, palms = '') {
    ort = runtime; small = canvas(SEE); large = canvas(READ); palm = canvas(HAND);
    const get = async (name, k) => { const r = await fetch(`${where}${name}?v=7`); if (!r.ok) throw new Error(name); const all = +r.headers.get('content-length') || 0, parts = [], s = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await s.read(); if (done) break; parts.push(value); n += value.length; said(k, n, all); } const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
    // (without the one for palms everything else works)
    const [a, b, c] = await Promise.all([get('cube-detector.fp16.onnx', 0), get('cube-reader.fp16.onnx', 1), palms ? get(palms, 2).catch(() => null) : null]);
    let gpu = false; try { const x = typeof navigator !== 'undefined' && navigator.gpu && await navigator.gpu.requestAdapter(); gpu = !!x && x.features.has('shader-f16'); } catch (e) { /* none */ }
    for (const ep of [...(gpu ? ['webgpu'] : []), 'wasm']) { try { finder = await ort.InferenceSession.create(a, { executionProviders: [ep] }); reader = await ort.InferenceSession.create(b, { executionProviders: [ep] }); on = ep; if (c) try { hands = await ort.InferenceSession.create(c, { executionProviders: [ep] }); } catch (e) { hands = null; } return ep; } catch (e) { finder = reader = null; if (ep === 'wasm') throw e; } }
    return '';
  }
  // the pixels of a canvas as the models want them: three layers, 0 to 1
  function layers(c, n, out, from = 0) { const p = c.getImageData(0, 0, n, n).data, N = n * n; for (let i = 0; i < N; i++) { out[from + i] = p[4 * i] / 255; out[from + N + i] = p[4 * i + 1] / 255; out[from + 2 * N + i] = p[4 * i + 2] / 255; } return p; }
  const run = async (s, x, dims) => { const r = await s.run({ image: new ort.Tensor('float32', x, dims) }), out = {}; for (const k of Object.keys(r)) out[k] = r[k].getData ? await r[k].getData() : r[k].data; return out; };

  /** A film: pictures come in with add(), in order; each(k, t, reading) is told of what was read. The picture as it is shown: quarter turns to the right already done. */
  class Film {
    constructor(width, height, turned = 0) { this.turned = turned; [this.w, this.h] = turned % 2 ? [height, width] : [width, height]; this.now = null; this.missed = 0; this.tries = 0; }
    // part (x, y, side) of the shown picture onto a canvas of n points
    put(c, n, f, x, y, side, back) {
      const k = n / side; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = back; c.fillRect(0, 0, n, n); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.setTransform(k, 0, 0, k, -x * k, -y * k);
      if (this.turned === 1) c.transform(0, 1, -1, 0, this.w, 0); else if (this.turned === 2) c.transform(-1, 0, 0, -1, this.w, this.h); else if (this.turned === 3) c.transform(0, -1, 1, 0, 0, this.h);
      c.drawImage(f, 0, 0, this.turned % 2 ? this.h : this.w, this.turned % 2 ? this.w : this.h);
    }
    async look(f, x = (this.w - Math.max(this.w, this.h)) / 2, y = (this.h - Math.max(this.w, this.h)) / 2, side = Math.max(this.w, this.h)) {
      this.put(small, SEE, f, x, y, side, '#808080'); const v = new Float32Array(3 * SEE * SEE); layers(small, SEE, v);
      const r = await run(finder, v, [1, 3, SEE, SEE]), b = r.box, k = side, s = r.score[0], box = [x + b[0] * k, y + b[1] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k];
      return { box: s >= SURE && box[2] > 0 && box[3] > 0 ? box : null, score: s };
    }
    // a cube far away is too small in the whole picture: then its parts are looked at, some with every picture
    async parts(f) {
      const L = Math.max(this.w, this.h) / 2.4, nx = Math.max(1, Math.ceil(this.w / L * 1.25)), ny = Math.max(1, Math.ceil(this.h / L * 1.25)), of = (n, all) => (n < 2 ? (all - L) / 2 : 0), step = (n, all) => (n < 2 ? 0 : (all - L) / (n - 1)); let best = null;
      for (let i = 0; i < 3; i++) { const p = this.tries++ % (nx * ny), z = await this.look(f, of(nx, this.w) + p % nx * step(nx, this.w), of(ny, this.h) + Math.floor(p / nx) * step(ny, this.h), L); if (z.box && (!best || z.score > best.score)) best = z; }
      return best;
    }
    // around a place: four times as wide as the cube there
    around(f, b) { const L = Math.max(b[2], b[3]) * 4; return this.look(f, b[0] + b[2] / 2 - L / 2, b[1] + b[3] / 2 - L / 2, L); }
    async find(f) {
      const less = 0.25 * Math.max(this.w, this.h);
      // (where it was a moment ago it mostly still is: one look, not two)
      if (this.now && !this.missed && Math.max(this.now[2], this.now[3]) < less) { const z = await this.around(f, this.now); if (z.box) return z.box; }
      const whole = await this.look(f), near = whole.box || this.now;
      if (near && Math.max(near[2], near[3]) < less) { const z = await this.around(f, near); if (z.box) return z.box; }
      if (whole.box || this.now) return whole.box;
      const p = await this.parts(f); if (!p) return null;
      return (await this.around(f, p.box)).box;
    }
    /** where the cube is in this picture, smoothed */
    async track(f) {
      const b = await this.find(f);
      if (!b) { if (++this.missed > 8) this.now = null; } else { this.missed = 0; this.now = this.now && over(this.now, b) >= 0.3 ? this.now.map((p, i) => p + (b[i] - p) * 0.6) : b; }
      return this.now;
    }
    /** the sides of the cube a palm is at (FilmHands.sides), null: not looked for */
    async palms(f, box) {
      if (!hands) return null;
      const w = Math.max(box[2], box[3]), side = w * WIDE; this.put(palm, HAND, f, box[0] + box[2] / 2 - side / 2, box[1] + box[3] / 2 - side / 2, side, '#000');
      const p = palm.getImageData(0, 0, HAND, HAND).data, v = new Float32Array(3 * HAND * HAND); for (let i = 0, k = 0; i < p.length; i += 4) { v[k++] = p[i] / 255; v[k++] = p[i + 1] / 255; v[k++] = p[i + 2] / 255; }
      const r = Object.values(await hands.run({ [hands.inputNames[0]]: new ort.Tensor('float32', v, [1, HAND, HAND, 3]) })), get = async n => { const t = r.find(x => x.dims[2] === n); return t.getData ? t.getData() : t.data; };
      return FilmHands.sides(FilmHands.palms(await get(18), await get(1), WIDE), box[2] / w, box[3] / w);
    }
    /** the reading of a picture whose cube stands in this box */
    async read(f, box) {
      const side = Math.max(box[2], box[3]) * 1.5; this.put(large, READ, f, box[0] + box[2] / 2 - side / 2, box[1] + box[3] / 2 - side / 2, side, '#000');
      const v = new Float32Array(3 * READ * READ), p = layers(large, READ, v), thumb = new Float32Array(THUMB * THUMB), cell = 9;
      for (let y = 0; y < 216; y++) for (let x = 0; x < 216; x++) { const i = 4 * ((y + 4) * READ + x + 4); thumb[Math.floor(y / cell) * THUMB + Math.floor(x / cell)] += (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / (255 * cell * cell); }
      const r = await run(reader, v, [1, 3, READ, READ]); return { present: r.present, st: r.stickers, turn: r.turning[0], ori: r.orientation, thumb };
    }
  }
  const over = (a, b) => { const x = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])), y = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])); return x * y / (a[2] * a[3] + b[2] * b[3] - x * y || 1); };
  return { open, Film, get on() { return on; } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmEyes };
