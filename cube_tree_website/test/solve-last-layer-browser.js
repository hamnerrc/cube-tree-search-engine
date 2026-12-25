// The solving page in headless Chrome, on a real solve: with the F2L typed it offers the case's algs from
// the lists of the algs page, each offer solves the case on the cube, and 2H/OH changes the offers.
// Not in the default run (it needs Chrome):  node test/solve-last-layer-browser.js [screenshot dir]
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2], sleep = ms => new Promise(r => setTimeout(r, ms));
for (const f of ['script.js', 'facelet-cube.js', 'alg-sets.js']) Object.assign(global, require(path.join(ROOT, 'js', f)));
const { LastLayer: L } = require(path.join(ROOT, 'js/last-layer.js'));
const SCRAMBLE = "L2 F2 R F' U' B R' U' D' B' D2 F2 R' D2 R B2 R' L2 U2";
const F2L = ['z2 y // inspection', "U' R' F R' D L U' D // cross", "R' U R // 1st pair", "U y' R' U R // 2nd pair", "U' R U' R' U R U' R' U R U' R' // 3rd pair", "U L' U L y' U R U' R' // 4th pair"];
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
    const picks = "[...document.querySelectorAll('#suggestions .pick')].map(b=>[b.dataset.alg||b.dataset.preview.split('|').pop(),b.innerText.replace(/\\s+/g,' ')])";
    const write = async (lines) => { await ev(`(()=>{const t=document.getElementById('solution-input');t.focus();t.value=${JSON.stringify(lines.join('\n') + '\n')};t.selectionStart=t.selectionEnd=t.value.length;t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); };
    const check = async (lines, want, what) => {
      await write(lines);
      // (the last-layer panel is the one with a link to the case on the algs page)
      await until(`!!document.querySelector('#suggestions a[href^="algs.html#"]') && ${picks}.length > 0`, 30000);
      await sleep(400);
      const got = await ev(picks), cube = applyAlgorithm(applyAlgorithm(SOLVED_FACELETS, SCRAMBLE), lines.map(l => l.replace(/\/\/.*/, '')).join(' '));
      assert.ok(got.length, `${what}: nothing offered`);
      for (const [alg, text] of got) { const end = L.stageOf(applyAlgorithm(cube, alg.trim())); console.log(`  ${what}: ${text} -> ${end}`); assert.ok(want.includes(end), `${alg}: ${end}`); }
      return got.map(g => g[0].trim());
    };
    const oll = await check(F2L, ['oriented', 'epll', 'auf', 'done'], '2H OLL'); await shot('solve-oll');
    await check([...F2L, `${oll[0]} // OLL`], ['done', 'auf'], '2H PLL'); await shot('solve-pll');
    // two algs of the solver's own: both are offered, and only those
    const pllId = await ev("document.querySelector('#suggestions a[href^=\"algs.html#\"]').getAttribute('href').split('#')[1]"), listed = await ev(`AlgData.names('pll').then(async n=>{const i=n.flat().findIndex(c=>c[0]===${JSON.stringify(pllId)});return (await AlgData.whole('pll','2h'))[i].raw.slice(0,6).map(a=>a[0])})`);
    await ev(`(()=>{const p=cubeProfiles.active();cubeProfiles.setMainAlg(p.id,${JSON.stringify(pllId)},${JSON.stringify(listed[2])});cubeProfiles.setMainAlg(p.id,${JSON.stringify(pllId)},${JSON.stringify(listed[4])});return 1})()`);
    await send('Page.reload'); await sleep(500); await until(ready);
    const two = await check([...F2L, `${oll[0]} // OLL`], ['done', 'auf'], '2H PLL, two of their own'); assert.strictEqual(two.length, 2); for (const a of [listed[2], listed[4]]) assert.ok(two.some(t => t.includes(a)), a); await shot('solve-two-own');
    await ev("document.querySelector('[data-hand=oh]').click()"); await sleep(1200);
    await check(F2L, ['oriented', 'epll', 'auf', 'done'], 'OH OLL'); await check([...F2L, `${oll[0]} // OLL`], ['done', 'auf'], 'OH PLL'); await shot('solve-oh');
    // more sets known: the first one offered is the quickest to the end of the solve, and still solves
    await ev("document.querySelector('[data-hand=\"2h\"]').click()"); await ev("(OptionsDrawer.open(),document.getElementById('settings').close(),1)"); await ev("['coll','zbll','1lll'].forEach(k=>document.getElementById('ll-'+k).click())"); await sleep(800); await ev("Promise.all(['oll','pll','coll','zbll','1lll'].map(LastLayer.load)).then(()=>1)");
    await check(F2L, ['done', 'auf', 'epll', 'oriented'], 'with 1LLL'); const totals = await ev("(()=>{const c=LastLayer.LOADED,s=LastLayer.suggestions(applyAlgorithm(applyAlgorithm(SOLVED_FACELETS," + JSON.stringify(SCRAMBLE) + ")," + JSON.stringify(F2L.map(l => l.replace(/\/\/.*/, '')).join(' ')) + "),c,['coll','zbll','1lll']),o=[];for(const x of s)if(!o.some(y=>y[0]===x.setId))o.push([x.setId,x.seconds+LastLayer.restAfter(x.setId,c)]);return o})()");
    console.log(' ', totals.map(([k, t]) => `${k} ${t.toFixed(2)} s`).join(', ')); assert.ok(totals.length >= 3 && totals.every((x, i) => !i || totals[i - 1][1] <= x[1])); await shot('solve-sets');
    await ev("(document.getElementById('settings-btn').click(),document.querySelector('[data-tab=ll]').click(),1)"); await sleep(200); await shot('options-ll');
    assert.deepStrictEqual(errors, []);
    console.log('the solving page offers algs that solve the case, 2H and OH'); code = 0;
  } catch (e) { console.error('FAIL', e.message, errors.length ? `\npage errors: ${[...new Set(errors)].join('\n')}` : ''); if (shotNow) await shotNow('fail'); }
  if (ws) ws.close(); chrome.kill(); server.close(); await sleep(800);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(code);
})();
