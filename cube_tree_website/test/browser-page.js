// A page of the site in headless Chrome, for the browser tests: browserPage(async (p) => {...})
//   p.base, p.ev(expression), p.until(expression, ms), p.shot(name), p.go(address), p.send(method, params), p.errors
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
module.exports = async function browserPage(run, out = process.argv[2]) {
  const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`, port = 9800 + Math.floor(Math.random() * 150), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  let ws, code = 1; const errors = [], p = { base, errors, sleep };
  try {
    for (let i = 0; i < 80 && !ws; i++) { try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch (e) { /* starting */ } if (!ws) await sleep(250); }
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    let id = 0; const wait = new Map();
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
    p.send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    p.ev = async (x) => { const r = (await p.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || x); return r.result.value; };
    p.until = async (x, ms = 30000) => { const t = Date.now(); while (!(await p.ev(x).catch(() => false))) { if (Date.now() - t > ms) throw new Error(`timeout: ${x}`); await sleep(80); } return Date.now() - t; };
    p.shot = async (n) => { if (!out) return; const r = await p.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, `${n}.png`), Buffer.from(r.result.data, 'base64')); };
    p.go = async (a) => { await p.send('Page.navigate', { url: base + a }); await sleep(300); await p.until("document.readyState === 'complete'"); };
    await p.send('Page.enable'); await p.send('Runtime.enable');
    await run(p);
    if (errors.length) throw new Error('page errors');
    code = 0;
  } catch (e) { console.error('FAIL', e.message, errors.length ? `\n${[...new Set(errors)].join('\n')}` : ''); if (p.shot) await p.shot('fail').catch(() => null); }
  if (ws) ws.close(); chrome.kill(); server.close(); await sleep(600);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(code);
};
