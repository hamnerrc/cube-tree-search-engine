/**
 * Whose times are shown: the profile's own average, a speed picked in Options, or the fastest solver.
 * The time model gives the fastest solver's seconds; a slower solver's are in proportion.
 */
'use strict';

const Pace = (() => {
  // average of the model's fastest solver, in seconds
  const FASTEST = { '2h': 4.53, oh: 7.9 };
  const CHOICES = [['own', 'My average'], ['fastest', 'The fastest solver'], ...[5, 6, 8, 10, 12, 15, 20, 30].map(s => [String(s), `${s} s average`])];
  const listeners = [];
  const profile = () => (typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null);
  const chosen = () => { const p = profile(), v = String((p && p.prefs && p.prefs.pace) || 'own'); return CHOICES.some(c => c[0] === v) ? v : 'own'; };
  function factorOf(choice, answers, hand) {
    if (choice === 'fastest') return 1;
    if (choice !== 'own') return Math.max(1, Number(choice) / FASTEST[hand]);
    const a = answers || {}, oh = hand === 'oh' && Number(a.speedOh) > 0;
    const t = Number(oh ? a.speedOh : a.speed);
    return t > 0 ? Math.max(1, t / FASTEST[oh ? 'oh' : '2h']) : 1;
  }
  const factor = hand => factorOf(chosen(), (profile() || {}).answers, (hand || '2h').slice(0, 2)); // ('2hm': the same pace)
  function set(v) {
    const p = profile();
    if (p) cubeProfiles.update(p.id, { prefs: { pace: v } });
    bind();
    listeners.forEach(f => f());
  }
  function bind() {
    document.querySelectorAll('select.pace-select').forEach((s) => {
      if (!s.options.length) {
        for (const [v, name] of CHOICES) s.add(new Option(name, v));
        s.addEventListener('change', () => set(s.value));
      }
      s.value = chosen();
    });
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind(); }
  return { factor, factorOf, FASTEST, onChange: f => listeners.push(f), text: (s, hand) => `${(s * factor(hand)).toFixed(2)} s` };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Pace };
