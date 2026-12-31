/**
 * A moment of a filmed solve in the video itself: only that moment, slowly, again and again. The video stays where it is; this page knows it from when it was read, later it is asked for again.
 */
'use strict';

const FilmClip = (() => {
  const files = new Map(), SLOW = 0.25, AROUND = 350;
  let open = null;
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  // (a video is known by its length in bytes: no name is kept)
  const keep = file => { files.set(file.size, file); return file.size; };
  function close() { if (!open) return; cancelAnimationFrame(open.tick); if (open.url) { open.video.removeAttribute('src'); open.video.load(); URL.revokeObjectURL(open.url); } open.box.remove(); open.button.setAttribute('aria-pressed', 'false'); open = null; }
  /** Below `under`: the video of bytes `size` from `a` to `b` (ms of the film); a second press of the button closes it. cube: shows the moment on the cube instead; also: what else to say of it */
  function show(button, under, { size, a, b, cube, also = null }) {
    const again = open && open.button === button; close(); if (again) return;
    const box = el('div', 'film-clip'), row = el('p', 'film-clip-row'), me = open = { box, button, url: '', video: null, tick: 0 }; button.setAttribute('aria-pressed', 'true');
    const onCube = el('button', 'btn tiny', caption('clip.cube')); onCube.type = 'button'; onCube.addEventListener('click', () => { close(); cube(); });
    const play = (file) => {
      const v = me.video = el('video'), from = Math.max(0, a - AROUND) / 1000, to = (b + AROUND) / 1000; v.muted = v.playsInline = true; v.preload = 'auto'; v.setAttribute('aria-label', caption('clip.video')); me.url = URL.createObjectURL(file);
      const bad = () => { if (open !== me) return; box.replaceChildren(el('p', 'facts', caption('clip.bad')), row); };
      const step = () => { if (open !== me) return; if (!box.isConnected) { close(); return; } if (v.currentTime >= to || v.ended) { v.currentTime = from; if (v.ended) v.play().catch(() => {}); } me.tick = requestAnimationFrame(step); };
      v.addEventListener('error', bad); v.addEventListener('loadedmetadata', () => { if (from >= v.duration) { bad(); return; } v.currentTime = from; v.playbackRate = SLOW; v.play().catch(() => {}); step(); }, { once: true });
      v.addEventListener('click', () => { if (v.paused) v.play().catch(() => {}); else v.pause(); }); v.src = me.url; row.replaceChildren(onCube); box.replaceChildren(v, ...(also ? [also] : []), row);
    };
    row.append(onCube); under.append(box);
    if (files.has(size)) { play(files.get(size)); return; }
    const ask = el('button', 'btn tiny', caption('clip.open')), pick = el('input'); ask.type = 'button'; pick.type = 'file'; pick.accept = 'video/*,.mov,.mp4,.m4v'; pick.hidden = true;
    ask.addEventListener('click', () => pick.click()); pick.addEventListener('change', () => { const f = pick.files[0]; if (!f || open !== me) return; if (size && f.size !== size) { said.textContent = caption('clip.other'); return; } keep(f); play(f); });
    const said = el('span', 'facts', caption('clip.ask')); row.prepend(said, ' ', ask, pick, ' '); box.append(...(also ? [also] : []), row);
  }
  // what is around it was drawn anew: the clip goes on under the same moment. find(moment): its button now, or null
  function redrawn(find) {
    if (!open || open.box.isConnected) return; const button = find(open.button.dataset.moment); if (!button) { close(); return; }
    open.button = button; button.setAttribute('aria-pressed', 'true'); button.closest('li').append(open.box); if (open.video) open.video.play().catch(() => {});
  }
  // ---- a whole solve, its cube turning along ----
  const BEFORE = 1500, AFTER = 800, SPEEDS = [0.25, 0.5, 1]; let whole = null, speed = 1;
  function shut() {
    const me = whole; if (!me) return; whole = null; if (me.player) { me.player.onSeek = () => {}; me.player.pause(); }
    if (me.url) { me.video.pause(); me.video.removeAttribute('src'); me.video.load(); URL.revokeObjectURL(me.url); } me.box.remove(); me.button.setAttribute('aria-pressed', 'false');
    if (me.panel) { me.panel.classList.remove('with-video', 'tall'); dispatchEvent(new Event('resize')); }
  }
  /**
   * The video of a solve beside its cube, from a moment before the first turn to one after the last. film: { bytes, from, at, long }; panel: with the cube, or under: where it stands without one;
   * rhythm(): the moves as they were turned (Rhythm.filmed). A second press of the button closes it. The video leads and the cube follows; who goes to a move on the cube takes the video there.
   */
  function solve(button, { film, panel = null, under = null, player = null, rhythm = () => null }) {
    const again = whole && whole.button === button; shut(); if (again) return;
    const at = (film.at || []).flat(), zero = film.from + (at[0] || 0), a = Math.max(0, zero - BEFORE), b = film.from + (at.length ? at[at.length - 1] : film.long || 0) + AFTER, box = el('section', panel ? 'video-stage clip-stage' : 'film-clip'), me = whole = { button, box, panel, player, url: '', video: null, run: 0 };
    box.setAttribute('aria-label', caption('clip.solve')); button.setAttribute('aria-pressed', 'true');
    const x = el('button', 'btn tiny clip-close', '×'); x.type = 'button'; x.setAttribute('aria-label', caption('clip.close')); x.addEventListener('click', shut);
    const said = el('p', 'clip-said', caption('clip.ask.solve')), ask = el('button', 'btn tiny', caption('clip.open')), pick = el('input'), empty = el('div', 'clip-empty'); ask.type = 'button'; pick.type = 'file'; pick.accept = 'video/*,.mov,.mp4,.m4v'; pick.hidden = true; empty.append(said, ask, pick);
    ask.addEventListener('click', () => pick.click()); pick.addEventListener('change', () => { const f = pick.files[0]; if (!f || whole !== me) return; if (film.bytes && f.size !== film.bytes) { said.textContent = caption('clip.other'); return; } keep(f); play(f); });
    const seek = ms => { me.video.currentTime = Math.max(a, Math.min(b, ms)) / 1000; };
    // where the video is, in ms of the film
    const now = () => me.video.currentTime * 1000;
    function toggle() {
      const v = me.video; if (!v) { pick.click(); return; } if (!v.paused) { v.pause(); return; }
      if (now() >= b - 30 || now() < a - 50) seek(a); me.run++; v.playbackRate = speed; v.play().catch(() => {});
    }
    me.toggle = toggle;
    function play(file) {
      const v = me.video = el('video'); v.muted = v.playsInline = true; v.preload = 'auto'; v.setAttribute('aria-label', caption('clip.solve')); me.url = URL.createObjectURL(file);
      const bad = () => { if (whole !== me) return; said.textContent = caption('clip.bad'); ask.hidden = true; box.replaceChildren(empty, ...(panel ? [x] : [])); };
      const watch = () => { if (whole !== me) return; if (!box.isConnected) { shut(); return; } if (now() >= b && !v.paused) v.pause(); requestAnimationFrame(watch); };
      v.addEventListener('error', bad); v.addEventListener('click', toggle);
      v.addEventListener('playing', async () => { const list = player && at.length ? rhythm() : null; if (!list || whole !== me) return; const run = ++me.run; await player.follow(list, () => now() - zero); if (whole === me && run === me.run && !v.paused) v.pause(); });      // (played again since then: not stopped)
      v.addEventListener('pause', () => { if (whole === me && player && player.playing && player.real) player.pause(); });
      v.addEventListener('loadedmetadata', () => {
        if (whole !== me) return; if (a / 1000 >= v.duration) { bad(); return; }
        if (panel) { const r = v.videoWidth / v.videoHeight; panel.classList.toggle('tall', r < 1.05); panel.style.setProperty('--ratio', r); dispatchEvent(new Event('resize')); }
        if (under) box.scrollIntoView({ block: 'nearest' });
        seek(a); toggle(); watch();
      }, { once: true });
      if (player) player.onSeek = (k) => { const list = whole === me && at.length ? rhythm() : null; if (!list) return; v.pause(); const i = Math.floor(k), t = player.moment(list, i); seek(zero + t + (k > i ? (k - i) * (player.moment(list, i + 1) - t) : 0)); };
      const rates = el('span', 'clip-speed seg'); rates.setAttribute('role', 'group'); rates.setAttribute('aria-label', caption('clip.speed'));
      for (const s of SPEEDS) { const c = el('button', 'btn tiny', { 0.25: '¼×', 0.5: '½×', 1: '1×' }[s]); c.type = 'button'; c.setAttribute('aria-pressed', String(s === speed)); c.addEventListener('click', () => { speed = s; v.playbackRate = s; [...rates.children].forEach(o => o.setAttribute('aria-pressed', String(o === c))); if (v.paused) toggle(); }); rates.append(c); }
      box.replaceChildren(v, rates, ...(panel ? [x] : [])); v.src = me.url;
    }
    box.append(empty, ...(panel ? [x] : [])); if (panel) { panel.classList.add('with-video'); panel.prepend(box); dispatchEvent(new Event('resize')); } else { under.append(box); box.scrollIntoView({ block: 'nearest' }); }
    if (film.bytes && files.has(film.bytes)) play(files.get(film.bytes));
  }
  /** Simulate and Pause beside an open video are the video's; false: none is open */
  const toggle = () => { if (!whole || !whole.video) return false; whole.toggle(); return true; };
  return { keep, show, close, redrawn, solve, shut, toggle, get playing() { return !!whole; } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmClip };
