// Pasting a sheet of algs, and the main algs of a set in a link, in headless Chrome: names, a slip put right, undo, a paste into the search, the link with and without a profile.
//   node test/alg-paste-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const text = (id = 'paste-rows') => ev(`document.getElementById('${id}').innerText`), press = id => ev(`(document.getElementById('${id}').click(),1)`), note = () => text('paste-note');
  const mains = () => ev("cubeProfiles.algs(cubeProfiles.active().id).main"), ready = () => until("document.querySelectorAll('.paste-row').length && !/…/.test(document.getElementById('paste-note').innerText)", 60000);
  const SHEET = "PLL\nT\tR U R' U' R' F R2 U' R' U' R U R' F'\nJb: R U R' F' R U R' U' R' F R2 U R'\nUa\tM2 U M U2 M' U M2\nR' U' F' R U R' U' R' F R2 U' R' U' R U R' U R // F\nR U R' U R U2 R'\nR U F D L B R U F\nsee my page";
  await go('index.html');
  await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('algs.html#pll/t'); await until("document.querySelectorAll('.alg-move').length > 3", 30000);
  assert.ok(await ev("document.getElementById('share-algs').hidden"));
  await press('paste-open'); await until("document.querySelector('.paste-dialog[open]')"); assert.ok(await ev("document.getElementById('paste-go').disabled"));
  await ev(`(()=>{const t=document.getElementById('paste-text');t.value=${JSON.stringify(SHEET)};t.dispatchEvent(new Event('input'));return 1})()`); await shot('paste-text'); await press('paste-go'); await ready();
  const seen = await text(); console.log(await note()); console.log(seen); await shot('paste-rows');
  // the slip in the F perm is shown, the OLL finds its set, the line without a case is not lost, the words are
  const marked = await ev("[...document.querySelectorAll('.paste-row')].map(r=>[r.querySelector('.case-name').innerText,!!r.querySelector('mark'),r.querySelector('input').checked,r.querySelector('input').hidden])"); console.log(JSON.stringify(marked));
  assert.strictEqual(marked.length, 6); assert.strictEqual(marked.filter(r => r[1]).length, 1); assert.ok(/27/.test(seen)); assert.strictEqual(marked.filter(r => r[3]).length, 1); assert.ok(!/see my page/.test(seen));
  await press('paste-go'); await until("!document.getElementById('paste-back').hidden && /Undo/.test(document.getElementById('paste-back').innerText)", 30000); console.log(await note()); await shot('paste-done');
  let m = await mains(); assert.strictEqual(Object.keys(m).length, 5, JSON.stringify(m)); assert.ok(m['oll/oll-27']); assert.ok(await ev("[...document.querySelectorAll('.paste-row input:not([hidden])')].every(i=>i.disabled)"));
  // back as it was, and once more
  await press('paste-back'); await until("/Undone/.test(document.getElementById('paste-note').innerText)"); assert.deepStrictEqual(await mains(), {}); assert.deepStrictEqual(await ev("cubeProfiles.algs(cubeProfiles.active().id).own"), {});
  await until("!document.getElementById('paste-go').disabled"); await press('paste-go'); await until("/Undo/.test(document.getElementById('paste-back').innerText)", 30000); m = await mains(); assert.strictEqual(Object.keys(m).length, 5);
  // a link with them: the set's own four
  await ev("(document.querySelector('.paste-dialog .close-x').click(),navigator.clipboard.writeText=async t=>{window.copied=t},1)"); await until("!document.getElementById('share-algs').hidden"); await press('share-algs'); await until("window.copied"); const link = await ev('window.copied'); assert.ok(/#algs=1/.test(link)); console.log(`link of ${link.length} characters`);
  const hash = link.slice(link.indexOf('#'));
  // several lines pasted into the search open the same page
  await ev(`(()=>{const d=new DataTransfer();d.setData('text',${JSON.stringify(SHEET)});document.getElementById('alg-search').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));return 1})()`); await until("document.querySelector('.paste-dialog[open]')"); await ready(); assert.strictEqual(await ev("document.querySelectorAll('.paste-row').length"), 6);
  // opened by someone with another main alg for one of the cases: theirs is not selected by itself
  await ev("(()=>{const p=cubeProfiles.create({name:'friend',onboarded:true,prefs:{look:'full'},answers:{speed:20,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);cubeProfiles.setMainAlg(p.id,'pll/t',\"R2 U R2 U' R2 U' D R2 U' R2 U R2 D'\");return 1})()");
  await go('index.html'); await go(`algs.html${hash}`); await until("document.querySelector('.paste-dialog[open]')", 20000); await ready(); console.log(await text('paste-title'), '|', await note()); console.log(await text()); await shot('shared-algs');
  assert.deepStrictEqual(await ev("[...document.querySelectorAll('.paste-row')].map(r=>r.querySelector('input').checked).sort()"), [false, true, true, true]); assert.strictEqual(await ev("document.querySelectorAll('.paste-now').length"), 1); assert.ok(await ev("document.getElementById('paste-text').hidden && document.getElementById('paste-back').hidden"));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await sleep(300); await shot('shared-algs-phone'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth && document.querySelector(".paste-rows").scrollWidth <= document.querySelector(".paste-rows").clientWidth'));
  await press('paste-go'); await until("/Undo/.test(document.getElementById('paste-back').innerText)", 30000); m = await mains(); assert.strictEqual(Object.keys(m).length, 4); assert.ok(m['pll/t'][0].startsWith('R2 U R2')); await ev("(document.querySelector('.paste-dialog .close-x').click(),1)"); await sleep(400); assert.ok(!/algs=/.test(await ev('location.hash')));
  // without a profile they are shown, and nothing can be pressed; a broken link says so
  await ev("(cubeProfiles.signOut(),1)"); await go('index.html'); await go(`algs.html${hash}`); await until("document.querySelector('.paste-dialog[open]')", 20000); await ready(); assert.ok(/profile/.test(await note()), await note()); assert.ok(await ev("document.getElementById('paste-go').hidden"));
  await go('index.html'); await go('algs.html#algs=1xxxx'); await until("/no algs/.test(document.body.innerText)", 20000); await until("typeof TimeModel !== 'undefined'", 20000); await sleep(1200); assert.ok(await ev("/no algs/.test(document.body.innerText)"), 'said until something else is opened'); await until("document.querySelectorAll('.case-tile').length > 3", 20000);
  console.log('pasted and shared algs pass');
});
