// The arrow for the next turn and playing like hands, on the page in headless Chrome with a stand-in for the step engine. Nothing is searched.
//   node test/arrow-browser.js [screenshot dir]
const assert = require('assert');
const SCRAMBLE = "L' F R F' B U L2 D' R U2 R' B2 L2 F2 R' B2 L D2 F2 L2 F'", HOLD = 'x2 y2', FIRST = "R F' r2 D R U' D";
const STAND_IN = `(() => { const Real = Worker;
  window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
    postMessage({ id, args }) { const l = args.step === 'cross' && args.scramble.trim() === ${JSON.stringify(SCRAMBLE)} ? [[${JSON.stringify(HOLD)}, ${JSON.stringify(FIRST)}]] : [];
      setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: l.map(([hold, moves]) => ({ hold, moves, score: 1, seconds: TimeModel.seconds(moves, args.hand), cost: 1, add: 1, goal: 0 })) } } }), 30); }
    terminate() {} }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'simple'},answers:{speed:9,colours:['white'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  // what every cube of the page shows: the last arrow, the turns made
  const watch = "(()=>{const s=PixelCube.prototype.setArrow;PixelCube.prototype.setArrow=function(t=''){window.arrowNow=t||'';return s.call(this,t)};const g=CubePlayer.prototype._settle;window.lastPlayer=null;const q=CubePlayer.prototype.setSequence;CubePlayer.prototype.setSequence=function(...a){window.lastPlayer=this;return q.apply(this,a)};return 1})()";
  const arrow = () => ev('window.arrowNow'), at = () => ev('lastPlayer.pos'), space = async () => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', text: type === 'keyDown' ? ' ' : undefined, windowsVirtualKeyCode: 32 }); await sleep(450); };
  const tap = async (id) => { const { x, y } = await ev(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(450); };
  const option = async (on) => { await ev(`(()=>{OptionsDrawer.open('display');const b=document.getElementById('next-arrow');if(b.checked!==${on})b.click();document.getElementById('settings').close();document.activeElement.blur();return 1})()`); await sleep(100); };

  await go('solver.html'); await until("typeof SolverUI !== 'undefined' || document.querySelector('#picks')"); await ev(watch);
  await until("document.querySelectorAll('#picks .pick').length > 0", 8000);
  const pick = () => ev("(document.activeElement.blur(),document.querySelector('#picks .pick').click(),1)"), tokens = `${HOLD} ${FIRST}`.split(' ');
  await option(true); await pick(); await sleep(700);
  assert.strictEqual(await at(), 0, 'the cube waits before the picked step'); assert.strictEqual(await arrow(), tokens[0]); await shot('arrow-solve');
  assert.notStrictEqual(await ev('document.activeElement.id'), 'solution-input');
  await space(); assert.strictEqual(await at(), 1); assert.strictEqual(await arrow(), tokens[1]);
  await tap('cube-stage'); assert.strictEqual(await at(), 2); assert.strictEqual(await arrow(), tokens[2]); await sleep(300); await shot('arrow-solve-2');
  for (let k = 3; k <= tokens.length; k++) { await space(); assert.strictEqual(await at(), k); }
  assert.strictEqual(await arrow(), '', 'none after the last turn');
  console.log('the arrow leads through a picked step');
  // played: as long as the time shown, whatever the length of the moves, after the cube was turned to how it is held
  const time = await ev(`(async()=>{const p=lastPlayer;await p.seek(0,false);const list=p.rhythm(),want=Rhythm.total(list)+list.reduce((a,x)=>a+(x.held?x.wait+x.ms+(x.rest||0):0),0)/1000,t=performance.now();await p.play(true);return {n:list.length,want,took:(performance.now()-t)/1000,arrow:window.arrowNow}})()`);
  assert.strictEqual(time.n, tokens.length); assert.ok(Math.abs(time.took - time.want) < 0.35, JSON.stringify(time)); console.log(`played in ${time.took.toFixed(2)} s, ${time.want.toFixed(2)} s by the model`);
  await option(false); await ev("(lastPlayer.seek(0,false),1)"); assert.strictEqual(await arrow(), '', 'off: no arrow');

  await go('algs.html#pll/t'); await ev(watch); await until("document.querySelectorAll('#alg-list .alg-move').length > 0 && !!window.lastPlayer || (document.getElementById('case-next').click(), false)", 9000);
  await option(true); await ev("(document.getElementById('case-next').click(),1)"); await sleep(1300); await ev('(document.activeElement.blur(),1)');
  assert.strictEqual(await at(), 0, 'nothing plays by itself'); const toks = await ev('lastPlayer.tokens'); assert.strictEqual(await arrow(), toks[0]);
  await tap('case-stage'); assert.strictEqual(await at(), 1); await space(); assert.strictEqual(await at(), 2); assert.strictEqual(await arrow(), toks[2]); await shot('arrow-algs');
  await option(false);
  const alg = await ev("(async()=>{await Rhythm.model();const p=lastPlayer;await p.seek(0,false);const list=p.rhythm(),t=performance.now();await p.play(true);return {want:Rhythm.total(list),took:(performance.now()-t)/1000,n:list.length===p.length}})()");
  assert.ok(alg.n && Math.abs(alg.took - alg.want) < 0.35, JSON.stringify(alg)); console.log(`an alg played in ${alg.took.toFixed(2)} s, ${alg.want.toFixed(2)} s by the model`);
  console.log('arrow and rhythm pass');
});
