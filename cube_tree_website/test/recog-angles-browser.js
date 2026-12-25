// From one angle to all four, in headless Chrome: COLL from the first angle only, the turn before the alg in the answers, the next angle opened by itself and dealt alone, opened and shut by hand, the lists, a phone.
//   node test/recog-angles-browser.js [screenshot dir]
const assert = require('assert');
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  const text = q => ev(`document.querySelector(${JSON.stringify(q)}).textContent`), stopped = () => until("TrainFrame.state === 'stopped' && RecogDrill.state.cases.length");
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k === ' ' ? 'Space' : k, text: type === 'keyDown' && k.length === 1 ? k : undefined }); };
  await go('train.html'); await ev("(()=>{localStorage.clear();const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:12,colours:['white'],knownSets:['oll','pll','coll'],method:{'2h':'CFOP',oh:'CFOP'}}});cubeProfiles.signIn(p.id);return 1})()");
  await go('train.html?1#set/coll'); await until("TrainFrame.state === 'stopped'"); await ev("TrainCases.log.pref('read', 'angles'), TrainCases.log.pref('how', 'angle'), TrainCases.log.pref('tries', { angle: 3 }), 1"); await go('train.html?2#set/coll'); await stopped();
  assert.strictEqual(await ev('RecogDrill.state.read'), 'angles'); assert.strictEqual(await ev("document.querySelectorAll('.angle-row').length"), 8); await shot('angles-start');
  await key(' '); const met = () => ev(`(()=>{const n=RecogDrill.state.now;return n&&n.t0&&n.phase==='see'?{id:n.id,angle:n.angle,first:n.shape.angles[0],face:n.face,shape:n.shape.key,of:n.shape.angles.length,four:n.four.map(c=>[c.id,c.x.id,c.q,c.x.alg.alg])}:null})()`), wait = async old => { await until(`(()=>{const n=RecogDrill.state.now;return n&&n.t0&&n.phase==='see'&&n.face+n.id!==${JSON.stringify(old)}})()`); return met(); };
  let a = await wait(''), opened = 0; const open = new Map(); await shot('angles-see');
  for (let i = 0; i < 230 && !opened; i++) {
    const allowed = open.get(a.shape) || [a.first]; assert.ok(allowed.includes(a.angle), `${a.id}: from an angle that is not open`); assert.ok(a.four.length >= 2 && new Set(a.four.map(c => c[1])).size === a.four.length);
    await key(' '); const k = a.four.findIndex(c => c[0] === a.id);
    if (!i) { await shot('angles-pick'); const said = await ev("[...document.querySelectorAll('.answers .alg')].map(e=>e.textContent)"); for (const [j, [, , , alg]] of a.four.entries()) { const [, pre = ''] = said[j].match(/^\((U2?'?)\) /) || []; assert.ok(said[j].endsWith(alg)); const c = await ev(`(()=>{const f=RecogDrill.state.now.four[${j}],g=applyAlgorithm(CaseDiagram.toColours(RecogAngles.sides(f.x).find(s=>s.q===f.q).at),${JSON.stringify(`${pre} ${alg}`.trim())});return [0,2,6,8].every(i=>g[i]===g[4])&&[[18,20],[9,11],[45,47],[36,38]].every(([p,q])=>g[p]===g[q])})()`); assert.ok(c, `${said[j]}: the turn and the alg bring the corners right`); } }
    await key(String(k + 1)); const h = await ev('TrainCases.log.pref("angles")||null'); if (h && Object.keys(h).length) { opened = i + 1; for (const [s, l] of Object.entries(h)) open.set(s, l); assert.match(await text('#frame-hint'), /another angle is open/); await shot('angles-opened'); }
    a = await wait(a.face + a.id);
  }
  assert.ok(opened, 'no angle opened'); const [shape, l] = [...open][0]; assert.strictEqual(l.length, 2);
  // the new angle by itself: the pool of that shape has only this one
  assert.ok(await ev(`RecogAngles.pool(RecogAngles.shapes(TrainCases.cases),TrainCases.log.stats('angle'),TrainCases.log.pref('angles')).filter(i=>RecogAngles.shapeOf(i.x)===${JSON.stringify(shape)}).every(i=>RecogAngles.view(i.at)===${JSON.stringify(l[1])})`));
  // a miss is shown beside what it was taken for
  await key(' '); await key(String((a.four.findIndex(c => c[0] === a.id) + 1) % a.four.length + 1)); assert.strictEqual(await ev('RecogDrill.state.now.phase'), 'done'); await sleep(200); await shot('angles-missed'); assert.match(await text('.session-row .session-text'), /^said /);
  await key('Escape'); await stopped(); await sleep(200); await shot('angles-list');
  const on = () => ev("document.querySelectorAll('.angle-row .btn[aria-pressed=true]').length"), n = await on(); await ev("document.querySelector('.angle-row .btn[aria-pressed=false]').click(),1"); assert.strictEqual(await on(), n + 1);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 760, deviceScaleFactor: 2, mobile: true }); await go('train.html?4#set/coll'); await stopped(); await sleep(300); await shot('angles-390'); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'));
  console.log(`the angles pass: the second one opened after ${opened} answers`);
});
