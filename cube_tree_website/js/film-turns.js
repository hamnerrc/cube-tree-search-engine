/**
 * One search at a time for the turns of a filmed solve (film/film-search.wasm), beside the film reader. in: { input, args }; out: { answer } or { failed }
 */
'use strict';
importScripts('../film/film-search.js?v=29971151');

const ready = (async () => {
  const [wasm, algs] = await Promise.all(['../film/film-search.wasm?v=29971151', '../film/algs.bin?v=29971151'].map(async (a) => { const r = await fetch(a); if (!r.ok) throw new Error(a); return new Uint8Array(await r.arrayBuffer()); }));
  return { program: await WebAssembly.compile(wasm), algs };
})();
ready.catch(() => {});      // (told with the first question)
async function turns({ input, args }) {
  const { program, algs } = await ready;
  // (a fresh one each time: it ends with its answer)
  const M = await FilmSearch({ instantiateWasm: (imports, ok) => { WebAssembly.instantiate(program, imports).then(x => ok(x, program)); return {}; }, noInitialRun: true, noExitRuntime: true, print: () => {}, printErr: () => {} });
  M.FS.writeFile('/in', input); M.FS.writeFile('/algs.bin', algs);
  let code = 0; try { code = M.callMain(['/in', '/out', ...args]); } catch (e) { if (e.name !== 'ExitStatus') throw e; code = e.status; }
  if (code) throw new Error(`search ${code}`);
  return JSON.parse(M.FS.readFile('/out', { encoding: 'utf8' }));
}
onmessage = e => turns(e.data).then(answer => postMessage({ answer }), x => postMessage({ failed: String((x && x.message) || x) }));
