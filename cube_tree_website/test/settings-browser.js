// Setup and Options in headless Chrome: the average switches steps on, changes made by hand survive an edit
// that keeps the level, and the removed settings are gone. Prints how long a first step takes.
// Not in the default run (it needs Chrome):  bash tools/quiet.sh node test/settings-browser.js [screenshot dir]
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2], sleep = ms => new Promise(r => setTimeout(r, ms));
const SCRAMBLE = "L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2";
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${server.address().port}/`, PORT = 9800 + Math.floor(Math.random() * 150), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-ll-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  let ws, code = 1, shotNow = null; const errors = [];
  try {
    for (let i = 0; i < 80 && !ws; i++) { try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch (e) { /* starting */ } if (!ws) await sleep(250); }
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    let id = 0; const wait = new Map();
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
    const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (x) => { const r = (await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || x); return r.result.value; };
    const until = async (x, ms = 30000) => { const t = Date.now(); while (!(await ev(x))) { if (Date.now() - t > ms) throw new Error(`timeout: ${x}\n${await ev("(document.getElementById('suggestions')||document.body).innerText")}`); await sleep(100); } };
    const shot = async (n) => { if (!OUT) return; const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `${n}.png`), Buffer.from(r.result.data, 'base64')); };
    shotNow = shot;
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.navigate', { url: `${BASE}index.html` }); await sleep(700);
    const ready = "document.readyState === 'complete' && document.querySelectorAll('#suggestions .pick').length > 0";
    // setup as a visitor fills it in, then what Options shows
    const setup = async (average) => {
      await until("document.readyState === 'complete' && !!document.querySelector('[aria-label=\"average in seconds\"]')");
      assert.ok(!/style/i.test(await ev("document.getElementById('screen').innerText")), 'no style question');
      await ev(`(()=>{const set=(l,v)=>{const i=document.querySelector('[aria-label="'+l+'"]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))};set('name','test');set('average in seconds','${average}');document.getElementById('onboard-next').click();return 1})()`);
      await until("location.pathname.endsWith('solver.html') && " + ready);
      return options();
    };
    const options = () => ev("[...document.querySelectorAll('[data-group=advanced] input, #multislot, #pair-planning')].filter(x=>x.checked).map(x=>x.id||x.value)");
    assert.deepStrictEqual(await setup(9), ['pair-planning', 'xcross']); console.log('9 s: planning, XCross');
    for (const x of ['wide-moves', 'hide-unorthodox', 'hide-awkward-algs', 'limits-body']) assert.ok(await ev(`!document.getElementById('${x}')`), x);
    await ev("document.getElementById('multislot').click()");
    const edit = async (average) => { await send('Page.navigate', { url: `${BASE}index.html?onboard=1` }); await sleep(500); return setup(average); };
    assert.deepStrictEqual(await edit(8.5), ['multislot', 'pair-planning', 'xcross']); console.log('edited to 8.5 s, same level: the multislot switched on by hand stays');
    assert.deepStrictEqual(await edit(4.8), ['multislot', 'pair-planning', 'xcross', 'xxcross', 'xxxcross', 'full_pseudo']); console.log('edited to 4.8 s: everything');
    await ev("(()=>{document.getElementById('settings').showModal();document.querySelector('#settings [data-tab=steps]').click();return 1})()"); await sleep(300); await shot('options-steps');
    // how long the first step takes with each average's steps, on the same scramble
    for (const steps of [['xcross'], ['xcross', 'xxcross', 'full_pseudo'], ['xcross', 'xxcross', 'xxxcross', 'full_pseudo']]) {
      await ev(`(()=>{const c=loadSearchCriteria();c.advanced=${JSON.stringify(steps)};c.scrambles=[${JSON.stringify(SCRAMBLE)}];localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(c));localStorage.removeItem(scopedKey(SESSION_STATE_KEY));location.reload();return 1})()`);
      await sleep(150);
      await until(ready); const first = await ev('Math.round(performance.now())');
      await until("document.getElementById('search-status').dataset.state === 'done'", 25000).catch(() => null);
      console.log(`first step with ${steps.join(', ')}: first pick by ${first} ms, finished by ${await ev("document.getElementById('search-status').dataset.state === 'done' ? Math.round(performance.now()) + ' ms' : 'more than 25 s'")}`);
    }
    assert.deepStrictEqual(errors, []);
    console.log('setup and options agree'); code = 0;
  } catch (e) { console.error('FAIL', e.message, errors.length ? `\npage errors: ${[...new Set(errors)].join('\n')}` : ''); if (shotNow) await shotNow('fail'); }
  if (ws) ws.close(); chrome.kill(); server.close(); await sleep(800);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(code);
})();
