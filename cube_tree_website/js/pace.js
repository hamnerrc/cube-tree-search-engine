/**
 * Whose times are shown: the profile's own average, a speed picked in Options, or the fastest solver.
 * The time model gives the fastest solver's seconds; a slower solver's are in proportion. That solver turns CFOP, and nobody has shown the same pace with
 * another method: what belongs to one is counted slower, unless it is the solver's own (their average has it in it).
 */
'use strict';

const Pace = (() => {
  // average of the model's fastest solver, in seconds
  const FASTEST = { '2h': 4.53, oh: 7.9 };
  const CHOICES = [['own', 'Your average'], ['fastest', 'The fastest solver'], ...[5, 6, 8, 10, 12, 15, 20, 30].map(s => [String(s), `${s} s average`])];
  // Real time against the model's, next to pros with CFOP in the same year (research/tools/hands.js): Roux 1.19, ZZ 1.21; one-handed 1.10. Algs of sets with
  // hundreds of cases (research/tools/turn-rate.js, ZBLL): 1.10. Methods without a pro to measure (Mehta, Nautilus) count as Roux does.
  const SLOWER = { '2h': { other: 1.2, big: 1.1 }, oh: { other: 1.1, big: 1 } };
  const BIG = /^(zbll|zbll-m|2gll|1lll|ols|vls|hls)$/, OTHER = /^(cmll|eolr|ncll|l5e|l5ep|eole|6co|6cp|apdr|dcal|cdrll|jtle)$/;
  const ofSet = (id, h) => (BIG.test(id) ? SLOWER[h].big : OTHER.test(id) ? SLOWER[h].other : 1);
  // where algs of several sets fit the same cube: how much slower one of a set of hundreds is
  const among = (id, hand) => (BIG.test(id) ? SLOWER[(hand || '2h').slice(0, 2)].big : 1);
  const ofMethod = (id, h) => { const m = typeof methodById !== 'undefined' ? methodById(id) : null; return !m || m.name === 'CFOP' || m.id === 'LBL' ? 1 : SLOWER[h].other; };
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
  // of: { set, method } the time belongs to, where that matters
  function factor(hand, of) {
    const h = (hand || '2h').slice(0, 2), a = (profile() || {}).answers || {}, f = factorOf(chosen(), a, h); // ('2hm': the same pace)
    if (!of) return f;
    return f * Math.max(of.set ? ofSet(of.set, h) : 1, of.method ? ofMethod(of.method, h) : 1) / (chosen() === 'own' ? ofMethod((a.method || {})[h], h) : 1);
  }
  // is it known how fast this solver is, or are these the fastest solver's times
  const known = (hand) => { const v = chosen(); return v !== 'own' ? v !== 'fastest' : factorOf('own', (profile() || {}).answers, (hand || '2h').slice(0, 2)) > 1; };
  // whose times these are, in words: 'at your speed', 'at a 12 s average'
  function who(hand) {
    const v = chosen(), h = (hand || '2h').slice(0, 2);
    if (v !== 'own' && v !== 'fastest') return caption('pace.average', { s: v });
    return caption(v === 'own' && factorOf('own', (profile() || {}).answers, h) > 1 ? 'pace.own' : 'pace.fastest');
  }
  // a sentence with {who} in it, as nodes: those words open Options where the speed is chosen
  function words(key, vars, hand, link = true) {
    const [before, after = ''] = caption(key, { ...vars, who: '\u0000' }).split('\u0000'), can = link && !!profile() && typeof OptionsDrawer !== 'undefined', b = document.createElement(can ? 'button' : 'span');
    b.textContent = who(hand);
    if (can) { b.type = 'button'; b.className = 'link-btn whose'; b.title = caption('pace.title'); b.addEventListener('click', () => OptionsDrawer.open('pace', b)); }
    return [before, b, after];
  }
  // what a skill takes off a solve, for this hand and method: { xcross, two, six } (cross colors) in seconds of the fastest solver, at most; {}: not known
  let saved = null;
  async function skills(hand, method) {
    saved = saved || fetch('data/train/next.json?v=29978429').then(r => (r.ok ? r.json() : {})).catch(() => { saved = null; return {}; });
    const m = methodById(method), of = (await saved)[hand] || {};
    return (m && of[m.name === 'ZZ' ? 'ZZ-OCLL' : m.name]) || {};
  }
  return { skills, among, factor, factorOf, FASTEST, CHOICES, chosen, known, who, words, refresh: () => listeners.forEach(f => f()), onChange: f => listeners.push(f), text: (s, hand, of) => `${(s * factor(hand, of)).toFixed(2)} s` };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Pace };
