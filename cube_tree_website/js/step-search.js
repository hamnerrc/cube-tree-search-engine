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
  /**
   * data: data/train/steps.json; createModule: the engine's factory; options: its Module options, and least(file): the bytes of a file of data/train;
   * space: only tables with the pieces where they are held (all that prove() reads)
   */
  static async create(data, createModule, options = {}) {
    const s = new StepSearch();
    s.data = data;
    s.out = [];
    s.module = await createModule({ ...options, print: l => s.out.push(l), printErr: () => {} });
    s.module._ss_init();
    s.hand = null;
    s.least = options.least || null;
    s.space = !!options.space;
    s.ends = new Set();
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
  // the habits of a step are counted while it is searched, and in the tables made for it: set before its goal is
  setHabit(habit) {
    const key = habit ? `${this.hand} ${JSON.stringify(habit)}` : 'off';
    this.prices = `${this.hand} ${JSON.stringify((habit && habit.each) || 0)}`;   // (what the tables count with)
    if (key === (this.habit || 'off')) return;
    if (habit) {
      const all = this.tokens || (this.tokens = this.send('TOKENS')[0].split(' ')), unit = this.data.hands[this.hand].unit, cost = h => all.map(t => StepSearch.habit(t, h) / unit).join(' ');
      if (this.send(`HABIT ${cost({ each: habit.each })} ${cost({ start: habit.start })}`).some(l => l.startsWith('ERR'))) throw new Error(`habits refused: ${key}`);
    } else this.send('HABIT off');
    this.habit = key;
  }
  // (pair2-pseudo: the pseudo pairs of the same number, the rest as in the step itself)
  step(id) {
    const like = id.replace(/-pseudo$/, ''), s = this.data.steps.find(x => x.id === like) || (this.data.later || []).find(x => x.id === like);
    if (s && like !== id) return { ...s, id, goals: this.data.pseudo[StepSearch.pairs(like)] };
    if (!s) throw new Error(`no step ${id}`);
    return s;
  }
  // a goal is sent, and its tables built, the first time it is needed, for each hand by itself: the tables hold what its moves cost. never: letters of the moves to leave out; faces: only turns of these
  goal(step, i, never = '', faces = '') {
    const id = `${step.id}-${i}${this.hand === 'oh' ? '-oh' : ''}`;
    if (!this.goals.has(id)) {
      // the tables of earlier steps go when there are too many
      // (goals share a table of the same pieces with the same free turns)
      const free = (step.goals[i].spec.match(/mod=\S*/) || [''])[0], tables = this.space ? [...new Set(step.goals[i].tables.map(t => `s:${t.replace('s:', '')}`))] : step.goals[i].tables, at = t => `${t} ${free} ${this.prices}`, add = () => tables.filter(t => !this.tables.has(at(t)));
      if (this.bytes + add().reduce((n, t) => n + tableBytes(t), 0) > TABLE_LIMIT) { this.send('RESET'); this.goals.clear(); this.tables.clear(); this.ends.clear(); this.bytes = 0; }
      for (const t of add()) { this.tables.add(at(t)); this.bytes += tableBytes(t); }
      this.send(`GOAL ${id} ${step.goals[i].spec}`);
      for (const t of tables) this.send(t.startsWith('s:') ? `STABLE ${id} ${t.slice(2)}` : `HTABLE ${id} ${t}`);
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
  // Pairs that are done and stay so: of the ways to look at the cube, those in which the goal has `keep` of the pairs in it: corner and edge of the same slots if that many slots
  // are full, else any so many corners and edges (a pseudo pair). typed: so many moves at the end of the scramble came after them.
  // within: how many slots a pseudo goal's pieces may belong to
  kept({ spec }, starts, scramble, { keep = 0, typed = 0, within = 4 } = {}) {
    if (!keep && within > 3) return starts;
    const solve = spec.match(/solve=(\S*)/)[1].split(','), n = StepSearch.count, C = StepSearch.SLOTS.map(s => solve.includes(`D${s}`)), E = StepSearch.SLOTS.map(s => solve.includes(s));
    if (within < 4 && n(C.map((c, i) => c || E[i])) > within) return [];
    return starts.filter(([, turn]) => {
      const { corners, edges } = this.home(scramble, turn, typed), full = corners.map((c, i) => c && edges[i]);
      return n(full) >= keep ? n(full.map((x, i) => x && C[i] && E[i])) >= keep : n(corners.map((x, i) => x && C[i])) >= keep && n(edges.map((x, i) => x && E[i])) >= keep;
    });
  }
  // which slots have their corner and which their edge, as seen after a turn of the cube
  home(scramble, turn, typed = 0) {
    const line = this.start(scramble, '', turn);
    let s = line.slice(1, 41);
    if (typed) {
      // (the pieces keep their names while the typed moves are taken back)
      const back = inverseTurns(scramble.trim().split(/\s+/).slice(-typed).join(' ')), held = this.rotation(`${inverseTurns(turn)} ${back}`.trim());
      s = this.send(`CANONAT ${line} ${back} | ${inverseTurns(held)}`)[0].split(' ')[2];
    }
    return { corners: [4, 5, 6, 7].map(i => +s[i] === i && s[8 + i] === '0'), edges: [8, 9, 10, 11].map(i => parseInt(s[16 + i], 16) === i && s[28 + i] === '0') };
  }
  static count(l) { return l.filter(Boolean).length; }
  // how many pairs a step has at its end, by its id
  static pairs(id) { const m = id.match(/^(x+)cross$|^pair(\d)$/); return !m ? 0 : m[2] ? +m[2] : m[1].length; }
  // which of the 24 ways to hold the cube some turns lead to
  frame(turns) { return this.send(`CANONAT  | ${turns}`)[0].split(' ')[1]; }
  rotation(turns) {
    if (!this.names) this.names = new Map(['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => `${a} ${b}`.trim())).map(r => [this.frame(r), r]));
    return this.names.get(this.frame(turns));
  }
  // where the search for a goal starts: [how the cube is held, the further turn after which its pieces have the goal's names]
  // (free: the centres may end up anywhere, so the cube may be held in any way too: the hold only says which colours the pieces have)
  startsOf(turns, holds, views, free = false) { return views ? this.viewsOf(views.map(v => v[0]), turns).map(t => ['', t]) : free ? this.anyHold(holds, turns) : holds.flatMap(h => turns.map(t => [h, t])); }
  anyHold(colours, turns) { this.rotation(''); return [...this.names.values()].flatMap(h => colours.flatMap(c => turns.map(t => [h, this.rotation(`${inverseTurns(h)} ${c} ${t}`.trim())]))); }
  // a first step from every other way to pick up the cube, with the same colors at the bottom of its goal: wide moves turn the cross down
  sidesOf(holds, turns) {
    const had = new Set(), one = holds.filter((h) => { const is = had.has(this.rotation(h)); for (const y of ['', 'y', 'y2', "y'"]) had.add(this.rotation(`${h} ${y}`.trim())); return !is; });
    return this.anyHold(one, turns).filter(([h]) => !holds.includes(h));
  }
  // the ways to hold the cube with the solved blocks at the bottom, wherever the middle slice has the centres: the view, then the slice's turn back
  heldOf(views) { return [...new Set(views.map(([v, slice]) => this.rotation(`${v} ${slice || ''}`.trim())))]; }
  viewsOf(views, turns) { return [...new Set(views.flatMap(v => turns.map(t => this.rotation(`${v} ${t}`.trim()))))]; }
  /**
   * The best solutions of a step on a scramble: [{ hold, moves, score, seconds, cost, goal }], best score first (score, seconds: of the
   * fastest solver; cost: the engine's). First a quick look, then the least cost of all, then all that costs up to half the margin more, then up to the margin; up to nodeCap positions a part. `capped` says that it stopped there,
   * `within` how far above the least cost it has looked at everything. A hand whose prices are the least a move can cost (`exact`) is searched by
   * the score itself instead: up to the best score found (nothing better is left then), then 1, 2 and 3 units more; `sure`: every solution
   * with a score up to this (seconds) is known, null when a limit was met before.
   * holds: how the cube may be picked up (default: all the step has). margin: how far above the least cost it looks (cost units).
   * views: a later step: the ways to look at the cube in which the step before is where the goal has it: [turns, slice], slice:
   * what the blocks are turned by against the centres ('' or an x).
   * never: letters of the moves to leave out ('M', 'fb'). extra: only if it comes easily (no longer look when the first finds nothing).
   * keep, typed, within: see kept(). sides: a first step, begun in the other holds instead (sidesOf).
   * onUpdate(list) after each part that improves it; isCancelled() is asked between the parts.
   */
  async solve({ step: stepId, hand = '2h', scramble, holds, views, topN = 10, margin = null, nodeCap = 3e7, never = '', extra = false, begun = false, keep, typed, within, sides = false }, { onUpdate, isCancelled, pause } = {}) {
    const step = this.step(stepId), use = holds || step.holds, H = this.data.hands[hand], above = margin === null ? H.margin : margin, seen = new Set();
    let list = [], least = Infinity, nodes = 0, best = Infinity, sure = null;
    const exact = !!H.exact, unit = H.unit, habit = StepSearch.habitOf(step.habit, H, begun);
    const parts = [], stages = exact ? [0, 1, 2, 3].filter(x => x <= above) : above > 0 ? [0, above / 2, above] : [0], short = new Set();
    const add = (stage, faces = '', turned = false) => step.goals.forEach(({ turns }, g) => { const l = views && turned ? this.heldOf(views).flatMap(h => turns.map(t => [h, t])) : this.kept(step.goals[g], sides ? this.sidesOf(use, turns) : this.startsOf(turns, use, views, step.free), scramble, { keep, typed, within }), n = step.free && !views ? 48 : 4 * turns.length; for (let i = 0; i < l.length; i += n) parts.push([stage, g, l.slice(i, i + n), faces]); });
    // a first look that counts on more than the tables prove: good solutions of a long step within half a second. For a later step it did not get
    // through: only the few moves its method does it with, the cube turned to where the solved blocks belong; else, or if that finds little, three
    // neighbouring faces, the way last pairs are done. Few moves to try, so far deeper
    // (exact: that is only for when a short look from the least cost upwards does not get through)
    if (exact) add('up');
    add('soon');
    if (views) for (const o of step.own || []) add('own', o, true);
    // (nothing yet: a long step. Straight for any way at all, the looks after it may find a better one)
    if (views) for (const stage of ['far', 'farther']) for (const o of step.own || []) add(stage, o, true);
    if (views) for (const u of 'UD') for (const r of 'RL') for (const f of 'FB') add('three', u + r + f);
    if (views) for (const o of step.own || []) add('longer', o, true);
    for (const stage of ['longer', ...stages]) add(stage);
    let last = 0, through = true, up = exact, wide = WIDE, rough = false;   // rough: all there is comes from the 'far' look
    const done = () => { if (short.size || best === Infinity) return; sure = (best + last) * unit; };
    for (const [stage, g, starts, faces] of parts) {
      const soon = typeof stage === 'string', more = soon ? 0 : stage;
      if (soon && stage !== 'up' && up) continue;
      const few = rough || list.length < FEW;
      if (stage === 'three' && step.own && !few) continue;
      if (faces && [...never].some(x => faces.includes(x))) continue;
      if (/^far/.test(stage) && (through || list.length || extra)) continue;
      if (((stage === 'three' || stage === 'own') && through) || (stage === 'longer' && (!few || extra))) continue;
      if (more !== last) {
        if (short.size) break;   // (stopped at the limit: a wider look would stop there too)
        if (exact) { done(); if (last > 1 && list.filter(x => x.score <= sure).length >= Math.min(ENOUGH, topN)) { stages.length = stages.indexOf(more); break; } }
      }
      last = more;
      if (pause) await pause();
      if (isCancelled && isCancelled()) return null;
      this.setHand(hand); this.setHabit(habit);
      const id = this.goal(step, g, never, faces), from = starts.map(([h, t]) => this.start(scramble, h, t)).join(' | '), trust = soon && stage !== 'up';
      // everything of cost `at` (0: the first there is) up to `max`, and up to margin more than the least of it
      const ask = (margin, max, cap, at) => { if (trust) { this.send(`WEIGHT ${stage === 'longer' && !list.length ? TRUST.far - 1 : TRUST[stage]}`); if (H.quick) this.send(H.quick); } const o = this.send(`SOLVE ${id} ${topN} ${margin} 22 ${at ? max - 1e-7 : max} ${cap} ${at ? max : 0} | ${from}`); if (trust) { this.send('WEIGHT 1'); if (H.quick) this.send(H.init.find(l => l.startsWith('COSTS'))); } return o; };
      let out;
      if (exact && !trust) {
        // up to the best score so far in one go; when there is none yet, to the first solution: its score is the limit then
        const first = best === Infinity, cap = stage === 'up' ? SOON.up : more ? Math.min(nodeCap, wide) : nodeCap, top = () => Math.min(StepSearch.MOST, best + more + 1e-6);
        out = ask(0, top(), cap, !first);
        if (first && stage !== 'up' && !out.some(l => l.includes('capped'))) {
          for (const l of out) { const m = l.match(/^SOL (\S+)/); if (m) best = Math.min(best, +m[1]); }
          if (best < Infinity) out = [...out, ...ask(0, top(), cap, true)];
        }
      } else out = ask(soon ? above : more, Math.min(StepSearch.MOST, exact ? best : least + more), soon ? SOON[stage] : nodeCap, more > 0);
      let better = false;
      for (const l of out) {
        const m = l.match(/^SOL (\S+) (\d+) ?(.*) ; (\S+)$/);
        if (m) {
          let hold = starts[+m[2]][0], moves = m[3].trim(), cost = +m[1], add = +m[4];
          // after the first step the cube is turned in the solve: that takes its time
          if (views && hold) { add += hold.split(' ').reduce((n, t) => n + H.turn[t] + ((habit && habit.each && habit.each[t[0]]) || 0) / unit, 0); moves = `${hold} ${moves}`; hold = ''; cost = this.cost(moves); }
          const key = `${hold}|${moves}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const rated = StepSearch.rate(moves, hand, H.rank, habit);
          least = Math.min(least, add); best = Math.min(best, rated.score / unit);
          list.push({ hold, moves, ...rated, cost, add, goal: g });
          better = true;
        } else if (l.startsWith('END')) { const n = +l.split(' ')[2]; nodes += n; if (exact && more) wide = Math.max(1, wide - n); if (l.includes('capped')) { if (!soon) short.add(more); else if (stage === 'up') up = false; else if (stage === 'soon') through = false; } }
      }
      if (!better) continue;
      rough = /^far/.test(stage);
      list = list.filter(x => exact || x.add <= least + above + 1e-9).sort((a, b) => a.score - b.score || (a.moves < b.moves ? -1 : 1)).slice(0, topN);
      if (onUpdate) onUpdate(list);
    }
    if (exact) done();
    const whole = stages.filter(x => x <= last && !short.has(x));
    // (of more than were asked for, those left out are not better than the last)
    if (sure !== null && list.length === topN) sure = Math.min(sure, list[topN - 1].score);
    return { list, capped: short.size > 0, within: whole.length ? Math.max(...whole) : -1, sure, nodes };
  }
  // the exact search needs the least a move can cost: ready made, as the engine takes a minute for it. false: not for this hand, or it cannot be had
  async exact(hand) {
    const P = this.data.hands[hand].proof;
    if (!P || !this.least) return false;
    if (this.proves !== undefined) return this.proves;
    this.proves = false;
    const packed = new Uint8Array(await new Response(new Blob([await this.least(P.least.file)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const n = new DataView(packed.buffer).getUint32(0, true), values = new Float32Array(packed.buffer.slice(4, 4 + 4 * n));
    // (packed: a byte for each cost instead of four)
    const count = (P.least.bytes - (packed.length - 4 - 4 * n)) / 3, raw = new Float32Array(count);
    for (let i = 0, o = 4 + 4 * n; i < count; i++) raw[i] = values[packed[o + i]];
    const at = this.module.ccall('ss_least', 'number', ['string', 'number'], [P.least.key, P.least.bytes]);
    this.module.HEAPU8.set(new Uint8Array(raw.buffer), at);
    this.module.HEAPU8.set(packed.subarray(4 + 4 * n + count), at + 4 * count);
    for (const l of P.init) this.send(l);
    this.proves = true;
    return true;
  }
  // a goal with its tables and those of its endings (which may use every move)
  ready(step, g) {
    const id = this.goal(step, g);
    if (!this.ends.has(id)) { this.send(`ENDS ${id} ${ENDS}`); this.ends.add(id); }
    return id;
  }
  /** what prove() needs for these steps, made before it is asked for: true when all of it is there */
  async warm({ steps, hand = '2h' }, { isCancelled, pause } = {}) {
    this.setHand(hand);
    if (!await this.exact(hand)) return true;
    for (const step of steps.map(id => this.step(id))) for (let g = 0; g < step.goals.length; g++) { if (pause) await pause(); if (isCancelled && isCancelled()) return false; this.ready(step, g); }
    return true;
  }
  /**
   * Is a solution with this score (`best`, seconds) the best one? Every other way is tried up to it: { list: the solutions as good or better that turned
   * up, sure: as with solve(), null when `limit` milliseconds were not enough or this hand's engine cannot tell }. null: cancelled. quick: no proof, only
   * a look at what is likely to get there in time: a tenth of the work, and it hardly ever misses the best. wide: with quick, also a faster look at what scores
   * up to this: worse than the best by itself, but perhaps with a better ending. onUpdate([solution]) for each better one. The rest as in solve().
   */
  async prove({ step: stepId, hand = '2h', scramble, holds, views, never = '', best, wide = 0, quick = false, limit = quick ? 5000 : PROOF, begun = false, keep, typed, within, sides = false }, { onUpdate, isCancelled, pause } = {}) {
    const step = this.step(stepId), H = this.data.hands[hand], unit = H.unit, habit = StepSearch.habitOf(step.habit, H, begun), list = [], seen = new Set(), t0 = Date.now();
    this.setHand(hand); this.setHabit(habit);
    if (!await this.exact(hand)) return { list, sure: null, nodes: 0 };
    let top = best, nodes = 0, left = 0;
    const looks = quick ? [...(wide > best ? [[LIKELIER, wide, WIDER]] : []), [LIKELY, 0, limit]] : [['GUIDE 0 0', 0, limit]];
    for (const [guide, upTo, most] of looks) look: for (let g = 0; g < step.goals.length; g++) {
      if (!g) this.send(guide);
      const starts = this.kept(step.goals[g], sides ? this.sidesOf(holds || step.holds, step.goals[g].turns) : this.startsOf(step.goals[g].turns, holds || step.holds, views, step.free), scramble, { keep, typed, within });
      if (!starts.length) continue;
      const id = this.ready(step, g);
      this.goal(step, g, never);
      const from = starts.map(([h, t]) => this.start(scramble, h, t)).join(' | ');
      for (let part = 0, parts = 1; part < parts;) {
        if (pause) await pause();
        if (isCancelled && isCancelled()) return null;
        if (!quick && (left || Date.now() - t0 > most)) return { list, sure: null, nodes };
        if (Date.now() - t0 > most) break look;
        this.setHand(hand); this.setHabit(habit);
        for (const l of this.send(`XPART ${id} 22 ${(upTo || top) / unit + 1e-6} ${part} ${SLICE} ${quick ? MOST / 5 : MOST} | ${from}`)) {
          const m = l.match(/^SOL (\S+) (\d+) ?(.*)$/), e = l.split(' ');
          if (e[0] === 'END') { nodes += +e[2]; part = +e[4]; parts = +e[5]; left += +e[6]; }
          if (!m) continue;
          const hold = starts[+m[2]][0], moves = m[3].trim(), key = `${hold}|${moves}`, rated = StepSearch.rate(moves, hand, H.rank, habit);
          if (seen.has(key) || rated.score > (upTo || top) + 1e-9) continue;
          seen.add(key);
          list.push({ hold, moves, ...rated, goal: g });
          if (onUpdate && rated.score < top - 1e-9) onUpdate(list.slice(-1));
          top = Math.min(top, rated.score);
        }
      }
    }
    return { list: list.sort((a, b) => a.score - b.score), sure: quick || left ? null : top, nodes };
  }
  // score: what a solution is ranked by, as an alg of the lists; seconds: the turning alone
  // The habits of a step (step.habit names those of the hand): what its moves cost there besides their score, in seconds, as the choices of fast solvers show.
  // each: by a move's letter, below 0 where the score, made for last-layer algs, charges too much; start: the turn a solve starts with, the cube still on the
  // table, by its letter ('*': any other). begun: that turn is made already
  static habitOf(kind, { habits } = {}, begun = false) { const h = kind && habits && habits[kind]; return !h || (begun && !h.each) ? null : begun ? { each: h.each } : h; }
  static habit(moves, h) {
    if (!h || !moves) return 0;
    const { each = {}, start = null } = h;
    let c = 0, begun = !start;
    for (const t of moves.split(' ')) { c += each[t[0]] || 0; if (!begun && !/[xyz]/.test(t[0])) { c += start[t[0]] ?? start['*']; begun = true; } }
    return c;
  }
  static rate(moves, hand, rank, habit = null) {
    if (!moves) return { score: 0, seconds: 0 };
    const M = TimeModel.model(hand), time = TimeModel.seconds(moves, hand), seconds = time === null ? Infinity : time;
    const score = (rank === 'alg' ? M.M_ALL * M.forSet('OLL').score(moves) : seconds) + StepSearch.habit(moves, habit);
    return { score: Number.isFinite(score) ? score : Infinity, seconds };
  }
  // the same turns with those of parallel layers that follow each other in every order (one that ends with a turn of the top, where the given one does not, is left out: that turn is free)
  static orders(toks) {
    const axis = t => ({ U: 0, D: 0, E: 0, R: 1, L: 1, M: 1, F: 2, B: 2, S: 2 }[/[MES]/.test(t[0]) ? t[0] : t[0].toUpperCase()] ?? -1), all = l => (l.length < 2 ? [l] : l.flatMap((x, i) => all([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r])));
    let out = [[]];
    for (let i = 0, j; i < toks.length; i = j) { for (j = i + 1; j < toks.length && axis(toks[i]) >= 0 && axis(toks[j]) === axis(toks[i]);) j++; const runs = all(toks.slice(i, j)); out = out.flatMap(o => runs.map(r => [...o, ...r])); }
    const top = t => t[0] === 'U'; return [toks, ...out.filter(o => o.join() !== toks.join() && (top(toks[toks.length - 1]) || !top(o[o.length - 1])))];
  }
  /**
   * For solutions that go on behind moves made already (rate: { lead: those moves, habit }): list -> the same with rated: { rest, score, seconds } each, lead and solution
   * as one, in the best order of its parallel turns; without it where the solution goes on with the layer turned last
   */
  behind({ hand = '2h', rate: { lead, habit } }) {
    const known = new Map(), at = this.data.hands[hand], kind = StepSearch.habitOf(habit, at), last = (lead.split(' ').pop() || 'x')[0], free = /[xyz]/.test(last);
    return list => list.map((x) => {
      const a = `${x.hold} ${x.moves}`.trim(), toks = a.split(' ').filter(Boolean); if (!toks.length || (!free && toks[0][0] === last)) return x;
      if (!known.has(a)) known.set(a, StepSearch.orders(toks).filter(r => free || r[0][0] !== last).map((r) => { const rest = r.join(' '); return { rest, ...StepSearch.rate(`${lead} ${rest}`.trim(), hand, at.rank, kind) }; }).reduce((p, q) => (q.score < p.score - 1e-9 ? q : p)));
      return { ...x, rated: known.get(a) };
    });
  }
  cost(moves) { return +this.send(`RSCORE ${moves}`)[0].split(' ')[1]; }
  /** a solution the user gives: { solved, cost, score, seconds } (hold: the turns before the first move) */
  grade({ step: stepId, hand = '2h', scramble, hold = '', moves }) {
    const step = this.step(stepId);
    const habit = StepSearch.habitOf(step.habit, this.data.hands[hand]);
    this.setHand(hand); this.setHabit(habit);
    const solved = step.goals.some(({ turns }, g) => this.send(`SOLVE ${this.goal(step, g)} 1 0 0 0.001 10 | ${(step.free ? step.holds.map(c => this.rotation(`${inverseTurns(hold)} ${c}`)) : turns).map(t => `${this.start(scramble, hold, t)} ${moves}`).join(' | ')}`).some(l => l.startsWith('SOL')));
    return { solved, cost: this.cost(moves), ...StepSearch.rate(moves, hand, this.data.hands[hand].rank, habit) };
  }
}

StepSearch.SLOTS = ['FR', 'FL', 'BL', 'BR'];
// fewer solutions than this: a longer look. SOON: positions of the first looks, a part; TRUST: how many times they count the tables' bound
// ENOUGH: so many known to be the best: no wider look. WIDE: positions of all the looks beyond the best score together
const FEW = 3, ENOUGH = 40, WIDE = 2e7, SOON = { up: 1e6, soon: 3e6, own: 2e6, far: 5e6, farther: 5e6, three: 1e6, longer: 2e7 }, TRUST = { soon: 1.5, own: 2, far: 4, farther: 6, three: 2, longer: 2 };
// PROOF: milliseconds for a proof, SLICE: for a part of it, MOST: after which one is given up; ENDS: how much an ending may cost to be in its tables (cost units)
// LIKELY: what is left is taken as at least 1.4 times what the tables say, less 2; LIKELIER: twice, for the wide look: ten times faster; WIDER: milliseconds for it
const PROOF = 20000, SLICE = 40, MOST = 2500, ENDS = 14, LIKELY = 'GUIDE 1.4 2', LIKELIER = 'GUIDE 2 2', WIDER = 2000;
// no step costs this much (cost units): where a search gives up
StepSearch.MOST = 126;

// a turn of the top after the step is done is no other solution: it is left out, and what stays counts as the better of the two (a proof may be about either)
StepSearch.own = (list) => {
  const short = x => `${x.hold}|${x.moves.replace(/ U['2]?$/, '')}`, best = new Map(), all = new Set(list.map(x => `${x.hold}|${x.moves}`));
  for (const x of list) best.set(short(x), Math.min(x.score, best.get(short(x)) ?? Infinity));
  return list.filter(x => !/ U['2]?$/.test(x.moves) || !all.has(short(x))).map(x => (best.get(short(x)) < x.score && all.has(short(x)) ? { ...x, score: best.get(short(x)) } : x));
};
// what prove() found with what was known already
StepSearch.join = (list, more) => { const has = new Set(list.map(x => `${x.hold}|${x.moves}`)); return [...list, ...more.filter(x => !has.has(`${x.hold}|${x.moves}`))].sort((a, b) => a.score - b.score); };

class StepClient {
  constructor(url = 'js/step-worker.js?v=29971461') {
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
  /** StepSearch.prove, by a client made for it (PROOFS) */
  prove(args, onUpdate) { return this.call('prove', args, onUpdate); }
  warm(args) { return this.call('warm', args); }
  /** nothing is waited for any more */
  stop() { this.worker.postMessage({ id: this.next++, type: 'stop' }); }
  close() { this.worker.terminate(); this.jobs.clear(); }
}
// a worker that only proves: the searches do not wait for it
StepClient.PROOFS = 'js/step-worker.js?v=29971461&proof';

if (typeof module !== 'undefined' && module.exports) module.exports = { StepSearch, StepClient };
