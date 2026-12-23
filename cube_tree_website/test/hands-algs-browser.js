// The hands settings on the algs page, in headless Chrome: one-handed with the right hand, fingertrick marks for both
// hands, M moves avoided or never done. Not in the default run (it needs Chrome):  node test/hands-algs-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go }) => {
  await go('index.html');
  await ev("(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  await go('algs.html');
  const count = (l, set) => l.join(' ').split(' ').filter(t => set.includes(t[0])).length;
  await ev("(()=>{const p=cubeProfiles.active();cubeProfiles.update(p.id,{answers:{leftHanded:false,ohHand:'right'},prefs:{never:[]}});Hand.set('oh');return 1})()");
  const first = async (id) => { await go(`algs.html?${Math.random()}#oll/${id}`); await until("!document.getElementById('case-panel').hidden && document.querySelectorAll('.alg-move').length > 1"); return ev("[...document.querySelectorAll('.alg-move')].map(l=>l.dataset.alg)"); };
  const oh = await first('oll-27'); assert.ok(count(oh.slice(0, 1), 'L') > 2, oh[0]); await shot('algs-right-hand'); console.log('OLL 27, right hand:', oh[0]);
  // (typing it finds its case; adding it says it is there)
  await ev(`(()=>{document.getElementById('own-alg').value=${JSON.stringify(oh[1])};document.getElementById('own-form').requestSubmit();return 1})()`); await until("/^Already/.test(document.getElementById('own-note').textContent)");
  await go('algs.html?s'); await until("document.querySelectorAll('.case-tile').length > 20"); await ev(`(()=>{const i=document.getElementById('alg-search');i.value=${JSON.stringify(`${oh[0]} `)};i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await until("/OLL 27/.test(document.getElementById('search-note').textContent)"); console.log(await ev("document.getElementById('search-note').textContent"));
  // fingertrick marks: none one-handed; a left-hander's are the right-hander's of the mirrored alg, sides swapped
  assert.ok(await ev("document.getElementById('fingertricks-row').hidden"));
  const marked = async (lefty) => { await ev(`(()=>{const p=cubeProfiles.active();cubeProfiles.update(p.id,{answers:{leftHanded:${lefty}},prefs:{fingertricks:true}});Hand.set('2h');return 1})()`); await first(lefty ? 'oll-26' : 'oll-27'); await until("document.querySelectorAll('.alg-move .grip').length > 0"); return ev("[...document.querySelectorAll('.alg-move')].map(l=>[l.dataset.alg,[...l.querySelectorAll('.grip')].map(g=>g.textContent+g.title.split(' ')[0]).join(' ')])"); };
  const mr = await marked(false); await shot('fingertricks'); const ml = await marked(true), flip = m => m.replace(/left|right/g, w => (w === 'left' ? 'right' : 'left')), { AlgTools } = require('../js/alg-tools.js');
  assert.deepStrictEqual(ml, mr.map(([a, m]) => [AlgTools.mirrorAlg(a), flip(m)])); console.log('fingertricks:', mr.filter(x => x[1]).slice(0, 3));
  await ev("(()=>{const p=cubeProfiles.active();cubeProfiles.update(p.id,{answers:{leftHanded:false},prefs:{fingertricks:false}});return 1})()");
  await ev("(()=>{const p=cubeProfiles.active();cubeProfiles.update(p.id,{answers:{ohHand:'left'},prefs:{avoidM:true}});Hand.set('2h');return 1})()");
  const with0 = await first('oll-57'); console.log('OLL 57 with M avoided:', with0[0]);
  await ev("(()=>{const p=cubeProfiles.active();cubeProfiles.update(p.id,{prefs:{avoidM:false,never:['M']}});return 1})()"); const no = await first('oll-57'), firstM = no.findIndex(a => a.includes('M'));
  assert.ok(firstM !== 0 && no.slice(firstM < 0 ? no.length : firstM).every(a => a.includes('M'))); assert.ok(firstM < 0 || await ev("document.querySelectorAll('.alg-move.never').length > 0")); console.log('hands and moves work on the algs page');
});
