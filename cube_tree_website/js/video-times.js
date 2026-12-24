/**
 * How long each step of a filmed solve took: marks in the video at the end of every step, what is looking and what is turning in between,
 * and the times in the comments of the solution. The video is opened from the device and goes nowhere.
 */
'use strict';

const VideoTimes = (() => {
  const TINY = 1e-4, TIME = /\s*\((?:\d{1,2}:)?\d{1,3}\.\d{2} ?s?\)/, cs = x => (x / 100).toFixed(2);

  // ---- marks ----
  // steps: [{ upto, ... }] in order, upto: all moves to the end of the step. A solve's marks: { start, marks: [{ at, upto, first, end }] }, seconds
  // of the video, null: not set. In between they are { start, steps: [{ first, end }] }, one for each step.
  const EMPTY = { start: null, marks: [] }, before = (p, i) => (i < 0 ? null : i ? p.steps[i - 1].end : p.start);
  // everything set around one mark: [step, kind, time], in order
  const line = p => [[-1, 'end', p.start], ...p.steps.flatMap((s, i) => [[i, 'first', s.first], [i, 'end', s.end]])];
  /** the marks on the steps as they are written now: a mark goes with its moves; where these were corrected, with its place in the solve */
  function place({ start, marks }, steps) {
    const p = { start, steps: steps.map(() => ({ first: null, end: null })) }, taken = new Set(), left = [];
    for (const m of marks) { const i = steps.findIndex(s => s.upto === m.upto); if (i >= 0) { p.steps[i] = { first: m.first, end: m.end }; taken.add(i); } else left.push(m); }
    for (const m of left) {
      if (m.at >= steps.length || taken.has(m.at)) continue;
      const tried = { start, steps: p.steps.map((s, i) => (i === m.at ? { first: m.first, end: m.end } : s)) }, set = line(tried).filter(x => x[2] !== null);
      if (set.every((x, k) => !k || x[2] >= set[k - 1][2] - TINY)) { p.steps = tried.steps; taken.add(m.at); }
    }
    return p;
  }
  /** back to what is kept. Marks of steps that are gone for the moment (their moves are being corrected) stay */
  const keep = (p, steps, marks) => ({ start: p.start, marks: [...p.steps.map((s, at) => ({ at, upto: steps[at].upto, ...s })).filter(m => m.first !== null || m.end !== null), ...marks.filter(m => m.at >= steps.length && !steps.some(s => s.upto === m.upto))] });
  /** the step whose end is to be marked next: -1 the start of the solve, the number of steps when nothing is left */
  function due(p) { if (p.start === null) return -1; const i = p.steps.findIndex(s => s.end === null); return i < 0 ? p.steps.length : i; }
  /** the mark set to t: { p }, or { refused: 'early' | 'late', by: [step, kind, time] } when it is not between its neighbors */
  function set(p, i, kind, t) {
    const all = line(p), at = all.findIndex(x => x[0] === i && x[1] === kind), prev = all.slice(0, at).filter(x => x[2] !== null).pop(), next = all.slice(at + 1).find(x => x[2] !== null);
    // (turning may go on without a pause, but no step takes no time)
    if (prev && t < prev[2] + (kind === 'first' ? -TINY : TINY)) return { refused: 'early', by: prev };
    if (next && t > next[2] - (next[1] === 'first' ? -TINY : TINY)) return { refused: 'late', by: next };
    return { p: i < 0 ? { ...p, start: t } : { ...p, steps: p.steps.map((s, k) => (k === i ? { ...s, [kind]: t } : s)) } };
  }

  // ---- numbers ----
  /**
   * steps: [{ turns }]; model: { seconds, turns: [seconds of each step] } of the time model for the same steps, or null.
   * { rows: [{ time, looked, turned, about, tps } or null], total }: hundredths of a second that add up to the total. about: not measured but the model's
   * turning at the pace of this solve, once all of it is marked; looked is null where neither is known.
   */
  function numbers(p, steps, model) {
    const at = t => Math.round((t - p.start) * 100), all = due(p) === steps.length && steps.length > 0;
    const whole = all ? at(p.steps[steps.length - 1].end) : 0, pace = all && model && model.seconds > 0 ? whole / model.seconds : 0;
    const row = (time, looked, about, turns) => ({ time, looked, turned: looked === null ? null : time - looked, about, tps: time > 0 ? turns * 100 / time : null });
    const rows = p.steps.map((s, i) => {
      const from = before(p, i); if (from === null) return null;
      if (s.end === null) return s.first === null ? null : { time: null, looked: at(s.first) - at(from), turned: null, about: false, tps: null };
      const time = at(s.end) - at(from);
      if (s.first !== null) return row(time, at(s.first) - at(from), false, steps[i].turns);
      return row(time, pace ? Math.max(0, time - model.turns[i] * pace) : null, true, steps[i].turns);
    });
    const known = all && rows.every(r => r.looked !== null);
    return { rows, total: all ? row(whole, known ? rows.reduce((n, r) => n + r.looked, 0) : null, rows.some(r => r.about), steps.reduce((n, s) => n + s.turns, 0)) : null };
  }

  // ---- comments ----
  /** ' (1.02)' when the comment has a time */
  const timeIn = comment => { const m = String(comment || '').match(TIME); return m ? ` ${m[0].trim()}` : ''; };
  /** the text with a time behind each step's name; lines: [{ line, label, time }], time in hundredths. A time that is there already is replaced */
  function comment(text, lines) {
    const out = String(text).split('\n');
    for (const { line: n, label, time } of lines) {
      const cut = out[n].indexOf('//'), moves = (cut < 0 ? out[n] : out[n].slice(0, cut)).trimEnd(), note = cut < 0 ? '' : out[n].slice(cut + 2).trim(), t = ` (${cs(time)})`;
      out[n] = `${moves} // ${TIME.test(note) ? note.replace(TIME, t).trim() : (note || label) + t}`;
    }
    return out.join('\n');
  }
  // seconds of the video as a clock
  const clock = (t) => { const n = Math.max(0, Math.round(t * 100)); return `${Math.floor(n / 6000)}:${String(Math.floor(n / 100) % 60).padStart(2, '0')}.${String(n % 100).padStart(2, '0')}`; };

  // ---- the panel ----
  /**
   * page: { solve(): { key, steps: [{ label, name, line, to, turns, upto }], from (where the cube is at the start), model, text, solved }, aim(): the cube goes to
   * at(), write(text, seconds) }. { open(file), close(), isOpen(), sync(): the solution changed, at(): the position the cube should show, or null }
   */
  function panel(page) {
    const $ = id => document.getElementById(id), video = $('video'), box = $('video-box'), scrub = $('video-scrub'), root = box.parentElement, frames = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
    const all = new WeakMap(); // solve -> { file, start, marks, past: [what it was before each mark] }
    let url = '', file = '', here = { steps: [] }, p = { start: null, steps: [] }, picked = null, shown = 0, long = 1 / 30, duration = 0, last = null, seen = [], ready = false, view = '', drawn = '';
    const isOpen = () => !!url, count = () => here.steps.length, now = () => (picked !== null ? picked : due(p)), kept = () => all.get(here.key) || { ...EMPTY, file, past: [] };
    const name = (i, kind) => (i < 0 ? caption('video.mark.start') : caption(kind === 'first' ? 'video.mark.first' : 'video.mark.end', { step: here.steps[i].name }));
    const say = (text) => { $('video-note').textContent = text || ''; };

    // ---- frames ----
    // shown: the time of the frame that is on the screen
    let waiting = [];
    function onFrame(_, { mediaTime, presentedFrames }) {
      if (last && !video.seeking && !video.paused && presentedFrames > last.n && mediaTime > last.t) seen.push((mediaTime - last.t) / (presentedFrames - last.n));
      last = { t: mediaTime, n: presentedFrames }; shown = mediaTime; clockAt();
      waiting.splice(0).forEach(f => f());
      video.requestVideoFrameCallback(onFrame);
    }
    if (frames) video.requestVideoFrameCallback(onFrame);
    const frame = ms => new Promise((done) => { waiting.push(done); setTimeout(done, ms); });
    const event = (type, ms) => new Promise((done) => { video.addEventListener(type, done, { once: true }); setTimeout(done, ms); });
    async function seek(t) {
      const there = event('seeked', 1500), was = shown; last = null; t = Math.max(0, Math.min(t, duration || t));
      video.currentTime = t; await there;
      // (its frame may come after the event; none comes when it is the same one)
      if (!frames) shown = video.currentTime; else if (shown === was || shown > t + TINY || t > shown + 2 * long) await frame(120);
      clockAt();
    }
    // Seeks come one after the other: { by: frames } or { to: seconds }. The middle of a frame is aimed at, so that rounding cannot miss it.
    let next = null, busy = false;
    async function go(want) {
      video.pause(); say('');
      next = want.by && next && next.by ? { by: next.by + want.by } : want;
      if (busy) return;
      busy = true;
      while (next && isOpen()) {
        const { by, to } = next, from = shown; next = null;
        if (!by) { await seek(to); continue; }
        for (let t = from + (by + 0.5) * long, n = 0; n < 12; n++, t += Math.sign(by) * long) { await seek(t); if (Math.abs(shown - from) > TINY || t <= 0 || t >= duration) break; }
      }
      busy = false;
    }
    // some frames played slowly tell how long one is
    async function measure(mine) {
      seen = [];
      if (!frames) return;
      const rate = video.playbackRate; video.playbackRate = 0.25;
      try { await video.play(); for (let n = 0; n < 8 && seen.length < 3 && url === mine && !video.paused; n++) await frame(250); } catch (e) { /* playing is not allowed yet: 30 a second */ }
      if (url !== mine) return;
      video.pause(); video.playbackRate = rate;
      const l = seen.filter(d => d > 0.002 && d < 0.2).sort((a, b) => a - b); if (l.length) long = l[l.length >> 1];
      await seek(0);
    }
    async function onReady(mine) {
      if (!video.videoWidth) { fail(); return; }
      const ratio = video.videoWidth / video.videoHeight; root.classList.toggle('tall', ratio < 1.05); root.style.setProperty('--ratio', ratio);
      duration = video.duration;
      // a recording may not say how long it is until its end was reached
      if (!Number.isFinite(duration)) { duration = 0; await seek(1e7); if (url !== mine) return; duration = Number.isFinite(video.duration) ? video.duration : video.currentTime; }
      await measure(mine);
      if (url !== mine) return;
      scrub.max = duration; ready = true; draw();
      window.dispatchEvent(new Event('resize'));
      if (matchMedia('(max-width: 900px)').matches) box.firstElementChild.scrollIntoView();
    }
    const fail = () => { ready = false; box.classList.add('broken'); say(caption('video.unplayable')); draw(); };

    // ---- opening and closing ----
    function open(f) {
      if (isOpen()) stop();
      url = URL.createObjectURL(f); file = [f.name, f.size, f.lastModified].join('|'); ready = false; shown = 0; last = null; long = 1 / 30; picked = null; next = null; view = '';
      box.classList.remove('broken'); box.hidden = false; root.classList.add('with-video'); say('');
      video.muted = true; video.src = url; video.playbackRate = Number($('video-speed').value);
      if (document.activeElement) document.activeElement.blur();
      sync(); page.aim();
      window.dispatchEvent(new Event('resize'));
    }
    function stop() { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); url = ''; }
    function close() {
      if (!isOpen()) return;
      stop(); box.hidden = true; $('video-work').hidden = $('step-times').hidden = true; $('suggestions').hidden = false; root.style.removeProperty('--times');
      root.classList.remove('with-video', 'tall'); page.aim();
      window.dispatchEvent(new Event('resize'));
    }
    video.addEventListener('loadedmetadata', () => { if (isOpen()) onReady(url); });
    video.addEventListener('error', () => { if (isOpen()) fail(); });
    for (const type of ['play', 'pause']) video.addEventListener(type, () => { if (ready) $('video-play').textContent = video.paused ? 'Play' : 'Pause'; });
    video.addEventListener('timeupdate', () => { if (!frames && isOpen()) { shown = video.currentTime; clockAt(); } });

    // ---- marking ----
    function put(rec) { all.set(here.key, rec); picked = null; say(''); sync(); page.aim(); }
    function mark(kind) {
      if (!ready) return;
      if (!count()) { say(caption('video.nosteps')); return; }
      const i = now(), was = kept(), fresh = was.file !== file, q = fresh ? place(EMPTY, here.steps) : p;
      if (i >= count()) { say(caption('video.pick')); return; }
      if (kind === 'first' && q.start === null) { say(caption('video.nostart')); return; }
      const r = set(q, i, i < 0 ? 'end' : kind, shown);
      if (r.refused) { say(caption(`video.${r.refused}`, { mark: name(r.by[0], r.by[1]), t: clock(r.by[2]) })); return; }
      put({ file, ...keep(r.p, here.steps, fresh ? [] : was.marks), past: [...was.past, was] });
    }
    function takeBack() { const was = kept().past.slice(-1)[0]; if (ready && was) put(was); }
    function pick(i) {
      const t = i < 0 ? p.start : p.steps[i].end;
      picked = t === null || picked === i ? null : i; say('');
      if (picked !== null && ready) go({ to: t + long / 2 });
      draw(); page.aim();
    }
    const play = () => { if (!ready) return; say(''); next = null; if (video.paused) video.play().catch(() => null); else video.pause(); };

    // ---- drawing ----
    function sync() {
      if (!isOpen()) return;
      const was = here.key; here = page.solve();
      if (was !== here.key) { picked = null; view = ''; say(''); }
      const k = kept(); p = place(k.file === file ? k : EMPTY, here.steps);
      if (picked !== null && picked >= count()) picked = null;
      draw();
    }
    const at = () => { if (!isOpen() || !count()) return null; const i = now(); return i < 0 ? here.from : i < count() ? here.steps[i].to : null; };
    function clockAt() {
      if (!isOpen()) return;
      $('video-clock').textContent = clock(shown);
      if (document.activeElement !== scrub || !video.paused) scrub.value = shown;
    }
    const cell = (x, about) => (x === null ? '' : about ? `<i>~${(x / 100).toFixed(1)}</i>` : cs(x));
    const cells = r => (r ? `<span>${cell(r.time)}</span><span>${cell(r.looked, r.about)}</span><span>${cell(r.turned, r.about)}</span><span>${r.tps === null ? '' : r.tps.toFixed(1)}</span>` : '<span></span><span></span><span></span><span></span>');
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    function draw() {
      const i = now(), n = count(), main = $('video-mark'), first = $('video-first'), can = ready && n > 0 && i < n;
      main.disabled = !can; main.querySelector('span').textContent = !n ? caption('video.nosteps') : i >= n ? caption('video.done') : name(i); main.title = can ? name(i) : '';
      first.disabled = !can || i < 0; first.title = i >= 0 && i < n ? name(i, 'first') : '';
      $('video-back').disabled = !ready || !kept().past.length;
      box.querySelectorAll('.video-play .btn, #video-scrub').forEach((b) => { b.disabled = !ready; });
      const ticks = line(p).filter(x => x[2] !== null).map(([, kind, t]) => `<i class="${kind}" style="--at:${duration ? t / duration : 0}"></i>`).join('');
      $('video-ticks').innerHTML = ready ? ticks : '';
      // the times stand where the suggestions do: these while there is a next step, the times once the solve is written
      $('video-work').hidden = !n;
      const show = !n ? 'next' : view || (here.solved ? 'times' : 'next'), box2 = $('step-times'), list = $('time-rows'), focus = list.contains(document.activeElement) ? document.activeElement.dataset.step : null;
      $('video-view').value = show;
      // (marks set in another video keep their times)
      const k = kept(), other = k.file !== file && k.marks.length > 0, q = other ? place(k, here.steps) : p, { rows, total } = numbers(q, here.steps, here.model);
      const html = [-1, ...here.steps.keys()].map((s) => {
        const t = s < 0 ? q.start : q.steps[s].end, cls = `time-row${s < 0 ? ' start' : ''}${s === i && !other ? ' due' : ''}`;
        return `<button type="button" class="${cls}" data-step="${s}" ${t === null || other ? 'disabled' : ''} aria-pressed="${picked === s}"><span class="step">${esc(s < 0 ? caption('video.mark.start') : here.steps[s].label)}</span>${s < 0 ? `<span class="when">${t === null ? '' : esc(caption('video.at', { t: clock(t) }))}</span>` : cells(rows[s])}</button>`;
      }).join('') + `<div class="time-row total"><span class="step">Total</span>${cells(total)}</div>`;
      // (left alone when nothing changed: somebody may be about to click)
      if (html !== drawn) list.innerHTML = drawn = html;
      if (focus !== null) { const b = list.querySelector(`[data-step="${focus}"]`); if (b) b.focus(); }
      $('time-note').textContent = !total ? caption('video.split.later') : total.about && total.looked !== null ? caption('video.split.note') : '';
      $('video-write').disabled = !total;
      // both take the same room, so that the solution stays where it is
      box2.hidden = false; root.style.setProperty('--times', n ? `${box2.offsetHeight}px` : 0); box2.hidden = show !== 'times'; $('suggestions').hidden = show === 'times';
    }

    // ---- what is pressed ----
    const on = (id, f) => $(id).addEventListener('click', f);
    on('video-close', close); on('video-play', play); on('video-mark', () => mark('end')); on('video-first', () => mark('first')); on('video-back', takeBack);
    for (const [id, by] of [['video-prev10', -10], ['video-prev', -1], ['video-next', 1], ['video-next10', 10]]) on(id, () => go({ by }));
    video.addEventListener('click', play);
    scrub.addEventListener('input', () => go({ to: Number(scrub.value) }));
    $('video-speed').addEventListener('change', (e) => { video.playbackRate = Number(e.target.value); });
    $('video-view').addEventListener('change', (e) => { view = e.target.value; draw(); });
    on('time-rows', (e) => { const b = e.target.closest('[data-step]'); if (b) pick(Number(b.dataset.step)); });
    on('video-write', () => {
      const k = kept(), { rows, total } = numbers(k.file === file ? p : place(k, here.steps), here.steps, null);
      if (total) page.write(comment(here.text, here.steps.map((s, i) => ({ line: s.line, label: s.written, time: rows[i].time }))), total.time / 100);
    });
    // (after a click the keys belong to the video again, not to the button)
    for (const el of [box, $('step-times'), $('video-work')]) el.addEventListener('click', (e) => { if (e.detail && el.contains(document.activeElement)) document.activeElement.blur(); });
    const KEYS = { ' ': () => mark('end'), Enter: () => mark('first'), Backspace: takeBack, k: play, K: play, ArrowLeft: e => go({ by: e.shiftKey ? -10 : -1 }), ArrowRight: e => go({ by: e.shiftKey ? 10 : 1 }) };
    function key(e) {
      const el = document.activeElement, act = KEYS[e.key];
      if (!isOpen() || !act || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (el && el.matches('input:not([type=range]), textarea, select, [contenteditable], summary')) return;
      // a button reached with the keyboard is pressed with the keyboard
      if (el && (e.key === ' ' || e.key === 'Enter') && el.matches('button:focus-visible, a:focus-visible')) return;
      e.preventDefault();
      if (e.type === 'keydown' && ready && !(e.repeat && !/^Arrow/.test(e.key))) act(e);
    }
    document.addEventListener('keydown', key);
    document.addEventListener('keyup', (e) => { if (e.key === ' ') key(e); });
    return { open, close, isOpen, sync, at };
  }

  return { EMPTY, place, keep, due, set, numbers, timeIn, comment, clock, panel };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { VideoTimes };
