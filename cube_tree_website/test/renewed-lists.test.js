// The site is renewed while a page is open: a list the page has not read yet goes by the new manifest (js/alg-data.js):  node test/renewed-lists.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const CODE = `${fs.readFileSync(path.join(__dirname, '../js/alg-data.js'), 'utf8')}\nthis.AlgData = AlgData;`;
const set = (v, more = {}) => ({ id: 'oll', whole: true, subs: [['a', 'A', 1], ['b', 'B', 1]], v: { names: 'n1', '2h': v, oh: v }, rec: { '2h': 0.4, oh: 0.4 }, ...more });
const page = (live) => { const asked = []; const c = { document: {}, applyAlgorithm: () => '', SOLVED_FACELETS: '', AlgTools: {}, fetch: async (u, o = {}) => { asked.push(u); const a = u.replace('data/algs/', ''); let j;
  if (a.startsWith('manifest.json?v=')) j = { sets: [set('1')], sources: [], mirror: 'm1' }; else if (a === 'manifest.json') { assert.strictEqual(o.cache, 'no-store'); j = live.manifest; } else if (a === `oll/all.2h.json?v=${live.v}`) j = { c: [['a', '', [[`list ${live.v}`, 0, 0, 1, 1]]], ['b', '', [['x', 0, 0, 1, 1]]]] };
  return { ok: !!j, status: j ? 200 : a.startsWith('oll') ? 409 : 404, json: async () => j }; } }; vm.runInNewContext(CODE, c); return { D: c.AlgData, asked }; };
(async () => {
  let p = page({ v: '1' }); assert.strictEqual((await p.D.subset('oll', 0, '2h'))[0].top.alg, 'list 1'); assert.strictEqual(p.asked.length, 2);
  p = page({ v: '2', manifest: { sets: [set('2')], mirror: 'm2' } }); assert.strictEqual((await p.D.subset('oll', 0, '2h'))[0].top.alg, 'list 2');
  for (const other of [{ v: { names: 'n2', '2h': '2', oh: '2' } }, { subs: [['a', 'A', 2]] }]) { p = page({ v: '2', manifest: { sets: [set('2', other)] } }); await assert.rejects(p.D.subset('oll', 0, '2h')); }
  p = page({ v: '2', manifest: null }); await assert.rejects(p.D.subset('oll', 0, '2h'));
  console.log('renewed lists: read when the cases are the same, else the page says it could not load them');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
