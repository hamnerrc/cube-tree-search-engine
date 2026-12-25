// Pseudo pairs on the Solve page in headless Chrome, with real searches: suggested among the ordinary steps and named, picked, typed by hand, repaired;
// "Simple pseudo only" off and on; a left-hander's mirrored search; the setting off again. Every suggestion is replayed.
// Needs Chrome and searches:  node test/pseudo-browser.js [screenshot dir]
const assert = require('assert'), path = require('path');
const C = require(path.join(__dirname, '..', 'js', 'facelet-cube.js'));
const SCRAMBLE = "D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'";
const E = { DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52], FR: [23, 12], FL: [21, 41], BL: [50, 39], BR: [48, 14] }, K = { FR: [29, 26, 15], FL: [27, 24, 44], BL: [33, 53, 42], BR: [35, 51, 17] }, SLOTS = Object.keys(K);
// the slots with their corner home and those with their edge, seen from each cross
function crosses(moves) {
  const f = C.applyAlgorithm(C.SOLVED_FACELETS, moves);
  return ['', 'x', 'x2', "x'", 'z', "z'"].map(r => (r ? C.applyAlgorithm(f, r) : f)).map((g) => {
    const home = p => p.every(i => g[i] === g[9 * Math.floor(i / 9) + 4]);
    return ['DR', 'DF', 'DL', 'DB'].every(e => home(E[e])) ? { corners: SLOTS.filter(s => home(K[s])), edges: SLOTS.filter(s => home(E[s])) } : null;
  }).filter(Boolean);
}
// does the cube have what the name says
function right(moves, label) {
  const pseudo = / \(pseudo\)$/.test(label), n = /^cross/.test(label) ? 0 : /^xcross/.test(label) ? 1 : +label[0];
  return crosses(moves).some(({ corners, edges }) => { const full = corners.filter(s => edges.includes(s)).length; return pseudo ? full < n && Math.min(corners.length, edges.length) >= n : full >= n; });
}
require('./browser-page')(async ({ ev, until, go, shot, sleep }) => {
  const start = async (answers, advanced, view) => {
    await go('index.html');
    await ev(`(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:${JSON.stringify({ speed: 9, colours: ['white'], ...answers })}});cubeProfiles.signIn(p.id);
      localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:${JSON.stringify(advanced)},scrambles:[${JSON.stringify(SCRAMBLE)}],version:CRITERIA_VERSION})));
      localStorage.setItem(scopedKey(VIEW_PREFS_KEY),${JSON.stringify(JSON.stringify(view))});return 1})()`);
    await go('solver.html'); await until("typeof MethodGuide !== 'undefined'");
    // (what the guide suggests and reads, for the cube on the screen)
    await ev(`(()=>{const P=MethodGuide.prototype,s=P.suggestions,r=P.readSteps;window.now={rows:[],busy:true};
      P.suggestions=function(f,m,g){const x=s.call(this,f,m,g);if(m.startsWith(${JSON.stringify(SCRAMBLE)}))window.now={moves:m,busy:x.busy,rows:x.rows.map(q=>({label:q.label,moves:q.toks.join(' '),pseudo:!!q.pseudo,score:q.score}))};return x};
      P.readSteps=function(...a){const x=r.apply(this,a);window.read=x.steps.map(q=>q.label);return x};return 1})()`);
  };
  const type = t => ev(`(()=>{const e=document.getElementById('solution-input');e.focus();e.value=${JSON.stringify(t)};e.setSelectionRange(e.value.length,e.value.length);e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  // all suggestions after these lines
  async function after(lines, what) {
    const moves = [SCRAMBLE, ...lines].join(' '), t = Date.now(); await ev('window.now={rows:[],busy:true}'); await type(lines.map(l => `${l}\n`).join(''));
    const here = `window.now.moves===${JSON.stringify(moves)}`; let first = 0;
    await until(`${here}&&window.now.rows.length`, 60000); first = Date.now() - t; await until(`${here}&&!window.now.busy`, 90000);
    const { rows } = await ev('window.now'); console.log(`${what}: ${rows.length} suggestions, ${rows.filter(r => r.pseudo).length} pseudo; first ${first} ms, all ${Date.now() - t} ms; ${rows[0].moves} // ${rows[0].label}`);
    for (const r of rows) { assert.ok(right(`${moves} ${r.moves}`, r.label), `${what}: ${r.moves} is no ${r.label}`); assert.strictEqual(r.pseudo, /pseudo/.test(r.label)); }
    assert.ok(rows.every((r, i) => !i || /cross/.test(r.label) || rows[i - 1].score <= r.score + 1e-9), 'one list, by the score');
    return rows;
  }
  const PSEUDO = ['xcross', 'full_pseudo'], view = { multislot: false, freePseudo: false, llSets: [], lsSets: { zbls: false, wv: false, sv: false, vls: false, hls: false, ols: false } };
  await start({}, PSEUDO, view);
  const one = await after([], 'first step'), x = one.find(r => r.label === 'xcross (pseudo)'); assert.ok(x, 'a pseudo XCross'); await shot('pseudo-first');
  // typed by hand: a finished step with that name; then only what repairs it
  const two = await after([x.moves], 'after a pseudo XCross'); assert.deepStrictEqual(await ev('window.read'), ['xcross (pseudo)']); assert.ok(two.every(r => r.label === '2nd pair'), 'simple: repaired at once'); await shot('pseudo-repair');
  assert.match(await ev("document.getElementById('picks').textContent"), /2nd pair/i);
  const three = await after([x.moves, two[0].moves], 'after the repair'); assert.deepStrictEqual(await ev('window.read'), ['xcross (pseudo)', '2nd pair']); assert.ok(three.some(r => r.pseudo) && three.some(r => !r.pseudo));
  const p = three.find(r => r.pseudo), last = await after([x.moves, two[0].moves, p.moves], 'after a pseudo 3rd pair'); assert.deepStrictEqual((await ev('window.read')).slice(-1), ['3rd pair (pseudo)']);
  await type([x.moves, two[0].moves, p.moves, last[0].moves, ''].join('\n')); await until("window.read.length === 4", 5000); assert.strictEqual((await ev('window.read'))[3], '4th pair');
  // any pseudo step after a pseudo one; a left-hander
  await start({ leftHanded: true }, PSEUDO, { ...view, freePseudo: true });
  const free = await after([x.moves], 'any pseudo, left-handed'); assert.ok(await ev('Hand.mirrored()')); assert.ok(free.some(r => r.pseudo) && free.some(r => !r.pseudo)); await shot('pseudo-all');
  // off: as ever
  await start({}, ['xcross'], view);
  const plain = await after([], 'off'); assert.ok(plain.every(r => !r.pseudo)); assert.strictEqual(plain[0].moves, one.find(r => !r.pseudo).moves, 'the best ordinary one does not change');
  await type(`${x.moves}\n`); await sleep(400); assert.ok((await ev('window.read')).every(l => !/pseudo/.test(l)));
  console.log('pseudo pairs on the page pass');
});
