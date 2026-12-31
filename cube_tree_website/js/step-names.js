/**
 * What the steps of a solve are called in a written solution. A solver can use their own names: # is the number of the pair,
 * #th the same as a word (1st, 2nd).
 */
'use strict';

const StepNames = (() => {
  const USUAL = { cross: 'cross', xcross: 'xcross', xxcross: 'xxcross', xxxcross: 'xxxcross', pair: '#th pair' };
  let own = {};
  const ordinal = n => ['1st', '2nd', '3rd', '4th'][n - 1] || `${n}th`;
  const template = k => own[k] || USUAL[k];
  // the first step, with n pairs in it
  const first = n => (n <= 3 ? template(['cross', 'xcross', 'xxcross', 'xxxcross'][n]) : `cross + ${n} pairs`);
  // pairs from..to, solved in one step
  function pair(from, to = from) {
    const t = template('pair'), num = f => (from === to ? f(from) : `${f(from)}/${f(to)}`);
    const s = t.replace(/#th/g, num(ordinal)).replace(/#/g, num(String));
    return from !== to && t === USUAL.pair ? `${s}s` : s;
  }
  function set(names) {
    own = {};
    for (const k of Object.keys(USUAL)) { const v = String((names && names[k]) || '').replace(/[\n/]/g, ' ').trim().slice(0, 30); if (v && v !== USUAL[k]) own[k] = v; }
    return { ...own };
  }
  // Comments that are only the name of a step follow the moves; what else is written there stays.
  const NTH = '(?:1st|2nd|3rd|4th)', PLAIN = new RegExp(`^(?:inspection|x{0,3}cross|cross \\+ \\d pairs|${NTH}(?:/${NTH})* pairs?|[1-4] pairs?|last layer|solve|auf|2x2x[23]|f2l|eo\\w*|line|fb|sb|dr|lse)$`, 'i'), CASE = /^(?:[a-z]{1,2}|(?:[a-z+-]{1,3}[ -]?)?\d+[a-z]?(?:[ -]\d+)?|anti\w+|sune|bowtie|headlights|chameleon|pi)$/, TAIL = /\s*(?:\([^)]*\)\s*)*$/;
  /** sets: names of alg sets ("oll", "pll"), names: those of other steps */
  function isName(comment, { sets = [], names = [] } = {}) {
    const all = new Set(names.map(n => n.toLowerCase())), mine = [1, 2, 3, 4].flatMap(n => [pair(n), first(n - 1)]).map(n => n.toLowerCase());
    return String(comment).replace(TAIL, '').split(' + ').every((x) => { const n = x.trim().toLowerCase(); return n && (PLAIN.test(n) || all.has(n) || mine.includes(n) || sets.some((s) => { const t = s.toLowerCase(); return n === t || (n.startsWith(`${t} `) && CASE.test(n.slice(t.length + 1))); })); });
  }
  /**
   * lines: editorLines(text); labels: the name each line should have (null: no step ends there); whole: the text leads to the solved cube, so that a line without a name has none.
   * caret: where it stands (its line gets no new name while it is written, and a comment it stands in is left alone); -> [{ from, to, put }], the last first
   */
  function renew(text, lines, labels, { caret = -1, whole = false, known = {} } = {}) {
    const out = []; let broken = false;   // (a pair with a slip in it is no pair for the moment: those after it keep their numbers)
    lines.forEach((l, i) => {
      if (!l.tokens.length) return;
      const here = caret >= l.start && caret <= l.end, label = labels[i], says = l.comment;
      if (says === null || says === '') { if (label && !here && says === null) out.push({ from: l.end, to: l.end, put: `${/\s$/.test(l.code) ? '' : ' '}// ${label}` }); return; }
      if ((here && caret > l.commentStart) || !isName(says, known)) return;
      const tail = (says.match(/\s*\((?!pseudo)[^)]*\)\s*$/) || [''])[0].trim(), name = tail ? says.slice(0, says.lastIndexOf(tail)).trim() : says;
      if (!label && !whole && /pair/i.test(name)) broken = true;
      if (broken && label && /pair/i.test(name) && /pair/i.test(label)) return;
      if (label) { if (name.toLowerCase() !== label.toLowerCase()) out.push({ from: l.commentStart, to: l.end, put: `// ${label}${tail ? ` ${tail}` : ''}` }); }
      else if (whole && !tail) out.push({ from: l.start + l.code.trimEnd().length, to: l.end, put: '' });
    });
    return out.reverse();
  }
  return { USUAL, first, pair, set, isName, renew };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { StepNames };
