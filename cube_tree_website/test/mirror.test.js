// The lists for the other turning hand (js/alg-data.js '2hm' / 'ohm', data/algs/mirror.json): every alg, replayed.
const assert = require('assert'), fs = require('fs'), path = require('path');
const js = f => path.join(__dirname, '..', 'js', f), D = path.join(__dirname, '..', 'data', 'algs');
for (const f of ['script.js', 'facelet-cube.js', 'alg-tools.js', 'alg-sets.js']) Object.assign(global, require(js(f)));
const T = AlgTools;
global.fetch = async (u) => { const f = path.join(D, u.split('data/algs/')[1].split('?')[0]); return { ok: fs.existsSync(f), json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; };
const AlgData = new Function('AlgTools', 'fetch', 'module', `${fs.readFileSync(js('alg-data.js'), 'utf8')}\nreturn AlgData;`)(T, global.fetch, undefined);
(async () => {
  for (const f of 'URFDLBurfdlbMESxyz') for (const m of ['', "'", '2']) assert.strictEqual(T.mirrorAlg(f + m), AlgSets.mirrorAlg(f + m), f + m);
  const some = 'RULDFBRRDLUUBFDLRUDFBLURDBFLURDFBLUDRFBLURDBFLURFDBLUR'; assert.strictEqual(T.mirrorState(some), AlgSets.mirrorLabels(some)); console.log('PASS: mirrored moves and pictures, as the cube gives them');
  const M = await AlgData.manifest(); let n = 0, cases = 0; const turned = [];
  for (const S of M.sets) {
    const open = S.id === 'eolr' || S.menu === 'Mehta', step = Math.max(1, Math.floor(S.subs.length / 6));
    let finished = null;
    if (open) { const l = (await Promise.all(S.subs.map((_, k) => AlgData.subset(S.id, k, '2h')))).flat(); finished = T.finishedStates(l.flatMap(c => c.algs.map(a => [T.mirrorState(c.state), T.mirrorAlg(a.pre), T.mirrorAlg(a.alg), a.post ? T.mirrorAlg(a.post) : '']))); }
    for (let k = 0; k < S.subs.length; k += step) for (const h of ['2h', 'oh']) {
      const own = await AlgData.subset(S.id, k, h), l = await AlgData.subset(S.id, k, `${h}m`);
      assert.strictEqual(l.length, own.length);
      l.forEach((c, i) => {
        cases++;
        assert.ok(c.state === own[i].state || c.state === T.mirrorState(own[i].state));
        // (an alg that takes out another open slot does not end in the set's own picture)
        for (const a of c.algs.filter(x => !x.open).slice(0, 6)) {
          n++;
          const end = T.act([...c.state], [a.pre, ...a.alg.split(' '), ...String(a.post || '').split(' ')]).join(''), toks = a.alg.split(' ');
          const good = open ? finished.has(end) || ['', 'D', 'D2', "D'"].slice(0, S.menu === 'Mehta' ? 4 : 1).some(d => [0, 1, 2, 3].some(u => finished.has(T.act([...end], [T.U_OF[u], d]).join('')))) : T.ends(S.roles, T.inverse(toks)).some(([slice, hold]) => [0, 1, 2, 3].some(b => (S.last ? !b : true) && T.act(T.act(T.act(T.recolour(T.solvedView(S.roles).join(''), b), slice), hold), []).join('') === end));
          if (!good) turned.push(`${S.id} ${h} case ${k}/${i} ${a.pre || '-'} | ${a.alg} | ${a.post || '-'}`);
        }
        if (c.algs.length) assert.strictEqual(c.top.cs, c.algs[0].cs);
      });
    }
  }
  assert.deepStrictEqual(turned.slice(0, 8), [], `${turned.length} of ${n}`);
  // Sune: the best alg for the other hand is the best Antisune, mirrored
  const at = (await AlgData.names('oll')).flat(), k0 = async (id, h) => { let i = at.findIndex(c => c[0] === id), k = 0; while (i >= M.sets[0].subs[k][2]) i -= M.sets[0].subs[k++][2]; return (await AlgData.subset('oll', k, h))[i]; };
  assert.strictEqual((await k0('oll/oll-27', '2hm')).algs[0].alg, T.mirrorAlg((await k0('oll/oll-26', '2h')).algs[0].alg));
  console.log(`PASS: ${n} algs of ${cases} cases solve them with the other hand; Sune by ${(await k0('oll/oll-27', '2hm')).algs[0].alg}`);
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
