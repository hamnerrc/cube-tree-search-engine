// The algs page in headless Chrome: marks, sorting, alternate executions, triggers, an alg of one's own, the spreadsheet.
// Not in the default run (it needs Chrome):  node test/algs-page-browser.js [screenshot dir]
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
require('./browser-page')(async ({ ev, until, shot, go, sleep, send }) => {
  const click = q => ev(`(()=>{const b=document.querySelector(${JSON.stringify(q)});if(!b)throw new Error('no '+${JSON.stringify(q)});b.click();return 1})()`);
  const choose = (q, v) => ev(`(()=>{const s=document.querySelector(${JSON.stringify(q)});s.value='${v}';s.dispatchEvent(new Event('change',{bubbles:true}));return s.value})()`);
  const sortBy = v => click(`.alg-heads [data-sort=${v}]`);
  const text = q => ev(`document.querySelector(${JSON.stringify(q)}).innerText`);
  const algs = () => ev("[...document.querySelectorAll('.alg-move')].map(l=>l.dataset.alg)");
  const open = async (set, id) => { await go('about:blank').catch(() => null); await go(`algs.html#${set}/${id}`); await until(`document.getElementById('case-panel').dataset.case === '${set}/${id}' && document.querySelectorAll('.alg-move').length > 1`); await ev("(document.querySelector('.own-add').open=true,1)"); };
  await go('algs.html');
  await ev("(()=>{const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,method:{'2h':'CFOP',oh:'Roux'}}});cubeProfiles.signIn(p.id);cubeProfiles.setKnown(p.id,['oll/oll-1'],true);return 1})()");
  await go('algs.html'); await until("document.querySelectorAll('.case-tile').length === 57");

  // marks: a drag over the cases with "Learning", the filters, a mark from before
  assert.strictEqual(await ev("document.querySelectorAll('.case-tile.known').length"), 1);
  await click('#learn-mode'); await click('#learn-hint [data-mark=learning]');
  await ev("[...document.querySelectorAll('.case-tile')].slice(2,5).forEach(b=>{b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}))})");
  await shot('algs-marking'); await click('#learn-mode');
  await click('[data-show=learning]'); await sleep(200); assert.strictEqual(await ev("document.querySelectorAll('.case-tile').length"), 3);
  await click('[data-show=learn]'); await sleep(300); assert.strictEqual(await ev("document.querySelectorAll('.case-tile').length"), 53); await click('[data-show=all]');
  console.log('marks: known, learning, not known');

  // sorting and alternate executions
  await open('oll', 'oll-28'); const ranked = await algs();
  const nums = (q) => ev(`[...document.querySelectorAll('.alg-move:not(.sub)')].map(l=>parseFloat(l.querySelector('${q}').lastChild.textContent))`);
  const sorted = a => a.every((x, i) => !i || a[i - 1] <= x);
  await sortBy('time'); assert.ok(sorted(await nums('.time'))); await sortBy('moves'); assert.ok(sorted(await nums('.stm')));
  await sortBy('rank'); assert.deepStrictEqual(await algs(), ranked);
  const grips = await ev("[...document.querySelectorAll('.grips')].map(b=>parseInt(b.textContent))"); assert.ok(grips.length); 
  await click('.grips'); assert.strictEqual((await algs()).length, ranked.length + grips[0]); await shot('algs-grips'); await click('.grips');
  // the best ranked execution is the one on top, whatever the sort
  const heads = () => ev("[...document.querySelectorAll('.alg-move:not(.sub)')].map(l=>l.dataset.alg).sort()"), top = await heads();
  for (const s of ['moves', 'time', 'rank']) { await sortBy(s); assert.deepStrictEqual(await heads(), top, s); }
  console.log(`sorted by time, moves, ranking; ${ranked.length} algs, ${grips.reduce((a, b) => a + b, 0)} alternate executions`);
  await click('#triggers'); assert.ok(/\(R U R' U'\)|\(R U' R'\)|\(R' U' R\)|\(R U R'\)/i.test(await text('#alg-list'))); await shot('algs-triggers'); await click('#triggers');

  // an alg of one's own: a listed one, a wrong one, a typing mistake, a new one (2H and OH), made mine, removed
  const add = async (a) => { await ev("document.getElementById('own-note').textContent=''"); await ev(`(()=>{document.getElementById('own-alg').value=${JSON.stringify(a)};document.getElementById('own-form').requestSubmit();return 1})()`); await until("!['','Loading…'].includes(document.getElementById('own-note').textContent)"); return text('#own-note'); };
  await open('oll', 'oll-27');
  assert.match(await add("U (R U R' U) R U2 R'"), /^Already listed/); assert.match(await add("R U R' U'"), /doesn’t solve/); assert.match(await add('R Q'), /^Q is not a move/);
  const n = (await algs()).length;
  // two Antisunes: solve it, listed nowhere
  assert.match(await add("R U R' U R U R' R U R'"), /^Already listed/);   // (R' R cancels)
  const slow = "R U2 R' U' R U' R' U2 R U2 R' U' R U' R'"; assert.match(await add(slow), /^Added\. It ranks \d+ of \d+/); console.log(`own alg: ${await text('#own-note')}`);
  assert.ok((await text('#own-note')).endsWith(`of ${await ev("document.querySelectorAll('.alg-move:not(.sub)').length")}.`));
  assert.strictEqual((await algs()).length, n + 1); await shot('algs-own');
  await ev(`[...document.querySelectorAll('.alg-move')].find(l=>l.dataset.alg===${JSON.stringify(slow)}).querySelector('.star').click()`); assert.strictEqual((await algs())[0], slow);
  // a second one of their own, then not
  const also = (await ev("[...document.querySelectorAll('.alg-move:not(.sub)')].map(l=>l.dataset.alg)"))[2], star = (a, q = '.star') => ev(`[...document.querySelectorAll('.alg-move')].find(l=>l.dataset.alg===${JSON.stringify(a)}).querySelector('${q}').click()`), mine = () => ev("[...document.querySelectorAll('.alg-move.main')].map(l=>l.dataset.alg)");
  await star(also); assert.deepStrictEqual(await mine(), [also], 'one press changes it'); await star(slow); assert.deepStrictEqual(await mine(), [slow]); await star(also, '.and'); assert.deepStrictEqual((await mine()).sort(), [also, slow].sort()); assert.deepStrictEqual((await algs()).slice(0, 2).sort(), [also, slow].sort()); await shot('algs-two-own'); await star(also); assert.deepStrictEqual(await mine(), [slow]); console.log('two algs of their own for a case');
  await click('[data-hand=oh]'); await until(`document.querySelector('.alg-move').dataset.alg===${JSON.stringify(slow)}`);
  await go('algs.html'); await until("document.querySelectorAll('.case-tile').length > 41"); await open('oll', 'oll-27'); assert.strictEqual((await algs())[0], slow);
  await click(".alg-move .alg-tools [title='Remove this alg']"); assert.ok(!(await algs()).includes(slow)); console.log('kept, shown for OH, removed');
  // R3, the way professionals write the Ub: kept as typed, in both hands
  await click('[data-hand="2h"]'); const ub = "R' U R' U' R3 U' R' U R U R2"; await open('pll', (await ev("AlgData.names('pll')")).flat().find(n => /ub$/i.test(n[0]))[0].split('/')[1]);
  assert.match(await add(ub), /^(Added\. It ranks|Already listed: it ranks) 1\b/); assert.ok((await algs()).includes(ub)); console.log('R3:', await text('#own-note')); await shot('algs-r3');
  await click('[data-hand=oh]'); await sleep(200); assert.ok((await algs()).includes(ub));
  // a set whose finished cube is not one state, and one that leaves the M slice open
  await click('[data-hand="2h"]');
  await open('cmll', (await ev("AlgData.names('cmll')"))[0][0][0].split('/')[1]); const c = (await algs())[1]; assert.match(await add(c), /^Already listed: it ranks \d/);
  await ev("(()=>{AlgData.names('eolr').then(n=>{location.hash='eolr/'+n[0][4][0].split('/')[1]});return 1})()"); await until("document.getElementById('case-title').textContent.startsWith('EOLR') && document.querySelectorAll('.alg-move').length > 1"); await sleep(300);
  const e = (await algs())[1]; assert.match(await add(e), /^Already listed/); assert.match(await add(`${e} M`), /doesn’t solve/); console.log('CMLL and EOLR algs are checked too');

  // the spreadsheet
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-dl-')); await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
  await go('algs.html?export#oll'); await until("document.querySelectorAll('.case-tile').length > 41"); await click('#export-open'); await sleep(200); await shot('algs-export');
  await ev("document.querySelectorAll('#export-sets input').forEach(i=>{i.checked=['oll','pll','zbll'].includes(i.value)});document.getElementById('export-sets').dispatchEvent(new Event('change',{bubbles:true}))");
  assert.strictEqual(await text('#export-go'), 'Download 3 sets'); await click('#export-go');
  let f; for (let i = 0; i < 100 && !f; i++) { await sleep(100); f = fs.readdirSync(dir).find(x => x.endsWith('.xlsx')); } assert.ok(f, 'no file');
  await sleep(300); const rows = k => execFileSync('unzip', ['-p', path.join(dir, f), `xl/worksheets/sheet${k}.xml`], { encoding: 'utf8', maxBuffer: 1e8 }).split('<row ').length - 2;
  assert.deepStrictEqual([rows(1), rows(2), rows(3)], [57, 21, 493]); console.log(`spreadsheet: ${f}, 57 + 21 + 493 rows`);
  fs.rmSync(dir, { recursive: true });

  // a phone
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await open('oll', 'oll-28'); await sleep(400); await shot('algs-phone'); assert.ok(await ev('document.documentElement.scrollWidth <= 391'), 'wider than the phone');
  console.log('algs page passes');
});
