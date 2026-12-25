// sw.js without a browser: a page and what it loads are always of one version, whatever happens to the network, the storage and the worker:
//   node test/offline-pages.test.js [rounds of the random part]
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), path = require('path'), vm = require('vm');
const { OfflineKeep } = require('../js/offline-keep.js');
const SCOPE = 'https://site.test/cube/', SHORT = 40, CODE = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8').replace('WAIT = 800, ANSWER = 400', `WAIT = ${SHORT}, ANSWER = ${SHORT / 2}`);
const sha = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 10), sleep = ms => new Promise(r => setTimeout(r, ms));

// a site of version v: two pages, a script each, one they share that changes only every third version, lists of their own versions
function site(v, listsOf = v) {
  const files = { 'index.html': `index ${v}`, 'solver.html': `solver ${v}`, 'a.js': `a ${v}`, 'b.js': `b ${v}`, 'same.js': `same ${Math.floor(v / 3)}`, 'engine.wasm': 'engine', 'old.js': `old ${v}` }, lists = {};
  for (const s of ['oll', 'pll']) { files[`data/algs/${s}/names.json`] = `names ${s}`; lists[`${s}/names.json?v=1`] = [sha(`names ${s}`), 1]; for (const h of ['2h', 'oh']) { const t = `${s} ${h} ${listsOf}`; files[`data/algs/${s}/all.${h}.json`] = t; lists[`${s}/all.${h}.json?v=${sha(t)}`] = [sha(t), 10]; } }
  files['data/algs/manifest.json'] = `manifest ${listsOf}`;
  const l = [`a.js?v=${v}`, `b.js?v=${v}`, `same.js?v=${v}`, 'engine.wasm?v=e1', `data/algs/manifest.json?v=${v}`, 'index.html', 'solver.html', `old.js?v=${v}`].map(a => [a, sha(files[a.split('?')[0]]), 1]);
  files['release.json'] = JSON.stringify({ v: String(v), pages: { 'index.html': [0, 2, 4], 'solver.html': [1, 2, 3, 4] }, late: [7], files: l, lists });
  return files;
}
const NEEDS = { 'index.html': v => [`a.js?v=${v}`, `same.js?v=${v}`, `data/algs/manifest.json?v=${v}`], 'solver.html': v => [`b.js?v=${v}`, `same.js?v=${v}`, 'engine.wasm?v=e1', `data/algs/manifest.json?v=${v}`] };

// a browser: what is stored stays when the worker is stopped; net: { files, delay, dead, fail(url) }
function browser(net) {
  const store = new Map(), B = { now: 1.8e12, room: Infinity, tabs: [], store, asked: [] };
  let W = null, tabs = 0;
  const key = r => (typeof r === 'string' ? new URL(r, SCOPE).href : r.url), bare = u => u.split('?')[0];
  function start() {
    const me = { on: {}, jobs: new Set(), alive: true }, life = async (x) => { await null; if (!me.alive) return new Promise(() => {}); return x; };
    if (B.steps !== undefined) { const tick = life; me.tick = async (x) => { if (B.steps-- <= 0) me.alive = false; return tick(x); }; } else me.tick = life;
    const find = (m, k, o = {}) => { for (const [u, r] of m) if (u === k || (o.ignoreSearch && bare(u) === bare(k))) return r; return null; };
    const out = r => new Response(r.body, { headers: { 'content-type': r.type } });
    const cacheOf = m => ({
      match: async (r, o) => { const x = find(m, key(r), o); return me.tick(x ? out(x) : undefined); },
      put: async (r, resp) => { const body = Buffer.from(await resp.arrayBuffer()); await me.tick(); if ([...store.values()].reduce((n, c) => n + c.size, 0) >= B.room && !m.has(key(r))) throw new Error('QuotaExceededError'); m.delete(key(r)); m.set(key(r), { body, type: resp.headers.get('content-type') || '' }); },
      delete: async (r) => { await me.tick(); return m.delete(key(r)); },
      keys: async (r, o) => me.tick([...m.keys()].filter(u => !r || u === key(r) || (o && o.ignoreSearch && bare(u) === bare(key(r)))).map(url => ({ url }))),
    });
    const caches = {
      open: async (n) => { await me.tick(); if (!store.has(n)) store.set(n, new Map()); return cacheOf(store.get(n)); },
      keys: async () => me.tick([...store.keys()]), delete: async (n) => { await me.tick(); return store.delete(n); },
      match: async (r, o = {}) => { let x = null; for (const [n, m] of store) if (!x && (!o.cacheName || o.cacheName === n)) x = find(m, key(r), o); return me.tick(x ? out(x) : undefined); },
    };
    const get = async (r) => {
      const u = key(r), a = u.slice(SCOPE.length), f = bare(a) || 'index.html', from = net.files; B.asked.push(a);
      if (net.delay) await sleep(net.delay);
      await me.tick();
      if (net.dead || (net.fail && net.fail(a))) throw new TypeError('Failed to fetch');
      const text = (net.older && net.older(a)) || from[f], x = new Response(text === undefined ? '' : text, { status: text === undefined ? 404 : 200, headers: { 'content-type': f.split('.').pop() } });
      Object.defineProperty(x, 'type', { value: 'basic' }); const clone = x.clone.bind(x); x.clone = () => Object.defineProperty(clone(), 'type', { value: 'basic' });
      return x;
    };
    const self = { registration: { scope: SCOPE }, location: new URL(SCOPE), navigator: { get onLine() { return !net.off; } }, addEventListener: (t, f) => { me.on[t] = f; }, skipWaiting: () => null, clients: { claim: async () => null, matchAll: async () => B.tabs.map(id => ({ id })) } };
    class Clock extends Date { static now() { return B.now; } }
    vm.runInNewContext(CODE, { self, caches, fetch: get, crypto: crypto.webcrypto, Response, URL, AbortSignal, setTimeout, Date: Clock, Uint8Array });
    me.fire = (type, e) => { let answer; const wait = p => { const q = Promise.resolve(p).catch(() => null).finally(() => me.jobs.delete(q)); me.jobs.add(q); }; me.on[type]({ waitUntil: wait, respondWith: (p) => { answer = Promise.resolve(p); wait(answer); }, ...e }); return answer; };
    return me;
  }
  const worker = () => W || (W = start());
  B.stop = () => { if (W) W.alive = false; W = null; };
  B.idle = async () => { const w = worker(); while (w.alive && w.jobs.size) await Promise.race([Promise.all(w.jobs), sleep(15)]); if (!w.alive) W = null; };
  // the text of an answer; null when there is none (also when the worker was stopped meanwhile)
  const read = async (p, w) => { let done = false; const r = await Promise.race([p.catch(() => null).then((x) => { done = true; return x; }), (async () => { while (w.alive && !done) await sleep(5); return null; })()]); if (!w.alive) W = null; return r; };
  B.open = async (a, tab = `t${++tabs}`) => { const w = worker(); B.tabs = B.tabs.filter(t => t !== tab).concat(tab); const r = await read(w.fire('fetch', { request: { url: new URL(a, SCOPE).href, method: 'GET', mode: 'navigate', headers: new Headers() }, resultingClientId: tab }), w); return r && r.ok ? r.text() : null; };
  B.get = async (a) => { const w = worker(); return read(w.fire('fetch', { request: { url: new URL(a, SCOPE).href, method: 'GET', mode: 'cors', headers: new Headers() } }), w); };
  B.text = async (a) => { const r = await B.get(a); return r && r.ok ? r.text() : null; };
  B.say = async (data, page = 'index.html') => { const w = worker(), heard = []; w.fire('message', { data, source: { url: new URL(page, SCOPE).href }, ports: [{ postMessage: m => heard.push(m) }] }); await B.idle(); return heard; };
  B.later = (ms) => { B.now += ms; };
  return B;
}
// every file of the page as it is now, from the worker: of the page's own version
async function whole(B, name, text) {
  const v = +text.split(' ')[1], want = site(v);
  for (const a of NEEDS[name](v)) { const t = await B.text(a); if (t === null) return a; if (!a.startsWith('data/')) assert.strictEqual(t, want[a.split('?')[0]], `${name} ${v}: ${a}`); }
  return null;
}
const MIN = 60e3;

(async () => {
  { // opened once, then no network at all; a page never opened is not there
    const net = { files: site(3) }, B = browser(net);
    assert.strictEqual(await B.open('index.html'), 'index 3'); await B.idle();
    net.dead = true; B.stop(); B.later(MIN * 2);
    for (const a of ['index.html', '', 'index.html?start', 'index.html#x']) { const t = await B.open(a); assert.strictEqual(t, 'index 3'); assert.strictEqual(await whole(B, 'index.html', t), null); }
    assert.strictEqual(await B.open('solver.html'), null);
    console.log('opened once: there without a network, whole');
  }
  { // a new version: at once when the network answers in time, else the second time; what did not change is not loaded again
    const net = { files: site(3) }, B = browser(net); await B.open('solver.html'); await B.idle();
    net.files = site(4); B.later(MIN * 2); B.asked = [];
    assert.strictEqual(await B.open('solver.html'), 'solver 4'); await B.idle();
    assert.ok(!B.asked.some(a => /same|engine/.test(a)), B.asked.join());
    net.files = site(5); net.delay = SHORT * 2; B.later(MIN * 2);
    const t = Date.now(); assert.strictEqual(await B.open('solver.html'), 'solver 4'); assert.ok(Date.now() - t < SHORT * 6); await B.idle();
    assert.strictEqual(await B.open('solver.html'), 'solver 5'); assert.strictEqual(await whole(B, 'solver.html', 'solver 5'), null);
    console.log('a new version: the first time on a quick network, the second time on a slow one');
  }
  { // half of a version: the page stays the old one, whole, until the rest is there; after ten minutes the network decides
    for (const [name, half] of [['a script is missing', { fail: a => /^b\.js/.test(a) }], ['a script is still the old one', { older: a => (/^b\.js/.test(a) ? 'b 3' : null) }], ['the page is still the old one', { older: a => (/^solver/.test(a) ? 'solver 3' : null) }]]) {
      const net = { files: site(3) }, B = browser(net); await B.open('solver.html'); await B.idle();
      Object.assign(net, half, { files: site(4) });
      for (let i = 0; i < 3; i++) { B.later(MIN * 2); if (i === 1) B.stop(); const t = await B.open('solver.html'); assert.strictEqual(t, 'solver 3', name); await B.idle(); assert.strictEqual(await whole(B, 'solver.html', t), null, name); }
      if (net.older) { B.later(MIN * 15); await B.open('solver.html'); await B.idle(); const n = B.asked.length; await B.open('solver.html'); assert.ok(B.asked.slice(n).includes('solver.html'), `${name}: from the network after ten minutes`); await B.idle(); }
      net.fail = net.older = null; B.later(MIN * 2); await B.open('solver.html'); await B.idle(); assert.strictEqual(await B.open('solver.html'), 'solver 4', name);
    }
    console.log('half of a version is never seen');
  }
  { // a tab of the old version keeps its files, also those it asks for late; after a day without a tab they go
    const net = { files: site(3, 3) }, B = browser(net); await B.open('solver.html', 'old'); await B.idle(); assert.strictEqual(await B.text(`data/algs/oll/all.2h.json?v=${sha('oll 2h 3')}`), 'oll 2h 3');
    net.files = site(4, 4); B.later(MIN * 2); await B.open('solver.html', 'new'); await B.idle(); B.later(MIN * 60 * 48); await B.open('solver.html', 'new'); await B.idle();
    assert.strictEqual(await whole(B, 'solver.html', 'solver 3'), null); assert.strictEqual(await B.text(`data/algs/oll/all.2h.json?v=${sha('oll 2h 3')}`), 'oll 2h 3');
    // the opened list came along in its new version; one never opened is another one now, and the page is told
    net.dead = true; assert.strictEqual(await B.text(`data/algs/oll/all.2h.json?v=${sha('oll 2h 4')}`), 'oll 2h 4'); net.dead = false;
    assert.strictEqual((await B.get(`data/algs/pll/all.2h.json?v=${sha('pll 2h 3')}`)).status, 409);
    B.tabs = ['new']; B.later(MIN * 2); await B.open('solver.html', 'new'); await B.idle();
    assert.deepStrictEqual([...B.store.keys()], ['cubetree-1', 'cubetree-r4']); assert.ok(![...B.store.get('cubetree-1').keys()].some(u => u.includes(sha('oll 2h 3'))));
    console.log('an old tab keeps what it needs, afterwards it goes');
  }
  { // what only some use: not loaded before, then part of every version
    const net = { files: site(3) }, B = browser(net); await B.open('solver.html'); await B.idle(); assert.ok(!B.asked.some(a => /old/.test(a)));
    assert.strictEqual(await B.text('old.js?v=3'), 'old 3'); await B.idle(); net.files = site(4); net.fail = a => /old/.test(a); B.later(MIN * 2); assert.strictEqual(await B.open('solver.html'), 'solver 3'); await B.idle(); assert.strictEqual(await B.text('old.js?v=3'), 'old 3');
    net.fail = null; B.later(MIN * 2); assert.strictEqual(await B.open('solver.html'), 'solver 4'); await B.idle(); net.dead = true; assert.strictEqual(await B.text('old.js?v=4'), 'old 4');
    const n2 = { files: site(3) }, C = browser(n2); await C.open('solver.html'); await C.idle(); n2.files = site(4); assert.strictEqual((await C.get('old.js?v=3')).status, 409);
    console.log('the older search: loaded by who uses it, then kept with the rest');
  }
  { // no room: the pages come from the network, as if there were no worker
    const net = { files: site(3) }, B = browser(net); B.room = 4; for (let i = 0; i < 3; i++) { assert.strictEqual(await B.open('solver.html'), 'solver 3'); await B.idle(); assert.strictEqual(await whole(B, 'solver.html', 'solver 3'), null); B.later(MIN * 2); }
    B.asked = []; await B.open('solver.html'); await B.idle(); assert.deepStrictEqual(B.asked.filter(a => /^(b|same)/.test(a)), [], 'not tried again all the time');
    B.later(MIN * 60 * 25); B.room = Infinity; await B.open('solver.html'); await B.idle(); B.room = 7; net.files = site(4); for (let i = 0; i < 3; i++) { B.later(MIN * 2); const t = await B.open('solver.html'); assert.strictEqual(await whole(B, 'solver.html', t), null); await B.idle(); } assert.strictEqual(await B.open('solver.html'), 'solver 4');
    console.log('no room: from the network');
  }
  { // no release.json (a local copy, a deploy without it): the network first, as before
    const net = { files: site(3) }, B = browser(net); delete net.files['release.json']; await B.open('solver.html'); await B.idle(); await whole(B, 'solver.html', 'solver 3'); await B.idle();
    net.files = site(4); delete net.files['release.json']; assert.strictEqual(await B.open('solver.html'), 'solver 4'); await B.idle(); await whole(B, 'solver.html', 'solver 4'); await B.idle();
    assert.deepStrictEqual([...B.store.get('cubetree-1').keys()].filter(u => u.includes('b.js')).length, 1); net.dead = true; assert.strictEqual(await B.open('solver.html'), 'solver 4');
    // it was there once and is gone: the network, too
    const n2 = { files: site(3) }, C = browser(n2); await C.open('solver.html'); await C.idle(); n2.files = site(4); delete n2.files['release.json']; C.later(MIN * 2); assert.strictEqual(await C.open('solver.html'), 'solver 4');
    console.log('without release.json: from the network first');
  }
  { // everything for a choice at once, for pages and sets never opened; new versions of it by themselves
    const net = { files: site(3) }, B = browser(net), kept = { sets: ['oll'], hands: ['oh'] }; await B.open('index.html'); await B.idle();
    net.fail = a => /all\.oh/.test(a); assert.ok((await B.say({ keep: kept })).pop().failed); net.fail = null;
    const heard = await B.say({ keep: kept }); assert.ok(heard.pop().end);
    const all = async (v) => { net.dead = true; B.stop(); B.later(MIN * 2); const t = await B.open('solver.html'); assert.strictEqual(t, `solver ${v}`); assert.strictEqual(await whole(B, 'solver.html', t), null); for (const a of OfflineKeep.wanted(JSON.parse(site(v)['release.json']).lists, kept)) assert.ok(await B.text(`data/algs/${a}`), a); net.dead = false; await B.idle(); };
    await all(3); net.files = site(4); B.later(MIN * 2); await B.open('index.html'); await B.idle(); await all(4);
    assert.strictEqual(JSON.parse(B.store.get('cubetree-1').get(`${SCOPE}state.json`).body).kept.t > 0, true);
    await B.say('drop'); assert.ok(![...B.store.get('cubetree-1').keys()].some(u => u.includes('/data/algs/')));
    // the same lists here and in the page
    const names = JSON.parse(site(3)['release.json']).lists, from = CODE.match(/const wanted = (.*);/)[1]; for (const k of [kept, { sets: [], hands: ['2h'] }, { sets: ['pll', 'oll'], hands: ['2h', 'oh'] }]) assert.deepStrictEqual(eval(from)(names, k), OfflineKeep.wanted(names, k));
    console.log('kept for offline: all of it, and it stays current');
  }
  { // at random: releases, half releases, slow and dead networks, a worker stopped at any step, no room. A page that opens is whole or misses files, never mixed
    let seed = 7; const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let opened = 0, offline = 0; const N = +(process.argv[2] || 40);
    for (let round = 0; round < N; round++) {
      const net = { files: site(1) }, B = browser(net); let v = 1, had = false; await B.open('solver.html'); await B.idle();
      had = !!B.store.get('cubetree-r1');
      for (let i = 0; i < 14; i++) {
        net.dead = net.fail = net.older = null; net.delay = 0; delete B.steps; B.room = rand() < 0.1 ? 12 : Infinity; B.later(rand() * 5 * MIN);
        const x = rand(), was = net.files;
        if (rand() < 0.4) net.files = site(++v, Math.ceil(v / 2));
        if (x < 0.2) net.dead = true; else if (x < 0.35) { const p = rand(); net.fail = () => rand() < p; } else if (x < 0.5) { const p = rand(), old = new Map(); net.older = (a) => { const f = a.split('?')[0]; if (!old.has(f)) old.set(f, rand() < p); return old.get(f) ? was[f] : null; }; } else if (x < 0.6) net.delay = 25;
        if (rand() < 0.35) { B.stop(); B.steps = Math.floor(rand() * 90); }
        const t = await B.open('solver.html', rand() < 0.7 ? 'one' : undefined), fromHere = t && B.store.get(`cubetree-r${t.split(' ')[1]}`) && B.store.get(`cubetree-r${t.split(' ')[1]}`).has(`${SCOPE}solver.html`);
        if (B.steps !== undefined && B.steps <= 0) { B.stop(); delete B.steps; await sleep(1); continue; }
        if (net.dead && had) assert.ok(t, `round ${round}, ${i}: nothing opens without a network`);
        delete B.steps; B.stop(); if (t && fromHere) { opened++; if (net.dead) offline++; const no = await whole(B, 'solver.html', t); assert.strictEqual(no, null, `round ${round}, ${i}: ${t} lacks ${no}`); }
        await B.idle(); if (rand() < 0.3) B.tabs = B.tabs.slice(-1);
      }
      net.dead = net.fail = net.older = null; net.delay = 0; delete B.steps; B.room = Infinity; B.stop(); B.later(MIN * 20); await B.open('solver.html'); await B.idle(); assert.strictEqual(await B.open('solver.html'), `solver ${v}`, `round ${round}: the newest in the end`);
    }
    console.log(`${N} random histories, ${opened} pages from the device (${offline} without a network): each whole and of one version`);
  }
  console.log('offline-pages passes');
})().catch((e) => { console.error('FAIL', e.stack || e); process.exit(1); });
