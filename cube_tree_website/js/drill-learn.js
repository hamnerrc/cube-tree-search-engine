/**
 * Learning groups of algs from start to finish: a few new cases a day, in an order that helps, and none while too many of the last ones are shaky.
 * A case is new until its alg was met in the drill (drill.js, `meet`). Used by Algs (drill-algs.js); nothing on screen here.
 */
'use strict';

const DrillLearn = (() => {
  const DAILY = [2, 5, 10, 0 /* all */], USUAL = 5, SHAKY = 6;
  const midnight = now => new Date(now).setHours(0, 0, 0, 0), mean = l => l.reduce((n, x) => n + x, 0) / l.length;
  /** the group that saves the most first and to its end, in it the cases by what they save, each with its mirror after it. cases: [{ id, set, group, chance, should, pair: the mirror's id }] */
  function order(cases) {
    const worth = x => x.chance * x.should, groups = new Map(), out = [];
    for (const x of cases) { const k = `${x.set}/${x.group}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
    const l = [...groups.values()].map(g => g.sort((a, b) => worth(b) - worth(a))).sort((a, b) => mean(b.map(worth)) - mean(a.map(worth))), left = new Map(cases.map(x => [x.id, x]));
    for (const x of l.flat()) { if (!left.delete(x.id)) continue; out.push(x); const y = left.get(x.pair); if (y) { left.delete(y.id); out.push(y); } }
    return out;
  }
  /** met, and not yet right twice running */
  const shaky = s => !!s && !(s.oks.length > 1 && s.oks.slice(-2).every(Boolean));
  /**
   * cases: the chosen ones; isNew(case); stats: { id: memory }; daily: new ones a day, 0: no limit.
   * { waiting: ids that do not come now, new: how many are left, today: of them today, met: met today, days: how many more after today }
   */
  function plan({ cases, isNew, stats, daily, now }) {
    const fresh = order(cases.filter(isNew)), since = midnight(now), met = cases.filter(x => stats[x.id] && stats[x.id].met >= since).length, weak = cases.filter(x => x.mark === 'learning' && !isNew(x) && shaky(stats[x.id])).length;
    const today = daily ? Math.min(fresh.length, Math.max(0, daily - met)) : fresh.length, others = cases.length > fresh.length;
    // (with nothing else to ask, one comes in any case)
    const come = Math.max(Math.min(today, Math.max(0, SHAKY - weak)), others || !fresh.length ? 0 : 1);
    return { waiting: new Set(fresh.slice(come).map(x => x.id)), next: fresh.length ? fresh[0].id : '', new: fresh.length, today, met, days: daily ? Math.ceil((fresh.length - today) / daily) : 0 };
  }
  return { DAILY, USUAL, SHAKY, order, plan, shaky };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { DrillLearn };
