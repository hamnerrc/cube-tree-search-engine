// Keys for moves on Reconstruct: the steps get their names by themselves, and one press back takes a name away with it.
//   node test/pad-names-browser.js [screenshot dir]
const assert = require('assert'), { MovePad } = require('../js/move-pad.js');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const CODE = { ';': 186, '/': 191, Backspace: 8, Enter: 13 }, keyOf = Object.fromEntries(Object.entries(MovePad.KEYS).map(([k, m]) => [m, k]).reverse()), value = () => ev("document.getElementById('solution-input').value");
  const hit = async (k) => { const base = { key: k, windowsVirtualKeyCode: CODE[k] || k.toUpperCase().charCodeAt(0) }, text = k.length === 1 ? k : k === 'Enter' ? '\r' : ''; await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }); };
  const turns = async (s, wait = 0) => { for (const m of s.split(' ')) { await hit(keyOf[m[1] === '2' ? m[0] : m]); if (m[1] === '2') await hit(keyOf[m[0]]); if (wait) await sleep(wait); } };
  await go('index.html'); await until("typeof normalizeCriteria === 'function'", 8000).catch(() => {}); await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full',movePad:true},answers:{speed:9,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  const open = async (scramble) => {
  await ev(`(()=>{localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white','yellow'],advanced:[],scrambles:[${JSON.stringify(scramble)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html');
  await until("document.getElementById('solution-input') && !document.getElementById('editor').nextElementSibling.hidden", 15000); await sleep(800); await ev("(e=>{e.focus();e.setSelectionRange(0,e.value.length);document.execCommand('delete');return 1})(document.getElementById('solution-input'))"); await sleep(200);
  };
  await open("B2 U F2 U F2 R2 U F2 D2 B2 R2 B U2 L2 U2 L U' F L2 R U F");
  await turns("x2 y'"); await turns("D U R D R2 B' D2 R D2"); assert.match(await value(), /^x2 y' \/\/ inspection\nD U R D R2 B' D2 R D2 $/); await turns("U' L' U L"); assert.match(await value(), /D2 \/\/ cross\nU' L' U L $/);
  // back: first the turns, then the name with the turn before it
  for (let i = 0; i < 5; i++) await hit('Backspace'); assert.match(await value(), /B' D2 R D $/); await turns('D'); assert.match(await value(), /B' D2 R D2 $/);
  for (const s of ["U' L' U L", "U L U2 L' U L U' L'", "y U2 L' U L", "y' R' U R U' R' U R", "U"]) await turns(s, 15);
  await sleep(500); const v = await value(); console.log(v); await shot('pad-names');
  assert.match(v, /\/\/ 1st pair\n[^\n]*\/\/ 2nd pair\n[^\n]*\/\/ 3rd pair\n[^\n]*\/\/ 4th pair[^\n]*\nU $/); assert.ok(!/\/\/[^\n]*\/\//.test(v));
  // Enter after a finished step
  await open("L2 D2 R2 D' R2 U R2 B2 D' L2 F2 U2 F L U R U B L' R U' F'");
  for (const s of ["L' U' L2 R' B' R", "y U' L U2 L'", "U' R U' R2 U R"]) { await turns(s); await hit('Enter'); }
  await turns("U R U R' D U2 R U R' U' R U R' D' U F U R U' R2 F' R U R U' R2 U' R U' R U R U' R' U R U R2 U' R' U2", 15); await sleep(500); const w = await value(); console.log(w); await shot('pad-names-enter');
  assert.match(w, /^L' U' L2 R' B' R \/\/ cross\ny U' L U2 L' \/\/ 1st pair\nU' R U' R2 U R \/\/ 2nd pair\nU R U R' D U2 R U R' U' R U R' D' \/\/ 3rd pair \+ 4th pair\n[^\n]*\/\/ [^\n]*(\n[^\n]*\/\/ [^\n]*)?$/);
  // the last turn taken back and done again: one name, as before
  await hit('Backspace'); const less = await value(); assert.match(less, /U' R' U $/); await turns('U'); await sleep(500); assert.strictEqual(await value(), w);
  console.log('names by themselves pass');
});
