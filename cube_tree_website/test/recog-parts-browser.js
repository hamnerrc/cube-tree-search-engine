// Recognition in parts in headless Chrome: only the stickers that settle it in color, the right answer among them; corners, then edges; a miss side by side; what is kept.
//   node test/recog-parts-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`), R = x => ev(`RecogDrill.state.${x}`);
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : k, text: type === 'keyDown' && k.length === 1 ? k : undefined }); };
  const phase = () => ev("TrainFrame.state==='running'?document.getElementById('frame').dataset.phase:TrainFrame.state"), set = (row, v) => click(`[data-setting="${row}"] [data-v="${v}"]`), options = row => ev(`[...document.querySelectorAll('[data-setting="${row}"] [data-v]')].map(b=>b.dataset.v)`);
  const start = async (id) => { await go(`train.html?${Math.random()}#set/${id}`); await until("TrainFrame.state==='stopped'&&RecogDrill.state.cases.length>0"); if (await ev("!!document.querySelector('[data-setting=which] [data-v=every]')")) { await set('which', 'every'); await sleep(100); } };
  const ready = () => until('RecogDrill.state.now && RecogDrill.state.now.t0 > 0'), wide = () => ev('document.documentElement.scrollWidth <= innerWidth');
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  // (the address of a set opens the drill that was used last)
  await go('train.html?0#recognition'); await until("TrainFrame.state==='stopped'&&RecogDrill.state.cases.length>0"); await sleep(200);
  async function round(id, read, n, pic) {
    await start(id); await set('read', read); await sleep(80); assert.match(await text('#frame-intro'), /in color/); if (pic) await shot(`parts-${pic}-start`);
    await key(' '); let missed = 0; const seen = [], names = [];
    for (let i = 0; i < n; i++) {
      await ready(); assert.strictEqual(await phase(), 'see');
      const q = await ev("(()=>{const n=RecogDrill.state.now;return {part:n.part,id:n.x.id,only:n.only,face:n.face,colored:[...n.only].filter(c=>c!=='_'&&c!=='Y').length,at:[...n.shown],keys:n.picks.map(p=>p.key),ok:n.picks.findIndex(p=>p.key===n.right)}})()"); seen.push(q.part);
      assert.strictEqual(q.colored, 3, 'three stickers beside the last layer color'); assert.ok(q.at.every(s => [0, 1, 2, 3, 5, 6, 7, 8, 18, 19, 20, 9, 10, 11].includes(s))); assert.ok(q.ok >= 0 && q.keys.length > 1 && q.keys.length <= 6 && new Set(q.keys).size === q.keys.length, q.keys.join());
      if (pic && i < 2) await shot(`parts-${pic}-see-${q.part}`);
      await key(' '); assert.strictEqual(await phase(), 'pick'); assert.ok(await wide()); names.push(...await ev("[...document.querySelectorAll('.answers.six .name')].map(e=>e.textContent)")); await sleep(60); if (pic && i < 2) await shot(`parts-${pic}-pick-${q.part}`);
      if (i === 2) { missed++; await key(String((q.ok + 1) % q.keys.length + 1)); assert.strictEqual(await phase(), 'done'); await sleep(250);
        const o = await ev('RecogDrill.state.now.other'), f = q.face; assert.ok(q.at.some(s => o[s] !== f[s]), 'they differ in what is shown'); assert.ok(q.at.every(s => (o[s] === 'Y') === (f[s] === 'Y')), 'the same view'); if (pic) await shot(`parts-${pic}-miss`); await key(' '); } else await key(String(q.ok + 1));
    }
    const reps = await R("log.data.reps.map(r=>[r[3],r[6]])"); await key('Escape'); await sleep(50); assert.ok(await ev("document.querySelectorAll('.session-row').length") >= n); if (pic) await shot(`parts-${pic}-lists`);
    if (id === 'zbll' && read === 'corners') { const l = await ev("[...document.querySelectorAll('.session-row')].map(r=>r.innerText)"); assert.ok(l.every(t => /^(S[+-][A-Z]|[A-Z][A-Z]|Pi[A-Z]|Headlights|Diagonal|All corners)/.test(t) && !/^\S*\d/.test(t)), l.join(' ')); }
    if (id === 'zbll' && read === 'corners') assert.ok(names.every(n => /^(S[+-][A-Z]|[A-Z][A-Z]|Pi[A-Z]|Headlights.*|Diagonal swap|All corners right)$/.test(n)), names.join());
    return { reps, seen };
  }
  { const r = await round('zbll', 'corners', 8, 'zbll'); assert.ok(r.seen.every(p => p === 'corners')); assert.deepStrictEqual(r.reps, Array(5).fill(['corners', 1]), 'the first three are tries'); }
  { const r = await round('zbll', 'both', 9, 'both'); assert.deepStrictEqual(r.seen, Array.from({ length: 9 }, (_, i) => (i % 2 ? 'edges' : 'corners')), 'the corners, then the edges of the same case'); }
  await round('pll', 'corners', 5, 'pll'); await round('pll', 'edges', 5); await round('coll', 'corners', 5, 'coll'); await round('ell', 'edges', 5);
  await start('coll'); assert.deepStrictEqual(await options('read'), ['look', 'corners', 'angles'], 'the corners are the whole of it'); await start('2gll'); assert.deepStrictEqual(await options('read'), ['look', 'edges', 'auf']); await start('eoll'); assert.ok(!(await options('read')).includes('corners'));
  // what the four are taken from
  await start('zbll'); await set('read', 'look'); await sleep(80); assert.deepStrictEqual(await options('mix'), ['near', 'corners', 'edges', 'shape']);
  for (const [m, f] of [['corners', 'P.group(c.x.c.state)'], ['shape', 'P.shape(c.x.c.state)']]) { await set('mix', m); await key(' '); for (let i = 0; i < 4; i++) { await ready(); const n = await ev(`(()=>{const P=RecogParts,n=RecogDrill.state.now;return [new Set(n.four.map(c=>${f})).size,n.four.length]})()`); assert.deepStrictEqual(n, [1, 4], m); await key(' '); await key(String(await ev('RecogDrill.state.now.four.findIndex(c=>c.x===RecogDrill.state.now.x)') + 1)); } await key('Escape'); await sleep(50); }
  await set('mix', 'edges'); await key(' '); await ready(); assert.ok(await ev("(()=>{const P=RecogParts,n=RecogDrill.state.now,all=n.four.map(c=>new Set(P.turns(c.x.c.state).map(P.edgePattern)));return [...all[0]].some(k=>all.every(s=>s.has(k)))})()"), 'the same edges'); await key('Escape');
  // a phone
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 760, deviceScaleFactor: 2, mobile: true }); await start('zbll'); await set('read', 'corners'); await sleep(80); assert.ok(await wide()); await shot('parts-390-start'); await click('#frame-go'); await ready(); await shot('parts-390-see'); await click('#frame-go'); await sleep(150); assert.ok(await wide()); await shot('parts-390-pick');
  console.log('corners and edges by themselves: three stickers in color, the right one among the answers, a miss shown beside');
});
