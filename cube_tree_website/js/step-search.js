/**
 * The best solutions of a step from the step engine (stepsearch/, WebAssembly): searched by cost and, two-handed, ranked by the score of
 * the alg lists, which is the time plus what makes moves hard to learn and repeat. The time alone is what the pages show.
 * StepSearch runs the engine where it is created; StepClient runs one in a worker (step-worker.js).
 */
'use strict';

const inverseTurns = turns => turns.split(' ').reverse().map(t => (!t || t.endsWith('2') ? t : t.endsWith("'") ? t[0] : `${t}'`)).join(' ');

// a table holds a byte for every way its pieces can lie. s: with the pieces where they are held, each move at its own cost; else with the centres home
const TABLE_LIMIT = 256e6;
function tableBytes(table) {
  const pieces = table.replace('s:', '');
  if (pieces === 'EOALL') return 4096;
  let n = 1, e = 0, c = 0;
  for (const p of pieces.split(',')) n *= p.length === 2 ? 2 * (12 - e++) : 3 * (8 - c++);
  return n;
}

if (typeof TimeModel === 'undefined' && typeof require === 'function') globalThis.TimeModel = require('./time-model.js').TimeModel;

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
  // a goal is sent, and its tables built, the first time it is needed. never: letters of the moves to leave out; faces: only turns of these
  goal(step, i, never = '', faces = '') {
    const id = `${step.id}-${i}`;
    if (!this.goals.has(id)) {
      // the tables of earlier steps go when there are too many
      // (goals share a table of the same pieces with the same free turns)
      const free = (step.goals[i].spec.match(/mod=\S*/) || [''])[0], add = () => step.goals[i].tables.filter(t => !this.tables.has(`${t} ${free}`));
      if (this.bytes + add().reduce((n, t) => n + tableBytes(t), 0) > TABLE_LIMIT) { this.send('RESET'); this.goals.clear(); this.tables.clear(); this.bytes = 0; }
      for (const t of add()) { this.tables.add(`${t} ${free}`); this.bytes += tableBytes(t); }
      this.send(`GOAL ${id} ${step.goals[i].spec}`);
      for (const t of step.goals[i].tables) this.send(t.startsWith('s:') ? `STABLE ${id} ${t.slice(2)}` : `HTABLE ${id} ${t}`);
      this.goals.set(id, 'all');
    }
    const may = faces ? [...faces].flatMap(x => [x, `${x}2`, `${x}'`]).join(',') : !never ? 'all' : (this.tokens || (this.tokens = this.send('TOKENS')[0].split(' '))).filter(t => !never.includes(t[0])).join(',');
    if (this.goals.get(id) !== may) { this.send(`MAY ${id} ${may}`); this.goals.set(id, may); }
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
   * The best solutions of a step on a scramble: [{ hold, moves, score, seconds, cost, goal }], best score first (score, seconds: of the
   * fastest solver; cost: the engine's). First a quick look, then the least cost of all, then all that costs up to half the margin more, then up to the margin; up to nodeCap positions a part. `capped` says that it stopped there,
   * `within` how far above the least cost it has looked at everything.
   * holds: how the cube may be picked up (default: all the step has). margin: how far above the least cost it looks (cost units).
   * views: a later step: the ways to look at the cube in which the step before is where the goal has it: [turns, slice], slice:
   * what the blocks are turned by against the centres ('' or an x).
   * never: letters of the moves to leave out ('M', 'fb'). extra: only if it comes easily (no longer look when the first finds nothing).
   * onUpdate(list) after each part that improves it; isCancelled() is asked between the parts.
   */
  async solve({ step: stepId, hand = '2h', scramble, holds, views, topN = 10, margin = null, nodeCap = 3e7, never = '', extra = false }, { onUpdate, isCancelled, pause } = {}) {
    const step = this.step(stepId), use = holds || step.holds, H = this.data.hands[hand], above = margin === null ? H.margin : margin, seen = new Set();
    let list = [], least = Infinity, nodes = 0;
    const parts = [], stages = above > 0 ? [0, above / 2, above] : [0], short = new Set();
    // starts: [how the cube is held, the further turn after which its pieces have the goal's names]
    const add = (stage, faces = '', turned = false) => step.goals.forEach(({ turns }, g) => { const l = views && turned ? views.flatMap(v => turns.map(t => [v[0], t])) : views ? this.viewsOf(views.map(v => v[0]), turns).map(t => ['', t]) : use.flatMap(h => turns.map(t => [h, t])), n = 4 * turns.length; for (let i = 0; i < l.length; i += n) parts.push([stage, g, l.slice(i, i + n), faces]); });
    // a first look that counts on more than the tables prove: good solutions of a long step within half a second. For a later step it did not get
    // through: only the few moves its method does it with, the cube turned to where the solved blocks belong; else, or if that finds little, three
    // neighbouring faces, the way last pairs are done. Few moves to try, so far deeper
    add('soon');
    if (views) for (const o of step.own || []) add('own', o, true);
    if (views) for (const u of 'UD') for (const r of 'RL') for (const f of 'FB') add('three', u + r + f);
    if (views) for (const o of step.own || []) add('longer', o, true);
    for (const stage of ['longer', ...stages]) add(stage);
    let last = 0, through = true;
    for (const [stage, g, starts, faces] of parts) {
      const soon = typeof stage === 'string', more = soon ? 0 : stage;
      if (stage === 'three' && step.own && list.length >= FEW) continue;
      if (faces && [...never].some(x => faces.includes(x))) continue;
      if (((stage === 'three' || stage === 'own') && through) || (stage === 'longer' && (list.length >= FEW || extra))) continue;
      if (more !== last && short.size) break;   // (stopped at the limit: a wider look would stop there too)
      last = more;
      if (pause) await pause();
      if (isCancelled && isCancelled()) return null;
      this.setHand(hand);
      const id = this.goal(step, g, never, faces), max = Math.min(StepSearch.MOST, least + more);
      if (soon) this.send(`WEIGHT ${TRUST[stage]}`);
      const out = this.send(`SOLVE ${id} ${topN} ${soon ? above : more} 22 ${max} ${soon ? SOON[stage] : nodeCap} ${more ? max : 0} | ${starts.map(([h, t]) => this.start(scramble, h, t)).join(' | ')}`);
      if (soon) this.send('WEIGHT 1');
      let better = false;
      for (const l of out) {
        const m = l.match(/^SOL (\S+) (\d+) ?(.*) ; (\S+)$/);
        if (m) {
          let hold = starts[+m[2]][0], moves = m[3].trim(), cost = +m[1], add = +m[4];
          // after the first step the cube is turned in the solve: that takes its time
          if (views && hold) { add += hold.split(' ').reduce((n, t) => n + H.turn[t], 0); moves = `${hold} ${moves}`; hold = ''; cost = this.cost(moves); }
          const key = `${hold}|${moves}`;
          if (seen.has(key)) continue;
          seen.add(key);
          least = Math.min(least, add);
          list.push({ hold, moves, ...StepSearch.rate(moves, hand, H.rank), cost, add, goal: g });
          better = true;
        } else if (l.startsWith('END')) { nodes += +l.split(' ')[2]; if (l.includes('capped')) { if (!soon) short.add(more); else if (stage === 'soon') through = false; } }
      }
      if (!better) continue;
      list = list.filter(x => x.add <= least + above + 1e-9).sort((a, b) => a.score - b.score || (a.moves < b.moves ? -1 : 1)).slice(0, topN);
      if (onUpdate) onUpdate(list);
    }
    const whole = stages.filter(x => x <= last && !short.has(x));
    return { list, capped: short.size > 0, within: whole.length ? Math.max(...whole) : -1, nodes };
  }
  // score: what a solution is ranked by, as an alg of the lists; seconds: the turning alone
  static rate(moves, hand, rank) {
    if (!moves) return { score: 0, seconds: 0 };
    const M = TimeModel.model(hand), time = TimeModel.seconds(moves, hand), seconds = time === null ? Infinity : time;
    const score = rank === 'alg' ? M.M_ALL * M.forSet('OLL').score(moves) : seconds;
    return { score: Number.isFinite(score) ? score : Infinity, seconds };
  }
  cost(moves) { return +this.send(`RSCORE ${moves}`)[0].split(' ')[1]; }
  /** a solution the user gives: { solved, cost, score, seconds } (hold: the turns before the first move) */
  grade({ step: stepId, hand = '2h', scramble, hold = '', moves }) {
    const step = this.step(stepId);
    this.setHand(hand);
    const solved = step.goals.some(({ turns }, g) => this.send(`SOLVE ${this.goal(step, g)} 1 0 0 0.001 10 | ${turns.map(t => `${this.start(scramble, hold, t)} ${moves}`).join(' | ')}`).some(l => l.startsWith('SOL')));
    return { solved, cost: this.cost(moves), ...StepSearch.rate(moves, hand, this.data.hands[hand].rank) };
  }
}

// fewer solutions than this: a longer look. SOON: positions of the first looks, a part; TRUST: how many times they count the tables' bound
const FEW = 3, SOON = { soon: 3e6, own: 2e6, three: 1e6, longer: 2e7 }, TRUST = { soon: 1.5, own: 2, three: 2, longer: 1.5 };
// no step costs this much (cost units): where a search gives up
StepSearch.MOST = 126;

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
