// The times of the steps from a video, in headless Chrome: opening, marks by key and by button, frame by frame, refused and replaced marks, looking and turning,
// the comments, undo, the result, another solve, a file that is no video, closing, and the layouts. The clip is made in the page: a counter, drawn 25 times
// a second. The step engine is a stand-in that finds nothing.
// Not in the default run (it needs Chrome):  node test/video-browser.js [screenshot dir]
const assert = require('assert');
const ONE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", TWO = "R U F'";
const ROUX = "x2 y2 // inspection\nM2 F' D' F' M D' U // first block\nl U' M2 F' U F R' U2 R' // second block\nU2 F R U' R' U R U2 R' U' F' // cmll\nr U M' U2 M' U L' // eo\nx' U' M' U2 M' U M2 U' // ul + ur\nM' U2 M U2 // last edges";
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; if (navigator.clipboard) navigator.clipboard.writeText = async (t) => { window.copied = t; }; })()`;
const CLIP = (w, h, seconds) => `(async () => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = ${w}; c.height = ${h};
  const draw = (n) => { g.fillStyle = n % 2 ? '#334' : '#343'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '700 ' + Math.round(Math.min(c.width, c.height) / 3) + 'px sans-serif'; g.textAlign = 'center'; g.fillText(n, c.width / 2, c.height / 2); };
  draw(0); const stream = c.captureStream(0), track = stream.getVideoTracks()[0], rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' }), parts = [];
  rec.ondataavailable = e => parts.push(e.data); rec.start();
  for (let n = 0, t0 = performance.now(); n < ${seconds * 25}; n++) { draw(n); track.requestFrame(); await new Promise(r => setTimeout(r, Math.max(1, t0 + (n + 1) * 40 - performance.now()))); }
  rec.stop(); await new Promise(r => { rec.onstop = r; });
  return new File(parts, 'solves ${w}x${h}.webm', { type: 'video/webm', lastModified: 1 }); })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  const q = s => `document.querySelector(${JSON.stringify(s)})`, click = s => ev(`${q(s)}.click()`), text = s => ev(`${q(s)}.textContent`), value = s => ev(`${q(s)}.value`), solution = () => value('#solution-input'), hidden = s => ev(`${q(s)}.hidden`), disabled = s => ev(`${q(s)}.disabled`);
  const KEY = { ' ': ['Space', 32], Enter: ['Enter', 13], Backspace: ['Backspace', 8], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39], k: ['KeyK', 75], Escape: ['Escape', 27] };
  const key = async (k, shift = false) => { const o = { key: k, code: KEY[k][0], windowsVirtualKeyCode: KEY[k][1], modifiers: shift ? 8 : 0 }, typed = { ' ': ' ', Enter: '\r', k: 'k' }[k]; await send('Input.dispatchKeyEvent', { type: 'keyDown', ...o, ...(typed ? { text: typed } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...o }); await sleep(60); };
  const type = async (id, t) => { await ev(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.focus();e.value=${JSON.stringify(t)};e.dispatchEvent(new Event('input',{bubbles:true}));e.blur();return 1})()`); await sleep(400); };
  const drop = f => ev(`(()=>{const d=new DataTransfer();d.items.add(${f});document.body.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}));return 1})()`);
  // the time of the frame on the screen, once it stands still; `to` goes there as the bar does
  const shown = async () => { const [m, s] = (await text('#video-clock')).split(':'); return m * 60 + Number(s); };
  const still = async () => { let a = -1, b = await shown(); while (a !== b) { await until("!document.getElementById('video').seeking"); await sleep(300); a = b; b = await shown(); } return b; };
  const to = async (t) => { await ev(`(()=>{const e=document.getElementById('video-scrub');e.value=${t};e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await sleep(250); return still(); };
  const rows = () => ev("[...document.querySelectorAll('#time-rows .time-row')].map(r => [...r.children].map(c => c.textContent))"), note = () => text('#video-note'), next = () => text('#video-mark span'), cube = () => text('#cube-step'), ready = () => until("!document.getElementById('video-play').disabled", 20000).then(still);
  const sideways = async (name) => { assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), `sideways: ${name}`); };
  const size = async (w, h, mobile = false) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await send('Emulation.setTouchEmulationEnabled', { enabled: mobile }); await sleep(500); };
  const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what || ''} ${a} and ${b}`), cs = x => Math.round(x * 100);
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.22,colours:['white'],method:{'2h':'Roux',oh:'Roux'}}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white','yellow'],advanced:[],scrambles:[${JSON.stringify(ONE)},${JSON.stringify(TWO)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await until("document.getElementById('scramble-pos').textContent === '1/2'"); await sleep(700);
  await size(1440, 900); const heightBefore = Math.max(900, await ev('document.documentElement.scrollHeight')), noTaller = async (what) => { const h = await ev('document.documentElement.scrollHeight'); assert.ok(h <= heightBefore, `${what}: the page is ${h} high, before ${heightBefore}`); };
  await ev(`${CLIP(640, 360, 8)}.then(f => { window.clip = f; return 1; })`); await ev(`${CLIP(360, 640, 2)}.then(f => { window.upright = f; return 1; })`);

  // closed: nothing listens
  await key(' '); await key('ArrowRight'); assert.ok(await hidden('#video-box')); assert.ok(await hidden('#video-work'));
  // the menu opens the chooser; the file comes from it
  await ev("(()=>{window.chooser=0;document.getElementById('video-file').click=()=>{window.chooser++};document.getElementById('tools').open=true;return 1})()"); await click('#video-open'); assert.strictEqual(await ev('window.chooser'), 1); assert.ok(!(await ev("document.getElementById('tools').open")));
  await ev("(()=>{const d=new DataTransfer(),f=document.getElementById('video-file');d.items.add(window.clip);f.files=d.files;f.dispatchEvent(new Event('change',{bubbles:true}));return 1})()"); await ready();
  // no solution yet: the video plays, nothing to mark, and the suggestions stay
  assert.ok(await disabled('#video-mark')); assert.match(await next(), /once a step is written/); assert.ok(!(await hidden('#suggestions')));
  near(await ev(`+${q('#video-scrub')}.max`), 8, 1.5, 'a recording that does not say its length'); await shot('video-empty'); await sideways('empty'); await noTaller('empty');

  await type('solution-input', ROUX); await until("document.querySelectorAll('#time-rows .time-row').length === 8", 5000);
  assert.ok(await hidden('#suggestions')); assert.strictEqual(await next(), 'Start of the solve'); assert.match(await cube(), /2\/\d+/); await shot('video-start'); await sideways('start');
  // frame by frame, each time one picture on
  const a = await to(1), b = (await key('ArrowRight'), await still()), c = (await key('ArrowLeft'), await still()); assert.ok(b > a && b - a < 0.15, `${a} ${b}`); assert.strictEqual(c, a);
  const d = (await key('ArrowRight', true), await still()); assert.ok(d - a > 0.15 && d - a < 1, `ten frames: ${d - a}`); await click('#video-prev10'); near(await still(), a, 0.3); await to(1);
  // the first turn cannot come before the start; marks by key and by button
  await key('Enter'); assert.match(await note(), /start of the solve comes first/); assert.strictEqual(await next(), 'Start of the solve');
  const t0 = await still(); await key(' '); assert.strictEqual(await next(), 'End of first block'); assert.match(await cube(), /^First block/i); assert.strictEqual(await note(), '');
  await key(' '); assert.match(await note(), /not after “Start of the solve” at 0:0[01]/); await to(0.5); await key(' '); assert.match(await note(), /not after/); assert.strictEqual(await next(), 'End of first block'); await shot('video-refused');
  const place = () => ev("['#solution-input', '#video-mark', '#cube-canvas', '#step-times'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().top)).join()"), where = await place();
  const t1 = await to(2); await click('#video-mark'); near(cs((await rows())[1][1]), cs(t1 - t0), 1); assert.strictEqual((await rows())[1][2], '');
  // a measured pause before the second block
  const f2 = await to(2.4); await key('Enter'); near(cs((await rows())[2][2]), cs(f2 - t1), 1); const t2 = await to(3.2); await key(' '); const two = (await rows())[2]; near(cs(two[1]), cs(t2 - t1), 1); assert.strictEqual(cs(two[2]) + cs(two[3]), cs(two[1]));
  for (const t of [4, 5, 6]) { await to(t); await key(' '); }
  assert.strictEqual(await next(), 'End of last edges'); assert.ok(await disabled('#video-write')); await shot('video-marking');
  await key('Backspace'); assert.strictEqual(await next(), 'End of UL + UR'); await key(' '); const t6 = await to(7); await key(' ');
  assert.strictEqual(await place(), where, 'nothing moves while marking'); assert.ok(await disabled('#video-mark'));
  // all of it marked: what was not measured is estimated, never below nothing, and it adds up
  let l = await rows(); const total = l[7][1]; assert.strictEqual(l.slice(1, 7).reduce((n, r) => n + cs(r[1]), 0), cs(total)); near(cs(total), cs(t6 - t0), 1);
  for (const [i, r] of l.slice(1).entries()) { for (const x of [r[2], r[3]]) assert.match(x, i !== 1 ? /^~\d+\.\d$/ : /^\d+\.\d\d$/, `${r}`); assert.match(r[4], /^\d+\.\d$/); }
  assert.match(await text('#time-note'), /estimated/); await shot('video-marked'); await sideways('marked'); await noTaller('marked');
  // a step is clicked: the video and the cube are there; its mark is set again, and refused past the next one
  await click('#time-rows [data-step="1"]'); near(await still(), t2, 0.011); assert.match(await cube(), /^Second block/i); assert.strictEqual(await next(), 'End of second block');
  await to(4.5); await key(' '); assert.match(await note(), /not before “End of CMLL.*” at 0:0[34]/); const moved = await to(3.4); await key(' '); near(cs((await rows())[2][1]), cs(moved - t1), 1); assert.strictEqual((await rows())[7][1], total);
  // K and a click on the picture play and pause
  await to(0); await key('k'); await until("!document.getElementById('video').paused", 3000); await until("document.getElementById('video').currentTime > 0.3", 5000); await click('#video'); assert.ok(await ev("document.getElementById('video').paused")); assert.ok(await still() > 0.1);
  // the comments, twice; the result
  const timed = async () => { const r = await rows(); return ROUX.split('\n').map((x, i) => (i ? `${x} (${r[i][1]})` : x)).join('\n'); };
  await click('#video-write'); await sleep(300); assert.strictEqual(await solution(), await timed()); assert.strictEqual(Number(await value('#solve-result')), Number(total)); assert.ok(await ev('document.activeElement !== document.getElementById("solution-input")'));
  assert.strictEqual((await rows())[7][1], total); await shot('video-written');
  await click('#time-rows [data-step="1"]'); await to(3.6); await key(' '); await click('#video-write'); await sleep(300); const written = await solution(); assert.strictEqual(written, await timed());
  // copied and shared with them
  await click('#copy-btn'); await sleep(200); assert.deepStrictEqual((await ev('window.copied')).match(/\(\d+\.\d\d\)/g), written.match(/\(\d+\.\d\d\)/g)); await click('#share-btn'); await until("/#share=/.test(window.copied)", 5000); assert.strictEqual(await ev("SolveShare.unpack(window.copied.slice(window.copied.indexOf('#'))).then(x => x.solves[0].text)"), written);
  // one step of undo: the page's, and the browser's; the text and the result are as before
  await type('solution-input', ROUX); await type('solve-result', ''); await click('#video-write'); await sleep(300); assert.match(await solution(), /last edges \(/); assert.ok(await value('#solve-result')); await click('#undo-btn'); await sleep(300); assert.strictEqual(await solution(), ROUX); assert.strictEqual(await value('#solve-result'), '');
  await click('#video-write'); await sleep(300); await ev("(()=>{document.getElementById('solution-input').focus();document.execCommand('undo');document.getElementById('solution-input').blur();return 1})()"); await sleep(300); assert.strictEqual(await solution(), ROUX);
  // a result that is there stays
  await type('solve-result', '9.87'); await click('#video-write'); await sleep(300); assert.strictEqual(await value('#solve-result'), '9.87');
  // a move corrected in the middle: the marks stay
  await type('solution-input', ROUX.replace('U2 F R', 'U F R')); assert.ok((await rows()).length < 8); await type('solution-input', ROUX); assert.strictEqual((await rows())[7][1], total);
  // keys in a text field are the field's; escape leaves it
  await to(1); await ev("document.getElementById('solution-input').focus()"); const at = await still(); await key('ArrowRight'); assert.strictEqual(await still(), at); await key('Escape'); await key('ArrowRight'); assert.ok(await still() > at);
  // the next solve of the session: the same video, marks of its own
  await click('#scramble-next'); await sleep(600); assert.ok(!(await hidden('#video-box'))); assert.match(await next(), /once a step is written/); await type('solution-input', "F U' // edges\nR'"); await sleep(400); await shot('video-second');
  // one-handed and with another method: the same, with the times that hand needs
  await click('.hand-switch [data-hand="oh"], .hand-switch button:last-child'); await sleep(500); for (const t of [3, 4, 5.5]) { await to(t); await key(' '); } const oh = await rows(); assert.strictEqual(oh.length, 4); near(cs(oh[3][1]), 250, 12); assert.match(oh[1][3], /^~/); assert.ok(!(await disabled('#video-write')));
  await ev(`(()=>{const e=${q('#method-select')};e.value='CFOP';e.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`); await sleep(600); await type('solution-input', "F U'\nR'"); assert.strictEqual((await rows()).slice(-1)[0][0], 'Total'); await click('#video-write'); await sleep(300); assert.match(await solution(), /R' \/\/ .+ \(\d\.\d\d\)$/); await click('#undo-btn'); await sleep(300); assert.strictEqual(await solution(), "F U'\nR'");
  await click('#scramble-prev'); await sleep(600); assert.strictEqual((await rows())[7][1], total);
  // the layouts, both ways of filming
  const layouts = [[1440, 900], [1280, 720], [1024, 768, true], [768, 1024, true], [390, 844, true]];
  const every = async (name) => { for (const [w, h, m] of layouts) { await size(w, h, m); await ev("document.querySelector('.video-stage').scrollIntoView()"); await sleep(200); await shot(`${name}-${w}`); if (w === 1440) await noTaller(name); await sideways(`${name} ${w}`); assert.deepStrictEqual(await ev("[...document.querySelectorAll('.video-controls, .playback, .zoom, .time-row, .video-work')].flatMap(b => { let p = b.closest('section, .solve-page'); if (!p.offsetWidth) p = b; const r = p.getBoundingClientRect(); return [...b.querySelectorAll('*')].filter(e => e.offsetParent && e.getBoundingClientRect().right > r.right + 1).map(e => e.id || e.className || e.textContent); })"), [], `${name} ${w}: cut off`); assert.strictEqual(await ev("[...document.querySelectorAll('.solve-page *')].filter(e => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.offsetParent && e.tagName !== 'TEXTAREA').map(e => e.id || e.className)").then(l => (l.length <= 2 ? '' : `${name} ${w}: ${l}`)), ''); } await size(1440, 900); };
  await every('video'); await drop('window.upright'); await ready(); assert.strictEqual((await rows())[7][1], total, 'times from another video stay'); assert.strictEqual(await next(), 'Start of the solve'); await every('video-upright');
  await ev("document.documentElement.dataset.theme = 'dark'"); await sleep(200); await shot('video-dark'); await ev("document.documentElement.dataset.theme = 'light'");
  // a file that is no video
  await drop("new File(['nothing'], 'notes.txt', { type: 'text/plain' })"); await until("/cannot play/.test(document.getElementById('video-note').textContent)", 5000); assert.ok(await disabled('#video-mark')); await shot('video-unplayable'); await sideways('unplayable');
  // closed: the address of the file is given back, and the page is as it was
  await drop('window.clip'); await ready(); const url = await ev("document.getElementById('video').src"); assert.match(url, /^blob:/); assert.strictEqual((await rows())[7][1], total);
  await click('#video-close'); await sleep(300); for (const s of ['#video-box', '#video-work', '#step-times']) assert.ok(await hidden(s), s); assert.ok(!(await hidden('#suggestions'))); assert.strictEqual(await ev(`fetch(${JSON.stringify(url)}).then(() => 'there', () => 'gone')`), 'gone');
  assert.match(await cube(), /^Last edges/i); const rest = await solution(); await key(' '); await key('Backspace'); assert.strictEqual(await solution(), rest); await shot('video-closed'); await sideways('closed');
  console.log('times from a video work');
});
