// The three panels in headless Chrome: on every page the edges slide, a panel folds and opens again, the widths are kept, and nothing of it is there on a phone.
//   node test/panels-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, shot, go, send, sleep }) => {
  const w = () => ev("['left','mid','right'].map(n=>Math.round(document.querySelector('.panel.'+n).getBoundingClientRect().width))"), mouse = (type, x, y, n = 1) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: n });
  const at = i => ev(`(r=>[r.x+r.width/2,r.y+90])(document.querySelectorAll('.edge')[${i}].getBoundingClientRect())`), drag = async (i, by) => { const [x, y] = await at(i); await mouse('mousePressed', x, y); for (let k = 1; k <= 4; k++) await mouse('mouseMoved', x + by * k / 4, y); await mouse('mouseReleased', x + by, y); await sleep(60); };
  const press = q => ev(`(()=>{document.querySelector(${JSON.stringify(q)}).click();return 1})()`), wide = () => send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const sideways = () => ev('document.documentElement.scrollWidth > innerWidth');
  await go('index.html'); await ev("(()=>{localStorage.clear();const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:12,colours:['white']}});cubeProfiles.signIn(p.id);return 1})()");
  for (const page of ['algs.html', 'train.html', 'comp.html', 'solves.html', 'index.html?profiles']) {
    await wide(); await go(page); const a = await w(); assert.strictEqual(a.reduce((x, y) => x + y) + 26, 1440, `${page} ${a}`);
    // wider, narrower
    await drag(0, 90); let b = await w(); assert.ok(Math.abs(b[0] - a[0] - 90) <= 2 && Math.abs(a[1] - b[1] - 90) <= 2 && Math.abs(a[2] - b[2]) <= 1, `${page}: ${a} -> ${b}`);
    await drag(1, -80); b = await w(); assert.ok(Math.abs(b[2] - a[2] - 80) <= 2, `${page}: right ${b}`); assert.ok(!await sideways(), page);
    // folded, kept, opened
    await press('.edge-fold[data-of="left"]'); await sleep(60); assert.strictEqual((await w())[0], 34); assert.ok(await ev("document.querySelector('.panel.left .header').offsetParent === null"));
    await go(`${page}${page.includes('?') ? '&' : '?'}2`); let c = await w(); assert.strictEqual(c[0], 34, `${page}: folded after a reload`); await press('.panel.left .panel-strip'); await sleep(60); c = await w(); assert.ok(c.every((x, i) => Math.abs(x - b[i]) <= 1), `${page}: ${b} -> ${c}`);
    // the middle: the tabs stay
    await press('.edge-fold[data-of="mid"]'); await sleep(60); assert.ok(await ev("[...document.querySelectorAll('.tab')].every(t=>t.offsetHeight>20)"), `${page}: tabs of the folded middle`); if (page === 'algs.html') await shot('panels-mid');
    await press('.edge-fold[data-of="right"]'); await sleep(60); assert.strictEqual((await w())[2], 34); assert.ok(await ev("[...document.querySelectorAll('.edge-fold')].every(x=>x.hidden||x.disabled)"), 'one stays open');
    // pulled far in it folds; twice on an edge: as at the start
    await ev('Panels.reset()'); await drag(0, -400); assert.strictEqual((await w())[0], 34, `${page}: pulled in`); await drag(0, 300); assert.ok((await w())[0] > 200, `${page}: pulled out`);
    { const [x, y] = await at(1); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await mouse('mousePressed', x, y, 2); await mouse('mouseReleased', x, y, 2); await sleep(60); } assert.deepStrictEqual(await w(), a, `${page}: reset`);
    // by the keys
    await ev("(()=>{const e=document.querySelector('.edge');e.focus();e.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));return 1})()"); assert.ok(Math.abs((await w())[0] - a[0] - 24) <= 2, `${page}: keys`); await ev('Panels.reset()');
    // narrower windows, a phone
    for (const [x, y] of [[1180, 820], [834, 1112], [768, 1024], [390, 800], [360, 700]]) { await send('Emulation.setDeviceMetricsOverride', { width: x, height: y, deviceScaleFactor: 1, mobile: x < 700 }); await sleep(80); assert.ok(!await sideways(), `${page} sideways at ${x}`); assert.strictEqual(await ev("document.querySelector('.edge').offsetWidth>0"), x > 760, `${page} ${x}`); }
  }
  // folded on a computer, a phone shows everything
  await wide(); await go('algs.html'); await ev("(()=>{Panels.fold('right',true);return 1})()"); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true }); await go('algs.html?3'); assert.ok(await ev("document.querySelector('.top-cells').offsetHeight>20 && document.querySelector('.header').offsetHeight>20"), 'folded on a phone');
  console.log('the panels work');
});
