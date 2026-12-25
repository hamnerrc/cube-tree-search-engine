// js/set-pictures.js: for every alg set the stickers of one of its cases, the picture in the list of the sets. Run it after a set is added:
//   node tools/set-pictures.js
const fs = require('fs'), path = require('path'), at = (...p) => path.join(__dirname, '..', ...p);
globalThis.fetch = async f => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(at(String(f).replace(/^\.\.\//, '').replace(/\?.*/, '')), 'utf8')) });
globalThis.document = {};
const AlgData = new Function(`${fs.readFileSync(at('js/alg-data.js'), 'utf8')}\nreturn AlgData;`)();
(async () => {
  await AlgData.manifest();
  const out = {}; let n = 0;
  for (const S of AlgData.sets()) {
    // (sets beside each other show different cases)
    const k = Math.floor(S.subs.length / 2), l = await AlgData.subset(S.id, k, '2h'); out[S.id] = l[(n++ * 7 + 3) % l.length].state;
  }
  fs.writeFileSync(at('js/set-pictures.js'), `// One case of every alg set, for the list of the sets (tools/set-pictures.js)\n'use strict';\n\nconst SET_PICTURES = {\n${Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: '${v}',`).join('\n')}\n};\nif (typeof module !== 'undefined' && module.exports) module.exports = { SET_PICTURES };\n`);
  console.log(Object.keys(out).length, 'sets');
})();
