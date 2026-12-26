// A correction in the middle of a written solve: the names of the steps follow it. With real keys on Reconstruct.
//   node test/names-follow-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const value = () => ev("document.getElementById('solution-input').value"), type = async (s) => { for (const c of s) { if (c === '\n') { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', windowsVirtualKeyCode: 13 }); } else await send('Input.insertText', { text: c }); await sleep(15); } await sleep(250); };
  const at = (what, end = true) => ev(`(e=>{const i=e.value.indexOf(${JSON.stringify(what)});e.focus();const p=i+${end ? what.length : 0};e.setSelectionRange(p,p);return i})(document.getElementById('solution-input'))`), back = async (n) => { for (let i = 0; i < n; i++) { await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', windowsVirtualKeyCode: 8 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', windowsVirtualKeyCode: 8 }); await sleep(15); } await sleep(250); };
  await go('index.html'); await until("typeof normalizeCriteria === 'function'", 8000).catch(() => {}); await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  await ev(`(()=>{localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white','yellow'],advanced:[],scrambles:["L2 D2 R2 D' R2 U R2 B2 D' L2 F2 U2 F L U R U B L' R U' F'"],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('solution-input') && document.getElementById('solution-input').offsetWidth > 0", 15000); await sleep(2500);
  await ev("(e=>{e.focus();e.setSelectionRange(0,e.value.length);document.execCommand('delete');return 1})(document.getElementById('solution-input'))");
  const text = "L' U' L2 R' B' R // cross\ny U' L U2 L' // mine, slow\nU' R U' R2 U R // 2nd pair\nU R U R' D U2 R U R' U' R U R' D' // 4th pair\nU F U R U' R2 F' R U R U' R2 U' R U' R U R U' R' U R U R2 U' R' U2 // OLL (4.10)";
  await ev(`document.execCommand('insertText',false,${JSON.stringify(text)})`); await sleep(600); const v = await value(); console.log(v); await shot('names-1');
  const l = v.split('\n'); assert.match(l[0], /\/\/ cross$/); assert.match(l[1], /\/\/ mine, slow$/, 'own words stay'); assert.match(l[2], /\/\/ 2nd pair$/); assert.match(l[3], /\/\/ 3rd pair \+ 4th pair$/); assert.match(l[4], /\/\/ OLL \(4\.10\)$/, 'the caret is in it');
  // a turn taken out: nothing below is told anything new until the steps are right again, and the caret stays
  await at("U' R U' R2 U R"); await back(1); assert.strictEqual((await value()).split('\n')[2], "U' R U' R2 U  // 2nd pair"); await type('R'); assert.deepStrictEqual((await value()).split('\n').slice(0, 4), l.slice(0, 4)); assert.match((await value()).split('\n')[4], /\/\/ (?!OLL \().+ \(4\.10\)$/, 'the time stays');
  // two lines made one, and cut again
  await at("U' L U2 L' // mine, slow", true); await ev("(e=>{const a=e.value.indexOf(' // mine'),b=e.value.indexOf('\\n',a)+1;e.setSelectionRange(a,b);document.execCommand('insertText',false,' ');return 1})(document.getElementById('solution-input'))"); await sleep(400);
  const one = await value(); console.log(one); assert.match(one.split('\n')[1], /U R \/\/ 1st pair \+ 2nd pair$/);
  await at("y U' L U2 L'"); await type('\n'); const two = await value(); console.log(two); assert.match(two.split('\n')[1], /^y U' L U2 L' \/\/ 1st pair$/); assert.match(two.split('\n')[2], /U R \/\/ 2nd pair$/); await shot('names-2');
  console.log('names follow a correction');
});
