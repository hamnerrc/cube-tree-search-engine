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

  // the form and Options show the same: what is kept now, not what was answered once
  const known = a => ({ ohHand: a.ohHand || 'left', colours: SiteOptions.criteria().colors.slice(), llKnown: [...(lastLayerKnown(a) || ['full']).filter(x => !LL_SETS.includes(x)), ...SiteOptions.view().llSets], lastSlot: SiteOptions.LAST_SLOT.filter(k => SiteOptions.view().lsSets[k]) });
  function followOptions(what) {
    if (!draft || !draft.editingId || what.has('profile')) return;
    const p = cubeProfiles.active(), now = known(p.answers);
    if (what.has('theme')) draft.theme = p.prefs.theme;
    for (const [name, key] of [['ohHand', 'ohHand'], ['colors', 'colours'], ['llSets', 'llKnown'], ['lsSets', 'lastSlot']]) if (what.has(name)) draft.answers[key] = now[key];
    SCREENS.forEach(rerender);
  }

  function startDraft(profile) {
    draft = null;
    SiteOptions.check();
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
        hands: a.hands || (profile && profile.onboarded ? 'both' : '2h'),      // (a new profile: two-handed only)
        ohHand: a.ohHand || 'left',
        method: { '2h': 'CFOP', oh: 'CFOP', ...(a.method || {}) },
        inspection: inspectionOption(a.inspection).id,
        goals: (a.goals || []).slice(),
        llKnown: lastLayerKnown(a) || ['full'],
        lastSlot: Array.isArray(a.lastSlot) ? a.lastSlot.slice() : [],
        colours: (a.colours && a.colours.length ? a.colours : ['white']).slice(),
        ...(profile && profile.onboarded ? known(a) : {}),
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
          onclick: () => renderCopy(p.id),
        }, 'Export'),
        el('button', {
          type: 'button', class: 'btn quiet', 'aria-label': `delete ${p.name}`,
          onclick: () => { if (confirm(caption('profiles.deleteConfirm', { name: p.name }))) { Records.here.remove(p.id); renderProfiles(); } },
        }, 'Delete'),
      ));
    }
    const paste = pasteBox();
    const active = cubeProfiles.active();
    body.append(...[
      list,
      message ? el('p', { class: 'sub', text: message }) : null,
      el('div', { class: 'speed-row' },
        active && active.onboarded ? el('a', { class: 'btn primary', href: 'solver.html' }, `Solve as ${active.name} ›`) : null,
        el('button', { type: 'button', class: 'link-btn', onclick: () => { paste.hidden = false; paste.querySelector('textarea').focus(); } }, caption('profiles.import')),
      ),
      paste,
    ].filter(Boolean));
    $('#onboard-nav').hidden = true;
  }

  // ---- a profile on another device (profile-copy.js) ----
  const button = (text, onclick, cls = 'btn') => el('button', { type: 'button', class: cls, onclick }, text);
  const leave = () => (cubeProfiles.list().length > 1 ? renderProfiles() : cubeProfiles.active() ? startDraft(cubeProfiles.active()) : renderWelcome());
  function screen(title, ...kids) { draft = null; $('#onboard-title').textContent = title; $('#onboard-nav').hidden = true; const body = $('#screen'); body.innerHTML = ''; body.append(...kids.filter(Boolean)); }
  async function renderCopy(id) {
    const bundle = await Records.here.bundle(id);
    if (!bundle) return;
    const hash = await ProfileCopy.pack(bundle), link = `${location.href.replace(/[?#].*$/, '')}${hash}`;
    const file = new File([link], `cubetree-${bundle.profile.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.txt`, { type: 'text/plain' }), copy = button(caption('copy.link'), async () => {
      try { await navigator.clipboard.writeText(link); copy.textContent = caption('share.copied'); } catch (e) { copy.textContent = 'Copy failed'; }
    }, 'btn primary');
    const save = button(caption('copy.file'), () => { const a = el('a', { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
    const send = navigator.canShare && navigator.canShare({ files: [file] }) ? button(caption('copy.send'), () => navigator.share({ files: [file] }).catch(() => null)) : null;
    screen(caption('profiles.export'), el('p', { class: 'sub', text: caption('copy.out', { what: contents(bundle) }) }),
      link.length > SolveShare.LONG ? el('p', { class: 'sub', text: caption('copy.long', { n: Math.ceil(link.length / 1000).toLocaleString() }) }) : null, el('div', { class: 'speed-row' }, copy, save, send, button('Back', leave, 'btn quiet')));
  }
  // '120 cases marked, 45 solves'
  function numbers(o) {
    return ['settings', 'algs', 'solves', 'gone', 'reps', 'steps'].filter(k => o[k]).map(k => caption(`copy.n.${k}${o[k] === 1 ? '.one' : ''}`, { n: o[k].toLocaleString() })).join(', ');
  }
  const contents = b => numbers(ProfileCopy.holds(b)) || caption('copy.empty');
  function pasteBox() {
    const box = el('textarea', { class: 'textarea code-box', placeholder: caption('copy.paste'), 'aria-label': caption('copy.paste') }), note = el('p', { class: 'sub' });
    const read = async (text) => { const b = await ProfileCopy.unpack(text); if (b) renderArrival(b); else if (String(text).trim()) note.textContent = caption('profiles.importFailed'); };
    const file = el('input', { type: 'file', accept: '.txt,text/plain', 'aria-label': caption('copy.pick'), onchange: async () => { if (file.files[0]) read(await file.files[0].text()); } });
    box.addEventListener('input', () => { note.textContent = ''; read(box.value); });
    return el('div', { class: 'paste-box', hidden: true }, box, el('label', { class: 'sub' }, caption('copy.pick'), ' ', file), note);
  }
  // a profile that has come in: what is in it, and what to do with the one that is here
  async function renderArrival(bundle) {
    const list = cubeProfiles.list(), here = list.find(p => (p.uid || p.id) === bundle.profile.uid) || cubeProfiles.active() || list[0], own = !!here && (here.uid || here.id) === bundle.profile.uid, name = String(bundle.profile.name || 'cuber');
    const from = el('p', { class: 'sub', text: caption(bundle.saved ? 'copy.in' : 'copy.in.old', { name, what: contents(bundle), when: new Date(bundle.saved || 0).toLocaleString(Lang.locale(), { dateStyle: 'medium', timeStyle: 'short' }) }) });
    const open = () => { applyProfileLook(cubeProfiles.active()); if (cubeProfiles.active().onboarded) location.href = 'solver.html'; else startDraft(cubeProfiles.active()); };
    if (!here) { screen(caption('copy.title'), from, el('div', { class: 'speed-row' }, button(caption('copy.use'), async () => { if (await Records.here.restore(bundle)) open(); else from.textContent = caption('copy.full'); }, 'btn primary'))); return; }
    const before = await Records.here.bundle(here.id);
    if (!before) return;
    const both = ProfileCopy.merge(before, bundle, Records.here.most()), news = numbers(both.changes);
    const put = async (b, id, done) => {
      const p = await Records.here.restore(b, id);
      if (!p) { await Records.here.restore(before, here.id); from.textContent = caption('copy.full'); return; }
      applyProfileLook(cubeProfiles.active());
      screen(caption('copy.title'), el('p', { class: 'sub', text: done }), el('div', { class: 'speed-row' }, button(caption('copy.go', { name: p.name }), open, 'btn primary'),
        button(caption('copy.undo'), async () => { if (!id) await Records.here.remove(p.id); await Records.here.restore(before, here.id); applyProfileLook(cubeProfiles.active()); renderArrival(bundle); }, 'btn quiet')));
    };
    const choice = (label, text, go, main) => el('div', { class: 'copy-choice' }, button(label, go, `btn${main ? ' primary' : ''}`), el('span', { class: 'sub', text }));
    screen(caption('copy.title'), from,
      choice(caption('copy.merge', { name: here.name }), news ? caption('copy.merge.text', { news }) : caption('copy.merge.none'), () => put(both.bundle, here.id, news ? caption('copy.merged', { news }) : caption('copy.merge.none')), true),
      choice(caption('copy.replace', { name: here.name }), caption('copy.replace.text', { what: contents(before) }), () => put(bundle, here.id, caption('copy.replaced', { name: here.name }))),
      own ? null : choice(caption('copy.both'), caption('copy.both.text'), () => put(bundle, null, caption('copy.kept', { name }))),
      el('div', { class: 'speed-row' }, button('Cancel', leave, 'btn quiet')));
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
      const row = el('div', { class: 'colour-row', role: 'group', 'aria-label': 'cross colors' });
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
    const paste = pasteBox(), id = draft.editingId;
    return el('div', { class: 'device-row' }, el('div', { class: 'speed-row' },
      id ? el('button', { type: 'button', class: 'link-btn', onclick: () => renderCopy(id) }, caption('profiles.export')) : null,
      el('button', { type: 'button', class: 'link-btn', onclick: () => { paste.hidden = false; paste.querySelector('textarea').focus(); } }, caption('profiles.import'))), id ? OfflineKeep.control(cubeProfiles.get(id)) : null, paste);
  }

  function rerender(key) {
    const sec = document.querySelector(`#screen [data-q="${key}"]`);
    if (!sec) return;
    sec.innerHTML = '';
    SCREEN_RENDER[key](sec);
  }

  // (a solve of 11.59 s in a link, as Share makes it: opened with its review)
  const EXAMPLE = '#share=1TY_NasMwEIRfZdBlWxCVvW0PvabGpw0JAp1sH0oaqKEowfYhfvuwK_fnsoxmP81Inauc7zonjB0j6mgZyU6JsCMIoSHVgpaQ1IpoGMLOuxshBIx5vp5Py3jJfW4IN0IkNDpWJaNBp-kyz31OECQNTazK8kNAPS-4foxTn6OVRRubDAGcP7d9YtvakglrwQr1PP1SenPd8kvn-pcaAl6Wr__oTyK-S1gq39BXFv4got3WuWd72MNEiI_FMcN8Vvoo4nzl3Xt7OKqofF0_vb4Nw3AH';
  // what the site does, for someone who has never been here
  function renderWelcome() {
    $('#onboard-title').textContent = caption('welcome.title');
    const body = $('#screen'), row = (page, name, key) => el('li', {}, el('a', { href: page, text: name }), el('span', { text: caption(`welcome.${key}`) }));
    body.innerHTML = '';
    body.append(
      el('p', { class: 'intro', text: caption('welcome.text') }),
      el('ul', { class: 'welcome-list' }, row('solves.html', 'Solves', 'solves'), row('index.html?start', 'Reconstruct', 'solve'), row('algs.html', 'Algs', 'algs'), row('train.html', 'Trainer', 'train')),
      el('p', { class: 'sub', text: caption('welcome.times') }),
      el('div', { class: 'speed-row welcome-go' }, el('button', { type: 'button', class: 'btn primary', id: 'welcome-start', onclick: () => startDraft(null) }, caption('welcome.start')), el('a', { class: 'btn', id: 'welcome-example', href: `solver.html?review${EXAMPLE}`, text: caption('welcome.example') }), el('a', { class: 'btn', href: 'algs.html', text: caption('welcome.look') })),
      el('p', { class: 'sub languages' }, ...Lang.CHOICES.filter(c => c[0] !== Lang.now()).map(([id, name]) => el('button', { type: 'button', class: 'btn quiet', lang: id, onclick: () => Lang.choose(id) }, name))),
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
      : [typeof Scrambles !== 'undefined' ? Scrambles.now() : generateScramble()];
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

  document.addEventListener('DOMContentLoaded', async () => {
    $('#onboard-next').addEventListener('click', next);
    $('#onboard-back').addEventListener('click', back);
    SiteOptions.onChange(followOptions);
    window.addEventListener('hashchange', () => { if (ProfileCopy.is(location.hash)) location.reload(); });
    if (ProfileCopy.is(location.hash)) {
      const b = await ProfileCopy.unpack(location.hash);
      history.replaceState(null, '', `${location.pathname}?profiles`);      // (a second look at the page is not a second arrival)
      if (b) { renderArrival(b); return; }
      screen(caption('copy.title'), el('p', { class: 'sub', text: caption('profiles.importFailed') }), el('div', { class: 'speed-row' }, button('Back', leave))); return;
    }
    const active = cubeProfiles.active();
    if (params.has('onboard') && active) { startDraft(active); return; }
    if (active && active.onboarded && !params.has('profiles')) { location.replace('solver.html'); return; }
    if (active && (!params.has('profiles') || cubeProfiles.list().length === 1)) { startDraft(active); return; }
    // one profile per device; a device that already has more can still pick
    if (cubeProfiles.list().length === 1) { cubeProfiles.signIn(cubeProfiles.list()[0].id); startDraft(cubeProfiles.active()); } else if (cubeProfiles.list().length) renderProfiles(); else if (params.has('start') || params.has('profiles')) startDraft(null); else renderWelcome();
  });
})();
