// From tab to tab in headless Chrome: the page behind a tab the pointer rests on is ready before the press, and knows what was saved meanwhile.
//   node test/tabs-browser.js
// (connected to the browser and not to the page as the other tests are: a page that is watched directly gets no pages made ready)
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }, sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const server = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0]); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  process.once('exit', () => chrome.kill('SIGKILL')); for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(s, () => process.exit(1));
  let port = 0; for (let i = 0; i < 300 && !port; i++) { try { port = +fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { await sleep(100); } }
  const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const wait = new Map(), pages = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m.result || {}); wait.delete(m.id); return; }
    if (m.method === 'Target.attachedToTarget' && m.params.targetInfo.type === 'page') pages.push(m.params.sessionId);
    if (m.method === 'Target.detachedFromTarget') { const i = pages.indexOf(m.params.sessionId); if (i >= 0) pages.splice(i, 1); }
  });
  const send = (method, params = {}, sessionId) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const tab = (await send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.find(t => t.url === 'about:blank');
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, (await send('Target.attachToTarget', { targetId: tab.targetId, flatten: true })).sessionId);
  for (let i = 0; i < 100 && !pages.length; i++) await sleep(100);
  // the page that is shown: the others are still being made ready
  const at = async (s, expression) => { const r = await Promise.race([send('Runtime.evaluate', { expression, returnByValue: true }, s), sleep(2000).then(() => ({}))]); return r.result && r.result.value; };
  const shown = async () => { for (const s of pages) if (await at(s, 'document.prerendering === false && document.visibilityState === "visible"')) return s; return pages[0]; };
  const until = async (expression, ms = 30000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(100)) if (await at(await shown(), expression)) return; throw new Error(`timeout: ${expression}`); };
  const go = async (page) => { await send('Page.navigate', { url: base + page }, await shown()); await until(`location.pathname === '/${page}' && document.readyState === 'complete'`); };
  await go('index.html'); await at(await shown(), "(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,prefs:{look:'full'},answers:{speed:9,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  await go('algs.html'); await sleep(1000);
  const out = [];
  for (const page of ['comp.html', 'solves.html', 'algs.html']) {
    let s = await shown(); const [x, y] = await at(s, `(()=>{const r=document.querySelector('.tabs a[href^="${page}"]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, s); await sleep(3000);
    // (saved while the next page is ready already)
    await at(s, `(SiteOptions.setPref({ theme: '${page === 'solves.html' ? 'dark' : 'light'}' }), 1)`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, s); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, s);
    await until(`location.pathname === '/${page}' && document.readyState === 'complete'`); await sleep(400); s = await shown();
    out.push([page, ...(await at(s, "(()=>{const a=performance.getEntriesByType('navigation')[0].activationStart||0,p=performance.getEntriesByName('first-contentful-paint')[0];return [a>0,Math.round(Math.max(0,(p?p.startTime:0)-a)),document.documentElement.dataset.theme||'']})()"))]);
  }
  console.log(out.map(([p, r, ms, t]) => `${p}: ${r ? 'ready' : 'fresh'}, picture ${ms} ms after the press, ${t}`).join('\n'));
  assert.ok(out.filter(x => x[1]).length >= 2, 'the pages are ready before the press'); assert.strictEqual(out[1][3], 'dark'); assert.notStrictEqual(out[2][3], 'dark');
  console.log('tabs pass'); process.exit(0);
})().catch((x) => { console.log(`FAIL ${x.message}`); process.exit(1); });
