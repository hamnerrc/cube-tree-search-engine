// How long the Solve page takes to show a pair, and how good what it shows first is, in headless Chrome.
//   node tools/first-picks.js [scrambles=3]     (tools/quiet.sh node ... pauses the research searches)
// Per scramble: the first pick is taken as the cross, then every list of the next step is timed: when something
// shows, how far its best is above the finished list's best (tpp), when the best is the final one, when it is done.
const N = Number(process.argv[2]) || 3;
const SCRAMBLES = ["D2 L2 F2 U' B2 U R2 U' F2 D2 R2 B' L' D R' B2 F' U L2 U'", "R2 U2 L D' R' F' B' R F' R F2 D2 R2 F D2 B2 D2 L F2 D2", "D2 B2 L2 U' R2 D L2 U' B2 D' F' U2 L' F2 R' B U' R2 F' U2", "F2 U R2 D' L2 U2 R2 B2 D B2 L' U B R' D2 F L2 U' B D'", "L2 D B2 U' F2 R2 U B2 L2 D2 F R' B2 U L B' D' F2 R U2"].slice(0, N);
process.argv.length = 2;
require('../test/browser-page')(async ({ ev, until, go }) => {
  for (const s of SCRAMBLES) {
    await go('index.html');
    await ev(`(()=>{localStorage.clear();const p=cubeProfiles.create({name:'t',onboarded:true,answers:{speed:9,colours:['white']}});cubeProfiles.signIn(p.id);
      localStorage.setItem(scopedKey(STORAGE_KEY),JSON.stringify(normalizeCriteria({colors:['white'],advanced:['xcross'],scrambles:[${JSON.stringify(s)}],version:CRITERIA_VERSION})));return 1})()`);
    await go('solver.html');
    const done = "document.getElementById('search-status').dataset.state === 'done' && document.querySelectorAll('#picks .pick').length > 1";
    const first = await until(done, 60000);
    await ev(`(()=>{window.CUBETREE_TRACE=[];window.L=[];window.CUBETREE_SHOWN=null;const t0=performance.now();
      window.W=setInterval(()=>{const c=window.CUBETREE_SHOWN;if(c&&c!==window.LAST){window.LAST=c;L.push([Math.round(performance.now()-t0),c.length?c[0].tpp:null,c.length?c[0].coreAlg:'',c.length])}},20);
      document.querySelector('#picks .pick').click();return 1})()`);
    await until(done, 90000); await ev('clearInterval(W)');
    const L = (await ev('L')).filter(x => x[3]), end = L[L.length - 1], same = L.find(x => x[2] === end[2]);
    console.log(`cross ${first} ms | pair shown ${L[0][0]} ms, ${(100 * (L[0][1] / end[1] - 1)).toFixed(1)}% above the best | best there at ${same[0]} ms | done ${end[0]} ms | ${L.length} lists`);
  }
});
