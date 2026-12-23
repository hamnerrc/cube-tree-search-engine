// every page at phone width: no sideways scrolling, nothing cut off
// Not in the default run (it needs Chrome):  node test/phone-browser.js [screenshot dir]
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await go('index.html?start'); await sleep(300);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  const wide = async n => { const r = await ev("(()=>{const w=innerWidth,o=[...document.querySelectorAll('body *')].filter(e=>e.offsetParent&&!e.closest('[hidden]')&&e.getBoundingClientRect().right>w+1&&!['TEXTAREA','CANVAS'].includes(e.tagName)).slice(0,6).map(e=>e.tagName+'#'+e.id+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right));return {w,s:document.documentElement.scrollWidth,o}})()"); console.log(n, r.s); if (r.s > r.w) throw new Error(`${n} is wider than the screen: ${r.o}`); await shot('p-' + n); };
  await wide('setup');
  await ev("cubeProfiles.signIn(cubeProfiles.create({name:'test',onboarded:true,answers:{speed:60,method:{'2h':'LBL',oh:'CFOP'},colours:['white']}}).id)&&1");
  await go('solver.html'); await until("document.querySelectorAll('#picks .pick').length > 0", 90000); await wide('solve-simple');
  await ev("cubeProfiles.update(cubeProfiles.active().id,{prefs:{look:'full'}})&&1"); await go('solver.html'); await until("document.querySelectorAll('#picks .pick').length > 0", 90000); await wide('solve');
  await ev("(document.getElementById('settings-btn').click(),1)"); await sleep(200); await wide('options'); await ev("(document.getElementById('settings-close').click(),1)");
  for (const p of ['algs', 'train', 'methods']) { await go(`${p}.html`); await sleep(2500); await wide(p); }
  await go('algs.html#oll'); await sleep(1500); await ev("(document.querySelector('.case-grid button, .case-grid .case').click(),1)"); await sleep(1500); await wide('case');
});
