// The solving page in headless Chrome with other methods than CFOP: the menu by the scramble, a Roux solve written step by
// step, taken back, kept over a reload, one-handed and with the mirrored hand; then the CFOP variants with other last-layer sets.
// Not in the default run (it needs Chrome and searches):  node test/solve-methods-browser.js [screenshot dir]
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2], sleep = ms => new Promise(r => setTimeout(r, ms));
for (const f of ['script.js', 'facelet-cube.js', 'alg-sets.js']) Object.assign(global, require(path.join(ROOT, 'js', f)));
const SCRAMBLE = "L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2";
const F2L = ['z2 y // inspection', "U' R' F R' D L U' D // cross", "R' U R // 1st pair", "U y' R' U R // 2nd pair", "U' R U' R' U R U' R' U R U' R' // 3rd pair", "U L' U L y' U R U' R' // 4th pair"];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${server.address().port}/`, PORT = 9800 + Math.floor(Math.random() * 150), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-methods-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  let ws, code = 1, shotNow = null; const errors = [];
  try {
    for (let i = 0; i < 80 && !ws; i++) { try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch (e) { /* starting */ } if (!ws) await sleep(250); }
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    let id = 0; const wait = new Map();
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
    const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (x) => { const r = (await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || x); return r.result.value; };
    const until = async (x, ms = 30000) => { const t = Date.now(); while (!(await ev(x))) { if (Date.now() - t > ms) throw new Error(`timeout: ${x}\n${await ev("document.getElementById('suggestions').innerText")}`); await sleep(100); } };
    const shot = async (n) => { if (!OUT) return; const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `${n}.png`), Buffer.from(r.result.data, 'base64')); };
    shotNow = shot;
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.navigate', { url: `${BASE}index.html` }); await sleep(700);
    await ev("cubeProfiles.create({name:'test',onboarded:true})&&1");
    await send('Page.navigate', { url: `${BASE}solver.html` });
    const ready = "document.readyState === 'complete' && document.querySelectorAll('#suggestions .pick').length > 0";
    await until(ready); // the page's own first scramble is searched
    await ev(`(()=>{const t=document.getElementById('scramble-input');t.value=${JSON.stringify(SCRAMBLE)};document.getElementById('apply-scrambles').click();return 1})()`);
    await until(`(document.getElementById('scramble-display') || { textContent: '' }).textContent.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(SCRAMBLE)}`);
    await sleep(500);
    await until(ready);
    const val = "document.getElementById('solution-input').value", solve = "document.getElementById('solve-btn')", method = id => ev(`(()=>{const m=document.getElementById('method-select');m.value=${JSON.stringify(id)};m.dispatchEvent(new Event('change'));return m.value})()`);
    const solved = text => { const f = applyAlgorithm(SOLVED_FACELETS, `${SCRAMBLE} ${text.replace(/\/\/.*/g, '').replace(/\s+/g, ' ')}`.trim()); return [0, 1, 2, 3, 4, 5].every(k => new Set(f.slice(9 * k, 9 * k + 9)).size === 1); };
    // the whole solve, each step the first suggestion
    const whole = async (id, what, ms = 240000) => {
      assert.strictEqual(await method(id), id);
      await ev("(()=>{const t=document.getElementById('solution-input');t.value='';t.dispatchEvent(new Event('input'));return 1})()"); await sleep(300);
      const t = Date.now(); await ev(`(${solve}.click(),1)`); await until(`${solve}.textContent === 'Write the solve'`, ms);
      const text = await ev(val);
      console.log(`${what} (${((Date.now() - t) / 1000).toFixed(0)} s, ${await ev("document.getElementById('move-count').textContent")})\n    ${text.replace(/\n/g, '\n    ')}`);
      assert.ok(solved(text), `${what}: not solved`);
      return text;
    };
    const begunByHand = async () => {
    // a first step begun by hand, with moves no suggestion starts with: the rest of it is offered, and taken it finishes the step
    for (const [id, begun, name] of [['Roux', 'x2 y U2 r', 'first block'], ['ZZ-EOLine-ZBLL', 'x2 U2 R', 'eoline'], ['Petrus', 'x2 U2 r', '2x2x2'], ['YruRU', "z' U2 r", 'cpline']]) {
      await method(id); await ev(`(()=>{const t=document.getElementById('solution-input');t.focus();t.value=${JSON.stringify(`${begun} `)};t.selectionStart=t.selectionEnd=t.value.length;t.dispatchEvent(new Event('input'));return 1})()`);
      await until("[...document.querySelectorAll('#picks .pick')].length > 0 && !document.querySelector('#suggestions [aria-busy=true]')", 60000); await sleep(1500);
      await shot(`typed-${id}`); await ev("(document.querySelector('#picks .pick').click(),1)"); await sleep(300);
      const text = (await ev(val)).trim(); console.log(`  ${id}: ${text.replace(/\n/g, ' / ')}`); assert.ok(text.replace(/\/\/.*/g, '').replace(/\s+/g, ' ').startsWith(begun) && text.toLowerCase().includes(`// ${name}`), `${id}: ${text}`);
    }
    };
    if (process.argv[3] === 'typed') { await begunByHand(); assert.deepStrictEqual(errors, []); code = 0; } else {
    await method('Roux');
    await until("document.querySelectorAll('#picks .pick').length > 0", 60000); await shot('roux-start');
    const roux = await whole('Roux', 'Roux'); await shot('roux-solved');
    assert.ok(/\/\/ first block/.test(roux) && /\/\/ second square\n/.test(roux) && /\/\/ second pair/.test(roux) && /\/\/ cmll/.test(roux));
    assert.strictEqual((await ev("document.querySelectorAll('#editor-gutter .step-no').length")), roux.split('\n').filter(l => /\/\//.test(l) && !/inspection/.test(l)).length);
    // undo takes back a step; a reload keeps the method and the text
    await ev("(document.getElementById('undo-btn').click(),1)"); await sleep(300);
    const undone = await ev(val); assert.ok(roux.startsWith(undone) && undone.length < roux.length, 'undo');
    await send('Page.reload'); await sleep(800); await until("document.readyState === 'complete' && !!document.getElementById('method-select').value");
    await until(`${val} === ${JSON.stringify(undone)}`); assert.strictEqual(await ev("document.getElementById('method-select').value"), 'Roux');
    await until("document.querySelectorAll('#picks .pick').length > 0", 60000);
    // CFOP with the sets of a variant: the pairs by the usual searches, then the variant's algs
    const typed = async (id, lines) => { await method(id); await ev(`(()=>{const t=document.getElementById('solution-input');t.focus();t.value=${JSON.stringify(lines.join('\n') + '\n')};t.dispatchEvent(new Event('input'));return 1})()`); await until("document.querySelectorAll('#picks .pick').length > 0 && !!document.querySelector('#suggestions a[href^=\"algs.html#\"]')", 60000); };
    for (const [id, set] of [['CFOP-4LLL', 'eoll|ocll'], ['CFOP-OLLCP', 'ollcp'], ['CFCE', 'cll']]) {
      await typed(id, F2L);
      const first = await ev("document.querySelector('#picks .pick').innerText"); console.log(`  ${id}: ${first.replace(/\s+/g, ' ')}`); assert.ok(new RegExp(`// (${set})`).test(first), `${id}: ${first}`);
      await ev(`(${solve}.click(),1)`); await until(`${solve}.textContent === 'Write the solve'`); assert.ok(solved(await ev(val)), `${id}: ${await ev(val)}`); await shot(`solve-${id}`);
    }
    await begunByHand();
    // one-handed
    await ev("(document.querySelector('[data-hand=oh]').click(),1)"); await sleep(500);
    await whole('ZZ-OCLL', 'ZZ, one-handed'); await shot('zz-oh');
    // each method has its own text on a scramble
    const zz = await ev(val);
    await method('CFOP'); await sleep(500); assert.ok(/\/\/ cross/.test(await ev(val)) && !(await ev(val)).includes('eocross')); await method('ZZ-OCLL'); await sleep(300); assert.strictEqual(await ev(val), zz);
    assert.deepStrictEqual(errors, []);
    console.log('the solving page writes solves with other methods'); code = 0;
    }
  } catch (e) { console.error('FAIL', e.message, errors.length ? `\npage errors: ${[...new Set(errors)].join('\n')}` : ''); if (shotNow) await shotNow('fail'); }
  if (ws) ws.close(); chrome.kill(); server.close(); await sleep(800);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(code);
})();
