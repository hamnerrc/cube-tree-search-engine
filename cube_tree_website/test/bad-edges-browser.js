// Bad edges in headless Chrome: edges tapped on the shown and on the hidden sides, right answers, misses with their reason, the three kinds, the session, who is offered it, a phone.
//   node test/bad-edges-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const click = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), text = q => ev(`document.querySelector(${JSON.stringify(q)}).textContent`);
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : k, text: type === 'keyDown' && k.length === 1 ? k : undefined }); };
  const sign = (method, sets = []) => ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:12,colours:['white'],knownSets:${JSON.stringify(sets)},method:{'2h':'${method}',oh:'${method}'}}});cubeProfiles.signIn(p.id);return 1})()`);
  const stopped = () => until("TrainFrame.state === 'stopped' && TrainFrame.drill.id === 'edges'"), menu = () => ev("!!document.querySelector('.drill-menu [data-drill=edges]')");
  // the middle of a sticker on the page, by the drawing itself
  await go('train.html#edges'); const spot = i => ev(`(()=>{const c=document.getElementById('frame-cube').getBoundingClientRect();let n=0,X=0,Y=0;for(let x=2;x<c.width;x+=4)for(let y=2;y<c.height;y+=4)if(CUBE().stickerAt(c.left+x,c.top+y,0)===${i}){n++;X+=x;Y+=y}return n>2?[c.left+X/n,c.top+Y/n]:null})()`);
  const tapAt = async (i) => { const p = await spot(i); assert.ok(p, `sticker ${i} is not to be seen`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); };
  const CUBE = 'window.CUBE=()=>TrainFrame.back(true);1', bad = () => ev('BadEdges.bad(EdgesDrill.state.now.face, EdgesDrill.state.now.kind)'), of = p => ev(`BadEdges.EDGES[${p}]`);
  await sign('ZZ-ZBLL'); await go('train.html?1#edges'); await stopped(); await ev(CUBE); assert.ok(await menu()); assert.strictEqual(await ev('EdgesDrill.state.kind'), 'all'); await shot('edges-start');
  await key(' '); await until('EdgesDrill.state.now && EdgesDrill.state.now.t0');
  // every place can be tapped, by its first or second sticker
  for (let p = 0; p < 12; p++) { await tapAt((await of(p))[p % 2]); assert.deepStrictEqual(await ev('EdgesDrill.state.now.picked'), [p]); await tapAt((await of(p))[(p + 1) % 2]); assert.deepStrictEqual(await ev('EdgesDrill.state.now.picked'), []); }
  await key(' '); assert.strictEqual(await ev('EdgesDrill.state.now.phase'), 'see', 'nothing tapped: not over');
  // right: the next one comes at once
  { const l = await bad(), was = await ev('EdgesDrill.state.now.face'); for (const p of l) await tapAt((await of(p))[0]); await shot('edges-see'); await key(' '); await until(`EdgesDrill.state.now.face !== '${was}'`); const a = await ev('EdgesDrill.state.answers'); assert.ok(a.length === 1 && !a[0].off && a[0].ms > 0); }
  // one missed, one that is fine
  { const l = await bad(), fine = [...Array(12).keys()].find(p => !l.includes(p)); for (const p of l.slice(1)) await tapAt((await of(p))[0]); await tapAt((await of(fine))[0]); await key(' '); assert.strictEqual(await ev('EdgesDrill.state.now.phase'), 'done'); assert.strictEqual(await text('#frame-question'), 'Missed: 1. Not bad: 1'); const w = await ev("[...document.querySelectorAll('.edges-why li')].map(x=>x.textContent)"); assert.match(w[0], /^\w+-\w+ is bad: \w+ belongs on the (side|top or bottom) and is on the \w+$/); assert.match(w[1], / is fine$/); await shot('edges-missed'); }
  await sleep(200); await key(' '); await until("EdgesDrill.state.now.phase === 'see'"); assert.strictEqual(await ev("document.querySelectorAll('.session-row').length"), 2); await key('Backspace'); assert.strictEqual(await ev('EdgesDrill.state.answers.filter(a=>a.out).length'), 1); await key('Escape'); await stopped();
  // the other kinds ask only about their edges
  for (const [k, n] of [['blocks', 6], ['pair', 5]]) { await click(`[data-setting=edges] [data-v=${k}]`); await key(' '); await until('EdgesDrill.state.now && EdgesDrill.state.now.t0'); let m = 0; for (let p = 0; p < 12; p++) { await tapAt((await of(p))[0]); m = await ev('EdgesDrill.state.now.picked.length'); } assert.strictEqual(m, n); await shot(`edges-${k}`); await key('Escape'); await stopped(); }
  // who is offered it
  for (const [m, sets, want] of [['CFOP', [], false], ['CFOP', ['zbls'], true], ['Roux', [], true], ['ZB', [], true], ['Petrus', [], true]]) { await sign(m, sets); await go(`train.html?${m}${sets.length}#algs`); await until("TrainFrame.state === 'stopped'"); assert.strictEqual(await menu(), want, m); }
  await sign('Roux'); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 760, deviceScaleFactor: 2, mobile: true }); await go('train.html?9#edges'); await stopped(); await ev(CUBE); assert.strictEqual(await ev('EdgesDrill.state.kind'), 'blocks'); await click('#frame-go'); await until('EdgesDrill.state.now && EdgesDrill.state.now.t0'); for (const p of [0, 1, 2, 3, 5, 7]) await tapAt((await of(p))[0]); assert.strictEqual(await ev('EdgesDrill.state.now.picked.length'), 6); await shot('edges-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  console.log('bad edges passes');
});
