#!/usr/bin/env node
// What belongs to a release, for sw.js:  node tools/release.js <site folder> [the version, else the one in its pages]
// Writes release.json there: { v, pages: { page: [numbers of its files] }, late: [numbers], files: [[address, hash, kilobytes to load]], lists: { address: [hash, kilobytes] } }
//   late: the older search, loaded only by who uses it;  files: the pages and everything they load by itself or when it is needed, with the address they ask for; lists: the alg lists the manifest names
// deploy.sh runs it once the versions are written. A page asks for something that is not there: it stops.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const PAGES = ['index.html', 'solver.html', 'algs.html', 'train.html', 'comp.html', 'solves.html'];

function release(site) {
  const at = f => path.join(site, f), text = f => fs.readFileSync(at(f), 'utf8'), has = f => fs.existsSync(at(f)) && fs.statSync(at(f)).isFile();
  const bare = a => a.split('?')[0], size = f => Math.ceil(zlib.gzipSync(fs.readFileSync(at(f))).length / 102.4) / 10, hash = f => crypto.createHash('sha1').update(fs.readFileSync(at(f))).digest('hex').slice(0, 10);
  const files = [], number = new Map();
  const add = (a) => { if (!number.has(a)) { if (!has(bare(a))) throw new Error(`missing: ${a}`); number.set(a, files.length); files.push([a, hash(bare(a)), size(bare(a))]); } return number.get(a); };
  const v = (text('solver.html').match(/styles\.css\?v=(\d+)/) || [])[1], word = (f, re) => { const m = text(f).match(re); if (!m) throw new Error(`${f}: ${re} is not there`); return m[1]; };
  // addresses that are put together while the page runs; those of the older search are late
  const E = `v=${word('js/solver-ui.js', /ENGINE_VERSION = '(\w+)'/)}`, G = `${E}&glue=${word('js/solver-ui.js', /ENGINE_GLUE_VERSION = '(\w+)'/)}`, S = `v=${JSON.parse(text('data/train/steps.json')).engine}`;
  const old = [...text('js/solver-ui.js').match(/oldScripts = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => `${m[1]}?v=${v}`).concat(`js/postprocess-worker.js?v=${v}`, ...['worker-persistent.js', 'solver.js', 'solver.wasm'].map(f => `crossSolver/${f}?${G}`), ...['worker3.js', 'pseudo.js', 'pseudo.wasm'].map(f => `pseudoCrossSolver/${f}?${E}`));
  const later = {
    'js/postprocess-worker.js': [...text('js/postprocess-worker.js').matchAll(/`([\w-]+\.js)\$\{version\}`/g)].map(m => `js/${m[1]}?v=${v}`),
    'js/step-worker.js': [`stepsearch/stepsearch.wasm?${S}`, ...fs.readdirSync(at('data/train')).filter(f => f.endsWith('.bin')).map(f => `data/train/${f}?${S}`)],
  };
  // (index.html loads script.js for the settings only, not for its cube tree)
  const NOT = { 'index.html': /^data\/f2l_/ };
  // everything a file names with a version, from the site's folder or from its own
  function named(f) {
    const out = [];
    for (const m of text(f).matchAll(/["'`]([\w./-]+\.(?:js|css|json|wasm|bin)\?v=\d+[^"'`$]*)["'`]/g)) {
      const a = m[1].replace(/&amp;/g, '&'), beside = path.posix.normalize(`${path.posix.dirname(f)}/${a}`), full = has(bare(a)) ? a : beside;
      if (!has(bare(full))) throw new Error(`missing: ${a} (${f})`);
      out.push(full);
    }
    return out.concat(later[f] || []);
  }
  const pages = {};
  for (const page of PAGES) {
    const seen = new Set(), go = (f) => { for (const a of named(f)) { if (seen.has(a) || (NOT[page] && NOT[page].test(a))) continue; seen.add(a); if (/\.js$/.test(bare(a))) go(bare(a)); } };
    go(page);
    pages[page] = [...seen].map(add);
  }
  // (what a page loads anyway is not late)
  const late = [], seen = new Set(old), go = (a) => { if (!files.some(f => f[0] === a)) late.push(a); if (/\.js$/.test(bare(a))) for (const b of named(bare(a))) if (!seen.has(b)) { seen.add(b); go(b); } };
  old.forEach(go);
  for (const page of PAGES) add(page);
  const man = JSON.parse(text('data/algs/manifest.json')), lists = {}, list = (a) => { const f = `data/algs/${bare(a)}`; if (!has(f)) throw new Error(`missing: ${a}`); lists[a] = [hash(f), size(f)]; };
  for (const s of man.sets) { list(`${s.id}/names.json?v=${s.v.names}`); for (const h of ['2h', 'oh']) for (const k of s.whole ? ['all'] : s.subs.map(x => x[0])) list(`${s.id}/${k}.${h}.json?v=${s.v[h]}`); }
  // (the index of the typed algs)
  const under = d => fs.readdirSync(at(`data/algs/${d}`), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? under(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  if (man.index) for (const f of under('index')) { const h = man.index[f.split('/')[1].replace('.json', '')]; if (h && f.endsWith('.json')) list(`${f}?v=${h}`); }
  if (man.worth) list(`worth/worth.json?v=${man.worth.worth}`);
  if (man.mirror) list(`mirror.json?v=${man.mirror}`);
  return { v, pages, late: late.map(add), files, lists };
}
module.exports = { release, PAGES };
if (require.main === module) {
  const site = process.argv[2] || path.join(__dirname, '..'), r = release(site), out = JSON.stringify(r);
  fs.writeFileSync(path.join(site, 'release.json'), out);
  console.log(`release ${r.v}: ${r.files.length} files (${PAGES.map(p => `${p} ${Math.round(r.pages[p].reduce((n, i) => n + r.files[i][2], 0))} KB`).join(', ')}, the older search ${Math.round(r.late.reduce((n, i) => n + r.files[i][2], 0))} KB), ${Object.keys(r.lists).length} lists, release.json ${Math.round(out.length / 1024)} KB`);
}
