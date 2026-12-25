/**
 * Reading a sheet of algs: a line has a name or none, and one alg or several. Names stand before the alg, in a cell of their own or after //.
 */
'use strict';

const AlgSheet = (() => {
  const MOVE = /^(?:[URFDLB]w?|[urfdlbMESxyz])(?:2'?|3'?|')?$/, ONE = /(?:[URFDLB]w?|[urfdlbMESxyz])(?:2'?|3'?|')?/g, MOST = 600, LEAST = 3;
  const plain = s => s.replace(/[\u2018\u2019\u2032\u00b4`]/g, "'").replace(/'2/g, '2').replace(/\u00d7/g, 'x').replace(/[\u00a0\u2009]/g, ' ');
  // (R U R' U')3: written out. With a space before it, x2 is a rotation
  const repeated = s => s.replace(/[([]([^()[\]]*)[)\]]x?([2-6])(?![\w'])/g, (_, inner, n) => ` ${Array(+n).fill(inner).join(' ')} `);
  // moves written without spaces: only with a ' or 2 among them, else it is a word
  const tokens = s => s.replace(/[()[\]{},;]/g, ' ').split(/\s+/).filter(Boolean).flatMap(t => (MOVE.test(t) || !/['2]/.test(t) || t.replace(ONE, '') !== '' ? [t] : t.match(ONE)));
  // the longest run of moves in a piece of text, and the words before it
  function split(text) {
    const toks = tokens(repeated(text)); let best = [0, 0];
    for (let i = 0; i < toks.length; i++) { let j = i; while (j < toks.length && MOVE.test(toks[j])) j++; if (j - i > best[1] - best[0]) best = [i, j]; i = Math.max(i, j - 1); }
    return best[1] - best[0] < LEAST ? { words: toks.join(' '), toks: [] } : { words: toks.slice(0, best[0]).join(' '), toks: toks.slice(...best) };
  }
  /** [{ line, name, text, toks }]: every alg of the sheet; text: as it stands there. Lines that hold no alg but look like one are in it with no toks */
  function read(sheet) {
    const out = [];
    String(sheet).replace(/\r\n?/g, '\n').split('\n').forEach((raw, line) => {
      if (out.length >= MOST) return;
      const [code, ...after] = plain(raw).split('//'), cells = code.split(/\t|\s+or\s+|\s\/\s|\s\|\s/), parts = cells.map(c => ({ c: c.trim(), ...split(c) })), algs = parts.filter(p => p.toks.length);
      const first = parts.find(p => p.words), name = (first ? first.words : after.join(' ')).replace(/^\d+[.)]\s+(?=\D)/, '').replace(/[:=.\-–]+$/, '').trim();
      for (const p of algs) out.push({ line, name, text: p.c, toks: p.toks });
      if (!algs.length && /[URFDLB](?:['2]|\s+[URFDLB]['2]?\s)/.test(code)) out.push({ line, name: '', text: code.trim(), toks: [] });
    });
    return out;
  }
  // which case a name means: [k, i] among names[k][i] = [id, name]; the words of the set itself and "perm" say nothing
  const bare = (s, set) => ` ${String(s).toLowerCase().replace(/[^a-z0-9+\- ]+/g, ' ')} `.replace(/ (perm|case|alg|oll|pll|coll|zbll|cmll|f2l|no|nr) /g, ' ').replace(new RegExp(`^ ?${set} `), ' ').replace(/ (?=perm|case)/g, ' ').trim();
  function named(name, names, set) {
    const want = bare(name, set); if (!want) return null;
    for (let k = 0; k < names.length; k++) for (let i = 0; i < names[k].length; i++) { const n = names[k][i]; if (bare(n[1], set) === want || (n[2] && bare(n[2], set) === want) || String(n[0]).split('/').pop() === want.replace(/ /g, '-')) return [k, i]; }
    return null;
  }
  // every alg with one slip put right: a turn the other way or of another layer, one too many, one left out, two swapped; the likeliest first
  const TURNS = [...'URFDLBrludfbMESxyz'].flatMap(f => [f, `${f}'`, `${f}2`]);
  function* slips(toks) {
    const all = [];
    const add = (cost, at, cut, put) => { const l = toks.slice(); l.splice(at, cut, ...put); if (l.length) all.push({ cost, toks: l, at, cut, put }); };
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      for (const u of TURNS) if (u !== t) add(u[0] === t[0] ? 1 : u[0].toLowerCase() === t[0].toLowerCase() ? 1.5 : u.slice(1) === t.slice(1) ? 2.5 : 3.5, i, 1, [u]);
      add(2, i, 1, []);
      if (i + 1 < toks.length && toks[i + 1] !== t) add(1.8, i, 2, [toks[i + 1], t]);
    }
    for (let i = 0; i <= toks.length; i++) for (const u of TURNS) add(2.2, i, 0, [u]);
    yield* all.sort((a, b) => a.cost - b.cost);
  }
  return { read, named, slips, split, MOST };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { AlgSheet };
