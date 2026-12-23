// The header fits a phone on every page. Not in the default run (it needs Chrome):  node test/header-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, send, shot, go, until, sleep }) => {
  await go('algs.html'); await ev("(()=>{const p=cubeProfiles.create({name:'Alexandra',onboarded:true,answers:{speed:12,method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  for (const width of [360, 390, 768]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 780, deviceScaleFactor: 2, mobile: true });
    for (const page of ['algs.html', 'methods.html', 'train.html', 'solver.html', 'index.html']) {
      await go(`${page}?w${width}`); await until("document.readyState === 'complete'"); await sleep(700);
      const w = await ev("[document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+1).slice(0,3).map(e=>e.tagName+'.'+e.className+'#'+e.id).join(' ')]");
      console.log(width, page, JSON.stringify(w)); if (width === 360) await shot(`phone-${page.split('.')[0]}`);
      if (w[0] > width) process.exitCode = 1;
    }
  }
  assert.ok(!process.exitCode, 'wider than the phone'); console.log('the header fits');
});
