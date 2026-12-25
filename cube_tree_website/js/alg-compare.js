/**
 * Two algs of a case side by side, in place of the list of algs: a bar for the time of every move, what each has more of, and how sure the difference is.
 */
'use strict';

const AlgCompare = (() => {
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const split = alg => alg.split(' ').filter(Boolean), kind = t => (/^[xyz]/.test(t) ? 'turn' : /^[MES]/.test(t) ? 'slice' : 'move');
  /** alg: its moves; seconds: the time shown for it; hand: '2h', 'oh', with an m for the other one. { bars: [{ t, s, kind, half, grip }], turns, regrips, rotations, halves, slices }; null without the model */
  function of(alg, seconds, hand) {
    const toks = split(alg), T = Rhythm.turns([{ moves: alg, seconds }], hand); if (!T) return null;
    // (a regrip is only known for two hands; the marks before the first turn are how the cube is taken up)
    const l = hand.startsWith('oh') ? null : TimeModel.marks(hand[2] === 'm' ? AlgTools.mirrorAlg(alg) : alg), first = toks.findIndex(t => kind(t) !== 'turn');
    const bars = toks.map((t, i) => ({ t, s: T[i].ms / 1000, kind: kind(t), half: /2/.test(t), grip: !!(l && i > first && l[i] && l[i].length && kind(toks[i - 1]) !== 'turn') }));
    const n = f => bars.filter(f).length;
    return { bars, turns: n(b => b.kind !== 'turn'), regrips: l ? n(b => b.grip) : -1, rotations: n(b => b.kind === 'turn'), halves: n(b => b.half && b.kind !== 'turn'), slices: n(b => b.kind === 'slice') };
  }
  const counts = x => ['turns', 'regrips', 'rotations', 'halves', 'slices'].filter(k => x[k] > 0 || (k === 'regrips' && !x[k])).map(k => caption(`algs.compare.${k}${x[k] === 1 ? '.one' : ''}`, { n: x[k] })).join(', ');
  // the chance that the first is the faster one; null where it is not known
  function sure(a, b, hand) { const p = Confidence.chances([a.cs / 100, b.cs / 100], hand.slice(0, 2)); return p && p[0]; }
  /** two: the algs as the list has them; o: { hand, seconds(a), secs(a), mains, choose(alg), back(), other(k): choose another in place of the k-th, race: where both are timed on a cube } */
  function view(two, o) {
    const box = el('div', 'alg-compare'), S = two.map(o.seconds), X = two.map((a, k) => of(a.alg, S[k], o.hand)), most = Math.max(...X.flatMap(x => (x ? x.bars.map(b => b.s) : [0]))), long = Math.max(...two.map(a => split(a.alg).length));
    const back = el('button', 'btn', caption('algs.compare.back')); back.type = 'button'; back.addEventListener('click', o.back);
    const p = sure(two[0], two[1], o.hand), d = Math.abs(S[0] - S[1]), quick = S[0] <= S[1] ? 0 : 1;
    box.append(back);
    two.forEach((a, k) => {
      const part = box.appendChild(el('section', 'compare-alg')), head = part.appendChild(el('div', 'compare-head'));
      head.append(el('span', 'alg', [a.pre && `(${a.pre})`, a.alg].filter(Boolean).join(' ')), el('span', 'time', o.secs(a)));
      if (X[k]) {
        const row = part.appendChild(el('div', 'compare-bars')); row.style.setProperty('--n', long);
        for (const b of X[k].bars) {
          const c = row.appendChild(el('span', `bar ${b.kind}${b.grip ? ' grip' : ''}`)), h = c.appendChild(el('i')); h.style.height = `${Math.max(3, Math.round(56 * b.s / most))}px`; c.append(el('span', 'tok', b.t));
          c.title = caption(b.grip ? 'algs.compare.bar.grip' : 'algs.compare.bar', { t: b.t, s: b.s.toFixed(2) });
        }
        part.append(el('p', 'dim', counts(X[k])));
      }
      const foot = part.appendChild(el('div', 'compare-foot')), main = o.mains.includes(a.alg), star = foot.appendChild(el('button', 'btn', caption(main ? 'algs.compare.is' : 'algs.compare.choose'))), swap = foot.appendChild(el('button', 'btn quiet', caption('algs.compare.other')));
      star.type = swap.type = 'button'; star.disabled = main; star.addEventListener('click', () => o.choose(a.alg)); swap.addEventListener('click', () => o.other(k));
    });
    box.append(el('p', 'compare-says', d < 0.005 ? caption('algs.compare.same') : p === null ? caption('algs.compare.faster', { n: quick + 1, d: d.toFixed(2) }) : caption('algs.compare.sure', { n: quick + 1, d: d.toFixed(2), p: Math.round(100 * (quick ? 1 - p : p)) })));
    if (o.race) { const a = box.appendChild(el('a', 'btn compare-race', caption('algs.compare.race'))); a.href = o.race; a.title = caption('algs.compare.race.title'); }
    if (X.some(x => x && x.bars.some(b => b.grip))) box.append(el('p', 'dim compare-key', caption('algs.compare.key')));
    return box;
  }
  return { of, view, sure };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { AlgCompare };
