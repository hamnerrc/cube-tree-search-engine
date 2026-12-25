// sw.js in headless Chrome: what was opened is kept, a new version replaces the old one, the algs page opens
// without a connection. Not in the default run (it needs Chrome):  node test/offline-browser.js [screenshot dir]
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2], sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
let offline = false, served = 0;
const server = http.createServer((q, r) => { if (offline) { q.socket.destroy(); return; } served++; const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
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
    const ready = "document.readyState === 'complete' && [...document.querySelectorAll('.case-tile')].filter(t => /28/.test(t.textContent) && /\\d\\.\\d/.test(t.textContent)).length > 0";
    const keys = () => ev("caches.open('cubetree-1').then(c=>c.keys()).then(k=>k.map(r=>r.url.replace(location.origin+'/','')))");
    await ev("localStorage.setItem('cubetree.offline','1')");
    await ev("cubeProfiles.create({name:'test',onboarded:true})&&1");
    await send('Page.navigate', { url: `${BASE}algs.html` }); await sleep(600); await until(ready);
    await until("!!navigator.serviceWorker.controller");
    await send('Page.reload'); await sleep(600); await until(ready); await sleep(800);
    const k = await keys(); console.log(`${k.length} files kept after one visit`);
    assert.ok(k.some(x => x.startsWith('algs.html')) && k.some(x => /data\/algs\/oll\/all\.2h\.json/.test(x)) && k.some(x => x.startsWith('styles.css')), k.join('\n'));
    // a newer version of a file replaces the older one
    await ev("fetch('styles.css?v=9999').then(r=>r.text()).then(()=>1)"); await sleep(400);
    assert.deepStrictEqual((await keys()).filter(x => x.startsWith('styles.css')), ['styles.css?v=9999']);
    await send('Page.reload'); await sleep(600); await until(ready); await sleep(600);
    // no server at all: the page opens again, with its set
    offline = true;
    await send('Page.navigate', { url: `${BASE}algs.html` }); await sleep(800); await until(ready); await shot('offline');
    console.log('opens without a connection');
    offline = false; served = 0;
    await send('Page.reload'); await sleep(600); await until(ready);
    console.log(`next visit with a connection: ${served} files from the server`);
    assert.deepStrictEqual(errors, []);
    console.log('the offline cache works'); code = 0;
  } catch (e) { console.error('FAIL', e.message, errors.length ? `\npage errors: ${[...new Set(errors)].join('\n')}` : ''); if (shotNow) await shotNow('fail'); }
  if (ws) ws.close(); chrome.kill(); server.close(); await sleep(800);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(code);
})();
