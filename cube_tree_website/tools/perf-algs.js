// The algs page against its speed budgets, in headless Chrome: first paint < 1 s, a 500-case set
// open < 200 ms, first search result < 100 ms, no main-thread task over 50 ms. Also checks that the
// page raises no errors and that its main features work. Tasks are judged by their own CPU time
// (trace, thread time), so searches running beside this do not count; the other times are wall clock.
// usage: node tools/perf-algs.js [outdir for screenshots]      SLOW=4 throttles the CPU 4x
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..'), OUT = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-encoding': 'gzip', 'cache-control': 'max-age=600' });
  r.end(zlib.gzipSync(fs.readFileSync(f), { level: 1 }));
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${server.address().port}/`, PORT = 9333 + Math.floor(Math.random() * 400);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-chrome-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--hide-scrollbars', '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  let ws;
  for (let i = 0; i < 80 && !ws; i++) {
    try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch (e) { /* starting */ }
    if (!ws) await sleep(250);
  }
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const wait = new Map(), errors = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (x) => { const r = (await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) errors.push(r.exceptionDetails.exception?.description || x); return r.result?.value; };
  const nav = async (u, ms) => { await send('Page.navigate', { url: 'about:blank' }); await sleep(100); await send('Page.navigate', { url: BASE + u }); await sleep(ms); };
  const shot = async (name) => { if (!OUT) return; fs.mkdirSync(OUT, { recursive: true }); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.result.data, 'base64')); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__until=(f,ms=8000)=>new Promise((ok,no)=>{const t=performance.now();const s=()=>{if(f())ok(performance.now()-t);else if(performance.now()-t>ms)no(new Error('timeout: '+f));else requestAnimationFrame(s)};s()});` });
  await nav('index.html', 600);
  await ev(`cubeProfiles.create({name:'test',onboarded:true})&&1`);
  if (process.env.SLOW) await send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  const res = [], report = (what, ms, budget) => { res.push(ms <= budget); console.log(`${ms <= budget ? 'ok  ' : 'OVER'} ${what}: ${Math.round(ms)} ms (budget ${budget})`); };
  // the longest main-thread task since the last call, in thread time, and what it spent it on
  let trace = [], traceDone = null, mainTid = null;
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Tracing.dataCollected') trace.push(...m.params.value); if (m.method === 'Tracing.tracingComplete' && traceDone) traceDone(); });
  const startTrace = () => send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink.user_timing'] } });
  const longs = async (what, last = false) => {
    await new Promise((r) => { traceDone = r; send('Tracing.end'); });
    const T = trace; trace = [];
    const main = T.filter(x => x.name === 'thread_name' && x.args.name === 'CrRendererMain').map(x => `${x.pid}/${x.tid}`);
    const tasks = T.filter(x => /RunTask$/.test(x.name) && x.tdur && main.includes(`${x.pid}/${x.tid}`)).sort((a, b) => b.tdur - a.tdur);
    const t = tasks[0];
    let why = '';
    if (t) {
      const inside = T.filter(x => x.tdur && x !== t && x.pid === t.pid && x.tid === t.tid && x.ts >= t.ts && x.ts <= t.ts + t.dur && !/RunTask/.test(x.name)).sort((a, b) => b.tdur - a.tdur).slice(0, 4);
      why = inside.map(x => `${x.name}${x.args.data && x.args.data.functionName ? `:${x.args.data.functionName}` : x.args.data && x.args.data.url ? `:${path.basename(x.args.data.url).split('?')[0]}` : ''} ${(x.tdur / 1000).toFixed(0)}`).join(', ');
    }
    report(`${what}, longest task`, t ? t.tdur / 1000 : 0, 50);
    if (t && t.tdur > 25000) console.log(`       (${why}; wall ${(t.dur / 1000).toFixed(0)} ms)`);
    if (!last) await startTrace();
  };

  await startTrace();
  // a fresh Chrome loads its fonts in the first layout of any page (about 40 ms): not this page's cost
  await nav('none.html', 100); await ev(`document.body.innerHTML='<p style="font:13px system-ui">Solve <b>Algs</b> <code style="font-family:ui-monospace,Menlo">R U</code></p>'`); await sleep(400); await longs('(Chrome alone, near-empty page)');
  await nav('algs.html#oll', 1500);
  report('first contentful paint', await ev(`performance.getEntriesByName('first-contentful-paint')[0].startTime`), 1000);
  console.log(`     OLL shown at ${Math.round(await ev(`performance.getEntriesByName('algs-set-shown')[0].startTime`))} ms`);
  await longs('load'); await shot('oll');
  const click = (set, n) => ev(`(async()=>{document.querySelector('[data-set="${set}"].set-item').click();return __until(()=>{const t=[...document.querySelectorAll('#case-grid .case-tile[data-set="${set}"]')];return t.length>=${n}&&t.slice(0,8).every(x=>x.firstChild.width!==300)})})()`);
  report('open ZBLL (493 cases, all tiles)', await click('zbll', 493), 200); await sleep(700); await longs('ZBLL'); await shot('zbll');
  report('open 1LLL (first subset)', await click('1lll', 8), 200); await sleep(700); await longs('1LLL'); await shot('1lll');
  report('open ZBLS (305 cases, 3D pictures)', await click('zbls', 305), 200); await sleep(900); await longs('ZBLS'); await shot('zbls');
  report('switch to OH', await ev(`(async()=>{const a=document.querySelector('.case-time').textContent;document.querySelector('[data-hand=oh]').click();return __until(()=>{const t=document.querySelector('.case-time');return t&&t.textContent&&t.textContent!==a})})()`), 200);
  await sleep(500); await longs('OH'); await click('l5e', 200); await sleep(700); await longs('L5E'); await shot('l5e-oh');
  await ev(`document.querySelector('[data-hand="2h"]').click()`);
  const type = t => ev(`(async()=>{const i=document.getElementById('alg-search');i.focus();i.value=${JSON.stringify(t)};i.dispatchEvent(new Event('input'));return 1})()`);
  await ev(`window.__n=()=>document.querySelectorAll('#match-list .match-row').length`);
  await type('R U R'); report('first alg search (worker starts)', await ev('__until(()=>__n()>0)'), 100);
  await sleep(6000); await longs('search index');
  await type(''); await type("R U R' U R U2"); report('next alg search', await ev(`__until(()=>__n()>0&&[...document.querySelectorAll('#match-list .alg')].every(x=>x.textContent.includes("R U R' U R U2")))`), 100);
  await type("R U R' U R U2 R'"); await sleep(400);
  const solves = await ev(`document.getElementById('search-note').textContent`); console.log('     ', solves); res.push(/Solves|solves/.test(solves) && /OLL 27/.test(solves)); await shot('search');
  await type("R U R' U' R' F R2 U' R' U' R U R' F'"); await sleep(400); const t = await ev(`document.getElementById('search-note').textContent`); console.log('     ', t); res.push(/PLL T/.test(t));
  await type('zbll t'); report('case name search', await ev(`__until(()=>document.querySelectorAll('#case-grid .case-tile').length>0)`), 100); await sleep(300); await longs('search', true); await shot('names');
  await nav('algs.html?dev=1#pll/t', 1500); await shot('case'); console.log('     ', await ev(`document.getElementById('case-title').textContent+' | '+document.querySelectorAll('#alg-list li').length+' algs | '+document.getElementById('dev-note').textContent`));
  await ev(`document.querySelector('#alg-list .star').click();document.getElementById('case-close').click();1`); res.push(await ev(`document.querySelectorAll('.case-tile.has-main.known').length===1`));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true }); await nav('algs.html#coll', 1200); await shot('phone');
  if (errors.length) console.log('page errors:\n', [...new Set(errors)].join('\n '));
  const over = res.filter(x => !x).length;
  console.log(over || errors.length ? `${over} over budget or wrong, ${errors.length} errors` : 'all within budget');
  ws.close(); chrome.kill(); server.close();
  await sleep(800); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(over || errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
