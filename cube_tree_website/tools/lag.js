// How long every page holds up its user: opening it, then every visible control pressed once, then keys. Time to the next frame after the press
// and the longest block in the second after it. Needs Chrome:  node tools/lag.js [page ...] [--phone: a small touch screen and a processor four times slower]    (timings only mean something against another run on the same machine)
const PAGES = { solver: 'solver.html', algs: 'algs.html', zbll: 'algs.html#zbll', train: 'train.html', methods: 'methods.html' };
const want = process.argv.slice(2).filter(a => PAGES[a]), pages = want.length ? want : Object.keys(PAGES);
const KEYS = { algs: ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowDown'], zbll: ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowDown'] };
require('../test/browser-page')(async ({ ev, until, go, sleep, send }) => {
  await go('index.html'); await ev("cubeProfiles.signIn(cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white'],hands:'both',method:{'2h':'CFOP',oh:'CFOP'}}}).id)&&1");
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.LT=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>LT.push([e.startTime,e.duration]))).observe({entryTypes:['longtask']});window.confirm=()=>false;window.alert=()=>{};window.prompt=()=>null;" });
  if (process.argv.includes('--phone')) { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
  for (const p of pages) {
    const rows = [], t0 = Date.now();
    await go('index.html#x'); await go(PAGES[p]);
    if (p === 'solver') await until("document.querySelectorAll('#suggestions .pick').length > 0", 60000).catch(() => null);
    await sleep(1500);
    const load = await ev("[Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd), Math.round(Math.max(0,...LT.map(x=>x[1]))), Math.round(LT.reduce((n,x)=>n+x[1],0))]");
    const press = async (name, js) => {
      const r = await ev(`(async()=>{LT.length=0;const t=performance.now();try{${js}}catch(e){return null}await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));const f=performance.now()-t;await new Promise(r=>setTimeout(r,700));return [Math.round(f),Math.round(Math.max(0,...LT.map(x=>x[1])))]})()`).catch(() => null);
      if (r) rows.push([name, ...r]);
    };
    // (every kind of control once: lists of the same buttons by their first)
    const names = await ev("(()=>{const seen=new Set;window.ctl=[...document.querySelectorAll('main button,.toolbar button,header button,main summary,main select,[data-hand]')].filter(b=>b.offsetParent&&!b.disabled&&!/delete|remove|sign|reset|clear/i.test(b.textContent+b.title)).filter(b=>{const k=b.id||b.dataset.hand||b.className+'|'+(b.closest('[id]')||{}).id;if(seen.has(k))return false;seen.add(k);return true});return ctl.map(b=>(b.id||b.dataset.hand||b.className||b.tagName)+' \"'+(b.textContent.trim()||b.title).slice(0,18).replace(/\\s+/g,' ')+'\"')})()");
    for (let i = 0; i < names.length && Date.now() - t0 < 50000; i++) await press(names[i], `const b=ctl[${i}];if(!b.isConnected||!b.offsetParent)return null;if(b.tagName==='SELECT'){b.selectedIndex=(b.selectedIndex+1)%b.options.length;b.dispatchEvent(new Event('change',{bubbles:true}))}else b.click();`);
    for (const k of KEYS[p] || []) await press(`key ${k}`, `(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true}));`);
    rows.sort((a, b) => Math.max(b[1], b[2]) - Math.max(a[1], a[2]));
    console.log(`${p}: ready ${load[0]} ms, longest block ${load[1]} ms, all blocks ${load[2]} ms; ${rows.length} controls, slowest [next frame, longest block]:`);
    for (const [n, f, l] of rows.slice(0, 8)) console.log(`   ${String(f).padStart(5)} ${String(l).padStart(5)}  ${n}`);
  }
});
