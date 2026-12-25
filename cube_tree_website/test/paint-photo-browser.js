// The photos of "Cube in hand" in headless Chrome: made-up photos go in as files; the cube is found, the colors are marked, corners are dragged by
// mouse, finger and keys, a wrong color is put right, two photos give the whole cube, another cube and a file that is no picture are refused.
// Not in the default run (it needs Chrome):  node test/paint-photo-browser.js [screenshot dir]
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js')), S = C.SOLVED_FACELETS, { scene, opposite, png } = require('./paint-scene.js');
const ONE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", FACE = C.applyAlgorithm(S, "R U2 F' L D2 B U' R2 F D L' B2"), OTHER = C.applyAlgorithm(S, "L' U B2 R D' F2 L U R' B D2 F");
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; })()`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paint-')), file = (name, bytes) => { const f = path.join(dir, name); fs.writeFileSync(f, bytes); return f; };
const look = { size: 62, x: 300, y: 250, light: [1.1, 0.95, 0.7], noise: 4 }, A = scene({ face: FACE, stand: 0, ...look }), B = scene({ face: FACE, stand: opposite(0), ...look, turn: [0.15, 0.1, -0.1], sides: [1, 0.8, 0.6] });
const one = file('one.png', png(A.image)), two = file('two.png', png(B.image)), other = file('other.png', png(scene({ face: OTHER, stand: 0, ...look }).image)), blank = file('blank.png', png({ width: 300, height: 200, data: new Uint8ClampedArray(240000).fill(200) })), text0 = file('no.png', 'this is no picture');
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  const q = s => `document.querySelector(${JSON.stringify(s)})`, click = s => ev(`(${q(s)}.click(),1)`), text = s => ev(`${q(s)}.textContent`), CODES = { Escape: 27, ArrowLeft: 37, ArrowRight: 39 };
  const key = async (k, more = {}) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, windowsVirtualKeyCode: CODES[k] || k.toUpperCase().charCodeAt(0), ...more }); };
  const face = () => ev("[...document.querySelectorAll('#paint .sticker')].sort((a,b)=>a.dataset.sticker-b.dataset.sticker).map(b=>b.dataset.color).join('')");
  const marks = () => ev("[...document.querySelectorAll('#paint .photo-mark')].map(g=>g.dataset.color||'-').join('')"), agree = (got, want, what) => { assert.strictEqual(got.length, want.length); [...got].forEach((c, i) => assert.ok(c === 'X' || c === want[i], `${what}: ${i} is ${c}, not ${want[i]}`)); };
  const screen = async (width, height, mobile, dark) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile }); await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile }); await ev(`(document.documentElement.dataset.theme=${JSON.stringify(dark ? 'dark' : 'light')},1)`); await sleep(120); };
  const give = async (f, input = '#paint-file') => { const r = await send('Runtime.evaluate', { expression: q(input) }); await send('DOM.setFileInputFiles', { files: [f], objectId: r.result.result.objectId }); };
  const read = () => until(`${q('#paint.with-photo')} && !${q('.photo-view')}.classList.contains('busy') && !/Looking/.test(${q('#paint-say')}.textContent)`, 90000);
  const fits = async (what) => {
    const r = await ev(`(()=>{const d=${q('#paint')},b=d.getBoundingClientRect(),x=[...d.querySelectorAll('*')].filter(e=>!e.closest('svg')&&e.getClientRects().length&&(e.getBoundingClientRect().right>b.right+0.5||e.getBoundingClientRect().left<b.left-0.5)).map(e=>e.id||e.className),s=d.querySelector('.paint-body');
      return {page:document.documentElement.scrollWidth<=innerWidth,inside:b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight,x,down:s.scrollHeight-s.clientHeight}})()`);
    console.log(what, JSON.stringify(r)); assert.ok(r.page && r.inside && !r.x.length, what); return r;
  };
  const middle = s => ev(`(()=>{const r=${q(s)}.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`), point = i => middle(`.photo-point[data-point="${i}"] .ring`);
  const start = async () => {
    await go('index.html');
    await ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:20,colours:['white']}});cubeProfiles.signIn(p.id);localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:[${JSON.stringify(ONE)}],version:CRITERIA_VERSION})));return 1})()`);
    await go('solver.html'); await until(`${q('#scramble-display')}.textContent === ${JSON.stringify(ONE)} && ${q('#suggest-note')}.textContent.length > 0`, 60000);
    await click('#paint-btn'); await until("!!document.querySelector('#paint[open]')", 60000);
  };

  // a phone: the first photo by the camera button's input
  await screen(390, 760, true); await start(); assert.ok(await ev(`!${q('#paint-camera')}.hidden && ${q('#paint-camera-file')}.getAttribute('capture') === 'environment'`));
  assert.strictEqual((await fits('empty, 390')).down, 0); await shot('photo-empty-390');
  await give(one, '#paint-camera-file'); await read(); await shot('photo-one-390'); await fits('photo, 390'); console.log(await text('#paint-say')); assert.ok(!await ev(`${q('#paint-take')}.disabled`));
  const first = await marks(); console.log(first); assert.ok([...first].filter(c => 'WYGBRO'.includes(c)).length >= 18);
  // a corner dragged away by a finger, seen larger beside it, and back
  const [x, y] = await point(0), touch = (type, a, b) => send('Input.dispatchTouchEvent', { type, touchPoints: a === undefined ? [] : [{ x: a, y: b }] });
  await touch('touchStart', x, y); await touch('touchMove', x + 20, y + 10); await touch('touchMove', x + 45, y + 25); await until(`!${q('.photo-loupe')}.hasAttribute('hidden')`); assert.ok(await ev(`${q('#paint-take')}.disabled`)); await shot('photo-drag-390'); await touch('touchMove', x, y); await touch('touchEnd'); await until(`!${q('#paint-take')}.disabled`); assert.ok(await ev(`${q('.photo-loupe')}.hasAttribute('hidden')`)); assert.strictEqual(await marks(), first);
  // Escape leads back to the six sides, nothing taken over; then again, and taken over
  await key('Escape'); await until(`!${q('#paint')}.classList.contains('with-photo')`); assert.ok(await ev(`${q('#paint')}.open`)); assert.strictEqual(await face(), [...S].map((c, i) => (i % 9 === 4 ? c : 'X')).join(''));
  await give(one); await read(); await click('#paint-take'); const half = await face(); agree(half, FACE, 'one photo'); assert.match(await text('#paint-say'), /One more photo, from the opposite corner, shows the .* sides\./); await fits('one photo taken over, 390'); await shot('photo-half-390');
  // a photo of another cube: said so; back
  await give(other); await read(); assert.match(await text('#paint-say'), /differ from those entered before/); assert.strictEqual(await text('#paint-take'), 'Use only this photo'); await shot('photo-other-390'); await click('#paint-back'); assert.strictEqual(await face(), half);
  await give(two); await read(); await shot('photo-two-390'); await click('#paint-take'); const all = await face(); agree(all, FACE, 'two photos'); console.log('after two photos not known:', [...all].filter(c => c === 'X').length); await shot('photo-all-390');
  // what is left by key, then on to the page; Undo goes back one photo
  await click('#paint-undo'); assert.strictEqual(await face(), half); await give(two); await read(); await click('#paint-take');
  for (let n = 0; n < 30 && (await face()).includes('X'); n++) await key(FACE[await ev("+document.querySelector('#paint .sticker[aria-pressed=true]').dataset.sticker")].toLowerCase());
  assert.strictEqual(await face(), FACE); await click('#paint-use'); await until("!document.querySelector('#paint[open]')", 60000); assert.strictEqual(C.applyAlgorithm(S, await text('#scramble-display')), FACE);

  // a computer: no camera button; the first photo after a cube was used starts anew; no picture, no cube
  await screen(1280, 800, false); await start(); assert.ok(await ev(`${q('#paint-camera')}.hidden`)); await shot('photo-empty-1280');
  await give(text0); await until(`/cannot be opened/.test(${q('#paint-say')}.textContent)`); assert.ok(!await ev(`${q('#paint')}.classList.contains('with-photo')`));
  await give(blank); await read(); assert.match(await text('#paint-say'), /not found by itself/); assert.ok(await ev(`${q('#paint-take')}.disabled`)); await shot('photo-lost-1280'); await click('#paint-back');
  await give(one); await read(); await fits('photo, 1280'); await shot('photo-one-1280');
  // a sticker put right by hand, by key and by press; a corner moved with the arrows and by mouse
  const [cx, cy] = await middle('.photo-cell[data-cell="8"]'), mouse = (type, a, b) => send('Input.dispatchMouseEvent', { type, x: a, y: b, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  await mouse('mousePressed', cx, cy); await mouse('mouseReleased', cx, cy); assert.ok(await ev(`${q('.photo-cell[data-cell="8"]')}.classList.contains('chosen')`)); await key('x'); assert.strictEqual((await marks())[8], 'X'); await click(`#paint-colors [data-color="${A.cells[8]}"]`); assert.strictEqual((await marks())[8], A.cells[8]);
  await ev(`(${q('.photo-point[data-point="5"]')}.focus(),1)`); const was = await point(5); await key('ArrowRight', { modifiers: 8 }); await until(`!${q('#paint-take')}.disabled`); const on = await point(5); assert.ok(on[0] > was[0] + 5); await mouse('mousePressed', ...on); await mouse('mouseMoved', on[0] - 8, on[1]); await mouse('mouseMoved', ...was); await mouse('mouseReleased', ...was); await until(`!${q('#paint-take')}.disabled`);
  await screen(1280, 800, false, true); await shot('photo-one-1280-dark'); await click('#paint-take'); agree(await face(), FACE, 'by mouse'); await shot('photo-half-1280-dark');
  for (const [w, h] of [[390, 600], [360, 640], [768, 1024], [1440, 900]]) { await screen(w, h, w < 800); await fits(`net ${w} x ${h}`); await give(two); await read(); await fits(`photo ${w} x ${h}`); await shot(`photo-${w}x${h}`); await click('#paint-back'); }
  console.log('photos fill in the cube in hand');
});
