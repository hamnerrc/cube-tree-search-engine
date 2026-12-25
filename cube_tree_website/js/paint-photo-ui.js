/**
 * The photo part of "Cube in hand": a photo from the camera or a file is shown with a frame on the cube, whose seven corners can be dragged; the
 * colors read inside it are marked and can be corrected. Everything is worked out on the device (paint-photo.js); the photo goes nowhere.
 */
'use strict';

const PaintPhotoUI = (() => {
  const F = PaintPhoto, t = (key, vars) => caption(`paint.photo.${key}`, vars), NS = 'http://www.w3.org/2000/svg', LONG = 900, FOUND = 0.6, MIDDLES = [4, 13, 22];
  const make = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };

  let box = null, svg = null, loupe = null, o = null, turn = 0;
  // points: the frame; placed: it lies on a cube (found, or moved by hand); fixed: { cell: color } said by hand, 'X': not known; at: the chosen cell
  let now = null;

  function build(host) {
    box = document.createElement('div');
    box.className = 'paint-photo';
    box.innerHTML = `<div class="photo-stage"><svg class="photo-view" role="group"></svg><svg class="photo-loupe" aria-hidden="true" hidden></svg></div>`;
    [svg, loupe] = box.querySelectorAll('svg');
    svg.setAttribute('aria-label', t('frame'));
    host.prepend(box);
    svg.addEventListener('pointerdown', down);
    svg.addEventListener('keydown', nudge);
  }

  // ---- the picture
  const opened = file => new Promise((yes, no) => { const url = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(url); if (i.naturalWidth) yes(i); else no(new Error('empty')); }; i.onerror = () => { URL.revokeObjectURL(url); no(new Error('not a picture')); }; i.src = url; });
  function pixels(img) {
    const k = Math.min(1, LONG / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return { image: g.getImageData(0, 0, c.width, c.height), url: c.toDataURL('image/jpeg', 0.88) };
  }
  const middleFrame = ({ width, height }) => F.pointsOf({ x: width / 2, y: height / 2, s: Math.min(width, height) / 6, r: F.STRAIGHT, q: 0.08 });
  const rest = () => new Promise(r => { setTimeout(r, 0); });

  /** file: the picture; options: { host, before(): { given, likes, seen } what is known already, change(): something is different }. False when it is no picture */
  async function start(options, file) {
    const mine = ++turn;
    o = options;
    if (!box) build(o.host);
    let p;
    try { p = pixels(await opened(file)); } catch (e) { return mine !== turn; }
    if (mine !== turn) return true;
    now = { ...p, points: middleFrame(p.image), placed: false, busy: true, fixed: {}, at: -1, read: null, clash: [], other: false };
    o.change(); stage(); draw();
    await rest(); await rest();
    for (const g = F.finding(p.image); ;) {
      const { done, value } = g.next();
      if (mine !== turn || !now) return true;
      if (done) { if (value && value.sure >= FOUND) { now.points = value.points; now.placed = true; } break; }
      await rest();
    }
    now.busy = false;
    zoom(); work();
    return true;
  }
  function stop() { turn++; now = null; if (svg) { svg.replaceChildren(); loupe.replaceChildren(); loupe.toggleAttribute('hidden', true); } }

  // ---- reading
  const said = () => Object.fromEntries(Object.entries(now.fixed).filter(x => x[1] !== 'X'));
  function work() {
    if (!now) return;
    now.read = null; now.bad = false; now.clash = [];
    if (now.placed) {
      const b = o.before(), old = b.given || PaintCube.EMPTY, entered = [...old].some((c, i) => c !== 'X' && i % 9 !== 4);
      const differ = r => r.cells.filter((c, n) => n % 9 !== 4 && now.fixed[n] !== 'X' && c.color !== 'X' && old[c.sticker] !== 'X' && old[c.sticker] !== c.color).map(c => c.sticker);
      let r = F.read(now.image, now.points, b, said());
      now.other = false;
      // (what was entered before may be of another cube: then the photo is read by itself)
      if (entered && (!r || !r.which || differ(r).length > 2)) { const alone = F.read(now.image, now.points, {}, said()); if (alone && alone.which && differ(alone).length > 2) { r = alone; now.other = true; } }
      if (!r) now.bad = true;
      else {
        now.clash = differ(r);
        const given = [...r.given];
        r.cells.forEach((c, n) => { if (now.fixed[n] !== 'X') return; c.color = 'X'; if (now.other || old[c.sticker] === 'X') given[c.sticker] = 'X'; });
        now.read = { ...r, given: given.join('') };
        if (!r.which && now.at < 0) now.at = MIDDLES.find(n => !now.fixed[n]);
      }
    }
    draw(); o.change();
  }
  /** what there is to say: { text, bad, can: the colors can be used, other: they are of another cube than what was entered before } */
  function state() {
    if (now.busy) return { text: t('looking'), can: false };
    if (!now.placed) return { text: t('lost'), can: false };
    if (now.bad) return { text: t('odd'), bad: true, can: false };
    if (!now.read) return { text: t('moving'), can: false };
    if (!now.read.which) return { text: t('sides'), can: false };
    if (now.other) return { text: t('clash', { n: now.clash.length }), bad: true, can: true, other: true };
    const n = now.read.cells.filter((c, i) => i % 9 !== 4 && c.color !== 'X').length;
    return { text: n < 9 ? t('few', { n }) : n === 24 ? t('all') : t(n === 23 ? 'some.one' : 'some', { n: 24 - n }), can: n > 0 };
  }
  /** What is known with this photo: { given, likes, seen: the stickers read from it, doubt: those in it that stay open, fresh: nothing of before is left } */
  function result() {
    const { other, read: r } = now, b = o.before(), given = [...r.given];
    if (!other) for (const i of now.clash) if (b.seen.includes(i)) given[i] = 'X';   // (two photos that say different things: neither is sure)
    const cells = r.cells.filter((c, n) => n % 9 !== 4).map(c => c.sticker);
    return { given: given.join(''), likes: r.likes, seen: cells.filter(i => given[i] !== 'X' && (other || !b.given || b.given[i] === 'X')), doubt: cells.filter(i => given[i] === 'X'), fresh: other };
  }

  // ---- what is drawn
  const onSide = n => { const c = F.CELLS[n], m = F.onto(F.quad(now.points, c.k)); return (u, v) => m((c.a + u) / 3, (c.b + v) / 3); };
  function stage() {
    const { width, height } = now.image;
    svg.replaceChildren(); loupe.replaceChildren();
    for (const s of [svg, loupe]) make('image', { href: now.url, width, height }, s);
    now.view = [0, 0, width, height];
    now.cells = F.CELLS.map((_, n) => { const g = make('g', { class: 'photo-cell', 'data-cell': n }, svg); make('polygon', {}, g); return g; });
    now.lines = make('path', { class: 'photo-lines' }, svg);
    now.marks = F.CELLS.map(() => { const g = make('g', { class: 'photo-mark' }, svg); make('circle', {}, g); make('text', {}, g); return g; });
    now.ends = now.points.map((_, i) => { const g = make('g', { class: 'photo-point', 'data-point': i, tabindex: 0, role: 'button', 'aria-label': t(i ? 'corner' : 'near', { n: i + 1 }) }, svg); make('circle', { class: 'reach' }, g); make('circle', { class: 'ring' }, g); return g; });
    now.zoomLines = make('path', { class: 'photo-lines' }, loupe);
    size();
  }
  // the part of the picture with the cube in it
  function zoom() {
    const { width, height } = now.image;
    if (now.placed) {
      const xs = now.points.map(p => p[0]), ys = now.points.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), a = Math.min(...ys), b = Math.max(...ys), pad = 0.13 * Math.max(r - l, b - a);
      const x0 = Math.max(0, l - pad), y0 = Math.max(0, a - pad);
      now.view = [x0, y0, Math.min(width, r + pad) - x0, Math.min(height, b + pad) - y0];
    }
    size();
  }
  function size() {
    svg.setAttribute('viewBox', now.view.map(v => v.toFixed(1)).join(' '));
    box.style.setProperty('--shape', (now.view[2] / now.view[3]).toFixed(4));
  }
  const scale = () => now.view[2] / (svg.getBoundingClientRect().width || 1);
  const lines = () => [0, 1, 2].map((k) => { const m = F.onto(F.quad(now.points, k)), l = (a, b) => `M${m(...a).map(v => v.toFixed(1))}L${m(...b).map(v => v.toFixed(1))}`; return [0, 1, 2, 3].map(i => l([i / 3, 0], [i / 3, 1]) + l([0, i / 3], [1, i / 3])).join(''); }).join('');
  function draw() {
    const u = scale(), d = lines(), { read } = now;
    now.lines.setAttribute('d', d); now.zoomLines.setAttribute('d', d);
    svg.classList.toggle('busy', now.busy);
    now.ends.forEach((g, i) => { const [x, y] = now.points[i]; g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); g.children[0].setAttribute('r', 22 * u); g.children[1].setAttribute('r', 7 * u); });
    now.cells.forEach((g, n) => {
      const at = onSide(n), [x, y] = at(0.5, 0.5), c = now.fixed[n] || (read ? (n % 9 === 4 && !read.which ? 'X' : read.cells[n].color) : ''), mark = now.marks[n], [dot, text] = mark.children;
      g.firstChild.setAttribute('points', [[0, 0], [1, 0], [1, 1], [0, 1]].map(p => at(...p).map(v => v.toFixed(1)).join()).join(' '));
      dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.setAttribute('r', 9 * u);
      text.setAttribute('x', x); text.setAttribute('y', y); text.setAttribute('font-size', 12 * u); text.textContent = c === 'X' ? '?' : c;
      mark.dataset.color = c; g.classList.toggle('chosen', n === now.at);
    });
  }

  // ---- the hand
  const where = (e) => { const b = svg.getBoundingClientRect(), u = scale(); return [now.view[0] + (e.clientX - b.left) * u, now.view[1] + (e.clientY - b.top) * u]; };
  const inside = ([x, y]) => [Math.max(0, Math.min(now.image.width, x)), Math.max(0, Math.min(now.image.height, y))];
  // (under a finger the place is shown larger beside it)
  function look(p, e) {
    const show = !!p && e.pointerType !== 'mouse';
    loupe.toggleAttribute('hidden', !show);
    if (!show) return;
    const w = 45 * scale(), b = svg.getBoundingClientRect();
    loupe.setAttribute('viewBox', `${p[0] - w / 2} ${p[1] - w / 2} ${w} ${w}`);
    loupe.classList.toggle('right', e.clientX - b.left < b.width / 2);
  }
  function down(e) {
    if (!now || now.busy || e.button) return;
    const point = e.target.closest('.photo-point'), cell = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('.photo-cell')).find(Boolean);   // (a corner reaches over the stickers beside it: dragged it is the corner, pressed the sticker)
    if (!point && !cell) return;
    e.preventDefault();
    if (point) point.focus({ preventScroll: true });
    const from = where(e), was = now.points, i = point ? +point.dataset.point : -1, mine = now;
    let moved = false;
    svg.setPointerCapture(e.pointerId);
    const move = (m) => {
      if (m.pointerId !== e.pointerId || now !== mine) return;
      const p = where(m), d = [p[0] - from[0], p[1] - from[1]];
      if (!moved && Math.hypot(...d) < 5 * scale()) return;
      if (!moved) { moved = true; now.placed = true; now.read = null; now.bad = false; o.change(); }
      now.points = was.map((q, n) => (i < 0 || n === i ? inside([q[0] + d[0], q[1] + d[1]]) : q));
      draw(); look(i < 0 ? null : now.points[i], m);
    };
    const end = (m) => {
      if (m.pointerId !== e.pointerId) return;
      svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', end); svg.removeEventListener('pointercancel', end);
      if (now !== mine) return;
      look(null);
      if (moved) work(); else if (cell && now.placed) { now.at = +cell.dataset.cell; draw(); o.change(); }
    };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  }
  let later = 0;
  function nudge(e) {
    const g = e.target.closest('.photo-point'), way = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!g || !way || !now || now.busy) return;
    e.preventDefault();
    const i = +g.dataset.point, s = (e.shiftKey ? 10 : 2) * scale(), mine = now;
    now.points = now.points.map((p, n) => (n === i ? inside([p[0] + way[0] * s, p[1] + way[1] * s]) : p));
    now.placed = true; now.read = null; now.bad = false; draw(); o.change();
    clearTimeout(later); later = setTimeout(() => { if (now === mine) work(); }, 250);
  }
  /** the chosen sticker of the photo is this color ('X': not known) */
  function color(c) {
    if (!now || now.busy || !now.placed || !(now.at >= 0)) return;
    if (c === 'X' && now.at % 9 === 4) delete now.fixed[now.at]; else now.fixed[now.at] = c;
    if (now.at % 9 === 4 && !(now.read && now.read.which)) { const open = MIDDLES.find(n => !now.fixed[n]); if (open !== undefined) now.at = open; }
    work();
  }
  return { start, stop, state, result, color, get chosen() { return !!now && now.at >= 0; }, get on() { return !!now; } };
})();
