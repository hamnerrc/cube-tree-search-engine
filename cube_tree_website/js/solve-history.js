/**
 * Every solve written on the Solve page, newest first: { t, scramble, text, hand, method (if it was chosen for this solve), title, result (seconds), other: a second way, who: solved it if not the owner, m: changed since }.
 * Kept per profile in this browser, by records.js where there is a larger store; else here, as one list.
 */
'use strict';

const SolveHistory = (() => {
  const KEY = 'cubetree.history', MAX = 2000, BEST = 'Best';
  const B = typeof BigStore !== 'undefined' ? BigStore : require('./big-store.js').BigStore, here = () => (typeof Records !== 'undefined' ? Records.here : null);
  function open(storage, key = KEY) {
    const large = here() && here().solves(storage, key);
    if (large) return large;
    const dropped = () => { if (here()) here().lost('store.oldest'); };
    const read = () => { try { const l = JSON.parse(storage.getItem(key) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
    const write = (l) => { for (let n = Math.min(l.length, MAX); n > 0 || !l.length; n = n >> 1) { try { storage.setItem(key, JSON.stringify(l.slice(0, n))); if (n < l.length) dropped(); return; } catch (e) { if (!n) break; } } dropped(); };
    // the solves deleted, so that an older copy of the profile does not bring them back: { scramble: when }
    const goneKey = key.startsWith(KEY) ? `cubetree.gone${key.slice(KEY.length)}` : `${key}.gone`, gone = () => { try { return JSON.parse(storage.getItem(goneKey) || '{}') || {}; } catch (e) { return {}; } };
    const forget = (scramble) => { const was = read().find(x => x.scramble === scramble); try { storage.setItem(goneKey, JSON.stringify(Object.fromEntries([...Object.entries(gone()).filter(([s]) => s !== scramble), [scramble, Math.max(Date.now(), B.when(was) + 1)]].slice(-500)))); } catch (e) { /* full */ } };
    return {
      list: read,
      gone,
      // one entry per scramble: writing on changes it, without moving it
      save(scramble, text, hand, t = Date.now(), method = '', { title = '', result = 0, other, film, who } = {}) {
        const l = read(), at = l.findIndex(x => x.scramble === scramble), was = l[at] || null, now = B.edit(was, { text, hand, t, method, title, result, other, film, who }, scramble);
        if (!scramble || now === was) return;
        if (!was) l.unshift(now); else if (now) l[at] = now; else { forget(scramble); l.splice(at, 1); }
        write(l);
      },
      // the solves of a shared link
      fill(list) { write(list); },
      // one that was deleted, back at its time
      restore(x) { const l = read(), i = l.findIndex(y => (y.t || 0) < (x.t || 0)), s = B.edit(null, { ...x, t: Math.max(Date.now(), (gone()[x.scramble] || 0) + 1), first: x.t }, x.scramble); if (!s || l.some(y => y.scramble === x.scramble)) return; l.splice(i < 0 ? l.length : i, 0, s); write(l); },
      remove(scramble) { forget(scramble); write(read().filter(x => x.scramble !== scramble)); },
    };
  }
  // the moves of a written solve, comments left out
  const moves = text => text.split('\n').map(l => l.replace(/\/\/.*$/, '').replace(/[().…]+/g, ' ').trim()).filter(Boolean).join(' ');
  // solves the site worked out (solve-batch.js), not somebody's own
  const computed = x => String(x.group || '').startsWith(`${BEST} `);
  // the solver's own, by hands that are known: what counts in an average. who: 'other' somebody else's, '?' not said yet
  const own = x => !computed(x) && !x.who && !(x.film && x.film.hands === '?');
  return { KEY, BEST, open, moves, computed, own };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolveHistory };
