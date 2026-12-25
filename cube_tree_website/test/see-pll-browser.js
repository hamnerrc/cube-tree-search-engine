// The PLL told before the OLL alg, in headless Chrome: offered for OLL only, the rule the first time (not counted), right and wrong answers by keys, the three rings, the list, a phone.
//   node test/see-pll-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).textContent`), stopped = () => until("TrainFrame.state === 'stopped' && RecogDrill.state.cases.length");
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : k, text: type === 'keyDown' && k.length === 1 ? k : undefined }); };
  await go('train.html'); await ev("(()=>{localStorage.clear();const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:12,colours:['white'],knownSets:['oll','pll'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1#recognition'); await ev("TrainCases.log.pref('tries', { pll: 3 }), 1"); await go('train.html?2#set/pll'); await until("TrainFrame.state === 'stopped'"); await click('[data-drill=recognition]'); await stopped();
  await ev("TrainCases.log.pref('read', 'pll'), TrainCases.log.pref('how', 'pll'), 1"); await go('train.html?3#set/oll'); await stopped(); assert.strictEqual(await ev('RecogDrill.state.read'), 'pll'); assert.strictEqual(await text('#train-title'), 'Recognition'); await shot('pll-start');
  await key(' '); await until('RecogDrill.state.now && RecogDrill.state.now.t0'); assert.ok(await ev('RecogDrill.state.now.cued && !!document.querySelector(".pll-rule") && document.querySelectorAll(".pll-rule .swatch").length === 6')); await shot('pll-rule');
  const now = () => ev('RecogDrill.state.now'), n = k => ['right', 'swap', 'diagonal'].indexOf(k) + 1, met = new Set(); let a = await now(), counted = 0;
  // named from left to right as they are drawn
  const seen = await ev(`(async()=>{const k=document.body.appendChild(document.createElement('canvas'));k.style.cssText='position:fixed;left:0;top:0;width:360px;height:360px;z-index:99';const c=new PixelCube(k,{resolution:'smooth'});c.setFacelets(SOLVED_FACELETS);await new Promise(r=>setTimeout(r,300));
    const x={};for(let a=0;a<360;a+=3)for(let b=0;b<360;b+=3){const i=c.stickerAt(a,b,0);if(i>=0&&[18,6,0,20,8,9,2,11].includes(i)){(x[i]=x[i]||[0,0]);x[i][0]+=a;x[i][1]++}}k.remove();return JSON.stringify(Object.entries(x).map(([i,[s,n]])=>[+i,s/n]).sort((p,q)=>p[1]-q[1]))})()`);
  assert.deepStrictEqual(JSON.parse(seen).map(y => y[0]), [18, 6, 0, 20, 8, 9, 2, 11], seen);
  // the marked stickers have the colors of the rule exactly when that is the answer
  for (let i = 0; i < 75; i++) {
    a = await now(); const at = a.cues.at.map(k => a.face[k]).join(''), by = at === a.rule.right.join('') ? 'right' : at === a.rule.diagonal.join('') ? 'diagonal' : 'swap'; assert.strictEqual(by, a.right, `${a.id}`);
    const end = await ev(`(()=>{const g=applyAlgorithm(${JSON.stringify(a.face)},${JSON.stringify(a.x.alg.alg)});return g})()`); assert.ok(end.length === 54); met.add(a.right); if (!a.cued) counted++;
    await key(String(n(a.right))); await until(`RecogDrill.state.now.t0 && RecogDrill.state.now.face !== '${a.face}'`);
  }
  assert.strictEqual(met.size, 3); assert.ok(counted > 0); assert.strictEqual(await ev("Object.values(TrainCases.log.stats('pll')).reduce((s,x)=>s+x.oks.length,0)"), counted, 'the first time of each case is not counted');
  // a miss: the rule, the rings, the alg to play
  while ((await now()).cued) { a = await now(); await key(String(n(a.right))); await until(`RecogDrill.state.now.t0 && RecogDrill.state.now.face !== '${a.face}'`); }
  a = await now(); assert.ok(!(await ev('!!document.querySelector(".pll-rule")'))); await key(String(n(a.right) % 3 + 1)); assert.strictEqual((await now()).phase, 'done'); assert.ok(await ev('!!document.querySelector(".pll-rule")')); assert.match(await text('#frame-hint'), /^They will be: (no swap|one swap|diagonal)$/); await sleep(200); await shot('pll-missed');
  assert.match(await text('.session-row .session-text'), /swap|diagonal/); await key('Escape'); await stopped(); await shot('pll-list'); assert.strictEqual(await ev("document.querySelectorAll('#frame-lists .drill-list li').length > 0"), true);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 760, deviceScaleFactor: 2, mobile: true }); await ev("localStorage.setItem('x','1')"); await go('train.html?4#set/oll'); await stopped(); await click('#frame-go'); await until('RecogDrill.state.now && RecogDrill.state.now.t0'); await ev("(()=>{const l=RecogDrill.state.now;return 1})()"); await shot('pll-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  console.log(`the PLL before the alg passes (${counted} counted)`);
});
