// Pages from the device, in headless Chrome, with a server that holds two versions of the site: opened again without a network and on a dead slow one;
// a new version at once or on the second load, also when it arrives half; a tab of the old version goes on; everything for a choice of sets kept for
// offline, with sets never opened. The step engine is a stand-in. Not in the default run:  node test/release-browser.js [screenshot dir]
const assert = require('assert'), fs = require('fs'), path = require('path'), { copySite } = require('./site-copy.js');
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; try { localStorage.setItem('cubetree.offline', '1'); } catch (e) {} })()`;
const read = (root, f) => fs.readFileSync(path.join(root, f), 'utf8'), write = (root, f, t) => fs.writeFileSync(path.join(root, f), t);
// version 71: another OLL list, a line in a script that says which version it is
const mark = v => root => { for (const f of ['js/captions.js', 'js/moves.js']) write(root, f, `${read(root, f)}\nwindow.versions = [...(window.versions || []), ${v}];\n`); };
const renew = (root) => { mark(71)(root); const f = 'data/algs/oll/all.2h.json', t = `${read(root, f).trimEnd()}\n`, h = require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 10), m = JSON.parse(read(root, 'data/algs/manifest.json')); write(root, f, t); m.sets.find(s => s.id === 'oll').v['2h'] = h; write(root, 'data/algs/manifest.json', JSON.stringify(m)); };
require('./browser-page')(async ({ ev, until, shot, go, sleep, send, tab, net, base, errors }) => {
  const A = copySite({ v: 70, change: mark(70) }), B = copySite({ v: 71, change: renew }); let C = null;
  try {
    net.root = A.root; await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
    const caches_ = "caches.keys().then(async k=>Object.fromEntries(await Promise.all(k.map(async n=>[n,(await (await caches.open(n)).keys()).map(r=>r.url.replace(location.origin+'/',''))]))))";
    const has = (v, page) => until(`caches.open('cubetree-r${v}').then(c=>c.match('${page}')).then(r=>!!r)`, 60000), whole = v => until(`caches.open('cubetree-r${v}').then(c=>c.match('whole')).then(r=>!!r)`, 60000);
    const version = "[...new Set(window.versions||[])].concat([...new Set(performance.getEntriesByType('resource').map(r=>(r.name.match(/\\.(?:js|css)\\?v=(\\d+)$/)||[])[1]).filter(Boolean))].map(Number)).join()";
    const algs = "[...document.querySelectorAll('.case-tile')].filter(t => /28/.test(t.textContent) && /\\d\\.\\d/.test(t.textContent)).length > 0", is = async (v, name) => assert.strictEqual(await ev(version), `${v},${v}`, name);
    // the clock of the worker for "heard within a minute" is real: the worker is stopped instead, it starts with nothing heard
    const show = async (n) => { await ev("document.querySelector('.offline-row').scrollIntoView({block:'center'})"); await shot(n); };
    const stop = async () => { await send('ServiceWorker.enable'); await send('ServiceWorker.stopAllWorkers'); await sleep(200); };
    await go('index.html'); await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.2,colours:['white'],hands:'2h',method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
    await go('algs.html'); await until(algs); await has(70, 'algs.html'); await go('solver.html'); await has(70, 'solver.html'); await whole(70);
    // (the method's lists come after the page: until nothing is asked for any more)
    for (let n = -1; n !== net.asked.length;) { n = net.asked.length; await sleep(3000); }
    const asked = net.asked.length; await stop(); net.dead = true; await go('algs.html'); await until(algs); await is(70, 'no network'); await go('solver.html'); await until("!!document.querySelector('#solution-input')"); await is(70, 'no network'); assert.ok(await ev("!!TimeModel && !!AlgData"));
    // a script or a list a page asks for and the release does not have would show here (Chrome may ask for the page itself while the worker starts)
    const missed = net.asked.slice(asked).filter(a => !/^(release\.json|sw\.js)/.test(a)); assert.deepStrictEqual([...new Set(missed)].filter(a => a !== 'favicon.ico' && !/^\w+\.html$/.test(a)), [], 'nothing else is asked for');
    console.log('opened once: algs and Reconstruct open without a network');
    // a network that takes 5 s for everything
    await stop(); net.dead = false; net.delay = 5000; const t0 = Date.now(); await send('Page.navigate', { url: `${base}algs.html` }); await sleep(50); await until(`location.pathname==='/algs.html' && ${algs}`); const slow = Date.now() - t0; assert.ok(slow < 4900, `${slow} ms`); await is(70); net.delay = 0; console.log(`on a network that takes 5 s for every file: the algs are there after ${slow} ms`);
    await sleep(5500);

    // the new version arrives half: one script is still the old one, then missing. A tab with the old version stays open
    const old = await tab(); await old.send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN }); await old.go('algs.html'); await old.send('Page.bringToFront'); await old.until(algs); await send('Page.bringToFront');
    const half = copySite({ v: 71, change: renew }); fs.copyFileSync(path.join(A.root, 'js/captions.js'), path.join(half.root, 'js/captions.js')); net.root = half.root;
    for (const missing of [false, true]) { net.fail = missing ? a => /^js\/captions/.test(a) : null; for (let i = 0; i < 2; i++) { await stop(); await go('algs.html'); await until(algs); await is(70, 'half of a version'); } }
    half.remove(); net.fail = null; net.root = B.root; console.log('half of a new version: the old one stays, whole');
    // then all of it
    await stop(); await go('algs.html'); await until(algs); const first = await ev(version); await has(71, 'algs.html'); await whole(71); await go('algs.html'); await until(algs); await is(71, 'the second load'); console.log(`a new version: on the ${first === '71,71' ? 'first' : 'second'} load after it is live`);
    await stop(); net.dead = true; await go('solver.html'); await until("!!document.querySelector('#solution-input')"); await is(71, 'a page opened before is ready in the new version'); await go('algs.html'); await until(algs); net.dead = false;
    // the old tab: a set it never opened, and its worker
    await old.ev("AlgData.subset('pll',0,'2h').then(l=>l.length)").then(n => assert.ok(n > 0)); assert.strictEqual(await old.ev("fetch('js/captions.js?v=70').then(r=>r.text()).then(t=>/, 70\\]/.test(t))"), true); assert.ok(await old.ev("fetch('js/alg-search-worker.js?v=70').then(r=>r.ok)")); await old.close(); console.log('a tab with the old version goes on');

    // everything for this profile, with one press
    await go('index.html?profiles'); await until("!!document.querySelector('.offline-row:not([hidden]) button')", 20000); const offer = await ev("document.querySelector('.offline-row').innerText"); assert.match(offer, /\((\d+ KB|\d\.\d MB)\)/); await show('offline-offer');
    await ev("document.querySelector('.offline-row button').click()"); await until("/Works without a connection/.test(document.querySelector('.offline-row').innerText)", 60000); await show('offline-kept');
    for (const [w, n] of [[390, 'phone'], [768, 'tablet']]) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 500 }); await sleep(200); await show(`offline-kept-${n}`); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth')); } await send('Emulation.clearDeviceMetricsOverride');
    await stop(); net.dead = true; const n = net.asked.length; await go('algs.html?set=pll'); assert.deepStrictEqual(await ev("Promise.all(['oll','pll','zbls','wv'].map(s=>AlgData.whole(s,'2h').then(l=>l.length>0)))"), [true, true, true, true]); await go('train.html'); await until("typeof TrainFrame !== 'undefined'"); assert.ok(await ev("fetch('stepsearch/stepsearch.wasm?v='+0).then(()=>false,()=>true)"));
    await go('index.html?profiles'); await until("/Works without a connection/.test(document.querySelector('.offline-row').innerText)", 20000); assert.ok(net.asked.length > n); console.log(`${offer.replace(/\s+/g, ' ')}: pages and sets never opened are there without a network`);
    // the lists change: they follow by themselves
    net.dead = false; net.root = A.root; C = copySite({ v: 72, change: (r) => { renew(r); mark(72)(r); } }); net.root = C.root; await stop(); await go('index.html'); await whole(72); net.dead = true; await stop(); await go('algs.html'); await until(algs); assert.match(await ev(version), /72$/); net.dead = false;
    await go('index.html?profiles'); await until("/Stop keeping/.test(document.querySelector('.offline-row').innerText)", 20000); await ev("[...document.querySelectorAll('.offline-row button')].pop().click()"); await until("/^Keep for use/.test(document.querySelector('.offline-row').innerText)", 20000); assert.ok(!Object.values(await ev(caches_)).flat().some(u => /data\/algs\/pll/.test(u))); console.log('kept lists follow a new version; put away again');
    assert.deepStrictEqual(errors, []); console.log('pages from the device work');
  } finally { A.remove(); B.remove(); if (C) C.remove(); }
});
