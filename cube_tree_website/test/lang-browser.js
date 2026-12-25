// The pages in Chinese, in headless Chrome: chosen on the first page and in Options, every fixed word replaced, no English words left; written solutions
// and algs stay as they are; back to English. The step engine is a stand-in that finds nothing.
// Not in the default run (it needs Chrome):  node test/lang-browser.js [screenshot dir]
const assert = require('assert');
const STAND_IN = `(() => { const Real = Worker; window.Worker = class { constructor(url, o) { if (!/step-worker/.test(url)) return new Real(url, o); }
  postMessage({ id }) { setTimeout(() => this.onmessage && this.onmessage({ data: { id, done: true, result: { capped: false, nodes: 0, list: [] } } }), 20); } terminate() {} }; })()`;
// words that are the same in Chinese: names of sets, methods, sites, moves, keys
const SAME = "/^(cube|cubetree|ok|dnf|tps|stm|htm|etm|qtm|cubedb|cuberoot|cstimer|reco|nz|english|roux|zz|petrus|leor|mehta|nautilus|apb|yruru|zb|zbroux|cfce|lse|wca|cfop|eoline|eocross|cpline|eopair|x{1,3}cross|[a-z0-9]*[lc]l[a-z]*|[a-z]{1,3}ls|wv|sv|eolr|l5ep?|eole|6c[op]|apdr|tdr|dcal|jtle|eo|co|cp|auf|f2l|oh|2h|mp4|jpeg|png|safari|google|tab|esc|shift|enter|space|backspace|home|end|winter|summer|variation|sune|antisune|bowtie|pi|chameleon|ua|ub|ga|gb|gc|gd|aa|ab|ja|jb|ra|rb|na|nb|as|ann|pair|cube|tree|two|dec|pm|am)$/i";
const LEFT = `(() => { const out = new Set(), same = ${SAME}, moves = /^[\\sRUFLDBrufldbMESxyzw'2()\\[\\]/·↑↓,.:+\\d-]*$/;
  const look = t => { t = t.replace(/\\s+/g, ' ').trim(); if (!t || moves.test(t) || /^\\/\\/ |^#th pair/.test(t)) return; t = t.replace(/#th|2GR|^(x*cross) 的/g, ''); const l = (t.match(/[A-Za-z][A-Za-z0-9]+/g) || []).filter(w => !same.test(w) && !moves.test(w)); if (l.length) out.add(t.slice(0, 90)); };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const p = w.currentNode.parentElement; if (!p.closest('script,style,svg,textarea,.editor,.logo,#comp-from,[lang=en]')) look(w.currentNode.nodeValue); }
  document.querySelectorAll('[title],[placeholder],[aria-label]').forEach(e => ['title', 'placeholder', 'aria-label'].forEach(a => e.getAttribute(a) && look(e.getAttribute(a)))); return [...out]; })()`;
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  const bad = [], check = async (what) => { await sleep(250); for (const t of await ev(LEFT)) bad.push(`${what}: ${t}`); };
  await go('index.html'); assert.strictEqual(await ev('document.documentElement.lang'), 'en'); assert.strictEqual(await ev("typeof ZH"), 'undefined');
  await ev("document.querySelector('.languages button').click()"); await until("document.documentElement.lang === 'zh-CN' && document.querySelector('.languages button')"); assert.strictEqual(await ev('document.title'), 'cubetree');
  assert.match(await ev("document.querySelector('.logo').textContent"), /^cube\s*tree$/); await check('welcome'); await shot('zh-welcome'); await ev("document.getElementById('welcome-start').click()"); await sleep(200); await check('setup'); await shot('zh-setup');
  await ev(`(()=>{const p=cubeProfiles.create({name:'ann',onboarded:true,answers:{speed:9.22,colours:['white']},prefs:{look:'full'}});cubeProfiles.signIn(p.id);
    localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:[],scrambles:["D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'"],version:CRITERIA_VERSION})));return 1})()`);
  await go('index.html?profiles'); await check('profiles');
  for (const [page, ready] of [['solver.html', "document.getElementById('solution-input')"], ['algs.html#oll', "document.querySelector('.case, [data-case], .algs-main')"], ['train.html', "document.querySelector('.tab')"], ['train.html?1#recognition', '1'], ['train.html?2#algs', '1'], ['train.html?3#steps', '1'], ['train.html?4#ahead', '1'], ['train.html?5#edges', '1'], ['train.html?6#hands', '1'], ['comp.html', '1'], ['solves.html', '1']]) {
    await go(page); await until(ready); await sleep(700); await check(page); await shot(`zh-${page.replace(/\W+/g, '-')}`);
    if (page === 'solver.html') {
      await ev("(()=>{const e=document.getElementById('solution-input');e.focus();e.value='x2 y // inspection\\nR U // cross';e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()"); await sleep(400); assert.match(await ev("document.getElementById('solution-input').value"), /\/\/ cross/); await check('solver, written');
      await ev("document.getElementById('settings-btn').click()"); await sleep(300); await check('options'); await shot('zh-options'); assert.strictEqual(await ev("document.getElementById('lang-select').value"), 'zh'); await ev("document.querySelector('dialog[open]').close()"); await ev("document.getElementById('info-btn').click()"); await check('help'); await shot('zh-help');
    }
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true });
  for (const page of ['solver.html?p', 'algs.html?p#oll', 'train.html?p', 'solves.html?p']) { await go(page); await sleep(600); await shot(`zh-phone-${page.split('.')[0]}`); assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth + 1'), `${page} is too wide`); }
  if (bad.length) { console.log([...new Set(bad)].join('\n')); assert.fail(`${bad.length} left in English`); }
  await go('solver.html?e'); await ev("Lang.choose('en')"); await until("document.documentElement.lang === 'en' && document.getElementById('settings-btn')"); assert.strictEqual(await ev("document.getElementById('settings-btn').textContent"), 'Options');
  console.log('the pages in Chinese: nothing left in English, and back');
});
