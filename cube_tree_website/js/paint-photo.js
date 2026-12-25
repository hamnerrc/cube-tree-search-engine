/**
 * The colors of a cube out of a photo that shows three sides, worked out from its pixels alone (in the page and in Node alike).
 * find(image): where the cube is, as seven points. read(image, points, before): which color each of the 27 stickers has, how sure that is, and
 * which sides they are. image: { data (RGBA), width, height }.
 *
 * The seven points: the corner next to the camera, the three corners beside it, and the three across a side from it. The sides are numbered by the
 * axis they stand on: side k has the corners 0, 1 + i, 4 + k and 1 + j, i and j being the two other axes.
 */
'use strict';

const PaintPhoto = (() => {
  const inNode = typeof module !== 'undefined' && module.exports;
  const Known = inNode ? require('./paint-cube.js').PaintCube : PaintCube, layout = inNode ? require('./pixel-cube.js').PC_STICKERS : PC_STICKERS;
  const FRAME = [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(p => p.map(v => v * 1.5));
  const others = k => [(k + 1) % 3, (k + 2) % 3];

  // ---- where the cube is
  // A view: { x, y: the middle of the cube in the picture, s: the size of a cell there, r: turned how (rows), q: how strong the perspective is }
  const STRAIGHT = [[1, 0, -1].map(v => v / Math.SQRT2), [-1, 2, -1].map(v => v / Math.sqrt(6)), [1, 1, 1].map(v => v / Math.sqrt(3))];
  const turned = (r, axis, a) => { const c = Math.cos(a), s = Math.sin(a), i = (axis + 1) % 3, j = (axis + 2) % 3, o = r.map(x => x.slice()); for (let k = 0; k < 3; k++) { o[i][k] = c * r[i][k] - s * r[j][k]; o[j][k] = s * r[i][k] + c * r[j][k]; } return o; };
  const at = (v, p) => { const { r } = v, d = [0, 1, 2].map(k => r[k][0] * p[0] + r[k][1] * p[1] + r[k][2] * p[2]), f = v.s / (1 - v.q * d[2]); return [v.x + d[0] * f, v.y - d[1] * f]; };
  const pointsOf = v => FRAME.map(p => at(v, p));

  // The picture made small, and for each of its pixels how much the colors change there and in which direction
  function edges(image, long) {
    const k = Math.min(1, long / Math.max(image.width, image.height)), w = Math.max(8, Math.round(image.width * k)), h = Math.max(8, Math.round(image.height * k)), small = [0, 1, 2].map(() => new Float32Array(w * h)), { data, width } = image;
    for (let y = 0; y < h; y++) {
      const y0 = Math.floor(y * image.height / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * image.height / h));
      for (let x = 0; x < w; x++) {
        const x0 = Math.floor(x * width / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * width / w));
        let r = 0, g = 0, b = 0, n = 0;
        for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const p = (v * width + u) * 4; r += data[p]; g += data[p + 1]; b += data[p + 2]; n++; }
        const p = y * w + x; small[0][p] = r / n; small[1][p] = g / n; small[2][p] = b / n;
      }
    }
    const xx = new Float32Array(w * h), xy = new Float32Array(w * h), yy = new Float32Array(w * h);
    for (const c of small) {
      // (blurred a little first, both ways)
      const t = new Float32Array(w * h), f = new Float32Array(w * h), cap = (v, m) => (v < 0 ? 0 : v > m ? m : v);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[y * w + x] = (c[y * w + cap(x - 1, w - 1)] + 2 * c[y * w + x] + c[y * w + cap(x + 1, w - 1)]) / 4;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[y * w + x] = (t[cap(y - 1, h - 1) * w + x] + 2 * t[y * w + x] + t[cap(y + 1, h - 1) * w + x]) / 4;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x, gx = (f[p + 1] - f[p - 1]) / 2, gy = (f[p + w] - f[p - w]) / 2; xx[p] += gx * gx; xy[p] += gx * gy; yy[p] += gy * gy; }
    }
    return { w, h, xx, xy, yy, k: w / image.width };
  }

  // the lines of the frame as [from, to, how much it counts]; the middle of every cell and points around it
  const LINES = [], INSIDE = [];
  for (let k = 0; k < 3; k++) {
    const [i, j] = others(k), p = (a, b) => { const o = [0, 0, 0]; o[k] = 1.5; o[i] = a; o[j] = b; return o; };
    for (let n = 1; n < 4; n++) { LINES.push([p(1.5 - n, 1.5), p(1.5 - n, -1.5), n === 3 ? 1.3 : 1]); LINES.push([p(1.5, 1.5 - n), p(-1.5, 1.5 - n), n === 3 ? 1.3 : 1]); }
    const e = [1.5, 1.5, 1.5]; e[k] = -1.5; LINES.push([[1.5, 1.5, 1.5], e, 1.3]);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const [u, v] of [[0, 0], [0.24, 0.24], [-0.24, 0.24], [0.24, -0.24], [-0.24, -0.24]]) INSIDE.push(p(a + u, b + v));
  }
  const ALONG = [1, 3, 5, 7, 9, 11].map(v => v / 12), FULL = 22;
  /**
   * How well a view fits: the picture changes across every line of the frame and stays the same inside the cells. About 1 at best, about 0 for
   * a frame laid anywhere. all: every point, else a part of them.
   */
  function fit(E, v, all) {
    const { w, h, xx, xy, yy } = E;
    const aside = Math.min(1.3, 0.13 * v.s);
    let line = 0, count = 0, flat = 0, n = 0;
    for (const [a, b, much] of LINES) {
      const p = at(v, a), q = at(v, b), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      for (let i = all ? 0 : 1; i < 6; i += all ? 1 : 3) {
        const x = p[0] + dx * ALONG[i], y = p[1] + dy * ALONG[i];
        let best = 0;
        for (let o = -aside; o < 1.5 * aside; o += aside) {
          const u = Math.round(x + nx * o), t = Math.round(y + ny * o);
          if (u < 0 || t < 0 || u >= w || t >= h) continue;
          const g = t * w + u, e = xx[g] * nx * nx + 2 * xy[g] * nx * ny + yy[g] * ny * ny;
          if (e > best) best = e;
        }
        line += much * Math.min(1, Math.sqrt(best) / FULL); count += much;
      }
    }
    for (let i = 0; i < INSIDE.length; i += all ? 1 : 5) {
      const p = at(v, INSIDE[i]), u = Math.round(p[0]), t = Math.round(p[1]);
      n++;
      if (u < 0 || t < 0 || u >= w || t >= h) { flat += 1; continue; }
      flat += Math.min(1, Math.sqrt(xx[t * w + u] + yy[t * w + u]) / FULL);
    }
    return line / count - flat / n;
  }

  // steps of a view: aside, up, nearer, three turns, perspective
  const moved = (v, k, d) => (k === 0 ? { ...v, x: v.x + d * v.s } : k === 1 ? { ...v, y: v.y + d * v.s } : k === 2 ? { ...v, s: v.s * Math.exp(d) } : k < 6 ? { ...v, r: turned(v.r, k - 3, d) } : { ...v, q: Math.max(0.015, Math.min(0.16, v.q + d * 0.2)) });
  function better(value, v, step, least) {
    let best = value(v);
    for (let d = step; d > least; d /= 2) {
      for (let again = true, round = 0; again && round < 4; round++) {
        again = false;
        for (let k = 0; k < 7; k++) for (const s of [d, -d]) { const u = moved(v, k, s), x = value(u); if (x > best) { best = x; v = u; again = true; break; } }
      }
    }
    return { v, value: best };
  }
  const TILTS = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]];
  /**
   * { points, sure } step by step (a generator: the page stays alive in between), sure from 0 to 1. Nothing like a cube: null.
   */
  function* finding(image) {
    // (three sizes: the smaller the picture, the further off a frame may lie and still be drawn to the cube)
    const S = edges(image, 100), E = edges(image, 150), M = edges(image, 300), long = Math.max(S.w, S.h), short = Math.min(S.w, S.h), up = (v, k) => ({ ...v, x: v.x * k, y: v.y * k, s: v.s * k });
    const far = (a, b) => Math.max(...pointsOf(a).map(p => Math.min(...pointsOf(b).map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))))) / a.s;
    let starts = [];
    for (let roll = 0; roll < 6; roll++) {
      for (const [a, b] of TILTS) {
        const r = turned(turned(turned(STRAIGHT, 2, roll * Math.PI / 9), 0, a), 1, b);
        for (let s = short / 4.3; s > long / 13; s /= 1.17) {
          const step = 0.5 * s, rx = Math.min(1.8 * s, 0.44 * S.w), ry = Math.min(1.8 * s, 0.44 * S.h);
          for (let y = ry; y <= S.h - ry + 0.5; y += step) for (let x = rx; x <= S.w - rx + 0.5; x += step) { const v = { x, y, s, r, q: 0.08 }; starts.push({ f: fit(S, v, false), v }); }
        }
        starts.sort((p, q) => q.f - p.f); starts.length = Math.min(starts.length, 1500);
      }
      yield;
    }
    // the best of those that are not the same place again, each drawn to the cube in ever larger pictures; when nothing fits well, more of them
    const apart = (l, n, d) => { const o = []; for (const x of l) if (o.length < n && !o.some(u => far(u.v, x.v) < d)) o.push(x); return o; };
    const places = apart(starts, 240, 0.4), down = (p, q) => q.value - p.value;
    let l = [];
    for (const [from, to, keep] of [[0, 60, 14], [60, 240, 40]]) {
      let part = [];
      for (const { v } of places.slice(from, to)) { part.push(better(u => fit(S, u, true), v, 0.16, 0.05)); if (part.length % 12 === 0) yield; }
      const next = [];
      for (const { v } of apart(part.sort(down), keep, 0.3)) { next.push(better(u => fit(E, u, true), up(v, E.k / S.k), 0.1, 0.02)); if (next.length % 8 === 0) yield; }
      part = apart(next.sort(down), 4, 0.2).flatMap(({ v }) => [0.03, 0.07, 0.12].map(q => better(u => fit(M, u, true), up({ ...v, q }, M.k / E.k), 0.08, 0.004)));
      l = l.concat(part).sort(down);
      if (l.length && l[0].value > 0.62) break;
      yield;
    }
    if (!l.length) return null;
    return { points: pointsOf(l[0].v).map(p => p.map(c => c / M.k)), sure: Math.max(0, Math.min(1, l[0].value)), view: up(l[0].v, 1 / M.k) };
  }
  function find(image) { const g = finding(image); for (;;) { const { done, value } = g.next(); if (done) return value; } }

  // ---- the colors
  // cell n of the 27: side k = n / 9, a and b steps away from the corner next to the camera along the two other axes
  const CELLS = Array.from({ length: 27 }, (_, n) => ({ k: Math.floor(n / 9), a: Math.floor(n % 9 / 3), b: n % 3 }));
  const quad = (points, k) => { const [i, j] = others(k); return [points[0], points[1 + i], points[4 + k], points[1 + j]]; };
  // (u, v) from 0 to 1 on a side, seen in perspective
  function onto([p, q, r, s]) {
    const dx1 = q[0] - r[0], dx2 = s[0] - r[0], dy1 = q[1] - r[1], dy2 = s[1] - r[1], sx = p[0] - q[0] + r[0] - s[0], sy = p[1] - q[1] + r[1] - s[1], d = dx1 * dy2 - dx2 * dy1 || 1e-9;
    const g = (sx * dy2 - dx2 * sy) / d, h = (dx1 * sy - sx * dy1) / d;
    return (u, v) => { const w = g * u + h * v + 1; return [((q[0] - p[0] + g * q[0]) * u + (s[0] - p[0] + h * s[0]) * v + p[0]) / w, ((q[1] - p[1] + g * q[1]) * u + (s[1] - p[1] + h * s[1]) * v + p[1]) / w]; };
  }
  // A color as [lightness, red against green, yellow against blue], evenly spaced for the eye; half the light multiplies all three by the same number
  const LINEAR = Float32Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const lab = (r, g, b) => { const x = Math.cbrt((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = Math.cbrt(0.2126 * r + 0.7152 * g + 0.0722 * b), z = Math.cbrt((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * y, 500 * (x - y), 200 * (y - z)]; };
  const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), middle = l => l.sort((a, b) => a - b)[l.length >> 1];
  // the color of each cell without glare and print, and which part of the cell has it
  function look(image, points) {
    const { data, width, height } = image, maps = [0, 1, 2].map(k => onto(quad(points, k)));
    return CELLS.map(({ k, a, b }) => {
      const l = []; let rgb = [0, 0, 0], out = 0;
      for (let i = 0; i < 81; i++) {
        const [x, y] = maps[k]((a + 0.2 + 0.075 * (i % 9)) / 3, (b + 0.2 + 0.075 * Math.floor(i / 9)) / 3), u = Math.floor(x), v = Math.floor(y);
        if (u < 0 || v < 0 || u >= width || v >= height) { out++; continue; }
        const p = (v * width + u) * 4;
        l.push([lab(LINEAR[data[p]], LINEAR[data[p + 1]], LINEAR[data[p + 2]]), data[p], data[p + 1], data[p + 2]]);
      }
      if (out > 20) return { x: null, rgb, even: 0 };
      l.sort((p, q) => p[0][0] - q[0][0]);
      const part = l.slice(Math.floor(l.length * 0.15), Math.floor(l.length * 0.7)), x = [0, 1, 2].map(c => middle(part.map(p => p[0][c]))), near = l.filter(p => away(p[0], x) < 14);
      rgb = [1, 2, 3].map(c => Math.round(middle(part.map(p => p[c]))));
      return { x, rgb, even: near.length / l.length };
    });
  }

  // How the six colors of cubes look (in the order of PaintCube.COLORS) and what light does to them
  const CUBES = ['f0f0f0 b81230 009b48 ffd500 ff5800 0046ad', 'f5f5f5 e2352e 46cd46 f5e628 ff8220 2a6fe6', 'e8e8e8 c8232d 1e8c46 ebc81e ec6a1e 28509b'].map(t => t.split(' ').map(h => [0, 2, 4].map(i => LINEAR[parseInt(h.slice(i, i + 2), 16)])));
  const LIGHTS = [-1, -0.5, 0, 0.5, 1, 1.5, 2, 2.6].flatMap(t => [-1, 0, 1].map(g => [Math.exp(0.2 * t), Math.exp(0.07 * g), Math.exp(-0.42 * t), 0.7 * t * t + g * g]));
  // (the last number: how unusual a light is)
  const LOOKS = CUBES.flatMap(c => LIGHTS.map(l => ({ usual: c.map(rgb => lab(...rgb.map((v, i) => v * l[i]))), rare: l[3] })));
  const WL = 1 / 81, WC = 1 / 36, KEEP = 1 / 81, STRANGE = 0.004;   // how far a sticker is from its color and a cube's color from the usual one (one over the square)
  const off = (x, g, m) => WL * (x[0] - g * m[0]) ** 2 + WC * ((x[1] - g * m[1]) ** 2 + (x[2] - g * m[2]) ** 2);
  /**
   * The six colors as this photo has them and the light on each side: from one guess, better step by step. sure[n]: the color of a cell that is
   * known, or -1; trust: how many cells such a one counts for. { m: the colors, g: the light, fit }
   */
  function settle(seen, start, sure, rounds, trust = 1) {
    let m = start.m || start.usual, g = start.g || [0, 1, 2].map((k) => {
      let best = -Infinity, at = 1;
      for (let v = 0.45; v < 1.5; v *= 1.12) { let s = 0; for (let n = k * 9; n < k * 9 + 9; n++) if (seen[n].x) { let e = STRANGE; for (let c = 0; c < 6; c++) if (sure[n] < 0 || sure[n] === c) e += Math.exp(-off(seen[n].x, v, m[c]) / 2); s += Math.log(e); } if (s > best) { best = s; at = v; } }
      return at;
    });
    const { usual, rare } = start;
    let fit = 0;
    for (let round = 0; round <= rounds; round++) {
      const up = m.map(() => [0, 0, 0]), down = m.map(() => 0), gu = [0, 0, 0], gd = [0, 0, 0];
      fit = 0;
      for (let n = 0; n < 27; n++) {
        const { x, even } = seen[n], k = Math.floor(n / 9);
        if (!x) continue;
        const e = m.map((c, i) => (sure[n] < 0 || sure[n] === i ? Math.exp(-off(x, g[k], c) / 2) : 0)), all = e.reduce((a, b) => a + b, STRANGE);
        fit += Math.log(all);
        for (let c = 0; c < 6; c++) {
          const r = (trust > 1 && sure[n] >= 0 ? trust * (sure[n] === c) : e[c] / all) * (even < 0.5 ? 0.3 : 1);
          if (r < 1e-6) continue;
          for (let i = 0; i < 3; i++) { const w = i ? WC : WL; up[c][i] += r * g[k] * x[i]; gu[k] += r * w * x[i] * m[c][i]; gd[k] += r * w * m[c][i] ** 2; }
          down[c] += r * g[k] ** 2;
        }
      }
      m.forEach((c, i) => { fit -= KEEP / 2 * away(c, usual[i]) ** 2; });
      if (round === rounds) break;
      // (each color drawn to what is seen of it, and held near the usual one: by itself where nothing of it is seen)
      m = m.map((c, i) => c.map((v, j) => (up[i][j] * WC + usual[i][j] * KEEP) / (down[i] * WC + KEEP)));
      g = g.map((v, k) => (gd[k] ? Math.max(0.3, Math.min(1.9, gu[k] / gd[k])) : v));
    }
    return { m, g, usual, rare, fit: fit - rare };
  }

  // ---- which sides they are
  const PLACE = new Map(layout.map((s, i) => [s.pos.map(v => Math.round(v * 2)).join(), i]));
  // the 24 ways the cube can stand: [the sticker of each cell]
  const STANDS = [];
  for (const p of [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]]) for (let s = 0; s < 8; s++) {
    const sign = [0, 1, 2].map(i => (s >> i & 1 ? -1 : 1)), odd = p[(p.indexOf(0) + 1) % 3] !== 1;
    if (sign[0] * sign[1] * sign[2] * (odd ? -1 : 1) < 0) continue;
    STANDS.push(CELLS.map(({ k, a, b }) => { const [i, j] = others(k), v = [0, 0, 0], o = [0, 0, 0]; v[k] = 1.5; v[i] = 1 - a; v[j] = 1 - b; for (let x = 0; x < 3; x++) o[p[x]] = sign[x] * v[x]; return PLACE.get(o.map(y => Math.round(y * 2)).join()); }));
  }
  const MID = [4, 13, 22];   // the centers among the cells

  /**
   * image and points as above. before: { likes: what earlier photos say (as returned), given: the stickers known already }; fixed: { cell: color } what
   * the solver said about this photo. Returns { cells: [{ sticker, color ('X': not sure), rgb }], likes, given: with what is sure filled in, clash: how
   * many stickers are not as given before, which: is it sure which sides these are }, or null when it cannot be a cube.
   */
  function read(image, points, before = {}, fixed = {}) {
    const seen = look(image, points), free = CELLS.map((_, n) => (fixed[n] ? Known.COLORS.indexOf(fixed[n]) : -1)), given = before.given || Known.EMPTY;
    const guesses = LOOKS.map(l => settle(seen, l, free, 2)).sort((a, b) => b.fit - a.fit).slice(0, 6).map(s => settle(seen, s, free, 5));
    const stands = STANDS.map((stand) => {
      const sure = free.slice();
      for (const n of MID) { const c = Known.COLORS.indexOf(Known.SOLVED[stand[n]]); if (sure[n] >= 0 && sure[n] !== c) return null; sure[n] = c; }
      const best = guesses.map(s => settle(seen, s, sure, 4)).reduce((a, b) => (b.fit > a.fit ? b : a));
      return { stand, best, sure };
    }).filter(Boolean).sort((a, b) => b.best.fit - a.best.fit);
    if (!stands.length) return null;
    const weigh = (s) => {
      const likes = new Float64Array(324).fill(1), mine = s.mine = CELLS.map((_, n) => {
        const { x, even } = seen[n], k = Math.floor(n / 9);
        if (s.sure[n] >= 0) return s.best.m.map((_c, c) => (c === s.sure[n] ? 1 : 1e-4));
        if (!x) return s.best.m.map(() => 1);
        const e = s.best.m.map(c => Math.exp(-0.7 * off(x, s.best.g[k], c) / 2) + (even < 0.5 ? 0.3 : 0.012));
        return e.map(v => v / 1.012);
      });
      CELLS.forEach((_, n) => { for (let c = 0; c < 6; c++) likes[s.stand[n] * 6 + c] = mine[n][c]; });
      s.likes = likes;
      const all = likes.slice(); for (let i = 0; i < 324; i++) { if (before.likes) all[i] *= before.likes[i]; const g = given[Math.floor(i / 6)]; if (g !== 'X' && i / 6 % 9 !== 4 && Math.floor(i / 6) % 9 !== 4) all[i] *= g === Known.COLORS[i % 6] ? 1 : 0.004; }
      s.all = all; s.ways = Known.weight(all);
      s.value = s.best.fit + Math.log(s.ways || 1e-300);
      return s;
    };
    const top = stands.slice(0, 5).map(weigh).sort((a, b) => b.value - a.value), first = top[0], which = !top[1] || first.value - top[1].value > 5, out = [...given];
    // the centers are known now, and show what this cube's colors look like
    if (which) { first.lead = top[1] ? first.value - top[1].value : 99; first.best = settle(seen, first.best, first.sure, 6, 4); weigh(first); }
    const p = Known.chances(first.all);
    if (!p) return null;
    // A color counts as seen when the sticker is near it and far from every other. A side seen at a slant mirrors the room, so there it has to be further.
    const size = [0, 1, 2].map((k) => { const q = quad(points, k); return Math.abs(q.reduce((a, [x, y], i) => a + x * q[(i + 1) % 4][1] - y * q[(i + 1) % 4][0], 0)) / 2; }), most = Math.max(...size);
    const middles = MID.map(n => Known.COLORS[first.sure[n]]);
    const cells = first.stand.map((sticker, n) => {
      const k = Math.floor(n / 9), { x, even, rgb } = seen[n], cell = { sticker, color: 'X', rgb, margin: 0 }, chance = c => p[sticker * 6 + c];
      if (free[n] >= 0 || (which && n % 9 === 4)) return { ...cell, color: Known.COLORS[free[n] >= 0 ? free[n] : first.sure[n]], margin: 1000 };
      if (!x) return cell;
      const d = first.best.m.map(c => off(x, first.best.g[k], c)), l = [0, 1, 2, 3, 4, 5].sort((i, j) => d[i] - d[j]), sure = [0, 1, 2, 3, 4, 5].reduce((i, j) => (chance(j) > chance(i) ? j : i));
      cell.best = Known.COLORS[l[0]]; cell.off = d[l[0]]; cell.margin = d[l[1]] - d[l[0]]; cell.slant = size[k] / most;
      if (!which || even < 0.45) return cell;
      const mid = seen[MID[k]];
      if (mid.x && mid.even > 0.6 && away(x, mid.x) < 5) { cell.color = middles[k]; cell.margin = Math.max(cell.margin, 30); return cell; }
      const need = 5 + 25 * Math.max(0, Math.min(1, (0.62 - cell.slant) / 0.2));
      if (d[l[0]] < 9 && cell.margin > need && chance(l[0]) > 0.4) cell.color = cell.best;
      else if (chance(sure) > 0.99 && d[sure] < 9 && d[sure] - d[l[0]] < 3 && cell.slant > 0.5) cell.color = Known.COLORS[sure];
      return cell;
    });
    // two that look the same on one side are the same color, and two far apart are not: where that does not come out, neither is sure
    const doubt = new Set();
    cells.forEach((c, n) => { for (let m = Math.floor(n / 9) * 9; m < n; m++) { const d = cells[m]; if (!seen[n].x || !seen[m].x || c.color === 'X' || d.color === 'X') continue; const o = away(seen[n].x, seen[m].x); if (c.color !== d.color ? o < 9 : seen[n].even > 0.45 && seen[m].even > 0.45 && o > 45) { doubt.add(n); doubt.add(m); } } });
    for (const n of doubt) if (cells[n].margin < 1000) cells[n].color = 'X';
    let clash = 0;
    for (const c of cells) { const g = given[c.sticker]; if (c.sticker % 9 === 4) continue; if (g === 'X') out[c.sticker] = c.color; else if (c.color !== 'X' && c.color !== g) clash++; }
    // what no cube can have is not kept: the least sure of the stickers in question goes, until the rest fits
    for (let w = Known.wrong(out.join('')); w; w = Known.wrong(out.join(''))) {
      const l = cells.filter(c => c.color !== 'X' && c.sticker % 9 !== 4 && given[c.sticker] === 'X' && (!w.places.length || w.places.some(q => q.includes(c.sticker)))).sort((a, b) => a.margin - b.margin);
      if (!l.length) break;
      l[0].color = out[l[0].sticker] = 'X';
    }
    return { cells, likes: before.likes ? first.likes.map((v, i) => v * before.likes[i]) : first.likes, given: out.join(''), clash, which, lead: first.lead || 0 };
  }
  return { CELLS, STANDS, quad, onto, look, settle, read, FRAME, LINES, others, at, pointsOf, turned, STRAIGHT, edges, fit, better, finding, find };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { PaintPhoto };
