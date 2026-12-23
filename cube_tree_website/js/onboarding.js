/**
 * index.html: sign-in (the profiles on this device) and the
 * first-visit questions.
 */
'use strict';

(function () {
  if (typeof document === 'undefined' || !cubeProfiles) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined) n.append(kid);
    return n;
  };
  const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const initial = name => el('span', { class: 'initial', 'aria-hidden': 'true', text: (name || '?')[0].toUpperCase() });

  const SCREENS = ['welcome', 'speed', 'method', 'colours', 'lastlayer', 'lastslot'];
  const MORE = ['lastlayer', 'lastslot'];
  const params = new URLSearchParams(location.search);
  let draft = null; // { editingId, name, searcher, theme, answers }

  function startDraft(profile) {
    const a = (profile && profile.answers) || {};
    draft = {
      editingId: profile ? profile.id : null,
      before: a, // the answers its settings came from
      name: profile ? profile.name : '',
      searcher: profile ? profile.searcher : 0,
      theme: (profile && profile.prefs && profile.prefs.theme) || document.documentElement.dataset.themeChoice || PROFILE_THEMES[0],
      answers: {
        speed: a.speed || '',
        speedOh: a.speedOh || '',
        hands: a.hands || 'both',
        ohHand: a.ohHand || 'left',
        method: { '2h': 'CFOP', oh: 'CFOP', ...(a.method || {}) },
        inspection: inspectionOption(a.inspection).id,
        goals: (a.goals || []).slice(),
        llKnown: lastLayerKnown(a) || ['full'],
        lastSlot: Array.isArray(a.lastSlot) ? a.lastSlot.slice() : [],
        colours: (a.colours && a.colours.length ? a.colours : ['white']).slice(),
      },
    };
    renderOnboarding();
  }

  function renderProfiles(message = '') {
    draft = null;
    const title = $('#onboard-title');
    title.textContent = caption('profiles.title');
    const body = $('#screen');
    body.innerHTML = '';
    const list = el('div', { class: 'profile-list' });
    for (const p of cubeProfiles.list()) {
      const level = p.answers && p.answers.speed ? caption(SKILL_LEVELS[levelFor(p.answers.speed)].caption) : '';
      list.append(el('div', { class: 'profile-row' },
        el('button', {
          type: 'button', class: 'choice',
          onclick: () => {
            cubeProfiles.signIn(p.id);
            applyProfileLook(cubeProfiles.active());
            if (p.onboarded) location.href = 'solver.html'; else startDraft(cubeProfiles.active());
          },
        }, initial(p.name), el('span', { text: p.name }), el('span', { class: 'tag', text: level })),
        el('button', {
          type: 'button', class: 'btn quiet', 'aria-label': `edit ${p.name}`,
          onclick: () => { cubeProfiles.signIn(p.id); applyProfileLook(cubeProfiles.active()); startDraft(cubeProfiles.active()); },
        }, 'Edit'),
        el('button', {
          type: 'button', class: 'btn quiet', title: 'a code that copies this profile to another device', 'aria-label': `export ${p.name}`,
          onclick: () => showCode(cubeProfiles.exportCode(p.id)),
        }, 'Export'),
        el('button', {
          type: 'button', class: 'btn quiet', 'aria-label': `delete ${p.name}`,
          onclick: () => { if (confirm(caption('profiles.deleteConfirm', { name: p.name }))) { cubeProfiles.remove(p.id); renderProfiles(); } },
        }, 'Delete'),
      ));
    }
    const importBox = el('textarea', { class: 'textarea code-box', placeholder: 'paste a profile code', 'aria-label': 'profile code', hidden: true });
    const importGo = el('button', {
      type: 'button', class: 'btn', hidden: true,
      onclick: () => {
        const p = cubeProfiles.importCode(importBox.value);
        if (!p) { renderProfiles(caption('profiles.importFailed')); return; }
        applyProfileLook(p);
        if (p.onboarded) location.href = 'solver.html'; else startDraft(p);
      },
    }, 'Import');
    const active = cubeProfiles.active();
    body.append(...[
      list,
      message ? el('p', { class: 'sub', text: message }) : null,
      el('div', { class: 'speed-row' },
        active && active.onboarded ? el('a', { class: 'btn primary', href: 'solver.html' }, `Solve as ${active.name} ›`) : null,
        el('button', { type: 'button', class: 'link-btn', onclick: () => { importBox.hidden = false; importGo.hidden = false; importBox.focus(); } }, caption('profiles.import')),
      ),
      importBox,
      importGo,
    ].filter(Boolean));
    $('#onboard-nav').hidden = true;
  }

  function showCode(code) {
    const body = $('#screen');
    body.innerHTML = '';
    const box = el('textarea', { class: 'textarea code-box', readonly: true, 'aria-label': 'profile code' });
    box.value = code;
    body.append(
      el('p', { class: 'sub', text: caption('profiles.exported') }),
      box,
      el('div', { class: 'speed-row' },
        el('button', { type: 'button', class: 'btn', onclick: () => { box.select(); try { navigator.clipboard.writeText(code); } catch (e) { document.execCommand('copy'); } } }, 'Copy'),
        el('button', { type: 'button', class: 'btn quiet', onclick: () => (cubeProfiles.list().length > 1 ? renderProfiles() : startDraft(cubeProfiles.active())) }, 'Back'),
      ),
    );
  }

  function heading(key) {
    const text = `onboard.${key}.text`;
    return [el('h2', { text: caption(`onboard.${key}.title`) }), CAPTIONS[text] ? el('p', { class: 'sub', text: caption(text) }) : null].filter(Boolean);
  }

  function choiceList(name, options, selected, multi, onChange) {
    return el('div', { class: 'choice-list', role: multi ? 'group' : 'radiogroup' }, options.map(o => {
      const input = el('input', { type: multi ? 'checkbox' : 'radio', name, value: o.id, checked: multi ? selected.includes(o.id) : selected === o.id });
      input.addEventListener('change', () => onChange(o.id, input.checked));
      return el('label', { class: 'choice check' }, input, el('span', { text: caption(o.caption) }), o.tag ? el('span', { class: 'tag', text: o.tag }) : null);
    }));
  }

  const SCREEN_RENDER = {
    welcome(body) {
      const name = el('input', { class: 'input', type: 'text', maxlength: 24, 'aria-label': 'name', value: draft.name });
      name.addEventListener('input', () => { draft.name = name.value; });
      body.append(...heading('welcome'), name);
      if (!body.isConnected) setTimeout(() => name.focus(), 0);
    },
    speed(body) {
      const pick = (label, key) => {
        const s = el('select', { class: 'select', 'aria-label': label });
        s.add(new Option('Not sure', ''));
        const own = Number(draft.answers[key]) || 0;
        for (const [v, name] of AVERAGE_RANGES) s.add(new Option(name, v));
        // an exact average from before stays as it is
        if (own && !AVERAGE_RANGES.some(r => r[0] === own)) s.add(new Option(`${own} s`, own), 1);
        s.value = own ? String(own) : '';
        s.addEventListener('change', () => {
          draft.answers[key] = s.value ? Number(s.value) : '';
          // who is still learning starts layer by layer, unless a method was chosen
          if (!draft.methodChosen && !draft.editingId) {
            draft.answers.method = { ...draft.answers.method, [key === 'speed' ? '2h' : 'oh']: draft.answers[key] >= 45 ? 'LBL' : 'CFOP' };
            rerender('method');
          }
        });
        return s;
      };
      const hands = el('select', { class: 'select', 'aria-label': 'hands' });
      for (const [v, name] of [['both', '2H and OH'], ['2h', 'Two-handed only'], ['oh', 'One-handed only']]) hands.add(new Option(name, v));
      hands.value = draft.answers.hands;
      hands.addEventListener('change', () => { draft.answers.hands = hands.value; rerender('speed'); rerender('method'); });
      const h = draft.answers.hands;
      const turning = el('select', { class: 'select', 'aria-label': 'one-handed with the' });
      for (const [v, name] of [['left', 'Left hand'], ['right', 'Right hand']]) turning.add(new Option(name, v));
      turning.value = draft.answers.ohHand === 'right' ? 'right' : 'left';
      turning.addEventListener('change', () => { draft.answers.ohHand = turning.value; });
      body.append(...heading('speed'), el('div', { class: 'speed-row' }, hands,
        h !== 'oh' ? el('label', { class: 'pair' }, '2H', pick('average', 'speed')) : null,
        h !== '2h' ? el('label', { class: 'pair' }, 'OH', pick('one-handed average', 'speedOh'), turning) : null));
    },
    method(body) {
      const h = draft.answers.hands;
      const pick = (hand) => {
        const chosen = methodById(draft.answers.method[hand]) || METHOD_LIST[0];
        const m = el('select', { class: 'select', 'aria-label': `method ${hand}` }), v = el('select', { class: 'select', 'aria-label': `variant ${hand}` });
        for (const name of new Set(METHOD_LIST.map(x => x.name))) m.add(new Option(name, name));
        const fill = (name, id) => {
          v.innerHTML = '';
          for (const x of METHOD_LIST.filter(y => y.name === name)) v.add(new Option(x.variant || x.name, x.id));
          if (id) v.value = id;
          v.hidden = v.options.length < 2;
          draft.answers.method = { ...draft.answers.method, [hand]: v.value };
          const more = document.querySelector('.more-setup');
          if (more) more.hidden = !usesCfop();
        };
        m.value = chosen.name;
        m.addEventListener('change', () => { draft.methodChosen = true; fill(m.value); });
        v.addEventListener('change', () => { draft.methodChosen = true; draft.answers.method = { ...draft.answers.method, [hand]: v.value }; });
        fill(chosen.name, chosen.id);
        return el('label', { class: 'pair' }, h === 'both' ? hand.toUpperCase() : null, m, v);
      };
      body.append(...heading('method'), el('div', { class: 'speed-row' }, h !== 'oh' ? pick('2h') : null, h !== '2h' ? pick('oh') : null));
    },
    lastlayer(body) {
      body.append(...heading('lastlayer'), choiceList('lastlayer', LAST_LAYER_OPTIONS, draft.answers.llKnown, true, (id, on) => { draft.answers.llKnown = draft.answers.llKnown.filter(x => x !== id).concat(on ? id : []); }));
    },
    lastslot(body) {
      const toggle = (id, on) => {
        const set = new Set(draft.answers.lastSlot);
        if (on) set.add(id); else set.delete(id);
        draft.answers.lastSlot = LAST_SLOT_OPTIONS.map(o => o.id).filter(x => set.has(x));
      };
      body.append(...heading('lastslot'), choiceList('lastslot', LAST_SLOT_OPTIONS, draft.answers.lastSlot, true, toggle));
    },
    colours(body) {
      const row = el('div', { class: 'colour-row', role: 'group', 'aria-label': 'cross colours' });
      const HEX = { white: '#f4f4f4', yellow: '#ffd500', green: '#13c447', blue: '#1e5bff', red: '#e8231c', orange: '#ff8a00' };
      for (const c of CROSS_COLOURS) {
        const on = draft.answers.colours.includes(c);
        row.append(el('button', {
          type: 'button', class: 'colour-chip', title: c, 'aria-label': c, 'aria-pressed': String(on), style: `background:${HEX[c]}`,
          onclick: () => {
            const set = new Set(draft.answers.colours);
            if (on && set.size > 1) set.delete(c); else set.add(c);
            draft.answers.colours = CROSS_COLOURS.filter(x => set.has(x));
            rerender('colours');
          },
        }));
      }
      body.append(...heading('colours'), row);
    },
  };

  // the last-layer questions are CFOP's
  function usesCfop() {
    const { hands, method } = draft.answers;
    return ['2h', 'oh'].some(h => (hands === 'both' || hands === h) && (methodById(method[h]) || {}).name === 'CFOP');
  }

  // to another device, and back
  function deviceRow() {
    const box = el('textarea', { class: 'textarea code-box', placeholder: 'paste a profile code', 'aria-label': 'profile code', hidden: true });
    const go = el('button', {
      type: 'button', class: 'btn', hidden: true,
      onclick: () => {
        const p = cubeProfiles.importCode(box.value);
        if (!p) { box.value = ''; box.placeholder = caption('profiles.importFailed'); return; }
        applyProfileLook(p);
        if (p.onboarded) location.href = 'solver.html'; else startDraft(p);
      },
    }, 'Import');
    return el('div', { class: 'speed-row device-row' },
      draft.editingId ? el('button', { type: 'button', class: 'link-btn', onclick: () => showCode(cubeProfiles.exportCode(draft.editingId)) }, caption('profiles.export')) : null,
      el('button', { type: 'button', class: 'link-btn', onclick: () => { box.hidden = go.hidden = false; box.focus(); } }, caption('profiles.import')),
      box, go);
  }

  function rerender(key) {
    const sec = document.querySelector(`#screen [data-q="${key}"]`);
    if (!sec) return;
    sec.innerHTML = '';
    SCREEN_RENDER[key](sec);
  }

  // what the site does, for someone who has never been here
  function renderWelcome() {
    $('#onboard-title').textContent = caption('welcome.title');
    const body = $('#screen'), row = (page, name, key) => el('li', {}, el('a', { href: page, text: name }), el('span', { text: caption(`welcome.${key}`) }));
    body.innerHTML = '';
    body.append(
      el('p', { class: 'intro', text: caption('welcome.text') }),
      el('ul', { class: 'welcome-list' }, row('index.html?start', 'Solve', 'solve'), row('algs.html', 'Algs', 'algs'), row('train.html', 'Train', 'train'), row('methods.html', 'Methods', 'methods')),
      el('p', { class: 'sub', text: caption('welcome.times') }),
      el('div', { class: 'speed-row welcome-go' }, el('button', { type: 'button', class: 'btn primary', id: 'welcome-start', onclick: () => startDraft(null) }, caption('welcome.start')), el('a', { class: 'btn', href: 'algs.html', text: caption('welcome.look') })),
    );
    $('#onboard-nav').hidden = true;
  }

  function renderOnboarding() {
    $('#onboard-title').textContent = draft.editingId ? 'Profile setup' : 'New profile';
    const body = $('#screen');
    body.innerHTML = '';
    const more = el('details', { class: 'more-setup', open: !!draft.editingId },
      el('summary', { text: 'More: last layer, last slot' }));
    for (const key of SCREENS) {
      const sec = el('section', { class: 'q', 'data-q': key });
      SCREEN_RENDER[key](sec);
      (MORE.includes(key) ? more : body).append(sec);
    }
    more.hidden = !usesCfop();
    body.append(more);
    body.append(deviceRow());
    $('#onboard-nav').hidden = false;
    $('#onboard-back').hidden = cubeProfiles.list().length < 2;
    $('#onboard-next').textContent = caption('onboard.done');
  }

  function next() {
    if (draft) finish();
  }
  function back() {
    if (draft && cubeProfiles.list().length) renderProfiles();
  }

  function finish() {
    const fields = {
      name: draft.name.trim() || 'cuber',
      searcher: draft.searcher,
      answers: { ...draft.answers, speed: draft.answers.speed || (draft.answers.hands === 'oh' && draft.answers.speedOh ? Math.round(draft.answers.speedOh * 5.8) / 10 : null), speedOh: draft.answers.speedOh || null, knownSets: draft.answers.llKnown.includes('full') ? ['oll', 'pll'] : [] },
      onboarded: true,
    };
    const profile = draft.editingId
      ? cubeProfiles.update(draft.editingId, { ...fields, prefs: { theme: draft.theme } })
      : cubeProfiles.create({ ...fields, prefs: { theme: draft.theme } });
    cubeProfiles.signIn(profile.id);
    let prev = null;
    try { prev = loadSearchCriteria(); } catch (err) { prev = null; }
    // the average sets the defaults; an edit that leaves them as they were keeps what the solver changed since
    const same = !!draft.editingId && !!prev && sameDefaults(draft.before.speed, profile.answers.speed);
    const settings = settingsFromAnswers(profile.answers, !same);
    const dropped = same ? settingsFromAnswers(draft.before, false).advanced.filter(x => !settings.advanced.includes(x)) : [];
    const keep = same ? (prev.advanced || []).filter(x => !settings.advanced.includes(x) && !dropped.includes(x)) : [];
    const scrambles = prev && prev.scrambles && prev.scrambles.length
      ? prev.scrambles
      : [typeof generateRandomStateScramble === 'function' ? generateRandomStateScramble() : generateScramble()];
    try {
      localStorage.setItem(scopedKey(STORAGE_KEY), JSON.stringify(normalizeCriteria({
        colors: settings.colors,
        advanced: [...settings.advanced, ...keep],
        scrambles,
        version: CRITERIA_VERSION,
      })));
      let view = {};
      try { view = JSON.parse(localStorage.getItem(scopedKey(VIEW_PREFS_KEY)) || '{}') || {}; } catch (err) { view = {}; }
      localStorage.setItem(scopedKey(VIEW_PREFS_KEY), JSON.stringify({ ...view, ...settings.view }));
    } catch (err) { /* private mode: the main screen starts from defaults */ }
    location.href = 'solver.html';
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#onboard-next').addEventListener('click', next);
    $('#onboard-back').addEventListener('click', back);
    const active = cubeProfiles.active();
    if (params.has('onboard') && active) { startDraft(active); return; }
    if (active && active.onboarded && !params.has('profiles')) { location.replace('solver.html'); return; }
    if (active && (!params.has('profiles') || cubeProfiles.list().length === 1)) { startDraft(active); return; }
    // one profile per device; a device that already has more can still pick
    if (cubeProfiles.list().length === 1) { cubeProfiles.signIn(cubeProfiles.list()[0].id); startDraft(cubeProfiles.active()); } else if (cubeProfiles.list().length) renderProfiles(); else if (params.has('start') || params.has('profiles')) startDraft(null); else renderWelcome();
  });
})();
