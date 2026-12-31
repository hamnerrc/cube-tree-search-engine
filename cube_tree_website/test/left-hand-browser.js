// What Reconstruct asks the engines for each hand, in headless Chrome: the search and the look for something better get the same cube, mirrored for the
// left hand, and every solution comes back once, turned back (one-handed there is only the search). The engines are a stand-in with two answers.
// Not in the default run (it needs Chrome):  node test/left-hand-browser.js
const assert = require('assert'), { AlgTools } = require('../js/alg-tools.js'), SCR = "R U2 B2 D' B2 F2 D' F2 R2 F2 U2 L2 R' F2 U' B' R2 D U' B U' R' B'";
const LIST = ["U L' D2 L B L' F", "U F R2 B2 R B' L'"].map((moves, i) => ({ hold: 'x2 y', moves, seconds: 1.5 + i / 20, score: 1.5 + i / 20, stm: 7 }));
const STAND_IN = `(() => { window.asked = []; const Real = Worker, L = ${JSON.stringify(LIST)}; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage(m) { asked.push(m); setTimeout(() => this.onmessage({ data: { id: m.id, done: true, result: { capped: false, nodes: 0, ...(m.type === 'prove' ? { sure: null } : {}), list: L } } }), 20); } terminate() {} }; })()`;
require('./browser-page')(async ({ ev, go, send, until, sleep }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN }); await go('algs.html');
  for (const [answers, hand, other] of [[{ leftHanded: false }, '2h', false], [{ leftHanded: true }, '2h', true], [{ ohHand: 'left' }, 'oh', false], [{ ohHand: 'right' }, 'oh', true]]) {
    const M = a => (other ? AlgTools.mirrorAlg(a) : a), who = JSON.stringify([answers, hand]);
    await ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'Robin',onboarded:true,answers:{speed:12,hands:'both',method:{'2h':'CFOP',oh:'CFOP'},...${JSON.stringify(answers)}}});cubeProfiles.signIn(p.id);Hand.set('${hand === 'oh' ? '2h' : 'oh'}');Hand.set('${hand}');localStorage.setItem(profileKey('cubetree.criteria'),JSON.stringify({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCR)}],version:4}));return 1})()`);
    await go('solver.html'); await until(`document.querySelectorAll('.pick').length && (${hand === 'oh'} || asked.some(m => m.type === 'prove'))`, 20000); await sleep(400);
    const l = (await ev('asked')).filter(m => /^(solve|prove)$/.test(m.type) && m.args.step === 'cross'), first = l.filter(m => m.type === 'solve')[0], holds = first.args.holds;
     for (const m of l.filter(x => x.type === 'prove' || x === first)) { assert.strictEqual(m.args.scramble, M(SCR), `${who} ${m.type}`); assert.deepStrictEqual(m.args.holds, holds, `${who} ${m.type}`); assert.strictEqual(m.args.hand, hand); }
    const said = await ev("[...document.querySelectorAll('.pick .alg')].map(p => p.textContent.split('//')[0].replace('◆', '').trim().replace(/2'/g, '2'))"); assert.deepStrictEqual(said, LIST.map(x => M(`${x.hold} ${x.moves}`)), who);
  }
  console.log('each hand: the same cube for the search and the proof, every solution once');
});
