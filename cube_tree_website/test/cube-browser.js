// Turning the view and dragging the playback on Solve, by real mouse events in headless Chrome: what a drawn frame costs, how many are drawn, how long the page
// is held up, and how far the cube is behind the slider. The step engine is a stand-in that finds nothing.
// Not in the default run (it needs Chrome):  node test/cube-browser.js [screenshot dir] [--dpr=2] [--slow=4: a slower processor] [--report: measure only]
const assert = require('assert'), arg = (k, d) => +((process.argv.find(a => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1]), DPR = arg('dpr', 2), SLOW = arg('slow', 1), REPORT = process.argv.includes('--report');
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", SOLUTION = "x2 y2 // inspection\nM2 F' D' F' M D' U // first block\nl U' M2 F' U F R' U2 R' // second block\nU2 F R U' R' U R U2 R' U' F' // cmll\nr U M' U2 M' U L' // eo";
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; })()`;
const dir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : undefined;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: DPR, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await go('index.html');
  await ev(`(()=>{const p=cubeProfiles.create({name:'test',onboarded:true,answers:{speed:9.22,colours:['white']}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white','yellow'],advanced:[],scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));return 1})()`);
  await go('solver.html'); await sleep(500);
  await ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(SOLUTION)};e.dispatchEvent(new Event('input',{bubbles:true}));e.blur();return 1})()`); await sleep(1200);
  await shot('cube-drawn');
  // what is drawn, and when; the frames of the page; the position a solver sees against the slider's
  await ev(`(()=>{window.D={draw:[],frames:[],behind:[],long:[]};const d=PixelCube.prototype._draw;PixelCube.prototype._draw=function(){const t=performance.now();d.call(this);D.draw.push(performance.now()-t);window.theCube=this};
    for(const k of ['seek','scrub'])if(CubePlayer.prototype[k]){const s=CubePlayer.prototype[k];CubePlayer.prototype[k]=function(...a){window.thePlayer=this;return s.apply(this,a)}}
    new PerformanceObserver(l=>l.getEntries().forEach(e=>D.long.push(e.duration))).observe({entryTypes:['longtask']});
    const f=(t)=>{D.frames.push(t);const s=document.getElementById('scrub');if(window.scrubbing&&window.thePlayer)D.behind.push(Math.abs(+s.value-thePlayer.at.length-(thePlayer.glide&&!thePlayer.glide.raf?thePlayer.glide.frac:0)));requestAnimationFrame(f)};requestAnimationFrame(f);return 1})()`);
  if (SLOW > 1) await send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  const box = s => ev(`(()=>{const r=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()`), mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const drag = async (name, from, to, n = 90) => {
    await mouse('mousePressed', ...from); await ev("(()=>{for(const k in D)D[k].length=0;return 1})()"); const t = Date.now(), sent = [];
    // (as a hand does: a new place every 8 ms, whatever the page makes of it)
    for (let i = 1; i <= n; i++) { const q = i / n; sent.push(mouse('mouseMoved', from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q)); await sleep(Math.max(0, t + i * 8 - Date.now())); }
    await Promise.all(sent); const all = Date.now() - t, r = JSON.parse(await ev('JSON.stringify(D)')); await mouse('mouseReleased', ...to);
    const med = l => [...l].sort((a, b) => a - b)[l.length >> 1] || 0, sum = l => l.reduce((a, b) => a + b, 0), gaps = r.frames.slice(1).map((x, i) => x - r.frames[i]);
    console.log(`${name}: ${r.draw.length} draws of ${med(r.draw).toFixed(1)} ms (longest ${Math.max(0, ...r.draw).toFixed(1)}) in ${r.frames.length} frames; frame every ${med(gaps).toFixed(1)} ms, longest ${Math.max(0, ...gaps).toFixed(0)}; drawing takes ${(100 * sum(r.draw) / all).toFixed(0)}% of the time; ${n} moves in ${all} ms${r.behind.length ? `; the cube is ${(sum(r.behind) / r.behind.length).toFixed(1)} moves behind the slider, at most ${Math.max(...r.behind)}` : ''}`);
    return { draw: med(r.draw), draws: r.draw.length, frames: r.frames.length, behind: r.behind.length ? sum(r.behind) / r.behind.length : 0 };
  };
  const [cx, cy, cw, ch] = await box('#cube-canvas'), size = await ev("(()=>{const c=document.getElementById('cube-canvas');return c.width+' x '+c.height})()"); console.log(`picture ${size}`);
  const view = await drag('turning the view', [cx + cw * 0.3, cy + ch * 0.5], [cx + cw * 0.75, cy + ch * 0.6]); await sleep(200); await shot('cube-turned');
  await ev("(()=>{document.querySelector('#cube-stage').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));window.scrubbing=true;return 1})()");
  const [sx, sy, sw, sh] = await box('#scrub'), y = sy + sh / 2, slide = await drag('dragging the playback', [sx + sw - 6, y], [sx + 6, y]); await sleep(900);
  const at = async () => ev("[+document.getElementById('scrub').value, thePlayer.pos, thePlayer.atState === thePlayer.stateAt(thePlayer.pos), document.getElementById('cube-step').textContent]");
  let a = await at(); assert.deepStrictEqual(a.slice(0, 3), [0, 0, true], `at the start: ${a}`);
  const back = await drag('and forwards', [sx + 6, y], [sx + sw * 0.55, y]); await sleep(900); a = await at(); assert.ok(a[0] > 10 && Number.isInteger(a[0]) && a[1] === a[0] && a[2], `it stays at a whole move: ${a}`); await shot('cube-half');
  if (REPORT) return;
  // the pictures of the cases, from the top and as a cube: something is on every one in view
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  for (const set of ['oll', 'zbls', 'eolr']) {
    await go('index.html'); await go(`algs.html#${set}`); await until("document.querySelectorAll('.tile canvas, .case canvas, main canvas').length > 5", 15000); await sleep(1200); await shot(`cases-${set}`);
    const [seen, blank] = await ev("(()=>{const l=[...document.querySelectorAll('main canvas')].filter(c=>{const r=c.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<innerHeight});return [l.length,l.filter(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i])return false;return true}).length]})()");
    console.log(`${set}: ${seen} pictures in view, ${blank} blank`); assert.ok(seen > 5); assert.strictEqual(blank, 0, `${set}: blank pictures`);
  }
  assert.ok(view.draws <= view.frames + 2, 'at most one picture per frame'); assert.ok(slide.behind < 0.7 && back.behind < 0.7, 'the cube goes with the slider');
}, dir || '');
