// Under the algs of a case (js/case-panel.js): its relatives by number, what to do from each side (replayed), the cases that look most alike.
const assert = require('assert'), fs = require('fs'), path = require('path'), js = f => path.join(__dirname, '..', 'js', f), D = path.join(__dirname, '..', 'data', 'algs'), read = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
Object.assign(global, require(js('facelet-cube.js')), require(js('alg-tools.js')), require(js('script.js')), require(js('case-diagram.js')), require(js('drill.js')));
const M = read('manifest.json'); global.AlgData = { set: id => M.sets.find(s => s.id === id) };
const { CasePanel: P } = require(js('case-panel.js')), T = AlgTools;
const list = id => read(`${id}/all.2h.json`).c.map(([, state, algs]) => ({ state, algs: algs.map(([alg, pre, post, cs]) => ({ alg, pre, post, cs })) })), names = id => read(`${id}/names.json`).flat().map(x => x[1]);
// numbers across subsets and sets
const z = AlgData.set('zbll'); assert.deepStrictEqual(P.placed('zbll', z.subs[0][2] + 3), { set: 'zbll', k: 1, i: 3 }); assert.deepStrictEqual(P.placed('pll', 21 + 2, ['oll']), { set: 'oll', k: P.placed('oll', 2).k, i: P.placed('oll', 2).i }); assert.strictEqual(P.placed('pll', 21), null);
// known relatives: A+ and A- are each other's inverse, J and L mirrors; the T perm is its own
const pll = names('pll'), R = read('relatives/pll.json'), rel = n => P.relativesOf(R, 'pll', P.placed('pll', pll.indexOf(n)).k, P.placed('pll', pll.indexOf(n)).i, '2h').map(r => `${r.ways.join('')}:${r.self ? 'self' : pll[M.sets.find(s => s.id === 'pll').subs.slice(0, r.k).reduce((a, s) => a + s[2], 0) + r.i]}`);
console.log(['A+', 'J', 'T', 'Ga', 'H'].map(n => `${n} ${rel(n).join(' ')}`).join('\n'));
assert.ok(rel('A+').some(x => /i.*:A-/.test(x))); assert.ok(rel('J').some(x => /m.*:L$/.test(x))); assert.deepStrictEqual(rel('T'), ['mib:self']);
// from each side: every row does the picture it stands beside
let rows = 0;
for (const id of ['pll', 'oll', 'coll', 'cmll', 'ell']) for (const [i, c] of list(id).entries()) {
  const S = AlgData.set(id), l = P.sides(S.roles, c.state, c.algs.slice(0, 12), () => 0); assert.ok(l.length >= 1 && l.length <= 4, `${id} ${i}`);
  assert.strictEqual(l[0].state, c.state); assert.strictEqual(new Set(l.map(r => r.state)).size, l.length);
  for (const r of l) { rows++; const f = T.fit(S.roles, r.state, r.alg.split(' ')); assert.ok(f && f.pre === r.pre && f.post === r.post); }
  // all four ways it can lie are there: any alg leaves the case solved from one of them
  if (i % 7 === 0) for (const u of T.U_OF) { const lies = P.turned(c.state, T.U_OF.indexOf(u)).join(''); assert.ok(l.some(r => r.state === lies), `${id} ${i} ${u}: ${lies}`); }
}
const n = P.sides(AlgData.set('pll').roles, list('pll')[pll.indexOf('H')].state, list('pll')[pll.indexOf('H')].algs, () => 0).length; assert.strictEqual(n, 1, 'H looks the same from everywhere');
// alike: sorted, never itself, a picture of that case
const oll = list('oll').map(c => c.state), a = P.alike(oll, 10); assert.strictEqual(a.length, 3); assert.ok(a.every((x, j) => x.i !== 10 && x.n > 0 && (!j || x.n >= a[j - 1].n) && x.view.length === 54));
console.log(`case panel passes: ${rows} rows from a side`);
