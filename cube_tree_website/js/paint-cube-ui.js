/**
 * "Cube in hand" on Reconstruct: the six sides laid flat, to be colored by tapping or with keys. What the known stickers force is
 * filled in and marked, an impossible piece is ringed and named (paint-cube.js), and the result is a scramble like any other. A photo fills in
 * what it shows (paint-photo-ui.js); a second one, from the opposite corner, the rest.
 */
'use strict';

const PaintCubeUI = (() => {
  const P = PaintCube, Photo = PaintPhotoUI, t = (key, vars) => caption(`paint.${key}`, vars), HIST = 200;
  // where each side lies: [row, column] of its first sticker; and which way up a hand has to hold it: the side in front, the side on top
  const AT = [[0, 3], [3, 6], [3, 3], [6, 3], [3, 0], [3, 9]], HOLD = ['WB', 'RW', 'GW', 'YG', 'OW', 'BW'];
  // the order in which grey stickers are gone through: around the cube, then the top and the bottom
  const ORDER = [2, 1, 5, 4, 0, 3].flatMap(f => [0, 1, 2, 3, 5, 6, 7, 8].map(k => f * 9 + k));
  const cell = i => { const [r, c] = AT[Math.floor(i / 9)]; return [r + Math.floor(i % 9 / 3), c + i % 3]; }, byCell = new Map(Array.from({ length: 54 }, (_, i) => [cell(i).join(), i]));
  const word = c => t(`color.${c}`), KEYS = { w: 'W', y: 'Y', g: 'G', b: 'B', r: 'R', o: 'O' };

  let dialog = null, opts = null, $ = null, busy = 0;
  // given: the stickers entered; doubt: those a photo left open; seen: those read from photos, likes: what the photos say about every color;
  // at: the chosen one; used: this cube has gone to the page
  const NONE = { given: P.EMPTY, doubt: [], seen: [], likes: null };
  let now = { ...NONE, at: ORDER[0] }, was = [], used = false, last = -1, shown = null;

  // ---- the words
  const list = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${t('and')} ${l[l.length - 1]}`);
  const pieceName = colors => list([...colors].map(word)), sidesOf = place => list(place.map(i => word(P.SOLVED[i])));
  const some = (key, n) => t(n === 1 ? `${key}.one` : key, { n });
  function problem(w) {
    const what = w.corner ? 'corner' : 'edge', where = w.places.length === 1 ? t(`at.${what}`, { sides: sidesOf(w.places[0]) }) : '';
    if (w.kind === 'same') return t('wrong.same', { where, a: word(w.colors[0]) });
    if (w.kind === 'opposite') return t('wrong.opposite', { where, a: word(w.colors[0]), b: word(w.colors[1]) });
    if (w.kind === 'mirrored') return t('wrong.mirrored', { where });
    if (w.kind === 'twice') return t(`wrong.twice.${what}`, { piece: pieceName(w.colors) });
    if (w.kind === 'many') return t(`wrong.many.${what}`, { n: w.n, of: w.of, color: word(w.color) });
    if (w.kind === 'few') return t(`wrong.few.${what}`, { n: w.n, pieces: list(w.pieces.map(p => p.map(word).join('-'))) });
    return t(`wrong.${w.kind}`);
  }

  // ---- what is shown
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
  const sticker = i => dialog.querySelector(`[data-sticker="${i}"]`);
  function draw() {
    dialog.classList.toggle('with-photo', Photo.on);
    $('colors').classList.toggle('idle', Photo.on && !Photo.chosen);
    if (Photo.on) { drawPhoto(); return; }
    const { given, doubt, at } = now, r = P.read(given, last), forced = new Set(r.forced), wrong = new Set(r.wrong ? r.wrong.places.flat() : []);
    shown = r;
    for (let i = 0; i < 54; i++) {
      const b = sticker(i), c = r.face[i], open = c === 'X' && doubt.includes(i);
      b.dataset.color = c;
      b.classList.toggle('forced', forced.has(i));
      b.classList.toggle('wrong', wrong.has(i));
      b.classList.toggle('doubt', open);
      if (i % 9 === 4) continue;
      b.tabIndex = i === at ? 0 : -1;
      b.setAttribute('aria-pressed', String(i === at));
      b.setAttribute('aria-label', t('sticker', { side: word(P.SOLVED[i]), row: t(`row.${Math.floor(i % 9 / 3)}`), column: t(`column.${i % 3}`), color: c === 'X' ? t(open ? 'doubt' : 'grey') : `${word(c)}${forced.has(i) ? `, ${t('worked')}` : ''}` }));
    }
    const [front, top] = HOLD[Math.floor(at / 9)], entered = [...given].filter((c, i) => c !== 'X' && i % 9 !== 4).length, solved = r.face === P.SOLVED;
    $('hold').replaceChildren(...t('hold').split(/(\{\w+\})/).map(x => (/^\{/.test(x) ? el('b', `chip chip-${x === '{front}' ? front : top}`, word(x === '{front}' ? front : top)) : x)));
    const say = $('say'), dots = r.forced.length ? ` ${some('forced', r.forced.length)}` : '';
    say.classList.toggle('bad', !!r.wrong);
    say.textContent = r.wrong ? problem(r.wrong) : solved ? t('solved') : !r.unknown ? t('full') + dots : entered ? t('left', { n: r.unknown, places: r.places }) + dots : t('empty');
    const hidden = now.likes && !r.wrong ? [0, 1, 2, 3, 4, 5].filter(f => !now.seen.some(i => Math.floor(i / 9) === f)) : [];
    if (hidden.length && r.unknown > 4) say.textContent = `${t('left', { n: r.unknown, places: r.places })} ${t('photo.more', { sides: list(hidden.map(f => word(P.SOLVED[f * 9]))) })}`;
    if (trouble) { say.textContent = trouble; say.classList.add('bad'); }
    const n = r.unknown && entered && !r.wrong ? r.places : 0;
    $('random').textContent = n ? t('random') : '';
    $('use').textContent = busy ? t('working') : n ? t('use.random', { n }) : t('use');
    $('use').disabled = !!busy || !!r.wrong || !entered || solved;
    $('undo').disabled = !was.length;
    $('clear').hidden = !entered && !doubt.length;
    $('shown').hidden = !$('clear').hidden || !opts.shown;
  }

  function drawPhoto() {
    const s = Photo.state(), say = $('say');
    say.textContent = s.text; say.classList.toggle('bad', !!s.bad);
    $('take').disabled = !s.can; $('take').textContent = t(s.other ? 'photo.only' : 'photo.use');
  }

  // ---- a photo
  let trouble = '';
  const known = () => (used ? NONE : now);
  function photo(file) {
    trouble = '';
    Photo.start({ host: dialog.querySelector('.paint-body'), before: known, change: draw }, file).then((ok) => {
      if (!dialog.open) return;
      if (!ok) { trouble = t('photo.broken'); draw(); }
    });
  }
  function leavePhoto() { Photo.stop(); draw(); (sticker(now.at) || $('photo')).focus({ preventScroll: true }); }
  function takePhoto() {
    if (!Photo.state().can) return;
    const r = Photo.result(), old = r.fresh ? NONE : known(), others = l => l.filter(i => r.given[i] === 'X');
    last = -1;
    Photo.stop();
    change({ given: r.given, likes: r.likes, seen: [...new Set([...old.seen, ...r.seen])].filter(i => r.given[i] !== 'X'), doubt: [...new Set([...others(old.doubt), ...r.doubt])] });
    const next = ORDER.find(i => shown.face[i] === 'X');
    choose(next === undefined ? now.at : next);
  }

  // ---- changes
  const keep = () => { was.push({ ...now, used }); if (was.length > HIST) was.shift(); };
  function change(next) { busy = 0; trouble = ''; keep(); now = { ...now, ...next }; used = false; draw(); }
  function choose(i, focus = true) { now.at = i; draw(); if (focus) sticker(i).focus({ preventScroll: true }); }
  function color(c, focus = true) {
    if (Photo.on) { Photo.color(c); return; }
    const { given, at, doubt, seen } = now;
    if (at % 9 === 4 || (given[at] === c && c === 'X')) return;
    const fresh = given[at] === 'X' && c !== 'X';
    last = at;
    change({ given: given.slice(0, at) + c + given.slice(at + 1), doubt: c === 'X' ? doubt : doubt.filter(x => x !== at), seen: seen.filter(x => x !== at) });
    // (from a grey sticker on to the next one that is still grey; a corrected one stays chosen)
    const from = ORDER.indexOf(at), on = fresh && !shown.wrong ? [...ORDER.slice(from + 1), ...ORDER.slice(0, from)].find(i => shown.face[i] === 'X') : undefined;
    choose(on === undefined ? at : on, focus);
  }
  function back() {
    const x = was.pop();
    if (!x) return;
    busy = 0; trouble = ''; last = -1; ({ used, ...now } = x);
    choose(now.at);
  }
  // grey again; from a grey sticker the one before it
  function erase() {
    const at = now.at, i = now.given[at] !== 'X' ? at : ORDER[(ORDER.indexOf(at) + ORDER.length - 1) % ORDER.length];
    now.at = i;
    if (now.given[i] !== 'X') color('X'); else choose(i);
  }
  function move(dr, dc) {
    let [r, c] = cell(now.at);
    for (;;) { r += dr; c += dc; const i = byCell.get([r, c].join()); if (i === undefined) return; if (i % 9 !== 4) { choose(i); return; } }
  }
  // the cube on the page, held with white on top and green in front
  function upright(face) {
    for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) { const f = applyAlgorithm(face, `${a} ${b}`); if (f[4] === 'W' && f[22] === 'G') return f; }
    return null;
  }

  function use() {
    const n = shown.unknown ? shown.places : 0, face = n ? P.fill(shown.face) : shown.face, turn = busy = Date.now();
    draw();
    Scrambles.to(face).then((scramble) => {
      if (busy !== turn || !dialog.open) return;
      busy = 0;
      if (applyAlgorithm(SOLVED_FACELETS, scramble) !== face) throw new Error('paint: not this cube');
      used = true;
      dialog.close();
      opts.use(scramble, n ? t('title.random', { n }) : '');
    }).catch((e) => { busy = 0; draw(); throw e; });
  }

  // ---- the dialog
  function build() {
    dialog = el('dialog', 'popup paint');
    dialog.id = 'paint';
    dialog.setAttribute('aria-labelledby', 'paint-title');
    dialog.innerHTML = `<div class="popup-head"><h2 id="paint-title">Cube in hand</h2><button type="button" class="close-x" id="paint-close" aria-label="close">&times;</button></div>
      <div class="paint-body">
        <div class="paint-photos">
          <button type="button" class="btn" id="paint-camera"></button>
          <button type="button" class="btn" id="paint-photo"></button>
          <span class="hint" id="paint-private"></span>
          <input type="file" accept="image/*" capture="environment" id="paint-camera-file" hidden>
          <input type="file" accept="image/*" id="paint-file" hidden>
        </div>
        <div class="paint-net" id="paint-net" role="group"></div>
        <p class="paint-say" id="paint-say" role="status"></p>
        <p class="paint-hold" id="paint-hold"></p>
        <div class="paint-colors" id="paint-colors" role="group"></div>
        <p class="hint" id="paint-random"></p>
        <div class="paint-foot">
          <button type="button" class="btn" id="paint-undo">Undo</button>
          <button type="button" class="btn" id="paint-clear">Clear</button>
          <button type="button" class="btn" id="paint-shown"></button>
          <button type="button" class="btn primary" id="paint-use"></button>
        </div>
        <div class="paint-foot photo-foot">
          <button type="button" class="btn" id="paint-back"></button>
          <button type="button" class="btn primary" id="paint-take"></button>
        </div>
      </div>`;
    $ = id => dialog.querySelector(`#paint-${id}`);
    $('net').setAttribute('aria-label', t('net'));
    $('colors').setAttribute('aria-label', t('colors'));
    for (const [id, key] of [['shown', 'shown'], ['camera', 'photo.camera'], ['photo', 'photo.file'], ['private', 'photo.private'], ['back', 'photo.back']]) $(id).textContent = t(key);
    // (a camera at hand: a phone or a tablet)
    $('camera').hidden = !matchMedia('(pointer: coarse)').matches;
    for (const [button, input] of [['camera', 'camera-file'], ['photo', 'file']]) {
      $(button).addEventListener('click', () => $(input).click());
      $(input).addEventListener('change', () => { const f = $(input).files[0]; $(input).value = ''; if (f) photo(f); });
    }
    $('back').addEventListener('click', leavePhoto);
    $('take').addEventListener('click', takePhoto);
    AT.forEach((_, f) => {
      const side = el('div', 'paint-side');
      side.dataset.side = P.SOLVED[f * 9];
      for (let k = 0; k < 9; k++) {
        const b = el(k === 4 ? 'span' : 'button', 'sticker');
        b.dataset.sticker = f * 9 + k;
        if (k === 4) b.setAttribute('aria-hidden', 'true');
        side.append(b);
      }
      $('net').append(side);
    });
    for (const c of [...'WYGBRO', 'X']) {
      const b = el('button', 'paint-color', c === 'X' ? '?' : c);
      b.dataset.color = c;
      b.setAttribute('aria-label', c === 'X' ? t('erase') : word(c));
      if (c === 'X') b.title = t('erase');
      $('colors').append(b);
    }
    document.body.append(dialog);

    $('net').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(+b.dataset.sticker); });
    $('colors').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) color(b.dataset.color, false); });
    $('undo').addEventListener('click', back);
    $('clear').addEventListener('click', () => { last = -1; change({ ...NONE, at: ORDER[0] }); choose(ORDER[0]); });
    $('shown').addEventListener('click', () => { const f = upright(opts.shown()); if (f) { last = -1; change({ ...NONE, given: f }); choose(now.at); } });
    $('use').addEventListener('click', use);
    $('close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    // (Escape goes back from the photo first)
    dialog.addEventListener('cancel', (e) => { if (e.target === dialog && Photo.on) { e.preventDefault(); leavePhoto(); } });
    dialog.addEventListener('close', () => { busy = 0; trouble = ''; if (Photo.on) Photo.stop(); const by = opts && opts.by; if (by && by.isConnected) by.focus({ preventScroll: true }); });
    dialog.addEventListener('keydown', (e) => {
      if (e.altKey || e.defaultPrevented) return;
      const k = e.key.toLowerCase(), way = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[k];
      if (Photo.on) { const c = KEYS[k] || (k === 'backspace' || k === 'delete' || k === 'x' ? 'X' : ''); if (c && !e.ctrlKey && !e.metaKey) { e.preventDefault(); color(c); } return; }
      if (e.ctrlKey || e.metaKey) { if (k === 'z' && !e.shiftKey) { e.preventDefault(); back(); } return; }
      if (KEYS[k]) color(KEYS[k]); else if (way) move(...way); else if (k === 'backspace' || k === 'delete' || k === 'x') erase(); else return;
      e.preventDefault();
    });
  }
  // the stickers as every cube on the site has them
  function look() { const { colours } = cubeLook(); for (const c of [...'WYGBROX']) dialog.style.setProperty(`--sticker-${c}`, colours[c][c === 'X' ? 0 : 1]); }

  /** shown(): the cube on the page now; use(scramble, title): what the dialog leads to; by: the button, where the focus goes back to */
  function open(o) {
    opts = o;
    if (!dialog) build();
    if (dialog.open) return;
    look();
    draw();
    dialog.showModal();
    sticker(now.at).focus({ preventScroll: true });
  }
  return { open };
})();
