// The alg drill in headless Chrome: known, done, next, by tap and by space; the answer solves the case; a miss; the solver's cube; what is kept.
// Needs Chrome:  node test/drill-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`);
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : `Key${k.toUpperCase()}`, text: type === 'keyDown' ? k : undefined }); };
  const phase = () => ev("document.getElementById('drill-field').dataset.phase"), S = x => ev(`DrillPage.state.${x}`), tap = () => ev("(()=>{document.getElementById('drill-field').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));return 1})()");
  const FIN = "(s)=>{const same=(x)=>[0,9,18,27,36,45].every(k=>x.slice(k,k+9).split('').filter(c=>c!=='X').every((c,_,a)=>c===a[0]));return ['','U','U2',\"U'\"].flatMap(u=>[...'URFDLB'].flatMap(f=>['','2',\"'\"].map(m=>u+' '+f+m)).concat(u)).some(m=>same(applyAlgorithm(s,m.trim())))}";
  // (a step's engine that never answers: nothing is searched here)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "{const W=window.Worker;window.Worker=function(u,o){return /step-worker/.test(u)?{postMessage(){},terminate(){},addEventListener(){},removeEventListener(){}}:new W(u,o)}}" });
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'Roux'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1'); await until("DrillPage.state.cases.length === 78"); assert.strictEqual(await text('#train-title'), 'All algs'); assert.strictEqual(await phase(), 'start'); await shot('drill-start');
  const sum = await ev("DrillPage.state.cases.reduce((n,x)=>n+x.chance,0)"); assert.ok(Math.abs(sum - 2) < 1e-9, 'an OLL and a PLL a solve');

  for (let i = 0; i < 24; i++) {
    if (i === 0) await key(' '); assert.strictEqual(await phase(), 'see'); if (i === 0) { await sleep(150); await shot('drill-see'); }
    await sleep(60); if (i % 2) { assert.strictEqual(await ev("(()=>{const f=document.getElementById('drill-field'),p=()=>f.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));p();p();return f.dataset.phase})()"), 'do', 'a bounce is no answer'); } else await key(' ');
    assert.strictEqual(await phase(), 'do'); assert.strictEqual(await ev("getComputedStyle(document.getElementById('drill-cube')).visibility"), 'hidden', 'the picture is gone while turning'); if (i === 1) await shot('drill-do');
    await sleep(170); if (i % 2) await key(' '); else await tap();
    assert.strictEqual(await phase(), 'done'); const pic = await ev("DrillPage.state.now.x.set === 'pll'");
    assert.ok(await ev(`(${FIN})(applyAlgorithm(DrillPage.state.now.face, DrillPage.state.turns))`) || !pic, `the alg shown solves the case: ${await S('now.x.id')} ${await S('turns')}`);
    if (!pic) assert.ok(await ev("(()=>{const s=applyAlgorithm(DrillPage.state.now.face,DrillPage.state.turns);return [0,9,18,27,36,45].some(k=>[...s.slice(k,k+9)].every(c=>c==='Y'))})()"), `the top is done: ${await S('now.x.id')} ${await S('turns')}`);
    if (i === 2) { await shot('drill-done'); await key('m'); assert.strictEqual(await ev("document.getElementById('drill-miss').getAttribute('aria-pressed')"), 'true'); }
    // the solver's cube: the turns so far on a solved one, the first two layers whole
    if (i > 3) { const m = await S('mine'), t = await S('turns'), b = await ev("[...document.querySelectorAll('.drill-buttons .btn')].length"); assert.strictEqual(b, 2); await ev("document.querySelectorAll('.drill-buttons .btn')[1].click()"); assert.ok(m && t); assert.strictEqual(m[4] === 'Y' || 'ROGBW'.includes(m[4]), true); { const r = await ev("(()=>{const c=document.getElementById('drill-cube'),b=c.getBoundingClientRect();return (c.width/c.height)/(b.width/b.height)})()"); assert.ok(Math.abs(r - 1) < 0.03, `the picture is not squashed: ${r}`); } if (i === 5) await shot('drill-check'); }
    await sleep(170); await key(' ');
  }
  assert.deepStrictEqual([await S('done'), await S('missed')], [24, 1]); const reps = await S('log.data.reps'); assert.strictEqual(reps.length, 24); assert.strictEqual(reps.filter(r => !r[6]).length, 1); assert.ok(reps.every(r => r[4] > 0 && r[5] > 0.1 && r[7]));
  const first = reps.findIndex(r => !r[6]), back = reps.findIndex((r, i) => i > first && r[1] === reps[first][1]); assert.ok(back > first && back - first <= 5, `the missed case came back after ${back - first}`);
  await shot('drill-lists'); console.log(`24 repetitions, the missed case back after ${back - first}: ${(await text('#drill-lists')).split('\n').slice(0, 6).join(' | ')}`);
  // the cube followed through every alg, against a replay of all of them
  assert.ok(await ev("(()=>{let s=SOLVED_FACELETS;const F=x=>StepGoals.ROTATIONS.map(r=>applyAlgorithm(x,r)).find(y=>[0,1,2,3,4,5].every(k=>y[9*k+4]===S[9*k+4]));const S=CaseDiagram.toColours([...'URFDLB'].map(f=>f.repeat(9)).join(''));const m=F(DrillPage.state.mine);return m&&[...Array(9).keys()].every(i=>m[27+i]==='W')})()"));

  // on the solver's own cube: a scramble from solved, the OLL and the PLL after it, one time for both
  await click('[data-how=cube]'); assert.match(await text('#drill-hint'), /solved/); await key(' '); let shot1 = 0, tm = 0;
  for (let i = 0; i < 6; i++) {
    await until("document.getElementById('drill-field').dataset.phase==='scramble'"); const t0 = Date.now(); const scr = await text('#drill-scramble'); assert.ok(scr.split(' ').length > 8 && scr.split(' ').every(m => /^[URFDLB][2']?$/.test(m)), scr); if (!shot1++) await shot('drill-scramble');
    assert.ok(await ev("(()=>{const n=DrillPage.state.now,s=applyAlgorithm(applyAlgorithm(SOLVED_FACELETS,n.scramble),DrillPage.state.turns);return n.parts.map(x=>x.set).join()==='oll,pll'&&[0,9,18,27,36,45].every(k=>[...s.slice(k,k+9)].every(c=>c===s[k]))})()"), 'the scramble, the OLL and the PLL end solved');
    await key(' '); assert.strictEqual(await phase(), 'do'); await sleep(200); await key(' '); assert.strictEqual(await phase(), 'done'); await sleep(170);
    if (i === 1) { await shot('drill-cube-done'); await click('[data-bad="0"]'); } if (i === 2) await click('[data-bad="1"]'); if (i === 3) await click('[data-bad="none"]'); await sleep(170);
    const a = await ev("performance.now()"); await key(' '); tm = Math.max(tm, await ev('performance.now()') - a);
  }
  { const r = (await S('log.data.reps')).slice(24); assert.strictEqual(r.length, 9, 'both steps, one after a missed OLL, none when not counted'); assert.ok(r.every(x => x[3] === 'cube')); assert.deepStrictEqual(r.map(x => x[6]).filter(x => !x).length, 3); console.log(`on the cube: 6 solves, a new scramble within ${tm.toFixed(0)} ms`); }
  await click('[data-how=screen]'); await key(' '); assert.strictEqual(await phase(), 'see'); await sleep(60);

  // look-alikes: four algs, the right one among them, none that looks the same; a right pick goes on, a wrong one shows what differs and comes back
  await click('[data-how=look]'); assert.match(await text('#drill-hint'), /No cube/); await key(' '); let wrong = '', tl = 0;
  for (let i = 0; i < 14; i++) {
    assert.strictEqual(await phase(), 'see'); await sleep(50); await key(' '); assert.strictEqual(await phase(), 'pick'); if (!i) await shot('drill-pick');
    const p = await ev("(()=>{const n=DrillPage.state.now;return {id:n.x.id,ok:n.four.findIndex(c=>c.x===n.x),ids:n.four.map(c=>c.id),n:n.four.map(c=>c.n),sets:new Set(n.four.map(c=>c.x.set)).size}})()"); assert.ok(p.ok >= 0 && new Set(p.ids).size === 4 && p.sets === 1 && p.n.filter(n => !n).length === 1, JSON.stringify(p));
    const a = await ev('performance.now()');
    if (i === 3) { const b = (p.ok + 1) % 4; wrong = [p.id, p.ids[b]]; await key(String(b + 1)); assert.strictEqual(await phase(), 'done'); await sleep(60); await shot('drill-differs'); await sleep(120); await key(' '); } else { await key(String(p.ok + 1)); tl = Math.max(tl, await ev('performance.now()') - a); }
  }
  { const r = (await S('log.data.reps')).filter(x => x[3] === 'look'), at = r.findIndex(x => !x[6]), ids = r.slice(at + 1).map(x => x[1]); assert.strictEqual(r.length, 14); assert.ok(ids.includes(wrong[0]) && ids.includes(wrong[1]), `both of ${wrong} come back: ${ids}`); console.log(`look-alikes: 14 told, the two mixed up are back after ${ids.indexOf(wrong[0]) + 1} and ${ids.indexOf(wrong[1]) + 1}; next case within ${tl.toFixed(0)} ms`); }
  await shot('drill-look-lists'); await click('[data-how=screen]'); await key(' '); await sleep(60);

  // the last turn: marked and explained the first time, unmarked after; the answer finishes the cube; a miss says why and comes back marked
  await click('[data-how=auf]'); assert.match(await text('#drill-hint'), /which turn/i); await key(' '); let plain = 0, missedId = '', again = 0, ta = 0;
  for (let i = 0; i < 40; i++) {
    assert.strictEqual(await phase(), 'see'); await until('DrillPage.state.now.t0'); const q = await ev("(()=>{const n=DrillPage.state.now;return {id:n.id,set:n.x.set,cued:n.cued,turn:n.ends.turn,rings:document.querySelectorAll('.drill-rule').length}})()");
    assert.strictEqual(q.set, 'pll', 'an OLL leaves no known last turn'); assert.strictEqual(q.rings, q.cued ? 1 : 0); if (!i) { await sleep(80); await shot('drill-auf-marked'); }
    assert.ok(await ev("(()=>{const n=DrillPage.state.now,pre=document.querySelector('.drill-this .drill-alg').innerText.replace(/[()]/g,''),s=applyAlgorithm(n.face,(pre+' '+n.ends.turn).trim());return [0,9,18,27,36,45].every(k=>[...s.slice(k,k+9)].every(c=>c===s[k]))})()"), `the turn finishes the cube: ${q.id}`);
    if (!q.cued && !plain++) await shot('drill-auf'); if (missedId === q.id) { again++; if (again === 1) assert.ok(q.cued, 'marked again after a miss'); }
    const at = ['', 'U', 'U2', "U'"].indexOf(q.turn), a = await ev('performance.now()');
    if (!q.cued && !missedId) { missedId = q.id; await key(String((at + 1) % 4 + 1)); assert.strictEqual(await phase(), 'done'); await sleep(200); await shot('drill-auf-miss'); assert.match(await text('.drill-rule'), /belongs/); await key(' '); } else { await key(String(at + 1)); ta = Math.max(ta, await ev('performance.now()') - a); }
  }
  assert.ok(plain > 3 && again, `unmarked ${plain}, the missed one again ${again}`); { const r = (await S('log.data.reps')).filter(x => x[3] === 'auf'); assert.strictEqual(r.length, plain, 'only unmarked ones are measured'); assert.strictEqual(r.filter(x => !x[6]).length, 1); console.log(`last turns: ${plain} of 40 unmarked, next one within ${ta.toFixed(0)} ms: ${(await text('#drill-lists')).split('\n').join(' | ')}`); }
  await shot('drill-auf-lists'); await ev("(()=>{const d=DrillPage.state.log.data;d.reps=d.reps.filter(r=>r[3]!=='auf');return 1})()"); await click('[data-how=screen]'); await key(' '); await sleep(60);

  // the reload keeps it; one set, a subset, learning, nothing to drill
  await go('train.html?2#set/zbll'); await until("DrillPage.state.cases.length === 493", 60000); { const r = (await S('log.data.reps')).map(x => x[3] === 'auf'); assert.deepStrictEqual([r.filter(x => !x).length, r.filter(x => x).length], [47, plain]); } assert.ok(!await ev("document.getElementById('drill-how').hidden"));
  const choose = v => ev(`(()=>{const s=document.getElementById('drill-scope');s.value=${JSON.stringify(v)};s.dispatchEvent(new Event('change'));return s.value})()`);
  const sub = await ev("[...document.querySelectorAll('#drill-scope optgroup option')][0].value"); await choose(sub); await until("DrillPage.state.cases.length > 20 && DrillPage.state.cases.length < 100"); console.log(`ZBLL subset: ${await S('cases.length')} cases`);
  await choose('learning'); await until("/marked as learning/.test(document.getElementById('drill-hint').textContent)"); await key(' '); assert.strictEqual(await phase(), 'start');
  await ev("AlgData.names('zbll').then(n=>cubeProfiles.setMark(cubeProfiles.active().id,n[0].slice(0,3).map(c=>c[0]),'learning'))"); await choose('every'); await sleep(200); await choose('learning'); await until("DrillPage.state.cases.length === 3");
  await choose('mine'); await until("/Learn next/.test(document.getElementById('drill-lists').innerText)"); await shot('drill-learn');
  // every set starts, both hands
  for (const h of ['2h', 'oh']) { await click(`[data-hand="${h}"]`); for (const s of ['cmll', 'zbls', 'eolr', 'l5e', 'pll-m']) { await ev(`location.hash='set/${s}'`); await until(`DrillPage.state.cases.length && DrillPage.state.cases[0].set === '${s}'`, 60000); await sleep(60); await tap(); assert.strictEqual(await phase(), 'see', s); } }
  // the Algs tab goes to the set, and from there back
  assert.match(await ev("document.querySelector('.tab[href^=\"algs.html\"]').getAttribute('href')"), /^algs\.html#pll-m$/); await go('algs.html?t#coll'); await until("document.querySelectorAll('.case-tile').length === 42"); assert.strictEqual(await ev("document.querySelector('.tab[href^=\"train.html\"]').getAttribute('href')"), 'train.html#set/coll'); await go('train.html?t#set/coll'); await until("DrillPage.state.cases.length > 5");
  // from here to a step and back; space belongs to the one on screen
  await ev("location.hash='step/fb'"); await until("document.getElementById('drill').hidden && /^[URFDLB]/.test(document.getElementById('train-problem').textContent)"); await ev("location.hash='algs'"); await until("!document.getElementById('drill').hidden && DrillPage.state.cases.length");
  // a phone
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await go('train.html?p#set/pll'); await until("DrillPage.state.cases.length === 21"); await sleep(200); await tap(); await sleep(200); await shot('drill-phone-see'); await tap(); await sleep(200); await tap(); await sleep(200); await shot('drill-phone');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }); await click('[data-hand="2h"]');
  // algs that are starred and not known: shown first, then asked from memory after a few others; one that is not known when asked; known after three right
  await ev("AlgData.names('coll').then(async n=>{const id=cubeProfiles.active().id;const s=await AlgData.subset('coll',0,Hand.key());n[0].slice(0,6).forEach((c,i)=>cubeProfiles.setMainAlg(id,c[0],s[i].algs[Math.min(1,s[i].algs.length-1)].alg));return 1})");
  await go('train.html?3#set/coll'); await until("DrillPage.state.cases.length === 42"); const pickScope = v => ev(`(()=>{const s=document.getElementById('drill-scope');s.value=${JSON.stringify(v)};s.dispatchEvent(new Event('change'));return s.value})()`); await pickScope('picked'); await until("DrillPage.state.cases.length === 6");
  await key(' '); const met = []; let asked = 0;
  for (let i = 0; i < 60 && (asked < 6 || met.length < 6); i++) {
    const id = await S('now.x.id'), ph = await phase();
    if (ph === 'learn') { assert.ok(!met.includes(id), 'shown once'); assert.strictEqual((await text('.drill-alg')).replace(/^\([^)]*\) /, ''), await S('now.x.alg.alg')); assert.ok(await S('now.x.picked')); if (!met.length) await shot('drill-learn'); met.push(id); await sleep(170); await key(' '); }
    else { assert.strictEqual(ph, 'see'); assert.ok(met.includes(id), 'asked only after it was shown'); if (!asked) { assert.ok(met.length >= 4 && met.length <= 5, `the first one back after ${met.length}`); await shot('drill-see-new'); await click('#drill-unknown'); assert.strictEqual(await phase(), 'learn'); assert.match(await text('.drill-result'), /comes back soon/); } else { await sleep(60); await key(' '); await sleep(170); await key(' '); } asked++; await sleep(170); await key(' '); }
  }
  assert.strictEqual(new Set(met).size, 6); { const st = await S("log.data.stats['2h']"), x = met.map(m => st[m]); assert.ok(x.every(s => s && s.alg)); assert.strictEqual(x.reduce((n, s) => n + s.oks.filter(o => !o).length, 0), 1, 'only the one not known is a miss'); }
  const kn = () => ev("!!document.getElementById('drill-known')"); let marked = '';
  for (let i = 0; i < 60 && !marked; i++) { await sleep(60); await key(' '); await sleep(170); await key(' '); const id = await S('now.x.id'), ok3 = await ev("(()=>{const x=DrillPage.state.now.x,o=DrillPage.state.log.data.stats['2h'][x.id].oks.slice(-2);return o.length===2&&!o.includes(0)})()"); assert.strictEqual(await kn(), ok3, 'offered after three right'); if (ok3) { await shot('drill-known'); await click('#drill-known'); marked = id; assert.ok(!await kn()); assert.ok(await ev(`!!cubeProfiles.algs(cubeProfiles.active().id).known[${JSON.stringify(id)}]`)); } await sleep(170); await key(' '); }
  assert.ok(marked); console.log('learning: six algs shown first, then asked, one known after three right');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone'); console.log('drill page passes');
});
