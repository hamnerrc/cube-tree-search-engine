// The site's second language (js/lang.js, js/zh.js):  node test/lang.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { CAPTIONS, caption } = require('../js/captions.js'), { ZH } = require('../js/zh.js'), { Lang } = require('../js/lang.js');
const holes = t => [...new Set(t.match(/\{\w+\}/g) || [])].sort().join(), moves = t => (t.match(/\b[RLUDFB]w?[2']?(?= )|[\d,.]*\d+/g) || []).sort().join(' ');

// every sentence, with the same blanks; no numbers lost
assert.deepStrictEqual(Object.keys(ZH.captions).filter(k => !(k in CAPTIONS)), []); assert.deepStrictEqual(Object.keys(CAPTIONS).filter(k => !ZH.captions[k]), []);
for (const [k, t] of Object.entries(ZH.captions)) { assert.strictEqual(holes(t), holes(CAPTIONS[k]), k); for (const n of (CAPTIONS[k].match(/\d+,\d{3}/g) || [])) assert.ok(t.includes(n), `${k}: ${n}`); }
for (const [k, t] of Object.entries(ZH.words)) { assert.strictEqual(k, k.toLowerCase()); assert.strictEqual(holes(t), holes(k), k); assert.strictEqual((t.match(/\{\}/g) || []).length, (k.match(/\{\}/g) || []).length, k); }

// what stands in the pages
const plain = t => t.replace(/&lsaquo;/g, '‹').replace(/&rsaquo;/g, '›').replace(/&larr;/g, '←').replace(/&rarr;/g, '→').replace(/&uarr;/g, '↑').replace(/&darr;/g, '↓').replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/&\w+;/g, '').replace(/\s+/g, ' ').trim();
const SAME = /^(cubetree|cube|ok|dnf|[a-z]*ll|[a-z]*ls|tps|stm|htm|etm|x|y|z|esc|backspace|tab)$/i;
Lang.use(ZH);
for (const f of fs.readdirSync(ROOT).filter(x => x.endsWith('.html'))) {
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, '');
  for (const m of t.matchAll(/>([^<]+)<| (?:title|placeholder|aria-label)="([^"]+)"/g)) { const s = plain(m[1] || m[2]); if (/[A-Za-z]{2}/.test(s) && !SAME.test(s)) assert.notStrictEqual(Lang.word(s), s, `${f}: "${s}" has no Chinese`); }
}
assert.strictEqual(Lang.word('12 s average'), '平均 12 秒'); assert.strictEqual(Lang.word('Pair 12'), '第 12 类'); assert.strictEqual(Lang.word('Pair choice'), 'Pair choice'); assert.strictEqual(Lang.word("R U R' U'"), "R U R' U'"); assert.strictEqual(Lang.word('constructor'), 'constructor');
global.Lang = Lang; assert.strictEqual(caption('ask.is', { step: 'Cross' }), '提问：十字'); assert.ok(!/\{/.test(caption('algs.grips', { n: 2 })));
console.log(`Chinese: ${Object.keys(ZH.captions).length} sentences and ${Object.keys(ZH.words).length} words, nothing on the pages left out`);
