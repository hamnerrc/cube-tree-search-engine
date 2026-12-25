// How long the algs page takes to answer: another set, the next case. Needs Chrome: node test/algs-speed-browser.js [screenshot dir]
require('./browser-page')(async ({ ev, until, go, sleep }) => {
  await go('algs.html');
  await ev("cubeProfiles.signIn(cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,method:{'2h':'CFOP',oh:'Roux'}}}).id)&&1");
  await go('algs.html'); await until("document.querySelectorAll('.case-tile').length > 20"); await sleep(1500);
  // from the click to the frame after the first cases are there
  const set = id => ev(`new Promise(ok=>{const g=document.getElementById('case-grid'),b=document.querySelector('.set-item[data-set="${id}"]'),old=g.querySelector('.case-tile'),t=performance.now();b.click();const look=()=>{const x=g.querySelector('.case-tile');if(x&&x!==old&&x.dataset.set==='${id}')requestAnimationFrame(()=>setTimeout(()=>ok(Math.round(performance.now()-t))));else requestAnimationFrame(look)};look()})`);
  const line = async (ids, name) => { const r = []; for (const id of ids) { r.push(`${id} ${await set(id)}`); await sleep(700); } console.log(`${name} (ms): ${r.join(', ')}`); };
  const ids = ['oll', 'coll', 'zbll', '1lll', 'ols', 'zbls', 'cmll', 'eolr'];
  await line(ids, 'set, first time'); await line(ids, 'set, again');
  await set('oll'); await sleep(600);
  // each set is found again where it was left (the browser may move it by a heading while the rest is drawn)
  await set('zbll'); await sleep(900); await ev("document.getElementById('set-scroll').scrollTop=1500"); await sleep(200); const y = await ev("document.getElementById('set-scroll').scrollTop");
  await set('oll'); await sleep(600); const top = await ev("document.getElementById('set-scroll').scrollTop"); await set('zbll'); await sleep(900); const back = await ev("document.getElementById('set-scroll').scrollTop");
  if (y < 1000 || top !== 0 || Math.abs(back - y) > 40) throw new Error(`places: left at ${y}, the other at ${top}, back at ${back}`);
  await set('oll'); await sleep(600);
  // the next case, by the arrow key: the time in the page's own code, and until the frame after it
  for (const id of ['oll', 'zbll']) {
    await set(id); await sleep(800);
    const r = await ev("(async()=>{const out=[];for(let i=0;i<60;i++){const t=performance.now();(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r));const a=performance.now()-t;await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));out.push([a,performance.now()-t])}return out})()");
    const q = (k, p) => r.map(x => x[k]).sort((a, b) => a - b)[Math.floor(p * (r.length - 1))].toFixed(0);
    console.log(`${id}, next case (ms): code ${q(0, 0.5)} (slowest ${q(0, 1)}), painted ${q(1, 0.5)} (9 of 10 under ${q(1, 0.9)}, slowest ${q(1, 1)})`);
  }
});
