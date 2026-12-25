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
  const ofMove = new Map(), move = (m) => { if (!ofMove.has(m)) ofMove.set(m, Uint8Array.from(applyAlgorithm(IDS, m), c => c.charCodeAt(0) - 256)); return ofMove.get(m); };
  function permOf(alg) {
    let p = new Uint8Array(54), q = new Uint8Array(54);
    for (let i = 0; i < 54; i++) p[i] = i;
    for (const m of alg.split(' ')) if (m) { const t = move(m), was = p; for (let i = 0; i < 54; i++) q[i] = was[t[i]]; p = q; q = was; }
    return p;
  }
  const memo = new Map();
  const perm = (alg) => { if (!memo.has(alg)) memo.set(alg, permOf(alg)); return memo.get(alg); };
  const turned = (f, p) => { let s = ''; for (let i = 0; i < 54; i++) s += f[p[i]]; return s; };
  const NAME = new Map(ROTATIONS.map(r => [String(perm(r)), r]));
  // two rotations in a row as one of the 24
  const rotation = alg => NAME.get(String(permOf(alg)));
  // [turns, free turn] as met() gives them -> the turn that brings what is solved to where the goal has it. A free turn that begins with the whole cube's (x: the middle
  // slice may be off; all 24: every centre may) means the centres are home before it, the blocks after it
  const whole = m => (m.match(/^[xyz][2']?( [xyz][2']?)*(?= |$)/) || [''])[0];
  const heldAs = new Map(), held = ([r, m]) => { const w = whole(m); if (!w) return r; const k = `${r} ${w}`.trim(); if (!heldAs.has(k)) heldAs.set(k, rotation(k)); return heldAs.get(k); };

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
  // per rotation and free turn; goals with the same free turns share them
  const byMods = new Map();
  function turnsFor(mods) {
    const k = mods.join('|');
    if (!byMods.has(k)) byMods.set(k, ROTATIONS.map((r) => { const T = perm(r); return mods.map((m) => { const M = perm(m); return M.map(i => T[i]); }); }));
    return byMods.get(k);
  }
  // a goal ready to be tested: per rotation of the cube (its centres then name the colours) and per free turn
  function compile(spec) {
    const g = parse(spec), flat = g.solve ? g.solve.flatMap(p => P[p]) : [];
    return { solve: g.solve || [], flat, home: flat.map(i => Math.floor(i / 9)), eofb: pieceSet(g.eofb), eorl: pieceSet(g.eorl), co: pieceSet(g.co), cp2g: g.cp2g, mods: g.mods,
      perms: turnsFor(g.mods) };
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
  // which of the four slots have their corner home, and which their edge, seen after a turn of the cube
  const SLOTS = ['FR', 'FL', 'BL', 'BR'];
  function slots(f, r) { const g = turned(f, perm(r)), home = p => P[p].every(i => g[i] === g[9 * Math.floor(i / 9) + 4]); return { corners: SLOTS.map(s => home(`D${s}`)), edges: SLOTS.map(home) }; }
  const solved = (f) => { for (let i = 0; i < 54; i++) if (f[i] !== f[9 * Math.floor(i / 9) + 4]) return false; return true; };
  return { ROTATIONS, Y, rotation, whole, held, perm, permOf, turned, compile, met, slots, solved };
})();

class MethodGuide {
  /**
   * data: steps.json; algs: AlgData; search(step, args, onUpdate): StepClient's solve, for the hand in use; holds(step): the ways to
   * hold the cube for the first step; after: the id of a step that is done elsewhere (the guide starts after it); leaps: steps that may be done as one: [{ steps, as: the one step
   * for all of them, name }]; atOnce: offer what the method can also do as one step (asOne in the data; without it only the name is used); also: other methods that go on differently (their paths count as well); never: letters of the moves left out; extras(cube, turns):
   * algs for the last pair, with the cube turned so; known(args): what a first step's search is known to find already, { list, done: all of it, sure }, or null; prove(args, onUpdate): StepClient's prove (null: stop), for
   * steps whose search does not tell by itself that its best is the best; warm(steps): StepClient's warm; onUpdate(late): there is more to show (late: only by a proof, some time after the rest);
   * pseudo: a corner and an edge of different slots count as a pair as well, 'simple': the next step repairs that, 'all': any may follow; '': only pairs
   */
  constructor(method, { data, algs, search, holds, hand, prefs = {}, after = null, leaps = [], atOnce = false, also = [], never = '', extras = null, known = null, prove = null, warm = null, pseudo = '', onUpdate = () => {} }) {
    const flows = [method, ...also].map(id => data.flows.find(f => f.id === id)), flow = flows[0];
    if (flows.some(f => !f)) throw new Error(`no steps for ${[method, ...also].join(', ')}`);
    const steps = new Map([...data.steps, ...data.later].map(s => [s.id, s]));
    Object.assign(this, { method, algs, search, holds, hand, prefs, never, extras, known, prove, warm, onUpdate, ranks: data.hands, flow: (data.flow || {})[(hand || '2h').slice(0, 2)] || {} });
    const node = n => ({ ...n, ...MethodGuide.goals(steps.get(n.step)), ...(pseudo && StepSearch.pairs(n.step) ? { pairs: StepSearch.pairs(n.step) } : {}), ...(steps.get(n.step).free ? { free: true } : {}), ...(steps.get(n.step).habit ? { habit: steps.get(n.step).habit } : {}), ...(MethodGuide.named(n.step) || {}) }), same = new Set();
    const from = after ? flow.steps.findIndex(n => n.step === after) + 1 : 0;
    this.paths = [];
    for (const f of flows) for (const p of f.paths || [[]]) {
      const l = [...f.steps.slice(from), ...p], key = l.map(n => n.step).join();
      if (!same.has(key)) { same.add(key); this.paths.push(l.map(node)); }
    }
    this.asOne = (flow.asOne || []).map(o => ({ ...o, node: { ...node({ step: o.as }), covers: o.steps } }));
    for (const p of this.paths.slice()) for (const l of [...leaps, ...(atOnce ? this.asOne : [])]) {
      const n = l.steps.length, at = p.findIndex((_, i) => l.steps.every((s, k) => p[i + k] && p[i + k].step === s));
      if (at >= 0) this.paths.push([...p.slice(0, at), { ...node({ step: l.as }), ...(l.name ? { name: l.name } : {}), leap: true, covers: l.steps }, ...p.slice(at + n)]);
    }
    this.whole = !from; this.done = []; this.joint = '';
    // pseudo: the pairs that may be pseudo ones, those that another pair follows; within: how many slots their pieces may belong to, so that the pairs to come can repair it
    this.pseudo = pseudo;
    this.loose = new Set(!pseudo ? [] : this.paths.flatMap(p => p.map((n, i) => (n.pairs && p[i + 1] && p[i + 1].pairs === n.pairs + 1 ? n.pairs : 0))).filter(Boolean));
    this.within = Math.max(0, ...this.loose) + 1;
    this.homes = new Map();   // cube -> which pairs it has, pseudo ones too
    this.sets = [...new Set(this.paths.flat().map(n => n.set).filter(Boolean))];
    this.lists = {};          // set -> its cases, once loaded
    this.found = new Map();   // step and cube -> { rows, done }
    this.met = new Map();     // step and cube -> is it done
    this.loading = null;
  }
  /** the constructor's options for what Options says: advanced, view as SiteOptions has them; cfop: is it CFOP; sets: may last-layer sets end the solve; lastSlot: algs for the last pair are used */
  static choices({ cfop, sets, advanced, view, lastSlot }) {
    const on = x => advanced.includes(x), first = (n, as) => ({ steps: ['cross', 'pair1', 'pair2', 'pair3'].slice(0, n + 1), as, name: StepNames.first(n) }), two = n => ({ steps: [`pair${n}`, `pair${n + 1}`], as: `pair${n + 1}`, name: StepNames.pair(n, n + 1) });
    return {
      leaps: !cfop ? [] : [...(on('xcross') ? [first(1, 'xcross')] : []), ...(on('xxcross') ? [first(2, 'xxcross')] : []), ...(on('xxxcross') ? [first(3, 'pair3')] : []),
        ...(view.multislot ? [1, 2, 3].filter(n => n < 3 || !sets || !lastSlot).map(two) : [])],
      atOnce: !!view.multislot,
      pseudo: cfop && on('full_pseudo') ? (view.freePseudo ? 'all' : 'simple') : '',
      also: sets ? ['coll', 'zbll', '1lll'].filter(k => view.llSets.includes(k)).map(k => ({ coll: 'CFOP-COLL', zbll: 'CFOP-ZBLL', '1lll': 'CFOP-1LLL' }[k])) : [],
    };
  }
  // the solver's own words for the cross and the pairs
  static named(step) {
    if (typeof StepNames === 'undefined') return null;
    const m = step.match(/^(x*)cross$|^pair(\d)$/);
    return m && { name: m[2] ? StepNames.pair(+m[2]) : StepNames.first(m[1].length) };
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
        const sum = i => use.reduce((s, c) => s + c.raw[0][i], 0) / 100, mean = rec + sum(3) / Math.max(1, use.length);
        this.lists[set] = { cases: use, mean, score: mean * (sum(4) / sum(3) || 0) };      // (recognition counted as its algs' time is)
      })).then(() => this.onUpdate());
    }
    return this.loading;
  }

  // ---- where the solve is: per path, the last step the cube has reached
  reached(node, f) {
    const key = `${node.step}|${f}`;
    let x = this.met.get(key);
    if (x === undefined) { x = node.goals.some(g => StepGoals.met(g, f, true).length) || (this.loose.has(node.pairs) && this.loosely(node.pairs, f)); if (this.met.size > 4000) this.met.clear(); this.met.set(key, x); }
    return x;
  }
  // the pairs of a cube with a cross, a corner and an edge of different slots counting as one too: { n: how many, full: the slots that have both, views: the ways to look at it }
  pairsOf(f) {
    let x = this.homes.get(f);
    if (x) return x;
    if (!MethodGuide.cross) MethodGuide.cross = StepGoals.compile('solve=DF,DL,DB,DR');
    x = { n: 0, full: 0, views: [] };
    for (const [r] of StepGoals.met(MethodGuide.cross, f)) {
      const { corners, edges } = StepGoals.slots(f, r), count = StepSearch.count, n = Math.min(count(corners), count(edges)), full = count(corners.map((c, i) => c && edges[i]));
      if (n > x.n || (n === x.n && full > x.full)) x = { n, full, views: [] };
      if (n === x.n && full === x.full) x.views.push([r, '']);
    }
    if (this.homes.size > 4000) this.homes.clear();
    this.homes.set(f, x);
    return x;
  }
  // n pairs, all of them full slots or not: only as far apart as the pairs to come can repair
  loosely(n, f) { const x = this.pairsOf(f); return x.n >= n && 2 * n - Math.min(n, x.full) <= this.within; }
  // is this step done with a pseudo pair only
  isPseudo(node, f) { return !!node && this.loose.has(node.pairs) && !node.goals.some(g => StepGoals.met(g, f, true).length) && this.loosely(node.pairs, f); }
  // is the step suggested with a pseudo pair too: a pair after `before`, or an XCross (of the longer first steps only the ordinary ones: they take too long). Several pairs at once are ordinary ones
  mayBePseudo(node, before, f) {
    if (!this.loose.has(node.pairs) || (before ? node.leap : node.step !== 'xcross')) return false;
    // (simple: after a pseudo pair only what repairs it. Where one step cannot, any goes on)
    return this.pseudo === 'all' || !before || !this.isPseudo(before, f) || this.pairsOf(f).full < before.pairs - 1;
  }
  stageOf(f) {
    if (StepGoals.solved(f)) return { at: this.paths.map(p => p.length - 1), state: 'done' };
    const at = this.paths.map((p) => { let k = p.length - 1; while (k >= 0 && !this.reached(p[k], f)) k--; return k; });
    return { at, state: this.paths.some((p, i) => at[i] === p.length - 1) ? 'auf' : '', ...(at.some((k, i) => this.isPseudo(this.paths[i][k], f)) ? { pseudo: true } : {}) };
  }
  static further(a, b) { return (b.state === 'done' && a.state !== 'done') || b.at.some((k, i) => k > a.at[i]); }
  // the steps between two stages, on the path that got furthest
  between(a, b) {
    let best = 0;
    b.at.forEach((k, i) => { if (k - a.at[i] > b.at[best] - a.at[best]) best = i; });
    const part = i => this.paths[i].slice(a.at[i] + 1, b.at[i] + 1), l = part(best), covered = p => p.flatMap(n => n.covers || [n.step]).join(), all = covered(l);
    // (done as one step, and there is a name for that)
    const one = l.length > 1 && this.paths.map((_, i) => part(i)).find(p => p.length === 1 && p[0].leap && covered(p) === all);
    if (one) return one;
    for (const o of this.asOne) { const i = l.findIndex((_, j) => o.steps.every((s, k) => l[j + k] && l[j + k].step === s)); if (i >= 0) return [...l.slice(0, i), o.node, ...l.slice(i + o.steps.length)]; }
    return l;
  }
  labelOf(before, a, b) {
    const steps = this.between(a, b);
    if (!steps.length) return 'auf';
    if (steps[0].set) { const c = this.caseOf(steps[0], a, before); return c ? MethodGuide.caseLabel(this.algs, c) : steps[0].name; }
    const name = steps.filter((s, i) => !s.set || i === 0).map(s => s.name).join(' + ');
    return b.pseudo ? MethodGuide.loosely(name) : name;
  }
  static loosely(name) { return `${name} (pseudo)`; }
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
  // a first step that does more than the method's own (an XCross) is one only while nothing is solved: after a cross it is the first pair
  begun(node, k, stage) { return !!node.leap && k < 0 && stage.at.some((x, i) => x >= 0 && this.paths[i][0].step === node.covers[0]); }
  // how to look at the cube so that the step before is where the next one expects it
  views(path, k, f) {
    if (k < 0) return this.whole ? null : StepGoals.Y.map(y => [y, '']);
    return this.isPseudo(path[k], f) ? this.pairsOf(f).views : path[k].goals.flatMap(g => StepGoals.met(g, f));
  }
  // (goals of pairs count from every side: one view for each cross will do)
  static sides(views) { const had = new Set(); return views.filter(([r]) => !had.has(r) && StepGoals.Y.forEach(y => had.add(StepGoals.rotation(`${r} ${y}`.trim()))) === undefined); }
  // what a search is told of the pairs that are done: nothing for an ordinary step after ordinary pairs
  kept(before, f, pseudo) {
    const n = (before && before.pairs) || 0;
    return { ...(n && (pseudo || this.isPseudo(before, f)) ? { keep: n } : {}), ...(pseudo && this.within < 4 ? { within: this.within } : {}) };
  }
  // for an alg: those that need the least turning first (a free x: the blocks are right, the centres are not; one slot
  // standing for all four: the open one may be anywhere)
  algViews(path, k, f) {
    const seen = new Set();
    for (const v of this.views(path, k, f) || [['', '']]) for (const y of k >= 0 && path[k].turned ? StepGoals.Y : ['']) seen.add(StepGoals.rotation(`${StepGoals.held(v)} ${y}`.trim()));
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
    if (!c) return this.onlyTurn(node, path, k, f);
    const key = `algs|${node.step}|${f}`;
    if (this.found.has(key)) return this.found.get(key);
    const last = k + 1 === path.length - 1, mains = [].concat((this.prefs.main || {})[c.id] || []), rows = [], label = MethodGuide.caseLabel(this.algs, c);
    const own = ((this.prefs.own || {})[c.id] || []).filter(o => o.cost[this.hand] !== undefined && !c.raw.some(a => a[0] === o.alg)).map(o => [o.alg, 0, 0, o.cs[this.hand], o.cost[this.hand]]);
    for (const [alg, , , cs, cost] of [...c.raw, ...own]) {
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
  // no case of the set: all that is missing may be a turn of the top (EOLR: the edges are right among themselves)
  onlyTurn(node, path, k, f) {
    const all = this.algViews(path, k, f).flatMap(v => MethodGuide.PRES(node).filter(Boolean).map(u => `${v} ${u}`.trim())).filter(a => this.reached(node, applyAlgorithm(f, a))).map(a => a.split(' '));
    return all.sort((a, b) => a.length - b.length).slice(0, 1).map(toks => ({ setId: 'auf', label: 'auf', toks, score: 0, seconds: 0 }));
  }
  // where a search starts after another step: its goal is met in these views of the cube
  static after(views) { return { holds: [''], views: [...new Map(views.map(([r, m]) => [r, [r, StepGoals.whole(m)]])).values()] }; }
  // what the way a solution leaves the cube in the hands costs the average next step, in seconds (never the actual next step:
  // nobody plans that while solving). after: the cube as the solution leaves it; 0 where it is not known
  flowCost(node, next, after) {
    const t = next && this.flow[`${node.step}>${next.step}`];
    if (!t) return 0;
    const other = (this.hand || '').length > 2, least = (views) => { const back = views.map(StepGoals.held).map(r => t.hold[other ? StepGoals.rotation(AlgTools.mirrorAlg(r)) : r]).filter(x => x !== undefined); return back.length ? Math.min(...back) : 0; };
    if (!this.isPseudo(node, after)) return least(node.goals.flatMap(g => StepGoals.met(g, after)));
    // (a pseudo pair: between the ordinary pairs in the slots of its corners and those in the slots of its edges)
    const { views } = this.pairsOf(after), like = kind => least(views.filter(([r]) => { const has = StepGoals.slots(after, r)[kind]; return node.goals.some(g => StepSearch.SLOTS.every((s, i) => has[i] || !g.solve.includes(s))); }));
    return (like('corners') + like('edges')) / 2;
  }
  /**
   * The step behind those that are done (`done`: [{ toks, label }], set by suggestions()): what cancels between them is not turned, so it takes neither its time nor its moves.
   * joint: what that takes off the score; cut: Cancel.behind's answer
   */
  joined(x) {
    const cut = this.done.length ? Cancel.behind(this.done.map(s => s.toks), x.toks) : null;
    if (!cut) return x;
    const hand = this.hand || '2h', two = hand.slice(0, 2), rank = this.ranks[two].rank, M = l => (hand.length > 2 ? AlgTools.mirrorAlg(l.join(' ')) : l.join(' '));
    const isAlg = l => this.sets.some(s => (l || '').toLowerCase().startsWith(`${this.algs.set(s).name.toLowerCase()} `)), of = (l, alg) => (l.length ? { score: StepSearch.rate(M(l), two, rank).score, seconds: TimeModel.seconds(M(l), two, alg) || 0 } : { score: 0, seconds: 0 });
    let score = 0, seconds = 0;
    const less = (was, now, alg) => { if (was.length === now.length && was.join() === now.join()) return; const a = of(was, alg), b = of(now, alg); score += Math.min(0, b.score - a.score); seconds += Math.min(0, b.seconds - a.seconds); };
    cut.was.forEach((l, i) => less(l, cut.now[i], isAlg(this.done[i].label)));
    less(x.toks, cut.toks, !!x.setId);
    // (an alg's score is in hundredths)
    return x.setId === 'auf' ? { ...x, cut } : { ...x, cut, joint: score * (x.setId ? 100 : 1), score: x.score + score * (x.setId ? 100 : 1), seconds: Math.max(0, x.seconds + seconds) };
  }
  // a searched step: what has been found so far; the search starts when it is first asked for
  // (pseudo: the ways to do it with a pseudo pair; sides: a first step begun with the cross color elsewhere than at the bottom)
  searchRows(node, path, k, f, moves, pseudo = false, sides = false) {
    const step = pseudo ? `${node.step}-pseudo` : node.step, key = `${step}${sides ? ' sides' : ''}|${f}`, have = this.found.get(key);
    if (have) {
      // (another way led to this cube: what cancels is not the same)
      if (have.list && have.joint !== this.joint) { have.joint = this.joint; have.rows = have.rowsOf(have.list); }
      if (have.open) this.check(have);
      return have;
    }
    const entry = { rows: [], done: false, cube: f, joint: this.joint }, seen = this.views(path, k, f), first = !seen, before = path[k], views = !first && (pseudo || this.isPseudo(before, f)) ? MethodGuide.sides(seen) : seen;
    this.remember(key, entry);
    // (the best by the step and what follows may be further down by the step alone: more are asked for than are shown)
    const next = path[k + 2], flows = !!next && !!this.flow[`${node.step}>${next.step}`], costs = new Map();
    const flowOf = (x) => { const a = `${x.hold} ${x.moves}`.trim(); if (!costs.has(a)) costs.set(a, flows ? this.flowCost(node, next, applyAlgorithm(f, a)) : 0); return costs.get(a); };
    // (a pseudo goal may be met with an ordinary pair as well: that is the ordinary step)
    const names = new Map(), named = (a) => { if (!names.has(a)) { const p = pseudo && this.isPseudo(node, applyAlgorithm(f, a)); names.set(a, { label: p ? MethodGuide.loosely(node.name) : node.name, ...(p ? { pseudo: true } : {}) }); } return names.get(a); };
    const rows = (list) => { const best = Math.min(...list.map(x => x.score)); return StepSearch.own(list).map(x => ({ step: node.step, ...named(`${x.hold} ${x.moves}`.trim()), hold: x.hold, moves: x.moves, toks: `${x.hold} ${x.moves}`.split(' ').filter(Boolean), seconds: x.seconds, flow: flowOf(x), score: x.score + flowOf(x), searched: true, ...(x.score === best && best <= entry.sure + 1e-9 ? { proven: true } : {}) })).map(x => this.joined(x))
      .sort((a, b) => a.score - b.score).filter((x, i) => i < 20 || x.proven); };
    // (the least an ending costs: a solution that ranks first with its ending is no further from the best by itself than that)
    if (flows) entry.least = Math.min(...Object.values(this.flow[`${node.step}>${next.step}`].hold));
    const args = { step, scramble: moves, ...this.kept(before, f, pseudo), topN: flows ? 200 : 20, ...(this.never ? { never: this.never } : {}), ...(node.leap ? { nodeCap: sides ? 1e6 : 4e6, extra: true } : pseudo ? { nodeCap: 1e7 } : {}), ...(sides ? { sides } : {}), ...(first ? { holds: this.holds(this.paths[0][0].step) } : MethodGuide.after(views)) };
    const early = first && this.known && this.known(args);
    entry.finish = (r) => {
      Object.assign(entry, { list: r.list, args, rowsOf: rows, sure: typeof r.sure === 'number' ? r.sure : NaN }); entry.rows = rows(r.list);
      entry.done = !this.prove || !r.list.length || typeof r.sure === 'number';
      if (!entry.done) this.check(entry);
    };
    if (early && early.done) { entry.finish(early); return entry; }
    if (early) entry.rows = rows(early.list);
    // (what was known stays in the list until the search is through: it finds that again)
    const both = (l) => { const has = new Set(l.map(x => `${x.hold}|${x.moves}`)); return l.concat(early.list.filter(x => !has.has(`${x.hold}|${x.moves}`))); };
    this.ask(f, key, entry, args, early ? l => rows(both(l)) : rows);
    return entry;
  }
  // one search at a time: the steps that may come next on this cube one after the other; another cube drops them. typed: the solver waits for the rest of what
  // they typed, so it goes first, and the searches it holds up begin again after it
  ask(cube, key, entry, args, rows, typed = false) {
    const start = () => this.search(args, (l) => { entry.rows = rows(l); this.onUpdate(); }).then((r) => {
      if (!r) { if (!this.heldUp || !this.heldUp.list.some(w => w.key === key)) this.found.delete(key); return; }      // (the search of another cube took its place)
      if (entry.finish) entry.finish(r); else { entry.rows = rows(r.list); entry.done = true; }
      this.onUpdate();
    }, () => { entry.done = true; entry.failed = true; this.onUpdate(); });
    if (this.cube !== cube) {
      if (typed && !this.heldUp) this.heldUp = { cube: this.cube, list: [...(this.running ? [this.running.job] : []), ...(this.queue || [])] };
      else for (const w of [...(this.queue || []), ...(!typed && this.heldUp ? this.heldUp.list : [])]) this.found.delete(w.key);
      if (!typed) this.heldUp = null;
      this.queue = []; this.cube = cube; this.running = null;
    }
    const run = (job) => {
      const token = this.running = { job };
      job.start().then(() => {
        if (this.running !== token) return;
        this.running = null;
        if (!this.queue.length && this.heldUp) { this.cube = this.heldUp.cube; this.queue = this.heldUp.list; this.heldUp = null; }
        if (this.queue.length) run(this.queue.shift()); else this.check();
      });
    };
    if (this.running) this.queue.push({ key, start }); else run({ key, start });
  }
  // Is the best found the best there is? First a quick look for anything better, until then the step is not done; the proof when nothing else is
  // left to search. What they turn up joins the list. Dropped when another cube is shown, and taken up again when this one is back (open).
  check(entry) {
    if (entry) { entry.open = false; (this.checks = this.checks || []).push({ entry, quick: true }); }
    const l = this.checks || [], c = l.find(x => x.quick) || l[0];
    if (this.checking) { if (this.warming && entry) this.prove(null); return; }
    if (!c || !c.quick) {
      if (this.running || (this.queue || []).length) return;
      // (the tables of the steps to come, before the first proof: again if it was broken off)
      const w = this.warm; this.warm = null;
      if (w) {
        this.checking = this.warming = true;
        w([...new Set(this.paths.flat().filter(n => !n.set).map(n => n.step))]).then((all) => { if (!all) this.warm = w; }, () => {}).then(() => { this.checking = this.warming = false; this.check(); });
        return;
      }
      if (!c) return;
    }
    l.splice(l.indexOf(c), 1);
    const e = c.entry, over = () => { e.done = true; e.open = true; };
    // (the guide on the screen has the engine that proves)
    if (e.cube !== this.shown || MethodGuide.onScreen !== this) { over(); this.check(); return; }
    const join = (more, sure = NaN) => { e.sure = sure; e.list = StepSearch.join(e.list, more); e.rows = e.rowsOf(e.list); };
    this.checking = true;
    this.prove({ ...e.args, quick: c.quick, best: Math.min(...e.list.map(x => x.score)), ...(c.quick && e.least !== undefined ? { wide: Math.min(...e.rows.map(x => x.score - (x.joint || 0))) - e.least } : {}) }, (more) => { join(more); this.onUpdate(!c.quick); }).then((r) => {
      if (!r) { over(); this.onUpdate(!c.quick); return; }
      join(r.list, r.sure === null ? NaN : r.sure);
      e.done = true;
      if (c.quick && !e.args.extra) l.push({ entry: e, quick: false });
      this.onUpdate(!c.quick);
    }, () => { e.done = true; this.onUpdate(); }).then(() => { this.checking = false; this.check(); });
  }
  /** what leaving the cube so after a step costs the average next step: a function of the cube; null: not known for this step */
  ending(step) {
    for (const p of this.paths) { const k = p.findIndex(n => n.step === step), next = k >= 0 && p[k + 1]; if (next && this.flow[`${step}>${next.step}`]) return cube => this.flowCost(p[k], next, cube); }
    return null;
  }
  // the colours a first step may have, as centres in the goal's names: those with the bottom colour of the typed hold, else all; one side will do for a cross, which has all four
  beginnings(f, node, hold) {
    const at = v => { const c = v ? applyAlgorithm(f, v) : f; return [4, 13, 22, 31, 40, 49].map(i => c[i]).join(''); }, all = this.holds(this.paths[0][0].step).map(at), under = hold && !node.free ? at(hold)[3] : '';
    const l = under ? StepGoals.ROTATIONS.map(at).filter(c => c[3] === under) : all;
    return /cross/.test(node.step) && !/^eo/.test(node.step) ? l.filter((c, i) => l.findIndex(x => x[3] === c[3]) === i) : [...new Set(l)];
  }
  // the same turns with those of parallel layers that follow each other in every order (one that ends with a turn of the top, where the given one does not, is left out: that turn is free)
  static orders(toks) {
    const axis = t => ({ U: 0, D: 0, E: 0, R: 1, L: 1, M: 1, F: 2, B: 2, S: 2 }[/[MES]/.test(t[0]) ? t[0] : t[0].toUpperCase()] ?? -1), all = l => (l.length < 2 ? [l] : l.flatMap((x, i) => all([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r])));
    let out = [[]];
    for (let i = 0, j; i < toks.length; i = j) { for (j = i + 1; j < toks.length && axis(toks[i]) >= 0 && axis(toks[j]) === axis(toks[i]);) j++; const runs = all(toks.slice(i, j)); out = out.flatMap(o => runs.map(r => [...o, ...r])); }
    const top = t => t[0] === 'U'; return [toks, ...out.filter(o => o.join() !== toks.join() && (top(toks[toks.length - 1]) || !top(o[o.length - 1])))];
  }
  /**
   * The step's first moves are typed and no suggestion begins with them: the best ways to finish it from there, each the whole step and
   * ranked as one: { rows, busy }. search: false: only what is known already.
   */
  typedRows(f, moves, typed, { stage = this.stageOf(f), search = true, done = [] } = {}) {
    this.done = done;
    const text = typed.join(' '), at = applyAlgorithm(f, text), centres = (x, v) => { const c = v ? applyAlgorithm(x, v) : x; return [4, 13, 22, 31, 40, 49].map(i => c[i]).join(''); };
    let n = 0; while (/^[xyz]/.test(typed[n] || '')) n++;
    const hand = this.hand || '2h', two = hand.slice(0, 2), seen = new Set(), all = [], looks = [], loose = [];
    let busy = false;
    this.paths.forEach((path, i) => {
      const k = stage.at[i], node = path[k + 1];
      if (!node || node.set || seen.has(node.step) || this.begun(node, k, stage)) return;
      seen.add(node.step); looks.push([path, k, false]);
      if (this.mayBePseudo(node, path[k], f)) loose.push([path, k, true]);
    });
    for (const [path, k, pseudo] of [...looks, ...loose]) {
      const node = path[k + 1], next = path[k + 2], step = pseudo ? `${node.step}-pseudo` : node.step;
      const key = `typed|${step}|${f}|${text}`, have = this.found.get(key);
      if (have) { all.push(...have.rows); busy = busy || !have.done; continue; }
      if (!search) continue;
      // the pieces keep the names they had before the typed moves, by the colours of the centres; the blocks stay in the hands but for typed turns of the cube
      const from = path[k], had = this.views(path, k, f), before = had && (pseudo || this.isPseudo(from, f)) ? MethodGuide.sides(had) : had, kept = this.kept(from, f, pseudo), nameOf = c => StepGoals.ROTATIONS.find(v => centres(at, v) === c), back = AlgTools.inverse(typed.filter(t => /^[xyz]/.test(t))).join(' ');
      const views = before ? before.map((v) => { const name = nameOf(centres(f, v[0])); return [name, StepGoals.rotation(`${AlgTools.inverse(name.split(' ').filter(Boolean)).join(' ')} ${back} ${StepGoals.held(v)}`)]; }) : this.beginnings(f, node, typed.slice(0, n).join(' ')).map(c => [nameOf(c), '']);
      const entry = { rows: [], done: false }, costs = new Map(), last = typed[typed.length - 1][0];
      const rowOf = (x) => {
        const rest = `${x.hold} ${x.moves}`.split(' ').filter(Boolean);
        if (!rest.length || (rest[0][0] === last && !/[xyz]/.test(last))) return null;
        const a = rest.join(' '), whole = r => [...typed, ...r].slice(before ? 0 : n).join(' '), rate = r => StepSearch.rate(hand.length > 2 ? AlgTools.mirrorAlg(whole(r)) : whole(r), two, this.ranks[two].rank, StepSearch.habitOf(node.habit, this.ranks[two]));
        // (turns of parallel layers are in the order that suits the rest by itself; behind the typed moves another may)
        if (!costs.has(a)) { const by = MethodGuide.orders(rest).filter(r => r[0][0] !== last || /[xyz]/.test(last)).map(r => ({ rest: r, ...rate(r) })); costs.set(a, { ...by.reduce((x, y) => (y.score < x.score - 1e-9 ? y : x)), flow: this.flowCost(node, next, applyAlgorithm(at, a)), pseudo: pseudo && this.isPseudo(node, applyAlgorithm(at, a)) }); }
        const c = costs.get(a), toks = [...typed, ...c.rest], own = whole(c.rest);
        return Number.isFinite(c.seconds) ? { step: node.step, label: c.pseudo ? MethodGuide.loosely(node.name) : node.name, ...(c.pseudo ? { pseudo: true } : {}), hold: '', moves: own, toks, seconds: c.seconds, flow: c.flow, score: c.score + c.flow, searched: true } : null;
      };
      this.remember(key, entry); busy = true;
      this.ask(at, key, entry, { step, scramble: `${moves} ${text}`, ...kept, ...(kept.keep ? { typed: typed.length } : {}), topN: 200, ...(n < typed.length ? { begun: true } : {}), ...(this.never ? { never: this.never } : {}), ...(node.leap ? { nodeCap: 4e6, extra: true } : pseudo ? { nodeCap: 1e7 } : {}), ...MethodGuide.after(views) },
        l => l.map(rowOf).filter(Boolean).sort((a, b) => a.score - b.score).slice(0, 20), true);
    }
    const rows = all.map(x => this.joined(x)).sort((a, b) => a.score - b.score), had = new Set();
    return { rows: loose.length ? rows.filter((x) => { const m = x.toks.join(' '); return !had.has(m) && had.add(m); }) : rows, busy };
  }
  /**
   * The suggestions for the cube after `moves` (scramble and solution so far), quickest to the end first:
   * { rows, busy, failed, steps: the names of what may come next }
   */
  static among(hand) { return id => (typeof Pace === 'undefined' || !id ? 1 : Pace.among(id, hand)); }
  static less(a, b) { return a.map((x, i) => Math.min(x, b[i])); }
  // what the steps of a path from k on take on average: [seconds, in the unit steps are ranked in]
  rest(path, k) {
    const among = MethodGuide.among(this.hand), PAIR = MethodGuide.PAIRS[(this.hand || '2h').slice(0, 2)];
    const mean = (n, unit) => (n.set ? (this.lists[n.set] ? this.lists[n.set][unit] * among(n.set) : 0) : (n.covers || [n.step]).reduce((t, x) => t + (PAIR[unit][x] || 0), 0));      // (several at once: as much as one by one)
    return ['mean', 'score'].map(unit => path.slice(k).reduce((t, n) => t + mean(n, unit), 0));
  }
  // is it known what every step between two stages, and after them, takes on average
  averages(a, b) { const PAIR = MethodGuide.PAIRS[(this.hand || '2h').slice(0, 2)].mean; return this.between(a, b).slice(a.at.every(k => k < 0) ? 1 : 0).every(n => n.set || (n.covers || [n.step]).every(x => PAIR[x])); }
  // the same from a stage on, by the path that leaves the least
  left(stage) { return stage.state ? [0, 0] : this.paths.map((p, i) => this.rest(p, stage.at[i] + 1)).reduce(MethodGuide.less); }
  // done: the steps so far, [{ toks, label }], when what cancels between two steps counts
  suggestions(f, moves, stage = this.stageOf(f), done = []) {
    this.done = done; this.joint = done.map(s => s.toks.join(' ')).join('|');
    const was = MethodGuide.onScreen;     // (nor is one of the method before)
    if (this.prove && was !== this) { MethodGuide.onScreen = this; if (was && was.checking) was.prove(null); }
    if (this.shown !== f) { this.shown = f; if (this.checking) this.prove(null); }     // (a proof for the cube before is not waited for)
    if (stage.state === 'done') return { rows: [], busy: false };
    if (stage.state === 'auf') { const t = MethodGuide.finish(f); if (t) return { rows: [this.joined({ setId: 'auf', label: 'auf', toks: t.split(' '), score: 0 })], busy: false }; }
    const among = MethodGuide.among(this.hand), groups = new Map(), restOf = (path, k) => this.rest(path, k), less = MethodGuide.less, loose = [];
    let busy = false, failed = false;
    this.paths.forEach((path, i) => {
      const k = stage.at[i], node = path[k + 1];
      if (!node || this.begun(node, k, stage)) return;
      const rest = restOf(path, k + 2), old = groups.get(node.step), like = loose.find(x => x.node.step === node.step);
      if (like) like.rest = less(like.rest, rest); else if (!node.set && this.mayBePseudo(node, path[k], f)) loose.push({ node, path, k, rest });
      if (old) { old.rest = less(old.rest, rest); return; }
      let rows;
      if (node.set) { if (!this.lists[node.set]) { busy = true; this.load(); } rows = this.algRows(node, path, k, f); if (done.length) rows = rows.map(x => this.joined(x)).sort((a, b) => b.main - a.main || a.score - b.score); } else {
        const s = this.searchRows(node, path, k, f, moves);
        rows = s.rows; busy = busy || !s.done; failed = failed || !!s.failed;
        if (this.extras && node.step === 'pair4' && !node.leap) this.extraRows(path, k, f).forEach((x) => { const at = this.stageOf(applyAlgorithm(f, x.toks.join(' '))).at; groups.set(`extra ${x.toks.join(' ')}`, { rows: [this.joined(x)], rest: this.paths.map((p, q) => restOf(p, at[q] + 1)).reduce(less) }); });
      }
      if (rows.length) groups.set(node.step, { rows, rest });
    });
    // after the ordinary steps: those are searched first. (A first step from the other holds too: with more than two cross colors that would take too long)
    for (const x of loose) for (const sides of x.k < 0 && this.holds(this.paths[0][0].step).length <= 8 ? [false, true] : [false]) {
      const s = this.searchRows(x.node, x.path, x.k, f, moves, true, sides);
      busy = busy || !s.done; failed = failed || !!s.failed;
      if (s.rows.length) groups.set(`${x.node.step}-pseudo${sides ? ' sides' : ''}`, { rows: s.rows, rest: x.rest });
    }
    // (the mark of the proven best is for the best of all of them)
    for (const { node } of loose) {
      const l = [...groups.values()].filter(g => g.rows[0].step === node.step), own = x => x.score - x.flow - (x.joint || 0), least = Math.min(...l.flatMap(g => g.rows.map(own)));
      for (const g of l) g.rows = g.rows.map(x => (x.proven && own(x) > least + 1e-9 ? { ...x, proven: false } : x));
    }
    // the searched steps in one list, by what the step and all that follows takes; an alg set's algs stay together
    const all = [...groups.values()], first = g => g.rows[0].seconds * among(g.rows[0].setId) + (g.rows[0].flow || 0) + g.rest[0];
    // (moves that do a longer step as well are that step)
    const had = new Set(), free = all.filter(g => g.rows[0].searched).flatMap(g => g.rows.map(x => ({ x, total: x.score + g.rest[1] }))).sort((a, b) => a.total - b.total).map(y => y.x).filter((x) => { const m = x.toks.join(' '); return !had.has(m) && had.add(m); });
    const blocks = all.filter(g => !g.rows[0].searched).map(g => ({ rows: g.rows, at: first(g) }));
    if (free.length) blocks.push({ rows: free, at: Math.min(...all.filter(g => g.rows[0].searched).map(first)) });
    return { rows: blocks.sort((a, b) => a.at - b.at).flatMap(b => b.rows), busy, failed };
  }
  // algs that do more than the last pair: the cube first turned to where the cross is at the bottom
  extraRows(path, k, f) {
    const key = `extra|${f}`;
    if (this.found.has(key)) return this.found.get(key);
    const views = this.views(path, k, f) || [], back = views.length ? views.map(v => v[0]).sort((a, b) => a.length - b.length)[0] : '', rows = this.extras(back ? applyAlgorithm(f, back) : f);
    if (!rows) return [];      // (not loaded yet)
    const out = rows.map((x) => { const turn = back && /^[xyz]/.test(x.toks[0]) ? StepGoals.rotation(`${back} ${x.toks[0]}`) : null; return { ...x, toks: turn === null ? [...back.split(' ').filter(Boolean), ...x.toks] : [...turn.split(' ').filter(Boolean), ...x.toks.slice(1)], searched: true }; });
    this.remember(key, out);
    return out;
  }
}

// what a pair takes on average in pros' solves, by the time model (mean: seconds) and in the unit steps are ranked in (score): to weigh a longer step against a shorter one
MethodGuide.PAIRS = {
  '2h': { mean: { pair1: 0.38, pair2: 0.45, pair3: 0.49, pair4: 0.51, sp: 0.44 }, score: { pair1: 0.85, pair2: 1, pair3: 1.05, pair4: 1.06, sp: 1.02 } },
  oh: { mean: { pair1: 0.72, pair2: 0.88, pair3: 0.88, pair4: 0.92, sp: 0.73 }, score: { pair1: 0.3, pair2: 0.37, pair3: 0.37, pair4: 0.4, sp: 0.38 } },
};

if (typeof module !== 'undefined' && module.exports) module.exports = { StepGoals, MethodGuide };
