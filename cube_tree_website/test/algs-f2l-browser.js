// The F2L sets on the algs page: each slot's pictures from its own side, the sheets' order, algs that need another
// slot open named and listed last, and the other hand's front right pair taken from the front left one.
//   node test/algs-f2l-browser.js [folder for pictures]
require('./browser-page')(async ({ ev, until, go, sleep, shot }) => {
  const ok = (c, t) => { if (!c) throw new Error(t); console.log(t); };
  const open = async (at) => {
    await go('index.html'); await go(`algs.html#${at}`);
    await until(`document.querySelectorAll('.case-tile').length > 30 && document.querySelector('.case-tile').dataset.set === '${at.split('/')[0]}' && document.querySelectorAll('#alg-list .alg-move').length > 0`); await sleep(400);
  };
  const algs = () => ev("[...document.querySelectorAll('#alg-list .alg-move')].map(e => ({ alg: e.dataset.alg, open: (e.querySelector('.src[title]:not([title=\"\"])') || { textContent: '' }).textContent }))");
  await go('index.html');
  await ev("(() => { const p = cubeProfiles.create({ name: 'test', onboarded: true, answers: { speed: 12, colours: ['white'], method: { '2h': 'CFOP', oh: 'CFOP' } } }); cubeProfiles.signIn(p.id); return 1; })()");
  const seen = {};
  for (const [set, name] of [['f2l-fr', 'front right'], ['f2l-fl', 'front left'], ['f2l-br', 'back right'], ['f2l-bl', 'back left']]) {
    await open(`${set}/f2l-1`);
    ok(await ev("document.getElementById('case-title').textContent") === `F2L 1, ${name}`, `F2L 1, ${name}`);
    const names = await ev("[...document.querySelectorAll('.case-tile .case-name')].map(e => e.textContent)");
    ok(names[0] === 'F2L 1' && names.length === 41 && names[40] === 'F2L 41', `${set}: ${names.length} cases, from ${names[0]} to ${names[40]}`);
    // the corner stands above the slot, and the slot is at the front right of the picture
    const c = await ev(`AlgData.subset('${set}', AlgData.set('${set}').subs.findIndex(s => s[0] === 'free-pairs'), '2h').then(l => { const s = l[0].state, side = AlgData.set('${set}').side; return (side ? AlgTools.act([...s], [side]) : [...s]).filter((_, i) => [8, 9, 20].includes(i)).join(''); })`);
    ok(/D/.test(c) && !/[.U]/.test(c), `${set}: the corner of the pair is at the front right of its picture (${c})`);
    ok((await ev("document.getElementById('case-sub').textContent")).includes(`seen from the ${name}`) === (set !== 'f2l-fr'), `${set}: says where it is seen from`);
    // the cube that plays is seen from there too: its front and right faces have the colors of the tile's
    const faces = await ev(`(() => {
      const big = document.getElementById('case-cube'), g = big.getContext('2d');
      const most = (x0, x1) => { const n = {}; for (let x = x0; x < x1; x += 0.01) for (let y = 0.5; y < 0.72; y += 0.01) { const [r, gr, b] = g.getImageData(Math.round(x * big.width), Math.round(y * big.height), 1, 1).data; const c = Math.max(r, gr, b) - Math.min(r, gr, b) < 60 ? '' : b > r && b > gr ? 'blue' : gr > r ? 'green' : gr > 0.35 * r ? 'orange' : 'red'; if (c) n[c] = (n[c] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1]).map(e => e[0])[0]; };
      return [most(0.34, 0.5), most(0.53, 0.68)].join(' ');
    })()`);
    ok(faces === { 'f2l-fr': 'green orange', 'f2l-fl': 'red green', 'f2l-br': 'orange blue', 'f2l-bl': 'blue red' }[set], `${set}: the cube shows ${faces}`);
    seen[set] = (await algs())[0].alg;
    await shot(set);
  }
  // an alg that takes out another slot says so and comes after those that keep it
  const where = await ev(`(async () => { for (const h of ['2h', 'oh']) for (let k = 0; k < 6; k++) { const l = await AlgData.subset('f2l-fr', k, h); for (const c of l) { const i = c.algs.findIndex(a => a.open); if (i >= 0) return { last: c.algs.slice(i).every(a => a.open), first: !c.algs[0].open, slots: AlgData.openSlots(c.algs[i]).join() }; } } return null; })()`);
  if (where) ok(where.last && where.first && where.slots && !/FR/.test(where.slots), `an alg with ${where.slots} open is listed after those that keep it`); else console.log('no alg needs another slot open');
  // an alg of one's own: one that keeps the slots, one that needs another open, and another case's
  const own = async (at, alg) => { await open(at); await ev(`(() => { document.getElementById('own-note').textContent = ''; document.getElementById('own-alg').value = ${JSON.stringify(alg)}; document.getElementById('own-form').requestSubmit(); return 1; })()`); await until("/^(Added|Already|This|No)/.test(document.getElementById('own-note').textContent)"); return ev("document.getElementById('own-note').textContent"); };
  const free = "R U R' U' R U R' U' R U R'", mine = await ev(`(async () => { const at = AlgData.set('f2l-fr').subs.length; for (let k = 0; k < at; k++) { const l = await AlgData.subset('f2l-fr', k, '2h'), n = (await AlgData.names('f2l-fr'))[k]; for (let i = 0; i < l.length; i++) { const f = AlgTools.fitPair(AlgData.set('f2l-fr').roles, l[i].state, ${JSON.stringify(free)}.split(' ')); if (f) return { at: n[i][0], open: f.open }; } } return null; })()`);
  ok(mine && !mine.open, `${free} is ${mine.at}`);
  ok(/^(Added|Already)/.test(await own(mine.at, free)), 'an alg of one\'s own');
  const other4 = await ev("(async () => { const n = await AlgData.names('f2l-fr'), S = AlgData.set('f2l-fr'); for (let k = 0; k < S.subs.length; k++) { const l = await AlgData.subset('f2l-fr', k, '2h'); for (let i = 0; i < l.length; i++) { const a = l[i].algs.find(x => x.open); if (a) return { at: n[k][i][0], alg: `${a.alg} U`, slots: AlgData.openSlots(a).join() }; } } return null; })()");
  if (other4) ok(/^Already/.test(await own(other4.at, other4.alg)), `an alg that needs ${other4.slots} open is known as one of the case`);
  ok(/^This/.test(await own('f2l-fr/f2l-1', free)), 'another case\'s alg is refused');
  // for the other hand
  const other = await ev("(async () => { const s = AlgData.set('f2l-fr'), k = s.subs.findIndex(x => x[0] === 'free-pairs'); const mine = (await AlgData.subset('f2l-fr', k, '2hm'))[0].algs[0].alg, l = (await AlgData.subset('f2l-fl', k, '2h')).map(c => c.algs[0] && AlgTools.mirrorAlg(c.algs[0].alg)); return { mine, there: l.includes(mine) }; })()");
  ok(other.there, `with the other hand, front right starts from ${other.mine}: front left's, mirrored`);
  console.log('f2l sets pass');
});
