/**
 * The last layer on the solving screen. Once the F2L is
 * solved, what the user types next is read as last-layer steps by replaying it
 * on the facelet cube (never taken from a claim): a line that moves the cube on
 * to a later stage is a step, named after the case it solved ("oll 27", "pll
 * t", "zbll t 12"). The ghost and the suggestions offer the algs of the case
 * on the cube (AlgData, for the hand in use), from the sets the solver knows; at the last
 * pair, the last-slot sets (ZBLS, OLS) whose case matches.
 */
'use strict';

const LastLayer = (() => {
  const STAGE_RANK = { f2l: 0, eo: 1, oriented: 2, epll: 2, auf: 3, done: 4 };
  const isEpll = c => AlgSets.llEO(c) && AlgSets.uPowers().some(u => [0, 1, 2, 3].every(i => c.cp[i] === u.cp[i] && c.co[i] === 0));

  // An alg may end with the cube held turned (an M left over, an x never undone): the last layer is
  // then on another face. The turn that brings it up again, and the cube after it; null: no last layer.
  const UPRIGHT = ['', 'x', "x'", 'z', "z'", 'x2'];
  function settle(facelets) {
    for (const turn of UPRIGHT) {
      const f = turn ? applyAlgorithm(facelets, turn) : facelets, c = AlgSets.faceletCubie(f);
      if (c && AlgSets.f2lSolved(c)) return { turn, c };
    }
    return null;
  }

  function stageOf(facelets) {
    const c = (settle(facelets) || {}).c;
    if (!c) return null;
    if (AlgSets.sameCubie(c, AlgSets.identity())) return 'done';
    if (AlgSets.reachesGoal(0, c)) return 'auf';
    if (isEpll(c)) return 'epll';
    if (AlgSets.llOriented(c)) return 'oriented';
    if (AlgSets.llEO(c)) return 'eo';
    return 'f2l';
  }

  const SETS_AT = {
    f2l: ['1lll', 'coll', 'oll'],
    eo: ['1lll', 'zbll', 'coll', 'oll'],
    oriented: ['pll'],
    epll: ['pll'],
  };
  // the sets with a case here that the solver knows (OLL and PLL: always)
  const setsFor = (stage, known = []) => (SETS_AT[stage] || []).filter(s => s === 'oll' || s === 'pll' || known.includes(s));

  // Seconds the rest of the last layer takes on average after an alg of a set: its cases by how often they come up
  // (an index has one entry for every angle of a case), each with its best alg, and the U turn before it.
  const RESTS = new Map(), PLL_ANGLES = 288, EPLL_ANGLES = 48;
  function restAfter(setId, data) {
    const pll = (setId === 'oll' || setId === 'coll') && data.pll;
    if (!pll) return 0;
    const key = `${setId}|${hand}`, have = RESTS.get(key);
    if (have && have.pll === pll) return have.s;
    const angles = pll.data.cases.map(() => 0);
    for (const h of pll.index.values()) angles[h.i]++;
    let s = 0;
    pll.data.cases.forEach((c, i) => {
      if (setId === 'coll' && !(c.state && stageOf(c.state) === 'epll')) return;
      const a = orderedAlgs('pll', c)[0];
      s += angles[i] * ((c.rec || 0) + (a.cs || 0) / 100 + 0.75 * entry(['U']));
    });
    s /= setId === 'coll' ? EPLL_ANGLES : PLL_ANGLES;
    RESTS.set(key, { pll, s });
    return s;
  }

  function casesOf(facelets, data) {
    const stage = stageOf(facelets);
    if (!stage) return [];
    const { c } = settle(facelets);
    const out = [];
    for (const setId of SETS_AT[stage] || []) {
      const d = data[setId];
      if (!d) continue;
      const hit = AlgSets.recognize(setId, d.index, c);
      if (hit) out.push({ setId, case: d.data.cases[hit.i], hit, name: d.data.name });
    }
    return out;
  }

  const caseLabel = (setId, data, kase) => AlgSets.caseTitle(data[setId] ? data[setId].data.name : setId, kase.name);

  const PREFS = { sets: [], main: {}, known: {}, own: {}, lastSlot: { zbls: true, ols: false, vls: false, hls: false, wv: true, sv: true } };
  function setPrefs(p) { Object.assign(PREFS, p || {}); RESTS.clear(); }
  const caseId = (setId, kase) => kase.id || `${setId}/${String(kase.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const stmOf = alg => String(alg).split(' ').filter(t => t && !/^[xyz]/.test(t)).length;
  // the solver's own algs of a case
  const mainsOf = (id) => { const m = PREFS.main[id]; return m ? [].concat(m) : []; };
  // what the U turn before an alg adds: which of two algs of one's own is quicker from the angle the cube arrives in
  const entry = toks => (toks.length && /^[Uy]/.test(toks[0]) ? (typeof TimeModel === 'undefined' ? 0.07 : Math.max(0, TimeModel.seconds(toks.join(' '), hand.slice(0, 2), true) - TimeModel.seconds(toks.slice(1).join(' '), hand.slice(0, 2), true))) : 0);
  function orderedAlgs(setId, kase) {
    const main = mainsOf(caseId(setId, kase)), isMain = a => main.includes(a.alg);
    const byHands = l => (typeof Moves === 'undefined' ? l : Moves.order(l, a => a.score));
    // the solver's algs that they added themselves
    const U = AlgSets.AUF, h = hand;
    const added = (main.length ? PREFS.own[caseId(setId, kase)] || [] : []).filter(o => isMain(o) && o.cost[h] !== undefined && !kase.algs.some(a => a.alg === o.alg))
      .map(o => ({ alg: o.alg, pre: Math.max(0, U.indexOf(o.pre)), post: U.includes(o.post) ? U.indexOf(o.post) : o.post, cs: o.cs[h], score: o.cost[h], src: 'own' }));
    // (the files list the best first)
    const listed = byHands(kase.algs);
    if (!main.length) return listed;
    return [...added, ...listed.filter(isMain)].sort((a, b) => a.score - b.score).concat(listed.filter(a => !isMain(a)));
  }
  function lastSlotAllowed(setId, kase) {
    const on = PREFS.lastSlot || {};
    if (setId === 'zbls') return !!on.zbls;
    if (on.ols) return true;
    return (kase.tags || []).some(t => on[t]);
  }

  // the algs for the cube, set by set: first the set that is quickest to the end of the solve
  function suggestions(facelets, data, known = []) {
    const stage = stageOf(facelets);
    if (!stage) return [];
    const { c, turn } = settle(facelets), first = turn ? [turn] : [];
    if (stage === 'auf') {
      const U = AlgSets.uPowers();
      const k = U.findIndex(u => AlgSets.sameCubie(AlgSets.mul(c, u), AlgSets.identity()));
      return k > 0 ? [{ setId: 'auf', label: 'auf', toks: [...first, AlgSets.AUF[k]], score: 0, src: 'auf' }] : [];
    }
    if (stage === 'done') return [];
    const order = setsFor(stage, known), groups = [];
    const found = casesOf(facelets, data);
    const out = [];
    for (const setId of order) {
      const f = found.find(x => x.setId === setId);
      if (!f) continue;
      const id = caseId(setId, f.case), mains = mainsOf(id), rows = [];
      for (const a of orderedAlgs(setId, f.case)) {
        const w = AlgSets.algFor(a, f.hit, setId);
        rows.push({
          setId, label: caseLabel(setId, data, f.case), caseName: f.case.name, caseId: id, toks: [...first, ...w.text.split(' ').filter(Boolean)],
          score: a.score, seconds: (f.case.rec || 0) + (a.cs || 0) / 100, src: a.src, alg: a, main: mains.includes(a.alg),
        });
      }
      const own = rows.filter(r => r.main);
      if (own.length > 1) own.map(r => [(r.score || 0) / 100 + entry(r.toks), r]).sort((x, y) => x[0] - y[0]).forEach((x, i) => { rows[i] = x[1]; });
      if (rows.length) groups.push({ rows, s: rows[0].seconds + restAfter(setId, data) });
    }
    groups.sort((a, b) => a.s - b.s);
    for (const g of groups) out.push(...g.rows);
    return out;
  }

  function readSteps(start, lines, data) {
    const steps = [];
    let cube = start;
    let stage = stageOf(cube);
    let from = 0;
    let pending = [];
    for (let li = 0; li < lines.length; li++) {
      const toks = lines[li].tokens;
      if (!toks.length) continue;
      if (!pending.length) from = li;
      pending = pending.concat(toks);
      let after;
      try { after = applyAlgorithm(cube, pending.join(' ')); } catch (e) { continue; }
      const next = stageOf(after);
      if (!next || !stage || STAGE_RANK[next] <= STAGE_RANK[stage]) continue;
      steps.push({ firstLine: from, lastLine: li, label: stepLabel(cube, stage, next, data), toks: pending });
      cube = after;
      stage = next;
      pending = [];
    }
    return { steps, tail: { firstLine: pending.length ? from : lines.length, tokens: pending }, cube, stage };
  }

  function stepLabel(before, from, to, data) {
    const found = data ? casesOf(before, data) : [];
    const named = setId => {
      const f = found.find(x => x.setId === setId);
      return f ? caseLabel(setId, data, f.case) : setId.toUpperCase();
    };
    if (to === 'done' || to === 'auf') {
      if (from === 'auf') return 'auf';
      if (from === 'oriented' || from === 'epll') return named('pll');
      if (from === 'eo' && found.some(x => x.setId === 'zbll')) return named('zbll');
      return named('1lll');
    }
    if (to === 'oriented') return named('oll');
    // an OLL that happens to solve the corners keeps its OLL name unless the solver uses COLL
    if (to === 'epll') return !PREFS.sets.includes('coll') && found.some(x => x.setId === 'oll') ? named('oll') : named('coll');
    if (to === 'eo') return 'eo';
    return 'last layer';
  }

  const LS_ROTATIONS = ['', 'y', 'y2', "y'"];
  function lastSlotAlgs(facelets, data, perCase = 4) {
    const here = AlgSets.labelsOf(facelets);
    const out = [];
    const seen = new Set();
    for (const mirrored of [false, true]) for (const rot of LS_ROTATIONS) {
      const base = mirrored ? AlgSets.mirrorLabels(here) : here;
      const c = AlgSets.toCubie(AlgSets.labelsOf(rot ? applyAlgorithm(base, rot) : base));
      if (!c || !AlgSets.lsReady(c)) continue;
      for (const setId of ['zbls', 'ols']) {
        const d = data[setId];
        if (!d) continue;
        const hit = AlgSets.recognize(setId, d.index, c);
        if (!hit) continue;
        const kase = d.data.cases[hit.i];
        if (!lastSlotAllowed(setId, kase)) continue;
        const id = caseId(setId, kase);
        for (const a of orderedAlgs(setId, kase).slice(0, perCase)) {
          const own = [rot, AlgSets.algFor(a, hit, setId).text].filter(Boolean).join(' ');
          const toks = (mirrored ? AlgSets.mirrorAlg(own) : own).split(' ');
          const key = toks.join(' ');
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ setId, name: AlgSets.caseTitle(d.data.name, kase.name), toks, mirrored, caseId: id, alg: a, main: mainsOf(id).includes(a.alg), tags: kase.tags || [] });
        }
      }
    }
    return out;
  }

  const AUF_TOKEN = /^[Uy](2|'|)$/;
  function bodyOf(toks) {
    let a = 0, b = toks.length;
    while (a < b && AUF_TOKEN.test(toks[a])) a++;
    while (b > a && /^U(2|'|)$/.test(toks[b - 1])) b--;
    return toks.slice(a, b).join(' ');
  }
  const CRITIQUE_MARGIN = 1.08; // times the best alg's cost: less is noise
  // an alg that is not in the list: its cost next to the best one's, by the page's own rougher score
  function costOf(body, algs, setId) {
    const known = algs.find(a => a.alg === body);
    if (known) return known.score;
    const best = algs[0];
    return best.score * AlgSets.llScore(body, null, setId) / AlgSets.llScore(best.alg, null, setId);
  }

  function critique(start, steps, data) {
    const items = [];
    let cube = start;
    let at = 0;
    for (const st of steps) {
      const label = st.label;
      const stage = stageOf(cube);
      const sets = SETS_AT[stage] || [];
      const found = casesOf(cube, data).filter(f => sets.includes(f.setId) && label.startsWith(caseLabel(f.setId, data, f.case)));
      const body = bodyOf(st.toks);
      const f = found[0];
      if (!f || !body) items.push({ key: 'critique.ll.unknown', vars: { label }, at });
      else {
        const algs = orderedAlgs(f.setId, f.case);
        const rank = algs.findIndex(a => a.alg === body);
        const best = algs[0], mine = costOf(body, algs, f.setId);
        const mains = mainsOf(caseId(f.setId, f.case)), main = mains[0];
        if (mains.includes(body)) items.push({ key: 'critique.ll.main', vars: { label }, at });
        else if (main) {
          const w = AlgSets.algFor(f.case.algs.find(a => a.alg === main) || best, f.hit, f.setId);
          items.push({ key: 'critique.ll.notMain', vars: { label }, alt: { key: 'critique.ll.yourAlt', vars: { alg: w.text } }, at });
        } else if (rank === 0) items.push({ key: 'critique.ll.best', vars: { label }, at });
        else if (mine <= best.score * CRITIQUE_MARGIN) items.push({ key: 'critique.ll.good', vars: { label }, at });
        else {
          const w = AlgSets.algFor(best, f.hit, f.setId);
          items.push({ key: 'critique.ll.slower', vars: { label }, alt: { key: 'critique.ll.alt', vars: { alg: w.text } }, at });
        }
      }
      try { cube = applyAlgorithm(cube, st.toks.join(' ')); } catch (e) { break; }
      at += st.toks.length;
    }
    return items;
  }

  // The sets as this page asks for them, from the lists of the algs page (AlgData). COLL is asked for
  // from any OLL, so it is OLLCP there; the last-slot subsets are lists of their own there.
  const FROM = { coll: ['ollcp'], ols: ['vls', 'hls', 'wv', 'sv'] };
  const LOADED = {};
  const PENDING = {};
  const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => [a, b].filter(Boolean).join(' ')));
  const centresHome = f => [0, 1, 2, 3, 4, 5].every(k => f[9 * k + 4] === 'URFDLB'[k]);
  // a cube the case's algs start from: a solved one with the first alg undone (the lists' pictures
  // leave out what the set does not look at)
  function stateOf(raw) {
    const [alg, pre, post] = raw[0];
    const back = AlgSets.invertAlg([AlgSets.AUF[pre], alg, typeof post === 'string' ? post : AlgSets.AUF[post]].filter(Boolean).join(' '));
    for (const h of HOLDS) {
      const f = applyAlgorithm(h ? applyAlgorithm(AlgSets.SOLVED_LABELS, h) : AlgSets.SOLVED_LABELS, back);
      if (centresHome(f)) return f;
    }
    return null;
  }
  const toCase = c => ({
    id: c.id, name: c.name, tags: c.tags, state: stateOf(c.raw),
    rec: c.rec, algs: c.raw.map(([alg, pre, post, cs, cost, flags, ...from]) => ({ alg, pre, post, cs, score: cost, src: from.length ? 'db' : 'gen', from, ...(flags & 1 ? { awk: 1 } : {}), ...(flags & 2 ? { fav: 1 } : {}) })),
  });
  // lists: { name of the list: its cases } -> { data, index }; in slices, so that the page stays free
  async function adopt(setId, lists, pause = null) {
    const byId = new Map();
    for (const [list, cases] of Object.entries(lists)) {
      for (const c of cases) {
        if (!c.raw.length) continue;
        const have = byId.get(c.id), tags = [...((have && have.tags) || []), list];
        byId.set(c.id, { ...c, tags });
      }
    }
    const cases = [], index = new Map();
    let until = Date.now() + 8;
    for (const c of byId.values()) {
      const k = toCase(c), i = cases.push(k) - 1;
      k.awkOk = k.algs.some(a => a.fav && a.awk);
      for (const [key, hit] of AlgSets.indexSet(setId, { cases: [k] })) if (!index.has(key)) index.set(key, { ...hit, i });
      if (pause && Date.now() > until) { await pause(); until = Date.now() + 8; }
    }
    return { data: { name: AlgSets.SET_BY_ID[setId].name, cases }, index };
  }
  const pause = () => new Promise(r => setTimeout(r));
  let hand = '2h';
  // (the last-slot sets stay a right-hander's: lastSlotAlgs offers both sides, and each is timed for the hand in use)
  const SLOT_SETS = ['zbls', 'ols', 'vls', 'hls', 'wv', 'sv'];
  const listsOf = async (ids, h) => Object.fromEntries(await Promise.all(ids.map(async (id) => { const cases = await AlgData.whole(id, SLOT_SETS.includes(id) ? h.slice(0, 2) : h), rec = AlgData.rec(id, h); return [id, cases.map(c => ({ ...c, rec }))]; })));
  function load(setId) {
    if (LOADED[setId]) return Promise.resolve(LOADED[setId]);
    if (!PENDING[setId]) {
      const h = hand;
      const job = listsOf(FROM[setId] || [setId], h).then(l => adopt(setId, l, pause)).then((d) => { if (h === hand) LOADED[setId] = d; return d; });
      job.catch(() => { if (PENDING[setId] === job) delete PENDING[setId]; });
      PENDING[setId] = job;
    }
    return PENDING[setId];
  }

  let MORE = null;
  function loadOlsMore() {
    if (MORE) return MORE;
    const h = hand;
    MORE = Promise.all([load('ols'), listsOf(['ols'], h).then(l => adopt('ols', { more: l.ols }, pause)).catch(() => null)]).then(([d, more]) => {
      if (more && h === hand) {
        const n = d.data.cases.length;
        for (const c of more.data.cases) { c.tags = []; d.data.cases.push(c); }
        for (const [key, hit] of more.index) if (!d.index.has(key)) d.index.set(key, { ...hit, i: hit.i + n });
      }
      return d;
    });
    return MORE;
  }
  // the lists of the other hand: what was loaded has to be loaded again
  function setHand(h) {
    if (h === hand) return false;
    hand = h;
    for (const o of [LOADED, PENDING]) for (const k of Object.keys(o)) delete o[k];
    MORE = null;
    return true;
  }

  return {
    loadOlsMore, adopt, setHand, costOf, CRITIQUE_MARGIN, FROM,
    stageOf, setsFor, restAfter, casesOf, suggestions, readSteps, stepLabel, caseLabel, critique, bodyOf, lastSlotAlgs, load, LOADED, STAGE_RANK,
    PREFS, setPrefs, caseId, orderedAlgs, lastSlotAllowed, stmOf,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LastLayer };
}
