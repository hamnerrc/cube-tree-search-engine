// A copy of the site as tools/deploy.sh would put it on the live address, under a version of one's own, for the browser tests:
//   copySite({ v, from, release: with release.json, change(root) }) -> { root, remove() }
const fs = require('fs'), os = require('os'), path = require('path'), { release } = require('../tools/release.js');
function copySite({ v, from = path.join(__dirname, '..'), whole = true, change = null }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-site-')), own = path.join(__dirname, '..');
  const copy = (a, b) => fs.cpSync(a, b, { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
  for (const f of ['js', 'crossSolver', 'pseudoCrossSolver', 'stepsearch', 'data/train', 'data/algs', 'data/finals.json', 'css', 'styles.css', 'sw.js', 'index.html', 'solver.html', 'algs.html', 'train.html', 'comp.html', 'solves.html']) if (fs.existsSync(path.join(from, f)) || fs.existsSync(path.join(own, f))) copy(path.join(fs.existsSync(path.join(from, f)) ? from : own, f), path.join(root, f));
  fs.symlinkSync(path.join(own, 'data/f2l_nodes_and_edges.json'), path.join(root, 'data/f2l_nodes_and_edges.json'));
  for (const f of [...fs.readdirSync(root).filter(x => x.endsWith('.html')), ...fs.readdirSync(path.join(root, 'js')).map(x => `js/${x}`)]) { const at = path.join(root, f), t = fs.readFileSync(at, 'utf8'), n = t.replace(/(\.(?:js|css|json)\?v=)\d+/g, `$1${v}`); if (n !== t) fs.writeFileSync(at, n); }
  if (change) change(root);
  if (whole && fs.existsSync(path.join(root, 'js/offline-keep.js'))) fs.writeFileSync(path.join(root, 'release.json'), JSON.stringify(release(root)));
  return { root, remove: () => fs.rmSync(root, { recursive: true, force: true }) };
}
module.exports = { copySite };
