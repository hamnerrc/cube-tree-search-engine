/**
 * The best solutions of a step, by time, from the step engine (stepsearch/, WebAssembly).
 * StepSearch runs the engine where it is created; StepClient runs one in a worker (step-worker.js).
 */
'use strict';

const inverseTurns = turns => turns.split(' ').reverse().map(t => (!t || t.endsWith('2') ? t : t.endsWith("'") ? t[0] : `${t}'`)).join(' ');

// a table holds a byte for every way its pieces can lie
const TABLE_LIMIT = 256e6;
function tableBytes(pieces) {
  if (pieces === 'EOALL') return 4096;
  let n = 1, e = 0, c = 0;
  for (const p of pieces.split(',')) n *= p.length === 2 ? 2 * (12 - e++) : 3 * (8 - c++);
  return n;
}

class StepSearch {
  /** data: data/train/steps.json; createModule: the engine's factory; options: its Module options */
  static async create(data, createModule, options = {}) {
    const s = new StepSearch();
    s.data = data;
    s.out = [];
    s.module = await createModule({ ...options, print: l => s.out.push(l), printErr: () => {} });
    s.module._ss_init();
    s.hand = null;
    s.goals = new Map();
    s.tables = new Set();
    s.bytes = 0;
    return s;
  }
  send(line) {
    this.out = [];
    this.module.ccall('ss_line', 'number', ['string'], [line]);
    const bad = this.out.find(l => l.startsWith('ERR'));
    if (bad) throw new Error(`step engine: ${bad}`);
    return this.out;
  }
  setHand(hand) {
    if (hand === this.hand) return;
    this.send('OHMODEL off');
    for (const l of this.data.hands[hand].init) this.send(l);
    this.hand = hand;
  }
  step(id) {
    const s = this.data.steps.find(x => x.id === id) || (this.data.later || []).find(x => x.id === id);
    if (!s) throw new Error(`no step ${id}`);
    return s;
  }
  // a goal is sent, and its tables built, the first time it is needed. usual: only with the turns the step is usually done with
  goal(step, i, usual = false) {
    const id = `${step.id}-${i}`;
    if (!this.goals.has(id)) {
      // the tables of earlier steps go when there are too many
      // (goals share a table of the same pieces with the same free turns)
      const free = (step.goals[i].spec.match(/mod=\S*/) || [''])[0], add = () => step.goals[i].tables.filter(t => !this.tables.has(`${t} ${free}`));
      if (this.bytes + add().reduce((n, t) => n + tableBytes(t), 0) > TABLE_LIMIT) { this.send('RESET'); this.goals.clear(); this.tables.clear(); this.bytes = 0; }
      for (const t of add()) { this.tables.add(`${t} ${free}`); this.bytes += tableBytes(t); }
      this.send(`GOAL ${id} ${step.goals[i].spec}`);
      for (const t of step.goals[i].tables) this.send(`HTABLE ${id} ${t}`);
      this.goals.set(id, false);
    }
    if (this.goals.get(id) !== usual) { this.send(`MAY ${id} ${usual ? step.usual.replace(/ /g, ',') : 'all'}`); this.goals.set(id, usual); }
    return id;
  }
  // the cube as the solver holds it, the pieces named as seen after a further turn (y: the slot at the
  // left stands in for the one at the right)
  start(scramble, hold, turn = '') {
    const back = inverseTurns(turn);
    return `#${this.send(`CANONAT ${`${scramble} ${hold} ${turn}`.trim()} | `)[0].split(' ')[3]} ${back}`.trim();
  }
  // which of the 24 ways to hold the cube some turns lead to
  frame(turns) { return this.send(`CANONAT  | ${turns}`)[0].split(' ')[1]; }
  rotation(turns) {
    if (!this.names) this.names = new Map(['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim())).map(r => [this.frame(r), r]));
    return this.names.get(this.frame(turns));
  }
  viewsOf(views, turns) { return [...new Set(views.flatMap(v => turns.map(t => this.rotation(`${v} ${t}`.trim()))))]; }
  /**
   * The best solutions of a step on a scramble: [{ hold, moves, cost, seconds, goal }], best first. First with the turns the
   * step is usually done with, then with every move (up to nodeCap positions a part): `capped` says that it stopped there.
   * holds: how the cube may be picked up (default: all the step has). margin: moves above the shortest.
   * views: a later step: the ways to look at the cube in which the step before is where the goal has it: [turns, slice], slice:
   * what the blocks are turned by against the centres ('' or an x).
   * onUpdate(list) after each part that improves it; isCancelled() is asked between the parts.
   */
  async solve({ step: stepId, hand = '2h', scramble, holds, views, topN = 10, margin = 1, nodeCap = 3e7, usual = true }, { onUpdate, isCancelled, pause } = {}) {
    const step = this.step(stepId), use = holds || step.holds, unit = this.data.hands[hand].unit, seen = new Set();
    let list = [], shortest = Infinity, capped = false, nodes = 0;
    const parts = [];
    // starts: [how the cube is held, the further turn after which its pieces have the goal's names]
    const join = (...a) => a.filter(Boolean).join(' ');
    const add = (first, startsOf) => step.goals.forEach(({ turns }, g) => { const l = startsOf(turns), n = first && views ? 8 : 4 * turns.length; for (let i = 0; i < l.length; i += n) parts.push([first, g, l.slice(i, i + n)]); });
    // (the usual turns: with the cube turned to where they are done)
    if (usual && step.usual) add(true, turns => (views ? views.flatMap(([v, x]) => turns.map(t => [this.rotation(join(v, x)), join(inverseTurns(x), t)])) : use.flatMap(h => turns.map(t => [h, t]))));
    add(false, turns => (views ? this.viewsOf(views.map(v => v[0]), turns).map(t => ['', t]) : use.flatMap(h => turns.map(t => [h, t]))));
    for (const [first, g, starts] of parts) {
      if (pause) await pause();
      if (isCancelled && isCancelled()) return null;
      this.setHand(hand);
      const id = this.goal(step, g, first), max = Math.min(30, shortest + margin);
      const out = this.send(`SOLVE ${id} ${topN} ${margin} 22 ${max} ${nodeCap} | ${starts.map(([h, t]) => this.start(scramble, h, t)).join(' | ')}`);
      let better = false;
      for (const l of out) {
        const m = l.match(/^SOL (\S+) (\d+) ?(.*) ; (\S+)$/);
        if (m) {
          let hold = starts[+m[2]][0], moves = m[3].trim(), cost = +m[1], length = +m[4];
          // after the first step the cube is turned in the solve: that takes its time
          if (views && hold) { length += hold.split(' ').length; moves = `${hold} ${moves}`; hold = ''; cost = this.cost(moves); }
          const key = `${hold}|${moves}`;
          if (seen.has(key)) continue;
          seen.add(key);
          shortest = Math.min(shortest, length);
          list.push({ hold, moves, cost, seconds: cost * unit, length, goal: g });
          better = true;
        } else if (l.startsWith('END')) { nodes += +l.split(' ')[2]; capped = capped || (!first && l.includes('capped')); }
      }
      if (!better) continue;
      list = list.filter(x => x.length <= shortest + margin).sort((a, b) => a.cost - b.cost || (a.moves < b.moves ? -1 : 1)).slice(0, topN);
      if (onUpdate) onUpdate(list);
    }
    return { list, capped, nodes };
  }
  cost(moves) { return +this.send(`RSCORE ${moves}`)[0].split(' ')[1]; }
  /** a solution the user gives: { solved, cost, seconds } (hold: the turns before the first move) */
  grade({ step: stepId, hand = '2h', scramble, hold = '', moves }) {
    const step = this.step(stepId);
    this.setHand(hand);
    const solved = step.goals.some(({ turns }, g) => this.send(`SOLVE ${this.goal(step, g)} 1 0 0 0.001 10 | ${turns.map(t => `${this.start(scramble, hold, t)} ${moves}`).join(' | ')}`).some(l => l.startsWith('SOL')));
    const cost = this.cost(moves);
    return { solved, cost, seconds: cost * this.data.hands[hand].unit };
  }
}

class StepClient {
  constructor(url = 'js/step-worker.js') {
    this.worker = new Worker(url);
    this.jobs = new Map();
    this.next = 1;
    this.worker.onmessage = ({ data: m }) => {
      const job = this.jobs.get(m.id);
      if (!job) return;
      if (m.list && !m.done) { if (job.onUpdate) job.onUpdate(m.list); return; }
      this.jobs.delete(m.id);
      if (m.error) job.reject(new Error(m.error)); else job.resolve(m.result);
    };
    this.worker.onerror = (e) => { for (const j of this.jobs.values()) j.reject(new Error(e.message || 'step worker failed')); this.jobs.clear(); };
  }
  call(type, args, onUpdate) {
    const id = this.next++;
    return new Promise((resolve, reject) => { this.jobs.set(id, { resolve, reject, onUpdate }); this.worker.postMessage({ id, type, args }); });
  }
  /** a new solve cancels the one before it, which resolves to null */
  solve(args, onUpdate) { return this.call('solve', args, onUpdate); }
  grade(args) { return this.call('grade', args); }
  close() { this.worker.terminate(); this.jobs.clear(); }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { StepSearch, StepClient };
