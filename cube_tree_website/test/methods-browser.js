// The Methods page in headless Chrome. Not in the default run (it needs Chrome):  node test/methods-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go }) => {
  await go('methods.html'); await until("document.querySelectorAll('.method-row').length === 29"); // (no profile yet)
  assert.ok(await ev("document.getElementById('profile-chip').hidden && !document.querySelector('.method-view .btn')"));
  await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:12,method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('methods.html?1'); await until("document.querySelectorAll('.method-row').length === 29"); await shot('methods');
  const text = q => ev(`document.querySelector(${JSON.stringify(q)}).textContent`), rows = () => ev("[...document.querySelectorAll('.method-row')].map(b=>b.dataset.method)");
  assert.match(await text('.method-view h2'), /^CFOP/); const all = await rows();
  await ev("document.querySelector('[data-method=Roux]').click()"); assert.match(await text('.method-view .verdict'), /Too close to CFOP/); assert.match(await text('.method-view'), /disagree/);
  await ev("(()=>{const s=document.getElementById('method-other');s.value='ZZ-ZBLL';s.dispatchEvent(new Event('change'));return 1})()"); assert.strictEqual(await ev("document.querySelectorAll('.method-col').length"), 2);
  assert.strictEqual(await ev('location.hash'), '#Roux/ZZ-ZBLL'); await ev("document.querySelector('.method-view details summary').click()"); console.log(await text('.method-view details p')); await shot('methods-compare');
  await ev("document.querySelector('.method-view .method-col .btn').click()"); assert.strictEqual(await ev("cubeProfiles.active().answers.method['2h']"), 'Roux'); assert.strictEqual(await ev("document.querySelector('.method-row .mine').closest('.method-row').dataset.method"), 'Roux');
  await ev("(()=>{const s=document.getElementById('methods-cap');s.value='50';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()"); const few = await rows(); assert.ok(few.length < 8 && few.every(id => all.includes(id)), few.join()); console.log('up to 50 algs:', few.join(', '));
  await ev("document.querySelector('#method-report summary').click()"); await until("document.querySelectorAll('#report-body h2').length > 4"); await ev("document.getElementById('method-report').scrollIntoView()"); await shot('methods-report');
  await go('methods.html?oh'); await until("document.querySelectorAll('.method-row').length > 5"); await ev("document.querySelector('[data-hand=oh]').click()"); await until("!document.getElementById('methods-hand').hidden");
  assert.match(await text('#methods-hand'), /too slow for CFOP/); assert.match(await text('#methods-intro'), /one-handed/); assert.ok(!/Faster than CFOP|Slower than CFOP/.test(await text('#methods-table').catch(() => '')));
  await ev("document.querySelector('[data-method=\"Roux-EOLR\"]').click()"); assert.match(await text('.method-view .verdict'), /Too close to CFOP/); assert.match(await text('.method-view'), /54 one-handed solves/); await shot('methods-oh');
  await ev("document.querySelector('[data-hand=\"2h\"]').click()"); await until("document.getElementById('methods-hand').hidden");
  await go('methods.html#LEOR'); await until("/^LEOR/.test((document.querySelector('.method-view h2')||{textContent:''}).textContent)");
  // up and down through the list; the alg sets of the method
  const press = k => ev(`(()=>{(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true,cancelable:true}));return document.querySelector('.method-row[aria-current=true]').dataset.method})()`), order = await rows(), at = order.indexOf('LEOR');
  assert.strictEqual(await press('ArrowDown'), order[at + 1]); assert.strictEqual(await press('ArrowDown'), order[at + 2]); assert.strictEqual(await press('ArrowUp'), order[at + 1]); assert.ok((await ev('location.hash')).startsWith(`#${order[at + 1]}`)); assert.ok(await ev("(()=>{const r=document.activeElement.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()"));
  await ev("document.querySelector('[data-method=CFOP]').click()"); assert.deepStrictEqual(await ev("[...document.querySelectorAll('.method-sets a')].map(a=>a.textContent+a.getAttribute('href'))"), ['OLLalgs.html#oll', 'PLLalgs.html#pll']);
  await go('algs.html?h'); await until("document.querySelectorAll('.case-tile').length > 20"); assert.ok(await ev("(()=>{document.getElementById('info-btn').click();return !!document.querySelector('.info-dialog[open]')})()"), 'help opens');
  console.log('methods page works');
});
