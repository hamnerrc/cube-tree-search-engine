/**
 * Solves in a link. They are packed into the part of the address after the #, which a browser never sends to a server; who opens the link
 * reads them from there. A shared solve holds what the history holds: scramble, solution, hand, method, date, title, result, a second way, the moments of its film.
 */
'use strict';

const SolveShare = (() => {
  const MARK = '#share=', MOST = 2000, SIZE = 8e6;
  // (an address longer than this is cut off in some chats)
  const LONG = 2000;
  const to64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  // through a (de)compressor; more than `most` bytes: not one of ours
  async function through(bytes, stream, most = Infinity) {
    const w = stream.writable.getWriter(), r = stream.readable.getReader(), parts = []; let n = 0;
    const put = w.write(bytes).then(() => w.close()); put.catch(() => null);
    for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { r.cancel().catch(() => null); throw new Error('too long'); } parts.push(value); }
    await put;
    const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  const text = (x, most) => String(x === undefined || x === null ? '' : x).slice(0, most);
  // what may come out of a link is only this, whatever is in it
  const whole = (n, most) => Number.isInteger(n) && n >= 0 && n < most;
  // a filmed solve: where in the film it begins and when each turn of each step was made, in ms; unsure: its end may be another
  function film(x) {
    // (its moves could not be read: how long it was, and where it stood still)
    if (x && x.blank && whole(x.from, 1e9) && whole(x.long, 1e8) && x.long && Array.isArray(x.still) && x.still.length <= 200 && x.still.every(p => Array.isArray(p) && p.length === 2 && p.every(t => whole(t, 1e8)))) return { from: x.from, at: [], blank: 1, ...(x.lost ? { lost: 1 } : {}), ...(x.late ? { late: 1 } : {}), long: x.long, still: x.still.map(p => [...p]), unsure: 1 };
    if (!x || typeof x !== 'object' || !whole(x.from, 1e9) || !Array.isArray(x.at) || !x.at.length || x.at.length > 100 || !x.at.every(l => Array.isArray(l) && l.length && l.length <= 200 && l.every(t => whole(t, 1e8)))) return null;
    return { ...(x.fps > 0 && x.fps < 1000 ? { fps: Number(x.fps) } : {}), from: x.from, at: x.at.map(l => [...l]), ...(x.unsure ? { unsure: 1 } : {}), ...(x.part ? { part: 1 } : {}), ...(typeof x.was === 'string' && x.was ? { was: text(x.was, 20000) } : {}) };
  }
  function solve([scramble, solution, hand, method, t, title, result, other, filmed]) {
    const x = { t: Number.isFinite(t) && t > 0 && t < 1e14 ? t : 0, scramble: text(scramble, 1000), text: text(solution, 20000), hand: hand === 'oh' ? 'oh' : '2h' };
    if (method) x.method = text(method, 40); if (title) x.title = text(title, 100); if (Number(result) > 0 && Number(result) < 36000) x.result = Number(result); if (other) x.other = text(other, 20000); const f = film(filmed); if (f) x.film = f;
    return x;
  }
  const COLOURS = ['white', 'yellow', 'green', 'blue', 'red', 'orange'];
  // any object as text for an address, and back; more than `most` bytes: refused
  async function squeeze(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    return typeof CompressionStream === 'undefined' ? `0${to64(bytes)}` : `1${to64(await through(bytes, new CompressionStream('deflate-raw')))}`;
  }
  async function open(code, most = SIZE) {
    const kind = code[0], bytes = from64(code.slice(1));
    return JSON.parse(new TextDecoder().decode(kind === '1' ? await through(bytes, new DecompressionStream('deflate-raw'), most) : kind === '0' ? bytes : null));
  }
  /** the part after the #, for solves as the history has them; colours: the cross colours the solver uses */
  async function pack(solves, colours = []) {
    const rows = solves.slice(0, MOST).map((x) => { const r = [x.scramble, x.text, x.hand === 'oh' ? 'oh' : 0, x.method || 0, x.t || 0, x.title || 0, x.result || 0, x.other || 0, x.film || 0]; while (r.length > 2 && !r[r.length - 1]) r.pop(); return r; });
    return MARK + await squeeze([COLOURS.map((c, i) => (colours.includes(c) ? i : '')).join(''), rows]);
  }
  /** { solves, colours } of an address' #, or null when there are none to read */
  async function unpack(hash) {
    try {
      if (!is(hash)) return null;
      const [which, rows] = await open(hash.slice(MARK.length));
      const list = rows.slice(0, MOST).filter(Array.isArray).map(solve).filter(x => x.scramble);
      return list.length ? { solves: list, colours: COLOURS.filter((c, i) => String(which).includes(i)) } : null;
    } catch (e) { return null; }
  }
  // A solve in the address of another site's page: CubeDB (scramble, alg, title, time) or alg.cubing.net (setup, alg). There _ is a space and - an apostrophe.
  const METHODS = [['Roux', /\b(fb|sb|f2b|cmll|lse|first block|second block)\b/i], ['ZZ-OCLL', /\b(eo ?line|eo ?cross|eo ?arrow)\b/i], ['Petrus', /\b(2x2x[23]|petrus)\b/i]];
  const methodOf = t => { const m = METHODS.find(([, re]) => re.test((t.match(/\/\/.*/g) || []).join(' '))); return m ? m[0] : ''; };
  function fromLink(address) {
    // (Twizzle writes its address like any other: + for a space, %0A for a new line)
    const tw = String(address).trim().match(/^(?:https?:\/\/)?(?:alpha\.|www\.)?(?:twizzle\.net\/(?:edit|explore)|experiments\.cubing\.net\/cubing\.js\/alg\.cubing\.net)\/?(?:index\.html)?\?(\S+)$/i);
    if (tw) { const q = new URLSearchParams(tw[1]), get = k => (q.get(k) || '').replace(/\r/g, '').replace(/[\u2018\u2019]/g, "'").split('\n').map(l => l.trim()).join('\n').trim(), x = solve([(get('setup-alg') || get('setup')).replace(/\s+/g, ' '), get('alg'), '2h', methodOf(get('alg'))]); return x.text || x.scramble ? x : null; }
    const m = String(address).trim().match(/^(?:https?:\/\/)?(?:www\.)?(cubedb\.net|alg\.cubing\.net)\/?\?(\S+)$/i);
    if (!m) return null;
    const q = new URLSearchParams(m[2]), moves = k => (q.get(k) || '').replace(/_/g, ' ').replace(/-/g, "'").replace(/&#45;/g, '-').replace(/\r/g, ''), x = solve([moves(m[1].toLowerCase() === 'cubedb.net' ? 'scramble' : 'setup').replace(/\s+/g, ' ').trim(), moves('alg').split('\n').map(l => l.trim()).join('\n').trim(), '2h', '', 0, (q.get('title') || '').replace(/_/g, ' ').trim(), Number(q.get('time'))]);
    const by = methodOf(x.text); if (by) x.method = by;
    return x.text || x.scramble ? x : null;
  }
  /**
   * A reconstruction pasted as text: a line of 15 or more plain face turns, then the solution. Only when it is surely that: the line is called a scramble,
   * solves(scramble, moves) says that the lines below solve it, or it is the first line of moves and the solution below stands apart from it or is told in steps (one
   * with a slip in it, or not finished yet, solves nothing). What stands above is the title, a time there the result. Else null.
   */
  // a time that stands alone or after "Time:": 9.8, 12.92, 1:02.45
  const TIME = /^(?:time|result|single)?\s*[:=]?\s*(?:(\d{1,2}):)?(\d{1,3}\.\d{1,3})\s*(?:s|sec|seconds)?\.?$/i, secondsIn = l => { const m = l.match(TIME); return m ? Number(m[1] || 0) * 60 + Number(m[2]) : 0; };
  const inTitle = l => { const m = l.match(/(?:^|[^\d:.])(?:(\d{1,2}):)?(\d{1,3}\.\d{2})\b/); return m ? Number(m[1] || 0) * 60 + Number(m[2]) : 0; };
  function fromText(pasted, solves) {
    const lines = String(pasted).slice(0, 30000).replace(/\r/g, '').replace(/[\u2018\u2019\u2032\u00b4`]/g, "'").split('\n').map(l => l.trim()), called = /^scramble\s*:?\s*/i;
    const at = lines.findIndex((l) => { const t = l.replace(called, '').split(/\s+/); return t.length >= 15 && t.every(m => /^[URFDLB](2'?|')?$/.test(m)); });
    if (at < 0) return null;
    const scramble = lines[at].replace(called, '').replace(/\s+/g, ' '), rest = lines.slice(at + 1), told = rest.map(secondsIn).find(Boolean) || 0, below = rest.filter(l => !secondsIn(l)).map(l => l.replace(/^(solution|reconstruction)\s*(:\s*|$)/i, '')).join('\n').trim(), named = called.test(lines[at]) || (at > 0 && /^scramble\s*:?$/i.test(lines[at - 1]));
    // (a list of scrambles is no solve: below stands another line of only face turns that is as long)
    const isMoves = l => /^[(\[]?([xyzURFDLBMESurfdlb]w?(2'?|')?[)\]]?(\s+|$))+(\/\/.*)?$/.test(l), apart = () => { const l = below.split('\n').filter(Boolean); return scramble.split(' ').length >= 17 && !lines.slice(0, at).some(isMoves) && !l.some(x => { const t = x.split(/\s+/); return t.length >= 15 && t.every(m => /^[URFDLB](2'?|')?$/.test(m)); }) && (rest[0] === '' || l.length > 1 || /\/\//.test(below)); };
    if (!below || !(named || solves(scramble, below.replace(/\/\/.*/g, ' ')) || apart())) return null;
    const above = lines.slice(0, at).filter(l => l && !/^scramble\s*:?$/i.test(l)), title = above.find(l => !secondsIn(l)) || '', time = above.map(secondsIn).find(Boolean) || inTitle(title) || told;
    return solve([scramble, below, '2h', methodOf(below), 0, title, time]);
  }
  /** several reconstructions one below the other, each with its scramble: a list of two or more, or null. What stands right above a scramble belongs to it */
  function several(pasted, solves) {
    const lines = String(pasted).slice(0, 200000).replace(/\r/g, '').split('\n'), plain = l => l.replace(/[\u2018\u2019\u2032\u00b4`]/g, "'").trim(), called = /^scramble\s*:?\s*/i;
    const isScramble = l => { const t = plain(l).replace(called, '').split(/\s+/); return t.length >= 15 && t.every(m => /^[URFDLB](2'?|')?$/.test(m)); }, isMoves = l => /^[(\[]?([xyzURFDLBMESurfdlb]w?(2'?|')?[)\]]?(\s+|$))+(\/\/.*)?$/.test(plain(l)) && !!plain(l);
    const at = lines.map((l, i) => (isScramble(l) ? i : -1)).filter(i => i >= 0); if (at.length < 2) return null;
    const from = at.map((i, n) => { let k = i; while (k > (n ? at[n - 1] + 1 : 0) && !isMoves(lines[k - 1]) && !/\/\//.test(lines[k - 1])) k--; return k; });
    const list = from.map((k, n) => fromText(lines.slice(k, from[n + 1]).join('\n').trim(), solves));
    return list.every(Boolean) ? list : null;
  }
  const is = hash => String(hash || '').startsWith(MARK);
  return { pack, unpack, is, fromLink, fromText, several, squeeze, open, LONG, MOST };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveShare };
