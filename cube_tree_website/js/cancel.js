/**
 * Moves that cancel where one step ends and the next begins: R U R' and then R U2 R' is turned as R U' R'. Within a step every move stays as it is written.
 */
'use strict';

const Cancel = (() => {
  const amount = t => (/2/.test(t) ? 2 : /3'$/.test(t) ? 1 : /3$|'$/.test(t) ? 3 : 1), name = (l, n) => l + ['', '', '2', "'"][n], letter = t => (/^[URFDLB]w/.test(t) ? t[0].toLowerCase() : t[0]), turnsCube = l => 'xyz'.includes(l);
  const AXIS = { U: 0, D: 0, E: 0, R: 1, L: 1, M: 1, F: 2, B: 2, S: 2 }, axis = l => AXIS[l.toUpperCase()];
  // the face that a quarter turn of the cube brings to each place
  const FROM = { x: { U: 'F', F: 'D', D: 'B', B: 'U', R: 'R', L: 'L' }, y: { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' }, z: { U: 'L', L: 'D', D: 'R', R: 'U', F: 'F', B: 'B' } };
  const WITH = { M: 'L', E: 'D', S: 'F' }, SLICE = { L: ['M', 1], R: ['M', -1], D: ['E', 1], U: ['E', -1], F: ['S', 1], B: ['S', -1] };
  // the same turn done before the cube is turned (l: its letter, n: its quarters)
  function before([l, n], [r, times]) {
    for (let i = 0; i < times; i++) {
      if (WITH[l]) { const [s, sign] = SLICE[FROM[r][WITH[l]]]; l = s; n = (4 + sign * n) % 4; } else { const f = FROM[r][l.toUpperCase()]; l = l === l.toUpperCase() ? f : f.toLowerCase(); }
    }
    return [l, n];
  }
  /**
   * steps: their moves, each a list. { steps: the same with what cancels left out, gone: the places (counted over all steps) of the moves that fall away, changed: place -> what
   * is turned there instead, skip: [from, to) runs of places that do nothing together, saved: moves less, turns of the cube not counted }
   */
  function join(steps) {
    const left = [], gone = new Map(), changed = new Map(), all = steps.flatMap((toks, s) => toks.map(t => ({ t, s }))), skip = [];
    let saved = 0;
    all.forEach(({ t, s }, at) => {
      let me = [letter(t), amount(t)], hit = -1;
      const cube = turnsCube(me[0]);
      for (let i = left.length - 1; i >= 0; i--) {
        const x = left[i];
        if (cube) { if (x.l === me[0] && x.s !== s) hit = i; break; }
        if (turnsCube(x.l)) { me = before(me, [x.l, x.n]); continue; }
        if (axis(x.l) !== axis(me[0])) break;
        if (x.l === me[0]) { if (x.s !== s) hit = i; break; }
      }
      if (hit < 0) { left.push({ l: letter(t), n: amount(t), t, s, at }); return; }
      const x = left[hit], n = (x.n + me[1]) % 4;
      gone.set(at, x.at); if (!cube) saved++;
      if (n) { x.n = n; x.t = name(x.l, n); changed.set(x.at, x.t); return; }
      left.splice(hit, 1); gone.set(x.at, x.at); changed.delete(x.at); if (!cube) saved++;
      // (nothing in between belongs to a move further up)
      if (hit === left.length && all.every((_, p) => p < x.at || p > at || gone.get(p) >= x.at)) { while (skip.length && skip[skip.length - 1][0] >= x.at) skip.pop(); skip.push([x.at, at + 1]); }
    });
    const out = steps.map(() => []);
    for (const x of left) out[x.s].push(x.t);
    return { steps: out, gone: new Set(gone.keys()), changed, skip, saved };
  }
  /** a step behind those before it: { before: what is left of the one before, toks: of the step itself, gone, changed: by its own places, saved }, null when nothing cancels */
  function behind(done, toks) {
    if (!done.length || !toks.length) return null;
    // (what the steps before have cancelled among themselves is gone already)
    const was = join(done).steps, r = join([...was, toks]);
    if (!r.gone.size) return null;
    const n = was.reduce((a, l) => a + l.length, 0), own = new Map();
    for (const [at, t] of r.changed) if (at >= n) own.set(at - n, t);
    return { was, now: r.steps.slice(0, -1), toks: r.steps[r.steps.length - 1], gone: new Set([...r.gone].filter(x => x >= n).map(x => x - n)), changed: own, saved: r.saved };
  }
  const split = l => l.replace(/\/\/.*$/, '').replace(/[()[\],.…]/g, ' ').split(/\s+/).filter(t => /^[URFDLBurfdlbMESxyz]w?[23]?'?$/.test(t));
  /** the moves of a written solve, a step to a line; on: without what cancels */
  const text = (written, on = true) => { const l = written.split('\n').map(split); return (on ? join(l).steps : l).flat().join(' '); };
  /** a written solve in pieces that make it up again: [{ text, comment, gone, now }]. gone: a move that falls away; now: what is turned instead of it */
  function pieces(written, on = true) {
    const lines = written.split('\n'), cut = on ? join(lines.map(split)) : { gone: new Set(), changed: new Map() }, out = []; let at = 0;
    const plain = (t) => { const l = out[out.length - 1]; if (!t) return; if (l && !l.comment && !l.gone && !l.now) l.text += t; else out.push({ text: t }); };
    lines.forEach((l, k) => {
      const c = l.indexOf('//'), moves = c < 0 ? l : l.slice(0, c); let to = 0; if (k) plain('\n');
      for (const m of moves.matchAll(/[^\s()[\],.…]+/g)) {
        if (!split(m[0]).length) continue; const gone = cut.gone.has(at), now = cut.changed.get(at); at++; if (!gone && !now) continue;
        plain(moves.slice(to, m.index)); out.push({ text: m[0], gone, now }); to = m.index + m[0].length;
      }
      plain(moves.slice(to)); if (c >= 0) out.push({ text: l.slice(c), comment: true });
    });
    return out;
  }
  return { join, behind, text, pieces };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Cancel };
