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
  return { keep, show, close, redrawn };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmClip };
