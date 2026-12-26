/**
 * One hand or two in a film: palms beside the cube, found by a small model (MediaPipe palm detection, Apache License 2.0). With two hands they are on both sides of the cube
 * or change sides; with one they stay on the same side, also when the other hand rests nearby. Too few of them: no answer.
 */
'use strict';

const FilmHands = (() => {
  // in cube widths: how large a palm is at least, how far from the cube at most; the degrees between two sides; pictures needed for each answer
  const SIZE = 0.35, SURE = 0.4, NEAR = 0.3, APART = 75, LEAST = { '2h': 8, oh: 16 }, BOTH = 0.2, ONE = 0.06, deg = 180 / Math.PI;
  /** palms: [x, y, size, how sure], from the middle of the cube; w, h: of the cube. -> the directions of those at the cube */
  const sides = (palms, w = 1, h = 1) => palms.filter(([x, y, s, p]) => p >= SURE && s >= SIZE && Math.hypot(x, y) > 0.35 && Math.hypot(Math.max(0, Math.abs(x) - (s + w) / 2), Math.max(0, Math.abs(y) - (s + h) / 2)) <= NEAR).map(([x, y]) => Math.round(Math.atan2(y, x) * deg));
  const apart = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  /** pictures: the directions seen in each. -> { hand: '2h', 'oh' or '', n: pictures with a palm, share: with one on another side } */
  function tell(pictures) {
    const seen = pictures.filter(p => p && p.length); let main = 0, most = -1;
    for (let d = -180; d < 180; d += 10) { const n = seen.filter(p => p.some(a => apart(a, d) <= 45)).length; if (n > most) { most = n; main = d; } }
    const n = seen.length, share = n ? seen.filter(p => p.some(a => apart(a, main) >= APART)).length / n : 0;
    return { hand: n >= LEAST['2h'] && share >= BOTH ? '2h' : n >= LEAST.oh && share <= ONE ? 'oh' : '', n, share };
  }
  // the places the model looks at: two for each of 24 x 24, six for each of 12 x 12
  const PLACES = [[24, 2], [12, 6]].flatMap(([n, k]) => Array.from({ length: n * n * k }, (_, i) => { const c = Math.floor(i / k); return [(c % n + 0.5) / n, (Math.floor(c / n) + 0.5) / n]; }));
  /** the model's answer (boxes: 18 numbers a place, scores) for a picture `wide` cubes wide with the cube in its middle -> [x, y, size, how sure], the surest first, each palm once */
  function palms(boxes, scores, wide) {
    const l = []; for (let i = 0; i < scores.length; i++) { const p = 1 / (1 + Math.exp(-scores[i])); if (p >= SURE) l.push([(boxes[18 * i] / 192 + PLACES[i][0] - 0.5) * wide, (boxes[18 * i + 1] / 192 + PLACES[i][1] - 0.5) * wide, Math.max(boxes[18 * i + 2], boxes[18 * i + 3]) / 192 * wide, p]); }
    const kept = []; for (const a of l.sort((x, y) => y[3] - x[3])) if (kept.every(b => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) > 0.6 * Math.max(a[2], b[2]))) kept.push(a);
    return kept;
  }
  return { sides, tell, palms };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmHands };
