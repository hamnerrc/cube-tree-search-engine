/**
 * The screen stays on during a drill, an inspection, a scramble: hands are on the cube, not on the screen.
 *   Awake.on(): from now on; every press or key counts as being there, five minutes without one let the screen go dark as usual.
 *   Awake.off(): the drill is over. A browser takes the lock away while the page is hidden: it is asked for again after that.
 */
'use strict';

const Awake = (() => {
  const IDLE = 5 * 60e3;
  function create({ nav, doc, now = () => Date.now(), later = setTimeout, never = clearTimeout }) {
    let wanted = false, lock = null, asking = false, until = 0, timer = null;
    const may = () => wanted && now() < until && doc.visibilityState === 'visible';
    async function hold() {
      if (lock || asking || !may() || !nav.wakeLock) return;
      asking = true;
      try {
        const l = await nav.wakeLock.request('screen');
        l.addEventListener('release', () => { if (lock === l) lock = null; });
        if (may()) lock = l; else l.release().catch(() => null);
      } catch (e) { /* not allowed now (low battery): the next press asks again */ }
      asking = false;
    }
    const drop = () => { never(timer); timer = null; const l = lock; lock = null; if (l) l.release().catch(() => null); };
    function check() { timer = null; if (!wanted) return; if (now() >= until) drop(); else timer = later(check, until - now()); }
    function here() { if (!wanted) return; until = now() + IDLE; if (!timer) timer = later(check, IDLE); hold(); }
    doc.addEventListener('visibilitychange', hold);
    for (const e of ['pointerdown', 'keydown']) doc.addEventListener(e, here, { passive: true, capture: true });
    return { on() { wanted = true; here(); }, off() { wanted = false; drop(); }, held: () => !!lock };
  }
  return { create, ...(typeof document !== 'undefined' && typeof navigator !== 'undefined' ? create({ nav: navigator, doc: document }) : {}) };
})();
if (typeof module !== 'undefined') module.exports = { Awake };
