// The Solve page one-handed with CFOP in headless Chrome: every step from the one-handed step engine, never the two-handed searches;
// the cross at once, longer first steps after it; a whole solve by first suggestions; its estimated time. Then two hands again.
// Needs Chrome and searches:  node test/solve-oh-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
for (const f of ['facelet-cube.js']) Object.assign(global, require(path.join(__dirname, '..', 'js', f)));
const SCRAMBLE = "L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2";
require('./browser-page')(async ({ ev, until, go, shot, sleep }) => {
  const val = () => ev("document.getElementById('solution-input').value"), time = () => ev("document.getElementById('solve-time').innerText"), picks = "document.querySelectorAll('#suggestions .pick').length > 0";
  await go('index.html'); await ev("cubeProfiles.signIn(cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,speedOh:15,colours:['white'],hands:'both',method:{'2h':'CFOP',oh:'CFOP'}}}).id)&&1");
  await go('solver.html'); await until(picks, 60000);
  await ev(`(()=>{const t=document.getElementById('scramble-input');t.value=${JSON.stringify(SCRAMBLE)};document.getElementById('apply-scrambles').click();return 1})()`); await sleep(800);
  await ev("(()=>{window.calls=[];const o=StepClient.prototype.solve;StepClient.prototype.solve=function(a,u){calls.push([a.step,a.hand,a.scramble]);return o.call(this,a,u)};document.querySelector('[data-hand=oh]').click();return 1})()");
  const t0 = Date.now(); await until("/\\/\\/ x?x?cross/.test(document.getElementById('suggestions').innerText)", 60000); console.log(`the cross one-handed after ${Date.now() - t0} ms`);
  await until("calls.length > 1", 60000);
  for (let k = 0, before = ''; k < 12; k++) {
    await until(`${picks} || document.getElementById('solve-time').classList.contains('done')`, 60000);
    if (await ev("document.getElementById('solve-time').classList.contains('done')")) break;
    await ev("document.querySelector('#suggestions .pick').click()"); await sleep(150); const now = await val(); assert.notStrictEqual(now, before); before = now;
    if (!k) assert.match(await time(), /so far/);
  }
  const text = await val(), f = applyAlgorithm(SOLVED_FACELETS, `${SCRAMBLE} ${text.replace(/\/\/.*/g, '').replace(/\s+/g, ' ')}`.trim()); assert.ok([0, 1, 2, 3, 4, 5].every(k => new Set(f.slice(9 * k, 9 * k + 9)).size === 1), text);
  const calls = await ev('calls'); assert.ok(calls.some(c => c[0] === 'xcross') && calls.some(c => c[0] === 'pair4') && calls.every(c => c[1] === 'oh'), JSON.stringify(calls));
  assert.match(await time(), /^Estimated time: \d+\.\d\d s$/); const s = parseFloat((await time()).match(/[\d.]+/)[0]); assert.ok(s > 8 && s < 25, `${s} s for a 15 s solver`); await shot('solve-oh'); console.log(`${text.split('\n').length} lines, ${await time()}`);
  // the time is the sum of its parts, and slower with a slower pace
  const parts = await ev(`(()=>{const l=${JSON.stringify(text)}.split('\\n').filter(x=>x&&!/inspection/.test(x)).map(x=>{const [m,c]=x.split(' // ');return {moves:m.trim(),label:c.trim()}});Cancel.join(l.map(x=>x.moves.split(' '))).steps.forEach((m,i)=>{l[i].moves=m.join(' ')});return SolveTime.of(l,AlgData.sets(),'oh').seconds*Pace.factor('oh')})()`); assert.ok(Math.abs(parts - s) < 0.02, `${parts} and ${s}`);
  await ev("document.querySelector('[data-hand=\"2h\"]').click()"); await sleep(400); const two = parseFloat((await time()).match(/[\d.]+/)[0]); assert.ok(two < s, `two hands ${two} s, one ${s} s`); // (nothing is searched again; the next scramble's first step may be, with two hands now)
  const of = calls[0][2], late = (await ev('calls')).filter(c => c[2].startsWith(of)); assert.ok(late.every(c => c[1] === 'oh'), JSON.stringify(late)); console.log(`the same moves with two hands: ${two} s`);
  console.log('one-handed solve passes');
});
