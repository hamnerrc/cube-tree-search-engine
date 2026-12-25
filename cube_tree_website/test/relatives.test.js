// data/algs/relatives: every kind of relation in every set, replayed on the cube: the alg mirrored, turned backwards, or both, solves the case it is said to.
const assert = require('assert'), fs = require('fs'), path = require('path');
const js = f => path.join(__dirname, '..', 'js', f), D = path.join(__dirname, '..', 'data', 'algs'), read = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const { AlgTools: T } = require(js('alg-tools.js')), { unpack } = require('../../research/tools/relatives.js');
const M = read('manifest.json'), byId = Object.fromEntries(M.sets.map(s => [s.id, s])), toks = a => a.split(' ').filter(Boolean);
const lists = {}, list = (id, h) => { const S = byId[id]; return lists[id + h] || (lists[id + h] = S.whole ? read(`${id}/all.${h}.json`).c : S.subs.flatMap(([f]) => read(`${id}/${f}.${h}.json`).c)); };
const several = S => S.id === 'eolr' || S.menu === 'Mehta', finished = {};
const POST = p => (typeof p === 'string' ? p : T.U_OF[p]);
// does this alg do the case, the cube turned first to where the alg has it? (an alg that ends with the cube tilted starts tilted when it goes backwards)
const HOLDS = ['', 'x', "x'", 'x2', 'z', "z'"].flatMap(a => ['', 'y', "y'", 'y2'].map(b => toks(`${a} ${b}`)));
function solves(S, state, list0) {
  if (several(S)) { const f = finished[S.id] || (finished[S.id] = T.finishedStates(list(S.id, '2h').flatMap(c => c[2].slice(0, 3).map(a => [c[1], T.U_OF[a[1]], a[0], POST(a[2])])))); return HOLDS.some(r => T.fitFinished(state, [...r, ...list0], f, S.menu === 'Mehta')); }
  return HOLDS.some(r => T.fit(S.roles, state, [...r, ...list0]));
}
const WAY = { m: a => toks(T.mirrorAlg(a)), i: a => T.inverse(toks(a)), b: a => T.inverse(toks(T.mirrorAlg(a))) };
const turns = (l) => { const t = T.faceTurns(l); while (t.length && t[0][0] === 'U') t.shift(); while (t.length && t[t.length - 1][0] === 'U') t.pop(); return t.length; };
// (made by research/tools/relatives.js after an export; a set added since then has none yet)
const made = S => fs.existsSync(path.join(D, 'relatives', S.whole ? `${S.id}.json` : S.id));
let cases = 0, algs = 0, elsewhere = 0; const bad = [];
for (const S of M.sets) {
  if (!made(S)) continue;
  const own = { '2h': list(S.id, '2h'), oh: list(S.id, 'oh') }, step = Math.max(1, Math.floor(S.n / 60));
  // a case by its number: of the set, or of the sets after it
  const at = (far, n, h) => { if (n < S.n) return [S, own[h][n]]; let k = n - S.n; for (const id of far) { if (k < byId[id].n) return [byId[id], list(id, h)[k]]; k -= byId[id].n; } return null; };
  let from = 0;
  for (const [file, , count] of S.whole ? [['', '', S.n]] : S.subs) {
    const R = read(S.whole ? `relatives/${S.id}.json` : `relatives/${S.id}/${file}.json`);
    for (let k = from % step ? step - from % step : 0; k < count; k += step) {
      const c = from + k, state = own['2h'][c][1];
      for (const w of ['m', 'i', 'b']) {
        const to = R[w] ? R[w][k] : -1;
        if (to >= 0) { cases++; const [X, t] = at(R.far, to, '2h'); if (!solves(S, state, WAY[w](t[2][0][0]))) bad.push(`${S.id} ${c} ${w} ${X.id} ${to}`); }
        for (const h of ['2h', 'oh']) {
          const l = unpack(R[h][w] ? R[h][w][k] : 0); if (!l) continue;
          algs++; const a = own[h][c][2][l.own][0], [X, t] = at(R.far, l.to, h), b = t[2][l.other][0];
          if (to >= 0 && l.to !== to) bad.push(`${S.id} ${c} ${w}: the alg goes to ${l.to}, the position to ${to}`);
          if (!solves(X, t[1], WAY[w](a)) || turns(WAY[w](a)) !== turns(toks(b))) bad.push(`${S.id} ${h} ${c} ${w}: ${a} | ${b}`);
        }
      }
      for (const h of ['2h', 'oh']) { const l = R[h].also[k] || []; for (let q = 0; q < Math.min(l.length, 12); q += 4) { elsewhere++; const a = own[h][c][2][l[q]][0], X = byId[R.sets[l[q + 1]]], t = list(X.id, h)[l[q + 2]]; if (!solves(X, t[1], toks(a)) || turns(toks(a)) !== turns(toks(t[2][l[q + 3]][0]))) bad.push(`${S.id} ${h} ${c} in ${X.id}: ${a}`); } }
    }
    from += count;
  }
}
assert.deepStrictEqual(bad.slice(0, 8), [], `${bad.length} wrong`);
assert.ok(cases > 500 && algs > 500);
{
  // what every solver knows: Sune and Antisune are mirrors and inverses, U perms are each other's inverse and mirror, T and Y perms their own inverse
  const N = id => read(`${id}/names.json`).flat().map(x => x[0]), R = id => read(`relatives/${id}.json`), oll = N('oll'), pll = N('pll'), O = R('oll'), P = R('pll');
  assert.strictEqual(O.m[oll.indexOf('oll/oll-27')], oll.indexOf('oll/oll-26'));
  assert.strictEqual(unpack(O['2h'].i[oll.indexOf('oll/oll-27')]).to, oll.indexOf('oll/oll-26'));
  for (const [a, b] of [['ua', 'ub'], ['aa', 'ab']]) { assert.strictEqual(P.i[pll.indexOf(`pll/${a}`)], pll.indexOf(`pll/${b}`)); assert.strictEqual(P.m[pll.indexOf(`pll/${a}`)], pll.indexOf(`pll/${b}`)); }
  for (const a of ['t', 'y', 'f', 'v', 'h', 'z', 'e', 'na']) assert.strictEqual(P.i[pll.indexOf(`pll/${a}`)], pll.indexOf(`pll/${a}`), a);
}
console.log(`PASS: ${cases} relations of cases, ${algs} of algs, ${elsewhere} algs in other sets replayed`);
