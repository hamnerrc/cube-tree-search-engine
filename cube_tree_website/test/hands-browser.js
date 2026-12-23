// Options > Hands in headless Chrome: a left-hander's whole solve, moves never done.
// (the algs page: hands-algs-browser.js) Not in the default run (it needs Chrome):  node test/hands-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js')), SCRAMBLE = "R2 U2 L D' R' F' B' R F' R F2 D2 R2 F D2 B2 D2 L F2 D2";
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9,colours:['white']}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:['xcross'],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html');
  const done = "document.getElementById('search-status').dataset.state === 'done' && document.querySelectorAll('#picks .pick').length > 1", busy = "document.getElementById('search-status').dataset.state === 'busy'";
  const picks = () => ev("[...document.querySelectorAll('#picks .pick .alg')].map(b=>b.firstChild.textContent.trim())"), count = (l, set) => l.join(' ').split(' ').filter(t => set.includes(t[0])).length;
  const open = tab => ev(`(()=>{const d=document.getElementById('settings');if(!d.open)document.getElementById('settings-btn').click();document.querySelector('[data-tab=${tab}]').click();return 1})()`), close = () => ev("document.getElementById('settings').close()");
  await until(done, 60000); const right = await picks();
  await open('hands'); await shot('options-hands'); await ev("document.getElementById('left-handed').click()"); await close(); await until(busy, 5000).catch(() => null); await until(done, 60000);
  const left = await picks(); console.log('right-handed', right, '\nleft-handed ', left); assert.notDeepStrictEqual(left, right); await shot('left-handed');
  await ev("document.getElementById('solve-btn').click()"); const ms = await until("document.getElementById('solve-btn').textContent === 'Write the solve'", 150000);
  const text = await ev("document.getElementById('solution-input').value"), moves = text.split('\n').map(l => l.split('//')[0].trim()).filter(Boolean).join(' '), end = C.applyAlgorithm(C.SOLVED_FACELETS, `${SCRAMBLE} ${moves}`);
  assert.ok([0, 1, 2, 3, 4, 5].every(f => new Set(end.slice(f * 9, f * 9 + 9)).size === 1), 'solved'); console.log(`a left-hander's solve, ${ms} ms\n${text}`);
  assert.ok(count([moves], 'Ll') > count([moves], 'Rr'), 'more left than right turns');
  // moves never done: the first step again without them
  await ev("(()=>{const t=document.getElementById('solution-input');t.value='';t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()"); await sleep(600); await until(done, 60000);
  await open('hands'); await ev("['B','D','fb','ud','S','E'].forEach(v=>{const i=document.querySelector('#never-moves input[value='+v+']');if(!i.checked)i.click()})"); await close(); await sleep(300); await until(done, 60000);
  const plain = await picks(); assert.ok(plain.length > 1 && !count(plain, 'BDfbudSE'), plain.join(' / ')); console.log('without B, D, S, E, f, b, u, d:', plain);
  console.log('hands and moves work on Solve');
});
