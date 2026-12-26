// The drills of algs in headless Chrome, Algs and Recognition: known, done, next, by press and by space; the answer solves the case; a miss; the solver's cube;
// every alg once; the cases by hand; old addresses and what was stored before; what is kept. Needs Chrome:  node test/drill-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`), hid = q => ev(`(e=>!e||e.offsetParent===null)(document.querySelector(${JSON.stringify(q)}))`);
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : k.length > 1 || k === '/' ? k : `Key${k.toUpperCase()}`, text: type === 'keyDown' && k.length === 1 ? k : undefined }); };
  const phase = () => ev("TrainFrame.state==='running'?document.getElementById('frame').dataset.phase:TrainFrame.state"), S = x => ev(`AlgsDrill.state.${x}`), R = x => ev(`RecogDrill.state.${x}`), tap = (q = '#frame-field') => ev(`(()=>{document.querySelector('${q}').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));return 1})()`);
  const set = (row, v) => click(`[data-setting="${row}"] [data-v="${v}"]`), pressed = row => ev(`[...document.querySelectorAll('[data-setting="${row}"] [aria-pressed=true]')].map(b=>b.dataset.v)`), stopped = n => until(`TrainFrame.state === 'stopped'${n ? ` && AlgsDrill.state.cases.length === ${n}` : ''}`, 60000), see = d => until(`${d}.state.now && ${d}.state.now.phase === 'see' && ${d}.state.now.t0`);
  const counted = () => ev("(()=>{let b;while((b=document.querySelector('.session-row[data-out=try] .session-back')))b.click();return 1})()"), sessionOf = () => ev('[TrainSession.rows.length,TrainSession.rows.filter(r=>r.bad).length]');
  const FIN = "(s)=>{const same=(x)=>[0,9,18,27,36,45].every(k=>x.slice(k,k+9).split('').filter(c=>c!=='X').every((c,_,a)=>c===a[0]));return ['','U','U2',\"U'\"].flatMap(u=>[...'URFDLB'].flatMap(f=>['','2',\"'\"].map(m=>u+' '+f+m)).concat(u)).some(m=>same(applyAlgorithm(s,m.trim())))}";
  // (a step's engine that never answers: nothing is searched here)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "{const W=window.Worker;window.Worker=function(u,o){return /step-worker/.test(u)?{postMessage(){},terminate(){},addEventListener(){},removeEventListener(){}}:new W(u,o)}}" });
  await go('train.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'Roux'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1#algs'); await stopped(78); assert.strictEqual(await text('#train-title'), 'Algs'); assert.match(await text('#frame-of'), /^OLL and PLL, known/); assert.deepStrictEqual(await ev("[...document.querySelectorAll('#train-menu-list button')].map(b=>b.dataset.drill)"), ['next', 'algs', 'recognition', 'steps', 'ahead', ...(await ev("fetch('data/train/choice.json').then(r => r.ok)") ? ['choice'] : []), 'tips']); assert.deepStrictEqual(await pressed('cases'), ['oll', 'pll']); await shot('drill-start');
  const sum = await ev("AlgsDrill.state.cases.reduce((n,x)=>n+x.chance,0)"); assert.ok(Math.abs(sum - 2) < 1e-9, 'an OLL and a PLL a solve');

  const place = () => ev("['frame-question','frame-cube','frame-answer','frame-go','session'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.left,r.top].map(Math.round).join()}).join(' ')"); let where = '';
  for (let i = 0; i < 24; i++) {
    if (i === 0) await key(' '); assert.strictEqual(await phase(), 'see'); await see('AlgsDrill'); if (i === 0) { await sleep(150); await shot('drill-see'); assert.ok(await hid('#frame-settings') && await hid('#frame-lists'), 'settings only while stopped'); }
    await sleep(60); if (i % 2) { assert.strictEqual(await ev("(()=>{const f=document.getElementById('frame-field'),p=()=>f.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));p();p();return document.getElementById('frame').dataset.phase})()"), 'do', 'a bounce is no answer'); } else await key(' ');
    assert.strictEqual(await phase(), 'do'); assert.strictEqual(await ev("getComputedStyle(document.getElementById('frame-cube')).visibility"), 'hidden', 'the picture is gone while turning'); if (i === 1) await shot('drill-do');
    await sleep(170); if (i % 2) await key(' '); else await tap(i % 4 ? '#frame-field' : '#frame-go');
    assert.strictEqual(await phase(), 'done'); const pic = await ev("AlgsDrill.state.now.x.set === 'pll'");
    assert.ok(await ev(`(${FIN})(applyAlgorithm(AlgsDrill.state.now.face, AlgsDrill.state.turns))`) || !pic, `the alg shown solves the case: ${await S('now.x.id')} ${await S('turns')}`);
    if (!pic) assert.ok(await ev("(()=>{const s=applyAlgorithm(AlgsDrill.state.now.face,AlgsDrill.state.turns);return [0,9,18,27,36,45].some(k=>[...s.slice(k,k+9)].every(c=>c==='Y'))})()"), `the top is done: ${await S('now.x.id')} ${await S('turns')}`);
    if (i === 3) { await shot('drill-done'); await key('m'); assert.strictEqual(await ev("document.getElementById('drill-miss').getAttribute('aria-pressed')"), 'true'); }
    { const p = (await place()).split(' ').slice(1).join(' '); if (!where) where = p; assert.strictEqual(p, where, 'nothing moves'); }
    // the solver's cube: the turns so far on a solved one, the first two layers whole
    if (i > 3) { assert.ok(await S('mine') && await S('turns')); await click('#drill-check'); const r = await ev("(()=>{const c=document.getElementById('frame-cube'),b=c.getBoundingClientRect();return (c.width/c.height)/(b.width/b.height)})()"); assert.ok(Math.abs(r - 1) < 0.03, `the picture is not squashed: ${r}`); if (i === 5) await shot('drill-check'); }
    await sleep(170); await key(' ');
  }
  // (the first three are tries, until they are said to count)
  assert.strictEqual((await S('log.data.reps')).length, 21); await counted(); assert.deepStrictEqual(await sessionOf(), [24, 1]); const reps = await S('log.data.reps'); assert.strictEqual(reps.length, 24); assert.strictEqual(reps.filter(r => !r[6]).length, 1); assert.ok(reps.every(r => r[4] > 0 && r[5] > 0.1 && r[7]));
  const first = reps.findIndex(r => !r[6]), back = reps.findIndex((r, i) => i > first && r[1] === reps[first][1]); assert.ok(back > first && back - first <= 5, `the missed case came back after ${back - first}`);
  // one of the session once more, then on; stopped by esc: where the time goes
  await key('ArrowDown'); await key('ArrowDown'); await key('Enter'); await until("TrainFrame.state === 'again'"); assert.ok(await ev("/^[(RUFLDBMSErufldbxyz]/.test(document.querySelector('.frame-answer .drill-alg').innerText)")); await shot('drill-again'); await key(' '); assert.strictEqual(await phase(), 'see');
  await key('Escape'); assert.strictEqual(await phase(), 'stopped'); assert.match(await text('#frame-lists'), /of 78 cases measured/); await shot('drill-lists'); console.log(`24 repetitions, the missed case back after ${back - first}: ${(await text('#frame-lists')).split('\n').slice(0, 6).join(' | ')}`);
  assert.strictEqual((await S('log.data.reps')).length, 24, 'the question that was on screen is no answer');

  // on the solver's own cube: a scramble from solved, the OLL and the PLL after it, one time for both
  await set('where', 'cube'); assert.match(await text('#frame-of'), /on a cube/); await key(' '); let shot1 = 0, tm = 0;
  for (let i = 0; i < 6; i++) {
    await until("document.getElementById('frame').dataset.phase==='scramble'"); const scr = await text('.frame-moves'); assert.ok(scr.split(' ').length > 8 && scr.split(' ').every(m => /^[URFDLB][2']?$/.test(m)), scr); if (!shot1++) await shot('drill-scramble');
    assert.ok(await ev("(()=>{const n=AlgsDrill.state.now,s=applyAlgorithm(applyAlgorithm(SOLVED_FACELETS,n.scramble),AlgsDrill.state.turns);return n.parts.map(x=>x.set).join()==='oll,pll'&&[0,9,18,27,36,45].every(k=>[...s.slice(k,k+9)].every(c=>c===s[k]))})()"), 'the scramble, the OLL and the PLL end solved');
    await key(' '); assert.strictEqual(await phase(), 'do'); await sleep(200); await key(' '); assert.strictEqual(await phase(), 'done'); await sleep(170);
    if (i === 1) { await shot('drill-cube-done'); await click('#drill-bad-0'); } if (i === 2) await click('#drill-bad-1'); if (i === 3) await ev("document.querySelector('.session-out').click()"); await sleep(170);
    const a = await ev("performance.now()"); await key(' '); tm = Math.max(tm, await ev('performance.now()') - a);
  }
  await counted(); { const r = (await S('log.data.reps')).slice(24); assert.strictEqual(r.length, 8, 'both steps, only the missed one after a miss, none when it is taken out'); assert.ok(r.every(x => x[3] === 'cube')); assert.strictEqual(r.map(x => x[6]).filter(x => !x).length, 2); console.log(`on the cube: 6 solves, a new scramble within ${tm.toFixed(0)} ms`); }
  await key('Escape'); await set('where', 'screen');

  // look-alikes: four algs, the right one among them, none that looks the same; a right pick goes on, a wrong one shows what differs and comes back
  await click('[data-drill=recognition]'); await stopped(); assert.match(await text('#frame-intro'), /No cube/); assert.strictEqual(await text('#train-title'), 'Recognition'); await shot('recog-start'); await key(' '); let wrong = '', tl = 0;
  for (let i = 0; i < 14; i++) {
    assert.strictEqual(await phase(), 'see'); await see('RecogDrill'); await sleep(50); await key(' '); assert.strictEqual(await phase(), 'pick'); if (!i) await shot('drill-pick');
    const p = await ev("(()=>{const n=RecogDrill.state.now;return {id:n.x.id,ok:n.four.findIndex(c=>c.x===n.x),ids:n.four.map(c=>c.id),n:n.four.map(c=>c.n),sets:new Set(n.four.map(c=>c.x.set)).size}})()"); assert.ok(p.ok >= 0 && new Set(p.ids).size === 4 && p.sets === 1 && p.n.filter(n => !n).length === 1, JSON.stringify(p));
    const a = await ev('performance.now()');
    if (i === 3) { const b = (p.ok + 1) % 4; wrong = [p.id, p.ids[b]]; await key(String(b + 1)); assert.strictEqual(await phase(), 'done'); await sleep(160); await shot('drill-differs'); await sleep(120); await key(' '); } else { await key(String(p.ok + 1)); tl = Math.max(tl, await ev('performance.now()') - a); }
  }
  await counted(); { const r = (await S('log.data.reps')).filter(x => x[3] === 'look'), at = r.findIndex(x => !x[6]), l = r.slice(at + 1).map(x => x[1]); assert.strictEqual(r.length, 14); assert.ok(l.includes(wrong[0]) && l.includes(wrong[1]), `both of ${wrong} come back: ${l}`); console.log(`look-alikes: 14 told, the two mixed up are back after ${l.indexOf(wrong[0]) + 1} and ${l.indexOf(wrong[1]) + 1}; next case within ${tl.toFixed(0)} ms`); }
  await key('Escape'); assert.doesNotMatch(await text('#frame-lists'), /You mix up/, 'both told right since');
  // (without the right answers after it the two are mixed up again; with them back, no longer)
  { const press = q => ev(`(()=>{const r=[...document.querySelectorAll('.session-row')],w=r.findIndex(x=>/said/.test(x.innerText)),two=${JSON.stringify(wrong)}.map(id=>TrainCases.named(id)),b=r.slice(0,w).filter(x=>two.some(n=>x.innerText.split('\\n')[0]===n)).map(x=>x.querySelector('${q}')).find(Boolean);if(b)b.click();return !!b})()`);
    let n = 0; while (await press('.session-out')) n++; assert.ok(n >= 2, `${n} taken out`); assert.match(await text('#frame-lists'), /You mix up/); await shot('drill-look-lists');
    while (await press('.session-back')) n--; assert.strictEqual(n, 0); assert.doesNotMatch(await text('#frame-lists'), /You mix up/); }

  // the last turn: marked and explained the first time, unmarked after; the answer finishes the cube; a miss says why and comes back marked
  await set('read', 'auf'); assert.match(await text('#frame-intro'), /which turn/i); await key(' '); let plain = 0, missedId = '', again = 0, ta = 0;
  for (let i = 0; i < 40; i++) {
    assert.strictEqual(await phase(), 'see'); await see('RecogDrill'); const q = await ev("(()=>{const n=RecogDrill.state.now;return {id:n.id,set:n.x.set,cued:n.cued,turn:n.ends.turn,rings:document.querySelectorAll('.drill-rule').length}})()");
    assert.strictEqual(q.set, 'pll', 'an OLL leaves no known last turn'); assert.strictEqual(q.rings, q.cued ? 1 : 0); if (!i) { await sleep(80); await shot('drill-auf-marked'); }
    assert.ok(await ev("(()=>{const n=RecogDrill.state.now,pre=document.querySelector('.frame-question .drill-alg').innerText.replace(/[()]/g,''),s=applyAlgorithm(n.face,(pre+' '+n.ends.turn).trim());return [0,9,18,27,36,45].every(k=>[...s.slice(k,k+9)].every(c=>c===s[k]))})()"), `the turn finishes the cube: ${q.id}`);
    if (!q.cued && !plain++) await shot('drill-auf'); if (missedId === q.id) { again++; if (again === 1) assert.ok(q.cued, 'marked again after a miss'); }
    const at = ['', 'U', 'U2', "U'"].indexOf(q.turn), a = await ev('performance.now()');
    if (!q.cued && !missedId) { missedId = q.id; await key(String((at + 1) % 4 + 1)); assert.strictEqual(await phase(), 'done'); await sleep(200); await shot('drill-auf-miss'); assert.match(await text('.drill-rule'), /belongs/); await key(' '); } else { await key(String(at + 1)); ta = Math.max(ta, await ev('performance.now()') - a); }
  }
  await counted(); await key('Escape'); assert.ok(plain > 3 && again, `unmarked ${plain}, the missed one again ${again}`); { const r = (await S('log.data.reps')).filter(x => x[3] === 'auf'); assert.strictEqual(r.length, plain, 'only unmarked ones are measured'); assert.strictEqual(r.filter(x => !x[6]).length, 1); console.log(`last turns: ${plain} of 40 unmarked, next one within ${ta.toFixed(0)} ms: ${(await text('#frame-lists')).split('\n').join(' | ')}`); }
  await shot('drill-auf-lists');

  // the page opens where it was left; one set by its address, with the drill that was used; nothing chosen by hand is lost by it
  await go('train.html?2#set/pll'); await stopped(); assert.strictEqual(await text('#train-title'), 'Recognition'); await go('train.html?2#algs'); await stopped(78); assert.strictEqual((await S('log.data.reps')).length, 24 + 8 + 14 + plain);
  await go('train.html?3#set/zbll'); await stopped(493); assert.deepStrictEqual(await pressed('cases'), ['zbll']); assert.strictEqual(await S('log.data.prefs.cases'), undefined);
  // the cases: a set's groups, one left out, a second set; esc closes; the choice stays
  await key('/'); await until("!document.getElementById('case-picker').hidden"); assert.ok(!await hid('#frame-settings'), 'the settings stay beside them'); const n = () => S('cases.length'); await click('[data-k="g:zbll:t"]'); await until('AlgsDrill.state.cases.length === 421'); for (const g of ['as', 'h', 'l', 'pi', 'pll', 's']) await click(`[data-k="g:zbll:${g}"]`); await until('AlgsDrill.state.cases.length === 72'); assert.match(await text('.picker-count'), /^72 cases/);
  await click('.picker-cases summary'); await until("document.querySelectorAll('.picker-tile').length === 72"); await sleep(400); await shot('cases-single'); const id = await ev("document.querySelector('.picker-tile').dataset.k.slice(7)"); await click('.picker-tile'); await until('AlgsDrill.state.cases.length === 71'); assert.ok(!(await ev('AlgsDrill.state.cases.map(x=>x.id)')).includes(id)); await click('[data-k="s:coll"]'); await until('AlgsDrill.state.cases.length === 113'); await shot('cases-two');
  await key('Escape'); assert.ok(await hid('#case-picker')); assert.match(await text('#frame-of'), /^COLL and ZBLL U|^ZBLL U and COLL/); await shot('cases-settings'); await go('train.html?4#algs'); await stopped(113); await key(' '); assert.strictEqual(await phase(), 'see'); await key('Escape');
  for (const s of ['coll', 'zbll', 'oll', 'pll']) await set('cases', s).then(() => sleep(250)); await stopped(78); assert.strictEqual(await ev("(AlgsDrill.state.log.data.prefs.cases||{})['2h']"), undefined, 'the sets of the method again: nothing to remember'); assert.strictEqual(await n(), 78);
  // what was chosen in the menu of before: learning; a subset with the address of its set
  await set('which', 'learning'); assert.match(await text('#frame-more'), /marked as learning/); await key(' '); assert.strictEqual(await phase(), 'stopped');
  await ev("(()=>{AlgsDrill.state.log.pref('daily',0);AlgsDrill.state.log.pref('scope','sub:t');return AlgData.names('oll').then(n=>{cubeProfiles.setMark(cubeProfiles.active().id,n.flat().slice(0,3).map(c=>c[0]),'learning');return Records.here.settled&&Records.here.settled()}).then(()=>1)})()"); await go('train.html?5#set/zbll'); await stopped(72); await set('which', 'learning'); await go('train.html?6#set/oll'); await stopped(3); await set('which', 'mine'); await stopped(3); assert.match(await text('#frame-lists'), /Learn next/); await shot('drill-learn');

  // every alg once: 78 cases in this order, one missed, one taken out; both come again, then it is over
  await go('train.html?7#set/pll'); await stopped(21); await set('order', 'once'); assert.match(await text('[data-setting=order] .setting-note'), /^21 algs, about \d+ min$/); await shot('once-start'); await key(' '); const asked = []; let missAt = '';
  for (let i = 0; i < 40 && await phase() !== 'stopped'; i++) {
    await see('AlgsDrill'); const id2 = await S('now.x.id'); if (i < 21) assert.ok(!asked.includes(id2) || id2 === asked[7], `once: ${id2}`); asked.push(id2); if (i === 2) { assert.match(await text('#frame-hint'), /^19 left$/); await shot('once'); }
    await sleep(40); await key(' '); await sleep(160); await key(' '); if (i === 4) { missAt = id2; await key('m'); } if (i === 7) await key('Backspace'); await sleep(170); await key(' ');
    if (i === 10) { await key('Escape'); assert.match(await text('[data-setting=order] .setting-note'), /left, about/); await go('train.html?8#set/pll'); await stopped(21); await key(' '); }
  }
  assert.strictEqual(await phase(), 'stopped'); assert.strictEqual(asked.length, 23, asked.join()); assert.strictEqual(new Set(asked).size, 21); assert.strictEqual(asked[asked.length - 1], missAt); assert.match(await text('#frame-said'), /^Every alg once: 21 done in \d+ min\. \d\.\d\d s on average\. Missed: PLL .*\.$/); await shot('once-over'); console.log(await text('#frame-said')); await set('order', 'cost');

  // every set starts, both hands
  for (const h of ['2h', 'oh']) { await click(`[data-hand="${h}"]`); await stopped(); for (const s of ['cmll', 'zbls', 'eolr', 'l5e', 'pll-m']) { await ev(`location.hash='set/${s}'`); await until(`TrainFrame.state === 'stopped' && AlgsDrill.state.cases.length && AlgsDrill.state.cases[0].set === '${s}'`, 60000); await sleep(60); await tap('#frame-go'); assert.strictEqual(await phase(), 'see', s); } }
  // the Algs tab goes to the set, and from there back
  assert.match(await ev("document.querySelector('.tab[href^=\"algs.html\"]').getAttribute('href')"), /^algs\.html#pll-m$/); await go('algs.html?t#coll'); await until("document.querySelectorAll('.case-tile').length === 42"); assert.strictEqual(await ev("document.querySelector('.tab[href^=\"train.html\"]').getAttribute('href')"), 'train.html#set/coll'); await go('train.html?t#set/coll'); await stopped(); assert.ok(await S('cases.length') > 5);
  // from here to a step and back; space belongs to the one on screen
  await ev("location.hash='step/fb'"); await until("document.getElementById('train-title').innerText === 'Steps' && /^First block/.test(document.getElementById('frame-of').innerText)"); await ev("location.hash='algs'"); await until("document.getElementById('train-title').innerText === 'Algs' && TrainFrame.state === 'stopped'");
  // a phone: the menu is one button, the session one line that opens in place of the cube
  await click('[data-hand="2h"]'); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await go('train.html?p#set/pll'); await stopped(21); await sleep(200); await shot('drill-phone-start'); await tap('#frame-go'); await see('AlgsDrill'); await sleep(200); await shot('drill-phone-see'); await tap(); await sleep(200); await tap(); await sleep(200); await shot('drill-phone'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1'), 'fits the phone');
  await click('#session-toggle'); assert.ok(await hid('#frame-field')); await shot('drill-phone-session'); assert.ok(await ev("document.querySelector('.session-row').getBoundingClientRect().top >= document.getElementById('session-sum').getBoundingClientRect().bottom"), 'the sum is above the list'); assert.ok(!await ev("/Oll|Pll/.test(document.getElementById('session-list').innerText)"), 'names of sets as they are written'); await click('#session-toggle'); assert.ok(!await hid('#frame-field') && await hid('#train-menu-list')); await click('#train-menu-open'); await shot('drill-phone-menu'); await click('#train-menu-list [data-drill=algs]'); assert.ok(await hid('#train-menu-list')); await key('/'); await sleep(400); await shot('drill-phone-cases'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  // algs that are starred and not known: shown first, then asked from memory after a few others; one that is not known when asked; known after three right
  await ev("AlgData.names('coll').then(async n=>{const id=cubeProfiles.active().id;const s=await AlgData.subset('coll',0,Hand.key());n[0].slice(0,6).forEach((c,i)=>cubeProfiles.setMainAlg(id,c[0],s[i].algs[Math.min(1,s[i].algs.length-1)].alg));return 1})");
  await go('train.html?9#set/coll'); await stopped(42); await set('which', 'picked'); await stopped(6);
  await key(' '); const met = []; let toldOf = 0;
  for (let i = 0; i < 60 && (toldOf < 6 || met.length < 6); i++) {
    const id3 = await S('now.x.id'), ph = await phase();
    if (ph === 'learn') { assert.ok(!met.includes(id3), 'shown once'); assert.strictEqual((await text('.frame-answer .drill-alg')).replace(/^\([^)]*\) /, '').replace(/2'/g, '2'), await S('now.x.alg.alg')); assert.ok(await S('now.x.picked')); if (!met.length) await shot('drill-learn-first'); met.push(id3); await sleep(170); await key(' '); }
    else { assert.strictEqual(ph, 'see'); await see('AlgsDrill'); assert.ok(met.includes(id3), 'asked only after it was shown'); if (!toldOf) { assert.ok(met.length >= 4 && met.length <= 5, `the first one back after ${met.length}`); await shot('drill-see-new'); await click('#drill-unknown'); assert.strictEqual(await phase(), 'learn'); assert.match(await text('.frame-answer'), /comes back soon/); } else { await sleep(60); await key(' '); await sleep(170); await key(' '); } toldOf++; await sleep(170); await key(' '); }
  }
  assert.strictEqual(new Set(met).size, 6); { const st = await S("log.data.stats['2h']"), x = met.map(m => st[m]); assert.ok(x.every(s => s && s.alg)); assert.strictEqual(x.reduce((k, s) => k + s.oks.filter(o => !o).length, 0), 1, 'only the one not known is a miss'); }
  const kn = () => ev("!!document.getElementById('drill-known')"); let marked = '';
  for (let i = 0; i < 60 && !marked; i++) { await see('AlgsDrill'); await sleep(60); await key(' '); await sleep(170); await key(' '); const id4 = await S('now.x.id'), ok3 = await ev("(()=>{const x=AlgsDrill.state.now.x,o=AlgsDrill.state.log.data.stats['2h'][x.id].oks.slice(-3);return o.length===3&&!o.includes(0)})()"); assert.strictEqual(await kn(), ok3, 'offered after three right'); if (ok3) { await shot('drill-known'); await click('#drill-known'); marked = id4; assert.ok(!await kn()); assert.ok(await ev(`!!cubeProfiles.algs(cubeProfiles.active().id).known[${JSON.stringify(id4)}]`)); } await sleep(170); await key(' '); }
  assert.ok(marked); console.log('learning: six algs shown first, then asked, one known after three right');
  console.log('drill page passes');
});
