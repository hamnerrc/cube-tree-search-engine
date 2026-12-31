// A pasted solve on Reconstruct is reviewed by itself: what cost the most in words, with its tip, above the faster ways. Real searches, about a minute.
//   node test/solve-coach-browser.js [screenshot dir]
const assert = require('assert'), SOLVES = require('./solve-coach-solves.json');
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  const setUp = speed => ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'Robin',onboarded:true,answers:{speed:${speed},colours:['white']}});cubeProfiles.signIn(p.id);return 1})()`);
  const paste = t => ev(`(()=>{const e=document.getElementById('solution-input');e.focus();const d=new DataTransfer();d.setData('text',${JSON.stringify(t)});const x=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});if(e.dispatchEvent(x))document.execCommand('insertText',false,${JSON.stringify(t)});return 1})()`);
  const reviewed = () => until("document.getElementById('suggest-title').textContent==='Review' && !document.getElementById('suggestions').classList.contains('thinking')", 240000);      // (what it says is checked here, not how soon: other searches may run beside it)
  const told = () => ev("[...document.querySelectorAll('.coach li')].map(l=>[l.dataset.what,l.innerText.replace(/\\s+/g,' ')])"), rows = () => ev("[...document.querySelectorAll('.pick.reviewed')].map(l=>l.innerText.replace(/\\s+/g,' '))"), text = () => ev("document.getElementById('solution-input').value");
  await go('index.html'); await until("typeof normalizeCriteria === 'function'", 8000).catch(() => {});
  // the example of the start page, for somebody without a profile
  await ev('localStorage.clear()'); await go('index.html'); await until("!!document.getElementById('welcome-example')"); const example = await ev("document.getElementById('welcome-example').getAttribute('href')");
  await go(example); await until("document.querySelectorAll('.coach li').length > 0", 30000); console.log('example:', await told()); await shot('coach-example'); await go('index.html');
  // the ways to paste: several at once, a link of Twizzle, a solution without its scramble
  { const all = Object.values(SOLVES).map(x => x.paste), empty = async () => { await setUp(12); await go('solver.html'); await until("document.getElementById('solution-input') && document.getElementById('solution-input').offsetWidth > 0", 15000); await sleep(1000); }, at = () => ev("document.getElementById('scramble-display').textContent"), scr = p => p.split('\n').find(l => l.split(' ').length > 15);
    await empty(); await paste(all.slice(0, 2).join('\n\n')); await sleep(800); assert.strictEqual((await at()).trim(), scr(all[0])); assert.ok(!(await text()).includes(scr(all[1]))); await ev("document.getElementById('scramble-next').click()"); await sleep(500); const other = await at(), t = await text(); assert.ok(other.trim() === scr(all[1]) && /xcross/.test(t), other + t);
    const body = all[0].split('\n').slice(3).join('\n'); await empty(); await paste(`https://alpha.twizzle.net/edit/?setup-alg=${encodeURIComponent(scr(all[0]))}&alg=${encodeURIComponent(body)}`); await sleep(800); assert.strictEqual((await at()).trim(), scr(all[0])); assert.strictEqual(await text(), body);
    await empty(); await paste(body); await until("[...document.querySelectorAll('#fix-line button')].length === 2", 10000); await ev("document.querySelectorAll('#fix-line button')[1].click()"); await until("document.getElementById('suggest-title').textContent === 'Review'", 30000); console.log('scramble by the moves:', await at()); await shot('coach-moves'); }
  for (const [name, x] of Object.entries(SOLVES)) {
    await setUp(x.speed); await go('solver.html'); await until("document.getElementById('solution-input') && document.getElementById('solution-input').offsetWidth > 0", 15000); await sleep(1200);
    await paste(x.paste); await sleep(500); await reviewed(); const t = await told(), r = await rows(); console.log(`== ${name}\n${await text()}\n-- ${t.map(l => l.join(': ')).join('\n-- ')}\n${r.join('\n')}`); await shot(`coach-${name}`);
    if (x.want) assert.deepStrictEqual(t.map(l => l[0]).slice(0, x.want.length), x.want, name); if (x.lines) assert.ok((await text()).split('\n').length >= x.lines, name); assert.ok(!r.some(l => /pseudo/.test(l)), name);
  }
});
