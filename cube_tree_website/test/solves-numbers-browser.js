// Averages on the Solves page in headless Chrome: too few solves, the numbers, the pros beside them, picked solves, another method, a phone.
//   node test/solves-numbers-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const inverse = a => a.split(' ').filter(Boolean).reverse().map(t => (t.endsWith("'") ? t.slice(0, -1) : t.endsWith('2') ? t : `${t}'`)).join(' ');
const PAIRS = ["U R U' R'", "L' U' L", "U2 L U L'", "y U' R U2 R' U' R U R'", "U' U' R U R'"], OLL = "R U R' U R U2 R'", PLL = "R U R' U' R' F R2 U' R' U' R U R' F'", TURNS = ['F', "D'", 'R2', "B'", 'L', 'D2', "F'", 'R'];
const cfop = i => ['x2', [0, 1, 2, 3, 4].map(k => TURNS[(i * (k + 1) + k * 3) % 8]).filter((t, k, l) => !k || t[0] !== l[k - 1][0]).join(' '), PAIRS[i % 3], PAIRS[1], PAIRS[2], PAIRS[3], OLL, PLL];
const roux = i => [`D R F' B2 ${TURNS[i % 3]}`, "R U R' U' M' U R", "R U R' U' R' F R F'", "M' U2 M U2 M2 U"];
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const text = id => ev(`document.getElementById('${id}').innerText`), press = id => ev(`(document.getElementById('${id}').click(),1)`), cell = (k, n) => ev(`parseFloat(document.querySelector('.numbers [data-key="${k}"]').children[${n}].innerText)`);
  const add = l => ev(`(()=>{const H=SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY));for(const [s,x,m,t] of ${JSON.stringify(l.map(([lines, m], i) => [inverse(lines.join(' ')).replace(/\b[xyz]2?'?/g, x => x), lines.map((y, k) => `${y} // ${k}`).join('\n'), m, 1.79e12 + i * 1e6]))})H.save(s,x,'2h',t,m,{result:9});return 1})()`);
  const settled = (what) => until(`document.getElementById('solve-numbers').dataset.for === ${JSON.stringify(what)}`, 15000);
  await go('index.html'); await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9.22,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  await go('solves.html'); await until("document.documentElement.dataset.ready === '1'"); await add(Array.from({ length: 7 }, (_, i) => [cfop(i), 'CFOP'])); await sleep(300);
  await go('solves.html'); await until("document.querySelectorAll('.solve-row').length === 7"); await press('solves-numbers'); await settled('CFOP 2h 7'); assert.match(await text('solve-numbers'), /need 10 solves that end solved: 7 so far/); assert.ok(await ev("document.getElementById('solve-open').hidden")); await shot('numbers-few');
  await add([...Array.from({ length: 24 }, (_, i) => [cfop(i), 'CFOP']), ...Array.from({ length: 3 }, (_, i) => [roux(i), 'Roux'])]); await sleep(300); await go('solves.html'); await until("document.querySelectorAll('.solve-row').length > 20");
  await ev("(document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true})),1)"); await until("document.querySelector('.numbers')"); console.log(await text('solve-numbers')); await shot('numbers'); assert.ok(await ev("(document.getElementById('solve-list').getBoundingClientRect().right <= document.getElementById('solve-numbers').getBoundingClientRect().left)"), 'beside the list');
  // the pair is the average of four of known length, the last layer 21 moves, and the pros one step faster than 9.22 s
  assert.strictEqual(await cell('last', 1), 21); assert.ok(await cell('pair', 1) > 3.5 && await cell('pair', 1) < 6); assert.strictEqual(await ev("document.getElementById('numbers-level').selectedOptions[0].text"), 'at 7 to 8 s');
  const was = await cell('moves', 2); await ev("(()=>{const s=document.getElementById('numbers-level');s.value=1;s.dispatchEvent(new Event('change'));return 1})()"); await until("document.getElementById('numbers-level').value === '1'"); await sleep(200); assert.ok(await cell('moves', 2) < was);
  // Roux: its own parts, with the averages of the pros alone as long as there are too few
  await ev("(()=>{const s=document.getElementById('numbers-group');s.value='Roux 2h';s.dispatchEvent(new Event('change'));return 1})()"); await until("/^Roux/.test(document.getElementById('solve-numbers').dataset.for)"); assert.match(await text('solve-numbers'), /First block/); assert.match(await text('solve-numbers'), /3 so far/);
  // picked solves only; a press on a solve brings the solve back
  await ev("(()=>{const s=document.getElementById('numbers-group');s.value='CFOP 2h';s.dispatchEvent(new Event('change'));return 1})()"); await sleep(200); await ev("(document.querySelectorAll('.solve-row input')[5].click(),1)"); await until("/ 1$/.test(document.getElementById('solve-numbers').dataset.for)");
  await ev("(document.querySelectorAll('.solve-row .day')[4].click(),1)"); assert.ok(await ev("document.getElementById('solve-numbers').hidden && !document.getElementById('solve-open').hidden"));
  await ev("(document.querySelectorAll('.solve-row input')[5].click(),1)"); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true }); await sleep(300); await press('solves-numbers'); await until("!document.getElementById('solve-numbers').hidden && document.querySelector('.numbers')"); await ev('(scrollTo(0,0),1)'); await sleep(200); await shot('numbers-phone');
  assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth')); assert.ok(await ev("document.getElementById('solve-numbers').getBoundingClientRect().top < document.getElementById('solve-list').getBoundingClientRect().top"), 'above the list');
  console.log('averages pass');
});
