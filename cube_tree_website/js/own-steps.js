/**
 * Steps out of one's own solves that cost clearly more than the best way: kept by Review on Reconstruct, asked again in Steps on the Trainer after some days, later and later while they
 * go well. One list for a profile: [{ scramble, hold, hand, method, label, moves: how it was solved (ask.js), lost: seconds, stage, due }].
 */
'use strict';

const OwnSteps = (() => {
  const DAY = 864e5, GAPS = [2, 6, 16, 40], LEAST = 0.3, WELL = 0.1, MOST = 100;
  const key = x => `${/^oh/.test(x.hand) ? 'oh' : '2h'}|${x.scramble}|${x.hold || ''}`, get = log => log.pref('own') || [];
  /** x: a question (SolveLines.question) with lost; soon: due at once; first: due at once when it is new. Is it new? */
  function add(log, x, { now = Date.now(), soon = false, first = false } = {}) {
    const l = get(log), at = l.findIndex(y => key(y) === key(x)), e = { ...x, hand: /^oh/.test(x.hand) ? 'oh' : '2h', lost: Math.round(x.lost * 100) / 100, stage: 0, due: soon || first ? now : now + GAPS[0] * DAY };
    if (at >= 0) { if (soon && l[at].due > now) log.pref('own', l.map((y, i) => (i === at ? { ...y, due: now } : y))); return false; }
    log.pref('own', [...l, e].sort((a, b) => b.lost - a.lost).slice(0, MOST));
    return true;
  }
  const of = (log, hand) => get(log).filter(x => x.hand === hand);
  /** those that are due, the dearest first */
  const due = (log, hand, now = Date.now()) => of(log, hand).filter(x => x.due <= now).sort((a, b) => b.lost - a.lost);
  /** x: the entry as it was when it was asked; lost: seconds behind the best this time, null: not said. After the last gap it is learned and leaves the list */
  function answered(log, x, lost, now = Date.now()) {
    const stage = lost === null ? x.stage : lost < WELL ? x.stage + 1 : 0, rest = get(log).filter(y => key(y) !== key(x));
    log.pref('own', stage >= GAPS.length ? rest : [...rest, { ...x, stage, due: now + GAPS[stage] * DAY }]);
  }
  /** two lists as one, for a copied profile: of each step the one that is further on */
  function merge(a = [], b = []) { const m = new Map(); for (const x of [...a, ...b]) { const y = m.get(key(x)); if (!y || x.due > y.due) m.set(key(x), x); } return [...m.values()].sort((p, q) => q.lost - p.lost).slice(0, MOST); }
  return { LEAST, GAPS, DAY, key, add, of, due, answered, merge };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { OwnSteps };
