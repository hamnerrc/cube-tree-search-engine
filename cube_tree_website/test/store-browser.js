// Solves and drills in the larger store, on real pages in headless Chrome: what localStorage held is taken over, also when the page is closed half way;
// two tabs; an older version of the page writing into the old lists afterwards; no larger store at all, or one that refuses. The step engine is a
// stand-in that finds nothing. Not in the default run (it needs Chrome):  [OLD=folder of an earlier version] node test/store-browser.js [screenshot dir]
const assert = require('assert'), fs = require('fs'), path = require('path');
const { copySite } = require('./site-copy.js');
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; })()`;
const SOLVES = 1500, REPS = 6000, json = JSON.stringify;
require('./browser-page')(async ({ sleep, tab, net, base, errors }) => {
  const all = [];
  const open = async () => { const t = await tab(); await t.send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN }); all.push(t); return t; };
  // the old lists, put there before any page of the site ran
  const EMPTY = 'data/algs/manifest.json', SEED = `(() => { localStorage.clear(); const M = "R U F L D B R' U' F' L2".split(' '), solves = [], reps = [], t0 = Date.now() - 1e9;
    for (let i = 0; i < ${SOLVES}; i++) solves.unshift({ t: t0 + i * 1000, scramble: Array.from({ length: 6 }, (_, k) => M[Math.floor(i / 10 ** k) % 10]).join(' '), text: "R U R' U' // cross\\nR U2 R'", hand: '2h' });
    for (let i = 0; i < ${REPS}; i++) reps.push([t0 + i * 900, 'oll/' + (i % 50 + 1), '2h', 'screen', 0.8, 1.4, 1, 'R U', 0.1, 0.1]);
    const p = { id: 'p1', uid: 'p1', name: 'test', searcher: 0, createdAt: 1, onboarded: true, answers: { speed: 9.2, colours: ['white'], hands: '2h', method: { '2h': 'CFOP', oh: 'CFOP' } }, prefs: {}, algs: {}, at: {} };
    const s = createProfileStore(localStorage); const made = s.create(p); const at = k => k + ':' + made.id;
    localStorage.setItem(at('cubetree.history'), JSON.stringify(solves)); localStorage.setItem(at('cubetree.gone'), JSON.stringify({ 'B B': 5 }));
    localStorage.setItem(at('cubetree.drill'), JSON.stringify({ v: 1, reps, stats: { '2h': { 'oll/1': { n: 120, level: 2, due: 1, back: 0, times: [2.1, 2.2], oks: [1, 1] } }, oh: {}, look: {}, auf: {} }, mixed: {}, prefs: { count: ${REPS}, scope: 'mine' } })); return made.id; })()`;
  const profileCode = fs.readFileSync(path.join(__dirname, '../js/profile.js'), 'utf8');
  const wipe = async (t) => { await t.go(EMPTY); await t.ev("(async()=>{localStorage.clear();sessionStorage.clear();for(const d of await indexedDB.databases())await new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(d.name);r.onsuccess=ok;r.onerror=no;r.onblocked=()=>no(new Error('blocked'))});return 1})()"); };
  // (profile.js only for its store: in a function, so that nothing of it stays)
  const seed = async (t) => { await wipe(t); return t.ev(`(()=>{const module={exports:{}};const f=new Function('module','window','document','navigator',${json(profileCode)}+'\\n;return createProfileStore');const createProfileStore=f(module);return ${SEED}})()`); };
  const old = t => t.ev("JSON.stringify(Object.entries(localStorage).filter(([k])=>/^cubetree\\.(history|gone|drill)/.test(k)).sort())");
  const counts = t => t.ev("Records.here.bundle(cubeProfiles.active().id).then(b=>[JSON.parse(b.data['cubetree.history']||'[]').length,JSON.parse(b.data['cubetree.drill']||'{\"reps\":[]}').reps.length,Records.here.how])");
  const bundle = t => t.ev("Records.here.bundle(cubeProfiles.active().id).then(b=>JSON.stringify(['cubetree.history','cubetree.gone','cubetree.drill'].map(k=>JSON.parse(b.data[k]||'null'))))").then(JSON.parse);
  // (a page has only the scripts it uses: the other one is added)
  const use = (name, file, what) => `(typeof ${name}==='undefined'?new Promise((ok,no)=>{const s=document.createElement('script');s.src='js/${file}';s.onload=ok;s.onerror=no;document.head.append(s)}):Promise.resolve()).then(()=>typeof Records==='undefined'?0:Records.here.need('${what}'))`;
  const save = (t, scramble, text = 'R') => t.ev(`${use('SolveHistory', 'solve-history.js', 'solves')}.then(()=>{SolveHistory.open(localStorage,profileKey('cubetree.history')).save(${json(scramble)},${json(text)},'2h');return 1})`);
  const drill = (t, id) => t.ev(`${use('Drill', 'drill.js', 'drill')}.then(()=>{Drill.store(localStorage,profileKey('cubetree.drill')).add({now:Date.now(),id:${json(id)},hand:'2h',how:'screen',rec:0.8,turn:1.4,ok:true,alg:'R',shouldRec:0.6,shouldTurn:1.2,should:1.8,count:0});return 1})`);
  // opened until the move is done: on a busy machine it can take longer than the page waits (then the old lists serve that visit, with everything in them)
  let late = 0;
  const moved = async (t, page, n) => { for (let k = 0; ; k++) { await t.go(page); await t.until("Records.here.how !== 'opening'", 40000); if (await t.ev('Records.here.how') === 'big') return; late++; assert.deepStrictEqual((await counts(t)).slice(0, 2), n, 'a late move'); assert.ok(k < 4, 'never moved'); await sleep(1000); } };
  const has = (b, scramble) => b[0].some(s => s.scramble === scramble);

  { // taken over, and the old copy untouched
    const t = await open(); await seed(t); const was = await old(t);
    await moved(t, 'solver.html', [SOLVES, REPS]); assert.deepStrictEqual(await counts(t), [SOLVES, REPS, 'big']); assert.strictEqual(await old(t), was);
    const note = JSON.parse(await t.ev("localStorage.getItem(profileKey('cubetree.moved'))")); assert.deepStrictEqual([note.solves, note.reps], [SOLVES, REPS]); assert.ok(note.t > 1.7e12);
    const [l, gone, d] = JSON.parse(was).reduce((o, [k, v]) => { o[/history/.test(k) ? 0 : /gone/.test(k) ? 1 : 2] = JSON.parse(v); return o; }, []), b = await bundle(t);
    assert.deepStrictEqual(b[0], l); assert.deepStrictEqual(b[1], gone); assert.deepStrictEqual(b[2].reps, d.reps); assert.deepStrictEqual(b[2].stats, d.stats); assert.deepStrictEqual(b[2].prefs, d.prefs);
    await save(t, 'R F R F'); await drill(t, 'oll/7'); await t.go('train.html'); await t.until("Records.here.how === 'big'"); assert.deepStrictEqual((await counts(t)).slice(0, 2), [SOLVES + 1, REPS + 1]); assert.strictEqual(await old(t), was);
    assert.ok(!(await t.ev("Object.keys(localStorage).some(k=>k.startsWith('cubetree.new.'))"))); assert.ok(!(await t.ev("!!document.getElementById('store-note')")));
    console.log(`${SOLVES} solves and ${REPS} repetitions taken over, the old copy as it was`);

    // two tabs, by turns and at the same time
    const u = await open(); await u.go('train.html'); await t.go('solver.html'); await u.until("Records.here.how === 'big'"); await t.until("Records.here.how === 'big'"); await u.ev("Records.here.need('solves').then(()=>1)"); await t.ev("Records.here.need('drill').then(()=>1)");
    await Promise.all([t, u].map(async (x, k) => { for (let i = 0; i < 40; i++) { await save(x, `${k ? 'U' : 'D'} R${i}`); await drill(x, `oll/${i % 5 + 1}`); } }));
    await sleep(200); await save(u, 'D R3', 'U // changed by the other tab'); await t.until("SolveHistory.open(localStorage,profileKey('cubetree.history')).list().some(s=>s.text.includes('the other tab'))"); await t.ev("(()=>{SolveHistory.open(localStorage,profileKey('cubetree.history')).remove('U R5');return 1})()");
    for (const x of [t, u]) { await x.go('solver.html'); await x.until("Records.here.how === 'big'"); const c = await bundle(x); assert.strictEqual(c[0].length, SOLVES + 1 + 79); assert.strictEqual(c[2].reps.length, REPS + 1 + 80); assert.ok(!has(c, 'U R5') && c[0].find(s => s.scramble === 'D R3').text.includes('the other tab')); }
    console.log('two tabs: every solve and repetition of both, a deleted one stays deleted');

    // a page of an earlier version, from a cache: it knows the old lists only, and writes them whole. Its own code if there is a folder with it
    if (process.env.OLD) { const site = copySite({ from: process.env.OLD, v: 61 }); net.root = site.root; await t.go('solver.html'); assert.ok(await t.ev("typeof Records === 'undefined' && typeof SolveHistory !== 'undefined'")); await save(t, 'B2 F2'); await drill(t, 'oll/9'); await t.ev("(()=>{SolveHistory.open(localStorage,profileKey('cubetree.history')).remove(SolveHistory.open(localStorage,profileKey('cubetree.history')).list()[3].scramble);return 1})()"); net.root = path.join(__dirname, '..'); site.remove(); } else {
      await t.go(EMPTY); await t.ev("(()=>{const k=Object.keys(localStorage).find(x=>x.startsWith('cubetree.history')),g=k.replace('history','gone'),r=k.replace('history','drill'),l=JSON.parse(localStorage.getItem(k)),d=JSON.parse(localStorage.getItem(r));l.unshift({t:Date.now(),scramble:'B2 F2',text:'F2 B2',hand:'2h'});const [x]=l.splice(4,1);localStorage.setItem(g,JSON.stringify({[x.scramble]:Date.now()}));localStorage.setItem(k,JSON.stringify(l));d.reps.push([Date.now(),'oll/9','2h','screen',0.8,1.4,1,'R U',0.1,0.1]);localStorage.setItem(r,JSON.stringify(d));return 1})()"); }
    const later = await old(t); await t.go('solver.html'); await t.until("Records.here.how === 'big'"); const c = await bundle(t);
    assert.ok(has(c, 'B2 F2') && has(c, 'R F R F') && has(c, 'D R3') && !has(c, 'U R5')); assert.strictEqual(c[0].length, SOLVES + 1 + 79 + 1 - 1); assert.strictEqual(c[2].reps.length, REPS + 82); assert.strictEqual(await old(t), later);
    console.log(`${process.env.OLD ? 'the earlier version of the site' : 'an older page'} afterwards: what it wrote is added, what it deleted is gone, nothing else is lost`);
    for (const x of all.splice(0)) await x.close();
  }

  { // closed at any moment of the move
    const t = await open(); let cut = 0;
    for (const ms of [0, 5, 10, 20, 30, 45, 60, 80, 110, 150, 200, 260, 330, 420, 550]) {
      const u = await open(); await seed(u); const was = await old(u);
      await u.send('Page.navigate', { url: `${base}train.html` }); await u.until("typeof Records !== 'undefined'", 20000); await sleep(ms); const done = await t.go(EMPTY).then(() => t.ev("Object.keys(localStorage).some(k=>k.startsWith('cubetree.moved'))")); if (!done) cut++;
      await u.close(); all.splice(all.indexOf(u), 1);
      await moved(t, 'solver.html', [SOLVES, REPS]); assert.deepStrictEqual((await counts(t)).slice(0, 2), [SOLVES, REPS], `closed after ${ms} ms`); assert.strictEqual(await old(t), was); await t.go(EMPTY);
    }
    console.log(`closed 15 times on the way, ${cut} of them before the move was done: all there the next time`); assert.ok(cut > 0);
    for (const x of all.splice(0)) await x.close();
  }

  // the larger store is missing, throws, refuses, is silent, is full
  const BROKEN = {
    'no IndexedDB': "Object.defineProperty(window,'indexedDB',{value:undefined})",
    'it throws': "IDBFactory.prototype.open=()=>{throw new DOMException('no','SecurityError')}",
    'it refuses': "IDBFactory.prototype.open=()=>{const r={};setTimeout(()=>{r.error=new DOMException('no','InvalidStateError');r.onerror&&r.onerror({target:r,preventDefault(){}})},5);return r}",
    'it is silent': "IDBFactory.prototype.open=()=>({})",
    'it is full': "{for(const m of ['put','add'])IDBObjectStore.prototype[m]=function(){this.transaction.abort();throw new DOMException('full','QuotaExceededError')}}",
  };
  for (const [name, code] of Object.entries(BROKEN)) {
    const t = await open(); await seed(t); const was = JSON.parse(await old(t)); const { result } = await t.send('Page.addScriptToEvaluateOnNewDocument', { source: code });
    await t.go('solver.html'); await t.until("Records.here.how === 'old'", 15000); await save(t, 'R F R F'); await t.go('train.html'); await t.until("Records.here.how === 'old'", 15000); await drill(t, 'oll/7');
    assert.deepStrictEqual((await counts(t)).slice(0, 2), [SOLVES + 1, REPS + 1], name); const is = JSON.parse(await old(t)); assert.strictEqual(is.length, was.length); assert.strictEqual(JSON.parse(is.find(([k]) => /history/.test(k))[1]).length, SOLVES + 1); assert.ok(!(await t.ev("!!document.getElementById('store-note')")), name);
    // it works again the next time
    await t.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: result.identifier }); await moved(t, 'solver.html', [SOLVES + 1, REPS + 1]); assert.deepStrictEqual((await counts(t)).slice(0, 2), [SOLVES + 1, REPS + 1], name);
    await t.close(); all.splice(all.indexOf(t), 1);
  }
  console.log(`${Object.keys(BROKEN).join(', ')}: everything as before, and moved once it works`);

  { // nothing can be stored any more: one sentence, once
    const t = await open(); await seed(t); await t.send('Page.addScriptToEvaluateOnNewDocument', { source: `${BROKEN['it is full']};{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&/history|drill|new/.test(k))throw new DOMException('full','QuotaExceededError');return set.call(this,k,v)}}` });
    await t.go('train.html'); await t.until("Records.here.how === 'old'", 15000); await drill(t, 'oll/7'); await t.until("!!document.getElementById('store-note')"); const said = await t.ev("document.getElementById('store-note').innerText"); assert.ok(said.length > 20);
    await t.send('Page.bringToFront'); if (process.argv[2]) { const r = await t.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.argv[2], 'store-note.png'), Buffer.from(r.result.data, 'base64')); }
    await t.ev("document.querySelector('#store-note button').click()"); await drill(t, 'oll/8'); await t.go('solver.html'); await save(t, 'R F R F'); assert.ok(!(await t.ev("!!document.getElementById('store-note')")));
    console.log(`full: “${said.replace(/\s+/g, ' ')}”, once`);
  }
  assert.deepStrictEqual(errors, []);
  console.log(`the larger store works on the pages (${late} visits with the old lists, the move being late)`);
});
