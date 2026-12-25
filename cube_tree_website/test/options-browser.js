// Options in headless Chrome: the same drawer on every page; a change on one page is found on the others, also in a tab that stays open; the
// speed is chosen nowhere else; every control writes the key and the value it always wrote; how many controls the simple page has; what is in use
// stays on it. The step engine is a stand-in with two answers.
// Not in the default run (it needs Chrome):  node test/options-browser.js [screenshot dir]
const assert = require('assert');
const SCR = "R U2 B2 D' B2 F2 D' F2 R2 F2 U2 L2 R' F2 U' B' R2 D U' B U' R' B'";
const LIST = [{ hold: 'x2', moves: "U L' D2 L B L' F" }, { hold: 'x2', moves: "U F R2 B2 R B' L'" }].map((x, i) => ({ ...x, seconds: 1.5 + i / 20, score: 1.5 + i / 20, stm: 7 }));
const STAND_IN = `(() => { const Real = Worker, L = ${JSON.stringify(LIST)}; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: L } } }), 20); } terminate() {} }; })()`;
const PAGES = { 'solver.html': "document.querySelectorAll('.pick').length === 2", 'algs.html': "document.querySelectorAll('.case-tile').length > 1 && /s /.test(document.getElementById('subset-note').textContent)", 'train.html': "document.getElementById('drill-hint').textContent.length > 12", 'solves.html': "document.readyState === 'complete' && !!document.getElementById('settings-btn')", 'index.html?profiles': "!!document.querySelector('[aria-label=\"cross colors\"] .colour-chip, .colour-row')" };
const COUNT = `(() => { const seen = e => { if (e.closest('dialog:not([open])')) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !(e.closest('details:not([open])') && !e.closest('summary')); };
  return [...document.querySelectorAll('a[href], button, input:not([type=hidden], [type=range]), select, textarea, summary')].filter(e => seen(e) && !e.matches('.logo')).map(e => e.id || e.textContent.trim().slice(0, 20)); })()`;
require('./browser-page')(async ({ ev, until, shot, go, send, sleep }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  const q = s => `document.querySelector(${JSON.stringify(s)})`, click = s => ev(`(${q(s)}.click(),1)`), seen = s => ev(`(()=>{const e=${q(s)};return !!e&&e.getClientRects().length>0})()`);
  const key = async (k, code = k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: { Escape: 27, ArrowRight: 39, ArrowLeft: 37, End: 35, Home: 36, Enter: 13 }[k] }); };
  const open = async (page) => { await go(page); await until(PAGES[page.split('#')[0]], 60000); };
  const drawer = async (tab) => { await click('#settings-btn'); await until("document.getElementById('settings').open"); if (tab) await click(`[data-tab=${tab}]`); }, close = () => click('#settings-close');
  const pick = (s, v) => ev(`(()=>{const e=${q(s)};e.value=${JSON.stringify(v)};if(e.value!==${JSON.stringify(v)})throw new Error('no '+${JSON.stringify(v)});e.dispatchEvent(new Event(e.type==='range'?'input':'change',{bubbles:true}));return 1})()`);
  const kept = k => ev(`JSON.parse(localStorage.getItem(profileKey('cubetree.${k}')))`), person = () => ev('cubeProfiles.active()');
  const sign = answers => ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'Robin',onboarded:true,answers:${JSON.stringify(answers)}});cubeProfiles.signIn(p.id);localStorage.setItem(profileKey('cubetree.criteria'),JSON.stringify({colors:['white'],advanced:[],scrambles:[${JSON.stringify(SCR)}],version:4}));return 1})()`);

  // nobody yet: nothing to keep an option for
  await go('algs.html'); await ev('localStorage.clear()'); await go('algs.html'); assert.ok(!await seen('#settings-btn'));
  await sign({ speed: 12, hands: 'both', method: { '2h': 'CFOP', oh: 'CFOP' }, colours: ['white'] });

  // the same drawer everywhere, and its way in and out
  let markup = '';
  for (const page of Object.keys(PAGES)) {
    await open(page);
    assert.ok(!await ev("!!document.getElementById('settings')"), `${page}: made only when it is opened`);
    await drawer();
    assert.deepStrictEqual(await ev("[...document.querySelectorAll('#settings [role=tab]')].map(b=>b.textContent)"), ['Display', 'Steps', 'Hands', 'Last layer']);
    const m = await ev("document.getElementById('settings').innerHTML.replace(/ tabindex=\"-?\\d\"/g,'')"); if (markup) assert.strictEqual(m, markup, page); markup = m;
    // keys: the parts, out, and back to the button
    assert.strictEqual(await ev('document.activeElement.dataset.tab'), 'display'); await key('ArrowRight'); assert.strictEqual(await ev('document.activeElement.dataset.tab'), 'steps'); assert.ok(await seen('#colors-group') && !await seen('#theme-select'));
    await key('End'); assert.ok(await seen('#ll-coll')); await key('ArrowRight'); assert.ok(await seen('#pace-select'));
    await key('Escape'); await until("!document.getElementById('settings').open"); await until("document.activeElement.id === 'settings-btn'", 3000);
    // the speed is nowhere but here
    assert.strictEqual(await ev("[...document.querySelectorAll('select')].filter(s=>[...s.options].some(o=>o.value==='fastest')&&!s.closest('#settings')).length"), 0, page);
    await go(`${page.replace('?profiles', '')}?at${page.includes('?') ? '&profiles' : ''}#settings`); await until("!!document.getElementById('settings') && document.getElementById('settings').open"); assert.strictEqual(await ev('location.hash'), '');
  }
  console.log('the same drawer on every page');

  // every control, set on a page that is not Reconstruct: the key and the value
  await open('train.html'); await drawer('display');
  const prefs = [['#theme-select', 'dark', 'theme', 'dark'], ['#theme-select', 'system', 'theme', 'system'], ['#theme-select', 'light', 'theme', 'light'], ['#look-select', 'simple', 'look', 'simple'], ['#look-select', 'full', 'look', 'full'], ['#look-select', 'auto', 'look', 'auto'],
    ['#stickers-select', 'blind', 'stickers', 'blind'], ['#stickers-select', 'usual', 'stickers', 'usual'], ['#plastic-select', 'white', 'plastic', 'white'], ['#plastic-select', 'stickerless', 'plastic', 'stickerless'], ['#plastic-select', 'black', 'plastic', 'black'],
    ...[0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 0].map((v, i) => ['#anim-speed', String(i), 'animSpeed', v]), ...['own', 'fastest', '5', '6', '8', '10', '12', '15', '20', '30'].map(v => ['#pace-select', v, 'pace', v]),
    ['#metric-select', 'htm', 'metric', 'htm'], ['#metric-select', 'etm', 'metric', 'etm'], ['#metric-select', 'stm', 'metric', 'stm'], ['#avoid-m', 'avoid', 'avoidM', true], ['#avoid-m', 'rank', 'avoidM', false]];
  for (const [sel, v, name, want] of prefs) { await pick(sel, v); assert.strictEqual((await person()).prefs[name], want, `${sel} ${v}`); }
  assert.strictEqual(await ev("document.getElementById('pace-select').options.length"), 10);
  await click('#ghost-text'); assert.strictEqual((await person()).prefs.ghost, false); await click('#ghost-text'); assert.strictEqual((await person()).prefs.ghost, true);
  for (const k of ['cross', 'xcross', 'xxcross', 'xxxcross', 'pair']) await pick(`#step-names [data-step=${k}]`, `my ${k}`);
  assert.deepStrictEqual((await person()).prefs.stepNames, { cross: 'my cross', xcross: 'my xcross', xxcross: 'my xxcross', xxxcross: 'my xxxcross', pair: 'my pair' });
  await click('[data-tab=steps]');
  for (const c of ['yellow', 'green', 'blue', 'red', 'orange']) await click(`#colors-group [value=${c}]`);
  for (const c of ['xcross', 'xxcross', 'xxxcross']) await click(`[data-group=advanced] [value=${c}]`);
  assert.ok(!await seen('#simple-pseudo') && !await seen('#pair-planning')); await click('[value=full_pseudo]'); assert.ok(await seen('#simple-pseudo') && await seen('#pair-planning')); assert.ok(await ev("document.getElementById('simple-pseudo').checked"), 'on by itself');
  assert.deepStrictEqual(await kept('criteria'), { colors: ['white', 'yellow', 'green', 'blue', 'red', 'orange'], advanced: ['xcross', 'xxcross', 'xxxcross', 'full_pseudo', 'cross_opt', 'pro_moves'], scrambles: [SCR], version: 4 });
  await click('#simple-pseudo'); await click('#multislot'); const plan = await ev("document.getElementById('pair-planning').checked"); await click('#pair-planning'); await click('#ls-ols'); await click('#ls-wv');
  await click('[data-tab=ll]'); await click('#ll-zbll'); await click('#ll-coll'); await click('#ll-1lll');
  { const v = await kept('view'); assert.deepStrictEqual({ ...v }, { multislot: true, freePseudo: true, planning: !plan, llSets: ['coll', 'zbll', '1lll'], lsSets: { zbls: false, wv: false, sv: true, vls: false, hls: false, ols: true } }); }
  await click('[data-tab=hands]'); await click('#left-handed'); await pick('#oh-hand', 'right'); assert.strictEqual((await person()).answers.leftHanded, true); assert.strictEqual((await person()).answers.ohHand, 'right');
  for (const m of ['M', 'S', 'E', 'B', 'D', 'fb', 'ud']) await click(`#never-moves [value=${m}]`);
  assert.deepStrictEqual((await person()).prefs.never, ['M', 'S', 'E', 'B', 'D', 'fb', 'ud']); assert.ok(await ev("document.getElementById('avoid-m').disabled")); await shot('options-set');
  // the last color cannot go
  await click('[data-tab=steps]'); for (const c of ['white', 'yellow', 'green', 'blue', 'red', 'orange']) await click(`#colors-group [value=${c}]`);
  await until("document.querySelectorAll('#colors-group input:checked').length === 1", 5000); assert.deepStrictEqual((await kept('criteria')).colors, ['orange']);
  console.log('every control writes what it always wrote');

  // set on the Trainer, found on the others
  await pick('#theme-select', 'dark'); await pick('#pace-select', '12');
  for (const page of Object.keys(PAGES)) {
    await open(page); assert.strictEqual(await ev('document.documentElement.dataset.theme'), 'dark', page); await drawer('steps');
    assert.deepStrictEqual(await ev("[document.getElementById('pace-select').value,document.getElementById('ls-ols').checked,document.getElementById('simple-pseudo').checked,document.querySelectorAll('#colors-group input:checked').length,document.getElementById('left-handed').checked]"), ['12', true, false, 1, true], page); await shot(`options-${page.split('.')[0]}`);
  }
  // the form of the profile shows the same, and what is changed beside it
  assert.deepStrictEqual(await ev("[...document.querySelectorAll('.colour-chip[aria-pressed=true]')].map(b=>b.title)"), ['orange']);
  await click('#colors-group [value=red]'); assert.deepStrictEqual(await ev("[...document.querySelectorAll('.colour-chip[aria-pressed=true]')].map(b=>b.title).sort()"), ['orange', 'red']);

  // whose times: said beside them, and those words lead to the choice
  await sign({ speed: 12, hands: 'both', method: { '2h': 'CFOP', oh: 'CFOP' }, colours: ['white'] });
  for (const [page, sel] of [['solver.html', '#suggest-whose'], ['algs.html', '#subset-note']]) {
    await open(page); assert.match(await ev(`${q(sel)}.textContent`), /at your speed/);
    const time = "parseFloat((document.querySelector('.pick .time') || document.querySelector('.case-time')).textContent)", slow = await ev(time);
    await click(`${sel} button`); await until("document.activeElement.id === 'pace-select'"); await pick('#pace-select', 'fastest'); await until(`${time} < ${slow}`, 5000); await until(`/fastest/.test(${q(sel)}.textContent)`); await pick('#pace-select', 'own'); await until(`/at your speed/.test(${q(sel)}.textContent)`);
    await close();
  }
  // the Trainer's too; the answer they stand under counts before the drill starts again
  await open('train.html#set/pll'); await ev("(()=>{const s=document.getElementById('drill-scope');s.value='every';if(!s.value)s.selectedIndex=s.options.length-1;s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()"); await sleep(300);
  for (let i = 0; i < 12 && !await ev("!!document.querySelector('.drill-times')"); i++) { await ev("(document.getElementById('drill-field').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})),1)"); await sleep(400); }
  const answers = await ev('DrillPage.state.log.count'); await click('#drill-result .whose'); await until("document.activeElement.id === 'pace-select'"); await pick('#pace-select', '20'); assert.strictEqual(await ev('DrillPage.state.log.count'), answers + 1); await pick('#pace-select', 'own'); assert.strictEqual(await ev('DrillPage.state.log.count'), answers + 1); await close();
  // a page that is open in another tab: the change is there when it is looked at again
  await open('algs.html'); 
  await ev("(()=>{const s=JSON.parse(localStorage.getItem('cubetree.profiles'));const p=s.profiles[cubeProfiles.active().id];p.prefs={...p.prefs,pace:'30',theme:'dark'};localStorage.setItem('cubetree.profiles',JSON.stringify(s));document.dispatchEvent(new Event('visibilitychange'));return 1})()");
  await until("/30 s average/.test(document.getElementById('subset-note').textContent)", 5000); assert.strictEqual(await ev('document.documentElement.dataset.theme'), 'dark');

  // colors changed on another page: what is written stays
  await open('solver.html'); await ev("(()=>{const e=document.getElementById('solution-input');e.focus();e.value=\"x2 U L' D2 // so far\";e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()"); await sleep(400);
  await open('algs.html'); await drawer('steps'); await click('#colors-group [value=yellow]'); await go('solver.html'); await until("document.getElementById('solution-input').value.length > 0"); assert.strictEqual(await ev("document.getElementById('solution-input').value"), "x2 U L' D2 // so far"); assert.deepStrictEqual(await ev('loadSearchCriteria().colors'), ['white', 'yellow']);

  // ---- the simple page
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true });
  await sign({ speed: 60, hands: 'both', method: { '2h': 'LBL', oh: 'LBL' }, colours: ['white'], llKnown: [], lastSlot: [] });
  await open('solver.html'); assert.strictEqual(await ev('document.documentElement.dataset.look'), 'simple');
  const n = await ev(COUNT); console.log(`simple Reconstruct: ${n.length} controls: ${n.join(', ')}`); assert.ok(n.length <= 15); await shot('simple-solver');
  for (const page of ['algs.html', 'train.html']) { await open(page); const l = await ev(COUNT); console.log(`simple ${page}: ${l.length}`); assert.ok(!await seen('.hand-switch') && !await seen('#more-menu') && !await seen('#train-day')); await shot(`simple-${page.split('.')[0]}`); }
  // tabs to come say in one place that they are not for the simple page
  await ev("document.querySelector('.tabs').insertAdjacentHTML('beforeend','<a class=\"tab\" href=\"comp.html\">Comp sim</a><a class=\"tab\" href=\"solves.html\">Solves</a>')"); assert.ok(!await seen('.tab[href^="comp"]') && !await seen('.tab[href^="solves"]'));
  // Full: all of it, at once
  await open('solver.html'); await drawer(); await pick('#look-select', 'full'); await close();
  for (const s of ['.hand-switch', '#method-select', '#scramble-prev', '.tab[href="solves.html"]', '#scramble-edit-btn', '#stickers-shown', '#zoom-in', '#pb-start', '#solve-title', '#solve-result', '#copy-btn', '#tools', '#solve-btn', '#suggest-whose button']) assert.ok(await seen(s), s);
  await drawer(); await pick('#look-select', 'auto'); await close(); assert.ok(!await seen('#tools'));
  // what is in use stays
  await ev("(()=>{const m=document.getElementById('method-select');m.value='CFOP';m.dispatchEvent(new Event('change',{bubbles:true}));const v=document.getElementById('stickers-shown');v.value='f2l';v.dispatchEvent(new Event('change',{bubbles:true}));const a=document.getElementById('as-alg');a.checked=true;a.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.hand-switch [data-hand=oh]').click();return 1})()"); await sleep(300); await ev("(()=>{const s=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};s('solution-input','x2 U');s('solve-title','First one');s('solve-result','61.2');return 1})()");
  await sleep(300); await go('solver.html'); await until("document.getElementById('solution-input').value.length > 0"); await shot('simple-in-use');
  for (const s of ['.hand-switch', '#solve-title', '#solve-result', '#method-select', '#stickers-shown']) assert.ok(await seen(s), `in use: ${s}`);
  assert.ok(!await seen('.tab[href="solves.html"]') && !await seen('#scramble-prev')); await click('#new-scramble-btn'); await until("document.querySelector('.tab[href=\"solves.html\"]').getClientRects().length > 0", 10000); assert.ok(!await seen('#solve-title'), 'not this one');
  await open('algs.html'); assert.ok(!await seen('#show-menu')); await click('.case-tile'); await until("!!document.querySelector('#case-mark button')"); await click('#case-mark button'); await until("document.getElementById('show-menu').getClientRects().length > 0"); assert.ok(!await seen('#more-menu'));
  console.log('the simple page has what is in use, and no more');
});
