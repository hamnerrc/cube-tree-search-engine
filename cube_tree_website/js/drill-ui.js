/**
 * The alg drill on the Train page: the case on screen, a tap when it is known (the picture goes), the alg on the solver's own cube, a
 * tap when it is done. Or on the solver's own cube: a scramble, then the last layer in one go. The whole field is the button, the space bar
 * does the same. The rules are in drill.js.
 */
'use strict';

const DrillPage = (() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const profile = () => (cubeProfiles ? cubeProfiles.active() : null), marksOf = () => (profile() ? cubeProfiles.algs(profile().id) : { known: {}, learning: {}, main: {}, own: {} });
  const AUF_N = { '': 0, U: 1, U2: 2, "U'": 3 };
  let log = null, cube = null, player = null, on = false, turn = 0;
  let sets = [];         // the sets drilled now
  let cases = [];        // [{ id, set, name, group, c, alg, rec, turn, should, chance }]
  let now = null;        // { x, auf, face, phase: 'see' | 'do' | 'done', t0, rec, turn, ok }; on the cube { parts: [x], pre, end, scramble, face, phase: 'scramble' | 'do' | 'done', time, bad }
  let recent = [], done = 0, missed = 0;
  const SOLVED = CaseDiagram.toColours([...'URFDLB'].map(f => f.repeat(9)).join(''));   // held as the cases are, yellow on top
  let mine = SOLVED;     // the solver's cube, if every alg so far was done on it as shown; null: a miss, unknown
  let clock = 0;

  // ---- what is drilled ---------------------------------------------------------------------------------------------------------------
  const scope = () => log.pref('scope') || 'mine', only = () => (sets.length === 1 ? scope() : ['learning', 'picked', 'every'].includes(scope()) ? scope() : 'mine');
  // the alg the solver uses: their first own pick, else the best listed
  function algOf(marks, id, c) {
    const h = Hand.key(), main = (marks.main[id] || [])[0], own = main && (marks.own[id] || []).find(o => o.alg === main && o.cs[h] !== undefined);
    return (main && c.algs.find(a => a.alg === main)) || (own ? { ...own, cs: own.cs[h] } : c.algs[0]);
  }
  async function gather() {
    const h = Hand.key(), marks = marksOf(), known = ((profile() || {}).answers || {}).knownSets || [], out = [];
    for (const set of sets) {
      const S = AlgData.set(set), names = await AlgData.names(set), lists = [];
      for (let k = 0; k < S.subs.length; k++) lists.push(await AlgData.subset(set, k, h));
      const all = [], f = Pace.factor(h, { set }), rec = AlgData.rec(set, h) * f;
      names.forEach((sub, k) => sub.forEach(([id, name], i) => { const c = lists[k][i], alg = c.raw.length ? algOf(marks, id, c) : null; if (alg) all.push({ id, picked: !!(marks.main[id] || []).length, set, name, group: S.subs[k][0], c, alg, rec, turn: alg.cs / 100 * f, mark: marks.learning[id] ? 'learning' : marks.known[id] || known.includes(set) ? 'known' : '' }); }));
      const any = all.some(x => x.mark), sum = all.reduce((n, x) => n + (x.chance = Drill.chance(x.c.state)), 0), part = Drill.share(set, sets);
      for (const x of all) { x.chance *= part / sum; x.should = x.rec + x.turn; x.asked = any; }
      out.push(...all);
    }
    return out;
  }
  // my cases: the ones marked, or all of a set in which nothing is
  function chosen(all) {
    const s = only();
    if (s === 'every') return all;
    if (s === 'learning') return all.filter(x => x.mark === 'learning');
    if (s === 'picked') return all.filter(x => x.picked);
    if (s.startsWith('sub:')) return all.filter(x => x.group === s.slice(4));
    return all.filter(x => x.mark || !x.asked);
  }

  // ---- on the solver's cube
  const canCube = () => Drill.chains(sets).filter(c => c.every(s => cases.some(x => x.set === s)));
  const onCube = () => log.pref('how') === 'cube' && canCube().length > 0;
  let dealing = 0;
  async function dealCube() {
    const mine = ++dealing;
    if (now) now.phase = 'wait';
    // (a set that needs its edges oriented comes as often as that happens)
    const l = canCube(), w = l.map(c => (Drill.share(c[0], sets) < 1 ? 1 / 8 : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), chain = l[0];
    for (let i = 0; i < l.length; i++) { r -= w[i]; if (r < 0) { chain = l[i]; break; } }
    const parts = chain.map((set) => { const of = cases.filter(x => x.set === set), id = Drill.next(of, log.stats(Hand.key()), { now: Date.now(), count: log.count, recent: recent.filter(q => of.some(x => x.id === q)) }); recent = [...recent, id].slice(-12); return of.find(x => x.id === id); });
    const s = Drill.solve(chain[chain.length - 1], parts.map(x => x.alg.alg)), scramble = await Scrambles.to(s.face);
    if (mine !== dealing) return;
    now = { parts, ...s, scramble, face: applyAlgorithm(SOLVED, scramble), phase: 'scramble', bad: -1 };
    paint();
  }
  // the time without the taps, shared out over the steps as they should take it
  function keepCube(it) {
    if (it.bad === 'none') return;
    const hand = Hand.key(), stamp = Date.now(), all = it.parts.reduce((n, x) => n + x.should, 0), off = log.reach(hand, 'cube').turn;
    it.parts.forEach((x, i) => {
      if (it.bad >= 0 && i > it.bad) return;     // (another case than planned came after a miss)
      const k = it.time / all;
      log.add({ now: stamp, id: x.id, hand, how: 'cube', rec: k * x.rec, turn: k * x.turn, ok: it.bad < 0, alg: x.alg.alg, shouldRec: x.rec, shouldTurn: x.turn, time: Math.max(0, it.time - off) * x.should / all });
    });
    done++;
    if (it.bad >= 0) missed++;
    lists();
  }
  const nameOf = (x) => { const n = AlgData.set(x.set).name; return x.name.toLowerCase().startsWith(n.toLowerCase()) ? x.name : `${n} ${x.name}`; };
  function paintCube(r) {
    const it = now, all = it.parts.reduce((n, x) => n + x.should, 0), off = log.reach(Hand.key(), 'cube').turn, mineIs = Math.max(0, it.time - off), over = mineIs / all;
    r.replaceChildren();
    const l = r.appendChild(el('div', 'drill-steps'));
    it.parts.forEach((x, i) => {
      const h = l.appendChild(el('a', '', nameOf(x))), b = l.appendChild(el('button', 'drill-alg'));
      h.href = `algs.html#${x.set}/${x.id.split('/')[1]}`;
      h.title = caption('drill.open');
      b.type = 'button';
      b.title = caption('train.play');
      b.append(...(it.pre[i] ? [el('span', 'auf', `(${it.pre[i]}) `)] : []), x.alg.alg, ...(it.up[i] || (it.end && i === it.parts.length - 1) ? [el('span', 'auf', ` (${[it.up[i], i === it.parts.length - 1 ? it.end : ''].filter(Boolean).join(' ')})`)] : []));
      b.addEventListener('click', () => { const to = it.parts.slice(0, i).map((y, j) => `${it.pre[j]} ${y.alg.alg} ${it.up[j]}`).join(' '); show(applyAlgorithm(it.face, to), [it.pre[i], x.alg.alg, it.up[i], i === it.parts.length - 1 ? it.end : ''].join(' '), true); });
    });
    const t = r.appendChild(el('dl', 'drill-times'));
    t.title = caption('drill.tap', { t: off.toFixed(1) });
    t.append(el('dt', '', caption(it.parts.length > 1 ? 'drill.together' : 'drill.time')), el('dd', over <= Drill.NEAR ? 'good' : over > 1.8 ? 'slow' : '', sec(mineIs)), el('dd', 'should', caption('drill.should', { t: sec(all) })));
    r.appendChild(el('p', 'drill-note')).append(...Pace.words('drill.should.who', {}, Hand.get()));
    const row = r.appendChild(el('div', 'drill-buttons'));
    for (const [bad, text] of [...it.parts.map((x, i) => [i, it.parts.length > 1 ? caption('drill.missed.step', { step: AlgData.set(x.set).name }) : caption('drill.missed')]), ['none', caption('drill.skip')]]) {
      const b = row.appendChild(el('button', 'btn', text));
      b.type = 'button';
      b.dataset.bad = bad;
      b.setAttribute('aria-pressed', String(it.bad === bad));
      b.addEventListener('click', () => { it.bad = it.bad === bad ? -1 : bad; paint(); });
    }
    if (it.rest || it.bad !== -1) row.append(el('span', 'drill-note', caption('drill.solveFirst')));
  }

  // ---- look-alikes: the case, known at a tap, then which of four it was
  const canLook = () => sets.some(s => cases.some(x => x.set === s) && everything.filter(x => x.set === s).length >= 4);
  // sets whose algs finish the cube but for a last turn (AUF)
  const ends = x => AlgData.set(x.set).last && !x.open, canAuf = () => cases.some(ends);
  const how = () => (onCube() ? 'cube' : log.pref('how') === 'look' && canLook() ? 'look' : log.pref('how') === 'auf' && canAuf() ? 'auf' : 'screen');
  // the times that count now: of recognition alone, or of the whole alg
  const statsNow = () => log.stats(['look', 'auf'].includes(how()) ? how() : Hand.key()), shouldOf = x => (how() === 'look' ? x.rec : x.should);
  // a case's picture, from the side its set is seen from
  const seen = (x) => { const c = CaseDiagram.toColours(x.c.state), { side } = AlgData.set(x.set); return side ? applyAlgorithm(c, side) : c; };
  const viewsOf = x => (x.views = x.views || Drill.views(seen(x)));
  function dealLook() {
    const of = cases.filter(x => everything.filter(y => y.set === x.set).length >= 4), id = Drill.next(of.map(x => ({ id: x.id, chance: x.chance, should: x.rec })), log.stats('look'), { now: Date.now(), count: log.count, recent }), x = of.find(y => y.id === id);
    recent = [...recent, id].slice(-6);
    const mates = cases.filter(y => y.set === x.set && y !== x), others = mates.length >= 3 ? mates : everything.filter(y => y.set === x.set && y !== x), ways = viewsOf(x).slice();
    // (from some sides two cases look the same: another side then)
    let face, near;
    do { face = ways.splice(Math.floor(Math.random() * ways.length), 1)[0]; near = others.map(y => ({ x: y, id: y.id, ...Drill.nearest(face, viewsOf(y)) })); } while (ways.length && near.some(y => !y.n));
    const four = [...Drill.rivals(near, log.mixed(id)), { x, id, n: 0, view: face }];
    for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
    now = { x, face, four, phase: 'see', look: true, t0: 0, ok: true };
    paint();
    show(face);
    const it = now;
    requestAnimationFrame(() => { it.t0 = performance.now(); });
  }
  function choose(n) {
    const it = now, c = it && it.look && it.phase === 'pick' && it.four[n];
    if (!c) return;
    it.pick = c;
    it.ok = c.x === it.x;
    log.look({ now: Date.now(), id: it.x.id, hand: Hand.key(), rec: it.rec, should: it.x.rec, pick: it.ok ? '' : c.id });
    done++;
    if (!it.ok) missed++;
    last = it.ok ? caption('drill.look.right', { name: nameOf(it.x), t: sec(Math.max(0, it.rec - log.lookReach())) }) : '';
    lists();
    if (it.ok) { deal(); return; }
    it.phase = 'done';
    it.t2 = performance.now();
    paint();
  }
  let last = '';

  // ---- the last turn: read off one side sticker before the alg is done. Each case from each side is learned by itself
  const TURNS = ['', 'U', 'U2', "U'"];
  // the turns before the last one: the U turn of this position, then the alg
  const startOf = (x, auf) => [AlgData.AUF[(AUF_N[x.alg.pre || ''] + 4 - AUF_N[auf]) % 4], x.alg.alg].filter(Boolean).join(' ');
  function dealAuf() {
    const all = cases.filter(ends).flatMap((x) => { const n = Math.max(1, Math.round(Drill.chance(x.c.state) / 4)); return [...Array(n).keys()].map(q => ({ x, q, id: `${x.id}@${q}`, chance: x.chance / n, should: log.aufPace() })); });
    const id = Drill.next(all, log.stats('auf'), { now: Date.now(), count: log.count, recent }), a = all.find(y => y.id === id), x = a.x, auf = AlgData.AUF[a.q];
    recent = [...recent, id].slice(-6);
    const ring = 'GOBR', side = Math.floor(Math.random() * 4), colours = [...seen(x)].map(c => (ring.includes(c) ? ring[(ring.indexOf(c) + side) % 4] : c)).join('');
    const face = applyAlgorithm(colours, auf), end = Drill.lastTurn(face, startOf(x, auf));
    // (a few algs leave more than a turn of the last layer)
    if (!end) { x.open = true; deal(); return; }
    now = { x, id, auf, face, phase: 'see', way: 'auf', ends: end, cued: log.ring(id, x.alg.alg), t0: 0, ok: true };
    paint();
    show(face, '', false, now.cued ? [now.ends.cues[0].at] : []);
    const it = now;
    requestAnimationFrame(() => { it.t0 = performance.now(); });
  }
  function sayTurn(n) {
    const it = now;
    if (!it || it.way !== 'auf' || it.phase !== 'see' || !it.t0) return;
    it.rec = (performance.now() - it.t0) / 1000;
    it.said = TURNS[n];
    it.ok = it.said === it.ends.turn;
    log.auf({ now: Date.now(), id: it.id, hand: Hand.key(), alg: it.x.alg.alg, rec: it.rec, should: log.aufPace(), ok: it.ok, said: it.said, cued: it.cued });
    done++;
    if (!it.ok) missed++;
    last = it.ok ? caption('drill.auf.right', { turn: turnName(it.ends.turn), t: sec(it.rec) }) : '';
    lists();
    if (it.ok) { deal(); return; }
    it.phase = 'done';
    it.t2 = performance.now();
    paint();
    show(it.face, '', false, [it.ends.cues[0].at]);
  }
  const turnName = t => t || caption('drill.auf.none'), SIDE = ['front', 'left', 'back', 'right'];
  const COLOUR = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' };
  const ruleOf = (c) => (c.to === c.now ? caption('drill.auf.stays', { side: caption(`drill.side.${SIDE[c.to]}`) }) : caption('drill.auf.goes', { side: caption(`drill.to.${SIDE[c.to]}`) }));
  function paintAuf(r) {
    const it = now, c = it.ends.cues[0], x = it.x, start = startOf(x, it.auf), pre = start.slice(0, start.length - x.alg.alg.length).trim();
    r.replaceChildren();
    const h = r.appendChild(el('p', 'drill-this')), b = el('button', 'drill-alg');
    b.type = 'button';
    b.title = caption('train.play');
    b.append(...(pre ? [el('span', 'auf', `(${pre}) `)] : []), x.alg.alg, ...(it.phase === 'done' && it.ends.turn ? [el('span', 'auf', ` (${it.ends.turn})`)] : []));
    b.disabled = it.phase === 'see';
    b.addEventListener('click', () => show(it.face, [start, it.ends.turn].filter(Boolean).join(' '), true));
    h.append(el('span', 'name', nameOf(x)), b);
    if (it.phase === 'see') {
      if (it.cued) r.append(el('span', 'drill-rule', ruleOf(c)));
      const row = r.appendChild(el('div', 'drill-turns'));
      TURNS.forEach((t, i) => {
        const k = row.appendChild(el('button', 'btn'));
        k.type = 'button';
        k.dataset.turn = i;
        k.append(el('span', 'n', String(i + 1)), el('span', 'alg', turnName(t)));
        k.addEventListener('click', () => sayTurn(i));
      });
      return;
    }
    r.append(el('span', 'drill-rule', `${ruleOf(c)} ${caption('drill.auf.so', { colour: COLOUR[it.face[c.at]], side: caption(`drill.side.${SIDE[c.home]}`), turn: turnName(it.ends.turn) })}`));
    r.append(el('span', 'drill-note', caption('drill.auf.said', { turn: turnName(it.said) })));
  }
  // the slowest and most missed cases, all sides of each together
  function aufLists(box) {
    const st = log.stats('auf'), pace = log.aufPace(), rows = [];
    let n = 0, of = 0;
    for (const x of cases.filter(ends)) {
      const k = Math.max(1, Math.round(Drill.chance(x.c.state) / 4)), l = [...Array(k).keys()].map(q => st[`${x.id}@${q}`]).filter(s => s && s.n);
      of += k;
      n += l.length;
      if (!l.length) continue;
      const oks = l.flatMap(s => s.oks), bad = oks.filter(o => !o).length, over = l.reduce((a, s) => a + (s.times.length ? Math.max(0, Drill.middle(s.times) - pace) : 0), 0) / l.length;
      if (bad || over > 0.1) rows.push({ x, s: l.reduce((a, s) => a + Drill.loss(s, pace), 0) / l.length, text: bad ? caption('drill.costs.missed', { n: bad, of: oks.length }) : caption('drill.costs', { t: over.toFixed(2) }) });
    }
    if (n) box.append(el('p', 'drill-count', caption('drill.auf.seen', { n, total: of })), ...(log.aufKnown() ? [el('p', 'drill-count', caption('drill.auf.pace', { t: pace.toFixed(2) }))] : []));
    if (!rows.length) return;
    box.append(el('h3', '', caption('drill.auf.costly')));
    const ol = box.appendChild(el('ol', 'drill-list'));
    for (const c of rows.sort((a, b) => b.s - a.s).slice(0, 8)) { const li = ol.appendChild(el('li')), a = li.appendChild(el('a', '', nameOf(c.x))); a.href = `algs.html#${c.x.set}/${c.x.id.split('/')[1]}`; li.append(el('span', '', c.text)); }
  }

  function paintLook(r) {
    const it = now;
    r.replaceChildren();
    if (it.phase === 'pick') {
      const box = r.appendChild(el('div', 'drill-four'));
      it.four.forEach((c, i) => {
        const b = box.appendChild(el('button', 'btn'));
        b.type = 'button';
        b.append(el('span', 'n', String(i + 1)), el('span', 'alg', c.x.alg.alg), el('span', 'name', nameOf(c.x)));
        b.addEventListener('click', () => choose(i));
      });
      return;
    }
    // the two side by side, only what differs in colour
    const box = r.appendChild(el('div', 'drill-pair')), only = (f, g) => [...f].map((c, i) => (Drill.SEEN.includes(i) && f[i] !== g[i] ? c : '_')).join('');
    let all = false;
    const draw = () => box.querySelectorAll('canvas').forEach((k, i) => still(k, all ? [it.face, it.pick.view][i] : i ? only(it.pick.view, it.face) : only(it.face, it.pick.view)));
    for (const [c, text] of [[it, 'drill.look.was'], [it.pick, 'drill.look.took']]) {
      const f = box.appendChild(el('figure')), k = f.appendChild(el('canvas')), cap = f.appendChild(el('figcaption'));
      k.setAttribute('aria-hidden', 'true');
      const a = el('a', '', nameOf(c.x));
      a.href = `algs.html#${c.x.set}/${c.x.id.split('/')[1]}`;
      cap.append(el('span', '', caption(text)), a, el('span', 'alg', c.x.alg.alg));
    }
    draw();
    const b = r.appendChild(el('button', 'btn', caption('drill.look.whole')));
    b.type = 'button';
    b.addEventListener('click', () => { all = !all; b.textContent = caption(all ? 'drill.look.only' : 'drill.look.whole'); draw(); });
  }
  function dress(c) {
    c.setTheme({ bg: cssVar('--field') || '#161618', line: cssVar('--cube-line') || '#f1f1ee', clear: true, floorShadow: false, shadow: cssVar('--shadow') || undefined });
    c.zoomBy(1.35);
    c.setBackFaces(false);    // (what the solver sees of their own)
    return c;
  }
  function still(canvas, facelets) { const c = canvas.cube || (canvas.cube = dress(new PixelCube(canvas, { resolution: 'smooth' }))); c.resize(); c.setFacelets(facelets); }

  // ---- the cube on screen --------------------------------------------------------------------------------------------------------------
  function show(facelets, alg = '', play = false, marks = []) {
    if (!cube) {
      cube = dress(new PixelCube($('drill-cube'), { resolution: 'smooth' }));
      player = new CubePlayer(cube, () => {});
      player.rhythm = () => Rhythm.turns([{ moves: player.tokens.join(' ') }], Hand.key(), Pace.factor(Hand.get()));
      Rhythm.model().catch(() => {});
      const speed = Number((((profile() || {}).prefs) || {}).animSpeed);
      player.speed = speed || 1;
      player.animated = speed !== 0;
    }
    cube.resize();
    cube.setMarks(marks);
    player.pause();
    player.setSequence(alg.split(' ').filter(Boolean), [], 0, facelets, { instant: true });
    if (play) player.play();
  }
  // the solver's turns: the U turn of this position, the alg, the U turn after it
  const preOf = it => AlgData.AUF[(AUF_N[it.x.alg.pre || ''] + 4 - AUF_N[it.auf]) % 4];
  const turnsOf = it => [preOf(it), it.x.alg.alg, it.x.alg.post].filter(Boolean).join(' ');
  // (algs that keep the first two layers: the cube can be followed from case to case)
  const keeps = (f) => { const g = StepGoals.ROTATIONS.map(r => applyAlgorithm(f, r)).find(x => [0, 1, 2, 3, 4, 5].every(k => x[9 * k + 4] === SOLVED[9 * k + 4])); return g && [...Array(9).keys()].every(i => g[27 + i] === g[31]) && [9, 18, 36, 45].every(k => [3, 4, 5, 6, 7, 8].every(i => g[k + i] === g[k + 4])) ? g : null; };

  // ---- an alg the solver doesn't know yet: with it in view, then from memory
  const isNew = x => x.mark !== 'known' && (x.mark === 'learning' || x.picked) && !log.met(x.id, Hand.key(), x.alg.alg);
  function unknown() {
    const it = now;
    if (!it || it.phase !== 'see' || it.look || it.way || !it.t0) return;
    it.rec = (performance.now() - it.t0) / 1000;
    it.turn = 0;
    it.ok = false;
    teach(it);
  }
  function teach(it) { it.phase = 'learn'; it.t2 = performance.now(); paint(); show(it.face); }
  // three right in a row: theirs to say that they know it
  const RIGHT = 3;
  function ready(it) {
    const s = log.stats(Hand.key())[it.x.id], oks = [...((s && s.oks) || []), it.ok ? 1 : 0].slice(-RIGHT);
    return it.x.mark !== 'known' && oks.length === RIGHT && !oks.includes(0);
  }
  function knowNow(it) {
    if (!profile()) return;
    cubeProfiles.setMark(profile().id, it.x.id, 'known');
    it.x.mark = 'known';
    cases = chosen(everything);
    paint();
  }

  // ---- a repetition --------------------------------------------------------------------------------------------------------------------
  function deal() {
    clearInterval(clock);
    dealing++;
    if (!cases.length) { now = null; paint(); return; }
    Awake.on();
    if (onCube()) { dealCube(); return; }
    if (how() === 'look') { dealLook(); return; }
    if (how() === 'auf') { dealAuf(); return; }
    const id = Drill.next(cases, log.stats(Hand.key()), { now: Date.now(), count: log.count, recent }), x = cases.find(y => y.id === id);
    recent = [...recent, id].slice(-6);
    // any side in front, any turn of the last layer
    const side = Math.floor(Math.random() * 4), auf = AlgData.AUF[Math.floor(Math.random() * 4)], ring = 'GOBR';
    const colours = [...seen(x)].map(c => (ring.includes(c) ? ring[(ring.indexOf(c) + side) % 4] : c)).join('');
    now = { x, auf, face: applyAlgorithm(colours, auf), phase: 'see', t0: 0, ok: true };
    if (isNew(x)) { now.first = true; teach(now); return; }
    paint();
    show(now.face);
    const it = now;
    requestAnimationFrame(() => { it.t0 = performance.now(); });
  }
  function tap() {
    if (!on) return;
    if (!now) { if (cases.length) deal(); return; }
    const t = performance.now(), it = now;
    if (it.way && it.phase === 'see') return;     // (answered with one of the four)
    if (it.phase === 'see' || it.phase === 'scramble') {
      if (it.phase === 'see' && !it.t0) return;
      if (it.t0) it.rec = (t - it.t0) / 1000;
      it.t1 = t;
      it.phase = it.look ? 'pick' : 'do';
      paint();
      if (it.look) return;
      const tick = () => { $('drill-clock').textContent = ((performance.now() - it.t1) / 1000).toFixed(1); };
      tick();
      clock = setInterval(tick, 100);
    } else if (it.phase === 'do') {
      if (t - it.t1 < 150) return;     // a bounce of the first tap
      clearInterval(clock);
      it.turn = it.time = (t - it.t1) / 1000;
      it.phase = 'done';
      it.t2 = t;
      paint();
      show(it.face);
    } else if (it.phase === 'done' || it.phase === 'learn') { if (t - it.t2 < 150) return; if (!it.look && !it.way) keep(it); last = ''; deal(); }
  }
  // counted when the next one is asked for, so that a miss can still be said
  function keep(it) {
    if (it.parts) { keepCube(it); return; }
    if (it.first) { log.meet({ now: Date.now(), id: it.x.id, hand: Hand.key(), alg: it.x.alg.alg }); done++; mine = SOLVED; lists(); return; }
    log.add({ now: Date.now(), id: it.x.id, hand: Hand.key(), how: 'screen', rec: it.rec, turn: it.turn, ok: it.ok, alg: it.x.alg.alg, shouldRec: it.x.rec, shouldTurn: it.x.turn });
    done++;
    if (!it.ok) missed++;
    const after = it.ok && mine ? keeps(applyAlgorithm(mine, turnsOf(it))) : null;
    mine = after || (it.ok ? null : SOLVED);
    lists();
  }
  function miss() {
    if (now && now.phase === 'see') { unknown(); return; }
    if (!now || now.phase !== 'done' || now.look || now.way) return;
    // (on the cube: the first step, the next one, none)
    if (now.parts) now.bad = now.bad === 'none' || now.bad >= now.parts.length - 1 ? -1 : now.bad + 1; else now.ok = !now.ok;
    paint();
  }

  // ---- the page ------------------------------------------------------------------------------------------------------------------------
  const sec = s => `${s.toFixed(2)} s`;
  function paint() {
    const f = $('drill-field'), it = now, phase = it ? it.phase : 'start';
    f.dataset.phase = phase;
    f.dataset.way = (it && it.way) || '';
    const cubeNow = cases.length > 0 && onCube(), can = cases.length > 0 && (canCube().length > 0 || canLook() || canAuf());
    $('drill-how').hidden = !can;
    for (const b of $('drill-how').children) { b.setAttribute('aria-pressed', String(b.dataset.how === how())); b.hidden = b.dataset.how === 'cube' ? !canCube().length : b.dataset.how === 'look' ? !canLook() : b.dataset.how === 'auf' && !canAuf(); }
    $('drill-scramble').textContent = phase === 'scramble' ? it.scramble : '';
    $('drill-hint').textContent = caption(!cases.length ? `drill.none.${only().startsWith('sub:') ? 'every' : only()}` : cubeNow && phase === 'start' ? 'drill.hint.start.cube' : cubeNow && phase === 'do' ? 'drill.hint.do.cube' : ['look', 'auf'].includes(how()) && phase === 'start' ? `drill.hint.start.${how()}` : it && it.way && phase === 'see' ? 'drill.hint.auf' : `drill.hint.${phase}`);
    if (it && (it.look || it.way) && phase === 'see' && last) $('drill-hint').textContent = `${last} · ${caption(it.way ? 'drill.hint.auf' : 'drill.hint.see')}`;
    const r = $('drill-result');
    r.hidden = !['done', 'pick', 'learn'].includes(phase) && !(phase === 'see' && !it.look);
    if (r.hidden) return;
    if (it.way) { f.dataset.look = ''; paintAuf(r); return; }
    if (phase === 'see') {
      const b = el('button', 'btn', caption('drill.unknown'));
      b.type = 'button';
      b.id = 'drill-unknown';
      b.addEventListener('click', unknown);
      r.replaceChildren(b);
      return;
    }
    f.dataset.look = it.look ? '1' : '';
    if (it.look) { paintLook(r); return; }
    if (it.parts) { paintCube(r); return; }
    const x = it.x, off = log.reach(Hand.key()), S = AlgData.set(x.set), a = x.alg, less = (s, tap) => Math.max(0, s - tap);
    r.replaceChildren();
    const h = r.appendChild(el('h3', '', x.name.toLowerCase().startsWith(S.name.toLowerCase()) ? x.name : `${S.name} ${x.name}`));
    const link = h.appendChild(el('a', '', caption('drill.open')));
    link.href = `algs.html#${x.set}/${x.id.split('/')[1]}`;
    const b = r.appendChild(el('button', 'drill-alg')), pre = preOf(it);
    b.type = 'button';
    b.title = caption('train.play');
    b.append(...(pre ? [el('span', 'auf', `(${pre}) `)] : []), a.alg);
    b.addEventListener('click', () => show(it.face, turnsOf(it), true));
    if (phase === 'learn') { r.append(el('span', 'drill-note', caption(it.first ? 'drill.learn.first' : 'drill.learn.again'))); return; }
    const t = r.appendChild(el('dl', 'drill-times'));
    for (const [name, mineIs, should] of [['drill.rec', less(it.rec, off.rec), x.rec], ['drill.turn', less(it.turn, off.turn), x.turn]]) {
      const over = mineIs / should;
      t.title = caption('drill.tap', { t: `${off.rec.toFixed(1)} + ${off.turn.toFixed(1)}` });
      t.append(el('dt', '', caption(name)), el('dd', over <= Drill.NEAR ? 'good' : over > 1.8 ? 'slow' : '', sec(mineIs)), el('dd', 'should', caption('drill.should', { t: sec(should) })));
    }
    r.appendChild(el('p', 'drill-note')).append(...Pace.words('drill.should.who', {}, Hand.get()));
    const row = r.appendChild(el('div', 'drill-buttons')), m = row.appendChild(el('button', 'btn', caption('drill.missed')));
    m.type = 'button';
    m.id = 'drill-miss';
    m.setAttribute('aria-pressed', String(!it.ok));
    m.addEventListener('click', miss);
    const next = it.ok && mine && keeps(applyAlgorithm(mine, turnsOf(it)));
    if (next) {
      const c = row.appendChild(el('button', 'btn', caption('drill.check')));
      c.type = 'button';
      c.title = caption('drill.check.title');
      c.addEventListener('click', () => { show(next); $('drill-hint').textContent = caption('drill.check.title'); });
    }
    if (ready(it)) {
      const k = row.appendChild(el('button', 'btn', caption('drill.known')));
      k.type = 'button';
      k.id = 'drill-known';
      k.addEventListener('click', () => knowNow(it));
    }
    if (!it.ok) row.append(el('span', 'drill-note', caption('drill.solve')));
  }
  // what costs the most, and what to learn next
  function lists() {
    const stats = statsNow(), box = $('drill-lists'), seen = cases.filter(x => stats[x.id] && stats[x.id].n);
    box.replaceChildren();
    const row = (ol, x, text, title) => { const li = ol.appendChild(el('li')), a = li.appendChild(el('a', '', x.name.toLowerCase().startsWith(AlgData.set(x.set).name.toLowerCase()) ? x.name : `${AlgData.set(x.set).name} ${x.name}`)); a.href = `algs.html#${x.set}/${x.id.split('/')[1]}`; li.append(el('span', '', text)); if (title) li.title = title; };
    const cost = seen.map(x => ({ x, s: Drill.loss(stats[x.id], shouldOf(x)) })).filter(c => c.s > 0.05).sort((a, b) => b.s * b.x.chance - a.s * a.x.chance);
    if (done) box.append(el('p', 'drill-count', caption(missed ? 'drill.count.missed' : 'drill.count', { n: done, missed })));
    if (how() === 'auf') { aufLists(box); return; }
    if (seen.length) box.append(el('p', 'drill-count', caption('drill.seen', { n: seen.length, total: cases.length })));
    if (cost.length) {
      const total = cost.reduce((n, c) => n + c.s * c.x.chance, 0);
      box.append(el('h3', '', caption('drill.costly')));
      if (total >= 0.005) box.append(el('p', 'drill-count', caption('drill.costly.sum', { t: total.toFixed(2) })));
      const ol = box.appendChild(el('ol', 'drill-list'));
      for (const c of cost.slice(0, 6)) row(ol, c.x, stats[c.x.id].oks.includes(0) ? caption('drill.costs.missed', { n: stats[c.x.id].oks.filter(o => !o).length, of: stats[c.x.id].oks.length }) : caption('drill.costs', { t: c.s.toFixed(2) }), caption('drill.costs.title', { t: sec(c.x.should), n: Math.round(1 / c.x.chance) }));
    }
    const pairs = [];
    for (const x of how() === 'look' ? cases : []) for (const [b, n] of Object.entries(log.mixed(x.id))) { const y = everything.find(z => z.id === b); if (y && (x.id < b || !log.mixed(b)[x.id])) pairs.push({ x, y, n }); }
    if (pairs.length) {
      box.append(el('h3', '', caption('drill.mixed')));
      const ol = box.appendChild(el('ol', 'drill-list'));
      for (const p of pairs.sort((a, b) => b.n - a.n).slice(0, 5)) ol.appendChild(el('li', '', `${nameOf(p.x)} · ${nameOf(p.y)}`));
    }
    const learn = everything.filter(x => x.asked && !x.mark).sort((a, b) => b.chance * b.should - a.chance * a.should);
    if (learn.length) {
      box.append(el('h3', '', caption('drill.learn')));
      const ol = box.appendChild(el('ol', 'drill-list'));
      for (const x of learn.slice(0, 5)) row(ol, x, caption('drill.learn.odds', { n: Math.round(1 / x.chance) }));
    }
  }
  function scopes() {
    const s = $('drill-scope'), one = sets.length === 1 ? AlgData.set(sets[0]) : null;
    s.replaceChildren(new Option(caption('drill.scope.mine'), 'mine'), new Option(caption('drill.scope.learning'), 'learning'), new Option(caption('drill.scope.picked'), 'picked'), new Option(caption('drill.scope.every'), 'every'));
    if (one && one.subs.length > 1) { const g = document.createElement('optgroup'); g.label = one.name; for (const [file, label, n] of one.subs) g.append(new Option(`${label} (${n})`, `sub:${file}`)); s.append(g); }
    s.value = only();
    if (!s.value) { log.pref('scope', 'mine'); s.value = 'mine'; }
  }
  let everything = [];
  async function start(list) {
    const mineIs = ++turn;
    on = true;
    clearInterval(clock);
    sets = list;
    now = null;
    if (!log) init();
    scopes();
    $('drill-hint').textContent = caption('drill.loading');
    $('drill-result').hidden = true;
    $('drill-field').dataset.phase = 'start';
    let all;
    try { all = await gather(); } catch (e) { if (mineIs === turn) $('drill-hint').textContent = caption('train.loadFailed'); return; }
    if (mineIs !== turn) return;
    everything = all;
    cases = chosen(all);
    recent = [];
    show(SOLVED);
    paint();
    lists();
  }
  // an answer that is on screen, counted before the drill starts again
  function settle() { if (now && now.phase === 'done' && !now.look && !now.way) keep(now); }
  function stop() { Awake.off(); on = false; turn++; clearInterval(clock); now = null; }
  function init() {
    log = Drill.store(localStorage, profileKey('cubetree.drill'));
    const f = $('drill-field');
    // (on the press, not on the release: that is when the solver is done)
    f.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('a, button')) return; e.preventDefault(); tap(); });
    for (const b of $('drill-how').children) b.addEventListener('click', () => { log.pref('how', b.dataset.how); b.blur(); now = null; last = ''; recent = []; done = missed = 0; clearInterval(clock); paint(); lists(); });
    $('drill-scope').addEventListener('change', (e) => { log.pref('scope', e.target.value); e.target.blur(); start(sets); });
    document.addEventListener('keydown', (e) => {
      if (!on || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); tap(); } else if (/^[1-4]$/.test(e.key)) { if (now && now.way) sayTurn(e.key - 1); else choose(e.key - 1); } else if (e.key.toLowerCase() === 'm') miss();
    });
    document.addEventListener('keyup', (e) => { if (on && e.key === ' ' && e.target.tagName === 'BUTTON') e.preventDefault(); });
    addEventListener('resize', () => { if (cube && on) cube.resize(); });
    addEventListener('themechange', () => { cube = null; if (on) { paint(); show(now ? now.face : SOLVED); } });
    SiteOptions.onChange((what) => { if (what.has('animSpeed')) cube = null; });
  }
  return { start, stop, settle, get state() { return { now, cases, mine, done, missed, log, turns: !now ? '' : now.parts ? [...now.parts.flatMap((x, i) => [now.pre[i], x.alg.alg, now.up[i]]), now.end, now.rest].filter(Boolean).join(' ') : turnsOf(now) }; } };
})();
