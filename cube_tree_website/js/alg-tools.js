/**
 * What the algs page works out about an alg: whether it solves a case, whether two algs
 * are the same turns in another grip, and where its triggers are. In the page and in a worker.
 */
'use strict';

const AlgTools = (() => {
  const F = typeof applyAlgorithm === 'function' ? { applyAlgorithm, isMoveToken } : require('./facelet-cube.js');
  const PERMS = new Map();
  function permOf(tok) {
    if (!PERMS.has(tok)) {
      const id = Array.from({ length: 54 }, (_, i) => String.fromCharCode(256 + i)).join('');
      PERMS.set(tok, [...F.applyAlgorithm(id, tok)].map(c => c.charCodeAt(0) - 256));
    }
    return PERMS.get(tok);
  }
  const act = (s, toks) => toks.reduce((x, t) => (t ? permOf(t).map(i => x[i]) : x), s);
  const inverse = toks => toks.slice().reverse().map(t => (t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : `${t}'`));
  // R3 is R' turned the long way round; for the other faces it is only another way to write the turn
  const short = t => t.replace(/3'$/, '').replace(/3$/, "'");
  const clean = text => String(text).replace(/[’`]/g, "'").replace(/[()[\],.…]/g, ' ').trim().split(/\s+/).filter(Boolean)
    .map(t => t.replace(/^([URFDLB])w/, (_, f) => f.toLowerCase()).replace(/2'$/, '2')).map(t => (/^[RLrl]/.test(t) ? t : short(t)));

  // two turns of one layer in a row are one turn
  function merged(toks) {
    const out = [];
    for (const t of toks) {
      const p = out[out.length - 1];
      if (!p || p[0] !== t[0]) { out.push(t); continue; }
      out.pop();
      const n = (AMOUNT(p) + AMOUNT(t)) % 4;
      if (n) out.push(NAME(t[0], n));
    }
    return out;
  }

  // left and right swapped
  const mirrorTok = (t) => {
    const l = t[0], f = { R: 'L', L: 'R', r: 'l', l: 'r' }[l] || l;
    return 'Mx'.includes(l) || t[1] === '2' ? f + t.slice(1, 2) : f + (t[1] === '3' ? '3' : '') + (t.endsWith("'") ? '' : "'");
  };
  const mirrorAlg = alg => String(alg).trim().split(/\s+/).filter(Boolean).map(mirrorTok).join(' ');
  let MIRROR = null;
  // the picture of the mirrored cube, the colours of the right and left faces swapped
  function mirrorState(state) {
    if (!MIRROR) MIRROR = Array.from({ length: 54 }, (_, i) => 9 * [0, 4, 2, 3, 1, 5][Math.floor(i / 9)] + 3 * Math.floor((i % 9) / 3) + 2 - (i % 3));
    return MIRROR.map(i => ({ R: 'L', L: 'R' }[state[i]] || state[i])).join('');
  }

  const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  // what a set sees of a solved cube: roles P and S whole, O its first sticker, F nothing.
  // Turned by the inverse of an alg, it is the picture of the case the alg solves.
  const views = new Map();
  function solvedView(roles) {
    if (!views.has(roles)) {
      const s = [...'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'];
      CORNERS.concat(EDGES).forEach((f, p) => f.forEach((x, k) => { if (roles[p] === 'F' || (roles[p] === 'O' && k)) s[x] = '.'; }));
      views.set(roles, s);
    }
    return views.get(roles);
  }
  const U_OF = ['', 'U', 'U2', "U'"];
  const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => [a, b].filter(Boolean)));
  const centresHome = s => [0, 1, 2, 3, 4, 5].every(f => s[9 * f + 4] === 'URFDLB'[f]);
  // the hold an alg ends in: undoing the alg from there brings the centres home
  const endHold = back => HOLDS.find(h => centresHome(act(act(solvedView('P'.repeat(20)), h), back)));

  // the picture with the last layer's pieces b quarter turns further: the case that needs another U turn after it
  function recolour(state, b) {
    const out = [...state];
    CORNERS.concat(EDGES).forEach((f) => { if (f.some(x => state[x] === 'U')) f.forEach((x) => { const i = 'FLBR'.indexOf(state[x]); if (i >= 0) out[x] = 'FLBR'[(i + b) % 4]; }); });
    return out;
  }
  // Sets that leave the M slice open (CMLL): it may end up turned.
  const SLICE_OPEN = roles => [8 + 1, 8 + 3, 8 + 5, 8 + 7].every(p => roles[p] === 'F');
  // the ways the cube may look before the alg's last U turn, by the hold and the slice it leaves: [slice, hold]
  function ends(roles, back) {
    const hold = endHold(back), out = hold ? [[[], hold]] : [];
    if (SLICE_OPEN(roles)) for (const m of ['M', 'M2', "M'"]) for (const h of HOLDS) if (centresHome(act(act(act(solvedView('P'.repeat(20)), [m]), h), back))) out.push([[m], h]);
    return out;
  }

  // does the alg solve the case (state: its picture in a set's lists)? { pre, post } with the U turns it needs, or null
  function fit(roles, state, toks) {
    if (!toks.length || !toks.every(F.isMoveToken)) return null;
    const back = inverse(toks), view = solvedView(roles);
    for (const [slice, hold] of ends(roles, back)) {
      const end = act(act(view, slice), hold);
      for (let b = 0; b < 4; b++) {
        const turned = act(act(act(view, [U_OF[b]]), slice), hold), start = act(turned, back);
        for (let a = 0; a < 4; a++) {
          if (act(start, [U_OF[a]]).join('') !== state) continue;
          // the last turn as it is held then
          const post = b ? [...'URFDLB'].flatMap(f => ['', '2', "'"].map(m => f + m)).find(t => act(turned, [t]).join('') === end.join('')) : '';
          if (post !== undefined) return { pre: U_OF[(4 - a) % 4], post, end: end.join('') };
        }
      }
    }
    return null;
  }

  // An alg of a pair may need other slots open: the fit with as few of them as possible, open: their bits (FR, FL, BL, BR).
  const FEWEST = [...Array(16).keys()].sort((a, b) => a.toString(2).replace(/0/g, '').length - b.toString(2).replace(/0/g, '').length || a - b);
  function fitPair(roles, state, toks) {
    for (const open of FEWEST) {
      const slots = [0, 1, 2, 3].filter(i => open >> i & 1);
      if (slots.some(i => roles[4 + i] !== 'P')) continue;      // (the case's own)
      const free = [...roles], left = [...state];
      for (const i of slots) { free[4 + i] = free[16 + i] = 'F'; for (const x of [...CORNERS[4 + i], ...EDGES[8 + i]]) left[x] = '.'; }
      const f = fit(free.join(''), left.join(''), toks);
      if (f) return { ...f, open };
    }
    return null;
  }

  // Sets with several finished states (EOLR; Mehta's, where the D layer may be off): the states the listed
  // algs leave. algs: [[state, pre, alg, post], ...] of the set's cases; the answer holds each in every hold.
  function finishedStates(algs) {
    const out = new Set();
    for (const [state, pre, alg, post] of algs) {
      const end = act([...state], [pre, ...alg.split(' '), ...String(post || '').split(' ')]);
      if (!out.has(end.join(''))) for (const h of HOLDS) out.add(act(end, h).join(''));
    }
    return out;
  }
  const D_OF = ['', 'D', 'D2', "D'"];
  function fitFinished(state, toks, finished, openD = false) {
    if (!toks.length || !toks.every(F.isMoveToken)) return null;
    for (const d of openD ? D_OF : ['']) for (const u of U_OF) for (const pre of U_OF) {
      const end = act([...state], [pre, ...toks, u, d]).join('');
      if (finished.has(end)) return { pre, post: [u, d].filter(Boolean).join(' '), end };
    }
    return null;
  }

  // the turns of the six faces an alg makes, each named by where it started
  const AMOUNT = u => { const t = short(u); return t.endsWith('2') ? 2 : t.endsWith("'") ? 3 : 1; };
  const NAME = (f, n) => f + ['', '', '2', "'"][n];
  const WIDE = { r: ['L', 'x', 1], l: ['R', 'x', 3], u: ['D', 'y', 1], d: ['U', 'y', 3], f: ['B', 'z', 1], b: ['F', 'z', 3] };
  const SLICE = { M: ['R', 1, 'L', 3, 'x', 3], E: ['U', 1, 'D', 3, 'y', 3], S: ['F', 3, 'B', 1, 'z', 1] };
  const AXIS = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 }, RANK = 'UDRLFB';
  // where each face comes from when the cube is turned
  const FACES = new Map();
  function facesOf(r) {
    if (!FACES.has(r)) { const c = act([...'URFDLB'].flatMap(x => Array(9).fill(x)), [r]); FACES.set(r, [0, 1, 2, 3, 4, 5].map(i => 'URFDLB'.indexOf(c[9 * i + 4]))); }
    return FACES.get(r);
  }
  function faceTurns(toks) {
    let at = [...'URFDLB'];                               // which face is now in each place
    const out = [], turn = (face, n) => {
      const f = at['URFDLB'.indexOf(face)];
      let i = out.length;
      while (i > 0 && AXIS[out[i - 1][0]] === AXIS[f] && out[i - 1][0] !== f) i--;
      if (i > 0 && out[i - 1][0] === f) { out[i - 1][1] = (out[i - 1][1] + n) % 4; if (!out[i - 1][1]) out.splice(i - 1, 1); } else out.push([f, n % 4]);
    };
    const rotate = (r, n) => { const old = at; at = facesOf(NAME(r, n)).map(i => old[i]); };
    for (const t of toks) {
      const l = t[0], n = AMOUNT(t);
      if ('xyz'.includes(l)) rotate(l, n);
      else if (WIDE[l]) { const [f, r, k] = WIDE[l]; turn(f, n); rotate(r, (k * n) % 4); }
      else if (SLICE[l]) { const [f, a, g, b, r, k] = SLICE[l]; turn(f, (a * n) % 4); turn(g, (b * n) % 4); rotate(r, (k * n) % 4); }
      else turn(l, n);
    }
    // turns of opposite faces in one order
    for (let i = 1; i < out.length; i++) if (AXIS[out[i][0]] === AXIS[out[i - 1][0]] && RANK.indexOf(out[i][0]) < RANK.indexOf(out[i - 1][0])) [out[i - 1], out[i]] = [out[i], out[i - 1]];
    return out;
  }
  const Y = { U: 'U', D: 'D', F: 'R', R: 'B', B: 'L', L: 'F' };
  // equal for two algs that are the same turns: other grips, other holds, U turns before and after left out
  const SAME = new Map();
  function sameTurnsKey(alg) {
    let k = SAME.get(alg);
    if (k === undefined) { k = turnsKey(alg); if (SAME.size > 30000) SAME.clear(); SAME.set(alg, k); }
    return k;
  }
  function turnsKey(alg) {
    let t = faceTurns(clean(alg));
    while (t.length && t[0][0] === 'U') t = t.slice(1);
    while (t.length && t[t.length - 1][0] === 'U') t = t.slice(0, -1);
    const names = [];
    for (let k = 0; k < 4; k++) {
      names.push(t.map(([f, n]) => NAME(f, n)).join(' '));
      t = t.map(([f, n]) => [Y[f], n]);
      for (let i = 1; i < t.length; i++) if (AXIS[t[i][0]] === AXIS[t[i - 1][0]] && RANK.indexOf(t[i][0]) < RANK.indexOf(t[i - 1][0])) [t[i - 1], t[i]] = [t[i], t[i - 1]];
    }
    return names.sort()[0];
  }

  // the usual triggers; r may stand for R, and l for L
  const RIGHT = ["R U R' U'", "U R U' R'", "R' F R F'", "F R' F' R", "R U R'", "R U' R'", "R U2 R'", "R' U R", "R' U' R", "R' U2 R", "R' U' R U", "U' R' U R", "R U' R' U", "U R U R'", "R' F' R", "R' F R", "R U R' U", "R U R D", "R' D' R D", "D' R' D R", "R D R'", "R D' R'", "R' D R", "R' D' R", "M' U M", "M' U' M", "M U M'", "M U' M'", "M' U2 M", "M U2 M'"];
  const flip = m => m.split(' ').map(t => ({ R: 'L', L: 'R' }[t[0]] || t[0]) + (t.endsWith('2') ? '2' : t.endsWith("'") ? '' : "'")).join(' ');
  const TRIGGERS = new Set([...RIGHT, ...RIGHT.filter(m => !m.includes('M')).map(flip)]);
  const plain = u => { const t = short(u); return ({ r: 'R', l: 'L' }[t[0]] || t[0]) + t.slice(1); };
  // the alg in groups: [[tokens, is it a trigger], ...], most moves inside triggers, in the fewest groups
  function triggers(toks) {
    const best = [[0, 0, []]];
    for (let i = 1; i <= toks.length; i++) {
      let b = [best[i - 1][0], best[i - 1][1], [i - 1, i, false]];
      for (const n of [3, 4]) {
        if (n > i || !TRIGGERS.has(toks.slice(i - n, i).map(plain).join(' '))) continue;
        const c = [best[i - n][0] + n, best[i - n][1] + 1, [i - n, i, true]];
        if (c[0] > b[0] || (c[0] === b[0] && c[1] < b[1])) b = c;
      }
      best.push(b);
    }
    const out = [];
    for (let i = toks.length; i > 0; i = best[i][2][0]) out.unshift([toks.slice(best[i][2][0], i), best[i][2][2]]);
    return out;
  }
  return { short, mirrorAlg, mirrorState, recolour, act, inverse, clean, merged, solvedView, endHold, ends, fit, fitPair, finishedStates, fitFinished, faceTurns, sameTurnsKey, triggers, U_OF, NAME };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { AlgTools };
