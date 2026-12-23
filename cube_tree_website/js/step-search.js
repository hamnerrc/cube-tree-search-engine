/**
 * The best solutions of a step, by time, from the step engine (stepsearch/, WebAssembly).
 * StepSearch runs the engine where it is created; StepClient runs one in a worker (step-worker.js).
 */
'use strict';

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
    const s = this.data.steps.find(x => x.id === id);
    if (!s) throw new Error(`no step ${id}`);
    return s;
  }
  // a goal is sent, and its tables built, the first time it is needed
  goal(step, i) {
    const id = `${step.id}-${i}`;
    if (!this.goals.has(id)) {
      this.send(`GOAL ${id} ${step.goals[i].spec}`);
      for (const t of step.goals[i].tables) this.send(`HTABLE ${id} ${t}`);
      this.goals.set(id, true);
    }
    return id;
  }
  // the cube as the solver holds it, the pieces named as seen after a further turn (y: the slot at the
  // left stands in for the one at the right)
  start(scramble, hold, turn = '') {
    const back = turn && (turn.endsWith('2') ? turn : turn.endsWith("'") ? turn[0] : `${turn}'`);
    return `#${this.send(`CANONAT ${`${scramble} ${hold} ${turn}`.trim()} | `)[0].split(' ')[3]} ${back}`.trim();
  }
  /**
   * The best solutions of a step on a scramble: [{ hold, moves, cost, seconds, goal }], best first.
   * holds: how the cube may be picked up (default: all the step has). margin: moves above the shortest.
   * onUpdate(list) after each part that improves it; isCancelled() is asked between the parts.
   */
  async solve({ step: stepId, hand = '2h', scramble, holds, topN = 10, margin = 1, nodeCap = 3e7 }, { onUpdate, isCancelled, pause } = {}) {
    const step = this.step(stepId), use = holds || step.holds, unit = this.data.hands[hand].unit;
    let list = [], shortest = Infinity, capped = false, nodes = 0;
    const parts = [];
    for (let g = 0; g < step.goals.length; g++) for (let h = 0; h < use.length; h += 4) parts.push([g, use.slice(h, h + 4)]);
    for (const [g, hs] of parts) {
      if (pause) await pause();
      if (isCancelled && isCancelled()) return null;
      this.setHand(hand);
      const { turns } = step.goals[g];
      const id = this.goal(step, g), max = Math.min(30, shortest + margin);
      const out = this.send(`SOLVE ${id} ${topN} ${margin} 22 ${max} ${nodeCap} | ${hs.flatMap(h => turns.map(t => this.start(scramble, h, t))).join(' | ')}`);
      let better = false;
      for (const l of out) {
        const m = l.match(/^SOL (\S+) (\d+) ?(.*) ; (\S+)$/);
        if (m) {
          shortest = Math.min(shortest, +m[4]);
          list.push({ hold: hs[Math.floor(+m[2] / turns.length)], moves: m[3].trim(), cost: +m[1], seconds: +m[1] * unit, length: +m[4], goal: g });
          better = true;
        } else if (l.startsWith('END')) { nodes += +l.split(' ')[2]; capped = capped || l.includes('capped'); }
      }
      if (!better) continue;
      list = list.filter(x => x.length <= shortest + margin).sort((a, b) => a.cost - b.cost || (a.moves < b.moves ? -1 : 1)).slice(0, topN);
      if (onUpdate) onUpdate(list);
    }
    return { list, capped, nodes };
  }
  /** a solution the user gives: { solved, cost, seconds } (hold: the turns before the first move) */
  grade({ step: stepId, hand = '2h', scramble, hold = '', moves }) {
    const step = this.step(stepId);
    this.setHand(hand);
    const solved = step.goals.some(({ turns }, g) => this.send(`SOLVE ${this.goal(step, g)} 1 0 0 0.001 10 | ${turns.map(t => `${this.start(scramble, hold, t)} ${moves}`).join(' | ')}`).some(l => l.startsWith('SOL')));
    const cost = +this.send(`RSCORE ${moves}`)[0].split(' ')[1];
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
