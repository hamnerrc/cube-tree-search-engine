/**
 * Two-handed or one-handed: one switch for the whole site, kept per profile.
 * Pages put <span class="hand-switch"></span> in the header and listen with Hand.onChange.
 */
'use strict';

const Hand = (() => {
  const KEY = 'cubetree.hand';
  const HANDS = [['2h', '2H', 'Two-handed'], ['oh', 'OH', 'One-handed']];
  const listeners = [];
  const storeKey = () => (typeof profileKey === 'function' ? profileKey(KEY) : KEY);
  const store = () => (typeof siteStorage !== 'undefined' ? siteStorage : localStorage);
  let hand = null;
  // a profile that does only one of them has no switch
  const only = () => { const p = typeof cubeProfiles !== 'undefined' && cubeProfiles && cubeProfiles.active(), h = p && p.answers && p.answers.hands; return h === '2h' || h === 'oh' ? h : null; };
  function get() {
    if (only()) return only();
    if (hand) return hand;
    try { hand = store().getItem(storeKey()); } catch (e) { /* blocked */ }
    if (hand !== 'oh') hand = '2h';
    return hand;
  }
  // the hand that turns is not the one the lists and the searches are made for: the right one in OH, the left one in 2H
  function mirrored(h = get()) {
    const p = typeof cubeProfiles !== 'undefined' && cubeProfiles && cubeProfiles.active(), a = (p && p.answers) || {};
    return h === 'oh' ? a.ohHand === 'right' : !!a.leftHanded;
  }
  /** a question to the step engine as this hand has it (mirrored for the other one), and what turns its solutions back */
  function asked({ scramble, holds, views, rate, ...args }) {
    const other = mirrored(), M = a => (other ? AlgTools.mirrorAlg(a) : a);
    return { args: { ...args, hand: get(), scramble: M(scramble), ...(holds ? { holds: holds.map(M) } : {}), ...(views ? { views: views.map(v => v.map(M)) } : {}), ...(rate ? { rate: { ...rate, lead: M(rate.lead) } } : {}) }, back: l => l.map(x => ({ ...x, hold: M(x.hold), moves: M(x.moves), ...(x.rated ? { rated: { ...x.rated, rest: M(x.rated.rest) } } : {}) })) };
  }
  // the lists' name for the hand: '2h', 'oh', and '2hm', 'ohm' mirrored
  const key = () => get() + (mirrored() ? 'm' : '');
  // the switch was used on this profile, or an average for one hand is known: the simple page has it only then
  function used() { let kept = null; try { kept = store().getItem(storeKey()); } catch (e) { /* blocked */ } const p = typeof cubeProfiles !== 'undefined' && cubeProfiles && cubeProfiles.active(); return !!kept || get() === 'oh' || Number(p && p.answers && p.answers.speedOh) > 0; }
  // the profile's hands changed
  function refresh() { render(); listeners.forEach(f => f(get())); }
  function set(h) {
    if (h === get()) return;
    hand = h;
    try { store().setItem(storeKey(), h); } catch (e) { /* blocked */ }
    render();
    listeners.forEach(f => f(h));
  }
  function render() {
    document.querySelectorAll('.hand-switch').forEach((box) => {
      box.hidden = !!only();
      box.classList.toggle('in-use', used());
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'two-handed or one-handed');
      if (!box.children.length) {
        for (const [id, label, title] of HANDS) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip';
          b.textContent = label;
          b.title = title;
          b.dataset.hand = id;
          b.addEventListener('click', () => set(id));
          box.appendChild(b);
        }
      }
      [...box.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hand === get())));
    });
  }
  // changed in another tab
  function reread() {
    const was = get();
    hand = null;
    if (get() === was) return;
    render();
    listeners.forEach(f => f(hand));
  }
  window.addEventListener('storage', (e) => { if (store() === localStorage && e.key === storeKey() && e.newValue) reread(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
  return { get, set, mirrored, asked, key, refresh, reread, onChange: f => listeners.push(f) };
})();
