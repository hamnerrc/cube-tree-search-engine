/**
 * Recognition, a drill of the Trainer, without a cube: a case, known at a tap, then which of four algs that look alike it was; its corners or its edges
 * alone, with only the stickers in color that settle them (recog-parts.js); or the last turn, read off one side sticker before the alg is done.
 * The rules are in drill.js.
 */
'use strict';

const RecogDrill = (() => {
  const { el } = TrainFrame, T = TrainCases, A = AlgsDrill, P = RecogParts, { sec } = A;
  const AUF_N = { '': 0, U: 1, U2: 2, "U'": 3 }, TURNS = ['', 'U', 'U2', "U'"];
  let now = null, recent = [], last = '', cues = null;     // now: { x, face, four, phase: 'see' | 'pick' | 'done' }, { x, part, id, at, face, only, picks, phase }, or { x, id, auf, face, ends, cued, phase: 'see' | 'done' }
  const log = () => T.log;

  // ---- what is read: the whole case, or the last turn
  const mates = x => T.all.filter(y => y.set === x.set), canLook = () => T.cases.some(x => mates(x).length >= 4);
  // sets whose algs finish the cube but for a last turn (AUF)
  const ends = x => AlgData.set(x.set).last && !x.open, canAuf = () => T.cases.some(ends);
  // (what was stored before there was a menu: how = screen, cube, look or auf)
  const READS = ['look', 'corners', 'edges', 'both', 'auf'], PARTS = { corners: ['corners'], edges: ['edges'], both: ['corners', 'edges'] };
  const inParts = w => (T.cases.filter(x => PARTS[w].every(p => P.has(x.set, p)))), can = w => (w === 'look' ? canLook() : w === 'auf' ? canAuf() : inParts(w).length > 0);
  const read = () => { const w = log().pref('read') || (log().pref('how') === 'auf' ? 'auf' : 'look'); return can(w) ? w : READS.find(can) || 'look'; };
  // ---- what the four are taken from
  const MIXES = ['near', 'corners', 'edges', 'shape'], canMix = () => T.cases.some(x => P.has(x.set, 'corners') && P.has(x.set, 'edges')), mix = () => (canMix() && MIXES.includes(log().pref('mix')) ? log().pref('mix') : 'near');
  const patterns = x => (x.patterns = x.patterns || new Set(P.turns(x.c.state).map(P.edgePattern))), LETTER = { Y: 'U', G: 'F', O: 'R', B: 'B', R: 'L', W: 'D' }, letters = face => [...face].map(c => LETTER[c]).join('');
  function mixed(x, face, l) {
    const w = mix(); if (w === 'near' || !P.SETS[x.set]) return l;
    const s = letters(face), of = w === 'edges' ? P.edgePattern(s) : w === 'corners' ? P.group(s) : P.shape(s);
    return l.filter(y => (w === 'edges' ? patterns(y).has(of) : (w === 'corners' ? P.group : P.shape)(y.c.state) === of));
  }

  const viewsOf = x => (x.views = x.views || Drill.views(T.seen(x)));
  function dealLook() {
    const of = T.cases.filter(x => mates(x).length >= 4), id = Drill.next(of.map(x => ({ id: x.id, chance: x.chance, should: x.rec })), log().stats('look'), { now: Date.now(), count: log().count, recent }), x = of.find(y => y.id === id);
    recent = [...recent, id].slice(-6);
    const near4 = T.cases.filter(y => y.set === x.set && y !== x), others = near4.length >= 3 ? near4 : mates(x).filter(y => y !== x), ways = viewsOf(x).slice();
    // (from some sides two cases look the same: another side then)
    let face, near;
    do {
      face = ways.splice(Math.floor(Math.random() * ways.length), 1)[0];
      // (too few of them: the ones that look most alike)
      const like = mixed(x, face, mates(x).filter(y => y !== x));
      near = (mix() !== 'near' && like.length >= 3 ? like : others).map(y => ({ x: y, id: y.id, ...Drill.nearest(face, viewsOf(y)) }));
    } while (ways.length && near.some(y => !y.n));
    const four = [...Drill.rivals(near, log().mixed(id)), { x, id, n: 0, view: face }];
    for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
    begin({ x, face, four, look: true });
  }
  function begin(it, marks = []) {
    now = { ...it, phase: 'see', t0: 0, ok: true };
    TrainFrame.paint();
    TrainFrame.show(now.only || now.face, { marks });
    const mine = now;
    requestAnimationFrame(() => { mine.t0 = performance.now(); });
  }
  function choose(n) {
    const it = now, c = it && it.look && it.phase === 'pick' && it.four[n];
    if (!c) return;
    it.pick = c;
    it.ok = c.x === it.x;
    const off = log().lookReach();
    it.act = log().look({ now: Date.now(), id: it.x.id, hand: Hand.key(), rec: it.rec, should: it.x.rec, pick: it.ok ? '' : c.id, try: log().trying('look') });
    last = it.ok ? caption('drill.look.right', { name: T.nameOf(it.x), t: sec(Math.max(0, it.rec - off)) }) : '';
    answered(it);
  }
  function answered(it) {
    TrainFrame.lists();
    if (it.ok) { deal(); return; }
    it.phase = 'done';
    it.t2 = performance.now();
    TrainFrame.paint();
    if (it.ends) TrainFrame.show(it.face, { marks: [it.ends.cues[0].at] });
  }

  // ---- the corners, or the edges, by themselves: as many stickers in color as it takes to tell them, and no more
  const SIDE_OF = { none: 'none', diagonal: 'diagonal', front: 'front', right: 'right', back: 'back', left: 'left' };
  // corners that are all turned right are told by where they are off, seen from here; any others by the case they belong to
  const flat = at => [8, 6, 0, 2].every(i => at[i] === 'U'), corner = at => (flat(at) ? P.placed(at) : P.cornerCase(at));
  const looks = x => (x.looks = x.looks || P.turns(x.c.state).slice(0, angles(x))), cornersOf = new Map();
  /** the positions of a set by what is told apart: a corner case is the same question whichever edges come with it */
  function positions(part) {
    const by = new Map();
    for (const x of inParts(read())) looks(x).forEach((at, q) => {
      const k = part === 'corners' ? `${x.set}|${P.view(at)}|${P.key(at, P.CORNERS)}` : `${x.id}@${q}`, chance = x.chance / looks(x).length;
      if (part === 'corners' && !cornersOf.has(k)) cornersOf.set(k, `${x.id}@${q}`);
      const id = part === 'corners' ? cornersOf.get(k) : k, have = by.get(id);
      if (have) { have.chance += chance; have.of.push([x, q]); } else by.set(id, { id, chance, should: log().partPace(part), of: [[x, q]] });
    });
    return [...by.values()];
  }
  const shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  function dealPart() {
    const parts = PARTS[read()], first = parts[0], all = positions(parts[parts.length - 1]), how = parts[parts.length - 1];
    const id = Drill.next(all, log().stats(how), { now: Date.now(), count: log().count, recent }), a = all.find(y => y.id === id), [x, q] = a.of[Math.floor(Math.random() * a.of.length)];
    recent = [...recent, id].slice(-6);
    beginPart(first, x, q, applyAlgorithm(T.turned(x), AlgData.AUF[q]));
  }
  function beginPart(part, x, q, face) {
    const at = P.turns(x.c.state)[q], same = mates(x), said = part === 'corners' ? corner : null, picks = [];
    if (part === 'corners' && flat(at)) for (const k of Object.keys(SIDE_OF)) picks.push({ key: k, text: caption(`recog.off.${k}`) });
    else if (part === 'corners') { const have = new Set(), of = P.shape(at); for (const y of same) if (P.shape(y.c.state) === of && !have.has(P.cornerCase(y.c.state))) { have.add(P.cornerCase(y.c.state)); picks.push({ key: P.cornerCase(y.c.state), x: y }); } } else {
      const of = P.group(at), others = shuffle(same.filter(y => y !== x && P.group(y.c.state) === of)).slice(0, 5); picks.push(...[x, ...others].map(y => ({ key: y.id, x: y }))); picks.sort((a, b) => (a.x.name < b.x.name ? -1 : 1));
    }
    const k = part === 'corners' ? `${x.set}|${P.view(at)}|${P.key(at, P.CORNERS)}` : '';
    if (k && !cornersOf.has(k)) positions('corners');
    const shown = P.shown(cues, at, part);
    begin({ part, x, q, at, face, id: k ? cornersOf.get(k) : `${x.id}@${q}`, right: said ? said(at) : x.id, picks, shown, only: P.only(face, shown) });
  }
  function choosePart(n) {
    const it = now, c = it && it.part && it.phase === 'pick' && it.picks[n];
    if (!c) return;
    it.pick = c;
    it.ok = c.key === it.right;
    it.act = log().part({ now: Date.now(), id: it.id, hand: Hand.key(), how: it.part, rec: it.rec, ok: it.ok, said: it.ok ? '' : c.x ? c.x.id : c.key, try: log().trying(it.part) });
    const name = partName(it.picks.find(p => p.key === it.right), it.part);
    last = !it.ok ? '' : name ? caption('drill.look.right', { name, t: sec(it.rec) }) : sec(it.rec);
    answered(it);
  }
  // the edges of the same case after its corners
  const goOn = it => it && it.part === 'corners' && read() === 'both' && T.cases.includes(it.x);
  // as the one it was taken for would look from here, in the same colors
  function wrongly(it) {
    for (const y of mates(it.x)) for (const at of P.turns(y.c.state)) {
      if (it.part === 'corners' ? P.view(at) !== P.view(it.at) || corner(at) !== it.pick.key : y.id !== it.pick.key || P.full(at) !== P.full(it.at)) continue;
      const c = CaseDiagram.toColours(at), ring = 'GOBR', first = P.cues(cues, it.at, it.part)[0], by = ring.indexOf(it.face[first]) - ring.indexOf(c[first]) + 4;
      return [...c].map(v => (ring.includes(v) ? ring[(ring.indexOf(v) + by) % 4] : v)).join('');
    }
    return it.face;
  }
  // a corner case is called by what its cases have in common (S-B1 to S-BC: S-B)
  function partName(p, part) { return p.text || (part === 'edges' || P.whole(p.x.set) ? T.nameOf(p.x) : /^zbll/.test(p.x.set) ? p.x.name.slice(0, -1) : ''); }
  // the same for an answer in the list: 'zbll/pir1@2', or where the headlights are
  function cornerName(id) {
    if (!id.includes('/')) return caption(`recog.off.${id}`);
    const [c, q] = id.split('@'), x = T.all.find(y => y.id === c), at = x && q !== undefined && P.turns(x.c.state)[q];
    // (of a set that isn't loaded now)
    if (!x) { const n = T.named(c); return /^ZBLL [^P ]\S+$|^ZBLL Pi\S+$/.test(n) ? n.slice(5, -1) : n; }
    return at && flat(at) ? caption(`recog.off.${P.placed(at)}`) : partName({ x }, 'corners') || T.nameOf(x);
  }
  // a pick as it is learned: from the front of its own picture, the edges gray when the corners are asked
  function partPicture(p, part) {
    const k = el('canvas'), s = p.x.c.state;
    k.setAttribute('aria-hidden', 'true');
    CaseDiagram.topView(k, part === 'edges' ? s : [...s].map((c, i) => (P.EDGES.includes(i) ? '.' : c)).join(''));
    return k;
  }

  // ---- the last turn. Each case from each side is learned by itself
  // the turns before the last one: the U turn of this position, then the alg
  const startOf = (x, auf) => [AlgData.AUF[(AUF_N[x.alg.pre || ''] + 4 - AUF_N[auf]) % 4], x.alg.alg].filter(Boolean).join(' ');
  const angles = x => Math.max(1, Math.round(Drill.chance(x.c.state) / 4));
  function dealAuf() {
    const all = T.cases.filter(ends).flatMap((x) => { const n = angles(x); return [...Array(n).keys()].map(q => ({ x, q, id: `${x.id}@${q}`, chance: x.chance / n, should: log().aufPace() })); });
    const id = Drill.next(all, log().stats('auf'), { now: Date.now(), count: log().count, recent }), a = all.find(y => y.id === id), x = a.x, auf = AlgData.AUF[a.q];
    recent = [...recent, id].slice(-6);
    const face = applyAlgorithm(T.turned(x), auf), end = Drill.lastTurn(face, startOf(x, auf));
    // (a few algs leave more than a turn of the last layer)
    if (!end) { x.open = true; deal(); return; }
    const cued = log().ring(id, x.alg.alg);
    begin({ x, id, auf, face, ends: end, cued }, cued ? [end.cues[0].at] : []);
  }
  function sayTurn(n) {
    const it = now;
    if (!it || !it.ends || it.phase !== 'see' || !it.t0) return;
    it.rec = (performance.now() - it.t0) / 1000;
    it.said = TURNS[n];
    it.ok = it.said === it.ends.turn;
    it.act = log().auf({ now: Date.now(), id: it.id, hand: Hand.key(), alg: it.x.alg.alg, rec: it.rec, ok: it.ok, said: it.said, cued: it.cued, try: log().trying('auf') });
    last = it.ok ? caption('drill.auf.right', { turn: turnName(it.ends.turn), t: sec(it.rec) }) : '';
    answered(it);
  }
  const turnName = t => t || caption('drill.auf.none'), SIDE = ['front', 'left', 'back', 'right'];
  const COLOUR = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' };
  const ruleOf = c => (c.to === c.now ? caption('drill.auf.stays', { side: caption(`drill.side.${SIDE[c.to]}`) }) : caption('drill.auf.goes', { side: caption(`drill.to.${SIDE[c.to]}`) }));

  function deal() {
    if (!T.cases.length) { TrainFrame.stop(); return; }
    if (goOn(now)) { beginPart('edges', now.x, now.q, now.face); return; }
    if (PARTS[read()]) dealPart(); else if (read() === 'auf') { if (canAuf()) dealAuf(); else TrainFrame.stop(); } else dealLook();
  }
  function tap() {
    const it = now, t = performance.now();
    if (!it) { deal(); return; }
    if (it.phase === 'see' && (it.look || it.part) && it.t0) { it.rec = (t - it.t0) / 1000; it.phase = 'pick'; TrainFrame.paint(); } else if (it.phase === 'done' && t - it.t2 > 150) { last = ''; deal(); }
  }

  // ---- on screen
  function choice(i, parts, press) { const b = el('button', 'btn'); b.type = 'button'; b.append(el('span', 'n', String(i + 1)), ...parts); b.addEventListener('click', press); return b; }
  function paintAuf(it) {
    const c = it.ends.cues[0], x = it.x, start = startOf(x, it.auf), pre = start.slice(0, start.length - x.alg.alg.length).trim(), done = it.phase === 'done';
    const parts = [...(pre ? [el('span', 'auf', `(${pre}) `)] : []), x.alg.alg, ...(done && it.ends.turn ? [el('span', 'auf', ` (${it.ends.turn})`)] : [])];
    const alg = done ? A.algButton(parts, () => TrainFrame.show(it.face, { alg: [start, it.ends.turn].filter(Boolean).join(' '), play: true })) : el('span', 'drill-alg');
    if (!done) alg.append(...parts);
    const q = [el('span', '', T.nameOf(x)), alg];
    if (done) return { phase: 'done', question: q, hint: '', answer: [el('p', 'drill-rule', `${ruleOf(c)} ${caption('drill.auf.so', { colour: COLOUR[it.face[c.at]], side: caption(`drill.side.${SIDE[c.home]}`), turn: turnName(it.ends.turn) })}`), el('p', 'drill-note', caption('drill.auf.said', { turn: turnName(it.said) }))] };
    const row = el('div', 'answers turns');
    TURNS.forEach((t, i) => { const b = choice(i, [el('span', 'alg', turnName(t))], () => sayTurn(i)); b.dataset.turn = i; row.append(b); });
    return { phase: 'see', question: q, hint: [last, caption('drill.hint.auf')].filter(Boolean).join(' · '), answer: [row, it.cued ? el('p', 'drill-rule', ruleOf(c)) : ''] };
  }
  function paintLook(it) {
    if (it.phase === 'see') return { phase: 'see', question: caption('drill.ask.alg'), hint: last, answer: '' };
    if (it.phase === 'pick') {
      const box = el('div', 'answers four');
      it.four.forEach((c, i) => box.append(choice(i, [el('span', 'alg', c.x.alg.alg), el('span', 'name', T.nameOf(c.x))], () => choose(i))));
      return { phase: 'pick', cube: false, question: caption('drill.hint.pick'), hint: '', answer: box };
    }
    return sideBySide(it, it.pick.view);
  }
  function paintPart(it) {
    if (it.phase === 'see') return { phase: 'see', question: caption(`recog.ask.${it.part}`), hint: last, answer: '' };
    if (it.phase === 'pick') {
      const box = el('div', 'answers six');
      it.picks.forEach((p, i) => { const name = partName(p, it.part); box.append(choice(i, [p.x ? partPicture(p, it.part) : '', name ? el('span', 'name', name) : ''], () => choosePart(i))); });
      return { phase: 'pick', cube: false, question: caption(`recog.which.${it.part}`), hint: '', answer: box };
    }
    return sideBySide(it, it.other = it.other || wrongly(it));
  }
  // the two side by side, only what differs in colour; of a part, the stickers it is told by
  function sideBySide(it, view) {
    const box = el('div', 'pair'), only = (f, g) => [...f].map((c, i) => (Drill.SEEN.includes(i) && f[i] !== g[i] ? c : '_')).join('');
    let all = false;
    const pictures = () => box.querySelectorAll('canvas').forEach((k, i) => TrainFrame.still(k, all ? [it.face, view][i] : it.part ? P.only([it.face, view][i], it.shown) : i ? only(view, it.face) : only(it.face, view)));
    for (const [c, text] of [[it, 'drill.look.was'], [it.pick, 'drill.look.took']]) {
      const f = box.appendChild(el('figure')), k = f.appendChild(el('canvas')), cap = f.appendChild(el('figcaption'));
      k.setAttribute('aria-hidden', 'true');
      if (it.part) { const p = c === it ? it.picks.find(y => y.key === it.right) : c, name = partName(p, it.part); cap.append(el('span', '', caption(text)), it.part === 'edges' ? A.link(p.x, name) : el('span', '', name)); } else cap.append(el('span', '', caption(text)), A.link(c.x, T.nameOf(c.x)), el('span', 'alg', c.x.alg.alg));
    }
    pictures();
    const b = el('button', 'btn', caption('drill.look.whole'));
    b.type = 'button';
    b.addEventListener('click', () => { all = !all; b.textContent = caption(all ? (it.part ? 'recog.only' : 'drill.look.only') : 'drill.look.whole'); pictures(); });
    return { phase: 'done', cube: false, question: caption(it.part ? 'recog.told' : 'drill.look.differ'), hint: '', answer: [box, b] };
  }
  const paint = () => (!now ? { phase: 'wait', cube: false, question: caption('drill.loading') } : now.look ? paintLook(now) : now.part ? paintPart(now) : paintAuf(now));
  const foot = () => ({ go: !now ? '' : (now.look || now.part) && now.phase === 'see' ? caption('drill.go.known') : now.phase === 'done' ? caption('train.next') : '' });

  // ---- stopped
  const kindOf = w => (w === 'both' ? 'corners' : w);
  function settings() {
    const w = read(), rows = [A.casesRow(), A.whichRow()];
    rows.push({ id: 'read', name: caption('recog.read'), options: READS.filter(v => can(v) || v === w).map(v => ({ v, text: caption(`recog.read.${v}`), title: caption(`recog.read.${v}.title`), on: w === v, press: () => { log().pref('read', v); log().pref('how', kindOf(v)); recent = []; TrainSession.open(session); TrainFrame.paint(); } })) });
    if (w === 'look' && canMix()) rows.push({ id: 'mix', name: caption('recog.mix'), options: MIXES.map(v => ({ v, text: caption(`recog.mix.${v}`), title: caption(`recog.mix.${v}.title`), on: mix() === v, press: () => { log().pref('mix', v); TrainFrame.paint(); } })) });
    return rows;
  }
  // the slowest and most missed cases, all sides of each together
  function aufLists(box) {
    const st = log().stats('auf'), pace = log().aufPace(), rows = [];
    let n = 0, of = 0;
    for (const x of T.cases.filter(ends)) {
      const k = angles(x), l = [...Array(k).keys()].map(q => st[`${x.id}@${q}`]).filter(s => s && s.n);
      of += k;
      n += l.length;
      if (!l.length) continue;
      const oks = l.flatMap(s => s.oks), bad = oks.filter(o => !o).length, over = l.reduce((a, s) => a + (s.times.length ? Math.max(0, Drill.middle(s.times) - pace) : 0), 0) / l.length;
      if (bad || over > 0.1) rows.push({ x, s: l.reduce((a, s) => a + Drill.loss(s, pace), 0) / l.length, text: bad ? caption('drill.costs.missed', { n: bad, of: oks.length }) : caption('drill.costs', { t: over.toFixed(2) }) });
    }
    if (n) box.append(el('p', 'drill-count', caption('drill.auf.seen', { n, total: of })), ...(log().aufKnown() ? [el('p', 'drill-count', caption('drill.auf.pace', { t: pace.toFixed(2) }))] : []));
    if (!rows.length) return;
    const ol = A.section(box, caption('drill.auf.costly')).appendChild(el('ol', 'drill-list'));
    for (const c of rows.sort((a, b) => b.s - a.s).slice(0, 8)) A.row(ol, c.x, c.text);
  }
  function partLists(box) {
    for (const part of PARTS[read()]) {
      const st = log().stats(part), pace = log().partPace(part), all = positions(part), seen = all.filter(a => st[a.id] && st[a.id].n), title = PARTS[read()].length > 1 ? caption(`recog.read.${part}`) : '';
      if (seen.length) box.append(el('p', 'drill-count', `${title ? `${title}: ` : ''}${caption('recog.seen', { n: seen.length, total: all.length })}`));
      const rows = seen.map((a) => { const s = st[a.id], bad = s.oks.filter(o => !o).length, over = s.times.length ? Math.max(0, Drill.middle(s.times) - pace) : 0; return { x: a.of[0][0], bad, over, s: Drill.loss(s, pace), text: bad ? caption('drill.costs.missed', { n: bad, of: s.oks.length }) : caption('drill.costs', { t: over.toFixed(2) }) }; }).filter(r => r.bad || r.over > 0.1);
      if (!rows.length) continue;
      const ol = A.section(box, title ? `${title}: ${caption('drill.auf.costly').toLowerCase()}` : caption('drill.auf.costly')).appendChild(el('ol', 'drill-list'));
      for (const c of rows.sort((a, b) => b.s - a.s).slice(0, 8)) A.row(ol, c.x, c.text);
    }
  }
  function lists(box) {
    if (PARTS[read()]) { partLists(box); return; }
    if (read() === 'auf') { aufLists(box); return; }
    A.costly(box, log().stats('look'), x => x.rec);
    const pairs = [];
    for (const x of T.cases) for (const [b, n] of Object.entries(log().mixed(x.id))) { const y = T.all.find(z => z.id === b); if (y && (x.id < b || !log().mixed(b)[x.id])) pairs.push({ x, y, n }); }
    if (!pairs.length) return;
    const ol = A.section(box, caption('drill.mixed')).appendChild(el('ol', 'drill-list'));
    for (const p of pairs.sort((a, b) => b.n - a.n).slice(0, 5)) ol.appendChild(el('li', '', `${T.nameOf(p.x)} · ${T.nameOf(p.y)}`));
  }
  function sessionList() {
    const w = read(), off = w === 'look' ? log().lookReach() : 0, called = (s, a) => (a.how === 'corners' ? cornerName(s) : T.named(s.split('@')[0])), of = PARTS[w] ? PARTS[w].flatMap(p => log().session(p, Hand.key())).sort((a, b) => b.now - a.now) : log().session(w, Hand.key());
    return of.map((a) => { const bad = w === 'look' ? !!a.pick : !a.ok, t = Math.max(0, a.rec - off); return { ...a, name: called(a.case, a), bad, t, text: a.pick || (PARTS[w] && a.said) ? caption('session.said', { name: called(a.pick || a.said, a) }) : bad ? caption('session.missed') : sec(t) }; });
  }
  const session = { list: sessionList, takeOut: (...ids) => { log().takeOut(...ids); A.after(); }, bringBack: (id) => { log().bringBack(id); A.after(); }, again: (id) => { const a = sessionList().find(x => x.id === id); if (a) A.shown(a.case.split('@')[0]); } };

  TrainFrame.add({
    id: 'recognition', session, settings, lists, paint, foot, tap,
    at: (kind, id) => (kind === 'set' && AlgData.set(id) || !kind) && Drill.SIGHTS.includes(log().pref('how')),
    name: () => caption('recog.title'),
    // (the simple page has it where it is in use)
    offered: () => !simpleLook(T.profile()) || Drill.SIGHTS.includes(log().pref('how')),
    of: () => A.of(caption(`recog.read.${read()}`).toLowerCase()),
    intro: () => caption(`recog.intro.${read()}`),
    cant: () => A.cant() || (READS.some(can) ? '' : caption('recog.few')),
    init: () => {},
    open: async (kind, id) => { T.only(kind === 'set' ? id : ''); now = null; recent = []; last = '';
      if (!cues) { const r = await fetch('data/train/cues.json?v=29969893', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); cues = await r.json(); }
      if (!await T.load()) return false;
      log().pref('how', kindOf(read()));
      return true;
     },
    start: () => { now = null; last = ''; deal(); },
    close: () => { now = null; },
    refresh: async () => { if (await T.load() && now) now.x = T.all.find(y => y.id === now.x.id) || now.x; },
    pick: box => A.pick(box),
    key: (e) => { if (!/^[1-6]$/.test(e.key) || !now) return false; if (now.part) choosePart(e.key - 1); else if (e.key > 4) return false; else if (now.look) choose(e.key - 1); else sayTurn(e.key - 1); return true; },
  });
  return { get state() { return { now, cases: T.cases, log: log(), read: read() }; } };
})();
