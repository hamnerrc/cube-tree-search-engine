// A pasted solve on Reconstruct is reviewed by itself: what cost the most in words, with its tip, above the faster ways. Real searches, about a minute.
//   node test/solve-coach-browser.js [screenshot dir]
const assert = require('assert'), SOLVES = require('./solve-coach-solves.json');
require('./browser-page')(async ({ ev, until, shot, go, sleep }) => {
  const setUp = speed => ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'Robin',onboarded:true,answers:{speed:${speed},colours:['white']}});cubeProfiles.signIn(p.id);return 1})()`);
  const paste = t => ev(`(()=>{const e=document.getElementById('solution-input');e.focus();const d=new DataTransfer();d.setData('text',${JSON.stringify(t)});const x=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});if(e.dispatchEvent(x))document.execCommand('insertText',false,${JSON.stringify(t)});return 1})()`);
  const reviewed = () => until("document.getElementById('suggest-title').textContent==='Review' && !document.getElementById('suggestions').classList.contains('thinking')", 60000);
  const told = () => ev("[...document.querySelectorAll('.coach li')].map(l=>[l.dataset.what,l.innerText.replace(/\\s+/g,' ')])"), rows = () => ev("[...document.querySelectorAll('.pick.reviewed')].map(l=>l.innerText.replace(/\\s+/g,' '))"), text = () => ev("document.getElementById('solution-input').value");
  await go('index.html'); await until("typeof normalizeCriteria === 'function'", 8000).catch(() => {});
  for (const [name, x] of Object.entries(SOLVES)) {
    await setUp(x.speed); await go('solver.html'); await until("document.getElementById('solution-input') && document.getElementById('solution-input').offsetWidth > 0", 15000); await sleep(1200);
    await paste(x.paste); await sleep(500); await reviewed(); const t = await told(), r = await rows(); console.log(`== ${name}\n${await text()}\n-- ${t.map(l => l.join(': ')).join('\n-- ')}\n${r.join('\n')}`); await shot(`coach-${name}`);
    if (x.want) assert.deepStrictEqual(t.map(l => l[0]).slice(0, x.want.length), x.want, name); if (x.lines) assert.ok((await text()).split('\n').length >= x.lines, name); assert.ok(!r.some(l => /pseudo/.test(l)), name);
  }
});
