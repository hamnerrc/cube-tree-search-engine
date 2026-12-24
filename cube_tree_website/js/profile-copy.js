/**
 * A profile on another device: as a link or a file with everything kept for it (settings, algs and their marks, solves, drills, steps trained),
 * and two copies of one profile put together. Bundles are those of profile.js.
 */
'use strict';

const ProfileCopy = (() => {
  const T = typeof SolveShare !== 'undefined' ? { SolveShare } : require('./solve-share.js');
  const MARK = '#profile=', SIZE = 40e6;
  const read = (b, k, none) => { try { return JSON.parse((b.data || {})[k]) || none; } catch (e) { return none; } };

  const pack = async bundle => MARK + await T.SolveShare.squeeze(bundle);
  /** the bundle in a link, a file or a code, also one from before; null: none in it */
  async function unpack(text) {
    const t = String(text || '').trim(), at = t.indexOf(MARK), code = (at < 0 ? t : t.slice(at + MARK.length)).replace(/\s+/g, '');
    if (!code) return null;
    let b = null;
    try { b = await T.SolveShare.open(code, SIZE); } catch (e) { b = null; }
    if (!b || !b.profile) { try { b = JSON.parse(decodeURIComponent(escape(atob(code)))); } catch (e) { b = null; } }
    return b && b.profile && typeof b.profile === 'object' ? b : null;
  }
  const is = hash => String(hash || '').startsWith(MARK);

  // when a copy was last changed at all
  const lastOf = b => Math.max(0, ...Object.values(b.profile.at || {}), ...read(b, 'cubetree.history', []).map(x => x.m || x.t || 0), ...(read(b, 'cubetree.drill', {}).reps || []).slice(-1).map(r => r[0]));
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

  /** two copies of a profile as one: { bundle, changes }. What was changed last counts, setting by setting and case by case; solves, drills and
   *  trained steps of both are kept, except the solves deleted since. changes: what is new for `here`. */
  function merge(here, there) {
    const a = here.profile, b = there.profile, atA = a.at || {}, atB = b.at || {}, newer = lastOf(there) > lastOf(here), at = { ...atA }, changes = { settings: 0, algs: 0, solves: 0, gone: 0, reps: 0, steps: 0 };
    for (const k of Object.keys(atB)) at[k] = Math.max(at[k] || 0, atB[k]);
    // which copy a thing is taken from: the one that changed it last; if neither says when, the one that has it, then the one used last
    const theirs = (key, x, y) => ((atA[key] || 0) !== (atB[key] || 0) ? (atB[key] || 0) > (atA[key] || 0) : x === undefined ? y !== undefined : y !== undefined && newer);
    const out = { ...a, at };
    for (const part of ['answers', 'prefs']) {
      const x = a[part] || {}, y = b[part] || {}; out[part] = {};
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const v = theirs(`${part}.${k}`, x[k], y[k]) ? y[k] : x[k]; if (v !== undefined) out[part][k] = v; if (!same(v, x[k])) changes.settings++; }
    }
    if (theirs('name', a.name, b.name) && atB.name) out.name = b.name;
    out.onboarded = !!(a.onboarded || b.onboarded);
    const FIELDS = ['main', 'known', 'learning', 'perAlg', 'own'], x = a.algs || {}, y = b.algs || {}, of = (s, c) => { const o = {}; for (const f of FIELDS) if (s[f] && s[f][c] !== undefined) o[f] = s[f][c]; return Object.keys(o).length ? o : undefined; };
    out.algs = Object.fromEntries(FIELDS.map(f => [f, {}]));
    for (const c of new Set(FIELDS.flatMap(f => [...Object.keys(x[f] || {}), ...Object.keys(y[f] || {})]))) {
      const p = of(x, c), q = of(y, c), key = `alg:${c}`, v = { ...(theirs(key, p, q) ? q : p) };
      // (algs typed in by the solver are not lost when it is not known which came last)
      if (!(atA[key] && atB[key]) && p && q && (p.own || q.own)) v.own = [...(p.own || []), ...(q.own || []).filter(o => !(p.own || []).some(z => z.alg === o.alg))];
      for (const f of FIELDS) if (v[f] !== undefined) out.algs[f][c] = v[f];
      if (!same(of(out.algs, c), p)) changes.algs++;
    }
    const data = { ...here.data };
    // solves: one for each scramble
    const gone = { ...read(here, 'cubetree.gone', {}) }; for (const [s, t] of Object.entries(read(there, 'cubetree.gone', {}))) gone[s] = Math.max(gone[s] || 0, t);
    const when = s => s.m || s.t || 0, mine = new Map(read(here, 'cubetree.history', []).map(s => [s.scramble, s])), all = new Map(mine);
    for (const s of read(there, 'cubetree.history', [])) if (s && s.scramble && (!all.has(s.scramble) || when(s) > when(all.get(s.scramble)))) all.set(s.scramble, s);
    const list = [...all.values()].filter(s => !(gone[s.scramble] > when(s))).sort((p, q) => (q.t || 0) - (p.t || 0));
    changes.solves = list.filter(s => !same(s, mine.get(s.scramble))).length; changes.gone = [...mine.keys()].filter(s => !list.some(z => z.scramble === s)).length;
    if (list.length || mine.size) data['cubetree.history'] = JSON.stringify(list);
    if (Object.keys(gone).length) data['cubetree.gone'] = JSON.stringify(gone);
    // drills: every repetition once; the memory of a case is that of the copy it was done on last
    const dA = read(here, 'cubetree.drill', null), dB = read(there, 'cubetree.drill', null);
    if (dA && dB) {
      const key = r => r.slice(0, 4).join('|'), have = new Set((dA.reps || []).map(key)), more = (dB.reps || []).filter(r => !have.has(key(r))), reps = [...(dA.reps || []), ...more].sort((p, q) => p[0] - q[0]);
      changes.reps = more.length;
      const last = (d) => { const m = new Map(); for (const r of d.reps || []) m.set(`${['look', 'auf'].includes(r[3]) ? r[3] : r[2]}|${r[1]}`, r[0]); return m; }, lA = last(dA), lB = last(dB), stats = {}, nA = (dA.prefs || {}).count || 0, nB = (dB.prefs || {}).count || 0, n = Math.max(nA, nB);
      for (const h of new Set([...Object.keys(dA.stats || {}), ...Object.keys(dB.stats || {})])) {
        const p = (dA.stats || {})[h] || {}, q = (dB.stats || {})[h] || {}; stats[h] = {};
        for (const c of new Set([...Object.keys(p), ...Object.keys(q)])) {
          const take = !p[c] ? 1 : !q[c] ? 0 : (lB.get(`${h}|${c}`) || 0) > (lA.get(`${h}|${c}`) || 0) ? 1 : 0, s = take ? q[c] : p[c];
          stats[h][c] = s.back ? { ...s, back: s.back - (take ? nB : nA) + n } : s;      // (counted in repetitions)
        }
      }
      const mixed = JSON.parse(JSON.stringify(dA.mixed || {})); for (const [c, m] of Object.entries(dB.mixed || {})) for (const [d, k] of Object.entries(m)) (mixed[c] = mixed[c] || {})[d] = Math.max(mixed[c][d] || 0, k);
      data['cubetree.drill'] = JSON.stringify({ ...dA, reps: reps.slice(-8000), stats, mixed, prefs: { ...dB.prefs, ...dA.prefs, count: n } });
    } else if (dB) { data['cubetree.drill'] = there.data['cubetree.drill']; changes.reps = (dB.reps || []).length; }
    // steps trained
    const tA = read(here, 'cubetree.train', null), tB = read(there, 'cubetree.train', null);
    if (tA && tB) {
      const key = s => [s.t, s.step, s.hand].join('|'), had = new Map((tA.steps || []).map(s => [key(s), s])), both = new Map(had);
      for (const s of tB.steps || []) if (!both.has(key(s)) || newer) both.set(key(s), s);
      const steps = [...both.values()].sort((p, q) => (p.t || 0) - (q.t || 0)); changes.steps = steps.filter(s => !same(s, had.get(key(s)))).length;
      data['cubetree.train'] = JSON.stringify({ ...tA, steps, prefs: { ...tB.prefs, ...tA.prefs } });
    }
    else if (tB) { data['cubetree.train'] = there.data['cubetree.train']; changes.steps = (tB.steps || []).length; }
    for (const [k, v] of Object.entries(there.data || {})) if (data[k] === undefined) data[k] = v;
    return { bundle: { v: here.v, saved: Date.now(), profile: out, data }, changes };
  }
  /** what is in a copy: { algs: cases with a mark, a star or an own alg, solves, reps, steps } */
  function holds(b) {
    const a = b.profile.algs || {};
    return { algs: new Set(['main', 'known', 'learning', 'own'].flatMap(f => Object.keys(a[f] || {}))).size, solves: read(b, 'cubetree.history', []).length, reps: (read(b, 'cubetree.drill', {}).reps || []).length, steps: (read(b, 'cubetree.train', {}).steps || []).length };
  }
  return { pack, unpack, is, merge, holds, lastOf, MARK };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { ProfileCopy };
