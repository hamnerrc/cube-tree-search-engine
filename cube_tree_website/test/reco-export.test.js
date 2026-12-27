// Solves written out for reco.nz: the link holds the whole solve, the splits are frames of the video.
'use strict';
const assert = require('assert'), { RecoExport: R } = require('../js/reco-export.js'), { SolveShare } = require('../js/solve-share.js');
const a = { t: 2000, scramble: "R U F'", text: "x y // inspection\nF U' // cross\nR'...U U' // 1st pair", hand: '2h', result: 12.25, title: '+2', film: { bytes: 7, fps: 59.94, from: 10000, at: [[0, 500], [900, 1500, 2000]] } };
const b = { ...a, t: 1000, title: '', result: 9, film: { ...a.film, from: 1000 } }, bare = { t: 3000, scramble: 'R', text: "R' // all", hand: '2h', result: 5 };
// the frame of the start, then of the end of each step
assert.deepStrictEqual(R.splits(a, 60), [600, 630, 720]); assert.deepStrictEqual(R.splits(a, 59.94), [599, 629, 719]); assert.deepStrictEqual(R.splits({ ...a, film: { ...a.film, at: [[20, 500], [2000]] } }, 50), [501, 525, 600]);
for (const [x, fps] of [[bare, 60], [a, 0], [a, undefined], [{ ...a, text: "F U' R' // cross" }, 60]]) assert.strictEqual(R.splits(x, fps), null);
// the link, read as the site itself reads such links
const back = SolveShare.fromLink(R.link(a, 'x').replace(/%26%2345%3B/g, '-')); assert.strictEqual(back.scramble, a.scramble); assert.strictEqual(back.text, a.text); assert.ok(!/[\s']/.test(R.link(a, "a b's")));
// oldest first, one part for each video; not a part of a solve, nor one without its moves
const v = R.videos([bare, a, b, { ...a, film: { ...a.film, part: 1 } }, { ...a, text: '', film: { from: 1, at: [], blank: 1 } }]); assert.deepStrictEqual(v.map(x => [x.key, x.fps, x.solves]), [[7, 59.94, [b, a]], [0, 0, [bare]]]);
v[0].url = 'https://youtu.be/v?si=1'; const t = R.text(v, { solver: 'Someone', comp: '' }), body_ = 'LINK\nIn the video: ';
assert.strictEqual(t.replace(/https:\/\/alg\S+/g, 'LINK'), ['Solver: Someone\nVideo: https://youtu.be/v?si=1\nVideo frame rate: 59.94',
  `1. 9.00\n${body_}0:01.00 to 0:03.00\n5 STM, 2.50 TPS\ncross 0.50, 1st pair 1.50 (pause 0.40)\nSplits (frames):\n60\n90\n180`,
  `2. 12.25 (+2)\n${body_}0:10.00 to 0:12.00\n5 STM, 2.50 TPS\ncross 0.50, 1st pair 1.50 (pause 0.40)\nSplits (frames):\n599\n629\n719`, '3. 5.00\nLINK\n1 STM, 0.20 TPS\nStats missing!!'].join('\n\n'));
assert.ok(!/^\d+\. /m.test(R.text(R.videos([a])))); assert.match(R.text(R.videos([a]), { comp: 'Open 2026' }), /^Competition: Open 2026\n/);
// the table: as many cells in a row as the head has, the steps in the order they come in, a link to the moment only where the site has one
const film = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'film-solves.json'), 'utf8')).filter(R.fits), w = R.videos(film); w.forEach((x) => { x.fps = 30; x.url = 'https://www.youtube.com/watch?v=q'; });
const cells = (l, who) => { const rows = R.table(l, who), k = rows.findIndex(r => r[0] === 'Solve #'); return { head: rows[k], body: rows.slice(k + 1).filter(r => /^\d+$/.test(r[0])) }; }, { head, body } = cells(w, { solver: 'Someone' });
assert.strictEqual(body.length, film.length); assert.ok(body.every(r => r.length === head.length)); assert.strictEqual(new Set(body.map(r => r[0])).size, film.length);
const n = (head.length - 12) / 3, names = head.slice(12, 12 + n), order = ['cross', '3rd pair', '4th pair', 'PLL'].map(s => names.indexOf(s)); assert.ok(order.every((x, i) => x >= 0 && (!i || x > order[i - 1])), names.join());
const sum = l => l.reduce((p, q) => p + q, 0), secs = (c) => { const [m, s] = c.split(':').map(Number); return 60 * m + s; };
for (const r of body) { const of = i => r.slice(12 + i * n, 12 + (i + 1) * n).map(Number); assert.match(r[3][1], /[?&]t=\d+s$/); assert.strictEqual(sum(of(2)), +r[7]); assert.ok(Math.abs(sum(of(0)) - (secs(r[4]) - secs(r[3][0]))) < 0.06); of(1).forEach((x, i) => assert.ok(x <= of(0)[i] + 0.01)); }
v[0].url = 'https://example.com/v'; assert.strictEqual(typeof cells(v).body[0][3], 'string');
assert.strictEqual(R.html([['<b>', ['a"', 'https://x.y/?a=1&b=2']]]), '<table><tr><td>&lt;b&gt;</td><td><a href="https://x.y/?a=1&amp;b=2">a&quot;</a></td></tr></table>'); assert.strictEqual(R.tabs([['a\tb', ['c', 'https://x.y/']], ['d']]), 'a b\thttps://x.y/\nd');
console.log('reco-export passes');
