/**
 * Photos of a cube, made up: a known cube drawn as a camera sees it, with light of a certain tint and strength on each side, a gradient over the
 * picture, noise, blur, glare and a background. For the tests of paint-photo.js; the same scene comes out the same every time.
 */
const path = require('path'), js = f => require(path.join(__dirname, '..', 'js', f));
const { PaintPhoto: P } = js('paint-photo.js');
const INK = { W: 'f2f2f0', R: 'c01a28', G: '0f9a4a', Y: 'fbd31a', O: 'f8661c', B: '1c4fb0' }, BRIGHT = { W: 'fafafa', R: 'ee3040', G: '3fd35a', Y: 'fbee3c', O: 'ff9a2e', B: '2f7ce8' };
const line = v => { const c = parseInt(v, 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, screen = v => { v = Math.max(0, Math.min(1, v)); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); };
const rgb = h => [0, 2, 4].map(i => line(h.slice(i, i + 2)));
/** o: { face, stand (which of the 24 ways it is held), width, height, x, y, size (of a cell), turn: [3 angles], q, light: [r, g, b], sides: [3], noise, glare, bright, plastic, stickerless, back, seed } -> { image, points, cells } */
function scene(o) {
  const { width: w = 640, height: h = 480, stand = 0, face } = o, size = o.size || 80, r = (o.turn || [0, 0, 0]).reduce((m, a, i) => P.turned(m, (i + 2) % 3, a), P.STRAIGHT);
  const points = P.pointsOf({ x: o.x || w / 2, y: o.y || h / 2, s: size, r, q: o.q === undefined ? 0.08 : o.q }), ink = o.bright ? BRIGHT : INK, light = o.light || [1, 1, 1], sides = o.sides || [0.75, 1, 0.55], back = rgb(o.back || '8a8078'), plastic = rgb(o.plastic || '101010');
  let seed = o.seed || 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, sum = Float32Array.from({ length: w * h * 3 }, (_, i) => back[i % 3] * (0.7 + 0.3 * Math.floor(i / 3 / w) / h) * light[i % 3]);
  // (each side as many small dots, close enough to cover it)
  for (let k = 0; k < 3; k++) {
    const m = P.onto(P.quad(points, k)), n = Math.ceil(size * 3 * 2.2), shine = [0.2 + 0.6 * rand(), 0.2 + 0.6 * rand()];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const u = (i + 0.5) / n, v = (j + 0.5) / n, a = Math.floor(u * 3), b = Math.floor(v * 3), du = Math.abs(u * 3 - a - 0.5), dv = Math.abs(v * 3 - b - 0.5), [x, y] = m(u, v), px = Math.floor(x), py = Math.floor(y);
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const edge = o.stickerless ? 0.47 : 0.43, inside = du < edge && dv < edge && Math.hypot(Math.max(0, du - 0.3), Math.max(0, dv - 0.3)) < edge - 0.3 + 0.02;
      const c = inside ? rgb(ink[face[P.STANDS[stand][k * 9 + a * 3 + b]]]) : plastic, glow = (o.glare || 0) * Math.exp(-((u - shine[0]) ** 2 + (v - shine[1]) ** 2) / 0.012);
      for (let z = 0; z < 3; z++) sum[(py * w + px) * 3 + z] = (c[z] * sides[k] * (0.85 + 0.3 * x / w) + glow) * light[z];
    }
  }
  const data = new Uint8ClampedArray(w * h * 4), normal = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(6.283 * rand());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let z = 0; z < 4; z++) {
    if (z === 3) { data[(y * w + x) * 4 + 3] = 255; continue; }
    let v = 0, n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) { const e = (a ? 1 : 2) * (b ? 1 : 2); v += e * sum[((y + b) * w + x + a) * 3 + z]; n += e; }
    data[(y * w + x) * 4 + z] = screen(v / n) + (o.noise || 0) * normal();
  }
  return { image: { data, width: w, height: h }, points, cells: P.STANDS[stand].map(i => face[i]) };
}
/** the way to hold it that shows the three sides the other one hides */
const opposite = stand => P.STANDS.findIndex(s => !s.some(i => P.STANDS[stand].includes(i)));
/** the picture as the bytes of a PNG file */
function png({ data, width: w, height: h }) {
  const zlib = require('zlib'), table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }, u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; };
  const part = (type, body) => { const b = Buffer.concat([Buffer.from(type), body]); return Buffer.concat([u32(body.length), b, u32(crc(b))]); }, rows = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(rows, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', Buffer.concat([u32(w), u32(h), Buffer.from([8, 6, 0, 0, 0])])), part('IDAT', zlib.deflateSync(rows)), part('IEND', Buffer.alloc(0))]);
}
module.exports = { scene, opposite, png };
