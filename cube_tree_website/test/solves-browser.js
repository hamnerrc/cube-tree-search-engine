// The Solves page in headless Chrome: the list, reading a solve, the keys, deleting for good once asked, opening on Reconstruct, a long list, a narrow page.
// Not in the default run (it needs Chrome):  node test/solves-browser.js [screenshot dir]
const assert = require('assert'), N = 700;
const TITLED = "R U R' U' R' F R2 U' R' U' R U R' F'";
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const ready = () => until("document.documentElement.dataset.ready === '1'", 15000), rows = () => ev("document.querySelectorAll('.solve-row').length"), text = id => ev(`document.getElementById('${id}').textContent`);
  const key = async (k) => { await ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}))`); await sleep(120); };
  const stored = () => ev("SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY)).list().map(x=>[x.t,x.scramble,x.text,x.hand,x.method,x.title,x.result])");
  await go('index.html');
  await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.22,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  // nothing yet
  await go('solves.html'); await ready(); assert.strictEqual(await rows(), 0); assert.ok(await ev("!document.getElementById('solves-none').hidden && document.getElementById('solves-main').hidden && document.getElementById('solves-tools').hidden")); await shot('solves-none');
  // many
  await ev(`(()=>{const H=SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY)),m=['U','D','L','R','F','B'];
    for(let i=0;i<${N};i++){const s=Array.from({length:20},(_,k)=>m[(i>>(k%9)&1)*2+(k%2)*3-(k%2&&(i>>(k%9)&1)?1:0)]+["","'","2"][(i+k*7)%3]).join(' ')+(i%6?' '+m[i%6]:'')+" U"+["","'","2"][i%3]+" F"+i%2;H.save(s.replace(/F[01]$/,'F')+' R'.repeat(i%4)+' D'.repeat(i%5),"x2 // cross\\nR U R' // 1st pair",i%3?'2h':'oh',1.76e12+i*4e6,i%4?'':'Roux',{result:i%2?8+i%50/10:0})}
    H.save(${JSON.stringify(TITLED)},"R U R' U' // a <b>comment</b>\\nR' F",'2h',1.79e12,'CFOP',{title:'The best one',result:5.4});return 1})()`);
  await sleep(300); await go('solves.html'); await ready(); const all = (await stored()).length; assert.ok(all > 400, `${all} solves`);
  const first = await rows(); assert.ok(first < all && first >= 150, 'drawn in parts'); assert.strictEqual(await text('solves-count'), `${all} solves`); assert.match(await ev("document.querySelector('.solve-row').textContent"), /5\.40.*The best one/);
  if (await ev('innerWidth >= 900')) { assert.strictEqual(await text('open-title'), 'The best one'); assert.strictEqual(await ev("document.querySelectorAll('#open-text b').length"), 0); }
  assert.ok(await ev("(r=>r.offsetHeight<40&&getComputedStyle(r).display==='grid')(document.querySelector('.solve-row'))"), 'styled');
  await shot('solves');
  // the end of the list
  await ev("document.getElementById('solve-list-end').scrollIntoView()"); await until(`document.querySelectorAll('.solve-row').length > ${first}`, 5000);
  // the keys
  await ev("(()=>{const r=document.querySelector('.solve-row');r.click();r.focus();return 1})()"); if (!await ev("!document.getElementById('solve-open').hidden")) await ev("document.querySelector('.solve-row').click()");
  await key('ArrowDown'); assert.strictEqual(await ev("document.querySelector('[aria-selected]').dataset.i"), '1'); await key('End'); assert.strictEqual(await ev("+document.querySelector('[aria-selected]').dataset.i"), all - 1); await key('Home'); await key('ArrowUp'); assert.strictEqual(await ev("document.querySelector('[aria-selected]').dataset.i"), '0');
  // asked first: no leaves everything, yes takes it away for good, also after a reload and with its solve still open on Reconstruct
  const say = yes => ev(`(window.asked=[],window.confirm=t=>{asked.push(t);return ${yes}},1)`), before = await stored(), top = await ev("document.getElementById('solve-list').getBoundingClientRect().top");
  await say(false); await key('Backspace'); assert.deepStrictEqual(await stored(), before); assert.match(await ev('asked[0]'), /^Delete this solve\? This can't be undone/);
  await say(true); await key('Backspace'); assert.strictEqual((await stored()).length, all - 1); if (await ev('innerWidth >= 900')) assert.strictEqual(await ev("document.getElementById('solve-list').getBoundingClientRect().top"), top, 'nothing jumps');
  await ev("(document.querySelector('.solve-row').focus(),1)"); await key('Home'); await key(' '); await key('ArrowDown'); await key(' '); assert.strictEqual(await text('solves-delete'), 'Delete 2'); await say(true); await ev("document.getElementById('solves-delete').click()"); await sleep(100); assert.match(await ev('asked[0]'), /^Delete 2 solves/); assert.strictEqual((await stored()).length, all - 3);
  // a solve dated in the future, and deleted straight before the page closes
  await ev(`(SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY)).save("R U F","R U // cross",'2h',Date.now()+9e6,'CFOP',{title:'ahead'}),1)`); await sleep(300); await go('solves.html'); await ready(); assert.strictEqual((await stored()).length, all - 2);
  await say(true); await ev("(()=>{[...document.querySelectorAll('.solve-row')].find(x=>/ahead/.test(x.textContent)).click();if(document.getElementById('open-title').textContent!=='ahead')throw Error('another');document.getElementById('open-delete').click();return 1})()"); await go('solves.html'); await ready(); await sleep(300); assert.strictEqual((await stored()).length, all - 3, 'stays deleted'); assert.ok(!(await stored()).some(x => x[5] === 'ahead'));
  // opened on Reconstruct, deleted here, and Reconstruct opened again: not written down once more
  await ev("(SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY)).save("+JSON.stringify(TITLED)+",\"R U R' U'\\nR' F\",'2h',Date.now(),'CFOP',{title:'The best one',result:5.4}),1)"); await sleep(300); await go('solves.html'); await ready(); const openIt = "(()=>{const r=[...document.querySelectorAll('.solve-row')].find(x=>/The best one/.test(x.textContent));if(!r)throw Error('no row');r.click();if(document.getElementById('open-title').textContent!=='The best one')throw Error('another');return 1})()";
  await ev(openIt); await ev("document.getElementById('open-go').click()"); await sleep(500); await until("document.getElementById('solution-input') && document.getElementById('solution-input').value", 20000); await sleep(500);
  await go('solves.html'); await ready(); await ev(openIt); await say(true); await ev("document.getElementById('open-delete').click()"); await sleep(200); await go('solver.html'); await until("document.getElementById('solution-input')", 20000); await sleep(1500); await go('solves.html'); await ready(); assert.ok(!(await stored()).some(x => x[5] === 'The best one'), 'not back from Reconstruct');
  await ev("(SolveHistory.open(siteStorage,profileKey(SolveHistory.KEY)).save("+JSON.stringify(TITLED)+",\"R U R' U'\\nR' F\",'2h',Date.now()+1000,'CFOP',{title:'The best one',result:5.4}),1)"); await sleep(300); await go('solves.html'); await ready(); await ev(openIt);
  // opened on Reconstruct, with its title and result
  if (await ev("document.getElementById('solve-open').hidden")) await ev("document.querySelector('.solve-row').click()");
  await ev("document.getElementById('open-go').click()"); await sleep(500); await until("document.getElementById('solution-input') && document.getElementById('solution-input').value", 20000);
  assert.strictEqual(await ev("document.getElementById('scramble-display').textContent"), TITLED); assert.strictEqual(await ev("document.getElementById('solve-title').value"), 'The best one'); assert.strictEqual(await ev('location.search'), '');
  // no sideways scroll on a phone, and the solve stands under its row
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 1, mobile: true }); await go('solves.html'); await ready();
  await ev("document.querySelectorAll('.solve-row')[2].click()"); await sleep(150); assert.ok(await ev("document.documentElement.scrollWidth <= innerWidth"), 'sideways'); assert.ok(await ev("document.querySelectorAll('.solve-row')[2].nextElementSibling.id === 'solve-open'")); await shot('solves-phone');
  await ev("document.querySelectorAll('.solve-row')[2].click()"); assert.ok(await ev("document.getElementById('solve-open').hidden"));
  console.log('the Solves page works');
});
