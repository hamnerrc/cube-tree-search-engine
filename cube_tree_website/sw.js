/**
 * Service worker: a page that was opened before opens from the device at once, whole and of one version, also without a connection.
 *   A release is what release.json lists (tools/release.js): the pages and, by address and hash, everything they load. It has a cache of its own,
 *   'cubetree-r<version>'. A page is put there last, once every file it needs is there and is the right one: a release that arrives half is never seen.
 *   What only some use (the older search: `late`) is loaded when it is asked for, and from then on belongs to it as well.
 *   What is new is asked for on every page, behind the scenes; when nothing was heard for a minute the page waits for it:
 *   up to ANSWER for what is live, up to WAIT for a new version.
 *   One that a tab still uses stays, the one before the newest at least for a day.
 *   'cubetree-1' has what is not of a release: the alg lists that were opened or kept (their address has their own version), and what is
 *   loaded where there is no release.json (a local copy): there everything without a version comes from the network first.
 *   A new release counts as whole once it also has the new version of every list that was there; until then it is used only while there is a connection.
 */
'use strict';
const LOOSE = 'cubetree-1', RELEASE = 'cubetree-r', WAIT = 800, ANSWER = 400, FRESH = 60e3, HALF = 10 * 60e3, DAY = 24 * 60 * 60e3, PAGES = ['index.html', 'solver.html', 'algs.html', 'train.html', 'comp.html', 'solves.html'];
const full = a => new URL(a, self.registration.scope).href, bare = a => a.split('?')[0], sleep = ms => new Promise(r => setTimeout(r, ms));
// (checked: when the network last said what is live; sure: past the caches on the way; slow: when it last did not answer in time)
let live = null, checked = 0, sure = 0, slow = 0;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('cubetree-') && k !== LOOSE && !k.startsWith(RELEASE)).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

// ---- what is remembered from one start of the worker to the next: { uses: { tab: version }, failed: { v, t, full }, kept: { sets, hands, t } } ----
let writing = Promise.resolve();
const state = async () => { const r = await caches.match(full('state.json'), { cacheName: LOOSE }); return r ? r.json().catch(() => ({})) : {}; };
const remember = change => (writing = writing.catch(() => null).then(async () => { const s = await state(); change(s); await (await caches.open(LOOSE)).put(full('state.json'), new Response(JSON.stringify(s))); }));

// ---- the releases here, the newest last ----
const versions = async () => (await caches.keys()).filter(k => k.startsWith(RELEASE)).map(k => k.slice(RELEASE.length));
const lists = new Map();
async function listOf(v) { if (!lists.has(v)) { const r = await caches.match(full('release.json'), { cacheName: RELEASE + v }); if (r) lists.set(v, await r.json()); } return lists.get(v) || null; }
const inside = async (v, a) => (await caches.match(full(a), { cacheName: RELEASE + v })) || null;
// (as in js/offline-keep.js)
const wanted = (names, kept) => Object.keys(names).filter(a => /^(mirror\.|worth\/)|\/names\./.test(a) || (kept.sets.includes(a.split('/')[0]) && kept.hands.some(h => a.includes(`.${h}.json`))));

const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))].slice(0, 5).map(b => b.toString(16).padStart(2, '0')).join('');
// (a request nobody answers must not hold up the ones after it)
const within = ms => (AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {});
const failure = (why, x) => Object.assign(new Error(why), x);
// (made anew: a kept response would keep the address it came from, and a worker goes by that)
const fresh = (bytes, type) => new Response(bytes, { headers: { 'content-type': type || 'application/octet-stream' } });
// a file from the network, only if it is the one that is meant; the second time past every cache on the way
async function load(a, want) {
  for (const again of [false, true]) {
    const r = await fetch(again ? full(a) + (a.includes('?') ? '&' : '?') + `t=${Date.now()}` : full(a), { cache: again ? 'reload' : a.includes('?') ? 'default' : 'no-cache', ...within(120e3) });
    if (r.ok) { const bytes = await r.arrayBuffer(); if (await hash(bytes) === want) return fresh(bytes, r.headers.get('content-type')); }
  }
  throw failure(`another version: ${a}`, { half: true });
}
const put = (cache, a, r) => cache.put(full(a), r).catch((e) => { throw failure(String(e), { full: true }); });
async function each(l, n, f) { const rest = l.slice(); await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (rest.length) await f(rest.shift()); })); }

async function ask(surely) {
  const r = await fetch(full(surely ? `release.json?t=${Date.now()}` : 'release.json'), { cache: 'no-cache', ...within(20e3) });
  if (!r.ok) throw failure('no release', { none: r.status === 404 });
  const x = await r.json();
  live = x; checked = Date.now(); if (surely) sure = checked;
  return x;
}
// the release with these pages, and with the ones that were here before; kept once all of them can be used
async function prepare(x, names) {
  let all = await versions();
  if (all.includes(x.v) && all[all.length - 1] !== x.v) { await caches.delete(RELEASE + x.v); lists.delete(x.v); all = await versions(); }       // (an earlier one is live again)
  const others = all.filter(v => v !== x.v), s = await state(), pages = new Set(names), last = others[others.length - 1], loose = await caches.open(LOOSE);
  for (const p of PAGES) if (s.kept || (last && await inside(last, p)) || await loose.match(full(p), { ignoreSearch: true })) pages.add(p);
  const missing = []; for (const p of pages) if (x.pages[p] && !await inside(x.v, p)) missing.push(p);
  if (!missing.length) return;
  if (s.failed && s.failed.v === x.v && s.failed.full && Date.now() - s.failed.t < DAY) throw failure('no room', { full: true });      // (not loaded again and again)
  const cache = await caches.open(RELEASE + x.v), had = new Map();
  try {
    if (!all.includes(x.v)) { await put(cache, 'release.json', new Response(JSON.stringify(x))); lists.set(x.v, x); }
    for (const v of others) for (const [a, h] of ((await listOf(v)) || { files: [] }).files) had.set(h, [v, a]);
    // from the release before when it is the same file, else from the network
    const get = async ([a, h]) => {
      if (await cache.match(full(a))) return;
      const old = had.get(h), r = old && await inside(...old), l = !r && await loose.match(full(a));
      if (r) { await put(cache, a, fresh(await r.arrayBuffer(), r.headers.get('content-type'))); return; }
      if (l) { const bytes = await l.arrayBuffer(); if (await hash(bytes) === h) { await put(cache, a, fresh(bytes, l.headers.get('content-type'))); return; } }
      await put(cache, a, await load(a, h));
    };
    const used = async a => !!(await loose.match(full(a), { ignoreSearch: true })) || (!!last && !!(await (await caches.open(RELEASE + last)).match(full(a), { ignoreSearch: true })));
    let late = []; for (const i of x.late || []) if (await used(x.files[i][0])) { late = x.late; break; }
    await each([...new Set([...missing.flatMap(p => x.pages[p]), ...late])].map(i => x.files[i]), 8, get);
    const ready = await Promise.all(missing.map(async p => [p, await load(p, x.files.find(f => f[0] === p)[1])]));
    for (const [p, r] of ready) await put(cache, p, r);
    if (s.failed) await remember((t) => { delete t.failed; });
  } catch (e) {
    if (e.full) { await caches.delete(RELEASE + x.v); lists.delete(x.v); }
    if (e.full || e.half) await remember((t) => { if (!t.failed || t.failed.v !== x.v || e.full) t.failed = { v: x.v, t: Date.now(), full: !!e.full }; }).catch(() => null);
    throw e;
  }
}
// the lists that were here, in the versions of this release; then it is whole. tell(done, total)
async function follow(x, tell = () => null) {
  const loose = await caches.open(LOOSE), s = await state(), dir = full('data/algs/'), here = new Set((await loose.keys()).map(r => r.url).filter(u => u.startsWith(dir) && u.includes('?v=')).map(u => u.slice(dir.length)));
  const paths = new Set([...here].map(bare)), kept = new Set(s.kept ? wanted(x.lists, s.kept) : []), want = Object.keys(x.lists).filter(a => paths.has(bare(a)) || kept.has(a)), missing = want.filter(a => !here.has(a));
  let done = 0; tell(0, missing.length);
  await each(missing, 4, async (a) => { await put(loose, `data/algs/${a}`, await load(`data/algs/${a}`, x.lists[a][0])); tell(++done, missing.length); });
  if (!await inside(x.v, 'whole')) { await put(await caches.open(RELEASE + x.v), 'whole', new Response(String(Date.now()))); if (s.kept && s.kept.t && missing.length) await remember((t) => { if (t.kept) t.kept.t = Date.now(); }); }
  if (s.kept && !s.kept.t) await remember((t) => { if (t.kept) t.kept.t = Date.now(); });
  await tidy();
}
// what nobody needs any more goes
async function tidy() {
  const all = await versions(), tabs = new Set((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).map(c => c.id)), uses = (await state()).uses || {}, used = new Set([...tabs].map(id => uses[id]));
  let whole = 0, i = all.length - 1; for (; i >= 0; i--) { const r = await inside(all[i], 'whole'); if (r) { whole = +await r.text(); break; } }
  if (i < 0) return;
  for (const v of all.slice(0, i)) if (!used.has(v) && !(v === all[i - 1] && (used.has(undefined) || Date.now() - whole < DAY))) { await caches.delete(RELEASE + v); lists.delete(v); }
  const loose = await caches.open(LOOSE), dir = full('data/algs/'), left = await Promise.all((await versions()).map(listOf)), named = new Set(left.filter(Boolean).flatMap(x => Object.keys(x.lists)));
  for (const r of await loose.keys()) {
    const list = r.url.startsWith(dir) && r.url.includes('?v=');
    if (!used.has(undefined) && (list ? !named.has(r.url.slice(dir.length)) : r.url.includes('?v=') || pageOf(new URL(r.url)))) await loose.delete(r);
  }
  if (Object.keys(uses).some(id => !tabs.has(id))) await remember((t) => { for (const id of Object.keys(t.uses || {})) if (!tabs.has(id)) delete t.uses[id]; });
}

// one after another; { ready: this page can be opened from the live release, all: and everything behind the scenes is done }
let code = Promise.resolve(), rest = Promise.resolve();
function update(names, tell) {
  const mine = code.catch(() => null).then(async () => { const x = await ask(); await prepare(x, names); return x; });
  code = mine;
  const all = rest.catch(() => null).then(() => mine).then(async (x) => {
    await follow(x, tell);
    if (Date.now() - sure > 5 * FRESH) { const y = await ask(true); if (y.v !== x.v) { code = code.catch(() => null).then(() => prepare(y, names)); await code; await follow(y); } }
    return x;
  });
  rest = all;
  return { ready: mine, all };
}

// ---- pages ----
const pageOf = (url) => { const p = url.href.startsWith(self.registration.scope) ? url.pathname.slice(new URL(self.registration.scope).pathname.length) || 'index.html' : ''; return PAGES.includes(p) ? p : null; };
// the newest release that has this page; whole: one that needs no connection
async function best(name, whole) { for (const v of (await versions()).reverse()) if (await inside(v, name) && (!whole || await inside(v, 'whole'))) return v; return null; }
async function page(e, name) {
  const job = update([name]); e.waitUntil(job.all.catch(() => null));
  const known = await best(name, false), heard = () => Date.now() - checked < FRESH;
  if (known === null) return network(e);
  const newest = !!live && heard() && known === live.v;
  let none = false;
  if (!newest && self.navigator.onLine !== false && Date.now() - slow > FRESH) {
    const asked = Date.now();
    await Promise.race([job.ready.catch((x) => { none = !!x.none; }), sleep(ANSWER).then(() => (checked < asked ? null : sleep(WAIT - ANSWER)))]);
    if (checked < asked && !none && !heard()) slow = Date.now();
  }
  // (a release that cannot be had, or for which there is no room, holds nobody back)
  const { failed } = await state(), stuck = failed && live && failed.v === live.v && heard() && (failed.full || Date.now() - failed.t > HALF);
  if (none || stuck) { try { return await network(e); } catch (x) { /* from here then */ } }
  const v = (await best(name, !heard())) || known, r = await inside(v, name);
  if (e.resultingClientId) e.waitUntil(remember((s) => { s.uses = { ...s.uses, [e.resultingClientId]: v }; }).catch(() => null));
  return r || network(e);
}

// ---- everything else ----
async function keep(request, response) {
  const cache = await caches.open(LOOSE);
  try {
    // (without releases the newer version replaces the older one)
    if (new URL(request.url).searchParams.has('v') && !(await versions()).length) {
      for (const old of await cache.keys(request, { ignoreSearch: true })) if (old.url !== request.url) await cache.delete(old);
    }
    await cache.put(request, response);
  } catch (e) { /* storage full: not kept */ }
}
async function network(e) {
  const { request } = e;
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') e.waitUntil(keep(request, response.clone()));
    return response;
  } catch (err) {
    const hit = await caches.match(request, { cacheName: LOOSE, ignoreSearch: request.mode === 'navigate' });
    if (hit) return hit;
    throw err;
  }
}
async function versioned(e, url) {
  const { request } = e, v = url.searchParams.get('v'), hit = (/^\d+$/.test(v) && await caches.match(request, { cacheName: RELEASE + v }).catch(() => null)) || await caches.match(request);
  if (hit) return hit;
  // Not here yet. What a release on this device names must be that very file: else the site was renewed meanwhile, and it would not fit the page
  const a = request.url.slice(self.registration.scope.length), dir = 'data/algs/';
  for (const x of await versions()) {
    const l = await listOf(x), want = l && (a.startsWith(dir) ? (l.lists[a.slice(dir.length)] || [])[0] : (l.files.find(f => f[0] === a) || [])[1]);
    if (!want || !(await Promise.all(PAGES.map(p => inside(x, p)))).some(Boolean)) continue;
    try { const r = await load(a, want), copy = r.clone(); e.waitUntil(a.startsWith(dir) ? keep(request, copy) : caches.open(RELEASE + x).then(c => c.put(request, copy)).catch(() => null)); return r; } catch (err) { if (err.half) return new Response('', { status: 409, statusText: 'another version' }); throw err; }
  }
  return network(e);
}

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return;
  const name = request.mode === 'navigate' && pageOf(url);
  e.respondWith(name ? page(e, name) : url.searchParams.has('v') ? versioned(e, url) : network(e));
});

// from the pages (js/offline-keep.js): 'opened'; { keep: { sets, hands } }: everything for them, told how far it is; 'drop'
self.addEventListener('message', (e) => {
  const { data, source } = e, port = e.ports && e.ports[0], tell = m => port && port.postMessage(m);
  if (data === 'opened') { const name = source && pageOf(new URL(source.url)); if (name) e.waitUntil(update([name]).all.catch(() => null)); return; }
  if (data === 'drop') {
    e.waitUntil((async () => {
      const { kept } = await state(), loose = await caches.open(LOOSE), dir = full('data/algs/');
      if (kept) for (const { url } of await loose.keys()) if (url.startsWith(dir) && wanted({ [url.slice(dir.length)]: 0 }, kept).length) await loose.delete(url);
      await remember((s) => { delete s.kept; }); tell({ end: true });
    })().catch(() => tell({ failed: true })));
    return;
  }
  if (data && data.keep) {
    e.waitUntil((async () => {
      await remember((s) => { s.kept = { ...data.keep, t: 0 }; delete s.failed; });
      await update(PAGES, (done, total) => tell({ done, total })).all;
      tell({ end: true });
    })().catch(x => tell({ failed: true, full: !!x.full })));
  }
});
