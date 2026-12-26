/**
 * Options, the same drawer on every page: behind the button in the header, at #settings, and behind the words that say whose times are shown.
 * Its markup is made here when it is first needed. What is chosen goes through options.js, which tells the page.
 */
'use strict';

const OptionsDrawer = (() => {
  if (typeof document === 'undefined') return null;
  const $ = id => document.getElementById(id), t = (key, vars) => caption(`settings.${key}`, vars);
  const PARTS = [['display', 'Display'], ['steps', 'Steps'], ['hands', 'Hands'], ['ll', 'Last layer']];
  const ANIM_SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 0]; // 0: straight to the end
  const LAST_SLOT = [['zbls', 'ZBLS'], ['wv', 'WV', 'winter variation', "R U' R'"], ['sv', 'SV', 'summer variation', "R U R'"], ['vls', 'VLS'], ['hls', 'HLS'], ['ols', 'Full OLS']];
  // where a word on the page leads: [the part, the control]
  const PLACES = { pace: ['display', 'pace-select'] };

  // ---- the markup
  const field = (name, control, desc = '') => `<label class="field"><span class="name">${name}</span>${control}${desc && `<span class="desc">${desc}</span>`}</label>`;
  // two to four values stand side by side (segmented.js)
  const choice = (id, label, values, seg = true) => `<select class="select"${seg ? ' data-seg' : ''} id="${id}" aria-label="${label}">${values.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>`;
  const box = (value, name) => `<label class="check"><input type="checkbox" value="${value}"> ${name}</label>`;
  const opt = (input, name, desc) => `<label class="check opt"><input type="checkbox" ${input}><span class="name">${name}</span><span class="desc">${desc}</span></label>`;
  const PAGES = {
    display: () => field('Language', choice('lang-select', 'language', Lang.CHOICES))
      + field('Theme', choice('theme-select', 'theme', [['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as the computer']]))
      + field('Detail', choice('look-select', 'detail', [['auto', 'By your average'], ['simple', 'Simple'], ['full', 'Full']]), t('detail'))
      + field('Speed', choice('pace-select', 'whose times are shown', Pace.CHOICES, false), t('speed'))
      + field('Move count', choice('metric-select', 'move count', [['stm', 'STM'], ['htm', 'HTM'], ['etm', 'ETM']]))
      + field('Stickers', choice('stickers-select', 'stickers', [['usual', 'Usual'], ['blind', 'Color-blind']]))
      + field('Cube', choice('plastic-select', 'cube', [['black', 'Black'], ['white', 'White'], ['stickerless', 'Stickerless']]))
      + field('Animation speed <output id="anim-readout"></output>', `<input type="range" class="slider" id="anim-speed" min="0" max="${ANIM_SPEEDS.length - 1}" step="1" aria-label="animation speed">`)
      + opt('id="next-arrow"', 'Arrow for the next turn', t('arrow'))
      + opt('id="scramble-tricks"', 'Fingertricks of scrambles', t('tricks'))
      + opt('id="ghost-text"', 'Suggestion in the solution box', t('ghost'))
      + `<details class="fold" id="step-names"><summary><span class="name">Step names</span></summary><p class="hint">${t('names.hint')}</p><div class="row"></div></details>`,
    steps: () => `<div class="field"><span class="name">Cross colors</span><div class="row" id="colors-group" role="group" aria-label="cross colors">${['White', 'Yellow', 'Green', 'Blue', 'Red', 'Orange'].map(c => box(c.toLowerCase(), c)).join('')}</div><span class="desc" id="colors-worth" hidden></span></div>`
      + `<div class="field"><span class="name">First step can also be</span><div class="row" data-group="advanced" role="group" aria-label="first steps">${['XCross', 'XXCross', 'XXXCross'].map(c => box(c.toLowerCase(), c)).join('')}</div></div>`
      + opt('id="cancel"', 'Cancel moves between steps', t('cancel'))
      + opt('id="familiar"', 'A familiar suggestion', t('familiar'))
      + opt('id="multislot"', 'Multislot', t('multislot'))
      + `<div data-group="advanced">${opt('value="full_pseudo"', 'Pseudo F2L', t('pseudo'))}</div>`
      + `<div class="under" id="simple-pseudo-wrap">${opt('id="simple-pseudo"', 'Simple pseudo only', t('pseudo.simple'))}</div>`
      + `<details class="fold" id="last-slot"><summary><span class="name">Last slot</span> <span class="fold-now" id="last-slot-now"></span></summary><p class="hint">${t('ls.intro')} ${t('ls.rule')}</p>${LAST_SLOT.map(([id, name, long, moves]) => opt(`id="ls-${id}"`, name + (long ? ` <span class="acr">${long}</span>` : ''), t(`ls.${id}`, { moves: `<span class="moves">${moves}</span>` }))).join('')}</details>`,
    hands: () => `<label class="check opt" id="left-handed-row"><input type="checkbox" id="left-handed"><span class="name">Left-handed</span><span class="desc">${t('left')}</span></label>`
      + `<label class="field" id="oh-hand-row"><span class="name">One-handed with the</span>${choice('oh-hand', 'one-handed with the', [['left', 'Left hand'], ['right', 'Right hand']])}</label>`
      + `<div class="field"><span class="name">Moves to avoid</span><div class="row" id="never-moves" role="group" aria-label="moves to avoid">${Moves.TYPES.map(([id, , name]) => box(id, name)).join('')}</div></div>`
      + field('M moves', choice('avoid-m', 'M moves', [['rank', 'Allow'], ['avoid', 'Avoid']]))
      + opt('id="move-pad"', 'Keys for moves', t('pad')) + (typeof MovePad === 'undefined' ? '' : '<details class="fold" id="pad-keys"><summary><span class="name">Which key is which</span></summary></details>')
      + (typeof Hands === 'undefined' ? '' : `<div class="field" id="measure-hands"><span class="name">Measured hands</span><div class="row"><label class="check"><input type="checkbox" id="measured-on"> Times of these hands</label><a class="btn" href="train.html#hands">Measure</a></div><span class="desc">${t('measured')}</span></div>`),
    ll: () => `<p class="hint">${t('ll.intro')}</p>${[['coll', 'COLL'], ['zbll', 'ZBLL'], ['1lll', '1LLL']].map(([id, name]) => opt(`id="ll-${id}"`, name, t(`ll.${id}`))).join('')}`,
  };

  let dialog = null, from = null;
  const tabs = () => [...dialog.querySelectorAll('[role=tab]')];
  function build() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.className = 'popup drawer';
    dialog.id = 'settings';
    dialog.setAttribute('aria-label', 'options');
    dialog.innerHTML = `<div class="popup-head"><h2>Options</h2><button type="button" class="close-x" id="settings-close" aria-label="close">&times;</button></div>
      <div class="popup-tabs" role="tablist" aria-label="options">${PARTS.map(([id, name]) => `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="part-${id}">${name}</button>`).join('')}</div>
      <div class="drawer-body">${PARTS.map(([id]) => `<div class="tab-page" role="tabpanel" id="part-${id}" data-page="${id}" aria-labelledby="tab-${id}">${PAGES[id]()}</div>`).join('')}</div>`;
    for (const [k, usual] of Object.entries(StepNames.USUAL)) {
      const i = document.createElement('input');
      Object.assign(i, { className: 'input', placeholder: usual, maxLength: 30 });
      i.dataset.step = k;
      i.setAttribute('aria-label', `name for ${usual}`);
      dialog.querySelector('#step-names .row').append(i);
    }
    if (dialog.querySelector('#pad-keys')) dialog.querySelector('#pad-keys').append(MovePad.chart());
    document.body.append(dialog);
    SegStrips.run(dialog);
    showPart('display');
    bind();
    SiteOptions.onChange(sync);
  }
  function showPart(id) {
    for (const b of tabs()) { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
    dialog.querySelectorAll('[data-page]').forEach((p) => { p.hidden = p.dataset.page !== id; });
    dialog.querySelector('.drawer-body').scrollTop = 0;
  }

  // ---- what is kept, shown
  const pseudoOn = () => SiteOptions.criteria().advanced.includes('full_pseudo');
  function sync() {
    const p = SiteOptions.prefs(), a = SiteOptions.answers(), c = SiteOptions.criteria(), v = SiteOptions.view(), never = Moves.never();
    $('lang-select').value = Lang.now();
    $('theme-select').value = document.documentElement.dataset.themeChoice;
    $('look-select').value = ['simple', 'full'].includes(p.look) ? p.look : 'auto';
    $('pace-select').value = Pace.chosen();
    $('metric-select').value = ['stm', 'htm', 'etm'].includes(p.metric) ? p.metric : 'stm';
    $('stickers-select').value = p.stickers === 'blind' ? 'blind' : 'usual';
    $('plastic-select').value = ['black', 'white', 'stickerless'].includes(p.plastic) ? p.plastic : 'black';
    $('anim-speed').value = String(ANIM_SPEEDS.includes(p.animSpeed) ? ANIM_SPEEDS.indexOf(p.animSpeed) : ANIM_SPEEDS.indexOf(1));
    const speed = ANIM_SPEEDS[Number($('anim-speed').value)];
    $('anim-readout').textContent = speed ? `${speed}×` : t('anim.none');
    $('ghost-text').checked = p.ghost !== false;
    $('next-arrow').checked = p.arrow === true; $('scramble-tricks').checked = p.scrambleTricks === true;
    $('familiar').checked = p.familiar === true;
    $('cancel').checked = p.cancel !== false;
    $('move-pad').checked = p.movePad === true;
    dialog.querySelectorAll('[data-step]').forEach((i) => { if (i !== document.activeElement) i.value = (p.stepNames || {})[i.dataset.step] || ''; });
    dialog.querySelectorAll('#colors-group input').forEach((i) => { i.checked = c.colors.includes(i.value); });
    dialog.querySelectorAll('[data-group="advanced"] input').forEach((i) => { i.checked = c.advanced.includes(i.value); });
    $('multislot').checked = v.multislot;
    colorsWorth(c.colors.length);
    $('simple-pseudo-wrap').hidden = !pseudoOn();
    $('simple-pseudo').checked = !v.freePseudo;
    for (const k of SiteOptions.LAST_SLOT) $(`ls-${k}`).checked = v.lsSets[k];
    $('last-slot-now').textContent = LAST_SLOT.filter(([id]) => v.lsSets[id]).map(x => x[1]).join(', ') || t('ls.none');
    for (const k of SiteOptions.LAST_LAYER) $(`ll-${k}`).checked = v.llSets.includes(k);
    $('left-handed').checked = !!a.leftHanded;
    $('left-handed-row').hidden = a.hands === 'oh';
    $('oh-hand').value = a.ohHand === 'right' ? 'right' : 'left';
    $('oh-hand-row').hidden = a.hands === '2h';
    dialog.querySelectorAll('#never-moves input').forEach((i) => { i.checked = never.includes(i.value); });
    $('avoid-m').value = Moves.avoidM() ? 'avoid' : 'rank';
    $('avoid-m').disabled = never.includes('M');
    // (for who looks after the numbers: not on the simple page, unless in use)
    if ($('measure-hands')) { const l = Object.values(p.measured || {}); $('measure-hands').hidden = !l.length && document.documentElement.dataset.look === 'simple'; $('measured-on').checked = l.some(x => !x.off); $('measured-on').closest('label').hidden = !l.length; }
  }

  // what more cross colors would save, while there is one
  async function colorsWorth(n) {
    const hand = Hand.get(), method = ((SiteOptions.answers().method || {})[hand]) || 'CFOP', w = n === 1 ? await Pace.skills(hand, method) : {}, box = $('colors-worth'), at = s => (s * Pace.factor(hand, { method })).toFixed(1);
    box.hidden = !Number(at(w.six || w.two || 0));
    if (!box.hidden) box.textContent = t(!w.six ? 'colors.two' : w.two ? 'colors.six' : 'colors.all', { ...(w.two ? { two: at(w.two) } : {}), ...(w.six ? { six: at(w.six) } : {}), who: Pace.who(hand) });
  }

  // ---- what is chosen, kept
  function bind() {
    const { setPref, setAnswer, setCriteria, setView } = SiteOptions, on = (id, f, ev = 'change') => $(id).addEventListener(ev, e => f(e.target));
    const ticked = sel => [...dialog.querySelectorAll(`${sel} input:checked`)].map(i => i.value);
    on('lang-select', e => Lang.choose(e.value));
    on('theme-select', e => setPref({ theme: e.value }));
    on('look-select', e => setPref({ look: e.value }));
    on('pace-select', e => setPref({ pace: e.value }));
    on('metric-select', e => setPref({ metric: e.value }));
    on('stickers-select', e => setPref({ stickers: e.value }));
    on('plastic-select', e => setPref({ plastic: e.value }));
    on('anim-speed', e => setPref({ animSpeed: ANIM_SPEEDS[Number(e.value)] }), 'input');
    on('ghost-text', e => setPref({ ghost: e.checked }));
    on('next-arrow', e => setPref({ arrow: e.checked }));
    on('scramble-tricks', e => setPref({ scrambleTricks: e.checked }));
    on('cancel', e => setPref({ cancel: e.checked }));
    on('familiar', e => setPref({ familiar: e.checked }));
    on('move-pad', e => setPref({ movePad: e.checked }));
    if ($('measured-on')) on('measured-on', e => setPref({ measured: Object.fromEntries(Object.entries(SiteOptions.prefs().measured || {}).map(([k, x]) => [k, { ...x, off: e.checked ? undefined : 1 }])) }));
    dialog.querySelector('#step-names .row').addEventListener('change', (e) => { setPref({ stepNames: StepNames.set({ ...SiteOptions.prefs().stepNames, [e.target.dataset.step]: e.target.value }) }); });
    // (one color at least: the last one comes back, unless another is ticked soon)
    let none = 0;
    $('colors-group').addEventListener('change', () => {
      const colors = ticked('#colors-group');
      clearTimeout(none);
      if (colors.length) setCriteria({ colors }); else none = setTimeout(sync, 700);
    });
    dialog.querySelectorAll('[data-group="advanced"]').forEach(g => g.addEventListener('change', () => setCriteria({ advanced: ticked('[data-group="advanced"]') })));
    on('multislot', e => setView({ multislot: e.checked }));
    on('simple-pseudo', e => setView({ freePseudo: !e.checked }));
    for (const k of SiteOptions.LAST_SLOT) on(`ls-${k}`, e => setView({ lsSets: { ...SiteOptions.view().lsSets, [k]: e.checked } }));
    for (const k of SiteOptions.LAST_LAYER) on(`ll-${k}`, e => setView({ llSets: SiteOptions.LAST_LAYER.filter(x => (x === k ? e.checked : SiteOptions.view().llSets.includes(x))) }));
    on('left-handed', e => setAnswer({ leftHanded: e.checked }));
    on('oh-hand', e => setAnswer({ ohHand: e.value }));
    $('never-moves').addEventListener('change', () => setPref({ never: ticked('#never-moves') }));
    on('avoid-m', e => setPref({ avoidM: e.value === 'avoid' }));

    $('settings-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { const back = from && from.isConnected && from.offsetParent ? from : $('settings-btn'); from = null; if (back) back.focus({ preventScroll: true }); });
    dialog.querySelector('[role=tablist]').addEventListener('click', (e) => { const b = e.target.closest('[role=tab]'); if (b) showPart(b.dataset.tab); });
    dialog.querySelector('[role=tablist]').addEventListener('keydown', (e) => {
      const l = tabs(), i = l.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
      if (i < 0 || to === undefined) return;
      e.preventDefault();
      const b = l[(to + l.length) % l.length];
      showPart(b.dataset.tab);
      b.focus();
    });
  }

  // exactly over the right panel, where its button is; over the middle when that one is folded; on a phone from the bottom
  function overPanel() {
    const r = ['.panel.right', '.panel.mid'].map(q => document.querySelector(q)).filter(Boolean).map(p => p.getBoundingClientRect()).find(b => b.width > 200), s = dialog.style, on = !!r && innerWidth > 760;
    s.left = on ? `${r.left}px` : ''; s.width = on ? `${r.width}px` : ''; dialog.classList.toggle('over-panel', on);
  }
  window.addEventListener('resize', () => { if (dialog && dialog.open) overPanel(); });

  /** place: a part, or one of PLACES; by: what was pressed, where the focus goes back to */
  function open(place = '', by = null) {
    if (!SiteOptions.profile() || typeof document.createElement('dialog').showModal !== 'function') return;
    build();
    sync();
    if (by || !dialog.open) from = by;
    const [part, control] = PLACES[place] || [PARTS.some(p => p[0] === place) ? place : ''];
    if (part) showPart(part);
    overPanel();
    if (!dialog.open) dialog.showModal();
    if (control) $(control).focus(); else tabs().find(b => b.tabIndex === 0).focus();
  }

  // ---- the button, and the address #settings
  const button = $('settings-btn'), here = () => { button.hidden = !SiteOptions.profile(); };
  if (button) { here(); SiteOptions.onChange(here); button.addEventListener('click', () => open('', button)); }
  function atAddress(was) {
    if (location.hash !== '#settings') return;
    try { history.replaceState(null, '', was || location.pathname + location.search); } catch (e) { /* file: */ }
    setTimeout(open, 0);
  }
  atAddress();
  window.addEventListener('hashchange', e => atAddress(e.oldURL));
  return { open, get isOpen() { return !!dialog && dialog.open; } };
})();
