/**
 * The best solution of many scrambles, with the method and the settings in Options: each step's first suggestion, as Best solution on Reconstruct writes it. The solves become a
 * group on the Solves page, whose averages answer what a method, a cross color or a setting brings. Loaded when it is asked for.
 */
'use strict';

const SolveBatch = (() => {
  const MARK = SolveHistory.BEST, MOST = 1000, STEPS = 16;
  /** guide: a MethodGuide; start: the cube after `moves`; wait(): until it may know more; alive(). [{ toks, label }] to the end, or null: no longer wanted, or no way on */
  async function solve({ guide, start, moves, cancel = false, wait, alive = () => true }) {
    const out = []; let f = start, sofar = moves;
    for (let i = 0; i < STEPS; i++) {
      const stage = guide.stageOf(f);
      if (stage.state === 'done') return out;
      let s = guide.suggestions(f, sofar, stage, cancel ? out : []);
      while (s.busy) { await wait(); if (!alive()) return null; s = guide.suggestions(f, sofar, stage, cancel ? out : []); }
      const next = s.rows[0];
      if (!next) return null;
      out.push({ toks: next.toks, label: next.label });
      f = applyAlgorithm(f, next.toks.join(' ')); sofar = `${sofar} ${next.toks.join(' ')}`;
    }
    return guide.stageOf(f).state === 'done' ? out : null;
  }
  const turnsFirst = (toks) => { let n = 0; while (n < toks.length && /^[xyz]/.test(toks[n])) n++; return n; };
  /** as it is written on Reconstruct: how the cube is picked up on a line of its own */
  const written = steps => steps.flatMap(({ toks, label }, i) => { const n = i ? 0 : turnsFirst(toks); return [...(n ? [`${toks.slice(0, n).join(' ')} // inspection`] : []), `${toks.slice(n).join(' ')} // ${label}`]; }).join('\n');
  /** the scrambles in a text, one a line; numbers in front of them left out */
  const scrambles = text => [...new Set(String(text).replace(/[‘’′´`]/g, "'").split('\n').map(l => l.replace(/^\s*\d+[.):]\s*/, '').replace(/\/\/.*$/, '').trim().replace(/\s+/g, ' ')).filter(l => l && l.split(' ').length > 3 && l.split(' ').every(m => /^[URFDLB]w?(2'?|')?$/.test(m))))].slice(0, MOST);
  /** what the group is called: the same settings add to the same group */
  function nameOf({ method, hand, colors, extras }) { return [`${MARK} ${method}${hand === 'oh' ? ' OH' : ''}`, colors, ...extras].filter(Boolean).join(', ').slice(0, 80); }

  // ---- on the page
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  let data = null, client = null, prover = null, run = null, dlg = null;
  // with the settings as they are now
  async function setup(id, proofs = true) {
    const m = methodById(id), cfop = m.name === 'CFOP', hand = Hand.get(), { colors, advanced } = SiteOptions.criteria(), view = SiteOptions.view(), p = cubeProfiles ? cubeProfiles.active() : null, algs = p ? cubeProfiles.algs(p.id) : { main: {}, own: {} };
    const last = id === 'CFOP' && hand !== 'oh' && SiteOptions.LAST_SLOT.some(k => view.lsSets[k]);
    if (last) { LastLayer.setHand(Hand.key()); LastLayer.setPrefs({ sets: view.llSets, main: algs.main, known: algs.known, own: algs.own, lastSlot: { ...view.lsSets } }); await Promise.all(['zbls', 'ols'].map(k => LastLayer.load(k))); if (view.lsSets.ols) await LastLayer.loadOlsMore(); }
    const sets = id === 'CFOP' && hand !== 'oh', other = Hand.mirrored(), M = a => (other ? AlgTools.mirrorAlg(a) : a);
    if (!client) client = new StepClient();
    const ask = (how, question, onUpdate) => { const { args, back } = Hand.asked(question); return how(args, l => onUpdate(back(l))).then(x => x && { ...x, list: back(x.list) }); };
    const search = (question, onUpdate) => ask((...a) => client.solve(...a), question, onUpdate);
    const prove = (question, onUpdate) => { if (!question) { if (prover) prover.stop(); return null; } if (!prover) prover = new StepClient(StepClient.PROOFS); return ask((...a) => prover.prove(...a), question, onUpdate); };
    const options = MethodGuide.choices({ cfop, sets, advanced, view, lastSlot: last }), white = colors.length === 1 && colors[0] === 'white';
    const guide = new MethodGuide(id, { data, algs: AlgData, hand: Hand.key(), prefs: { main: algs.main || {}, own: algs.own || {} }, search, ...options, never: Moves.letters() + (Moves.avoidM() ? 'M' : ''), extras: last ? cube => LastLayer.lastSlotRows(cube, hand) : null,
      holds: step => Train.holdsFor(data.steps.find(s => s.id === step).holds, colors), prove: proofs && (data.hands[hand] || {}).proof && !(navigator.deviceMemory < 4) ? prove : null });
    const on = k => advanced.includes(k), longest = ['xxxcross', 'xxcross', 'xcross'].find(on);
    const name = nameOf({ method: id === 'CFOP' || !m.variant ? m.name : `${m.name}: ${m.variant}`, hand, colors: white ? '' : colors.length === 6 ? caption('batch.anyColor') : colors.join(' + '),
      extras: cfop ? [longest ? `${longest.replace('cross', '').toUpperCase()}Cross` : '', view.multislot ? caption('batch.two') : '', options.pseudo ? 'pseudo' : '', ...(sets ? view.llSets.map(k => k.toUpperCase()) : [])] : [] });
    const cancel = SiteOptions.prefs().cancel !== false, seconds = (steps) => { const turned = cancel ? Cancel.join(steps.map(s => s.toks)).steps : steps.map(s => s.toks), t = SolveTime.of(steps.map((s, i) => ({ label: s.label, moves: M(turned[i].slice(i ? 0 : turnsFirst(turned[i])).join(' ')) })), AlgData.sets(), hand); return t ? Math.round(t.seconds * Pace.factor(hand) * 100) / 100 : 0; };
    return { id, hand, guide, name, seconds, cancel };
  }
  /** next(i): the i-th scramble, or null; add(solve): keeps it; said({ n, of, left: seconds }) after each; ended(n, had) */
  async function go({ id, next, of, had, add, said, ended }) {
    const mine = run = { on: true }, alive = () => run === mine && mine.on, wait = () => new Promise(r => setTimeout(r, 60));
    let n = 0, tried = 0;
    try {
      data = data || await (await fetch('data/train/steps.json?v=29972056')).json(); await AlgData.manifest();
      const x = await setup(id), t0 = Date.now(); await x.guide.load();
      said({ n: 0, of, group: x.name });
      for (let i = 0; i < of && alive(); i++) {
        const scramble = await next(i);
        if (!alive() || !scramble) break;
        if (had(scramble)) continue;
        const steps = await solve({ guide: x.guide, start: applyAlgorithm(SOLVED_FACELETS, scramble), moves: scramble, cancel: x.cancel, wait, alive });
        if (!alive()) break;
        tried++;
        if (steps) { await add({ t: Date.now(), scramble, text: written(steps), hand: x.hand, method: id, result: x.seconds(steps), group: x.name }); n++; }
        said({ n, of, group: x.name, left: (Date.now() - t0) / tried * (of - i - 1) / 1000 });
      }
    } finally { if (run === mine) { run = null; for (const c of [client, prover]) if (c) c.close(); client = prover = null; } ended(n, tried); }
  }
  const stop = () => { if (run) run.on = false; };
  /** One written solve next to the best from the same cubes: onStep(i, entry) as SolveReview tells. steps: [{ toks, label }]. false: it could not be begun */
  async function review({ id, hand, scramble, steps, onStep, alive }) {
    if (run || hand !== Hand.get()) return false;
    const mine = run = { on: true, review: true };
    try {
      data = data || await (await fetch('data/train/steps.json?v=29972056')).json(); await AlgData.manifest();
      const x = await setup(id, false), M = a => (Hand.mirrored() ? AlgTools.mirrorAlg(a) : a); await x.guide.load();
      await SolveReview.run({ guide: x.guide, start: applyAlgorithm(SOLVED_FACELETS, scramble), moves: scramble, steps, cancel: x.cancel, seconds: (m, isAlg) => (m ? TimeModel.seconds(M(m), hand, isAlg) : 0), wait: () => new Promise(r => setTimeout(r, 60)), alive: () => mine.on && alive(), onStep });
      return true;
    } finally { if (run === mine) { run = null; for (const c of [client, prover]) if (c) c.close(); client = prover = null; } }
  }
  /** asks for the method and the scrambles; start({ id, next, of }) */
  function open({ method, start }) {
    if (dlg) dlg.remove();
    dlg = document.body.appendChild(el('dialog', 'popup export-dialog batch-dialog')); dlg.setAttribute('aria-labelledby', 'batch-title');
    const head = dlg.appendChild(el('div', 'popup-head')), title = head.appendChild(el('h2', '', caption('batch.title'))), close = head.appendChild(el('button', 'close-x', '×')), body = dlg.appendChild(el('div', 'export-body'));
    title.id = 'batch-title'; close.type = 'button'; close.setAttribute('aria-label', 'close'); close.addEventListener('click', () => dlg.close());
    body.append(el('p', 'own-note', caption('batch.text')));
    const row = (word, box) => { const l = body.appendChild(el('label', 'batch-row')); l.append(el('span', '', word), box); return box; };
    const which = row(caption('batch.method'), el('select', 'select')), many = row(caption('batch.scrambles'), el('select', 'select')), list = body.appendChild(el('textarea', 'input')), foot = body.appendChild(el('div', 'export-foot')), said = foot.appendChild(el('span', 'facts')), b = foot.appendChild(el('button', 'btn primary', caption('batch.go')));
    for (const m of METHOD_LIST) if (data ? data.flows.some(f => f.id === m.id) : true) which.add(new Option(m.id === 'CFOP' ? 'CFOP' : m.variant ? `${m.name}: ${m.variant}` : m.name, m.id, false, m.id === method));
    for (const n of [12, 50, 100]) many.add(new Option(caption('batch.random', { n }), n)); many.add(new Option(caption('batch.paste'), 0));
    list.id = 'batch-list'; which.id = 'batch-method'; many.id = 'batch-many'; list.rows = 6; list.placeholder = caption('batch.placeholder'); list.setAttribute('aria-label', caption('batch.scrambles')); list.spellcheck = false; b.type = 'button'; b.id = 'batch-go';
    const look = () => { const own = many.value === '0', n = own ? scrambles(list.value).length : +many.value; list.hidden = !own; b.disabled = !n; said.textContent = own && n ? caption(n === 1 ? 'batch.count.one' : 'batch.count', { n }) : ''; };
    many.addEventListener('change', () => { look(); if (!list.hidden) list.focus(); }); list.addEventListener('input', look); look();
    b.addEventListener('click', () => { const l = many.value === '0' ? scrambles(list.value) : null; dlg.close(); start({ id: which.value, of: l ? l.length : +many.value, next: i => (l ? l[i] : Scrambles.next()) }); });
    dlg.showModal(); b.focus();
  }
  return { open, go, review, stop, solve, written, scrambles, nameOf, running: () => !!run && !run.review };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveBatch };
