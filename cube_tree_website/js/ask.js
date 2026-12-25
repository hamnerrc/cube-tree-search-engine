/**
 * A step of a solve as a question for someone else: the position before it and how it was solved, in a link to Steps on the Trainer.
 * The way it was solved is shown after the answer. Nothing goes to a server (solve-share.js).
 */
'use strict';

const Ask = (() => {
  const MARK = '#ask/', isMoves = (s, most) => typeof s === 'string' && s.length <= most && /^([URFDLBMESurfdlbxyz]w?[23]?'?( |$))*$/.test(s);
  /** x: { scramble, hold: the turn of the cube after it, hand, method, label: what the step is called, moves } */
  const pack = async x => MARK + await SolveShare.squeeze([x.scramble, x.hold || '', /^oh/.test(x.hand) ? 1 : 0, x.method || '', String(x.label || '').slice(0, 40), x.moves]);
  /** what a link holds, or null */
  async function read(code) {
    let x = null; try { x = await SolveShare.open(code, 8000); } catch (e) { return null; }
    if (!Array.isArray(x) || !isMoves(x[0], 400) || !isMoves(x[1], 12) || !isMoves(x[5], 400) || !x[5] || !x[0]) return null;
    return { scramble: x[0], hold: x[1], hand: x[2] ? 'oh' : '2h', method: String(x[3] || '').slice(0, 40), label: String(x[4] || '').slice(0, 40), moves: x[5] };
  }
  return { MARK, pack, read };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Ask };
