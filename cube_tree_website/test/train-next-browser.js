// The Trainer's first page in headless Chrome: at most five rows by seconds a solve; what each opens; space starts the first; a new solver, one with times, a phone.
//   node test/train-next-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), rows = () => ev("[...document.querySelectorAll('.next-row')].map(b=>[b.dataset.next,b.querySelector('.next-name').firstChild.textContent,b.querySelector('small').textContent,b.querySelector('.next-saves').textContent])");
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : k, text: type === 'keyDown' && k.length === 1 ? k : undefined }); };
  const ready = () => until("document.querySelectorAll('.next-row').length > 0"), sign = (sets, method = 'CFOP', speed = 12) => ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:${speed},colours:['white'],knownSets:${JSON.stringify(sets)},method:{'2h':'${method}',oh:'${method}'}}});cubeProfiles.signIn(p.id);return 1})()`);
  await go('train.html'); await sign([]); await go('train.html?1'); await ready();
  { const l = await rows(); console.log(l.map(r => r.join(' | ')).join('\n')); assert.deepStrictEqual(l.map(r => r[0]), ['worth', 'steps', 'xcross']); assert.match(l[0][3], /^0\.\d+ s a solve$/); assert.strictEqual(await ev("document.getElementById('train-title').textContent"), 'Next'); assert.ok(await ev("document.getElementById('session').hidden")); await shot('next-new'); }
  // with OLL and PLL known, nothing timed; at 12 s more algs would not pay off, at 5 s they do
  await sign(['oll', 'pll']); await go('train.html?slow'); await ready(); assert.deepStrictEqual((await rows()).map(r => r[0]), ['measure', 'xcross']);
  await sign(['oll', 'pll'], 'CFOP', 5); await go('train.html?2'); await ready(); { const l = await rows(); console.log(l.map(r => r.join(' | ')).join('\n')); assert.deepStrictEqual(l.map(r => r[0]), ['measure', 'worth', 'xcross']); assert.match(l[0][2], /78 of 78/); }
  await click('[data-next=measure]'); await until("TrainFrame.state==='running' && AlgsDrill.state.now"); assert.strictEqual(await ev("location.hash"), '#algs'); assert.strictEqual(await ev('AlgsDrill.state.cases.length'), 78); await key('Escape');
  // times: a slow PLL, one that is missed, all others as they should be; look-alikes; crosses that lose half a second; five new ZBLL cases
  await ev(`(()=>{const L=TrainCases.log,all=TrainCases.all,now=Date.now()-2*864e5;all.forEach((x,i)=>{for(let k=0;k<3;k++)L.add({now:now+i*1000+k,id:x.id,hand:'2h',how:'screen',rec:x.rec,turn:x.turn+(x.id===all[60].id?0.9:0),ok:!(x.id===all[70].id&&k===2),alg:x.alg.alg,shouldRec:x.rec,shouldTurn:x.turn});});
    for(let k=0;k<3;k++)L.look({now:now+9e5+k,id:all[65].id,hand:'2h',rec:all[65].rec+1.2,should:all[65].rec,pick:''});
    for(let i=0;i<6;i++)StepsDrill.log.addStep({t:now+i,step:'cross',hand:Hand.get(),scramble:'R U',own:2,best:1.5,plan:4,turn:2});return 1})()`);
  await ev("AlgData.names('zbll').then(n=>{cubeProfiles.setMark(cubeProfiles.active().id,n.flat().slice(0,7).map(c=>c[0]),'learning');return 1})"); await go('train.html?3'); await ready();
  { const l = await rows(); console.log(l.map(r => r.join(' | ')).join('\n')); assert.ok(l.length <= 5); assert.deepStrictEqual(l.slice(0, 2).map(r => r[0]), ['learning', 'step-cross']); assert.match(l[0][2], /5 new today/); assert.strictEqual(l[1][3], '0.50 s a solve'); assert.match(l.find(r => r[0] === 'algs')[1], /^The 2 algs/); assert.deepStrictEqual(l.map(r => r[0]).sort(), ['algs', 'learning', 'look', 'step-cross', 'worth']); const s = l.slice(1).map(r => parseFloat(r[3])); assert.deepStrictEqual(s, s.slice().sort((a, b) => b - a)); await shot('next-times'); }
  // each opens what it says, with its cases alone; what was chosen in a drill before stays
  await click('[data-next=algs]'); await until("TrainFrame.state==='running' && AlgsDrill.state.now"); { const n = await ev('AlgsDrill.state.cases.length'); assert.strictEqual(n, 2); assert.ok(await ev("!TrainCases.log.pref('cases') && !TrainCases.log.pref('scope')")); } await key('Escape');
  await go('train.html?4'); await ready(); await click('[data-next=look]'); await until("TrainFrame.state==='running' && RecogDrill.state.now"); assert.strictEqual(await ev('RecogDrill.state.cases.length'), 1); await key('Escape');
  await go('train.html?5'); await ready(); await ev("document.activeElement.blur()"); await key(' '); await until("TrainFrame.state==='running' && AlgsDrill.state.now"); assert.strictEqual(await ev("document.getElementById('frame').dataset.phase"), 'learn'); assert.strictEqual(await ev('AlgsDrill.state.cases.length'), 7); await key('Escape');
  await click('[data-drill=next]'); await ready(); assert.ok(await ev("document.querySelector('[data-next=worth]').getAttribute('href') === 'algs.html#worth'"));
  await sign([], 'Mehta-TDR'); await go('train.html?6'); await ready(); assert.deepStrictEqual((await rows()).map(r => r[0]), ['steps'], 'no order for this method');
  await sign(['oll', 'pll']); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 760, deviceScaleFactor: 2, mobile: true }); await go('train.html?7'); await ready(); await shot('next-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  // a skill not used yet: the most it could save, last; it opens the scrambles where one is close
  await go('train.html?8'); await ready(); { const l = await rows(), x = l.find(r => r[0] === 'xcross'); assert.ok(x && x === l[l.length - 1], JSON.stringify(l)); assert.match(x[3], /^up to \d\.\d s a solve$/); }
  await click('[data-next=xcross]'); await until("location.hash === '#step/xcross' && StepsDrill.log.pref('near') === true"); await ev("(()=>{for(let i=0;i<15;i++)StepsDrill.log.addStep({t:Date.now()+i,step:'xcross',hand:Hand.get(),scramble:'R U',own:2,best:1.5,near:1});return 1})()"); await go('train.html?9'); await ready(); assert.ok(!(await rows()).some(r => r[0] === 'xcross'));
  // more cross colors: in Options, what a second one could save, until there is one
  await click('#settings-btn'); await click('[data-tab=steps]'); await until("!document.getElementById('colors-worth').hidden"); assert.match(await ev("document.getElementById('colors-worth').textContent"), /up to 0\.\d s off a solve at your speed/); await shot('next-colors');
  await click('#colors-group [value=yellow]'); await until("document.getElementById('colors-worth').hidden");
  console.log('the first page of the Trainer passes');
});
