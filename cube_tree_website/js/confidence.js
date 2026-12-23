/**
 * How sure it is that an alg is really the fastest of its case. The time model is off by about SIGMA seconds for an alg, one way or the other
 * (measured against the times of real two-handed solves, at the fastest solver's pace). One-handed there are too few solves to say.
 */
'use strict';

const Confidence = (() => {
  const SIGMA = { '2h': 0.066 };
  // the share of a normal distribution below x
  const below = (x) => {
    const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return (1 + (x < 0 ? -y : y)) / 2;
  };
  /** seconds: the time of each different alg, at the fastest solver's pace. The chance of each to be the fastest (together 1), or null */
  function chances(seconds, hand = '2h') {
    const s = SIGMA[hand];
    if (!s || !seconds.length) return null;
    return seconds.map((t, k) => {
      let sum = 0, all = 0;
      for (let z = -5; z <= 5.001; z += 0.1) {
        const w = Math.exp(-z * z / 2);
        let p = w;
        for (let j = 0; j < seconds.length && p > 1e-9; j++) if (j !== k) p *= below((seconds[j] - t) / s - z);
        sum += p; all += w;
      }
      return sum / all;
    });
  }
  return { chances, SIGMA };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Confidence };
