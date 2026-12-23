/**
 * Pixel-art pictures of alg-set cases: a last-layer case as
 * the classic top view (the U face and the top row of each side), a last-slot
 * case as a small 3D cube (pixel-cube.js) so the slot shows. Stickers a set
 * does not look at are grey (AlgSets.maskedLabels). Colours: yellow on top,
 * green in front, as the cube sits after a white cross.
 */
'use strict';

const CaseDiagram = (() => {
  const COLOUR_OF_FACE = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R', '.': 'X' };
  const HEX = {
    Y: '#ffd500', W: '#e9e9e4', G: '#17c84c', B: '#1e5bff', O: '#ff8a00', R: '#e8231c', X: '#5d5d5a',
  };
  const LIGHT = {
    Y: '#fff27a', W: '#ffffff', G: '#5cf58a', B: '#6f9bff', O: '#ffb45c', R: '#ff6a5c', X: '#7a7a76',
  };

  const toColours = labels => [...labels].map(c => COLOUR_OF_FACE[c] || 'X').join('');

  const S = 6, G = 1, T = 2;
  const FACE = 3 * S + 2 * G;               // 20
  const SIZE = T + G + FACE + G + T + 2;    // 28 with a 1-pixel margin
  const STRIPS = {
    back: [47, 46, 45], front: [18, 19, 20], left: [36, 37, 38], right: [11, 10, 9],
  };

  function topView(canvas, labels, opts = {}) {
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, SIZE, SIZE);
    const col = c => COLOUR_OF_FACE[c] || 'X';
    const fill = (key, x, y, w, h) => {
      ctx.fillStyle = HEX[key]; ctx.fillRect(x, y, w, h);
      if (w > 2 && h > 2) { ctx.fillStyle = LIGHT[key]; ctx.fillRect(x, y, w - 1, 1); ctx.fillRect(x, y, 1, h - 1); }
    };
    const x0 = 1 + T + G, y0 = 1 + T + G;
    if (opts.body) { ctx.fillStyle = opts.body; ctx.fillRect(x0 - 1, y0 - 1, FACE + 2, FACE + 2); }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      fill(col(labels[r * 3 + c]), x0 + c * (S + G), y0 + r * (S + G), S, S);
    }
    STRIPS.back.forEach((f, k) => fill(col(labels[f]), x0 + k * (S + G), 1, S, T));
    STRIPS.front.forEach((f, k) => fill(col(labels[f]), x0 + k * (S + G), y0 + FACE + G, S, T));
    STRIPS.left.forEach((f, k) => fill(col(labels[f]), 1, y0 + k * (S + G), T, S));
    STRIPS.right.forEach((f, k) => fill(col(labels[f]), x0 + FACE + G, y0 + k * (S + G), T, S));
  }

  // Every tile shows the cube from the same side, so the pixels are worked out once: each is a sticker
  // in one of three tones, or fixed (body, outline, nothing). A picture only fills in the colours.
  let iso = null, isoLine = '';
  const rgba = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  function isoMap(line) {
    if (iso && isoLine === line) return iso;
    isoLine = line;
    const c = document.createElement('canvas');
    c.width = 170; c.height = 153;
    const cube = new PixelCube(c, { resolution: 'chunky', backFaces: false });
    cube.setTheme({ clear: true, floorShadow: false, line });
    cube.zoomBy(1.75); // a tile shows the cube, not room to orbit it
    const tones = Object.fromEntries(Object.entries(cube.palette).map(([k, t]) => [k, t.map(x => rgba(...x))]));
    const MARK = 77;
    cube.palette = Object.fromEntries(Array.from({ length: 54 }, (_, i) => [`s${i}`, [0, 1, 2].map(t => [i, t, MARK])]));
    cube.setFacelets(Array.from({ length: 54 }, (_, i) => `s${i}`));
    const d = cube.img.data, w = cube.img.width, h = cube.img.height, base = new Uint32Array(w * h), at = [], what = [];
    for (let p = 0; p < base.length; p++) {
      const o = 4 * p;
      if (!d[o + 3]) continue;
      if (d[o + 2] === MARK && d[o] < 54 && d[o + 1] < 3) { at.push(p); what.push(3 * d[o] + d[o + 1]); } else base[p] = rgba(d[o], d[o + 1], d[o + 2]);
    }
    iso = { w, h, base, at: Uint32Array.from(at), what: Uint8Array.from(what), tones };
    return iso;
  }
  function cubeView(canvas, labels, opts = {}) {
    const m = isoMap(opts.line || '#f1f1ee');
    const fill = new Uint32Array(162);
    for (let i = 0; i < 54; i++) fill.set(m.tones[COLOUR_OF_FACE[labels[i]] || 'X'], 3 * i);
    canvas.width = m.w;
    canvas.height = m.h;
    const px = m.base.slice();
    for (let j = 0; j < m.at.length; j++) px[m.at[j]] = fill[m.what[j]];
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), m.w, m.h), 0, 0);
  }

  function draw(canvas, setId, stateLabels, opts = {}) {
    const labels = AlgSets.maskedLabels(opts.mask || setId, AlgSets.toCubie(stateLabels));
    if (AlgSets.SET_BY_ID[setId].slot) cubeView(canvas, labels, opts);
    else topView(canvas, labels, opts);
  }

  return { draw, warm: isoMap, topView, cubeView, toColours, COLOUR_OF_FACE, SIZE };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CaseDiagram };
}
