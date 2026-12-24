// Scrambles never hold up the page, in headless Chrome: New at once on a first and on a later visit, many in a row all different, Generate in Paste scrambles.
// Needs Chrome:  node test/scrambles-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, go, sleep }) => {
  const shown = () => ev("document.getElementById('scramble-display').textContent"), stock = () => ev("(JSON.parse(localStorage.getItem('cubetree-scrambles'))||[]).length");
  const onPage = "(()=>{window.onPage=0;const g=RandomStateScramble.scrambleTo;const o=generateRandomStateScramble;window.generateRandomStateScramble=(...a)=>{onPage++;return o(...a)};return 1})()";
  await go('index.html'); await ev("cubeProfiles.signIn(cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],hands:'2h',method:{'2h':'CFOP',oh:'CFOP'}}}).id)&&1"); await ev("localStorage.removeItem('cubetree-scrambles')");
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.length > 20", 20000); await ev(onPage);
  await until("(JSON.parse(localStorage.getItem('cubetree-scrambles'))||[]).length === 8", 60000);
  await go('solver.html'); await until("document.getElementById('scramble-display').textContent.length > 20", 20000); await ev(onPage); await sleep(300); assert.ok(await stock() >= 7);
  const seen = new Set([await shown()]);
  for (let i = 0; i < 14; i++) await ev("document.getElementById('new-scramble-btn').click()");
  await until("document.getElementById('scramble-pos').textContent.endsWith('/15')", 60000);
  seen.add(await shown());
  for (let i = 0; i < 14; i++) { await ev("document.getElementById('scramble-prev').click()"); seen.add(await shown()); }
  assert.strictEqual(seen.size, 15); for (const s of seen) assert.match(s, /^([URFDLB][2']? ?){15,24}$/, s);
  await ev("document.getElementById('scramble-edit-btn').click();document.getElementById('scramble-count').value=12;document.getElementById('generate-scrambles').click()");
  await until("new Set(document.getElementById('scramble-input').value.split('\\n')).size === 12", 60000);
  assert.strictEqual(await ev('onPage'), 0, 'made on the page');
  console.log('scrambles come from the worker, 15 in a row and 12 at once all different');
});
