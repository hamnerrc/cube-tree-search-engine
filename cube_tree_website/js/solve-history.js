/** Every solve written on the Solve page, newest first: { t, scramble, text, hand, method (if it was chosen for this solve) }. Kept per profile in this browser. */
'use strict';

const SolveHistory = (() => {
  const KEY = 'cubetree.history', MAX = 2000;
  function open(storage, key = KEY) {
    const read = () => { try { const l = JSON.parse(storage.getItem(key) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
    const write = (l) => { for (let n = Math.min(l.length, MAX); n > 0 || !l.length; n = n >> 1) { try { storage.setItem(key, JSON.stringify(l.slice(0, n))); return; } catch (e) { if (!n) return; } } };
    return {
      list: read,
      // one entry per scramble: writing on changes it, without moving it
      save(scramble, text, hand, t = Date.now(), method = '') {
        const l = read(), at = l.findIndex(x => x.scramble === scramble), clean = text.trim(), as = method ? { method } : {};
        if (!scramble || (at < 0 && !clean)) return;
        if (at >= 0) { if (l[at].text === clean) return; if (clean) l[at] = { ...l[at], text: clean, hand, ...as }; else l.splice(at, 1); } else l.unshift({ t, scramble, text: clean, hand, ...as });
        write(l);
      },
      remove(scramble) { write(read().filter(x => x.scramble !== scramble)); },
    };
  }
  // the moves of a written solve, comments left out
  const moves = text => text.split('\n').map(l => l.replace(/\/\/.*$/, '').trim()).filter(Boolean).join(' ');
  return { KEY, open, moves };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveHistory };
