/**
 * The solution bar's logic.
 */
'use strict';

/**
 * The lines of an editor text: [{ start, end, code, comment, tokens: [{ tok,
 * start, end, valid }] }], offsets into `text`; `code` is the part before
 * '//'. `tok` is the move in the site's own spelling: brackets left out, Rw as r, D3 as D'.
 */
const ONE_MOVE = /(?:[URFDLB]w?|[urfdlbMESxyz])(?:[23]['’`]?|['’`][23]?)?/g, GLUED = new RegExp(`^(?:${ONE_MOVE.source})+$`);
const plainMove = raw => raw.replace(/[’`]/g, "'").replace(/^([URFDLB])w/, (_, f) => f.toLowerCase()).replace(/'([23])$/, "$1'").replace(/^([^RLrl])3'$/, '$1').replace(/^([^RLrl])3$/, "$1'");
function editorLines(text) {
  const out = [];
  let start = 0;
  for (const raw of String(text).split('\n')) {
    const cut = raw.indexOf('//');
    const code = cut >= 0 ? raw.slice(0, cut) : raw;
    const tokens = [];
    const re = /[^\s()[\]{},.…]+/g;
    let m;
    while ((m = re.exec(code))) {
      // (moves may be written without spaces between them)
      let at = start + m.index;
      for (const raw of GLUED.test(m[0]) ? m[0].match(ONE_MOVE) : [m[0]]) { const tok = plainMove(raw); tokens.push({ tok, start: at, end: at + raw.length, valid: isMoveToken(tok) }); at += raw.length; }
    }
    out.push({ start, end: start + raw.length, code, comment: cut >= 0 ? raw.slice(cut + 2).trim() : null, commentStart: cut >= 0 ? start + cut : -1, tokens });
    start += raw.length + 1;
  }
  return out;
}

const SE_ROTATION = /^[xyz](2'|2|'|)$/;
const normTok = t => (t.length > 2 && t.endsWith("2'") ? t.slice(0, -1) : t);

// the text without looking for steps in it: all of it is left over
function readPlain(text) {
  const parsed = editorLines(text), all = parsed.flatMap((l, line) => l.tokens.map(t => ({ ...t, line }))), last = all[all.length - 1];
  return {
    parsed, lines: parsed.map(l => ({ kind: l.tokens.length ? 'tail' : 'empty', label: null })),
    tail: { tokens: all.map(t => t.tok), partial: last && !/\s$/.test(String(text)) ? last.tok : '', line: last ? all[0].line : parsed.length - 1, onNewLine: !last },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { editorLines, readPlain, normTok };
}
