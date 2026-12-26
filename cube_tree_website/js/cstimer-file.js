/**
 * Reads what csTimer writes: the whole export (.txt, JSON; since 2012), one session as .csv, and the list of times it shows for copying.
 * Everything in the file is taken as text and nothing of it is run. A file that is cut off or damaged gives what can still be read, and what could not.
 */
'use strict';

const CsTimerFile = (() => {
  // ---- what a session is ----
  // csTimer's scramble types, by what is solved from them. 'part': only a part of a 3x3 solve, or from scrambles that are not random.
  const EVENTS = {
    333: '333', '333o': '333', '333noob': '333', '333oh': '333oh', '333ni': '333bf', nocache_333bldspec: '333bf', '333fm': '333fm', '333ft': '333ft', r3ni: '333mbf', '444bld': '444bf', '555bld': '555bf',
    '222so': '222', '222o': '222', 2223: '222', 444: '444', '444wca': '444', '444m': '444', '444yj': '444', 555: '555', '555wca': '555', '666wca': '666', '666si': '666', '666p': '666', '666s': '666',
    '777wca': '777', '777si': '777', '777p': '777', '777s': '777', clkwca: 'clock', clkwcab: 'clock', clknf: 'clock', clk: 'clock', clko: 'clock', clkc: 'clock', clke: 'clock', mgmp: 'minx', mgmc: 'minx', mgmo: 'minx', mgmso: 'minx',
    pyrso: 'pyram', pyro: 'pyram', pyrm: 'pyram', skbso: 'skewb', skbo: 'skewb', skb: 'skewb', sqrs: 'sq1', sq1h: 'sq1', sq1t: 'sq1',
  };
  const PART = /^(pll|oll|coll|cll|ell|zbll|2gll|zzll|ll|ttll|cmll|(pll|oll|zbll)x2|lsll2?|zbls|eols|wvls|vls|f2l|eoline|eocross|easyx?c|sbrx|lse|lsemu|mt(3qb|eole|tdr|6cp|cdrll|l5ep)|edges|corners|2genl?|3gen_[FL]|RrU|roux|half|333drud)$/;
  // types that say nothing: scrambles typed in, or sent by somebody else
  const OPEN = /^(input|remote\w*|blank|333custom|nocache_333patspec)$/;
  const LIKE_3X3 = /^(?:[FRUBLD]w?(?:2'?|'|&sup2;)?(?:\s+|$)){10,32}$/, like3x3 = scramble => LIKE_3X3.test(scramble) && new Set(scramble.match(/[FRUBLD]/g)).size > 4;
  /** '333', '333oh' and so on, 'part', 'other' (not a 3x3 and none of the events), or null: not clear */
  function eventOf(type, solves) {
    if (typeof type !== 'string' || OPEN.test(type)) return null;
    const event = Object.prototype.hasOwnProperty.call(EVENTS, type) ? EVENTS[type] : PART.test(type) ? 'part' : /^[\w-]{1,20}$/.test(type) ? 'other' : null;
    if (event !== '333' && event !== '333oh') return event;
    // 3x3 is what csTimer starts with: other cubes are often timed in such a session, with scrambles of their own
    const seen = solves.filter(s => s.scramble); if (type === '333noob') return event;
    return seen.length && seen.filter(s => like3x3(s.scramble)).length * 2 < seen.length ? null : event;
  }

  // ---- one solve ----
  const text = x => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : ''), isList = Array.isArray;
  const LAST_DAY = 8.64e12;
  const day = seconds => { const s = Number(seconds); return s > 0 && s < LAST_DAY ? Math.round(s * 1000) : null; };
  const penaltyOf = ms => (ms < 0 ? 'DNF' : ms / 1000);
  // [[penalty, end of the last phase, ..., end of the first], scramble, comment, date, [turns, puzzle, count of a virtual cube]], times in ms
  function solveOf(raw) {
    if (!isList(raw) || !isList(raw[0])) return 'no-solve';
    const t = raw[0].map(x => (typeof x === 'number' || (typeof x === 'string' && x.trim()) ? Number(x) : NaN));
    if (t.length < 2 || !Number.isFinite(t[0]) || !Number.isFinite(t[1]) || t[1] < 0) return 'no-time';
    const phases = t.length > 2 && t.slice(1).every((x, i, l) => x >= 0 && (!i || x <= l[i - 1])) ? t.slice(1).reverse().map(x => x / 1000) : null;
    const record = isList(raw[4]) ? raw[4] : [raw[4]], moves = typeof record[0] === 'string' && record[0].includes('@') ? record[0] : null;
    return {
      time: t[1] / 1000, penalty: penaltyOf(t[0]), phases, scramble: text(raw[1]).trim(), comment: text(raw[2]), date: day(raw[3]), moves,
      cube: !moves ? null : record.length > 2 || /(^| )([xyz]|\dR|\d-|\w+w)/.test(moves) ? 'virtual' : record.length === 2 ? 'smart' : null, puzzle: moves && typeof record[1] === 'string' ? record[1] : null,
    };
  }

  // ---- what could not be read ----
  function counter() {
    const seen = new Map();
    return {
      add(reason, session = null, count = 1) { const key = JSON.stringify([reason, session]), s = seen.get(key); if (s) s.count += count; else seen.set(key, { reason, session, count }); },
      list: () => [...seen.values()],
    };
  }

  // ---- the whole export ----
  const parse = s => { try { return JSON.parse(s); } catch (e) { return undefined; } };
  const plain = x => { const v = typeof x === 'string' ? parse(x) : x; return v && typeof v === 'object' && !isList(v) ? v : {}; };
  const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  // names, types and order: in one table, or (until 2017) one list for the names and one for the types
  function about(properties) {
    const p = plain(properties), table = plain(own(p, 'sessionData')), names = plain(own(p, 'sessionName')), types = plain(own(p, 'sessionScr')), known = own(p, 'sessionData') !== undefined;
    return n => {
      const d = plain(own(table, n)), opt = plain(d.opt), name = [d.name, own(names, n)].map(text).find(x => x.trim()), type = [opt.scrType, d.scr, own(types, n)].find(x => typeof x === 'string' && x);
      return { name: name === undefined ? String(n) : name, rank: Number(d.rank) || n, type: type || (known ? '333' : null) };
    };
  }
  function build(lists, properties, skipped) {
    const say = about(properties), sessions = [];
    for (const [n, list] of lists) {
      const { name, rank, type } = say(n), solves = [];
      for (const raw of list) { const s = solveOf(raw); if (typeof s === 'string') skipped.add(s, name); else solves.push(s); }
      if (solves.length) sessions.push({ name, type, event: eventOf(type, solves), solves, rank, n });
    }
    sessions.sort((a, b) => a.rank - b.rank || a.n - b.n);
    return sessions.map(({ rank, n, ...s }) => s);
  }
  function whole(data, skipped) {
    const lists = [];
    for (const key of Object.keys(data)) {
      const m = /^session(\d{1,6})$/.exec(key); if (!m) continue;
      let list = data[key];
      // (older versions wrote each session as a text of its own)
      if (typeof list === 'string') { const l = parse(list); list = isList(l) ? l : list.trim() ? pieces(list, 0, () => skipped.add('broken', m[1]), () => skipped.add('cut', m[1])).list : []; }
      if (isList(list)) lists.push([Number(m[1]), list]); else if (list !== null) skipped.add('broken', m[1]);
    }
    return { lists, properties: data.properties };
  }

  // ---- a damaged export, solve by solve ----
  const LONGEST = 1 << 20;
  /** the place after the list or object that starts at i, -1 where it does not end */
  function endOf(s, i) {
    let depth = 0, quoted = false; const stop = Math.min(s.length, i + LONGEST);
    for (let k = i; k < stop; k++) {
      const c = s.charCodeAt(k);
      if (quoted) { if (c === 92) k++; else if (c === 34) quoted = false; continue; }
      if (c === 34) quoted = true; else if (c === 91 || c === 123) depth++; else if ((c === 93 || c === 125) && !--depth) return k + 1;
    }
    return -1;
  }
  const from = (re, s, i) => { re.lastIndex = i; const m = re.exec(s); return m ? m.index : -1; };
  /** the solves of the list that starts at or after i: { list, end } */
  function pieces(s, i, broken, cut) {
    const list = [], next = /,\s*\[\s*\[/g, session = /[^\\]"session\d+"\s*:/g; let k = s.indexOf('[', i) + 1, tries = 0;
    if (!k) { cut(); return { list, end: s.length }; }
    // (looked up again only once it is behind)
    let border = from(session, s, k);
    while (k < s.length) {
      const c = s[k];
      if (c === ']') return { list, end: k + 1 };
      if (c === ',' || /\s/.test(c)) { k++; continue; }
      const end = c === '[' ? endOf(s, k) : -1, one = end > 0 ? parse(s.slice(k, end)) : undefined;
      // (a bracket lost: the solves behind it look like parts of this one)
      if (one !== undefined && !(isList(one) && isList(one[1]))) { list.push(one); k = end; continue; }
      const on = from(next, s, k + 1);
      if (border >= 0 && border < k) border = from(session, s, k);
      if (border >= 0 && (on < 0 || border < on)) { broken(); return { list, end: border }; }
      if (end < 0) tries++;
      if (on < 0 || tries > 200) { cut(); return { list, end: s.length }; }
      broken(); k = on + 1;
    }
    cut(); return { list, end: s.length };
  }
  function damaged(s, skipped) {
    const lists = new Map(), start = /"session(\d{1,6})"\s*:\s*(["[])/g; let m, properties;
    while ((m = start.exec(s))) {
      if (s[m.index - 1] === '\\') continue;
      const n = Number(m[1]); let got;
      if (m[2] === '"') {
        const at = start.lastIndex; let e = at; while (e < s.length && s[e] !== '"') e += s[e] === '\\' ? 2 : 1;
        const inner = parse(`"${s.slice(at, Math.min(e, s.length)).replace(e >= s.length ? /\\(u[\da-f]{0,3})?$/i : /$^/, '')}"`);
        if (inner === undefined) { skipped.add('broken', m[1]); got = { list: [], end: at }; } else { got = inner.trim() ? pieces(inner, 0, () => skipped.add('broken', m[1]), () => skipped.add('cut', m[1])) : { list: [] }; got.end = Math.min(e + 1, s.length); }
      } else got = pieces(s, start.lastIndex - 1, () => skipped.add('broken', m[1]), () => skipped.add('cut', m[1]));
      if (!lists.has(n)) lists.set(n, got.list);
      start.lastIndex = got.end;
    }
    const p = /[^\\]"properties"\s*:\s*\{/.exec(s);
    if (p) { const at = p.index + p[0].length - 1, end = endOf(s, at); if (end > 0) properties = parse(s.slice(at, end)); }
    // (the damage may lie between or after the solves)
    const said = skipped.list(), whole = s.trimEnd().endsWith('}'); if (whole ? !said.length : !said.some(x => x.reason === 'cut')) skipped.add(whole ? 'broken' : 'cut');
    return { lists: [...lists], properties };
  }

  // ---- times as they are shown: 1:02.34, 14.21+ (the two seconds are in it), DNF(12.30) ----
  const SHOWN = /^(DNF)?\(?(?:(?:(\d{1,4}):)?(\d{1,5}):)?(\d{1,7}(?:\.\d{1,3})?)(\+)?\)?$/;
  function shown(s) {
    const x = s.trim(); if (x === 'DNF') return { time: null, penalty: 'DNF' };
    const m = SHOWN.exec(x); if (!m) return null;
    const time = Math.round(((Number(m[2] || 0) * 60 + Number(m[3] || 0)) * 60 + Number(m[4])) * 1000) / 1000;
    return m[1] ? { time, penalty: 'DNF' } : m[5] && time >= 2 ? { time: Math.round((time - 2) * 1000) / 1000, penalty: 2 } : { time, penalty: 0 };
  }
  // the clock of whoever exported it
  function clock(s) { const m = /^\s*(\d{4})-(\d\d?)-(\d\d?) (\d\d?):(\d\d?)(?::(\d\d?))?\s*$/.exec(s || ''); if (!m) return null; const t = new Date(m[1], m[2] - 1, m[3], m[4], m[5], m[6] || 0).getTime(); return t > 0 ? t : null; }
  function splits(parts) {
    const l = parts.map(p => shown(p)); if (l.length < 2 || !l.every(x => x && x.time !== null)) return null;
    let sum = 0; return l.map(x => { sum = Math.round((sum + x.time) * 1000) / 1000; return sum; });
  }
  const written = (t, scramble, comment, date, phases) => ({ time: t.time, penalty: t.penalty, phases, scramble: scramble.trim(), comment, date, moves: null, cube: null, puzzle: null });
  // which event it was is in neither of the two
  const single = solves => (solves.length ? [{ name: null, type: null, event: null, solves }] : []);

  // ---- one session as .csv ----
  const HEAD = /^No\.([;,\t])Time\1Comment\1Scramble\1Date(\1P\.\d+)*[ \t]*(?=\r?\n|$)/;
  // csTimer puts a field in quotes only where it has to, so a quote may also just be part of a comment
  function rows(s, sep, i) {
    const out = [], quotedField = new RegExp(`"((?:[^"]|"")*)"(?=${sep}|\\r?\\n|$)`, 'y'), open = new RegExp(`[^${sep}\\n]*`, 'y'); let row = [];
    while (i <= s.length) {
      quotedField.lastIndex = open.lastIndex = i;
      const q = s[i] === '"' ? quotedField.exec(s) : null;
      if (q) { row.push(q[1].replace(/""/g, '"')); i = quotedField.lastIndex; } else { row.push(open.exec(s)[0].replace(/\r$/, '')); i = open.lastIndex; }
      if (s[i] === '\r') i++;
      if (s[i] === sep) { i++; continue; }
      if (row.length > 1 || row[0]) out.push(row);
      row = []; i++;
    }
    return out;
  }
  function csv(s, head, skipped) {
    const all = rows(s, head[1], head[0].length).filter(r => r.some(x => x)), columns = head[0].split(head[1]).length, solves = [];
    all.forEach((r, i) => {
      const t = r.length < 4 ? null : shown(r[1]), last = i === all.length - 1 && r.length < columns;
      if (last && r.length < 5) return skipped.add('cut');
      if (!t) return skipped.add(r.length < 4 ? 'no-solve' : 'no-time');
      let to = r.length; while (to > 5 && !r[to - 1].trim()) to--;
      solves.push(written(t, r[3], r[2], clock(r[4]), splits(r.slice(5, to))));
    });
    return single(solves);
  }

  // ---- the list of times, in any language: 12. (14.21+)=8.11+4.10[comment]   scramble   @2022-02-02 20:20:20 ----
  const LINE = /^\s*(\d{1,7})\. +(\(?(?:DNF(?:\([\d:.]+\))?|[\d:.]+\+?)\)?)(=[\d:.+]+)?(?:\[(.*?)\](?=\s|$))?(?: {2,}(.*)| +([URFDLB]w?[2']{0,2} .*))?$/, AT = /@(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d|N\/A)\s*$/;
  const isLine = l => LINE.test(l);
  // copied from a page (the text under a video): other spaces and quote marks, only one space between the parts, or all of it in one line
  const START = /\s+(?=\d{1,7}\. +\(?(?:DNF(?:\([\d:.]+\))?|[\d:.]+\+?)\)?(?:=[\d:.+]+)?(?:\[[^\]]*\])? +[URFDLB]w?[2']{0,2} [URFDLB])/g;
  const copied = s => s.replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ').replace(/[\u200b-\u200f\ufeff]/g, '').replace(/[\u2018\u2019\u2032\u00b4`]/g, "'").replace(START, '\n');
  // a word is no part of a scramble
  const goesOn = l => !/[a-z]{3}|[^\w\s'+\-(),/@:]|^\s*[A-Z][a-z]+:/.test(l);
  function shownList(lines, skipped) {
    const solves = []; let one = null, ended = false;
    const done = () => { if (one) { const at = AT.exec(one.rest); solves.push(written(one.t, at ? one.rest.slice(0, at.index) : one.rest, one.comment, at ? clock(at[1]) : null, one.phases)); } one = null; };
    for (const l of lines) {
      const m = LINE.exec(l);
      // (a scramble may go on in the next line)
      if (!m) { if (l.trim() && !goesOn(l)) ended = true; if (one && !ended && l.trim()) one.rest += `\n${l.trimEnd()}`; continue; }
      done(); ended = false;
      // brackets around the best and the worst
      const t = shown(m[2].replace(/^\((.*)\)$/, '$1')); if (!t) { skipped.add('no-time'); continue; }
      one = { t, rest: m[5] || m[6] || '', comment: m[4] || '', phases: m[3] ? splits(m[3].slice(1).split('+')) : null };
    }
    done(); return single(solves);
  }

  /**
   * The text of a file: { sessions: [{ name, type, event, solves }], skipped: [{ reason, session, count }] }, sessions without solves left out.
   * A solve: time (seconds, without the penalty; null if only DNF was written), penalty (0, 2, 'DNF'), phases (the end of each, seconds; null for one), scramble, comment, date (ms; null),
   * moves (the record of a smart or virtual cube as it stands, "R@0 U'@112", read by turns(); null), cube ('smart', 'virtual', null), puzzle.
   * Reasons: 'not-cstimer', 'cut' (the file ends in the middle), 'broken' (damaged there), 'no-solve', 'no-time'.
   */
  function read(input) {
    const skipped = counter(); let sessions = [];
    try {
      const s = typeof input === 'string' ? input.replace(/^\uFEFF/, '') : '', head = HEAD.exec(s), data = head ? undefined : parse(s);
      if (head) sessions = csv(s, head, skipped);
      else if (data && typeof data === 'object' && Object.keys(data).some(k => /^session\d+$/.test(k))) { const w = whole(data, skipped); sessions = build(w.lists, w.properties, skipped); }
      else if (data === undefined && /"session\d+"\s*:/.test(s)) { const w = damaged(s, skipped); sessions = build(w.lists, w.properties, skipped); }
      else { const lines = data === undefined ? copied(s).split(/\r?\n/) : []; if (lines.some(isLine)) sessions = shownList(lines, skipped); else skipped.add('not-cstimer'); }
    } catch (e) { skipped.add('broken'); }
    return { sessions, skipped: skipped.list() };
  }

  // ---- the turns of a smart cube ----
  const cube = () => (typeof applyAlgorithm === 'function' ? { applyAlgorithm, isMoveToken, rotationName, SOLVED_FACELETS } : require('./facelet-cube.js'));
  const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim()));
  // a layer in the middle is written as the inner one of two
  const MIDDLE = { R: ['M', -1], L: ['M', 1], U: ['E', -1], D: ['E', 1], F: ['S', 1], B: ['S', -1] }, PLUS = { "'": -1, '': 1 };
  function token(raw) {
    const m = /^(2-2|3)?([FRUBLDfrubldxyzMES])(w)?(2'|'2|2|')?$/.exec(raw); if (!m || (m[1] && !m[3])) return null;
    const how = (m[4] || '').replace(/^(2'|'2)$/, '2');
    if (m[1] === '2-2') { const [face, way] = MIDDLE[m[2]] || []; return face ? face + (how === '2' ? '2' : way * PLUS[how] > 0 ? '' : "'") : null; }
    if (m[1] === '3') { const at = 'RUFLDB'.indexOf(m[2]); return at < 0 ? null : 'xyz'[at % 3] + (how === '2' ? '2' : (at < 3 ? 1 : -1) * PLUS[how] > 0 ? '' : "'"); }
    return m[3] ? (/[FRUBLD]/.test(m[2]) ? m[2].toLowerCase() + how : null) : m[2] + how;
  }
  const oneColor = s => { for (let f = 0; f < 54; f += 9) for (let i = 1; i < 9; i++) if (s[f + i] !== s[f]) return false; return true; };
  /**
   * What was turned in a solve that read() gave: { ok: true, hold, turns: [{ move, time, end }] }, times in seconds from the first turn, two equal quarter turns as one half turn.
   * hold: how the cube is turned between the scramble and the first move ('' or a rotation), for a cube scrambled in one position and solved in another. scramble, hold and turns leave it solved;
   * where nothing does that: { ok: false, reason }: 'no-moves', 'not-3x3', 'moves' or 'scramble' (not readable), 'not-solved' (stopped before the end, or another scramble was on the cube), 'hold' (more than one would fit).
   */
  function turns(solve) {
    const no = reason => ({ ok: false, reason });
    if (!solve || typeof solve.moves !== 'string' || !solve.moves.trim()) return no('no-moves');
    if (solve.puzzle && solve.puzzle !== '333') return no('not-3x3');
    const { applyAlgorithm: apply, isMoveToken: isMove, rotationName: name, SOLVED_FACELETS: solved } = cube(), list = [];
    for (const x of solve.moves.trim().split(/\s+/)) {
      const m = /^(.+)@(\d+)$/.exec(x), move = m && token(m[1]); if (!move || !isMove(move)) return no('moves');
      const time = Number(m[2]) / 1000, last = list[list.length - 1];
      if (last && last.move === move && !/2$|^[xyz]/.test(move) && last.end === last.time) { last.move = `${move[0]}2`; last.end = time; } else list.push({ move, time, end: time });
    }
    const scramble = String(solve.scramble || '').replace(/&sup2;/g, '2').trim().split(/\s+/).filter(Boolean).map(token);
    if (!scramble.length || !scramble.every(t => t && isMove(t))) return no('scramble');
    const start = apply(solved, scramble.join(' ')), moves = list.map(t => t.move).join(' '), ends = hold => oneColor(apply(hold ? apply(start, hold) : start, moves));
    if (ends('')) return { ok: true, hold: '', turns: list };
    const fits = HOLDS.slice(1).filter(ends);
    return fits.length === 1 ? { ok: true, hold: name(fits[0]), turns: list } : no(fits.length ? 'hold' : 'not-solved');
  }

  return { read, turns, eventOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { CsTimerFile };
