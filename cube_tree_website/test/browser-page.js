// A page of the site in headless Chrome, for the browser tests: browserPage(async (p) => {...})
//   p.base, p.ev(expression), p.until(expression, ms), p.shot(name), p.go(address), p.send(method, params), p.errors
//   p.tab(): another tab, with ev, until, go, send, close;  p.net: { root: folder that is served, delay: ms, dead, fail(address) }, asked: what was asked for
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
module.exports = async function browserPage(run, out = process.argv[2]) {
  const net = { root: ROOT, delay: 0, dead: false, fail: null, asked: [] };
  const server = http.createServer(async (q, r) => { net.asked.push(q.url.slice(1)); if (net.delay) await sleep(net.delay); if (net.dead || (net.fail && net.fail(q.url.slice(1)))) { q.socket.destroy(); return; }
    const root = net.root, f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  // (a browser that is busy doesn't listen to a polite signal; it chooses its own port, so that no test ever meets the browser of another)
  process.once('exit', () => chrome.kill('SIGKILL')); for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(s, () => process.exit(1));
  let port = 0;
  let ws, code = 1; const errors = [], p = { base, errors, sleep, net };
  // a tab of the browser: o.send, o.ev, o.until, o.go
  async function connect(w, o) {
    await new Promise(r => w.addEventListener('open', r, { once: true }));
    let id = 0; const wait = new Map();
    w.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
    o.send = (method, params = {}) => new Promise(r => { wait.set(++id, r); w.send(JSON.stringify({ id, method, params })); });
    o.ev = async (x) => { const r = (await o.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || x); return r.result.value; };
    o.until = async (x, ms = 30000) => { const t = Date.now(); while (!(await o.ev(x).catch(() => false))) { if (Date.now() - t > ms) throw new Error(`timeout: ${x}`); await sleep(80); } return Date.now() - t; };
    o.go = async (a) => { await o.send('Page.navigate', { url: base + a }); await sleep(300); await o.until("document.readyState === 'complete'"); };
    await o.send('Page.enable'); await o.send('Runtime.enable');
  }
  try {
    for (let i = 0; i < 160 && !ws; i++) { try { port = port || +fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch (e) { /* starting */ } if (!ws) await sleep(250); }
    await connect(ws, p);
    p.shot = async (n) => { if (!out) return; const r = await p.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, `${n}.png`), Buffer.from(r.result.data, 'base64')); };
    p.tab = async () => {
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), o = {}, w = new WebSocket(t.webSocketDebuggerUrl);
      await connect(w, o); o.close = async () => { w.close(); await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); };
      return o;
    };
    await run(p);
    if (errors.length) throw new Error('page errors');
    code = 0;
  } catch (e) { console.error('FAIL', e.message, errors.length ? `\n${[...new Set(errors)].join('\n')}` : ''); if (p.shot) await p.shot('fail').catch(() => null); }
  if (ws) ws.close(); server.close(); chrome.kill(); for (let i = 0; i < 20 && chrome.exitCode === null && chrome.signalCode === null; i++) await sleep(100); chrome.kill('SIGKILL');
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(code);
};
