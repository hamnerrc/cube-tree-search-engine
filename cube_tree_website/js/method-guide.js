/**
 * A solve with any method: which of its steps the typed moves have finished, and what to do next. The steps and
 * their order come from data/train/steps.json. A step without an alg set is searched (step-search.js); for an alg set
 * every case's alg is tried on the cube itself, so what is offered always works.
 */
'use strict';

const StepGoals = (() => {
  const E = { UR: [5, 10], UF: [7, 19], UL: [3, 37], UB: [1, 46], DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52], FR: [23, 12], FL: [21, 41], BL: [50, 39], BR: [48, 14] };
  const K = { UFR: [8, 20, 9], UFL: [6, 18, 38], UBL: [0, 47, 36], UBR: [2, 45, 11], DFR: [29, 26, 15], DFL: [27, 24, 44], DBL: [33, 53, 42], DBR: [35, 51, 17] };
  const P = { ...E, ...K }, EDGES = Object.values(E), CORNERS = Object.values(K), U = 0, R = 1, D = 3, L = 4;
  const Y = ['', 'y', 'y2', "y'"], ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => Y.map(y => `${a} ${y}`.trim()));
  // where each sticker comes from: after[i] = before[perm[i]]
  const IDS = String.fromCharCode(...Array.from({ length: 54 }, (_, i) => 256 + i));
  const permOf = alg => Uint8Array.from(alg ? applyAlgorithm(IDS, alg) : IDS, c => c.charCodeAt(0) - 256);
  const memo = new Map();
  const perm = (alg) => { if (!memo.has(alg)) memo.set(alg, permOf(alg)); return memo.get(alg); };
  const turned = (f, p) => { let s = ''; for (let i = 0; i < 54; i++) s += f[p[i]]; return s; };
  const NAME = new Map(ROTATIONS.map(r => [String(perm(r)), r]));
  // two rotations in a row as one of the 24
  const rotation = alg => NAME.get(String(permOf(alg)));

  function parse(spec) {
    const g = { mods: [''] };
    for (const part of spec.split(' ')) {
      const [k, v = ''] = part.split('='), list = v.split(',').filter(Boolean);
      if (k === 'solve') g.solve = v === 'all' ? Object.keys(P) : list;
      else if (k === 'eofb' || k === 'eorl' || k === 'co') g[k] = v === 'all' ? Object.keys(k === 'co' ? K : E) : list;
      else if (k === 'cp2g') g.cp2g = v === '1';
      else if (k === 'mod') g.mods = v.split('|').map(m => m.replace(/_/g, ' '));
    }
    // (a piece that has to be solved has no weaker condition as well)
    for (const k of ['eofb', 'eorl', 'co']) if (g[k]) g[k] = g[k].filter(p => !(g.solve || []).includes(p));
    return g;
  }
  const key = l => l.slice().sort().join('');
  const pieceSet = (names, list) => (names ? new Set(names.map(n => key(P[n].map(i => Math.floor(i / 9))))) : null);
  let RU = null;
  const cornersOf = at => CORNERS.map(c => key(c.map(at))).join();
  function reachableByRU() {
    if (RU) return RU;
    const home = [...IDS].map((_, i) => Math.floor(i / 9)), q = [home];
    RU = new Set([cornersOf(i => home[i])]);
    while (q.length) { const s = q.pop(); for (const m of ['R', 'U']) { const p = perm(m), n = s.map((_, i) => s[p[i]]), k = cornersOf(i => n[i]); if (!RU.has(k)) { RU.add(k); q.push(n); } } }
    return RU;
  }
  // a goal ready to be tested: per rotation of the cube (its centres then name the colours) and per free turn
  function compile(spec) {
    const g = parse(spec), flat = g.solve ? g.solve.flatMap(p => P[p]) : [];
    return { solve: g.solve || [], flat, home: flat.map(i => Math.floor(i / 9)), eofb: pieceSet(g.eofb), eorl: pieceSet(g.eorl), co: pieceSet(g.co), cp2g: g.cp2g, mods: g.mods,
      perms: ROTATIONS.map(r => g.mods.map(m => permOf(`${r} ${m}`.trim()))) };
  }
  // per rotation: which face each face of the cube becomes
  const TURN = ROTATIONS.map(r => perm(r)), NAMES = TURN.map((T) => { const n = new Uint8Array(6); for (let k = 0; k < 6; k++) n[Math.floor(T[9 * k + 4] / 9)] = k; return n; });
  const code = new Uint8Array(54);
  // the rotations (and free turns) in which the cube f meets the goal; first: stop at the first
  function met(goal, f, first = false) {
    const out = [], { flat, home } = goal;
    for (let i = 0; i < 54; i++) { let k = 0; while (k < 5 && f[9 * k + 4] !== f[i]) k++; code[i] = k; }
    for (let r = 0; r < 24; r++) {
      const T = TURN[r], name = NAMES[r];
      mods: for (let m = 0; m < goal.mods.length; m++) {
        const p = goal.perms[r][m];
        for (let j = 0; j < flat.length; j++) if (name[code[p[flat[j]]]] !== home[j]) continue mods;
        const at = i => name[code[p[i]]];
        // (against the centres, before any free turn; at the belt it is the sticker at the side that counts)
        if (goal.eorl) for (let e = 0; e < 12; e++) { const x = name[code[T[EDGES[e][0]]]], y = name[code[T[EDGES[e][1]]]]; const s = e > 7 ? y : x; if (s !== U && s !== D && goal.eorl.has(key([x, y]))) continue mods; }
        if (goal.eofb) for (const [i, j] of EDGES) { const x = at(i), y = at(j); if (x !== U && x !== D && (x === R || x === L || y === U || y === D) && goal.eofb.has(key([x, y]))) continue mods; }
        if (goal.co) for (const [i, j, k] of CORNERS) { const x = at(i); if (x !== U && x !== D && goal.co.has(key([x, at(j), at(k)]))) continue mods; }
        if (goal.cp2g && !reachableByRU().has(cornersOf(at))) continue mods;
        out.push([ROTATIONS[r], goal.mods[m]]);
        if (first) return out;
      }
    }
    return out;
  }
  const solved = (f) => { for (let i = 0; i < 54; i++) if (f[i] !== f[9 * Math.floor(i / 9) + 4]) return false; return true; };
  return { ROTATIONS, Y, rotation, perm, permOf, turned, compile, met, solved };
})();

class MethodGuide {
  /**
   * data: steps.json; algs: AlgData; search(step, args, onUpdate): StepClient's solve, for the hand in use; holds(step): the ways to
   * hold the cube for the first step; after: the id of a step that is done elsewhere (the guide starts after it); leaps: see below; onUpdate(): there is more to show
   */
  constructor(method, { data, algs, search, holds, hand, prefs = {}, after = null, leaps = [], onUpdate = () => {} }) {
    const flow = data.flows.find(f => f.id === method);
    if (!flow) throw new Error(`no steps for ${method}`);
    const steps = new Map([...data.steps, ...data.later].map(s => [s.id, s]));
    Object.assign(this, { method, algs, search, holds, hand, prefs, onUpdate, flow: (data.flow || {})[(hand || '2h').slice(0, 2)] || {} });
    const node = n => ({ ...n, ...MethodGuide.goals(steps.get(n.step)) });
    const from = after ? flow.steps.findIndex(n => n.step === after) + 1 : 0, common = flow.steps.slice(from).map(node);
    this.paths = (flow.paths || [[]]).map(p => [...common, ...p.map(node)]);
    // leaps: steps that may be done as one: [the steps, ..., the one step for all of them]
    for (const p of this.paths.slice()) for (const l of leaps) { const n = l.length - 1; if (l.slice(0, n).every((s, i) => p[i] && p[i].step === s)) this.paths.push([{ ...node({ step: l[n] }), leap: true }, ...p.slice(n)]); }
    this.whole = !from;
    this.sets = [...new Set(this.paths.flat().map(n => n.set).filter(Boolean))];
    this.lists = {};          // set -> its cases, once loaded
    this.found = new Map();   // step and cube -> { rows, done }
    this.loading = null;
  }
  static goals(step) {
    if (!MethodGuide.made) MethodGuide.made = new Map();
    if (!MethodGuide.made.has(step)) MethodGuide.made.set(step, { name: step.name.toLowerCase(), goals: step.goals.map(g => StepGoals.compile(g.spec)), turned: step.goals.some(g => g.turns.length > 1) });
    return MethodGuide.made.get(step);
  }
  load() {
    if (!this.loading) {
      this.loading = Promise.all(this.sets.map(async (set) => {
        const cases = await this.algs.whole(set, this.hand), rec = this.algs.rec(set, this.hand);
        const use = cases.filter(c => c.raw.length).map(c => ({ ...c, set, rec }));
        // (what each case's alg does, worked out in slices so that the page stays free)
        let until = Date.now() + 8;
        for (const c of use) { MethodGuide.perms(c.raw[0][0]); if (Date.now() > until) { await new Promise(r => setTimeout(r)); until = Date.now() + 8; } }
        this.lists[set] = { cases: use, mean: rec + use.reduce((s, c) => s + c.raw[0][3], 0) / 100 / Math.max(1, use.length) };
      })).then(() => this.onUpdate());
    }
    return this.loading;
  }

  // ---- where the solve is: per path, the last step the cube has reached
  reached(node, f) { return node.goals.some(g => StepGoals.met(g, f, true).length); }
  stageOf(f) {
    if (StepGoals.solved(f)) return { at: this.paths.map(p => p.length - 1), state: 'done' };
    const at = this.paths.map((p) => { let k = p.length - 1; while (k >= 0 && !this.reached(p[k], f)) k--; return k; });
    return { at, state: this.paths.some((p, i) => at[i] === p.length - 1) ? 'auf' : '' };
  }
  static further(a, b) { return (b.state === 'done' && a.state !== 'done') || b.at.some((k, i) => k > a.at[i]); }
  // the steps between two stages, on the path that got furthest
  between(a, b) {
    let best = 0;
    b.at.forEach((k, i) => { if (k - a.at[i] > b.at[best] - a.at[best]) best = i; });
    return this.paths[best].slice(a.at[best] + 1, b.at[best] + 1);
  }
  labelOf(before, a, b) {
    const steps = this.between(a, b);
    if (!steps.length) return 'auf';
    if (steps[0].set) { const c = this.caseOf(steps[0], a, before); return c ? MethodGuide.caseLabel(this.algs, c) : steps[0].name; }
    return steps.filter((s, i) => !s.set || i === 0).map(s => s.name).join(' + ');
  }
  // (some cases have the set in their name: OLL 35)
  static caseLabel(algs, c) { const set = algs.set(c.set).name; return (c.name.startsWith(`${set} `) ? c.name : `${set} ${c.name}`).toLowerCase(); }
  /** lines: [{ tokens }]. The finished steps, what is left over, and the cube after them. */
  readSteps(start, lines) {
    const steps = [];
    let cube = start, stage = this.stageOf(cube), from = 0, pending = [];
    lines.forEach(({ tokens }, li) => {
      if (!tokens.length) return;
      if (!pending.length) from = li;
      pending = pending.concat(tokens);
      let after;
      try { after = applyAlgorithm(cube, pending.join(' ')); } catch (e) { return; }
      const next = this.stageOf(after);
      if (!MethodGuide.further(stage, next)) return;
      steps.push({ firstLine: from, lastLine: li, label: this.labelOf(cube, stage, next), toks: pending });
      cube = after; stage = next; pending = [];
    });
    return { steps, tail: { firstLine: pending.length ? from : lines.length, tokens: pending }, cube, stage };
  }

  // ---- what to do next
  // how to look at the cube so that the step before is where the next one expects it
  views(path, k, f) {
    if (k < 0) return this.whole ? null : StepGoals.Y.map(y => [y, '']);
    return path[k].goals.flatMap(g => StepGoals.met(g, f));
  }
  // for an alg: those that need the least turning first (a free x: the blocks are right, the centres are not; one slot
  // standing for all four: the open one may be anywhere)
  algViews(path, k, f) {
    const seen = new Set();
    for (const [r, m] of this.views(path, k, f) || [['', '']]) for (const y of k >= 0 && path[k].turned ? StepGoals.Y : ['']) seen.add(StepGoals.rotation(`${r} ${/^x/.test(m) ? m.split(' ')[0] : ''} ${y}`.replace(/ +/g, ' ').trim()));
    const n = r => r.split(' ').filter(Boolean).length;
    return [...seen].sort((a, b) => n(a) - n(b));
  }
  static PRES(node) { return node.goals[0].mods.some(m => /D/.test(m)) ? ['', 'U', 'U2', "U'"].flatMap(u => ['', 'D', 'D2', "D'"].map(d => `${u} ${d}`.trim())) : ['', 'U', 'U2', "U'"]; }
  static perms(alg) { if (!MethodGuide.algPerms) MethodGuide.algPerms = new Map(); const m = MethodGuide.algPerms; if (!m.has(alg)) { if (m.size > 20000) m.clear(); m.set(alg, StepGoals.permOf(alg)); } return m.get(alg); }
  // the case on the cube: the one whose alg does the step (with the D layer free to turn there may be two: the quicker)
  caseOf(node, stage, f) {
    const list = this.lists[node.set];
    if (!list) return null;
    const key = `case|${node.step}|${f}`;
    if (this.found.has(key)) return this.found.get(key);
    const i = this.paths.findIndex(p => p.includes(node)), k = this.paths[i].indexOf(node) - 1;
    const free = node.goals[0].mods.some(m => /D/.test(m)), cost = (c, pre) => c.raw[0][3] + 7 * pre.split(' ').filter(Boolean).length;
    let hit = null, least = Infinity;
    search: for (const view of this.algViews(this.paths[i], k, f)) for (const pre of MethodGuide.PRES(node)) {
      const g = StepGoals.turned(f, StepGoals.perm(`${view} ${pre}`.trim()));
      for (const c of list.cases) {
        if (cost(c, pre) >= least || !this.reached(node, StepGoals.turned(g, MethodGuide.perms(c.raw[0][0])))) continue;
        hit = { ...c, view }; least = cost(c, pre);
        if (!free) break search;
      }
    }
    this.remember(key, hit);
    return hit;
  }
  remember(key, x) { if (this.found.size > 400) this.found.delete(this.found.keys().next().value); this.found.set(key, x); }
  // the turn of one layer, or of two opposite ones, that ends the solve
  static finish(f) {
    if (StepGoals.solved(f)) return '';
    const all = [...'URFDLB'].map(x => ['', '2', "'"].map(m => x + m));
    for (const t of all.flat()) if (StepGoals.solved(applyAlgorithm(f, t))) return t;
    for (let i = 0; i < 3; i++) for (const a of all[i]) for (const b of all[i + 3]) if (StepGoals.solved(applyAlgorithm(f, `${a} ${b}`))) return `${a} ${b}`;
    return null;
  }
  algRows(node, path, k, f) {
    const c = this.caseOf(node, null, f);
    if (!c) return [];
    const key = `algs|${node.step}|${f}`;
    if (this.found.has(key)) return this.found.get(key);
    const last = k + 1 === path.length - 1, mains = [].concat((this.prefs.main || {})[c.id] || []), rows = [], label = MethodGuide.caseLabel(this.algs, c);
    for (const [alg, , , cs, cost] of c.raw) {
      for (const pre of MethodGuide.PRES(node)) {
        const g = StepGoals.turned(StepGoals.turned(f, StepGoals.perm(`${c.view} ${pre}`.trim())), MethodGuide.perms(alg));
        if (!this.reached(node, g)) continue;
        const post = last ? MethodGuide.finish(g) : '';
        if (post === null) continue;
        rows.push({ setId: node.set, label, caseName: c.name, caseId: c.id, toks: `${c.view} ${pre} ${alg} ${post}`.split(' ').filter(Boolean), score: cost, seconds: c.rec + cs / 100, alg: { alg }, main: mains.includes(alg) });
        break;
      }
    }
    rows.sort((a, b) => b.main - a.main || a.score - b.score);
    this.remember(key, rows);
    return rows;
  }
  // where a search starts after another step: its goal is met in these views of the cube
  static after(views) { return { holds: [''], views: [...new Map(views.map(([r, m]) => [r, [r, /^x/.test(m) ? m.split(' ')[0] : '']])).values()] }; }
  // what the way a solution leaves the cube in the hands costs the average next step, in seconds (never the actual next step:
  // nobody plans that while solving). after: the cube as the solution leaves it; 0 where it is not known
  flowCost(node, next, after) {
    const t = next && this.flow[`${node.step}>${next.step}`];
    if (!t) return 0;
    const other = (this.hand || '').length > 2, back = node.goals.flatMap(g => StepGoals.met(g, after)).map(([r]) => t.hold[other ? StepGoals.rotation(AlgTools.mirrorAlg(r)) : r]).filter(x => x !== undefined);
    return back.length ? Math.min(...back) : 0;
  }
  // a searched step: what has been found so far; the search starts when it is first asked for
  searchRows(node, path, k, f, moves) {
    const key = `${node.step}|${f}`, have = this.found.get(key);
    if (have) return have;
    const entry = { rows: [], done: false }, views = this.views(path, k, f), first = !views;
    this.remember(key, entry);
    // (the best by the step and what follows may be further down by the step alone: more are asked for than are shown)
    const next = path[k + 2], flows = !!next && !!this.flow[`${node.step}>${next.step}`], costs = new Map();
    const flowOf = (x) => { const a = `${x.hold} ${x.moves}`.trim(); if (!costs.has(a)) costs.set(a, flows ? this.flowCost(node, next, applyAlgorithm(f, a)) : 0); return costs.get(a); };
    const rows = list => list.map(x => ({ step: node.step, label: node.name, hold: x.hold, moves: x.moves, toks: `${x.hold} ${x.moves}`.split(' ').filter(Boolean), seconds: x.seconds, flow: flowOf(x), score: x.cost, searched: true }))
      .sort((a, b) => a.seconds + a.flow - b.seconds - b.flow).slice(0, 20);
    const start = () => this.search({ step: node.step, scramble: moves, topN: flows ? 200 : 20, margin: 1, ...(node.leap ? { nodeCap: 4e6 } : {}), ...(first ? { holds: this.holds(node.step) } : MethodGuide.after(views)) }, (l) => { entry.rows = rows(l); this.onUpdate(); }).then((r) => {
      if (!r) { this.found.delete(key); return; }      // (the search of another cube took its place)
      entry.rows = rows(r.list); entry.done = true;
      this.onUpdate();
    }, () => { entry.done = true; entry.failed = true; this.onUpdate(); });
    // one search at a time: the steps that may come next on this cube one after the other; another cube drops them
    if (this.cube !== f) { for (const w of this.queue || []) this.found.delete(w.key); this.queue = []; this.cube = f; this.running = null; }
    const run = (w) => { const token = this.running = {}; w.start().then(() => { if (this.running !== token) return; this.running = null; if (this.queue.length) run(this.queue.shift()); }); };
    if (this.running) this.queue.push({ key, start }); else run({ start });
    return entry;
  }
  /**
   * The suggestions for the cube after `moves` (scramble and solution so far), quickest to the end first:
   * { rows, busy, failed, steps: the names of what may come next }
   */
  suggestions(f, moves, stage = this.stageOf(f)) {
    if (stage.state === 'done') return { rows: [], busy: false };
    if (stage.state === 'auf') { const t = MethodGuide.finish(f); if (t) return { rows: [{ setId: 'auf', label: 'auf', toks: t.split(' '), score: 0 }], busy: false }; }
    const groups = new Map();
    let busy = false, failed = false;
    this.paths.forEach((path, i) => {
      const k = stage.at[i], node = path[k + 1];
      if (!node) return;
      let rest = 0;
      for (const n of path.slice(k + 2)) rest += n.set ? (this.lists[n.set] ? this.lists[n.set].mean : 0) : MethodGuide.PAIRS[(this.hand || '2h').slice(0, 2)][n.step] || 0;
      const old = groups.get(node.step);
      if (old) { old.rest = Math.min(old.rest, rest); return; }
      let rows;
      if (node.set) { if (!this.lists[node.set]) { busy = true; this.load(); } rows = this.algRows(node, path, k, f); } else {
        const s = this.searchRows(node, path, k, f, moves);
        rows = s.rows; busy = busy || !s.done; failed = failed || !!s.failed;
      }
      if (rows.length) groups.set(node.step, { rows, rest });
    });
    const order = [...groups.values()].sort((a, b) => a.rows[0].seconds + (a.rows[0].flow || 0) + a.rest - b.rows[0].seconds - (b.rows[0].flow || 0) - b.rest);
    return { rows: order.flatMap(g => g.rows), busy, failed };
  }
}

// what a pair takes on average in pros' solves, by the time model: to weigh a longer first step against a shorter one
MethodGuide.PAIRS = { '2h': { pair1: 0.39, pair2: 0.47, pair3: 0.5, pair4: 0.51 }, oh: { pair1: 0.72, pair2: 0.88, pair3: 0.88, pair4: 0.92 } };

if (typeof module !== 'undefined' && module.exports) module.exports = { StepGoals, MethodGuide };
