// Training a step in headless Chrome with a stand-in for the step engine: the list by score with the ending counted; plan, turn, tap which one it
// was; one that is typed; the record. Nothing is searched.
// Not in the default run (it needs Chrome):  node test/train-steps-browser.js [screenshot dir]
const assert = require('assert');
// (the scramble undone and R U R' leaves a cross at the bottom only: with an x y after it the cross ends at the side; the scores are made up)
const STAND_IN = `(() => { const Real = Worker, undo = s => s.trim().split(/\\s+/).reverse().map(t => t.endsWith("'") ? t[0] : t.endsWith('2') ? t : t + "'").join(' ');
  const T = 1.5, S = { 'x y': 1.4, '': 1.5, y: 1.55, U: 1.8 };
  window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
    postMessage({ id, type, args }) { const a = undo(args.scramble) + " R U R'", rows = Object.keys(S).map(e => ({ hold: '', moves: (a + ' ' + e).trim(), score: S[e], seconds: T, cost: 1, goal: 0 }));
      const result = type === 'solve' ? { capped: false, nodes: 0, list: rows } : type === 'prove' ? { list: [], sure: 0, through: true } : { solved: true, ...(rows.find(r => r.moves === args.moves) || { score: 2.5, seconds: 1.9 }), hold: undefined };
      setTimeout(() => this.onmessage({ data: { id, done: true, result } }), 20); }
    terminate() {} }; })()`;
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html'); await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:6,colours:['yellow'],method:{'2h':'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html#step/cross'); await until("TrainFrame.state === 'stopped'"); assert.strictEqual(await ev("document.getElementById('frame-of').textContent"), 'Cross'); await shot('train-stopped'); await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true})),1"); await until("StepsDrill.state.now && StepsDrill.state.now.done", 8000);
  const list = await ev("StepsDrill.state.now.list.map(x=>[x.moves.split(' ').pop(), +x.score.toFixed(3)])"), hold = await ev("fetch('data/train/steps.json').then(r=>r.json()).then(d=>d.flow['2h']['cross>pair1'].hold)");
  // (with the cross alone done, a turn back to the bottom may be followed by any y)
  const down = Math.min(hold[''], hold.y, hold.y2, hold["y'"]), side = Math.min(hold["z'"], hold["z' y"], hold["z' y2"], hold["z' y'"]);
  assert.deepStrictEqual(list.map(x => x[1]), [+(1.5 + down).toFixed(3), +(1.4 + side).toFixed(3)], JSON.stringify(list)); assert.strictEqual(list[1][0], 'y');   // (the ones with a turn too many are left out)
  const txt = q => ev(`(document.querySelector(${JSON.stringify(q)})||{}).textContent`), click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), hid = q => ev(`(e=>!e||e.offsetParent===null)(document.querySelector(${JSON.stringify(q)}))`);
  const key = k => ev(`(()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}));return 1})()`), past = () => ev("JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('cubetree.train'))||'')||'{\"steps\":[]}').steps");
  // plan, turn, say which one it was: no typing
  assert.match(await txt('#frame-go'), /^Start turning/); assert.ok(!await hid('#train-show') && await hid('#train-other')); assert.strictEqual(await txt('#frame-answer'), ''); await shot('train-plan');
  await key(' '); assert.match(await txt('#frame-go'), /^Done/); assert.ok(await hid('#train-show')); await sleep(700); assert.ok(+(await txt('#frame-clock')) >= 0.6, 'counts up'); assert.strictEqual(await txt('#frame-answer'), '');
  await key(' '); assert.strictEqual(await txt('.train-answer h3'), 'Which one did you do?'); assert.match(await txt('.train-answer .train-took'), /^Planned in \d+\.\d s, turned in \d\.\d\d s\. The best takes 1\.\d\d s at your speed\.$/); await shot('train-which');
  assert.strictEqual(await ev("document.querySelectorAll('.train-mine').length"), 2); await ev("document.querySelectorAll('.train-mine')[1].click()");
  assert.strictEqual(await txt('.train-answer h3'), 'Yours is as quick as the best, but harder to turn or to go on from'); assert.strictEqual(await txt('.train-row.own .n'), '2'); await shot('train-mine');
  // one record, changed when the answer is
  const counted = () => ev("(()=>{const b=document.querySelector('.session-row[data-out=try] .session-back');if(b)b.click();return !!b})()"); assert.strictEqual((await past()).length, 0); assert.ok(await counted(), 'a try until it is said to count'); let l = await past(); assert.strictEqual(l.length, 1); assert.ok(l[0].turn > 0.6 && l[0].own === 1.5 && l[0].moves.endsWith('x y'), JSON.stringify(l)); await key('1'); assert.strictEqual(await txt('.train-answer h3'), 'Yours is as good as it gets'); l = await past(); assert.ok(l.length === 1 && !l[0].moves.endsWith('y'));
  assert.match(await txt('#session-list .session-text'), /^0\.\d\d s, (the best one|\d\.\d\d s lost)$/);
  // one that is not in the list is typed
  await key(' '); await until("StepsDrill.state.now && !StepsDrill.state.now.shown && StepsDrill.state.now.done", 8000); await key(' '); await sleep(200); await key(' '); await click('#train-other summary');
  await ev("(()=>{document.getElementById('train-own').value=StepsDrill.state.now.list[0].moves+\" R R'\";document.getElementById('train-form').requestSubmit();return 1})()"); await until("document.querySelector('.train-row.own')", 5000);
  assert.match(await txt('.train-answer h3'), /^Yours is 0\.\d\d s slower than the best$/); assert.strictEqual(await txt('.train-row.own .n'), '–'); await counted(); assert.strictEqual((await past()).length, 2);
  // only looked at: no record; the clock while turning also without the inspection clock
  await key(' '); await until("StepsDrill.state.now && !StepsDrill.state.now.shown && StepsDrill.state.now.done", 8000); await click('#train-show'); assert.strictEqual(await txt('.train-answer h3'), 'Best solutions at your speed'); await key('Escape'); await click('[data-setting=clock] [data-v=off]'); await key(' ');
  await until("StepsDrill.state.now && !StepsDrill.state.now.shown && StepsDrill.state.now.done", 8000); assert.strictEqual((await past()).length, 2); assert.ok(await hid('#frame-clock')); await key(' '); assert.ok(!await hid('#frame-clock')); await sleep(200); await key(' ');
  // turned, not said which: kept all the same when the next one comes
  await key(' '); await sleep(200); await counted(); l = await past(); assert.ok(l.length === 3 && l[2].own === null && l[2].turn >= 0);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await until("StepsDrill.state.now && !StepsDrill.state.now.shown && StepsDrill.state.now.done", 8000); await key(' '); await sleep(200); await key(' '); await sleep(200); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'wider than the phone'); await shot('train-steps-phone');
  console.log('train steps pass');
});
