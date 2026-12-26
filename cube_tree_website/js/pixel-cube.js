/**
 * The cube simulator and visualiser.
 */
'use strict';

// Each face: its outward normal and the 3D directions of its rows (down the
// face) and columns (across), as the facelet layout reads a face from outside.
const PC_FACES = [
  { n: [0, 1, 0], row: [0, 0, 1], col: [1, 0, 0] },   // U: rows from the back toward the front
  { n: [1, 0, 0], row: [0, -1, 0], col: [0, 0, -1] }, // R
  { n: [0, 0, 1], row: [0, -1, 0], col: [1, 0, 0] },  // F
  { n: [0, -1, 0], row: [0, 0, -1], col: [1, 0, 0] }, // D: rows from the front toward the back
  { n: [-1, 0, 0], row: [0, -1, 0], col: [0, 0, 1] }, // L
  { n: [0, 0, -1], row: [0, -1, 0], col: [-1, 0, 0] }, // B
];

function stickerLayout() {
  const out = [];
  PC_FACES.forEach((f, face) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cubie = [0, 1, 2].map(k => f.n[k] + (r - 1) * f.row[k] + (c - 1) * f.col[k]);
        out.push({ face, n: f.n, row: f.row, col: f.col, cubie, pos: cubie.map((v, k) => v + f.n[k] / 2) });
      }
    }
  });
  return out;
}
const PC_STICKERS = stickerLayout();

const PC_MOVE_BASE = {
  R: [0, [1], -1], L: [0, [-1], 1], M: [0, [0], 1], x: [0, [-1, 0, 1], -1], r: [0, [0, 1], -1], l: [0, [-1, 0], 1],
  U: [1, [1], -1], D: [1, [-1], 1], E: [1, [0], 1], y: [1, [-1, 0, 1], -1], u: [1, [0, 1], -1], d: [1, [-1, 0], 1],
  F: [2, [1], -1], B: [2, [-1], 1], S: [2, [0], -1], z: [2, [-1, 0, 1], -1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1],
};

function moveGeometry(token) {
  const m = /^([URFDLBMESxyzurfdlb])(2'|2|'|)$/.exec(token || '');
  if (!m) return null;
  const [axis, layers, dir] = PC_MOVE_BASE[m[1]];
  const q = m[2] === "'" ? -dir : m[2].startsWith('2') ? 2 * dir : dir;
  return { axis, layers, quarters: q };
}

function rotateVec(v, axis, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const [x, y, z] = v;
  if (axis === 0) return [x, y * c - z * s, y * s + z * c];
  if (axis === 1) return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}

const posKey = p => p.map(v => Math.round(v * 2)).join(',');
const PC_INDEX_BY_POS = new Map(PC_STICKERS.map((s, i) => [posKey(s.pos), i]));

function geometryPerm(token) {
  const g = moveGeometry(token);
  if (!g) return null;
  const perm = Array.from({ length: 54 }, (_, i) => i);
  const angle = g.quarters * Math.PI / 2;
  PC_STICKERS.forEach((s, j) => {
    if (!g.layers.includes(Math.round(s.cubie[g.axis]))) return;
    const i = PC_INDEX_BY_POS.get(posKey(rotateVec(s.pos, g.axis, angle)));
    perm[i] = j;
  });
  return perm;
}

const PC_COLOURS = {
  W: ['#ffffff', '#e9e9e4', '#b9b9b2'],
  Y: ['#fff27a', '#ffd500', '#c9a200'],
  G: ['#5cf58a', '#17c84c', '#0e8c35'],
  B: ['#6f9bff', '#1e5bff', '#1238b0'],
  R: ['#ff6a5c', '#e8231c', '#a51510'],
  O: ['#ffb45c', '#ff8a00', '#c26400'],
  X: ['#7a7a76', '#5d5d5a', '#3f3f3d'], // a sticker that does not matter (alg-set case pictures)
  _: ['#e2e2dc', '#d2d2cb', '#bcbcb5'], // left out of a comparison
};
// told apart with any kind of colour blindness: the closest two are twice as far apart as in the usual set (CIEDE2000 19 against 9)
const PC_COLOURS_BLIND = {
  W: ['#ffffff', '#f4f4f0', '#b5b5b2'],
  Y: ['#f6e352', '#f2d600', '#b39e00'],
  G: ['#52c4ab', '#00a884', '#007c62'],
  B: ['#5e78c9', '#1238b0', '#0d2982'],
  R: ['#a55a5e', '#7a0c12', '#5a090d'],
  O: ['#e59452', '#d96200', '#a14900'],
  X: PC_COLOURS.X,
  _: PC_COLOURS._,
};
// the plastic: [body colours, half the width of a sticker]
const PC_PLASTIC = {
  black: [['#3a3a3a', '#1c1c1c', '#0c0c0c'], 0.41],
  white: [['#f2f2ee', '#cfcfc9', '#a8a8a2'], 0.41],
  stickerless: [['#3a3a3a', '#1c1c1c', '#0c0c0c'], 0.472],
};
// the profile's choice for every cube on the site
function cubeLook() {
  const p = typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null, prefs = (p && p.prefs) || {};
  const plastic = PC_PLASTIC[prefs.plastic] ? prefs.plastic : 'black', blind = prefs.stickers === 'blind';
  return { key: `${plastic}${blind ? '-blind' : ''}`, colours: blind ? PC_COLOURS_BLIND : PC_COLOURS, body: PC_PLASTIC[plastic][0], half: PC_PLASTIC[plastic][1] };
}

const PC_RING = [214, 40, 214];   // unlike every sticker
const PC_RESOLUTIONS = { chunky: 170, fine: 400, smooth: 0 };

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PC_ZOOM = [0.55, 2.6]; // the zoom range

// one row of the picture (a function of its own, so that the browser has it compiled after a few rows)
function pcRow(out, ib, sb, kinds, tones, lineInk, W, last, y, x0, x1) {
  for (let x = x0, p = y * W + x0; x <= x1; x++, p++) {
    const qi = ib[p], kind = qi < 0 ? -1 : kinds[qi];
    if (kind < 0 || kind === 2) {
      // the line around the cube
      let k = y > 0 ? ib[p - W] : -1;
      if (!(k >= 0 && kinds[k] !== 2)) { k = y < last ? ib[p + W] : -1; if (!(k >= 0 && kinds[k] !== 2)) { k = x > 0 ? ib[p - 1] : -1; if (!(k >= 0 && kinds[k] !== 2)) k = x < W - 1 ? ib[p + 1] : -1; } }
      if (k >= 0 && kinds[k] !== 2) { out[p] = lineInk; continue; }
      if (kind < 0) continue;
    }
    if (kind === 0 || kind === 3) { out[p] = tones[qi * 3]; continue; }
    let t = sb[p];
    if ((y > 0 && ib[p - W] !== qi) || (x > 0 && ib[p - 1] !== qi)) { if (t > 0) t--; } else if ((y < last && ib[p + W] !== qi) || (x < W - 1 && ib[p + 1] !== qi)) { if (t < 2) t++; }
    out[p] = tones[qi * 3 + t];
  }
}
// one row of a triangle: the nearest piece of each pixel
function pcFill(z, ib, sb, p, minX, maxX, py, ax, ay, ad, bx, by, bd, cx, cy, cd, s, flip, far, qi, shade) {
  const ua = ay - py, ub = by - py, uc = cy - py;
  let inside = false;
  for (let x = minX; x <= maxX; x++, p++) {
    const px = x + 0.5;
    let w0 = (bx - px) * uc - ub * (cx - px), w1 = (cx - px) * ua - uc * (ax - px), w2 = (ax - px) * ub - ua * (bx - px);
    if (flip) { w0 = -w0; w1 = -w1; w2 = -w2; }
    if (w0 < 0 || w1 < 0 || w2 < 0) { if (inside) break; continue; }
    inside = true;
    const depth = (w0 * ad + w1 * bd + w2 * cd) / s + far;
    if (depth < z[p]) { z[p] = depth; ib[p] = qi; sb[p] = shade; }
  }
}

// the corners around these points
function pcHull(points) {
  const flat = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), lower = [], upper = [], cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (const p of flat) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (const p of flat.reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
const pcCss = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const PC_CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

class PixelCube {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.facelets = opts.facelets || SOLVED_FACELETS;
    this.resolution = opts.resolution || 'chunky';
    this.backFaces = opts.backFaces !== false;
    this.yaw = PixelCube.DEFAULT_YAW;
    this.pitch = PixelCube.DEFAULT_PITCH;
    this.zoom = 1;
    this.anim = null; // { axis, layers, angle }
    this.theme = { bg: [22, 22, 24], line: [241, 241, 238], floor: [255, 255, 255, 15] };
    this._look();
    this._raf = 0;
    this.resize();
  }

  _look() {
    const look = cubeLook();
    this.palette = {};
    for (const [k, shades] of Object.entries(look.colours)) this.palette[k] = shades.map(hexToRgb);
    this.bodyRgb = look.body.map(hexToRgb);
    this.half = look.half;
  }
  // the profile's stickers or plastic changed
  refreshLook() { this._look(); this.draw(); }

  setFacelets(f) { this.facelets = f; this.draw(); }
  // stickers with a ring around them, by their place
  setMarks(places = []) { this.marks = new Set(places); this.draw(); }
  /** the sticker at a point of the page, or -1; the hidden faces count where they are shown. reach: pixels beside it that still count */
  stickerAt(x, y, reach = 6) {
    const r = this.canvas.getBoundingClientRect(), px = (x - r.left) * this.W / r.width, py = (y - r.top) * this.H / r.height, view = this._viewDirWorld(), near = reach * this.W / r.width;
    let best = -1, far = near;
    PC_STICKERS.forEach((s, i) => {
      const side = s.n[0] * view[0] + s.n[1] * view[1] + s.n[2] * view[2], hidden = side > 0;
      if (hidden && !(this.backFaces && side > 0.2)) return;
      const c = s.cubie.map((v, k) => (hidden ? v * 0.92 + s.n[k] * 2.35 : v + s.n[k] * 0.504)), half = hidden ? 0.4 : 0.49;
      const q = PC_CORNERS.map(([a, b]) => this._project(this._view([0, 1, 2].map(d => c[d] + (a * s.col[d] + b * s.row[d]) * half))));
      // how far outside of its four sides
      const turn = Math.sign((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0])) || 1;
      const out = Math.max(...q.map((p, k) => { const e = q[(k + 1) % 4], l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1; return -turn * ((e[0] - p[0]) * (py - p[1]) - (e[1] - p[1]) * (px - p[0])) / l; }));
      if (out < far) { far = out; best = i; }
    });
    return best;
  }
  setResolution(mode) { this.resolution = PC_RESOLUTIONS[mode] !== undefined ? mode : 'chunky'; this.resize(); }
  setBackFaces(on) { this.backFaces = !!on; this.draw(); }
  setTheme({ bg, line, floor, clear, floorShadow, shadow }) {
    if (bg) this.theme.bg = hexToRgb(bg);
    if (line) this.theme.line = hexToRgb(line);
    if (floor) this.theme.floor = floor;
    if (clear !== undefined) this.theme.clear = !!clear;
    if (floorShadow !== undefined) this.theme.floorShadow = !!floorShadow;
    if (shadow) this.theme.shadow = hexToRgb(shadow);
    this.draw();
  }
  // which side it is seen from: the turn of the whole cube that would bring that side to the front ('', y, y2, y')
  setSide(turn = '') { if (turn === (this.side || '')) return; this.side = turn; this.resetView(); }
  resetView() { this.yaw = PixelCube.DEFAULT_YAW + ({ y: -1, y2: 2, "y'": 1 }[this.side] || 0) * Math.PI / 2; this.pitch = PixelCube.DEFAULT_PITCH; this.zoom = 1; this.draw(); }
  zoomBy(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    this.zoom = Math.max(PC_ZOOM[0], Math.min(PC_ZOOM[1], this.zoom * factor));
    this.draw();
  }
  orbit(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dPitch));
    this.draw();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : { width: 300, height: 270 };
    const cssW = Math.max(60, rect.width || 300);
    const cssH = Math.max(60, rect.height || cssW * 0.9);
    const across = PC_RESOLUTIONS[this.resolution];
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const w = across ? Math.min(across, Math.round(cssW * dpr)) : Math.min(1600, Math.round(cssW * Math.min(2, dpr)));
    const h = Math.max(40, Math.round(w * cssH / cssW));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.canvas.style.imageRendering = across ? 'pixelated' : 'auto';
    if (this.W === w && this.H === h && !!this.img === !!across) return;
    this.W = w;
    this.H = h;
    this.img = null;
    this.draw();
    if (!across) return;
    this.img = this.ctx.createImageData(w, h);
    this.zbuf = new Float32Array(w * h);
    this.ibuf = new Int32Array(w * h);
    this.sbuf = new Uint8Array(w * h);
    // the same picture a pixel at a time
    this.words = new Uint32Array(this.img.data.buffer);
    this._word = new Uint32Array(1); this._px = new Uint8Array(this._word.buffer);
  }

  animateMove(token, ms = 160) {
    const g = moveGeometry(token);
    if (!g || ms <= 0 || typeof requestAnimationFrame === 'undefined') return Promise.resolve();
    const total = g.quarters * Math.PI / 2;
    const duration = ms * (Math.abs(g.quarters) === 2 ? 1.5 : 1);
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        this.anim = { axis: g.axis, layers: g.layers, angle: total * e };
        this.drawNow();
        if (t < 1) this._raf = requestAnimationFrame(step);
        else { this.anim = null; resolve(); }
      };
      this._raf = requestAnimationFrame(step);
    });
  }

  stop() { if (this._raf) cancelAnimationFrame(this._raf); this.anim = null; }

  _view(p) {
    const [x0, y0, z0] = p;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const x1 = x0 * cy + z0 * sy;
    const z1 = -x0 * sy + z0 * cy;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const y2 = y0 * cp - z1 * sp;
    const z2 = y0 * sp + z1 * cp;
    return [x1, y2, z2];
  }
  _project(v) {
    const D = 11;
    const f = Math.min(this.W, this.H) * 1.32 * this.zoom;
    const depth = D - v[2];
    return [this.W / 2 + v[0] * f / depth, this.H * 0.5 - v[1] * f / depth, depth];
  }

  _animated(p, cubie) {
    const a = this.anim;
    if (!a || !a.layers.includes(Math.round(cubie[a.axis]))) return p;
    return rotateVec(p, a.axis, a.angle);
  }

  // all that changes before the page is shown again is drawn once
  draw() { if (!this._due) this._due = requestAnimationFrame(() => { this._due = 0; this._draw(); }); }
  // (a frame of an animation, or a picture to be read)
  drawNow() { if (this._due) cancelAnimationFrame(this._due); this._due = 0; this._draw(); }
  _draw() { if (this.img) this._pixels(); else if (this.W) this._shapes(); if (this.arrow && !this.anim && this.W) this._arrow(); }

  // an arrow over the layer a move turns ('' or null: none)
  setArrow(token = '') { if ((token || '') === (this.arrow || '')) return; this.arrow = token || ''; this.draw(); }
  // along the sides in view, the way the layer goes: points on the cube. Seen from straight ahead: an arc on the face itself. null: nothing of it in view
  arrowPath(token) {
    const g = moveGeometry(token);
    if (!g) return null;
    const way = Math.sign(g.quarters), at = g.layers.reduce((a, b) => a + b, 0) / g.layers.length, away = this._viewDirWorld(), sides = [[0, 0, 0]];
    sides[0][(g.axis + 1) % 3] = 1;
    while (sides.length < 4) sides.push(rotateVec(sides[sides.length - 1], g.axis, way * Math.PI / 2));
    const seen = sides.map(n => -(n[0] * away[0] + n[1] * away[1] + n[2] * away[2])), next = k => (k + 1) % 4;
    let from = -1;
    for (let k = 0; k < 4; k++) if (seen[k] > 0.25 && seen[next(k)] > 0.25 && (from < 0 || seen[k] + seen[next(k)] > seen[from] + seen[next(from)])) from = k;
    const two = from >= 0; if (!two) from = seen.indexOf(Math.max(...seen));
    if (seen[from] < 0.3) {
      const front = away[g.axis] < 0 ? 1 : -1;
      if (g.layers.includes(front)) return Array.from({ length: 13 }, (_, k) => { const a = way * (k / 12 - 0.5) * 1.5 * Math.PI, p = rotateVec(sides[0], g.axis, a); p[g.axis] = front * 1.54; return p; });
      if (seen[from] <= 0.05) return null;
    }
    const point = (k, t) => { const p = [0, 1, 2].map(d => sides[k][d] * 1.54 + sides[next(k)][d] * t); p[g.axis] = at; return p; };
    return two ? [point(from, -0.9), point(from, 1.54), point(next(from), -1.54 + 0.01), point(next(from), 0.75)] : [point(from, -1), point(from, 1)];
  }
  _arrow() {
    const path = this.arrowPath(this.arrow);
    if (!path) return;
    const { ctx } = this, p = path.map(x => this._project(this._view(x))), end = p[p.length - 1], back = p[p.length - 2], l = Math.hypot(end[0] - back[0], end[1] - back[1]) || 1, u = [(end[0] - back[0]) / l, (end[1] - back[1]) / l];
    const w = Math.max(2.4, Math.min(this.W, this.H) * 0.017 * this.zoom), tip = d => { const x = end[0] + u[0] * d, y = end[1] + u[1] * d; return [[x + u[0] * w * 2.6, y + u[1] * w * 2.6], [x - u[1] * w * 2.1, y + u[0] * w * 2.1], [x + u[1] * w * 2.1, y - u[0] * w * 2.1]]; };
    const heads = /2/.test(this.arrow) ? [tip(0), tip(-w * 3)] : [tip(0)];
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [ink, more] of [['#111111', w * 0.9], ['#ffffff', 0]]) {
      ctx.strokeStyle = ctx.fillStyle = ink;
      ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.lineWidth = w + more; ctx.stroke();
      for (const h of heads) { ctx.beginPath(); h.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill(); if (more) { ctx.lineWidth = more; ctx.stroke(); } }
    }
    // its letter beside the tail, away from the cube
    const [x, y] = p[0], cx = this.W / 2, cy = this.H / 2, d = Math.hypot(x - cx, y - cy) || 1, out = w * 5.5;
    ctx.font = `bold ${Math.round(w * 6.5)}px ui-monospace, Menlo, Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const at = [Math.max(w * 5, Math.min(this.W - w * 5, x + (x - cx) / d * out)), Math.max(w * 4, Math.min(this.H - w * 4, y + (y - cy) / d * out))];
    ctx.lineWidth = w * 1.8; ctx.strokeStyle = '#111111'; ctx.strokeText(this.arrow, ...at); ctx.fillStyle = '#ffffff'; ctx.fillText(this.arrow, ...at);
    ctx.restore();
  }

  // The smooth picture, in shapes that the canvas fills. The cube, or a layer of it, has no hollows, so what faces away is all that is hidden;
  // the layers of a turn are drawn from the far one to the near one.
  _shapes() {
    const { ctx, W, H, theme } = this, a = this.anim, viewDir = this._viewDirWorld(), mix = (c, d, k) => pcCss(c.map((v, i) => (v * k + d[i] * (1 - k)) | 0));
    const trace = (pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };
    const quad = (c, s, half, turn) => PC_CORNERS.map(([i, k]) => { const p = [0, 1, 2].map(d => c[d] + (i * s.col[d] + k * s.row[d]) * half); return this._project(this._view(turn ? rotateVec(p, a.axis, a.angle) : p)); });
    // a sticker: its edges a tone lighter above and to the left, darker below and to the right
    const sticker = (pts, tones, shade) => {
      trace(pts); ctx.fillStyle = tones[shade]; ctx.fill();
      const side = Math.sign((pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]));
      for (const light of [true, false]) {
        const tone = light ? Math.max(0, shade - 1) : Math.min(2, shade + 1);
        if (tone === shade) continue;
        ctx.beginPath();
        pts.forEach((p, i) => {
          const q = pts[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = side * (q[1] - p[1]) / l, ny = side * (p[0] - q[0]) / l;
          if ((Math.abs(ny) > Math.abs(nx) ? ny : nx) < 0 !== light) return;
          ctx.moveTo(p[0] - nx / 2, p[1] - ny / 2); ctx.lineTo(q[0] - nx / 2, q[1] - ny / 2);
        });
        ctx.strokeStyle = tones[tone]; ctx.stroke();
      }
    };
    const shadeOf = (s, turn) => { const n = this._view(turn ? rotateVec(s.n, a.axis, a.angle) : s.n), lit = n[1] * 0.75 + n[2] * 0.35 - n[0] * 0.25; return lit > 0.55 ? 0 : lit > 0.05 ? 1 : 2; };
    const turns = l => !!a && a.layers.includes(l), axis = a ? a.axis : 0, inks = {}, ghosts = {};
    for (const [k, tones] of Object.entries(this.palette)) { inks[k] = tones.map(pcCss); ghosts[k] = tones.map(c => mix(c, theme.bg, 0.62)); }

    ctx.clearRect(0, 0, W, H);
    if (!theme.clear) { ctx.fillStyle = pcCss(theme.bg); ctx.fillRect(0, 0, W, H); }
    if (theme.floorShadow && this.pitch > 0.05) { trace(this._floorShape()); ctx.fillStyle = pcCss(theme.shadow || theme.bg.map((v, k) => Math.round(v * 0.8 + theme.line[k] * 0.2))); ctx.fill(); }
    ctx.lineWidth = 1;
    if (this.backFaces) {
      const far = [];
      PC_STICKERS.forEach((s, i) => {
        if (s.n[0] * viewDir[0] + s.n[1] * viewDir[1] + s.n[2] * viewDir[2] <= 0.2) return;
        const at = s.cubie.map((v, k) => v * 0.92 + s.n[k] * 2.35), turn = turns(s.cubie[axis]), ring = !!this.marks && this.marks.has(i);
        let pts = quad(at, s, 0.4, turn);
        if (ring) { far.push([pts[0][2] + pts[2][2] + 1e-6, pts, Array(3).fill(pcCss(PC_RING)), 0]); pts = quad(at, s, 0.27, turn); }
        far.push([pts[0][2] + pts[2][2], pts, ghosts[this.facelets[i]] || ghosts.W, shadeOf(s, turn)]);
      });
      far.sort((p, q) => q[0] - p[0]).forEach(([, ...x]) => sticker(...x));
    }
    const layers = [];
    for (const l of [-1, 0, 1]) { const last = layers[layers.length - 1]; if (last && last.turn === turns(l)) last.to = l; else layers.push({ from: l, to: l, turn: turns(l) }); }
    const eye = -11 * viewDir[axis], away = l => Math.max(l.from - 0.5 - eye, eye - l.to - 0.5, 0);
    layers.sort((p, q) => away(q) - away(p));
    for (const l of layers) {
      const pts = [];
      for (const end of [l.from - 0.5, l.to + 0.5]) for (const [i, k] of PC_CORNERS) { const p = [0, 0, 0]; p[axis] = end; p[(axis + 1) % 3] = i * 1.5; p[(axis + 2) % 3] = k * 1.5; pts.push(this._project(this._view(l.turn ? rotateVec(p, axis, a.angle) : p))); }
      l.outline = pcHull(pts);
    }
    ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.strokeStyle = pcCss(theme.line);
    for (const l of layers) { trace(l.outline); ctx.stroke(); }
    ctx.lineWidth = 1;
    for (const l of layers) {
      trace(l.outline); ctx.fillStyle = pcCss(this.bodyRgb[1]); ctx.fill();
      PC_STICKERS.forEach((s, i) => {
        if (s.cubie[axis] < l.from || s.cubie[axis] > l.to) return;
        const ring = !!this.marks && this.marks.has(i), at = s.cubie.map((v, k) => v + s.n[k] * 0.504), pts = quad(at, s, ring ? 0.49 : this.half, l.turn);
        if (((pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0])) * this._winding({ u: s.col, v: s.row, n: s.n }) > 0) return;
        if (ring) { trace(pts); ctx.fillStyle = pcCss(PC_RING); ctx.fill(); }
        sticker(ring ? quad(at, s, this.half * 0.72, l.turn) : pts, inks[this.facelets[i]] || inks.W, shadeOf(s, l.turn));
      });
    }
  }

  // the picture in large pixels, worked out one by one
  _pixels() {
    const { W, H } = this;
    const z = this.zbuf;
    const ib = this.ibuf;
    const sb = this.sbuf;
    z.fill(Infinity);
    ib.fill(-1);
    sb.fill(0);
    const quads = [];
    const body = 0.5; // no gaps between cubies: the background must not show through
    const a = this.anim;
    const turning = c => !!a && a.layers.includes(c[a.axis]);
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let zc = -1; zc <= 1; zc++) {
          if (!x && !y && !zc) continue;
          const cubie = [x, y, zc];
          for (const f of PC_FACES) {
            const nb = [x + f.n[0], y + f.n[1], zc + f.n[2]];
            const outer = Math.abs(nb[0]) > 1 || Math.abs(nb[1]) > 1 || Math.abs(nb[2]) > 1;
            if (!outer && turning(cubie) === turning(nb)) continue;
            const c = cubie.map((v, k) => v + f.n[k] * body);
            quads.push({ c, n: f.n, u: f.col.map(v => v * body), v: f.row.map(v => v * body), cubie, kind: 0, colour: null });
          }
        }
      }
    }
    const viewDir = this._viewDirWorld();
    PC_STICKERS.forEach((s, i) => {
      const ring = !!this.marks && this.marks.has(i), half = ring ? this.half * 0.72 : this.half;
      const lift = 0.5 + (ring ? 0.012 : 0.004);
      if (ring) quads.push({ c: s.cubie.map((v, k) => v + s.n[k] * 0.504), n: s.n, u: s.col.map(v => v * 0.49), v: s.row.map(v => v * 0.49), cubie: s.cubie, kind: 3, colour: null, id: 200 + i });
      const c = s.cubie.map((v, k) => v + s.n[k] * lift);
      const colour = this.facelets[i];
      quads.push({ c, n: s.n, u: s.col.map(v => v * half), v: s.row.map(v => v * half), cubie: s.cubie, kind: 1, colour, id: i });
      if (this.backFaces) {
        const facing = s.n[0] * viewDir[0] + s.n[1] * viewDir[1] + s.n[2] * viewDir[2];
        if (facing > 0.2) {
          const g = s.cubie.map((v, k) => v * 0.92 + s.n[k] * 2.35);
          quads.push({ c: g, n: s.n, u: s.col.map(v => v * 0.4), v: s.row.map(v => v * 0.4), cubie: s.cubie, kind: 2, colour, id: 100 + i });
        }
      }
    });
    this._box = [W, H, -1, -1];
    quads.forEach((q, qi) => this._raster(q, qi));
    const bg = this.theme.bg, line = this.theme.line, out = this.words;
    const word = (r, g, b, a = 255) => { this._px[0] = r; this._px[1] = g; this._px[2] = b; this._px[3] = a; return this._word[0]; };
    out.fill(word(bg[0], bg[1], bg[2], this.theme.clear ? 0 : 255));
    const floor = this._floorMask();
    if (floor) {
      const sh = this.theme.shadow || bg.map((v, k) => Math.round(v * 0.8 + line[k] * 0.2)), ink = word(sh[0], sh[1], sh[2]), [x0, y0, x1, y1] = this._floorBox;
      for (let y = y0; y <= y1; y++) for (let p = y * W + x0, end = y * W + x1; p <= end; p++) if (floor[p]) out[p] = ink;
    }
    // each piece's three tones as whole pixels
    const kinds = new Int8Array(quads.length), tones = new Uint32Array(quads.length * 3), bodyInk = word(...this.bodyRgb[1]), ringInk = word(...PC_RING), lineInk = word(line[0], line[1], line[2]);
    quads.forEach((q, i) => {
      kinds[i] = q.kind;
      const pal = q.colour === null ? null : this.palette[q.colour] || this.palette.W;
      for (let t = 0; t < 3; t++) {
        const c = pal && pal[t];
        tones[i * 3 + t] = q.kind === 0 ? bodyInk : q.kind === 3 ? ringInk : q.kind === 1 ? word(c[0], c[1], c[2]) : word((c[0] * 0.62 + bg[0] * 0.38) | 0, (c[1] * 0.62 + bg[1] * 0.38) | 0, (c[2] * 0.62 + bg[2] * 0.38) | 0);
      }
    });
    // (only where the cube is, and a pixel around it for the outline)
    const [bx0, by0, bx1, by1] = this._box, x0 = Math.max(0, bx0 - 1), x1 = Math.min(W - 1, bx1 + 1), y0 = Math.max(0, by0 - 1), last = H - 1, y1 = Math.min(last, by1 + 1);
    for (let y = y0; y <= y1; y++) pcRow(out, ib, sb, kinds, tones, lineInk, W, last, y, x0, x1);
    this.ctx.putImageData(this.img, 0, 0);
  }

  // the shadow on the floor
  _floorShape() {
    const foot = [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]];
    const cast = [1.7, -0.7]; // the light's direction on the floor (x, z)
    return pcHull([...foot, ...foot.map(([x, z]) => [x + cast[0], z + cast[1]])].map(([x, z]) => this._project(this._view([x, -1.52, z]))));
  }
  _floorMask() {
    if (!this.theme.floorShadow || this.pitch <= 0.05) return null;
    const { W, H } = this, pts = this._floorShape();
    const mask = this._floor && this._floor.length === W * H ? this._floor : (this._floor = new Uint8Array(W * H));
    mask.fill(0);
    let minX = W, maxX = 0, minY = H, maxY = 0;
    for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    minX = Math.max(0, Math.floor(minX)); maxX = Math.min(W - 1, Math.ceil(maxX));
    minY = Math.max(0, Math.floor(minY)); maxY = Math.min(H - 1, Math.ceil(maxY));
    this._floorBox = [minX, minY, maxX, maxY];
    for (let y = minY; y <= maxY; y++) {
      const py = y + 0.5;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= py) === (b[1] <= py)) continue;
        const x = a[0] + (py - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
        lo = Math.min(lo, x); hi = Math.max(hi, x);
      }
      for (let x = Math.max(minX, Math.ceil(lo - 0.5)); x <= Math.min(maxX, Math.floor(hi - 0.5)); x++) mask[y * W + x] = 1;
    }
    return mask;
  }

  _viewDirWorld() {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const vx = 0, vy = 0, vz = -1;
    const y1 = vy * cp + vz * sp;
    const z1 = -vy * sp + vz * cp;
    const x0 = vx * cy - z1 * sy;
    const z0 = vx * sy + z1 * cy;
    return [x0, y1, z0];
  }

  _raster(q, qi) {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const p = [0, 1, 2].map(k => q.c[k] + a * q.u[k] + b * q.v[k]);
      return this._project(this._view(this._animated(p, q.cubie)));
    });
    let shade = 1;
    if (q.kind !== 0) {
      const n = this._view(this._animated(q.n, q.cubie));
      const lit = n[1] * 0.75 + n[2] * 0.35 - n[0] * 0.25;
      shade = lit > 0.55 ? 0 : lit > 0.05 ? 1 : 2;
    }
    if (q.kind !== 2) {
      const [p0, p1, p2] = corners;
      const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
      if (cross * this._winding(q) > 0) return;
    }
    this._tri(corners[0], corners[1], corners[2], qi, shade, q.kind === 2);
    this._tri(corners[0], corners[2], corners[3], qi, shade, q.kind === 2);
  }

  _winding(q) {
    const u = q.u, v = q.v;
    const cx = u[1] * v[2] - u[2] * v[1];
    const cy = u[2] * v[0] - u[0] * v[2];
    const cz = u[0] * v[1] - u[1] * v[0];
    return Math.sign(cx * q.n[0] + cy * q.n[1] + cz * q.n[2]) || 1;
  }

  _tri(a, b, c, qi, shade, ghost) {
    const { W, H } = this;
    const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-6) return;
    const z = this.zbuf, ib = this.ibuf, sb = this.sbuf, s = Math.abs(area), flip = area < 0, far = ghost ? 50 : 0;   // ghosts never hide the cube
    const ax = a[0], ay = a[1], ad = a[2], bx = b[0], by = b[1], bd = b[2], cx = c[0], cy = c[1], cd = c[2], box = this._box;
    if (minX < box[0]) box[0] = minX; if (minY < box[1]) box[1] = minY; if (maxX > box[2]) box[2] = maxX; if (maxY > box[3]) box[3] = maxY;
    for (let y = minY; y <= maxY; y++) pcFill(z, ib, sb, y * W + minX, minX, maxX, y + 0.5, ax, ay, ad, bx, by, bd, cx, cy, cd, s, flip, far, qi, shade);
  }
}
PixelCube.DEFAULT_YAW = -0.62;
PixelCube.DEFAULT_PITCH = 0.5;

function playbackTokens(text) {
  return String(text || '').split('\n').map(l => l.replace(/\/\/.*$/, '')).join(' ')
    .split(/[\s()[\],.…]+/).filter(t => t && moveGeometry(t));
}

const GLIDE_MS = 500;
const TURN_MS = 150;
const PLAY_MS = 190;  // a move of the playback
const PLAY_HOLD_MS = 600; // the start, shown before a replay
const pcInvert = t => (t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : `${t}'`);

class CubePlayer {
  constructor(cube, onChange = () => {}) {
    this.cube = cube;
    this.onChange = () => { this._point(); onChange(this); };
    this.arrows = false;  // an arrow for the turn that comes next, while the cube stands still
    this.tokens = [];
    this.marks = [];   // [{ at, label }] step starts, for the scrub bar
    this.pos = 0;      // the position the cube shows (or is gliding to)
    this.start = SOLVED_FACELETS; // the cube before the first move (the scrambled cube)
    this.states = [SOLVED_FACELETS];
    this.at = [];      // the moves the cube shows applied to `start`
    this.atState = SOLVED_FACELETS;
    this.glide = null; // the running glide
    this.playing = false;
    this.speed = 1;
    this.animated = true; // false: every change is drawn at once (animation off)
    this.rhythm = null;   // () => [{ wait, ms }] a move, as hands turn (js/rhythm.js), for play(true); when it has no answer every move alike
    this.clock = null; this.onClock = () => {}; this.onSeek = () => {};      // onSeek(k): somebody went to a place in the solve
    this.real = false;    // played last as hands turn, not every move alike
    this.skip = [];       // [from, to): moves that do nothing together, not shown when it plays
    this._run = 0;
  }

  setSequence(tokens, marks = [], pos = tokens.length, start = SOLVED_FACELETS, { instant = false } = {}) {
    let keep = 0;
    if (start === this.start) {
      const n = Math.min(tokens.length, this.tokens.length);
      while (keep < n && tokens[keep] === this.tokens[keep]) keep++;
    } else {
      this.start = start;
      this.at = [];
      this.atState = start;
      instant = true;
    }
    this.states.length = Math.min(this.states.length, keep + 1);
    if (keep < tokens.length || tokens.length !== this.tokens.length) this._time(null);
    if (!this.states.length) this.states = [start];
    this.states[0] = start;
    this.tokens = tokens.slice();
    this.marks = marks;
    this.skip = [];
    return this.goTo(pos, { instant });
  }

  stateAt(k) {
    while (this.states.length <= k) {
      const i = this.states.length - 1;
      this.states.push(applyAlgorithm(this.states[i], this.tokens[i]));
    }
    return this.states[k];
  }

  get length() { return this.tokens.length; }

  _route(path, k) {
    const n = Math.min(path.length, k);
    let c = 0;
    while (c < n && path[c] === this.tokens[c]) c++;
    const route = [];
    for (let i = path.length - 1; i >= c; i--) route.push({ tok: pcInvert(path[i]), back: true });
    for (let i = c; i < k; i++) route.push({ tok: this.tokens[i], back: false });
    return { route, shared: c };
  }

  _apply(m) {
    if (m.back) this.at.pop(); else this.at.push(m.tok);
    this.atState = this.at.length <= this.tokens.length && this.at.every((t, i) => t === this.tokens[i])
      ? this.stateAt(this.at.length) : applyAlgorithm(this.atState, m.tok);
  }

  _settle(k) {
    this._stopGlide();
    this.at = this.tokens.slice(0, k);
    this.atState = this.stateAt(k);
    this.pos = k;
    this.cube.anim = null;
    this.cube.setFacelets(this.atState);
    this.onChange();
  }

  _stopGlide() {
    const g = this.glide;
    if (!g) return;
    if (g.raf) cancelAnimationFrame(g.raf);
    this.glide = null;
    g.resolve();
  }

  goTo(k, { instant = false, ms = 0 } = {}) {
    k = Math.max(0, Math.min(this.tokens.length, k));
    if (instant || !this.animated || typeof requestAnimationFrame === 'undefined') { this._settle(k); return Promise.resolve(); }
    let carry = 0;
    const g = this.glide;
    if (g && g.frac > 0 && g.done < g.route.length) {
      const m = g.route[g.done];
      const from0 = this._route(this.at, k).route[0];
      if (from0 && from0.tok === m.tok && from0.back === m.back) carry = g.frac;
      else {
        this._apply(m); // the other side of the turn
        const from1 = this._route(this.at, k).route[0];
        if (from1 && from1.tok === pcInvert(m.tok)) carry = 1 - g.frac;
        else if (g.frac < 0.5) this._apply({ tok: pcInvert(m.tok), back: !m.back, undo: true });
      }
    }
    this._stopGlide();
    const { route, shared } = this._route(this.at, k);
    if (!route.length) { this._settle(k); return Promise.resolve(); }
    const left = route.length - carry;
    const one = (ms || TURN_MS) / this.speed;
    const T = left <= 1 ? one * left : Math.min(GLIDE_MS / Math.sqrt(this.speed), one * left);
    return new Promise((resolve) => {
      const glide = { route, shared, k, carry, T, t0: performance.now(), done: 0, frac: carry, resolve, raf: 0 };
      this.glide = glide;
      this.pos = k;
      const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      const frame = (now) => {
        if (this.glide !== glide) return;
        const p = glide.T > 0 ? Math.min(1, (now - glide.t0) / glide.T) : 1;
        const x = carry + left * ease(p);
        const whole = Math.min(route.length, Math.floor(x + 1e-9));
        while (glide.done < whole) this._apply(route[glide.done++]);
        glide.frac = glide.done < route.length ? x - whole : 0;
        if (glide.frac > 0) {
          const geo = moveGeometry(route[glide.done].tok);
          this.cube.anim = geo ? { axis: geo.axis, layers: geo.layers, angle: geo.quarters * Math.PI / 2 * glide.frac } : null;
        } else this.cube.anim = null;
        if (p >= 1) {
          this.glide = null;
          this.cube.anim = null;
          this.at = this.tokens.slice(0, k);
          this.atState = this.stateAt(k);
        }
        this.cube.setFacelets(this.atState);
        this.cube.drawNow();
        if (p >= 1) {
          this.onChange();
          resolve();
          return;
        }
        glide.raf = requestAnimationFrame(frame);
      };
      this.onChange();
      glide.raf = requestAnimationFrame(frame);
    });
  }

  seek(k, animate = true) {
    this._stopPlay(); this._time(null); this.onSeek(Math.max(0, Math.min(this.tokens.length, k)));
    return this.goTo(k, { instant: !animate });
  }

  // The cube as it is x moves in, part of a turn included, at once: for a hand on the slider. goTo() goes on from there.
  scrub(x) {
    this._stopPlay(); this._time(null);
    this._stopGlide();
    x = Math.max(0, Math.min(this.tokens.length, x));
    this.onSeek(x);
    const pos = Math.round(x), k = this.animated ? Math.floor(x) : pos, frac = Math.max(0, x - k), geo = frac > 0 && k < this.tokens.length ? moveGeometry(this.tokens[k]) : null;
    this.at = this.tokens.slice(0, k);
    this.atState = this.stateAt(k);
    if (geo) this.glide = { route: [{ tok: this.tokens[k], back: false }], done: 0, frac, resolve() {}, raf: 0 };
    this.cube.anim = geo ? { axis: geo.axis, layers: geo.layers, angle: geo.quarters * Math.PI / 2 * frac } : null;
    this.cube.setFacelets(this.atState);
    if (pos !== this.pos) { this.pos = pos; this.onChange(); }
  }

  step(d) { return this.seek(this.pos + d, true); }

  async playTo(k) {
    const run = ++this._run;
    k = Math.min(k, this.tokens.length);
    while (this.pos < k && run === this._run) await this.goTo(this.pos + 1, { ms: PLAY_MS * 140 / 190 });
  }

  /** real: as hands turn. Again while it plays: a pause; the other way of playing goes on from here */
  async play(real = this.real) {
    if (this.playing && real === this.real) { this.pause(); return; }
    const run = ++this._run;
    this.playing = true; this.real = real; if (!real) this._time(null);
    this.onChange();
    // from the end: back to the start, held a moment so the start can be seen
    if (this.pos >= this.tokens.length) {
      if (real) { this._settle(0); if (this.rhythm) this._time(0); } else await this.goTo(0);
      if (run === this._run) await new Promise(r => setTimeout(r, PLAY_HOLD_MS));
    }
    const l = real && this.rhythm ? this.rhythm() : null, rhythm = l && (l.whole || this.animated) ? l : null;
    if (run !== this._run) return;
    if (!rhythm) this._time(null);
    if (rhythm && rhythm.length === this.tokens.length) await this._inRhythm(run, rhythm);
    else while (this.playing && run === this._run && this.pos < this.tokens.length) {
      if (this._skips()) continue;
      await this.goTo(this.pos + 1, { ms: PLAY_MS });
      if (run !== this._run) break;
      await new Promise(r => setTimeout(r, 30 / this.speed));
    }
    if (run === this._run) this.playing = false;
    this.onChange();
  }

  _skips() { const s = this.skip.find(x => x[0] === this.pos); if (s) this._settle(s[1]); return !!s; }

  /**
   * The moves by the clock: every picture shows the cube as it is at that time, so a slow device shows fewer pictures and takes no longer. A turn that follows
   * another at once goes on at its speed; it only comes to rest where the hands did. held: the cube is only held another way, before the clock starts or after it.
   */
  _inRhythm(run, rhythm, clock = null) {
    const n = this.tokens.length, speed = rhythm.whole ? 1 : this.speed, { from, to, zero, over, end } = this._times(rhythm), long = i => to[i] - from[i];      // (a video as fast as it was, whatever speed is chosen)
    const joined = i => i > 0 && i < n && !rhythm[i].held && !rhythm[i - 1].held && from[i] - to[i - 1] < 1 && long(i) > 0 && long(i - 1) > 0, pace = (i, k) => (joined(k) ? 2 * long(i) / (long(k) + long(k - 1)) : 0);
    this._settle(this.pos);
    // (whoever pressed Simulate in the middle waits for nothing; at the first turn the clock runs before it)
    let k = this.pos, mine = null, drawn = true; const start = performance.now(), begun = k < n ? (from[k] - rhythm[k].wait <= zero && from[k] > zero ? zero : from[k]) : end;
    return new Promise((done) => {
      const frame = () => {
        // stopped within a turn: it is finished
        if (run !== this._run) { if (mine && this.glide === mine) this.goTo(this.pos); done(); return; }
        const now = clock ? clock() + zero : begun + (performance.now() - start) * speed, was = k;
        while (k < n && now >= to[k]) k++;
        while (clock && k > 0 && now < to[k - 1]) k--;
        this._time((Math.max(zero, Math.min(over, now)) - zero) / 1000);
        if (k === n && !clock) { this.glide = null; this._settle(n); done(); return; }
        const u = k < n && this.animated && now > from[k] ? (now - from[k]) / long(k) : 0, a = pace(k, k), b = pace(k, k + 1), frac = u ? Math.max(0, Math.min(1, ((a + b - 2) * u + 3 - 2 * a - b) * u * u + a * u)) : 0, geo = frac > 0 ? moveGeometry(this.tokens[k]) : null;
        if (k !== was) { this.at = this.tokens.slice(0, k); this.atState = this.stateAt(k); }
        if (k !== was || geo || !drawn) {
          this.glide = mine = geo ? { route: [{ tok: this.tokens[k], back: false }], done: 0, frac, resolve() {}, raf: 0 } : null;
          this.cube.anim = geo ? { axis: geo.axis, layers: geo.layers, angle: geo.quarters * Math.PI / 2 * frac } : null;
          this.cube.setFacelets(this.atState); this.cube.drawNow(); drawn = !geo;
        }
        const pos = geo ? k + 1 : k; if (pos !== this.pos) { this.pos = pos; this.onChange(); }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  // when each move begins and ends, in ms; zero: when the clock starts, over: when it stops
  _times(rhythm) {
    const from = [], to = [], timed = []; let t = 0, zero = 0;
    for (let i = 0; i < this.tokens.length; i++) {
      const { wait, ms, rest = 0, held } = rhythm[i], gone = !rhythm.whole && this.skip.some(s => i >= s[0] && i < s[1]);
      if (!held && !timed.length) zero = t;
      from[i] = t += gone ? 0 : wait; to[i] = t += gone ? 0 : ms; t += gone ? 0 : rest; if (!held) timed.push(i);
    }
    // (the hands go to the cube when the clock has started; in a video a turn has the moment it was done, and the first one starts it)
    return { from, to, zero: rhythm.whole && timed.length ? to[timed[0]] : zero, over: timed.length ? to[timed[timed.length - 1]] : 0, end: t };
  }

  /** The moves with something else that plays them, a video: clock() tells the ms since the clock of the solve started, before that less than 0. Until it is stopped. */
  async follow(rhythm, clock) {
    if (!rhythm || rhythm.length !== this.tokens.length) return;
    const run = ++this._run; this.playing = this.real = true; this.onChange();
    await this._inRhythm(run, rhythm, clock);
    if (run === this._run) { this.playing = false; this.onChange(); }
  }
  /** ms on the clock of the solve when its first k moves are done */
  moment(rhythm, k) { const { to, zero } = this._times(rhythm); return k > 0 ? to[Math.min(k, to.length) - 1] - zero : (to.length ? Math.min(0, -zero) : 0); }

  // the time of the solve while it is simulated, in seconds; null: none is shown
  _time(s) { if (s !== this.clock) { this.clock = s; this.onClock(s); } }

  _point() { if (this.cube.setArrow) this.cube.setArrow(this.arrows && !this.playing && !this.glide ? this.tokens[this.pos] : ''); }
  setArrows(on) { this.arrows = !!on; this._point(); }

  _stopPlay() { this.playing = false; this._run++; }

  pause() { this._stopPlay(); this.onChange(); }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PixelCube, PC_STICKERS, PC_FACES, moveGeometry, geometryPerm, rotateVec, playbackTokens, PC_RESOLUTIONS, CubePlayer, GLIDE_MS };
}
