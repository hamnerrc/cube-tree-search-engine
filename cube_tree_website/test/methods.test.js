// data/methods.json (research/tools/export-ranking.js) and the Methods page's rule for comparing two methods
const assert = require('assert'), fs = require('fs'), path = require('path');
const { METHOD_LIST } = require('../js/methods.js'), { CAPTIONS } = require('../js/captions.js'), { MethodsPage } = require('../js/methods-ui.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/methods.json'), 'utf8')), M = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/algs/manifest.json'), 'utf8'));
const cfop = D.methods.find(m => m.id === 'CFOP');
assert.deepStrictEqual(D.methods.map(m => m.id).sort(), METHOD_LIST.filter(m => !m.unranked).map(m => m.id).sort());
for (const m of D.methods) {
  assert.ok(CAPTIONS[`methods.group.${m.group}`] && CAPTIONS[`methods.sure.${m.sure}`], m.id);
  assert.ok(m.cases > 0 && m.moves > 30 && m.steps.length > 2 && m.steps.every(s => s[1] >= 3), m.id);
  if (m.id !== 'CFOP') assert.strictEqual(MethodsPage.verdict(m, cfop), m.group, `${m.id}: the page's rule and the report's`);
  for (const o of D.methods) { // both ways round, the same answer
    const flip = { faster: 'slower', likelyFaster: 'likelySlower', slower: 'faster', likelySlower: 'likelyFaster', same: 'same', open: 'open' };
    if (o !== m) assert.strictEqual(MethodsPage.verdict(o, m), flip[MethodsPage.verdict(m, o)]);
  }
}
// in the better supported model's order
for (let i = 1; i < D.methods.length; i++) assert.ok(D.methods[i].gap[1] >= D.methods[i - 1].gap[1]);
// one hand: the same methods, nothing called sure, the methods with real solves told by their number; at equal speed the pros' CFOP and Roux are equally fast: no verdict between them
{
  global.Hand = { get: () => 'oh' }; const O = D.oh.methods, base = O.find(m => m.id === 'CFOP'); MethodsPage.use(D);
  assert.deepStrictEqual(O.map(m => m.id).sort(), D.methods.map(m => m.id).sort());
  for (const m of O) {
    assert.ok(['likelyFaster', 'same', 'likelySlower', 'open'].includes(m.group), m.id); assert.ok(m.cases > 0 && m.steps.length > 2 && CAPTIONS[`methods.sure.${m.sure}`], m.id);
    if (m.id !== 'CFOP') assert.strictEqual(MethodsPage.verdict(m, base), m.group, `${m.id}, one hand`);
  }
  assert.strictEqual(O.find(m => m.id === 'Roux-EOLR').group, 'same'); for (let i = 1; i < O.length; i++) assert.ok(O[i].gap[0] >= O[i - 1].gap[0]);
  delete global.Hand;
}
assert.ok(M.sets.length > 20);
const report = fs.readFileSync(path.join(__dirname, '../data/methods-report.html'), 'utf8');
assert.ok(!/\.js|\.json|\.sh|developer|v5b/i.test(report), 'no file names or working notes in the report');
const count = t => [(report.match(new RegExp(`<${t}[ >]`, 'g')) || []).length, (report.match(new RegExp(`</${t}>`, 'g')) || []).length];
for (const t of ['ul', 'ol', 'li', 'p', 'table', 'tr', 'td', 'b']) assert.strictEqual(...count(t), t);
console.log(`PASS: ${D.methods.length} methods placed as in the report; the report's page is well formed`);
