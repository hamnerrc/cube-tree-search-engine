/**
 * The site without a connection: sw.js keeps what was opened, and here everything a solver uses is loaded at once.
 *   What there is, with sizes, stands in release.json (tools/release.js); where there is none, nothing is offered.
 *   sw.js loads it and keeps it current when the lists change; what is kept is one choice for the device.
 */
'use strict';

const OfflineKeep = (() => {
  // the lists a choice needs; every set's names and the pairs for the other hand always, the algs page asks for them (as in sw.js)
  const wanted = (names, kept) => Object.keys(names).filter(a => /^(mirror\.|worth\/)|\/names\./.test(a) || (kept.sets.includes(a.split('/')[0]) && kept.hands.some(h => a.includes(`.${h}.json`))));

  // the sets and hands of a profile: those of its methods, the ones it knows, and what Reconstruct offers at the last pair
  function choice(profile, methodOf) {
    const a = (profile && profile.answers) || {}, hands = a.hands === 'both' ? ['2h', 'oh'] : [a.hands === 'oh' ? 'oh' : '2h'], sets = new Set(a.knownSets || []);
    for (const m of hands.map(h => methodOf((a.method || {})[h] || 'CFOP')).filter(Boolean)) {
      m.sets.forEach(s => sets.add(s));
      if (m.name === 'CFOP' && (!Array.isArray(a.lastSlot) || a.lastSlot.length)) for (const s of ['zbls', 'vls', 'hls', 'wv', 'sv', ...(a.lastSlot || [])]) sets.add(s);
    }
    return { sets: [...sets].sort(), hands };
  }
  const both = (a, b) => (b ? { sets: [...new Set([...a.sets, ...b.sets])].sort(), hands: ['2h', 'oh'].filter(h => a.hands.includes(h) || b.hands.includes(h)) } : a);

  // ---- in the page ----
  const here = typeof navigator !== 'undefined' && typeof window !== 'undefined' && !!navigator.serviceWorker && typeof caches !== 'undefined';
  // Not on a local copy, where files change without a new version (localStorage 'cubetree.offline' = '1' turns it on there).
  let worker = null;
  function register() {
    let on = window.location.protocol === 'https:';
    try { on = on || localStorage.getItem('cubetree.offline') === '1'; } catch (e) { /* blocked */ }
    if (!on) return;
    const first = !navigator.serviceWorker.controller;
    worker = navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => { if (first) r.active.postMessage('opened'); return r.active; });
    worker.catch(() => null);
  }
  if (here) window.addEventListener('load', register);

  const json = r => (r && r.ok ? r.json() : null);
  /** { release, kept: what is kept or null, todo: kilobytes still to load for this choice } or null where nothing can be kept */
  async function look(want) {
    if (!worker) return null;
    const release = await fetch('release.json', { cache: 'no-cache' }).then(json).catch(() => null);
    if (!release) return null;
    const kept = ((await caches.match(new URL('state.json', window.location.href).href).then(json)) || {}).kept || null, have = new Set();
    for (const k of await caches.keys()) if (k.startsWith('cubetree-')) for (const r of await (await caches.open(k)).keys()) have.add(r.url);
    const missing = (a, size) => (have.has(new URL(a, window.location.href).href) ? 0 : size);
    const todo = release.files.reduce((n, [a, , size], i) => n + (release.late.includes(i) ? 0 : missing(a, size)), 0) + wanted(release.lists, want).reduce((n, a) => n + missing(`data/algs/${a}`, release.lists[a][1]), 0);
    return { release, kept, todo };
  }
  // message, and what comes back: tell(done, total) on the way
  async function ask(message, tell) {
    const w = await worker, { port1, port2 } = new MessageChannel();
    return new Promise((ok, no) => {
      port1.onmessage = ({ data }) => { if (data.end) ok(); else if (data.failed) no(Object.assign(new Error('not kept'), { full: data.full })); else if (tell) tell(data.done, data.total); };
      w.postMessage(message, [port2]);
    });
  }
  const keep = (want, tell) => { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => null); return ask({ keep: want }, tell); };
  const drop = () => ask('drop');

  const amount = kb => (kb < 950 ? `${Math.max(10, Math.ceil(kb / 10) * 10)} KB` : `${(kb / 1000).toFixed(1)} MB`);
  /** the row for a profile, to be put anywhere; hidden where nothing can be kept */
  function control(profile) {
    const row = document.createElement('div'), note = document.createElement('span'), button = (key, f, data) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'link-btn'; b.textContent = caption(key, data); b.onclick = f; return b; };
    row.className = 'speed-row offline-row'; row.hidden = true; note.setAttribute('role', 'status');
    const mine = choice(profile, methodById);
    async function draw(failed) {
      const at = await look(mine);
      row.hidden = !at; if (!at) return;
      const { kept, todo } = at, all = kept && kept.t && mine.sets.every(s => kept.sets.includes(s)) && mine.hands.every(h => kept.hands.includes(h)) && todo < 1;
      note.textContent = failed ? caption(failed.full ? 'offline.full' : 'offline.failed') : all ? caption('offline.kept', { when: new Date(kept.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }) : '';
      row.replaceChildren(...[all ? null : button('offline.keep', () => {
        row.replaceChildren(note); note.textContent = caption('offline.loading');
        keep(both(mine, kept), (done, total) => { if (total) note.textContent = caption('offline.progress', { done, total }); }).then(() => draw(), draw);
      }, { size: amount(todo) }), note, kept ? button('offline.drop', () => drop().then(() => draw(), draw)) : null].filter(Boolean));
      row.title = caption('offline.title', { sets: mine.sets.map(s => s.toUpperCase()).join(', ') });
    }
    // (registered once the page has loaded)
    if (here) { const start = () => setTimeout(() => draw().catch(() => null)); if (document.readyState === 'complete') start(); else window.addEventListener('load', start); }
    return row;
  }
  return { wanted, choice, both, look, keep, drop, control, amount };
})();
if (typeof module !== 'undefined') module.exports = { OfflineKeep };
